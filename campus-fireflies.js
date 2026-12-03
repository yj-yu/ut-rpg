/* campus-fireflies.js: 여름밤 반딧불이. 실제 달력 6~8월, 게임 시각 20시~새벽 1시, 비가 오지 않고 18°C 넘을 때(기온을 모르면 달만 본다)
   내 둘레 30m 안 풀밭 위를 불빛 40개(휴대폰 24개)가 천천히 떠다니며 저마다 박자로 깜빡인다. Points 하나(그리기 호출 1번), 가산 혼합.
   건물 안에선 숨긴다. 시험: ?fireflies=on 이면 달과 기온을 보지 않는다. API: KRPG.fireflies {on} */
(function () {
  "use strict";
  const K = window.KRPG, QS = new URLSearchParams(location.search);
  if (QS.get("fireflies") === "off") return;
  K.onBuilt(function () {
    const T = K.T, N = K.tier === "low" ? 24 : 40, pos = new Float32Array(N * 3), al = new Float32Array(N), seed = [];
    for (let i = 0; i < N; i++) seed.push({ a: Math.random() * 6.28, r: 3 + Math.random() * 27, h: .4 + Math.random() * 1.6, sp: .05 + Math.random() * .08, ph: Math.random() * 6.28, fr: .6 + Math.random() * .9 });
    const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.BufferAttribute(pos, 3)); geo.setAttribute("aAlpha", new T.BufferAttribute(al, 1));
    const mat = new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      uniforms: { uScale: { value: 300 } },
      vertexShader: "attribute float aAlpha; varying float vA; uniform float uScale;\nvoid main(){ vA = aAlpha; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = max(3.0, 0.55 * uScale / -mv.z); }",
      fragmentShader: "varying float vA;\nvoid main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = pow(1.0 - smoothstep(0.0, 1.0, d), 2.0) * vA * 1.6; if (a < 0.01) discard; gl_FragColor = vec4(vec3(0.75, 1.0, 0.35) * a, a); }"
    });
    const pts = new T.Points(geo, mat); pts.frustumCulled = false; pts.visible = false; pts.name = "fireflies"; K.scene.add(pts);
    const state = K.fireflies = { on: false }, force = QS.get("fireflies") === "on";
    let t = 0, cx = null, cz = 0;
    K.onFrame(function (dt) {
      t += dt;
      const W = K.weather || {}, h = K.clock?.hour ?? 12, mo = new Date().getMonth(), P = K.player?.pos;
      const season = force || (mo >= 5 && mo <= 7 && !(Number.isFinite(W.temp) && W.temp < 18));
      const on = !!P && season && (h >= 20 || h < 1) && W.kind !== "rain" && W.kind !== "snow" && !K.inside;
      state.on = pts.visible = on; if (!on) { cx = null; return; }
      // 무리 가운데는 나를 천천히 따라온다(순간이동하면 바로 옮긴다)
      if (cx === null || Math.hypot(P.x - cx, P.z - cz) > 60) { cx = P.x; cz = P.z; }
      cx += (P.x - cx) * Math.min(1, dt * .2); cz += (P.z - cz) * Math.min(1, dt * .2);
      for (let i = 0; i < N; i++) {
        const s = seed[i]; s.a += s.sp * dt;
        const x = cx + Math.cos(s.a) * s.r + Math.sin(t * .4 + s.ph) * 1.5, z = cz + Math.sin(s.a) * s.r + Math.cos(t * .33 + s.ph) * 1.5;
        pos[i * 3] = x; pos[i * 3 + 1] = (K.hAt ? K.hAt(x, z) : P.y) + s.h + Math.sin(t * .7 + s.ph) * .3; pos[i * 3 + 2] = z;
        const b = Math.sin(t * s.fr * 2.4 + s.ph); al[i] = b > .3 ? (b - .3) / .7 : 0;
      }
      geo.attributes.position.needsUpdate = geo.attributes.aAlpha.needsUpdate = true;
      mat.uniforms.uScale.value = K.renderer ? K.renderer.domElement.height * .9 : 600;
    });
  });
})();
