/* campus-watersort.js: 카페 알바 음료 나누기(물 정렬 퍼즐). 컵 안에 여러 음료가 층층이 섞여 있다. 컵을 누르고 다른 컵을 누르면 맨 위 같은 색 층을 붓는다.
   빈 컵이나 맨 위가 같은 색인 컵에만, 넘치지 않을 만큼만 부을 수 있다. 모든 컵이 한 가지 음료로 꽉 차거나 비면 끝. 컵 하나는 4층.
   쉬움 4가지, 보통 6가지, 어려움 8가지(빈 컵 둘). 판은 섞은 뒤 풀이기로 풀리는지 확인한 것만 낸다(G.sol에 풀이 하나).
   하루 첫 성공 XP 35(어려움 +25), 되돌리기 Z(무제한), 💡 도움말은 지금 상태에서 풀이를 찾아 한 수 알려 준다(판마다 세 번).
   DOM만 쓴다. 저장 "<학교id>.watersort" {w, day, hard} . API: K.watersort {start({lv, seed}), tap(i), pour(a,b), undo(), hint(), solve(cups), game, state} . 이벤트 K.emit("watersort", {lv, moves}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".watersort", CAP = 4, NS = [4, 6, 8];
  const COL = ["#6b3e26", "#efe3c8", "#7fb069", "#e8738a", "#4fa3e0", "#f6a33b", "#9b6fd1", "#ffe066"];
  const NAME = [["커피", "coffee"], ["우유", "milk"], ["말차", "matcha"], ["딸기", "strawberry"], ["블루레몬", "blue lemon"], ["오렌지", "orange"], ["블루베리", "blueberry"], ["레몬", "lemon"]];
  let st = { w: 0, day: "", hard: 0 }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let G = null, css = false, keyOn = false;
  function rng(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  const top = c => c[c.length - 1];
  function run(c) { let n = 0; for (let k = c.length - 1; k >= 0 && c[k] === top(c); k--) n++; return n; }
  function can(cs, a, b) { const A = cs[a], B = cs[b]; return a !== b && A.length && B.length < CAP && (!B.length || top(B) === top(A)); }
  function doPour(cs, a, b) { const A = cs[a], B = cs[b], n = Math.min(run(A), CAP - B.length); for (let k = 0; k < n; k++) B.push(A.pop()); return n; }
  const solved = cs => cs.every(c => !c.length || (c.length === CAP && run(c) === CAP));
  function solve(cups, limit = 60000) { // 깊이 우선 + 본 상태 기억. 풀이 [[a,b],...] 또는 null
    const seen = new Set(), path = []; let nodes = 0; const cs = cups.map(c => c.slice());
    const key = () => cs.map(c => c.join("")).sort().join("|");
    function go() {
      if (solved(cs)) return true; if (++nodes > limit) return false; const k = key(); if (seen.has(k)) return false; seen.add(k);
      for (let a = 0; a < cs.length; a++) { const A = cs[a]; if (!A.length || (A.length === CAP && run(A) === CAP)) continue;
        let emptyTried = false;
        for (let b = 0; b < cs.length; b++) { if (!can(cs, a, b)) continue; const B = cs[b];
          if (!B.length) { if (run(A) === A.length || emptyTried) continue; emptyTried = true; }
          const n = doPour(cs, a, b); path.push([a, b]); if (go()) return true; path.pop(); for (let t = 0; t < n; t++) A.push(B.pop()); }
      }
      return false;
    }
    return go() ? path.slice() : null;
  }
  function start(o) {
    o = o || {}; const lv = o.lv == null ? (K.funlv ? K.funlv.get("watersort", G ? G.lv : 1) : G ? G.lv : 1) : o.lv, n = NS[lv], r = rng(o.seed == null ? (Date.now() & 0xffffff) : o.seed);
    let cups, sol = null;
    for (let tries = 0; tries < 40 && !sol; tries++) {
      const pool = []; for (let c = 0; c < n; c++) for (let k = 0; k < CAP; k++) pool.push(c);
      for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
      cups = []; for (let c = 0; c < n; c++) cups.push(pool.slice(c * CAP, c * CAP + CAP)); cups.push([], []);
      if (cups.some(c => c.length === CAP && run(c) >= 3)) continue; // 처음부터 거의 다 찬 컵은 다시 섞기
      sol = solve(cups);
    }
    G = { lv, cups, sol, sel: -1, moves: 0, hist: [], hints: 3, hi: null, over: false }; draw(); return G;
  }
  function pour(a, b) {
    if (!G || G.over || !can(G.cups, a, b)) return false;
    const n = doPour(G.cups, a, b); G.moves++; G.hist.push([a, b, n]); G.sel = -1; G.hi = null; K.audio?.blip?.(500 + n * 80, .02);
    if (solved(G.cups)) finish(); paint(); return true;
  }
  function tap(i) {
    if (!G || G.over) return false;
    if (G.sel < 0) { if (!G.cups[i].length) return false; G.sel = i; paint(); return true; }
    if (G.sel === i) { G.sel = -1; paint(); return false; }
    const a = G.sel; if (pour(a, i)) return true;
    if (G.cups[i].length) { G.sel = i; } else G.sel = -1; K.audio?.blip?.(220, .02); paint(); return false;
  }
  function undo() { if (!G || G.over || !G.hist.length) return false; const [a, b, n] = G.hist.pop(); for (let k = 0; k < n; k++) G.cups[a].push(G.cups[b].pop()); G.moves++; G.sel = -1; G.hi = null; paint(); return true; }
  function hint() {
    if (!G || G.over || G.hints <= 0) return null; const p = solve(G.cups, 80000);
    if (!p) { K.toast(L("💡 이 상태로는 막혔어요. 되돌려 보자", "💡 Stuck from here. Try undoing")); return null; }
    G.hints--; G.hi = p[0]; paint(); return p[0];
  }
  function finish() {
    G.over = true; st.w++; if (G.lv === 2) st.hard++; const td = new Date().toDateString();
    let msg = L(`🥤 음료 정리 끝! ${G.moves}번`, `🥤 Drinks sorted in ${G.moves} pours!`);
    if (st.day !== td) { st.day = td; const xp = 35 + (G.lv === 2 ? 25 : 0); K.rpg.addXP(xp, L("카페 음료 나누기", "Cafe drink sort")); msg += ` +${xp} XP`; }
    save(); K.toast(msg, true); K.emit("watersort", { lv: G.lv, moves: G.moves });
  }
  function paint() {
    const card = document.getElementById("card"); if (!G || !card) return;
    card.querySelectorAll(".wt-c").forEach((el, i) => {
      const c = G.cups[i], full = c.length === CAP && run(c) === CAP;
      el.className = "wt-c" + (G.sel === i ? " sel" : "") + (full ? " done" : "") + (G.hi && (G.hi[0] === i || G.hi[1] === i) ? (G.hi[0] === i ? " hf" : " ht") : "");
      el.innerHTML = c.map(v => `<i style="background:${COL[v]}"></i>`).reverse().join("");
      el.setAttribute("aria-label", L(`${i + 1}번 컵: `, `Cup ${i + 1}: `) + (c.length ? c.slice().reverse().map(v => L(NAME[v][0], NAME[v][1])).join(", ") : L("빈 컵", "empty")));
    });
    const s = card.querySelector(".wt-s"); if (s) s.textContent = G.over ? L(`다 나눴다! ${G.moves}번`, `All sorted! ${G.moves} pours`) : L(`부은 수 ${G.moves}`, `Pours ${G.moves}`);
    const h = card.querySelector(".wt-h"); if (h) { h.textContent = `💡 ${G.hints}`; h.disabled = G.over || !G.hints; }
    const u = card.querySelector(".wt-u"); if (u) u.disabled = G.over || !G.hist.length;
  }
  function onKey(e) { if (G && document.querySelector("#card .wt-g") && (e.key === "z" || e.key === "Z")) { undo(); e.preventDefault(); e.stopPropagation(); } }
  function draw() {
    const card = document.getElementById("card"); if (!card || !G) return;
    if (!css) { css = true; const s = document.createElement("style"); s.textContent = ".wt-g{display:flex;flex-wrap:wrap;justify-content:center;gap:14px 8px;width:min(330px,90vw);margin:6px auto;padding-top:12px}#hud #card .wt-c{width:44px;height:122px;min-height:0;padding:3px 3px 4px;display:flex;flex-direction:column;justify-content:flex-end;gap:0;border:2px solid #cfe3f0;border-top:0;border-radius:0 0 14px 14px;background:rgba(255,255,255,.08);box-shadow:none;transition:transform .1s;overflow:hidden}#hud #card .wt-c.sel{transform:translateY(-10px);border-color:#ffd447}#hud #card .wt-c.done{border-color:#7fdc9a}#hud #card .wt-c.hf{border-color:#6cf;transform:translateY(-6px)}#hud #card .wt-c.ht{border-color:#6cf;border-style:dashed}.wt-c i{display:block;height:27px;flex:none}.wt-c i:last-child{border-radius:0 0 10px 10px}.wt-s{text-align:center;font-size:13px;min-height:18px}.wt-lv{display:flex;gap:4px;justify-content:center}#hud #card .wt-lv button{min-height:30px;padding:2px 10px}#hud #card .wt-lv button.sel{background:#ffd447;color:#222}"; document.head.append(s); }
    if (!keyOn) { keyOn = true; addEventListener("keydown", onKey, true); }
    card.innerHTML = `<h2>🥤 ${L("카페 알바 음료 나누기", "Cafe drink sort")}</h2><div class="fact"><small>${L("컵을 누르고 다른 컵을 누르면 맨 위 음료를 붓는다. 빈 컵이나 같은 음료 위에만. 컵마다 한 가지로 채우면 끝.", "Tap a cup, then another to pour the top drink. Only onto an empty cup or the same drink. Fill each cup with one kind.")}</small></div><div class="wt-lv"></div><div class="wt-s"></div><div class="wt-g"></div><div class="row"></div>`;
    const lvb = card.querySelector(".wt-lv");
    [L("쉬움", "Easy"), L("보통", "Normal"), L("어려움", "Hard")].forEach((t, k) => { const b = document.createElement("button"); b.type = "button"; b.className = "ghost" + (k === G.lv ? " sel" : ""); b.textContent = t; b.onclick = () => start({ lv: k }); lvb.append(b); });
    const g = card.querySelector(".wt-g"); G.cups.forEach((_, i) => { const b = document.createElement("button"); b.type = "button"; b.className = "wt-c"; b.onclick = () => tap(i); g.append(b); });
    const row = card.querySelector(".row");
    const u = document.createElement("button"); u.type = "button"; u.className = "ghost wt-u"; u.textContent = L("↩ 되돌리기", "↩ Undo"); u.onclick = undo; row.append(u);
    const h = document.createElement("button"); h.type = "button"; h.className = "ghost wt-h"; h.title = L("도움말", "Hint"); h.onclick = hint; row.append(h);
    const n = document.createElement("button"); n.type = "button"; n.textContent = L("새 판", "New"); n.onclick = () => start({ lv: G.lv }); row.append(n);
    const x = document.createElement("button"); x.type = "button"; x.id = "c-close"; x.textContent = L("닫기", "Close"); x.onclick = () => { G = null; K.closeCard(); }; row.append(x);
    paint(); card.hidden = false;
  }
  K.onBuilt(() => {
    if (K.fun) K.fun.add({ id: "watersort", icon: "🧋", t: ["카페 알바 음료 나누기", "Cafe drink sort"], d: ["섞인 음료를 컵마다 한 가지로", "Pour drinks until each cup is one kind"], cat: "mini", fn: () => start(), badge: () => st.day === new Date().toDateString() ? "✓" : st.w ? `${st.w}` : "" });
  });
  K.watersort = { start, tap, pour, undo, hint, solve, get game() { return G; }, get state() { return st; } };
})();
