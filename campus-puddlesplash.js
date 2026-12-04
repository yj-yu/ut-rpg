/* campus-puddlesplash.js: 물 고인 웅덩이(KRPG.puddles.vis, 얼지 않았을 때)에 발을 디디면 물방울이 튀고 첨벙 소리가 난다.
   뛰면 더 높이, 차로 지나가면 양옆으로 물보라가 크게 인다. 웅덩이 판정은 campus-slip.js와 같은 타원.
   물방울은 Points 하나(휴대폰 48, 그 밖 96개, 그리기 호출 1번), 튈 때만 보인다. 0.1초마다 한 번 견준다.
   끄기: ?psplash=off. API: KRPG.puddleSplash {n} */
(function () {
  "use strict";
  const K = window.KRPG, QS = new URLSearchParams(location.search);
  if (QS.get("psplash") === "off") return;
  const state = K.puddleSplash = { n: 0 };
  K.onBuilt(function () {
    const T = K.T || window.THREE; if (!T) return;
    const N = K.mobile || K.tier === "low" ? 48 : 96, pos = new Float32Array(N * 3), vel = new Float32Array(N * 3), life = new Float32Array(N);
    const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage));
    const pts = new T.Points(geo, new T.PointsMaterial({ color: 0xcfe0ee, size: .06, transparent: true, opacity: .75, depthWrite: false }));
    pts.frustumCulled = false; pts.visible = false; pts.name = "puddle-splash"; K.scene.add(pts);
    let slot = 0, acc = 0, live = 0, lx = null, lz = 0, sp = 0, inWas = false, floorY = 0;
    function inPuddle(x, z) {
      for (const [px, pz, w, a, yaw] of K.puddles?.vis || []) {
        const dx = x - px, dz = z - pz; if (Math.abs(dx) > w || Math.abs(dz) > w) continue;
        const c = Math.cos(yaw), s = Math.sin(yaw), ux = dx * c - dz * s, uz = dx * s + dz * c, rx = w / 2, rz = w * a / 2;
        if ((ux / rx) ** 2 + (uz / rz) ** 2 < .9) return true;
      }
      return false;
    }
    function burst(x, y, z, n, up, out, vx, vz) {
      for (let k = 0; k < n; k++) { const i = slot; slot = (slot + 1) % N; const a = Math.random() * 6.283, r = out * (.4 + Math.random() * .6);
        pos[i * 3] = x + Math.cos(a) * .15; pos[i * 3 + 1] = y + .03; pos[i * 3 + 2] = z + Math.sin(a) * .15;
        vel[i * 3] = Math.cos(a) * r + vx * .25; vel[i * 3 + 1] = up * (.6 + Math.random() * .6); vel[i * 3 + 2] = Math.sin(a) * r + vz * .25; life[i] = .7; }
      floorY = y; state.n++;
    }
    K.onFrame(function (dt) {
      const P = K.player?.pos; if (!P || dt <= 0) return;
      const car = K.vehicles?.active, cp = car?.pos || car?.mesh?.position || car?.group?.position, x = cp ? cp.x : P.x, z = cp ? cp.z : P.z;
      if (lx != null) { const v = Math.hypot(x - lx, z - lz) / dt; sp += (v - sp) * Math.min(1, dt * 8); } const vx = lx == null ? 0 : (x - lx) / dt, vz = lx == null ? 0 : (z - lz) / dt; lx = x; lz = z;
      if ((acc += dt) >= .1) { acc = 0;
        const ok = !K.inside && !K.puddles?.ice && (K.puddles?.vis?.length || 0) > 0 && sp > 1, inn = ok && inPuddle(x, z);
        if (inn && (!inWas || (cp ? sp > 4 : sp > 5) && Math.random() < .5)) {
          const y = K.hAt ? K.hAt(x, z) : P.y;
          if (cp) { burst(x, y, z, Math.min(30, 8 + sp * 1.2 | 0), 2 + sp * .12, 1.5 + sp * .15, vx, vz); K.audio?.blip?.(220, .25, "sawtooth", .03, -150); }
          else { const run = sp > 5; burst(x, y, z, run ? 14 : 8, run ? 2.4 : 1.6, run ? 1.1 : .7, vx, vz); K.audio?.blip?.(run ? 380 : 320, .09, "triangle", run ? .03 : .02, -220); }
          K.emit?.("puddlesplash", {});
        }
        inWas = inn;
      }
      if (state.n === 0) return;
      live = 0;
      for (let i = 0; i < N; i++) { if (life[i] <= 0) continue; life[i] -= dt;
        vel[i * 3 + 1] -= 9.8 * dt; pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
        if (pos[i * 3 + 1] < floorY || life[i] <= 0) { life[i] = 0; pos[i * 3 + 1] = -999; continue; } live++; }
      pts.visible = live > 0; if (live) geo.attributes.position.needsUpdate = true;
    });
  });
})();
