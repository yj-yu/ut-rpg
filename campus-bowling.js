/* campus-bowling.js: 기숙사 복도 페트병 볼링. 복도 끝에 빈 페트병 열 개를 세모로 세우고 공을 굴린다. 다섯 프레임, 프레임마다 두 번까지.
   누르기 두 번: 처음엔 공이 좌우로 오가니 원하는 자리에서 누르고, 다음엔 방향 화살표가 흔들리니 원하는 각도에서 누르면 굴러간다(스페이스도 됨).
   공과 병은 작은 원으로 서로 부딪히고(2D 탄성 충돌, 병은 마찰로 멈춤), 처음 자리에서 밀려난 병은 쓰러진 것으로 친다. 복도 가장자리로 빠지면 거터.
   점수: 쓰러뜨린 병 수 + 스트라이크 10, 스페어 5(최대 100). 하루 첫 판 XP(최대 60), 80점 이상이면 하루 코인 1. 캔버스 2D 하나.
   저장 "<학교id>.bowling" {best, strikes, day, coin} . API: K.bowling {start({manual}), press(), roll(x, ang), step(ms), stop(), game, state} . 이벤트 K.emit("bowling", {score, strikes}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".bowling", W = 240, H = 420, LX0 = 34, LX1 = 206, BR = 10, PR = 6.5, FR = 5;
  let st = { best: 0, strikes: 0, day: "", coin: "" }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let G = null, raf = 0, last = 0, css = false;
  function rack() {
    const p = []; for (let r = 0; r < 4; r++) for (let k = 0; k <= r; k++) { const x = W / 2 + (k - r / 2) * 22, y = 110 - r * 19; p.push({ x, y, x0: x, y0: y, vx: 0, vy: 0, down: false, out: false }); }
    return p;
  }
  function start(o = {}) {
    stop(); G = { frame: 0, roll: 0, pins: rack(), ball: null, phase: 0, t: 0, ax: W / 2, ang: 0, score: 0, strikes: 0, marks: [], first: 0, over: false, msg: "", wait: 0, manual: !!o.manual };
    draw(); last = performance.now(); if (!o.manual) raf = requestAnimationFrame(loop); return G;
  }
  function loop(now) { if (!G) return; if (!document.querySelector("#card .bw-cv")) { stop(); return; } step(Math.min(40, now - last)); last = now; render(); if (!G.over) raf = requestAnimationFrame(loop); }
  function press() {
    if (!G || G.over || G.ball || G.wait > 0) return false;
    if (G.phase === 0) { G.phase = 1; G.t = 0; return true; }
    roll(G.ax, G.ang); return true;
  }
  function roll(x, ang) {
    if (!G || G.over || G.ball) return false; G.phase = 2; G.ball = { x, y: H - 30, vx: Math.sin(ang) * 520, vy: -Math.cos(ang) * 520, gut: false, t: 0 }; K.audio?.blip?.(240, .04); return true;
  }
  function collide(a, b, ra, rb, ma, mb) {
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), m = ra + rb; if (d >= m || d === 0) return false;
    const nx = dx / d, ny = dy / d, ov = m - d; a.x -= nx * ov * mb / (ma + mb); a.y -= ny * ov * mb / (ma + mb); b.x += nx * ov * ma / (ma + mb); b.y += ny * ov * ma / (ma + mb);
    const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; if (rv > 0) return true; const j = -(1.85) * rv / (1 / ma + 1 / mb);
    a.vx -= j * nx / ma; a.vy -= j * ny / ma; b.vx += j * nx / mb; b.vy += j * ny / mb; return true;
  }
  function step(ms) {
    if (!G || G.over) return; const s = ms / 1000; G.t += s;
    if (G.wait > 0) { G.wait -= s; if (G.wait <= 0) next(); return; }
    if (G.phase === 0) { G.ax = W / 2 + Math.sin(G.t * 2.2) * (LX1 - LX0) / 2 * .85; return; }
    if (G.phase === 1) { G.ang = Math.sin(G.t * 2.6) * .22; return; }
    const b = G.ball; if (!b) return; b.t += s;
    for (let k = 0; k < 4; k++) {
      const h = s / 4;
      b.x += b.vx * h; b.y += b.vy * h;
      if (!b.gut && (b.x < LX0 + 2 || b.x > LX1 - 2)) { b.gut = true; b.vx = 0; b.x = b.x < W / 2 ? LX0 - 9 : LX1 + 9; K.audio?.blip?.(150, .05); }
      for (const p of G.pins) {
        if (p.out) continue;
        if (!b.gut && collide(b, p, BR, PR, 6, 1)) { if (!p.hit) { p.hit = true; K.audio?.blip?.(700 + Math.random() * 300, .02); } }
        p.x += p.vx * h; p.y += p.vy * h; const sp = Math.hypot(p.vx, p.vy); if (sp > 0) { const f = Math.max(0, sp - 260 * h) / sp; p.vx *= f; p.vy *= f; }
        if (p.x < LX0 + PR) { p.x = LX0 + PR; p.vx = Math.abs(p.vx) * .5; } if (p.x > LX1 - PR) { p.x = LX1 - PR; p.vx = -Math.abs(p.vx) * .5; }
        if (p.y < 6) p.out = true;
      }
      for (let i = 0; i < G.pins.length; i++) for (let j = i + 1; j < G.pins.length; j++) { const a = G.pins[i], c = G.pins[j]; if (!a.out && !c.out) collide(a, c, PR, PR, 1, 1); }
    }
    const still = G.pins.every(p => p.out || Math.hypot(p.vx, p.vy) < 6);
    if ((b.y < -20 && still) || b.t > 3.2) settle();
  }
  function settle() {
    let n = 0; for (const p of G.pins) if (!p.down && (p.out || Math.hypot(p.x - p.x0, p.y - p.y0) > 4)) { p.down = true; n++; }
    G.ball = null; const left = G.pins.filter(p => !p.down).length;
    if (G.roll === 0) {
      G.first = n; G.score += n;
      if (left === 0) { G.score += 10; G.strikes++; G.marks.push("X"); G.msg = L("🎳 스트라이크! +10", "🎳 Strike! +10"); K.audio?.tune?.([[660, 0, .06], [880, 80, .06], [1100, 160, .12]]); G.roll = 2; }
      else { G.msg = n ? L(`${n}병`, `${n} down`) : L("거터…", "Gutter..."); G.roll = 1; }
    } else {
      G.score += n; if (left === 0) { G.score += 5; G.marks.push("/"); G.msg = L("🎳 스페어! +5", "🎳 Spare! +5"); K.audio?.tune?.([[660, 0, .06], [990, 90, .1]]); }
      else { G.marks.push(String(G.first + n)); G.msg = L(`${n}병 더`, `${n} more`); }
      G.roll = 2;
    }
    G.wait = 1.1;
  }
  function next() {
    if (G.roll === 2) { G.frame++; G.roll = 0; G.pins = rack(); if (G.frame >= FR) return end(); }
    else G.pins = G.pins.filter(p => !p.down).map(p => Object.assign(p, { x: p.x0, y: p.y0, vx: 0, vy: 0, hit: false }));
    G.phase = 0; G.t = 0; G.msg = "";
  }
  function end() {
    G.over = true; cancelAnimationFrame(raf); const sc = G.score, td = new Date().toDateString(); st.strikes += G.strikes;
    let msg = L(`🎳 페트병 볼링 ${sc}점`, `🎳 Bottle bowling: ${sc} points`); if (sc > st.best) { st.best = sc; if (sc) msg += L(" (최고)", " (best)"); }
    if (st.day !== td && sc > 0) { st.day = td; const xp = Math.min(60, 10 + Math.floor(sc / 2)); K.rpg.addXP(xp, L("페트병 볼링", "Bottle bowling")); msg += ` +${xp} XP`; }
    if (sc >= 80 && st.coin !== td && K.gacha) { st.coin = td; K.gacha.give(1); msg += L(", 코인 1", ", 1 coin"); }
    save(); K.toast(msg, sc >= 80); K.emit("bowling", { score: sc, strikes: G.strikes }); setTimeout(() => { if (G && G.over) draw(); }, 400);
  }
  function stop() { cancelAnimationFrame(raf); raf = 0; G = null; }
  function render() {
    const cv = document.querySelector("#card .bw-cv"); if (!cv || !G) return; const x = cv.getContext("2d");
    x.fillStyle = "#3a3f4a"; x.fillRect(0, 0, W, H);
    const g = x.createLinearGradient(LX0, 0, LX1, 0); g.addColorStop(0, "#c9a46a"); g.addColorStop(.5, "#e3c38d"); g.addColorStop(1, "#c9a46a"); x.fillStyle = g; x.fillRect(LX0, 0, LX1 - LX0, H);
    x.fillStyle = "#2a2e36"; x.fillRect(LX0 - 16, 0, 14, H); x.fillRect(LX1 + 2, 0, 14, H);
    x.strokeStyle = "rgba(120,80,40,.25)"; for (let k = 1; k < 8; k++) { const lx = LX0 + k * (LX1 - LX0) / 8; x.beginPath(); x.moveTo(lx, 0); x.lineTo(lx, H); x.stroke(); }
    x.fillStyle = "#b3412f"; for (let k = 0; k < 5; k++) { const ax = LX0 + 30 + k * 28; x.beginPath(); x.moveTo(ax, 250); x.lineTo(ax - 5, 260); x.lineTo(ax + 5, 260); x.fill(); }
    for (const p of G.pins) { if (p.out || (p.down && G.roll !== 2 && !G.ball && G.wait <= 0)) continue; const dn = Math.hypot(p.x - p.x0, p.y - p.y0) > 4;
      x.fillStyle = dn ? "rgba(200,235,255,.55)" : "#e8f6ff"; x.beginPath(); x.arc(p.x, p.y, PR, 0, 6.3); x.fill(); x.strokeStyle = "#5aa9d6"; x.lineWidth = 2; x.stroke(); x.fillStyle = "#2f7de1"; x.beginPath(); x.arc(p.x, p.y, 2.4, 0, 6.3); x.fill(); }
    const bx = G.ball ? G.ball.x : G.ax, by = G.ball ? G.ball.y : H - 30;
    x.fillStyle = "#3c6bd6"; x.beginPath(); x.arc(bx, by, BR, 0, 6.3); x.fill(); x.fillStyle = "#1c3a80"; [[-3, -3], [2, -4], [0, 1]].forEach(([a, c]) => { x.beginPath(); x.arc(bx + a, by + c, 1.6, 0, 6.3); x.fill(); });
    if (!G.ball && G.phase === 1 && G.wait <= 0) { x.strokeStyle = "#ffd447"; x.lineWidth = 3; x.beginPath(); x.moveTo(bx, by - 14); x.lineTo(bx + Math.sin(G.ang) * 70, by - 14 - Math.cos(G.ang) * 70); x.stroke(); }
    x.fillStyle = "#fff"; x.font = "bold 14px sans-serif"; x.textAlign = "left"; x.textBaseline = "middle";
    x.fillText(L(`${Math.min(FR, G.frame + 1)}/${FR}프레임`, `Frame ${Math.min(FR, G.frame + 1)}/${FR}`), 6, H - 10); x.textAlign = "right"; x.fillText(L(`${G.score}점`, `${G.score} pts`), W - 6, H - 10);
    x.textAlign = "center"; x.fillText(G.marks.join(" "), W / 2, 14);
    if (G.msg) { x.font = "bold 18px sans-serif"; x.fillStyle = "#ffd447"; x.fillText(G.msg, W / 2, 200); }
    else if (!G.ball) { x.font = "12px sans-serif"; x.fillStyle = "#fff"; x.fillText(G.phase === 0 ? L("눌러서 자리 정하기", "Tap to set position") : L("눌러서 굴리기", "Tap to roll"), W / 2, H - 52); }
  }
  function draw() {
    const card = document.getElementById("card"); if (!card || !G) return;
    if (!css) { css = true; const s = document.createElement("style"); s.textContent = ".bw-cv{display:block;margin:6px auto;width:min(240px,62vw);border-radius:8px;touch-action:none;user-select:none}.bw-s{text-align:center;font-size:13px;opacity:.85}"; document.head.append(s); }
    card.innerHTML = `<h2>🎳 ${L("기숙사 복도 페트병 볼링", "Dorm hallway bottle bowling")}</h2><div class="bw-s">${G.over ? L(`${G.score}점, 스트라이크 ${G.strikes}번, 최고 ${st.best}점`, `${G.score} pts, ${G.strikes} strikes, best ${st.best}`) : L(`다섯 프레임. 한 번 눌러 자리, 한 번 더 눌러 굴리기. 최고 ${st.best}점`, `Five frames. Tap to set position, tap again to roll. Best ${st.best}`)}</div><canvas class="bw-cv" width="${W}" height="${H}"></canvas><div class="row"></div>`;
    card.querySelector(".bw-cv").onpointerdown = e => { e.preventDefault(); press(); };
    const row = card.querySelector(".row");
    if (G.over) { const a = document.createElement("button"); a.type = "button"; a.textContent = L("다시", "Again"); a.onclick = () => start(); row.append(a); }
    const c = document.createElement("button"); c.type = "button"; c.id = "c-close"; c.textContent = L("닫기", "Close"); c.onclick = () => { stop(); K.closeCard(); }; row.append(c);
    render(); card.hidden = false;
  }
  addEventListener("keydown", e => {
    if (!G) return; const c = document.getElementById("card"); if (!c || c.hidden || !c.querySelector(".bw-cv")) { stop(); return; }
    if (e.code !== "Space" && e.code !== "Enter") return; e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) press();
  }, true);
  K.onBuilt(() => {
    if (K.fun) K.fun.add({ id: "bowling", icon: "🎳", t: ["기숙사 복도 페트병 볼링", "Dorm hallway bottle bowling"], d: ["페트병 열 개를 다섯 프레임 동안", "Five frames against ten bottles"], cat: "mini", fn: () => start(), badge: () => st.day === new Date().toDateString() ? (st.best ? L(`최고 ${st.best}`, `Best ${st.best}`) : "") : L("오늘 XP", "XP today") });
  });
  K.bowling = { start, press, roll, step, stop, get game() { return G; }, get state() { return st; } };
})();
