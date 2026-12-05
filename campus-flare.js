/* campus-flare.js: 맑은 낮 해를 마주 보면 렌즈 빛번짐(해 둘레 빛무리 + 화면 가운데를 지나는 둥근 빛 몇 개). 해가 건물이나 산 뒤에 숨으면 스르르 사라진다.
   해 자리는 하늘 돔(campus-sky.js uSunDir, uSun)과 같다. 가리기는 0.15초마다 카메라에서 해 쪽으로 6m씩 400m까지 건물 꼭대기(KRPG.buildingAt().top)와 땅(KRPG.hAt)을 견준다.
   그리기 호출 0(HTML 일곱 개, 섞기 모드 없음). 밤, 흐림, 비, 눈, 건물 안이면 없다. 끄기: ?flare=off, 시험: ?flare=on 이면 구름과 날씨를 보지 않는다.
   API: KRPG.flare {vis(0..1), hid(가려짐)} */
(function () {
  "use strict";
  const K = window.KRPG, QS = new URLSearchParams(location.search), force = QS.get("flare") === "on";
  if (QS.get("flare") === "off") return;
  const state = K.flare = { vis: 0, hid: false };
  K.onBuilt(function () {
    const u = K.skyDome?.material?.uniforms; if (!u || !u.uSunDir) return;
    const T = K.T, v = new T.Vector3(), box = document.createElement("div");
    box.style.cssText = "position:fixed;left:0;top:0;width:0;height:0;z-index:3;pointer-events:none;display:none";
    document.body.appendChild(box);
    // [화면 가운데 쪽으로 가는 비율, 지름(px, 화면 높이 600 기준), 색, 진하기]
    const G = [[0, 190, "255,236,200", .7], [.42, 30, "255,210,150", .5], [.7, 70, "170,220,255", .3], [1.08, 22, "255,255,230", .55], [1.35, 100, "190,255,210", .2], [1.7, 46, "255,190,140", .35], [2.05, 140, "160,190,255", .14]];
    const els = G.map(([k, d, c, a], i) => { const e = document.createElement("div");
      e.style.cssText = `position:absolute;border-radius:50%;transform:translate(-50%,-50%);background:radial-gradient(circle, rgba(${c},${a}) 0%, rgba(${c},${a * (i ? .6 : .25)}) ${i ? 55 : 22}%, rgba(${c},0) 70%)`;
      box.appendChild(e); return e; });
    let t = 0, hid = false, vis = 0, lastH = 0, rc = null;
    addEventListener("resize", () => { rc = null; }); // 화면 크기는 바뀔 때만 다시 읽는다(매 프레임 레이아웃 읽기 없이)
    function occluded(cam, d) {
      const hx = Math.hypot(d.x, d.z) || 1e-4, dx = d.x / hx, dz = d.z / hx, slope = d.y / hx, y0 = cam.position.y;
      for (let s = 2; s <= 400; s += s < 30 ? 3 : 6) {
        const x = cam.position.x + dx * s, z = cam.position.z + dz * s, y = y0 + slope * s;
        if (y > 120) return false;
        const B = K.buildingAt?.(x, z); if (B && (B.top || 0) > y) return true;
        if (K.hAt && K.hAt(x, z) > y) return true;
      }
      return false;
    }
    (K.onRender || K.onFrame)(function (dt) {
      const cam = K.camera; if (!cam) return;
      const W = K.weather || {}, d = u.uSunDir.value;
      let want = (u.uSun?.value || 0) * (1 - (u.uNight?.value || 0)) * (d.y > .02 ? 1 : 0);
      if (!force) want *= Math.max(0, 1 - (u.uCover?.value ?? 0) * 1.6) * (W.kind === "rain" || W.kind === "snow" || W.kind === "storm" || (W.fog || 0) > .5 ? 0 : 1);
      if (K.inside) want = 0;
      let sx = 0, sy = 0, on = false;
      if (want > .02) {
        v.copy(d).multiplyScalar(1000).add(cam.position).project(cam);
        on = v.z < 1 && Math.abs(v.x) < 1.25 && Math.abs(v.y) < 1.25; sx = v.x; sy = v.y;
        if (on && (t -= dt) <= 0) { t = .15; hid = occluded(cam, d); }
      }
      // 화면 가운데에 가까울수록 진하게
      const edge = on ? Math.max(0, 1 - Math.max(Math.abs(sx), Math.abs(sy)) / 1.25) : 0;
      const goal = on && !hid ? want * Math.min(1, edge * 1.8) : 0;
      vis += (goal - vis) * Math.min(1, dt * (goal > vis ? 3 : 6)); state.vis = vis; state.hid = hid;
      if (vis < .01) { if (box.style.display !== "none") box.style.display = "none"; return; }
      const r = rc || (rc = K.renderer.domElement.getBoundingClientRect()), sc = r.height / 600;
      if (box.style.display !== "block") box.style.display = "block";
      box.style.opacity = vis.toFixed(3);
      G.forEach(([k, dm], i) => { const e = els[i], px = sx * (1 - k), py = sy * (1 - k), sz = dm * sc;
        e.style.left = (r.left + (px + 1) / 2 * r.width) + "px"; e.style.top = (r.top + (1 - py) / 2 * r.height) + "px";
        if (lastH !== r.height) { e.style.width = sz + "px"; e.style.height = sz + "px"; } });
      lastH = r.height;
    });
  });
})();
