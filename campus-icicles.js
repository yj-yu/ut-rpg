/* campus-icicles.js: 눈이 쌓이고(KRPG.weather.snow > .5) 영하 언저리(기온 1°C 이하)면 가까운 건물 처마 끝에 고드름이 달린다.
   내 둘레 70m 안 건물 처마를 따라 1m쯤마다, 길이를 들쭉날쭉하게. 원뿔 InstancedMesh 하나(그리기 호출 1번),
   휴대폰 160개, 그 밖 400개. 30m 넘게 움직였을 때만 다시 단다. 눈이 녹으면 숨긴다. 건물 안이면 안 보인다.
   끄기: ?icicles=off. API: KRPG.icicles {on, count} */
(function () {
  "use strict";
  const K = window.KRPG;
  if (new URLSearchParams(location.search).get("icicles") === "off") return;
  K.onBuilt(function () {
    const T = K.T, D = K.D, MAX = K.mobile ? 160 : 400;
    const geo = new T.ConeGeometry(.045, 1, 5, 1).rotateX(Math.PI).translate(0, -.5, 0); // 꼭짓점이 아래로, 밑동이 y=0
    const mat = new T.MeshStandardMaterial({ color: "#dcecf7", roughness: .15, metalness: 0, transparent: true, opacity: .82, emissive: "#22303a" });
    const mesh = new T.InstancedMesh(geo, mat, MAX);
    mesh.count = 0; mesh.visible = false; mesh.frustumCulled = false; mesh.name = "icicles"; K.scene.add(mesh);
    const M = new T.Matrix4(), Q = new T.Quaternion(), P = new T.Vector3(), S = new T.Vector3();
    const state = K.icicles = { on: false, count: 0 };
    let ax = 1e9, az = 1e9;
    function hang(px, pz) {
      ax = px; az = pz; let n = 0;
      const bs = (D?.b || []).filter(b => b.c && b.p && b.p.length > 2 && Math.abs(b.c[0] - px) < 70 && Math.abs(b.c[1] - pz) < 70)
        .sort((a, b) => Math.hypot(a.c[0] - px, a.c[1] - pz) - Math.hypot(b.c[0] - px, b.c[1] - pz));
      for (const b of bs) {
        const h = +b.h || 8; if (h < 3) continue;
        // world.js 벽과 같은 높이: 가장 높은 땅 + 높이(+ 캠퍼스 안 6m 넘는 건물은 난간 70cm)
        let gmax = -Infinity; for (const q of b.p) gmax = Math.max(gmax, K.hAt ? K.hAt(q[0], q[1]) : 0);
        const base = gmax + h + (b.in && h >= 6 ? .7 : 0) - .02, p = b.p;
        for (let i = 0; i < p.length && n < MAX; i++) {
          const a = p[i], c = p[(i + 1) % p.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]); if (L < .5) continue;
          // 처마는 벽보다 조금 바깥(벽 바깥쪽 법선으로 12cm)
          let nx = (c[1] - a[1]) / L, nz = -(c[0] - a[0]) / L;
          const mx = (a[0] + c[0]) / 2, mz = (a[1] + c[1]) / 2; if ((mx - b.c[0]) * nx + (mz - b.c[1]) * nz < 0) { nx = -nx; nz = -nz; }
          for (let s = .4; s < L - .3 && n < MAX; s += .7 + Math.random() * .7) {
            if (Math.random() < .3) continue;
            const x = a[0] + (c[0] - a[0]) * s / L + nx * .12, z = a[1] + (c[1] - a[1]) * s / L + nz * .12;
            const len = .15 + Math.random() ** 2 * .9, w = .7 + Math.random() * .7;
            P.set(x, base, z); S.set(w, len, w); M.compose(P, Q, S); mesh.setMatrixAt(n++, M);
          }
          if (n >= MAX) break;
        }
        if (n >= MAX) break;
      }
      mesh.count = state.count = n; mesh.instanceMatrix.needsUpdate = true;
    }
    K.onFrame(function () {
      const W = K.weather || {}, pl = K.player?.pos;
      const cold = Number.isFinite(W.temp) ? W.temp <= 1 : true;
      const on = !!pl && (W.snow || 0) > .5 && cold && !K.inside;
      state.on = on;
      if (on && Math.hypot(pl.x - ax, pl.z - az) > 30) hang(pl.x, pl.z);
      mesh.visible = on && mesh.count > 0;
      if (on) mat.opacity = .82 * Math.min(1, ((W.snow || 0) - .5) * 4);
    });
  });
})();
