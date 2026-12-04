/* campus-bigmoon.js: 정월대보름과 추석 밤에 보름달(KRPG.moon)이 떠 있고 바깥이면 알림 한 번. 날짜는 한국천문연구원 음력 표로 셈한 양력 날짜를
   그대로 적어 둔다(2026~2031, 그 뒤엔 날짜를 더 적을 것). 달이 지평선 위(KRPG.moon.alt 5도 넘음)일 때만. 그리기 호출 0, 2초에 한 번 본다.
   끄기: ?bigmoon=off, 시험: ?bigmoon=daeboreum 또는 chuseok 이면 날짜를 보지 않는다. API: KRPG.bigmoon {today("daeboreum", "chuseok", "")} */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), QS = new URLSearchParams(location.search), FORCE = QS.get("bigmoon");
  if (FORCE === "off") return;
  // 양력 [월, 일] (한국 시각)
  const DAYS = { 2026: [[3, 3], [9, 25]], 2027: [[2, 21], [9, 15]], 2028: [[2, 10], [10, 3]], 2029: [[2, 27], [9, 22]], 2030: [[2, 17], [9, 12]], 2031: [[2, 6], [10, 1]] };
  function which() {
    if (FORCE === "daeboreum" || FORCE === "chuseok") return FORCE;
    const k = new Date(Date.now() + 9 * 3600e3), y = k.getUTCFullYear(), m = k.getUTCMonth() + 1, d = k.getUTCDate(), D = DAYS[y]; if (!D) return "";
    return D[0][0] === m && D[0][1] === d ? "daeboreum" : D[1][0] === m && D[1][1] === d ? "chuseok" : "";
  }
  const state = K.bigmoon = { today: which() };
  K.onBuilt(function () {
    let t = 0;
    K.onFrame(function (dt) {
      if ((t += dt) < 2) return; t = 0; state.today = which();
      if (!state.today || K.inside || (K.moon?.alt ?? -90) < 5) return;
      const u = K.skyDome?.material?.uniforms; if (u && (u.uNight?.value || 0) < .5) return;
      const key = (window.SCHOOL?.id || "campus") + ".bigmoon", day = state.today + new Date().toDateString(); let last = ""; try { last = localStorage.getItem(key) || ""; } catch (e) {}
      if (last === day) return; try { localStorage.setItem(key, day); } catch (e) {}
      K.toast?.(state.today === "daeboreum"
        ? L("🌕 오늘은 정월대보름. 한 해 첫 보름달에 소원 하나 빌어 봐요", "🌕 Tonight is Jeongwol Daeboreum, the first full moon of the lunar year. Make a wish")
        : L("🌕 오늘은 추석. 한가위 보름달이 떴어요", "🌕 Tonight is Chuseok. The harvest full moon is up"), true);
      K.emit?.("bigmoon", { kind: state.today });
    });
  });
})();
