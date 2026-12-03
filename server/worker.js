// Cloudflare Worker + Durable Object: 학교 RPG 여러 곳이 함께 쓰는 멀티플레이 서버.
// 방 하나가 Durable Object 하나다. 방 코드는 "<학교 id>-<방 이름>"(net.js가 붙인다)이라 학교끼리 섞이지 않는다.
// 방 규칙(위치 중계, 차 점유, 주먹, 체력, 부활)은 Node 서버와 같은 room.js를 쓴다.
import { Room } from "./room.js";
import { ChatHubCore } from "./chat.js";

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
export class ChatHub {
  constructor(state) { this.state = state; this.hub = new ChatHubCore(); }
  async fetch(req) {
    if (req.headers.get("Upgrade") !== "websocket") return new Response("expected websocket", { status: 426 });
    const params = new URL(req.url).searchParams;
    const [client, socket] = Object.values(new WebSocketPair());
    socket.accept();
    const send = m => { try { socket.send(JSON.stringify(m)); } catch { /* 닫힌 소켓 */ } };
    const c = this.hub.join(send, params, Date.now());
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

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === "/health") return Response.json({ ok: true });
    if (url.pathname !== "/ws") return new Response("campus rpg room server", { status: 404 });
    if (url.searchParams.get("chat") === "1") return env.CHAT.get(env.CHAT.idFromName("global")).fetch(req);
    const key = (url.searchParams.get("room") || "campus").toLowerCase();
    if (!ROOM.test(key)) return new Response("invalid room", { status: 400 });
    return env.ROOMS.get(env.ROOMS.idFromName(key)).fetch(req);
  }
};
