/* campus-reflex.js: 종소리 반응 속도. "곧 종이 울린다..." 하고 기다리다 화면이 초록으로 바뀌며 🔔이 울리면 바로 누른다. 다섯 번 재서 평균(ms).
   초록이 되기 전에 누르면 "성급했다" 그 회는 다시. 개인 최고 평균, 하루 첫 판 XP(최대 60, 빠를수록), 평균 250ms 안이면 하루 코인 1.
   함정 모드: 초록 전에 가끔 노란 📳 진동 알림이 잠깐 뜬다. 그때 누르면 "속았다"(그 회 다시, 속은 횟수 기록). 함정 모드 최고 평균은 따로.
   회마다 ⚡ 번개(180ms 안), 🚀 빠름, 👍 좋아, 🐢 평가. DOM만 쓴다. 저장 "<학교id>.reflex" {best, bestTrap, day, coin} . API: K.reflex {start({fast, trap}), tap(), game, state} . 이벤트 K.emit("reflex", {avg}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".reflex", TRIES = 5;
  let st = { best: 0, bestTrap: 0, day: "", coin: "" }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let G = null, css = false;
    let lastTrap = false;
  function start(opt = {}) { stop(); lastTrap = opt.trap != null ? !!opt.trap : lastTrap; G = { times: [], phase: "wait", t0: 0, timer: 0, over: false, fast: !!opt.fast, early: 0, trap: lastTrap, fooled: 0 }; draw(); arm(); return G; }
  function arm() {
    if (!G) return; G.phase = "wait"; paint(); const d = G.fast ? 50 : 1200 + Math.random() * 2600;
    if (G.trap && (G.fast ? G.times.length === 0 && !G.fooled : Math.random() < .45)) { G.timer = setTimeout(fake, G.fast ? 20 : d * .55); return; }
    G.timer = setTimeout(go, d);
  }
  function fake() { if (!G || G.phase !== "wait") return; G.phase = "fake"; K.audio?.blip?.(330, .06, "square", .06); paint(); G.timer = setTimeout(() => { if (!G || G.phase !== "fake") return; G.phase = "wait"; paint(); G.timer = setTimeout(go, G.fast ? 30 : 700 + Math.random() * 1400); }, G.fast ? 400 : 650); }
  const rate = ms => ms < 180 ? L("⚡ 번개", "⚡ Lightning") : ms < 230 ? L("🚀 빠름", "🚀 Fast") : ms < 300 ? L("👍 좋아", "👍 Good") : L("🐢 다음엔 더 빨리", "🐢 Quicker next time");
  function go() { if (!G || G.phase !== "wait") return; G.phase = "go"; G.t0 = performance.now(); K.audio?.blip?.(1046, .08, "triangle", .1); paint(); }
  function tap() {
    if (!G || G.over) return -1;
    if (G.phase === "fake") { clearTimeout(G.timer); G.fooled++; G.phase = "fooled"; K.audio?.blip?.(160, .12, "sawtooth", .08); paint(); G.timer = setTimeout(arm, G.fast ? 10 : 900); return 0; }
    if (G.phase === "wait") { clearTimeout(G.timer); G.early++; G.phase = "early"; paint(); G.timer = setTimeout(arm, 900); return 0; }
    if (G.phase !== "go") return -1;
    const ms = Math.max(1, Math.round(performance.now() - G.t0)); G.times.push(ms); G.phase = "shown"; paint(ms);
    if (G.times.length >= TRIES) end(); else G.timer = setTimeout(arm, 900); return ms;
  }
  function end() {
    G.over = true; const avg = Math.round(G.times.reduce((a, b) => a + b, 0) / G.times.length), today = new Date().toDateString(); G.avg = avg;
    let msg = L(`🔔 ${G.trap ? "함정 모드 " : ""}평균 ${avg}ms`, `🔔 ${G.trap ? "Trap mode " : ""}average ${avg} ms`) + (G.trap ? L(`, 속은 횟수 ${G.fooled}`, `, fooled ${G.fooled}`) : "");
    const bk = G.trap ? "bestTrap" : "best"; if (!st[bk] || avg < st[bk]) { st[bk] = avg; msg += L(" (최고)", " (best)"); }
    if (st.day !== today) { st.day = today; const xp = Math.max(15, Math.min(60, Math.round(90 - avg / 8))); K.rpg.addXP(xp, L("종소리 반응", "Bell reflex")); msg += ` +${xp} XP`; }
    if (avg <= 250 && st.coin !== today && K.gacha) { st.coin = today; K.gacha.give(1); msg += L(", 코인 1", ", 1 coin"); }
    save(); K.toast(msg, avg <= 250); K.emit("reflex", { avg, trap: G.trap, fooled: G.fooled }); setTimeout(() => { if (G && G.over) draw(); }, 700);
  }
  function stop() { if (G) clearTimeout(G.timer); G = null; }
  function paint(ms) {
    const p = document.querySelector("#card .rx-p"); if (!p || !G) return;
    const [bg, t] = G.phase === "go" ? ["#2f9e6e", L("🔔 지금!", "🔔 Now!")] : G.phase === "early" ? ["#b8572f", L("성급했다! 다시", "Too soon! Again")] : G.phase === "fake" ? ["#c9a227", L("📳 진동 알림", "📳 Buzz")] : G.phase === "fooled" ? ["#b8572f", L("속았다! 다시", "Fooled! Again")] : G.phase === "shown" ? ["#2b4a6b", `${ms}ms\n${rate(ms)}`] : ["#7a2f3c", L("곧 종이 울린다...", "Wait for the bell...")];
    p.style.background = bg; p.textContent = G.over ? L(`평균 ${G.avg}ms`, `Average ${G.avg} ms`) : t;
    const s = document.querySelector("#card .rx-s"); if (s) s.textContent = L(`${G.times.length}/${TRIES}회 ${G.times.join(", ")}  최고 평균 ${(G.trap ? st.bestTrap : st.best) || "-"}ms`, `${G.times.length}/${TRIES} ${G.times.join(", ")}  best avg ${(G.trap ? st.bestTrap : st.best) || "-"} ms`);
  }
  function draw() {
    const card = document.getElementById("card"); if (!card || !G) return;
    if (!css) { css = true; const s = document.createElement("style"); s.textContent = ".rx-md{display:flex;gap:4px;justify-content:center}#hud #card .rx-md button{min-height:30px;padding:2px 10px}#hud #card .rx-md button.sel{background:#ffd447;color:#222}#hud #card .rx-p,.rx-p{white-space:pre-line;display:flex;align-items:center;justify-content:center;width:min(320px,80vw);height:190px;margin:8px auto;border:0;border-radius:16px;color:#fff;font:700 24px/1.2 sans-serif;box-shadow:none;transition:background .05s;touch-action:none}.rx-s{text-align:center;font-size:12.5px;opacity:.85;min-height:16px}"; document.head.append(s); }
    card.innerHTML = `<h2>🔔 ${L("종소리 반응", "Bell reflex")}</h2><div class="fact"><small>${L("초록으로 바뀌면 바로 눌러(스페이스)! 다섯 번 평균. 함정 모드에선 노란 📳 진동에 속지 말 것.", "Tap (or Space) the moment it turns green! Average of five. In trap mode, don't fall for the yellow 📳 buzz.")}</small></div><div class="rx-md"></div><button type="button" class="rx-p"></button><div class="rx-s"></div><div class="row"></div>`;
    card.querySelector(".rx-p").onpointerdown = e => { e.preventDefault(); tap(); };
    const md = card.querySelector(".rx-md"); [[false, L("기본", "Classic")], [true, L("📳 함정 모드", "📳 Trap mode")]].forEach(([t, n]) => { const b = document.createElement("button"); b.type = "button"; b.className = "ghost" + (G.trap === t ? " sel" : ""); b.textContent = n; b.onclick = () => start({ trap: t }); md.append(b); });
    const row = card.querySelector(".row");
    if (G.over) { const a = document.createElement("button"); a.type = "button"; a.textContent = L("다시", "Again"); a.onclick = () => start(); row.append(a); }
    const x = document.createElement("button"); x.type = "button"; x.id = "c-close"; x.textContent = L("닫기", "Close"); x.onclick = () => { stop(); K.closeCard(); }; row.append(x);
    paint(G.times[G.times.length - 1]); card.hidden = false;
  }
  addEventListener("keydown", e => {
    if (!G || e.code !== "Space") return; const c = document.getElementById("card"); if (!c || c.hidden || !c.querySelector(".rx-p")) { stop(); return; }
    e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) tap();
  }, true);
  addEventListener("keyup", e => { if (G && e.code === "Space") e.stopImmediatePropagation(); }, true);
  K.onBuilt(() => {
    if (K.fun) K.fun.add({ id: "reflex", icon: "🔔", t: ["종소리 반응", "Bell reflex"], d: ["초록이 되면 바로 누르기, 반응 속도 재기", "Tap when it turns green, measure your reflexes"], cat: "mini", fn: () => start(), badge: () => st.day === new Date().toDateString() ? "" : L("오늘 XP", "XP today") });
  });
  K.reflex = { start, tap, stop, get game() { return G; }, get state() { return st; } };
})();
