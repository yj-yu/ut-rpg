/* campus-food.js: 학식 버프. 식당, 학생회관, 카페 이름이나 kind=food 건물 카드에 "밥 먹기" 버튼을 단다.
   먹으면 체력이 다 차고 잠깐 빨리 걷는다(K.speedMul). 메뉴는 게임 날짜마다 바뀌고, 하루 세 끼까지. */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".food";
  const FOOD_RX = /식당|학생회관|복지관|카페|매점|편의점|푸드|라운지|학관|cafeteria|cafe|dining|food/i;
  const MENU = [
    ["제육볶음 정식", "Spicy pork set", "💪", 1.18, 150], ["돈까스", "Pork cutlet", "🍖", 1.15, 120],
    ["김치찌개", "Kimchi stew", "🍲", 1.12, 180], ["비빔밥", "Bibimbap", "🥗", 1.14, 160],
    ["카레라이스", "Curry rice", "🍛", 1.13, 140], ["라면과 김밥", "Ramen and gimbap", "🍜", 1.2, 90],
    ["아메리카노", "Americano", "☕", 1.25, 70], ["치킨마요덮밥", "Chicken mayo rice bowl", "🍗", 1.16, 130],
    ["떡볶이", "Tteokbokki", "🌶️", 1.17, 110], ["순두부찌개", "Soft tofu stew", "🥘", 1.12, 200]
  ];
  // 학교별 지역 메뉴(학교 데이터): SCHOOL.menu = [[한국어, English, 아이콘, 속도 배수, 초], ...]
  if (Array.isArray(window.SCHOOL.menu)) MENU.push(...window.SCHOOL.menu.filter(m => Array.isArray(m) && m.length >= 5));
  let st = { day: -1, meals: 0, eaten: {} }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let buff = 0, mul = 1;
  const day = () => K.clock ? K.clock.day : Math.floor(Date.now() / 864e5);
  const isFood = B => B.b.k === "food" || FOOD_RX.test(B.b.n || "") || FOOD_RX.test(B.b.en || "");
  function todays(B) {
    const seed = (day() * 31 + [...(B.b.n || "x")].reduce((a, c) => a + c.charCodeAt(0), 0)) % MENU.length;
    return [MENU[seed], MENU[(seed + 3) % MENU.length]];
  }
  function eat(m, btn) {
    if (st.day !== day()) { st.day = day(); st.meals = 0; }
    if (st.meals >= 3) { K.toast(L("오늘은 세 끼 다 먹었다. 내일 다시!", "Three meals today already. Come back tomorrow!")); return; }
    st.meals++; st.eaten[m[0]] = (st.eaten[m[0]] || 0) + 1; save();
    buff = m[4]; mul = m[3]; K.speedMul = mul;
    if (K.combat && K.combat.applyHealth) K.combat.applyHealth(K.combat.maxHp);
    K.toast(L(`${m[2]} ${m[0]} 든든하다! ${Math.round(buff)}초 동안 이동 속도 +${Math.round((mul - 1) * 100)}%`, `${m[2]} ${m[1]} hits the spot! +${Math.round((mul - 1) * 100)}% speed for ${Math.round(buff)}s`), true);
    K.rpg.addXP(st.eaten[m[0]] === 1 ? 15 : 3, L("학식", "Cafeteria"));
    K.emit("meal", { menu: m[0] });
    if (btn) btn.disabled = true;
  }
  K.campusFood = { get buff() { return buff; }, get meals() { return st.meals; }, get eatenKinds() { return Object.keys(st.eaten).length; }, isFood };
  K.on("card", ({ B, row }) => {
    if (!row || !B || !isFood(B)) return;
    const box = document.createElement("div"); box.className = "fact";
    box.textContent = L("🍱 오늘의 메뉴", "🍱 Today's menu");
    for (const m of todays(B)) {
      const b = document.createElement("button"); b.type = "button";
      b.textContent = `${m[2]} ${L(m[0], m[1])}`; b.title = L("밥 먹기", "Eat"); b.onclick = () => eat(m, b);
      row.prepend(b);
    }
    row.before(box);
  });
  K.onFrame((dt, end) => {
    if (buff <= 0) return;
    buff -= dt;
    if (buff <= 0) { buff = 0; K.speedMul = 1; if (end) K.toast(L("배가 꺼졌다. 다음 끼니를 노려 보자.", "The meal wore off. Time to plan the next one.")); }
  });
})();
