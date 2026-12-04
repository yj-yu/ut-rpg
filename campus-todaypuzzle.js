/* campus-todaypuzzle.js: 오늘의 퍼즐. 날짜로 정한 같은 판(모든 사람이 같은 문제)을 다섯 가지 퍼즐(스도쿠, 전선 잇기, 미로 탈출, 불 끄기, 숫자야구)로 낸다.
   이 창에서 연 판을 풀면 하나에 XP 15, 다섯 다 풀면 XP 40과 코인 1(하루 한 번). 순위는 없다. 판은 각 모듈의 start(seed)를 그대로 쓰고,
   풀었는지는 그 모듈 이벤트가 올 때 지금 판이 이 창에서 연 판(game 객체가 같음)인지로 본다. 저장 "<학교id>.todaypuzzle" {day, done:[], all, allN(다 푼 날 수)} .
   API: K.todaypuzzle {open(), play(id), seed(), LIST, state} . */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".todaypuzzle";
  // [id, 모듈, 이벤트, 아이콘, 이름, English, 시작(모듈, 씨앗), 풀었나(이벤트 값)]
  const LIST = [
    ["sudoku", "sudoku", "sudoku", "🎒", "가방 정리 스도쿠", "Bag sudoku", (m, s) => m.start({ lv: 1, seed: s }), () => true],
    ["wires", "wires", "wires", "💡", "실험실 전선 잇기", "Lab wiring", (m, s) => m.start({ lv: 1, seed: s }), () => true],
    ["maze", "maze", "maze", "🔦", "지하 강의동 탈출", "Basement escape", (m, s) => m.start({ lv: 1, seed: s }), () => true],
    ["lightsout", "lightsout", "lightsout", "🌙", "강의실 불 끄기", "Lights out", (m, s) => m.start({ lv: 1, seed: s }), () => true],
    ["numball", "numball", "numball", "⚾", "강의실 번호 맞히기", "Room number guess", (m, s) => m.start(s), e => e && e.tries > 0],
  ];
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
  const seed = k => { const d = new Date(); return (d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate()) * 7 + k * 101; };
  let st = { day: "", done: [], all: "" }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  const fresh = () => { if (st.day !== today()) { st.day = today(); st.done = []; } };
  const live = {};
  function play(id) {
    const k = LIST.findIndex(x => x[0] === id), it = LIST[k], m = it && K[it[1]]; if (!m) { K.toast(L("잠깐, 아직 불러오는 중이에요", "One moment, still loading")); return null; }
    K.closeCard(); it[6](m, seed(k)); live[id] = m.game; return live[id];
  }
  LIST.forEach(([id, mod, ev, , ko, en, , ok]) => K.on(ev, e => {
    fresh(); const m = K[mod]; if (!m || !live[id] || m.game !== live[id] || !ok(e) || st.done.includes(id)) return; live[id] = null;
    st.done.push(id); K.rpg.addXP(15, L("오늘의 퍼즐", "Today's puzzles")); let msg = L(`🧠 오늘의 퍼즐 ${st.done.length}/${LIST.length} (${ko}) +15 XP`, `🧠 Today's puzzles ${st.done.length}/${LIST.length} (${en}) +15 XP`);
    if (st.done.length >= LIST.length && st.all !== today()) { st.all = today(); st.allN = (st.allN || 0) + 1; K.rpg.addXP(40, L("오늘의 퍼즐", "Today's puzzles")); if (K.gacha) K.gacha.give(1); msg = L("🧠 오늘의 퍼즐 다섯 다 풀었다! +40 XP, 코인 1", "🧠 All of today's puzzles solved! +40 XP, 1 coin"); K.emit("todaypuzzle", { all: true }); }
    save(); setTimeout(() => K.toast(msg, st.done.length >= LIST.length), 1600);
  }));
  function open() {
    fresh(); const card = document.getElementById("card"); if (!card) return; const d = new Date();
    card.innerHTML = `<h2>🧠 ${L("오늘의 퍼즐", "Today's puzzles")}</h2><div class="fact"><small>${L(`${d.getMonth() + 1}월 ${d.getDate()}일 판. 오늘은 모두가 같은 문제를 푼다. 하나에 XP 15, 다섯 다 풀면 XP 40과 코인 1.`, `Boards for ${d.toLocaleDateString("en", { month: "short", day: "numeric" })}. Everyone gets the same puzzles today. 15 XP each, 40 XP and a coin for all five.`)}</small></div><div class="tp-l"></div><div class="row"></div>`;
    const box = card.querySelector(".tp-l");
    LIST.forEach(([id, mod, , ic, ko, en]) => { const b = document.createElement("button"); b.type = "button"; b.className = "tp-i" + (st.done.includes(id) ? " ok" : ""); const a = document.createElement("span"); a.textContent = `${ic} ${L(ko, en)}`; const v = document.createElement("b"); v.textContent = st.done.includes(id) ? "✓" : K[mod] ? L("풀기", "Play") : "…"; b.append(a, v); b.onclick = () => play(id); box.append(b); });
    const x = document.createElement("button"); x.type = "button"; x.id = "c-close"; x.textContent = L("닫기", "Close"); x.onclick = () => K.closeCard(); card.querySelector(".row").append(x);
    card.hidden = false;
  }
  K.onBuilt(() => {
    const css = document.createElement("style"); css.textContent = ".tp-l{display:grid;gap:5px;margin:8px 0}#hud #card .tp-i{display:flex;justify-content:space-between;align-items:center;gap:8px;text-align:left;padding:9px 12px;min-height:0}#hud #card .tp-i b{color:#ffd447}#hud #card .tp-i.ok{opacity:.6}"; document.head.append(css);
    if (K.fun) K.fun.add({ id: "todaypuzzle", icon: "🧠", cat: "daily", t: ["오늘의 퍼즐", "Today's puzzles"], d: ["모두가 같은 판을 푸는 퍼즐 다섯", "Five puzzles, same boards for everyone today"], fn: open, badge: () => { fresh(); return st.done.length >= LIST.length ? "✓" : `${st.done.length}/${LIST.length}`; } });
  });
  K.todaypuzzle = { open, play, seed, LIST, get state() { return st; } };
})();
