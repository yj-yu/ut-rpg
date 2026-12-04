/* campus-stack.js: 전공책 쌓기. 좌우로 오가는 책을 눌러(또는 스페이스) 떨어뜨려 탑을 쌓는다. 아래 책 밖으로 삐져나온 부분은 잘려 나가고, 딱 맞추면 "완벽!" 콤보로 폭이 조금 돌아온다.
   책이 다 잘려 나가면 끝. 높이가 점수. 최고 기록, 하루 첫 판 XP(최대 60), 20층 넘으면 하루 코인 1. 캔버스 2D 하나만 쓴다.
   저장 "<학교id>.stack" {best, day, coin} . API: K.stack {start(), drop(), step(ms), stop(), game, state} . 이벤트 K.emit("stack", {h}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".stack", W = 260, H = 360, BH = 18, W0 = 150;
  const COL = ["#c0392b", "#2e86c1", "#27ae60", "#d4ac0d", "#8e44ad", "#e67e22", "#16a085", "#7f8c8d"];
  const TITLE = [["미적분", "Calculus"], ["일반물리", "Physics"], ["일반화학", "Chemistry"], ["경제원론", "Economics"], ["글쓰기", "Writing"], ["선형대수", "Linear algebra"], ["통계학", "Statistics"], ["철학개론", "Philosophy"]];
  let st = { best: 0, day: "", coin: "" }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let G = null, raf = 0, last = 0, css = false;
  function start(opt = {}) {
    stop(); G = { books: [{ x: (W - W0) / 2, w: W0, c: 0 }], cur: null, dir: 1, over: false, perfect: 0, bits: [] };
    spawn(); draw(); last = performance.now(); if (!opt.manual) raf = requestAnimationFrame(loop); return G;
  }
  function spawn() { const top = G.books[G.books.length - 1], n = G.books.length; G.dir = n % 2 ? 1 : -1; G.cur = { x: G.dir > 0 ? -top.w : W, w: top.w, c: n % COL.length, v: Math.min(260, 95 + n * 7) }; }
  function loop(now) { if (!G || G.over) return; step(Math.min(50, now - last)); last = now; render(); raf = requestAnimationFrame(loop); }
  function step(ms) {
    if (!G) return; const c = G.cur;
    if (c && !G.over) { c.x += G.dir * c.v * ms / 1000; if (c.x > W) G.dir = -1; if (c.x + c.w < 0) G.dir = 1; }
    G.bits = G.bits.filter(b => (b.y += (b.vy += 900 * ms / 1000) * ms / 1000) < H + 40);
  }
  function drop() {
    if (!G || G.over || !G.cur) return -1; const c = G.cur, top = G.books[G.books.length - 1];
    const l = Math.max(c.x, top.x), r = Math.min(c.x + c.w, top.x + top.w), w = r - l, y = baseY(G.books.length);
    if (w <= 0) { G.bits.push({ x: c.x, w: c.w, y, vy: 0, c: c.c }); end(); return 0; }
    let nb;
    if (Math.abs(c.x - top.x) < 4) { G.perfect++; nb = { x: top.x, w: Math.min(W0, top.w + (G.perfect >= 3 ? 6 : 0)), c: c.c }; K.audio?.blip?.(700 + G.perfect * 60, .05); }
    else { G.perfect = 0; nb = { x: l, w, c: c.c }; G.bits.push(c.x < l ? { x: c.x, w: l - c.x, y, vy: 0, c: c.c } : { x: r, w: c.x + c.w - r, y, vy: 0, c: c.c }); K.audio?.blip?.(420, .04); }
    G.books.push(nb); G.score = G.books.length - 1; spawn(); hud(); return nb.w;
  }
  const height = () => G ? G.books.length - 1 : 0;
  function baseY(i) { const off = Math.max(0, (G.books.length - 12)) * BH; return H - 20 - (i + 1) * BH + off; }
  function end() {
    if (!G || G.over) return; G.over = true; G.cur = null; const h = height(), today = new Date().toDateString();
    let msg = L(`📚 책 ${h}권 쌓았다`, `📚 Stacked ${h} book${h === 1 ? "" : "s"}`);
    if (h > st.best) { st.best = h; if (h >= 3) msg += L(" (최고)", " (best)"); }
    if (st.day !== today && h > 0) { st.day = today; const xp = Math.min(60, 10 + h * 2); K.rpg.addXP(xp, L("전공책 쌓기", "Book stack")); msg += ` +${xp} XP`; }
    if (h >= 20 && st.coin !== today && K.gacha) { st.coin = today; K.gacha.give(1); msg += L(", 코인 1", ", 1 coin"); }
    save(); K.toast(msg, h >= 20); K.emit("stack", { h }); setTimeout(() => { if (G && G.over) draw(); }, 700);
  }
  function stop() { cancelAnimationFrame(raf); raf = 0; G = null; }
  function render() {
    const cv = document.querySelector("#card .st-cv"); if (!cv || !G) return; const x = cv.getContext("2d");
    const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#1d2b3a"); g.addColorStop(1, "#33475b"); x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.fillStyle = "#5b4636"; x.fillRect(0, H - 20, W, 20);
    const book = (b, y) => { x.fillStyle = COL[b.c]; x.fillRect(b.x, y, b.w, BH - 2); x.fillStyle = "rgba(255,255,255,.18)"; x.fillRect(b.x, y, b.w, 3); if (b.w > 46) { x.fillStyle = "rgba(255,255,255,.85)"; x.font = "10px sans-serif"; x.textAlign = "center"; x.fillText(L(...TITLE[b.c]), b.x + b.w / 2, y + 12); } };
    G.books.forEach((b, i) => { const y = baseY(i); if (y > -BH && y < H) book(b, y); });
    if (st.best > 0 && height() < st.best) { const by = baseY(st.best); if (by > 40 && by < H - 20) { x.save(); x.strokeStyle = "rgba(255,212,71,.8)"; x.setLineDash([6, 5]); x.lineWidth = 1.5; x.beginPath(); x.moveTo(0, by); x.lineTo(W, by); x.stroke(); x.restore(); x.fillStyle = "#ffd447"; x.font = "11px sans-serif"; x.textAlign = "left"; x.fillText(L(`🏆 최고 ${st.best}권`, `🏆 Best ${st.best}`), 6, by - 4); } }
    if (G.cur) book(G.cur, baseY(G.books.length) - 30);
    G.bits.forEach(b => book(b, b.y));
    x.fillStyle = "#fff"; x.font = "bold 22px sans-serif"; x.textAlign = "center"; x.fillText(String(height()), W / 2, 34);
    if (G.perfect >= 2) { x.font = "12px sans-serif"; x.fillStyle = "#ffd447"; x.fillText(L(`완벽! x${G.perfect}`, `Perfect! x${G.perfect}`), W / 2, 52); }
  }
  function hud() { const s = document.querySelector("#card .st-s"); if (s && G) s.textContent = L(`최고 ${st.best}권`, `Best: ${st.best}`); }
  function draw() {
    const card = document.getElementById("card"); if (!card || !G) return;
    if (!css) { css = true; const s = document.createElement("style"); s.textContent = ".st-cv{display:block;margin:6px auto;width:min(260px,70vw);border-radius:10px;touch-action:none;cursor:pointer}.st-s{text-align:center;font-size:13px;opacity:.85}"; document.head.append(s); }
    card.innerHTML = `<h2>📚 ${L("전공책 쌓기", "Book stack")}</h2><div class="fact"><small>${L("움직이는 책을 눌러(스페이스) 떨어뜨리자. 삐져나온 부분은 잘린다.", "Tap (or Space) to drop the moving book. Overhangs get sliced off.")}</small></div><div class="st-s"></div><canvas class="st-cv" width="${W}" height="${H}"></canvas><div class="row"></div>`;
    card.querySelector(".st-cv").onpointerdown = e => { e.preventDefault(); drop(); };
    const row = card.querySelector(".row");
    if (G.over) { const a = document.createElement("button"); a.type = "button"; a.textContent = L("다시", "Again"); a.onclick = () => start(); row.append(a); }
    const x = document.createElement("button"); x.type = "button"; x.id = "c-close"; x.textContent = L("닫기", "Close"); x.onclick = () => { stop(); K.closeCard(); }; row.append(x);
    hud(); render(); card.hidden = false;
  }
  addEventListener("keydown", e => {
    if (!G || e.code !== "Space") return; const c = document.getElementById("card"); if (!c || c.hidden || !c.querySelector(".st-cv")) { stop(); return; }
    e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) drop();
  }, true);
  addEventListener("keyup", e => { if (G && e.code === "Space") e.stopImmediatePropagation(); }, true);
  K.onFrame(() => { if (G && raf) { const c = document.getElementById("card"); if (!c || c.hidden || !c.querySelector(".st-cv")) stop(); } });
  K.onBuilt(() => {
    if (K.fun) K.fun.add({ id: "stack", icon: "📖", t: ["전공책 쌓기", "Book stack"], d: ["오가는 책을 딱 맞춰 높이 쌓기", "Drop sliding books to build a tall stack"], cat: "mini", fn: () => start(), badge: () => st.day === new Date().toDateString() ? "" : L("오늘 XP", "XP today") });
  });
  K.stack = { start, drop, step, stop, height, get game() { return G; }, get state() { return st; } };
})();
