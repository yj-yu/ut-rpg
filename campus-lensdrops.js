/* campus-lensdrops.js: 비 오는 바깥에서는 화면(카메라 렌즈)에 빗방울이 맺힌다. 맺혀 있다가 몇 개는 주르륵 흘러내리고 사라진다.
   위를 올려다볼수록(카메라가 낮을수록) 많이 맺히고, 건물 안이나 비가 그치면 새로 맺히지 않는다. 빠르게 달리거나 차로 달리면 옆으로 날린다.
   HTML 방울 몇 개(휴대폰 8, 그 밖 14)를 돌려 쓰고 움직임은 CSS 전환에 맡긴다(매 프레임 할 일 없음, 그리기 호출 0).
   끄기: ?lensdrops=off, 시험: ?lensdrops=on 이면 날씨를 보지 않는다. API: KRPG.lensdrops {n(지금 맺힌 수), made} */
(function () {
  "use strict";
  const K = window.KRPG, QS = new URLSearchParams(location.search), force = QS.get("lensdrops") === "on";
  if (QS.get("lensdrops") === "off") return;
  const state = K.lensdrops = { n: 0, made: 0 };
  K.onBuilt(function () {
    const MAX = K.tier === "low" ? 8 : 14, box = document.createElement("div");
    box.style.cssText = "position:fixed;inset:0;z-index:2;pointer-events:none;overflow:hidden";
    document.body.appendChild(box);
    const pool = [];
    for (let i = 0; i < MAX; i++) { const e = document.createElement("div"); e.style.cssText = "position:absolute;border-radius:50% 50% 48% 52%;opacity:0;will-change:transform,opacity;" +
      "background:radial-gradient(circle at 38% 34%, rgba(255,255,255,.85) 0 10%, rgba(255,255,255,0) 20%), radial-gradient(circle at 50% 58%, rgba(210,228,245,.12) 0 48%, rgba(240,248,255,.5) 64%, rgba(15,25,40,.38) 76%, rgba(0,0,0,0) 80%)";
      e.busy = false; box.appendChild(e); pool.push(e); }
    let acc = 0, px = 0, pz = 0, last = performance.now();
    function drop(side) {
      const e = pool.find(p => !p.busy); if (!e) return; e.busy = true; state.n++; state.made++;
      const w = innerWidth, h = innerHeight, sz = (10 + Math.random() * 16) * Math.max(.8, Math.min(1.4, h / 700)), x = Math.random() * w, y = Math.random() * h * .85;
      Object.assign(e.style, { width: sz + "px", height: sz * (1.05 + Math.random() * .15) + "px", left: x + "px", top: y + "px", transition: "opacity .15s, transform .15s", transform: "scale(.4)", opacity: "0" });
      requestAnimationFrame(() => { e.style.opacity = ".9"; e.style.transform = "scale(1)"; });
      const stay = 900 + Math.random() * 2400, slide = Math.random() < .45 || side;
      setTimeout(() => {
        if (slide) { const dy = 60 + Math.random() * 160, dx = side ? side * (90 + Math.random() * 120) : (Math.random() - .5) * 14, tt = side ? .5 : 1.2 + Math.random();
          e.style.transition = `transform ${tt}s ease-in, opacity ${tt}s ease-in`; e.style.transform = `translate(${dx}px,${dy}px) scale(.75,1.25)`; e.style.opacity = "0"; setTimeout(done, tt * 1000 + 50); }
        else { e.style.transition = "opacity 1.2s"; e.style.opacity = "0"; setTimeout(done, 1250); }
      }, side ? 200 + Math.random() * 300 : stay);
      function done() { e.busy = false; state.n--; }
    }
    K.onFrame(function (dt) {
      const now = performance.now(), wd = Math.min(.25, (now - last) / 1000); last = now; // 실제 시간(프레임이 느려도 같은 빈도)
      const W = K.weather || {}, rain = force || (W.kind === "rain" && !K.inside);
      if (!rain) return;
      // 렌즈가 비를 맞는 정도: 카메라가 낮아 위를 볼수록 많이
      const pitch = K.player?.cam?.pitch ?? .4, look = .35 + .65 * Math.max(0, 1 - pitch / 1.1);
      let sp = 0; const P = K.player?.pos; if (P && dt > 0) { sp = Math.hypot(P.x - px, P.z - pz) / dt; px = P.x; pz = P.z; }
      acc += wd * (force ? 4 : 2.2) * look;
      while (acc >= 1) { acc -= 1; drop(sp > 9 ? (Math.random() < .5 ? -1 : 1) : 0); }
    });
  });
})();
