/* campus-lamps.js: 길가 가로등. 큰길(K.ROUTE_TYPES)을 따라 일정 간격으로 InstancedMesh 두 개(기둥, 등)를 세운다.
   밤(K.clock.night)이면 등이 빛난다. 빛 자체(PointLight)는 쓰지 않고 발광 재질만 바꾼다.
   밤에는 길바닥 불빛 원판과 등 빛무리도 켠다(그리기 호출 2번 더, 자리는 처음 한 번만 정한다). API: KRPG.lamps {count, pools, halos} */
(function () {
  "use strict";
  const K = window.KRPG;
  let headMat = null, glow = -1, poolMat = null, haloMat = null, pools = null, halos = null;
  K.onBuilt(() => {
    const T = K.T, D = K.D, rx = K.ROUTE_TYPES || /^(tertiary|secondary|primary|residential|service|unclassified)$/;
    const spots = [], GAP = K.mobile ? 60 : 42, MAX = K.mobile ? 160 : 320, taken = new Set();
    for (const r of D.r || []) {
      if (!rx.test(r.t) || !r.p || r.p.length < 2) continue;
      let carry = GAP / 2, side = 1;
      for (let i = 1; i < r.p.length && spots.length < MAX; i++) {
        const [ax, az] = r.p[i - 1], [bx, bz] = r.p[i], len = Math.hypot(bx - ax, bz - az); if (!len) continue;
        const nx = -(bz - az) / len, nz = (bx - ax) / len, off = K.roadWidth && K.roadWidth(r.t) ? K.roadWidth(r.t) / 2 + 1.1 : r.t === "service" ? 3.2 : 5; // 연석 바로 바깥 인도 위
        for (let s = carry; s < len; s += GAP) {
          const x = ax + (bx - ax) * s / len + nx * off * side, z = az + (bz - az) * s / len + nz * off * side;
          const cell = Math.round(x / 20) + "," + Math.round(z / 20); if (taken.has(cell)) continue; taken.add(cell);
          spots.push([x, z, Math.atan2(-nx * side, -nz * side)]); side = -side;
        }
        carry = (carry - len) % GAP; if (carry < 0) carry += GAP;
      }
    }
    if (!spots.length) return;
    const pole = new T.CylinderGeometry(.07, .1, 5, 6); pole.translate(0, 2.5, 0);
    const head = new T.BoxGeometry(.32, .16, .7); head.translate(0, 5, .3);
    const poleMesh = new T.InstancedMesh(pole, new T.MeshLambertMaterial({ color: "#4a5058" }), spots.length);
    headMat = new T.MeshLambertMaterial({ color: "#d9dde2", emissive: "#ffd79a", emissiveIntensity: 0 });
    const headMesh = new T.InstancedMesh(head, headMat, spots.length);
    const M = new T.Matrix4(), Q = new T.Quaternion(), V = new T.Vector3(), S = new T.Vector3(1, 1, 1), Y = new T.Vector3(0, 1, 0);
    spots.forEach(([x, z, yaw], i) => { Q.setFromAxisAngle(Y, yaw); V.set(x, K.hAt(x, z), z); M.compose(V, Q, S); poleMesh.setMatrixAt(i, M); headMesh.setMatrixAt(i, M); });
    poleMesh.name = "street-lamp-poles"; headMesh.name = "street-lamp-heads";
    poleMesh.computeBoundingSphere(); headMesh.computeBoundingSphere();
    poleMesh.matrixAutoUpdate = headMesh.matrixAutoUpdate = false; poleMesh.updateMatrix(); headMesh.updateMatrix();
    K.scene.add(poleMesh, headMesh);
    // 정문 둘레 가로등에 학교 색 깃발(세로 현수막). 한 InstancedMesh, 인스턴스마다 색을 번갈아
    const SC = window.SCHOOL || {}, st = SC.start || [0, 0], cols = SC.colors || {};
    const fl = spots.filter(([x, z]) => Math.hypot(x - st[0], z - st[1]) < (K.mobile ? 320 : 520)).slice(0, K.mobile ? 40 : 90);
    if (fl.length) {
      const bg = new T.BoxGeometry(.03, 1.35, .5); bg.translate(0, 3.65, -.36);
      const bar = new T.BoxGeometry(.04, .04, .58); bar.translate(0, 4.36, -.33);
      const bar2 = bar.clone(); bar2.translate(0, -1.42, 0);
      const merge = (gs) => { const pos = [], nor = []; for (const g of gs) { const q = g.toNonIndexed(); pos.push(...q.attributes.position.array); nor.push(...q.attributes.normal.array); } const o = new T.BufferGeometry(); o.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); o.setAttribute("normal", new T.Float32BufferAttribute(nor, 3)); return o; };
      const fm = new T.InstancedMesh(merge([bg, bar, bar2]), new T.MeshLambertMaterial({ color: "#ffffff" }), fl.length), C = new T.Color();
      const c0 = cols.main || "#1f4e96", c1 = cols.sub || cols.accent || "#e9e4d8";
      fl.forEach(([x, z, yaw], i) => { Q.setFromAxisAngle(Y, yaw); V.set(x, K.hAt(x, z), z); M.compose(V, Q, S); fm.setMatrixAt(i, M); fm.setColorAt(i, C.set(i % 2 ? c1 : c0)); });
      fm.name = "street-lamp-flags"; fm.computeBoundingSphere(); fm.matrixAutoUpdate = false; fm.updateMatrix(); K.scene.add(fm);
    }
    // 밤에 가로등 밑 길바닥에 번지는 불빛(가산 혼합 원판)과 등 둘레 빛무리(점 하나씩). 자리는 한 번만 정하고 밤낮으로 보였다 숨긴다
    const cv = document.createElement("canvas"); cv.width = cv.height = 64; const g = cv.getContext("2d");
    const grd = g.createRadialGradient(32, 32, 1, 32, 32, 31); grd.addColorStop(0, "rgba(255,255,255,1)"); grd.addColorStop(.4, "rgba(255,255,255,.45)"); grd.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grd; g.fillRect(0, 0, 64, 64); const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace;
    poolMat = new T.MeshBasicMaterial({ map: tex, color: "#ffcf8a", transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2 });
    pools = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), poolMat, spots.length);
    const hp = new Float32Array(spots.length * 3), N = new T.Vector3();
    spots.forEach(([x, z, yaw], i) => {
      const fx = Math.sin(yaw), fz = Math.cos(yaw), cx = x + fx * 1.6, cz = z + fz * 1.6;
      const hx = (K.hAt(cx + 2, cz) - K.hAt(cx - 2, cz)) * .25, hz = (K.hAt(cx, cz + 2) - K.hAt(cx, cz - 2)) * .25;
      N.set(-Math.max(-.55, Math.min(.55, hx)), 1, -Math.max(-.55, Math.min(.55, hz))).normalize();
      Q.setFromUnitVectors(Y, N);
      V.set(cx, K.hAt(cx, cz) + .16, cz); M.compose(V, Q, S.set(12, 1, 12)); pools.setMatrixAt(i, M);
      hp.set([x + fx * .45, K.hAt(x, z) + 4.88, z + fz * .45], i * 3);
    });
    const hg = new T.BufferGeometry(); hg.setAttribute("position", new T.BufferAttribute(hp, 3));
    haloMat = new T.PointsMaterial({ map: tex, color: "#ffd9a0", size: 2.6, sizeAttenuation: true, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false });
    halos = new T.Points(hg, haloMat);
    pools.name = "street-lamp-pools"; halos.name = "street-lamp-halos"; pools.renderOrder = 1;
    pools.computeBoundingSphere(); hg.computeBoundingSphere(); pools.visible = halos.visible = false;
    pools.matrixAutoUpdate = halos.matrixAutoUpdate = false; pools.updateMatrix(); halos.updateMatrix();
    K.scene.add(pools, halos);
    K.lamps = { count: spots.length, pools, halos };
  });
  let t = 0;
  // 0.5초(실제 시간)마다 한 번만 고친다. 느린 기기에서도 밤이 되면 바로 켜지게 게임 dt가 아닌 실제 시간으로 잰다
  (K.onRender || K.onFrame)((dt, end, wallDt) => {
    if (!headMat || !end || (t += Number.isFinite(wallDt) ? wallDt : dt) < .5) return; t = 0;
    // 비구름으로 어두운 날(햇빛 배율 0.6 아래)은 늦은 오후와 이른 아침에도 미리 켠다
    const h = K.clock ? K.clock.hour : 12, dark = (K.weather?.light ?? 1) < .6, s = K.clock?.sun || { rise: 6.3, set: 18.6 }, want = h >= s.set + .4 || h < s.rise - .3 ? 1.6 : h >= s.set - .6 || h < s.rise + .2 || (dark && (h >= s.set - 2 || h < s.rise + 1.2)) ? .6 : 0; // 해 지는 시각을 따라 켜고 끈다
    if (want !== glow) { glow = want; headMat.emissiveIntensity = want; }
    // 젖은 땅은 불빛을 더 밝게 되비추고, 비, 눈, 안개 속에서는 등 둘레 빛무리가 넓게 번진다
    if (pools) { const W = K.weather || {}, wet = W.wet || 0, haze = W.kind === "rain" || W.kind === "snow" || W.kind === "fog" ? 1 : 0;
      poolMat.opacity = .5 * want / 1.6 * (1 + .7 * wet); haloMat.opacity = .8 * want / 1.6 * (1 - .2 * haze); haloMat.size = 2.6 * (1 + .6 * haze); }
    if (pools) { const ins = !!K.inside; pools.visible = halos.visible = glow > 0 && !ins; }
  });
})();
