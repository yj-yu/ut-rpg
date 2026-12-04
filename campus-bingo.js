/* campus-bingo.js: 이번 주 캠퍼스 빙고. 실제 날짜의 주(월요일 시작)마다 3x3 빙고판이 새로 나온다. 가운데는 덤 칸.
   칸마다 작은 할 일(고양이 쓰다듬기, 낚시 한 마리, OX 퀴즈, 학식 한 끼 등). 다른 모듈의 이벤트를 세어 칸을 채운다.
   한 줄(가로, 세로, 대각선 8줄)마다 80 XP, 판을 다 채우면 300 XP와 보상 상자(campus-weekly.js).
   🎲 단추. 저장 "<학교id>.bingo" {week, cells, n, lines, full} . API: K.bingo {open(), bump(ev, k), state, POOL} . 이벤트 K.emit("bingo", {lines, full}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".bingo";
  const POOL = [
    { id: "pet", ev: "pet", goal: 2, i: "🐈", t: ["고양이 두 번 쓰다듬기", "Pet cats twice"] },
    { id: "meal", ev: "meal", goal: 1, i: "🍚", t: ["학식 한 끼", "Eat a cafeteria meal"] },
    { id: "coin", ev: "coin", goal: 10, i: "🪙", t: ["코인 10개", "Grab 10 coins"] },
    { id: "photo", ev: "photo", goal: 2, i: "📷", t: ["사진 두 장", "Take 2 photos"] },
    { id: "talk", ev: "talk", goal: 3, i: "💬", t: ["세 사람과 이야기", "Chat with 3 people"] },
    { id: "visit", ev: "visit", goal: 5, i: "🏛️", t: ["건물 다섯 곳", "Visit 5 buildings"] },
    { id: "race", ev: "race", goal: 1, i: "🏁", t: ["캠퍼스 달리기 완주", "Finish a campus race"] },
    { id: "hide", ev: "hideseek", goal: 1, i: "🐾", t: ["숨은 고양이 찾기", "Find the hidden cat"] },
    { id: "rush", ev: "rush", goal: 1, i: "🛵", t: ["야식 배달 한 판", "Play a delivery rush"] },
    { id: "quiz", ev: "quiz", goal: 1, i: "⭕", t: ["OX 퀴즈 풀기", "Finish the OX quiz"] },
    { id: "gacha", ev: "gacha", goal: 1, i: "🎰", t: ["굿즈 뽑기 한 번", "Pull a merch capsule"] },
    { id: "photohunt", ev: "photohunt", goal: 1, i: "🔍", t: ["사진 찾기 성공", "Solve a photo hunt"] },
    { id: "errand", ev: "errand", goal: 1, i: "📦", t: ["부탁 하나 들어주기", "Do someone a favor"] },
    { id: "landmark", ev: "landmark", goal: 1, i: "🗿", t: ["명소 한 곳", "See a landmark"] },
    { id: "fish", ev: "fish", goal: 1, i: "🎣", t: ["물고기 한 마리", "Catch a fish"], ok: () => !!(K.fishing && K.fishing.hasWater() && !K.boat) },
    { id: "band", ev: "band", goal: 1, i: "🎸", t: ["동아리방 합주", "Play a club jam"] },
    { id: "goal", ev: "goal", goal: 1, i: "⚽", t: ["운동장에서 한 골", "Score a goal"], ok: () => !!(K.soccer && K.soccer.pitches.length) },
    { id: "firework", ev: "firework", goal: 1, i: "🎆", t: ["불꽃 한 발", "Launch a firework"] },
    { id: "kite", ev: "kite", goal: 1, i: "🪁", t: ["연을 30m 위로", "Fly a kite past 30 m"] },
    { id: "plane", ev: "plane", goal: 3, i: "✈️", t: ["종이비행기 세 번", "Throw 3 paper planes"] },
    { id: "vend", ev: "vend", goal: 2, i: "🥤", t: ["자판기 음료 두 캔", "Buy 2 vending drinks"], ok: () => !!(K.streetVend && K.streetVend.length) },
    { id: "arcade", ev: "arcade", goal: 1, i: "🚌", t: ["셔틀 꼬리잡기 한 판", "Play a round of shuttle snake"] },
    { id: "plog", ev: "plog", goal: 5, i: "♻️", t: ["쓰레기 다섯 개 분리수거", "Sort 5 pieces of litter"] },
    { id: "sugang", ev: "sugang", goal: 1, i: "📝", t: ["수강신청 한 번", "Try course registration"] },
    { id: "fortune", ev: "fortune", goal: 1, i: "🥠", t: ["운세 속 행운의 건물 가기", "Visit today's lucky building"] },
    { id: "fourcut", ev: "fourcut", goal: 1, i: "📸", t: ["캠퍼스 네컷 한 장", "Take a campus 4-cut strip"] },
    { id: "memory", ev: "memory", goal: 1, i: "🍱", t: ["학식 짝맞추기 한 판", "Clear a cafeteria match"] },
    { id: "g2048", ev: "g2048", goal: 1, i: "📚", t: ["학점 쌓기 한 학기", "Finish a Grade stack game"] },
    { id: "cook", ev: "cook", goal: 1, i: "🍛", t: ["학식 배식 한 판", "Work a cafeteria shift"] },
    { id: "dig", ev: "dig", goal: 2, i: "🧲", t: ["탐지기로 두 번 파내기", "Dig up 2 finds with the detector"] },
    { id: "rope", ev: "rope", goal: 1, i: "🪢", t: ["줄넘기 한 판", "Play jump rope"] },
    { id: "club", ev: "club", goal: 3, i: "🎪", t: ["동아리 천막 도장 세 개", "Get 3 club fair stamps"], ok: () => !!(K.clubfair && K.clubfair.tents.length) },
    { id: "marble", ev: "marble", goal: 1, i: "🎴", t: ["캠퍼스 마블 하루 판 끝내기", "Finish a day of the campus board game"] },
    { id: "spotdiff", ev: "spotdiff", goal: 1, i: "🔎", t: ["다른 그림 다섯 군데 찾기", "Clear a spot the difference"] },
    { id: "typing", ev: "typing", goal: 1, i: "⌨️", t: ["과제 마감 타자 한 판", "Play deadline typing"] },
    { id: "bubbles", ev: "bubbles", goal: 1, i: "🫧", t: ["비눗방울 한 판", "Play a round of bubbles"] },
    { id: "cheer", ev: "cheer", goal: 1, i: "📣", t: ["응원 따라하기 한 판", "Play Cheer along"] },
    { id: "whack", ev: "whack", goal: 1, i: "🔕", t: ["알림 두더지 한 판", "Play Alert whack"] },
    { id: "stack", ev: "stack", goal: 1, i: "📚", t: ["전공책 쌓기 한 판", "Play Book stack"] },
    { id: "guess", ev: "guess", goal: 1, i: "🗺️", t: ["어디서 찍었게? 한 판", "Play Where was this?"] },
    { id: "omok", ev: "omok", goal: 1, i: "⚫", t: ["오목 한 판", "Play a game of omok"] },
    { id: "dodge", ev: "dodge", goal: 1, i: "🏐", t: ["운동장 피구 한 판", "Play Field dodgeball"] },
    { id: "flap", ev: "flap", goal: 1, i: "🐦", t: ["비둘기 날갯짓 한 판", "Play Pigeon flap"] },
    { id: "sweeper", ev: "sweeper", goal: 1, i: "🌱", t: ["비 온 뒤 잔디밭 한 판", "Play Puddle sweeper"] },
    { id: "reflex", ev: "reflex", goal: 1, i: "🔔", t: ["종소리 반응 재기", "Test your Bell reflex"] },
    { id: "bricks", ev: "bricks", goal: 1, i: "📄", t: ["과제 벽돌깨기 한 판", "Play To-do breakout"] },
    { id: "timetable", ev: "timetable", goal: 1, i: "🗓️", t: ["시간표 블록 한 판", "Play Timetable blocks"] },
    { id: "golf", ev: "golf", goal: 1, i: "⛳", t: ["잔디 퍼팅 완주", "Finish Lawn putting"] },
    { id: "pingpong", ev: "pingpong", goal: 1, i: "🏓", t: ["탁구 한 판", "Play ping-pong"] },
    { id: "wordsearch", ev: "wordsearch", goal: 1, i: "📝", t: ["건물 이름 낱말 찾기", "Finish a word search"] },
    { id: "match3", ev: "match3", goal: 1, i: "🍙", t: ["매점 셋 맞추기 한 판", "Play Snack match"] },
    { id: "nonogram", ev: "nonogram", goal: 1, i: "🔲", t: ["네모 그림 하나 맞추기", "Solve a picture logic"] },
    { id: "sokoban", ev: "sokoban", goal: 1, i: "📦", t: ["책상 밀기 한 판", "Clear a desk push level"] },
    { id: "lightsout", ev: "lightsout", goal: 1, i: "🌙", t: ["강의실 불 다 끄기", "Turn all the lights out"] },
    { id: "sudoku", ev: "sudoku", goal: 1, i: "🎒", t: ["가방 정리 스도쿠 한 판", "Solve a bag sudoku"] },
    { id: "clubroom", ev: "clubroom", goal: 5, i: "🔥", t: ["동아리방 살림 다섯 개 들이기", "Furnish the club room 5 times"] },
    { id: "frisbee", ev: "frisbee", goal: 1, i: "🥏", t: ["원반 던지기 한 판", "Play lawn frisbee"] },
    { id: "numball", ev: "numball", goal: 1, i: "⚾", t: ["숫자야구 한 판", "Play a room number guess"] },
    { id: "wires", ev: "wires", goal: 1, i: "💡", t: ["실험실 전선 한 판 잇기", "Finish a lab wiring board"] },
    { id: "crossing", ev: "crossing", goal: 1, i: "🚸", t: ["등굣길 건너기 한 판", "Play School crossing"] },
    { id: "climb", ev: "climb", goal: 1, i: "🪜", t: ["계단 오르기 한 판", "Play Stair climb"] },
    { id: "deadline", ev: "deadline", goal: 1, i: "✏️", t: ["마감 막기 한 판", "Play Deadline defense"] },
    { id: "maze", ev: "maze", goal: 1, i: "🔦", t: ["지하 강의동 탈출", "Escape the basement"] },
    { id: "chosung", ev: "chosung", goal: 1, i: "🔡", t: ["초성 퀴즈 한 판", "Play the Initials quiz"] },
    { id: "todaypuzzle", ev: "todaypuzzle", goal: 1, i: "🧠", t: ["오늘의 퍼즐 다섯 다 풀기", "Solve all of today's puzzles"] },
    { id: "tiles", ev: "tiles", goal: 1, i: "🗄️", t: ["사물함 정리 한 판", "Sort the locker once"] },
    { id: "hanoi", ev: "hanoi", goal: 1, i: "🗼", t: ["책탑 한 번 옮기기", "Move the book tower once"] },
    { id: "reversi", ev: "reversi", goal: 1, i: "🔄", t: ["리버시 한 판 두기", "Play a reversi game"] },
    { id: "robovac", ev: "robovac", goal: 1, i: "🤖", t: ["로봇청소기 쫓기 한 판", "Chase the robot vacuum once"] },
    { id: "peg", ev: "peg", goal: 1, i: "⚪", t: ["바둑알 뛰어넘기 한 판", "Finish a Stone jump game"] },
    { id: "dots", ev: "dots", goal: 1, i: "🟦", t: ["점 잇기 땅따먹기 한 판", "Play a Dots and boxes game"] },
    { id: "runner", ev: "runner", goal: 1, i: "🏃", t: ["등교 달리기 한 판", "Run the Late-for-class dash"] },
    { id: "watersort", ev: "watersort", goal: 1, i: "🧋", t: ["음료 나누기 한 판", "Sort the cafe drinks once"] },
    { id: "bowling", ev: "bowling", goal: 1, i: "🎳", t: ["페트병 볼링 한 판", "Play a game of bottle bowling"] },
    { id: "wordle", ev: "wordle", goal: 1, i: "🔠", t: ["낱말 맞히기 한 판", "Play the campus word guess"] },
    { id: "cardgolf", ev: "cardgolf", goal: 1, i: "🃏", t: ["카드 골프 한 판", "Play a round of Card golf"] },
    { id: "connect4", ev: "connect4", goal: 1, i: "🧳", t: ["사물함 사목 한 판", "Play a game of Locker four"] },
    { id: "oddcolor", ev: "oddcolor", goal: 1, i: "🪑", t: ["다른 색 의자 찾기 한 판", "Play Odd chair out"] },
    { id: "balloonwar", ev: "balloonwar", goal: 1, i: "🎈", t: ["물풍선 대전 한 판", "Play a balloon battle"] },
    { id: "linkup", ev: "linkup", goal: 1, i: "🎌", t: ["깃발 길 한 판 완성", "Clear a Flag paths board"] },
    { id: "simon", ev: "simon", goal: 1, i: "🎼", t: ["종탑 멜로디 한 판", "Play Bell tower melody"] },
    { id: "mancala", ev: "mancala", goal: 1, i: "🫘", t: ["콩알 만칼라 한 판", "Play Bean mancala"] },
    { id: "darts", ev: "darts", goal: 1, i: "🎯", t: ["축제 다트 한 판", "Play Festival darts"] },
    { id: "skyline", ev: "skyline", goal: 1, i: "🏙️", t: ["캠퍼스 스카이라인 한 판", "Solve a Campus skyline"] },
    { id: "snackcatch", ev: "snackcatch", goal: 1, i: "🍢", t: ["축제 간식 받기 한 판", "Play Festival snack catch"] },
    { id: "icepath", ev: "icepath", goal: 1, i: "⛸️", t: ["언 연못 미끄럼 한 판", "Clear a frozen pond"] },
    { id: "yacht", ev: "yacht", goal: 1, i: "⛵", t: ["요트 주사위 한 판", "Play Yacht dice"] },
    { id: "postcard", ev: "postcard", goal: 1, i: "✉️", t: ["캠퍼스 엽서 한 장", "Make a campus postcard"] },
    { id: "hoop", ev: "hoop", goal: 3, i: "🏀", t: ["농구 골대에 세 골", "Sink three baskets"] },
    { id: "harvest", ev: "harvest", goal: 1, i: "🌱", t: ["텃밭에서 한 번 거두기", "Harvest from the garden"] },
    { id: "riddle", ev: "riddle", goal: 2, i: "🗺️", t: ["수수께끼 두 개", "Solve 2 map riddles"] },
    { id: "treasure", ev: "treasure", goal: 1, i: "💰", t: ["깜짝 보물 찾기", "Find a surprise treasure"], ok: () => !navigator.webdriver }
  ];
  const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
  const week = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return Math.floor((d.getTime() / 864e5 + 3) / 7); };
  let st = { week: -1, cells: [], n: {}, lines: [], full: 0, total: 0 }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
  const hash = str => { let h = 2166136261; for (const c of str) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0) % 2147483646 + 1; };
  function roll() {
    const w = week(); if (st.week === w && st.cells.length === 9) return;
    const r = seeded(hash(window.SCHOOL.id + ":bingo:" + w)), pool = POOL.filter(q => !q.ok || q.ok());
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    const ids = pool.slice(0, 8).map(q => q.id); ids.splice(4, 0, "free");
    Object.assign(st, { week: w, cells: ids, n: {}, lines: [], full: 0 }); save();
  }
  const Q = id => POOL.find(q => q.id === id);
  const done = i => { const id = st.cells[i]; if (id === "free") return true; const q = Q(id); return !!q && (st.n[id] || 0) >= q.goal; };
  function bump(ev, k) {
    roll(); let hit = false;
    for (const id of st.cells) { const q = Q(id); if (!q || q.ev !== ev || (st.n[id] || 0) >= q.goal) continue; st.n[id] = Math.min(q.goal, (st.n[id] || 0) + (k == null ? 1 : k)); hit = true; if (st.n[id] >= q.goal) K.toast(L(`🎲 빙고 칸 완성: ${q.t[0]}`, `🎲 Bingo square done: ${q.t[1]}`)); }
    if (!hit) return;
    let newLines = 0;
    LINES.forEach((ln, li) => { if (!st.lines.includes(li) && ln.every(done)) { st.lines.push(li); newLines++; } });
    if (newLines) { const xp = 80 * newLines; st.total += newLines; K.rpg.addXP(xp, L("빙고", "Bingo")); K.toast(L(`🎲 빙고! ${st.lines.length}줄 +${xp} XP`, `🎲 BINGO! ${st.lines.length} line${st.lines.length > 1 ? "s" : ""} +${xp} XP`), true); K.audio?.tune([[659, 0, .08], [784, 80, .08], [988, 160, .08], [1319, 240, .3]]); }
    if (!st.full && st.cells.every((_, i) => done(i))) { st.full = 1; K.rpg.addXP(300, L("빙고판 완성", "Full bingo card")); if (K.weekly) { K.weekly.state.chests++; } K.toast(L("🎲 이번 주 빙고판을 다 채웠다! +300 XP, 보상 상자 🎁", "🎲 Whole bingo card filled! +300 XP and a reward chest 🎁"), true); }
    save(); if (newLines || st.full) K.emit("bingo", { lines: st.lines.length, full: st.full });
    const card = document.getElementById("card"); if (card && !card.hidden && card.querySelector(".bg-grid")) open();
  }
  function open() {
    roll(); const card = document.getElementById("card"); if (!card) return;
    card.innerHTML = `<h2>🎲 ${L("이번 주 캠퍼스 빙고", "Campus bingo this week")}</h2><div class="fact">${L(`한 줄마다 80 XP, 다 채우면 300 XP와 보상 상자. 지금 ${st.lines.length}줄. 월요일에 새 판.`, `80 XP per line, 300 XP and a reward chest for the full card. Lines so far: ${st.lines.length}. New card every Monday.`)}</div><div class="bg-grid"></div><div class="row"></div>`;
    const grid = card.querySelector(".bg-grid");
    st.cells.forEach((id, i) => {
      const d = document.createElement("div"), q = Q(id), ok = done(i); d.className = "bg" + (ok ? " on" : "");
      const ic = document.createElement("span"); ic.textContent = id === "free" ? "⭐" : q.i;
      const t = document.createElement("small"); t.textContent = id === "free" ? L("덤 칸", "Free") : L(...q.t) + (q.goal > 1 && !ok ? ` ${st.n[id] || 0}/${q.goal}` : "");
      d.append(ic, t); grid.append(d);
    });
    const row = card.querySelector(".row"), c = document.createElement("button"); c.type = "button"; c.id = "c-close"; c.textContent = L("닫기", "Close"); c.onclick = () => K.closeCard(); row.append(c);
    card.hidden = false;
  }
  for (const ev of new Set(POOL.map(q => q.ev))) K.on(ev, () => bump(ev));
  K.onBuilt(() => {
    roll();
    const css = document.createElement("style");
    css.textContent = ".bg-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin:8px auto;max-width:360px}.bg{aspect-ratio:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;padding:4px;border-radius:10px;border:2px dashed rgba(127,127,127,.5);background:rgba(127,127,127,.1);text-align:center}.bg span{font-size:26px;line-height:1}.bg small{font-size:11px;line-height:1.2}.bg.on{border:2px solid #ffd447;background:rgba(255,212,71,.22)}.bg.on span{filter:drop-shadow(0 0 4px #ffd447)}";
    document.head.append(css);
    if (K.fun) K.fun.add({ id: "bingo", icon: "🎲", t: ["이번 주 빙고", "Weekly bingo"], d: ["작은 할 일 아홉 칸, 줄마다 XP", "Nine small tasks, XP for every line"], fn: open, badge: () => st.lines.length ? L(`${st.lines.length}줄`, `${st.lines.length} lines`) : "" }); else if (K.addButton) K.addButton("bingo", "🎲", L("이번 주 빙고", "Weekly bingo"), open);
    (K.helpLines = K.helpLines || []).push(L("🎲 이번 주 빙고: 칸마다 작은 할 일, 한 줄마다 XP.", "🎲 Weekly bingo: small tasks per square, XP for every line."));
  });
  K.bingo = { open, bump, POOL, get state() { return st; } };
})();
