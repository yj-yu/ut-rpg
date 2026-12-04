/* campus-marble.js: 캠퍼스 마블. 이 캠퍼스 건물 16곳으로 만든 보드판(날마다 같은 판, 학교마다 다름)을 주사위로 도는 판 놀이.
   하루 주사위 10번. 칸마다 일이 생긴다(장학금, 휴강, 학식 할인, 조별과제, 도서관 자리, 동아리 축제 등). 출발점을 지나면 코인 1개.
   10번을 다 굴리면 모은 학점 별점에 따라 XP(최대 100). 처음 간 칸은 지도에 안 나오지만 판에 도장이 남는다. DOM만 쓴다.
   저장 "<학교id>.marble" {day, pos, rolls, stars, seen:[칸]} . API: K.marble {open(), roll(n), board, state} . 이벤트 K.emit("marble", {stars}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), SID = window.SCHOOL.id, KEY = SID + ".marble", ROLLS = 10, N = 16;
  // [아이콘, 별(학점 점수), 코인, 한국어, 영어]
  const EV = [
    ["🎓", 3, 1, "장학금 공지에 이름이 있다!", "Your name is on the scholarship list!"], ["☕", 1, 0, "공강에 커피 한 잔. 머리가 맑아진다.", "A coffee between classes clears your head."],
    ["📢", 0, 0, "휴강 공지! 한 칸 더 간다.", "Class cancelled! Move one more square."], ["🍱", 1, 1, "학식 할인 날이다.", "Cafeteria discount day."],
    ["👥", 2, 0, "조별과제가 생각보다 잘 끝났다.", "The group project went better than expected."], ["📚", 2, 0, "도서관 창가 자리를 잡았다.", "You got the window seat at the library."],
    ["🌧️", -1, 0, "우산을 두고 왔다. 한 번 쉰다.", "Forgot your umbrella. Lose a turn."], ["🎪", 1, 1, "동아리 축제에서 경품을 받았다.", "Won a prize at the club festival."],
    ["⏰", -1, 0, "알람을 못 들었다. 두 칸 뒤로.", "Slept through the alarm. Back two squares."], ["🐈", 1, 0, "캠퍼스 고양이가 옆에 앉았다.", "A campus cat sat down beside you."],
    ["📝", 2, 0, "쪽지시험 만점!", "Perfect score on the pop quiz!"], ["🚌", 0, 0, "셔틀을 탔다. 네 칸 앞으로.", "Caught the shuttle. Forward four squares."]
  ];
  const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
  const seeded = s => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
  let st = { day: "", pos: 0, rolls: 0, stars: 0, seen: [], skip: 0, paid: "" }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let board = [], css = false, last = null;
  function make() {
    const d = today(); if (st.day !== d) { st.day = d; st.pos = 0; st.rolls = 0; st.stars = 0; st.seen = [0]; st.skip = 0; save(); }
    const r = seeded(hash(SID + ":marble:" + d)), named = (K.buildings || []).filter(B => B.b.in && B.b.n).slice();
    for (let i = named.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [named[i], named[j]] = [named[j], named[i]]; }
    board = [{ s: true }]; for (let i = 1; i < N; i++) { const B = named[i % Math.max(1, named.length)]; board.push({ B, e: Math.floor(r() * EV.length) }); }
  }
  const nameOf = c => c.s ? L("출발", "Start") : c.B ? L(c.B.b.n, c.B.b.en || c.B.b.n) : "?";
  function step(n) { const from = st.pos; st.pos = ((st.pos + n) % N + N) % N; if (n > 0 && st.pos < from) { K.gacha?.give(1); last.msg.push(L("출발점을 지나 코인 1개", "Passed Start, +1 coin")); } if (!st.seen.includes(st.pos)) st.seen.push(st.pos); }
  function roll(force) {
    if (!board.length) make(); if (st.rolls >= ROLLS) return null;
    st.rolls++; const n = force || 1 + Math.floor(Math.random() * 6); last = { n, msg: [] };
    if (st.skip) { st.skip = 0; last.msg.push(L("이번 차례는 쉰다.", "Skipping this turn.")); save(); draw(); return last; }
    step(n); const c = board[st.pos];
    if (!c.s) {
      const E = EV[c.e]; st.stars += E[1]; if (E[2]) K.gacha?.give(E[2]); last.msg.push(`${E[0]} ${L(E[3], E[4])}`);
      if (c.e === 2) step(1); else if (c.e === 6) st.skip = 1; else if (c.e === 8) step(-2); else if (c.e === 11) step(4);
    }
    K.audio?.blip?.(400 + n * 60, .04);
    if (st.rolls >= ROLLS && st.paid !== st.day) {
      st.paid = st.day; const xp = Math.max(20, Math.min(100, 20 + st.stars * 6)); K.rpg.addXP(xp, L("캠퍼스 마블", "Campus board game"));
      last.msg.push(L(`오늘 판 끝! 별 ${st.stars}개, +${xp} XP`, `Today's game is over! ${st.stars} stars, +${xp} XP`)); K.emit("marble", { stars: st.stars });
    }
    save(); draw(); return last;
  }
  function draw() {
    const card = document.getElementById("card"); if (!card) return;
    if (!css) { css = true; const s = document.createElement("style"); s.textContent = ".mb-b{display:grid;grid-template-columns:repeat(5,1fr);grid-template-rows:repeat(5,1fr);gap:4px;width:min(340px,86vw);aspect-ratio:1;margin:6px auto}.mb-c{border-radius:7px;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.14);font-size:9.5px;line-height:1.15;padding:3px;overflow:hidden;display:flex;flex-direction:column;justify-content:space-between;word-break:keep-all}.mb-c i{font-style:normal;font-size:15px}.mb-c.seen{background:rgba(95,191,122,.18)}.mb-c.me{border:2px solid #ffd447;background:rgba(255,212,71,.22)}.mb-mid{grid-column:2/5;grid-row:2/5;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;text-align:center;font-size:12.5px}.mb-die{font-size:40px;line-height:1}#hud #card .mb-roll{min-height:0;padding:6px 16px}"; document.head.append(s); }
    // 16칸을 5x5 테두리에 시계 방향으로
    const cells = []; for (let x = 0; x < 5; x++) cells.push([0, x]); for (let y = 1; y < 5; y++) cells.push([y, 4]); for (let x = 3; x >= 0; x--) cells.push([4, x]); for (let y = 3; y >= 1; y--) cells.push([y, 0]);
    card.innerHTML = `<h2>🎲 ${L("캠퍼스 마블", "Campus board game")}</h2><div class="mb-b"></div><div class="row"></div>`;
    const b = card.querySelector(".mb-b");
    board.forEach((c, i) => { const d = document.createElement("div"); d.className = "mb-c" + (i === st.pos ? " me" : st.seen.includes(i) ? " seen" : ""); d.style.gridRow = cells[i][0] + 1; d.style.gridColumn = cells[i][1] + 1; d.innerHTML = `<i>${i === st.pos ? "🧑‍🎓" : c.s ? "🏁" : st.seen.includes(i) ? EV[c.e][0] : "❔"}</i><span></span>`; d.lastChild.textContent = nameOf(c); b.append(d); });
    const mid = document.createElement("div"); mid.className = "mb-mid";
    mid.innerHTML = `<div class="mb-die">${last ? ["⚀", "⚁", "⚂", "⚃", "⚄", "⚅"][last.n - 1] : "🎲"}</div><div class="mb-msg"></div><div>${L(`남은 주사위 ${ROLLS - st.rolls}, 별 ${st.stars}`, `${ROLLS - st.rolls} rolls left, ${st.stars} stars`)}</div>`;
    mid.querySelector(".mb-msg").textContent = last ? last.msg.join(" ") : L("주사위를 굴려 캠퍼스를 한 바퀴!", "Roll the die and go round the campus!");
    if (st.rolls < ROLLS) { const r = document.createElement("button"); r.type = "button"; r.className = "mb-roll"; r.textContent = L("굴리기", "Roll"); r.onclick = () => roll(); mid.append(r); }
    b.append(mid);
    const c = document.createElement("button"); c.type = "button"; c.id = "c-close"; c.textContent = L("닫기", "Close"); c.onclick = () => K.closeCard(); card.querySelector(".row").append(c);
    card.hidden = false;
  }
  function open() { make(); last = null; draw(); }
  K.onBuilt(() => {
    if (K.fun) K.fun.add({ id: "marble", icon: "🎲", t: ["캠퍼스 마블", "Campus board game"], d: ["우리 학교 건물로 만든 판, 하루 주사위 10번", "A board of your campus buildings, 10 rolls a day"], cat: "daily", fn: open, ok: () => (K.buildings || []).some(B => B.b.in && B.b.n), badge: () => { if (st.day !== today()) return L("10번", "10 rolls"); return st.rolls < ROLLS ? `${ROLLS - st.rolls}` : ""; } });
  });
  K.marble = { open, roll, make, get board() { return board; }, get state() { return st; } };
})();
