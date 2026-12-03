/* campus-motes.js: 봄(실제 달력 4~5월) 맑은 낮에는 송홧가루와 꽃가루가, 가을(9~10월) 맑은 오후에는 작은 날벌레와 먼지가
   햇빛에 반짝이며 내 둘레를 천천히 떠다닌다. 내 둘레 14m 상자 안 점 휴대폰 40개, 그 밖 90개짜리 Points 하나(그리기 호출 1번),
   바람(KRPG.wind) 쪽으로 흘러가다 상자를 벗어나면 반대편에서 다시 들어온다. 비, 눈, 흐린 날, 밤, 건물 안이면 숨는다.
   끄기: ?motes=off, 시험: ?motes=on 이면 달과 시각을 보지 않는다. API: KRPG.motes {on, kind} */
(function () {
  "use strict";
  const K = window.KRPG;
  const QS = new URLSearchParams(location.search), force = QS.get("motes") === "on";
  if (QS.get("motes") === "off") return;
  K.onBuilt(function () {
    const T = K.T, N = K.mobile ? 40 : 90, B = 14;
    const pos = new Float32Array(N * 3), ph = new Float32Array(N), geo = new T.BufferGeometry();
    for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - .5) * 2 * B; pos[i * 3 + 1] = .3 + Math.random() * 4; pos[i * 3 + 2] = (Math.random() - .5) * 2 * B; ph[i] = Math.random() * 6.283; }
    geo.setAttribute("position", new T.BufferAttribute(pos, 3)); geo.setAttribute("aPh", new T.BufferAttribute(ph, 1));
    const mat = new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      uniforms: { uT: { value: 0 }, uCol: { value: new T.Color("#fff0b0") }, uPx: { value: 3 } },
      vertexShader: "attribute float aPh; varying float vA; uniform float uT; uniform float uPx; void main(){ vA = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(uT * 1.7 + aPh * 5.0), 3.0); vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = uPx * clamp(12.0 / -mv.z, 0.6, 2.2); }",
      fragmentShader: "varying float vA; uniform vec3 uCol; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = (1.0 - smoothstep(0.0, 1.0, d)) * vA * 0.8; if (a < 0.02) discard; gl_FragColor = vec4(uCol * a, a); }"
    });
    const pts = new T.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 2; pts.visible = false; pts.name = "sun-motes"; K.scene.add(pts);
    const state = K.motes = { on: false, kind: "" };
    let t = 0;
    K.onFrame(function (dt) {
      t += dt;
      const P = K.player?.pos, W = K.weather || {}, h = K.clock?.hour ?? 12, mo = new Date().getMonth() + 1;
      const kind = force ? "pollen" : (mo === 4 || mo === 5) && h > 9 && h < 17.5 ? "pollen" : (mo === 9 || mo === 10) && h > 13 && h < 18 ? "dust" : "";
      const on = !!P && !!kind && (force || ((W.cloud ?? 0) < .5 && !["rain", "snow", "fog"].includes(W.kind))) && !K.inside;
      state.on = on; state.kind = on ? kind : ""; pts.visible = on; if (!on) return;
      const w = K.wind?.strength ?? .1, dx = (K.wind?.dx ?? .87) * w * 2.2 * dt, dz = (K.wind?.dz ?? .49) * w * 2.2 * dt;
      // 점 자리는 나를 가운데로 한 상자 안 좌표. 바람에 흐르고 위아래로 살랑인다
      for (let i = 0; i < N; i++) {
        const j = i * 3; pos[j] += dx + Math.sin(t * .7 + ph[i] * 3) * .12 * dt; pos[j + 2] += dz + Math.cos(t * .6 + ph[i] * 2) * .12 * dt; pos[j + 1] += Math.sin(t * .9 + ph[i] * 4) * .08 * dt;
        if (pos[j] > B) pos[j] -= 2 * B; else if (pos[j] < -B) pos[j] += 2 * B;
        if (pos[j + 2] > B) pos[j + 2] -= 2 * B; else if (pos[j + 2] < -B) pos[j + 2] += 2 * B;
      }
      geo.attributes.position.needsUpdate = true; pts.position.set(P.x, P.y, P.z);
      mat.uniforms.uT.value = t; mat.uniforms.uCol.value.set(kind === "pollen" ? "#fff0a8" : "#f4e6cf");
      mat.uniforms.uPx.value = 3 * Math.min(2, K.renderer?.getPixelRatio?.() || 1);
    });
  });
})();
