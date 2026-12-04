/* campus-hanoi.js: 도서관 책탑 옮기기(하노이 탑). 반납 카트 세 칸, 왼쪽 칸에 크기 순으로 쌓인 책을 오른쪽 칸으로 옮긴다. 한 번에 맨 위 책 한 권, 큰 책을 작은 책 위에 올리면 안 된다.
   쉬움 3권, 보통 4권, 어려움 5권. 최소 수(2^n-1)로 끝내면 "깔끔하게". 하루 첫 성공 XP 30, 어려움 +20, 깔끔하게 +15. Z 되돌리기, 1 2 3 키로 칸 고르기.
   DOM만 쓴다. 저장 "<학교id>.hanoi" {w, perf, day, best5} . API: K.hanoi {start({lv}), pick(i), undo(), solve(), game, state} . 이벤트 K.emit("hanoi", {lv, moves, perfect}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".hanoi", NS = [3, 4, 5];
  const COL = ["#e57373", "#ffb74d", "#fff176", "#81c784", "#64b5f6"];
  let st = { w: 0, perf: 0, day: "", best5: 0 }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let G = null, css = false, keyOn = false;
  function start(o) {
    o = o || {}; const lv = o.lv == null ? (K.funlv ? K.funlv.get("hanoi", G ? G.lv : 1) : G ? G.lv : 1) : o.lv, n = NS[lv];
    G = { lv, n, p: [Array.from({ length: n }, (_, i) => n - i), [], []], sel: -1, moves: 0, hist: [], over: false, min: (1 << n) - 1 };
    draw(); return G;
  }
  function move(a, b) {
    const A = G.p[a], B = G.p[b]; if (!A.length || a === b) return false;
    if (B.length && B[B.length - 1] < A[A.length - 1]) return false;
    B.push(A.pop()); G.moves++; G.hist.push([a, b]); return true;
  }
  function pick(i) {
    if (!G || G.over) return false;
    if (G.sel < 0) { if (!G.p[i].length) return false; G.sel = i; paint(); return true; }
    const a = G.sel; G.sel = -1;
    if (a === i) { paint(); return false; }
    const ok = move(a, i);
    if (!ok) { K.audio?.blip?.(200, .02); const s = document.querySelector("#card .hn-s"); if (s) s.textContent = L("큰 책은 작은 책 위에 못 올려요", "A big book can't go on a smaller one"); return false; }
    K.audio?.blip?.(440 + G.p[i][G.p[i].length - 1] * 60, .015);
    if (G.p[2].length === G.n) finish();
    paint(); return true;
  }
  function undo() { if (!G || G.over || !G.hist.length) return false; const [a, b] = G.hist.pop(); G.p[a].push(G.p[b].pop()); G.moves++; G.sel = -1; paint(); return true; }
  function solve() { // 시험용: 최소 수 풀이를 차례로 둔다
    if (!G) return 0; const go = (k, a, b, c) => { if (!k) return; go(k - 1, a, c, b); pick(a); pick(b); go(k - 1, c, b, a); };
    G.sel = -1; go(G.n, 0, 2, 1); return G.moves;
  }
  function finish() {
    G.over = true; st.w++; const perfect = G.moves === G.min, td = new Date().toDateString();
    if (perfect) st.perf++; if (G.n === 5 && (!st.best5 || G.moves < st.best5)) st.best5 = G.moves;
    let msg = perfect ? L(`📚 깔끔하게 정리! 최소 ${G.moves}번`, `📚 Perfect shelving in ${G.moves} moves!`) : L(`📚 다 옮겼다! ${G.moves}번 (최소 ${G.min})`, `📚 All moved in ${G.moves} (best ${G.min})`);
    if (st.day !== td) { st.day = td; const xp = 30 + (G.lv === 2 ? 20 : 0) + (perfect ? 15 : 0); K.rpg.addXP(xp, L("책탑 옮기기", "Book tower")); msg += ` +${xp} XP`; }
    save(); K.toast(msg, true); K.emit("hanoi", { lv: G.lv, moves: G.moves, perfect });
  }
  function paint() {
    const card = document.getElementById("card"); if (!G || !card) return;
    card.querySelectorAll(".hn-p").forEach((el, i) => {
      el.classList.toggle("sel", G.sel === i);
      el.innerHTML = G.p[i].map((s, k) => `<i style="width:${30 + s * 13}%;background:${COL[s - 1]}${G.sel === i && k === G.p[i].length - 1 ? ";transform:translateY(-8px)" : ""}"></i>`).reverse().join("");
    });
    const s = card.querySelector(".hn-s"); if (s) s.textContent = G.over ? L(`반납 완료! ${G.moves}번`, `Shelved! ${G.moves} moves`) : L(`옮긴 수 ${G.moves}  최소 ${G.min}`, `Moves ${G.moves}  best ${G.min}`);
    const u = card.querySelector(".hn-u"); if (u) u.disabled = G.over || !G.hist.length;
  }
  function onKey(e) {
    if (!G || !document.querySelector("#card .hn-g")) return;
    if (e.key === "1" || e.key === "2" || e.key === "3") { pick(+e.key - 1); e.preventDefault(); e.stopPropagation(); }
    else if (e.key === "z" || e.key === "Z") { undo(); e.preventDefault(); e.stopPropagation(); }
  }
  function draw() {
    const card = document.getElementById("card"); if (!card || !G) return;
    if (!css) { css = true; const s = document.createElement("style"); s.textContent = ".hn-g{display:flex;gap:6px;width:min(320px,88vw);margin:8px auto;padding:8px 8px 0;border-radius:8px;background:#6d4c33}#hud #card .hn-p{flex:1;min-height:150px;padding:0 0 6px;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:3px;border:0;border-bottom:6px solid #3e2a1c;border-radius:4px 4px 0 0;background:linear-gradient(90deg,transparent 47%,#a1887f 47%,#a1887f 53%,transparent 53%);box-shadow:none}#hud #card .hn-p.sel{background-color:#8d6e63}.hn-p i{display:block;height:20px;border-radius:3px;border:1px solid #0004;transition:transform .1s}.hn-s{text-align:center;font-size:13px;min-height:18px}.hn-lv{display:flex;gap:4px;justify-content:center}#hud #card .hn-lv button{min-height:30px;padding:2px 10px}#hud #card .hn-lv button.sel{background:#ffd447;color:#222}"; document.head.append(s); }
    if (!keyOn) { keyOn = true; addEventListener("keydown", onKey, true); }
    card.innerHTML = `<h2>📚 ${L("도서관 책탑 옮기기", "Library book tower")}</h2><div class="fact"><small>${L("왼쪽 카트의 책을 오른쪽 카트로. 한 번에 맨 위 한 권, 큰 책은 작은 책 위에 못 올린다. 칸을 눌러 들고 다른 칸을 눌러 내려놓기.", "Move the stack to the right cart. One top book at a time, never a big book on a smaller one. Tap a cart to lift, tap another to drop.")}</small></div><div class="hn-lv"></div><div class="hn-s"></div><div class="hn-g"><button type="button" class="hn-p"></button><button type="button" class="hn-p"></button><button type="button" class="hn-p"></button></div><div class="row"></div>`;
    const lvb = card.querySelector(".hn-lv");
    [L("3권", "3 books"), L("4권", "4 books"), L("5권", "5 books")].forEach((t, k) => { const b = document.createElement("button"); b.type = "button"; b.className = "ghost" + (k === G.lv ? " sel" : ""); b.textContent = t; b.onclick = () => start({ lv: k }); lvb.append(b); });
    card.querySelectorAll(".hn-p").forEach((b, i) => { b.setAttribute("aria-label", L(`${i + 1}번 카트`, `Cart ${i + 1}`)); b.onclick = () => pick(i); });
    const row = card.querySelector(".row");
    const u = document.createElement("button"); u.type = "button"; u.className = "ghost hn-u"; u.textContent = L("↩ 되돌리기", "↩ Undo"); u.onclick = undo; row.append(u);
    const n = document.createElement("button"); n.type = "button"; n.textContent = L("처음부터", "Restart"); n.onclick = () => start({ lv: G.lv }); row.append(n);
    const x = document.createElement("button"); x.type = "button"; x.id = "c-close"; x.textContent = L("닫기", "Close"); x.onclick = () => { G = null; K.closeCard(); }; row.append(x);
    paint(); card.hidden = false;
  }
  K.onBuilt(() => {
    if (K.fun) K.fun.add({ id: "hanoi", icon: "🗼", t: ["도서관 책탑 옮기기", "Library book tower"], d: ["책을 크기 순서 그대로 옆 카트로", "Move the book stack, big under small"], cat: "mini", fn: () => start(), badge: () => st.day === new Date().toDateString() ? "✓" : st.w ? `${st.w}` : "" });
  });
  K.hanoi = { start, pick, undo, solve, get game() { return G; }, get state() { return st; } };
})();
