/* campus-peg.js: 바둑알 뛰어넘기(페그 솔리테어). 바둑 동아리방 판 위 알을 옆 알 너머 빈 칸으로 뛰게 하면 넘은 알을 걷어 낸다. 더 뛸 수 없을 때 남은 알이 적을수록 좋다.
   판 두 가지: 세모(15칸, 맨 위가 비어 시작, 여섯 방향)와 십자(33칸, 가운데가 비어 시작, 네 방향). 한 알이면 완벽, 십자에서 가운데에 한 알이면 "정중앙".
   하루 첫 판 XP(남은 알이 적을수록, 최대 70), 십자 한 알이면 그날 코인 1. 되돌리기 Z. DOM만 쓴다.
   저장 "<학교id>.peg" {best, one, day, coin} (best = 가장 적게 남긴 알). API: K.peg {start({lv}), tap(i), jump(a,b), moves(), undo(), game, state} . 이벤트 K.emit("peg", {lv, left}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".peg";
  let st = { best: 0, one: 0, day: "", coin: "" }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  // 판: 칸 [r, c], 이웃 방향, 처음 빈 칸
  const BOARDS = [
    { cells: (() => { const a = []; for (let r = 0; r < 5; r++) for (let c = 0; c <= r; c++) a.push([r, c]); return a; })(), dirs: [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, -1]], hole: [0, 0], tri: true },
    { cells: (() => { const a = []; for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) if ((r >= 2 && r <= 4) || (c >= 2 && c <= 4)) a.push([r, c]); return a; })(), dirs: [[0, 1], [0, -1], [1, 0], [-1, 0]], hole: [3, 3], tri: false }
  ];
  let G = null, css = false, keyOn = false;
  function start(o) {
    o = o || {}; const lv = o.lv == null ? (K.funlv ? K.funlv.get("peg", G ? G.lv : 0) : G ? G.lv : 0) : o.lv, B = BOARDS[lv], idx = new Map(B.cells.map((p, i) => [p.join(","), i]));
    const jumps = []; // [from, over, to]
    B.cells.forEach((p, i) => B.dirs.forEach(([dr, dc]) => { const m = idx.get([p[0] + dr, p[1] + dc].join(",")), t = idx.get([p[0] + 2 * dr, p[1] + 2 * dc].join(",")); if (m != null && t != null) jumps.push([i, m, t]); }));
    const a = B.cells.map(p => p.join(",") === B.hole.join(",") ? 0 : 1);
    G = { lv, B, a, jumps, sel: -1, hist: [], over: false, center: idx.get("3,3") };
    draw(); return G;
  }
  const moves = () => G ? G.jumps.filter(([f, m, t]) => G.a[f] && G.a[m] && !G.a[t]) : [];
  function jump(f, t) {
    if (!G || G.over) return false; const j = G.jumps.find(([F, m, T]) => F === f && T === t && G.a[F] && G.a[m] && !G.a[T]); if (!j) return false;
    G.a[j[0]] = 0; G.a[j[1]] = 0; G.a[j[2]] = 1; G.hist.push(j); G.sel = -1; K.audio?.blip?.(560, .015);
    if (!moves().length) finish(); paint(); return true;
  }
  function tap(i) {
    if (!G || G.over) return false;
    if (G.a[i]) { G.sel = G.sel === i ? -1 : i; paint(); return true; }
    if (G.sel >= 0) { if (jump(G.sel, i)) return true; }
    // 빈 칸만 눌렀을 때 그 칸으로 올 수 있는 길이 하나뿐이면 바로 뛴다
    const into = moves().filter(j => j[2] === i); if (into.length === 1) return jump(into[0][0], i);
    return false;
  }
  function undo() { if (!G || !G.hist.length) return false; const [f, m, t] = G.hist.pop(); G.a[f] = 1; G.a[m] = 1; G.a[t] = 0; G.over = false; G.sel = -1; paint(); return true; }
  function finish() {
    G.over = true; const left = G.a.reduce((s, v) => s + v, 0), td = new Date().toDateString(), mid = G.lv === 1 && left === 1 && G.a[G.center];
    if (!st.best || left < st.best) st.best = left; if (left === 1) st.one++;
    let msg = left === 1 ? (mid ? L("⚪ 정중앙에 한 알! 완벽", "⚪ One stone, dead centre! Perfect") : L("⚪ 한 알만 남겼다! 완벽", "⚪ Only one stone left! Perfect")) : L(`⚪ 더 뛸 곳이 없다. ${left}알 남음`, `⚪ No more jumps. ${left} stones left`);
    if (st.day !== td) { st.day = td; const xp = Math.max(15, 70 - (left - 1) * 10); K.rpg.addXP(xp, L("바둑알 뛰어넘기", "Stone jump")); msg += ` +${xp} XP`; }
    if (G.lv === 1 && left === 1 && st.coin !== td && K.gacha) { st.coin = td; K.gacha.give(1); msg += L(", 코인 1", ", 1 coin"); }
    save(); K.toast(msg, left === 1); K.emit("peg", { lv: G.lv, left });
  }
  function paint() {
    const card = document.getElementById("card"); if (!G || !card) return; const cs = card.querySelectorAll(".pg-c"); if (cs.length !== G.a.length) return;
    const tg = new Set(G.sel >= 0 ? moves().filter(j => j[0] === G.sel).map(j => j[2]) : []);
    cs.forEach((b, i) => { b.className = "pg-c" + (G.a[i] ? " on" : "") + (G.sel === i ? " sel" : "") + (tg.has(i) ? " tg" : ""); });
    const left = G.a.reduce((s, v) => s + v, 0), s = card.querySelector(".pg-s");
    if (s) s.textContent = G.over ? L(`끝, 남은 알 ${left}`, `Done, ${left} left`) : L(`남은 알 ${left}  뛸 수 있는 길 ${moves().length}`, `${left} stones  ${moves().length} jumps possible`);
    const u = card.querySelector(".pg-u"); if (u) u.disabled = !G.hist.length;
  }
  function onKey(e) { if (G && document.querySelector("#card .pg-g") && (e.key === "z" || e.key === "Z")) { undo(); e.preventDefault(); e.stopPropagation(); } }
  function draw() {
    const card = document.getElementById("card"); if (!card || !G) return;
    if (!css) { css = true; const s = document.createElement("style"); s.textContent = ".pg-g{position:relative;width:min(280px,82vw);aspect-ratio:1;margin:8px auto;border-radius:10px;background:#d8b46a;box-shadow:inset 0 0 0 3px #a67c3a}#hud #card .pg-c{position:absolute;width:11%;aspect-ratio:1;min-height:0;padding:0;border:0;border-radius:50%;transform:translate(-50%,-50%);background:#8a6531;box-shadow:inset 0 2px 3px #0006}#hud #card .pg-c.on{background:radial-gradient(circle at 35% 30%,#fff,#d9d6cc);box-shadow:0 2px 2px #0005}#hud #card .pg-c.sel{outline:3px solid #2f7de1}#hud #card .pg-c.tg{box-shadow:0 0 0 3px #3cbf6a inset}.pg-s{text-align:center;font-size:13px;min-height:18px}.pg-lv{display:flex;gap:4px;justify-content:center}#hud #card .pg-lv button{min-height:30px;padding:2px 10px}#hud #card .pg-lv button.sel{background:#ffd447;color:#222}"; document.head.append(s); }
    if (!keyOn) { keyOn = true; addEventListener("keydown", onKey, true); }
    card.innerHTML = `<h2>⚪ ${L("바둑알 뛰어넘기", "Stone jump")}</h2><div class="fact"><small>${L("알을 누르고 옆 알 너머 빈 칸(초록 테)을 누르면 뛰어넘고, 넘은 알은 걷어 낸다. 마지막에 한 알만 남기면 완벽.", "Tap a stone, then the empty spot (green ring) past a neighbour to jump. The jumped stone is removed. Leave just one!")}</small></div><div class="pg-lv"></div><div class="pg-s"></div><div class="pg-g"></div><div class="row"></div>`;
    const lvb = card.querySelector(".pg-lv");
    [L("세모 15칸", "Triangle 15"), L("십자 33칸", "Cross 33")].forEach((t, k) => { const b = document.createElement("button"); b.type = "button"; b.className = "ghost" + (k === G.lv ? " sel" : ""); b.textContent = t; b.onclick = () => start({ lv: k }); lvb.append(b); });
    const g = card.querySelector(".pg-g");
    G.B.cells.forEach(([r, c], i) => {
      const b = document.createElement("button"); b.type = "button"; b.className = "pg-c";
      const x = G.B.tri ? 50 + (c - r / 2) * 18 : 10 + c * 13.3, y = G.B.tri ? 14 + r * 18 : 10 + r * 13.3;
      b.style.left = x + "%"; b.style.top = y + "%"; if (G.B.tri) b.style.width = "14%";
      b.setAttribute("aria-label", L(`${r + 1}줄 ${c + 1}칸`, `Row ${r + 1} spot ${c + 1}`)); b.onclick = () => tap(i); g.append(b);
    });
    const row = card.querySelector(".row");
    const u = document.createElement("button"); u.type = "button"; u.className = "ghost pg-u"; u.textContent = L("↩ 되돌리기", "↩ Undo"); u.onclick = undo; row.append(u);
    const n = document.createElement("button"); n.type = "button"; n.textContent = L("처음부터", "Restart"); n.onclick = () => start({ lv: G.lv }); row.append(n);
    const x = document.createElement("button"); x.type = "button"; x.id = "c-close"; x.textContent = L("닫기", "Close"); x.onclick = () => { G = null; K.closeCard(); }; row.append(x);
    paint(); card.hidden = false;
  }
  K.onBuilt(() => {
    if (K.fun) K.fun.add({ id: "peg", icon: "⚪", t: ["바둑알 뛰어넘기", "Stone jump"], d: ["알을 뛰어넘어 한 알만 남기기", "Jump stones until only one is left"], cat: "mini", fn: () => start(), badge: () => st.day === new Date().toDateString() ? "✓" : st.best ? L(`최소 ${st.best}`, `Best ${st.best}`) : "" });
  });
  K.peg = { start, tap, jump, moves, undo, get game() { return G; }, get state() { return st; } };
})();
