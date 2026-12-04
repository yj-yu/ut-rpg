/* campus-lightsout.js: 강의실 불 끄기. 밤 10시 공학관 창문 5x5, 창 하나를 누르면 그 방과 위아래 양옆 방 불이 같이 바뀐다(켜짐은 꺼짐, 꺼짐은 켜짐). 모든 불을 끄면 성공.
   판은 다 꺼진 상태에서 몰래 몇 번 눌러 만들므로 늘 풀 수 있다. 쉬움 4번, 보통 7번, 어려움 10번 섞음. 하루 첫 성공 XP 40, 어려움은 +20. 💡 도움말은 섞을 때 누른 칸 하나를 알려 준다(한 판 세 번).
   DOM만 쓴다. 저장 "<학교id>.lightsout" {w, day, best} . API: K.lightsout {start({lv, seed}), tap(i), hint(), game, state} . 이벤트 K.emit("lightsout", {lv, moves}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".lightsout", N = 5, MIX = [4, 7, 10];
  let st = { w: 0, day: "", best: 0 }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let G = null, css = false;
  function rng(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function flip(a, i) { const x = i % N, y = (i / N) | 0; a[i] ^= 1; if (x > 0) a[i - 1] ^= 1; if (x < N - 1) a[i + 1] ^= 1; if (y > 0) a[i - N] ^= 1; if (y < N - 1) a[i + N] ^= 1; }
  function start(o) {
    o = o || {}; const lv = o.lv == null ? (K.funlv ? K.funlv.get("lightsout", G ? G.lv : 1) : G ? G.lv : 1) : o.lv, r = rng(o.seed == null ? (Date.now() & 0xffffff) : o.seed), a = Array(N * N).fill(0), pressed = new Set();
    while (pressed.size < MIX[lv]) pressed.add(Math.floor(r() * N * N));
    pressed.forEach(i => flip(a, i)); if (!a.some(v => v)) { flip(a, 12); pressed.add(12); }
    G = { lv, a, need: pressed, moves: 0, hints: 3, hi: -1, over: false }; draw(); return G;
  }
  function tap(i) {
    if (!G || G.over) return false; flip(G.a, i); G.moves++; if (G.need.has(i)) G.need.delete(i); else G.need.add(i); G.hi = -1;
    K.audio?.blip?.(G.a[i] ? 620 : 380, .015); if (!G.a.some(v => v)) finish(); paint(); return true;
  }
  function hint() { if (!G || G.over || G.hints <= 0 || !G.need.size) return -1; G.hints--; G.hi = [...G.need][0]; paint(); return G.hi; }
  function finish() {
    G.over = true; st.w++; const td = new Date().toDateString(); if (!st.best || G.moves < st.best) st.best = G.moves;
    let msg = L(`🌙 다 껐다! ${G.moves}번 만에`, `🌙 All lights off in ${G.moves} taps!`);
    if (st.day !== td) { st.day = td; const xp = 40 + (G.lv === 2 ? 20 : 0); K.rpg.addXP(xp, L("강의실 불 끄기", "Lights out")); msg += ` +${xp} XP`; }
    save(); K.toast(msg, true); K.emit("lightsout", { lv: G.lv, moves: G.moves });
  }
  function paint() {
    const cs = document.querySelectorAll("#card .lo-c"); if (!G || cs.length !== N * N) return;
    cs.forEach((b, i) => { b.className = "lo-c" + (G.a[i] ? " on" : "") + (G.hi === i ? " hi" : ""); });
    const s = document.querySelector("#card .lo-s"); if (s) s.textContent = G.over ? L(`퇴근 완료! ${G.moves}번`, `Building dark! ${G.moves} taps`) : L(`켜진 방 ${G.a.filter(v => v).length}  누른 수 ${G.moves}`, `${G.a.filter(v => v).length} lit  ${G.moves} taps`);
    const h = document.querySelector("#card .lo-h"); if (h) { h.textContent = `💡 ${G.hints}`; h.disabled = G.over || !G.hints; }
  }
  function draw() {
    const card = document.getElementById("card"); if (!card || !G) return;
    if (!css) { css = true; const s = document.createElement("style"); s.textContent = ".lo-g{display:grid;grid-template-columns:repeat(5,1fr);gap:5px;width:min(260px,80vw);margin:8px auto;padding:8px;border-radius:8px;background:#5b6470}#hud #card .lo-c{min-height:0;aspect-ratio:1;padding:0;border:2px solid #39414b;border-radius:3px;background:#1b2330;box-shadow:none}#hud #card .lo-c.on{background:#ffe08a;box-shadow:0 0 10px #ffd447}#hud #card .lo-c.hi{outline:3px solid #6cf}.lo-s{text-align:center;font-size:13px}.lo-lv{display:flex;gap:4px;justify-content:center}#hud #card .lo-lv button{min-height:30px;padding:2px 10px}#hud #card .lo-lv button.sel{background:#ffd447;color:#222}"; document.head.append(s); }
    card.innerHTML = `<h2>🌙 ${L("강의실 불 끄기", "Lights out")}</h2><div class="fact"><small>${L("창을 누르면 그 방과 위아래 양옆 방 불이 바뀐다. 다 끄고 퇴근!", "Tapping a window flips it and its neighbours. Turn them all off!")}</small></div><div class="lo-lv"></div><div class="lo-s"></div><div class="lo-g"></div><div class="row"></div>`;
    const lvb = card.querySelector(".lo-lv");
    [L("쉬움", "Easy"), L("보통", "Normal"), L("어려움", "Hard")].forEach((t, k) => { const b = document.createElement("button"); b.type = "button"; b.className = "ghost" + (k === G.lv ? " sel" : ""); b.textContent = t; b.onclick = () => start({ lv: k }); lvb.append(b); });
    const g = card.querySelector(".lo-g"); for (let i = 0; i < N * N; i++) { const b = document.createElement("button"); b.type = "button"; b.className = "lo-c"; b.setAttribute("aria-label", L(`${i + 1}번 창`, `Window ${i + 1}`)); b.onclick = () => tap(i); g.append(b); }
    const row = card.querySelector(".row");
    const h = document.createElement("button"); h.type = "button"; h.className = "ghost lo-h"; h.title = L("도움말", "Hint"); h.onclick = hint; row.append(h);
    const n = document.createElement("button"); n.type = "button"; n.textContent = L("새 판", "New board"); n.onclick = () => start({ lv: G.lv }); row.append(n);
    const x = document.createElement("button"); x.type = "button"; x.id = "c-close"; x.textContent = L("닫기", "Close"); x.onclick = () => { G = null; K.closeCard(); }; row.append(x);
    paint(); card.hidden = false;
  }
  K.onBuilt(() => {
    if (K.fun) K.fun.add({ id: "lightsout", icon: "🌙", t: ["강의실 불 끄기", "Lights out"], d: ["창 불을 모두 끄는 퍼즐", "Turn off every window light"], cat: "mini", fn: () => start(), badge: () => st.day === new Date().toDateString() ? "✓" : st.w ? `${st.w}` : "" });
  });
  K.lightsout = { start, tap, hint, get game() { return G; }, get state() { return st; } };
})();
