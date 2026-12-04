/* campus-ducks.js: 늦가을부터 봄 전(실제 달력 10~3월)에 내 둘레 연못(KRPG.nature.ponds)에 청둥오리 몇 마리가 떠서 천천히 헤엄친다.
   가까이 가면 가끔 꽥꽥 운다.
   수컷은 초록 머리, 암컷은 갈색. 가까이(5m) 가면 꽥 하고 멀리 헤엄쳐 간다. 연못이 얼면(KRPG.nature.ice) 얼음 위에 앉아 쉰다.
   몸, 머리, 부리를 합친 모양 하나를 InstancedMesh로(휴대폰 4, 그 밖 7마리, 정점 색, 그리기 호출 1번). 연못 밖으로는 나가지 않는다(KRPG.nature.inPond).
   끄기: ?ducks=off, 시험: ?ducks=on 이면 철을 보지 않는다. API: KRPG.ducks {n, pond} */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), QS = new URLSearchParams(location.search), force = QS.get("ducks") === "on";
  if (QS.get("ducks") === "off") return;
  K.onBuilt(function () {
    const T = K.T, N = K.mobile || K.tier === "low" ? 4 : 7, ponds = K.nature?.ponds || []; if (!ponds.length || !K.nature.inPond) return;
    // 모양: 몸(납작한 공), 머리(작은 공), 부리(작은 상자). 정점 색으로 칠해 재질 하나
    const part = (g, col, tx, ty, tz, sx, sy, sz) => { g.scale(sx, sy, sz); g.translate(tx, ty, tz); const n = g.attributes.position.count, c = new Float32Array(n * 3), cc = new T.Color(col); for (let i = 0; i < n; i++) { c[i * 3] = cc.r; c[i * 3 + 1] = cc.g; c[i * 3 + 2] = cc.b; } g.setAttribute("color", new T.BufferAttribute(c, 3)); return g.index ? g.toNonIndexed() : g; };
    const build = male => { const ps = [part(new T.SphereGeometry(.5, 8, 6), male ? "#8a8d92" : "#8a6a48", 0, .12, 0, .36, .22, .5), part(new T.SphereGeometry(.5, 7, 5), male ? "#1f6b3a" : "#7a5a3a", 0, .32, .2, .17, .17, .19),
      part(new T.BoxGeometry(1, 1, 1), "#e0a020", 0, .3, .32, .07, .03, .1), part(new T.SphereGeometry(.5, 6, 4), male ? "#5a3a2a" : "#7a5a3a", 0, .17, .14, .26, .14, .16)];
      const n = ps.reduce((a, g) => a + g.attributes.position.count, 0), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3); let o = 0;
      for (const g of ps) { g.computeVertexNormals(); pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); col.set(g.attributes.color.array, o * 3); o += g.attributes.position.count; }
      const out = new T.BufferGeometry(); out.setAttribute("position", new T.BufferAttribute(pos, 3)); out.setAttribute("normal", new T.BufferAttribute(nor, 3)); out.setAttribute("color", new T.BufferAttribute(col, 3)); return out; };
    // 수컷과 암컷 모양을 한 기하에 겹치지 않게 둘 수 없으니, 수컷 모양 하나에 암컷은 인스턴스 색으로 갈색을 곱한다
    const mesh = new T.InstancedMesh(build(true), new T.MeshLambertMaterial({ vertexColors: true }), N);
    mesh.frustumCulled = false; mesh.visible = false; mesh.name = "ducks"; K.scene.add(mesh);
    const WHITE = new T.Color(1, 1, 1), HEN = new T.Color(1.0, .78, .55);
    for (let i = 0; i < N; i++) mesh.setColorAt(i, i % 2 ? HEN : WHITE);
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    const state = K.ducks = { n: 0, pond: -1 };
    const ds = Array.from({ length: N }, () => ({ x: 0, z: 0, yaw: 0, tx: 0, tz: 0, wait: 0, sp: .4 }));
    const m4 = new T.Matrix4(), q = new T.Quaternion(), ax = new T.Vector3(0, 1, 0), sc = new T.Vector3(1, 1, 1), ps = new T.Vector3();
    let cur = -1, lv = 0, scan = 0, t = 0;
    function pickPond(P) {
      let best = -1, bd = 120 * 120;
      ponds.forEach((pd, i) => { for (const v of pd.p) { const d = (v[0] - P.x) ** 2 + (v[1] - P.z) ** 2; if (d < bd) { bd = d; best = i; } } }); // 꼭짓점 거리(아주 큰 저수지도 있어 상자 거리는 안 씀)
      return best;
    }
    function spotIn(pd) { // 연못 안 아무 자리(꼭짓점 둘 사이를 가운데 쪽으로)
      let cx = 0, cz = 0; for (const v of pd.p) { cx += v[0]; cz += v[1]; } cx /= pd.p.length; cz /= pd.p.length;
      for (let k = 0; k < 12; k++) { const v = pd.p[(Math.random() * pd.p.length) | 0], f = .2 + Math.random() * .6, x = v[0] + (cx - v[0]) * f, z = v[1] + (cz - v[1]) * f; if (K.nature.inPond(x, z) != null) return [x, z]; }
      return null;
    }
    let quackAt = 3, iceSaid = false;
    // 물수제비 돌이 6m 안에 떨어지면 놀라 달아난다(campus-skipstone.js의 splash)
    K.on?.("splash", e => { for (const d of ds) { if (!d.ok) continue; const px = d.x - e.x, pz = d.z - e.z, pd = Math.hypot(px, pz); if (pd > 6) continue; const ex = d.x + px / (pd || 1) * 5, ez = d.z + pz / (pd || 1) * 5; if (K.nature.inPond(ex, ez) != null) { d.tx = ex; d.tz = ez; d.sp = 1.8; d.wait = 3; } } });
    K.onFrame(function (dt) {
      t += dt;
      const P = K.player?.pos, mo = new Date().getMonth() + 1, season = force || mo >= 10 || mo <= 3;
      if (!P || !season || K.inside) { if (mesh.visible) mesh.visible = false; state.n = 0; return; }
      if ((scan -= dt) <= 0) { scan = 3; const i = pickPond(P); if (i !== cur) { cur = i; state.pond = i; if (i >= 0) { lv = ponds[i].lv; for (const d of ds) { const s = spotIn(ponds[i]); if (s) { d.x = d.tx = s[0]; d.z = d.tz = s[1]; d.ok = true; } else d.ok = false; } } } }
      if (cur < 0) { mesh.visible = false; state.n = 0; return; }
      const ice = (K.nature.ice || 0) > .6; let n = 0, near = 1e9;
      if (ice && !iceSaid) { iceSaid = true; const now = new Date(), y = now.getMonth() < 6 ? now.getFullYear() - 1 : now.getFullYear(), key = (window.SCHOOL?.id || "campus") + ".pondice"; let last = ""; try { last = localStorage.getItem(key) || ""; } catch (e) {}
        if (last !== String(y)) { try { localStorage.setItem(key, String(y)); } catch (e) {} K.toast?.(L("🧊 올겨울 처음으로 연못이 꽁꽁 얼었어요. 오리들은 얼음 위에서 쉬어요", "🧊 The pond froze solid for the first time this winter. The ducks are resting on the ice")); } }
      for (const d of ds) {
        if (!d.ok) continue;
        const px = d.x - P.x, pz = d.z - P.z, pd = Math.hypot(px, pz); if (pd < near) near = pd;
        if (!ice && pd < 5 && d.sp < 1) { // 놀라서 멀어진다
          const ex = d.x + px / (pd || 1) * 6, ez = d.z + pz / (pd || 1) * 6; if (K.nature.inPond(ex, ez) != null) { d.tx = ex; d.tz = ez; d.sp = 1.6; d.wait = 3; if (Math.random() < .5) K.audio?.blip?.(620, .09, "sawtooth", .03, 420); } }
        if ((d.wait -= dt) <= 0 && !ice) { const s = spotIn(ponds[cur]); if (s) { d.tx = s[0]; d.tz = s[1]; } d.sp = .25 + Math.random() * .3; d.wait = 4 + Math.random() * 8; }
        const dx = d.tx - d.x, dz = d.tz - d.z, dl = Math.hypot(dx, dz);
        if (!ice && dl > .05) { const st = Math.min(dl, d.sp * dt), nx = d.x + dx / dl * st, nz = d.z + dz / dl * st; if (K.nature.inPond(nx, nz) != null) { d.x = nx; d.z = nz; } else d.wait = 0;
          const want = Math.atan2(dx, dz); let dy = want - d.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); d.yaw += dy * Math.min(1, dt * 3); } else if (dl <= .05) d.sp = Math.min(d.sp, .5);
        ps.set(d.x, lv - .06 + (ice ? .08 : Math.sin(t * 1.7 + d.x) * .015), d.z); q.setFromAxisAngle(ax, d.yaw);
        mesh.setMatrixAt(n++, m4.compose(ps, q, sc));
      }
      // 가까이(25m 안) 있으면 가끔 꽥꽥(멀수록 작게, 얼음 위에선 덜)
      if (n && near < 25 && t > quackAt) { const v = .035 * (1 - near / 25); K.audio?.blip?.(560, .07, "sawtooth", v, -160); setTimeout(() => K.audio?.blip?.(540, .08, "sawtooth", v, -180), 140); quackAt = t + (ice ? 9 : 4) + Math.random() * 7; state.quacks = (state.quacks || 0) + 1; }
      mesh.count = n; state.n = n; mesh.visible = n > 0; if (n) mesh.instanceMatrix.needsUpdate = true;
    });
  });
})();
