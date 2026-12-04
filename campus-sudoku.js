/* campus-sudoku.js: 가방 정리 스도쿠. 6x6 칸(2x3 상자 여섯 개)에 여섯 가지 물건(📚 ✏️ ☕ 🎧 💻 📐)을 가로, 세로, 상자마다 하나씩 넣는다.
   판은 정답 하나뿐인 것만 만든다(기본 정답을 섞고 칸을 지우며 풀이가 하나인지 확인). 쉬움 14칸, 보통 20칸, 어려움 24칸을 비운다.
   칸을 누르고 아래 물건을 고른다. 틀린 물건은 빨갛게(겹침 표시). 하루 첫 완성 XP 50(어려움 +20). DOM만 쓴다.
   저장 "<학교id>.sudoku" {w, day, best} . API: K.sudoku {start({lv, seed}), sel(i), put(v), solve(g), game, state} . 이벤트 K.emit("sudoku", {lv, secs}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".sudoku", N = 6, IC = ["📚", "✏️", "☕", "🎧", "💻", "📐"], HOLES = [14, 20, 24];
  let st = { w: 0, day: "", best: 0 }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let G = null, css = false;
  function rng(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function shuf(a, r) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  const box = i => Math.floor(Math.floor(i / N) / 2) * 2 + Math.floor((i % N) / 3);
  function ok(g, i, v) { const y = Math.floor(i / N), x = i % N, b = box(i); for (let k = 0; k < N * N; k++) if (k !== i && g[k] === v && (Math.floor(k / N) === y || k % N === x || box(k) === b)) return false; return true; }
  function count(g, lim) { const i = g.indexOf(0); if (i < 0) return 1; let n = 0; for (let v = 1; v <= N && n < lim; v++) if (ok(g, i, v)) { g[i] = v; n += count(g, lim - n); g[i] = 0; } return n; }
  function solve(g) { g = g.slice(); return count(g, 2) === 1; }
  function gen(lv, r) {
    const base = []; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) base.push((x + (y % 2) * 3 + Math.floor(y / 2)) % N + 1);
    const map = shuf([1, 2, 3, 4, 5, 6], r), bands = shuf([0, 1, 2], r), stacks = shuf([0, 1], r), sol = [];
    const rows = []; bands.forEach(b => shuf([0, 1], r).forEach(k => rows.push(b * 2 + k))); const cols = []; stacks.forEach(s => shuf([0, 1, 2], r).forEach(k => cols.push(s * 3 + k)));
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) sol.push(map[base[rows[y] * N + cols[x]] - 1]);
    const g = sol.slice(); let holes = 0;
    for (const i of shuf([...Array(N * N).keys()], r)) { if (holes >= HOLES[lv]) break; const v = g[i]; g[i] = 0; if (count(g.slice(), 2) === 1) holes++; else g[i] = v; }
    return { sol, g };
  }
  function start(o = {}) {
    const lv = o.lv == null ? (K.funlv ? K.funlv.get("sudoku", G ? G.lv : 1) : G ? G.lv : 1) : o.lv, p = gen(lv, rng(o.seed == null ? (Date.now() & 0xffffff) : o.seed));
    G = { lv, sol: p.sol, fixed: p.g.map(v => !!v), g: p.g.slice(), cur: p.g.indexOf(0), over: false, t0: performance.now() }; draw(); return G;
  }
  function sel(i) { if (!G || G.over) return; G.cur = i; paint(); }
  function put(v) {
    if (!G || G.over || G.cur < 0 || G.fixed[G.cur]) return false; G.g[G.cur] = G.g[G.cur] === v ? 0 : v; K.audio?.blip?.(500 + v * 40, .015);
    if (G.g.every((x, i) => x && ok(G.g, i, x))) finish(); paint(); return true;
  }
  function finish() {
    G.over = true; st.w++; const secs = Math.round((performance.now() - G.t0) / 1000), td = new Date().toDateString();
    let msg = L(`🎒 가방 정리 끝! ${secs}초`, `🎒 Bag packed! ${secs}s`); if (!st.best || secs < st.best) { st.best = secs; msg += L(" (최고)", " (best)"); }
    if (st.day !== td) { st.day = td; const xp = 50 + (G.lv === 2 ? 20 : 0); K.rpg.addXP(xp, L("가방 정리 스도쿠", "Bag sudoku")); msg += ` +${xp} XP`; }
    save(); K.toast(msg, true); K.emit("sudoku", { lv: G.lv, secs });
  }
  function paint() {
    const cs = document.querySelectorAll("#card .su-c"); if (!G || cs.length !== N * N) return;
    cs.forEach((b, i) => { const v = G.g[i]; b.textContent = v ? IC[v - 1] : ""; b.className = "su-c" + (G.fixed[i] ? " fx" : "") + (i === G.cur ? " cur" : "") + (v && !ok(G.g, i, v) ? " bad" : "") + (i % N === 2 ? " br" : "") + (Math.floor(i / N) % 2 === 1 && i < 30 ? " bb" : ""); });
    const s = document.querySelector("#card .su-s"); if (s) s.textContent = G.over ? L("완성!", "Done!") : L(`빈칸 ${G.g.filter(v => !v).length}`, `${G.g.filter(v => !v).length} empty`);
  }
  function draw() {
    const card = document.getElementById("card"); if (!card || !G) return;
    if (!css) { css = true; const s = document.createElement("style"); s.textContent = ".su-g{display:grid;grid-template-columns:repeat(6,1fr);gap:2px;width:min(270px,80vw);margin:6px auto}#hud #card .su-c{min-height:0;aspect-ratio:1;padding:0;border:0;border-radius:4px;background:#2c3a4a;font-size:20px;box-shadow:none}#hud #card .su-c.fx{background:#46586b}#hud #card .su-c.cur{outline:2px solid #ffd447}#hud #card .su-c.bad{background:#8a3a3a}#hud #card .su-c.br{margin-right:4px}#hud #card .su-c.bb{margin-bottom:4px}.su-k{display:flex;gap:4px;justify-content:center;flex-wrap:wrap}#hud #card .su-k button{min-height:40px;width:42px;padding:0;font-size:20px}.su-s{text-align:center;font-size:13px}.su-lv{display:flex;gap:4px;justify-content:center}#hud #card .su-lv button{min-height:30px;padding:2px 10px}#hud #card .su-lv button.sel{background:#ffd447;color:#222}"; document.head.append(s); }
    card.innerHTML = `<h2>🎒 ${L("가방 정리 스도쿠", "Bag sudoku")}</h2><div class="fact"><small>${L("가로, 세로, 굵은 상자마다 여섯 물건이 하나씩.", "Each row, column and box holds all six items once.")}</small></div><div class="su-lv"></div><div class="su-s"></div><div class="su-g"></div><div class="su-k"></div><div class="row"></div>`;
    const lvb = card.querySelector(".su-lv"); [L("쉬움", "Easy"), L("보통", "Normal"), L("어려움", "Hard")].forEach((t, k) => { const b = document.createElement("button"); b.type = "button"; b.className = "ghost" + (k === G.lv ? " sel" : ""); b.textContent = t; b.onclick = () => start({ lv: k }); lvb.append(b); });
    const g = card.querySelector(".su-g"); for (let i = 0; i < N * N; i++) { const b = document.createElement("button"); b.type = "button"; b.className = "su-c"; b.onclick = () => sel(i); g.append(b); }
    const kb = card.querySelector(".su-k"); IC.forEach((ic, k) => { const b = document.createElement("button"); b.type = "button"; b.className = "ghost"; b.textContent = ic; b.onclick = () => put(k + 1); kb.append(b); });
    const row = card.querySelector(".row");
    const n = document.createElement("button"); n.type = "button"; n.textContent = L("새 판", "New puzzle"); n.onclick = () => start({ lv: G.lv }); row.append(n);
    const x = document.createElement("button"); x.type = "button"; x.id = "c-close"; x.textContent = L("닫기", "Close"); x.onclick = () => { G = null; K.closeCard(); }; row.append(x);
    paint(); card.hidden = false;
  }
  addEventListener("keydown", e => {
    if (!G) return; const c = document.getElementById("card"); if (!c || c.hidden || !c.querySelector(".su-g")) { G = null; return; }
    const d = /^Digit([1-6])$/.exec(e.code); if (d) { e.preventDefault(); e.stopImmediatePropagation(); put(+d[1]); return; }
    const mv = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -N, ArrowDown: N }[e.code]; if (mv && G.cur >= 0) { e.preventDefault(); e.stopImmediatePropagation(); sel((G.cur + mv + N * N) % (N * N)); }
  }, true);
  K.onBuilt(() => {
    if (K.fun) K.fun.add({ id: "sudoku", icon: "🎒", t: ["가방 정리 스도쿠", "Bag sudoku"], d: ["여섯 물건을 겹치지 않게 넣는 6x6 퍼즐", "A 6x6 puzzle with six school items"], cat: "mini", fn: () => start(), badge: () => st.day === new Date().toDateString() ? "✓" : st.w ? `${st.w}` : "" });
  });
  K.sudoku = { start, sel, put, solve, get game() { return G; }, get state() { return st; } };
})();
