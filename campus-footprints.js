/* campus-footprints.js: 눈이 쌓이면(KRPG.weather.snow) 내가 걸은 자리에 발자국이 남는다. 왼발 오른발 번갈아 70cm마다 하나,
   가장 최근 90개만 남기고 오래된 것부터 지운다. 납작한 타원 InstancedMesh 하나(그리기 호출 1번), 눈이 녹으면 숨긴다.
   차를 타거나 건물 안에 있으면 찍지 않는다. API: KRPG.footprints {mesh, count} */
(function () {
  "use strict";
  const K = window.KRPG;
  K.onBuilt(function () {
    const T = K.T, MAX = 90;
    const cv = document.createElement("canvas"); cv.width = 32; cv.height = 64; const g = cv.getContext("2d");
    const grd = g.createRadialGradient(16, 32, 2, 16, 32, 16); grd.addColorStop(0, "rgba(255,255,255,1)"); grd.addColorStop(.7, "rgba(255,255,255,.7)"); grd.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grd; g.save(); g.scale(1, 2); g.beginPath(); g.arc(16, 16, 15, 0, Math.PI * 2); g.fill(); g.restore();
    const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace;
    const mat = new T.MeshBasicMaterial({ map: tex, color: "#6f7d8e", transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
    const mesh = new T.InstancedMesh(new T.PlaneGeometry(.16, .34).rotateX(-Math.PI / 2), mat, MAX);
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage); mesh.frustumCulled = false; mesh.renderOrder = 1; mesh.count = 0; mesh.visible = false; mesh.name = "footprints";
    K.scene.add(mesh);
    const state = K.footprints = { mesh, count: 0 };
    const M = new T.Matrix4(), Q = new T.Quaternion(), P = new T.Vector3(), S = new T.Vector3(1, 1, 1), UP = new T.Vector3(0, 1, 0);
    let lx = null, lz = 0, side = 1, slot = 0;
    K.onFrame(function () {
      const W = K.weather || {}, snow = W.snow || 0, pl = K.player;
      mesh.visible = snow > .3 && mesh.count > 0 && !K.inside;
      mat.opacity = Math.min(1, (snow - .3) / .3) * .85;
      if (!pl || snow <= .3 || K.inside || K.vehicles?.active || pl.jumping || !pl.mesh?.visible) { lx = null; return; }
      if (lx === null) { lx = pl.pos.x; lz = pl.pos.z; return; }
      const dx = pl.pos.x - lx, dz = pl.pos.z - lz, d = Math.hypot(dx, dz);
      if (d > 4) { lx = pl.pos.x; lz = pl.pos.z; return; } // 순간이동이면 이어 찍지 않는다
      if (d < .7) return;
      const yaw = Math.atan2(dx, dz), nx = Math.cos(yaw), nz = -Math.sin(yaw); side = -side;
      const x = pl.pos.x + nx * .12 * side, z = pl.pos.z + nz * .12 * side;
      Q.setFromAxisAngle(UP, yaw); P.set(x, (K.hAt ? K.hAt(x, z) : pl.pos.y) + .06, z); M.compose(P, Q, S);
      mesh.setMatrixAt(slot, M); slot = (slot + 1) % MAX; mesh.count = state.count = Math.min(MAX, mesh.count + 1); mesh.instanceMatrix.needsUpdate = true;
      lx = pl.pos.x; lz = pl.pos.z;
    });
  });
})();
