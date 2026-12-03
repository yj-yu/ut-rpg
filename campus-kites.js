/* campus-kites.js: 바람 부는 맑은 낮(9~17시 반)에 넓은 잔디밭에서 사람들이 연을 날린다.
   내 둘레 25~110m 잔디(자연 모듈 KRPG.nature.landAt가 1인 곳, 둘레 8m도 잔디)에 연 날리는 사람 몇(휴대폰 2, 그 밖 4)이 서고,
   연은 바람(KRPG.wind) 쪽 하늘 20~30m 높이에서 흔들리며, 실은 아래로 살짝 처진다.
   연과 꼬리 InstancedMesh 하나, 사람 InstancedMesh 하나, 실 LineSegments 하나(그리기 호출 3, 연이 없으면 0).
   비, 눈, 짙은 안개, 건물 안이면 내린다. 끄기: ?kites=off, 시험: ?kites=on 이면 바람과 시각을 보지 않는다.
   API: KRPG.kites {on, n, at} */
(function () {
  "use strict";
  const K = window.KRPG;
  const QS = new URLSearchParams(location.search), force = QS.get("kites") === "on";
  if (QS.get("kites") === "off") return;
  K.onBuilt(function () {
    const T = K.T, NK = K.mobile ? 2 : 4, SEG = 8;
    // 연: 마름모 판과 아래로 늘어진 꼬리(납작한 띠 셋), 앞면이 +z, 연 가운데가 원점
    const kg = (function () {
      const v = [], c = [], idx = [];
      const add = (pts, col, tris) => { const o = v.length / 3; for (const p of pts) { v.push(...p); c.push(...col); } for (const t of tris) idx.push(o + t[0], o + t[1], o + t[2]); };
      add([[0, .75, 0], [.55, .1, 0], [0, -.75, 0], [-.55, .1, 0]], [1, 1, 1], [[0, 3, 1], [1, 3, 2]]);
      add([[0, .75, .005], [.55, .1, .005], [0, .1, .005]], [.75, .75, .75], [[0, 2, 1]]); // 한쪽 면을 조금 어둡게(살대 느낌)
      for (let k = 0; k < 3; k++) { const y = -.75 - k * .55, dx = (k % 2 ? .12 : -.12); add([[-.06 + dx, y, 0], [.06 + dx, y, 0], [.06 - dx, y - .5, 0], [-.06 - dx, y - .5, 0]], [.9, .9, .9], [[0, 2, 1], [0, 3, 2]]); }
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(v, 3)); g.setAttribute("color", new T.Float32BufferAttribute(c, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
    })();
    const kites = new T.InstancedMesh(kg, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), NK);
    // 사람: 몸통과 머리, 위로 든 팔 하나(발이 원점)
    const pg = (function () {
      const parts = [[new T.CylinderGeometry(.2, .24, 1.35, 7).translate(0, .68, 0), [1, 1, 1]], [new T.SphereGeometry(.17, 8, 6).translate(0, 1.55, 0), [.93, .8, .68]], [new T.CylinderGeometry(.05, .05, .6, 5).rotateZ(-.5).translate(.28, 1.45, .1), [1, 1, 1]]];
      const v = [], c = [], idx = [];
      for (const [g, col] of parts) { const o = v.length / 3, p = g.attributes.position.array; for (let i = 0; i < p.length; i++) v.push(p[i]); for (let i = 0; i < p.length / 3; i++) c.push(...col); for (const i of g.index.array) idx.push(o + i); g.dispose(); }
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(v, 3)); g.setAttribute("color", new T.Float32BufferAttribute(c, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
    })();
    const people = new T.InstancedMesh(pg, new T.MeshLambertMaterial({ vertexColors: true }), NK);
    const lpos = new Float32Array(NK * SEG * 2 * 3), lgeo = new T.BufferGeometry(); lgeo.setAttribute("position", new T.BufferAttribute(lpos, 3));
    const lines = new T.LineSegments(lgeo, new T.LineBasicMaterial({ color: 0xf4f1e8, transparent: true, opacity: .7 }));
    for (const o of [kites, people, lines]) { o.frustumCulled = false; o.visible = false; K.scene.add(o); }
    kites.name = "kites"; people.name = "kite-flyers"; lines.name = "kite-strings";
    const KC = ["#e0483e", "#f2b632", "#2f7fd0", "#3aa65b", "#d45fa8", "#ffffff"], PC = ["#3d5a80", "#8d5a3b", "#2f4f4f", "#b04a4a", "#5f6b7a", "#c9a227"];
    const col = new T.Color();
    for (let i = 0; i < NK; i++) { kites.setColorAt(i, col.set(KC[(i * 7 + 2) % KC.length])); people.setColorAt(i, col.set(PC[(i * 5 + 1) % PC.length])); }
    const fl = []; // {x, z, y, ph, len, el}
    const state = K.kites = { on: false, n: 0, at: [] };
    const qz = new T.Quaternion(), ZA = new T.Vector3(0, 0, 1), m4 = new T.Matrix4(), q = new T.Quaternion(), sc = new T.Vector3(1, 1, 1), kp = new T.Vector3(), hand = new T.Vector3(), look = new T.Matrix4(), UP = new T.Vector3(0, 1, 0);
    let px = 1e9, pz = 1e9, t = 0, lift = 0;
    const lawn = (x, z) => K.nature.landAt(x, z) === 1;
    function place(P) {
      fl.length = 0; px = P.x; pz = P.z;
      for (let tries = 0; tries < 160 && fl.length < NK; tries++) {
        const a = Math.random() * 6.283, r = 25 + Math.random() * 85, x = P.x + Math.cos(a) * r, z = P.z + Math.sin(a) * r;
        if (!lawn(x, z) || !lawn(x + 8, z) || !lawn(x - 8, z) || !lawn(x, z + 8) || !lawn(x, z - 8)) continue;
        if (fl.some(f => Math.hypot(f.x - x, f.z - z) < 18)) continue;
        fl.push({ x, z, y: K.hAt ? K.hAt(x, z) : P.y, ph: Math.random() * 6.283, len: 26 + Math.random() * 12, el: .75 + Math.random() * .25 });
      }
      state.at = fl.map(f => [Math.round(f.x), Math.round(f.z)]);
    }
    K.onFrame(function (dt) {
      t += dt;
      const P = K.player?.pos, W = K.weather || {}, h = K.clock?.hour ?? 12, w = K.wind?.strength ?? .1;
      const ok = !!P && !!K.nature?.landAt && !K.inside && (force || (h > 9 && h < 17.5 && w >= .2 && !["rain", "snow", "fog", "storm"].includes(W.kind)));
      lift += ((ok ? 1 : 0) - lift) * Math.min(1, dt * .5); // 바람이 멎으면 천천히 내려온다
      if (ok && Math.hypot(P.x - px, P.z - pz) > 70) place(P);
      const show = lift > .02 && fl.length > 0;
      state.on = ok && fl.length > 0; state.n = show ? fl.length : 0;
      kites.visible = people.visible = lines.visible = show; if (!show) return;
      const wx = K.wind?.dx ?? .87, wz = K.wind?.dz ?? .49, ws = Math.max(.25, force ? .4 : w);
      kites.count = people.count = fl.length; lgeo.setDrawRange(0, fl.length * SEG * 2);
      for (let i = 0; i < fl.length; i++) {
        const f = fl[i], s = t * (.8 + ws) + f.ph;
        // 사람은 바람을 등지고(연을 바라보고) 선다
        const yaw = Math.atan2(wx, wz);
        q.setFromAxisAngle(UP, yaw); m4.compose(kp.set(f.x, f.y, f.z), q, sc); people.setMatrixAt(i, m4);
        hand.set(f.x + Math.sin(yaw + .5) * .35, f.y + 1.7, f.z + Math.cos(yaw + .5) * .35);
        const L = f.len * lift, el = f.el * Math.min(1, .55 + ws) + Math.sin(s * .7) * .06, sw = Math.sin(s * 1.3) * 2.2 + Math.sin(s * 2.9) * .8;
        kp.set(hand.x + wx * Math.cos(el) * L - wz * sw, hand.y + Math.sin(el) * L + Math.sin(s * 1.9) * .7, hand.z + wz * Math.cos(el) * L + wx * sw);
        // 연 앞면은 사람 쪽으로 기울고, 꼬리는 바람 쪽 아래로
        look.lookAt(hand, kp, UP); q.setFromRotationMatrix(look); q.multiply(qz.setFromAxisAngle(ZA, Math.sin(s * 2.3) * .25));
        m4.compose(kp, q, sc.setScalar(1.6)); kites.setMatrixAt(i, m4); sc.setScalar(1);
        // 실: 손에서 연까지 아래로 처진 줄(바람이 셀수록 팽팽하게)
        const sag = L * (.09 - Math.min(.05, ws * .06));
        for (let k = 0; k < SEG; k++) for (let e = 0; e < 2; e++) {
          const u = (k + e) / SEG, o = ((i * SEG + k) * 2 + e) * 3;
          lpos[o] = hand.x + (kp.x - hand.x) * u; lpos[o + 1] = hand.y + (kp.y - hand.y) * u - Math.sin(Math.PI * u) * sag; lpos[o + 2] = hand.z + (kp.z - hand.z) * u;
        }
      }
      kites.instanceMatrix.needsUpdate = people.instanceMatrix.needsUpdate = true; lgeo.attributes.position.needsUpdate = true;
    });
  });
})();
