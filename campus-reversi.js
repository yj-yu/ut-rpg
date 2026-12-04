/* campus-reversi.js: 동아리방 리버시. 8x8 판에서 보드게임 동아리 선배(컴퓨터)와 둔다. 나는 흑(먼저). 상대 돌을 내 돌 사이에 끼우면 뒤집힌다. 둘 곳이 없으면 넘기고, 둘 다 못 두면 끝, 돌이 많은 쪽이 이긴다.
   선배: 쉬움은 많이 뒤집는 곳, 보통은 자리 점수(모서리 좋고 그 옆은 나쁨), 어려움은 두 수 앞까지 본다. 하루 첫 승 XP 40(어려움 +30), 어려움 하루 첫 승 코인 1.
   DOM만 쓴다. 저장 "<학교id>.reversi" {w, l, d, day, coin, best} . API: K.reversi {start({lv, fast}), play(i), legal(b,p), game, state} . 이벤트 K.emit("reversi", {win, me, foe}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".reversi", N = 8;
  let st = { w: 0, l: 0, d: 0, day: "", coin: "", best: 0 }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  const D = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  const W = [120, -20, 20, 5, 5, 20, -20, 120, -20, -40, -5, -5, -5, -5, -40, -20, 20, -5, 15, 3, 3, 15, -5, 20, 5, -5, 3, 3, 3, 3, -5, 5];
  const WT = i => { const x = i % N, y = (i / N) | 0, r = y < 4 ? y : 7 - y; return W[r * N + x]; };
  let G = null, css = false, tm = 0;
  function flips(b, i, p) {
    if (b[i]) return []; const x = i % N, y = (i / N) | 0, out = [];
    for (const [dx, dy] of D) { const run = []; let X = x + dx, Y = y + dy; while (X >= 0 && Y >= 0 && X < N && Y < N && b[Y * N + X] === -p) { run.push(Y * N + X); X += dx; Y += dy; } if (run.length && X >= 0 && Y >= 0 && X < N && Y < N && b[Y * N + X] === p) out.push(...run); }
    return out;
  }
  function legal(b, p) { const m = []; for (let i = 0; i < N * N; i++) if (!b[i] && flips(b, i, p).length) m.push(i); return m; }
  function put(b, i, p) { const f = flips(b, i, p); b[i] = p; f.forEach(j => b[j] = p); return f.length; }
  const count = (b, p) => b.filter(v => v === p).length;
  function evalB(b) { let s = 0; for (let i = 0; i < N * N; i++) s += b[i] * WT(i); return -s + (legal(b, -1).length - legal(b, 1).length) * 4; } // 흰(-1) 쪽 점수
  function aiMove() {
    const b = G.b, ms = legal(b, -1); if (!ms.length) return -1;
    if (G.lv === 0) { let best = ms[0], bn = -1; ms.forEach(i => { const n = flips(b, i, -1).length + Math.random() * 2; if (n > bn) { bn = n; best = i; } }); return best; }
    let best = ms[0], bv = -1e9;
    for (const i of ms) {
      const c = b.slice(); put(c, i, -1); let v;
      if (G.lv === 1) v = evalB(c) + Math.random() * 3;
      else { const rs = legal(c, 1); if (!rs.length) v = evalB(c) + 30; else { v = 1e9; for (const j of rs) { const d = c.slice(); put(d, j, 1); v = Math.min(v, evalB(d)); } } }
      if (v > bv) { bv = v; best = i; }
    }
    return best;
  }
  function start(o) {
    o = o || {}; clearTimeout(tm); const lv = o.lv == null ? (K.funlv ? K.funlv.get("reversi", G ? G.lv : 1) : G ? G.lv : 1) : o.lv, b = Array(N * N).fill(0);
    b[27] = b[36] = -1; b[28] = b[35] = 1;
    G = { lv, b, turn: 1, over: false, last: -1, fast: !!o.fast, msg: "" }; draw(); return G;
  }
  function play(i) {
    if (!G || G.over || G.turn !== 1 || !flips(G.b, i, 1).length) return false;
    put(G.b, i, 1); G.last = i; K.audio?.blip?.(520, .015); G.turn = -1; G.msg = ""; paint(); next(); return true;
  }
  function next() {
    if (G.over) return;
    const pm = legal(G.b, 1), am = legal(G.b, -1);
    if (!pm.length && !am.length) return finish();
    if (G.turn === -1) {
      if (!am.length) { G.turn = 1; G.msg = L("선배가 둘 곳이 없어 넘겼다", "Senior has no move and passes"); paint(); return; }
      const go = () => { if (!G || G.over) return; const i = aiMove(); put(G.b, i, -1); G.last = i; K.audio?.blip?.(330, .015); G.turn = 1; G.msg = ""; if (!legal(G.b, 1).length) { if (!legal(G.b, -1).length) return finish(); G.msg = L("둘 곳이 없어 넘긴다", "No move for you, pass"); G.turn = -1; paint(); return next(); } paint(); };
      if (G.fast) go(); else tm = setTimeout(go, 380);
    }
  }
  function finish() {
    G.over = true; const me = count(G.b, 1), foe = count(G.b, -1), win = me > foe, td = new Date().toDateString();
    let msg;
    if (win) {
      st.w++; if (me > st.best) st.best = me; msg = L(`⚫ 이겼다! ${me} 대 ${foe}`, `⚫ You win ${me} to ${foe}!`);
      if (st.day !== td) { st.day = td; const xp = 40 + (G.lv === 2 ? 30 : 0); K.rpg.addXP(xp, L("동아리방 리버시", "Club reversi")); msg += ` +${xp} XP`; }
      if (G.lv === 2 && st.coin !== td) { st.coin = td; K.gacha?.give?.(1); msg += L(" 🪙+1", " 🪙+1"); }
    } else if (me === foe) { st.d++; msg = L(`비겼다 ${me} 대 ${foe}`, `Draw ${me} to ${foe}`); }
    else { st.l++; msg = L(`졌다 ${me} 대 ${foe}. 모서리를 노려 봐요`, `Lost ${me} to ${foe}. Go for the corners`); }
    save(); K.toast(msg, win); K.emit("reversi", { win, me, foe }); paint();
  }
  function paint() {
    const cs = document.querySelectorAll("#card .rv-c"); if (!G || cs.length !== N * N) return;
    const hint = G.turn === 1 && !G.over ? new Set(legal(G.b, 1)) : new Set();
    cs.forEach((c, i) => { const v = G.b[i]; c.className = "rv-c" + (v === 1 ? " k" : v === -1 ? " w" : "") + (hint.has(i) ? " ok" : "") + (G.last === i ? " last" : ""); });
    const s = document.querySelector("#card .rv-s"); if (s) s.textContent = (G.msg ? G.msg + "  " : "") + L(`⚫ 나 ${count(G.b, 1)}  ⚪ 선배 ${count(G.b, -1)}`, `⚫ You ${count(G.b, 1)}  ⚪ Senior ${count(G.b, -1)}`) + (G.over ? L("  끝", "  done") : G.turn === -1 ? L("  선배 생각 중", "  senior thinking") : "");
  }
  function draw() {
    const card = document.getElementById("card"); if (!card || !G) return;
    if (!css) { css = true; const s = document.createElement("style"); s.textContent = ".rv-g{display:grid;grid-template-columns:repeat(8,1fr);gap:2px;width:min(300px,86vw);margin:8px auto;padding:4px;border-radius:6px;background:#2e5d3a}#hud #card .rv-c{min-height:0;aspect-ratio:1;padding:0;border:0;border-radius:2px;background:#3f7d4e;box-shadow:none;position:relative}#hud #card .rv-c.k::after,#hud #card .rv-c.w::after,#hud #card .rv-c.ok::after{content:'';position:absolute;inset:12%;border-radius:50%}#hud #card .rv-c.k::after{background:#1b1b1b;box-shadow:inset 0 -2px 0 #000}#hud #card .rv-c.w::after{background:#f4f1e8;box-shadow:inset 0 -2px 0 #bbb}#hud #card .rv-c.ok::after{inset:38%;background:#0004}#hud #card .rv-c.last{outline:2px solid #ffd447;outline-offset:-2px}.rv-s{text-align:center;font-size:13px;min-height:18px}.rv-lv{display:flex;gap:4px;justify-content:center}#hud #card .rv-lv button{min-height:30px;padding:2px 10px}#hud #card .rv-lv button.sel{background:#ffd447;color:#222}"; document.head.append(s); }
    card.innerHTML = `<h2>⚫ ${L("동아리방 리버시", "Club reversi")}</h2><div class="fact"><small>${L("선배 돌을 내 돌 사이에 끼우면 뒤집힌다. 흐린 점이 둘 수 있는 곳. 끝날 때 돌이 많으면 승리.", "Sandwich the senior's stones to flip them. Faint dots show legal moves. Most stones at the end wins.")}</small></div><div class="rv-lv"></div><div class="rv-s"></div><div class="rv-g"></div><div class="row"></div>`;
    const lvb = card.querySelector(".rv-lv");
    [L("쉬움", "Easy"), L("보통", "Normal"), L("어려움", "Hard")].forEach((t, k) => { const b = document.createElement("button"); b.type = "button"; b.className = "ghost" + (k === G.lv ? " sel" : ""); b.textContent = t; b.onclick = () => start({ lv: k }); lvb.append(b); });
    const g = card.querySelector(".rv-g"); for (let i = 0; i < N * N; i++) { const b = document.createElement("button"); b.type = "button"; b.className = "rv-c"; b.setAttribute("aria-label", L(`${(i % N) + 1}열 ${((i / N) | 0) + 1}행`, `Col ${(i % N) + 1} row ${((i / N) | 0) + 1}`)); b.onclick = () => play(i); g.append(b); }
    const row = card.querySelector(".row");
    const n = document.createElement("button"); n.type = "button"; n.textContent = L("새 판", "New game"); n.onclick = () => start({ lv: G.lv }); row.append(n);
    const x = document.createElement("button"); x.type = "button"; x.id = "c-close"; x.textContent = L("닫기", "Close"); x.onclick = () => { clearTimeout(tm); G = null; K.closeCard(); }; row.append(x);
    paint(); card.hidden = false;
  }
  K.onBuilt(() => {
    if (K.fun) K.fun.add({ id: "reversi", icon: "🔄", t: ["동아리방 리버시", "Club reversi"], d: ["선배와 돌 뒤집기 한 판", "Flip stones against a club senior"], cat: "mini", fn: () => start(), badge: () => st.day === new Date().toDateString() ? "✓" : st.w ? `${st.w}` : "" });
  });
  K.reversi = { start, play, legal, get game() { return G; }, get state() { return st; } };
})();
