/* campus-sunevent.js: 게임 시계가 오늘 해 뜨는 시각, 해 지는 시각(KRPG.clock.sun, 실제 날짜와 위도로 셈)을 지날 때 바깥에 있으면 알림 한 번.
   "🌅 해가 떠요(오늘 해돋이 7:21)", "🌇 해가 져요(오늘 해넘이 17:12)". 하루에 각각 한 번. 흐리거나 비, 눈이면 "구름 뒤로"라고 바꿔 말한다.
   1초에 한 번 시각만 본다(그리기 호출 0). 끄기: ?sunevent=off. API: KRPG.sunevent {last} */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), QS = new URLSearchParams(location.search);
  if (QS.get("sunevent") === "off") return;
  const state = K.sunevent = { last: "" };
  const hm = h => { const m = Math.round(((h % 24) + 24) % 24 * 60); return (m / 60 | 0) + ":" + String(m % 60).padStart(2, "0"); };
  K.onBuilt(function () {
    let t = 0, prev = null;
    K.onFrame(function (dt) {
      if ((t += dt) < 1) return; t = 0;
      const st = K.clock?.sun, h = K.clock?.hour; if (!st || h == null) return;
      const p = prev; prev = h; if (p == null || h < p || h - p > .5) return; // 시계를 건너뛰거나 날이 바뀌면 다음부터
      let kind = ""; if (p < st.rise && h >= st.rise) kind = "rise"; else if (p < st.set && h >= st.set) kind = "set";
      if (!kind || K.inside) return;
      const key = (window.SCHOOL?.id || "campus") + ".sunevent", day = kind + new Date().toDateString(); let last = ""; try { last = localStorage.getItem(key + kind) || ""; } catch (e) {}
      if (last === day) return; try { localStorage.setItem(key + kind, day); } catch (e) {}
      const W = K.weather || {}, dull = ["rain", "snow", "fog", "cloudy"].includes(W.kind), tm = hm(kind === "rise" ? st.rise : st.set);
      state.last = kind;
      K.toast?.(kind === "rise"
        ? (dull ? L(`🌥️ 구름 뒤로 해가 떠요(오늘 해돋이 ${tm})`, `🌥️ The sun is rising behind the clouds (sunrise today ${tm})`) : L(`🌅 해가 떠요(오늘 해돋이 ${tm})`, `🌅 The sun is coming up (sunrise today ${tm})`))
        : (dull ? L(`🌥️ 구름 뒤로 해가 져요(오늘 해넘이 ${tm})`, `🌥️ The sun is setting behind the clouds (sunset today ${tm})`) : L(`🌇 해가 져요(오늘 해넘이 ${tm})`, `🌇 The sun is going down (sunset today ${tm})`)));
      K.emit?.("sunevent", { kind });
    });
  });
})();
