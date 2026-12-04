/* campus-simon.js: 종탑 멜로디 따라 하기(사이먼). 네 개 종(도, 미, 솔, 높은 도)이 순서대로 울리면 그대로 따라 누른다. 맞히면 한 음씩 길어진다.
   틀리면 끝, 기록은 따라 한 길이. 하루 첫 판(5음 이상) XP, 12음 이상이면 하루 코인 1. 키보드 1, 2, 3, 4도 된다.
   저장 "<학교id>.simon" {best, plays, day, coin} . API: K.simon {start({seed, fast}), press(k), game, state} . 이벤트 K.emit("simon", {n}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".simon";
  const PAD = [["#e8505b", 523], ["#3b82f6", 659], ["#22b35e", 784], ["#f2b705", 1047]];
  let st = { best: 0, plays: 0, day: "", coin: "" }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let G = null, css = false, tms = [];
  const clear = () => { tms.forEach(clearTimeout); tms = []; };
  function rng(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function start(o) {
    o = o || {}; clear(); const r = rng(o.seed == null ? (Date.now() & 0xffffff) : o.seed);
    G = { r, seq: [], at: 0, phase: "show", over: false, n: 0, fast: !!o.fast, lit: -1 };
    draw(); next(); return G;
  }
  function flash(k, ms) { if (!G) return; G.lit = k; K.audio?.blip?.(PAD[k][1], ms / 1000 * .9, "triangle", .12); paint(); if (!G.fast) tms.push(setTimeout(() => { if (G) { G.lit = -1; paint(); } }, ms * .8)); else G.lit = -1; }
  function next() {
    G.seq.push(Math.floor(G.r() * 4)); G.at = 0; G.phase = "show"; paint();
    if (G.fast) { G.phase = "input"; paint(); return; }
    const gap = Math.max(260, 620 - G.seq.length * 25);
    G.seq.forEach((k, j) => tms.push(setTimeout(() => flash(k, gap * .8), 500 + j * gap)));
    tms.push(setTimeout(() => { if (G && !G.over) { G.phase = "input"; paint(); } }, 500 + G.seq.length * gap));
  }
  function press(k) {
    if (!G || G.over || G.phase !== "input") return false;
    if (G.seq[G.at] !== k) { end(); return false; }
    flash(k, 220); G.at++;
    if (G.at === G.seq.length) { G.n = G.seq.length; G.phase = "show"; paint(); if (G.fast) next(); else tms.push(setTimeout(() => { if (G && !G.over) next(); }, 700)); }
    return true;
  }
  function end() {
    G.over = true; clear(); K.audio?.blip?.(160, .3, "sawtooth", .1); st.plays++; const td = new Date().toDateString(), n = G.n;
    let msg = L(`🎼 ${n}음까지 따라 했다`, `🎼 You followed ${n} notes`);
    if (n > st.best) { st.best = n; msg += L(" (최고 기록!)", " (new best!)"); }
    if (n >= 5 && st.day !== td) { st.day = td; const xp = Math.min(60, 20 + n * 3); K.rpg.addXP(xp, L("종탑 멜로디", "Bell tower melody")); msg += ` +${xp} XP`; }
    if (n >= 12 && st.coin !== td && K.gacha) { st.coin = td; K.gacha.give(1); msg += L(", 코인 1", ", 1 coin"); }
    save(); K.toast(msg, n >= 5); K.emit("simon", { n }); paint();
  }
  function paint() {
    const card = document.getElementById("card"); if (!card || !G) return;
    card.querySelectorAll(".sm-p").forEach((b, k) => { b.classList.toggle("lit", G.lit === k); b.disabled = G.over || G.phase !== "input"; });
    const s = card.querySelector(".sm-s"); if (s) s.textContent = G.over ? L(`끝! ${G.n}음  최고 ${st.best}음`, `Over! ${G.n} notes  best ${st.best}`) : G.phase === "show" ? L(`잘 들어 봐요, ${G.seq.length}음`, `Listen, ${G.seq.length} notes`) : L(`따라 하기 ${G.at}/${G.seq.length}`, `Your turn ${G.at}/${G.seq.length}`);
  }
  function draw() {
    const card = document.getElementById("card"); if (!card || !G) return;
    if (!css) { css = true; const s = document.createElement("style"); s.textContent = ".sm-g{display:grid;grid-template-columns:1fr 1fr;gap:10px;width:min(260px,74vw);margin:10px auto}#hud #card .sm-p{aspect-ratio:1;min-height:0;border:0;border-radius:18px;background:var(--k);opacity:.45;font-size:30px;box-shadow:inset 0 -6px 0 rgba(0,0,0,.25);transition:opacity .08s,transform .08s}#hud #card .sm-p.lit{opacity:1;transform:scale(1.05);box-shadow:0 0 22px var(--k)}#hud #card .sm-p:disabled{cursor:default}.sm-s{text-align:center;font-size:14px;min-height:20px}"; document.head.append(s); }
    card.innerHTML = `<h2>🎼 ${L("종탑 멜로디 따라 하기", "Bell tower melody")}</h2><div class="fact"><small>${L("종이 울린 순서대로 똑같이 누르자. 맞힐 때마다 한 음씩 길어진다. 키보드 1, 2, 3, 4도 된다.", "Press the bells in the order they ring. Each round adds a note. Keys 1 to 4 work too.")}</small></div><div class="sm-s"></div><div class="sm-g"></div><div class="row"></div>`;
    const g = card.querySelector(".sm-g");
    PAD.forEach(([c], k) => { const b = document.createElement("button"); b.type = "button"; b.className = "sm-p"; b.style.setProperty("--k", c); b.textContent = "🔔"; b.setAttribute("aria-label", L(`${k + 1}번 종`, `Bell ${k + 1}`)); b.onpointerdown = ev => { ev.preventDefault(); press(k); }; g.append(b); });
    const row = card.querySelector(".row");
    const n = document.createElement("button"); n.type = "button"; n.textContent = L("새 판", "New game"); n.onclick = () => start(); row.append(n);
    const x = document.createElement("button"); x.type = "button"; x.id = "c-close"; x.textContent = L("닫기", "Close"); x.onclick = () => { clear(); G = null; K.closeCard(); }; row.append(x);
    paint(); card.hidden = false;
  }
  addEventListener("keydown", ev => { if (!G || G.over || ev.repeat) return; const card = document.getElementById("card"); if (!card || card.hidden || !card.querySelector(".sm-g")) return; const k = "1234".indexOf(ev.key); if (k >= 0) { press(k); ev.preventDefault(); } });
  K.onBuilt(() => {
    if (K.fun) K.fun.add({ id: "simon", icon: "🎼", t: ["종탑 멜로디 따라 하기", "Bell tower melody"], d: ["울린 순서대로 종 누르기", "Repeat the bell sequence"], cat: "mini", fn: () => start(), badge: () => st.day === new Date().toDateString() ? "✓" : st.best ? L(`최고 ${st.best}`, `Best ${st.best}`) : "" });
  });
  K.simon = { start, press, get game() { return G; }, get state() { return st; } };
})();
