/* campus-pondlife.js: 연못(KRPG.nature.ponds) 물낯에 물고기가 올라올 때 생기는 동그란 물결이 가끔 번지고,
   여름(실제 달력 6~9월) 낮에는 잠자리 몇 마리가 물 위를 오락가락한다. 내 둘레 60m 안 연못만.
   물결은 점 24개짜리 Points 하나(셰이더로 고리), 잠자리는 점 6개짜리 Points 하나(그리기 호출 2번). 비, 눈, 얼음 날, 건물 안이면 쉰다.
   끄기: ?pondlife=off. API: KRPG.pondlife {near, rings, flies} */
(function () {
  "use strict";
  const K = window.KRPG;
  if (new URLSearchParams(location.search).get("pondlife") === "off") return;
  K.onBuilt(function () {
    const T = K.T, N = 24, NF = 6;
    const pos = new Float32Array(N * 3), sz = new Float32Array(N), al = new Float32Array(N), age = new Float32Array(N).fill(9), geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.BufferAttribute(pos, 3)); geo.setAttribute("aSize", new T.BufferAttribute(sz, 1)); geo.setAttribute("aAlpha", new T.BufferAttribute(al, 1));
    const mat = new T.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uScale: { value: 600 }, uCol: { value: new T.Color("#e6eef5") } },
      vertexShader: "attribute float aSize; attribute float aAlpha; varying float vA; uniform float uScale;\n" +
        "void main(){ vA = aAlpha; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aSize * uScale / -mv.z; }",
      // 두 겹 고리, 비스듬히 보면 납작하게
      fragmentShader: "varying float vA; uniform vec3 uCol;\n" +
        "void main(){ vec2 p = (gl_PointCoord - 0.5) * 2.0; p.y *= 2.4; float d = length(p); float a = ((1.0 - smoothstep(0.0, 0.08, abs(d - 0.8))) + 0.6 * (1.0 - smoothstep(0.0, 0.07, abs(d - 0.5)))) * vA; if (a < 0.01) discard; gl_FragColor = vec4(uCol, a); }"
    });
    const rings = new T.Points(geo, mat); rings.frustumCulled = false; rings.renderOrder = 2; rings.visible = false; rings.name = "pond-rings"; K.scene.add(rings);
    const fpos = new Float32Array(NF * 3), fgeo = new T.BufferGeometry(); fgeo.setAttribute("position", new T.BufferAttribute(fpos, 3));
    const flies = new T.Points(fgeo, new T.PointsMaterial({ color: "#3c6e8f", size: 3, sizeAttenuation: false, depthWrite: false }));
    flies.frustumCulled = false; flies.visible = false; flies.name = "dragonflies"; K.scene.add(flies);
    const fl = Array.from({ length: NF }, () => ({ x: 0, z: 0, tx: 0, tz: 0, y: 0, wait: 0 }));
    const state = K.pondlife = { near: null, rings: 0, flies: 0 };
    let scan = 0, near = null, slot = 0, nextRise = 0, t = 0;
    const inside = (x, z, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[i], b = p[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
    function pickIn(pd) { // 연못 안 아무 자리: 먼저 내 둘레 45m 안에서, 안 되면 테두리 상자에서 몇 번 던져 본다
      const P = K.player.pos;
      for (let k = 0; k < 16; k++) { const a = Math.random() * 6.283, r = 3 + Math.sqrt(Math.random()) * 42, x = P.x + Math.cos(a) * r, z = P.z + Math.sin(a) * r; if (inside(x, z, pd.p)) return [x, z]; }
      for (let k = 0; k < 12; k++) { const x = pd.x0 + Math.random() * (pd.x1 - pd.x0), z = pd.z0 + Math.random() * (pd.z1 - pd.z0); if (inside(x, z, pd.p)) return [x, z]; }
      return null;
    }
    K.onFrame(function (dt) {
      t += dt;
      const P = K.player?.pos, W = K.weather || {}; if (!P) return;
      if ((scan -= dt) <= 0) {
        scan = 2; near = null; let best = 60;
        for (const pd of K.nature?.ponds || []) {
          if (!pd.bb) { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const q of pd.p) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); } pd.bb = { p: pd.p, lv: pd.lv, x0, x1, z0, z1 }; }
          const b = pd.bb; if (b.x0 - P.x > best || P.x - b.x1 > best || b.z0 - P.z > best || P.z - b.z1 > best) continue;
          // 큰 저수지나 강은 테두리 상자가 넓어 꼭짓점과의 거리(안에 있으면 0)로 잰다
          let d = inside(P.x, P.z, b.p) ? 0 : 1e9; if (d) for (const q of b.p) d = Math.min(d, Math.hypot(q[0] - P.x, q[1] - P.z));
          if (d < best) { best = d; near = b; }
        }
        state.near = near ? [(near.x0 + near.x1) / 2, (near.z0 + near.z1) / 2] : null;
      }
      const ok = !!near && (K.nature?.ice || 0) < .3 && W.kind !== "rain" && W.kind !== "snow" && !(Number.isFinite(W.temp) && W.temp < 2) && !K.inside;
      if (ok && t > nextRise) {
        nextRise = t + 1.2 + Math.random() * 3.5; const at = pickIn(near);
        if (at) { const i = slot; slot = (slot + 1) % N; pos[i * 3] = at[0]; pos[i * 3 + 1] = near.lv + .03; pos[i * 3 + 2] = at[1]; age[i] = 0; state.rings++; }
      }
      let live = 0;
      for (let i = 0; i < N; i++) {
        if (age[i] < 2.4) { age[i] += dt; const f = Math.min(1, age[i] / 2.4); sz[i] = .3 + f * 2.6; al[i] = (1 - f) * .55; live++; } else al[i] = 0;
      }
      rings.visible = live > 0;
      if (live) { geo.attributes.position.needsUpdate = geo.attributes.aSize.needsUpdate = geo.attributes.aAlpha.needsUpdate = true; mat.uniforms.uScale.value = K.renderer ? K.renderer.domElement.height * .9 : 600; }
      // 잠자리: 여름 낮, 물 위 낮게 머물다 휙 다른 자리로
      const mo = new Date().getMonth() + 1, h = K.clock?.hour ?? 12, fon = ok && mo >= 6 && mo <= 9 && h > 9 && h < 18;
      flies.visible = fon; state.flies = fon ? NF : 0;
      if (fon) {
        for (const f of fl) {
          if (!f.init || f.pond !== near) { const a = pickIn(near) || [near.x0, near.z0]; Object.assign(f, { x: a[0], z: a[1], tx: a[0], tz: a[1], init: true, pond: near, wait: Math.random() }); }
          if ((f.wait -= dt) <= 0) { const a = pickIn(near); if (a) { f.tx = a[0]; f.tz = a[1]; } f.wait = .6 + Math.random() * 2.2; }
          const k = Math.min(1, dt * 4); f.x += (f.tx - f.x) * k; f.z += (f.tz - f.z) * k; f.y = near.lv + .5 + Math.sin(t * 3 + f.tx) * .15;
        }
        fl.forEach((f, i) => { fpos[i * 3] = f.x; fpos[i * 3 + 1] = f.y; fpos[i * 3 + 2] = f.z; }); fgeo.attributes.position.needsUpdate = true;
      }
    });
  });
})();
