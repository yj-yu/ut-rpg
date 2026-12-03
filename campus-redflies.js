/* campus-redflies.js: 늦여름과 초가을(자연 모듈 달 8~10월) 맑은 오후(14~18시 반)에 고추잠자리 떼가 잔디밭 위 2~5m 높이를 오락가락한다.
   내 둘레 8~40m 안 잔디(KRPG.nature.landAt가 1)인 자리에 한 마리씩, 휴대폰 10마리, 그 밖 24마리. 점 하나가 잠자리 하나인 Points 하나(그리기 호출 1번).
   잠자리는 잠깐 멈춰 떠 있다가 휙 옆으로 옮겨 간다. 비, 눈, 바람이 센 날(KRPG.wind 0.45 넘음), 건물 안이면 없다.
   끄기: ?redflies=off, 시험: ?redflies=on 이면 철과 시각을 보지 않는다. API: KRPG.redflies {on, n} */
(function () {
  "use strict";
  const K = window.KRPG;
  const QS = new URLSearchParams(location.search), force = QS.get("redflies") === "on";
  if (QS.get("redflies") === "off") return;
  K.onBuilt(function () {
    const T = K.T, N = K.mobile ? 10 : 24;
    const pos = new Float32Array(N * 3), geo = new T.BufferGeometry(); geo.setAttribute("position", new T.BufferAttribute(pos, 3));
    const pts = new T.Points(geo, new T.PointsMaterial({ color: "#d2442b", size: 3.2, sizeAttenuation: false, depthWrite: false }));
    pts.frustumCulled = false; pts.visible = false; pts.name = "red-dragonflies"; K.scene.add(pts);
    const fl = Array.from({ length: N }, () => ({ x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: 0, wait: 0, ok: false }));
    const state = K.redflies = { on: false, n: 0 };
    let t = 0;
    function spot(P) {
      for (let k = 0; k < 10; k++) {
        const a = Math.random() * 6.283, r = 8 + Math.random() * 32, x = P.x + Math.cos(a) * r, z = P.z + Math.sin(a) * r;
        if (K.nature.landAt(x, z) === 1) return [x, (K.hAt ? K.hAt(x, z) : P.y) + 2 + Math.random() * 3, z];
      }
      return null;
    }
    K.onFrame(function (dt) {
      t += dt;
      const P = K.player?.pos, W = K.weather || {}, h = K.clock?.hour ?? 12, mo = K.nature?.month || new Date().getMonth() + 1;
      const on = !!P && !!K.nature?.landAt && !K.inside && (force || (mo >= 8 && mo <= 10 && h >= 14 && h < 18.5 && !["rain", "snow", "fog", "storm"].includes(W.kind) && (K.wind?.strength ?? .1) < .45));
      state.on = on; if (!on) { pts.visible = false; state.n = 0; return; }
      let n = 0;
      for (let i = 0; i < N; i++) {
        const f = fl[i];
        // 너무 멀어졌거나 처음이면 내 둘레 잔디에 새로 둔다
        if (!f.ok || Math.abs(f.x - P.x) > 55 || Math.abs(f.z - P.z) > 55) { const s = spot(P); if (!s) { f.ok = false; pos[i * 3 + 1] = -1e4; continue; } [f.x, f.y, f.z] = s; [f.tx, f.ty, f.tz] = s; f.ok = true; f.wait = Math.random() * 2; }
        if ((f.wait -= dt) <= 0) {
          const a = Math.random() * 6.283, r = 1.5 + Math.random() * 5, x = f.x + Math.cos(a) * r, z = f.z + Math.sin(a) * r;
          if (K.nature.landAt(x, z) === 1) { f.tx = x; f.tz = z; f.ty = (K.hAt ? K.hAt(x, z) : P.y) + 2 + Math.random() * 3; }
          f.wait = .4 + Math.random() * 1.8;
        }
        const k = Math.min(1, dt * 5); f.x += (f.tx - f.x) * k; f.z += (f.tz - f.z) * k; f.y += (f.ty - f.y) * k;
        pos[i * 3] = f.x; pos[i * 3 + 1] = f.y + Math.sin(t * 9 + i) * .05; pos[i * 3 + 2] = f.z; n++;
      }
      state.n = n; pts.visible = n > 0; if (n) geo.attributes.position.needsUpdate = true;
    });
  });
})();
