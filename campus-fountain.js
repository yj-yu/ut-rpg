/* campus-fountain.js: 랜드마크 분수(SCHOOL.landmarks의 kind "fountain")에서 물줄기가 솟았다가 물받이로 떨어진다.
   가장 가까운 분수 하나가 90m 안에 있을 때만, 점(물방울) 휴대폰 100개, 그 밖 240개짜리 Points 하나(그리기 호출 1번).
   한국 분수처럼 얼 수 있는 철(실제 기온 3°C 아래, 날씨를 모르면 12~2월)과 밤(22시~7시)에는 쉰다.
   끄기: ?fountain=off. API: KRPG.fountain {on, live, at, dist} */
(function () {
  "use strict";
  const K = window.KRPG;
  if (new URLSearchParams(location.search).get("fountain") === "off") return;
  K.onBuilt(function () {
    const T = K.T, N = K.mobile ? 100 : 240;
    const spots = () => (K.campusLandmarks?.list || []).filter(l => l.o?.kind === "fountain");
    const pos = new Float32Array(N * 3), al = new Float32Array(N), geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.BufferAttribute(pos, 3)); geo.setAttribute("aAlpha", new T.BufferAttribute(al, 1));
    const mat = new T.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uScale: { value: 600 }, uCol: { value: new T.Color("#e4f2fb") } },
      vertexShader: "attribute float aAlpha; varying float vA; uniform float uScale;\n" +
        "void main(){ vA = aAlpha; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = 0.24 * uScale / -mv.z; }",
      fragmentShader: "varying float vA; uniform vec3 uCol;\n" +
        "void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = (1.0 - smoothstep(0.3, 1.0, d)) * vA; if (a < 0.01) discard; gl_FragColor = vec4(uCol, a); }"
    });
    const pts = new T.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 2; pts.visible = false; pts.name = "fountain-water";
    K.scene.add(pts);
    const parts = []; for (let i = 0; i < N; i++) parts.push({ t: 9, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, floor: 0 });
    const state = K.fountain = { on: false, live: 0, at: null, dist: 1e9 };
    let slot = 0, debt = 0, pick = 0, cur = null;
    K.onFrame(function (dt) {
      const P = K.player?.pos; if (!P) return;
      if ((pick -= dt) <= 0) {
        pick = 1; cur = null; let best = 90;
        for (const f of spots()) { const d = Math.hypot(f.x - P.x, f.z - P.z); if (d < best) { best = d; cur = f; } }
        state.at = cur ? cur.id : null;
      }
      state.dist = cur ? Math.hypot(cur.x - P.x, cur.z - P.z) : 1e9;
      const W = K.weather || {}, mo = new Date().getMonth() + 1, h = K.clock?.hour ?? 12;
      const warm = Number.isFinite(W.temp) ? W.temp >= 3 : !(mo === 12 || mo <= 2);
      const on = !!cur && warm && h >= 7 && h < 22 && !K.inside;
      state.on = on;
      if (on) {
        const r = cur.o.r || 5, cx = cur.x, cz = cur.z, y0 = cur.y;
        debt += dt * N / 1.6;
        for (; debt >= 1; debt--) {
          const p = parts[slot]; slot = (slot + 1) % N;
          p.t = 0;
          if (Math.random() < .4) {
            // 가운데 큰 물줄기: 곧게 솟아 둘레로 흩어지며 위 물받이와 아래 못으로 떨어진다
            const a = Math.random() * 6.283, s = .2 + Math.random() * .7;
            p.x = cx; p.y = y0 + 3.4; p.z = cz; p.vx = Math.cos(a) * s; p.vz = Math.sin(a) * s; p.vy = 5.2 + Math.random() * 1.2; p.floor = y0 + .45;
          } else {
            // 둘레 여섯 물줄기: 바깥에서 가운데 쪽으로 비스듬히 활처럼
            const k = (Math.random() * 6) | 0, a = k * Math.PI / 3, rr = r * .55;
            p.x = cx + Math.cos(a) * rr; p.y = y0 + 1.8; p.z = cz + Math.sin(a) * rr;
            const s = 1 + Math.random() * .3; p.vx = -Math.cos(a) * s * 1.1; p.vz = -Math.sin(a) * s * 1.1; p.vy = 3.4 + Math.random() * .5; p.floor = y0 + .45;
          }
        }
      } else debt = 0;
      let live = 0;
      for (let i = 0; i < N; i++) {
        const p = parts[i];
        if (p.t > 3) { al[i] = 0; continue; }
        p.t += dt; p.vy -= 9.8 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        if (p.y < p.floor) { p.t = 9; al[i] = 0; continue; }
        pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z; al[i] = .65; live++;
      }
      state.live = live; pts.visible = live > 0;
      if (live) {
        geo.attributes.position.needsUpdate = geo.attributes.aAlpha.needsUpdate = true;
        mat.uniforms.uScale.value = K.renderer ? K.renderer.domElement.height * .9 : 600;
        const day = K.clock?.isDay ?? (h > 6.5 && h < 18.5); mat.uniforms.uCol.value.set(day ? "#e4f2fb" : "#7d8ea0");
      }
    });
  });
})();
