/* campus-climb.js: 공학관 계단 오르기. 발판을 밟으면 저절로 튀어 오른다. ◀ ▶(화살표, A D, 화면 왼쪽 오른쪽 누르기)로 옆으로 움직여 더 높은 발판으로.
   화면 옆으로 나가면 반대쪽으로 들어온다. 발판은 보통(회색), 움직이는 것(파랑), 한 번 밟으면 부서지는 종이(📄). 가끔 ☕는 크게 튀어 오른다. 떨어지면 끝.
   오른 높이를 층(40px = 1층)으로 센다. 하루 첫 판 XP(최대 60), 60층이면 하루 코인 1. 캔버스 2D 하나.
   저장 "<학교id>.climb" {best, day, coin} . API: K.climb {start({manual, seed}), hold(d), step(ms), stop(), game, state} . 이벤트 K.emit("climb", {floors}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".climb", W = 280, H = 420, PW = 54, GRAV = 1100, JUMP = 560;
  let st = { best: 0, day: "", coin: "" }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let G = null, raf = 0, last = 0, css = false;
  function rng(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function spawn(y) {
    const r = G.r, h = y / 40, k = r(), t = h > 15 && k < Math.min(.3, h / 300) ? "m" : h > 25 && k > 1 - Math.min(.22, h / 400) ? "c" : "n";
    G.plats.push({ x: r() * (W - PW), y, t, v: t === "m" ? (r() < .5 ? -1 : 1) * (40 + r() * 50) : 0, gone: false, cup: t === "n" && r() < .06 });
  }
  function start(o = {}) {
    stop(); G = { r: rng(o.seed == null ? (Date.now() & 0xffffff) : o.seed), x: W / 2, y: 40, vy: JUMP, hold: 0, cam: 0, top: 40, plats: [], over: false, began: false };
    G.plats.push({ x: W / 2 - PW / 2, y: 20, t: "n", v: 0, gone: false }); let y = 20; while (y < H + 200) { y += 55 + G.r() * 25; spawn(y); }
    draw(); last = performance.now(); if (!o.manual) raf = requestAnimationFrame(loop); return G;
  }
  const floors = () => G ? Math.floor((G.top - 40) / 40) : 0;
  function loop(now) { if (!G) return; if (!document.querySelector("#card .cb-cv")) { stop(); return; } step(Math.min(40, now - last)); last = now; render(); if (!G.over) raf = requestAnimationFrame(loop); }
  function hold(d) { if (!G) return; G.hold = d; if (d) G.began = true; }
  function step(ms) {
    if (!G || G.over) return; const s = ms / 1000;
    G.x += G.hold * 260 * s; if (G.x < -10) G.x += W + 20; if (G.x > W + 10) G.x -= W + 20;
    const py = G.y; G.vy -= GRAV * s; G.y += G.vy * s;
    if (G.vy < 0) for (const p of G.plats) { if (p.gone) continue; if (py >= p.y && G.y <= p.y && G.x > p.x - 8 && G.x < p.x + PW + 8) { G.y = p.y; G.vy = p.cup ? JUMP * 1.75 : JUMP; if (p.cup) { p.cup = false; K.audio?.blip?.(1000, .04); } else K.audio?.blip?.(520 + Math.min(400, G.top / 20), .01); if (p.t === "c") p.gone = true; break; } }
    for (const p of G.plats) if (p.t === "m") { p.x += p.v * s; if (p.x < 0 || p.x > W - PW) { p.v = -p.v; p.x = Math.max(0, Math.min(W - PW, p.x)); } }
    G.top = Math.max(G.top, G.y); if (G.y - G.cam > H * .55) G.cam = G.y - H * .55;
    const gap = 55 + Math.min(45, G.top / 120); let hi = Math.max(...G.plats.map(p => p.y)); while (hi < G.cam + H + 120) { hi += gap + G.r() * 25; spawn(hi); }
    G.plats = G.plats.filter(p => p.y > G.cam - 40);
    if (G.y < G.cam - 30) end();
  }
  function end() {
    if (!G || G.over) return; G.over = true; cancelAnimationFrame(raf); const f = floors(), td = new Date().toDateString();
    let msg = L(`🪜 ${f}층까지 올랐다`, `🪜 Reached floor ${f}`); if (f > st.best) { st.best = f; if (f) msg += L(" (최고)", " (best)"); }
    if (st.day !== td && f > 0) { st.day = td; const xp = Math.min(60, 10 + Math.floor(f / 2)); K.rpg.addXP(xp, L("공학관 계단 오르기", "Stair climb")); msg += ` +${xp} XP`; }
    if (f >= 60 && st.coin !== td && K.gacha) { st.coin = td; K.gacha.give(1); msg += L(", 코인 1", ", 1 coin"); }
    save(); K.toast(msg, f >= 60); K.emit("climb", { floors: f }); setTimeout(() => { if (G && G.over) draw(); }, 500);
  }
  function stop() { cancelAnimationFrame(raf); raf = 0; G = null; }
  function render() {
    const cv = document.querySelector("#card .cb-cv"); if (!cv || !G) return; const x = cv.getContext("2d"), sy = y => H - (y - G.cam);
    const t = Math.min(1, G.top / 6000), g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, t > .5 ? "#1b2a4a" : "#8fc3e8"); g.addColorStop(1, t > .5 ? "#3b4f78" : "#e6f2fb"); x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.fillStyle = "rgba(120,130,145,.25)"; for (let k = 0; k < 8; k++) { const fy = ((-G.cam * .5 + k * 60) % 480 + 480) % 480 - 30; x.fillRect(0, fy, W, 2); }
    for (const p of G.plats) { if (p.gone) continue; const Y = sy(p.y); x.fillStyle = p.t === "m" ? "#4f8ad9" : p.t === "c" ? "#f4f0e6" : "#6c7480"; x.fillRect(p.x, Y, PW, 9); x.fillStyle = "rgba(0,0,0,.25)"; x.fillRect(p.x, Y + 7, PW, 2); if (p.t === "c") { x.font = "12px sans-serif"; x.textAlign = "center"; x.fillText("📄", p.x + PW / 2, Y + 4); } if (p.cup) { x.font = "18px sans-serif"; x.textAlign = "center"; x.textBaseline = "bottom"; x.fillText("☕", p.x + PW / 2, Y); } }
    x.font = "28px sans-serif"; x.textAlign = "center"; x.textBaseline = "bottom"; x.fillText("🧑‍🎓", G.x, sy(G.y) + 2);
    x.textBaseline = "middle"; x.fillStyle = "#fff"; x.font = "bold 20px sans-serif"; x.fillText(L(`${floors()}층`, `F${floors()}`), W / 2, 20);
    if (!G.began) { x.font = "13px sans-serif"; x.fillStyle = "#1a2633"; x.fillText(L("◀ ▶ 또는 화면 왼쪽, 오른쪽을 눌러 움직이기", "Hold ◀ ▶ or the left or right side to move"), W / 2, H / 2 + 60); }
  }
  function draw() {
    const card = document.getElementById("card"); if (!card || !G) return;
    if (!css) { css = true; const s = document.createElement("style"); s.textContent = ".cb-cv{display:block;margin:6px auto;width:min(280px,72vw);border-radius:8px;touch-action:none;user-select:none}.cb-s{text-align:center;font-size:13px;opacity:.85}.cb-pad{display:flex;gap:10px;justify-content:center;margin:4px 0}#hud #card .cb-pad button{min-height:42px;min-width:64px;padding:0;font-size:20px;touch-action:none}"; document.head.append(s); }
    card.innerHTML = `<h2>🪜 ${L("공학관 계단 오르기", "Stair climb")}</h2><div class="cb-s">${G.over ? L(`${floors()}층, 최고 ${st.best}층`, `Floor ${floors()}, best ${st.best}`) : L(`발판을 밟고 위로! 최고 ${st.best}층`, `Bounce up the platforms! Best ${st.best}`)}</div><canvas class="cb-cv" width="${W}" height="${H}"></canvas><div class="cb-pad"></div><div class="row"></div>`;
    const cv = card.querySelector(".cb-cv"); cv.onpointerdown = e => { e.preventDefault(); const b = cv.getBoundingClientRect(); hold(e.clientX - b.left < b.width / 2 ? -1 : 1); }; cv.onpointerup = cv.onpointerleave = cv.onpointercancel = () => hold(0);
    const pad = card.querySelector(".cb-pad"); [["◀", -1], ["▶", 1]].forEach(([t, d]) => { const b = document.createElement("button"); b.type = "button"; b.className = "ghost"; b.textContent = t; b.onpointerdown = e => { e.preventDefault(); hold(d); }; b.onpointerup = b.onpointerleave = b.onpointercancel = () => hold(0); pad.append(b); });
    const row = card.querySelector(".row");
    if (G.over) { const a = document.createElement("button"); a.type = "button"; a.textContent = L("다시", "Again"); a.onclick = () => start(); row.append(a); }
    const c = document.createElement("button"); c.type = "button"; c.id = "c-close"; c.textContent = L("닫기", "Close"); c.onclick = () => { stop(); K.closeCard(); }; row.append(c);
    render(); card.hidden = false;
  }
  const KM = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 };
  addEventListener("keydown", e => {
    if (!G) return; const c = document.getElementById("card"); if (!c || c.hidden || !c.querySelector(".cb-cv")) { stop(); return; }
    if (!(e.code in KM)) return; e.preventDefault(); e.stopImmediatePropagation(); hold(KM[e.code]);
  }, true);
  addEventListener("keyup", e => { if (!G || !(e.code in KM)) return; e.stopImmediatePropagation(); if (G.hold === KM[e.code]) hold(0); }, true);
  K.onBuilt(() => {
    if (K.fun) K.fun.add({ id: "climb", icon: "🪜", t: ["공학관 계단 오르기", "Stair climb"], d: ["발판을 밟고 튀어 올라 높이높이", "Bounce up platform after platform"], cat: "mini", fn: () => start(), badge: () => st.day === new Date().toDateString() ? (st.best ? L(`최고 ${st.best}층`, `Best F${st.best}`) : "") : L("오늘 XP", "XP today") });
  });
  K.climb = { start, hold, step, stop, floors, get game() { return G; }, get state() { return st; } };
})();
