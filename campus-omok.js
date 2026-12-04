/* campus-omok.js: 동아리방 오목. 11x11 판에서 동아리 선배(컴퓨터)와 오목을 둔다. 나는 흑(먼저), 다섯 줄 먼저 잇는 쪽이 이긴다(쌍삼 같은 금수는 없음).
   선배는 줄마다 점수를 매겨 가장 좋은 자리를 고른다. 쉬움은 가끔 한눈을 판다. 이기면 하루 첫 승 XP(쉬움 30, 보통 80)와 보통 첫 승 코인 2.
   DOM만 쓴다. 저장 "<학교id>.omok" {w, l, day, coin} . API: K.omok {start(lv), play(i), ai(), win(b,i), game, state} . 이벤트 K.emit("omok", {win}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".omok", N = 11;
  let st = { w: 0, l: 0, day: "", coin: "" }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  const DIRS = [[1, 0], [0, 1], [1, 1], [1, -1]];
  let G = null, css = false;
  function start(lv = 1) { G = { b: Array(N * N).fill(0), lv, turn: 1, over: false, winner: 0, last: -1, moves: 0, line: null }; draw(); return G; }
  function run(b, i, p, dx, dy) { const x = i % N, y = Math.floor(i / N); let n = 0, k = 1; while (true) { const X = x + dx * k, Y = y + dy * k; if (X < 0 || Y < 0 || X >= N || Y >= N || b[Y * N + X] !== p) break; n++; k++; } return n; }
  function win(b, i) { const p = b[i]; if (!p) return null; for (const [dx, dy] of DIRS) { const a = run(b, i, p, dx, dy), c = run(b, i, p, -dx, -dy); if (a + c + 1 >= 5) return [dx, dy, a, c]; } return null; }
  function score(b, i, p) {
    let s = 0; const x = i % N, y = Math.floor(i / N);
    for (const [dx, dy] of DIRS) {
      const a = run(b, i, p, dx, dy), c = run(b, i, p, -dx, -dy), n = a + c + 1;
      const open = [[a + 1, dx, dy], [c + 1, -dx, -dy]].filter(([k, ex, ey]) => { const X = x + ex * k, Y = y + ey * k; return X >= 0 && Y >= 0 && X < N && Y < N && !b[Y * N + X]; }).length;
      s += n >= 5 ? 1e6 : n === 4 ? (open === 2 ? 5e4 : open ? 4000 : 0) : n === 3 ? (open === 2 ? 3000 : open ? 300 : 0) : n === 2 ? (open === 2 ? 120 : open ? 20 : 0) : open;
    }
    return s + (5 - Math.max(Math.abs(x - 5), Math.abs(y - 5))) * .5;
  }
  function ai() {
    if (!G || G.over) return -1; let best = -1, bs = -1; const b = G.b, sloppy = G.lv === 0 && Math.random() < .25;
    for (let i = 0; i < N * N; i++) {
      if (b[i]) continue; let near = false; const x = i % N, y = Math.floor(i / N);
      for (let dy = -2; dy <= 2 && !near; dy++) for (let dx = -2; dx <= 2; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < N && Y < N && b[Y * N + X]) { near = true; break; } }
      if (!near && G.moves) continue;
      const s = score(b, i, 2) * 1.1 + score(b, i, 1) * (sloppy ? .2 : 1) + Math.random();
      if (s > bs) { bs = s; best = i; }
    }
    if (best < 0) best = 60; place(best, 2); return best;
  }
  function place(i, p) {
    G.b[i] = p; G.last = i; G.moves++; const w = win(G.b, i); K.audio?.blip?.(p === 1 ? 520 : 420, .03);
    if (w) { G.line = [i, ...w]; finish(p); } else if (G.moves >= N * N) finish(0); else G.turn = p === 1 ? 2 : 1;
  }
  function play(i) {
    if (!G || G.over || G.turn !== 1 || G.b[i]) return false; place(i, 1); draw();
    if (!G.over) setTimeout(() => { if (G && !G.over && G.turn === 2) { ai(); draw(); } }, 280); return true;
  }
  function finish(p) {
    G.over = true; G.winner = p; const today = new Date().toDateString();
    if (p === 1) {
      st.w++; let msg = L("⚫ 이겼다! 선배가 한 판 더 하자고 한다", "⚫ You win! The senior wants a rematch");
      if (st.day !== today) { st.day = today; const xp = G.lv ? 80 : 30; K.rpg.addXP(xp, L("동아리방 오목", "Club room omok")); msg += ` +${xp} XP`; }
      if (G.lv && st.coin !== today && K.gacha) { st.coin = today; K.gacha.give(2); msg += L(", 코인 2", ", 2 coins"); }
      K.toast(msg, true);
    } else if (p === 2) { st.l++; K.toast(L("⚪ 선배가 이겼다. 복기하면 늘어요", "⚪ The senior wins. Review and you'll improve")); }
    else K.toast(L("판이 꽉 찼다. 무승부", "Board's full. It's a draw"));
    save(); K.emit("omok", { win: p === 1 });
  }
  function draw() {
    const card = document.getElementById("card"); if (!card || !G) return;
    if (!css) { css = true; const s = document.createElement("style"); s.textContent = `.om-g{display:grid;grid-template-columns:repeat(${N},1fr);width:min(330px,82vw);aspect-ratio:1;margin:6px auto;background:#d9b36c;border-radius:6px;padding:4px;box-shadow:inset 0 0 0 2px #a7803d}#hud #card .om-c,.om-c{position:relative;min-height:0;padding:0;border:0;background:transparent;box-shadow:none;aspect-ratio:1;cursor:pointer}.om-c:before{content:"";position:absolute;left:50%;top:0;bottom:0;border-left:1px solid #7a5a26}.om-c:after{content:"";position:absolute;top:50%;left:0;right:0;border-top:1px solid #7a5a26}.om-c i{position:absolute;inset:8%;border-radius:50%;z-index:1}.om-c i.p1{background:radial-gradient(circle at 35% 30%,#666,#111)}.om-c i.p2{background:radial-gradient(circle at 35% 30%,#fff,#cfcfcf)}.om-c i.last{box-shadow:0 0 0 2px #e74c3c}.om-c i.win{box-shadow:0 0 0 2px #ffd447}.om-s{text-align:center;font-size:13.5px}`; document.head.append(s); }
    card.innerHTML = `<h2>⚫ ${L("동아리방 오목", "Club room omok")}</h2><div class="om-s"></div><div class="om-g"></div><div class="row"></div>`;
    const g = card.querySelector(".om-g"), wins = new Set();
    if (G.line) { const [i, dx, dy, a, c] = G.line, x = i % N, y = Math.floor(i / N); for (let k = -c; k <= a; k++) wins.add((y + dy * k) * N + x + dx * k); }
    for (let i = 0; i < N * N; i++) { const b = document.createElement("button"); b.type = "button"; b.className = "om-c"; if (G.b[i]) { const s = document.createElement("i"); s.className = `p${G.b[i]}${i === G.last ? " last" : ""}${wins.has(i) ? " win" : ""}`; b.append(s); } b.onclick = () => play(i); g.append(b); }
    card.querySelector(".om-s").textContent = G.over ? (G.winner === 1 ? L("이겼다!", "You win!") : G.winner === 2 ? L("졌다", "You lost") : L("무승부", "Draw")) : G.turn === 1 ? L(`내 차례(흑). 전적 ${st.w}승 ${st.l}패`, `Your move (black). Record ${st.w}W ${st.l}L`) : L("선배가 생각 중...", "The senior is thinking...");
    const row = card.querySelector(".row");
    [[0, L("쉬움", "Easy")], [1, L("보통", "Normal")]].forEach(([lv, t]) => { const a = document.createElement("button"); a.type = "button"; a.className = G.lv === lv ? "" : "ghost"; a.textContent = (G.moves && !G.over ? L("새 판 ", "New ") : "") + t; a.onclick = () => start(lv); row.append(a); });
    const x = document.createElement("button"); x.type = "button"; x.id = "c-close"; x.textContent = L("닫기", "Close"); x.onclick = () => { G = null; K.closeCard(); }; row.append(x);
    card.hidden = false;
  }
  K.onBuilt(() => {
    if (K.fun) K.fun.add({ id: "omok", icon: "⚫", t: ["동아리방 오목", "Club room omok"], d: ["동아리 선배와 오목 한 판", "A game of omok with a club senior"], cat: "mini", fn: () => start(1), badge: () => st.w ? `${st.w}${L("승", "W")}` : "" });
  });
  K.omok = { start, play, ai, win, score, get game() { return G; }, get state() { return st; } };
})();
