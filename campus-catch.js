/* campus-catch.js: 축제 간식 받기. 쟁반을 좌우로 움직여 떨어지는 간식을 받는다(🍢 1점, 🍡 2점, 🧋 3점). 과제 종이 📄를 받으면 하트 하나가 준다(하트 3).
   ⏰ 알람을 받으면 3초 동안 모든 것이 느려진다. 시간이 갈수록 빨라지고 많아진다. 하루 첫 판 XP(20 + 점수/3, 최대 60), 60점 이상이면 하루 코인 1.
   손가락이나 마우스로 끌거나 방향키, A/D. 저장 "<학교id>.catch" {best, plays, day, coin} .
   API: K.snackcatch {start({manual, seed}), step(ms), move(x), drop(kind, x), game, state} . 이벤트 K.emit("snackcatch", {score}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".catch", W = 280, H = 380, TW = 64, TY = H - 34;
  const KIND = { o: ["🍢", 1], d: ["🍡", 2], t: ["🧋", 3], p: ["📄", -1], s: ["⏰", 0] };
  let st = { best: 0, plays: 0, day: "", coin: "" }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let G = null, css = false, raf = 0, last = 0, keys = 0;
  function rng(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function start(o) {
    o = o || {}; cancelAnimationFrame(raf);
    G = { r: rng(o.seed == null ? (Date.now() & 0xffffff) : o.seed), x: W / 2, items: [], t: 0, next: .6, score: 0, hearts: 3, slow: 0, over: false, manual: !!o.manual, pop: [] };
    draw(); last = performance.now(); if (!G.manual) raf = requestAnimationFrame(loop); return G;
  }
  function move(x) { if (!G || G.over) return; G.x = Math.max(TW / 2, Math.min(W - TW / 2, x)); }
  function drop(k, x) { if (!G) return; G.items.push({ k, x: x == null ? 16 + G.r() * (W - 32) : x, y: -14, v: 110 + Math.min(200, G.t * 4) + G.r() * 40 }); }
  function step(ms) {
    if (!G || G.over) return; const dt = ms / 1000; G.t += dt; if (G.slow > 0) G.slow -= dt; const sp = G.slow > 0 ? .45 : 1;
    if (keys) move(G.x + keys * 260 * dt);
    G.next -= dt; if (G.next <= 0) { const q = G.r(), k = q < .5 ? "o" : q < .7 ? "d" : q < .76 ? "t" : q < .97 ? "p" : "s"; drop(k); G.next = Math.max(.28, .85 - G.t * .012) * (.7 + G.r() * .6); }
    for (const it of G.items) {
      const py = it.y; it.y += it.v * sp * dt;
      if (py < TY - 8 && it.y >= TY - 8 && Math.abs(it.x - G.x) < TW / 2 + 8) { it.got = 1; const [e, p] = KIND[it.k];
        if (it.k === "p") { G.hearts--; K.audio?.blip?.(180, .12, "sawtooth", .1); G.pop.push({ x: it.x, y: TY - 20, s: "💔", a: 1 }); }
        else if (it.k === "s") { G.slow = 3; K.audio?.blip?.(990, .08); G.pop.push({ x: it.x, y: TY - 20, s: L("느리게!", "Slow!"), a: 1 }); }
        else { G.score += p; K.audio?.blip?.(600 + p * 120, .03); G.pop.push({ x: it.x, y: TY - 20, s: "+" + p, a: 1 }); } }
    }
    G.items = G.items.filter(it => !it.got && it.y < H + 20);
    G.pop.forEach(p => { p.y -= 30 * dt; p.a -= dt * 1.5; }); G.pop = G.pop.filter(p => p.a > 0);
    if (G.hearts <= 0) end(); else if (G.manual) render();
  }
  function loop(now) { if (!G) return; if (!document.querySelector("#card .ct2-cv")) { cancelAnimationFrame(raf); G = null; return; } step(Math.min(40, now - last)); last = now; render(); if (!G.over) raf = requestAnimationFrame(loop); }
  function end() {
    G.over = true; cancelAnimationFrame(raf); st.plays++; const td = new Date().toDateString(), s = G.score;
    let msg = L(`🍢 간식 ${s}점`, `🍢 ${s} snack points`); if (s > st.best) { st.best = s; msg += L(" (최고 기록!)", " (new best!)"); }
    if (st.day !== td) { st.day = td; const xp = Math.min(60, 20 + Math.floor(s / 3)); K.rpg.addXP(xp, L("축제 간식 받기", "Festival snack catch")); msg += ` +${xp} XP`; }
    if (s >= 60 && st.coin !== td && K.gacha) { st.coin = td; K.gacha.give(1); msg += L(", 코인 1", ", 1 coin"); }
    save(); K.toast(msg, s >= 30); K.emit("snackcatch", { score: s }); render();
  }
  function render() {
    const card = document.getElementById("card"), cv = card && card.querySelector(".ct2-cv"); if (!cv || !G) return; const c = cv.getContext("2d");
    const sky = c.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, G.slow > 0 ? "#3d3566" : "#26476b"); sky.addColorStop(1, "#1b2a3b"); c.fillStyle = sky; c.fillRect(0, 0, W, H);
    c.fillStyle = "rgba(255,212,71,.85)"; for (let k = 0; k < 7; k++) { c.beginPath(); c.arc(20 + k * 40, 16 + (k % 2) * 6, 3, 0, 7); c.fill(); }
    c.strokeStyle = "rgba(255,255,255,.25)"; c.beginPath(); c.moveTo(0, 14); for (let k = 0; k <= 7; k++) c.quadraticCurveTo(k * 40, 26, 20 + k * 40, 16 + (k % 2) * 6); c.stroke();
    c.font = "24px system-ui"; c.textAlign = "center"; c.textBaseline = "middle";
    for (const it of G.items) c.fillText(KIND[it.k][0], it.x, it.y);
    c.fillStyle = "#c98b52"; c.beginPath(); c.roundRect ? c.roundRect(G.x - TW / 2, TY, TW, 10, 5) : c.rect(G.x - TW / 2, TY, TW, 10); c.fill();
    c.fillStyle = "#8a5a33"; c.fillRect(G.x - TW / 2 + 6, TY + 10, TW - 12, 4);
    c.font = "700 14px system-ui"; c.fillStyle = "#fff"; G.pop.forEach(p => { c.globalAlpha = Math.max(0, p.a); c.fillText(p.s, p.x, p.y); }); c.globalAlpha = 1;
    c.textAlign = "left"; c.font = "700 15px system-ui"; c.fillText(`${G.score}`, 10, 44); c.textAlign = "right"; c.font = "15px system-ui"; c.fillText("❤️".repeat(Math.max(0, G.hearts)) + "🤍".repeat(3 - Math.max(0, G.hearts)), W - 8, 44);
    if (G.over) { c.fillStyle = "rgba(0,0,0,.55)"; c.fillRect(0, H / 2 - 40, W, 80); c.fillStyle = "#fff"; c.textAlign = "center"; c.font = "700 20px system-ui"; c.fillText(L(`끝! ${G.score}점`, `Over! ${G.score} pts`), W / 2, H / 2 - 8); c.font = "14px system-ui"; c.fillText(L(`최고 ${st.best}점`, `Best ${st.best}`), W / 2, H / 2 + 18); }
  }
  function draw() {
    const card = document.getElementById("card"); if (!card || !G) return;
    if (!css) { css = true; const s = document.createElement("style"); s.textContent = ".ct2-cv{display:block;margin:6px auto;width:min(280px,76vw);aspect-ratio:280/380;border-radius:10px;touch-action:none}"; document.head.append(s); }
    card.innerHTML = `<h2>🍢 ${L("축제 간식 받기", "Festival snack catch")}</h2><div class="fact"><small>${L("쟁반을 끌어 간식을 받자(🍢 1, 🍡 2, 🧋 3점). 📄 과제 종이를 받으면 하트가 준다. ⏰ 알람은 잠깐 모든 걸 느리게 한다. 방향키도 된다.", "Drag the tray to catch snacks (🍢 1, 🍡 2, 🧋 3 pts). Catching a 📄 assignment costs a heart. ⏰ slows everything for a moment. Arrow keys work too.")}</small></div><canvas class="ct2-cv" width="${W}" height="${H}"></canvas><div class="row"></div>`;
    const cv = card.querySelector(".ct2-cv"), at = ev => { const r = cv.getBoundingClientRect(); move((ev.clientX - r.left) / r.width * W); };
    cv.onpointerdown = ev => { ev.preventDefault(); try { cv.setPointerCapture(ev.pointerId); } catch (e) {} at(ev); }; cv.onpointermove = ev => { if (ev.buttons || ev.pointerType !== "mouse") at(ev); };
    const row = card.querySelector(".row");
    const n = document.createElement("button"); n.type = "button"; n.textContent = L("새 판", "New game"); n.onclick = () => start(); row.append(n);
    const x = document.createElement("button"); x.type = "button"; x.id = "c-close"; x.textContent = L("닫기", "Close"); x.onclick = () => { cancelAnimationFrame(raf); G = null; K.closeCard(); }; row.append(x);
    render(); card.hidden = false;
  }
  addEventListener("keydown", ev => { if (!G || G.over || !document.querySelector("#card .ct2-cv")) return; const d = { ArrowLeft: -1, a: -1, A: -1, ArrowRight: 1, d: 1, D: 1 }[ev.key]; if (d) { keys = d; ev.preventDefault(); } });
  addEventListener("keyup", ev => { if ({ ArrowLeft: 1, a: 1, A: 1, ArrowRight: 1, d: 1, D: 1 }[ev.key]) keys = 0; });
  K.onBuilt(() => {
    if (K.fun) K.fun.add({ id: "snackcatch", icon: "🍢", t: ["축제 간식 받기", "Festival snack catch"], d: ["쟁반으로 간식 받고 과제 종이 피하기", "Catch snacks, dodge the assignments"], cat: "mini", fn: () => start(), badge: () => st.day === new Date().toDateString() ? "✓" : st.best ? L(`최고 ${st.best}`, `Best ${st.best}`) : "" });
  });
  K.snackcatch = { start, step, move, drop, get game() { return G; }, get state() { return st; } };
})();
