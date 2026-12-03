/* campus-breath.js: 바깥이 추우면(실제 기온 4°C 이하, 또는 눈) 숨 쉴 때마다 입김이 하얗게 피어오른다. 뛰면 더 자주 나온다.
   내 둘레 걷는 사람들도 입김을 내고, 40m 안 차는 꽁무니에서 배기 김을 뿜는다. 점 96개짜리 Points 하나(그리기 호출 1번)에 점마다 크기와 투명도를 따로 준다. 건물 안, 차 안에서는 안 나온다.
   기온은 campus-weather.js(KRPG.weather.temp)를 읽는다. 끄기: ?breath=off. API: KRPG.breath {on, live} */
(function () {
  "use strict";
  const K = window.KRPG;
  if (new URLSearchParams(location.search).get("breath") === "off") return;
  K.onBuilt(function () {
    const T = K.T, N = 96, pos = new Float32Array(N * 3), sz = new Float32Array(N), al = new Float32Array(N);
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.BufferAttribute(pos, 3)); geo.setAttribute("aSize", new T.BufferAttribute(sz, 1)); geo.setAttribute("aAlpha", new T.BufferAttribute(al, 1));
    const mat = new T.ShaderMaterial({
      transparent: true, depthWrite: false, fog: false,
      uniforms: { uScale: { value: 300 }, uCol: { value: new T.Color("#eef3f8") } },
      vertexShader: "attribute float aSize; attribute float aAlpha; varying float vA; uniform float uScale;\n" +
        "void main(){ vA = aAlpha; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aSize * uScale / -mv.z; }",
      fragmentShader: "varying float vA; uniform vec3 uCol;\n" +
        "void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = (1.0 - smoothstep(0.2, 1.0, d)) * vA; if (a < 0.01) discard; gl_FragColor = vec4(uCol, a); }"
    });
    const pts = new T.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 2; pts.visible = false; pts.name = "breath";
    K.scene.add(pts);
    const parts = []; for (let i = 0; i < N; i++) parts.push({ t: 9, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s: 0 });
    const state = K.breath = { on: false, live: 0 };
    let next = 0, slot = 0;
    function puff(x, y, z, yaw, speed, strong, k0) {
      const fx = Math.sin(yaw), fz = Math.cos(yaw);
      for (let k = 0; k < k0; k++) {
        const p = parts[slot]; slot = (slot + 1) % N;
        const sp = (strong ? .9 : .55) + Math.random() * .25;
        p.t = 0; p.x = x + fx * .22; p.y = y; p.z = z + fz * .22; p.s = .14 + Math.random() * .08;
        p.vx = fx * sp + (Math.random() - .5) * .15 + speed * fx * .6; p.vz = fz * sp + (Math.random() - .5) * .15 + speed * fz * .6; p.vy = .08 + Math.random() * .1;
      }
    }
    // 가까이 걷는 사람들(25m 안, 많아야 8명)도 저마다 박자로 입김을 낸다
    const pedNext = new WeakMap(), carNext = new WeakMap();
    K.onFrame(function (dt) {
      const P = K.player, W = K.weather; if (!P) return;
      const temp = W?.temp, cold = (Number.isFinite(temp) && temp <= 4) || W?.kind === "snow";
      const on = cold && !K.inside && !K.vehicles?.active && !!P.mesh?.visible;
      state.on = on;
      if (on && (next -= dt) <= 0) { const run = P.run || (P.speed || 0) > 5; puff(P.pos.x, P.pos.y + 1.58 + (P.jumping ? .3 : 0), P.pos.z, P.yaw, P.speed || 0, run, 4); next = run ? .9 + Math.random() * .3 : 1.6 + Math.random() * .8; }
      if (cold && !K.inside) {
        let c = 0;
        for (const q of K.combat?.pedestrians || []) {
          if (c >= 8) break; if (!q.position || q.prone > 0 || q.driver) continue;
          if (Math.abs(q.position.x - P.pos.x) > 25 || Math.abs(q.position.z - P.pos.z) > 25) continue; c++;
          const nt = (pedNext.get(q) ?? Math.random() * 2) - dt;
          if (nt <= 0) { puff(q.position.x, q.position.y + 1.58 * (q.stature || 1), q.position.z, q.yaw || 0, 1.2, false, 3); pedNext.set(q, 1.8 + Math.random() * 1.2); } else pedNext.set(q, nt);
        }
      }
      // 차 배기 김: 시동 걸린(보이는) 차 다섯 대까지, 뒤쪽 낮은 곳에서 뒤로 뿜는다(내가 탄 차도)
      if (cold && !K.inside) {
        let c = 0;
        for (const v of K.vehicles?.fleet || []) {
          if (c >= 5) break; if (!v.mesh?.visible || v.exploded || v.mode === "wreck" || v.mode === "parked" || v.alt > .5 || (v.spec?.width || 1.8) < 1) continue;
          if (Math.abs(v.x - P.pos.x) > 40 || Math.abs(v.z - P.pos.z) > 40) continue; c++;
          const nt = (carNext.get(v) ?? Math.random()) - dt;
          if (nt <= 0) {
            const L = v.spec?.length || 4.5, back = v.yaw + Math.PI, bx = v.x - Math.sin(v.yaw) * (L / 2 + .1) + Math.cos(v.yaw) * .45, bz = v.z - Math.cos(v.yaw) * (L / 2 + .1) - Math.sin(v.yaw) * .45;
            puff(bx, (K.hAt ? K.hAt(v.x, v.z) : v.mesh.position.y) + .35, bz, back, .3, false, 2); carNext.set(v, .5 + Math.random() * .4);
          } else carNext.set(v, nt);
        }
      }
      let live = 0;
      for (let i = 0; i < N; i++) {
        const p = parts[i];
        if (p.t < 1.4) {
          p.t += dt; const k = Math.exp(-dt * 2.2);
          p.vx *= k; p.vz *= k; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
          const f = p.t / 1.4; pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z;
          sz[i] = p.s * (1 + f * 3.5); al[i] = Math.min(1, p.t * 8) * (1 - f) * .42 * (Number.isFinite(temp) ? Math.min(1, (6 - temp) / 6) * .5 + .5 : 1);
          live++;
        } else al[i] = 0;
      }
      state.live = live; pts.visible = live > 0;
      if (live) { geo.attributes.position.needsUpdate = true; geo.attributes.aSize.needsUpdate = true; geo.attributes.aAlpha.needsUpdate = true; mat.uniforms.uScale.value = K.renderer ? K.renderer.domElement.height * .9 : 600; }
    });
  });
})();
