/* campus-maze.js: 정전된 지하 강의동 탈출. 불 꺼진 지하 복도(무작위 미로)를 손전등(둘레 몇 칸만 보임)으로 다니며 🔑 열쇠 셋을 모으고 🚪 비상구로 나간다.
   지나간 칸은 흐릿하게 지도에 남는다. 가끔 🔋를 주우면 손전등이 잠깐 넓어진다. 미로 크기는 쉬움 9x9, 보통 13x13, 어려움 17x17(칸 수, 벽 포함 아님).
   화살표, WASD, 밀기(스와이프), 화면 단추. 하루 첫 탈출 XP 50(어려움 +20). 캔버스 2D 하나.
   저장 "<학교id>.maze" {w, day, best} . API: K.maze {start({lv, seed}), move(dx,dy), path(), game, state} . 이벤트 K.emit("maze", {lv, secs}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".maze", SZ = [9, 13, 17], PX = 300;
  let st = { w: 0, day: "", best: 0 }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let G = null, css = false;
  function rng(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  // 칸 (cx,cy)는 격자 (2cx+1, 2cy+1). 격자 값 1 = 벽.
  function start(o = {}) {
    const lv = o.lv == null ? (K.funlv ? K.funlv.get("maze", G ? G.lv : 1) : G ? G.lv : 1) : o.lv, n = SZ[lv], N = 2 * n + 1, r = rng(o.seed == null ? (Date.now() & 0xffffff) : o.seed), g = Array(N * N).fill(1), seen = new Set([0]), stack = [0];
    g[N + 1] = 0;
    while (stack.length) {
      const c = stack[stack.length - 1], cx = c % n, cy = Math.floor(c / n), opt = [];
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = cx + dx, ny = cy + dy; if (nx >= 0 && ny >= 0 && nx < n && ny < n && !seen.has(ny * n + nx)) opt.push([nx, ny, dx, dy]); }
      if (!opt.length) { stack.pop(); continue; }
      const [nx, ny, dx, dy] = opt[Math.floor(r() * opt.length)]; g[(2 * cy + 1 + dy) * N + 2 * cx + 1 + dx] = 0; g[(2 * ny + 1) * N + 2 * nx + 1] = 0; seen.add(ny * n + nx); stack.push(ny * n + nx);
    }
    for (let k = 0; k < n; k++) { const x = 1 + Math.floor(r() * (N - 2)), y = 1 + Math.floor(r() * (N - 2)); if ((x + y) % 2 && g[y * N + x]) g[y * N + x] = 0; } // 고리 몇 개
    const cells = []; for (let y = 1; y < N; y += 2) for (let x = 1; x < N; x += 2) cells.push(y * N + x);
    const far = cells.filter(i => (i % N) + Math.floor(i / N) > N * .6), pick = arr => arr.splice(Math.floor(r() * arr.length), 1)[0];
    const exit = (N - 2) * N + N - 2, pool = far.filter(i => i !== exit), keys = new Set([pick(pool), pick(pool), pick(pool)]), bats = new Set([pick(pool), pick(pool)]);
    G = { lv, n, N, g, p: N + 1, exit, keys, bats, got: 0, vis: new Set([N + 1]), light: 0, moves: 0, over: false, t0: performance.now() }; look(); draw(); return G;
  }
  const rad = () => G.light > 0 ? 5.5 : 3.3;
  function look() { const { N, p } = G, px = p % N, py = Math.floor(p / N), R = Math.ceil(rad()); for (let y = py - R; y <= py + R; y++) for (let x = px - R; x <= px + R; x++) if (x >= 0 && y >= 0 && x < N && y < N && Math.hypot(x - px, y - py) <= rad()) G.vis.add(y * N + x); }
  function move(dx, dy) {
    if (!G || G.over) return false; const { N } = G, n = G.p + dy * N + dx; if (G.g[n]) return false;
    G.p = n; G.moves++; if (G.light > 0) G.light--; K.audio?.blip?.(300, .008);
    if (G.keys.has(n)) { G.keys.delete(n); G.got++; K.audio?.blip?.(1100, .03); K.toast(L(`🔑 열쇠 ${G.got}/3`, `🔑 Key ${G.got}/3`)); }
    if (G.bats.has(n)) { G.bats.delete(n); G.light = 40; K.audio?.blip?.(900, .03); K.toast(L("🔋 손전등이 밝아졌다", "🔋 Flashlight boosted")); }
    if (n === G.exit && G.got >= 3) finish(); else if (n === G.exit) K.toast(L(`🚪 잠겼다. 열쇠가 ${3 - G.got}개 더 필요해`, `🚪 Locked. ${3 - G.got} more keys needed`));
    look(); render(); return true;
  }
  function path(a, b) { const { N, g } = G, prev = new Map([[a, -1]]), q = [a]; while (q.length) { const c = q.shift(); if (c === b) break; for (const d of [1, -1, N, -N]) { const nn = c + d; if (!g[nn] && !prev.has(nn)) { prev.set(nn, c); q.push(nn); } } } const out = []; for (let c = b; c !== -1 && prev.has(c); c = prev.get(c)) out.unshift(c); return out; }
  function finish() {
    G.over = true; st.w++; const secs = Math.round((performance.now() - G.t0) / 1000), td = new Date().toDateString();
    let msg = L(`🚪 탈출! ${secs}초, ${G.moves}걸음`, `🚪 Escaped! ${secs}s, ${G.moves} steps`); if (!st.best || secs < st.best) { st.best = secs; msg += L(" (최고)", " (best)"); }
    if (st.day !== td) { st.day = td; const xp = 50 + (G.lv === 2 ? 20 : 0); K.rpg.addXP(xp, L("지하 강의동 탈출", "Basement escape")); msg += ` +${xp} XP`; }
    save(); K.toast(msg, true); K.emit("maze", { lv: G.lv, secs });
  }
  function render() {
    const cv = document.querySelector("#card .mz-cv"); if (!cv || !G) return; const x = cv.getContext("2d"), { N, p } = G, c = PX / N, px = p % N, py = Math.floor(p / N), R = rad();
    x.fillStyle = "#07090c"; x.fillRect(0, 0, PX, PX);
    for (const i of G.vis) { const X = i % N, Y = Math.floor(i / N), d = Math.hypot(X - px, Y - py), near = d <= R; x.fillStyle = G.g[i] ? (near ? "#5a6270" : "#262b33") : (near ? "#c9bfa7" : "#3d3a33"); x.fillRect(X * c, Y * c, c + .5, c + .5); }
    if (G.over || G.vis.has(G.exit)) { x.font = `${c * 1.1}px sans-serif`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("🚪", (G.exit % N) * c + c / 2, Math.floor(G.exit / N) * c + c / 2); }
    x.font = `${c * 1.05}px sans-serif`; x.textAlign = "center"; x.textBaseline = "middle";
    for (const k of G.keys) if (G.vis.has(k) && Math.hypot(k % N - px, Math.floor(k / N) - py) <= R) x.fillText("🔑", (k % N) * c + c / 2, Math.floor(k / N) * c + c / 2);
    for (const k of G.bats) if (G.vis.has(k) && Math.hypot(k % N - px, Math.floor(k / N) - py) <= R) x.fillText("🔋", (k % N) * c + c / 2, Math.floor(k / N) * c + c / 2);
    const gr = x.createRadialGradient(px * c + c / 2, py * c + c / 2, c, px * c + c / 2, py * c + c / 2, c * (R + 1)); gr.addColorStop(0, "rgba(255,230,150,.18)"); gr.addColorStop(1, "rgba(255,230,150,0)"); x.fillStyle = gr; x.fillRect(0, 0, PX, PX);
    x.font = `${c * 1.2}px sans-serif`; x.fillText("🧑‍🎓", px * c + c / 2, py * c + c / 2);
    const s = document.querySelector("#card .mz-s"); if (s) s.textContent = G.over ? L("탈출 성공!", "You escaped!") : L(`🔑 ${G.got}/3  걸음 ${G.moves}${G.light > 0 ? "  🔋" : ""}`, `🔑 ${G.got}/3  ${G.moves} steps${G.light > 0 ? "  🔋" : ""}`);
  }
  function draw() {
    const card = document.getElementById("card"); if (!card || !G) return;
    if (!css) { css = true; const s = document.createElement("style"); s.textContent = ".mz-cv{display:block;margin:6px auto;width:min(300px,78vw);border-radius:8px;touch-action:none}.mz-s{text-align:center;font-size:13px}.mz-lv{display:flex;gap:4px;justify-content:center}#hud #card .mz-lv button{min-height:30px;padding:2px 10px}#hud #card .mz-lv button.sel{background:#ffd447;color:#222}.mz-pad{display:grid;grid-template-columns:repeat(3,44px);gap:4px;justify-content:center;margin:4px 0}#hud #card .mz-pad button{min-height:38px;padding:0;font-size:18px}"; document.head.append(s); }
    card.innerHTML = `<h2>🔦 ${L("지하 강의동 탈출", "Basement escape")}</h2><div class="fact"><small>${L("정전이다! 손전등으로 🔑 셋을 찾아 🚪 비상구로.", "Power cut! Find 3 🔑 by flashlight, then the 🚪 exit.")}</small></div><div class="mz-lv"></div><div class="mz-s"></div><canvas class="mz-cv" width="${PX}" height="${PX}"></canvas><div class="mz-pad"></div><div class="row"></div>`;
    const lvb = card.querySelector(".mz-lv"); [L("쉬움", "Easy"), L("보통", "Normal"), L("어려움", "Hard")].forEach((t, k) => { const b = document.createElement("button"); b.type = "button"; b.className = "ghost" + (k === G.lv ? " sel" : ""); b.textContent = t; b.onclick = () => start({ lv: k }); lvb.append(b); });
    const cv = card.querySelector(".mz-cv"); let sx = 0, sy = 0; cv.onpointerdown = e => { sx = e.clientX; sy = e.clientY; }; cv.onpointerup = e => { const dx = e.clientX - sx, dy = e.clientY - sy; if (Math.hypot(dx, dy) < 18) return; if (Math.abs(dx) > Math.abs(dy)) move(Math.sign(dx), 0); else move(0, Math.sign(dy)); };
    const pad = card.querySelector(".mz-pad"); [["", null], ["▲", [0, -1]], ["", null], ["◀", [-1, 0]], ["▼", [0, 1]], ["▶", [1, 0]]].forEach(([t, d]) => { const b = document.createElement("button"); b.type = "button"; b.className = "ghost"; b.textContent = t; if (d) { let rep = 0; b.onpointerdown = e => { e.preventDefault(); move(d[0], d[1]); rep = setInterval(() => move(d[0], d[1]), 140); }; b.onpointerup = b.onpointerleave = b.onpointercancel = () => clearInterval(rep); } else b.style.visibility = "hidden"; pad.append(b); });
    const row = card.querySelector(".row");
    const nb = document.createElement("button"); nb.type = "button"; nb.textContent = L("새 미로", "New maze"); nb.onclick = () => start({ lv: G.lv }); row.append(nb);
    const c = document.createElement("button"); c.type = "button"; c.id = "c-close"; c.textContent = L("닫기", "Close"); c.onclick = () => { G = null; K.closeCard(); }; row.append(c);
    render(); card.hidden = false;
  }
  const KM = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] };
  addEventListener("keydown", e => { if (!G) return; const c = document.getElementById("card"); if (!c || c.hidden || !c.querySelector(".mz-cv")) { G = null; return; } const m = KM[e.code]; if (!m) return; e.preventDefault(); e.stopImmediatePropagation(); move(m[0], m[1]); }, true);
  addEventListener("keyup", e => { if (G && KM[e.code]) e.stopImmediatePropagation(); }, true);
  K.onBuilt(() => {
    if (K.fun) K.fun.add({ id: "maze", icon: "🔦", t: ["지하 강의동 탈출", "Basement escape"], d: ["손전등으로 열쇠 찾아 미로 탈출", "Find keys by flashlight and escape the maze"], cat: "mini", fn: () => start(), badge: () => st.day === new Date().toDateString() ? "✓" : st.w ? `${st.w}` : "" });
  });
  K.maze = { start, move, path: (a, b) => G ? path(a, b) : [], get game() { return G; }, get state() { return st; } };
})();
