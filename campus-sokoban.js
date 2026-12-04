/* campus-sokoban.js: 강의실 책상 밀기(소코반). 시험 전 강의실, 📦 책상을 밀어 ✕ 자리에 모두 맞춘다. 밀 수만 있고 당길 수는 없다. 여섯 판, 차례로 열린다.
   화살표, WASD, 판 위 밀기, 아래 단추로 움직인다. ↶ 한 수 되돌리기, ⟲ 처음부터. 판을 처음 깰 때 XP(20 + 판 번호 x 10), 판마다 최소 걸음 기록.
   판은 직접 만든 것이고 모두 풀 수 있는지 너비 우선 탐색으로 확인했다(최단 1, 5, 11, 14, 16, 21걸음). DOM만 쓴다.
   저장 "<학교id>.sokoban" {cleared:[], best:{}} . API: K.sokoban {start(lv), move(dx,dy), undo(), LEVELS, game, state} . 이벤트 K.emit("sokoban", {lv, steps}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".sokoban";
  const LEVELS = [
    ["#####", "#@$.#", "#####"],
    ["######", "#@   #", "# $$ #", "# .. #", "######"],
    ["#######", "#  .  #", "# $$$ #", "#. @ .#", "#  #  #", "#######"],
    ["#######", "#.  @ #", "#$$ # #", "#.    #", "#######"],
    ["######", "#    #", "# #@ #", "# $* #", "# .* #", "#    #", "######"],
    ["########", "#  .   #", "# $#$  #", "#. @ $.#", "# $#   #", "#  .   #", "########"],
  ];
  let st = { cleared: [], best: {} }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let G = null, css = false;
  function start(lv) {
    if (lv == null) lv = Math.min(LEVELS.length - 1, st.cleared.length); const rows = LEVELS[lv], H = rows.length, W = Math.max(...rows.map(r => r.length));
    const wall = [], goal = new Set(), box = new Set(); let p = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = rows[y][x] || " ", i = y * W + x; wall[i] = c === "#"; if (c === "@" || c === "+") p = i; if (c === "$" || c === "*") box.add(i); if (c === "." || c === "*" || c === "+") goal.add(i); }
    G = { lv, W, H, wall, goal, box, p, steps: 0, hist: [], over: false }; draw(); return G;
  }
  function move(dx, dy) {
    if (!G || G.over) return false; const d = dy * G.W + dx, n = G.p + d; if (G.wall[n]) return false;
    let pushed = false; if (G.box.has(n)) { const m = n + d; if (G.wall[m] || G.box.has(m)) return false; G.hist.push([G.p, n, m]); G.box.delete(n); G.box.add(m); pushed = true; } else G.hist.push([G.p]);
    G.p = n; G.steps++; K.audio?.blip?.(pushed ? 300 : 500, .015);
    if ([...G.box].every(b => G.goal.has(b))) finish(); paint(); return true;
  }
  function undo() { if (!G || G.over || !G.hist.length) return false; const h = G.hist.pop(); G.p = h[0]; if (h.length > 1) { G.box.delete(h[2]); G.box.add(h[1]); } G.steps--; paint(); return true; }
  function finish() {
    G.over = true; const lv = G.lv, first = !st.cleared.includes(lv); if (first) st.cleared.push(lv);
    const best = !st.best[lv] || G.steps < st.best[lv]; if (best) st.best[lv] = G.steps;
    let msg = L(`📦 ${lv + 1}판 깼다! ${G.steps}걸음${best ? " (최고)" : ""}`, `📦 Level ${lv + 1} cleared! ${G.steps} steps${best ? " (best)" : ""}`);
    if (first) { const xp = 20 + lv * 10; K.rpg.addXP(xp, L("강의실 책상 밀기", "Desk push")); msg += ` +${xp} XP`; }
    save(); K.toast(msg, true); K.emit("sokoban", { lv, steps: G.steps });
  }
  function paint() {
    const cs = document.querySelectorAll("#card .sk-c"); if (!G || cs.length !== G.W * G.H) return;
    cs.forEach((b, i) => { const w = G.wall[i], bx = G.box.has(i), gl = G.goal.has(i); b.className = "sk-c" + (w ? " w" : "") + (gl ? " g" : "") + (bx && gl ? " ok" : ""); b.textContent = G.p === i ? "🧑‍🎓" : bx ? "📦" : gl ? "✕" : ""; });
    const s = document.querySelector("#card .sk-s"); if (s) s.textContent = G.over ? L(`${G.lv + 1}판 완성! ${G.steps}걸음`, `Level ${G.lv + 1} done! ${G.steps} steps`) : L(`${G.lv + 1}/${LEVELS.length}판  ${G.steps}걸음${st.best[G.lv] ? `  최고 ${st.best[G.lv]}` : ""}`, `Level ${G.lv + 1}/${LEVELS.length}  ${G.steps} steps${st.best[G.lv] ? `  best ${st.best[G.lv]}` : ""}`);
    const nx = document.querySelector("#card .sk-next"); if (nx) nx.hidden = !(G.over && G.lv + 1 < LEVELS.length);
  }
  function draw() {
    const card = document.getElementById("card"); if (!card || !G) return;
    if (!css) { css = true; const s = document.createElement("style"); s.textContent = ".sk-g{display:grid;gap:2px;margin:6px auto;touch-action:none}#hud #card .sk-c,.sk-c{min-height:0;aspect-ratio:1;padding:0;border:0;border-radius:4px;background:#cdbb98;color:#a0472e;font:700 16px/1 sans-serif;box-shadow:none;display:flex;align-items:center;justify-content:center}#hud #card .sk-c.w{background:#4a5560}#hud #card .sk-c.g{background:#e3d3ad}#hud #card .sk-c.ok{background:#8fd19e}.sk-s{text-align:center;font-size:13px}.sk-pad{display:grid;grid-template-columns:repeat(3,44px);gap:4px;justify-content:center;margin:4px 0}#hud #card .sk-pad button{min-height:40px;padding:0;font-size:18px}"; document.head.append(s); }
    card.innerHTML = `<h2>📦 ${L("강의실 책상 밀기", "Desk push")}</h2><div class="sk-s"></div><div class="sk-g"></div><div class="sk-pad"></div><div class="row"></div>`;
    const g = card.querySelector(".sk-g"); g.style.gridTemplateColumns = `repeat(${G.W},1fr)`; g.style.width = `min(${G.W * 40}px,86vw)`;
    for (let i = 0; i < G.W * G.H; i++) { const b = document.createElement("div"); b.className = "sk-c"; g.append(b); }
    let sx = 0, sy = 0; g.onpointerdown = e => { sx = e.clientX; sy = e.clientY; }; g.onpointerup = e => { const dx = e.clientX - sx, dy = e.clientY - sy; if (Math.hypot(dx, dy) < 20) return; if (Math.abs(dx) > Math.abs(dy)) move(Math.sign(dx), 0); else move(0, Math.sign(dy)); };
    const pad = card.querySelector(".sk-pad");
    [["↶", undo], ["▲", () => move(0, -1)], ["⟲", () => start(G.lv)], ["◀", () => move(-1, 0)], ["▼", () => move(0, 1)], ["▶", () => move(1, 0)]].forEach(([t, f]) => { const b = document.createElement("button"); b.type = "button"; b.className = "ghost"; b.textContent = t; b.onclick = f; pad.append(b); });
    const row = card.querySelector(".row");
    const n = document.createElement("button"); n.type = "button"; n.className = "sk-next"; n.textContent = L("다음 판", "Next level"); n.onclick = () => start(G.lv + 1); row.append(n);
    if (st.cleared.length) { const sel = document.createElement("button"); sel.type = "button"; sel.className = "ghost"; sel.textContent = L("판 고르기", "Levels"); sel.onclick = () => start((G.lv + 1) % Math.min(LEVELS.length, st.cleared.length + 1)); row.append(sel); }
    const x = document.createElement("button"); x.type = "button"; x.id = "c-close"; x.textContent = L("닫기", "Close"); x.onclick = () => { G = null; K.closeCard(); }; row.append(x);
    paint(); card.hidden = false;
  }
  const KM = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] };
  addEventListener("keydown", e => {
    if (!G) return; const c = document.getElementById("card"); if (!c || c.hidden || !c.querySelector(".sk-g")) { G = null; return; }
    if (e.code === "KeyZ" || e.code === "Backspace") { e.preventDefault(); e.stopImmediatePropagation(); undo(); return; }
    const m = KM[e.code]; if (!m) return; e.preventDefault(); e.stopImmediatePropagation(); move(m[0], m[1]);
  }, true);
  addEventListener("keyup", e => { if (G && KM[e.code]) e.stopImmediatePropagation(); }, true);
  K.onBuilt(() => {
    if (K.fun) K.fun.add({ id: "sokoban", icon: "📦", t: ["강의실 책상 밀기", "Desk push"], d: ["책상을 밀어 자리에 맞추는 퍼즐 여섯 판", "Push desks onto their spots, six puzzles"], cat: "mini", fn: () => start(), badge: () => st.cleared.length < LEVELS.length ? `${st.cleared.length}/${LEVELS.length}` : "✓" });
  });
  K.sokoban = { start, move, undo, LEVELS, get game() { return G; }, get state() { return st; } };
})();
