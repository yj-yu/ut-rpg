/* campus-solarterm.js: 24절기. 실제 날짜(한국 시각)의 해 황경이 15도 눈금을 넘는 날이 절기다. 그날 처음 들어오면 알림 한 번,
   날씨 줄(시계 아래) 옆에 "오늘 동지"처럼 적는다. 다음 절기와 남은 날도 KRPG.solarTerm에 둔다.
   해 황경은 낮은 정밀도 식(하루 안팎 오차)이라 경계 날은 하루 어긋날 수 있다. 끄기: ?solarterm=off.
   API: KRPG.solarTerm {today, next, inDays} (각 {ko, en, deg}). 다가오는 유성우 극대(3~10일 뒤)도 하루 한 번 알린다 */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), QS = new URLSearchParams(location.search);
  if (QS.get("solarterm") === "off") return;
  // 황경 0도(춘분)부터 15도마다: [한국어, 영어, 한 줄]
  const TERMS = [
    ["춘분", "Vernal Equinox", ["낮과 밤 길이가 거의 같은 날", "Day and night are nearly equal"]], ["청명", "Clear and Bright", ["하늘이 맑아지고 나무 심기 좋은 때", "Skies clear up, a good time to plant trees"]],
    ["곡우", "Grain Rain", ["봄비가 곡식을 깨우는 때", "Spring rain wakes the grain"]], ["입하", "Start of Summer", ["여름이 시작된다", "Summer begins"]],
    ["소만", "Grain Buds", ["햇볕이 풍부해 만물이 자라 차오른다", "Plenty of sun, everything grows full"]], ["망종", "Grain in Ear", ["보리 거두고 모내기하는 때", "Barley harvest and rice planting"]],
    ["하지", "Summer Solstice", ["낮이 가장 긴 날", "The longest day of the year"]], ["소서", "Minor Heat", ["더위가 시작된다", "The heat begins"]],
    ["대서", "Major Heat", ["더위가 가장 심한 때", "The hottest stretch of the year"]], ["입추", "Start of Autumn", ["가을이 시작된다", "Autumn begins"]],
    ["처서", "End of Heat", ["더위가 물러간다", "The heat retreats"]], ["백로", "White Dew", ["풀잎에 흰 이슬이 맺힌다", "White dew forms on the grass"]],
    ["추분", "Autumnal Equinox", ["밤과 낮 길이가 거의 같은 날", "Night and day are nearly equal"]], ["한로", "Cold Dew", ["찬 이슬이 맺힌다", "Cold dew forms"]],
    ["상강", "Frost's Descent", ["첫서리가 내린다", "The first frost falls"]], ["입동", "Start of Winter", ["겨울이 시작된다, 김장철", "Winter begins, time for kimjang"]],
    ["소설", "Minor Snow", ["첫눈이 내릴 무렵", "Around the first snow"]], ["대설", "Major Snow", ["눈이 많이 내린다는 때", "The season of heavy snow"]],
    ["동지", "Winter Solstice", ["밤이 가장 긴 날, 팥죽 먹는 날", "The longest night, a day for red bean porridge"]], ["소한", "Minor Cold", ["추위가 매서워진다", "The cold turns bitter"]],
    ["대한", "Major Cold", ["큰 추위, 겨울의 끝자락", "Great cold, the tail end of winter"]], ["입춘", "Start of Spring", ["봄이 시작된다, 입춘대길", "Spring begins, good fortune for the new spring"]],
    ["우수", "Rain Water", ["눈이 녹아 비가 된다", "Snow melts into rain"]], ["경칩", "Awakening of Insects", ["겨울잠 자던 개구리가 깨어난다", "Hibernating frogs wake up"]]
  ];
  // 날짜(한국 시각 정오)의 해 황경(도)
  function lam(y, m, d) {
    const n = (Date.UTC(y, m, d, 3) - Date.UTC(2000, 0, 1, 12)) / 864e5, R = Math.PI / 180;
    const Lm = 280.46 + .9856474 * n, g = (357.528 + .9856003 * n) * R;
    return (((Lm + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) % 360) + 360) % 360;
  }
  const term = i => ({ ko: TERMS[i][0], en: TERMS[i][1], note: TERMS[i][2], deg: i * 15 });
  function compute() {
    const k = new Date(Date.now() + 9 * 3600e3), y = k.getUTCFullYear(), m = k.getUTCMonth(), d = k.getUTCDate();
    const a = lam(y, m, d - 1), b = lam(y, m, d), ia = Math.floor(a / 15), ib = Math.floor(b / 15);
    const today = ia !== ib ? term(ib % 24) : null;
    let next = null, inDays = 0; for (let j = 1; j <= 20; j++) { const c = lam(y, m, d + j); if (Math.floor(c / 15) !== ib) { next = term(Math.floor(c / 15) % 24); inDays = j; break; } }
    return { today, next, inDays };
  }
  const api = K.solarTerm = compute();
  K.onBuilt(function () {
    const tell = () => {
      const t = api.today; if (!t) return;
      const key = (window.SCHOOL?.id || "campus") + ".solarterm", day = new Date().toDateString();
      let last = ""; try { last = localStorage.getItem(key) || ""; } catch (e) {}
      if (last !== day) { try { localStorage.setItem(key, day); } catch (e) {} K.toast?.(L(`🗓️ 오늘은 ${t.ko}. ${t.note[0]}`, `🗓️ Today is ${t.en} (${t.ko}). ${t.note[1]}`)); }
      const p = document.getElementById("gk-time"); if (p && !document.getElementById("gk-term")) {
        const s = document.createElement("div"); s.id = "gk-term"; s.style.cssText = "margin-top:2px;color:#ffe7a8;font-size:11px"; s.textContent = L(`오늘 ${t.ko}`, `Today: ${t.en}`); p.appendChild(s); }
    };
    setTimeout(tell, 4000);
    // 다가오는 유성우 극대(campus-sky.js KRPG.meteors.next): 하루 한 번 알림
    setTimeout(() => { const n = K.meteors?.next; if (!n) return; const key = (window.SCHOOL?.id || "campus") + ".shower-next", day = n.en + new Date().toDateString(); let last = ""; try { last = localStorage.getItem(key) || ""; } catch (e) {}
      if (last !== day) { try { localStorage.setItem(key, day); } catch (e) {} K.toast?.(L(`🌠 ${n.inDays}일 뒤 ${n.ko} 유성우가 가장 많이 떨어져요. 맑은 밤 하늘을 봐요`, `🌠 The ${n.en} meteor shower peaks in ${n.inDays} days. Look up on a clear night`)); } }, 9000);
  });
})();
