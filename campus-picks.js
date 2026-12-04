/* campus-picks.js: 오늘의 추천 놀이. 날짜마다 미니게임 세 가지를 골라(모두에게 같은 날 같은 셋) 🎮 놀거리 '오늘' 탭에 보여 준다.
   셋을 한 판씩 하면 XP 60과 코인 2(하루 한 번). 놀이는 각 모듈이 내는 이벤트로 센다(hoop, memory, g2048 ...). 없는 놀이는 고르지 않는다.
   목표(🌟): 기록장 메달이 있는 놀이는 오늘 처음 볼 때의 메달 단계를 적어 두고, 오늘 한 단계라도 올리면 목표 달성 XP 20, 셋 다(목표가 있는 것 모두) 올리면 코인 1.
   저장 "<학교id>.picks" {day, done:[ev], paid, n, m0:{id:단계}, sx:[id], spaid} . 놀거리 창에서 오늘 고른 놀이 배지 앞에 ⭐. API: K.picks {today(), list(), open(), state} . 이벤트 K.emit("picks", {n}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".picks";
  // [이벤트, 놀거리 id]
  const POOL = [["hoop", "hoops"], ["memory", "memory"], ["g2048", "g2048"], ["cook", "cook"], ["rope", "jumprope"], ["spotdiff", "spotdiff"], ["typing", "typing"], ["bubbles", "bubbles"], ["cheer", "cheer"], ["whack", "whack"], ["stack", "stack"], ["slide", "slidepuzzle"], ["band", "band"], ["arcade", "arcade"], ["sugang", "sugang"], ["guess", "guess"], ["omok", "omok"], ["dodge", "dodge"], ["flap", "flap"], ["sweeper", "sweeper"], ["reflex", "reflex"], ["bricks", "bricks"], ["timetable", "timetable"], ["golf", "golf"], ["pingpong", "pingpong"], ["wordsearch", "wordsearch"], ["match3", "match3"], ["nonogram", "nonogram"], ["sokoban", "sokoban"], ["lightsout", "lightsout"], ["hanoi", "hanoi"], ["reversi", "reversi"], ["peg", "peg"], ["dots", "dots"], ["runner", "runner"], ["watersort", "watersort"], ["bowling", "bowling"], ["wordle", "wordle"], ["cardgolf", "cardgolf"], ["connect4", "connect4"], ["oddcolor", "oddcolor"], ["balloonwar", "balloonwar"], ["linkup", "linkup"], ["mancala", "mancala"], ["darts", "darts"], ["skyline", "skyline"], ["snackcatch", "snackcatch"], ["icepath", "icepath"], ["yacht", "yacht"], ["sudoku", "sudoku"], ["clubroom", "clubroom"], ["frisbee", "frisbee"], ["robovac", "robovac"], ["numball", "numball"], ["wires", "wires"], ["crossing", "crossing"], ["climb", "climb"], ["deadline", "deadline"], ["maze", "maze"], ["chosung", "chosung"], ["tiles", "tiles"]];
  let st = { day: "", done: [], paid: false, n: 0, m0: {}, sx: [], spaid: false }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  const day = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
  function fresh() { if (st.day !== day()) { st.day = day(); st.done = []; st.paid = false; st.m0 = {}; st.sx = []; st.spaid = false; save(); } }
  function mnow(id) { if (!K.records || !K.records.MEDAL[id]) return null; try { const r = K.records.rows().find(x => x.id === id); return r ? r.m : null; } catch (e) { return null; } }
  function stretchable(id) { st.m0 = st.m0 || {}; if (!(id in st.m0)) { const m = mnow(id); if (m == null) return false; st.m0[id] = m; save(); } return st.m0[id] != null && st.m0[id] < 2; }
  function item(id) { const it = K.fun && K.fun.items && K.fun.items.find(x => x.id === id); if (!it) return null; try { if (it.ok === false || (typeof it.ok === "function" && !it.ok())) return null; } catch (e) { return null; } return it; }
  function today() {
    const av = POOL.filter(p => item(p[1])); let h = 2166136261; for (const c of day()) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
    const out = []; while (out.length < Math.min(3, av.length)) { h = (Math.imul(h, 1664525) + 1013904223) >>> 0; const p = av[h % av.length]; if (!out.includes(p)) out.push(p); } return out;
  }
  function list() { fresh(); return today().map(p => ({ ev: p[0], id: p[1], it: item(p[1]), done: st.done.includes(p[0]), goal: stretchable(p[1]), sx: (st.sx || []).includes(p[1]) })); }
  function stretch(id) {
    fresh(); const ls = list(), p = ls.find(q => q.id === id); if (!p || !p.goal || p.sx) return false; const m = mnow(id); if (m == null || m <= st.m0[id]) return false;
    st.sx.push(id); K.rpg.addXP(20, L("추천 놀이 목표", "Pick goal")); let msg = L("🌟 추천 놀이 목표 달성! +20 XP", "🌟 Pick goal reached! +20 XP");
    if (!st.spaid && ls.filter(q => q.goal).every(q => st.sx.includes(q.id))) { st.spaid = true; if (K.gacha) K.gacha.give(1); msg = L("🌟 오늘 추천 놀이 목표 모두 달성! +20 XP, 코인 1", "🌟 All of today's pick goals reached! +20 XP, 1 coin"); }
    save(); setTimeout(() => K.toast(msg, true), 1800); return true;
  }
  function mark(ev) {
    fresh(); const t = today(); if (!t.some(p => p[0] === ev) || st.done.includes(ev)) return false; st.done.push(ev);
    const n = st.done.length, all = n >= t.length;
    if (all && !st.paid) { st.paid = true; st.n++; K.rpg.addXP(60, L("오늘의 추천 놀이", "Today's picks")); if (K.gacha) K.gacha.give(2); K.toast(L("⭐ 오늘의 추천 놀이 셋 다 했다! +60 XP, 코인 2개", "⭐ All of today's picks done! +60 XP, 2 coins"), true); K.emit("picks", { n: st.n }); }
    else K.toast(L(`⭐ 오늘의 추천 ${n}/${t.length}`, `⭐ Today's picks ${n}/${t.length}`));
    save(); return true;
  }
  function open() {
    const card = document.getElementById("card"); if (!card) return; const ls = list();
    card.innerHTML = `<h2>⭐ ${L("오늘의 추천 놀이", "Today's picks")}</h2><div class="fact">${L("오늘 고른 놀이 셋을 한 판씩 하면 XP 60, 코인 2개. 🌟 목표는 오늘 그 놀이 메달을 한 단계 올리기(하나에 XP 20, 다 하면 코인 1). 내일은 다른 셋이 나온다.", "Play one round of each of today's three picks for 60 XP and 2 coins. 🌟 Goal: raise that game's medal by one step today (20 XP each, a coin for all). Tomorrow brings a new trio.")}</div><div class="pk-l"></div><div class="row"></div>`;
    const box = card.querySelector(".pk-l");
    ls.forEach(p => { const b = document.createElement("button"); b.type = "button"; b.className = "pk-i" + (p.done ? " ok" : ""); b.textContent = `${p.done ? "✅" : p.it.icon} ${L(p.it.t[0], p.it.t[1])}`; if (p.goal || p.sx) { const g = document.createElement("small"); g.className = "pk-g"; g.textContent = p.sx ? L("🌟 목표 달성", "🌟 Goal reached") : `🌟 ${K.records.goal(p.id)}`; b.append(g); } b.onclick = () => { K.closeCard(); setTimeout(() => p.it.fn(), 60); }; box.append(b); });
    const x = document.createElement("button"); x.type = "button"; x.id = "c-close"; x.textContent = L("닫기", "Close"); x.onclick = () => K.closeCard(); card.querySelector(".row").append(x);
    card.hidden = false;
  }
  POOL.forEach(([ev, id]) => K.on(ev, () => { mark(ev); setTimeout(() => { try { stretch(id); } catch (e) {} }, 150); }));
  // 놀거리 창을 열 때 오늘 고른 놀이 칸 배지 앞에 ⭐을 붙인다(아직 안 한 것만). 배지가 있으면 창에서 위쪽에 놓인다.
  function decorate() {
    if (!K.fun || !K.fun.items) return; const ls = list();
    for (const p of ls) { const it = p.it; if (!it || it._pk) continue; const orig = it.badge; it._pk = true; it.badge = () => { let b = ""; try { b = orig ? orig() || "" : ""; } catch (e) {} const on = list().some(q => q.id === it.id && !q.done); return on ? (b ? `⭐ ${b}` : "⭐") : b; }; }
  }
  K.onBuilt(() => {
    const css = document.createElement("style"); css.textContent = ".pk-l{display:flex;flex-direction:column;gap:6px;margin:8px 0}#hud #card .pk-i{text-align:left}#hud #card .pk-i .pk-g{display:block;font-size:11.5px;color:#5a3d00;font-weight:600;margin-top:2px}#hud #card .pk-i.ok{opacity:.6}"; document.head.append(css);
    if (K.fun && K.fun.before) K.fun.before.push(decorate);
    const snap = () => { try { list(); } catch (e) {} }; if (K.funlazy && K.funlazy.ready) K.funlazy.ready.then(() => setTimeout(snap, 500)); else setTimeout(snap, 3000);
    if (K.fun) K.fun.add({ id: "picks", icon: "⭐", cat: "daily", t: ["오늘의 추천 놀이", "Today's picks"], d: ["날마다 바뀌는 놀이 셋, 다 하면 코인", "Three games that change daily, finish all for coins"], fn: open, badge: () => { fresh(); const n = today().length; return st.paid ? "✓" : `${st.done.length}/${n}`; } });
  });
  K.picks = { today, list, open, mark, stretch, get state() { return st; } };
})();
