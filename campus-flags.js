/* campus-flags.js: 본부 건물(campus.json k "admin" 가운데 가장 큰 캠퍼스 안 건물) 앞에 깃대 둘을 세우고 태극기와 교기를 단다.
   본부가 없으면 정문 랜드마크 옆에. 깃발은 바람(KRPG.wind.strength)이 셀수록 크게 펄럭인다(정점 셰이더, CPU 일 없음).
   깃대, 꼭지 공, 깃발 둘로 그리기 호출 4번이고 350m 밖이면 숨긴다. 교기는 학교 색(SCHOOL.colors)과 짧은 이름(SCHOOL.short)으로 그린다.
   끄기: ?flags=off. API: KRPG.flags {at, flags} */
(function () {
  "use strict";
  const K = window.KRPG;
  if (new URLSearchParams(location.search).get("flags") === "off") return;
  K.onBuilt(function () {
    const T = K.T, D = K.D, S = window.SCHOOL || {};
    // 자리 고르기: 본부 건물 앞(가장 가까운 길 쪽 벽 앞 7m), 없으면 정문 옆
    let spot = null;
    const admins = (D?.b || []).filter(b => b.k === "admin" && b.p && b.p.length > 2 && b.in !== false);
    const area = p => { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[i], r = p[(i + 1) % p.length]; a += q[0] * r[1] - r[0] * q[1]; } return Math.abs(a / 2); };
    const roadPts = []; for (const r of D?.r || []) for (const p of r.p || []) roadPts.push(p);
    const nearRoad = (x, z) => { let m = 1e9; for (let i = 0; i < roadPts.length; i += 2) { const d = Math.abs(roadPts[i][0] - x) + Math.abs(roadPts[i][1] - z); if (d < m) m = d; } return m; };
    if (admins.length) {
      const b = admins.sort((a, c) => area(c.p) - area(a.p))[0], p = b.p, c = b.c || p[0];
      let best = null;
      for (let i = 0; i < p.length; i++) {
        const a = p[i], q = p[(i + 1) % p.length], L = Math.hypot(q[0] - a[0], q[1] - a[1]); if (L < 8) continue;
        let nx = (q[1] - a[1]) / L, nz = -(q[0] - a[0]) / L; const mx = (a[0] + q[0]) / 2, mz = (a[1] + q[1]) / 2;
        if ((mx - c[0]) * nx + (mz - c[1]) * nz < 0) { nx = -nx; nz = -nz; }
        const x = mx + nx * 7, z = mz + nz * 7, d = nearRoad(x, z);
        if (!best || d < best.d) best = { d, x, z, tx: (q[0] - a[0]) / L, tz: (q[1] - a[1]) / L };
      }
      if (best) spot = best;
    }
    if (!spot) {
      const g = (K.campusLandmarks?.list || []).find(l => l.o?.kind === "gate");
      if (g) spot = { x: g.x + Math.cos(g.yaw || 0) * 9, z: g.z - Math.sin(g.yaw || 0) * 9, tx: Math.cos(g.yaw || 0), tz: -Math.sin(g.yaw || 0) };
    }
    if (!spot) return;
    // 깃발 그림
    function korea() {
      const W = 300, H = 200, cv = document.createElement("canvas"); cv.width = W; cv.height = H; const g = cv.getContext("2d");
      g.fillStyle = "#fff"; g.fillRect(0, 0, W, H);
      const r = H / 4, ang = Math.atan2(H, W);
      g.save(); g.translate(W / 2, H / 2); g.rotate(ang);
      g.fillStyle = "#0047a0"; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#cd2e3a"; g.beginPath(); g.arc(0, 0, r, Math.PI, Math.PI * 2); g.fill(); // 위쪽 반은 빨강
      g.beginPath(); g.arc(-r / 2, 0, r / 2, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#0047a0"; g.beginPath(); g.arc(r / 2, 0, r / 2, 0, Math.PI * 2); g.fill();
      g.restore();
      // 4괘: 건(왼쪽 위) 곤(오른쪽 아래) 감(오른쪽 위) 리(왼쪽 아래). 1 = 이어진 막대, 0 = 끊긴 막대
      const len = H / 4, th = H / 24, gap = H / 48, dist = r + H / 8 + (3 * th + 2 * gap) / 2;
      const tri = (dx, dy, bars) => {
        g.save(); g.translate(W / 2 + dx * dist, H / 2 + dy * dist); g.rotate(Math.atan2(dy, dx) + Math.PI / 2); g.fillStyle = "#000";
        bars.forEach((b, k) => { const y = (k - 1) * (th + gap) - th / 2; if (b) g.fillRect(-len / 2, y, len, th); else { g.fillRect(-len / 2, y, len / 2 - gap / 2, th); g.fillRect(gap / 2, y, len / 2 - gap / 2, th); } });
        g.restore();
      };
      const ux = Math.cos(ang), uy = Math.sin(ang);
      tri(-ux, -uy, [1, 1, 1]); tri(ux, uy, [0, 0, 0]); tri(ux, -uy, [0, 1, 0]); tri(-ux, uy, [1, 0, 1]);
      return cv;
    }
    function school() {
      const W = 300, H = 200, cv = document.createElement("canvas"); cv.width = W; cv.height = H; const g = cv.getContext("2d");
      g.fillStyle = S.colors?.main || "#1a5fb4"; g.fillRect(0, 0, W, H);
      g.fillStyle = S.colors?.accent || "#f2c14e"; g.beginPath(); g.arc(W / 2, H / 2 - 12, 44, 0, Math.PI * 2); g.fill();
      g.fillStyle = S.colors?.main || "#1a5fb4"; g.beginPath(); g.arc(W / 2, H / 2 - 12, 34, 0, Math.PI * 2); g.fill();
      const nm = (Array.isArray(S.short) ? S.short[window.I18N?.lang === "en" ? 1 : 0] : S.short) || S.name || "";
      g.fillStyle = "#fff"; g.font = "bold 30px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(String(nm).slice(0, 12), W / 2, H - 34);
      return cv;
    }
    const uni = { uT: { value: 0 }, uA: { value: .2 } };
    function flagMat(cv) {
      const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 2;
      const m = new T.MeshLambertMaterial({ map: tex, side: T.DoubleSide });
      m.onBeforeCompile = sh => {
        sh.uniforms.uT = uni.uT; sh.uniforms.uA = uni.uA;
        // 깃대 쪽(x=0)은 묶여 있고 끝으로 갈수록 물결이 커진다
        sh.vertexShader = "uniform float uT; uniform float uA;\n" + sh.vertexShader.replace("#include <begin_vertex>",
          "#include <begin_vertex>\n float fk = position.x / 1.8; transformed.z += sin(position.x * 3.2 - uT * (4.0 + uA * 6.0)) * fk * (0.06 + uA * 0.32) + sin(position.y * 2.0 + uT * 3.0) * fk * 0.04; transformed.x -= fk * fk * (0.25 - uA * 0.2);");
      };
      m.customProgramCacheKey = () => "campus-flag";
      return m;
    }
    const fgeo = new T.PlaneGeometry(1.8, 1.2, 14, 6).translate(.9, 0, 0);
    const group = new T.Group(); group.name = "campus-flags";
    // 깃대 둘, 꼭지 공 둘은 InstancedMesh 하나씩(그리기 호출 2번)
    const pole = new T.InstancedMesh(new T.CylinderGeometry(.05, .07, 11, 8).translate(0, 5.5, 0), new T.MeshStandardMaterial({ color: "#d8dde2", metalness: .8, roughness: .3 }), 2);
    const ball = new T.InstancedMesh(new T.SphereGeometry(.12, 10, 8), new T.MeshStandardMaterial({ color: "#d9b44a", metalness: .9, roughness: .3 }), 2);
    pole.frustumCulled = ball.frustumCulled = false; group.add(pole, ball); const IM = new T.Matrix4();
    const flags = [];
    [korea(), school()].forEach((cv, i) => {
      const x = spot.x + spot.tx * (i ? 2.2 : -2.2), z = spot.z + spot.tz * (i ? 2.2 : -2.2), y = K.hAt ? K.hAt(x, z) : 0;
      pole.setMatrixAt(i, IM.makeTranslation(x, y, z)); ball.setMatrixAt(i, IM.makeTranslation(x, y + 11.1, z));
      const f = new T.Mesh(fgeo, flagMat(cv)); f.position.set(x, y + 10.25, z); f.name = i ? "school-flag" : "korea-flag"; group.add(f); flags.push(f);
    });
    K.scene.add(group);
    const state = K.flags = { at: [spot.x, spot.z], flags };
    let t = 0;
    K.onFrame(function (dt) {
      const P = K.player?.pos; if (!P) return;
      const near = Math.abs(P.x - spot.x) < 350 && Math.abs(P.z - spot.z) < 350;
      group.visible = near; if (!near) return;
      t += dt; uni.uT.value = t;
      const w = K.wind?.strength ?? .1; uni.uA.value += (Math.min(1, w * 1.6) - uni.uA.value) * Math.min(1, dt);
      // 깃발은 바람이 불어 가는 쪽(KRPG.wind.dx, dz)으로 날린다
      const ry = Math.atan2(-(K.wind?.dz ?? .49), K.wind?.dx ?? .87); for (const f of flags) f.rotation.y = ry;
    });
  });
})();
