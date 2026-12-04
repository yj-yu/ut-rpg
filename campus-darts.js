/* campus-darts.js: 축제 다트 부스. 가로 조준선이 흔들릴 때 한 번 눌러 멈추고, 세로 조준선이 흔들릴 때 또 눌러 던진다. 손이 살짝 떨린다.
   점수는 보통 다트판(20칸, 트리플, 더블, 불 25, 불스아이 50). 3라운드 9발, 라운드마다 조준선이 빨라진다.
   하루 첫 판 XP(20 + 점수/10, 최대 60), 200점 이상이면 하루 코인 1. 저장 "<학교id>.darts" {best, plays, day, coin, t60} .
   API: K.darts {start({manual, seed}), tap(), step(ms), score(dx, dy), throwAt(dx, dy), game, state} . 이벤트 K.emit("darts", {score}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".darts", W = 280, C = W / 2, R = 128;
  const SEC = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5], RR = [6.35, 15.9, 99, 107, 162, 170].map(v => v / 170 * R);
  let st = { best: 0, plays: 0, day: "", coin: "", t60: 0 }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let G = null, css = false, raf = 0, last = 0;
  function rng(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function score(dx, dy) {
    const d = Math.hypot(dx, dy); if (d <= RR[0]) return [50, "BULL"]; if (d <= RR[1]) return [25, "25"]; if (d > RR[5]) return [0, L("빗나감", "Miss")];
    const a = (Math.atan2(dx, -dy) * 180 / Math.PI + 360 + 9) % 360, n = SEC[Math.floor(a / 18) % 20];
    if (d >= RR[2] && d <= RR[3]) return [n * 3, "T" + n]; if (d >= RR[4]) return [n * 2, "D" + n]; return [n, String(n)];
  }
  function start(o) {
    o = o || {}; cancelAnimationFrame(raf);
    G = { r: rng(o.seed == null ? (Date.now() & 0xffffff) : o.seed), t: 0, phase: "x", ax: 0, darts: [], total: 0, over: false, manual: !!o.manual, last: "" };
    draw(); last = performance.now(); if (!G.manual) raf = requestAnimationFrame(loop); return G;
  }
  const round = () => Math.min(2, Math.floor(G.darts.length / 3));
  const sweep = () => Math.sin(G.t * (1.6 + round() * .55) * Math.PI) * (R + 8);
  function step(ms) { if (G && !G.over) G.t += ms / 1000; }
  function loop(now) { if (!G) return; if (!document.querySelector("#card .dr-cv")) { cancelAnimationFrame(raf); G = null; return; } step(Math.min(40, now - last)); last = now; render(); if (!G.over) raf = requestAnimationFrame(loop); }
  function throwAt(dx, dy) {
    if (!G || G.over) return null; const [p, lab] = score(dx, dy); G.darts.push({ dx, dy, p }); G.total += p; G.last = lab + (p ? ` +${p}` : "");
    K.audio?.blip?.(p >= 50 ? 1047 : p >= 30 ? 880 : p ? 660 : 200, .05); if (p >= 60) st.t60++;
    if (G.darts.length >= 9) end(); render(); return p;
  }
  function tap() {
    if (!G || G.over) return false;
    if (G.phase === "x") { G.ax = sweep(); G.phase = "y"; G.t = .37; return true; }
    const sh = 3 + round() * 1.5, dx = G.ax + (G.r() - .5) * 2 * sh, dy = sweep() + (G.r() - .5) * 2 * sh;
    G.phase = "x"; G.t = 0; throwAt(dx, dy); return true;
  }
  function end() {
    G.over = true; cancelAnimationFrame(raf); st.plays++; const td = new Date().toDateString(), s = G.total;
    let msg = L(`🎯 9발 ${s}점`, `🎯 9 darts, ${s} points`); if (s > st.best) { st.best = s; msg += L(" (최고 기록!)", " (new best!)"); }
    if (st.day !== td) { st.day = td; const xp = Math.min(60, 20 + Math.floor(s / 10)); K.rpg.addXP(xp, L("축제 다트", "Festival darts")); msg += ` +${xp} XP`; }
    if (s >= 200 && st.coin !== td && K.gacha) { st.coin = td; K.gacha.give(1); msg += L(", 코인 1", ", 1 coin"); }
    save(); K.toast(msg, s >= 150); K.emit("darts", { score: s });
    const card = document.getElementById("card"), b = card && card.querySelector(".dr-go"); if (b) b.textContent = L("한 판 더", "Play again");
  }
  function render() {
    const card = document.getElementById("card"), cv = card && card.querySelector(".dr-cv"); if (!cv || !G) return; const c = cv.getContext("2d");
    c.fillStyle = "#1c2633"; c.fillRect(0, 0, W, W);
    for (let k = 0; k < 20; k++) { const a0 = (k * 18 - 9 - 90) * Math.PI / 180, a1 = a0 + Math.PI / 10, dark = k % 2 === 0;
      [[RR[5], RR[4], dark ? "#d6403a" : "#2f9e57"], [RR[4], RR[3], dark ? "#1d1d1d" : "#f1e6c8"], [RR[3], RR[2], dark ? "#d6403a" : "#2f9e57"], [RR[2], RR[1], dark ? "#1d1d1d" : "#f1e6c8"]].forEach(([ro, ri, col]) => { c.beginPath(); c.arc(C, C, ro, a0, a1); c.arc(C, C, ri, a1, a0, true); c.closePath(); c.fillStyle = col; c.fill(); }); }
    c.beginPath(); c.arc(C, C, RR[1], 0, 7); c.fillStyle = "#2f9e57"; c.fill(); c.beginPath(); c.arc(C, C, RR[0], 0, 7); c.fillStyle = "#d6403a"; c.fill();
    c.fillStyle = "#fff"; c.font = "700 9px system-ui"; c.textAlign = "center"; c.textBaseline = "middle";
    SEC.forEach((n, k) => { const a = (k * 18 - 90) * Math.PI / 180; c.fillText(n, C + Math.cos(a) * (R + 7), C + Math.sin(a) * (R + 7)); });
    G.darts.forEach((d, k) => { c.fillStyle = k >= G.darts.length - 3 || G.over ? "#ffd447" : "rgba(255,212,71,.35)"; c.beginPath(); c.arc(C + d.dx, C + d.dy, 3.2, 0, 7); c.fill(); c.strokeStyle = "#222"; c.lineWidth = 1; c.stroke(); });
    if (!G.over) { c.strokeStyle = "rgba(255,255,255,.9)"; c.lineWidth = 2;
      const x = G.phase === "x" ? sweep() : G.ax; c.beginPath(); c.moveTo(C + x, 0); c.lineTo(C + x, W); c.stroke();
      if (G.phase === "y") { const y = sweep(); c.beginPath(); c.moveTo(0, C + y); c.lineTo(W, C + y); c.stroke(); c.beginPath(); c.arc(C + x, C + y, 6, 0, 7); c.stroke(); } }
    const s = card.querySelector(".dr-s"); if (s) s.textContent = G.over ? L(`끝! ${G.total}점  최고 ${st.best}`, `Done! ${G.total} pts  best ${st.best}`) : L(`${round() + 1}라운드  ${G.darts.length % 3 + 1}번째 다트  합계 ${G.total}`, `Round ${round() + 1}  dart ${G.darts.length % 3 + 1}  total ${G.total}`) + (G.last ? `  (${G.last})` : "");
  }
  function draw() {
    const card = document.getElementById("card"); if (!card || !G) return;
    if (!css) { css = true; const s = document.createElement("style"); s.textContent = ".dr-cv{display:block;margin:6px auto;width:min(280px,78vw);aspect-ratio:1;border-radius:10px;touch-action:none}.dr-s{text-align:center;font-size:13px;min-height:18px}"; document.head.append(s); }
    card.innerHTML = `<h2>🎯 ${L("축제 다트 부스", "Festival darts")}</h2><div class="fact"><small>${L("세로 줄이 흔들릴 때 판을 눌러 멈추고, 가로 줄이 흔들릴 때 또 눌러 던진다. 9발 합계로 겨룬다. 가운데보다 20의 트리플(좁은 안쪽 고리)이 더 크다!", "Tap the board to stop the vertical line, then tap again to stop the horizontal one and throw. Nine darts in total. Treble 20 (the narrow inner ring) beats the bullseye!")}</small></div><div class="dr-s"></div><canvas class="dr-cv" width="${W}" height="${W}"></canvas><div class="row"></div>`;
    const cv = card.querySelector(".dr-cv"); cv.onpointerdown = ev => { ev.preventDefault(); tap(); };
    const row = card.querySelector(".row");
    const n = document.createElement("button"); n.type = "button"; n.className = "dr-go"; n.textContent = L("새 판", "New game"); n.onclick = () => start(); row.append(n);
    const x = document.createElement("button"); x.type = "button"; x.id = "c-close"; x.textContent = L("닫기", "Close"); x.onclick = () => { cancelAnimationFrame(raf); G = null; K.closeCard(); }; row.append(x);
    render(); card.hidden = false;
  }
  addEventListener("keydown", ev => { if (!G || G.over || ev.repeat || (ev.key !== " " && ev.key !== "Enter")) return; if (!document.querySelector("#card .dr-cv")) return; tap(); ev.preventDefault(); });
  K.onBuilt(() => {
    if (K.fun) K.fun.add({ id: "darts", icon: "🎯", t: ["축제 다트 부스", "Festival darts"], d: ["흔들리는 조준선을 멈춰 9발 던지기", "Stop the swaying sights, throw 9 darts"], cat: "mini", fn: () => start(), badge: () => st.day === new Date().toDateString() ? "✓" : st.best ? L(`최고 ${st.best}`, `Best ${st.best}`) : "" });
  });
  K.darts = { start, tap, step, score, throwAt, get game() { return G; }, get state() { return st; } };
})();
