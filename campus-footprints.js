/* campus-footprints.js: 눈이 쌓이면(KRPG.weather.snow) 내가 걸은 자리에 발자국이 남는다. 왼발 오른발 번갈아 70cm마다 하나,
   가장 최근 90개만 남기고 오래된 것부터 지운다. 납작한 타원 InstancedMesh 하나(그리기 호출 1번), 눈이 녹으면 숨긴다.
   차를 타거나 건물 안에 있으면 찍지 않는다. 둘레 30m 안 걷는 사람들도 발자국을 남기고(모두 합쳐 160개),
   60m 안 달리는 차는 바퀴 자국 두 줄을 남긴다(가장 최근 240칸, InstancedMesh 하나 더).
   API: KRPG.footprints {mesh, count, tracks, trackCount} */
(function () {
  "use strict";
  const K = window.KRPG;
  K.onBuilt(function () {
    const T = K.T, MAX = 160, TMAX = 240;
    const cv = document.createElement("canvas"); cv.width = 32; cv.height = 64; const g = cv.getContext("2d");
    const grd = g.createRadialGradient(16, 32, 2, 16, 32, 16); grd.addColorStop(0, "rgba(255,255,255,1)"); grd.addColorStop(.7, "rgba(255,255,255,.7)"); grd.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grd; g.save(); g.scale(1, 2); g.beginPath(); g.arc(16, 16, 15, 0, Math.PI * 2); g.fill(); g.restore();
    const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace;
    const mat = new T.MeshBasicMaterial({ map: tex, color: "#6f7d8e", transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
    const mesh = new T.InstancedMesh(new T.PlaneGeometry(.16, .34).rotateX(-Math.PI / 2), mat, MAX);
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage); mesh.frustumCulled = false; mesh.renderOrder = 1; mesh.count = 0; mesh.visible = false; mesh.name = "footprints";
    K.scene.add(mesh);
    // 바퀴 자국: 가운데가 짙고 가장자리가 흐린 긴 띠
    const tc = document.createElement("canvas"); tc.width = 16; tc.height = 64; const tg = tc.getContext("2d");
    const lg = tg.createLinearGradient(0, 0, 16, 0); lg.addColorStop(0, "rgba(255,255,255,0)"); lg.addColorStop(.3, "rgba(255,255,255,.9)"); lg.addColorStop(.7, "rgba(255,255,255,.9)"); lg.addColorStop(1, "rgba(255,255,255,0)");
    tg.fillStyle = lg; tg.fillRect(0, 0, 16, 64); const ttex = new T.CanvasTexture(tc); ttex.colorSpace = T.SRGBColorSpace;
    const tmat = new T.MeshBasicMaterial({ map: ttex, color: "#6a7888", transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
    const tracks = new T.InstancedMesh(new T.PlaneGeometry(.26, 1.25).rotateX(-Math.PI / 2), tmat, TMAX);
    tracks.instanceMatrix.setUsage(T.DynamicDrawUsage); tracks.frustumCulled = false; tracks.renderOrder = 1; tracks.count = 0; tracks.visible = false; tracks.name = "tire-tracks";
    K.scene.add(tracks);
    const state = K.footprints = { mesh, count: 0, tracks, trackCount: 0 };
    let tslot = 0; const lastCar = new WeakMap(), lastPed = new WeakMap();
    const stamp = (x, z, yaw) => { Q.setFromAxisAngle(UP, yaw); P.set(x, (K.hAt ? K.hAt(x, z) : 0) + .06, z); M.compose(P, Q, S); mesh.setMatrixAt(slot, M); slot = (slot + 1) % MAX; mesh.count = state.count = Math.min(MAX, mesh.count + 1); mesh.instanceMatrix.needsUpdate = true; };
    const others = snow => {
      const pl = K.player; if (!pl) return;
      // 걷는 사람들(많아야 10명)
      let c = 0;
      for (const q of K.combat?.pedestrians || []) {
        if (c >= 10) break; if (!q.position || q.driver || q.prone > 0) continue;
        if (Math.abs(q.position.x - pl.pos.x) > 30 || Math.abs(q.position.z - pl.pos.z) > 30) { lastPed.delete(q); continue; } c++;
        const lp = lastPed.get(q); if (!lp) { lastPed.set(q, [q.position.x, q.position.z, 1]); continue; }
        const dx = q.position.x - lp[0], dz = q.position.z - lp[1], d = Math.hypot(dx, dz);
        if (d > 4) { lastPed.set(q, [q.position.x, q.position.z, lp[2]]); continue; } if (d < .7) continue;
        const yaw = Math.atan2(dx, dz), sd = -lp[2]; stamp(q.position.x + Math.cos(yaw) * .12 * sd, q.position.z - Math.sin(yaw) * .12 * sd, yaw);
        lastPed.set(q, [q.position.x, q.position.z, sd]);
      }
      // 달리는 차(많아야 8대): 1.2m마다 양쪽 바퀴 자리에
      let n = 0;
      for (const v of K.vehicles?.fleet || []) {
        if (n >= 8) break; if (!v.mesh?.visible || v.exploded || v.alt > .3) continue;
        if (Math.abs(v.x - pl.pos.x) > 60 || Math.abs(v.z - pl.pos.z) > 60) { lastCar.delete(v); continue; } n++;
        const lp = lastCar.get(v); if (!lp) { lastCar.set(v, [v.x, v.z]); continue; }
        const dx = v.x - lp[0], dz = v.z - lp[1], d = Math.hypot(dx, dz);
        if (d > 6) { lastCar.set(v, [v.x, v.z]); continue; } if (d < 1.2) continue;
        const yaw = Math.atan2(dx, dz), W = (v.spec?.width || 1.8) * .38, mx = (v.x + lp[0]) / 2, mz = (v.z + lp[1]) / 2, rx = Math.cos(yaw), rz = -Math.sin(yaw);
        for (const sd of (v.spec?.width || 1.8) < 1 ? [0] : [-1, 1]) {
          const x = mx + rx * W * sd, z = mz + rz * W * sd;
          Q.setFromAxisAngle(UP, yaw); P.set(x, (K.hAt ? K.hAt(x, z) : 0) + .055, z); M.compose(P, Q, S.set(1, 1, d / 1.25)); tracks.setMatrixAt(tslot, M); S.set(1, 1, 1);
          tslot = (tslot + 1) % TMAX; tracks.count = state.trackCount = Math.min(TMAX, tracks.count + 1);
        }
        tracks.instanceMatrix.needsUpdate = true; lastCar.set(v, [v.x, v.z]);
      }
    };
    const M = new T.Matrix4(), Q = new T.Quaternion(), P = new T.Vector3(), S = new T.Vector3(1, 1, 1), UP = new T.Vector3(0, 1, 0);
    let lx = null, lz = 0, side = 1, slot = 0;
    K.onFrame(function () {
      const W = K.weather || {}, snow = W.snow || 0, pl = K.player;
      mesh.visible = snow > .3 && mesh.count > 0 && !K.inside;
      mat.opacity = Math.min(1, (snow - .3) / .3) * .85;
      tracks.visible = snow > .3 && tracks.count > 0 && !K.inside; tmat.opacity = mat.opacity * .8;
      if (snow > .3 && !K.inside) others(snow);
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
