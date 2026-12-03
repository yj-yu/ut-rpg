/* campus-sprinkler.js: 여름 아침(실제 달력 6~9월, 게임 시각 5시 반~8시 반) 잔디밭 스프링클러가 돌아가며 물을 뿌린다.
   땅을 25m 칸으로 나눠 칸마다 정해진 운으로 다섯 칸에 하나쯤 잔디(KRPG.nature.landAt 1) 위에 둔다. 내 둘레 70m 안 가까운 셋(휴대폰 둘)만,
   물방울 점 휴대폰 90개, 그 밖 200개짜리 Points 하나(그리기 호출 1번). 비가 오거나 건물 안이면 멈춘다.
   끄기: ?sprinkler=off, 시험: ?sprinkler=on 이면 달과 시각을 보지 않는다. API: KRPG.sprinkler {on, at, live} */
(function () {
  "use strict";
  const K = window.KRPG;
  const QS = new URLSearchParams(location.search), force = QS.get("sprinkler") === "on";
  if (QS.get("sprinkler") === "off") return;
  K.onBuilt(function () {
    const T = K.T, N = K.mobile ? 90 : 200, NS = K.mobile ? 2 : 3, CELL = 25;
    const pos = new Float32Array(N * 3), al = new Float32Array(N), geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.BufferAttribute(pos, 3)); geo.setAttribute("aAlpha", new T.BufferAttribute(al, 1));
    const mat = new T.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uScale: { value: 600 } },
      vertexShader: "attribute float aAlpha; varying float vA; uniform float uScale;\n" +
        "void main(){ vA = aAlpha; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = 0.16 * uScale / -mv.z; }",
      fragmentShader: "varying float vA; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = (1.0 - smoothstep(0.3, 1.0, d)) * vA; if (a < 0.01) discard; gl_FragColor = vec4(0.88, 0.95, 1.0, a); }"
    });
    const pts = new T.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 2; pts.visible = false; pts.name = "sprinkler-water"; K.scene.add(pts);
    const parts = []; for (let i = 0; i < N; i++) parts.push({ t: 9, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, g: 0 });
    const h32 = (a, b) => { let h = Math.imul(a | 0, 2246822519) ^ Math.imul(b | 0, 3266489917) ^ 0x5bd1e995; h = Math.imul(h ^ (h >>> 15), 2654435761); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };
    const state = K.sprinkler = { on: false, at: [], live: 0 };
    let ax = 1e9, az = 1e9, slot = 0, debt = 0, t = 0;
    function pick(px, pz) {
      ax = px; az = pz; const list = [];
      if (!K.nature?.landAt) { state.at = []; return; }
      for (let i = Math.floor((px - 70) / CELL); i <= Math.floor((px + 70) / CELL); i++) for (let j = Math.floor((pz - 70) / CELL); j <= Math.floor((pz + 70) / CELL); j++) {
        if (h32(i, j) > .22) continue;
        const x = (i + .3 + h32(j, i) * .4) * CELL, z = (j + .3 + h32(i + 5, j + 11) * .4) * CELL;
        if (K.nature.landAt(x, z) !== 1 || K.nature.landAt(x + 4, z) !== 1 || K.nature.landAt(x - 4, z) !== 1 || K.nature.landAt(x, z + 4) !== 1 || K.nature.landAt(x, z - 4) !== 1) continue;
        list.push({ x, z, y: K.hAt ? K.hAt(x, z) : 0, d: Math.hypot(x - px, z - pz), ph: h32(i * 7, j) * 6.283 });
      }
      state.at = list.sort((a, b) => a.d - b.d).slice(0, NS);
    }
    K.onFrame(function (dt) {
      t += dt;
      const P = K.player?.pos, W = K.weather || {}, h = K.clock?.hour ?? 12, mo = new Date().getMonth() + 1;
      const on = !!P && (force || (mo >= 6 && mo <= 9 && h >= 5.5 && h < 8.5)) && W.kind !== "rain" && W.kind !== "snow" && !K.inside;
      state.on = on;
      if (on && Math.hypot(P.x - ax, P.z - az) > 25) pick(P.x, P.z);
      if (on && state.at.length) {
        debt += dt * N / 1.3;
        for (; debt >= 1; debt--) {
          const s = state.at[(Math.random() * state.at.length) | 0], p = parts[slot]; slot = (slot + 1) % N;
          // 머리가 한 바퀴를 6초에 돌며 낮게 비스듬히 뿜는다
          const a = t * 1.05 + s.ph + (Math.random() - .5) * .25, sp = 4.2 + Math.random() * 1.6;
          p.t = 0; p.x = s.x; p.y = s.y + .25; p.z = s.z; p.g = s.y; p.vx = Math.cos(a) * sp; p.vz = Math.sin(a) * sp; p.vy = 2.6 + Math.random() * .8;
        }
      } else debt = 0;
      let live = 0;
      for (let i = 0; i < N; i++) {
        const p = parts[i];
        if (p.t > 2) { al[i] = 0; continue; }
        p.t += dt; p.vy -= 9.8 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        if (p.y < p.g) { p.t = 9; al[i] = 0; continue; }
        pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z; al[i] = .6; live++;
      }
      state.live = live; pts.visible = live > 0;
      if (live) { geo.attributes.position.needsUpdate = geo.attributes.aAlpha.needsUpdate = true; mat.uniforms.uScale.value = K.renderer ? K.renderer.domElement.height * .9 : 600; }
    });
  });
})();
