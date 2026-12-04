/* campus-match3.js: 매점 셋 맞추기. 7x7 판의 매점 간식(🍙 🥐 🍩 🧃 🍫 🍪)을 옆 칸과 바꿔 같은 것 셋 이상을 가로나 세로로 이으면 사라지고 위에서 새로 떨어진다(연쇄는 점수 배로).
   한 판 20번 바꾸기. 바꿔도 줄이 안 생기면 되돌아오고 횟수는 안 준다. 칸을 누르고 옆 칸을 누르거나, 칸에서 손가락을 밀어 바꾼다.
   하루 첫 판 XP(최대 70), 1000점이면 하루 코인 1. DOM만 쓴다. 저장 "<학교id>.match3" {best, day, coin} .
   API: K.match3 {start(seed), swap(a,b), find(), game, state} . 이벤트 K.emit("match3", {score}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".match3", N = 7, MOVES = 20, ICO = ["🍙", "🥐", "🍩", "🧃", "🍫", "🍪"];
  let st = { best: 0, day: "", coin: "" }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let G = null, css = false, r = Math.random;
  function rng(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  const rnd = () => Math.floor(r() * ICO.length);
  function find(b = G.b) {
    const hit = new Set();
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const v = b[y * N + x]; if (v < 0) continue;
      if (x <= N - 3 && b[y * N + x + 1] === v && b[y * N + x + 2] === v) { let k = x; while (k < N && b[y * N + k] === v) hit.add(y * N + k++); }
      if (y <= N - 3 && b[(y + 1) * N + x] === v && b[(y + 2) * N + x] === v) { let k = y; while (k < N && b[k * N + x] === v) hit.add(k++ * N + x); }
    }
    return hit;
  }
  function hasMove(b) { for (let i = 0; i < N * N; i++) for (const j of [i + 1, i + N]) { if (j >= N * N || (j === i + 1 && j % N === 0)) continue; const c = b.slice(); [c[i], c[j]] = [c[j], c[i]]; if (find(c).size) return true; } return false; }
  function fresh() { let b; do { b = Array.from({ length: N * N }, rnd); while (find(b).size) for (const i of find(b)) b[i] = rnd(); } while (!hasMove(b)); return b; }
  function start(seed) { r = seed == null ? Math.random : rng(seed); G = { b: fresh(), score: 0, moves: MOVES, sel: -1, over: false, combo: 0, pop: new Set() }; draw(); return G; }
  function settle() {
    let chain = 0, gained = 0;
    for (;;) {
      const hit = find(); if (!hit.size) break; chain++; const pts = hit.size * 10 * chain; gained += pts; G.score += pts; G.pop = hit;
      for (const i of hit) G.b[i] = -1;
      for (let x = 0; x < N; x++) { const col = []; for (let y = N - 1; y >= 0; y--) if (G.b[y * N + x] >= 0) col.push(G.b[y * N + x]); for (let y = N - 1, k = 0; y >= 0; y--, k++) G.b[y * N + x] = k < col.length ? col[k] : rnd(); }
    }
    if (!hasMove(G.b)) { G.b = fresh(); K.toast(L("🔀 더 맞출 게 없어서 섞었다", "🔀 No moves left, reshuffled")); }
    G.combo = chain; return gained;
  }
  function swap(a, b) {
    if (!G || G.over || a === b) return -1; const ax = a % N, ay = Math.floor(a / N), bx = b % N, by = Math.floor(b / N); if (Math.abs(ax - bx) + Math.abs(ay - by) !== 1) return -1;
    [G.b[a], G.b[b]] = [G.b[b], G.b[a]];
    if (!find().size) { [G.b[a], G.b[b]] = [G.b[b], G.b[a]]; K.audio?.blip?.(200, .04); paint(); return 0; }
    G.moves--; const got = settle(); K.audio?.blip?.(600 + Math.min(G.combo, 5) * 120, .05);
    if (G.moves <= 0) end(); paint(); return got;
  }
  function end() {
    G.over = true; const s = G.score, today = new Date().toDateString();
    let msg = L(`🍙 ${s}점`, `🍙 ${s} points`);
    if (s > st.best) { st.best = s; msg += L(" (최고)", " (best)"); }
    if (st.day !== today) { st.day = today; const xp = Math.min(70, 10 + Math.round(s / 30)); K.rpg.addXP(xp, L("매점 셋 맞추기", "Snack match")); msg += ` +${xp} XP`; }
    if (s >= 1000 && st.coin !== today && K.gacha) { st.coin = today; K.gacha.give(1); msg += L(", 코인 1", ", 1 coin"); }
    save(); K.toast(msg, s >= 1000); K.emit("match3", { score: s });
  }
  function tap(i) { if (!G || G.over) return; if (G.sel < 0) { G.sel = i; paint(); return; } const a = G.sel; G.sel = -1; if (swap(a, i) < 0) { G.sel = i === a ? -1 : i; paint(); } }
  function paint() {
    const cs = document.querySelectorAll("#card .m3-c"); if (!G || cs.length !== N * N) return;
    cs.forEach((b, i) => { b.textContent = ICO[G.b[i]] || ""; b.classList.toggle("s", G.sel === i); b.classList.remove("pop"); if (G.pop.has(i)) { void b.offsetWidth; b.classList.add("pop"); } });
    G.pop = new Set();
    const s = document.querySelector("#card .m3-s"); if (s) s.textContent = G.over ? L(`끝! ${G.score}점 (최고 ${st.best})`, `Done! ${G.score} points (best ${st.best})`) : L(`${G.score}점  남은 횟수 ${G.moves}${G.combo > 1 ? `  연쇄 x${G.combo}` : ""}`, `${G.score} pts  ${G.moves} moves left${G.combo > 1 ? `  chain x${G.combo}` : ""}`);
    const row = document.querySelector("#card .m3-row"); if (row && G.over && !row.querySelector(".again")) { const a = document.createElement("button"); a.type = "button"; a.className = "again"; a.textContent = L("다시", "Again"); a.onclick = () => start(); row.prepend(a); }
  }
  function draw() {
    const card = document.getElementById("card"); if (!card || !G) return;
    if (!css) { css = true; const s = document.createElement("style"); s.textContent = `.m3-g{display:grid;grid-template-columns:repeat(${N},1fr);gap:3px;width:min(320px,84vw);margin:6px auto;touch-action:none}#hud #card .m3-c,.m3-c{min-height:0;aspect-ratio:1;padding:0;border:0;border-radius:8px;background:#26343f;font-size:24px;line-height:1;box-shadow:none}#hud #card .m3-c.s{background:#ffd447}.m3-c.pop{animation:m3p .25s ease-out}@keyframes m3p{from{transform:scale(1.35)}to{transform:scale(1)}}.m3-s{text-align:center;font-size:13.5px}`; document.head.append(s); }
    card.innerHTML = `<h2>🍙 ${L("매점 셋 맞추기", "Snack match")}</h2><div class="m3-s"></div><div class="m3-g"></div><div class="row m3-row"></div>`;
    const g = card.querySelector(".m3-g");
    for (let i = 0; i < N * N; i++) {
      const b = document.createElement("button"); b.type = "button"; b.className = "m3-c"; let sx = 0, sy = 0, down = false;
      b.onpointerdown = e => { down = true; sx = e.clientX; sy = e.clientY; };
      b.onpointerup = e => { if (!down) return; down = false; const dx = e.clientX - sx, dy = e.clientY - sy; if (Math.hypot(dx, dy) > 18) { const x = i % N, y = Math.floor(i / N); let j = -1; if (Math.abs(dx) > Math.abs(dy)) { if (dx > 0 && x < N - 1) j = i + 1; if (dx < 0 && x > 0) j = i - 1; } else { if (dy > 0 && y < N - 1) j = i + N; if (dy < 0 && y > 0) j = i - N; } if (j >= 0) { G.sel = -1; swap(i, j); } } else tap(i); };
      g.append(b);
    }
    const x = document.createElement("button"); x.type = "button"; x.id = "c-close"; x.textContent = L("닫기", "Close"); x.onclick = () => { G = null; K.closeCard(); }; card.querySelector(".row").append(x);
    paint(); card.hidden = false;
  }
  K.onBuilt(() => {
    if (K.fun) K.fun.add({ id: "match3", icon: "🍙", t: ["매점 셋 맞추기", "Snack match"], d: ["간식을 바꿔 셋 이상 잇기, 20번 안에", "Swap snacks to line up three or more, 20 moves"], cat: "mini", fn: () => start(), badge: () => st.day === new Date().toDateString() ? "" : L("오늘 XP", "XP today") });
  });
  K.match3 = { start, swap, find, tap, get game() { return G; }, get state() { return st; } };
})();
