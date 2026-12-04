/* campus-crossing.js: 등굣길 건너기. 잔디, 찻길, 자전거길이 번갈아 나오는 등굣길을 한 칸씩 뛰어 앞으로 간다. 차나 자전거에 닿거나, 너무 꾸물대다 화면 아래로 밀려나면 끝.
   잔디에는 나무(못 지나감)가 있고, 가끔 🍙(+5점). 앞으로 간 줄 수가 점수. 화살표, WASD, 밀기(스와이프), 누르기(앞으로), 화면 단추. 캔버스 2D 하나.
   하루 첫 판 XP(최대 60), 40점이면 하루 코인 1. 저장 "<학교id>.crossing" {best, day, coin} .
   API: K.crossing {start({manual, seed}), move(dx,dy), step(ms), stop(), game, state} . 이벤트 K.emit("crossing", {score}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".crossing", COLS = 9, ROWS = 12, C = 32, W = COLS * C, H = ROWS * C;
  let st = { best: 0, day: "", coin: "" }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let G = null, raf = 0, last = 0, css = false;
  function rng(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function mkRow(y) {
    const r = G.r, safe = y < 3, k = safe ? 0 : r();
    if (safe || k < .35 || G.rows.length && G.rows[G.rows.length - 1].t !== "g" && r() < .3) {
      const trees = new Set(); if (!safe) { const n = Math.floor(r() * 3); for (let i = 0; i < n; i++) trees.add(Math.floor(r() * COLS)); trees.delete(4); }
      const snack = !safe && r() < .12 ? [...Array(COLS).keys()].filter(c => !trees.has(c))[Math.floor(r() * (COLS - trees.size))] : -1;
      return { t: "g", trees, snack };
    }
    const bike = k > .8, dir = r() < .5 ? -1 : 1, len = bike ? 1 : (r() < .3 ? 2 : 1), lvl = Math.min(1.8, 1 + y / 120), sp = (bike ? 3.2 + r() * 1.6 : 1.2 + r() * 2) * lvl, cars = [];
    let x = -2 + r() * 3; while (x < COLS + 2) { cars.push(x); x += len + 2.2 + r() * 3; }
    return { t: bike ? "b" : "r", dir, sp, len, cars, ic: bike ? "🚲" : len === 2 ? "🚌" : ["🚗", "🚕", "🚙"][Math.floor(r() * 3)] };
  }
  function row(y) { while (G.rows.length <= y) G.rows.push(mkRow(G.rows.length)); return G.rows[y]; }
  function start(o = {}) {
    stop(); G = { r: rng(o.seed == null ? (Date.now() & 0xffffff) : o.seed), rows: [], px: 4, py: 0, cam: 0, score: 0, bonus: 0, over: false, began: false, t: 0 };
    row(ROWS + 2); draw(); last = performance.now(); if (!o.manual) raf = requestAnimationFrame(loop); return G;
  }
  function loop(now) { if (!G) return; if (!document.querySelector("#card .cx-cv")) { stop(); return; } step(Math.min(50, now - last)); last = now; render(); if (!G.over) raf = requestAnimationFrame(loop); }
  function hitCar(y, px) { const R = row(y); if (R.t === "g") return false; return R.cars.some(x => x < px + .82 && x + R.len > px + .18); }
  function move(dx, dy) {
    if (!G || G.over) return false; const nx = G.px + dx, ny = G.py + dy;
    if (nx < 0 || nx >= COLS || ny < 0 || ny < Math.floor(G.cam)) return false; const R = row(ny); if (R.t === "g" && R.trees.has(nx)) return false;
    G.px = nx; G.py = ny; G.began = true; K.audio?.blip?.(dy > 0 ? 620 : 480, .012);
    if (R.t === "g" && R.snack === nx) { R.snack = -1; G.bonus += 5; K.audio?.blip?.(1100, .03); }
    G.score = Math.max(G.score, G.py); row(G.py + ROWS + 2); if (hitCar(G.py, G.px)) end(); return true;
  }
  function step(ms) {
    if (!G || G.over) return; const s = ms / 1000; G.t += ms;
    for (let y = Math.max(0, Math.floor(G.cam) - 1); y < G.cam + ROWS + 1; y++) { const R = row(y); if (R.t === "g") continue; const span = COLS + 4; R.cars = R.cars.map(x => { x += R.dir * R.sp * s; if (x > COLS + 2) x -= span + R.len; if (x < -2 - R.len) x += span + R.len; return x; }); }
    if (G.began) G.cam += s * (.25 + Math.min(.5, G.score * .008)); if (G.cam < G.py - 4) G.cam += (G.py - 4 - G.cam) * Math.min(1, s * 6);
    if (hitCar(G.py, G.px)) return end(); if (G.py < G.cam - .6) return end(true);
  }
  function end(slow) {
    if (!G || G.over) return; G.over = true; cancelAnimationFrame(raf); const sc = G.score + G.bonus, td = new Date().toDateString();
    let msg = (slow ? L("⏰ 너무 꾸물댔다! ", "⏰ Too slow! ") : L("💥 앗, 부딪혔다! ", "💥 Bump! ")) + L(`${sc}점`, `${sc} points`);
    if (sc > st.best) { st.best = sc; if (sc) msg += L(" (최고)", " (best)"); }
    if (st.day !== td && sc > 0) { st.day = td; const xp = Math.min(60, 10 + sc); K.rpg.addXP(xp, L("등굣길 건너기", "School crossing")); msg += ` +${xp} XP`; }
    if (sc >= 40 && st.coin !== td && K.gacha) { st.coin = td; K.gacha.give(1); msg += L(", 코인 1", ", 1 coin"); }
    save(); K.toast(msg, sc >= 40); K.emit("crossing", { score: sc }); setTimeout(() => { if (G && G.over) draw(); }, 500);
  }
  function stop() { cancelAnimationFrame(raf); raf = 0; G = null; }
  function render() {
    const cv = document.querySelector("#card .cx-cv"); if (!cv || !G) return; const x = cv.getContext("2d"), y0 = Math.floor(G.cam) - 1;
    const sy = y => H - (y - G.cam + 1) * C;
    x.font = `${C - 6}px sans-serif`; x.textAlign = "center"; x.textBaseline = "middle";
    for (let y = y0; y < y0 + ROWS + 2; y++) {
      if (y < 0) { x.fillStyle = "#6b5b47"; x.fillRect(0, sy(y), W, C); continue; } const R = row(y), Y = sy(y);
      if (R.t === "g") { x.fillStyle = y % 2 ? "#7cbf5a" : "#86c864"; x.fillRect(0, Y, W, C); R.trees.forEach(c => x.fillText("🌳", c * C + C / 2, Y + C / 2 + 1)); if (R.snack >= 0) x.fillText("🍙", R.snack * C + C / 2, Y + C / 2 + 1); }
      else { x.fillStyle = R.t === "b" ? "#a9cfd6" : "#4a4f57"; x.fillRect(0, Y, W, C); x.fillStyle = "rgba(255,255,255,.35)"; for (let c = 0; c < COLS; c += 2) x.fillRect(c * C + 6, Y + C - 2, C - 12, 2);
        for (const cx of R.cars) { const px = (cx + R.len / 2) * C; x.save(); x.translate(px, Y + C / 2 + 1); if (R.dir > 0) x.scale(-1, 1); if (R.len === 2) x.scale(1.6, 1); x.fillText(R.ic, 0, 0); x.restore(); } }
    }
    x.fillText("🧑‍🎓", G.px * C + C / 2, sy(G.py) + C / 2 + 1);
    x.fillStyle = "#fff"; x.font = "bold 20px sans-serif"; x.fillText(String(G.score + G.bonus), W / 2, 18);
    if (!G.began) { x.font = "13px sans-serif"; x.fillText(L("눌러서 앞으로! 밀어서 옆으로", "Tap to hop forward, swipe to turn"), W / 2, H / 2); }
  }
  function draw() {
    const card = document.getElementById("card"); if (!card || !G) return;
    if (!css) { css = true; const s = document.createElement("style"); s.textContent = ".cx-cv{display:block;margin:6px auto;width:min(288px,76vw);border-radius:8px;touch-action:none;cursor:pointer}.cx-s{text-align:center;font-size:13px;opacity:.85}.cx-pad{display:grid;grid-template-columns:repeat(3,44px);gap:4px;justify-content:center;margin:4px 0}#hud #card .cx-pad button{min-height:38px;padding:0;font-size:18px}"; document.head.append(s); }
    card.innerHTML = `<h2>🚸 ${L("등굣길 건너기", "School crossing")}</h2><div class="cx-s">${G.over ? L(`${G.score + G.bonus}점, 최고 ${st.best}`, `${G.score + G.bonus} pts, best ${st.best}`) : L(`차를 피해 앞으로. 최고 ${st.best}점`, `Dodge the traffic. Best ${st.best}`)}</div><canvas class="cx-cv" width="${W}" height="${H}"></canvas><div class="cx-pad"></div><div class="row"></div>`;
    const cv = card.querySelector(".cx-cv"); let sx = 0, sy = 0;
    cv.onpointerdown = e => { e.preventDefault(); sx = e.clientX; sy = e.clientY; };
    cv.onpointerup = e => { const dx = e.clientX - sx, dy = e.clientY - sy; if (Math.hypot(dx, dy) < 18) return move(0, 1); if (Math.abs(dx) > Math.abs(dy)) move(Math.sign(dx), 0); else move(0, dy < 0 ? 1 : -1); };
    const pad = card.querySelector(".cx-pad");
    [["", null], ["▲", [0, 1]], ["", null], ["◀", [-1, 0]], ["▼", [0, -1]], ["▶", [1, 0]]].forEach(([t, d]) => { const b = document.createElement("button"); b.type = "button"; b.className = "ghost"; b.textContent = t; if (d) b.onclick = () => move(d[0], d[1]); else b.style.visibility = "hidden"; pad.append(b); });
    const row_ = card.querySelector(".row");
    if (G.over) { const a = document.createElement("button"); a.type = "button"; a.textContent = L("다시", "Again"); a.onclick = () => start(); row_.append(a); }
    const c = document.createElement("button"); c.type = "button"; c.id = "c-close"; c.textContent = L("닫기", "Close"); c.onclick = () => { stop(); K.closeCard(); }; row_.append(c);
    render(); card.hidden = false;
  }
  const KM = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, 1], KeyW: [0, 1], ArrowDown: [0, -1], KeyS: [0, -1], Space: [0, 1] };
  addEventListener("keydown", e => {
    if (!G) return; const c = document.getElementById("card"); if (!c || c.hidden || !c.querySelector(".cx-cv")) { stop(); return; }
    const m = KM[e.code]; if (!m) return; e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) move(m[0], m[1]);
  }, true);
  addEventListener("keyup", e => { if (G && KM[e.code]) e.stopImmediatePropagation(); }, true);
  K.onBuilt(() => {
    if (K.fun) K.fun.add({ id: "crossing", icon: "🚸", t: ["등굣길 건너기", "School crossing"], d: ["차와 자전거를 피해 한 칸씩 앞으로", "Hop forward past cars and bikes"], cat: "mini", fn: () => start(), badge: () => st.day === new Date().toDateString() ? (st.best ? L(`최고 ${st.best}`, `Best ${st.best}`) : "") : L("오늘 XP", "XP today") });
  });
  K.crossing = { start, move, step, stop, row: y => G ? row(y) : null, get game() { return G; }, get state() { return st; } };
})();
