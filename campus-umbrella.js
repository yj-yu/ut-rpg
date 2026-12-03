/* campus-umbrella.js: 실제 날씨(campus-weather.js)가 비나 눈이면 걷는 사람과 나에게 우산을 씌운다.
   우산은 InstancedMesh 하나(그리기 호출 1번)이고 비가 안 오면 숨긴다. 보행자 목록은 KRPG.combat.pedestrians.
   API: KRPG.umbrellas {mesh, count} */
(function () {
  "use strict";
  const K = window.KRPG;
  K.onBuilt(function () {
    const T = K.T, MAX = 140;
    // 우산 한 개: 열린 덮개(원뿔 8면) + 가는 손잡이. 두 도형을 한 BufferGeometry로 합친다.
    const parts = [new T.ConeGeometry(.78, .32, 8, 1, true).translate(0, .16, 0), new T.CylinderGeometry(.018, .018, .78, 4).translate(0, -.3, 0)]
      .map(g => g.toNonIndexed());
    const geo = new T.BufferGeometry();
    for (const name of ["position", "normal"]) {
      const arrs = parts.map(g => g.attributes[name].array), out = new Float32Array(arrs.reduce((n, a) => n + a.length, 0));
      let o = 0; for (const a of arrs) { out.set(a, o); o += a.length; }
      geo.setAttribute(name, new T.BufferAttribute(out, 3));
    }
    const mesh = new T.InstancedMesh(geo, new T.MeshStandardMaterial({ roughness: .55, side: T.DoubleSide }), MAX);
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage); mesh.count = 0; mesh.visible = false; mesh.frustumCulled = false; mesh.name = "umbrellas";
    const COLORS = ["#2f4f7f", "#a33b3b", "#2e6b5a", "#d9a441", "#4a4a52", "#7b5ea7", "#e7e2d6"].map(c => new T.Color(c));
    for (let i = 0; i < MAX; i++) mesh.setColorAt(i, COLORS[(i * 5 + 3) % COLORS.length]);
    K.scene.add(mesh);
    K.umbrellas = { mesh, get count() { return mesh.count; } };
    const m = new T.Matrix4(), q = new T.Quaternion(), s = new T.Vector3(1, 1, 1), up = new T.Vector3(0, 1, 0), at = new T.Vector3();
    let acc = 0;
    function put(i, x, y, z, yaw, scale) {
      // 오른손 쪽 조금 앞에 들고, 앞으로 살짝 기울인다
      at.set(x + Math.cos(yaw) * -.16 + Math.sin(yaw) * .12, y + 2.02 * scale, z - Math.sin(yaw) * -.16 + Math.cos(yaw) * .12);
      q.setFromAxisAngle(up, yaw); m.compose(at, q, s.setScalar(scale)); mesh.setMatrixAt(i, m);
    }
    K.onFrame(function (dt) {
      const W = K.weather, wet = W && (W.kind === "rain" || W.kind === "snow") && !K.inside;
      mesh.visible = !!wet;
      if (!wet) return;
      acc += dt; if (acc < 1 / 30) return; acc = 0; // 30번/초면 걷는 속도에 충분하다
      const P = K.player, peds = K.combat?.pedestrians || [];
      let n = 0;
      if (P && !K.vehicles?.active && !(K.combat?.hp === 0)) put(n++, P.pos.x, P.pos.y, P.pos.z, P.mesh ? P.mesh.rotation.y : 0, 1);
      for (const p of peds) {
        if (n >= MAX) break;
        if (p.prone > 0 || p.impact || p.anger || p.driver) continue;
        const d = Math.hypot(p.position.x - P.pos.x, p.position.z - P.pos.z);
        if (d > 110) continue;
        put(n++, p.position.x, p.position.y, p.position.z, p.yaw || 0, p.stature || 1);
      }
      mesh.count = n; mesh.instanceMatrix.needsUpdate = true;
    });
  });
})();
