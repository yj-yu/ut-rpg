/* campus-squirrels.js: 낮에 나무가 모인 곳(내 둘레 40m 안 나무)에 청설모 몇 마리가 나무 사이를 깡충깡충 오간다.
   가까이(6m) 가면 가장 가까운 나무로 달려가 줄기를 타고 올라가 숨었다가, 조금 뒤 내려온다. 가을(9~11월)엔 더 부지런히 다닌다.
   밤, 비와 눈, 건물 안이면 없다. 정점 색으로 칠한 InstancedMesh 하나(그리기 호출 1번), 휴대폰 3마리, 그 밖 5마리.
   끄기: ?squirrels=off, 시험: ?squirrels=on 이면 시각과 날씨를 보지 않는다. API: KRPG.squirrels {n, up(나무에 오른 수)} */
(function () {
  "use strict";
  const K = window.KRPG, QS = new URLSearchParams(location.search), MODE = QS.get("squirrels");
  if (MODE === "off") return;
  const state = K.squirrels = { n: 0, up: 0 };
  K.onBuilt(function () {
    const T = K.T || window.THREE; if (!T || !K.trees?.list?.length) return;
    const N = K.mobile || K.tier === "low" ? 3 : 5;
    const part = (g, col, tx, ty, tz, sx, sy, sz, rx = 0) => { g.scale(sx, sy, sz); if (rx) g.rotateX(rx); g.translate(tx, ty, tz); const n = g.attributes.position.count, c = new Float32Array(n * 3), cc = new T.Color(col); for (let i = 0; i < n; i++) { c[i * 3] = cc.r; c[i * 3 + 1] = cc.g; c[i * 3 + 2] = cc.b; } g.setAttribute("color", new T.BufferAttribute(c, 3)); return g.toNonIndexed ? (g.index ? g.toNonIndexed() : g) : g; };
    // 몸(+z가 앞), 머리, 귀 둘, 크고 둥근 꼬리(뒤로 솟음), 배는 밝게
    const B = "#4a3f38", ps = [part(new T.SphereGeometry(.5, 8, 6), B, 0, .09, 0, .1, .1, .2), part(new T.SphereGeometry(.5, 7, 5), B, 0, .15, .1, .085, .08, .09),
      part(new T.ConeGeometry(.5, 1, 4), B, -.025, .205, .095, .025, .05, .025), part(new T.ConeGeometry(.5, 1, 4), B, .025, .205, .095, .025, .05, .025),
      part(new T.SphereGeometry(.5, 7, 5), "#3a322c", 0, .2, -.13, .08, .22, .09, -.35), part(new T.SphereGeometry(.5, 6, 4), "#b8a890", 0, .07, .03, .07, .06, .12)];
    const n = ps.reduce((a, g) => a + g.attributes.position.count, 0), pos = new Float32Array(n * 3), col = new Float32Array(n * 3); let o = 0;
    for (const g of ps) { pos.set(g.attributes.position.array, o * 3); col.set(g.attributes.color.array, o * 3); o += g.attributes.position.count; }
    const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.BufferAttribute(pos, 3)); geo.setAttribute("color", new T.BufferAttribute(col, 3)); geo.computeVertexNormals();
    const mesh = new T.InstancedMesh(geo, new T.MeshLambertMaterial({ vertexColors: true }), N);
    mesh.frustumCulled = false; mesh.visible = false; mesh.name = "squirrels"; K.scene.add(mesh);
    const ss = Array.from({ length: N }, () => ({ ok: false, x: 0, z: 0, y: 0, yaw: 0, tr: null, to: null, wait: 0, up: 0, hop: 0, climb: 0 }));
    const m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), sc = new T.Vector3(1, 1, 1), p3 = new T.Vector3();
    let near = [], nx = 1e9, nz = 1e9, t = 0, acc = 0;
    const gy = (x, z) => K.hAt ? K.hAt(x, z) : 0;
    const pickTree = (x, z, far) => { let best = null, bd = 1e9; for (const tr of near) { const d = (tr.x - x) ** 2 + (tr.z - z) ** 2; if (far ? d > 9 && d < 400 && Math.random() < .5 : d < bd) { if (far) return tr; bd = d; best = tr; } } return best || near[(Math.random() * near.length) | 0]; };
    K.onFrame(function (dt) {
      t += dt; const P = K.player?.pos; if (!P) return;
      const hr = K.clock?.hour ?? 12, W = K.weather || {}, m = K.nature?.month ?? (new Date().getMonth() + 1);
      const go = MODE === "on" || (hr > 7 && hr < 17.5 && W.kind !== "rain" && W.kind !== "snow");
      if (!go || K.inside) { if (mesh.visible) mesh.visible = false; state.n = 0; return; }
      if (Math.hypot(P.x - nx, P.z - nz) > 25) { nx = P.x; nz = P.z; near = (K.trees.list || []).filter(tr => Math.abs(tr.x - P.x) < 40 && Math.abs(tr.z - P.z) < 40 && !tr.street).slice(0, 60);
        if (near.length < 4) near = []; for (const s of ss) if (Math.hypot(s.x - P.x, s.z - P.z) > 45 || !near.length) s.ok = false; } // 멀어진 것만 새 자리로(눈앞에서 갑자기 사라지지 않게)
      if (!near.length) { mesh.visible = false; state.n = 0; return; }
      const busy = m >= 9 && m <= 11 ? .6 : 1; let k = 0, up = 0;
      for (const s of ss) {
        if (!s.ok) { const tr = near[(Math.random() * near.length) | 0]; const a = Math.random() * 6.283; s.x = tr.x + Math.cos(a) * 1.2; s.z = tr.z + Math.sin(a) * 1.2; s.y = gy(s.x, s.z); s.tr = tr; s.to = null; s.wait = Math.random() * 3; s.up = 0; s.climb = 0; s.ok = true; }
        const pd = Math.hypot(s.x - P.x, s.z - P.z);
        if (s.climb === 0 && pd < 6) { s.to = pickTree(s.x, s.z, false); s.climb = 1; s.wait = 0; } // 놀라서 가까운 나무로
        if (s.to) { // 다음 나무로 깡충깡충
          const tx = s.to.x + Math.cos(s.yaw) * .35, tz = s.to.z + Math.sin(s.yaw) * .35, dx = tx - s.x, dz = tz - s.z, dl = Math.hypot(dx, dz), v = (s.climb ? 6 : 2.6) * dt;
          s.yaw = Math.atan2(dx, dz);
          if (dl > v) { s.x += dx / dl * v; s.z += dz / dl * v; s.hop += dt * (s.climb ? 14 : 9); s.y = gy(s.x, s.z) + Math.abs(Math.sin(s.hop)) * .12; }
          else { s.tr = s.to; s.to = null; s.y = gy(s.x, s.z); if (s.climb) s.climb = 2; else s.wait = (1.5 + Math.random() * 4) * busy; }
        } else if (s.climb === 2) { // 줄기를 타고 올라 숨는다
          const top = gy(s.x, s.z) + 2.6 * (s.tr?.s || 1); s.up = Math.min(1, s.up + dt * .8); s.y = gy(s.x, s.z) + (top - gy(s.x, s.z)) * s.up;
          if (s.up >= 1) { s.climb = 3; s.wait = 5 + Math.random() * 6; }
        } else if (s.climb === 3) { s.wait -= dt; if (s.wait <= 0 && pd > 8) { s.up = Math.max(0, s.up - dt * .5); s.y = gy(s.x, s.z) + 2.6 * (s.tr?.s || 1) * s.up; if (s.up <= 0) { s.climb = 0; s.wait = 1; } } }
        else if ((s.wait -= dt) <= 0) s.to = pickTree(s.x, s.z, true);
        if (s.climb >= 2) up++;
        // 나무를 탈 땐 머리를 위로(몸을 세움), 줄기 바깥쪽에 붙는다
        const vert = s.climb >= 2 && s.up > .05;
        e.set(vert ? -Math.PI / 2 : 0, s.yaw, 0, "YXZ"); q.setFromEuler(e);
        if (vert && s.tr) p3.set(s.tr.x - Math.sin(s.yaw) * .24, s.y, s.tr.z - Math.cos(s.yaw) * .24); else p3.set(s.x, s.y, s.z);
        mesh.setMatrixAt(k++, m4.compose(p3, q, sc));
      }
      mesh.count = k; mesh.visible = k > 0; state.n = k; state.up = up; if (k) mesh.instanceMatrix.needsUpdate = true;
    });
  });
})();
