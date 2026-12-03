/* campus-plane.js: 하늘 높이 비행기가 가끔(2~6분에 한 번) 지나간다. 밤에는 빨강, 초록 날개 불빛과 흰 섬광이 깜빡이고,
   낮에는 은빛 점 뒤로 흰 비행운이 길게 남았다 흩어진다. 구름이 짙거나 비, 눈이 오면 안 보인다.
   맑은 밤에는 가끔 비행기 대신 인공위성이 깜빡임 없이 희미한 점으로 곧게 미끄러져 간다.
   점 셋(Points 1)과 비행운 선(Line 1), 지나갈 때만 그린다. 끄기: ?plane=off. API: KRPG.plane {active, passes, sat, fly(sat)} */
(function () {
  "use strict";
  const K = window.KRPG;
  if (new URLSearchParams(location.search).get("plane") === "off") return;
  K.onBuilt(function () {
    const T = K.T, TR = 48;
    const lp = new Float32Array(9), lc = new Float32Array(9), lg = new T.BufferGeometry();
    lg.setAttribute("position", new T.BufferAttribute(lp, 3)); lg.setAttribute("color", new T.BufferAttribute(lc, 3));
    const lights = new T.Points(lg, new T.PointsMaterial({ size: 3.2, sizeAttenuation: false, vertexColors: true, transparent: true, depthWrite: false, fog: false, toneMapped: false }));
    const tp = new Float32Array(TR * 3), ta = new Float32Array(TR), tg = new T.BufferGeometry();
    tg.setAttribute("position", new T.BufferAttribute(tp, 3)); tg.setAttribute("aA", new T.BufferAttribute(ta, 1));
    const trail = new T.Line(tg, new T.ShaderMaterial({
      transparent: true, depthWrite: false, fog: false, uniforms: { uOp: { value: .85 } },
      vertexShader: "attribute float aA; varying float vA; void main(){ vA = aA; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: "varying float vA; uniform float uOp; void main(){ gl_FragColor = vec4(vec3(0.97), vA * uOp); }"
    }));
    for (const o of [lights, trail]) { o.frustumCulled = false; o.visible = false; o.renderOrder = -6; K.scene.add(o); }
    lights.name = "plane-lights"; trail.name = "plane-trail";
    const state = K.plane = { active: false, passes: 0, sat: false, fly };
    let wait = 40 + Math.random() * 120, t = 0, sx = 0, sz = 0, dx = 0, dz = 0, alt = 0, len = 0, s = 0, night = false, drop = 0;
    const hist = [];
    function fly(sat) {
      // 내 둘레 먼 하늘을 한쪽 끝에서 다른 쪽 끝으로 가로지른다(지면에서 보면 2분쯤 걸림)
      const c = K.camera.position, a = Math.random() * Math.PI * 2, off = (Math.random() - .5) * 1400;
      dx = Math.cos(a); dz = Math.sin(a); len = 3600; alt = 520 + Math.random() * 260;
      sx = c.x - dx * len / 2 - dz * off; sz = c.z - dz * len / 2 + dx * off; s = 0; hist.length = 0; drop = 0;
      state.sat = !!sat; if (sat) alt = 1300; state.active = true; state.passes++;
    }
    K.onFrame(function (dt) {
      t += dt;
      const W = K.weather || {}, cover = K.skyDome?.material?.uniforms?.uCover?.value ?? .3, h = K.clock?.hour ?? 12;
      const hidden = K.inside || cover > .72 || W.kind === "rain" || W.kind === "snow" || W.kind === "fog";
      if (!state.active && (wait -= dt) <= 0) { wait = 120 + Math.random() * 240; if (!hidden) { const hh = K.clock?.hour ?? 12; fly((hh >= 19 || hh < 5) && Math.random() < .35); } }
      if (!state.active) { lights.visible = trail.visible = false; return; }
      s += (state.sat ? 55 : 30) * dt; // 실제 비행기는 더 빠르지만 멀리 있어 천천히 움직이는 것처럼 보이게
      const x = sx + dx * s, z = sz + dz * s, y = alt;
      night = h >= 18.8 || h < 5.6;
      if (s > len) { state.active = false; lights.visible = trail.visible = false; return; }
      // 날개 끝 빨강(왼), 초록(오른)은 그대로, 가운데 흰 섬광은 1.3초마다 짧게
      const rx = -dz * 6, rz = dx * 6;
      const strobe = night && (t % 1.3) < .09 ? 1 : 0;
      // 섬광이 꺼졌을 때와 낮에는 가운데 점을 땅 밑으로 치워 검은 점이 남지 않게
      lp.set([x - rx, y, z - rz, x + rx, y, z + rz, x, strobe ? y + 1 : -1e4, z]);
      if (state.sat) { lp.set([x, y, z, x, -1e4, z, x, -1e4, z]); lc.set([.75, .78, .82, 0, 0, 0, 0, 0, 0]); }
      else if (night) lc.set([1, .15, .1, .2, 1, .3, 1, 1, 1]); else lc.set([.93, .94, .96, .93, .94, .96, 1, 1, 1]);
      lg.attributes.position.needsUpdate = lg.attributes.color.needsUpdate = true;
      lights.material.size = state.sat ? 2 : night ? 3.2 : 2.2; lights.visible = !hidden && (!state.sat || night);
      // 비행운: 낮에만, 지나온 자리를 점점 흐리게
      if ((drop += dt) > .5) { drop = 0; hist.unshift([x, y, z]); if (hist.length > TR) hist.pop(); }
      const n = hist.length;
      if (!night && !state.sat && n > 1 && !hidden) {
        for (let i = 0; i < TR; i++) { const p = hist[Math.min(i, n - 1)]; tp[i * 3] = p[0]; tp[i * 3 + 1] = p[1]; tp[i * 3 + 2] = p[2]; ta[i] = i < n ? (1 - i / TR) * Math.min(1, i / 3 + .2) : 0; }
        tp[0] = x; tp[1] = y; tp[2] = z;
        tg.attributes.position.needsUpdate = tg.attributes.aA.needsUpdate = true; trail.visible = true;
      } else trail.visible = false;
    });
  });
})();
