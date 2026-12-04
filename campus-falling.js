/* campus-falling.js: 4월에는 벚나무에서 꽃잎이, 10~11월에는 활엽수에서 단풍잎이 하늘하늘 떨어진다. 내 둘레 32m 안 나무만.
   잎은 바람(KRPG.wind) 쪽으로 밀리며 빙글빙글 흔들린다. 계절은 자연 모듈(KRPG.nature.month, 계절 단추 포함)을 따른다.
   점 하나가 잎 하나, Points 하나(그리기 호출 1번), 휴대폰 40개, 그 밖 90개. 건물 안이나 비, 눈이 오면 멈춘다.
   단풍철 깔린 잎 위를 뛰면 잎이 차여 날아오른다(KRPG.falling.kicked).
   땅에 닿은 잎은 납작한 잎 조각(InstancedMesh 하나, 가장 최근 휴대폰 120, 그 밖 300장)으로 깔려 쌓이고, 철이 지나거나 눈이 오면 숨는다.
   끄기: ?falling=off. API: KRPG.falling {live, kind, fallen} */
(function () {
  "use strict";
  const K = window.KRPG;
  if (new URLSearchParams(location.search).get("falling") === "off") return;
  const DECID = ["maple", "zelkova", "ginkgo", "oak", "cherry", "magnolia"];
  K.onBuilt(function () {
    const T = K.T, N = K.mobile ? 40 : 90;
    const pos = new Float32Array(N * 3), col = new Float32Array(N * 3), al = new Float32Array(N), ph = new Float32Array(N);
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.BufferAttribute(pos, 3)); geo.setAttribute("color", new T.BufferAttribute(col, 3));
    geo.setAttribute("aAlpha", new T.BufferAttribute(al, 1)); geo.setAttribute("aPhase", new T.BufferAttribute(ph, 1));
    const mat = new T.ShaderMaterial({
      transparent: true, depthWrite: false, vertexColors: true,
      uniforms: { uScale: { value: 600 }, uTime: { value: 0 }, uLight: { value: 1 } },
      vertexShader: "attribute float aAlpha; attribute float aPhase; varying float vA; varying vec3 vC; varying float vR; uniform float uScale; uniform float uTime;\n" +
        "void main(){ vA = aAlpha; vC = color; vR = uTime * 3.0 + aPhase * 6.283; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = 0.3 * uScale / -mv.z; }",
      // 납작한 타원 잎이 돌며 앞뒤로 뒤집히는 것처럼 폭이 바뀐다
      fragmentShader: "varying float vA; varying vec3 vC; varying float vR; uniform float uLight;\n" +
        "void main(){ vec2 p = (gl_PointCoord - 0.5) * 2.0; float c = cos(vR), s = sin(vR); p = vec2(c * p.x - s * p.y, s * p.x + c * p.y); p.y /= 0.25 + 0.75 * abs(sin(vR * 0.7));\n" +
        " float d = length(p * vec2(1.0, 1.9)); float a = (1.0 - smoothstep(0.75, 1.0, d)) * vA; if (a < 0.02) discard; gl_FragColor = vec4(vC * uLight, a); }"
    });
    const pts = new T.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 2; pts.visible = false; pts.name = "falling-leaves";
    K.scene.add(pts);
    const parts = []; for (let i = 0; i < N; i++) parts.push({ on: false, x: 0, y: 0, z: 0, g: 0, vy: 1 });
    // 땅에 깔린 잎
    const NF = K.mobile ? 120 : 300;
    const fmat = new T.MeshLambertMaterial({ side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3 });
    const fallen = new T.InstancedMesh(new T.CircleGeometry(.09, 6).scale(1, 1.7, 1).rotateX(-Math.PI / 2), fmat, NF);
    fallen.instanceMatrix.setUsage(T.DynamicDrawUsage); fallen.setColorAt(0, new T.Color()); fallen.count = 0; fallen.frustumCulled = false; fallen.visible = false; fallen.name = "fallen-leaves";
    K.scene.add(fallen);
    const FM = new T.Matrix4(), FQ = new T.Quaternion(), FE = new T.Euler(), FP = new T.Vector3(), FS = new T.Vector3(1, 1, 1);
    let fslot = 0, fkind = "";
    const land = (x, y, z, i, hex) => {
      FE.set((Math.random() - .5) * .3, Math.random() * 6.283, (Math.random() - .5) * .3); FQ.setFromEuler(FE); FP.set(x, y + .03, z); FS.setScalar(.8 + Math.random() * .5);
      FM.compose(FP, FQ, FS); fallen.setMatrixAt(fslot, FM); fallen.setColorAt(fslot, (hex ? C.set(hex) : C.fromArray(col, i * 3)).multiplyScalar(.82));
      fslot = (fslot + 1) % NF; fallen.count = state.fallen = Math.min(NF, fallen.count + 1);
      fallen.instanceMatrix.needsUpdate = true; fallen.instanceColor.needsUpdate = true;
    };
    const state = K.falling = { live: 0, kind: "", fallen: 0 };
    const C = new T.Color(), LEAF = ["#c8452c", "#e07a2a", "#e9b23a", "#b5652a", "#d8c24a"];
    // 나무마다 단풍 빛: 은행은 노랑, 단풍나무는 빨강, 느티나무와 참나무는 갈색과 주황
    const BYSP = { ginkgo: ["#e9c23a", "#f0d04a", "#d8b02a"], maple: ["#c8352a", "#d8452c", "#e0622a"], zelkova: ["#b5652a", "#c87a32", "#a85a2a"], oak: ["#9a6a32", "#b07a3a", "#8a5a2a"] };
    const leafHex = sp => { const a = BYSP[sp] || LEAF; return a[(Math.random() * a.length) | 0]; };
    let near = [], nx = 1e9, nz = 1e9, kindWas = "", slot = 0, debt = 0, t = 0, lpx = null, lpz = 0, spd = 0, kickT = 0;
    K.onFrame(function (dt) {
      t += dt; mat.uniforms.uTime.value = t;
      const P = K.player?.pos, m = K.nature?.month ?? (new Date().getMonth() + 1), W = K.weather || {};
      const kind = m === 4 ? "petal" : m === 10 || m === 11 ? "leaf" : "";
      state.kind = kind;
      if (kind !== fkind) { fkind = kind; fallen.count = state.fallen = 0; fslot = 0; } // 철이 바뀌면 깔린 잎을 치운다
      const go = !!P && !!kind && !K.inside && W.kind !== "rain" && W.kind !== "snow";
      // 가까운 나무 목록은 20m 넘게 움직였거나 계절이 바뀔 때만 다시 고른다
      if (go && (kind !== kindWas || Math.hypot(P.x - nx, P.z - nz) > 20)) {
        kindWas = kind; nx = P.x; nz = P.z; near = [];
        for (const tr of K.trees?.list || []) {
          if (Math.abs(tr.x - P.x) > 32 || Math.abs(tr.z - P.z) > 32) continue;
          if (kind === "petal" ? tr.sp === "cherry" : DECID.includes(tr.sp)) near.push(tr);
          if (near.length >= 40) break;
        }
        // 단풍철엔 처음 온 나무 밑에 이미 떨어진 잎이 깔려 있다(나무마다 몇 장)
        if (kind === "leaf") for (const tr of near.slice(0, 16)) for (let k = 0; k < (K.mobile ? 3 : 7); k++) {
          const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * 3.2 * (tr.s || 1), x = tr.x + Math.cos(a) * r, z = tr.z + Math.sin(a) * r;
          land(x, K.hAt ? K.hAt(x, z) : 0, z, 0, leafHex(tr.sp));
        }
      }
      if (go && near.length) {
        debt += dt * Math.min(14, 2 + near.length * .8) * (K.mobile ? .5 : 1);
        for (; debt >= 1; debt--) {
          const p = parts[slot], i = slot; slot = (slot + 1) % N;
          const tr = near[(Math.random() * near.length) | 0], s = tr.s || 1, a = Math.random() * 6.283, r = (1.2 + Math.random() * 2.2) * s;
          p.on = true; p.x = tr.x + Math.cos(a) * r; p.z = tr.z + Math.sin(a) * r; p.g = K.hAt ? K.hAt(p.x, p.z) : 0;
          p.y = p.g + (2.2 + Math.random() * 1.8) * s; p.vy = .45 + Math.random() * .4; ph[i] = Math.random(); // 잎 덩이 아래 가장자리에서 떨어져야 보인다
          C.set(kind === "petal" ? (Math.random() < .5 ? "#f7d3de" : "#fbe6ec") : leafHex(tr.sp)).toArray(col, i * 3);
        }
        geo.attributes.color.needsUpdate = geo.attributes.aPhase.needsUpdate = true;
      } else debt = 0;
      const w = K.wind?.strength ?? .1, wx = K.wind?.dx ?? .87, wz = K.wind?.dz ?? .49; // 바람이 불어 가는 쪽으로 민다
      let live = 0;
      for (let i = 0; i < N; i++) {
        const p = parts[i];
        if (!p.on) { al[i] = 0; continue; }
        const sw = Math.sin(t * 2.2 + ph[i] * 9) * .6;
        p.x += (wx * w * 2.5 + sw * .4) * dt; p.z += (wz * w * 2.5 + Math.cos(t * 1.7 + ph[i] * 7) * .25) * dt; p.y -= p.vy * dt * (1 + .5 * Math.abs(sw));
        const h = p.y - p.g;
        if (h <= 0) { p.on = false; al[i] = 0; land(p.x, p.g, p.z, i); continue; }
        if (P && (Math.abs(p.x - P.x) > 70 || Math.abs(p.z - P.z) > 70)) { p.on = false; al[i] = 0; continue; }
        pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z; al[i] = Math.min(1, h * 2) * .95; live++;
      }
      // 단풍철에 깔린 잎 위를 뛰어가면(초속 6m 넘게) 발 둘레 잎이 차여 날아올랐다가 다시 내려앉는다. 0.15초마다 한 번 견준다
      if (P && kind === "leaf" && fallen.count && !K.vehicles?.active) {
        if (lpx != null && dt > 0) { const v = Math.hypot(P.x - lpx, P.z - lpz) / dt; spd += (v - spd) * Math.min(1, dt * 6); } lpx = P.x; lpz = P.z;
        if ((kickT -= dt) <= 0 && spd > 6) { kickT = .15; let k = 0;
          for (let j = 0; j < fallen.count && k < 3; j++) { fallen.getMatrixAt(j, FM); FP.setFromMatrixPosition(FM); const dx = FP.x - P.x, dz = FP.z - P.z; if (dx * dx + dz * dz > 1.4 || FM.elements[0] === 0) continue;
            fallen.getColorAt(j, C); FM.makeScale(0, 0, 0); fallen.setMatrixAt(j, FM); fallen.instanceMatrix.needsUpdate = true; k++;
            const p = parts[slot], i = slot, d = Math.hypot(dx, dz) || 1; slot = (slot + 1) % N;
            p.on = true; p.x = FP.x + dx / d * (.8 + Math.random()); p.z = FP.z + dz / d * (.8 + Math.random()); p.g = FP.y - .03; p.y = p.g + .5 + Math.random() * .8; p.vy = .5 + Math.random() * .3; ph[i] = Math.random();
            C.toArray(col, i * 3); geo.attributes.color.needsUpdate = geo.attributes.aPhase.needsUpdate = true; state.kicked = (state.kicked || 0) + 1; }
          if (k) K.audio?.blip?.(900 + Math.random() * 600, .05, "sawtooth", .008, -500); }
      }
      state.live = live; pts.visible = live > 0;
      // 눈이 덮이거나 건물 안이면 깔린 잎을 숨긴다
      fallen.visible = fallen.count > 0 && !K.inside && (W.snow || 0) < .4;
      if (live) {
        geo.attributes.position.needsUpdate = geo.attributes.aAlpha.needsUpdate = true;
        mat.uniforms.uScale.value = K.renderer ? K.renderer.domElement.height * .9 : 600;
        const hr = K.clock?.hour ?? 12; mat.uniforms.uLight.value = (K.clock?.isDay ?? (hr > 6.5 && hr < 18.5)) ? .95 : .4;
      }
    });
  });
})();
