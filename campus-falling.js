/* campus-falling.js: 4월에는 벚나무에서 꽃잎이, 10~11월에는 활엽수에서 단풍잎이 하늘하늘 떨어진다. 내 둘레 32m 안 나무만.
   잎은 바람(KRPG.wind) 쪽으로 밀리며 빙글빙글 흔들린다. 계절은 자연 모듈(KRPG.nature.month, 계절 단추 포함)을 따른다.
   점 하나가 잎 하나, Points 하나(그리기 호출 1번), 휴대폰 40개, 그 밖 90개. 건물 안이나 비, 눈이 오면 멈춘다.
   끄기: ?falling=off. API: KRPG.falling {live, kind} */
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
    const state = K.falling = { live: 0, kind: "" };
    const C = new T.Color(), LEAF = ["#c8452c", "#e07a2a", "#e9b23a", "#b5652a", "#d8c24a"];
    let near = [], nx = 1e9, nz = 1e9, kindWas = "", slot = 0, debt = 0, t = 0;
    K.onFrame(function (dt) {
      t += dt; mat.uniforms.uTime.value = t;
      const P = K.player?.pos, m = K.nature?.month ?? (new Date().getMonth() + 1), W = K.weather || {};
      const kind = m === 4 ? "petal" : m === 10 || m === 11 ? "leaf" : "";
      state.kind = kind;
      const go = !!P && !!kind && !K.inside && W.kind !== "rain" && W.kind !== "snow";
      // 가까운 나무 목록은 20m 넘게 움직였거나 계절이 바뀔 때만 다시 고른다
      if (go && (kind !== kindWas || Math.hypot(P.x - nx, P.z - nz) > 20)) {
        kindWas = kind; nx = P.x; nz = P.z; near = [];
        for (const tr of K.trees?.list || []) {
          if (Math.abs(tr.x - P.x) > 32 || Math.abs(tr.z - P.z) > 32) continue;
          if (kind === "petal" ? tr.sp === "cherry" : DECID.includes(tr.sp)) near.push(tr);
          if (near.length >= 40) break;
        }
      }
      if (go && near.length) {
        debt += dt * Math.min(14, 2 + near.length * .8) * (K.mobile ? .5 : 1);
        for (; debt >= 1; debt--) {
          const p = parts[slot], i = slot; slot = (slot + 1) % N;
          const tr = near[(Math.random() * near.length) | 0], s = tr.s || 1, a = Math.random() * 6.283, r = (1.2 + Math.random() * 2.2) * s;
          p.on = true; p.x = tr.x + Math.cos(a) * r; p.z = tr.z + Math.sin(a) * r; p.g = K.hAt ? K.hAt(p.x, p.z) : 0;
          p.y = p.g + (2.2 + Math.random() * 1.8) * s; // 잎 덩이 아래 가장자리에서 떨어져야 보인다 p.vy = .45 + Math.random() * .4; ph[i] = Math.random();
          C.set(kind === "petal" ? (Math.random() < .5 ? "#f7d3de" : "#fbe6ec") : LEAF[(Math.random() * LEAF.length) | 0]).toArray(col, i * 3);
        }
        geo.attributes.color.needsUpdate = geo.attributes.aPhase.needsUpdate = true;
      } else debt = 0;
      const w = K.wind?.strength ?? .1, wx = .8, wz = .45; // 바람 모듈에 방향이 없어 한쪽(남동)으로 민다
      let live = 0;
      for (let i = 0; i < N; i++) {
        const p = parts[i];
        if (!p.on) { al[i] = 0; continue; }
        const sw = Math.sin(t * 2.2 + ph[i] * 9) * .6;
        p.x += (wx * w * 2.5 + sw * .4) * dt; p.z += (wz * w * 2.5 + Math.cos(t * 1.7 + ph[i] * 7) * .25) * dt; p.y -= p.vy * dt * (1 + .5 * Math.abs(sw));
        const h = p.y - p.g;
        if (h <= 0 || (P && (Math.abs(p.x - P.x) > 70 || Math.abs(p.z - P.z) > 70))) { p.on = false; al[i] = 0; continue; }
        pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z; al[i] = Math.min(1, h * 2) * .95; live++;
      }
      state.live = live; pts.visible = live > 0;
      if (live) {
        geo.attributes.position.needsUpdate = geo.attributes.aAlpha.needsUpdate = true;
        mat.uniforms.uScale.value = K.renderer ? K.renderer.domElement.height * .9 : 600;
        const hr = K.clock?.hour ?? 12; mat.uniforms.uLight.value = hr > 6.5 && hr < 18.5 ? .95 : .4;
      }
    });
  });
})();
