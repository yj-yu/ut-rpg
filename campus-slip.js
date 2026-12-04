/* campus-slip.js: 영하에 언 웅덩이(KRPG.puddles.ice) 위를 걸으면 미끄러진다. 걷던 쪽으로 0.7초쯤 더 밀려 나가고 몸이 휘청인다.
   건물 안으로는 밀리지 않는다(KRPG.buildingAt). 차를 탔거나 건물 안이면 없다. 하루 처음 미끄러지면 알림 한 번.
   웅덩이는 KRPG.puddles.vis(내 둘레 그리는 것)를 0.1초마다 견준다. 그리기 호출 없음.
   끄기: ?slip=off. API: KRPG.slip {n, on} */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), QS = new URLSearchParams(location.search);
  if (QS.get("slip") === "off") return;
  const state = K.slip = { n: 0, on: false };
  K.onBuilt(function () {
    let lx = null, lz = null, vx = 0, vz = 0, slide = 0, sx = 0, sz = 0, acc = 0, cool = 0, wob = 0;
    function onIce(x, z) {
      for (const [px, pz, w, a, yaw] of K.puddles?.vis || []) {
        const dx = x - px, dz = z - pz; if (Math.abs(dx) > w || Math.abs(dz) > w) continue;
        const c = Math.cos(yaw), s = Math.sin(yaw), ux = dx * c - dz * s, uz = dx * s + dz * c, rx = w / 2, rz = w * a / 2;
        if ((ux / rx) ** 2 + (uz / rz) ** 2 < .8) return true;
      }
      return false;
    }
    K.onFrame(function (dt) {
      const P = K.player; if (!P?.pos || dt <= 0) return;
      const x = P.pos.x, z = P.pos.z;
      if (lx != null) { const k = Math.min(1, dt * 8); vx += ((x - lx) / dt - vx) * k; vz += ((z - lz) / dt - vz) * k; }
      lx = x; lz = z; cool -= dt;
      if (slide > 0) {
        slide -= dt; const f = Math.max(0, slide / .7), nx = x + sx * f * dt, nz = z + sz * f * dt;
        if (!(K.buildingAt && K.buildingAt(nx, nz))) { P.pos.x = nx; P.pos.z = nz; lx = nx; lz = nz; }
        wob += dt * 14; if (P.mesh) P.mesh.rotation.z = Math.sin(wob) * .18 * f;
        if (slide <= 0) { state.on = false; if (P.mesh) P.mesh.rotation.z = 0; }
        return;
      }
      if ((acc += dt) < .1) return; acc = 0;
      if (!K.puddles?.ice || K.inside || K.vehicles?.active || cool > 0) return;
      const sp = Math.hypot(vx, vz); if (sp < 1.2) return;
      if (!onIce(x, z)) return;
      // 걷던 쪽으로 밀려 나간다(빠를수록 멀리)
      const k = Math.min(1.6, .9 + sp * .12); sx = vx * k; sz = vz * k; slide = .7; wob = 0; cool = 2; state.on = true; state.n++;
      K.audio?.blip?.(240, .18, "triangle", .05, 120);
      const key = (window.SCHOOL?.id || "campus") + ".slip", day = new Date().toDateString(); let last = ""; try { last = localStorage.getItem(key) || ""; } catch (e) {}
      if (last !== day) { try { localStorage.setItem(key, day); } catch (e) {} K.toast?.(L("🧊 미끄덩! 웅덩이가 얼었어요. 조심조심", "🧊 Whoa! The puddle froze over. Careful now")); }
      K.emit?.("slip", {});
    });
  });
})();
