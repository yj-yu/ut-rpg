/* campus-pingpong.js: 탁구 동아리. 위에서 내려다보는 탁구대에서 동아리 친구(컴퓨터)와 7점 먼저 내기. 라켓은 마우스나 손가락으로 끌거나 ←→, A, D.
   라켓 가장자리에 맞힐수록 공이 비스듬히 나가고, 랠리가 길어지면 공이 빨라진다. 친구는 공을 쫓지만 반응이 조금 늦다(쉬움은 더 늦다).
   이기면 하루 첫 승 XP(쉬움 30, 보통 70), 보통 첫 승 코인 1. 캔버스 2D 하나. 저장 "<학교id>.pingpong" {w, l, rally, day, coin} .
   API: K.pingpong {start({lv, manual}), step(ms), stop(), game, state} . 이벤트 K.emit("pingpong", {win, me, cpu}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".pingpong", W = 260, H = 380, PW = 54, PH = 8, WIN = 7;
  let st = { w: 0, l: 0, rally: 0, day: "", coin: "" }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let G = null, raf = 0, last = 0, css = false, keys = { l: 0, r: 0 };
  function serve(dir) { const a = (Math.random() - .5) * .8; G.ball = { x: W / 2, y: H / 2, vx: Math.sin(a) * 170, vy: Math.cos(a) * 170 * dir, wait: 700 }; G.rally = 0; }
  function start(opt = {}) { stop(); G = { lv: opt.lv == null ? 1 : opt.lv, me: 0, cpu: 0, px: W / 2, cx: W / 2, over: false, rally: 0 }; serve(1); draw(); last = performance.now(); if (!opt.manual) raf = requestAnimationFrame(loop); return G; }
  function loop(now) { if (!G) return; step(Math.min(32, now - last)); last = now; render(); if (!G.over) raf = requestAnimationFrame(loop); }
  function step(ms) {
    if (!G || G.over) return; const s = ms / 1000, b = G.ball;
    G.px = Math.max(PW / 2, Math.min(W - PW / 2, G.px + (keys.r - keys.l) * 300 * s));
    if (b.vy < 0 && G.aim == null) G.aim = (Math.random() - .5) * (G.lv ? 36 : 20); if (b.vy > 0) G.aim = null;
    const cs = G.lv ? 210 : 130, tx = b.vy < 0 ? b.x - (G.aim || 0) + (G.lv ? 0 : Math.sin(performance.now() / 300) * 18) : W / 2; G.cx += Math.max(-cs * s, Math.min(cs * s, tx - G.cx));
    if (b.wait > 0) { b.wait -= ms; return; }
    const n = Math.ceil(Math.hypot(b.vx, b.vy) * s / 4);
    for (let k = 0; k < n; k++) {
      b.x += b.vx * s / n; b.y += b.vy * s / n;
      if (b.x < 5) { b.x = 5; b.vx = Math.abs(b.vx); } if (b.x > W - 5) { b.x = W - 5; b.vx = -Math.abs(b.vx); }
      const hit = (px, py, down) => { if ((down ? b.vy > 0 : b.vy < 0) && Math.abs(b.y - py) < PH && Math.abs(b.x - px) < PW / 2 + 5) { const off = (b.x - px) / (PW / 2), sp = Math.min(420, Math.hypot(b.vx, b.vy) * 1.05); b.vx = sp * Math.sin(off * .9); b.vy = (down ? -1 : 1) * Math.abs(sp * Math.cos(off * .9)); G.rally++; K.audio?.blip?.(down ? 620 : 520, .02); return true; } return false; };
      hit(G.px, H - 22, true); hit(G.cx, 22, false);
      if (b.y < -6) { point(1); return; } if (b.y > H + 6) { point(0); return; }
    }
  }
  function point(mine) {
    if (mine) G.me++; else G.cpu++; if (G.rally > st.rally) st.rally = G.rally; K.audio?.blip?.(mine ? 880 : 200, .06);
    if (G.me >= WIN || G.cpu >= WIN) return end(); serve(mine ? -1 : 1);
  }
  function end() {
    G.over = true; const win = G.me > G.cpu, today = new Date().toDateString();
    if (win) { st.w++; let msg = L(`🏓 ${G.me}:${G.cpu} 이겼다!`, `🏓 Won ${G.me}-${G.cpu}!`); if (st.day !== today) { st.day = today; const xp = G.lv ? 70 : 30; K.rpg.addXP(xp, L("탁구 동아리", "Ping-pong club")); msg += ` +${xp} XP`; } if (G.lv && st.coin !== today && K.gacha) { st.coin = today; K.gacha.give(1); msg += L(", 코인 1", ", 1 coin"); } K.toast(msg, true); }
    else { st.l++; K.toast(L(`🏓 ${G.me}:${G.cpu} 졌다. 한 판 더?`, `🏓 Lost ${G.me}-${G.cpu}. Another round?`)); }
    save(); K.emit("pingpong", { win, me: G.me, cpu: G.cpu }); setTimeout(() => { if (G && G.over) draw(); }, 500);
  }
  function stop() { cancelAnimationFrame(raf); raf = 0; G = null; keys.l = keys.r = 0; }
  function render() {
    const cv = document.querySelector("#card .pp-cv"); if (!cv || !G) return; const x = cv.getContext("2d");
    x.fillStyle = "#1f5f8b"; x.fillRect(0, 0, W, H); x.strokeStyle = "#fff"; x.lineWidth = 2; x.strokeRect(3, 3, W - 6, H - 6);
    x.beginPath(); x.moveTo(W / 2, 3); x.lineTo(W / 2, H - 3); x.globalAlpha = .4; x.stroke(); x.globalAlpha = 1; x.fillStyle = "#e8e8e8"; x.fillRect(0, H / 2 - 2, W, 4);
    x.fillStyle = "#d63a3a"; x.fillRect(G.px - PW / 2, H - 22 - PH / 2, PW, PH); x.fillStyle = "#222"; x.fillRect(G.cx - PW / 2, 22 - PH / 2, PW, PH);
    x.fillStyle = "#ffb347"; x.beginPath(); x.arc(G.ball.x, G.ball.y, 5, 0, 7); x.fill();
    x.fillStyle = "rgba(255,255,255,.85)"; x.font = "bold 26px sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(String(G.cpu), W - 26, H / 2 - 28); x.fillText(String(G.me), W - 26, H / 2 + 30);
    if (G.rally >= 5) { x.font = "12px sans-serif"; x.fillText(L(`랠리 ${G.rally}`, `Rally ${G.rally}`), 40, H / 2 + 22); }
  }
  function draw() {
    const card = document.getElementById("card"); if (!card || !G) return;
    if (!css) { css = true; const s = document.createElement("style"); s.textContent = ".pp-cv{display:block;margin:6px auto;width:min(260px,66vw);border-radius:8px;touch-action:none}"; document.head.append(s); }
    card.innerHTML = `<h2>🏓 ${L("탁구 동아리", "Ping-pong club")}</h2><div class="fact"><small>${L(`아래 빨간 라켓이 나. 7점 먼저! 전적 ${st.w}승 ${st.l}패, 최장 랠리 ${st.rally}`, `You're the red paddle. First to 7! ${st.w}W ${st.l}L, longest rally ${st.rally}`)}</small></div><canvas class="pp-cv" width="${W}" height="${H}"></canvas><div class="row"></div>`;
    const cv = card.querySelector(".pp-cv"), mv = e => { if (!G) return; const b = cv.getBoundingClientRect(); G.px = Math.max(PW / 2, Math.min(W - PW / 2, (e.clientX - b.left) / b.width * W)); };
    cv.onpointerdown = e => { e.preventDefault(); mv(e); }; cv.onpointermove = mv;
    const row = card.querySelector(".row");
    [[0, L("쉬움", "Easy")], [1, L("보통", "Normal")]].forEach(([lv, t]) => { const a = document.createElement("button"); a.type = "button"; a.className = G.lv === lv ? "" : "ghost"; a.textContent = (G.over ? L("다시 ", "Again ") : "") + t; a.onclick = () => start({ lv }); row.append(a); });
    const x = document.createElement("button"); x.type = "button"; x.id = "c-close"; x.textContent = L("닫기", "Close"); x.onclick = () => { stop(); K.closeCard(); }; row.append(x);
    render(); card.hidden = false;
  }
  const KM = { ArrowLeft: "l", KeyA: "l", ArrowRight: "r", KeyD: "r" };
  const active = () => { const c = document.getElementById("card"); return c && !c.hidden && c.querySelector(".pp-cv"); };
  addEventListener("keydown", e => { if (!G) return; if (!active()) { stop(); return; } const k = KM[e.code]; if (!k) return; e.preventDefault(); e.stopImmediatePropagation(); keys[k] = 1; }, true);
  addEventListener("keyup", e => { if (!G) return; const k = KM[e.code]; if (k) { keys[k] = 0; e.stopImmediatePropagation(); } }, true);
  K.onFrame(() => { if (G && raf && !active()) stop(); });
  K.onBuilt(() => {
    if (K.fun) K.fun.add({ id: "pingpong", icon: "🏓", t: ["탁구 동아리", "Ping-pong club"], d: ["동아리 친구와 7점 먼저 내기", "First to 7 against a club friend"], cat: "mini", fn: () => start(), badge: () => st.w ? `${st.w}${L("승", "W")}` : "" });
  });
  K.pingpong = { start, step, stop, get game() { return G; }, get state() { return st; } };
})();
