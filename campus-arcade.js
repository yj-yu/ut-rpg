/* campus-arcade.js: 폰 속 미니게임 "셔틀 꼬리잡기". 🎮 놀거리에서 연다. 격자 위 셔틀버스를 몰아 정류장에서 기다리는 학생을 태우면
   차가 한 칸씩 길어진다. 벽이나 내 꼬리에 부딪히면 끝. 태울수록 빨라진다. 방향키나 WASD, 휴대폰은 밀기(스와이프).
   점수 x3 XP(한 판 60까지), 하루 최고, 20명은 업적(arcade20). 캔버스 창 하나, 게임 중에는 걷기 키를 가로챈다.
   저장 "<학교id>.arcade" {best, plays, day, today} . API: K.arcade {start(), stop(), open(), on, state} . 이벤트 K.emit("arcade", {score}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".arcade", W = 14, H = 18;
  let st = { best: 0, plays: 0, day: "", today: 0 }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let wrap = null, cv = null, ctx = null, G = null, raf = 0, last = 0;
  const main = () => (window.SCHOOL.colors && window.SCHOOL.colors.main) || "#1a5fb4", acc = () => (window.SCHOOL.colors && window.SCHOOL.colors.accent) || "#f3c04f";
  function spawn() { for (let k = 0; k < 400; k++) { const x = Math.floor(Math.random() * W), y = Math.floor(Math.random() * H); if (!G.body.some(p => p[0] === x && p[1] === y)) return [x, y]; } return [0, 0]; }
  function start() {
    if (!wrap) build();
    G = { body: [[6, 12], [6, 13], [6, 14]], dir: [0, -1], next: [0, -1], score: 0, step: .2, acc: 0, over: false, t: 0 };
    G.food = spawn(); wrap.hidden = false; last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
    st.plays++; save();
  }
  function stop() { if (!G) return; const g = G; G = null; cancelAnimationFrame(raf); if (wrap) wrap.hidden = true; if (!g.over) finish(g, true); }
  function finish(g, quit) {
    const today = new Date().toDateString(); if (st.day !== today) { st.day = today; st.today = 0; }
    if (g.score > st.today) st.today = g.score; const best = g.score > st.best; if (best) st.best = g.score; save();
    const xp = Math.min(60, g.score * 3); if (xp) K.rpg.addXP(xp, L("셔틀 꼬리잡기", "Shuttle snake"));
    if (!quit || g.score) K.toast(L(`🚌 학생 ${g.score}명 태웠다${best && g.score ? " (최고 기록!)" : ""}${xp ? ` +${xp} XP` : ""}`, `🚌 ${g.score} students aboard${best && g.score ? " (best ever!)" : ""}${xp ? ` +${xp} XP` : ""}`), best && g.score > 0);
    K.emit("arcade", { score: g.score });
  }
  function turn(dx, dy) { if (!G || G.over) return; if (dx === -G.dir[0] && dy === -G.dir[1]) return; G.next = [dx, dy]; }
  function tickGame() {
    G.dir = G.next; const h = G.body[0], n = [h[0] + G.dir[0], h[1] + G.dir[1]];
    if (n[0] < 0 || n[1] < 0 || n[0] >= W || n[1] >= H || G.body.slice(0, -1).some(p => p[0] === n[0] && p[1] === n[1])) {
      G.over = true; K.audio?.tune([[330, 0, .12], [247, 140, .3]]); finish(G, false); return;
    }
    G.body.unshift(n);
    if (n[0] === G.food[0] && n[1] === G.food[1]) { G.score++; G.step = Math.max(.08, .2 - G.score * .006); G.food = spawn(); K.audio?.blip?.(660 + G.score * 10, .05); }
    else G.body.pop();
  }
  function loop(now) {
    if (!G) return; const dt = Math.min(.1, (now - last) / 1000); last = now;
    if (!G.over) { G.acc += dt; while (G.acc >= G.step && !G.over) { G.acc -= G.step; tickGame(); } }
    draw(); raf = requestAnimationFrame(loop);
  }
  function draw() {
    const r = cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1); cv.width = r.width * dpr; cv.height = r.height * dpr;
    const c = ctx; c.setTransform(dpr, 0, 0, dpr, 0, 0); const top = 64, cs = Math.min((r.width - 16) / W, (r.height - top - 12) / H), ox = (r.width - cs * W) / 2, oy = top;
    c.fillStyle = "#14202c"; c.fillRect(0, 0, r.width, r.height);
    c.fillStyle = "#e8eef5"; c.font = "700 17px system-ui"; c.textAlign = "left"; c.fillText(L("🚌 셔틀 꼬리잡기", "🚌 Shuttle snake"), 14, 28);
    c.font = "14px system-ui"; c.fillText(L(`태운 학생 ${G.score}  최고 ${st.best}`, `Aboard ${G.score}  Best ${st.best}`), 14, 50);
    c.fillStyle = "#1d2d3d"; c.fillRect(ox, oy, cs * W, cs * H);
    c.strokeStyle = "#24384b"; c.lineWidth = 1; for (let x = 0; x <= W; x++) { c.beginPath(); c.moveTo(ox + x * cs, oy); c.lineTo(ox + x * cs, oy + H * cs); c.stroke(); } for (let y = 0; y <= H; y++) { c.beginPath(); c.moveTo(ox, oy + y * cs); c.lineTo(ox + W * cs, oy + y * cs); c.stroke(); }
    // 정류장 표지와 학생
    const f = G.food; c.fillStyle = acc(); c.fillRect(ox + f[0] * cs + cs * .1, oy + f[1] * cs + cs * .1, cs * .8, cs * .8);
    c.font = `${Math.floor(cs * .7)}px system-ui`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("🧑‍🎓", ox + (f[0] + .5) * cs, oy + (f[1] + .55) * cs);
    G.body.forEach((p, i) => { c.fillStyle = i ? (i % 2 ? main() : "#3a74c4") : main(); const pad = i ? cs * .12 : cs * .04; c.fillRect(ox + p[0] * cs + pad, oy + p[1] * cs + pad, cs - pad * 2, cs - pad * 2); if (i) { c.fillStyle = "#bfe3ff"; c.fillRect(ox + p[0] * cs + cs * .3, oy + p[1] * cs + cs * .3, cs * .4, cs * .4); } });
    const h = G.body[0]; c.fillText("🚌", ox + (h[0] + .5) * cs, oy + (h[1] + .55) * cs); c.textBaseline = "alphabetic";
    if (G.over) {
      c.fillStyle = "rgba(0,0,0,.6)"; c.fillRect(ox, oy + H * cs / 2 - 46, W * cs, 92); c.fillStyle = "#fff"; c.font = "700 20px system-ui"; c.textAlign = "center";
      c.fillText(L("운행 끝!", "End of the line!"), r.width / 2, oy + H * cs / 2 - 10); c.font = "14px system-ui"; c.fillText(L("탭이나 스페이스로 다시", "Tap or Space to go again"), r.width / 2, oy + H * cs / 2 + 18);
    }
  }
  function build() {
    wrap = document.createElement("div"); wrap.id = "arcade-ui"; wrap.hidden = true;
    cv = document.createElement("canvas"); ctx = cv.getContext("2d");
    const x = document.createElement("button"); x.type = "button"; x.textContent = "✕"; x.setAttribute("aria-label", L("그만하기", "Quit")); x.onclick = stop;
    wrap.append(cv, x); document.body.append(wrap);
    let sx = 0, sy = 0;
    cv.addEventListener("pointerdown", e => { sx = e.clientX; sy = e.clientY; e.preventDefault(); });
    cv.addEventListener("pointerup", e => {
      if (!G) return; if (G.over) { start(); return; }
      const dx = e.clientX - sx, dy = e.clientY - sy; if (Math.hypot(dx, dy) < 18) return;
      if (Math.abs(dx) > Math.abs(dy)) turn(Math.sign(dx), 0); else turn(0, Math.sign(dy));
    });
    const css = document.createElement("style");
    css.textContent = "#arcade-ui{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:30;width:min(400px,calc(100vw - 32px));height:min(560px,calc(100vh - 140px));border-radius:16px;overflow:hidden;box-shadow:0 10px 30px rgba(0,0,0,.45)}#arcade-ui[hidden]{display:none}#arcade-ui canvas{width:100%;height:100%;display:block;touch-action:none}#arcade-ui button{position:absolute;right:10px;top:12px;width:32px;height:32px;border:0;border-radius:50%;background:rgba(255,255,255,.15);color:#fff;font-size:16px}";
    document.head.append(css);
  }
  const DIR = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };
  addEventListener("keydown", e => {
    if (!G) return;
    if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); stop(); return; }
    if (G.over && (e.code === "Space" || e.code === "Enter")) { e.preventDefault(); e.stopImmediatePropagation(); start(); return; }
    const d = DIR[e.code]; if (!d) return; e.preventDefault(); e.stopImmediatePropagation(); turn(d[0], d[1]);
  }, true);
  addEventListener("keyup", e => { if (G && DIR[e.code]) e.stopImmediatePropagation(); }, true);
  function open() {
    const card = document.getElementById("card"); if (!card) return;
    card.innerHTML = `<h2>🚌 ${L("셔틀 꼬리잡기", "Shuttle snake")}</h2><div class="fact">${L("셔틀을 몰아 학생을 태우면 차가 길어진다. 벽이나 내 꼬리에 부딪히면 끝. 방향키나 WASD, 휴대폰은 화면을 밀자.", "Drive the shuttle to pick up students and it grows longer. Hit a wall or your own tail and it's over. Arrow keys or WASD, or swipe on a phone.")}</div><div class="fact"><small>${L(`최고 ${st.best}명, 오늘 ${st.day === new Date().toDateString() ? st.today : 0}명, ${st.plays}판`, `Best ${st.best}, today ${st.day === new Date().toDateString() ? st.today : 0}, ${st.plays} games`)}</small></div><div class="row"></div>`;
    const row = card.querySelector(".row"), b = document.createElement("button"); b.type = "button"; b.textContent = L("🚌 출발", "🚌 Start"); b.onclick = () => { K.closeCard(); start(); }; row.append(b);
    const c = document.createElement("button"); c.type = "button"; c.id = "c-close"; c.className = "ghost"; c.textContent = L("닫기", "Close"); c.onclick = () => K.closeCard(); row.append(c);
    card.hidden = false;
  }
  K.onBuilt(() => { if (K.fun) K.fun.add({ id: "arcade", icon: "🚌", t: ["셔틀 꼬리잡기", "Shuttle snake"], d: ["폰 속 미니게임, 학생을 태우며 길어지기", "Pocket mini game: pick up students, grow longer"], fn: open, badge: () => st.best ? L(`최고 ${st.best}`, `Best ${st.best}`) : "" }); });
  K.arcade = { start, stop, open, turn, get on() { return !!G; }, get game() { return G; }, get state() { return st; } };
})();
