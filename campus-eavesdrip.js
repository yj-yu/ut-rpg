/* campus-eavesdrip.js: 비가 오면 가까운 건물 처마 끝에서 낙숫물이 똑똑 떨어지고, 비가 그친 뒤에도 땅이 젖어 있는 동안(KRPG.weather.wet) 드문드문 떨어진다.
   내 둘레 35m 안 건물 처마를 따라 자리(휴대폰 60, 그 밖 140곳)를 잡고 25m 넘게 움직였을 때만 다시 잡는다.
   물방울 하나가 점 하나(위아래로 길쭉한 줄), 휴대폰 50개, 그 밖 120개짜리 Points 하나(그리기 호출 1번). 눈 오는 날, 건물 안이면 없다.
   처마 높이는 campus-icicles.js와 같은 셈(가장 높은 땅 + 높이 + 캠퍼스 안 6m 넘는 건물은 난간 70cm).
   끄기: ?eavesdrip=off, 시험: ?eavesdrip=on 이면 비가 오는 것처럼. 8m 안에 떨어지면 작게 톡 소리(KRPG.audio.blip, 0.35초에 한 번까지).
   API: KRPG.eavesdrip {on, spots, live, toks} */
(function () {
  "use strict";
  const K = window.KRPG;
  const QS = new URLSearchParams(location.search), force = QS.get("eavesdrip") === "on";
  if (QS.get("eavesdrip") === "off") return;
  K.onBuilt(function () {
    const T = K.T, D = K.D, NS = K.mobile ? 60 : 140, N = K.mobile ? 50 : 120;
    const pos = new Float32Array(N * 3), al = new Float32Array(N), geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.BufferAttribute(pos, 3)); geo.setAttribute("aAlpha", new T.BufferAttribute(al, 1));
    const mat = new T.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uScale: { value: 600 }, uCol: { value: new T.Color("#c9d6e0") } },
      vertexShader: "attribute float aAlpha; varying float vA; uniform float uScale;\n" +
        "void main(){ vA = aAlpha; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(0.5 * uScale / -mv.z, 1.5, 24.0); }",
      // 가늘고 위아래로 긴 물줄기
      fragmentShader: "varying float vA; uniform vec3 uCol;\n" +
        "void main(){ vec2 p = abs(gl_PointCoord - 0.5) * 2.0; float a = (1.0 - smoothstep(0.08, 0.22, p.x)) * (1.0 - smoothstep(0.6, 1.0, p.y)) * vA; if (a < 0.02) discard; gl_FragColor = vec4(uCol, a); }"
    });
    const pts = new T.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 2; pts.visible = false; pts.name = "eave-drips"; K.scene.add(pts);
    const spots = []; // [x, top, z, floor]
    const drops = Array.from({ length: N }, () => ({ t: 9, x: 0, y: 0, z: 0, vy: 0, floor: 0 }));
    const state = K.eavesdrip = { on: false, spots: 0, live: 0, toks: 0 };
    let ax = 1e9, az = 1e9, slot = 0, debt = 0, tok = 0;
    function pick(px, pz) {
      ax = px; az = pz; spots.length = 0;
      const bs = (D?.b || []).filter(b => b.c && b.p && b.p.length > 2 && Math.abs(b.c[0] - px) < 60 && Math.abs(b.c[1] - pz) < 60)
        .sort((a, b) => Math.hypot(a.c[0] - px, a.c[1] - pz) - Math.hypot(b.c[0] - px, b.c[1] - pz));
      for (const b of bs) {
        const h = +b.h || 8; if (h < 3) continue;
        let gmax = -Infinity; for (const q of b.p) gmax = Math.max(gmax, K.hAt ? K.hAt(q[0], q[1]) : 0);
        const top = gmax + h + (b.in && h >= 6 ? .7 : 0) - .05, p = b.p;
        for (let i = 0; i < p.length && spots.length < NS; i++) {
          const a = p[i], c = p[(i + 1) % p.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]); if (L < 1) continue;
          let nx = (c[1] - a[1]) / L, nz = -(c[0] - a[0]) / L;
          const mx = (a[0] + c[0]) / 2, mz = (a[1] + c[1]) / 2; if ((mx - b.c[0]) * nx + (mz - b.c[1]) * nz < 0) { nx = -nx; nz = -nz; }
          for (let s = .6; s < L - .4 && spots.length < NS; s += 1.5 + Math.random() * 2) {
            const x = a[0] + (c[0] - a[0]) * s / L + nx * .15, z = a[1] + (c[1] - a[1]) * s / L + nz * .15;
            if (Math.hypot(x - px, z - pz) > 35) continue;
            spots.push([x, top, z, K.hAt ? K.hAt(x, z) : 0]);
          }
        }
        if (spots.length >= NS) break;
      }
      state.spots = spots.length;
    }
    K.onFrame(function (dt) {
      const W = K.weather || {}, P = K.player?.pos; if (!P) return;
      const raining = force || W.kind === "rain", wet = force ? 1 : (W.wet || 0);
      const on = !K.inside && W.kind !== "snow" && (raining || wet > .25);
      state.on = on;
      if (on && Math.hypot(P.x - ax, P.z - az) > 25) pick(P.x, P.z);
      if (on && spots.length) {
        // 비 올 때는 처마 한 곳에서 1~2초마다, 그친 뒤에는 젖은 정도만큼 드물게
        debt += dt * spots.length * (raining ? .7 : .15 * wet);
        for (; debt >= 1; debt--) {
          const s = spots[(Math.random() * spots.length) | 0], d = drops[slot]; slot = (slot + 1) % N;
          d.t = 0; d.x = s[0]; d.y = s[1]; d.z = s[2]; d.vy = 0; d.floor = s[3];
        }
      } else debt = 0;
      let live = 0; tok -= dt;
      for (let i = 0; i < N; i++) {
        const d = drops[i];
        if (d.t > 4) { al[i] = 0; continue; }
        d.t += dt; d.vy -= 9.8 * dt; d.y += d.vy * dt;
        if (d.y <= d.floor + .05) { d.t = 9; al[i] = 0; if (tok <= 0 && Math.abs(d.x - P.x) + Math.abs(d.z - P.z) < 8) { tok = .35; K.audio?.blip?.(1300 + Math.random() * 700, .07, "sine", .035, 520); state.toks++; } continue; }
        pos[i * 3] = d.x; pos[i * 3 + 1] = d.y; pos[i * 3 + 2] = d.z; al[i] = Math.min(.75, .25 - d.vy * .05); live++;
      }
      state.live = live; pts.visible = live > 0;
      if (live) {
        geo.attributes.position.needsUpdate = geo.attributes.aAlpha.needsUpdate = true;
        mat.uniforms.uScale.value = K.renderer ? K.renderer.domElement.height * .9 : 600;
        const h = K.clock?.hour ?? 12; mat.uniforms.uCol.value.set((K.clock?.isDay ?? (h > 6.5 && h < 18.5)) ? "#c9d6e0" : "#7f8c99");
      }
    });
  });
})();
