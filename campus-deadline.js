/* campus-deadline.js: 마감 막기(위에서 내려오는 과제 쏘기). 아래의 내가 ✏️ 연필을 저절로 쏘고, 위에서 내려오는 과제(📄 1번, 📚 2번, ⏰ 빠름)를 맞혀 지운다.
   과제가 바닥에 닿으면 ❤️ 하나, 셋 다 잃으면 끝. 가끔 ☕(잠깐 세 갈래로 쏘기)와 🍀(❤️ 하나 회복)가 떨어진다. 시간이 갈수록 더 많이, 빨리 온다.
   움직이기: 화면 끌기(손가락을 따라감), 화살표, A D. 하루 첫 판 XP(최대 60), 300점이면 하루 코인 1. 캔버스 2D 하나.
   저장 "<학교id>.deadline" {best, day, coin} . API: K.deadline {start({manual, seed}), steer(x), step(ms), stop(), game, state} . 이벤트 K.emit("deadline", {score}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".deadline", W = 280, H = 400, PY = H - 34;
  const FOES = [["📄", 1, 1, 10], ["📚", 2, .8, 20], ["⏰", 1, 1.7, 15]];
  let st = { best: 0, day: "", coin: "" }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let G = null, raf = 0, last = 0, css = false, keys = 0;
  function rng(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function start(o = {}) {
    stop(); G = { r: rng(o.seed == null ? (Date.now() & 0xffffff) : o.seed), x: W / 2, tx: W / 2, shots: [], foes: [], items: [], score: 0, lives: 3, t: 0, next: 600, fire: 0, triple: 0, over: false };
    draw(); last = performance.now(); if (!o.manual) raf = requestAnimationFrame(loop); return G;
  }
  function loop(now) { if (!G) return; if (!document.querySelector("#card .dl-cv")) { stop(); return; } step(Math.min(40, now - last)); last = now; render(); if (!G.over) raf = requestAnimationFrame(loop); }
  function steer(x) { if (G) G.tx = Math.max(14, Math.min(W - 14, x)); }
  function step(ms) {
    if (!G || G.over) return; const s = ms / 1000, r = G.r; G.t += ms;
    if (keys) G.tx = Math.max(14, Math.min(W - 14, G.tx + keys * 260 * s)); G.x += (G.tx - G.x) * Math.min(1, s * 14);
    if ((G.fire -= ms) <= 0) { G.fire = 260; const sp = G.triple > 0 ? [-.35, 0, .35] : [0]; sp.forEach(a => G.shots.push({ x: G.x, y: PY - 14, vx: a * 260 })); }
    if (G.triple > 0) G.triple -= ms;
    const lvl = 1 + G.t / 30000;
    if ((G.next -= ms) <= 0) { G.next = Math.max(260, 900 / lvl) * (.6 + r() * .8); const k = r(), f = k < .55 ? 0 : k < .8 ? 1 : 2, F = FOES[f]; G.foes.push({ x: 16 + r() * (W - 32), y: -12, f, hp: F[1], v: (40 + r() * 20) * F[2] * Math.min(2.2, lvl) }); if (r() < .07) G.items.push({ x: 16 + r() * (W - 32), y: -12, k: r() < .6 ? "☕" : "🍀" }); }
    for (const b of G.shots) { b.y -= 420 * s; b.x += b.vx * s; }
    for (const f of G.foes) f.y += f.v * s;
    for (const it of G.items) it.y += 90 * s;
    for (const b of G.shots) for (const f of G.foes) if (f.hp > 0 && !b.hit && Math.abs(b.x - f.x) < 14 && Math.abs(b.y - f.y) < 14) { b.hit = true; f.hp--; if (!f.hp) { G.score += FOES[f.f][3]; K.audio?.blip?.(700 + f.f * 150, .015); } }
    for (const f of G.foes) if (f.hp > 0 && f.y > PY + 6) { f.hp = 0; G.lives--; K.audio?.blip?.(160, .05); }
    for (const it of G.items) if (!it.got && Math.abs(it.x - G.x) < 20 && Math.abs(it.y - PY) < 18) { it.got = true; if (it.k === "☕") G.triple = 6000; else G.lives = Math.min(3, G.lives + 1); K.audio?.blip?.(1100, .03); }
    G.shots = G.shots.filter(b => !b.hit && b.y > -10 && b.x > -10 && b.x < W + 10); G.foes = G.foes.filter(f => f.hp > 0); G.items = G.items.filter(it => !it.got && it.y < H + 10);
    if (G.lives <= 0) end();
  }
  function end() {
    if (!G || G.over) return; G.over = true; cancelAnimationFrame(raf); const sc = G.score, td = new Date().toDateString();
    let msg = L(`✏️ 마감 막기 ${sc}점`, `✏️ Deadline defense: ${sc} points`); if (sc > st.best) { st.best = sc; if (sc) msg += L(" (최고)", " (best)"); }
    if (st.day !== td && sc > 0) { st.day = td; const xp = Math.min(60, 10 + Math.floor(sc / 10)); K.rpg.addXP(xp, L("마감 막기", "Deadline defense")); msg += ` +${xp} XP`; }
    if (sc >= 300 && st.coin !== td && K.gacha) { st.coin = td; K.gacha.give(1); msg += L(", 코인 1", ", 1 coin"); }
    save(); K.toast(msg, sc >= 300); K.emit("deadline", { score: sc }); setTimeout(() => { if (G && G.over) draw(); }, 500);
  }
  function stop() { cancelAnimationFrame(raf); raf = 0; G = null; keys = 0; }
  function render() {
    const cv = document.querySelector("#card .dl-cv"); if (!cv || !G) return; const x = cv.getContext("2d");
    x.fillStyle = "#1f3b2e"; x.fillRect(0, 0, W, H); x.strokeStyle = "rgba(255,255,255,.06)"; for (let y = 20; y < H; y += 24) { x.beginPath(); x.moveTo(0, y); x.lineTo(W, y); x.stroke(); }
    x.textAlign = "center"; x.textBaseline = "middle"; x.font = "22px sans-serif";
    for (const f of G.foes) { x.globalAlpha = f.hp < FOES[f.f][1] ? .6 : 1; x.fillText(FOES[f.f][0], f.x, f.y); } x.globalAlpha = 1;
    x.font = "18px sans-serif"; for (const it of G.items) x.fillText(it.k, it.x, it.y);
    x.fillStyle = G.triple > 0 ? "#ffd447" : "#f4f0e6"; for (const b of G.shots) x.fillRect(b.x - 1.5, b.y - 6, 3, 10);
    x.font = "26px sans-serif"; x.fillText("🧑‍🎓", G.x, PY);
    x.font = "14px sans-serif"; x.textAlign = "left"; x.fillText("❤️".repeat(Math.max(0, G.lives)), 8, 16); x.textAlign = "right"; x.fillStyle = "#fff"; x.font = "bold 16px sans-serif"; x.fillText(String(G.score), W - 8, 16);
  }
  function draw() {
    const card = document.getElementById("card"); if (!card || !G) return;
    if (!css) { css = true; const s = document.createElement("style"); s.textContent = ".dl-cv{display:block;margin:6px auto;width:min(280px,72vw);border-radius:8px;touch-action:none;user-select:none}.dl-s{text-align:center;font-size:13px;opacity:.85}"; document.head.append(s); }
    card.innerHTML = `<h2>✏️ ${L("마감 막기", "Deadline defense")}</h2><div class="dl-s">${G.over ? L(`${G.score}점, 최고 ${st.best}`, `${G.score} pts, best ${st.best}`) : L(`끌어서 움직이면 연필이 저절로 나간다. 최고 ${st.best}`, `Drag to move, pencils fire on their own. Best ${st.best}`)}</div><canvas class="dl-cv" width="${W}" height="${H}"></canvas><div class="row"></div>`;
    const cv = card.querySelector(".dl-cv"), at = e => { const b = cv.getBoundingClientRect(); steer((e.clientX - b.left) / b.width * W); };
    cv.onpointerdown = e => { e.preventDefault(); cv.setPointerCapture?.(e.pointerId); at(e); }; cv.onpointermove = e => { if (e.buttons || e.pointerType === "touch") at(e); };
    const row = card.querySelector(".row");
    if (G.over) { const a = document.createElement("button"); a.type = "button"; a.textContent = L("다시", "Again"); a.onclick = () => start(); row.append(a); }
    const c = document.createElement("button"); c.type = "button"; c.id = "c-close"; c.textContent = L("닫기", "Close"); c.onclick = () => { stop(); K.closeCard(); }; row.append(c);
    render(); card.hidden = false;
  }
  const KM = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 };
  addEventListener("keydown", e => { if (!G) return; const c = document.getElementById("card"); if (!c || c.hidden || !c.querySelector(".dl-cv")) { stop(); return; } if (!(e.code in KM)) return; e.preventDefault(); e.stopImmediatePropagation(); keys = KM[e.code]; }, true);
  addEventListener("keyup", e => { if (!G || !(e.code in KM)) return; e.stopImmediatePropagation(); if (keys === KM[e.code]) keys = 0; }, true);
  K.onBuilt(() => {
    if (K.fun) K.fun.add({ id: "deadline", icon: "✏️", t: ["마감 막기", "Deadline defense"], d: ["내려오는 과제를 연필로 쏘아 지우기", "Shoot down falling assignments with pencils"], cat: "mini", fn: () => start(), badge: () => st.day === new Date().toDateString() ? (st.best ? L(`최고 ${st.best}`, `Best ${st.best}`) : "") : L("오늘 XP", "XP today") });
  });
  K.deadline = { start, steer, step, stop, get game() { return G; }, get state() { return st; } };
})();
