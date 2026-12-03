/* campus-pondmist.js: 선선한 철(실제 기온 14°C 아래, 날씨를 모르면 3~5월, 9~11월) 이른 아침(5시~8시 반)에
   연못(KRPG.nature.ponds) 물낯 위로 물안개가 낮게 깔려 바람 쪽으로 천천히 흐른다. 해가 오를수록 옅어진다.
   내 둘레 150m 안 가장 가까운 연못 하나만, 큰 안개 덩이 점 휴대폰 18개, 그 밖 40개짜리 Points 하나(그리기 호출 1번).
   비, 눈, 건물 안이면 없다. 끄기: ?pondmist=off, 시험: ?pondmist=on 이면 철과 시각을 보지 않는다. API: KRPG.pondmist {on, live} */
(function () {
  "use strict";
  const K = window.KRPG;
  const QS = new URLSearchParams(location.search), force = QS.get("pondmist") === "on";
  if (QS.get("pondmist") === "off") return;
  K.onBuilt(function () {
    const T = K.T, N = K.mobile ? 18 : 40;
    const pos = new Float32Array(N * 3), sz = new Float32Array(N), al = new Float32Array(N), geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.BufferAttribute(pos, 3)); geo.setAttribute("aSize", new T.BufferAttribute(sz, 1)); geo.setAttribute("aAlpha", new T.BufferAttribute(al, 1));
    const mat = new T.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uScale: { value: 600 }, uCol: { value: new T.Color("#e8edf0") } },
      vertexShader: "attribute float aSize; attribute float aAlpha; varying float vA; uniform float uScale;\n" +
        "void main(){ vA = aAlpha; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = min(aSize * uScale / -mv.z, 900.0); }",
      // 납작하고 가장자리가 흐린 덩이
      fragmentShader: "varying float vA; uniform vec3 uCol;\n" +
        "void main(){ vec2 p = (gl_PointCoord - 0.5) * 2.0; p.y *= 1.8; float d = length(p); float a = (1.0 - smoothstep(0.0, 1.0, d)) * vA; if (a < 0.004) discard; gl_FragColor = vec4(uCol, a); }"
    });
    const pts = new T.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 2; pts.visible = false; pts.name = "pond-mist"; K.scene.add(pts);
    const parts = Array.from({ length: N }, () => ({ t: 9, life: 1, x: 0, z: 0, s: 1 }));
    const state = K.pondmist = { on: false, live: 0 };
    const pip = (x, z, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[i], b = p[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
    let scan = 0, near = null, slot = 0, debt = 0;
    K.onFrame(function (dt) {
      const P = K.player?.pos; if (!P) return;
      if ((scan -= dt) <= 0) {
        scan = 2; near = null; let best = 150;
        for (const pd of K.nature?.ponds || []) {
          if (!pd.mb) { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const q of pd.p) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); } pd.mb = { p: pd.p, lv: pd.lv, x0, x1, z0, z1 }; }
          const b = pd.mb; if (b.x0 - P.x > best || P.x - b.x1 > best || b.z0 - P.z > best || P.z - b.z1 > best) continue;
          let d = pip(P.x, P.z, b.p) ? 0 : 1e9; if (d) for (const q of b.p) d = Math.min(d, Math.hypot(q[0] - P.x, q[1] - P.z));
          if (d < best) { best = d; near = b; }
        }
      }
      const W = K.weather || {}, h = K.clock?.hour ?? 12, mo = K.nature?.month || new Date().getMonth() + 1;
      const cool = Number.isFinite(W.temp) ? W.temp < 14 && W.temp > -8 : (mo >= 3 && mo <= 5) || (mo >= 9 && mo <= 11);
      const morning = h >= 5 && h < 8.5, on = !!near && (K.nature?.ice || 0) < .3 && !K.inside && W.kind !== "rain" && W.kind !== "snow" && (force || (cool && morning));
      state.on = on;
      // 해가 오를수록(8시 반에 가까울수록) 옅어진다
      const k = force ? 1 : Math.max(0, Math.min(1, (8.5 - h) / 1.5)) * (Number.isFinite(W.temp) ? Math.min(1, (14 - W.temp) / 8) : .8);
      if (on) {
        debt += dt * N / 9;
        for (let tries = 0; debt >= 1 && tries < 20; tries++) {
          // 물 위 아무 자리: 먼저 내 둘레 80m 안, 안 되면 테두리 상자 안
          let x, z, hit = false;
          for (let j = 0; j < 8 && !hit; j++) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * 80; x = P.x + Math.cos(a) * r; z = P.z + Math.sin(a) * r; hit = pip(x, z, near.p); }
          for (let j = 0; j < 8 && !hit; j++) { x = near.x0 + Math.random() * (near.x1 - near.x0); z = near.z0 + Math.random() * (near.z1 - near.z0); hit = pip(x, z, near.p); }
          if (!hit) continue; debt--;
          const p = parts[slot]; slot = (slot + 1) % N;
          p.t = 0; p.life = 7 + Math.random() * 5; p.x = x; p.z = z; p.y = near.lv + .4 + Math.random() * .5; p.s = 4 + Math.random() * 4; p.k = k;
        }
        if (debt > 2) debt = 2;
      } else debt = 0;
      const w = K.wind?.strength ?? .1, wdx = K.wind?.dx ?? .87, wdz = K.wind?.dz ?? .49, drift = (.15 + w * 1.5) * dt;
      let live = 0;
      for (let i = 0; i < N; i++) {
        const p = parts[i];
        if (p.t >= p.life) { al[i] = 0; continue; }
        p.t += dt; const f = p.t / p.life;
        p.x += wdx * drift; p.z += wdz * drift; p.y += .05 * dt;
        pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z;
        sz[i] = p.s * (1 + f * .8); al[i] = Math.sin(Math.PI * f) * .22 * (p.k ?? 1); live++;
      }
      state.live = live; pts.visible = live > 0;
      if (live) {
        geo.attributes.position.needsUpdate = geo.attributes.aSize.needsUpdate = geo.attributes.aAlpha.needsUpdate = true;
        mat.uniforms.uScale.value = K.renderer ? K.renderer.domElement.height * .9 : 600;
        // 해 뜨기 전에는 푸르스름하게, 해가 뜨면 희게
        mat.uniforms.uCol.value.set(h < 6.3 ? "#b9c6d3" : "#eef1f2");
      }
    });
  });
})();
