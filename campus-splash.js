/* campus-splash.js: 비가 오면(KRPG.weather.kind === "rain") 내 둘레 땅에 빗방울이 떨어져 작은 고리가 퍼졌다 사라진다.
   점 하나가 고리 하나(셰이더로 고리 모양을 그림), Points 하나(그리기 호출 1번). 휴대폰 60개, 그 밖 140개를 돌려 쓴다.
   센 비(코드 65, 82, 95 이상)는 더 자주 튄다. 건물 안이면 멈춘다. 끄기: ?splash=off. API: KRPG.splash {live} */
(function () {
  "use strict";
  const K = window.KRPG;
  if (new URLSearchParams(location.search).get("splash") === "off") return;
  const HEAVY = [65, 67, 82, 95, 96, 99];
  K.onBuilt(function () {
    const T = K.T, N = K.mobile ? 60 : 140, pos = new Float32Array(N * 3), sz = new Float32Array(N), al = new Float32Array(N), age = new Float32Array(N).fill(9);
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.BufferAttribute(pos, 3)); geo.setAttribute("aSize", new T.BufferAttribute(sz, 1)); geo.setAttribute("aAlpha", new T.BufferAttribute(al, 1));
    const mat = new T.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uScale: { value: 600 }, uCol: { value: new T.Color("#dfe8f2") } },
      vertexShader: "attribute float aSize; attribute float aAlpha; varying float vA; uniform float uScale;\n" +
        "void main(){ vA = aAlpha; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aSize * uScale / -mv.z; }",
      // 위에서 보면 둥근 고리, 비스듬히 보면 납작해 보이도록 세로를 눌러 그린다
      fragmentShader: "varying float vA; uniform vec3 uCol;\n" +
        "void main(){ vec2 p = (gl_PointCoord - 0.5) * 2.0; p.y *= 2.6; float d = length(p); float a = (1.0 - smoothstep(0.0, 0.22, abs(d - 0.72))) * vA; if (a < 0.01) discard; gl_FragColor = vec4(uCol, a); }"
    });
    const pts = new T.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 2; pts.visible = false; pts.name = "rain-splash";
    K.scene.add(pts);
    const state = K.splash = { live: 0 };
    let slot = 0, debt = 0;
    K.onFrame(function (dt) {
      const W = K.weather || {}, P = K.player?.pos;
      if (P && W.kind === "rain" && !K.inside) {
        // 1초에 튀는 수: 보통 비 90개, 센 비 180개(휴대폰은 절반)
        debt += dt * (HEAVY.includes(W.code) ? 180 : 90) * (K.mobile ? .5 : 1);
        for (; debt >= 1; debt--) {
          const i = slot; slot = (slot + 1) % N;
          const a = Math.random() * 6.283, r = 1.5 + Math.sqrt(Math.random()) * 13, x = P.x + Math.cos(a) * r, z = P.z + Math.sin(a) * r;
          pos[i * 3] = x; pos[i * 3 + 1] = (K.hAt ? K.hAt(x, z) : P.y) + .04; pos[i * 3 + 2] = z; age[i] = 0;
        }
      } else debt = 0;
      let live = 0;
      for (let i = 0; i < N; i++) {
        if (age[i] < .3) { age[i] += dt; const f = Math.min(1, age[i] / .3); sz[i] = .12 + f * .4; al[i] = (1 - f) * .7; live++; }
        else al[i] = 0;
      }
      state.live = live; pts.visible = live > 0;
      if (live) { geo.attributes.position.needsUpdate = geo.attributes.aSize.needsUpdate = geo.attributes.aAlpha.needsUpdate = true; mat.uniforms.uScale.value = K.renderer ? K.renderer.domElement.height * .9 : 600; }
    });
  });
})();
