/* campus-icepath.js: 꽁꽁 언 연못 미끄럼 퍼즐. 얼음 위에서는 한 번 밀면 바위나 가장자리에 막힐 때까지 미끄러진다. 🍵 어묵 국물 칸에 딱 멈추면 성공.
   판은 바위를 무작위로 놓고 멈출 수 있는 자리를 너비 우선 탐색해, 가장 먼(최소 수가 큰) 자리를 목표로 고른다. 7x7(4수 이상), 8x8(6수 이상), 9x9(8수 이상).
   최소 수 그대로 풀면 ⭐⭐⭐. 방향키, WASD, 판을 밀기, 아래 화살표 단추. 하루 첫 성공 XP 40 + 단계x15, 9x9를 최소 수로 풀면 하루 코인 1.
   저장 "<학교id>.icepath" {w, par, day, coin} . API: K.icepath {start({lv, seed}), slide(dx, dy), undo(), reset(), game, state} . 이벤트 K.emit("icepath", {lv, par}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".icepath", MIN = [4, 6, 8], DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  let st = { w: 0, par: 0, day: "", coin: "" }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let G = null, css = false;
  function rng(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function go(rock, N, p, d) { let x = p % N, y = (p / N) | 0; const [dx, dy] = DIRS[d]; while (true) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= N || Y >= N || rock[Y * N + X]) break; x = X; y = Y; } return y * N + x; }
  function make(N, r, need) {
    for (let t = 0; t < 400; t++) {
      const rock = Array(N * N).fill(0); for (let i = 0; i < N * N; i++) if (r() < .17) rock[i] = 1;
      const s = Math.floor(r() * N * N); if (rock[s]) continue;
      const dist = new Map([[s, 0]]), prev = new Map(), q = [s];
      while (q.length) { const p = q.shift(); for (let d = 0; d < 4; d++) { const n = go(rock, N, p, d); if (!dist.has(n)) { dist.set(n, dist.get(p) + 1); prev.set(n, [p, d]); q.push(n); } } }
      let g = s, best = 0; for (const [p, v] of dist) if (v > best) { best = v; g = p; }
      if (best < need) continue;
      const sol = []; let p = g; while (p !== s) { const [a, d] = prev.get(p); sol.unshift(d); p = a; }
      return { rock, s, g, par: best, sol };
    }
    return null;
  }
  function start(o) {
    o = o || {}; const lv = o.lv == null ? (K.funlv ? K.funlv.get("icepath", G ? G.lv : 0) : G ? G.lv : 0) : o.lv, N = 7 + lv, m = make(N, rng(o.seed == null ? (Date.now() & 0xffffff) : o.seed), MIN[lv]);
    G = Object.assign({ lv, N, p: m.s, hist: [], moves: 0, over: false, trail: [] }, m);
    draw(); return G;
  }
  function slide(dx, dy) {
    if (!G || G.over) return false; const d = DIRS.findIndex(([a, b]) => a === dx && b === dy); if (d < 0) return false;
    const n = go(G.rock, G.N, G.p, d); if (n === G.p) { K.audio?.blip?.(160, .04); return false; }
    G.hist.push(G.p); G.trail = [G.p, n]; G.p = n; G.moves++; K.audio?.blip?.(520, .05, "sine", .1, 380);
    if (n === G.g) win(); else paint(); return true;
  }
  function undo() { if (!G || G.over || !G.hist.length) return false; G.p = G.hist.pop(); G.moves++; G.trail = []; paint(); return true; }
  function reset() { if (!G || G.over) return false; if (G.hist.length) G.p = G.hist[0]; G.hist = []; G.moves = 0; G.trail = []; paint(); return true; }
  function win() {
    G.over = true; const td = new Date().toDateString(), par = G.moves <= G.par; st.w++; if (par) st.par++;
    let msg = L(`🍵 도착! ${G.moves}수(최소 ${G.par}수)`, `🍵 Made it! ${G.moves} moves (best ${G.par})`) + (par ? " ⭐⭐⭐" : G.moves <= G.par + 2 ? " ⭐⭐" : " ⭐");
    if (st.day !== td) { st.day = td; const xp = 40 + G.lv * 15; K.rpg.addXP(xp, L("언 연못 미끄럼", "Frozen pond slide")); msg += ` +${xp} XP`; }
    if (G.lv === 2 && par && st.coin !== td && K.gacha) { st.coin = td; K.gacha.give(1); msg += L(", 코인 1", ", 1 coin"); }
    save(); K.toast(msg, true); K.audio?.tune?.([[660, 0, .08], [880, 90, .08], [1320, 180, .2]]); K.emit("icepath", { lv: G.lv, par }); paint();
  }
  function paint() {
    const card = document.getElementById("card"); if (!card || !G) return;
    card.querySelectorAll(".ip-c").forEach((e, i) => { e.className = "ip-c" + (G.rock[i] ? " rock" : "") + (G.trail.includes(i) ? " tr" : ""); e.textContent = i === G.p ? (G.over ? "😊" : "🧑") : i === G.g ? "🍵" : G.rock[i] ? "🪨" : ""; });
    const s = card.querySelector(".ip-s"); if (s) s.textContent = G.over ? L(`성공! ${G.moves}수`, `Solved in ${G.moves}`) : L(`${G.moves}수  (최소 ${G.par}수)`, `${G.moves} moves  (best ${G.par})`);
  }
  function draw() {
    const card = document.getElementById("card"); if (!card || !G) return; const N = G.N;
    if (!css) { css = true; const s = document.createElement("style"); s.textContent = ".ip-g{display:grid;gap:2px;width:min(290px,80vw);margin:6px auto;padding:4px;border-radius:10px;background:#9cc7df;touch-action:none}.ip-c{aspect-ratio:1;display:flex;align-items:center;justify-content:center;border-radius:4px;background:linear-gradient(135deg,#e9f6ff,#c6e3f3);font-size:min(22px,5vw);line-height:1}.ip-c.rock{background:#7d8a96}.ip-c.tr{background:linear-gradient(135deg,#fff,#dff0fb)}.ip-s{text-align:center;font-size:13px;min-height:18px}.ip-pad{display:grid;grid-template-columns:repeat(3,44px);gap:4px;justify-content:center;margin:4px auto}#hud #card .ip-pad button{min-height:40px;padding:0;font-size:18px}.ip-lv{display:flex;gap:4px;justify-content:center}#hud #card .ip-lv button{min-height:30px;padding:2px 10px}#hud #card .ip-lv button.sel{background:#ffd447;color:#222}"; document.head.append(s); }
    card.innerHTML = `<h2>⛸️ ${L("언 연못 미끄럼", "Frozen pond slide")}</h2><div class="fact"><small>${L("한 번 밀면 바위나 가장자리에 막힐 때까지 쭉 미끄러진다. 🍵 칸에 딱 멈추면 성공. 판을 밀거나 방향키를 쓰자.", "One push and you slide until a rock or the edge stops you. Stop exactly on the 🍵. Swipe the board or use the arrow keys.")}</small></div><div class="ip-lv"></div><div class="ip-s"></div><div class="ip-g" style="grid-template-columns:repeat(${N},1fr)"></div><div class="ip-pad"></div><div class="row"></div>`;
    const lvb = card.querySelector(".ip-lv");
    ["7x7", "8x8", "9x9"].forEach((t, k) => { const b = document.createElement("button"); b.type = "button"; b.className = "ghost" + (k === G.lv ? " sel" : ""); b.textContent = t; b.onclick = () => start({ lv: k }); lvb.append(b); });
    const g = card.querySelector(".ip-g"); for (let i = 0; i < N * N; i++) { const e = document.createElement("div"); e.className = "ip-c"; g.append(e); }
    let sx = 0, sy = 0; g.onpointerdown = ev => { sx = ev.clientX; sy = ev.clientY; ev.preventDefault(); };
    g.onpointerup = ev => { const dx = ev.clientX - sx, dy = ev.clientY - sy; if (Math.max(Math.abs(dx), Math.abs(dy)) < 20) return; if (Math.abs(dx) > Math.abs(dy)) slide(Math.sign(dx), 0); else slide(0, Math.sign(dy)); };
    const pad = card.querySelector(".ip-pad");
    [["", null], ["⬆️", [0, -1]], ["", null], ["⬅️", [-1, 0]], ["⬇️", [0, 1]], ["➡️", [1, 0]]].forEach(([t, d]) => { const b = document.createElement(d ? "button" : "span"); if (d) { b.type = "button"; b.className = "ghost"; b.textContent = t; b.onclick = () => slide(d[0], d[1]); } pad.append(b); });
    const row = card.querySelector(".row");
    const u = document.createElement("button"); u.type = "button"; u.className = "ghost"; u.textContent = L("↩ 무르기", "↩ Undo"); u.onclick = undo; row.append(u);
    const rs = document.createElement("button"); rs.type = "button"; rs.className = "ghost"; rs.textContent = L("처음부터", "Restart"); rs.onclick = reset; row.append(rs);
    const n = document.createElement("button"); n.type = "button"; n.textContent = L("새 판", "New pond"); n.onclick = () => start({ lv: G.lv }); row.append(n);
    const x = document.createElement("button"); x.type = "button"; x.id = "c-close"; x.textContent = L("닫기", "Close"); x.onclick = () => { G = null; K.closeCard(); }; row.append(x);
    paint(); card.hidden = false;
  }
  addEventListener("keydown", ev => { if (!G || G.over || !document.querySelector("#card .ip-g")) return; const d = { ArrowUp: [0, -1], w: [0, -1], ArrowDown: [0, 1], s: [0, 1], ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0] }[ev.key]; if (d) { slide(d[0], d[1]); ev.preventDefault(); } else if (ev.key === "z" || ev.key === "Z") undo(); });
  K.onBuilt(() => {
    if (K.fun) K.fun.add({ id: "icepath", icon: "⛸️", t: ["언 연못 미끄럼", "Frozen pond slide"], d: ["미끄러져 국물 칸에 딱 멈추기", "Slide and stop right on the soup"], cat: "mini", fn: () => start(), badge: () => st.day === new Date().toDateString() ? "✓" : st.w ? `${st.w}` : "" });
  });
  K.icepath = { start, slide, undo, reset, get game() { return G; }, get state() { return st; } };
})();
