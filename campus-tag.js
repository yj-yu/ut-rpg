/* campus-tag.js: 같은 방 술래잡기. 🙌 창의 "🏃 술래잡기"를 누른 사람이 술래로 90초 시작한다(방에 2명 이상, 걸어서).
   술래가 걸어 다니는 사람에게 2.4m까지 다가가면 저절로 잡고 술래가 바뀐다(방금 술래였던 사람은 3초 동안 못 잡는다).
   끝날 때 술래가 아니면 살아남기 보상 XP(하루 3번), 잡을 때마다 XP(하루 10번). 술래 머리 위에는 빨간 표시 하나.
   서버: room.js social kind tagStart, tagHit → {t:"social", kind:"tag", it, name, left}. 시험: tests/tagtest.js */
window.KRPG.onBuilt(K => {
  "use strict";
  const T = THREE, L = (a, b) => I18N.L(a, b), S = window.SCHOOL || { id: "kaist" }, $ = id => document.getElementById(id);
  const KEY = S.id + ".tag", today = () => new Date().toISOString().slice(0, 10);
  const load = () => { let o = {}; try { o = JSON.parse(localStorage.getItem(KEY) || "{}"); } catch (e) {} if (o.day !== today()) o = { day: today(), win: 0, hit: 0, games: o.games || 0 }; return o; };
  const save = o => { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} };
  const G = { it: null, name: "", ends: 0, back: null, backUntil: 0, last: 0, hold: {}, names: {}, since: 0, beat: 0, near: 0 };
  // 판마다 누가 몇 초 술래였는지 센다(모두 같은 tag 알림을 받으므로 서버 일 없이). 끝나면 채팅 줄로 알려 준다.
  const holdAdd = () => { if (G.it) G.hold[G.it] = (G.hold[G.it] || 0) + Math.max(0, performance.now() - G.since); G.since = performance.now(); };
  const net = () => K.net && K.net.online ? K.net : null;
  const me = () => net() && net().id;

  // 술래 표시: 빨간 원뿔 하나(거꾸로)와 바닥 고리
  const mark = new T.Group(); mark.visible = false;
  const cone = new T.Mesh(new T.ConeGeometry(.28, .5, 12), new T.MeshBasicMaterial({ color: 0xff3b3b }));
  cone.rotation.x = Math.PI; cone.position.y = 2.75; mark.add(cone);
  const ring = new T.Mesh(new T.RingGeometry(1.9, 2.4, 32), new T.MeshBasicMaterial({ color: 0xff3b3b, transparent: true, opacity: .35, side: T.DoubleSide, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = .06; mark.add(ring);
  K.scene.add(mark);

  const bar = document.createElement("div"); bar.id = "campus-tag"; bar.hidden = true; bar.setAttribute("role", "status");
  ($("hud") || document.body).append(bar);
  const fmt = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
  function draw() {
    const left = G.ends - performance.now();
    bar.hidden = !G.it || left <= 0; if (bar.hidden) return;
    const d = G.it !== me() && mark.visible ? Math.round(Math.hypot(mark.position.x - K.player.pos.x, mark.position.z - K.player.pos.z)) : -1;
    bar.textContent = G.it === me() ? L(`🏃 술래잡기 ${fmt(left)}  내가 술래! 가까이 가면 잡혀요`, `🏃 Tag ${fmt(left)}  You're it! Get close to tag someone`)
      : L(`🏃 술래잡기 ${fmt(left)}  술래: ${G.name}`, `🏃 Tag ${fmt(left)}  It: ${G.name}`) + (d >= 0 ? L(`  ${d}m`, `  ${d} m`) : "");
    bar.classList.toggle("near", d >= 0 && d < 10);
    // 술래가 10m 안이면 심장 소리, 4m 안까지 왔다가 15m 밖으로 빠져나가면 "아슬아슬"
    if (d >= 0 && d < 10 && performance.now() > G.beat) { G.beat = performance.now() + 250 + d * 70; K.audio?.blip(90, .08, "sine", .07, 70); }
    if (d >= 0 && d < 4) G.near = 1; else if (G.near && d > 15) { G.near = 0; G.close = (G.close || 0) + 1; K.toast(L("💨 아슬아슬하게 빠져나왔어요!", "💨 That was close! You got away")); }
    bar.classList.toggle("it", G.it === me());
  }
  function end() {
    if (!G.it) return;
    holdAdd(); const was = G.it; G.it = null; mark.visible = false; draw();
    const rows = Object.entries(G.hold).filter(([id]) => G.names[id]).sort((a, b) => a[1] - b[1]);
    if (rows.length >= 2) {
      K.chat?.sys?.(L(`🏃 술래였던 시간: `, `🏃 Time spent as it: `) + rows.map(([id, ms]) => `${G.names[id]} ${Math.round(ms / 1000)}${L("초", "s")}`).join(", "));
      if (me() && rows[0][0] === me() && G.joined) K.toast(L("🏅 이번 판 제일 덜 술래였어요", "🏅 You were it the least this round"));
    }
    if (!me() || !G.joined) return;
    G.joined = false;
    const o = load(); o.games = (o.games || 0) + 1;
    if (was === me()) K.toast(L("술래로 끝났어요. 다음 판엔 꼭 도망쳐요 😅", "You ended up as it. Run faster next round 😅"));
    else if (o.win < 3) { o.win++; K.rpg && K.rpg.addXP(12, L("술래잡기 끝까지 살아남음", "Survived a round of tag")); }
    else K.toast(L("술래잡기 끝! 끝까지 안 잡혔어요", "Tag's over. You made it to the end"));
    save(o); K.emit("tagEnd", { it: was });
    K.chat?.sys?.(L(`🏃 술래잡기 끝. 마지막 술래: ${G.name}`, `🏃 Tag over. Last one it: ${G.name}`) + (G.close ? L(` (나는 아슬아슬 ${G.close}번)`, ` (my close calls: ${G.close})`) : ""));
    G.close = 0;
  }
  K.on("netSocial", m => {
    if (!m || m.kind !== "tag") return;
    if (!m.it || !(m.left > 0)) { end(); return; }
    if (m.start) { G.hold = {}; G.names = {}; G.since = performance.now(); G.near = 0; } else holdAdd();
    G.names[m.it] = String(m.name || "").slice(0, 20); if (m.from && m.fromName) G.names[m.from] = String(m.fromName).slice(0, 20);
    if (!G.it) G.since = performance.now();
    const prev = G.it; G.it = m.it; G.name = String(m.name || "").slice(0, 20); G.ends = performance.now() + m.left; G.joined = true;
    if (m.from) { G.back = m.from; G.backUntil = performance.now() + 3000; }
    if (m.start) { K.toast(m.it === me() ? L("🏃 술래잡기 시작! 내가 술래예요. 90초 안에 다른 사람을 잡아요", "🏃 Tag started! You're it. Tag someone within 90 seconds") : L(`🏃 ${G.name}님이 술래잡기를 시작했어요. 잡히지 마세요!`, `🏃 ${G.name} started tag. Don't get caught!`)); K.audio?.blip(660, .15, "square", .05, 990); }
    else if (m.from === me()) { const o = load(); if (o.hit < 10) { o.hit++; save(o); K.rpg && K.rpg.addXP(3, L(`${G.name}님을 잡았다`, `Tagged ${G.name}`)); } else K.toast(L(`${G.name}님을 잡았어요!`, `You tagged ${G.name}!`)); }
    else if (m.it === me() && prev && prev !== me()) { K.toast(L(`잡혔어요! 이제 내가 술래`, `Tagged! You're it now`)); K.audio?.blip(220, .2, "square", .06, 140); }
    draw();
  });
  K.on("netStatus", st => { if (st && st.state !== "online") end(); });

  let acc = 0;
  K.onFrame(dt => {
    if (!G.it) return;
    if (performance.now() >= G.ends) { end(); return; }
    // 술래 표시 자리
    const n = net(); if (!n) { end(); return; }
    const peer = G.it === n.id ? null : n.peers.get(G.it);
    const at = G.it === n.id ? K.player.pos : peer && peer.position;
    mark.visible = !!at; if (at) { mark.position.set(at.x, at.y, at.z); cone.position.y = 2.75 + Math.sin(performance.now() / 180) * .08; }
    if ((acc += dt) < .2) return; acc = 0; draw();
    if (G.it !== n.id || (K.vehicles && K.vehicles.active)) return;
    // 내가 술래면 가까운 사람을 저절로 잡는다
    const P = K.player.pos; let best = null, bd = 2.4;
    for (const [id, p] of n.peers) {
      if (!p.position || (p.pose && p.pose.vehicle) || (id === G.back && performance.now() < G.backUntil)) continue;
      const d = Math.hypot(p.position.x - P.x, p.position.z - P.z); if (d < bd) { bd = d; best = id; }
    }
    if (best && performance.now() - G.last > 800) { G.last = performance.now(); n.social({ kind: "tagHit", to: best }); }
  });

  function start() {
    const n = net();
    if (!n) { K.toast(L("방에 들어가야 술래잡기를 할 수 있어요 (🌐 함께)", "Join a room first to play tag (🌐 Online)")); return; }
    if (n.peers.size < 1) { K.toast(L("같은 방에 한 명은 더 있어야 해요", "You need at least one more person in the room")); return; }
    if (G.it) { K.toast(L("벌써 술래잡기 중이에요", "A round of tag is already on")); return; }
    if (K.vehicles && K.vehicles.active) { K.toast(L("차에서 내려서 해요", "Get out of the car first")); return; }
    n.social({ kind: "tagStart" }); K.social && K.social.close && K.social.close();
  }
  const sRow = document.querySelector("#campus-social .cs-row");
  if (sRow) { const b = document.createElement("button"); b.type = "button"; b.textContent = L("🏃 술래잡기", "🏃 Tag"); b.title = L("같은 방 사람들과 90초 술래잡기", "90 seconds of tag with your room"); b.onclick = start; sRow.insertBefore(b, sRow.querySelector(".cs-x")); }
  // 미니맵: 술래 자리에 빨간 동그라미
  (K.miniHooks = K.miniHooks || []).push((g, pos, k) => {
    if (!G.it || !mark.visible) return;
    const dx = mark.position.x - pos.x, dz = mark.position.z - pos.z;
    g.beginPath(); g.arc(dx * k, dz * k, 5, 0, Math.PI * 2); g.fillStyle = "#ff3b3b"; g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 1.5; g.stroke();
  });
  K.tag = { start, get it() { return G.it; }, get hold() { holdAdd(); return { ...G.hold }; }, get on() { return !!G.it; }, get left() { return Math.max(0, G.ends - performance.now()); } };
  (K.helpLines = K.helpLines || []).push(L("🙌 창의 🏃 술래잡기: 같은 방 사람들과 90초. 술래는 가까이 가기만 하면 잡는다. 끝까지 안 잡히면 XP. 술래가 10m 안에 오면 심장 소리가 나고, 끝나면 누가 몇 초 술래였는지 나온다.", "🏃 Tag in the 🙌 panel: 90 seconds with your room. Whoever is it tags by getting close. Survive to the end for XP. A heartbeat warns you when it is within 10 m, and the round ends with how long each person was it."));
});
