/* campus-picks.js: 오늘의 추천 놀이. 날짜마다 미니게임 세 가지를 골라(모두에게 같은 날 같은 셋) 🎮 놀거리 '오늘' 탭에 보여 준다.
   셋을 한 판씩 하면 XP 60과 코인 2(하루 한 번). 놀이는 각 모듈이 내는 이벤트로 센다(hoop, memory, g2048 ...). 없는 놀이는 고르지 않는다.
   저장 "<학교id>.picks" {day, done:[ev], paid, n} . 놀거리 창에서 오늘 고른 놀이 배지 앞에 ⭐. API: K.picks {today(), list(), open(), state} . 이벤트 K.emit("picks", {n}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".picks";
  // [이벤트, 놀거리 id]
  const POOL = [["hoop", "hoops"], ["memory", "memory"], ["g2048", "g2048"], ["cook", "cook"], ["rope", "jumprope"], ["spotdiff", "spotdiff"], ["typing", "typing"], ["bubbles", "bubbles"], ["cheer", "cheer"], ["whack", "whack"], ["stack", "stack"], ["slide", "slidepuzzle"], ["band", "band"], ["arcade", "arcade"], ["sugang", "sugang"], ["guess", "guess"], ["omok", "omok"], ["dodge", "dodge"], ["flap", "flap"], ["sweeper", "sweeper"], ["reflex", "reflex"], ["bricks", "bricks"], ["timetable", "timetable"], ["golf", "golf"], ["pingpong", "pingpong"], ["wordsearch", "wordsearch"], ["match3", "match3"], ["nonogram", "nonogram"], ["sokoban", "sokoban"], ["lightsout", "lightsout"], ["hanoi", "hanoi"], ["reversi", "reversi"], ["peg", "peg"], ["dots", "dots"], ["runner", "runner"], ["watersort", "watersort"], ["bowling", "bowling"], ["wordle", "wordle"], ["cardgolf", "cardgolf"], ["connect4", "connect4"], ["oddcolor", "oddcolor"], ["balloonwar", "balloonwar"], ["linkup", "linkup"], ["simon", "simon"], ["mancala", "mancala"], ["darts", "darts"], ["skyline", "skyline"], ["snackcatch", "snackcatch"], ["icepath", "icepath"], ["yacht", "yacht"], ["sudoku", "sudoku"], ["clubroom", "clubroom"], ["frisbee", "frisbee"], ["robovac", "robovac"], ["numball", "numball"], ["wires", "wires"], ["crossing", "crossing"], ["climb", "climb"], ["deadline", "deadline"], ["maze", "maze"], ["chosung", "chosung"], ["tiles", "tiles"]];
  let st = { day: "", done: [], paid: false, n: 0 }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  const day = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
  function fresh() { if (st.day !== day()) { st.day = day(); st.done = []; st.paid = false; save(); } }
  function item(id) { const it = K.fun && K.fun.items && K.fun.items.find(x => x.id === id); if (!it) return null; try { if (it.ok === false || (typeof it.ok === "function" && !it.ok())) return null; } catch (e) { return null; } return it; }
  function today() {
    const av = POOL.filter(p => item(p[1])); let h = 2166136261; for (const c of day()) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
    const out = []; while (out.length < Math.min(3, av.length)) { h = (Math.imul(h, 1664525) + 1013904223) >>> 0; const p = av[h % av.length]; if (!out.includes(p)) out.push(p); } return out;
  }
  function list() { fresh(); return today().map(p => ({ ev: p[0], id: p[1], it: item(p[1]), done: st.done.includes(p[0]) })); }
  function mark(ev) {
    fresh(); const t = today(); if (!t.some(p => p[0] === ev) || st.done.includes(ev)) return false; st.done.push(ev);
    const n = st.done.length, all = n >= t.length;
    if (all && !st.paid) { st.paid = true; st.n++; K.rpg.addXP(60, L("오늘의 추천 놀이", "Today's picks")); if (K.gacha) K.gacha.give(2); K.toast(L("⭐ 오늘의 추천 놀이 셋 다 했다! +60 XP, 코인 2개", "⭐ All of today's picks done! +60 XP, 2 coins"), true); K.emit("picks", { n: st.n }); }
    else K.toast(L(`⭐ 오늘의 추천 ${n}/${t.length}`, `⭐ Today's picks ${n}/${t.length}`));
    save(); return true;
  }
  function open() {
    const card = document.getElementById("card"); if (!card) return; const ls = list();
    card.innerHTML = `<h2>⭐ ${L("오늘의 추천 놀이", "Today's picks")}</h2><div class="fact">${L("오늘 고른 놀이 셋을 한 판씩 하면 XP 60, 코인 2개. 내일은 다른 셋이 나온다.", "Play one round of each of today's three picks for 60 XP and 2 coins. Tomorrow brings a new trio.")}</div><div class="pk-l"></div><div class="row"></div>`;
    const box = card.querySelector(".pk-l");
    ls.forEach(p => { const b = document.createElement("button"); b.type = "button"; b.className = "pk-i" + (p.done ? " ok" : ""); b.textContent = `${p.done ? "✅" : p.it.icon} ${L(p.it.t[0], p.it.t[1])}`; b.onclick = () => { K.closeCard(); setTimeout(() => p.it.fn(), 60); }; box.append(b); });
    const x = document.createElement("button"); x.type = "button"; x.id = "c-close"; x.textContent = L("닫기", "Close"); x.onclick = () => K.closeCard(); card.querySelector(".row").append(x);
    card.hidden = false;
  }
  POOL.forEach(([ev]) => K.on(ev, () => mark(ev)));
  // 놀거리 창을 열 때 오늘 고른 놀이 칸 배지 앞에 ⭐을 붙인다(아직 안 한 것만). 배지가 있으면 창에서 위쪽에 놓인다.
  function decorate() {
    if (!K.fun || !K.fun.items) return; const ls = list();
    for (const p of ls) { const it = p.it; if (!it || it._pk) continue; const orig = it.badge; it._pk = true; it.badge = () => { let b = ""; try { b = orig ? orig() || "" : ""; } catch (e) {} const on = list().some(q => q.id === it.id && !q.done); return on ? (b ? `⭐ ${b}` : "⭐") : b; }; }
  }
  K.onBuilt(() => {
    const css = document.createElement("style"); css.textContent = ".pk-l{display:flex;flex-direction:column;gap:6px;margin:8px 0}#hud #card .pk-i{text-align:left}#hud #card .pk-i.ok{opacity:.6}"; document.head.append(css);
    if (K.fun && K.fun.before) K.fun.before.push(decorate);
    if (K.fun) K.fun.add({ id: "picks", icon: "⭐", cat: "daily", t: ["오늘의 추천 놀이", "Today's picks"], d: ["날마다 바뀌는 놀이 셋, 다 하면 코인", "Three games that change daily, finish all for coins"], fn: open, badge: () => { fresh(); const n = today().length; return st.paid ? "✓" : `${st.done.length}/${n}`; } });
  });
  K.picks = { today, list, open, mark, get state() { return st; } };
})();
