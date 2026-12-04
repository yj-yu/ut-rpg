/* campus-nonogram.js: 네모 그림 맞추기(노노그램). 8x8 칸, 줄마다 적힌 숫자만큼 이어 칠한 칸 묶음이 있다. 숫자를 보고 칸을 칠해 그림을 찾는다.
   ✕ 모드로 비어 있을 칸에 표시. 모든 가로, 세로 숫자가 맞으면 완성(그림이 꼭 같지 않아도 숫자가 맞으면 인정). 그림은 캠퍼스 물건 여덟 가지를 날마다 돌린다.
   하루 첫 완성 XP 50, 다 맞춘 그림 수. DOM만 쓴다. 저장 "<학교id>.nonogram" {done:[i], day, n, best} .
   API: K.nonogram {start(i), tap(i), clues(grid), game, PICS, state} . 이벤트 K.emit("nonogram", {pic, secs}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".nonogram", N = 8;
  const PICS = [
    ["🐈", "고양이", "Cat", ["#......#", "##....##", "########", "#.####.#", "########", "###..###", ".######.", "..####.."]],
    ["❤️", "하트", "Heart", ["........", ".##..##.", "########", "########", "########", ".######.", "..####..", "...##..."]],
    ["🌲", "나무", "Tree", ["...##...", "..####..", ".######.", "...##...", "..####..", "########", "...##...", "...##..."]],
    ["☕", "커피", "Coffee", [".#.#.#..", "#.#.#...", "........", "######..", "#######.", "######.#", "#######.", ".####..."]],
    ["📚", "책", "Book", ["########", "#..##..#", "#.####.#", "#..##..#", "#.####.#", "#..##..#", "########", "########"]],
    ["☂️", "우산", "Umbrella", ["...##...", ".######.", "########", "#..##..#", "...##...", "...##...", "...##.#.", "....##.."]],
    ["🏛️", "본관", "Main hall", ["...##...", "..####..", "########", ".#.#.#.#", ".#.#.#.#", ".#.#.#.#", "########", "########"]],
    ["⚽", "공", "Ball", ["..####..", ".#.##.#.", "##....##", "#..##..#", "#..##..#", "##....##", ".#.##.#.", "..####.."]],
  ].map(p => [p[0], p[1], p[2], p[3].join("").split("").map(c => c === "#" ? 1 : 0)]);
  let st = { done: [], day: "", n: 0, best: 0 }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let G = null, css = false;
  function runs(a) { const o = []; let k = 0; for (const v of a) { if (v) k++; else if (k) { o.push(k); k = 0; } } if (k) o.push(k); return o; }
  function clues(g) { const rows = [], cols = []; for (let y = 0; y < N; y++) rows.push(runs(g.slice(y * N, y * N + N))); for (let x = 0; x < N; x++) cols.push(runs(Array.from({ length: N }, (_, y) => g[y * N + x]))); return { rows, cols }; }
  const today = () => { const d = new Date(); return Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5); };
  function start(i) { if (i == null) i = today() % PICS.length; G = { pic: i, sol: PICS[i][3], g: Array(N * N).fill(0), x: Array(N * N).fill(0), mode: 0, over: false, t0: performance.now(), cl: clues(PICS[i][3]) }; draw(); return G; }
  function solved() { const c = clues(G.g); return JSON.stringify(c) === JSON.stringify(G.cl); }
  function tap(i) {
    if (!G || G.over) return false;
    if (G.mode) { if (!G.g[i]) G.x[i] = 1 - G.x[i]; } else { G.g[i] = 1 - G.g[i]; G.x[i] = 0; }
    K.audio?.blip?.(G.g[i] ? 560 : 420, .015);
    if (solved()) finish(); paint(); return G.g[i];
  }
  function finish() {
    G.over = true; const secs = Math.round((performance.now() - G.t0) / 1000), td = new Date().toDateString(); st.n++; if (!st.done.includes(G.pic)) st.done.push(G.pic);
    const p = PICS[G.pic]; let msg = L(`${p[0]} ${p[1]} 완성! ${secs}초`, `${p[0]} ${p[2]} done! ${secs}s`);
    if (!st.best || secs < st.best) { st.best = secs; msg += L(" (최고)", " (best)"); }
    if (st.day !== td) { st.day = td; K.rpg.addXP(50, L("네모 그림 맞추기", "Picture logic")); msg += " +50 XP"; }
    save(); K.toast(msg, true); K.emit("nonogram", { pic: G.pic, secs });
  }
  function paint() {
    const cs = document.querySelectorAll("#card .ng-c"); if (!G || cs.length !== N * N) return;
    cs.forEach((b, i) => { b.className = "ng-c" + (G.g[i] ? " f" : "") + (G.x[i] ? " x" : "") + (i % N === 3 ? " vr" : "") + (Math.floor(i / N) === 3 ? " hr" : ""); b.textContent = G.x[i] ? "✕" : ""; });
    const cur = clues(G.g);
    document.querySelectorAll("#card .ng-r").forEach((e, y) => e.classList.toggle("ok", JSON.stringify(cur.rows[y]) === JSON.stringify(G.cl.rows[y])));
    document.querySelectorAll("#card .ng-k").forEach((e, x) => e.classList.toggle("ok", JSON.stringify(cur.cols[x]) === JSON.stringify(G.cl.cols[x])));
    const m = document.querySelector("#card .ng-m"); if (m) m.textContent = G.mode ? L("✕ 표시", "✕ Mark") : L("■ 칠하기", "■ Fill");
    const s = document.querySelector("#card .ng-s"); if (s) s.textContent = G.over ? L(`완성! 그림은 ${PICS[G.pic][0]} ${PICS[G.pic][1]}`, `Solved! It's a ${PICS[G.pic][2].toLowerCase()} ${PICS[G.pic][0]}`) : L(`숫자만큼 이어 칠하자. 맞춘 그림 ${st.done.length}/${PICS.length}`, `Fill runs matching the numbers. Pictures solved ${st.done.length}/${PICS.length}`);
  }
  function draw() {
    const card = document.getElementById("card"); if (!card || !G) return;
    if (!css) { css = true; const s = document.createElement("style"); s.textContent = `.ng-w{display:grid;grid-template-columns:auto repeat(${N},1fr);gap:2px;width:min(330px,88vw);margin:6px auto;align-items:end}.ng-k{font:600 10.5px/1.15 sans-serif;text-align:center;color:#cfe0ee;white-space:pre}.ng-r{font:600 10.5px/1 sans-serif;color:#cfe0ee;text-align:right;padding-right:4px;align-self:center;white-space:nowrap}.ng-k.ok,.ng-r.ok{color:#5fd08f}#hud #card .ng-c,.ng-c{min-height:0;aspect-ratio:1;padding:0;border:0;border-radius:3px;background:#e9e4d8;color:#9a8f7a;font-size:12px;box-shadow:none}#hud #card .ng-c.f{background:#2a3440}#hud #card .ng-c.vr{margin-right:2px}#hud #card .ng-c.hr{margin-bottom:2px}.ng-s{text-align:center;font-size:13px}`; document.head.append(s); }
    card.innerHTML = `<h2>🔲 ${L("네모 그림 맞추기", "Picture logic")}</h2><div class="ng-s"></div><div class="ng-w"></div><div class="row"></div>`;
    const w = card.querySelector(".ng-w"); w.append(document.createElement("span"));
    G.cl.cols.forEach(c => { const e = document.createElement("span"); e.className = "ng-k"; e.textContent = (c.length ? c : [0]).join("\n"); w.append(e); });
    for (let y = 0; y < N; y++) {
      const r = document.createElement("span"); r.className = "ng-r"; r.textContent = (G.cl.rows[y].length ? G.cl.rows[y] : [0]).join(" "); w.append(r);
      for (let x = 0; x < N; x++) { const i = y * N + x, b = document.createElement("button"); b.type = "button"; b.className = "ng-c"; b.onclick = () => tap(i); b.oncontextmenu = e => { e.preventDefault(); const m = G.mode; G.mode = 1; tap(i); G.mode = m; }; w.append(b); }
    }
    const row = card.querySelector(".row");
    const m = document.createElement("button"); m.type = "button"; m.className = "ng-m ghost"; m.onclick = () => { G.mode = 1 - G.mode; paint(); }; row.append(m);
    const n = document.createElement("button"); n.type = "button"; n.className = "ghost"; n.textContent = L("다른 그림", "Another"); n.onclick = () => start((G.pic + 1) % PICS.length); row.append(n);
    const x = document.createElement("button"); x.type = "button"; x.id = "c-close"; x.textContent = L("닫기", "Close"); x.onclick = () => { G = null; K.closeCard(); }; row.append(x);
    paint(); card.hidden = false;
  }
  K.onBuilt(() => {
    if (K.fun) K.fun.add({ id: "nonogram", icon: "🔲", t: ["네모 그림 맞추기", "Picture logic"], d: ["숫자를 보고 칸을 칠해 숨은 그림 찾기", "Fill cells by the numbers to reveal a picture"], cat: "mini", fn: () => start(), badge: () => st.day === new Date().toDateString() ? "" : L("오늘 XP", "XP today") });
  });
  K.nonogram = { start, tap, clues, PICS, get game() { return G; }, get state() { return st; } };
})();
