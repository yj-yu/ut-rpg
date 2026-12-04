/* campus-catchball.js: 같은 방 캐치볼. 🙌 창 사람 줄의 ⚾(20m 안 사람에게만)로 공을 던지면 공이 포물선을 그리며 날아간다.
   받는 사람은 공이 도착하면 화면 가운데 "🧤 잡기" 단추나 C 키로 잡는다(던지고 0.9~2.6초 사이). 잡으면 그 사람이 다음 사람에게 던질 수 있고, 몇 번 이어졌는지 센다.
   잡을 때마다 1점 + 던진 거리 5m마다 1점(서버가 잰다). 놓치면 끝. 5번 넘게 잇거나 12점이 넘으면 함께한 사람 모두 8XP(하루 3번). 공 메시 하나(처음 쓸 때 만든다).
   서버: room.js social throw {to}, catch → kind "ball" {throw|caught|drop}. 시험: tests/catchballtest.js */
window.KRPG.onBuilt(K => {
  "use strict";
  const T = THREE, L = (a, b) => I18N.L(a, b), S = window.SCHOOL || { id: "kaist" }, $ = id => document.getElementById(id);
  const KEY = S.id + ".catchball", today = () => new Date().toISOString().slice(0, 10);
  const load = () => { let o = {}; try { o = JSON.parse(localStorage.getItem(KEY) || "{}"); } catch (e) {} if (o.day !== today()) o = { day: today(), n: 0, best: o.best || 0 }; return o; };
  const save = o => { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} };
  const net = () => (K.net && K.net.online ? K.net : null), me = () => net() && net().id;
  const gy = (x, z) => (K.walkHeightAt ? K.walkHeightAt(x, z) : 0) || 0;
  const B = { holder: "", to: "", fly: null, combo: 0, score: 0, sent: 0 };
  let ball = null;
  function mesh() {
    if (ball) return ball;
    ball = new T.Mesh(new T.SphereGeometry(.16, 12, 8), new T.MeshLambertMaterial({ color: 0xfafafa, emissive: 0x332222 }));
    ball.name = "campus-catchball"; ball.visible = false; K.scene.add(ball); return ball;
  }
  const chip = document.createElement("button"); chip.type = "button"; chip.id = "campus-ball"; chip.hidden = true;
  ($("hud") || document.body).append(chip);
  const catchNow = () => { const n = net(); if (!n || B.to !== me() || !B.fly) return; if (performance.now() - B.fly.t0 < 900) return; if (performance.now() - B.sent < 300) return; B.sent = performance.now(); n.social({ kind: "catch" }); };
  chip.onclick = catchNow;
  addEventListener("keydown", e => {
    if (e.code !== "KeyC" || e.repeat || B.to !== me() || !B.fly) return;
    const a = document.activeElement; if (a && (a.tagName === "INPUT" || a.tagName === "TEXTAREA" || a.isContentEditable)) return;
    e.preventDefault(); catchNow();
  });
  const posOf = id => { if (id === me()) return K.player.pos; const p = net() && net().peers.get(id); return p && p.position; };
  K.on("netSocial", m => {
    if (!m || m.kind !== "ball") return;
    if (m.throw && [m.fx, m.fz, m.tx, m.tz].every(Number.isFinite)) {
      Object.assign(B, { holder: "", to: String(m.to || ""), combo: Number(m.combo) || 0, fly: { fx: m.fx, fz: m.fz, tx: m.tx, tz: m.tz, t0: performance.now(), d: Math.hypot(m.tx - m.fx, m.tz - m.fz) } });
      mesh().visible = true;
      if (B.to === me()) { K.toast(L(`⚾ ${String(m.fromName || "").slice(0, 20)}님이 공을 던졌어요! 도착하면 잡기`, `⚾ ${String(m.fromName || "").slice(0, 20)} threw you the ball! Catch it when it lands`)); K.audio?.blip(520, .08, "triangle", .05, 780); }
      return;
    }
    if (m.caught) {
      B.fly = null; B.to = ""; B.holder = String(m.by || ""); B.combo = Number(m.combo) || 0; B.score = Number(m.score) || 0; chip.hidden = true;
      // 한 바퀴: 셋 이상일 때 이번 연속에서 방 사람 모두가 한 번씩 공을 잡으면 축하(서버 일 없음, 연속이 끊기면 다시)
      if (B.combo <= 1) B.ring = new Set(); (B.ring = B.ring || new Set()).add(B.holder);
      const n_ = K.net && K.net.online ? K.net : null, all = n_ ? n_.peers.size + 1 : 0;
      if (all >= 3 && B.ring.size >= all) { B.ring = new Set([B.holder]); B.laps = (B.laps || 0) + 1; const t = L(`🔄 ${all}명 모두 한 번씩 잡았어요! 한 바퀴${B.laps > 1 ? ` (${B.laps}바퀴째)` : ""}`, `🔄 All ${all} of you caught it once! One full lap${B.laps > 1 ? ` (lap ${B.laps})` : ""}`); setTimeout(() => { K.toast(t); K.chat?.sys?.(t); K.audio?.tune?.([[659, 0, .08], [880, 90, .08], [1175, 180, .2]]); }, 400); }
      const far = Number(m.d) >= 15 ? L(` 🎯 ${Math.round(m.d)}m 장거리!`, ` 🎯 ${Math.round(m.d)} m long throw!`) : "";
      K.audio?.blip(m.by === me() ? 1100 : 800, .05, "square", .04, 0);
      if (m.by === me()) K.toast(L(`🧤 잡았다! ${B.combo}번째, ${B.score}점.${far} 멀리 던질수록 점수가 커요`, `🧤 Caught! ${B.combo} in a row, ${B.score} points.${far} Longer throws score more`));
      else if (B.combo >= 3 || far) K.toast(L(`⚾ ${String(m.name || "").slice(0, 20)}님이 잡았어요 (${B.combo}번째, ${B.score}점)${far}`, `⚾ ${String(m.name || "").slice(0, 20)} caught it (${B.combo}, ${B.score} pts)${far}`));
      return;
    }
    if (m.drop) {
      const combo = Number(m.combo) || 0, score = Number(m.score) || 0, was = !!(B.fly || B.holder);
      Object.assign(B, { holder: "", to: "", fly: null, combo: 0, score: 0, ring: null, laps: 0 }); chip.hidden = true; if (ball) ball.visible = false;
      if (!was) return;
      let rec = false;
      if (Array.isArray(m.ids) && m.ids.includes(me())) { const o = load(); rec = score >= 5 && score > (o.bestScore || 0); o.best = Math.max(o.best, combo); o.bestScore = Math.max(o.bestScore || 0, score); if ((combo >= 5 || score >= 12) && o.n < 3) { o.n++; K.rpg && K.rpg.addXP(8, L("캐치볼", "Catch ball")); } save(o); }
      const who = String(m.name || "").slice(0, 20);
      const msg = m.why === "idle" ? L(`⚾ 공이 한참 멈춰서 캐치볼을 끝냈어요. ${combo}번 이었어요`, `⚾ The ball sat still too long, so catch ended. ${combo} in a row`)
        : L(`⚾ ${who}님 쪽에서 공이 떨어졌어요. 다 같이 ${combo}번, ${score}점`, `⚾ The ball dropped near ${who}. ${combo} catches, ${score} points together`) + (rec ? L(" 🎉 내 최고 점수!", " 🎉 My best score!") : "");
      K.toast(msg); if (combo >= 3) K.chat?.sys?.(msg);
    }
  });
  K.on("netStatus", st => { if (st && st.state !== "online") { Object.assign(B, { holder: "", to: "", fly: null }); chip.hidden = true; if (ball) ball.visible = false; } });
  K.onFrame(() => {
    if (!ball || !ball.visible) return;
    if (B.fly) {
      const f = B.fly, k = Math.min(1, (performance.now() - f.t0) / 1000), x = f.fx + (f.tx - f.fx) * k, z = f.fz + (f.tz - f.fz) * k;
      const h = 2 + f.d * .12, y = gy(x, z) + 1.4 + 4 * h * k * (1 - k);
      if (k < 1) ball.position.set(x, y, z);
      else { const q = posOf(B.to); if (q) ball.position.set(q.x, gy(q.x, q.z) + 1.5 + Math.sin(performance.now() / 90) * .05, q.z); }
      const mine = B.to === me(); chip.hidden = !mine;
      if (mine) { chip.textContent = k < .9 ? L("⚾ 날아오는 중...", "⚾ Incoming...") : L("🧤 잡기! (C)", "🧤 Catch! (C)"); chip.classList.toggle("cb-ready", k >= .9); }
      return;
    }
    const q = B.holder && posOf(B.holder); if (q) ball.position.set(q.x, gy(q.x, q.z) + 1.2, q.z);
  });
  function throwTo(id) {
    const n = net(); if (!n) return;
    if (B.fly) { K.toast(L("공이 날아가는 중이에요", "The ball is in the air")); return; }
    if (B.holder && B.holder !== me()) { K.toast(L("지금은 다른 사람이 공을 갖고 있어요", "Someone else has the ball")); return; }
    if (K.vehicles && K.vehicles.active) { K.toast(L("차에서 내려서 던져요", "Get out of the car first")); return; }
    n.social({ kind: "throw", to: id });
  }
  (K.peerActions = K.peerActions || []).push((row, id, peer) => {
    if (!peer || !peer.position || Math.hypot(peer.position.x - K.player.pos.x, peer.position.z - K.player.pos.z) > 20) return;
    const b = document.createElement("button"); b.type = "button"; b.className = "cs-ball"; b.textContent = "⚾";
    const dd = Math.round(Math.hypot(peer.position.x - K.player.pos.x, peer.position.z - K.player.pos.z)); b.textContent = `⚾ ${dd}m`;
    b.title = L("공 던지기(캐치볼). 멀리 던질수록 점수가 크다", "Throw the ball (catch). Longer throws score more");
    b.onclick = e => { e.stopPropagation(); throwTo(id); K.social && K.social.close && K.social.close(); };
    row.append(b);
  });
  K.catchball = { throwTo, catchNow, get combo() { return B.combo; }, get score() { return B.score; }, get holder() { return B.holder; }, get laps() { return B.laps || 0; }, get incoming() { return B.to === me() && !!B.fly; } };
  (K.helpLines = K.helpLines || []).push(L("🙌 창 사람 줄의 ⚾로 20m 안 사람에게 공을 던진다. 받는 사람은 공이 오면 🧤 잡기나 C. 몇 번 이어지는지 함께 센다.", "⚾ in a person's row in the 🙌 panel throws them the ball (within 20 m). Catch with 🧤 or C when it lands and see how long you can keep it going."));
});
