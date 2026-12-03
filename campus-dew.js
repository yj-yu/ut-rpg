/* campus-dew.js: 맑은 아침(6시 반~9시 반) 풀밭에 맺힌 이슬이나 서리가 햇빛을 받아 여기저기 반짝인다.
   내 둘레 3~22m 풀밭(자연 모듈 KRPG.nature.landAt가 잔디나 빈 땅이라고 하는 곳)에 반짝이는 점이 잠깐 켜졌다 꺼진다.
   점 휴대폰 40개, 그 밖 90개짜리 Points 하나(그리기 호출 1번). 비, 눈, 안개, 흐린 날, 건물 안에서는 없다.
   끄기: ?dew=off. API: KRPG.dew {on, live} */
(function () {
  "use strict";
  const K = window.KRPG;
  if (new URLSearchParams(location.search).get("dew") === "off") return;
  K.onBuilt(function () {
    const T = K.T, N = K.mobile ? 40 : 90;
    const pos = new Float32Array(N * 3), al = new Float32Array(N), age = new Float32Array(N).fill(9), life = new Float32Array(N).fill(1);
    const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.BufferAttribute(pos, 3)); geo.setAttribute("aAlpha", new T.BufferAttribute(al, 1));
    const mat = new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      uniforms: { uPx: { value: 6 } },
      vertexShader: "attribute float aAlpha; varying float vA; uniform float uPx; void main(){ vA = aAlpha; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_PointSize = uPx; }",
      // 작은 십자 빛: 가운데 점과 가로세로로 짧게 뻗는 빛살
      fragmentShader: "varying float vA; void main(){ vec2 p = abs(gl_PointCoord - 0.5) * 2.0; float a = max(1.0 - smoothstep(0.0, 0.35, length(p)), (1.0 - smoothstep(0.0, 0.12, min(p.x, p.y))) * (1.0 - max(p.x, p.y))) * vA; if (a < 0.02) discard; gl_FragColor = vec4(vec3(1.0, 0.98, 0.92) * a, a); }"
    });
    const pts = new T.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 2; pts.visible = false; pts.name = "dew-glints";
    K.scene.add(pts);
    const state = K.dew = { on: false, live: 0 };
    let slot = 0, debt = 0;
    K.onFrame(function (dt) {
      const P = K.player?.pos, W = K.weather || {}, h = K.clock?.hour ?? 12;
      const clear = (W.cloud ?? 0) < .7 && !["rain", "snow", "fog"].includes(W.kind);
      const on = !!P && clear && h >= 6.5 && h < 9.5 && !K.inside && (W.snow || 0) < .5 && !!K.nature?.landAt;
      state.on = on;
      if (on) {
        // 해가 오를수록(9시 반에 가까울수록) 이슬이 말라 줄어든다. 서리 낀 날은 더 많이
        const k = Math.min(1, (9.5 - h) / 1.5) * ((W.frost || 0) > .2 ? 1.5 : 1);
        debt += dt * 40 * k * (K.mobile ? .5 : 1);
        for (let tries = 0; debt >= 1 && tries < 30; tries++) {
          const a = Math.random() * 6.283, r = 3 + Math.sqrt(Math.random()) * 19, x = P.x + Math.cos(a) * r, z = P.z + Math.sin(a) * r;
          const la = K.nature.landAt(x, z); if (la !== 0 && la !== 1) continue;
          debt--; const i = slot; slot = (slot + 1) % N;
          pos[i * 3] = x; pos[i * 3 + 1] = (K.hAt ? K.hAt(x, z) : P.y) + .06; pos[i * 3 + 2] = z; age[i] = 0; life[i] = .25 + Math.random() * .35;
        }
        if (debt > 3) debt = 3;
      } else debt = 0;
      let live = 0;
      for (let i = 0; i < N; i++) {
        if (age[i] < life[i]) { age[i] += dt; const f = age[i] / life[i]; al[i] = Math.sin(Math.PI * Math.min(1, f)) * .95; live++; }
        else al[i] = 0;
      }
      state.live = live; pts.visible = live > 0;
      if (live) { geo.attributes.position.needsUpdate = geo.attributes.aAlpha.needsUpdate = true; mat.uniforms.uPx.value = Math.round(6 * Math.min(2, K.renderer?.getPixelRatio?.() || 1)); }
    });
  });
})();
