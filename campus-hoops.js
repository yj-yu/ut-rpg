/* campus-hoops.js: 농구 골대. 시작 자리 가까운 빈 땅에 골대 하나가 선다. 9m 안에 들어가면 🏀 단추(또는 U 키)가 뜬다.
   한 번 누르면 힘 막대가 오르내리고, 다시 누르면 그 힘으로 골대를 향해 던진다(초록 칸이 알맞은 힘, 거리에 따라 맞춰진다).
   공은 중력으로 날아가 림을 위에서 아래로 지나면 골. 하루 골 10개까지 XP, 연속 골 기록. 골대 메시 넷, 공 하나(그리기 호출 5번), 120m 밖 숨김.
   저장 "<학교id>.hoops" {day, today, made, streak, best} . API: K.hoops {press(), shoot(p), pos, ball, state} . 이벤트 K.emit("hoop", {streak}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".hoops", G = 9.8, RIM = 3.05, RR = .23;
  let st = { day: "", today: 0, made: 0, streak: 0, best: 0 }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let g = null, ball = null, btn = null, meter = null, hx = 0, hz = 0, rimX = 0, rimZ = 0, gy = 0, charging = false, ph = 0, fly = null, tick = 0;
  function spot() {
    const s = window.SCHOOL.start || [0, 0];
    for (const r of [26, 32, 40, 50]) for (let i = 0; i < 16; i++) {
      const a = i / 16 * Math.PI * 2 + 1.1, x = s[0] + Math.sin(a) * r, z = s[1] + Math.cos(a) * r; let ok = true;
      for (const [ox, oz] of [[0, 0], [5, 0], [-5, 0], [0, 5], [0, -5]]) { const px = x + ox, pz = z + oz; if ((K.buildingAt && K.buildingAt(px, pz)) || (K.roadAt && K.roadAt(px, pz)) || (K.waterAt && K.waterAt(px, pz) != null)) ok = false; }
      if (ok && !(K.buildingsNear && K.buildingsNear(x, z, 8).length)) return [x, z, a];
    }
    return [s[0] - 20, s[1] - 20, 0];
  }
  function build() {
    const T = K.T; let a; [hx, hz, a] = spot(); gy = K.hAt(hx, hz); g = new T.Group(); g.name = "campus-hoop";
    const dark = new T.MeshStandardMaterial({ color: "#2d3238", roughness: .6, metalness: .4 });
    const pole = new T.Mesh(new T.CylinderGeometry(.08, .1, 3.4, 10), dark); pole.position.y = 1.7; g.add(pole);
    const board = new T.Mesh(new T.BoxGeometry(1.8, 1.05, .05), new T.MeshStandardMaterial({ color: "#f4f6f8", roughness: .4 })); board.position.set(0, RIM + .35, .55); g.add(board);
    const rim = new T.Mesh(new T.TorusGeometry(RR, .02, 6, 20), new T.MeshStandardMaterial({ color: "#e05a1c", roughness: .5 })); rim.rotation.x = Math.PI / 2; rim.position.set(0, RIM, .55 + .05 + RR); g.add(rim);
    const net = new T.Mesh(new T.CylinderGeometry(RR, RR * .65, .38, 12, 1, true), new T.MeshBasicMaterial({ color: "#ffffff", wireframe: true, transparent: true, opacity: .7 })); net.position.set(0, RIM - .19, rim.position.z); g.add(net);
    g.position.set(hx, gy, hz); g.rotation.y = a + Math.PI; K.scene.add(g); g.updateMatrixWorld(true);
    const rp = rim.getWorldPosition(new T.Vector3()); rimX = rp.x; rimZ = rp.z;
    ball = new T.Mesh(new T.SphereGeometry(.12, 12, 8), new T.MeshStandardMaterial({ color: "#d9651e", roughness: .7 })); ball.visible = false; K.scene.add(ball);
  }
  const dist = () => Math.hypot(K.player.pos.x - rimX, K.player.pos.z - rimZ);
  // 거리 d, 높이 차 h를 45도 남짓으로 넣는 알맞은 속도
  function ideal(d, h) { const th = .9, c = Math.cos(th), den = 2 * c * c * (d * Math.tan(th) - h); return den > 0 ? Math.sqrt(G * d * d / den) : 12; }
  function shoot(p) {
    const P = K.player.pos, x0 = P.x, z0 = P.z, y0 = K.hAt(x0, z0) + 2.0, d = Math.hypot(rimX - x0, rimZ - z0), h = gy + RIM - y0;
    const v = ideal(d, h) * (.82 + p * .36), th = .9, ux = (rimX - x0) / d, uz = (rimZ - z0) / d, jit = (Math.random() - .5) * .04;
    fly = { x: x0, y: y0, z: z0, vx: (ux - uz * jit) * v * Math.cos(th), vz: (uz + ux * jit) * v * Math.cos(th), vy: v * Math.sin(th), t: 0, above: false, scored: false };
    ball.position.set(x0, y0, z0); ball.visible = true; K.audio?.blip?.(300, .05);
    return fly;
  }
  function press() {
    if (!g || dist() > 9 || fly) return false;
    if (!charging) { charging = true; ph = 0; meter.hidden = false; return true; }
    charging = false; meter.hidden = true; const p = (Math.sin(ph) + 1) / 2; shoot(p); return true;
  }
  function scored() {
    const today = new Date().toDateString(); if (st.day !== today) { st.day = today; st.today = 0; }
    st.made++; st.today++; st.streak++; if (st.streak > st.best) st.best = st.streak;
    const xp = st.today <= 10 ? 10 : 0; if (xp) K.rpg.addXP(xp, L("농구", "Basketball")); save();
    K.toast(L(`🏀 골! 연속 ${st.streak}개${xp ? " +10 XP" : ""}`, `🏀 Bucket! ${st.streak} in a row${xp ? " +10 XP" : ""}`), st.streak >= 3);
    K.audio?.tune([[660, 0, .06], [990, 70, .15]]); K.emit("hoop", { streak: st.streak });
  }
  K.onBuilt(() => {
    build();
    btn = document.createElement("button"); btn.type = "button"; btn.id = "hoops-btn"; btn.hidden = true; btn.textContent = "🏀"; btn.setAttribute("aria-label", L("슛", "Shoot")); btn.onclick = press; document.body.append(btn);
    meter = document.createElement("div"); meter.id = "hoops-meter"; meter.hidden = true; meter.innerHTML = "<i></i><b></b>"; document.body.append(meter);
    const css = document.createElement("style");
    css.textContent = "#hoops-btn{position:fixed;right:16px;bottom:262px;z-index:8;width:54px;height:54px;border:0;border-radius:50%;background:rgba(255,236,220,.94);font-size:28px;box-shadow:0 4px 14px rgba(0,0,0,.3)}#hoops-btn[hidden],#hoops-meter[hidden]{display:none}#hoops-meter{position:fixed;right:80px;bottom:240px;z-index:8;width:16px;height:120px;border-radius:9px;background:rgba(20,30,40,.75);overflow:hidden}#hoops-meter i{position:absolute;left:0;right:0;top:44%;height:12%;background:rgba(90,220,120,.55)}#hoops-meter b{position:absolute;left:0;right:0;height:6px;background:#ffd447;border-radius:3px}";
    document.head.append(css);
    if (K.fun) K.fun.add({ id: "hoops", icon: "🏀", t: ["농구 골대", "Basketball hoop"], d: ["힘 막대를 맞춰 슛, 연속 골 기록", "Time the power bar, chase a streak"], fn: () => { const d = dist(); if (d < 9) return press(); K.toast(L(`🏀 골대는 정문 안쪽, 여기서 약 ${Math.round(d / 10) * 10}m. 가까이 가면 🏀 단추가 뜬다.`, `🏀 The hoop is inside the main gate, about ${Math.round(d / 10) * 10} m away. Get close and the 🏀 button appears.`)); }, badge: () => st.best ? L(`최고 ${st.best}연속`, `Best ${st.best}`) : "" });
    (K.helpLines = K.helpLines || []).push(L("🏀 농구 골대 옆에서 🏀(U): 한 번 눌러 힘 막대, 다시 눌러 슛. 초록 칸이 알맞은 힘.", "🏀 By the hoop, press 🏀 (U) once for the power bar, again to shoot. Green is the sweet spot."));
  });
  addEventListener("keydown", e => { if (e.code !== "KeyU" || e.repeat) return; const a = document.activeElement; if (a && (a.tagName === "INPUT" || a.tagName === "TEXTAREA")) return; if (press()) e.preventDefault(); });
  K.onFrame(dt => {
    if (!g) return;
    if (charging) { ph += dt * 3.2; const p = (Math.sin(ph) + 1) / 2; meter.querySelector("b").style.bottom = `${p * 114}px`; }
    if (fly) {
      dt = Math.min(dt, .04); const f = fly; f.t += dt;
      const py = f.y; f.vy -= G * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; ball.position.set(f.x, f.y, f.z);
      const ry = gy + RIM, dr = Math.hypot(f.x - rimX, f.z - rimZ);
      if (!f.scored && py >= ry && f.y < ry) { if (dr < RR - .06) { f.scored = true; scored(); f.vx *= .2; f.vz *= .2; } else if (dr < RR + .14) { f.vx *= -.4; f.vz *= -.4; f.vy *= .5; } } // 림에 맞으면 튕긴다
      if (f.y < K.hAt(f.x, f.z) + .12 || f.t > 4) { if (!f.scored) { if (st.streak) { st.streak = 0; save(); } K.toast(L("🏀 아깝다!", "🏀 So close!")); } fly = null; setTimeout(() => { if (!fly) ball.visible = false; }, 600); }
    }
    if ((tick += dt) < .3) return; tick = 0;
    const d = dist(); g.visible = d < 120; const near = d < 9 && !(K.vehicles && K.vehicles.active);
    btn.hidden = !near; if (!near && charging) { charging = false; meter.hidden = true; }
  });
  K.hoops = { press, shoot, ideal, get pos() { return [rimX, rimZ]; }, get ball() { return fly; }, get state() { return st; } };
})();
