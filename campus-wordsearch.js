/* campus-wordsearch.js: 건물 이름 낱말 찾기. 9x9 글자판에 우리 캠퍼스 건물 이름 여섯 개가 가로, 세로, 대각선(오른쪽 아래)으로 숨어 있다.
   첫 글자 칸과 끝 글자 칸을 차례로 누르면 그 사이 줄을 확인한다. 다 찾으면 걸린 시간, 하루 첫 완성 XP 50. 한국어판은 한글 이름, 영어판은 영어 이름 글자.
   이름은 K.buildings(캠퍼스 안, 이름 있는 것)에서 학교 이름 앞머리를 빼고 고른다. DOM만 쓴다. 저장 "<학교id>.wordsearch" {best, day, n} .
   API: K.wordsearch {start(seed), pick(i), words, game, state} . 이벤트 K.emit("wordsearch", {secs}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".wordsearch", N = 9, NW = 6;
  let st = { best: 0, day: "", n: 0 }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let G = null, css = false, r = Math.random;
  const en = () => I18N.lang === "en" || /[?&]lang=en/.test(location.search);
  function rng(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function words() {
    const out = new Set();
    for (const B of K.buildings || []) {
      if (!B.b.in || !B.b.n) continue;
      if (en()) { const w = String(B.b.en || "").split(/\s+/).map(x => x.replace(/[^A-Za-z]/g, "").toUpperCase()).filter(x => x.length >= 4 && x.length <= N && !/^(UNIVERSITY|BUILDING|BLDG|HALL|CENTER|CENTRE|COLLEGE)$/.test(x)); w.forEach(x => out.add(x)); }
      else { const parts = B.b.n.split(/\s+/).filter(p => !/대학교$/.test(p)), w = parts.join(""); if (/^[가-힣]{2,7}$/.test(w)) out.add(w); }
    }
    return [...out];
  }
  const DIRS = [[1, 0], [0, 1], [1, 1]];
  function start(seed) {
    r = seed == null ? Math.random : rng(seed); const pool = words(); if (pool.length < 3) { K.toast(L("📝 이름 있는 건물이 모자라다", "📝 Not enough named buildings")); return null; }
    for (let tries = 0; tries < 30; tries++) {
      const g = Array(N * N).fill(""), placed = [], cand = pool.slice().sort(() => r() - .5);
      for (const w of cand) {
        if (placed.length >= NW) break; const ch = [...w];
        for (let k = 0; k < 60; k++) {
          const [dx, dy] = DIRS[Math.floor(r() * 3)], x0 = Math.floor(r() * (N - (dx ? ch.length - 1 : 0))), y0 = Math.floor(r() * (N - (dy ? ch.length - 1 : 0)));
          const cells = ch.map((_, i) => (y0 + dy * i) * N + x0 + dx * i); if (cells.some((c, i) => g[c] && g[c] !== ch[i])) continue;
          cells.forEach((c, i) => g[c] = ch[i]); placed.push({ w, cells, found: false }); break;
        }
      }
      if (placed.length < Math.min(NW, pool.length, 4)) continue;
      const fill = en() ? "ABCDEFGHIJKLMNOPRSTUVWY" : [...new Set(pool.join(""))].concat([..."가나다라마바사아자차카타파하관학생문공원동"]).join("");
      const F = [...fill]; for (let i = 0; i < N * N; i++) if (!g[i]) g[i] = F[Math.floor(r() * F.length)];
      G = { g, words: placed, sel: -1, t0: performance.now(), over: false, found: new Set() }; draw(); return G;
    }
    return null;
  }
  function pick(i) {
    if (!G || G.over) return 0;
    if (G.sel < 0) { G.sel = i; paint(); return 0; }
    const a = G.sel; G.sel = -1; if (a === i) { paint(); return 0; }
    const hit = G.words.find(w => !w.found && ((w.cells[0] === a && w.cells[w.cells.length - 1] === i) || (w.cells[0] === i && w.cells[w.cells.length - 1] === a)));
    if (hit) { hit.found = true; hit.cells.forEach(c => G.found.add(c)); K.audio?.blip?.(880, .04); if (G.words.every(w => w.found)) finish(); paint(); return 1; }
    K.audio?.blip?.(220, .05); paint(); return -1;
  }
  function finish() {
    G.over = true; st.n++; const secs = Math.round((performance.now() - G.t0) / 1000), today = new Date().toDateString();
    let msg = L(`📝 다 찾았다! ${secs}초`, `📝 Found them all! ${secs}s`);
    if (!st.best || secs < st.best) { st.best = secs; msg += L(" (최고)", " (best)"); }
    if (st.day !== today) { st.day = today; K.rpg.addXP(50, L("낱말 찾기", "Word search")); msg += " +50 XP"; }
    save(); K.toast(msg, true); K.emit("wordsearch", { secs });
  }
  function paint() {
    const cs = document.querySelectorAll("#card .ws-c"); if (!G || cs.length !== N * N) return;
    cs.forEach((b, i) => { b.classList.toggle("f", G.found.has(i)); b.classList.toggle("s", G.sel === i); });
    const l = document.querySelector("#card .ws-l"); if (l) { l.innerHTML = ""; G.words.forEach(w => { const s = document.createElement("span"); s.textContent = w.w; if (w.found) s.className = "ok"; l.append(s); }); }
  }
  function draw() {
    const card = document.getElementById("card"); if (!card || !G) return;
    if (!css) { css = true; const s = document.createElement("style"); s.textContent = `.ws-g{display:grid;grid-template-columns:repeat(${N},1fr);gap:2px;width:min(320px,84vw);margin:6px auto}#hud #card .ws-c,.ws-c{min-height:0;aspect-ratio:1;padding:0;border:0;border-radius:5px;background:#26343f;color:#eef3f7;font:600 15px/1 sans-serif;box-shadow:none}#hud #card .ws-c.f{background:#2f7d57}#hud #card .ws-c.s{background:#ffd447;color:#1a1a1a}.ws-l{display:flex;flex-wrap:wrap;gap:5px;justify-content:center;margin:4px 0}.ws-l span{padding:2px 8px;border-radius:999px;background:rgba(255,255,255,.1);font-size:12.5px}.ws-l span.ok{text-decoration:line-through;opacity:.55}`; document.head.append(s); }
    card.innerHTML = `<h2>📝 ${L("건물 이름 낱말 찾기", "Building word search")}</h2><div class="fact"><small>${L("첫 글자와 끝 글자를 차례로 누르자. 가로, 세로, 대각선", "Tap the first letter, then the last. Across, down or diagonal")}</small></div><div class="ws-l"></div><div class="ws-g"></div><div class="row"></div>`;
    const g = card.querySelector(".ws-g"); G.g.forEach((ch, i) => { const b = document.createElement("button"); b.type = "button"; b.className = "ws-c"; b.textContent = ch; b.onclick = () => pick(i); g.append(b); });
    const row = card.querySelector(".row");
    const a = document.createElement("button"); a.type = "button"; a.className = "ghost"; a.textContent = L("새 판", "New"); a.onclick = () => start(); row.append(a);
    const x = document.createElement("button"); x.type = "button"; x.id = "c-close"; x.textContent = L("닫기", "Close"); x.onclick = () => { G = null; K.closeCard(); }; row.append(x);
    paint(); card.hidden = false;
  }
  K.onBuilt(() => {
    if (K.fun) K.fun.add({ id: "wordsearch", icon: "📝", t: ["건물 이름 낱말 찾기", "Building word search"], d: ["글자판에 숨은 우리 학교 건물 이름 찾기", "Find your campus building names in a letter grid"], cat: "mini", ok: () => words().length >= 4, fn: () => start(), badge: () => st.day === new Date().toDateString() ? "" : L("오늘 XP", "XP today") });
  });
  K.wordsearch = { start, pick, words, get game() { return G; }, get state() { return st; } };
})();
