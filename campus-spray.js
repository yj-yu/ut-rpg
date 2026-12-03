/* campus-spray.js: 길이 젖으면(KRPG.weather.wet) 달리는 차 뒷바퀴에서 물보라가 튄다. 내 둘레 70m 안, 시속 20km 넘게
   달리는 차만(많아야 10대). 점 96개짜리 Points 하나(그리기 호출 1번)에 점마다 크기와 투명도를 따로 준다. 마르면 멈춘다.
   차 속도는 위치 변화로 잰다. 끄기: ?spray=off. API: KRPG.spray {live} */
(function () {
  "use strict";
  const K = window.KRPG;
  if (new URLSearchParams(location.search).get("spray") === "off") return;
  K.onBuilt(function () {
    const T = K.T, N = 96, pos = new Float32Array(N * 3), sz = new Float32Array(N), al = new Float32Array(N);
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.BufferAttribute(pos, 3)); geo.setAttribute("aSize", new T.BufferAttribute(sz, 1)); geo.setAttribute("aAlpha", new T.BufferAttribute(al, 1));
    const mat = new T.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uScale: { value: 300 }, uCol: { value: new T.Color("#c9d2da") } },
      vertexShader: "attribute float aSize; attribute float aAlpha; varying float vA; uniform float uScale;\n" +
        "void main(){ vA = aAlpha; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aSize * uScale / -mv.z; }",
      fragmentShader: "varying float vA; uniform vec3 uCol;\n" +
        "void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = (1.0 - smoothstep(0.2, 1.0, d)) * vA; if (a < 0.01) discard; gl_FragColor = vec4(uCol, a); }"
    });
    const pts = new T.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 2; pts.visible = false; pts.name = "road-spray";
    K.scene.add(pts);
    const parts = []; for (let i = 0; i < N; i++) parts.push({ t: 9, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s: 0 });
    const state = K.spray = { live: 0 }, last = new WeakMap();
    let slot = 0, acc = 0;
    K.onFrame(function (dt) {
      const W = K.weather || {}, wet = W.wet || 0, P = K.player?.pos;
      acc += dt;
      if (P && wet > .4 && !K.inside && acc >= .08) {
        const step = acc; acc = 0; let n = 0;
        for (const v of K.vehicles?.fleet || []) {
          if (n >= 10) break;
          if (!v.mesh?.visible || v.exploded || v.alt > .5) continue;
          if (Math.abs(v.x - P.x) > 70 || Math.abs(v.z - P.z) > 70) { last.delete(v); continue; }
          const pv = last.get(v); last.set(v, [v.x, v.z]); if (!pv) continue;
          const sp = Math.hypot(v.x - pv[0], v.z - pv[1]) / step; if (sp < 5.5 || sp > 60) continue; n++;
          const L = v.spec?.length || 4.5, Wd = v.spec?.width || 1.8, fx = Math.sin(v.yaw), fz = Math.cos(v.yaw), rx = Math.cos(v.yaw), rz = -Math.sin(v.yaw);
          const y = (K.hAt ? K.hAt(v.x, v.z) : v.mesh.position.y) + .15, k = Math.min(1, (sp - 5) / 10) * Math.min(1, (wet - .4) / .3);
          for (const sd of Wd < 1 ? [0] : [-1, 1]) {
            const p = parts[slot]; slot = (slot + 1) % N;
            p.t = 0; p.x = v.x - fx * L * .36 + rx * sd * Wd * .42; p.y = y; p.z = v.z - fz * L * .36 + rz * sd * Wd * .42; p.s = (.35 + Math.random() * .25) * (.6 + .4 * k);
            p.vx = -fx * sp * .25 + rx * sd * (.6 + Math.random() * .6); p.vz = -fz * sp * .25 + rz * sd * (.6 + Math.random() * .6); p.vy = .8 + Math.random() * .8; p.k = k;
          }
        }
      } else if (acc >= .08) acc = 0;
      let live = 0;
      for (let i = 0; i < N; i++) {
        const p = parts[i];
        if (p.t < .9) {
          p.t += dt; const f = p.t / .9, damp = Math.exp(-dt * 3);
          p.vx *= damp; p.vz *= damp; p.vy -= 3 * dt; p.x += p.vx * dt; p.y = Math.max(p.y + p.vy * dt, p.y - .02); p.z += p.vz * dt;
          pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z; sz[i] = p.s * (1 + f * 2.5); al[i] = Math.min(1, p.t * 10) * (1 - f) * .38 * (p.k || 1); live++;
        } else al[i] = 0;
      }
      state.live = live; pts.visible = live > 0;
      if (live) { geo.attributes.position.needsUpdate = geo.attributes.aSize.needsUpdate = geo.attributes.aAlpha.needsUpdate = true; mat.uniforms.uScale.value = K.renderer ? K.renderer.domElement.height * .9 : 600; }
    });
  });
})();
