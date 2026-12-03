/* campus-vending.js: 건물 입구 옆 자판기(campus-street.js가 세운 K.streetVend)에서 음료를 뽑는다.
   자판기 앞 2.5m 안에서 E. 코인 1~2개로 음료 여섯 가지(빨리 걷기, 체력, XP). 가끔 한 캔이 더 굴러 나온다.
   하루 여덟 캔까지, 여섯 가지를 다 마셔 보면 업적(campus-achieve.js vend6). 자판기가 하나도 없으면 아무것도 하지 않는다.
   저장 "<학교id>.vending" {day, n, tried:{id:개수}, total} . API: K.vending {open(), buy(id), near(), DRINKS, state} . 이벤트 K.emit("vend", {id, lucky}), 창을 열 때 K.emit("vendcard", {card, row}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".vending", MAX = 8;
  // [id, 아이콘, 값, 이름, 영어, 효과 설명, 영어 설명]
  const DRINKS = [
    ["coffee", "☕", 1, "캔커피", "Canned coffee", "90초 동안 +20% 빨리", "+20% speed for 90s"],
    ["ion", "🧃", 2, "이온음료", "Sports drink", "체력 가득, 60초 +10% 빨리", "Full HP and +10% speed for 60s"],
    ["banana", "🍌", 1, "바나나우유", "Banana milk", "XP +15", "+15 XP"],
    ["choco", "🍫", 1, "핫초코", "Hot chocolate", "눈 오는 날엔 XP +30", "+30 XP on snowy days"],
    ["soda", "🫧", 1, "탄산수", "Sparkling water", "30초 동안 +30% 빨리", "+30% speed for 30s"],
    ["tea", "🍵", 1, "보리차", "Barley tea", "체력 절반 회복, XP +5", "Heal half your HP, +5 XP"]
  ];
  let st = { day: "", n: 0, tried: {}, total: 0 }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  const today = () => new Date().toDateString();
  const wallet = () => (K.gacha ? K.gacha.wallet() : 0);
  let buff = 0, mul = 1, lastHint = -1, tick = 0;
  function near() {
    const V = K.streetVend; if (!V || !V.length) return null; const P = K.player.pos;
    let best = null, bd = 2.6; V.forEach((v, i) => { const d = Math.hypot(v.x + v.nx * .8 - P.x, v.z + v.nz * .8 - P.z); if (d < bd) { bd = d; best = i; } });
    return best;
  }
  function speed(m, s) { buff = s; mul = m; K.speedMul = Math.max(K.speedMul || 1, m); }
  function heal(f) { if (K.combat && K.combat.applyHealth) K.combat.applyHealth(Math.min(K.combat.maxHp, (K.combat.hp || 0) + K.combat.maxHp * f)); }
  function effect(id) {
    if (id === "coffee") speed(1.2, 90);
    else if (id === "ion") { heal(1); speed(1.1, 60); }
    else if (id === "banana") K.rpg.addXP(15, L("바나나우유", "Banana milk"));
    else if (id === "choco") K.rpg.addXP(K.weather && K.weather.snow > .3 ? 30 : 8, L("핫초코", "Hot chocolate"));
    else if (id === "soda") speed(1.3, 30);
    else if (id === "tea") { heal(.5); K.rpg.addXP(5, L("보리차", "Barley tea")); }
  }
  function buy(id) {
    const d = DRINKS.find(x => x[0] === id); if (!d) return null;
    if (st.day !== today()) { st.day = today(); st.n = 0; }
    if (st.n >= MAX) { K.toast(L("🥤 오늘은 여덟 캔이나 마셨다. 내일 또!", "🥤 Eight cans today already. See you tomorrow!")); return null; }
    if (wallet() < d[2]) { K.toast(L(`🪙 코인이 모자라다 (${wallet()}/${d[2]})`, `🪙 Not enough coins (${wallet()}/${d[2]})`)); return null; }
    if (K.gacha) K.gacha.give(-d[2]);
    st.n++; st.total++; const first = !st.tried[id]; st.tried[id] = (st.tried[id] || 0) + 1;
    const lucky = !navigator.webdriver && Math.random() < .07; save();
    effect(id); if (first) K.rpg.addXP(10, L("처음 마신 음료", "First taste"));
    if (lucky) K.rpg.addXP(10, L("한 캔 더", "Bonus can"));
    K.toast(L(`${d[1]} ${d[3]} 덜컹! ${d[5]}${lucky ? ". 어? 한 캔이 더 굴러 나왔다! +10 XP" : ""}`, `${d[1]} Clunk! ${d[4]}: ${d[6]}${lucky ? ". Wait, a second can rolled out! +10 XP" : ""}`), true);
    K.audio?.tune([[330, 0, .06], [262, 90, .1], ...(lucky ? [[659, 260, .08], [880, 360, .2]] : [])]);
    K.emit("vend", { id, lucky });
    return d;
  }
  function open() {
    const card = document.getElementById("card"); if (!card) return;
    if (st.day !== today()) { st.day = today(); st.n = 0; save(); }
    const n = Object.keys(st.tried).length;
    card.innerHTML = `<h2>🥤 ${L("자판기", "Vending machine")}</h2><div class="fact">${L(`가진 코인 ${wallet()}개. 오늘 ${st.n}/${MAX}캔. 마셔 본 음료 ${n}/${DRINKS.length}`, `You have ${wallet()} coins. ${st.n}/${MAX} cans today. Tried ${n}/${DRINKS.length} drinks`)}</div><div class="vd-grid"></div><div class="row"></div>`;
    const grid = card.querySelector(".vd-grid");
    DRINKS.forEach(d => {
      const b = document.createElement("button"); b.type = "button"; b.className = "vd" + (st.tried[d[0]] ? "" : " new");
      b.innerHTML = `<span class="vd-i"></span><b></b><small></small><em></em>`;
      b.querySelector(".vd-i").textContent = d[1]; b.querySelector("b").textContent = L(d[3], d[4]); b.querySelector("small").textContent = L(d[5], d[6]); b.querySelector("em").textContent = "🪙" + d[2];
      b.disabled = wallet() < d[2] || st.n >= MAX; b.onclick = () => { buy(d[0]); open(); }; grid.append(b);
    });
    K.emit("vendcard", { card, row: card.querySelector(".row") }); // 다른 모듈이 자판기 창에 줄을 붙인다(campus-plogging.js 분리수거)
    const c = document.createElement("button"); c.type = "button"; c.id = "c-close"; c.textContent = L("닫기", "Close"); c.onclick = () => K.closeCard(); card.querySelector(".row").append(c);
    card.hidden = false;
  }
  K.onBuilt(() => {
    const css = document.createElement("style");
    css.textContent = ".vd-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:6px;margin:8px 0}#hud #card .vd{display:grid;grid-template-columns:30px 1fr auto;grid-template-rows:auto auto;align-items:center;text-align:left;gap:0 6px;padding:7px 8px;min-height:0;background:#24313f;border:1px solid #3e5368;color:#e8eef5;box-shadow:none}#hud #card .vd.new{border-color:#ffd447}#hud #card .vd .vd-i{grid-row:1/3;font-size:22px}#hud #card .vd small{grid-column:2/4;opacity:.8;font-size:11px}#hud #card .vd em{font-style:normal;font-size:12px}#hud #card .vd:disabled{opacity:.5}";
    document.head.append(css);
    (K.helpLines = K.helpLines || []).push(L("🥤 건물 입구 옆 자판기 앞에서 E: 코인으로 음료를 뽑으면 잠깐 빨라지거나 체력이 찬다.", "🥤 Press E at a vending machine by a building entrance: spend coins on drinks for speed, HP or XP."));
  });
  K.on("act", () => { if (!(K.vehicles && K.vehicles.active) && near() != null) open(); });
  K.onFrame(dt => {
    if (buff > 0 && (buff -= dt) <= 0) { buff = 0; if (Math.abs((K.speedMul || 1) - mul) < 1e-6) K.speedMul = 1; }
    if ((tick += dt) < .5) return; tick = 0;
    const i = near(); if (i != null && i !== lastHint && !(K.vehicles && K.vehicles.active)) K.toast(L("🥤 자판기다. E를 눌러 음료 뽑기", "🥤 A vending machine. Press E for a drink"));
    lastHint = i == null ? -1 : i;
  });
  K.vending = { open, buy, near, DRINKS, get state() { return st; }, get buff() { return buff; } };
})();
