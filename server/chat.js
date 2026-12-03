// chat.js: 모든 캠퍼스가 함께 쓰는 채팅방 하나(전체 채널). Cloudflare에서는 ChatHub Durable Object 하나, 로컬에서는 index.js가 쓴다.
// 들어오는 말 {t:"say", text, school, room?} → 모두에게 {t:"chat", id, at, name, color, school, room, text}.
// 접속하면 최근 80개({t:"history", list})와 접속자 수({t:"who", n, schools:{id:n}})를 받는다.
// 지키는 것: 글 200자, 이름 12자, 1.5초에 한 번, 1분에 20번. 제어문자와 꺾쇠는 지운다(표시도 textContent로만).
const clean = (s, n) => String(s == null ? "" : s).replace(/[\u0000-\u001f\u007f<>]/g, "").trim().slice(0, n);
const ID = /^[a-z0-9-]{2,24}$/;
const COLOR = /^#[0-9a-f]{6}$/i;

export class ChatHubCore {
  constructor() { this.clients = new Set(); this.history = []; this.seq = 0; }
  join(send, params, now) {
    const c = {
      send, name: clean(params.get("name"), 12) || "학생", color: COLOR.test(params.get("color") || "") ? params.get("color") : "#5b8def",
      school: ID.test(params.get("school") || "") ? params.get("school") : "hub", room: clean(params.get("room"), 24).toLowerCase(), last: 0, minute: now, count: 0
    };
    this.clients.add(c);
    send({ t: "history", list: this.history });
    this.who();
    return c;
  }
  leave(c) { if (this.clients.delete(c)) this.who(); }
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
