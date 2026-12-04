/* campus-timetable.js: 시간표 블록. 떨어지는 수업 블록(일곱 가지 모양)을 돌리고 옮겨 줄을 채우면 그 줄이 지워진다(테트리스류).
   한 번에 여러 줄 지우면 점수가 크게 늘고, 10줄마다 빨라진다. ← → 옮기기, ↑ 돌리기, ↓ 빨리, 스페이스 바로 내리기. 휴대폰은 아래 단추.
   하루 첫 판 XP(최대 80), 2000점이면 하루 코인 1. 캔버스 2D 하나. 저장 "<학교id>.timetable" {best, lines, day, coin} .
   API: K.timetable {start({manual, seed}), move(dx), rot(), soft(), hard(), step(ms), stop(), game, state} . 이벤트 K.emit("timetable", {score, lines}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".timetable", C = 10, R = 18, S = 18;
  const SH = [[[0, 1], [1, 1], [2, 1], [3, 1]], [[0, 0], [1, 0], [0, 1], [1, 1]], [[1, 0], [0, 1], [1, 1], [2, 1]], [[1, 0], [2, 0], [0, 1], [1, 1]], [[0, 0], [1, 0], [1, 1], [2, 1]], [[0, 0], [0, 1], [1, 1], [2, 1]], [[2, 0], [0, 1], [1, 1], [2, 1]]];
  const COL = ["#4cc3d9", "#f1c40f", "#9b59b6", "#2ecc71", "#e74c3c", "#3b6fd9", "#e67e22"];
  const SUB = [["미적", "Calc"], ["영어", "Eng"], ["물리", "Phys"], ["화학", "Chem"], ["코딩", "Code"], ["체육", "PE"], ["교양", "Gen"]];
  let st = { best: 0, lines: 0, day: "", coin: "" }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let G = null, raf = 0, last = 0, css = false, rnd = Math.random;
  function rng(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function bag() { const a = [0, 1, 2, 3, 4, 5, 6]; for (let i = 6; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  function start(opt = {}) {
    stop(); rnd = opt.seed != null ? rng(opt.seed) : Math.random;
    G = { b: Array(C * R).fill(-1), q: bag(), cur: null, score: 0, lines: 0, over: false, fall: 0, lock: 0 }; spawn(); draw(); last = performance.now(); if (!opt.manual) raf = requestAnimationFrame(loop); return G;
  }
  function spawn() { if (G.q.length < 2) G.q.push(...bag()); const k = G.q.shift(); G.cur = { k, c: SH[k].map(p => p.slice()), x: 3, y: 0 }; if (!fits(G.cur.c, 3, 0)) end(); }
  const cells = (c, x, y) => c.map(([a, b]) => [a + x, b + y]);
  function fits(c, x, y) { return cells(c, x, y).every(([a, b]) => a >= 0 && a < C && b < R && (b < 0 || G.b[b * C + a] < 0)); }
  function move(dx) { if (!G || G.over) return false; if (fits(G.cur.c, G.cur.x + dx, G.cur.y)) { G.cur.x += dx; render(); return true; } return false; }
  function rot() {
    if (!G || G.over || G.cur.k === 1) return false; const c = G.cur.c, mx = Math.max(...c.map(p => p[0])), my = Math.max(...c.map(p => p[1])), n = Math.max(mx, my);
    const r = c.map(([a, b]) => [n - b, a]); for (const k of [0, -1, 1, -2, 2]) if (fits(r, G.cur.x + k, G.cur.y)) { G.cur.c = r; G.cur.x += k; render(); return true; } return false;
  }
  function soft() { if (!G || G.over) return false; if (fits(G.cur.c, G.cur.x, G.cur.y + 1)) { G.cur.y++; G.score++; render(); return true; } lockDown(); return false; }
  function hard() { if (!G || G.over) return 0; let n = 0; while (fits(G.cur.c, G.cur.x, G.cur.y + 1)) { G.cur.y++; n++; } G.score += n * 2; lockDown(); return n; }
  function lockDown() {
    for (const [a, b] of cells(G.cur.c, G.cur.x, G.cur.y)) if (b >= 0) G.b[b * C + a] = G.cur.k;
    let n = 0; for (let y = R - 1; y >= 0; y--) { let full = true; for (let x = 0; x < C; x++) if (G.b[y * C + x] < 0) { full = false; break; } if (full) { G.b.splice(y * C, C); G.b.unshift(...Array(C).fill(-1)); n++; y++; } }
    if (n) { G.lines += n; const lv = 1 + Math.floor(G.lines / 10); G.score += [0, 100, 300, 500, 800][n] * lv; K.audio?.blip?.(600 + n * 150, .06); } else K.audio?.blip?.(300, .02);
    spawn(); render();
  }
  function step(ms) {
    if (!G || G.over) return; const lv = 1 + Math.floor(G.lines / 10), iv = Math.max(90, 800 - (lv - 1) * 70);
    if ((G.fall += ms) >= iv) { G.fall = 0; if (fits(G.cur.c, G.cur.x, G.cur.y + 1)) G.cur.y++; else lockDown(); }
  }
  function loop(now) { if (!G) return; step(Math.min(100, now - last)); last = now; render(); if (!G.over) raf = requestAnimationFrame(loop); }
  function end() {
    if (!G || G.over) return; G.over = true; const s = G.score, today = new Date().toDateString(); st.lines += G.lines;
    let msg = L(`🗓️ ${s}점, ${G.lines}줄`, `🗓️ ${s} points, ${G.lines} lines`);
    if (s > st.best) { st.best = s; if (s) msg += L(" (최고)", " (best)"); }
    if (st.day !== today && s > 0) { st.day = today; const xp = Math.min(80, 10 + Math.round(s / 40)); K.rpg.addXP(xp, L("시간표 블록", "Timetable blocks")); msg += ` +${xp} XP`; }
    if (s >= 2000 && st.coin !== today && K.gacha) { st.coin = today; K.gacha.give(1); msg += L(", 코인 1", ", 1 coin"); }
    save(); K.toast(msg, s >= 2000); K.emit("timetable", { score: s, lines: G.lines }); setTimeout(() => { if (G && G.over) draw(); }, 600);
  }
  function stop() { cancelAnimationFrame(raf); raf = 0; G = null; }
  function render() {
    const cv = document.querySelector("#card .tt-cv"); if (!cv || !G) return; const x = cv.getContext("2d"), W = C * S, H = R * S;
    x.fillStyle = "#16202b"; x.fillRect(0, 0, W + 80, H); x.strokeStyle = "rgba(255,255,255,.05)";
    for (let i = 1; i < C; i++) { x.beginPath(); x.moveTo(i * S + .5, 0); x.lineTo(i * S + .5, H); x.stroke(); }
    const box = (a, b, k, al = 1) => { x.globalAlpha = al; x.fillStyle = COL[k]; x.fillRect(a * S + 1, b * S + 1, S - 2, S - 2); x.fillStyle = "rgba(255,255,255,.25)"; x.fillRect(a * S + 1, b * S + 1, S - 2, 3); x.globalAlpha = 1; };
    for (let i = 0; i < C * R; i++) if (G.b[i] >= 0) box(i % C, Math.floor(i / C), G.b[i]);
    if (G.cur && !G.over) {
      let gy = G.cur.y; while (fits(G.cur.c, G.cur.x, gy + 1)) gy++;
      for (const [a, b] of cells(G.cur.c, G.cur.x, gy)) if (b >= 0) box(a, b, G.cur.k, .22);
      for (const [a, b] of cells(G.cur.c, G.cur.x, G.cur.y)) if (b >= 0) box(a, b, G.cur.k);
    }
    x.fillStyle = "#223040"; x.fillRect(W, 0, 80, H); x.fillStyle = "#dfe7ef"; x.font = "11px sans-serif"; x.textAlign = "center";
    x.fillText(L("다음", "Next"), W + 40, 16); const nk = G.q[0]; SH[nk].forEach(([a, b]) => { x.fillStyle = COL[nk]; x.fillRect(W + 14 + a * 13, 26 + b * 13, 12, 12); });
    x.fillStyle = "#dfe7ef"; x.fillText(L(SUB[nk][0], SUB[nk][1]), W + 40, 70);
    x.font = "bold 14px sans-serif"; x.fillText(String(G.score), W + 40, 110); x.font = "11px sans-serif"; x.fillText(L(`${G.lines}줄`, `${G.lines} lines`), W + 40, 128); x.fillText(L(`최고 ${st.best}`, `Best ${st.best}`), W + 40, 146);
  }
  function draw() {
    const card = document.getElementById("card"); if (!card || !G) return;
    if (!css) { css = true; const s = document.createElement("style"); s.textContent = ".tt-cv{display:block;margin:4px auto;width:min(260px,64vw);border-radius:8px;touch-action:none}.tt-pad{display:flex;gap:6px;justify-content:center;margin:4px 0}#hud #card .tt-pad button{min-width:44px;min-height:40px;padding:0 10px;font-size:18px}"; document.head.append(s); }
    card.innerHTML = `<h2>🗓️ ${L("시간표 블록", "Timetable blocks")}</h2><canvas class="tt-cv" width="${C * S + 80}" height="${R * S}"></canvas><div class="tt-pad"></div><div class="row"></div>`;
    const pad = card.querySelector(".tt-pad");
    [["◀", () => move(-1)], ["⟳", rot], ["▶", () => move(1)], ["▼", soft], ["⤓", hard]].forEach(([t, f]) => { const b = document.createElement("button"); b.type = "button"; b.className = "ghost"; b.textContent = t; b.onpointerdown = e => { e.preventDefault(); f(); }; b.onclick = e => { if (e.detail === 0) f(); }; pad.append(b); });
    const row = card.querySelector(".row");
    if (G.over) { const a = document.createElement("button"); a.type = "button"; a.textContent = L("다시", "Again"); a.onclick = () => start(); row.append(a); }
    const x = document.createElement("button"); x.type = "button"; x.id = "c-close"; x.textContent = L("닫기", "Close"); x.onclick = () => { stop(); K.closeCard(); }; row.append(x);
    render(); card.hidden = false;
  }
  const KM = { ArrowLeft: () => move(-1), KeyA: () => move(-1), ArrowRight: () => move(1), KeyD: () => move(1), ArrowUp: rot, KeyW: rot, ArrowDown: soft, KeyS: soft, Space: hard };
  const active = () => { const c = document.getElementById("card"); return c && !c.hidden && c.querySelector(".tt-cv"); };
  addEventListener("keydown", e => { if (!G) return; if (!active()) { stop(); return; } const f = KM[e.code]; if (!f) return; e.preventDefault(); e.stopImmediatePropagation(); if (e.code === "Space" && e.repeat) return; f(); }, true);
  addEventListener("keyup", e => { if (G && KM[e.code]) e.stopImmediatePropagation(); }, true);
  K.onFrame(() => { if (G && raf && !active()) stop(); });
  K.onBuilt(() => {
    if (K.fun) K.fun.add({ id: "timetable", icon: "🗓️", t: ["시간표 블록", "Timetable blocks"], d: ["떨어지는 수업 블록으로 줄 채워 지우기", "Fit falling class blocks to clear rows"], cat: "mini", fn: () => start(), badge: () => st.day === new Date().toDateString() ? "" : L("오늘 XP", "XP today") });
  });
  K.timetable = { start, move, rot, soft, hard, step, stop, get game() { return G; }, get state() { return st; } };
})();
