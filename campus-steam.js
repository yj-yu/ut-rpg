/* campus-steam.js: 추운 날(실제 기온 8°C 아래, 또는 날씨를 모를 때 11~3월) 큰 건물 옥상에서 난방 김이 하얗게 피어올라
   바람 쪽으로 흩어진다. 내 둘레 260m 안 큰 건물 몇 채(휴대폰 5, 그 밖 9)만 고르고, 40m 넘게 움직였을 때만 다시 고른다.
   김 덩이 하나가 점 하나, Points 하나(그리기 호출 1번). 비가 오거나 건물 안이면 멈춘다.
   끄기: ?steam=off. API: KRPG.steam {live, vents} */
(function () {
  "use strict";
  const K = window.KRPG;
  if (new URLSearchParams(location.search).get("steam") === "off") return;
  K.onBuilt(function () {
    const T = K.T, D = K.D, N = K.mobile ? 70 : 160, NV = K.mobile ? 5 : 9;
    const pos = new Float32Array(N * 3), sz = new Float32Array(N), al = new Float32Array(N);
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.BufferAttribute(pos, 3)); geo.setAttribute("aSize", new T.BufferAttribute(sz, 1)); geo.setAttribute("aAlpha", new T.BufferAttribute(al, 1));
    const mat = new T.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uScale: { value: 600 }, uCol: { value: new T.Color(1, 1, 1) } },
      vertexShader: "attribute float aSize; attribute float aAlpha; varying float vA; uniform float uScale;\n" +
        "void main(){ vA = aAlpha; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aSize * uScale / -mv.z; }",
      fragmentShader: "varying float vA; uniform vec3 uCol;\n" +
        "void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = (1.0 - smoothstep(0.1, 1.0, d)) * vA; if (a < 0.01) discard; gl_FragColor = vec4(uCol, a); }"
    });
    const pts = new T.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 2; pts.visible = false; pts.name = "roof-steam";
    K.scene.add(pts);
    // 옥상 김 자리 후보: 바닥이 넓은(꼭짓점 사이가 먼) 건물의 가운데 위
    const cand = [];
    for (const b of D?.b || []) {
      const c = b.c, p = b.p, h = +b.h || 0; if (!c || !p || p.length < 3 || h < 9) continue;
      let ext = 0; for (const q of p) ext = Math.max(ext, Math.hypot(q[0] - c[0], q[1] - c[1]));
      if (ext < 14) continue;
      cand.push({ x: c[0], z: c[1], top: (K.hAt ? K.hAt(c[0], c[1]) : 0) + h + .6, ext });
    }
    const parts = []; for (let i = 0; i < N; i++) parts.push({ t: 9, life: 1, x: 0, y: 0, z: 0, s: 1 });
    const state = K.steam = { live: 0, vents: [] };
    let vx = 1e9, vz = 1e9, slot = 0, debt = 0, t = 0;
    K.onFrame(function (dt) {
      t += dt;
      const W = K.weather || {}, P = K.player?.pos, mo = new Date().getMonth() + 1;
      const cold = Number.isFinite(W.temp) ? W.temp < 8 : (mo >= 11 || mo <= 3);
      const go = !!P && cold && !K.inside && W.kind !== "rain" && cand.length > 0;
      if (go && Math.hypot(P.x - vx, P.z - vz) > 40) {
        vx = P.x; vz = P.z;
        state.vents = cand.filter(c => Math.abs(c.x - P.x) < 260 && Math.abs(c.z - P.z) < 260)
          .sort((a, b) => b.ext / (1 + Math.hypot(b.x - P.x, b.z - P.z) / 70) - a.ext / (1 + Math.hypot(a.x - P.x, a.z - P.z) / 70)).slice(0, NV) // 크고 가까운 건물부터
          .map(c => ({ x: c.x + (Math.random() - .5) * c.ext * .5, z: c.z + (Math.random() - .5) * c.ext * .5, y: c.top }));
      }
      const vents = state.vents;
      if (go && vents.length) {
        // 추울수록 김이 짙다
        const k = Number.isFinite(W.temp) ? Math.min(1, Math.max(.35, (8 - W.temp) / 10)) : .6;
        debt += dt * vents.length * 2.4 * k;
        for (; debt >= 1; debt--) {
          const v = vents[(Math.random() * vents.length) | 0], p = parts[slot]; slot = (slot + 1) % N;
          p.t = 0; p.life = 5 + Math.random() * 3; p.x = v.x + (Math.random() - .5); p.y = v.y; p.z = v.z + (Math.random() - .5); p.s = 3 + Math.random() * 2; p.k = k;
        }
      } else debt = 0;
      const w = K.wind?.strength ?? .1, wdx = K.wind?.dx ?? .87, wdz = K.wind?.dz ?? .49;
      let live = 0;
      for (let i = 0; i < N; i++) {
        const p = parts[i];
        if (p.t >= p.life) { al[i] = 0; continue; }
        p.t += dt; const f = p.t / p.life;
        p.y += (1.4 - f * .8) * dt; p.x += (.4 + w * 6) * wdx * dt; p.z += (.4 + w * 6) * wdz * dt;
        pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z;
        sz[i] = p.s * (1 + f * 2.6); al[i] = Math.min(1, p.t * 1.5) * (1 - f) * .5 * (p.k || .6); live++;
      }
      state.live = live; pts.visible = live > 0;
      if (live) {
        geo.attributes.position.needsUpdate = geo.attributes.aSize.needsUpdate = geo.attributes.aAlpha.needsUpdate = true;
        mat.uniforms.uScale.value = K.renderer ? K.renderer.domElement.height * .9 : 600;
        // 밤에는 김이 어둑하게(하늘빛을 조금 받는다)
        const h = K.clock?.hour ?? 12, day = K.clock?.isDay ?? (h > 6.5 && h < 18.5); mat.uniforms.uCol.value.setScalar(day ? .95 : .35);
      }
    });
  });
})();
