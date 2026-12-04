/* campus-memory.js: 학식 짝맞추기. 4x4 카드 16장(학식, 간식 그림 8쌍)을 뒤집어 같은 그림 두 장을 찾는 기억력 놀이.
   두 장이 다르면 잠깐 보였다가 다시 덮인다. 다 맞추면 뒤집은 횟수와 시간을 보여 주고, 하루 첫 완성은 XP(적게 뒤집을수록 더),
   최고 기록(가장 적은 뒤집기)을 넘으면 코인 1개. 놀거리 미니게임 탭. 화면은 #card 안 DOM 버튼뿐이라 3D 그리기 호출은 없다.
   단계: 쉬움 4x4(8쌍, 시작할 때 1.5초 미리 보기), 보통 5x4(10쌍), 어려움 6x4(12쌍). 연속으로 맞히면 🔥 연속 표시. 기록장 메달은 쉬움 기록(best).
   저장 "<학교id>.memory" {best, bestBy:{단계:뒤집기}, day, plays} . API: K.memory {start(seed | {seed, lv, peek}), flip(i), game, state} . 이벤트 K.emit("memory", {moves, lv}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".memory";
  const FOOD = [["🍚", "백반", "Rice set"], ["🍜", "라면", "Ramen"], ["🍛", "카레", "Curry"], ["🍙", "삼각김밥", "Rice ball"], ["🥟", "만두", "Dumplings"], ["🍗", "치킨", "Chicken"], ["🥤", "음료", "Drink"], ["🍞", "토스트", "Toast"], ["🍩", "도넛", "Donut"], ["🧋", "버블티", "Bubble tea"], ["🍱", "도시락", "Lunch box"], ["🥗", "샐러드", "Salad"], ["🍕", "피자", "Pizza"], ["🍔", "버거", "Burger"], ["🥞", "팬케이크", "Pancakes"], ["🍢", "어묵", "Fish cake"], ["🍦", "아이스크림", "Ice cream"]];
  const LV = [[4, 8], [5, 10], [6, 12]];
  let st = { best: 0, bestBy: {}, day: "", plays: 0 }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let G = null, css = false;
  function rng(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  let peekT = 0;
  function start(o) {
    if (o == null || typeof o !== "object") o = { seed: o }; clearTimeout(peekT);
    const lv = o.lv == null ? (K.funlv ? K.funlv.get("memory", G ? G.lv : 0) : G ? G.lv : 0) : o.lv, [cols, pairs] = LV[lv] || LV[0], seed = o.seed;
    const r = rng(seed == null ? (Date.now() & 0xffffff) : seed), pool = FOOD.slice();
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    const deck = []; pool.slice(0, pairs).forEach((f, k) => deck.push(k, k));
    for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
    G = { lv, cols, pairs, food: pool.slice(0, pairs), deck, up: [], done: new Set(), moves: 0, t0: performance.now(), lock: false, over: false, streak: 0, top: 0, peek: false };
    const peek = o.peek != null ? o.peek : lv === 0 && seed == null;
    if (peek) { G.peek = G.lock = true; peekT = setTimeout(() => { if (!G || !document.querySelector("#card .mm-grid")) return; G.peek = G.lock = false; G.t0 = performance.now(); draw(); }, 1500); }
    draw(); return G;
  }
  function flip(i) {
    if (!G || G.over || G.lock || G.done.has(i) || G.up.includes(i)) return false;
    G.up.push(i); K.audio?.blip?.(520, .03);
    if (G.up.length === 2) {
      G.moves++; const [a, b] = G.up;
      if (G.deck[a] === G.deck[b]) { G.done.add(a); G.done.add(b); G.up = []; G.streak++; G.top = Math.max(G.top, G.streak); K.audio?.blip?.(760 + Math.min(G.streak, 6) * 60, .05); if (G.done.size === G.deck.length) win(); }
      else { G.streak = 0; G.lock = true; setTimeout(() => { if (!G) return; G.up = []; G.lock = false; if (document.querySelector("#card .mm-grid")) draw(); }, 700); }
    }
    draw(); return true;
  }
  function win() {
    G.over = true; st.plays++; const secs = Math.round((performance.now() - G.t0) / 1000), today = new Date().toDateString();
    let msg = L(`🍱 다 맞췄다! 뒤집기 ${G.moves}번, ${secs}초`, `🍱 All matched! ${G.moves} turns, ${secs}s`);
    if (G.top >= 3) msg += L(` 🔥 최대 ${G.top}연속`, ` 🔥 best streak ${G.top}`);
    if (st.day !== today) { st.day = today; const xp = Math.max(20, 80 + G.lv * 10 - Math.max(0, G.moves - G.pairs) * 5); K.rpg.addXP(xp, L("학식 짝맞추기", "Cafeteria match")); msg += ` +${xp} XP`; }
    st.bestBy = st.bestBy || {}; const pb = st.bestBy[G.lv];
    if (!pb || G.moves < pb) { if (pb && K.gacha) { K.gacha.give(1); msg += L(", 최고 기록! 코인 1개", ", new best! +1 coin"); } st.bestBy[G.lv] = G.moves; }
    if (G.lv === 0 && (!st.best || G.moves < st.best)) st.best = G.moves;
    save(); K.toast(msg, true); K.emit("memory", { moves: G.moves, lv: G.lv });
  }
  function draw() {
    const card = document.getElementById("card"); if (!card || !G) return;
    if (!css) { css = true; const s = document.createElement("style"); s.textContent = ".mm-grid{display:grid;gap:6px;max-width:320px;margin:8px auto}.mm-lv{display:flex;gap:4px;justify-content:center}#hud #card .mm-lv button{min-height:30px;padding:2px 10px}#hud #card .mm-lv button.sel{background:#ffd447;color:#222}.mm-fire{color:#ffb347;font-weight:700}#hud #card .mm,.mm{aspect-ratio:3/4;min-height:0;padding:0;border-radius:10px;font-size:min(30px,7vw);line-height:1;border:2px solid #3e5368;background:linear-gradient(135deg,#2a4a6c,#1c3249);color:#fff;box-shadow:none;transition:transform .15s}#hud #card .mm.up{background:#fdf6e6;border-color:#ffd447}#hud #card .mm.ok{background:#e3f6e7;border-color:#5fbf7a;opacity:.85}.mm-st{text-align:center;font-size:13px;opacity:.85}"; document.head.append(s); }
    const pb = (st.bestBy || {})[G.lv] || (G.lv === 0 ? st.best : 0);
    card.innerHTML = `<h2>🍱 ${L("학식 짝맞추기", "Cafeteria match")}</h2><div class="mm-lv"></div><div class="mm-st">${G.peek ? L("👀 잘 봐 두자!", "👀 Memorise them!") : L(`뒤집기 ${G.moves}번, 짝 ${G.done.size / 2}/${G.pairs}${pb ? `, 최고 ${pb}번` : ""}`, `Turns ${G.moves}, pairs ${G.done.size / 2}/${G.pairs}${pb ? `, best ${pb}` : ""}`)}${G.streak >= 2 && !G.over ? ` <span class="mm-fire">${L(`🔥 ${G.streak}연속`, `🔥 ${G.streak} in a row`)}</span>` : ""}</div><div class="mm-grid" style="grid-template-columns:repeat(${G.cols},1fr)"></div><div class="row"></div>`;
    const lvb = card.querySelector(".mm-lv");
    [L("쉬움", "Easy"), L("보통", "Normal"), L("어려움", "Hard")].forEach((t, k) => { const b = document.createElement("button"); b.type = "button"; b.className = "ghost" + (k === G.lv ? " sel" : ""); b.textContent = t; b.onclick = () => start({ lv: k }); lvb.append(b); });
    const grid = card.querySelector(".mm-grid");
    G.deck.forEach((k, i) => {
      const b = document.createElement("button"); b.type = "button"; const show = G.peek || G.done.has(i) || G.up.includes(i), f = G.food[k];
      b.className = "mm" + (G.done.has(i) ? " ok" : show ? " up" : ""); b.textContent = show ? f[0] : "?"; b.setAttribute("aria-label", show ? L(f[1], f[2]) : L(`카드 ${i + 1}`, `Card ${i + 1}`));
      b.onclick = () => flip(i); grid.append(b);
    });
    const row = card.querySelector(".row");
    const again = document.createElement("button"); again.type = "button"; again.textContent = L("새 판", "New game"); again.onclick = () => start({ lv: G.lv }); row.append(again);
    const c = document.createElement("button"); c.type = "button"; c.id = "c-close"; c.textContent = L("닫기", "Close"); c.onclick = () => { G = null; K.closeCard(); }; row.append(c);
    card.hidden = false;
  }
  K.onBuilt(() => {
    if (K.fun) K.fun.add({ id: "memory", icon: "🍱", t: ["학식 짝맞추기", "Cafeteria match"], d: ["같은 메뉴 두 장 찾기, 적게 뒤집을수록 XP", "Find matching pairs, fewer turns, more XP"], cat: "mini", fn: () => start(), badge: () => st.day === new Date().toDateString() ? "" : L("오늘 XP", "XP today") });
  });
  K.memory = { start, flip, get game() { return G; }, get state() { return st; } };
})();
