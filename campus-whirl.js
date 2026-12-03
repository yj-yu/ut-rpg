/* campus-whirl.js: 바람이 센 마른 날, 가끔 내 앞 빈 땅이나 길에서 작은 회오리가 일어 낙엽(10~11월), 꽃잎(4월), 흙먼지(그 밖)를
   빙글빙글 감아올리며 바람 쪽으로 몇 초 흘러가다 흩어진다. 한 번에 하나만, 점 휴대폰 36개, 그 밖 70개짜리 Points 하나(그리기 호출 1번).
   철은 자연 모듈(KRPG.nature.month), 바람은 KRPG.wind. 비, 눈, 땅이 젖은 날, 밤, 건물 안이면 없다.
   끄기: ?whirl=off, 시험: ?whirl=on 이면 바람과 시각을 보지 않고 곧 일어난다. API: KRPG.whirl {on, kind, at, count} */
(function () {
  "use strict";
  const K = window.KRPG;
  const QS = new URLSearchParams(location.search), force = QS.get("whirl") === "on";
  if (QS.get("whirl") === "off") return;
  K.onBuilt(function () {
    const T = K.T, N = K.mobile ? 36 : 70;
    const pos = new Float32Array(N * 3), col = new Float32Array(N * 3), geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.BufferAttribute(pos, 3)); geo.setAttribute("color", new T.BufferAttribute(col, 3));
    const mat = new T.PointsMaterial({ size: .16, vertexColors: true, transparent: true, opacity: .9, depthWrite: false });
    const pts = new T.Points(geo, mat); pts.frustumCulled = false; pts.visible = false; pts.name = "whirl"; K.scene.add(pts);
    const PAL = { leaf: ["#e9c23a", "#c8352a", "#b5652a", "#9a6a32"], petal: ["#f6d3de", "#f2c1d1", "#fbe6ee"], dust: ["#b9a88a", "#a8987c", "#cbbd9f"] };
    const ph = Array.from({ length: N }, () => ({ a: Math.random() * 6.283, h: Math.random(), r: Math.random(), w: 3 + Math.random() * 3 }));
    const state = K.whirl = { on: false, kind: "", at: null, count: 0 };
    let next = force ? 1 : 40 + Math.random() * 60, life = 0, age = 0, cx = 0, cz = 0, gy = 0, t = 0;
    const c = new T.Color();
    K.onFrame(function (dt) {
      t += dt;
      const P = K.player?.pos, W = K.weather || {}, h = K.clock?.hour ?? 12, w = K.wind?.strength ?? .1;
      const dry = !["rain", "snow", "storm"].includes(W.kind) && (W.wet || 0) < .15 && (W.snow || 0) < .2;
      const ok = !!P && !K.inside && dry && (force || (w >= .25 && h > 8 && h < 18.5));
      if (age < life) {
        age += dt; const f = age / life, wx = K.wind?.dx ?? .87, wz = K.wind?.dz ?? .49, sp = 1.2 + w * 4;
        cx += wx * sp * dt; cz += wz * sp * dt; if (K.hAt) gy += (K.hAt(cx, cz) - gy) * Math.min(1, dt * 4);
        const grow = Math.min(1, age / 1.2) * Math.min(1, (life - age) / 1.5); // 일었다가 흩어진다
        for (let i = 0; i < N; i++) {
          const p = ph[i]; p.a += p.w * dt * (1.3 - p.h * .6);
          const hh = p.h * 3.2 * grow, rr = (.4 + p.h * 1.6 + p.r * .4) * (.6 + grow * .6) + (1 - grow) * p.r * 2;
          pos[i * 3] = cx + Math.cos(p.a) * rr; pos[i * 3 + 1] = gy + .05 + hh + Math.sin(t * 5 + i) * .05; pos[i * 3 + 2] = cz + Math.sin(p.a) * rr;
        }
        geo.attributes.position.needsUpdate = true; mat.opacity = .9 * Math.min(1, (1 - f) * 4, age * 3);
        pts.visible = true; state.on = true; return;
      }
      pts.visible = false; state.on = false;
      if (!ok || (next -= dt) > 0) return;
      next = force ? 8 : 60 + Math.random() * 90;
      // 내 앞 8~20m(바람 불어오는 쪽에서 내 쪽으로 지나가게), 숲이나 건물, 물이 아닌 곳
      const yaw = K.player.yaw || 0;
      let sx = 0, sz = 0, found = false;
      for (let k = 0; k < 12 && !found; k++) {
        const r = 8 + Math.random() * 12, a = yaw + (Math.random() - .5) * 1.4;
        sx = P.x + Math.sin(a) * r; sz = P.z + Math.cos(a) * r;
        const la = K.nature?.landAt ? K.nature.landAt(sx, sz) : 0;
        found = la !== 2 && !(K.buildingAt && K.buildingAt(sx, sz)) && !(K.waterAt && K.waterAt(sx, sz) != null) && !(K.nature?.inPond && K.nature.inPond(sx, sz) != null);
      }
      if (!found) return;
      const mo = K.nature?.month || new Date().getMonth() + 1, kind = mo === 10 || mo === 11 ? "leaf" : mo === 4 ? "petal" : "dust", pal = PAL[kind];
      for (let i = 0; i < N; i++) { c.set(pal[(Math.random() * pal.length) | 0]); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
      geo.attributes.color.needsUpdate = true; mat.size = kind === "dust" ? .1 : .16;
      cx = sx; cz = sz; gy = K.hAt ? K.hAt(sx, sz) : P.y; age = 0; life = 5 + Math.random() * 3;
      state.kind = kind; state.at = [Math.round(sx), Math.round(sz)]; state.count++;
    });
  });
})();
