/* campus-wires.js: 실험실 전선 잇기. 가운데 ⚡ 전원에서 모든 칸으로 전선이 이어지도록 칸을 눌러 돌린다(오른쪽으로 90도). 끝 칸에는 💡 전구가 있고 전기가 닿으면 노랗게 켜진다.
   판은 무작위 생성 나무(모든 칸이 한 줄기로 이어지는 길)를 만든 뒤 칸마다 돌려 섞으므로 늘 풀 수 있다. 쉬움 4x4, 보통 5x5, 어려움 6x6. 캔버스 2D 하나.
   하루 첫 완성 XP 50(어려움 +20). 저장 "<학교id>.wires" {w, day, best} . API: K.wires {start({lv, seed}), rot(i), lit(), game, state} . 이벤트 K.emit("wires", {lv, moves}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".wires", SZ = [4, 5, 6], PX = 300;
  let st = { w: 0, day: "", best: 0 }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let G = null, css = false;
  const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0], R = m => ((m << 1) | (m >> 3)) & 15;
  function rng(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function start(o = {}) {
    const lv = o.lv == null ? (K.funlv ? K.funlv.get("wires", G ? G.lv : 1) : G ? G.lv : 1) : o.lv, N = SZ[lv], r = rng(o.seed == null ? (Date.now() & 0xffffff) : o.seed), m = Array(N * N).fill(0), src = Math.floor(N / 2) * N + Math.floor(N / 2);
    const seen = new Set([src]), list = [src];
    while (list.length) {
      const k = r() < .5 ? list.length - 1 : Math.floor(r() * list.length), c = list[k], x = c % N, y = Math.floor(c / N), opt = [];
      for (let d = 0; d < 4; d++) { const nx = x + DX[d], ny = y + DY[d], n = ny * N + nx; if (nx >= 0 && ny >= 0 && nx < N && ny < N && !seen.has(n)) opt.push([d, n]); }
      if (!opt.length) { list.splice(k, 1); continue; }
      const [d, n] = opt[Math.floor(r() * opt.length)]; m[c] |= 1 << d; m[n] |= 1 << ((d + 2) % 4); seen.add(n); list.push(n);
    }
    const t = m.slice(); for (let i = 0; i < t.length; i++) { let k = Math.floor(r() * 4); while (k--) t[i] = R(t[i]); }
    G = { lv, N, src, m: t, sol: m, moves: 0, over: false, t0: performance.now() };
    for (let i = 0; lit().every(v => v) && i < t.length; i++) if (t[i] !== R(t[i])) t[i] = R(t[i]); // 섞었는데 이미 풀린 판이면 하나 돌려 둔다
    draw(); return G;
  }
  function lit() {
    const { N, m, src } = G, on = Array(N * N).fill(false), q = [src]; on[src] = true;
    while (q.length) { const c = q.pop(), x = c % N, y = Math.floor(c / N); for (let d = 0; d < 4; d++) { if (!(m[c] >> d & 1)) continue; const nx = x + DX[d], ny = y + DY[d]; if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue; const n = ny * N + nx; if (!on[n] && (m[n] >> ((d + 2) % 4) & 1)) { on[n] = true; q.push(n); } } }
    return on;
  }
  function rot(i) {
    if (!G || G.over) return false; G.m[i] = R(G.m[i]); G.moves++; K.audio?.blip?.(440, .01);
    if (lit().every(v => v)) finish(); render(); return true;
  }
  function finish() {
    G.over = true; st.w++; const secs = Math.round((performance.now() - G.t0) / 1000), td = new Date().toDateString();
    let msg = L(`💡 불이 다 켜졌다! ${G.moves}번, ${secs}초`, `💡 All lit! ${G.moves} turns, ${secs}s`); if (!st.best || secs < st.best) { st.best = secs; msg += L(" (최고)", " (best)"); }
    if (st.day !== td) { st.day = td; const xp = 50 + (G.lv === 2 ? 20 : 0); K.rpg.addXP(xp, L("실험실 전선 잇기", "Lab wiring")); msg += ` +${xp} XP`; }
    save(); K.toast(msg, true); K.emit("wires", { lv: G.lv, moves: G.moves });
  }
  function render() {
    const cv = document.querySelector("#card .wr-cv"); if (!cv || !G) return; const x = cv.getContext("2d"), N = G.N, c = PX / N, on = lit();
    x.fillStyle = "#1d2733"; x.fillRect(0, 0, PX, PX);
    for (let i = 0; i < N * N; i++) {
      const cx = (i % N) * c + c / 2, cy = Math.floor(i / N) * c + c / 2, mm = G.m[i], deg = [0, 1, 2, 3].filter(d => mm >> d & 1).length;
      x.fillStyle = "#26323f"; x.fillRect(cx - c / 2 + 1, cy - c / 2 + 1, c - 2, c - 2);
      x.strokeStyle = on[i] ? "#ffd447" : "#7b8794"; x.lineWidth = c * .16; x.lineCap = "round";
      for (let d = 0; d < 4; d++) if (mm >> d & 1) { x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + DX[d] * c / 2, cy + DY[d] * c / 2); x.stroke(); }
      x.font = `${c * .45}px sans-serif`; x.textAlign = "center"; x.textBaseline = "middle";
      if (i === G.src) x.fillText("⚡", cx, cy + 1); else if (deg === 1) { x.globalAlpha = on[i] ? 1 : .45; x.fillText("💡", cx, cy + 1); x.globalAlpha = 1; }
    }
    const s = document.querySelector("#card .wr-s"); if (s) s.textContent = G.over ? L("완성!", "Done!") : L(`켜진 칸 ${on.filter(v => v).length}/${N * N}  돌린 수 ${G.moves}`, `${on.filter(v => v).length}/${N * N} powered  ${G.moves} turns`);
  }
  function draw() {
    const card = document.getElementById("card"); if (!card || !G) return;
    if (!css) { css = true; const s = document.createElement("style"); s.textContent = ".wr-cv{display:block;margin:6px auto;width:min(300px,80vw);border-radius:8px;touch-action:manipulation;cursor:pointer}.wr-s{text-align:center;font-size:13px}.wr-lv{display:flex;gap:4px;justify-content:center}#hud #card .wr-lv button{min-height:30px;padding:2px 10px}#hud #card .wr-lv button.sel{background:#ffd447;color:#222}"; document.head.append(s); }
    card.innerHTML = `<h2>💡 ${L("실험실 전선 잇기", "Lab wiring")}</h2><div class="fact"><small>${L("칸을 눌러 돌려 ⚡ 전원에서 모든 칸으로 전기를 보내자.", "Tap tiles to rotate them until power reaches every tile.")}</small></div><div class="wr-lv"></div><div class="wr-s"></div><canvas class="wr-cv" width="${PX}" height="${PX}"></canvas><div class="row"></div>`;
    const lvb = card.querySelector(".wr-lv"); [L("쉬움", "Easy"), L("보통", "Normal"), L("어려움", "Hard")].forEach((t, k) => { const b = document.createElement("button"); b.type = "button"; b.className = "ghost" + (k === G.lv ? " sel" : ""); b.textContent = t; b.onclick = () => start({ lv: k }); lvb.append(b); });
    const cv = card.querySelector(".wr-cv"); cv.onclick = e => { const b = cv.getBoundingClientRect(), N = G.N, i = Math.floor((e.clientY - b.top) / b.height * N) * N + Math.floor((e.clientX - b.left) / b.width * N); if (i >= 0 && i < N * N) rot(i); };
    const row = card.querySelector(".row");
    const n = document.createElement("button"); n.type = "button"; n.textContent = L("새 판", "New board"); n.onclick = () => start({ lv: G.lv }); row.append(n);
    const x = document.createElement("button"); x.type = "button"; x.id = "c-close"; x.textContent = L("닫기", "Close"); x.onclick = () => { G = null; K.closeCard(); }; row.append(x);
    render(); card.hidden = false;
  }
  K.onBuilt(() => {
    if (K.fun) K.fun.add({ id: "wires", icon: "💡", t: ["실험실 전선 잇기", "Lab wiring"], d: ["칸을 돌려 모든 전구에 불 켜기", "Rotate tiles to light every bulb"], cat: "mini", fn: () => start(), badge: () => st.day === new Date().toDateString() ? "✓" : st.w ? `${st.w}` : "" });
  });
  K.wires = { start, rot, lit: () => G ? lit() : [], get game() { return G; }, get state() { return st; } };
})();
