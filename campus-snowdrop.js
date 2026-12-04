/* campus-snowdrop.js: 눈이 쌓인 날(KRPG.weather.snow 0.4 넘음) 나무 밑을 지나가면 가끔 가지에 얹힌 눈이 툭 떨어져 하얀 가루가 흩날린다.
   소나무는 잘 떨어지고(4할) 잎 진 나무는 덜(1할5푼). 한 나무는 한 번만. 하루 처음엔 알림 한 번.
   눈가루는 Points 하나(휴대폰 40, 그 밖 80개, 그리기 호출 1번)이고 떨어질 때만 보인다. 0.2초마다 가까운 나무를 견준다.
   끄기: ?snowdrop=off, 시험: ?snowdrop=on 이면 눈이 없어도 늘 떨어진다. API: KRPG.snowdrop {n} */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), QS = new URLSearchParams(location.search), MODE = QS.get("snowdrop");
  if (MODE === "off") return;
  const state = K.snowdrop = { n: 0 };
  K.onBuilt(function () {
    const T = K.T || window.THREE; if (!T) return;
    const N = K.mobile || K.tier === "low" ? 40 : 80, pos = new Float32Array(N * 3), vel = new Float32Array(N * 3), life = new Float32Array(N);
    const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage));
    const pts = new T.Points(geo, new T.PointsMaterial({ color: 0xffffff, size: .09, transparent: true, opacity: .9, depthWrite: false }));
    pts.frustumCulled = false; pts.visible = false; pts.name = "snowdrop"; K.scene.add(pts);
    const done = new Set(); let acc = 0, slot = 0, any = false, floor = 0;
    function drop(t) {
      const g = K.hAt ? K.hAt(t.x, t.z) : 0, top = g + 3.2 * (t.s || 1), n = Math.min(N, K.mobile ? 26 : 50);
      for (let k = 0; k < n; k++) { const i = slot; slot = (slot + 1) % N; const r = Math.random() * 1.4 * (t.s || 1), an = Math.random() * 6.283;
        pos[i * 3] = t.x + Math.cos(an) * r; pos[i * 3 + 1] = top + Math.random() * .8; pos[i * 3 + 2] = t.z + Math.sin(an) * r;
        vel[i * 3] = (Math.random() - .5) * .8; vel[i * 3 + 1] = -Math.random() * 1.5; vel[i * 3 + 2] = (Math.random() - .5) * .8; life[i] = 2.2; }
      floor = g; any = true; state.n++; K.audio?.blip?.(110, .18, "sine", .05, -40);
      const key = (window.SCHOOL?.id || "campus") + ".snowdrop", day = new Date().toDateString(); let last = ""; try { last = localStorage.getItem(key) || ""; } catch (e) {}
      if (last !== day) { try { localStorage.setItem(key, day); } catch (e) {} K.toast?.(L("🌨 툭! 나뭇가지에 쌓였던 눈이 쏟아졌어요", "🌨 Thump! Snow slid off a branch right onto you")); }
      K.emit?.("snowdrop", {});
    }
    K.onFrame(function (dt) {
      const P = K.player?.pos; if (!P) return;
      if ((acc += dt) >= .2) { acc = 0;
        const snowy = MODE === "on" || (K.weather?.snow || 0) > .4;
        if (snowy && !K.inside && !K.vehicles?.active) for (const t of K.trees?.list || []) {
          const dx = t.x - P.x, dz = t.z - P.z; if (dx * dx + dz * dz > 2.4 * 2.4 * (t.s || 1)) continue;
          const id = t.x.toFixed(1) + "," + t.z.toFixed(1); if (done.has(id)) continue; done.add(id);
          if (MODE === "on" || Math.random() < (t.sp === "pine" ? .4 : .15)) drop(t); break;
        }
        if (!snowy && done.size) done.clear();
      }
      if (!any) return;
      let live = 0; const w = K.wind?.strength ?? .1;
      for (let i = 0; i < N; i++) { if (life[i] <= 0) continue; life[i] -= dt;
        vel[i * 3 + 1] = Math.max(-3.2, vel[i * 3 + 1] - 6 * dt); pos[i * 3] += (vel[i * 3] + (K.wind?.dx ?? .87) * w) * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += (vel[i * 3 + 2] + (K.wind?.dz ?? .49) * w) * dt;
        if (pos[i * 3 + 1] < floor || life[i] <= 0) { life[i] = 0; pos[i * 3 + 1] = -999; continue; } live++; }
      any = live > 0; pts.visible = any; if (live) geo.attributes.position.needsUpdate = true;
    });
  });
})();
