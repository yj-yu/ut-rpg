/* campus-oddcolor.js: 다른 색 의자 찾기. 강의실 의자가 줄지어 있는데 하나만 색이 살짝 다르다. 40초 동안 최대한 많이 찾는다.
   맞힐수록 줄이 늘고(2x2에서 8x8까지) 색 차이가 줄어든다. 틀리면 3초 깎임. 점수 = 찾은 수. 하루 첫 판 XP(최대 60), 25개 이상이면 하루 코인 1.
   색은 HSL로 고르고 다른 하나는 밝기만 바꾼다(차이 = 22에서 점수마다 줄어 최소 4). DOM만 쓴다.
   저장 "<학교id>.oddcolor" {best, day, coin} . API: K.oddcolor {start({seed, manual}), pick(i), tick(s), game, state} . 이벤트 K.emit("oddcolor", {score}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".oddcolor", TIME = 40;
  let st = { best: 0, day: "", coin: "" }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let G = null, css = false, iv = 0;
  function rng(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function board() {
    const sc = G.score, n = Math.min(8, 2 + Math.floor(sc / 3)), d = Math.max(4, 22 - sc * .7), r = G.r;
    const h = Math.floor(r() * 360), s = 40 + Math.floor(r() * 40), l = 38 + Math.floor(r() * 26), up = l < 50 ? 1 : -1;
    G.n = n; G.odd = Math.floor(r() * n * n); G.base = `hsl(${h} ${s}% ${l}%)`; G.diff = `hsl(${h} ${s}% ${l + up * d}%)`;
  }
  function start(o = {}) {
    clearInterval(iv); G = { r: rng(o.seed == null ? (Date.now() & 0xffffff) : o.seed), score: 0, left: TIME, over: false, miss: 0 }; board(); draw();
    if (!o.manual) { let t0 = performance.now(); iv = setInterval(() => { if (!G || !document.querySelector("#card .oc-g")) { clearInterval(iv); return; } const t = performance.now(); tick((t - t0) / 1000); t0 = t; }, 100); }
    return G;
  }
  function tick(s) { if (!G || G.over) return; G.left -= s; if (G.left <= 0) { G.left = 0; end(); } bar(); }
  function pick(i) {
    if (!G || G.over) return false;
    if (i === G.odd) { G.score++; K.audio?.blip?.(600 + Math.min(G.score, 30) * 15, .015); board(); draw(); return true; }
    G.left = Math.max(0, G.left - 3); G.miss++; K.audio?.blip?.(180, .03); const c = document.querySelectorAll("#card .oc-c")[i]; if (c) { c.classList.add("no"); }
    if (G.left <= 0) end(); bar(); return false;
  }
  function end() {
    if (G.over) return; G.over = true; clearInterval(iv); const sc = G.score, td = new Date().toDateString();
    let msg = L(`🪑 다른 색 의자 ${sc}개 찾음`, `🪑 Found ${sc} odd chairs`); if (sc > st.best) { st.best = sc; if (sc) msg += L(" (최고)", " (best)"); }
    if (st.day !== td && sc > 0) { st.day = td; const xp = Math.min(60, 10 + sc * 2); K.rpg.addXP(xp, L("다른 색 의자 찾기", "Odd chair out")); msg += ` +${xp} XP`; }
    if (sc >= 25 && st.coin !== td && K.gacha) { st.coin = td; K.gacha.give(1); msg += L(", 코인 1", ", 1 coin"); }
    save(); K.toast(msg, sc >= 25); K.emit("oddcolor", { score: sc }); draw();
  }
  function bar() {
    const b = document.querySelector("#card .oc-bar i"); if (b && G) b.style.width = (G.left / TIME * 100) + "%";
    const s = document.querySelector("#card .oc-s"); if (s && G) s.textContent = G.over ? L(`끝! ${G.score}개, 최고 ${st.best}개`, `Done! ${G.score}, best ${st.best}`) : L(`찾은 의자 ${G.score}  남은 ${Math.ceil(G.left)}초`, `Found ${G.score}  ${Math.ceil(G.left)}s left`);
  }
  function draw() {
    const card = document.getElementById("card"); if (!card || !G) return;
    if (!css) { css = true; const s = document.createElement("style"); s.textContent = ".oc-g{display:grid;gap:4px;width:min(290px,82vw);aspect-ratio:1;margin:8px auto}#hud #card .oc-c{min-height:0;padding:0;border:0;border-radius:22% 22% 8% 8%;box-shadow:inset 0 -5px 0 rgba(0,0,0,.18)}#hud #card .oc-c.no{outline:3px solid #e2574c}#hud #card .oc-c.hit{outline:3px solid #ffd447}.oc-bar{height:6px;border-radius:3px;background:rgba(255,255,255,.15);overflow:hidden;width:min(290px,82vw);margin:4px auto}.oc-bar i{display:block;height:100%;background:#7fdc9a;transition:width .1s linear}.oc-s{text-align:center;font-size:13px}"; document.head.append(s); }
    let g = card.querySelector(".oc-g");
    if (!g) {
      card.innerHTML = `<h2>🪑 ${L("다른 색 의자 찾기", "Odd chair out")}</h2><div class="fact"><small>${L("의자 하나만 색이 조금 다르다. 40초 동안 최대한 많이 찾기. 틀리면 3초 깎임.", "One chair is a slightly different shade. Find as many as you can in 40s. Misses cost 3s.")}</small></div><div class="oc-s"></div><div class="oc-bar"><i></i></div><div class="oc-g"></div><div class="row"></div>`;
      g = card.querySelector(".oc-g");
      const row = card.querySelector(".row");
      const a = document.createElement("button"); a.type = "button"; a.className = "oc-again"; a.textContent = L("다시", "Again"); a.onclick = () => start(); row.append(a);
      const x = document.createElement("button"); x.type = "button"; x.id = "c-close"; x.textContent = L("닫기", "Close"); x.onclick = () => { clearInterval(iv); G = null; K.closeCard(); }; row.append(x);
    }
    card.querySelector(".oc-again").hidden = !G.over;
    g.style.gridTemplateColumns = `repeat(${G.n},1fr)`; g.innerHTML = "";
    for (let i = 0; i < G.n * G.n; i++) { const b = document.createElement("button"); b.type = "button"; b.className = "oc-c" + (G.over && i === G.odd ? " hit" : ""); b.style.background = i === G.odd ? G.diff : G.base; b.setAttribute("aria-label", L(`의자 ${i + 1}`, `Chair ${i + 1}`)); b.onclick = () => pick(i); g.append(b); }
    bar(); card.hidden = false;
  }
  K.onBuilt(() => {
    if (K.fun) K.fun.add({ id: "oddcolor", icon: "🪑", t: ["다른 색 의자 찾기", "Odd chair out"], d: ["색이 살짝 다른 의자 하나를 빨리", "Spot the chair in a slightly different shade"], cat: "mini", fn: () => start(), badge: () => st.day === new Date().toDateString() ? (st.best ? L(`최고 ${st.best}`, `Best ${st.best}`) : "") : L("오늘 XP", "XP today") });
  });
  K.oddcolor = { start, pick, tick, get game() { return G; }, get state() { return st; } };
})();
