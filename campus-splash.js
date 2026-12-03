/* campus-splash.js: 비가 오면(KRPG.weather.kind === "rain") 내 둘레 땅에 빗방울이 떨어져 작은 고리가 퍼졌다 사라진다.
   점 하나가 고리 하나(셰이더로 고리 모양을 그림), Points 하나(그리기 호출 1번). 휴대폰 60개, 그 밖 140개를 돌려 쓴다.
   센 비(코드 65, 82, 95 이상)는 더 자주 튄다. 걷거나 뛰면 발 디딜 때마다 발밑에서 조금 더 큰 물 고리가 퍼지고, 40m 안 달리는 차(많아야 6대)는 뒷바퀴 자리에서 물을 튀긴다. 건물 안이면 멈춘다. 끄기: ?splash=off. API: KRPG.splash {live, steps, cars} */
(function () {
  "use strict";
  const K = window.KRPG;
  if (new URLSearchParams(location.search).get("splash") === "off") return;
  const HEAVY = [65, 67, 82, 95, 96, 99];
  K.onBuilt(function () {
    const T = K.T, N = K.mobile ? 60 : 140, pos = new Float32Array(N * 3), sz = new Float32Array(N), al = new Float32Array(N), age = new Float32Array(N).fill(9), big = new Float32Array(N);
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
    const state = K.splash = { live: 0, steps: 0, cars: 0 };
    let slot = 0, debt = 0, lx = null, lz = 0, side = 1; const carLast = new WeakMap();
    K.onFrame(function (dt) {
      const W = K.weather || {}, P = K.player?.pos;
      if (P && W.kind === "rain" && !K.inside) {
        // 1초에 튀는 수: 보통 비 90개, 센 비 180개(휴대폰은 절반)
        debt += dt * (HEAVY.includes(W.code) ? 180 : 90) * (K.mobile ? .5 : 1);
        for (; debt >= 1; debt--) {
          const i = slot; slot = (slot + 1) % N;
          const a = Math.random() * 6.283, r = 1.5 + Math.sqrt(Math.random()) * 13, x = P.x + Math.cos(a) * r, z = P.z + Math.sin(a) * r;
          pos[i * 3] = x; pos[i * 3 + 1] = (K.hAt ? K.hAt(x, z) : P.y) + .04; pos[i * 3 + 2] = z; age[i] = 0; big[i] = 0;
        }
        // 발밑 물 튀김: 75cm마다 왼발 오른발 번갈아(차를 타거나 뛰어오른 동안은 없다)
        const pl = K.player;
        if (K.vehicles?.active || pl.jumping || !pl.mesh?.visible) lx = null;
        else if (lx === null) { lx = P.x; lz = P.z; }
        else {
          const dx = P.x - lx, dz = P.z - lz, d = Math.hypot(dx, dz);
          if (d > 4) { lx = P.x; lz = P.z; }
          else if (d >= .75) {
            const yaw = Math.atan2(dx, dz); side = -side;
            const x = P.x + Math.cos(yaw) * .12 * side, z = P.z - Math.sin(yaw) * .12 * side, i = slot; slot = (slot + 1) % N;
            pos[i * 3] = x; pos[i * 3 + 1] = (K.hAt ? K.hAt(x, z) : P.y) + .05; pos[i * 3 + 2] = z; age[i] = 0; big[i] = 1; state.steps++;
            lx = P.x; lz = P.z;
          }
        }
        // 차 바퀴 물 튀김: 1초에 6m 넘게 달린 차만
        let c = 0;
        for (const v of K.vehicles?.fleet || []) {
          if (c >= 6) break; if (!v.mesh?.visible || v.exploded || v.alt > .3 || (v.spec?.width || 1.8) < 1) continue;
          if (Math.abs(v.x - P.x) > 40 || Math.abs(v.z - P.z) > 40) { carLast.delete(v); continue; } c++;
          const lp = carLast.get(v); carLast.set(v, [v.x, v.z]); if (!lp || !dt) continue;
          const sp = Math.hypot(v.x - lp[0], v.z - lp[1]) / dt; if (sp < 6 || sp > 60 || Math.random() > dt * 14) continue;
          const L = (v.spec?.length || 4.5) * .32, Wd = (v.spec?.width || 1.8) * .42, fx = Math.sin(v.yaw), fz = Math.cos(v.yaw);
          for (const sd of [-1, 1]) {
            const x = v.x - fx * L + fz * Wd * sd, z = v.z - fz * L - fx * Wd * sd, i = slot; slot = (slot + 1) % N;
            pos[i * 3] = x; pos[i * 3 + 1] = (K.hAt ? K.hAt(x, z) : P.y) + .05; pos[i * 3 + 2] = z; age[i] = 0; big[i] = 1; state.cars++;
          }
        }
      } else { debt = 0; lx = null; }
      let live = 0;
      for (let i = 0; i < N; i++) {
        const L = big[i] ? .45 : .3;
        if (age[i] < L) { age[i] += dt; const f = Math.min(1, age[i] / L); sz[i] = big[i] ? .2 + f * .75 : .12 + f * .4; al[i] = (1 - f) * (big[i] ? .85 : .7); live++; }
        else al[i] = 0;
      }
      state.live = live; pts.visible = live > 0;
      if (live) { geo.attributes.position.needsUpdate = geo.attributes.aSize.needsUpdate = geo.attributes.aAlpha.needsUpdate = true; mat.uniforms.uScale.value = K.renderer ? K.renderer.domElement.height * .9 : 600; }
    });
  });
})();
