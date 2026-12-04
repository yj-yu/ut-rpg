/* campus-connect4.js: 사물함 사목(커넥트 포). 7칸 6층 세로 사물함에 위에서 가방을 넣으면 맨 아래 빈 칸까지 내려간다. 가로, 세로, 대각선으로 넷을 먼저 잇는 쪽이 이긴다. 나는 🎒(먼저), 선배는 🧳.
   선배: 쉬움은 바로 이기는 수와 막는 수만 보고 나머지는 아무 데나, 보통은 2수 앞, 어려움은 5수 앞까지(알파베타, 가운데 선호, 셋 이은 줄에 점수).
   하루 첫 승 XP 40(어려움 +30), 어려움 하루 첫 승 코인 1. DOM만 쓴다. 저장 "<학교id>.connect4" {w, l, d, day, coin, hard} .
   API: K.connect4 {start({lv, fast}), drop(col), win(b), game, state} . 이벤트 K.emit("connect4", {win, draw}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".connect4", C = 7, R = 6, DEP = [0, 2, 5];
  let st = { w: 0, l: 0, d: 0, day: "", coin: "", hard: 0 }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let G = null, css = false, tm = 0;
  const at = (b, c, r) => b[r * C + c]; // r 0 = 맨 아래
  const LINES = []; for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) for (const [dc, dr] of [[1, 0], [0, 1], [1, 1], [1, -1]]) { const e = [c + 3 * dc, r + 3 * dr]; if (e[0] < C && e[1] >= 0 && e[1] < R) LINES.push([0, 1, 2, 3].map(k => (r + k * dr) * C + c + k * dc)); }
  function win(b) { for (const l of LINES) { const v = b[l[0]]; if (v && v === b[l[1]] && v === b[l[2]] && v === b[l[3]]) return l; } return null; }
  const rowOf = (b, c) => { for (let r = 0; r < R; r++) if (!at(b, c, r)) return r; return -1; };
  const ORDER = [3, 2, 4, 1, 5, 0, 6];
  function heur(b) { let s = 0; for (const l of LINES) { let a = 0, h = 0; for (const i of l) { if (b[i] === 2) a++; else if (b[i] === 1) h++; } if (a && !h) s += a === 3 ? 6 : a === 2 ? 2 : 0; else if (h && !a) s -= h === 3 ? 7 : h === 2 ? 2 : 0; } for (let r = 0; r < R; r++) { if (b[r * C + 3] === 2) s += 2; else if (b[r * C + 3] === 1) s -= 2; } return s; }
  function ab(b, d, a, be, p) {
    const w = win(b); if (w) return b[w[0]] === 2 ? 1000 + d : -1000 - d; if (!d) return heur(b); let any = false;
    if (p === 2) { let v = -1e9; for (const c of ORDER) { const r = rowOf(b, c); if (r < 0) continue; any = true; b[r * C + c] = 2; v = Math.max(v, ab(b, d - 1, a, be, 1)); b[r * C + c] = 0; a = Math.max(a, v); if (a >= be) break; } return any ? v : 0; }
    let v = 1e9; for (const c of ORDER) { const r = rowOf(b, c); if (r < 0) continue; any = true; b[r * C + c] = 1; v = Math.min(v, ab(b, d - 1, a, be, 2)); b[r * C + c] = 0; be = Math.min(be, v); if (a >= be) break; } return any ? v : 0;
  }
  function aiCol() {
    const b = G.b, ok = ORDER.filter(c => rowOf(b, c) >= 0);
    for (const p of [2, 1]) for (const c of ok) { const r = rowOf(b, c); b[r * C + c] = p; const w = win(b); b[r * C + c] = 0; if (w) return c; }
    if (!DEP[G.lv]) return ok[Math.floor(Math.random() * ok.length)];
    let best = ok[0], bv = -1e9; for (const c of ok) { const r = rowOf(b, c); b[r * C + c] = 2; const v = ab(b, DEP[G.lv] - 1, -1e9, 1e9, 1) + Math.random() * .5; b[r * C + c] = 0; if (v > bv) { bv = v; best = c; } }
    return best;
  }
  function start(o) { o = o || {}; clearTimeout(tm); const lv = o.lv == null ? (K.funlv ? K.funlv.get("connect4", G ? G.lv : 1) : G ? G.lv : 1) : o.lv; G = { lv, b: Array(C * R).fill(0), turn: 1, over: false, line: null, last: -1, fast: !!o.fast }; draw(); return G; }
  function put(c, p) { const r = rowOf(G.b, c); if (r < 0) return false; G.b[r * C + c] = p; G.last = r * C + c; K.audio?.blip?.(p === 1 ? 520 : 360, .015); const w = win(G.b); if (w) { G.line = w; end(p === 1, false); } else if (!G.b.includes(0)) end(false, true); return true; }
  function drop(c) {
    if (!G || G.over || G.turn !== 1 || !put(c, 1)) return false;
    if (!G.over) { G.turn = 2; const go = () => { if (!G || G.over) return; put(aiCol(), 2); G.turn = 1; paint(); }; if (G.fast) go(); else tm = setTimeout(go, 420); }
    paint(); return true;
  }
  function end(w, dr) {
    G.over = true; const td = new Date().toDateString(); let msg;
    if (w) { st.w++; if (G.lv === 2) st.hard++; msg = L("🎒 넷을 이었다! 승리", "🎒 Four in a row! You win");
      if (st.day !== td) { st.day = td; const xp = 40 + (G.lv === 2 ? 30 : 0); K.rpg.addXP(xp, L("사물함 사목", "Locker four")); msg += ` +${xp} XP`; }
      if (G.lv === 2 && st.coin !== td && K.gacha) { st.coin = td; K.gacha.give(1); msg += L(", 코인 1", ", 1 coin"); } }
    else if (dr) { st.d++; msg = L("사물함이 꽉 찼다. 비김", "Lockers full. Draw"); }
    else { st.l++; msg = L("선배가 먼저 넷을 이었다", "The senior connected four first"); }
    save(); K.toast(msg, w); K.emit("connect4", { win: w, draw: dr });
  }
  function paint() {
    const card = document.getElementById("card"); if (!card || !G) return; const ln = new Set(G.line || []);
    card.querySelectorAll(".c4-x").forEach(el => { const i = +el.dataset.i, v = G.b[i]; el.textContent = v === 1 ? "🎒" : v === 2 ? "🧳" : ""; el.className = "c4-x" + (ln.has(i) ? " win" : "") + (G.last === i ? " last" : ""); });
    card.querySelectorAll(".c4-col").forEach((b, c) => { b.disabled = G.over || G.turn !== 1 || rowOf(G.b, c) < 0; });
    const s = card.querySelector(".c4-s"); if (s) s.textContent = G.over ? (G.line ? (G.b[G.line[0]] === 1 ? L("승리!", "You win!") : L("졌다", "You lost")) : L("비김", "Draw")) : G.turn === 1 ? L("내 차례: 줄을 눌러 가방 넣기", "Your turn: tap a column") : L("선배 차례", "Senior's turn");
  }
  function draw() {
    const card = document.getElementById("card"); if (!card || !G) return;
    if (!css) { css = true; const s = document.createElement("style"); s.textContent = ".c4-g{display:flex;gap:3px;width:min(310px,88vw);margin:8px auto;padding:5px;border-radius:8px;background:#7d8b99}#hud #card .c4-col{flex:1;min-width:0;min-height:0;padding:0;border:0;background:transparent;box-shadow:none;display:flex;flex-direction:column-reverse;gap:3px}.c4-x{aspect-ratio:1;display:flex;align-items:center;justify-content:center;border-radius:4px;background:#c7d0d9;border:1px solid #5f6b77;font-size:22px;line-height:1}.c4-x.last{outline:2px solid #ffd447;outline-offset:-2px}.c4-x.win{background:#ffe38a}#hud #card .c4-col:not(:disabled):hover .c4-x{background:#d8e0e7}.c4-s{text-align:center;font-size:13px;min-height:18px}.c4-lv{display:flex;gap:4px;justify-content:center}#hud #card .c4-lv button{min-height:30px;padding:2px 10px}#hud #card .c4-lv button.sel{background:#ffd447;color:#222}"; document.head.append(s); }
    card.innerHTML = `<h2>🎒 ${L("사물함 사목", "Locker four")}</h2><div class="fact"><small>${L("줄을 누르면 가방이 맨 아래 빈 칸까지 내려간다. 가로, 세로, 대각선 넷을 먼저 이으면 승리.", "Tap a column to drop a bag to the lowest empty locker. Connect four in any line first.")}</small></div><div class="c4-lv"></div><div class="c4-s"></div><div class="c4-g"></div><div class="row"></div>`;
    const lvb = card.querySelector(".c4-lv");
    [L("쉬움", "Easy"), L("보통", "Normal"), L("어려움", "Hard")].forEach((t, k) => { const b = document.createElement("button"); b.type = "button"; b.className = "ghost" + (k === G.lv ? " sel" : ""); b.textContent = t; b.onclick = () => start({ lv: k }); lvb.append(b); });
    const g = card.querySelector(".c4-g");
    for (let c = 0; c < C; c++) { const b = document.createElement("button"); b.type = "button"; b.className = "c4-col"; b.setAttribute("aria-label", L(`${c + 1}번 줄`, `Column ${c + 1}`)); for (let r = 0; r < R; r++) { const x = document.createElement("span"); x.className = "c4-x"; x.dataset.i = r * C + c; b.append(x); } b.onclick = () => drop(c); g.append(b); }
    const row = card.querySelector(".row");
    const n = document.createElement("button"); n.type = "button"; n.textContent = L("새 판", "New game"); n.onclick = () => start({ lv: G.lv }); row.append(n);
    const x = document.createElement("button"); x.type = "button"; x.id = "c-close"; x.textContent = L("닫기", "Close"); x.onclick = () => { clearTimeout(tm); G = null; K.closeCard(); }; row.append(x);
    paint(); card.hidden = false;
  }
  K.onBuilt(() => {
    if (K.fun) K.fun.add({ id: "connect4", icon: "🧳", t: ["사물함 사목", "Locker four"], d: ["가방 넷을 먼저 잇기, 선배와 한 판", "Connect four bags before the senior"], cat: "mini", fn: () => start(), badge: () => st.day === new Date().toDateString() ? "✓" : st.w ? `${st.w}` : "" });
  });
  K.connect4 = { start, drop, win, get game() { return G; }, get state() { return st; } };
})();
