/* campus-memory.js: 학식 짝맞추기. 4x4 카드 16장(학식, 간식 그림 8쌍)을 뒤집어 같은 그림 두 장을 찾는 기억력 놀이.
   두 장이 다르면 잠깐 보였다가 다시 덮인다. 다 맞추면 뒤집은 횟수와 시간을 보여 주고, 하루 첫 완성은 XP(적게 뒤집을수록 더),
   최고 기록(가장 적은 뒤집기)을 넘으면 코인 1개. 놀거리 미니게임 탭. 화면은 #card 안 DOM 버튼뿐이라 3D 그리기 호출은 없다.
   저장 "<학교id>.memory" {best, day, plays} . API: K.memory {start(seed), flip(i), game, state} . 이벤트 K.emit("memory", {moves}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".memory";
  const FOOD = [["🍚", "백반", "Rice set"], ["🍜", "라면", "Ramen"], ["🍛", "카레", "Curry"], ["🍙", "삼각김밥", "Rice ball"], ["🥟", "만두", "Dumplings"], ["🍗", "치킨", "Chicken"], ["🥤", "음료", "Drink"], ["🍞", "토스트", "Toast"], ["🍩", "도넛", "Donut"], ["🧋", "버블티", "Bubble tea"], ["🍱", "도시락", "Lunch box"], ["🥗", "샐러드", "Salad"]];
  let st = { best: 0, day: "", plays: 0 }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let G = null, css = false;
  function rng(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function start(seed) {
    const r = rng(seed == null ? (Date.now() & 0xffffff) : seed), pool = FOOD.slice();
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    const deck = []; pool.slice(0, 8).forEach((f, k) => deck.push(k, k));
    for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
    G = { food: pool.slice(0, 8), deck, up: [], done: new Set(), moves: 0, t0: performance.now(), lock: false, over: false };
    draw(); return G;
  }
  function flip(i) {
    if (!G || G.over || G.lock || G.done.has(i) || G.up.includes(i)) return false;
    G.up.push(i); K.audio?.blip?.(520, .03);
    if (G.up.length === 2) {
      G.moves++; const [a, b] = G.up;
      if (G.deck[a] === G.deck[b]) { G.done.add(a); G.done.add(b); G.up = []; K.audio?.blip?.(880, .05); if (G.done.size === G.deck.length) win(); }
      else { G.lock = true; setTimeout(() => { if (!G) return; G.up = []; G.lock = false; draw(); }, 700); }
    }
    draw(); return true;
  }
  function win() {
    G.over = true; st.plays++; const secs = Math.round((performance.now() - G.t0) / 1000), today = new Date().toDateString();
    let msg = L(`🍱 다 맞췄다! 뒤집기 ${G.moves}번, ${secs}초`, `🍱 All matched! ${G.moves} turns, ${secs}s`);
    if (st.day !== today) { st.day = today; const xp = Math.max(20, 80 - Math.max(0, G.moves - 8) * 5); K.rpg.addXP(xp, L("학식 짝맞추기", "Cafeteria match")); msg += ` +${xp} XP`; }
    if (!st.best || G.moves < st.best) { if (st.best && K.gacha) { K.gacha.give(1); msg += L(", 최고 기록! 코인 1개", ", new best! +1 coin"); } st.best = G.moves; }
    save(); K.toast(msg, true); K.emit("memory", { moves: G.moves });
  }
  function draw() {
    const card = document.getElementById("card"); if (!card || !G) return;
    if (!css) { css = true; const s = document.createElement("style"); s.textContent = ".mm-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:7px;max-width:300px;margin:8px auto}#hud #card .mm,.mm{aspect-ratio:3/4;min-height:0;padding:0;border-radius:10px;font-size:30px;line-height:1;border:2px solid #3e5368;background:linear-gradient(135deg,#2a4a6c,#1c3249);color:#fff;box-shadow:none;transition:transform .15s}#hud #card .mm.up{background:#fdf6e6;border-color:#ffd447}#hud #card .mm.ok{background:#e3f6e7;border-color:#5fbf7a;opacity:.85}.mm-st{text-align:center;font-size:13px;opacity:.85}"; document.head.append(s); }
    card.innerHTML = `<h2>🍱 ${L("학식 짝맞추기", "Cafeteria match")}</h2><div class="mm-st">${L(`뒤집기 ${G.moves}번, 짝 ${G.done.size / 2}/8${st.best ? `, 최고 ${st.best}번` : ""}`, `Turns ${G.moves}, pairs ${G.done.size / 2}/8${st.best ? `, best ${st.best}` : ""}`)}</div><div class="mm-grid"></div><div class="row"></div>`;
    const grid = card.querySelector(".mm-grid");
    G.deck.forEach((k, i) => {
      const b = document.createElement("button"); b.type = "button"; const show = G.done.has(i) || G.up.includes(i), f = G.food[k];
      b.className = "mm" + (G.done.has(i) ? " ok" : show ? " up" : ""); b.textContent = show ? f[0] : "?"; b.setAttribute("aria-label", show ? L(f[1], f[2]) : L(`카드 ${i + 1}`, `Card ${i + 1}`));
      b.onclick = () => flip(i); grid.append(b);
    });
    const row = card.querySelector(".row");
    const again = document.createElement("button"); again.type = "button"; again.textContent = L("새 판", "New game"); again.onclick = () => start(); row.append(again);
    const c = document.createElement("button"); c.type = "button"; c.id = "c-close"; c.textContent = L("닫기", "Close"); c.onclick = () => { G = null; K.closeCard(); }; row.append(c);
    card.hidden = false;
  }
  K.onBuilt(() => {
    if (K.fun) K.fun.add({ id: "memory", icon: "🍱", t: ["학식 짝맞추기", "Cafeteria match"], d: ["같은 메뉴 두 장 찾기, 적게 뒤집을수록 XP", "Find matching pairs, fewer turns, more XP"], cat: "mini", fn: () => start(), badge: () => st.day === new Date().toDateString() ? "" : L("오늘 XP", "XP today") });
  });
  K.memory = { start, flip, get game() { return G; }, get state() { return st; } };
})();
