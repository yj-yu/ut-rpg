/* campus-soccer.js: 운동장 공차기. 지도(KRPG.D.a)의 네모난 운동장(pitch, 긴 변 40m 이상) 가까이(70m) 가면 가운데에 축구공 하나와 양쪽 골대가 생긴다.
   공에 몸을 대면 달리는 방향으로 차지고(뛰면 더 세게), 골대 안으로 들어가면 골! 하루 열 골까지 XP.
   공 하나 + 골대 둘(기둥과 그물 합쳐 메시 넷). 한 번에 운동장 하나만. 차 안에서는 안 찬다.
   저장 "<학교id>.soccer" {day, goals, total} . API: K.soccer {pitch, ball, kick(dx, dz, power), state} . 이벤트 K.emit("goal", {n}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".soccer", R = .22;
  let st = { day: "", goals: 0, total: 0 }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let pitches = [], cur = null, ball = null, goals = null, vx = 0, vz = 0, vy = 0, by = 0, tick = 1, cool = 0, lastP = null;
  // 네모(점 4~5개) 운동장만: 가운데, 긴 축 단위벡터, 반길이, 반너비
  function rects() {
    const out = [];
    for (const a of (K.D && K.D.a) || []) {
      if (a.t !== "pitch") continue; let p = a.p; if (p.length === 5 && Math.hypot(p[0][0] - p[4][0], p[0][1] - p[4][1]) < .5) p = p.slice(0, 4); if (p.length !== 4) continue;
      const e1 = [p[1][0] - p[0][0], p[1][1] - p[0][1]], e2 = [p[2][0] - p[1][0], p[2][1] - p[1][1]], l1 = Math.hypot(...e1), l2 = Math.hypot(...e2);
      const long = l1 >= l2 ? e1 : e2, ll = Math.max(l1, l2), ww = Math.min(l1, l2); if (ll < 40 || ww < 20) continue;
      const cx = (p[0][0] + p[1][0] + p[2][0] + p[3][0]) / 4, cz = (p[0][1] + p[1][1] + p[2][1] + p[3][1]) / 4;
      out.push({ cx, cz, ux: long[0] / ll, uz: long[1] / ll, hl: ll / 2 - 1.5, hw: ww / 2, gw: Math.min(3.66, ww * .16) });
    }
    return out;
  }
  function build() {
    const T = K.T;
    // 오각형 무늬 대신 흰 공에 검은 점 몇 개(캔버스 한 번)
    const c = document.createElement("canvas"); c.width = 128; c.height = 64; const g = c.getContext("2d"); g.fillStyle = "#f6f6f6"; g.fillRect(0, 0, 128, 64); g.fillStyle = "#1c1c1c";
    for (const [x, y] of [[16, 16], [48, 40], [80, 16], [112, 40], [16, 56], [80, 56], [48, 8], [112, 8]]) { g.beginPath(); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 - 1.57; g.lineTo(x + Math.cos(a) * 7, y + Math.sin(a) * 7); } g.fill(); }
    const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace;
    ball = new T.Mesh(new T.SphereGeometry(R, 16, 12), new T.MeshStandardMaterial({ map: tex, roughness: .6 })); ball.castShadow = !K.mobile; ball.name = "soccer-ball"; ball.visible = false; K.scene.add(ball);
    // 골대: 기둥 둘 + 가로대, 뒤 그물(반투명 면 하나)
    const post = new T.MeshStandardMaterial({ color: "#f2f2f2", roughness: .4 }), net = new T.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: .22, side: T.DoubleSide, depthWrite: false });
    goals = [0, 1].map(() => {
      const G = new T.Group(), w = 1, h = 2.44, pg = new T.CylinderGeometry(.06, .06, h, 6);
      const p1 = new T.Mesh(pg, post); p1.position.set(-w, h / 2, 0); const p2 = p1.clone(); p2.position.x = w;
      const bar = new T.Mesh(new T.CylinderGeometry(.06, .06, w * 2, 6), post); bar.rotation.z = Math.PI / 2; bar.position.y = h;
      const n = new T.Mesh(new T.PlaneGeometry(w * 2, h), net); n.position.set(0, h / 2, -1.2); n.rotation.x = -.25;
      G.add(p1, p2, bar, n); G.visible = false; G.name = "soccer-goal"; K.scene.add(G); return G;
    });
  }
  function setup(p) {
    cur = p; if (!p) { ball.visible = false; goals.forEach(g => g.visible = false); return; }
    reset();
    goals.forEach((G, i) => {
      const s = i ? 1 : -1, x = p.cx + p.ux * p.hl * s, z = p.cz + p.uz * p.hl * s;
      G.position.set(x, K.hAt(x, z), z); G.rotation.y = Math.atan2(-p.ux * s, -p.uz * s); // 그물은 바깥쪽
      const [p1, p2, bar, n] = G.children; p1.position.x = -p.gw; p2.position.x = p.gw; bar.scale.y = p.gw; n.scale.x = p.gw; G.visible = true; // 기둥 굵기는 그대로, 너비만
    });
  }
  function reset() { vx = vz = vy = 0; by = 0; ball.position.set(cur.cx, K.hAt(cur.cx, cur.cz) + R, cur.cz); ball.visible = true; }
  function kick(dx, dz, power) {
    const d = Math.hypot(dx, dz) || 1; vx = dx / d * power; vz = dz / d * power; vy = power > 9 ? 2.2 : power > 6 ? 1 : 0; cool = .25;
    K.audio?.blip(140, .08, "square", .06, 90);
  }
  function goal(side) {
    const today = new Date().toDateString(); if (st.day !== today) { st.day = today; st.goals = 0; }
    st.goals++; st.total++; save();
    const xp = st.goals <= 10 ? 30 : 0; if (xp) K.rpg.addXP(xp, L("골", "Goal"));
    K.toast(L(`⚽ 골! 오늘 ${st.goals}골${xp ? ` +${xp} XP` : ""}`, `⚽ GOAL! ${st.goals} today${xp ? ` +${xp} XP` : ""}`), true);
    K.audio?.tune([[523, 0, .1], [659, 90, .1], [784, 180, .1], [1047, 270, .35]]);
    K.emit("goal", { n: st.total }); setTimeout(() => cur && reset(), 1200); vx *= .2; vz *= .2;
  }
  K.onBuilt(() => {
    pitches = rects(); if (!pitches.length) return; build();
    (K.helpLines = K.helpLines || []).push(L("⚽ 운동장에 가면 공이 있다. 몸으로 밀어 골대에 넣어 보자.", "⚽ There's a ball on the sports field. Dribble it into the goal."));
  });
  K.onFrame(dt => {
    if (!ball) return;
    const P = K.player.pos;
    if ((tick += dt) > 1) {
      tick = 0; let best = null, bd = 70;
      for (const p of pitches) { const d = Math.hypot(p.cx - P.x, p.cz - P.z) - p.hl; if (d < bd) { bd = d; best = p; } }
      if (best !== cur) setup(best);
    }
    if (!cur) return;
    dt = Math.min(dt, .05); cool -= dt;
    // 차기: 몸이 공에 닿으면 내 움직임 방향으로
    if (!(K.vehicles && K.vehicles.active) && cool <= 0) {
      const dx = ball.position.x - P.x, dz = ball.position.z - P.z, d = Math.hypot(dx, dz);
      if (d < .75 && lastP) { const mx = P.x - lastP[0], mz = P.z - lastP[1], sp = Math.hypot(mx, mz) / Math.max(dt, .001); kick(sp > .5 ? mx * .6 + dx * .4 : dx, sp > .5 ? mz * .6 + dz * .4 : dz, Math.min(14, 3 + sp * 1.25)); }
    }
    lastP = [P.x, P.z];
    const sp = Math.hypot(vx, vz);
    if (sp > .02 || by > 0) {
      const ox = ball.position.x, oz = ball.position.z;
      ball.position.x += vx * dt; ball.position.z += vz * dt;
      vy -= 9.8 * dt; by = Math.max(0, by + vy * dt); if (by === 0) { vy = vy < -2 ? -vy * .45 : 0; }
      const f = Math.max(0, 1 - (by > 0 ? .2 : 1.1) * dt); vx *= f; vz *= f;
      ball.position.y = K.hAt(ball.position.x, ball.position.z) + R + by;
      ball.rotation.x += vz * dt / R; ball.rotation.z -= vx * dt / R;
      // 골 판정: 긴 축 좌표가 골대 선을 넘을 때, 옆으로 골대 너비 안, 높이 2.4m 아래
      const a0 = (ox - cur.cx) * cur.ux + (oz - cur.cz) * cur.uz, a1 = (ball.position.x - cur.cx) * cur.ux + (ball.position.z - cur.cz) * cur.uz;
      const side = (ball.position.x - cur.cx) * -cur.uz + (ball.position.z - cur.cz) * cur.ux;
      if (Math.abs(side) < cur.gw && by < 2.3) { if (a0 < cur.hl && a1 >= cur.hl) goal(1); else if (a0 > -cur.hl && a1 <= -cur.hl) goal(-1); }
      // 너무 멀리 가면 가운데로
      if (Math.abs(a1) > cur.hl + 25 || Math.abs(side) > cur.hw + 25) reset();
    }
  });
  K.soccer = { kick, reset, get pitch() { return cur; }, get ball() { return ball; }, get pitches() { return pitches; }, get state() { return st; } };
})();
