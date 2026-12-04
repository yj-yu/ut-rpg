/* campus-skyline.js: 캠퍼스 스카이라인(빌딩 퍼즐). 줄마다, 칸줄마다 1층부터 N층 건물이 한 번씩. 바깥 숫자는 그쪽에서 바라볼 때 보이는 건물 수(높은 건물이 뒤를 가림).
   판은 무작위 라틴 방진에서 단서를 계산한 뒤, 답이 하나로 남는 동안 단서를 지운다(풀이기로 확인). 4x4, 5x5.
   칸을 누르고 숫자를 고른다(키보드 숫자, 0이나 Backspace로 지움). 하루 첫 완성 XP 40(5x5 +20), 5x5 하루 첫 완성 코인 1.
   저장 "<학교id>.skyline" {w, w5, best5, day, coin} . API: K.skyline {start({lv, seed}), sel(i), put(v), check(), solve(), clues(grid), game, state} . 이벤트 K.emit("skyline", {lv}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".skyline";
  let st = { w: 0, w5: 0, best5: 0, day: "", coin: "" }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let G = null, css = false;
  function rng(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  const vis = a => { let m = 0, n = 0; for (const v of a) if (v > m) { m = v; n++; } return n; };
  function lines(g, N) { // 단서 순서: 위(칸줄 아래로), 아래, 왼쪽(줄), 오른쪽
    const col = c => Array.from({ length: N }, (_, r) => g[r * N + c]), row = r => g.slice(r * N, r * N + N), out = [];
    for (let c = 0; c < N; c++) out.push(col(c)); for (let c = 0; c < N; c++) out.push(col(c).reverse());
    for (let r = 0; r < N; r++) out.push(row(r)); for (let r = 0; r < N; r++) out.push(row(r).reverse());
    return out;
  }
  const clues = (g, N) => lines(g, N).map(vis);
  function count(cl, N, lim) { // 단서(0 = 없음)를 만족하는 답 수, lim에서 멈춤
    const g = Array(N * N).fill(0); let n = 0;
    const okLine = (a, k) => !k || vis(a) === k;
    function rec(i) {
      if (n >= lim) return; if (i === N * N) { n++; return; }
      const r = (i / N) | 0, c = i % N;
      for (let v = 1; v <= N; v++) {
        let bad = false; for (let k = 0; k < c && !bad; k++) if (g[r * N + k] === v) bad = true; for (let k = 0; k < r && !bad; k++) if (g[k * N + c] === v) bad = true; if (bad) continue;
        g[i] = v;
        if (c === N - 1) { const row = g.slice(r * N, r * N + N); if (!okLine(row, cl[2 * N + r]) || !okLine(row.slice().reverse(), cl[3 * N + r])) { g[i] = 0; continue; } }
        else if (cl[2 * N + r]) { const pre = g.slice(r * N, i + 1); if (vis(pre) > cl[2 * N + r]) { g[i] = 0; continue; } }
        if (r === N - 1) { const col = Array.from({ length: N }, (_, k) => g[k * N + c]); if (!okLine(col, cl[c]) || !okLine(col.slice().reverse(), cl[N + c])) { g[i] = 0; continue; } }
        else if (cl[c]) { const pre = Array.from({ length: r + 1 }, (_, k) => g[k * N + c]); if (vis(pre) > cl[c]) { g[i] = 0; continue; } }
        rec(i + 1); g[i] = 0;
      }
    }
    rec(0); return n;
  }
  function make(N, r) {
    for (let t = 0; t < 50; t++) {
      const base = Array.from({ length: N }, (_, i) => i + 1).sort(() => r() - .5), rows = Array.from({ length: N }, (_, i) => i).sort(() => r() - .5), cols = Array.from({ length: N }, (_, i) => i).sort(() => r() - .5);
      const g = []; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) g.push(base[(rows[y] + cols[x]) % N]);
      // 순환 방진을 조금 더 섞는다: 같은 값 두 개 맞바꾸기
      for (let k = 0; k < N * 3; k++) { const a = 1 + Math.floor(r() * N), b = 1 + Math.floor(r() * N); for (let i = 0; i < g.length; i++) g[i] = g[i] === a ? b : g[i] === b ? a : g[i]; }
      const cl = clues(g, N); if (count(cl, N, 2) !== 1) continue;
      const idx = cl.map((_, i) => i).sort(() => r() - .5), keep = N === 4; let gone = 0;
      for (const i of idx) { const v = cl[i]; cl[i] = 0; if (count(cl, N, 2) !== 1) cl[i] = v; else gone++; if (keep && cl.filter(Boolean).length <= N + 3) break; }
      return { g, cl };
    }
    return null;
  }
  function start(o) {
    o = o || {}; const lv = o.lv == null ? (K.funlv ? K.funlv.get("skyline", G ? G.lv : 0) : G ? G.lv : 0) : o.lv, N = 4 + lv, m = make(N, rng(o.seed == null ? (Date.now() & 0xffffff) : o.seed));
    G = { lv, N, sol: m.g, cl: m.cl, b: Array(N * N).fill(0), sel: 0, over: false, t0: Date.now() };
    draw(); return G;
  }
  function sel(i) { if (!G || G.over || i < 0 || i >= G.N * G.N) return false; G.sel = i; paint(); return true; }
  function put(v) { if (!G || G.over || v < 0 || v > G.N) return false; G.b[G.sel] = v; K.audio?.blip?.(400 + v * 60, .02); check(); return true; }
  function check() {
    if (!G || G.over) return false; const N = G.N;
    if (G.b.some(v => !v)) { paint(); return false; }
    const ls = lines(G.b, N); if (!ls.every(a => new Set(a).size === N) || !G.cl.every((k, i) => !k || vis(ls[i]) === k)) { paint(); return false; }
    win(); return true;
  }
  function solve() { if (!G || G.over) return; G.b = G.sol.slice(); check(); }
  function win() {
    G.over = true; const td = new Date().toDateString(), s = Math.round((Date.now() - G.t0) / 1000); st.w++;
    if (G.N === 5) { st.w5++; if (!st.best5 || s < st.best5) st.best5 = s; }
    let msg = L(`🏙️ 스카이라인 완성! ${s}초`, `🏙️ Skyline solved! ${s}s`);
    if (st.day !== td) { st.day = td; const xp = 40 + (G.N === 5 ? 20 : 0); K.rpg.addXP(xp, L("캠퍼스 스카이라인", "Campus skyline")); msg += ` +${xp} XP`; }
    if (G.N === 5 && st.coin !== td && K.gacha) { st.coin = td; K.gacha.give(1); msg += L(", 코인 1", ", 1 coin"); }
    save(); K.toast(msg, true); K.emit("skyline", { lv: G.lv }); paint();
  }
  function paint() {
    const card = document.getElementById("card"); if (!card || !G) return; const N = G.N, ls = lines(G.b, N);
    card.querySelectorAll(".sy-c").forEach(b => { const i = +b.dataset.i, v = G.b[i], r = (i / N) | 0, c = i % N;
      const dup = v && (G.b.filter((w, j) => w === v && ((j / N) | 0) === r).length > 1 || G.b.filter((w, j) => w === v && j % N === c).length > 1);
      b.textContent = v || ""; b.style.setProperty("--h", v ? (v / N) : 0); b.className = "sy-c" + (i === G.sel && !G.over ? " sel" : "") + (dup ? " bad" : "") + (G.over ? " done" : ""); });
    card.querySelectorAll(".sy-k").forEach(e => { const k = +e.dataset.k, a = ls[k], full = a.every(Boolean); e.className = "sy-k" + (full ? (vis(a) === G.cl[k] ? " ok" : " no") : ""); });
    const s = card.querySelector(".sy-s"); if (s) s.textContent = G.over ? L("다 맞혔다! 🎉", "Solved! 🎉") : L(`채운 칸 ${G.b.filter(Boolean).length}/${N * N}`, `Filled ${G.b.filter(Boolean).length}/${N * N}`);
  }
  function draw() {
    const card = document.getElementById("card"); if (!card || !G) return; const N = G.N, M = N + 2;
    if (!css) { css = true; const s = document.createElement("style"); s.textContent = ".sy-g{display:grid;gap:3px;width:min(290px,80vw);margin:6px auto}.sy-k,.sy-e{display:flex;align-items:center;justify-content:center;font:700 15px system-ui;color:#ffd447;aspect-ratio:1}.sy-k.ok{color:#7ee08a}.sy-k.no{color:#ff7a7a}#hud #card .sy-c{aspect-ratio:1;min-height:0;padding:0;border:0;border-radius:6px;font:700 18px system-ui;color:#fff;background:linear-gradient(to top,#5b7ea8 calc(var(--h) * 100%),#2b3646 calc(var(--h) * 100%));box-shadow:none}#hud #card .sy-c.sel{outline:3px solid #ffd447}#hud #card .sy-c.bad{color:#ff8a8a}#hud #card .sy-c.done{background:linear-gradient(to top,#4fae6a calc(var(--h) * 100%),#2b3646 calc(var(--h) * 100%))}.sy-n{display:flex;gap:4px;justify-content:center;flex-wrap:wrap}#hud #card .sy-n button{min-width:40px;min-height:36px;padding:2px 8px;font-size:16px}.sy-s{text-align:center;font-size:13px;min-height:18px}.sy-lv{display:flex;gap:4px;justify-content:center}#hud #card .sy-lv button{min-height:30px;padding:2px 10px}#hud #card .sy-lv button.sel{background:#ffd447;color:#222}"; document.head.append(s); }
    card.innerHTML = `<h2>🏙️ ${L("캠퍼스 스카이라인", "Campus skyline")}</h2><div class="fact"><small>${L(`줄마다, 칸줄마다 1층부터 ${N}층 건물이 하나씩. 바깥 숫자는 그쪽에서 볼 때 보이는 건물 수다(높은 건물이 뒤를 가린다).`, `Each row and column has one building of each height 1 to ${N}. An outside number tells how many buildings you can see from that side (taller ones hide those behind).`)}</small></div><div class="sy-lv"></div><div class="sy-s"></div><div class="sy-g" style="grid-template-columns:repeat(${M},1fr)"></div><div class="sy-n"></div><div class="row"></div>`;
    const lvb = card.querySelector(".sy-lv");
    ["4x4", "5x5"].forEach((t, k) => { const b = document.createElement("button"); b.type = "button"; b.className = "ghost" + (k === G.lv ? " sel" : ""); b.textContent = t; b.onclick = () => start({ lv: k }); lvb.append(b); });
    const g = card.querySelector(".sy-g"), clue = k => { const e = document.createElement("div"); e.className = "sy-k"; e.dataset.k = k; e.textContent = G.cl[k] || ""; return e; }, blank = () => { const e = document.createElement("div"); e.className = "sy-e"; return e; };
    for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) {
      const r = y - 1, c = x - 1;
      if ((y === 0 || y === M - 1) && (x === 0 || x === M - 1)) g.append(blank());
      else if (y === 0) g.append(clue(c)); else if (y === M - 1) g.append(clue(N + c));
      else if (x === 0) g.append(clue(2 * N + r)); else if (x === M - 1) g.append(clue(3 * N + r));
      else { const b = document.createElement("button"); b.type = "button"; b.className = "sy-c"; b.dataset.i = r * N + c; b.onclick = () => sel(r * N + c); g.append(b); }
    }
    const nb = card.querySelector(".sy-n");
    for (let v = 1; v <= N; v++) { const b = document.createElement("button"); b.type = "button"; b.textContent = v; b.onclick = () => put(v); nb.append(b); }
    const e = document.createElement("button"); e.type = "button"; e.className = "ghost"; e.textContent = "⌫"; e.setAttribute("aria-label", L("지우기", "Erase")); e.onclick = () => put(0); nb.append(e);
    const row = card.querySelector(".row");
    const n = document.createElement("button"); n.type = "button"; n.textContent = L("새 판", "New puzzle"); n.onclick = () => start({ lv: G.lv }); row.append(n);
    const x = document.createElement("button"); x.type = "button"; x.id = "c-close"; x.textContent = L("닫기", "Close"); x.onclick = () => { G = null; K.closeCard(); }; row.append(x);
    paint(); card.hidden = false;
  }
  addEventListener("keydown", ev => {
    if (!G || G.over || !document.querySelector("#card .sy-g")) return; const N = G.N, k = ev.key;
    if (/^[0-9]$/.test(k)) { put(+k <= N ? +k : 0); ev.preventDefault(); } else if (k === "Backspace" || k === "Delete") { put(0); ev.preventDefault(); }
    else if (k.startsWith("Arrow")) { const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -N, ArrowDown: N }[k], j = G.sel + d; if (j >= 0 && j < N * N && (Math.abs(d) === N || ((j / N) | 0) === ((G.sel / N) | 0))) sel(j); ev.preventDefault(); }
  });
  K.onBuilt(() => {
    if (K.fun) K.fun.add({ id: "skyline", icon: "🏙️", t: ["캠퍼스 스카이라인", "Campus skyline"], d: ["보이는 건물 수로 층수 맞히기", "Place building heights from the views"], cat: "mini", fn: () => start(), badge: () => st.day === new Date().toDateString() ? "✓" : st.w ? `${st.w}` : "" });
  });
  K.skyline = { start, sel, put, check, solve, clues, get game() { return G; }, get state() { return st; } };
})();
