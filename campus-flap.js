/* campus-flap.js: 비둘기 날갯짓. 누르면(스페이스) 날갯짓, 놓으면 떨어진다. 캠퍼스 가로등과 표지판 사이 틈을 지나면 1점. 점수가 오를수록 틈이 조금씩 좁아지고, 10점부터는 위아래로 흔들리는 표지판(주황 머리)이 섞인다. 10점마다 알림. 부딪히거나 땅에 닿으면 끝.
   가끔 떠 있는 🍞 빵 부스러기는 2점. 하늘색은 지금 게임 속 시간(K.clock)에 맞춘다. 캔버스 2D 하나.
   하루 첫 판 XP(최대 60), 15점이면 하루 코인 1. 저장 "<학교id>.flap" {best, day, coin} . API: K.flap {start({manual}), flap(), step(ms), stop(), game, state} . 이벤트 K.emit("flap", {score}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".flap", W = 280, H = 380, GAP = 118, PW = 34, GR = 24;
  let st = { best: 0, day: "", coin: "" }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let G = null, raf = 0, last = 0, css = false;
  function start(opt = {}) { stop(); G = { y: H / 2, vy: 0, pipes: [], crumbs: [], score: 0, over: false, t: 0, next: 900, began: false }; draw(); last = performance.now(); if (!opt.manual) raf = requestAnimationFrame(loop); return G; }
  function loop(now) { if (!G) return; step(Math.min(40, now - last)); last = now; render(); if (!G.over) raf = requestAnimationFrame(loop); }
  function flap() { if (!G || G.over) return false; G.began = true; G.vy = -260; K.audio?.blip?.(520, .02); return true; }
  function step(ms) {
    if (!G || G.over || !G.began) return; const s = ms / 1000, sp = 110 + Math.min(60, G.score * 3); G.t += ms;
    G.vy += 820 * s; G.y += G.vy * s;
    if ((G.next -= ms) <= 0) { G.next = 1450 - Math.min(400, G.score * 18); G.n = (G.n || 0) + 1; const gap = GAP - Math.min(30, G.score * 1.2), gy = 70 + Math.random() * (H - GR - 140 - gap + 70), mv = G.score >= 10 && Math.random() < Math.min(.6, (G.score - 6) * .04) ? 22 + Math.random() * 14 : 0; G.pipes.push({ x: W + 10, gy, gy0: gy, gap, mv, ph: Math.random() * 6, done: false, k: Math.random() < .5 ? 0 : 1 }); if (Math.random() < .35) G.crumbs.push({ x: W + 10 + PW + 60, y: 60 + Math.random() * (H - 140) }); }
    for (const p of G.pipes) { p.x -= sp * s; if (p.mv) p.gy = Math.max(30, Math.min(H - GR - 40 - p.gap, p.gy0 + Math.sin(G.t / 600 + p.ph) * p.mv)); if (!p.done && p.x + PW < 70) { p.done = true; G.score++; K.audio?.blip?.(880, .03); const z = Math.floor(G.score / 10); if (z > (G.zone || 0)) { G.zone = z; G.banner = 1600; K.audio?.tune?.([[660, 0, .06], [990, 80, .1]]); } } }
    if (G.banner > 0) G.banner -= ms;
    for (const c of G.crumbs) c.x -= sp * s;
    G.pipes = G.pipes.filter(p => p.x > -PW - 5); G.crumbs = G.crumbs.filter(c => c.x > -10 && !c.eat);
    const bx = 70, by = G.y, r = 11;
    for (const c of G.crumbs) if (Math.hypot(c.x - bx, c.y - by) < r + 8) { c.eat = true; G.score += 2; K.audio?.blip?.(1200, .03); }
    if (by + r > H - GR || by - r < 0) return end();
    for (const p of G.pipes) if (bx + r > p.x && bx - r < p.x + PW && (by - r < p.gy || by + r > p.gy + (p.gap || GAP))) return end();
  }
  function end() {
    if (!G || G.over) return; G.over = true; const s = G.score, today = new Date().toDateString();
    let msg = L(`🐦 ${s}점`, `🐦 ${s} points`);
    if (s > st.best) { st.best = s; if (s) msg += L(" (최고)", " (best)"); }
    if (st.day !== today && s > 0) { st.day = today; const xp = Math.min(60, 10 + s * 3); K.rpg.addXP(xp, L("비둘기 날갯짓", "Pigeon flap")); msg += ` +${xp} XP`; }
    if (s >= 15 && st.coin !== today && K.gacha) { st.coin = today; K.gacha.give(1); msg += L(", 코인 1", ", 1 coin"); }
    save(); K.toast(msg, s >= 15); K.emit("flap", { score: s }); setTimeout(() => { if (G && G.over) draw(); }, 600);
  }
  function stop() { cancelAnimationFrame(raf); raf = 0; G = null; }
  function sky() { const h = K.clock && K.clock.hour != null ? K.clock.hour : 13; return h < 6 || h >= 20 ? ["#0f1a33", "#26365c"] : h < 8 || h >= 17 ? ["#f4a76b", "#8fb4d9"] : ["#7ec3ee", "#d4ecfa"]; }
  function render() {
    const cv = document.querySelector("#card .fl-cv"); if (!cv || !G) return; const x = cv.getContext("2d"), [a, b] = sky();
    const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.fillStyle = "rgba(90,110,130,.35)"; for (let i = 0; i < 6; i++) { const bx = ((i * 70 - G.t * .02) % (W + 70) + W + 70) % (W + 70) - 60; x.fillRect(bx, H - GR - 60 - (i % 3) * 18, 50, 60 + (i % 3) * 18); }
    for (const p of G.pipes) {
      const gp = p.gap || GAP; x.fillStyle = p.k ? "#3d4b57" : "#2f6d4f"; x.fillRect(p.x + PW / 2 - 5, 0, 10, p.gy); x.fillRect(p.x + PW / 2 - 5, p.gy + gp, 10, H - p.gy - gp);
      x.fillStyle = p.mv ? "#ffb36b" : p.k ? "#ffe9a8" : "#e8f2ec"; x.fillRect(p.x, p.gy - 14, PW, 14); x.fillRect(p.x, p.gy + gp, PW, 14);
    }
    x.font = "16px sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; for (const c of G.crumbs) x.fillText("🍞", c.x, c.y);
    x.fillStyle = "#5b8a3a"; x.fillRect(0, H - GR, W, GR); x.fillStyle = "#a08060"; x.fillRect(0, H - GR, W, 4);
    x.save(); x.translate(70, G.y); x.rotate(Math.max(-.5, Math.min(1.1, G.vy / 500))); x.font = "26px sans-serif"; x.scale(-1, 1); x.fillText("🐦", 0, 0); x.restore();
    x.fillStyle = "#fff"; x.font = "bold 24px sans-serif"; x.fillText(String(G.score), W / 2, 30);
    if (G.banner > 0) { x.globalAlpha = Math.min(1, G.banner / 400); x.font = "bold 17px sans-serif"; x.fillStyle = "#ffd447"; x.strokeStyle = "rgba(30,30,40,.85)"; x.lineWidth = 4; const bt = G.zone === 1 ? L("✨ 10점! 이제 표지판이 흔들린다", "✨ 10! Signs start to sway") : L(`✨ ${G.zone * 10}점 돌파!`, `✨ Past ${G.zone * 10}!`); x.strokeText(bt, W / 2, 62); x.fillText(bt, W / 2, 62); x.globalAlpha = 1; }
    if (!G.began) { x.font = "14px sans-serif"; x.fillText(L("눌러서 날갯짓!", "Tap to flap!"), W / 2, H / 2 + 40); }
  }
  function draw() {
    const card = document.getElementById("card"); if (!card || !G) return;
    if (!css) { css = true; const s = document.createElement("style"); s.textContent = ".fl-cv{display:block;margin:6px auto;width:min(280px,72vw);border-radius:10px;touch-action:none;cursor:pointer}.fl-s{text-align:center;font-size:13px;opacity:.85}"; document.head.append(s); }
    card.innerHTML = `<h2>🐦 ${L("비둘기 날갯짓", "Pigeon flap")}</h2><div class="fl-s">${L(`가로등 사이를 지나가자. 최고 ${st.best}점`, `Fly between the lampposts. Best ${st.best}`)}</div><canvas class="fl-cv" width="${W}" height="${H}"></canvas><div class="row"></div>`;
    card.querySelector(".fl-cv").onpointerdown = e => { e.preventDefault(); flap(); };
    const row = card.querySelector(".row");
    if (G.over) { const a = document.createElement("button"); a.type = "button"; a.textContent = L("다시", "Again"); a.onclick = () => start(); row.append(a); }
    const x = document.createElement("button"); x.type = "button"; x.id = "c-close"; x.textContent = L("닫기", "Close"); x.onclick = () => { stop(); K.closeCard(); }; row.append(x);
    render(); card.hidden = false;
  }
  addEventListener("keydown", e => {
    if (!G || e.code !== "Space") return; const c = document.getElementById("card"); if (!c || c.hidden || !c.querySelector(".fl-cv")) { stop(); return; }
    e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) flap();
  }, true);
  addEventListener("keyup", e => { if (G && e.code === "Space") e.stopImmediatePropagation(); }, true);
  K.onFrame(() => { if (G && raf) { const c = document.getElementById("card"); if (!c || c.hidden || !c.querySelector(".fl-cv")) stop(); } });
  K.onBuilt(() => {
    if (K.fun) K.fun.add({ id: "flap", icon: "🐦", t: ["비둘기 날갯짓", "Pigeon flap"], d: ["눌러서 날아 가로등 사이 지나가기", "Tap to fly between the lampposts"], cat: "mini", fn: () => start(), badge: () => st.day === new Date().toDateString() ? "" : L("오늘 XP", "XP today") });
  });
  K.flap = { start, flap, step, stop, render, get game() { return G; }, get state() { return st; } };
})();
