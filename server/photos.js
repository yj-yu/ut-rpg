// photos.js: 캠퍼스 사진 게시판. 게임에서 찍은 사진을 올리고(POST /photos), 허브와 게임 갤러리가 목록을 본다(GET /photos).
// Cloudflare에서는 PhotoWall Durable Object 하나(SQLite)에, 로컬에서는 index.js가 메모리 저장소로 같은 규칙을 쓴다.
// 지키는 것
//   - 크기: JPEG만, 600KB 이하, 가로세로 2048 이하는 게임이 줄여서 보낸다(서버는 바이트와 머리 표시만 본다)
//   - 속도: 같은 접속 주소(해시)마다 30초에 한 장, 하루 15장. 전체 하루 1500장
//   - 보관: 최근 3000장만 남기고 오래된 것부터 지운다
//   - 지우기: 올린 사람은 받은 지우기 토큰으로, 관리자는 PHOTO_ADMIN 비밀값(Cloudflare 변수, 저장소에 쓰지 않음)으로
//   - 신고: 서로 다른 주소 3곳이 신고하면 목록에서 숨긴다(관리자는 ?all=1로 본다)
export const LIMITS = { bytes: 600 * 1024, gapMs: 30000, perDay: 15, allDay: 1500, keep: 3000, hideAt: 3, caption: 80, name: 12, place: 40 };
const clean = (s, n) => String(s == null ? "" : s).replace(/[\u0000-\u001f\u007f<>]/g, "").trim().slice(0, n);
const ID = /^[a-z0-9-]{2,24}$/;
const DAY = 86400000;

export async function sha(s) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
}
const token = () => [...crypto.getRandomValues(new Uint8Array(16))].map(x => x.toString(16).padStart(2, "0")).join("");
export function decodeJpeg(dataUrl) {
  const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl || ""));
  if (!m || m[1].length > Math.ceil(LIMITS.bytes / 3) * 4 + 8) return null;
  const bin = atob(m[1]), out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  if (out.length < 200 || out.length > LIMITS.bytes || out[0] !== 0xff || out[1] !== 0xd8 || out[2] !== 0xff) return null;
  return out;
}

// 저장소 모양(메모리와 SQLite가 같이 따른다)
//   insert(row, bytes) / list({school, before, limit, all}) / image(id) / meta(id) / remove(id) / count() / oldest(n)
//   report(id, who) -> 신고한 서로 다른 주소 수 / hits(who, since) / allHits(since) / hit(who, at)
export class MemoryStore {
  constructor() { this.rows = new Map(); this.bytes = new Map(); this.reports = new Map(); this.log = []; this.seq = 0; }
  insert(row, bytes) { row.id = ++this.seq; this.rows.set(row.id, row); this.bytes.set(row.id, bytes); return row.id; }
  list({ school, before, limit, all }) {
    return [...this.rows.values()].filter(r => (!school || r.school === school) && (!before || r.id < before) && (all || !r.hidden))
      .sort((a, b) => b.id - a.id).slice(0, limit);
  }
  image(id) { return this.bytes.get(id) || null; }
  meta(id) { return this.rows.get(id) || null; }
  remove(id) { this.bytes.delete(id); this.reports.delete(id); return this.rows.delete(id); }
  count() { return this.rows.size; }
  oldest(n) { return [...this.rows.keys()].sort((a, b) => a - b).slice(0, n); }
  report(id, who) { const s = this.reports.get(id) || new Set(); s.add(who); this.reports.set(id, s); if (s.size >= LIMITS.hideAt) this.rows.get(id).hidden = 1; return s.size; }
  hits(who, since) { return this.log.filter(h => h.who === who && h.at >= since).map(h => h.at); }
  allHits(since) { this.log = this.log.filter(h => h.at >= since - DAY); return this.log.filter(h => h.at >= since).length; }
  hit(who, at) { this.log.push({ who, at }); }
}

const pub = r => ({ id: r.id, at: r.at, school: r.school, name: r.name, caption: r.caption, place: r.place, w: r.w, h: r.h, hidden: r.hidden ? 1 : undefined });

export class PhotoCore {
  constructor(store, admin) { this.store = store; this.admin = admin || ""; }
  isAdmin(key) { return !!this.admin && typeof key === "string" && key.length >= 12 && key === this.admin; }
  async upload(body, who, now) {
    if (!body || typeof body !== "object") return [400, { error: "bad body" }];
    const bytes = decodeJpeg(body.img);
    if (!bytes) return [413, { error: "jpeg only, 600KB max" }];
    const school = ID.test(body.school || "") ? body.school : null;
    if (!school) return [400, { error: "school" }];
    const mine = await this.store.hits(who, now - DAY);
    if (mine.some(t => now - t < LIMITS.gapMs)) return [429, { error: "slow", wait: LIMITS.gapMs }];
    if (mine.length >= LIMITS.perDay) return [429, { error: "daily" }];
    if (await this.store.allHits(now - DAY) >= LIMITS.allDay) return [429, { error: "busy" }];
    const del = token();
    const row = {
      at: now, school, name: clean(body.name, LIMITS.name) || "학생", caption: clean(body.caption, LIMITS.caption), place: clean(body.place, LIMITS.place),
      w: Math.max(0, Math.min(4096, body.w | 0)), h: Math.max(0, Math.min(4096, body.h | 0)), who, del: await sha(del), hidden: 0
    };
    const id = await this.store.insert(row, bytes);
    await this.store.hit(who, now);
    const extra = (await this.store.count()) - LIMITS.keep;
    if (extra > 0) for (const old of await this.store.oldest(extra)) await this.store.remove(old);
    return [200, { id, del, photo: pub({ ...row, id }) }];
  }
  async list(q) {
    const school = ID.test(q.get("school") || "") ? q.get("school") : null;
    const before = Math.max(0, parseInt(q.get("before"), 10) || 0);
    const limit = Math.max(1, Math.min(60, parseInt(q.get("limit"), 10) || 24));
    const all = q.get("all") === "1" && this.isAdmin(q.get("key"));
    const rows = await this.store.list({ school, before, limit, all });
    return [200, { photos: rows.map(pub), more: rows.length === limit }];
  }
  async remove(id, body) {
    const r = await this.store.meta(id);
    if (!r) return [404, { error: "gone" }];
    const ok = this.isAdmin(body && body.key) || (body && typeof body.del === "string" && (await sha(body.del)) === r.del);
    if (!ok) return [403, { error: "not yours" }];
    await this.store.remove(id);
    return [200, { ok: true }];
  }
  async report(id, who) {
    const r = await this.store.meta(id);
    if (!r) return [404, { error: "gone" }];
    const n = await this.store.report(id, who);
    return [200, { ok: true, hidden: n >= LIMITS.hideAt }];
  }
}

// 요청 하나를 처리한다. Cloudflare와 Node가 같은 함수를 쓴다. who는 접속 주소의 해시(원래 주소는 저장하지 않는다).
const ORIGIN = /^https:\/\/yj-yu\.github\.io$|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
export async function handlePhotos(core, req, ip, now = Date.now()) {
  const url = new URL(req.url), origin = req.headers.get("Origin") || "";
  const cors = { "Access-Control-Allow-Origin": ORIGIN.test(origin) ? origin : "https://yj-yu.github.io", "Vary": "Origin",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type" };
  const json = (status, body, extra) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...cors, ...extra } });
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  const who = await sha("univ-photo:" + (ip || "?"));
  const img = /^\/photos\/(\d+)\.jpg$/.exec(url.pathname), act = /^\/photos\/(\d+)\/(delete|report)$/.exec(url.pathname);
  if (req.method === "GET" && img) {
    const bytes = await core.store.image(+img[1]);
    if (!bytes) return new Response("not found", { status: 404, headers: cors });
    return new Response(bytes, { headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff", ...cors } });
  }
  if (req.method === "GET" && url.pathname === "/photos") { const [s, b] = await core.list(url.searchParams); return json(s, b, { "Cache-Control": "public, max-age=20" }); }
  if (req.method !== "POST") return json(405, { error: "method" });
  if (origin && !ORIGIN.test(origin)) return json(403, { error: "origin" });
  const len = +(req.headers.get("Content-Length") || 0);
  if (len > LIMITS.bytes * 1.4 + 4096) return json(413, { error: "too big" });
  let body; try { const t = await req.text(); if (t.length > LIMITS.bytes * 1.4 + 4096) return json(413, { error: "too big" }); body = JSON.parse(t); } catch { body = null; }
  if (url.pathname === "/photos") { const [s, b] = await core.upload(body, who, now); return json(s, b); }
  if (act && act[2] === "delete") { const [s, b] = await core.remove(+act[1], body); return json(s, b); }
  if (act && act[2] === "report") { const [s, b] = await core.report(+act[1], who); return json(s, b); }
  return json(404, { error: "path" });
}
