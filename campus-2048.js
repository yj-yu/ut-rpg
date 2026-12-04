/* campus-2048.js: 학점 쌓기. 4x4 판에서 같은 칸 둘을 밀어 합치는 숫자 퍼즐. 칸 이름이 2 출석, 4 과제, 8 퀴즈, 16 발표, 32 중간, 64 기말,
   128 B, 256 A, 512 A+, 1024 장학금, 2048 졸업으로 오른다. 창이 열려 있는 동안 화살표나 WASD(캡처), 휴대폰은 판 위에서 밀기.
   ↩️ 재수강(한 판에 두 번)으로 바로 앞 수를 무른다. 새로 나온 칸은 톡 튀어나온다. 판이 막히거나 그만두면 점수에 따라 하루 한 번 XP(최대 80), A+(512)를 처음 만들면 코인 3개. 놀거리 미니게임 탭. DOM만 쓴다.
   저장 "<학교id>.g2048" {best, top, day} . API: K.g2048 {start(seed), move(dir 0~3: 왼 위 오른 아래), stop(), game, state} . 이벤트 K.emit("g2048", {top}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".g2048";
  const NAME = { 2: ["출석", "Attend"], 4: ["과제", "Homework"], 8: ["퀴즈", "Quiz"], 16: ["발표", "Talk"], 32: ["중간", "Midterm"], 64: ["기말", "Final"], 128: ["B", "B"], 256: ["A", "A"], 512: ["A+", "A+"], 1024: ["장학금", "Scholar"], 2048: ["졸업", "Graduate"] };
  const COL = { 2: "#eee4da", 4: "#ede0c8", 8: "#f2b179", 16: "#f59563", 32: "#f67c5f", 64: "#f65e3b", 128: "#8fc7e8", 256: "#5aa7d8", 512: "#ffd447", 1024: "#c58cf2", 2048: "#4fd08a" };
  let st = { best: 0, top: 0, day: "" }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let G = null, css = false, r = Math.random;
  function rng(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function spawn() { const e = []; G.b.forEach((v, i) => { if (!v) e.push(i); }); if (!e.length) return; const i = e[Math.floor(r() * e.length)]; G.b[i] = r() < .9 ? 2 : 4; G.fresh = i; }
  function start(seed) { r = seed == null ? Math.random : rng(seed); G = { b: new Array(16).fill(0), score: 0, over: false, top: 2, aplus: false, undo: 2, prev: null, fresh: -1 }; spawn(); spawn(); draw(); return G; }
  // dir 0 왼, 1 위, 2 오른, 3 아래. 줄마다 칸 번호를 미는 쪽부터 늘어놓고 합친다.
  function line(dir, k) { const out = []; for (let j = 0; j < 4; j++) { const a = dir === 0 ? [k, j] : dir === 2 ? [k, 3 - j] : dir === 1 ? [j, k] : [3 - j, k]; out.push(a[0] * 4 + a[1]); } return out; }
  function move(dir) {
    if (!G || G.over) return false; let moved = false; const snap = { b: G.b.slice(), score: G.score, top: G.top };
    for (let k = 0; k < 4; k++) {
      const idx = line(dir, k), v = idx.map(i => G.b[i]).filter(x => x), res = [];
      for (let i = 0; i < v.length; i++) { if (v[i] === v[i + 1]) { const n = v[i] * 2; res.push(n); G.score += n; if (n > G.top) G.top = n; i++; } else res.push(v[i]); }
      while (res.length < 4) res.push(0);
      idx.forEach((i, j) => { if (G.b[i] !== res[j]) moved = true; G.b[i] = res[j]; });
    }
    if (!moved) return false;
    G.prev = snap; spawn(); K.audio?.blip?.(440 + Math.log2(G.top) * 30, .03);
    if (G.top >= 512 && !G.aplus) { G.aplus = true; if (!st.top || st.top < 512) { K.gacha?.give(3); K.toast(L("🎓 A+ 완성! 코인 3개", "🎓 You made an A+! +3 coins"), true); } }
    if (!canMove()) end();
    draw(); return true;
  }
  function undo() { if (!G || G.over || !G.prev || G.undo <= 0) return false; G.b = G.prev.b; G.score = G.prev.score; G.top = G.prev.top; G.prev = null; G.undo--; G.fresh = -1; K.audio?.blip?.(330, .05); draw(); return true; }
  function canMove() { for (let i = 0; i < 16; i++) { if (!G.b[i]) return true; if (i % 4 < 3 && G.b[i] === G.b[i + 1]) return true; if (i < 12 && G.b[i] === G.b[i + 4]) return true; } return false; }
  function end() {
    if (!G || G.over) return; G.over = true; const today = new Date().toDateString();
    if (G.score > st.best) st.best = G.score; if (G.top > st.top) st.top = G.top;
    let msg = L(`📚 학기 끝! 점수 ${G.score}, 최고 칸 ${L(...NAME[G.top])}`, `📚 Semester over! Score ${G.score}, top tile ${L(...NAME[G.top])}`);
    if (st.day !== today && G.score >= 100) { st.day = today; const xp = Math.min(80, Math.floor(G.score / 40)); K.rpg.addXP(xp, L("학점 쌓기", "Grade stack")); msg += ` +${xp} XP`; }
    save(); K.toast(msg, G.top >= 256); K.emit("g2048", { top: G.top });
  }
  function stop() { if (G && !G.over && G.score) end(); G = null; K.closeCard(); }
  function draw() {
    const card = document.getElementById("card"); if (!card || !G) return;
    if (!css) { css = true; const s = document.createElement("style"); s.textContent = ".g2-new{animation:g2n .18s ease-out}@keyframes g2n{from{transform:scale(.4);opacity:.3}}.g2-b{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;width:min(300px,78vw);margin:8px auto;padding:6px;border-radius:12px;background:#3a4a5c;touch-action:none}.g2-c{aspect-ratio:1;border-radius:8px;background:rgba(255,255,255,.1);display:flex;flex-direction:column;align-items:center;justify-content:center;color:#2b2b2b;font-weight:800;line-height:1.05}.g2-c b{font-size:clamp(13px,4vw,18px)}.g2-c small{font-size:10px;opacity:.7}.g2-st{text-align:center;font-size:13px;opacity:.85}"; document.head.append(s); }
    card.innerHTML = `<h2>📚 ${L("학점 쌓기", "Grade stack")}</h2><div class="g2-st">${L(`점수 ${G.score}, 최고 ${st.best}. 같은 칸을 밀어 합쳐 A+까지`, `Score ${G.score}, best ${st.best}. Slide matching tiles together up to A+`)}${G.over ? L(" (끝)", " (over)") : ""}</div><div class="g2-b"></div><div class="row"></div>`;
    const bd = card.querySelector(".g2-b");
    G.b.forEach((v, i) => { const c = document.createElement("div"); c.className = "g2-c" + (i === G.fresh && v ? " g2-new" : ""); if (v) { c.style.background = COL[v] || "#4fd08a"; const n = NAME[v] || [String(v), String(v)]; c.innerHTML = `<b></b><small>${v}</small>`; c.firstChild.textContent = L(n[0], n[1]); } bd.append(c); });
    let sx = 0, sy = 0; bd.addEventListener("pointerdown", e => { sx = e.clientX; sy = e.clientY; });
    bd.addEventListener("pointerup", e => { const dx = e.clientX - sx, dy = e.clientY - sy; if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return; move(Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 0 : 2) : (dy < 0 ? 1 : 3)); });
    const row = card.querySelector(".row");
    if (!G.over) { const u = document.createElement("button"); u.type = "button"; u.className = "ghost g2-u"; u.disabled = !G.prev || G.undo <= 0; u.textContent = L(`↩️ 재수강 ${G.undo}`, `↩️ Retake ${G.undo}`); u.onclick = undo; row.append(u); }
    const again = document.createElement("button"); again.type = "button"; again.textContent = L("새 학기", "New semester"); again.onclick = () => { if (G && !G.over && G.score) end(); start(); }; row.append(again);
    const c = document.createElement("button"); c.type = "button"; c.id = "c-close"; c.textContent = L("닫기", "Close"); c.onclick = stop; row.append(c);
    card.hidden = false;
  }
  const DIR = { ArrowLeft: 0, KeyA: 0, ArrowUp: 1, KeyW: 1, ArrowRight: 2, KeyD: 2, ArrowDown: 3, KeyS: 3 };
  addEventListener("keydown", e => {
    if (!G) return; const card = document.getElementById("card"); if (!card || card.hidden || !card.querySelector(".g2-b")) { G = null; return; }
    if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); stop(); return; }
    const d = DIR[e.code]; if (d == null) return; e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) move(d);
  }, true);
  addEventListener("keyup", e => { if (G && DIR[e.code] != null) e.stopImmediatePropagation(); }, true);
  K.onBuilt(() => {
    if (K.fun) K.fun.add({ id: "g2048", icon: "📚", t: ["학점 쌓기", "Grade stack"], d: ["출석부터 A+까지 같은 칸 합치기", "Merge from attendance up to A+"], cat: "mini", fn: () => start(), badge: () => st.top >= 512 ? "A+" : "" });
  });
  K.g2048 = { start, move, undo, stop, end, get game() { return G; }, get state() { return st; } };
})();
