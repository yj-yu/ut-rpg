// Cloudflare Worker + Durable Object: 학교 RPG 여러 곳이 함께 쓰는 멀티플레이 서버.
// 방 하나가 Durable Object 하나다. 방 코드는 "<학교 id>-<방 이름>"(net.js가 붙인다)이라 학교끼리 섞이지 않는다.
// 방 규칙(위치 중계, 차 점유, 주먹, 체력, 부활)은 Node 서버와 같은 room.js를 쓴다.
import { Room } from "./room.js";
import { ChatHubCore, weekKey, NOTE_TTL } from "./chat.js";
import { PhotoCore, handlePhotos } from "./photos.js";

const ROOM = /^[a-z0-9_-]{1,40}$/;

export class CampusRoom {
  constructor(state) {
    this.state = state;
    this.room = new Room();
    this.timer = null;
  }
  ensureTick() {
    if (this.timer) return;
    this.timer = setInterval(() => {
      this.room.tick(Date.now());
      if (!this.room.tokens.size) { clearInterval(this.timer); this.timer = null; }
    }, 100);
  }
  async fetch(req) {
    if (req.headers.get("Upgrade") !== "websocket") return new Response("expected websocket", { status: 426 });
    const params = new URL(req.url).searchParams;
    const [client, socket] = Object.values(new WebSocketPair());
    socket.accept();
    const send = message => {
      try { socket.send(JSON.stringify(message)); } catch { /* 닫힌 소켓 */ }
    };
    const player = this.room.join(send, params.get("name"), params.get("resume"), Date.now(), () => socket.close(4003, "Session resumed"));
    if (!player) { socket.close(4004, "Room full"); return new Response(null, { status: 101, webSocket: client }); }
    this.ensureTick();
    let windowStart = Date.now(), count = 0;
    socket.addEventListener("message", event => {
      if (player.send !== send) return;
      const now = Date.now();
      if (now - windowStart >= 1000) { count = 0; windowStart = now; }
      if (++count > 120) { socket.close(1008, "Message rate"); return; }
      if (typeof event.data !== "string" || event.data.length > 80 * 1024) return;
      let packet;
      try { packet = JSON.parse(event.data); } catch { return; }
      this.room.message(player, packet, now);
    });
    const gone = () => { if (player.send === send) this.room.leave(player, Date.now()); };
    socket.addEventListener("close", gone);
    socket.addEventListener("error", gone);
    return new Response(null, { status: 101, webSocket: client });
  }
}

// 전체 채팅: 모든 캠퍼스가 같이 쓰는 Durable Object 하나("global")
// 이번 주 방문 수는 이 DO의 SQLite에 둔다(4주 지난 것은 지운다). 접속자 수는 메모리.
class SqlVisits {
  constructor(sql) {
    this.sql = sql;
    sql.exec("CREATE TABLE IF NOT EXISTS visit (week TEXT, school TEXT, pid TEXT, PRIMARY KEY (week, school, pid))");
    this.pruned = "";
  }
  add(week, school, pid) {
    if (this.pruned !== week) { this.pruned = week; this.sql.exec("DELETE FROM visit WHERE week < ?", weekKey(Date.now() - 28 * 86400000)); }
    const before = this.sql.exec("SELECT COUNT(*) AS n FROM visit WHERE week = ? AND school = ? AND pid = ?", week, school, pid).one().n;
    if (before) return false;
    this.sql.exec("INSERT INTO visit (week, school, pid) VALUES (?, ?, ?)", week, school, pid);
    return true;
  }
  counts(week) {
    const o = {}; for (const r of this.sql.exec("SELECT school, COUNT(*) AS n FROM visit WHERE week = ? GROUP BY school", week).toArray()) o[r.school] = r.n; return o;
  }
}
// 캠퍼스 쪽지(chat.js MemoryNotes와 같은 꼴). 24시간 지난 것은 읽을 때 지운다.
class SqlNotes {
  constructor(sql) {
    this.sql = sql;
    sql.exec("CREATE TABLE IF NOT EXISTS note (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER, school TEXT, x REAL, z REAL, name TEXT, color TEXT, text TEXT, likes INTEGER DEFAULT 0, k TEXT, ip TEXT)");
    sql.exec("CREATE INDEX IF NOT EXISTS note_school ON note(school, id)");
    try { sql.exec("ALTER TABLE note ADD COLUMN re TEXT"); } catch (e) { /* 이미 있음 */ }
  }
  add(n) { this.sql.exec("INSERT INTO note (at, school, x, z, name, color, text, likes, k, ip) VALUES (?,?,?,?,?,?,?,0,?,?)", n.at, n.school, n.x, n.z, n.name, n.color, n.text, n.k, n.ip); n.id = this.sql.exec("SELECT last_insert_rowid() AS id").one().id; return n.id; }
  bySchool(school, now) {
    this.sql.exec("DELETE FROM note WHERE at < ?", now - NOTE_TTL);
    return this.sql.exec("SELECT * FROM (SELECT * FROM note WHERE school = ? ORDER BY id DESC LIMIT 60) ORDER BY id", school).toArray();
  }
  get(id) { return this.sql.exec("SELECT * FROM note WHERE id = ?", id).toArray()[0] || null; }
  remove(id) { this.sql.exec("DELETE FROM note WHERE id = ?", id); }
  like(id) { this.sql.exec("UPDATE note SET likes = likes + 1 WHERE id = ?", id); const r = this.get(id); return r ? r.likes : 0; }
  countBy(k, since) { return this.sql.exec("SELECT COUNT(*) AS n FROM note WHERE (k = ? OR ip = ?) AND at > ?", k, k, since).one().n; }
  setRe(id, re) { this.sql.exec("UPDATE note SET re = ? WHERE id = ?", JSON.stringify(re), id); }
}
const cors = { "Access-Control-Allow-Origin": "*", "Cache-Control": "public, max-age=15" };
export class ChatHub {
  constructor(state) { this.state = state; this.hub = new ChatHubCore(new SqlVisits(state.storage.sql), new SqlNotes(state.storage.sql)); }
  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname === "/presence") return Response.json(this.hub.presence(Date.now()), { headers: cors });
    if (req.headers.get("Upgrade") !== "websocket") return new Response("expected websocket", { status: 426 });
    const params = url.searchParams;
    const [client, socket] = Object.values(new WebSocketPair());
    socket.accept();
    const send = m => { try { socket.send(JSON.stringify(m)); } catch { /* 닫힌 소켓 */ } };
    const c = this.hub.join(send, params, Date.now(), req.headers.get("CF-Connecting-IP"));
    socket.addEventListener("message", e => {
      if (typeof e.data !== "string" || e.data.length > 2048) return;
      let p; try { p = JSON.parse(e.data); } catch { return; }
      this.hub.message(c, p, Date.now());
    });
    const gone = () => this.hub.leave(c);
    socket.addEventListener("close", gone); socket.addEventListener("error", gone);
    return new Response(null, { status: 101, webSocket: client });
  }
}

// 사진 게시판: 모든 캠퍼스가 같이 쓰는 Durable Object 하나("global"), SQLite에 사진과 정보를 둔다(R2 버킷을 따로 만들 필요 없음)
class SqlStore {
  constructor(sql) {
    this.sql = sql;
    sql.exec(`CREATE TABLE IF NOT EXISTS photo (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER, school TEXT, name TEXT, caption TEXT, place TEXT, w INTEGER, h INTEGER, who TEXT, del TEXT, hidden INTEGER DEFAULT 0, img BLOB)`);
    sql.exec(`CREATE INDEX IF NOT EXISTS photo_school ON photo(school, id)`);
    sql.exec(`CREATE TABLE IF NOT EXISTS report (id INTEGER, who TEXT, PRIMARY KEY (id, who))`);
    sql.exec(`CREATE TABLE IF NOT EXISTS hit (who TEXT, at INTEGER)`);
  }
  insert(r, bytes) {
    this.sql.exec("INSERT INTO photo (at, school, name, caption, place, w, h, who, del, hidden, img) VALUES (?,?,?,?,?,?,?,?,?,0,?)", r.at, r.school, r.name, r.caption, r.place, r.w, r.h, r.who, r.del, bytes.buffer);
    return this.sql.exec("SELECT last_insert_rowid() AS id").one().id;
  }
  list({ school, before, limit, all }) {
    const w = [], a = [];
    if (school) { w.push("school = ?"); a.push(school); }
    if (before) { w.push("id < ?"); a.push(before); }
    if (!all) w.push("hidden = 0");
    return this.sql.exec(`SELECT id, at, school, name, caption, place, w, h, hidden FROM photo ${w.length ? "WHERE " + w.join(" AND ") : ""} ORDER BY id DESC LIMIT ?`, ...a, limit).toArray();
  }
  image(id) { const r = this.sql.exec("SELECT img FROM photo WHERE id = ?", id).toArray()[0]; return r ? r.img : null; }
  meta(id) { return this.sql.exec("SELECT id, del, hidden FROM photo WHERE id = ?", id).toArray()[0] || null; }
  remove(id) { this.sql.exec("DELETE FROM report WHERE id = ?", id); this.sql.exec("DELETE FROM photo WHERE id = ?", id); return true; }
  count() { return this.sql.exec("SELECT COUNT(*) AS n FROM photo").one().n; }
  oldest(n) { return this.sql.exec("SELECT id FROM photo ORDER BY id ASC LIMIT ?", n).toArray().map(r => r.id); }
  report(id, who) {
    this.sql.exec("INSERT OR IGNORE INTO report (id, who) VALUES (?, ?)", id, who);
    const n = this.sql.exec("SELECT COUNT(*) AS n FROM report WHERE id = ?", id).one().n;
    if (n >= 3) this.sql.exec("UPDATE photo SET hidden = 1 WHERE id = ?", id);
    return n;
  }
  hits(who, since) { return this.sql.exec("SELECT at FROM hit WHERE who = ? AND at >= ?", who, since).toArray().map(r => r.at); }
  allHits(since) { this.sql.exec("DELETE FROM hit WHERE at < ?", since - 86400000); return this.sql.exec("SELECT COUNT(*) AS n FROM hit WHERE at >= ?", since).one().n; }
  hit(who, at) { this.sql.exec("INSERT INTO hit (who, at) VALUES (?, ?)", who, at); }
}
export class PhotoWall {
  constructor(state, env) { this.core = new PhotoCore(new SqlStore(state.storage.sql), env.PHOTO_ADMIN); }
  async fetch(req) { return handlePhotos(this.core, req, req.headers.get("CF-Connecting-IP")); }
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === "/health") return Response.json({ ok: true });
    if (url.pathname === "/presence") {
      if (req.method === "OPTIONS") return new Response(null, { headers: { ...cors, "Access-Control-Allow-Methods": "GET" } });
      return env.CHAT.get(env.CHAT.idFromName("global")).fetch(req);
    }
    if (url.pathname === "/photos" || url.pathname.startsWith("/photos/")) return env.PHOTOS.get(env.PHOTOS.idFromName("global")).fetch(req);
    if (url.pathname !== "/ws") return new Response("campus rpg room server", { status: 404 });
    if (url.searchParams.get("chat") === "1") return env.CHAT.get(env.CHAT.idFromName("global")).fetch(req);
    const key = (url.searchParams.get("room") || "campus").toLowerCase();
    if (!ROOM.test(key)) return new Response("invalid room", { status: 400 });
    return env.ROOMS.get(env.ROOMS.idFromName(key)).fetch(req);
  }
};
