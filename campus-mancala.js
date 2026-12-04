/* campus-mancala.js: 콩알 만칼라(칼라 규칙). 내 구멍 여섯(아래)과 선배 구멍 여섯(위), 양 끝은 곳간. 구멍마다 콩 4알.
   내 구멍 하나를 고르면 콩을 오른쪽으로 하나씩 뿌린다(상대 곳간은 건너뜀). 마지막 콩이 내 곳간에 들어가면 한 번 더,
   비어 있던 내 구멍에 떨어지면 맞은편 콩과 함께 곳간으로. 한쪽 구멍이 다 비면 끝, 남은 콩은 그쪽 주인 곳간으로. 곳간에 콩이 많은 쪽이 이긴다.
   선배: 쉬움은 한 번 더 되는 수만 챙김, 보통은 3수, 어려움은 7수 앞까지 본다. 하루 첫 승 XP 40(어려움 +30), 어려움 하루 첫 승 코인 1.
   저장 "<학교id>.mancala" {w, l, d, hard, best, day, coin} . API: K.mancala {start({lv, fast}), sow(i), moves(b, p), game, state} . 이벤트 K.emit("mancala", {win}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".mancala", DEPTH = [0, 3, 7];
  let st = { w: 0, l: 0, d: 0, hard: 0, best: 0, day: "", coin: "" }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let G = null, css = false, tm = 0;
  // 칸 0~5 내 구멍, 6 내 곳간, 7~12 선배 구멍, 13 선배 곳간. p 1 = 나, 2 = 선배
  const own = p => p === 1 ? [0, 1, 2, 3, 4, 5] : [7, 8, 9, 10, 11, 12], store = p => p === 1 ? 6 : 13;
  const moves = (b, p) => own(p).filter(i => b[i] > 0);
  function apply(b, p, i) { // 새 판과 다음 차례를 돌려준다
    b = b.slice(); let n = b[i], j = i; b[i] = 0; const skip = store(3 - p);
    while (n > 0) { j = (j + 1) % 14; if (j === skip) continue; b[j]++; n--; }
    let again = j === store(p);
    if (!again && own(p).includes(j) && b[j] === 1 && b[12 - j] > 0) { b[store(p)] += b[j] + b[12 - j]; b[j] = 0; b[12 - j] = 0; }
    let over = false;
    if (own(1).every(k => !b[k]) || own(2).every(k => !b[k])) { over = true; [1, 2].forEach(q => own(q).forEach(k => { b[store(q)] += b[k]; b[k] = 0; })); }
    return { b, turn: over ? 0 : again ? p : 3 - p, over };
  }
  function search(b, p, d, a, z) { // 선배 곳간 - 내 곳간 (선배 관점 최대화)
    const ms = moves(b, p); if (!d || !ms.length) return b[13] - b[6];
    if (p === 2) { let v = -1e9; for (const m of ms) { const r = apply(b, p, m); v = Math.max(v, r.over ? (r.b[13] - r.b[6]) * 10 : search(r.b, r.turn, d - 1, a, z)); a = Math.max(a, v); if (a >= z) break; } return v; }
    let v = 1e9; for (const m of ms) { const r = apply(b, p, m); v = Math.min(v, r.over ? (r.b[13] - r.b[6]) * 10 : search(r.b, r.turn, d - 1, a, z)); z = Math.min(z, v); if (a >= z) break; } return v;
  }
  function aiMove() {
    const ms = moves(G.b, 2);
    if (G.lv === 0) { const ex = ms.filter(m => apply(G.b, 2, m).turn === 2); const c = ex.length && Math.random() < .7 ? ex : ms; return c[Math.floor(Math.random() * c.length)]; }
    let best = ms[0], bv = -1e9; for (const m of ms) { const r = apply(G.b, 2, m), v = r.over ? (r.b[13] - r.b[6]) * 10 : search(r.b, r.turn, DEPTH[G.lv], -1e9, 1e9) + Math.random() * .1; if (v > bv) { bv = v; best = m; } }
    return best;
  }
  function start(o) {
    o = o || {}; clearTimeout(tm); const lv = o.lv == null ? (K.funlv ? K.funlv.get("mancala", G ? G.lv : 1) : G ? G.lv : 1) : o.lv;
    G = { lv, b: [4, 4, 4, 4, 4, 4, 0, 4, 4, 4, 4, 4, 4, 0], turn: 1, over: false, fast: !!o.fast, last: -1, msg: "" };
    draw(); return G;
  }
  function step(i) {
    const p = G.turn, r = apply(G.b, p, i); G.b = r.b; G.last = i; K.audio?.blip?.(p === 1 ? 600 : 420, .03);
    G.msg = r.over ? "" : r.turn === p ? (p === 1 ? L("곳간에 쏙! 한 번 더", "Into the store! Go again") : L("선배가 한 번 더 둔다", "The senior goes again")) : "";
    if (r.over) return end();
    G.turn = r.turn; paint();
    if (G.turn === 2) { const go = () => { if (!G || G.over || G.turn !== 2) return; step(aiMove()); }; if (G.fast) go(); else tm = setTimeout(go, 600); }
  }
  function sow(i) { if (!G || G.over || G.turn !== 1 || i < 0 || i > 5 || !G.b[i]) return false; step(i); return true; }
  function end() {
    G.over = true; G.turn = 0; const me = G.b[6], ai = G.b[13], td = new Date().toDateString(); let msg;
    if (me > ai) { st.w++; if (G.lv === 2) st.hard++; if (me > st.best) st.best = me; msg = L(`🫘 ${me} 대 ${ai}로 이겼다!`, `🫘 Won ${me} to ${ai}!`);
      if (st.day !== td) { st.day = td; const xp = 40 + (G.lv === 2 ? 30 : 0); K.rpg.addXP(xp, L("콩알 만칼라", "Bean mancala")); msg += ` +${xp} XP`; }
      if (G.lv === 2 && st.coin !== td && K.gacha) { st.coin = td; K.gacha.give(1); msg += L(", 코인 1", ", 1 coin"); } }
    else if (me === ai) { st.d++; msg = L(`${me} 대 ${ai}, 비겼다`, `Draw, ${me} to ${ai}`); }
    else { st.l++; msg = L(`${me} 대 ${ai}로 졌다. 한 판 더?`, `Lost ${me} to ${ai}. Again?`); }
    save(); K.toast(msg, me > ai); K.emit("mancala", { win: me > ai }); paint();
  }
  function paint() {
    const card = document.getElementById("card"); if (!card || !G) return;
    card.querySelectorAll(".mc-p").forEach(b => { const i = +b.dataset.i, mine = i < 6; b.innerHTML = `<b>${G.b[i]}</b><span>${"•".repeat(Math.min(G.b[i], 12))}</span>`; b.disabled = !mine || G.over || G.turn !== 1 || !G.b[i]; b.classList.toggle("last", G.last === i); });
    card.querySelector(".mc-s1").textContent = G.b[6]; card.querySelector(".mc-s2").textContent = G.b[13];
    const s = card.querySelector(".mc-m"); if (s) s.textContent = G.over ? L(`끝: 나 ${G.b[6]}, 선배 ${G.b[13]}`, `Final: me ${G.b[6]}, senior ${G.b[13]}`) : (G.msg ? G.msg + "  " : "") + (G.turn === 1 ? L("내 차례: 아래 구멍을 고르자", "Your turn: pick a bottom pit") : L("선배 차례", "Senior's turn"));
  }
  function draw() {
    const card = document.getElementById("card"); if (!card || !G) return;
    if (!css) { css = true; const s = document.createElement("style"); s.textContent = ".mc-b{display:grid;grid-template-columns:34px repeat(6,minmax(0,1fr)) 34px;grid-template-rows:1fr 1fr;gap:4px;width:100%;max-width:340px;box-sizing:border-box;margin:8px auto;padding:6px;border-radius:26px;background:#8a5a33;box-shadow:inset 0 3px 8px rgba(0,0,0,.35)}.mc-st{grid-row:1/3;display:flex;align-items:center;justify-content:center;border-radius:20px;background:#5d3a1f;color:#ffe7b0;font:700 18px system-ui}#hud #card .mc-p{min-height:0;aspect-ratio:1;padding:2px;border:0;border-radius:50%;background:#6b4426;color:#ffe7b0;display:flex;flex-direction:column;align-items:center;justify-content:center;box-shadow:inset 0 3px 6px rgba(0,0,0,.45)}#hud #card .mc-p b{font-size:15px}#hud #card .mc-p span{font-size:7px;line-height:7px;max-width:90%;word-break:break-all;color:#e9c46a}#hud #card .mc-p:disabled{opacity:1;cursor:default}#hud #card .mc-p:not(:disabled){background:#7d5230;outline:2px solid #ffd447}#hud #card .mc-p.last{box-shadow:inset 0 3px 6px rgba(0,0,0,.45),0 0 0 2px #fff}.mc-m{text-align:center;font-size:13px;min-height:18px}.mc-lbl{display:flex;justify-content:space-between;width:100%;max-width:340px;margin:0 auto;font-size:11px;opacity:.75}.mc-lv{display:flex;gap:4px;justify-content:center}#hud #card .mc-lv button{min-height:30px;padding:2px 10px}#hud #card .mc-lv button.sel{background:#ffd447;color:#222}"; document.head.append(s); }
    card.innerHTML = `<h2>🫘 ${L("콩알 만칼라", "Bean mancala")}</h2><div class="fact"><small>${L("아래 내 구멍을 골라 콩을 오른쪽으로 하나씩 뿌린다. 마지막 콩이 내 곳간(오른쪽)에 들면 한 번 더, 빈 내 구멍에 떨어지면 맞은편 콩까지 가져온다. 곳간에 콩이 많으면 승리.", "Pick one of your bottom pits and sow its beans to the right. Last bean in your store (right) earns another turn; landing in your empty pit captures the beans opposite. Most beans in store wins.")}</small></div><div class="mc-lv"></div><div class="mc-m"></div><div class="mc-lbl"><span>${L("선배 곳간", "Senior store")}</span><span>${L("내 곳간", "My store")}</span></div><div class="mc-b"></div><div class="row"></div>`;
    const lvb = card.querySelector(".mc-lv");
    [L("쉬움", "Easy"), L("보통", "Normal"), L("어려움", "Hard")].forEach((t, k) => { const b = document.createElement("button"); b.type = "button"; b.className = "ghost" + (k === G.lv ? " sel" : ""); b.textContent = t; b.onclick = () => start({ lv: k }); lvb.append(b); });
    const bd = card.querySelector(".mc-b");
    const s2 = document.createElement("div"); s2.className = "mc-st mc-s2"; s2.style.gridColumn = "1"; bd.append(s2);
    for (let c = 0; c < 6; c++) { const b = document.createElement("button"); b.type = "button"; b.className = "mc-p"; b.dataset.i = 12 - c; b.style.gridRow = "1"; b.style.gridColumn = String(c + 2); bd.append(b); }
    for (let c = 0; c < 6; c++) { const b = document.createElement("button"); b.type = "button"; b.className = "mc-p"; b.dataset.i = c; b.style.gridRow = "2"; b.style.gridColumn = String(c + 2); b.onclick = () => sow(c); bd.append(b); }
    const s1 = document.createElement("div"); s1.className = "mc-st mc-s1"; s1.style.gridColumn = "8"; bd.append(s1);
    const row = card.querySelector(".row");
    const n = document.createElement("button"); n.type = "button"; n.textContent = L("새 판", "New game"); n.onclick = () => start({ lv: G.lv }); row.append(n);
    const x = document.createElement("button"); x.type = "button"; x.id = "c-close"; x.textContent = L("닫기", "Close"); x.onclick = () => { clearTimeout(tm); G = null; K.closeCard(); }; row.append(x);
    paint(); card.hidden = false;
  }
  K.onBuilt(() => {
    if (K.fun) K.fun.add({ id: "mancala", icon: "🫘", t: ["콩알 만칼라", "Bean mancala"], d: ["콩을 뿌려 곳간에 더 많이 모으기", "Sow beans and fill your store"], cat: "mini", fn: () => start(), badge: () => st.day === new Date().toDateString() ? "✓" : st.w ? `${st.w}` : "" });
  });
  K.mancala = { start, sow, moves, get game() { return G; }, get state() { return st; } };
})();
