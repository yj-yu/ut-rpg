/* campus-lamps.js: 길가 가로등. 큰길(K.ROUTE_TYPES)을 따라 일정 간격으로 InstancedMesh 두 개(기둥, 등)를 세운다.
   밤(K.clock.night)이면 등이 빛난다. 빛 자체(PointLight)는 쓰지 않고 발광 재질만 바꿔 그리기 호출이 2번뿐. */
(function () {
  "use strict";
  const K = window.KRPG;
  let headMat = null, glow = -1;
  K.onBuilt(() => {
    const T = K.T, D = K.D, rx = K.ROUTE_TYPES || /^(tertiary|secondary|primary|residential|service|unclassified)$/;
    const spots = [], GAP = K.mobile ? 60 : 42, MAX = K.mobile ? 160 : 320, taken = new Set();
    for (const r of D.r || []) {
      if (!rx.test(r.t) || !r.p || r.p.length < 2) continue;
      let carry = GAP / 2, side = 1;
      for (let i = 1; i < r.p.length && spots.length < MAX; i++) {
        const [ax, az] = r.p[i - 1], [bx, bz] = r.p[i], len = Math.hypot(bx - ax, bz - az); if (!len) continue;
        const nx = -(bz - az) / len, nz = (bx - ax) / len, off = r.t === "service" ? 3.2 : 5;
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
    K.scene.add(poleMesh, headMesh); K.lamps = { count: spots.length };
  });
  let t = 0;
  K.onFrame((dt, end) => {
    if (!headMat || !end || (t += dt) < .5) return; t = 0;
    const h = K.clock ? K.clock.hour : 12, want = h >= 19 || h < 6 ? 1.6 : h >= 18 ? .6 : 0;
    if (want !== glow) { glow = want; headMat.emissiveIntensity = want; }
  });
})();
