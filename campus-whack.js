/* campus-whack.js: 알림 두더지. 3x3 칸에서 시험 기간 알림(⏰ 📢 📝 💬 📧)이 튀어나오면 눌러서 끈다. 가끔 나오는 ☕ 쉬는 시간과 🍀 장학금 소식은 끄면 안 된다(누르면 감점).
   30초, 갈수록 빨라짐. 연속으로 끄면 콤보, 10콤보마다 3초 몰입(x2), 마지막 5초는 막판 x2, 📚 과제 더미는 두 번 눌러야 꺼진다. 끝나면 정확도와 최고 콤보. 최고 점수, 하루 첫 판 XP(최대 70), 40점 넘으면 코인 1(하루 한 번).
   DOM만 쓴다. 저장 "<학교id>.whack" {best, day, coin} . API: K.whack {start({fast}), hit(i), tick(ms), stop(), game, state} . 이벤트 K.emit("whack", {score}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".whack", DUR = 30000;
  const BAD = [["⏰", "알람", "Alarm"], ["📢", "공지", "Notice"], ["📝", "과제 마감", "Due soon"], ["💬", "조별과제 단톡", "Group chat"], ["📧", "메일 폭탄", "Inbox flood"]];
  const GOOD = [["☕", "쉬는 시간", "Break time"], ["🍀", "장학금 소식", "Scholarship news"]];
  const TOUGH = ["📚", "기말 과제 더미(두 번)", "Finals pile (tap twice)"];
  let st = { best: 0, day: "", coin: "" }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let G = null, raf = 0, last = 0, css = false;
  function start(opt = {}) {
    stop(); G = { score: 0, combo: 0, t: 0, dur: opt.fast ? 3000 : DUR, holes: Array(9).fill(null), spawn: 0, over: false, hits: 0, oops: 0, miss: 0, fever: 0, feverN: 0, topCombo: 0 };
    draw(); last = performance.now(); if (!opt.manual) raf = requestAnimationFrame(loop); return G;
  }
  function loop(now) { if (!G || G.over) return; tick(Math.min(100, now - last)); last = now; raf = requestAnimationFrame(loop); }
  function tick(ms) {
    if (!G || G.over) return; G.t += ms; const p = G.t / G.dur; if (G.fever > 0) G.fever = Math.max(0, G.fever - ms);
    for (let i = 0; i < 9; i++) { const h = G.holes[i]; if (h && (h.life -= ms) <= 0) { if (!h.good) { G.combo = 0; G.miss++; } G.holes[i] = null; } }
    if ((G.spawn -= ms) <= 0) {
      G.spawn = (700 - p * 380) * (G.fever ? .6 : 1); const free = G.holes.map((h, i) => h ? -1 : i).filter(i => i >= 0);
      if (free.length) { const i = free[Math.floor(Math.random() * free.length)], good = Math.random() < .18, d = good ? GOOD : BAD; const tough = !good && p > .3 && Math.random() < .14; G.holes[i] = tough ? { good: false, tough: 2, k: 0, life: 1700 - p * 400 } : { good, k: Math.floor(Math.random() * d.length), life: 1150 - p * 450 }; }
    }
    if (G.t >= G.dur) end(); else paint();
  }
  function hit(i) {
    if (!G || G.over) return 0; const h = G.holes[i]; if (!h) return 0;
    if (h.tough === 2) { h.tough = 1; h.life += 250; K.audio?.blip?.(420, .04); flash(i, "1/2"); paint(); return 0; }
    G.holes[i] = null;
    if (h.good) { G.score = Math.max(0, G.score - 5); G.combo = 0; G.oops++; K.audio?.blip?.(160, .12); flash(i, "-5"); paint(); return -1; }
    G.combo++; G.hits++; G.topCombo = Math.max(G.topCombo, G.combo);
    if (G.combo % 10 === 0) { G.fever = 3000; G.feverN++; K.audio?.tune?.([[660, 0, .06], [880, 70, .06], [1100, 140, .1]]); }
    const late = G.dur - G.t <= 5000 ? 2 : 1;
    const pts = ((h.tough ? 3 : 1) + Math.min(4, Math.floor(G.combo / 5))) * (G.fever ? 2 : 1) * late; G.score += pts; K.audio?.blip?.(600 + Math.min(G.combo, 10) * 40, .04); flash(i, "+" + pts); paint(); return pts;
  }
  function end() {
    if (!G || G.over) return; G.over = true; G.holes.fill(null); G.fever = 0; cancelAnimationFrame(raf); const s = G.score, today = new Date().toDateString();
    let msg = L(`🔕 알림 ${G.hits}개 끄고 ${s}점`, `🔕 Muted ${G.hits} alerts, ${s} points`);
    if (s > st.best) { st.best = s; msg += L(" (최고)", " (best)"); }
    const tot = G.hits + G.miss + G.oops; G.acc = tot ? Math.round(G.hits / tot * 100) : 0;
    if (st.day !== today && s > 0) { st.day = today; const xp = Math.min(70, 10 + s); K.rpg.addXP(xp, L("알림 두더지", "Alert whack")); msg += ` +${xp} XP`; }
    if (s >= 40 && st.coin !== today && K.gacha) { st.coin = today; K.gacha.give(1); msg += L(", 코인 1", ", 1 coin"); }
    save(); K.toast(msg, s >= 40); K.emit("whack", { score: s }); draw();
  }
  function stop() { cancelAnimationFrame(raf); if (G && !G.over && G.t > 3000) end(); G = null; }
  function flash(i, t) { const b = document.querySelectorAll("#card .wk-h")[i]; if (!b) return; const f = document.createElement("i"); f.className = "wk-f"; f.textContent = t; b.append(f); setTimeout(() => f.remove(), 450); }
  function paint() {
    const card = document.getElementById("card"); if (!G || !card) return; const hs = card.querySelectorAll(".wk-h"); if (hs.length !== 9) return;
    G.holes.forEach((h, i) => { const s = hs[i].firstChild; if (h) { const d = h.tough ? TOUGH : (h.good ? GOOD : BAD)[h.k]; s.textContent = h.tough === 1 ? "📖" : d[0]; s.title = L(d[1], d[2]); } else s.textContent = ""; hs[i].classList.toggle("up", !!h); hs[i].classList.toggle("good", !!(h && h.good)); });
    card.querySelector(".wk-g")?.classList.toggle("fever", !!G.fever); card.querySelector(".wk-g")?.classList.toggle("late", !G.over && G.dur - G.t <= 5000);
    const sc = card.querySelector(".wk-s"); if (sc) sc.textContent = (G.fever && !G.over ? L("🔥 몰입 x2  ", "🔥 Focus x2  ") : !G.over && G.dur - G.t <= 5000 ? L("⏱ 막판 x2  ", "⏱ Final rush x2  ") : "") + L(`${G.score}점  콤보 ${G.combo}  남은 시간 ${Math.max(0, Math.ceil((G.dur - G.t) / 1000))}초`, `${G.score} pts  combo ${G.combo}  ${Math.max(0, Math.ceil((G.dur - G.t) / 1000))}s left`);
  }
  function draw() {
    const card = document.getElementById("card"); if (!card || !G) return;
    if (!css) { css = true; const s = document.createElement("style"); s.textContent = ".wk-s{text-align:center;font-size:14px;margin:4px 0}.wk-g{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;width:min(270px,74vw);margin:8px auto}#hud #card .wk-h,.wk-h{position:relative;min-height:0;aspect-ratio:1;padding:0;border:0;border-radius:50%;background:radial-gradient(#1b2530 55%,#2c3b4a);box-shadow:none;font-size:34px;overflow:visible}#hud #card .wk-h.up{background:radial-gradient(#3a2b2b 55%,#5a3c3c)}#hud #card .wk-h.good{background:radial-gradient(#23402c 55%,#356146)}.wk-h span{display:inline-block;transition:transform .08s}.wk-h.up span{transform:scale(1.1)}.wk-f{position:absolute;left:50%;top:0;transform:translateX(-50%);font-style:normal;font-size:15px;font-weight:700;color:#ffd447;pointer-events:none;animation:wkf .45s ease-out forwards}@keyframes wkf{to{top:-22px;opacity:0}}.wk-g.fever{filter:drop-shadow(0 0 8px #ff9a3c)}.wk-g.late .wk-h{box-shadow:0 0 0 2px #ffd44766}.wk-r{text-align:center;font-size:13px;line-height:1.6;margin:4px 0;color:#cfe3f5}"; document.head.append(s); }
    card.innerHTML = `<h2>🔕 ${L("알림 두더지", "Alert whack")}</h2><div class="fact"><small>${L(`시험 기간 알림을 눌러 끄자. ☕ 쉬는 시간, 🍀 장학금 소식은 두기! 📚은 두 번, 10콤보면 🔥 몰입. 최고 ${st.best}점`, `Tap the exam-season alerts to mute them. Leave ☕ break time and 🍀 scholarship news alone! Tap 📚 twice, 10 combo sets off 🔥 focus. Best ${st.best}`)}</small></div><div class="wk-s"></div><div class="wk-g"></div>${G.over ? `<div class="wk-r">${L(`끈 알림 ${G.hits}, 놓침 ${G.miss}, 잘못 누름 ${G.oops}<br>정확도 ${G.acc}%  최고 콤보 ${G.topCombo}  몰입 ${G.feverN}번`, `Muted ${G.hits}, missed ${G.miss}, wrong taps ${G.oops}<br>Accuracy ${G.acc}%  top combo ${G.topCombo}  focus ${G.feverN}x`)}</div>` : ""}<div class="row"></div>`;
    const g = card.querySelector(".wk-g");
    for (let i = 0; i < 9; i++) { const b = document.createElement("button"); b.type = "button"; b.className = "wk-h"; b.append(document.createElement("span")); b.onpointerdown = e => { e.preventDefault(); hit(i); }; b.onclick = e => { if (e.detail === 0) hit(i); }; g.append(b); }
    const row = card.querySelector(".row");
    if (G.over) { const a = document.createElement("button"); a.type = "button"; a.textContent = L("다시", "Again"); a.onclick = () => start(); row.append(a); }
    const x = document.createElement("button"); x.type = "button"; x.id = "c-close"; x.textContent = L("닫기", "Close"); x.onclick = () => { stop(); K.closeCard(); }; row.append(x);
    paint(); card.hidden = false;
  }
  K.onFrame(() => { if (G && !G.over && raf) { const c = document.getElementById("card"); if (!c || c.hidden || !c.querySelector(".wk-g")) stop(); } });
  K.onBuilt(() => {
    if (K.fun) K.fun.add({ id: "whack", icon: "🔕", t: ["알림 두더지", "Alert whack"], d: ["튀어나오는 시험 기간 알림을 30초 동안 끄기", "Mute popping exam-season alerts for 30 seconds"], cat: "mini", fn: () => start(), badge: () => st.day === new Date().toDateString() ? "" : L("오늘 XP", "XP today") });
  });
  K.whack = { start, hit, tick, stop, end, get game() { return G; }, get state() { return st; } };
})();
