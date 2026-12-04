/* campus-dots.js: 점 잇기 땅따먹기(닷츠 앤 박스). 동아리방 화이트보드에 점이 깔려 있고 선배(컴퓨터)와 번갈아 점 사이 선을 하나씩 긋는다. 네모의 네 번째 선을 그은 쪽이 그 칸을 갖고 한 번 더 긋는다.
   쉬움 3x3칸(선배가 가끔 칸을 놓침), 보통 4x4(세 번째 선을 주지 않으려 함), 어려움 5x5(어쩔 수 없을 때 가장 적게 내주는 선을 고름). 칸이 많은 쪽이 이긴다.
   하루 첫 승 XP 40(어려움 +30), 어려움 하루 첫 승 코인 1. DOM만 쓴다. 저장 "<학교id>.dots" {w, l, d, day, coin} .
   API: K.dots {start({lv, fast}), line(e), legal(), game, state} . 이벤트 K.emit("dots", {win, me, foe}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".dots", NS = [3, 4, 5];
  let st = { w: 0, l: 0, d: 0, day: "", coin: "" }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let G = null, css = false, tm = 0;
  // 선 번호: 가로 r*n+c (r 0..n, c 0..n-1), 세로 H + r*(n+1)+c (r 0..n-1, c 0..n)
  function build(n) {
    const H = (n + 1) * n, E = H + n * (n + 1), boxE = [];
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) boxE.push([r * n + c, (r + 1) * n + c, H + r * (n + 1) + c, H + r * (n + 1) + c + 1]);
    const edgeB = Array.from({ length: E }, () => []); boxE.forEach((es, b) => es.forEach(e => edgeB[e].push(b)));
    return { n, H, E, boxE, edgeB };
  }
  const sides = (S, ln, b) => S.boxE[b].reduce((s, e) => s + (ln[e] ? 1 : 0), 0);
  function apply(S, ln, own, e, p) { ln[e] = p; let got = 0; S.edgeB[e].forEach(b => { if (sides(S, ln, b) === 4) { own[b] = p; got++; } }); return got; }
  const free = ln => { const a = []; for (let i = 0; i < ln.length; i++) if (!ln[i]) a.push(i); return a; };
  const completes = (S, ln, e) => S.edgeB[e].some(b => sides(S, ln, b) === 3);
  const unsafe = (S, ln, e) => S.edgeB[e].some(b => sides(S, ln, b) === 2);
  function giveaway(S, ln, e) { // e를 그은 뒤 상대가 욕심껏 가져갈 칸 수
    const l = ln.slice(), o = []; l[e] = 1; let n = 0, go = true;
    while (go) { go = false; for (const f of free(l)) if (completes(S, l, f)) { n += apply(S, l, o, f, 2); go = true; break; } }
    return n;
  }
  function aiPick() {
    const S = G.S, ln = G.ln, fr = free(ln); if (!fr.length) return -1;
    const take = fr.filter(e => completes(S, ln, e));
    if (G.lv === 0) { if (take.length && Math.random() < .7) return take[0]; return fr[Math.floor(Math.random() * fr.length)]; }
    if (take.length) return take[0];
    const safe = fr.filter(e => !unsafe(S, ln, e)); if (safe.length) return safe[Math.floor(Math.random() * safe.length)];
    if (G.lv === 1) return fr[Math.floor(Math.random() * fr.length)];
    let best = fr[0], bv = 1e9; for (const e of fr) { const v = giveaway(S, ln, e); if (v < bv) { bv = v; best = e; } } return best;
  }
  function start(o) {
    o = o || {}; clearTimeout(tm); const lv = o.lv == null ? (K.funlv ? K.funlv.get("dots", G ? G.lv : 0) : G ? G.lv : 0) : o.lv, S = build(NS[lv]);
    G = { lv, S, ln: Array(S.E).fill(0), own: Array(S.n * S.n).fill(0), turn: 1, over: false, fast: !!o.fast, last: -1 }; draw(); return G;
  }
  const legal = () => G ? free(G.ln) : [];
  function line(e) {
    if (!G || G.over || G.turn !== 1 || G.ln[e]) return false;
    const got = apply(G.S, G.ln, G.own, e, 1); G.last = e; K.audio?.blip?.(got ? 760 : 480, .015);
    if (endCheck()) return true; if (!got) { G.turn = 2; foe(); } paint(); return true;
  }
  function foe() {
    const go = () => {
      if (!G || G.over || G.turn !== 2) return; const e = aiPick(); const got = apply(G.S, G.ln, G.own, e, 2); G.last = e; K.audio?.blip?.(got ? 300 : 360, .015);
      if (endCheck()) return; if (got) { if (G.fast) return go(); tm = setTimeout(go, 330); paint(); return; } G.turn = 1; paint();
    };
    if (G.fast) go(); else tm = setTimeout(go, 380);
  }
  function endCheck() {
    if (free(G.ln).length) return false;
    G.over = true; const me = G.own.filter(v => v === 1).length, fo = G.own.filter(v => v === 2).length, win = me > fo, td = new Date().toDateString(); let msg;
    if (win) {
      st.w++; msg = L(`✏️ 이겼다! ${me} 대 ${fo}`, `✏️ You win ${me} to ${fo}!`);
      if (st.day !== td) { st.day = td; const xp = 40 + (G.lv === 2 ? 30 : 0); K.rpg.addXP(xp, L("점 잇기 땅따먹기", "Dots and boxes")); msg += ` +${xp} XP`; }
      if (G.lv === 2 && st.coin !== td && K.gacha) { st.coin = td; K.gacha.give(1); msg += L(", 코인 1", ", 1 coin"); }
    } else if (me === fo) { st.d++; msg = L(`비겼다 ${me} 대 ${fo}`, `Draw ${me} to ${fo}`); }
    else { st.l++; msg = L(`졌다 ${me} 대 ${fo}. 세 번째 선은 아껴 두자`, `Lost ${me} to ${fo}. Avoid drawing a box's third side`); }
    save(); K.toast(msg, win); K.emit("dots", { win, me, foe: fo }); paint(); return true;
  }
  function paint() {
    const card = document.getElementById("card"); if (!G || !card) return;
    card.querySelectorAll(".dt-e").forEach(b => { const e = +b.dataset.e, v = G.ln[e]; b.className = "dt-e " + b.dataset.k + (v === 1 ? " me" : v === 2 ? " fo" : "") + (G.last === e ? " last" : ""); b.disabled = !!v || G.over || G.turn !== 1; });
    card.querySelectorAll(".dt-b").forEach((b, i) => { const v = G.own[i]; b.className = "dt-b" + (v === 1 ? " me" : v === 2 ? " fo" : ""); b.textContent = v === 1 ? L("나", "Me") : v === 2 ? L("선", "Sr") : ""; });
    const me = G.own.filter(v => v === 1).length, fo = G.own.filter(v => v === 2).length, s = card.querySelector(".dt-s");
    if (s) s.textContent = L(`🟦 나 ${me}  🟥 선배 ${fo}`, `🟦 You ${me}  🟥 Senior ${fo}`) + (G.over ? L("  끝", "  done") : G.turn === 2 ? L("  선배 차례", "  senior's turn") : L("  내 차례", "  your turn"));
  }
  function draw() {
    const card = document.getElementById("card"); if (!card || !G) return;
    if (!css) { css = true; const s = document.createElement("style"); s.textContent = ".dt-g{position:relative;width:min(290px,84vw);aspect-ratio:1;margin:8px auto;border-radius:8px;background:#f7f7f2;box-shadow:inset 0 0 0 2px #cfd4da}.dt-d{position:absolute;width:10px;height:10px;margin:-5px 0 0 -5px;border-radius:50%;background:#33404d;pointer-events:none;z-index:2}#hud #card .dt-e{position:absolute;min-height:0;padding:0;border:0;border-radius:4px;background:transparent;box-shadow:none;z-index:1}#hud #card .dt-e::after{content:'';position:absolute;border-radius:3px;background:#d9dee4}#hud #card .dt-e.h::after{left:0;right:0;top:50%;height:4px;margin-top:-2px}#hud #card .dt-e.v::after{top:0;bottom:0;left:50%;width:4px;margin-left:-2px}#hud #card .dt-e:not(:disabled):hover::after{background:#8fb7e8}#hud #card .dt-e.me::after{background:#2f7de1}#hud #card .dt-e.fo::after{background:#e2574c}#hud #card .dt-e.last::after{box-shadow:0 0 0 2px #ffd447}.dt-b{position:absolute;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;color:#fff;pointer-events:none}.dt-b.me{background:#2f7de1aa}.dt-b.fo{background:#e2574caa}.dt-s{text-align:center;font-size:13px;min-height:18px}.dt-lv{display:flex;gap:4px;justify-content:center}#hud #card .dt-lv button{min-height:30px;padding:2px 10px}#hud #card .dt-lv button.sel{background:#ffd447;color:#222}"; document.head.append(s); }
    card.innerHTML = `<h2>✏️ ${L("점 잇기 땅따먹기", "Dots and boxes")}</h2><div class="fact"><small>${L("선배와 번갈아 점 사이에 선을 긋는다. 네모를 닫은 쪽이 그 칸을 갖고 한 번 더. 칸이 많으면 승리.", "Take turns drawing a line between dots. Close a box to claim it and go again. Most boxes wins.")}</small></div><div class="dt-lv"></div><div class="dt-s"></div><div class="dt-g"></div><div class="row"></div>`;
    const lvb = card.querySelector(".dt-lv");
    [L("쉬움 3x3", "Easy 3x3"), L("보통 4x4", "Normal 4x4"), L("어려움 5x5", "Hard 5x5")].forEach((t, k) => { const b = document.createElement("button"); b.type = "button"; b.className = "ghost" + (k === G.lv ? " sel" : ""); b.textContent = t; b.onclick = () => start({ lv: k }); lvb.append(b); });
    const g = card.querySelector(".dt-g"), n = G.S.n, m = 8, step = (100 - 2 * m) / n, P = k => m + k * step, th = step * .34;
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) { const b = document.createElement("div"); b.className = "dt-b"; Object.assign(b.style, { left: P(c) + "%", top: P(r) + "%", width: step + "%", height: step + "%" }); g.append(b); }
    const mk = (e, k, l, t, w, h, lab) => { const b = document.createElement("button"); b.type = "button"; b.className = "dt-e " + k; b.dataset.e = e; b.dataset.k = k; Object.assign(b.style, { left: l + "%", top: t + "%", width: w + "%", height: h + "%" }); b.setAttribute("aria-label", lab); b.onclick = () => line(e); g.append(b); };
    for (let r = 0; r <= n; r++) for (let c = 0; c < n; c++) mk(r * n + c, "h", P(c) + 1, P(r) - th / 2, step - 2, th, L(`가로선 ${r + 1}줄 ${c + 1}`, `Row line ${r + 1}-${c + 1}`));
    for (let r = 0; r < n; r++) for (let c = 0; c <= n; c++) mk(G.S.H + r * (n + 1) + c, "v", P(c) - th / 2, P(r) + 1, th, step - 2, L(`세로선 ${r + 1}줄 ${c + 1}`, `Column line ${r + 1}-${c + 1}`));
    for (let r = 0; r <= n; r++) for (let c = 0; c <= n; c++) { const d = document.createElement("i"); d.className = "dt-d"; d.style.left = P(c) + "%"; d.style.top = P(r) + "%"; g.append(d); }
    const row = card.querySelector(".row");
    const nb = document.createElement("button"); nb.type = "button"; nb.textContent = L("새 판", "New game"); nb.onclick = () => start({ lv: G.lv }); row.append(nb);
    const x = document.createElement("button"); x.type = "button"; x.id = "c-close"; x.textContent = L("닫기", "Close"); x.onclick = () => { clearTimeout(tm); G = null; K.closeCard(); }; row.append(x);
    paint(); card.hidden = false;
  }
  K.onBuilt(() => {
    if (K.fun) K.fun.add({ id: "dots", icon: "🟦", t: ["점 잇기 땅따먹기", "Dots and boxes"], d: ["선배와 번갈아 선 긋고 네모 차지", "Draw lines and claim boxes against a senior"], cat: "mini", fn: () => start(), badge: () => st.day === new Date().toDateString() ? "✓" : st.w ? `${st.w}` : "" });
  });
  K.dots = { start, line, legal, get game() { return G; }, get state() { return st; } };
})();
