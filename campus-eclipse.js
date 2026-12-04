/* campus-eclipse.js: 실제 월식 날에 하늘의 달이 가려진다. 부분식이면 어두워지고, 개기식이면 붉은 달(블러드문).
   날짜와 시각은 NASA GSFC 월식 표(F. Espenak, eclipse.gsfc.nasa.gov/LEdecade/LEdecade2021.html), 최대식 시각(TD, UT와 1분쯤 차이)과 부분식, 개기식 길이.
   반영식(penumbral)은 눈으로 거의 안 보여 뺐다. 한국에서 보이는 월식은 사흘 전부터 하루 한 번 미리 알리고, 시작하면 한 번 알린다.
   값은 1초에 한 번 셈. 셰이더 uEcl(campus-sky.js). 시험: ?eclipse=on(개기식 모습), ?eclipse=off. API: KRPG.eclipse {e, next} */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), QS = new URLSearchParams(location.search), MODE = QS.get("eclipse");
  if (MODE === "off") return;
  // [UT 최대식, 부분식 분, 개기식 분, 본그림자 식분, 한국에서 보임]
  const U = (y, mo, d, h, mi) => Date.UTC(y, mo - 1, d, h, mi);
  const E = [[U(2026, 3, 3, 11, 34), 207, 58, 1.151, 1], [U(2026, 8, 28, 4, 14), 198, 0, .93, 0], [U(2028, 1, 12, 4, 14), 56, 0, .066, 0],
    [U(2028, 7, 6, 18, 21), 141, 0, .389, 1], [U(2028, 12, 31, 16, 53), 209, 71, 1.246, 1], [U(2029, 6, 26, 3, 23), 220, 102, 1.844, 0],
    [U(2029, 12, 20, 22, 43), 213, 54, 1.117, 1], [U(2030, 6, 15, 18, 34), 144, 0, .502, 1]];
  const api = K.eclipse = { e: 0, next: null };
  const kst = t => { const d = new Date(t + 9 * 36e5); return { m: d.getUTCMonth() + 1, d: d.getUTCDate(), h: d.getUTCHours(), mi: d.getUTCMinutes() }; };
  function at(now) {
    for (const [t0, P, T, mag] of E) {
      const dm = Math.abs(now - t0) / 6e4; if (dm > P / 2) continue;
      if (dm <= T / 2) return 1;
      const f = 1 - (dm - T / 2) / (P / 2 - T / 2); return Math.min(.92, Math.min(1, mag) * f);
    }
    return 0;
  }
  const once = (k) => { const key = (window.SCHOOL?.id || "campus") + ".ecl." + k; try { if (localStorage.getItem(key)) return false; localStorage.setItem(key, "1"); } catch (e) {} return true; };
  K.onBuilt(function () {
    const u = K.skyDome?.material?.uniforms; if (!u || !u.uEcl) return;
    let acc = 1, was = 0;
    K.onFrame(function (dt) {
      if ((acc += dt) < 1) return; acc = 0;
      const now = Date.now();
      const e = MODE === "on" ? 1 : at(now); api.e = e; u.uEcl.value = e;
      const nx = E.find(x => x[4] && x[0] + x[1] * 3e4 > now); api.next = nx ? { t: nx[0], total: nx[2] > 0, inDays: Math.floor((nx[0] - now) / 864e5) } : null;
      if (nx) { // 사흘 전부터 미리 알림(하루 한 번)
        const days = (nx[0] - now) / 864e5, k = kst(nx[0]);
        if (days > 0 && days < 3 && once("pre" + nx[0] + new Date().toDateString())) K.toast?.(nx[2] ? L(`🌕 ${k.m}월 ${k.d}일 ${k.h}시 ${k.mi}분쯤 개기월식이에요. 붉은 달을 볼 수 있어요`, `🌕 Total lunar eclipse around ${k.h}:${String(k.mi).padStart(2, "0")} KST on ${k.m}/${k.d}. Watch for a red moon`)
          : L(`🌖 ${k.m}월 ${k.d}일 ${k.h}시 ${k.mi}분쯤 부분월식이에요. 달 한쪽이 가려져요`, `🌖 Partial lunar eclipse around ${k.h}:${String(k.mi).padStart(2, "0")} KST on ${k.m}/${k.d}. Part of the moon goes dark`), true);
      }
      if (e > .05 && !was && MODE !== "on" && (K.moon?.alt ?? -1) > 0) {
        const cur = E.find(x => Math.abs(now - x[0]) < x[1] * 3e4);
        if (cur && once("on" + cur[0])) K.toast?.(L("🌘 월식이 시작됐어요. 달을 올려다봐요", "🌘 The lunar eclipse has begun. Look up at the moon"), true);
        was = 1; K.emit?.("eclipse", { e });
      }
      if (e === 1 && (K.moon?.alt ?? -1) > 0) K.skylog?.note?.("eclipse");
    });
  });
})();
