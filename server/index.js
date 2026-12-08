import http from "node:http";
import { networkInterfaces } from "node:os";
import { createReadStream, promises as fs } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { WebSocket, WebSocketServer } from "ws";
import { ChatHubCore } from "./chat.js";
import { Room } from "./room.js";
import { MemoryStore, PhotoCore, handlePhotos } from "./photos.js";

const photos = new PhotoCore(new MemoryStore(), process.env.PHOTO_ADMIN);

const root = process.env.STATIC_ROOT ? path.resolve(process.env.STATIC_ROOT) + path.sep : fileURLToPath(new URL("../", import.meta.url)); // 다른 저장소(예: KAIST) 화면을 이 서버로 시험할 때 STATIC_ROOT
const types = { ".html":"text/html; charset=utf-8", ".css":"text/css", ".js":"text/javascript",
  ".json":"application/json", ".png":"image/png", ".jpg":"image/jpeg", ".svg":"image/svg+xml", ".webmanifest":"application/manifest+json", ".glb":"model/gltf-binary" };
// 루트의 모든 .css(gwanak-*.css, campus-mobile.css 등)도 낸다. 예전엔 ui.css만 내서 로컬 서버로 띄우면 판에 배경이 없고 단추가 겹쳐 보였다
const staticPath = /^(?:\/(?:index\.html|campus\.json|three\.min\.js|manifest\.webmanifest|favicon\.svg|[a-z][a-z0-9-]*\.(?:js|css|png))|\/content\/(?:[a-z0-9_-]+\/)*[a-z0-9_-]+\.(?:json|js|png|jpg)|\/avatar-assets\/(?:manifest\.json|anims-[mf]\.glb|parts\/[a-z0-9_-]+\.glb))$/i;
const server = http.createServer(async (req, res) => {
  let pathname;
  try { pathname = decodeURIComponent(new URL(req.url, "http://localhost").pathname); }
  catch { res.writeHead(400).end(); return; }
  if (pathname === "/photos" || pathname.startsWith("/photos/")) { // 사진 게시판(메모리, 껐다 켜면 사라짐)
    const chunks = []; let size = 0;
    for await (const c of req) { size += c.length; if (size > 1024 * 1024) { res.writeHead(413).end(); return; } chunks.push(c); }
    const body = ["GET", "HEAD", "OPTIONS"].includes(req.method) ? undefined : Buffer.concat(chunks);
    const r = await handlePhotos(photos, new Request(new URL(req.url, "http://localhost"), { method: req.method, headers: req.headers, body }), req.socket.remoteAddress);
    res.writeHead(r.status, Object.fromEntries(r.headers)).end(Buffer.from(await r.arrayBuffer()));
    return;
  }
  if (req.method !== "GET" && req.method !== "HEAD") { res.writeHead(405, {Allow:"GET, HEAD"}).end(); return; }
  if (pathname === "/lan-address") {
    const local = /^(?:localhost|127(?:\.\d+){3}|\[::1\])(?::\d+)?$/i.test(req.headers.host || "");
    const loopback = /^(?:::1|(?:::ffff:)?127(?:\.\d+){3})$/.test(req.socket.remoteAddress);
    if (!local || !loopback) { res.writeHead(404).end(); return; }
    const lan = Object.values(networkInterfaces()).flat().find(i => !i.internal && i.family === "IPv4");
    res.writeHead(200, {"Content-Type":"application/json", "Cache-Control":"no-store"}).end(JSON.stringify({host:lan?.address ?? null}));
    return;
  }
  if (pathname === "/presence") { res.writeHead(200, {"Content-Type":"application/json", "Access-Control-Allow-Origin":"*", "Cache-Control":"no-store"}).end(JSON.stringify(chat.presence(Date.now()))); return; }
  if (pathname === "/health") { res.writeHead(200, {"Content-Type":"application/json"}).end('{"ok":true}'); return; }
  if (pathname === "/") pathname = "/index.html";
  if (!staticPath.test(pathname)) { res.writeHead(404).end(); return; }
  const file = path.join(root, pathname);
  try {
    const stat = await fs.stat(file);
    if (!stat.isFile()) { res.writeHead(404).end(); return; }
    res.writeHead(200, {"Content-Type":types[path.extname(file)], "Content-Length":stat.size, "Cache-Control":"no-cache", "X-Content-Type-Options":"nosniff"});
    if (req.method === "HEAD") res.end();
    else createReadStream(file).on("error", () => res.destroy()).pipe(res);
  } catch { res.writeHead(404).end(); }
});

const rooms = new Map();
// 전체 채팅(모든 캠퍼스 한 채널): /ws?chat=1&name=&school=&room=&color=
const chat = new ChatHubCore();
function joinChat(socket, params, ip) {
  const send = m => { if (socket.readyState === WebSocket.OPEN && socket.bufferedAmount < 256 * 1024) socket.send(JSON.stringify(m)); };
  const c = chat.join(send, params, Date.now(), ip);
  socket.alive = true; socket.on("pong", () => { socket.alive = true; });
  socket.on("message", (data, binary) => { if (binary || data.length > 2048) return; let p; try { p = JSON.parse(data.toString()); } catch { return; } chat.message(c, p, Date.now()); });
  socket.on("close", () => chat.leave(c));
}
const wss = new WebSocketServer({ server, path:"/ws", maxPayload:80 * 1024, perMessageDeflate:false });
wss.on("connection", (socket, req) => {
  socket.on("error", () => socket.terminate());
  const params = new URL(req.url, "http://localhost").searchParams;
  if (params.get("chat") === "1") return joinChat(socket, params, req.socket.remoteAddress);
  const key = (params.get("room") || "campus").toLowerCase();
  if (!/^[a-z0-9_-]{1,40}$/.test(key)) { socket.close(4002, "Invalid room"); return; }
  if (!rooms.has(key)) {
    if (rooms.size >= 128) { socket.close(4004, "Server full"); return; }
    rooms.set(key, new Room());
  }
  const room = rooms.get(key);
  const send = message => {
    if (socket.readyState !== WebSocket.OPEN) return;
    if (socket.bufferedAmount > 512 * 1024) { socket.close(1013, "Slow connection"); return; }
    socket.send(JSON.stringify(message));
  };
  const player = room.join(send, params.get("name"), params.get("resume"), Date.now(), () => socket.close(4003, "Session resumed"));
  if (!player) { socket.close(4004, "Room full"); return; }
  socket.alive = true;
  socket.on("pong", () => { socket.alive = true; });
  let windowStart = Date.now(), count = 0;
  socket.on("message", (data, binary) => {
    if (player.send !== send) return;
    const now = Date.now();
    if (now - windowStart >= 1000) { count = 0; windowStart = now; }
    if (++count > 120) { socket.close(1008, "Message rate"); return; }
    if (binary) return;
    let packet;
    try { packet = JSON.parse(data.toString()); } catch { return; }
    room.message(player, packet, now);
  });
  socket.on("close", () => { if (player.send === send) room.leave(player, Date.now()); });
});
setInterval(() => {
  const now = Date.now();
  for (const [key, room] of rooms) {
    room.tick(now);
    if (!room.tokens.size) rooms.delete(key);
  }
}, 100).unref();
setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.alive) { ws.terminate(); continue; }
    ws.alive = false; ws.ping();
  }
}, 15000).unref();
server.listen(Number(process.env.PORT ?? 8787), process.env.HOST || "0.0.0.0", () => {
  console.log(`Campus RPG listening on port ${server.address().port} (WebSocket /ws)`);
});
