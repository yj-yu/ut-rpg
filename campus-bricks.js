/* campus-bricks.js: 과제 벽돌깨기. 막대(펜)를 좌우로 움직여 공을 튕겨 위의 할 일 벽돌(과제, 퀴즈, 보고서, 발표)을 깬다. 공 세 개.
   벽돌 색마다 점수가 다르고 가끔 깨진 벽돌에서 ☕(막대 넓어짐)가 떨어진다. 다 깨면 다음 판(공 조금 빨라짐, 모양이 한가득, 피라미드, 바둑판, 액자 순으로 바뀜). 막대에 닿지 않고 이어 깨면 연쇄 보너스(2연쇄부터 +5씩).
   마우스나 손가락으로 막대를 끌고, 화살표나 A, D 키도 된다. 하루 첫 판 XP(최대 70), 300점 넘으면 하루 코인 1. 캔버스 2D 하나.
   저장 "<학교id>.bricks" {best, day, coin} . API: K.bricks {start({manual}), step(ms), stop(), game, state} . 이벤트 K.emit("bricks", {score}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".bricks", W = 300, H = 380, COLS = 7, ROWS = 5, BW = 38, BH = 16, TOP = 50;
  const KIND = [["#e05a47", 40, "발표", "Talk"], ["#e8913a", 30, "보고서", "Report"], ["#d9b93a", 20, "퀴즈", "Quiz"], ["#4aa36c", 10, "과제", "HW"], ["#3f88c5", 10, "과제", "HW"]];
  let st = { best: 0, day: "", coin: "" }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let G = null, raf = 0, last = 0, css = false, keys = { l: 0, r: 0 };
  const SHAPE = [(r, c) => 1, (r, c) => Math.abs(c - 3) <= r, (r, c) => (r + c) % 2 === 0 || r === ROWS - 1, (r, c) => r === 0 || r === ROWS - 1 || c === 0 || c === COLS - 1 || (r === 2 && c === 3)];
  const SNAME = [["한가득", "Full load"], ["피라미드", "Pyramid"], ["바둑판", "Checkerboard"], ["액자", "Frame"]];
  function level(n) { const m = (n - 1) % SHAPE.length, b = []; for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (SHAPE[m](r, c)) b.push({ x: 7 + c * (BW + 3), y: TOP + r * (BH + 4), k: r, hp: (n > 1 && r === 0) || (n > 4 && r === 1) || (m === 3 && r === 2) ? 2 : 1 }); return b; }
  function serve() { G.chain = 0; G.ball = { x: G.px, y: H - 40, vx: (Math.random() < .5 ? -1 : 1) * 120, vy: -(210 + G.lv * 25), stuck: true }; }
  function start(opt = {}) { stop(); G = { px: W / 2, pw: 60, wide: 0, lives: 3, score: 0, lv: 1, bricks: level(1), drops: [], over: false, chain: 0, topChain: 0, pops: [] }; serve(); draw(); last = performance.now(); if (!opt.manual) raf = requestAnimationFrame(loop); return G; }
  function loop(now) { if (!G) return; step(Math.min(32, now - last)); last = now; render(); if (!G.over) raf = requestAnimationFrame(loop); }
  function launch() { if (G && G.ball.stuck && !G.over) { G.ball.stuck = false; return true; } return false; }
  function step(ms) {
    if (!G || G.over) return; const s = ms / 1000, b = G.ball;
    G.px = Math.max(G.pw / 2, Math.min(W - G.pw / 2, G.px + (keys.r - keys.l) * 320 * s));
    if (G.wide > 0 && (G.wide -= ms) <= 0) G.pw = 60;
    if (b.stuck) { b.x = G.px; b.y = H - 40; return; }
    // 빠른 공이 벽돌을 건너뛰지 않게 작은 걸음으로 나눈다
    const n = Math.ceil(Math.hypot(b.vx, b.vy) * s / 4);
    for (let k = 0; k < n; k++) {
      b.x += b.vx * s / n; b.y += b.vy * s / n;
      if (b.x < 5) { b.x = 5; b.vx = Math.abs(b.vx); } if (b.x > W - 5) { b.x = W - 5; b.vx = -Math.abs(b.vx); } if (b.y < 5) { b.y = 5; b.vy = Math.abs(b.vy); }
      if (b.vy > 0 && b.y > H - 34 && b.y < H - 24 && Math.abs(b.x - G.px) < G.pw / 2 + 5) { const off = (b.x - G.px) / (G.pw / 2), sp = Math.hypot(b.vx, b.vy); b.vx = sp * Math.sin(off * 1.05); b.vy = -Math.abs(sp * Math.cos(off * 1.05)); G.chain = 0; K.audio?.blip?.(440, .02); }
      for (const br of G.bricks) {
        if (br.hp <= 0 || b.x < br.x - 4 || b.x > br.x + BW + 4 || b.y < br.y - 4 || b.y > br.y + BH + 4) continue;
        const ox = Math.min(b.x - br.x + 4, br.x + BW + 4 - b.x), oy = Math.min(b.y - br.y + 4, br.y + BH + 4 - b.y); if (ox < oy) b.vx = -b.vx; else b.vy = -b.vy;
        if (--br.hp <= 0) { G.chain++; G.topChain = Math.max(G.topChain, G.chain); const cb = G.chain >= 2 ? (G.chain - 1) * 5 : 0; G.score += KIND[br.k][1] + cb; if (cb) G.pops = [{ x: br.x + BW / 2, y: br.y + BH / 2, t: 700, s: L(`연쇄 ${G.chain} +${cb}`, `Chain ${G.chain} +${cb}`) }]; K.audio?.blip?.(700 + br.k * 60 + Math.min(G.chain, 8) * 25, .03); if (Math.random() < .12) G.drops.push({ x: br.x + BW / 2, y: br.y + BH }); } break;
      }
    }
    for (const d of G.drops) { d.y += 120 * s; if (d.y > H - 34 && d.y < H - 20 && Math.abs(d.x - G.px) < G.pw / 2 + 8) { d.got = true; G.pw = 96; G.wide = 9000; K.audio?.blip?.(990, .04); } }
    G.drops = G.drops.filter(d => !d.got && d.y < H); for (const p of G.pops) { p.t -= ms; p.y -= 18 * s; } G.pops = G.pops.filter(p => p.t > 0);
    if (b.y > H + 10) { G.lives--; K.audio?.blip?.(160, .15); if (G.lives <= 0) return end(); serve(); }
    if (G.bricks.every(br => br.hp <= 0)) { G.lv++; G.score += 50; G.bricks = level(G.lv); serve(); const nm = SNAME[(G.lv - 1) % SHAPE.length]; K.toast(L(`📄 ${G.lv}판 '${nm[0]}'! 할 일이 또 생겼다`, `📄 Round ${G.lv}, ${nm[1]}! More to-dos arrived`)); }
  }
  function end() {
    if (!G || G.over) return; G.over = true; const s = G.score, today = new Date().toDateString();
    let msg = L(`📄 ${s}점`, `📄 ${s} points`);
    if (s > st.best) { st.best = s; if (s) msg += L(" (최고)", " (best)"); }
    if (st.day !== today && s > 0) { st.day = today; const xp = Math.min(70, 10 + Math.round(s / 8)); K.rpg.addXP(xp, L("과제 벽돌깨기", "To-do breakout")); msg += ` +${xp} XP`; }
    if (s >= 300 && st.coin !== today && K.gacha) { st.coin = today; K.gacha.give(1); msg += L(", 코인 1", ", 1 coin"); }
    save(); K.toast(msg, s >= 300); K.emit("bricks", { score: s }); setTimeout(() => { if (G && G.over) draw(); }, 600);
  }
  function stop() { cancelAnimationFrame(raf); raf = 0; G = null; keys.l = keys.r = 0; }
  function render() {
    const cv = document.querySelector("#card .bk-cv"); if (!cv || !G) return; const x = cv.getContext("2d");
    x.fillStyle = "#18222d"; x.fillRect(0, 0, W, H); x.textAlign = "center"; x.textBaseline = "middle";
    for (const br of G.bricks) { if (br.hp <= 0) continue; const k = KIND[br.k]; x.fillStyle = k[0]; x.globalAlpha = br.hp > 1 ? 1 : .88; x.fillRect(br.x, br.y, BW, BH); x.globalAlpha = 1; x.fillStyle = "rgba(255,255,255,.9)"; x.font = "9px sans-serif"; x.fillText(L(k[2], k[3]), br.x + BW / 2, br.y + BH / 2 + 1); if (br.hp > 1) { x.strokeStyle = "#fff"; x.strokeRect(br.x + 1, br.y + 1, BW - 2, BH - 2); } }
    x.font = "14px sans-serif"; for (const d of G.drops) x.fillText("☕", d.x, d.y);
    x.fillStyle = G.wide > 0 ? "#ffd447" : "#dfe7ef"; x.fillRect(G.px - G.pw / 2, H - 30, G.pw, 7);
    x.fillStyle = "#fff"; x.beginPath(); x.arc(G.ball.x, G.ball.y, 5, 0, 7); x.fill();
    x.font = "bold 12px sans-serif"; for (const p of G.pops) { x.globalAlpha = Math.min(1, p.t / 300); x.fillStyle = "#ffd447"; x.fillText(p.s, p.x, p.y); } x.globalAlpha = 1;
    x.font = "bold 14px sans-serif"; x.textAlign = "left"; x.fillText(`${G.score}`, 8, 18); x.textAlign = "right"; x.fillText("●".repeat(G.lives), W - 8, 18); x.textAlign = "center"; x.font = "12px sans-serif"; x.fillStyle = "#9fb3c6"; x.fillText(L(`${G.lv}판`, `Round ${G.lv}`), W / 2, 18); x.fillStyle = "#fff";
    if (G.over) { x.font = "bold 15px sans-serif"; x.fillText(L(`${G.lv}판까지, 최고 연쇄 ${G.topChain}`, `Reached round ${G.lv}, top chain ${G.topChain}`), W / 2, H / 2 + 40); }
    if (G.ball.stuck && !G.over) { x.textAlign = "center"; x.font = "13px sans-serif"; x.fillText(L("눌러서(스페이스) 공 보내기", "Tap (or Space) to launch"), W / 2, H / 2 + 60); }
  }
  function draw() {
    const card = document.getElementById("card"); if (!card || !G) return;
    if (!css) { css = true; const s = document.createElement("style"); s.textContent = ".bk-cv{display:block;margin:6px auto;width:min(300px,76vw);border-radius:10px;touch-action:none;cursor:none}"; document.head.append(s); }
    card.innerHTML = `<h2>📄 ${L("과제 벽돌깨기", "To-do breakout")}</h2><div class="fact"><small>${L(`막대를 끌어 공을 튕겨 할 일을 깨자. 최고 ${st.best}점`, `Drag the paddle and bounce the ball to clear your to-dos. Best ${st.best}`)}</small></div><canvas class="bk-cv" width="${W}" height="${H}"></canvas><div class="row"></div>`;
    const cv = card.querySelector(".bk-cv"), mv = e => { if (!G) return; const b = cv.getBoundingClientRect(); G.px = Math.max(G.pw / 2, Math.min(W - G.pw / 2, (e.clientX - b.left) / b.width * W)); };
    cv.onpointerdown = e => { e.preventDefault(); mv(e); launch(); }; cv.onpointermove = mv;
    const row = card.querySelector(".row");
    if (G.over) { const a = document.createElement("button"); a.type = "button"; a.textContent = L("다시", "Again"); a.onclick = () => start(); row.append(a); }
    const x = document.createElement("button"); x.type = "button"; x.id = "c-close"; x.textContent = L("닫기", "Close"); x.onclick = () => { stop(); K.closeCard(); }; row.append(x);
    render(); card.hidden = false;
  }
  const KM = { ArrowLeft: "l", KeyA: "l", ArrowRight: "r", KeyD: "r" };
  const active = () => { const c = document.getElementById("card"); return c && !c.hidden && c.querySelector(".bk-cv"); };
  addEventListener("keydown", e => {
    if (!G) return; if (!active()) { stop(); return; }
    if (e.code === "Space") { e.preventDefault(); e.stopImmediatePropagation(); launch(); return; }
    const k = KM[e.code]; if (!k) return; e.preventDefault(); e.stopImmediatePropagation(); keys[k] = 1;
  }, true);
  addEventListener("keyup", e => { if (!G) return; const k = KM[e.code]; if (k) { keys[k] = 0; e.stopImmediatePropagation(); } else if (e.code === "Space") e.stopImmediatePropagation(); }, true);
  K.onFrame(() => { if (G && raf && !active()) stop(); });
  K.onBuilt(() => {
    if (K.fun) K.fun.add({ id: "bricks", icon: "📄", t: ["과제 벽돌깨기", "To-do breakout"], d: ["공을 튕겨 할 일 벽돌 깨기", "Bounce a ball to clear your to-do bricks"], cat: "mini", fn: () => start(), badge: () => st.day === new Date().toDateString() ? "" : L("오늘 XP", "XP today") });
  });
  K.bricks = { start, step, stop, launch, render, get game() { return G; }, get state() { return st; } };
})();
