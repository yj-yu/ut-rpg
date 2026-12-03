// chat.js: 모든 캠퍼스가 함께 쓰는 채팅방 하나(전체 채널). Cloudflare에서는 ChatHub Durable Object 하나, 로컬에서는 index.js가 쓴다.
// 들어오는 말 {t:"say", text, school, room?} → 모두에게 {t:"chat", id, at, name, color, school, room, text}.
// 접속하면 최근 80개({t:"history", list})와 접속자 수({t:"who", n, schools:{id:n}})를 받는다.
// 친구 쪽지 {t:"dm", to:여권 id, text} → 받는 사람이 나를 친구로 더해 뒀을 때만 {t:"dm"}, 보낸 쪽에 {t:"dmSent", ok}.
// 마음 {t:"heart", id} → 모두에게 {t:"heart", id, n}, 말한 사람에게 {t:"hearted", id, n}. 한 사람이 한 말에 한 번, 0.7초에 한 번, 자기 말은 안 됨.
// 신고 {t:"report", id} → 서로 다른 주소 셋이면 30분 말 막기와 {t:"hide", k}. 말마다 보낸 사람 열쇠 k(소금 섞은 해시)가 붙는다.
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
const PID = /^[a-z0-9]{6,24}$/;
// 보낸 사람 열쇠: 여권 id나 접속 주소를 이 서버만 아는 소금과 섞어 만든 짧은 글자(원래 값은 드러나지 않는다). 숨기기와 신고에 쓴다.
const SALT = Math.random().toString(36).slice(2);
function key(s) { let h = 2166136261; for (const ch of SALT + s) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; } return h.toString(36); }

export class ChatHubCore {
  constructor(visits = new MemoryVisits()) { this.muted = new Map(); this.reports = new Map(); this.clients = new Set(); this.history = []; this.hearts = new Map(); this.seq = 0; this.visits = visits; this.perIp = new Map(); this.ipWeek = ""; this.cache = null; }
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
    const schools = {}; let n = 0;
    for (const c of this.clients) if (c.school !== "hub") { schools[c.school] = (schools[c.school] || 0) + 1; n++; }
    const week = weekKey(now); let visits = {};
    try { visits = this.visits.counts(week); } catch (e) { visits = {}; }
    let total = 0; for (const k in visits) total += visits[k];
    const body = { at: now, n, schools, week: { id: week, visits, total } };
    this.cache = { at: now, body }; return body;
  }
  join(send, params, now, ip) {
    const c = {
      send, name: clean(params.get("name"), 12) || "학생", color: COLOR.test(params.get("color") || "") ? params.get("color") : "#5b8def",
      school: ID.test(params.get("school") || "") ? params.get("school") : "hub", room: clean(params.get("room"), 24).toLowerCase(), last: 0, minute: now, count: 0,
      pid: PID.test(params.get("pid") || "") ? params.get("pid") : "", hide: params.get("hide") === "1", friends: null, lastFriends: 0, lastReport: -Infinity, lastHeart: -Infinity
    };
    c.ipKey = key("ip:" + (ip || Math.random())); c.k = c.pid ? key("p:" + c.pid) : c.ipKey;
    this.clients.add(c); this.cache = null;
    this.visit(c.school, params.get("pid"), ip, now);
    send({ t: "history", list: this.history });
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
      for (const o of this.clients) if (o.pid === p.to && o.friends && o.friends.has(c.pid)) { o.send(m); n++; }
      return c.send({ t: "dmSent", to: p.to, ok: n > 0, text });
    }
    const m = { t: "chat", id: ++this.seq, at: now, name: c.name, color: c.color, school: c.school, room: c.room, text, k: c.k };
    this.history.push(m); if (this.history.length > 80) this.history.shift();
    this.broadcast(m);
  }
}
