/* campus-runner.js: 지각 직전 등교 달리기. 1교시 9시 직전, 정문에서 강의동까지 옆으로 흐르는 길을 달린다. 누르면(스페이스, 위 화살표, 화면 누르기) 뛰어오르고 오래 누를수록 높이 뛴다.
   길에는 공사 고깔 🚧, 물웅덩이(넓고 낮음), 자전거 🚲(빠르게 다가옴)이 나오고, 머리 높이로 날아가는 비둘기 🐦는 뛰지 않고 지나가면 된다. ☕는 점수 +20m. 부딪히면 끝.
   속도는 차츰 빨라진다. 점수는 달린 거리(m). 하루 첫 판 XP(최대 60), 600m 이상이면 하루 코인 1. 캔버스 2D 하나.
   저장 "<학교id>.runner" {best, day, coin} . API: K.runner {start({manual, seed}), jump(on), step(ms), stop(), game, state} . 이벤트 K.emit("runner", {m}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".runner", W = 320, H = 200, GY = 160, GRAV = 1900, JV = 560, PX = 56;
  let st = { best: 0, day: "", coin: "" }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let G = null, raf = 0, last = 0, css = false;
  function rng(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function start(o = {}) {
    stop(); G = { r: rng(o.seed == null ? (Date.now() & 0xffffff) : o.seed), y: 0, vy: 0, hold: false, sp: 230, dist: 0, bonus: 0, obs: [], next: 260, over: false, began: false, t: 0 };
    draw(); last = performance.now(); if (!o.manual) raf = requestAnimationFrame(loop); return G;
  }
  const meters = () => G ? Math.floor(G.dist / 12) + G.bonus : 0;
  function loop(now) { if (!G) return; if (!document.querySelector("#card .rn-cv")) { stop(); return; } step(Math.min(40, now - last)); last = now; render(); if (!G.over) raf = requestAnimationFrame(loop); }
  function jump(on) {
    if (!G || G.over) return false; G.began = true;
    if (on && G.y <= 0) { G.vy = JV; G.hold = true; K.audio?.blip?.(620, .015); return true; }
    if (!on) { G.hold = false; if (G.vy > 200) G.vy = 200; }
    return false;
  }
  function spawn() {
    const r = G.r, k = r(), far = G.dist > 1500;
    let o;
    if (k < .34) o = { t: "cone", w: 18, h: 26, y: 0 };
    else if (k < .55) o = { t: "pud", w: 46 + r() * 22, h: 6, y: 0 };
    else if (k < .72 && far) o = { t: "bike", w: 30, h: 26, y: 0, v: 110 };
    else if (k < .86 && far) o = { t: "bird", w: 24, h: 16, y: 44 + r() * 8 };
    else o = { t: "cone", w: 18, h: 26, y: 0 };
    o.x = W + 20; G.obs.push(o);
    if (r() < .35) G.obs.push({ t: "cup", w: 18, h: 18, y: 70 + r() * 30, x: W + 20 + 60 + r() * 60 });
    if (r() < .18 && G.sp > 300 && o.t === "cone") G.obs.push({ t: "cone", w: 18, h: 26, y: 0, x: W + 42 });
    G.next = G.dist + Math.max(150, 330 - G.sp * .35) + r() * 180;
  }
  function step(ms) {
    if (!G || G.over) return; const s = ms / 1000; G.t += s;
    if (!G.began) return;
    G.sp = Math.min(560, G.sp + s * 9); G.dist += G.sp * s;
    const g = G.hold && G.vy > 0 ? GRAV * .55 : GRAV; G.vy -= g * s; G.y = Math.max(0, G.y + G.vy * s); if (G.y === 0 && G.vy < 0) G.vy = 0;
    if (G.dist >= G.next) spawn();
    for (const o of G.obs) o.x -= (G.sp + (o.v || 0)) * s;
    // 부딪힘: 사람은 x PX-8..PX+8, 높이 y..y+34
    for (const o of G.obs) {
      if (o.gone || o.x > PX + 9 || o.x + o.w < PX - 9) continue;
      const lo = o.y, hi = o.y + o.h;
      if (G.y < hi - 2 && G.y + 34 > lo + 2) { if (o.t === "cup") { o.gone = true; G.bonus += 20; K.audio?.blip?.(1040, .03); } else if (o.t !== "pud" || G.y < 3) { return end(o.t); } }
    }
    G.obs = G.obs.filter(o => o.x + o.w > -30 && !o.gone);
  }
  function end(why) {
    if (!G || G.over) return; G.over = true; G.why = why; cancelAnimationFrame(raf); const m = meters(), td = new Date().toDateString();
    let msg = L(`🏃 ${m}m 달렸다`, `🏃 Ran ${m}m`); if (m > st.best) { st.best = m; if (m) msg += L(" (최고)", " (best)"); }
    if (st.day !== td && m > 0) { st.day = td; const xp = Math.min(60, 10 + Math.floor(m / 15)); K.rpg.addXP(xp, L("지각 직전 등교 달리기", "Late-for-class dash")); msg += ` +${xp} XP`; }
    if (m >= 600 && st.coin !== td && K.gacha) { st.coin = td; K.gacha.give(1); msg += L(", 코인 1", ", 1 coin"); }
    save(); K.toast(msg, m >= 600); K.emit("runner", { m }); setTimeout(() => { if (G && G.over) draw(); }, 500);
  }
  function stop() { cancelAnimationFrame(raf); raf = 0; G = null; }
  const ICON = { cone: "🚧", bike: "🚲", bird: "🐦", cup: "☕" };
  function render() {
    const cv = document.querySelector("#card .rn-cv"); if (!cv || !G) return; const x = cv.getContext("2d"), sy = y => GY - y;
    const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#9fd0f0"); g.addColorStop(1, "#e8f4fb"); x.fillStyle = g; x.fillRect(0, 0, W, H);
    // 먼 건물(느리게 흐름)
    x.fillStyle = "#b9c6d3"; for (let k = 0; k < 6; k++) { const bx = ((k * 90 - G.dist * .2) % 540 + 540) % 540 - 60, bh = 40 + (k * 37 % 50); x.fillRect(bx, GY - bh - 6, 60, bh); }
    x.fillStyle = "#cfd6dc"; x.fillRect(0, GY, W, H - GY); x.fillStyle = "#aab4bd"; for (let k = 0; k < 9; k++) { const lx = ((k * 40 - G.dist) % 360 + 360) % 360 - 20; x.fillRect(lx, GY + 14, 20, 3); }
    for (const o of G.obs) {
      if (o.t === "pud") { x.fillStyle = "#6fa8d6"; x.beginPath(); x.ellipse(o.x + o.w / 2, GY + 2, o.w / 2, 5, 0, 0, 6.3); x.fill(); continue; }
      x.font = (o.t === "cup" ? 18 : 24) + "px sans-serif"; x.textAlign = "center"; x.textBaseline = "bottom"; x.fillText(ICON[o.t], o.x + o.w / 2, sy(o.y) + 2);
    }
    G.score = meters(); if (st.best > 0 && G.score < st.best) { const fx = PX + (st.best - G.bonus) * 12 - G.dist; if (fx > -20 && fx < W + 20) { x.fillStyle = "#c0392b"; x.fillRect(fx, GY - 46, 2, 46); x.font = "16px sans-serif"; x.textAlign = "left"; x.textBaseline = "bottom"; x.fillText("🚩", fx - 2, GY - 40); x.font = "bold 11px sans-serif"; x.fillStyle = "#1a2633"; x.fillText(L(`최고 ${st.best}m`, `Best ${st.best}m`), fx + 16, GY - 30); } }
    x.font = "30px sans-serif"; x.textAlign = "center"; x.textBaseline = "bottom"; x.save(); x.translate(PX, sy(G.y) + 2); x.scale(-1, 1); x.fillText(G.over ? "🤕" : "🏃", 0, 0); x.restore();
    x.textBaseline = "middle"; x.fillStyle = "#1a2633"; x.font = "bold 16px sans-serif"; x.fillText(`${meters()}m`, W / 2, 16);
    const clock = Math.min(59, Math.floor(meters() / 20)); x.font = "12px sans-serif"; x.textAlign = "right"; x.fillText(L(`8시 ${clock}분`, `8:${String(clock).padStart(2, "0")}`), W - 8, 16);
    if (!G.began) { x.textAlign = "center"; x.font = "13px sans-serif"; x.fillText(L("누르면 시작, 누르면 뛰기(오래 누르면 높이)", "Tap to start and jump (hold to jump higher)"), W / 2, H - 14); }
  }
  function draw() {
    const card = document.getElementById("card"); if (!card || !G) return;
    if (!css) { css = true; const s = document.createElement("style"); s.textContent = ".rn-cv{display:block;margin:6px auto;width:min(320px,84vw);border-radius:8px;touch-action:none;user-select:none}.rn-s{text-align:center;font-size:13px;opacity:.85}"; document.head.append(s); }
    const why = { cone: L("고깔에 걸렸다", "Tripped on a cone"), pud: L("웅덩이에 빠졌다", "Splashed into a puddle"), bike: L("자전거를 피하지 못했다", "Couldn't dodge the bike"), bird: L("비둘기와 부딪혔다", "Bumped into a pigeon") }[G.why] || "";
    card.innerHTML = `<h2>🏃 ${L("지각 직전 등교 달리기", "Late-for-class dash")}</h2><div class="rn-s">${G.over ? `${why}. ` + L(`${meters()}m, 최고 ${st.best}m`, `${meters()}m, best ${st.best}m`) : L(`9시 수업까지 달려라! 최고 ${st.best}m. 🐦는 뛰지 말고 지나가기`, `Run to your 9 AM! Best ${st.best}m. Stay low under 🐦`)}</div><canvas class="rn-cv" width="${W}" height="${H}"></canvas><div class="row"></div>`;
    const cv = card.querySelector(".rn-cv"); cv.onpointerdown = e => { e.preventDefault(); if (G && G.over) return; jump(true); }; cv.onpointerup = cv.onpointerleave = cv.onpointercancel = () => jump(false);
    const row = card.querySelector(".row");
    if (G.over) { const a = document.createElement("button"); a.type = "button"; a.textContent = L("다시", "Again"); a.onclick = () => start(); row.append(a); }
    const c = document.createElement("button"); c.type = "button"; c.id = "c-close"; c.textContent = L("닫기", "Close"); c.onclick = () => { stop(); K.closeCard(); }; row.append(c);
    render(); card.hidden = false;
  }
  const KJ = { Space: 1, ArrowUp: 1, KeyW: 1 };
  addEventListener("keydown", e => {
    if (!G) return; const c = document.getElementById("card"); if (!c || c.hidden || !c.querySelector(".rn-cv")) { stop(); return; }
    if (!(e.code in KJ)) return; e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) jump(true);
  }, true);
  addEventListener("keyup", e => { if (!G || !(e.code in KJ)) return; e.stopImmediatePropagation(); jump(false); }, true);
  K.onBuilt(() => {
    if (K.fun) K.fun.add({ id: "runner", icon: "🏃", t: ["지각 직전 등교 달리기", "Late-for-class dash"], d: ["고깔, 웅덩이, 자전거를 뛰어넘어 강의실로", "Jump cones, puddles and bikes to class"], cat: "mini", fn: () => start(), badge: () => st.day === new Date().toDateString() ? (st.best ? `${st.best}m` : "") : L("오늘 XP", "XP today") });
  });
  K.runner = { start, jump, step, stop, meters, get game() { return G; }, get state() { return st; } };
})();
