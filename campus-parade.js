/* campus-parade.js: 동아리 홍보 행렬(뱀 놀이). 깃발 든 동아리장이 15x15 잔디밭을 돌며 🙋 새내기를 만나면 줄 뒤에 붙는다. 줄이 길어질수록 빨라진다.
   벽이나 자기 줄에 부딪히면 끝. 가끔 나오는 🎁 홍보물은 3점(줄은 안 늘어남, 6초 뒤 사라짐). 화살표, WASD, 밀기(스와이프), 화면 단추.
   하루 첫 판 XP(최대 60), 20명이면 하루 코인 1. 캔버스 2D 하나. 저장 "<학교id>.parade" {best, day, coin} .
   API: K.parade {start({manual, seed}), turn(dx,dy), step(), stop(), game, state} . 이벤트 K.emit("parade", {score}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".parade", N = 15, C = 20;
  let st = { best: 0, day: "", coin: "" }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let G = null, timer = 0, css = false;
  function rng(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function free(r) { for (let k = 0; k < 400; k++) { const p = [Math.floor(r() * N), Math.floor(r() * N)]; if (!G.body.some(b => b[0] === p[0] && b[1] === p[1]) && !(G.food && G.food[0] === p[0] && G.food[1] === p[1])) return p; } return [0, 0]; }
  function start(o = {}) {
    stop(); G = { body: [[7, 7], [6, 7], [5, 7]], dir: [1, 0], q: [], food: null, gift: null, score: 0, n: 0, over: false, ticks: 0, r: rng(o.seed == null ? (Date.now() & 0xffffff) : o.seed) };
    G.food = free(G.r); draw(); if (!o.manual) sched(); return G;
  }
  const speed = () => Math.max(75, 170 - G.n * 4);
  function sched() { clearTimeout(timer); timer = setTimeout(() => { if (!G || G.over) return; if (!document.querySelector("#card .pd-cv")) { stop(); return; } step(); render(); if (!G.over) sched(); }, speed()); }
  function turn(dx, dy) { if (!G || G.over) return false; const last = G.q.length ? G.q[G.q.length - 1] : G.dir; if (last[0] === -dx && last[1] === -dy || last[0] === dx && last[1] === dy) return false; if (G.q.length < 3) G.q.push([dx, dy]); return true; }
  function step() {
    if (!G || G.over) return; if (G.q.length) G.dir = G.q.shift(); G.ticks++;
    const h = G.body[0], nh = [h[0] + G.dir[0], h[1] + G.dir[1]];
    const eat = G.food && nh[0] === G.food[0] && nh[1] === G.food[1];
    const tail = eat ? G.body.length : G.body.length - 1;
    if (nh[0] < 0 || nh[1] < 0 || nh[0] >= N || nh[1] >= N || G.body.slice(0, tail).some(b => b[0] === nh[0] && b[1] === nh[1])) return end();
    G.body.unshift(nh); if (eat) { G.n++; G.score++; G.food = free(G.r); K.audio?.blip?.(760, .03); if (!G.gift && G.r() < .25) G.gift = { p: free(G.r), t: Math.round(6000 / speed()) }; } else G.body.pop();
    if (G.gift) { if (nh[0] === G.gift.p[0] && nh[1] === G.gift.p[1]) { G.score += 3; G.gift = null; K.audio?.blip?.(1100, .03); } else if (--G.gift.t <= 0) G.gift = null; }
  }
  function end() {
    if (!G || G.over) return; G.over = true; clearTimeout(timer); const s = G.score, td = new Date().toDateString();
    let msg = L(`🚩 새내기 ${G.n}명, ${s}점`, `🚩 ${G.n} freshers, ${s} points`);
    if (s > st.best) { st.best = s; if (s) msg += L(" (최고)", " (best)"); }
    if (st.day !== td && s > 0) { st.day = td; const xp = Math.min(60, 10 + s * 2); K.rpg.addXP(xp, L("동아리 홍보 행렬", "Club parade")); msg += ` +${xp} XP`; }
    if (G.n >= 20 && st.coin !== td && K.gacha) { st.coin = td; K.gacha.give(1); msg += L(", 코인 1", ", 1 coin"); }
    save(); K.toast(msg, G.n >= 20); K.emit("parade", { score: s }); setTimeout(() => { if (G && G.over) draw(); }, 500);
  }
  function stop() { clearTimeout(timer); timer = 0; G = null; }
  function render() {
    const cv = document.querySelector("#card .pd-cv"); if (!cv || !G) return; const x = cv.getContext("2d");
    for (let y = 0; y < N; y++) for (let i = 0; i < N; i++) { x.fillStyle = (i + y) % 2 ? "#7cb85a" : "#86c264"; x.fillRect(i * C, y * C, C, C); }
    x.font = `${C - 4}px sans-serif`; x.textAlign = "center"; x.textBaseline = "middle";
    if (G.food) x.fillText("🙋", G.food[0] * C + C / 2, G.food[1] * C + C / 2 + 1);
    if (G.gift) x.fillText("🎁", G.gift.p[0] * C + C / 2, G.gift.p[1] * C + C / 2 + 1);
    G.body.forEach((b, i) => { if (i) { x.fillStyle = i % 2 ? "#ffd447" : "#ffb347"; x.beginPath(); x.arc(b[0] * C + C / 2, b[1] * C + C / 2, C / 2 - 2, 0, 7); x.fill(); } });
    const h = G.body[0]; x.fillStyle = "#e2574c"; x.fillRect(h[0] * C + 2, h[1] * C + 2, C - 4, C - 4); x.fillText("🚩", h[0] * C + C / 2, h[1] * C + C / 2 + 1);
    const s = document.querySelector("#card .pd-s"); if (s) s.textContent = G.over ? L(`끝! ${G.score}점 (최고 ${st.best})`, `Over! ${G.score} pts (best ${st.best})`) : L(`새내기 ${G.n}명  ${G.score}점`, `${G.n} freshers  ${G.score} pts`);
  }
  function draw() {
    const card = document.getElementById("card"); if (!card || !G) return;
    if (!css) { css = true; const s = document.createElement("style"); s.textContent = ".pd-cv{display:block;margin:6px auto;width:min(300px,78vw);border-radius:8px;touch-action:none}.pd-s{text-align:center;font-size:13px}.pd-pad{display:grid;grid-template-columns:repeat(3,44px);gap:4px;justify-content:center;margin:4px 0}#hud #card .pd-pad button{min-height:38px;padding:0;font-size:18px}"; document.head.append(s); }
    card.innerHTML = `<h2>🚩 ${L("동아리 홍보 행렬", "Club parade")}</h2><div class="pd-s"></div><canvas class="pd-cv" width="${N * C}" height="${N * C}"></canvas><div class="pd-pad"></div><div class="row"></div>`;
    const cv = card.querySelector(".pd-cv"); let sx = 0, sy = 0;
    cv.onpointerdown = e => { sx = e.clientX; sy = e.clientY; }; cv.onpointerup = e => { const dx = e.clientX - sx, dy = e.clientY - sy; if (Math.hypot(dx, dy) < 18) return; if (Math.abs(dx) > Math.abs(dy)) turn(Math.sign(dx), 0); else turn(0, Math.sign(dy)); };
    const pad = card.querySelector(".pd-pad");
    [["", null], ["▲", [0, -1]], ["", null], ["◀", [-1, 0]], ["▼", [0, 1]], ["▶", [1, 0]]].forEach(([t, d]) => { const b = document.createElement("button"); b.type = "button"; b.className = "ghost"; b.textContent = t; if (d) b.onclick = () => turn(d[0], d[1]); else b.style.visibility = "hidden"; pad.append(b); });
    const row = card.querySelector(".row");
    if (G.over) { const a = document.createElement("button"); a.type = "button"; a.textContent = L("다시", "Again"); a.onclick = () => start(); row.append(a); }
    const x = document.createElement("button"); x.type = "button"; x.id = "c-close"; x.textContent = L("닫기", "Close"); x.onclick = () => { stop(); K.closeCard(); }; row.append(x);
    render(); card.hidden = false;
  }
  const KM = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] };
  addEventListener("keydown", e => {
    if (!G) return; const c = document.getElementById("card"); if (!c || c.hidden || !c.querySelector(".pd-cv")) { stop(); return; }
    const m = KM[e.code]; if (!m) return; e.preventDefault(); e.stopImmediatePropagation(); turn(m[0], m[1]);
  }, true);
  addEventListener("keyup", e => { if (G && KM[e.code]) e.stopImmediatePropagation(); }, true);
  K.onBuilt(() => {
    if (K.fun) K.fun.add({ id: "parade", icon: "🚩", t: ["동아리 홍보 행렬", "Club parade"], d: ["새내기를 모아 줄을 늘리는 놀이", "Gather freshers into a growing line"], cat: "mini", fn: () => start(), badge: () => st.best ? `${st.best}` : "" });
  });
  K.parade = { start, turn, step, stop, get game() { return G; }, get state() { return st; } };
})();
