/* campus-fireworks.js: 불꽃놀이. 🎆 단추로 코인 3개를 써서 내 앞에서 불꽃 하나를 쏘아 올린다(밤에 더 예쁘다).
   꼬리를 끌며 18~28m 올라가 학교 색과 여러 색으로 터지고, 중력에 떨어지며 사그라든다. 하루 첫 불꽃은 공짜.
   점 하나 묶음(Points, 더하기 섞기) 하나에 불꽃 넷까지 담는다(그리기 호출 1번), 쏠 때만 그린다.
   저장 "<학교id>.fireworks" {day, free, n} . API: K.fireworks {launch(x, z, free), state} . 이벤트 K.emit("firework", {n}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".fireworks", COST = 3, PER = 140, SLOTS = 4;
  let st = { day: "", free: 0, n: 0 }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  const fwd = new THREE.Vector3();
  let pts = null, pos = null, col = null, vel = null, life = null, slots = [], T = null;
  const C = () => [window.SCHOOL.colors && window.SCHOOL.colors.main || "#1a5fb4", window.SCHOOL.colors && window.SCHOOL.colors.accent || "#f3c04f", "#ff5f7a", "#6fe3ff", "#b88cff", "#7cff8a", "#ffffff"];
  function build() {
    T = K.T; const n = PER * SLOTS;
    pos = new Float32Array(n * 3); col = new Float32Array(n * 3); vel = new Float32Array(n * 3); life = new Float32Array(n);
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(pos, 3)); g.setAttribute("color", new T.BufferAttribute(col, 3));
    const c = document.createElement("canvas"); c.width = c.height = 32; const x = c.getContext("2d"), rg = x.createRadialGradient(16, 16, 0, 16, 16, 16);
    rg.addColorStop(0, "#fff"); rg.addColorStop(.4, "rgba(255,255,255,.6)"); rg.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = rg; x.fillRect(0, 0, 32, 32);
    pts = new T.Points(g, new T.PointsMaterial({ size: 1.6, map: new T.CanvasTexture(c), vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false }));
    pts.frustumCulled = false; pts.visible = false; pts.name = "fireworks"; K.scene.add(pts);
    for (let i = 0; i < SLOTS; i++) slots.push(null);
  }
  function launch(x, z, free) {
    if (!pts) return false;
    const today = new Date().toDateString(); if (st.day !== today) { st.day = today; st.free = 0; }
    const gratis = free || !st.free;
    if (!gratis) { const w = K.gacha ? K.gacha.wallet() : 0; if (w < COST) { K.toast(L(`🎆 코인이 모자라다 (${w}/${COST})`, `🎆 Not enough coins (${w}/${COST})`)); return false; } K.gacha.give(-COST); }
    else if (!free) st.free = 1;
    let si = slots.findIndex(s => !s); if (si < 0) si = 0;
    const P = K.player.pos;
    if (x == null) { K.camera.getWorldDirection(fwd); const d = Math.hypot(fwd.x, fwd.z) || 1; x = P.x + fwd.x / d * 36; z = P.z + fwd.z / d * 36; } // 화면 앞쪽(카메라가 보는 쪽)
    const y0 = K.hAt(x, z) + .5, top = y0 + 18 + Math.random() * 10, pal = C(), c1 = new T.Color(pal[Math.floor(Math.random() * pal.length)]), c2 = new T.Color(pal[Math.floor(Math.random() * pal.length)]);
    slots[si] = { x, z, y: y0, top, t: 0, burst: false, c1, c2, ring: Math.random() < .3 };
    const b = si * PER; for (let i = 0; i < PER; i++) { life[b + i] = 0; pos[(b + i) * 3 + 1] = -9999; }
    st.n++; save(); pts.visible = true;
    K.audio?.blip(300, .9, "sine", .05, 1200);
    K.emit("firework", { n: st.n });
    return true;
  }
  function burst(s, b) {
    for (let i = 0; i < PER; i++) {
      const k = (b + i) * 3, u = Math.random() * 2 - 1, th = Math.random() * 6.283, r = Math.sqrt(1 - u * u), sp = s.ring ? 11 : 6 + Math.random() * 7;
      const dx = s.ring ? Math.cos(i / PER * 6.283) : r * Math.cos(th), dy = s.ring ? Math.sin(i / PER * 6.283) * .3 + .05 : u, dz = s.ring ? Math.sin(i / PER * 6.283) : r * Math.sin(th);
      pos[k] = s.x; pos[k + 1] = s.y; pos[k + 2] = s.z; vel[k] = dx * sp; vel[k + 1] = dy * sp; vel[k + 2] = dz * sp; life[b + i] = 1.6 + Math.random() * .8;
      const c = i % 3 ? s.c1 : s.c2; col[k] = c.r; col[k + 1] = c.g; col[k + 2] = c.b;
    }
    const d = Math.hypot(s.x - K.player.pos.x, s.z - K.player.pos.z);
    setTimeout(() => K.audio?.blip(70, .7, "sawtooth", .12, 35), Math.min(600, d * 3)); // 소리는 조금 늦게
  }
  K.onBuilt(() => {
    build();
    if (K.fun) K.fun.add({ id: "fireworks", icon: "🎆", t: ["불꽃놀이", "Fireworks"], d: ["하루 한 발 공짜, 그다음 코인 3개", "One free a day, then 3 coins"], fn: () => launch(), badge: () => st.day !== new Date().toDateString() || !st.free ? L("공짜 1", "1 free") : "" }); else if (K.addButton) K.addButton("fireworks", "🎆", L("불꽃놀이", "Fireworks"), () => launch());
    (K.helpLines = K.helpLines || []).push(L("🎆 불꽃놀이: 하루 한 발은 공짜, 그다음은 코인 3개. 밤에 쏘면 더 예쁘다.", "🎆 Fireworks: one free shot a day, then 3 coins each. Prettier at night."));
  });
  K.onFrame(dt => {
    if (!pts || !pts.visible) return;
    dt = Math.min(dt, .05); let any = false;
    slots.forEach((s, si) => {
      if (!s) return; any = true; const b = si * PER; s.t += dt;
      if (!s.burst) {
        s.y += (s.top - s.y) * Math.min(1, dt * 2.6) + dt * 4;
        for (let i = 0; i < 12; i++) { const k = (b + i) * 3; pos[k] = s.x + (Math.random() - .5) * .2; pos[k + 1] = s.y - i * .5; pos[k + 2] = s.z + (Math.random() - .5) * .2; col[k] = 1; col[k + 1] = .8 - i * .05; col[k + 2] = .5 - i * .04; }
        if (s.y >= s.top - .8 || s.t > 1.6) { s.burst = true; burst(s, b); }
        return;
      }
      let live = 0;
      for (let i = 0; i < PER; i++) {
        const j = b + i, k = j * 3; if (life[j] <= 0) { pos[k + 1] = -9999; continue; }
        live++; life[j] -= dt; vel[k] *= .985; vel[k + 1] = vel[k + 1] * .985 - 4.5 * dt; vel[k + 2] *= .985;
        pos[k] += vel[k] * dt; pos[k + 1] += vel[k + 1] * dt; pos[k + 2] += vel[k + 2] * dt;
        const f = Math.min(1, life[j] / 1.2); if (f < 1) { col[k] *= .97; col[k + 1] *= .97; col[k + 2] *= .97; }
      }
      if (!live) slots[si] = null;
    });
    pts.geometry.attributes.position.needsUpdate = true; pts.geometry.attributes.color.needsUpdate = true;
    if (!any) pts.visible = false;
  });
  K.fireworks = { launch, get active() { return slots.filter(Boolean).length; }, get state() { return st; } };
})();
