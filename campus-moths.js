/* campus-moths.js: 따뜻한 철(실제 달력 5~9월, 15°C 넘을 때) 밤에 켜진 가로등 둘레로 나방과 날벌레가 맴돈다.
   내 둘레 가까운 가로등 여섯 개(휴대폰 넷)에 다섯 마리씩, 점 하나가 벌레 하나인 Points 하나(그리기 호출 1번).
   등 자리는 campus-lamps.js 빛무리(KRPG.lamps.halos)에서 읽는다. 비가 오거나 건물 안이면 숨는다.
   끄기: ?moths=off, 시험: ?moths=on 이면 달과 기온을 보지 않는다. API: KRPG.moths {on, n} */
(function () {
  "use strict";
  const K = window.KRPG;
  const QS = new URLSearchParams(location.search), force = QS.get("moths") === "on";
  if (QS.get("moths") === "off") return;
  K.onBuilt(function () {
    const T = K.T, NL = K.mobile ? 4 : 6, PER = 5, N = NL * PER;
    const pos = new Float32Array(N * 3), geo = new T.BufferGeometry(); geo.setAttribute("position", new T.BufferAttribute(pos, 3));
    const pts = new T.Points(geo, new T.PointsMaterial({ color: 0xfff1cf, size: 2, sizeAttenuation: false, transparent: true, opacity: .85, depthWrite: false, toneMapped: false }));
    pts.frustumCulled = false; pts.visible = false; pts.name = "lamp-moths"; K.scene.add(pts);
    const ph = Array.from({ length: N }, () => [Math.random() * 6.28, Math.random() * 6.28, .5 + Math.random() * .8, 1.5 + Math.random() * 2.5]);
    const state = K.moths = { on: false, n: 0 };
    let near = [], acc = 9, t = 0;
    K.onFrame(function (dt) {
      t += dt;
      const P = K.player?.pos, W = K.weather || {}, h = K.clock?.hour ?? 12, mo = new Date().getMonth() + 1;
      const warm = force || mo >= 5 && mo <= 9 && (!Number.isFinite(W.temp) || W.temp >= 15);
      const lit = K.lamps?.halos?.visible, on = !!P && warm && lit && (h >= 19 || h < 4.5) && W.kind !== "rain" && !K.inside;
      state.on = on; pts.visible = on && near.length > 0; if (!on) return;
      // 가까운 등은 2초마다 다시 고른다
      if ((acc += dt) > 2) {
        acc = 0; const a = K.lamps.halos.geometry.attributes.position.array, c = [];
        for (let i = 0; i < a.length; i += 3) { const d = Math.abs(a[i] - P.x) + Math.abs(a[i + 2] - P.z); if (d < 90) c.push([d, a[i], a[i + 1] - .25, a[i + 2]]); }
        near = c.sort((x, y) => x[0] - y[0]).slice(0, NL); state.n = near.length * PER;
      }
      for (let i = 0; i < N; i++) {
        const L = near[(i / PER) | 0]; if (!L) { pos[i * 3 + 1] = -1e4; continue; }
        const [a, b, r, w] = ph[i], s = t * w;
        // 등 밑을 어지럽게 맴돈다(가끔 확 멀어졌다 다시 붙는다)
        const rr = r * (.7 + .5 * Math.sin(s * .37 + b) ** 2);
        pos[i * 3] = L[1] + Math.cos(s + a) * rr; pos[i * 3 + 1] = L[2] + Math.sin(s * 1.7 + b) * .35 - .2; pos[i * 3 + 2] = L[3] + Math.sin(s * 1.13 + a) * rr;
      }
      geo.attributes.position.needsUpdate = true;
    });
  });
})();
