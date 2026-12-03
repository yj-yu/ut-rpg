// chat.js: 모든 캠퍼스가 함께 쓰는 채팅방 하나(전체 채널). Cloudflare에서는 ChatHub Durable Object 하나, 로컬에서는 index.js가 쓴다.
// 들어오는 말 {t:"say", text, school, room?} → 모두에게 {t:"chat", id, at, name, color, school, room, text}.
// 접속하면 최근 80개({t:"history", list})와 접속자 수({t:"who", n, schools:{id:n}})를 받는다.
// 친구 쪽지 {t:"dm", to:여권 id, text} → 받는 사람이 나를 친구로 더해 뒀을 때만 {t:"dm"}, 보낸 쪽에 {t:"dmSent", ok}.
// 마음 {t:"heart", id} → 모두에게 {t:"heart", id, n}, 말한 사람에게 {t:"hearted", id, n}. 한 사람이 한 말에 한 번, 0.7초에 한 번, 자기 말은 안 됨.
// 신고 {t:"report", id} → 서로 다른 주소 셋이면 30분 말 막기와 {t:"hide", k}. 말마다 보낸 사람 열쇠 k(소금 섞은 해시)가 붙는다.
// 캠퍼스 쪽지 {t:"note", x, z, text} → 그 캠퍼스 사람들에게 {t:"noteNew", note}. 접속하면 그 캠퍼스 쪽지 {t:"notes", list}.
//   쪽지는 60자, 24시간 뒤 사라짐, 한 사람(여권 열쇠와 주소 열쇠 각각) 하루 3장, 캠퍼스마다 최근 60장. {t:"noteLike", id}(한 사람 한 번),
//   {t:"noteDel", id}(쓴 사람만), {t:"noteReport", id}(서로 다른 주소 셋이면 지움) → {t:"noteGone", id}. 말 막힌 사람은 못 붙인다.
//   답글 {t:"noteReply", id, text}(40자, 쪽지마다 5개, 하루 10개) → {t:"noteReplied", id, re}. {t:"noteReport", id, re:번호}는 답글 하나(셋이면, 쓴 사람은 바로 지움).
// 지키는 것: 글 200자, 이름 12자, 1.5초에 한 번, 1분에 20번. 제어문자와 꺾쇠는 지운다(표시도 textContent로만).
const clean = (s, n) => String(s == null ? "" : s).replace(/[\u0000-\u001f\u007f<>]/g, "").trim().slice(0, n);
const ID = /^[a-z0-9-]{2,24}$/;
const COLOR = /^#[0-9a-f]{6}$/i;

// 이번 주 열쇠: 한국 시각 월요일 날짜("2026-11-30"). 허브의 주간 축제와 같은 주.
export function weekKey(now) {
  const d = new Date(now + 9 * 3600000), day = (d.getUTCDay() + 6) % 7;
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day)).toISOString().slice(0, 10);
}
// 방문 기록(같이 쌓는 이번 주 숫자). 순위가 아니라 합계와 캠퍼스별 숫자만 낸다.
// 같은 여권(pid)이 같은 캠퍼스에 같은 주에 여러 번 와도 한 번. 접속 주소마다 한 주 30번까지만 새로 센다.
export class MemoryVisits {
  constructor() { this.seen = new Set(); this.n = new Map(); }
  add(week, school, pid) {
    const k = week + "|" + school + "|" + pid; if (this.seen.has(k)) return false;
    this.seen.add(k); const c = week + "|" + school; this.n.set(c, (this.n.get(c) || 0) + 1); return true;
  }
  counts(week) { const o = {}; for (const [k, v] of this.n) { const [w, s] = k.split("|"); if (w === week) o[s] = v; } return o; }
}
// 캠퍼스 쪽지 저장소(로컬은 메모리, Cloudflare는 worker.js SqlNotes). 하루 = 24시간.
export const NOTE_TTL = 86400000;
export class MemoryNotes {
  constructor() { this.list = []; this.seq = 0; }
  add(n) { n.id = ++this.seq; this.list.push(n); return n.id; }
  bySchool(school, now) { this.list = this.list.filter(n => now - n.at < NOTE_TTL); return this.list.filter(n => n.school === school).slice(-60); }
  get(id) { return this.list.find(n => n.id === id) || null; }
  remove(id) { this.list = this.list.filter(n => n.id !== id); }
  like(id) { const n = this.get(id); if (n) n.likes = (n.likes || 0) + 1; return n ? n.likes : 0; }
  countBy(k, since) { return this.list.filter(n => (n.k === k || n.ip === k) && n.at > since).length; }
  setRe(id, re) { const n = this.get(id); if (n) n.re = re; }
}
const PID = /^[a-z0-9]{6,24}$/;
// 보낸 사람 열쇠: 여권 id나 접속 주소를 이 서버만 아는 소금과 섞어 만든 짧은 글자(원래 값은 드러나지 않는다). 숨기기와 신고에 쓴다.
const SALT = Math.random().toString(36).slice(2);
function key(s) { let h = 2166136261; for (const ch of SALT + s) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; } return h.toString(36); }

// 쪽지를 밖으로 보낼 때는 보낸 사람 열쇠(k, ip)를 빼고, 받는 사람 것인지만 mine으로 알린다(지우기 단추).
const reOf = n => { if (Array.isArray(n.re)) return n.re; try { const a = JSON.parse(n.re || "[]"); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
const pubRe = re => re.map(r => ({ name: r.name, text: r.text, at: r.at }));
const pub = (n, c) => ({ id: n.id, at: n.at, x: n.x, z: n.z, name: n.name, color: n.color, text: n.text, likes: n.likes || 0, re: pubRe(reOf(n)), mine: !!c && (n.k === c.k) });
export class ChatHubCore {
  constructor(visits = new MemoryVisits(), notes = new MemoryNotes()) { this.notes = notes; this.noteVotes = new Map(); this.muted = new Map(); this.reports = new Map(); this.clients = new Set(); this.history = []; this.hearts = new Map(); this.seq = 0; this.visits = visits; this.perIp = new Map(); this.ipWeek = ""; this.cache = null; }
  visit(school, pid, ip, now) {
    if (school === "hub" || !PID.test(pid || "")) return;
    const week = weekKey(now);
    if (this.ipWeek !== week) { this.ipWeek = week; this.perIp.clear(); }
    const who = String(ip || "?"), used = this.perIp.get(who) || 0;
    if (used >= 30) return;
    try { if (this.visits.add(week, school, pid)) { this.perIp.set(who, used + 1); this.cache = null; } } catch (e) { /* 저장 실패는 채팅을 막지 않는다 */ }
  }
  // GET /presence: 지금 캠퍼스별 접속자와 이번 주 방문 수. 허브 카드와 지도가 30초마다 읽는다.
  presence(now) {
    if (this.cache && now - this.cache.at < 10000) return this.cache.body;
    const schools = {}, plaza = {}; let n = 0;
    for (const c of this.clients) if (c.school !== "hub") { schools[c.school] = (schools[c.school] || 0) + 1; n++; if (c.room === "plaza") plaza[c.school] = (plaza[c.school] || 0) + 1; }
    const week = weekKey(now); let visits = {};
    try { visits = this.visits.counts(week); } catch (e) { visits = {}; }
    let total = 0; for (const k in visits) total += visits[k];
    const body = { at: now, n, schools, plaza, week: { id: week, visits, total } }; // plaza: 광장 방에 있는 사람(친구끼리 방은 세지 않는다)
    this.cache = { at: now, body }; return body;
  }
  join(send, params, now, ip) {
    const c = {
      send, name: clean(params.get("name"), 12) || "학생", color: COLOR.test(params.get("color") || "") ? params.get("color") : "#5b8def",
      school: ID.test(params.get("school") || "") ? params.get("school") : "hub", room: clean(params.get("room"), 24).toLowerCase(), last: 0, minute: now, count: 0,
      pid: PID.test(params.get("pid") || "") ? params.get("pid") : "", hide: params.get("hide") === "1", friends: null, lastFriends: 0, lastReport: -Infinity, lastHeart: -Infinity, lastNote: -Infinity
    };
    c.ipKey = key("ip:" + (ip || Math.random())); c.k = c.pid ? key("p:" + c.pid) : c.ipKey;
    this.clients.add(c); this.cache = null;
    this.visit(c.school, params.get("pid"), ip, now);
    send({ t: "history", list: this.history });
    if (c.school !== "hub") try { send({ t: "notes", list: this.notes.bySchool(c.school, now).map(n => pub(n, c)) }); } catch (e) { /* 쪽지 저장소 문제는 채팅을 막지 않는다 */ }
    this.who(); this.moved(c);
    return c;
  }
  leave(c) { if (this.clients.delete(c)) { this.cache = null; this.who(); this.moved(c); } }
  // 친구: 여권 id(친구 코드)를 아는 사람만 그 사람이 지금 어느 캠퍼스, 어느 방에 있는지 본다. 숨기기(hide)를 켜면 안 보인다.
  where(c) {
    if (!c.friends) return;
    const seen = new Map();
    for (const o of this.clients) if (o !== c && o.pid && !o.hide && c.friends.has(o.pid)) seen.set(o.pid, [o.pid, o.name, o.school, o.room]);
    c.send({ t: "where", list: [...seen.values()] });
  }
  moved(who) { if (!who.pid) return; for (const c of this.clients) if (c !== who && c.friends && c.friends.has(who.pid)) this.where(c); }
  who() {
    const schools = {};
    for (const c of this.clients) schools[c.school] = (schools[c.school] || 0) + 1;
    this.broadcast({ t: "who", n: this.clients.size, schools });
  }
  broadcast(m) { for (const c of this.clients) c.send(m); }
  isMuted(c, now) { return (this.muted.get(c.k) || 0) > now || (this.muted.get(c.ipKey) || 0) > now; }
  // 신고: 서로 다른 세 사람(접속 주소 기준)이 10분 안에 같은 사람의 말을 신고하면 30분 동안 말을 못 하고, 그 사람 말은 기록에서 지운다.
  report(c, id, now) {
    if (now - c.lastReport < 5000) return c.send({ t: "slow" });
    c.lastReport = now;
    const m = this.history.find(x => x.id === id); if (!m || !m.k || m.k === c.k) return;
    const from = [...this.clients].find(o => o.k === m.k);
    let r = this.reports.get(m.k); if (!r || now - r.at > 600000) { r = { at: now, who: new Set() }; this.reports.set(m.k, r); }
    r.who.add(c.ipKey); c.send({ t: "reported", id });
    if (r.who.size >= 3) {
      const until = now + 1800000; this.muted.set(m.k, until); if (from) this.muted.set(from.ipKey, until);
      this.reports.delete(m.k); this.history = this.history.filter(x => x.k !== m.k);
      this.broadcast({ t: "hide", k: m.k });
    }
    if (this.reports.size > 500) for (const [k, v] of this.reports) if (now - v.at > 600000) this.reports.delete(k);
    if (this.muted.size > 500) for (const [k, v] of this.muted) if (v < now) this.muted.delete(k);
  }
  heart(c, id, now) {
    if (now - c.lastHeart < 700) return;
    const m = this.history.find(x => x.id === id); if (!m || !m.k || m.k === c.k) return;
    let who = this.hearts.get(id); if (!who) { who = new Set(); this.hearts.set(id, who); }
    if (who.has(c.k) || who.has(c.ipKey) || who.size >= 999) return;
    c.lastHeart = now; who.add(c.k); who.add(c.ipKey); m.h = (m.h || 0) + 1;
    this.broadcast({ t: "heart", id, n: m.h });
    for (const o of this.clients) if (o.k === m.k) o.send({ t: "hearted", id, n: m.h, text: m.text.slice(0, 40) });
    if (this.hearts.size > 120) { const keep = new Set(this.history.map(x => x.id)); for (const k of this.hearts.keys()) if (!keep.has(k)) this.hearts.delete(k); }
  }
  // 캠퍼스 쪽지: 같은 캠퍼스 사람에게만 보낸다
  toSchool(school, m) { for (const o of this.clients) if (o.school === school) o.send(m); }
  note(c, p, now) {
    if (c.school === "hub") return;
    const id = Number(p.id);
    if (p.t === "note") {
      if (this.isMuted(c, now)) return c.send({ t: "muted", until: Math.max(this.muted.get(c.k) || 0, this.muted.get(c.ipKey) || 0) });
      const text = clean(p.text, 60), x = Number(p.x), z = Number(p.z);
      if (!text || !Number.isFinite(x) || !Number.isFinite(z) || Math.abs(x) > 5000 || Math.abs(z) > 5000) return;
      if (now - c.lastNote < 10000) return c.send({ t: "slow" });
      const since = now - NOTE_TTL;
      if (this.notes.countBy(c.k, since) >= 3 || this.notes.countBy(c.ipKey, since) >= 3) return c.send({ t: "noteLimit" });
      c.lastNote = now;
      const n = { at: now, school: c.school, x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10, name: c.name, color: c.color, text, likes: 0, k: c.k, ip: c.ipKey };
      this.notes.add(n);
      for (const o of this.clients) if (o.school === c.school) o.send({ t: "noteNew", note: pub(n, o) });
      return;
    }
    const n = this.notes.get(id); if (!n || n.school !== c.school) return;
    if (p.t === "noteDel") { if (n.k !== c.k && n.ip !== c.ipKey) return; this.notes.remove(id); return this.toSchool(n.school, { t: "noteGone", id }); }
    let v = this.noteVotes.get(id); if (!v) { v = { like: new Set(), report: new Set(), re: new Map() }; this.noteVotes.set(id, v); }
    if (p.t === "noteReply") { // 답글: 한 줄 40자, 쪽지마다 5개, 한 사람 8초에 한 번, 하루 10개
      if (this.isMuted(c, now)) return c.send({ t: "muted", until: Math.max(this.muted.get(c.k) || 0, this.muted.get(c.ipKey) || 0) });
      const text = clean(p.text, 40); if (!text) return;
      if (now - (c.lastReply ?? -Infinity) < 8000) return c.send({ t: "slow" });
      const day = Math.floor(now / NOTE_TTL), cnt = this.replyCount || (this.replyCount = new Map());
      if (cnt.day !== day) { cnt.clear(); cnt.day = day; }
      if ((cnt.get(c.k) || 0) >= 10 || (cnt.get(c.ipKey) || 0) >= 10) return c.send({ t: "noteLimit" });
      const re = reOf(n); if (re.length >= 5) return c.send({ t: "noteFull", id });
      c.lastReply = now; cnt.set(c.k, (cnt.get(c.k) || 0) + 1); cnt.set(c.ipKey, (cnt.get(c.ipKey) || 0) + 1);
      re.push({ name: c.name, text, at: now, k: c.k, ip: c.ipKey }); this.notes.setRe(id, re);
      this.toSchool(n.school, { t: "noteReplied", id, re: pubRe(re) });
      for (const o of this.clients) if (o.k === n.k && o !== c) o.send({ t: "noteRepliedMine", id, name: c.name, text, note: n.text.slice(0, 40) });
      return;
    }
    if (this.noteVotes.size > 2000) for (const k of this.noteVotes.keys()) { if (!this.notes.get(k)) this.noteVotes.delete(k); }
    if (p.t === "noteLike") {
      if (n.k === c.k || v.like.has(c.k) || v.like.has(c.ipKey)) return;
      v.like.add(c.k); v.like.add(c.ipKey); const likes = this.notes.like(id);
      this.toSchool(n.school, { t: "noteLiked", id, likes });
      for (const o of this.clients) if (o.k === n.k && o !== c) o.send({ t: "noteLikedMine", id, likes, text: n.text });
      return;
    }
    if (p.t === "noteReport") {
      if (now - c.lastReport < 5000) return c.send({ t: "slow" });
      if (Number.isInteger(p.re)) { // 답글 하나 신고: 서로 다른 주소 셋이면 그 답글만 지운다
        const re = reOf(n), r = re[p.re]; if (!r) return;
        c.lastReport = now; const key = r.at + "|" + r.text; let s = v.re.get(key); if (!s) v.re.set(key, s = new Set()); s.add(c.ipKey); c.send({ t: "noteReported", id });
        if (s.size >= 3 || r.k === c.k) { re.splice(p.re, 1); this.notes.setRe(id, re); this.toSchool(n.school, { t: "noteReplied", id, re: pubRe(re) }); }
        return;
      }
      c.lastReport = now; v.report.add(c.ipKey); c.send({ t: "noteReported", id });
      if (v.report.size >= 3) { this.notes.remove(id); this.toSchool(n.school, { t: "noteGone", id }); }
    }
  }
  message(c, p, now) {
    if (!p || typeof p !== "object") return;
    if (p.t === "hello") { // 이름, 방이 바뀌었을 때
      if (typeof p.name === "string" && clean(p.name, 12)) c.name = clean(p.name, 12);
      if (typeof p.room === "string") c.room = clean(p.room, 24).toLowerCase();
      if (COLOR.test(p.color || "")) c.color = p.color;
      if (typeof p.hide === "boolean") c.hide = p.hide;
      this.moved(c);
      return;
    }
    if (p.t === "friends") { // 친구 코드 목록(40개까지), 2초에 한 번
      if (!Array.isArray(p.pids) || now - c.lastFriends < 2000) return;
      c.lastFriends = now; c.friends = new Set(p.pids.filter(x => typeof x === "string" && PID.test(x)).slice(0, 40));
      return this.where(c);
    }
    if (p.t === "report") return this.report(c, p.id, now);
    if (p.t === "note" || p.t === "noteLike" || p.t === "noteDel" || p.t === "noteReport" || p.t === "noteReply") { try { return this.note(c, p, now); } catch (e) { return; } }
    if (p.t === "heart") return this.heart(c, p.id, now);
    if (p.t !== "say" && p.t !== "dm") return;
    if (this.isMuted(c, now)) return c.send({ t: "muted", until: Math.max(this.muted.get(c.k) || 0, this.muted.get(c.ipKey) || 0) });
    const text = clean(p.text, 200); if (!text) return;
    if (now - c.last < 1500) return c.send({ t: "slow" });
    if (now - c.minute > 60000) { c.minute = now; c.count = 0; }
    if (++c.count > 20) return c.send({ t: "slow" });
    c.last = now;
    if (p.t === "dm") { // 친구 쪽지: 받는 사람이 보낸 사람을 친구로 더해 둔 경우에만, 지금 접속한 곳으로만(저장하지 않는다)
      if (!c.pid || !PID.test(p.to || "") || p.to === c.pid) return;
      let n = 0;
      const m = { t: "dm", at: now, k: c.k, from: c.pid, name: c.name, color: c.color, school: c.school, text };
      if (p.inv && c.room) m.inv = c.room; // 방 초대: 방 이름은 보낸 사람이 지금 든 방(서버가 아는 값)만
      for (const o of this.clients) if (o.pid === p.to && o.friends && o.friends.has(c.pid)) { o.send(m); n++; }
      return c.send({ t: "dmSent", to: p.to, ok: n > 0, text });
    }
    const m = { t: "chat", id: ++this.seq, at: now, name: c.name, color: c.color, school: c.school, room: c.room, text, k: c.k };
    this.history.push(m); if (this.history.length > 80) this.history.shift();
    this.broadcast(m);
  }
}
