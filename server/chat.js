// chat.js: 모든 캠퍼스가 함께 쓰는 채팅방 하나(전체 채널). Cloudflare에서는 ChatHub Durable Object 하나, 로컬에서는 index.js가 쓴다.
// 들어오는 말 {t:"say", text, school, room?} → 모두에게 {t:"chat", id, at, name, color, school, room, text}.
// 접속하면 최근 80개({t:"history", list})와 접속자 수({t:"who", n, schools:{id:n}})를 받는다.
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

export class ChatHubCore {
  constructor(visits = new MemoryVisits()) { this.clients = new Set(); this.history = []; this.seq = 0; this.visits = visits; this.perIp = new Map(); this.ipWeek = ""; this.cache = null; }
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
      school: ID.test(params.get("school") || "") ? params.get("school") : "hub", room: clean(params.get("room"), 24).toLowerCase(), last: 0, minute: now, count: 0
    };
    this.clients.add(c); this.cache = null;
    this.visit(c.school, params.get("pid"), ip, now);
    send({ t: "history", list: this.history });
    this.who();
    return c;
  }
  leave(c) { if (this.clients.delete(c)) { this.cache = null; this.who(); } }
  who() {
    const schools = {};
    for (const c of this.clients) schools[c.school] = (schools[c.school] || 0) + 1;
    this.broadcast({ t: "who", n: this.clients.size, schools });
  }
  broadcast(m) { for (const c of this.clients) c.send(m); }
  message(c, p, now) {
    if (!p || typeof p !== "object") return;
    if (p.t === "hello") { // 이름, 방이 바뀌었을 때
      if (typeof p.name === "string" && clean(p.name, 12)) c.name = clean(p.name, 12);
      if (typeof p.room === "string") c.room = clean(p.room, 24).toLowerCase();
      if (COLOR.test(p.color || "")) c.color = p.color;
      return;
    }
    if (p.t !== "say") return;
    const text = clean(p.text, 200); if (!text) return;
    if (now - c.last < 1500) return c.send({ t: "slow" });
    if (now - c.minute > 60000) { c.minute = now; c.count = 0; }
    if (++c.count > 20) return c.send({ t: "slow" });
    c.last = now;
    const m = { t: "chat", id: ++this.seq, at: now, name: c.name, color: c.color, school: c.school, room: c.room, text };
    this.history.push(m); if (this.history.length > 80) this.history.shift();
    this.broadcast(m);
  }
}
