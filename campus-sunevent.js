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
    K.onFrame(function (dt, end, wallDt) {
      if ((t += wallDt || dt) < 1) return; t = 0; // 실제 시간으로 1초마다
      const st = K.clock?.sun, h = K.clock?.hour; if (!st || h == null) return;
      const p = prev; prev = h; if (p == null || h < p || h - p > .5) return; // 시계를 건너뛰거나 날이 바뀌면 다음부터
      let kind = ""; if (p < st.rise && h >= st.rise) kind = "rise"; else if (p < st.set && h >= st.set) kind = "set";
      if (!kind || K.inside) return;
      const key = (window.SCHOOL?.id || "campus") + ".sunevent", day = kind + new Date().toDateString(); let last = ""; try { last = localStorage.getItem(key + kind) || ""; } catch (e) {}
      if (last === day) return; try { localStorage.setItem(key + kind, day); } catch (e) {}
      const W = K.weather || {}, dull = ["rain", "snow", "fog", "cloudy"].includes(W.kind), tm = hm(kind === "rise" ? st.rise : st.set);
      state.last = kind;
      const nd = new Date(), first = kind === "rise" && nd.getMonth() === 0 && nd.getDate() === 1; // 1월 1일 첫 해돋이
      if (first) K.toast?.(dull ? L(`🌥️ 새해 첫 해가 구름 뒤에서 떠요(${tm}). 올해도 잘 부탁해요`, `🌥️ The first sunrise of the year is behind the clouds (${tm}). Here's to a good year`) : L(`🌅 새해 첫 해가 떠요(${tm}). 소원 하나 빌어 볼까요?`, `🌅 The first sunrise of the new year (${tm}). Make a wish?`), true); else
      K.toast?.(kind === "rise"
        ? (dull ? L(`🌥️ 구름 뒤로 해가 떠요(오늘 해돋이 ${tm})`, `🌥️ The sun is rising behind the clouds (sunrise today ${tm})`) : L(`🌅 해가 떠요(오늘 해돋이 ${tm})`, `🌅 The sun is coming up (sunrise today ${tm})`))
        : (dull ? L(`🌥️ 구름 뒤로 해가 져요(오늘 해넘이 ${tm})`, `🌥️ The sun is setting behind the clouds (sunset today ${tm})`) : L(`🌇 해가 져요(오늘 해넘이 ${tm})`, `🌇 The sun is going down (sunset today ${tm})`)));
      // 맑은 해넘이엔 오늘 밤 달을 알려 준다(KRPG.moon.phase, 0 새달 .5 보름)
      const ph = K.moon?.phase; if (kind === "set" && !dull && ph != null) setTimeout(() => K.toast?.(
        ph < .03 || ph > .97 ? L("🌑 오늘 밤은 달이 없어 별 보기 좋아요", "🌑 No moon tonight. Great for stargazing")
        : ph < .22 ? L("🌒 초승달이 서쪽 하늘에 떠 있다가 일찍 져요", "🌒 A thin crescent hangs in the west and sets early")
        : ph < .28 ? L("🌓 상현달이 남쪽 하늘에 있다가 자정쯤 져요", "🌓 A first quarter moon sits in the south and sets around midnight")
        : ph < .47 ? L("🌔 차오르는 달이 밤 늦게까지 밝아요", "🌔 A waxing moon stays bright well into the night")
        : ph < .53 ? L("🌕 보름달이 해와 엇갈려 동쪽에서 떠올라요", "🌕 The full moon rises in the east as the sun goes down")
        : ph < .72 ? L("🌖 기우는 달이 밤 늦게 떠올라요", "🌖 A waning moon rises late in the evening")
        : ph < .78 ? L("🌗 하현달은 자정쯤 떠서 새벽 남쪽 하늘에", "🌗 The last quarter moon rises around midnight and rides south by dawn")
        : L("🌘 그믐달은 새벽 동쪽 하늘에 잠깐 보여요", "🌘 A thin waning crescent shows briefly in the east before dawn")), 3500);
      K.emit?.("sunevent", { kind });
    });
  });
})();
