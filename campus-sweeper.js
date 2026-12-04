/* campus-sweeper.js: 비 온 뒤 잔디밭. 9x9 잔디 아래 물웅덩이 10개가 숨어 있다(지뢰찾기). 칸을 누르면 둘레 8칸의 웅덩이 수가 나온다. 웅덩이를 밟으면 신발이 젖어 끝.
   🚩 깃발 모드(또는 길게 누르기, 오른쪽 클릭)로 웅덩이 자리를 표시. 첫 칸은 언제나 안전. 웅덩이 수는 이슬비 7, 소나기 10, 장대비 15(단계별 최고 시간, 메달은 소나기 기준). 깃발 수가 맞는 숫자 칸을 다시 누르면 둘레를 한꺼번에 연다. 웅덩이 아닌 칸을 다 열면 성공.
   하루 첫 성공 XP 70, 최고 시간 기록. DOM만 쓴다. 저장 "<학교id>.sweeper" {best, day, w, n} . API: K.sweeper {start(), open(i), flag(i), game, state} . 이벤트 K.emit("sweeper", {win, secs}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".sweeper", N = 9, MS = [7, 10, 15];
  let M = 10;
  let st = { best: 0, day: "", w: 0, n: 0, bestBy: {} }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  if (st.best && !st.bestBy[1]) st.bestBy[1] = st.best;
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let G = null, css = false, timer = 0;
  const nb = i => { const x = i % N, y = Math.floor(i / N), o = []; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < N && Y < N) o.push(Y * N + X); } return o; };
  function start(o = {}) { clearInterval(timer); const lv = o.lv == null ? (K.funlv ? K.funlv.get("sweeper", G ? G.lv : 1) : G ? G.lv : 1) : o.lv; M = MS[lv] || 10; G = { lv, chords: 0, mine: null, open: Array(N * N).fill(false), flag: Array(N * N).fill(false), over: false, win: false, t0: 0, mode: 0, boom: -1 }; draw(); return G; }
  function lay(safe) { const no = new Set([safe, ...nb(safe)]), c = [...Array(N * N).keys()].filter(i => !no.has(i)); G.mine = Array(N * N).fill(false); for (let k = 0; k < M; k++) { const j = Math.floor(Math.random() * c.length); G.mine[c.splice(j, 1)[0]] = true; } G.t0 = performance.now(); timer = setInterval(hud, 1000); }
  const count = i => nb(i).filter(j => G.mine[j]).length;
  function open(i) {
    if (!G || G.over || G.flag[i]) return false;
    if (G.open[i]) { const ns = nb(i), c = count(i); if (!c || ns.filter(j => G.flag[j]).length !== c) return false; const todo = ns.filter(j => !G.open[j] && !G.flag[j]); if (!todo.length) return false; G.chords++; for (const j of todo) { if (G.over) break; if (G.open[j]) continue; if (G.mine[j]) { G.boom = j; finish(false); return false; } open(j); } return true; }
    if (!G.mine) lay(i);
    if (G.mine[i]) { G.boom = i; finish(false); return false; }
    const q = [i]; while (q.length) { const c = q.pop(); if (G.open[c]) continue; G.open[c] = true; G.flag[c] = false; if (!count(c)) for (const j of nb(c)) if (!G.open[j] && !G.mine[j]) q.push(j); }
    K.audio?.blip?.(500, .02);
    if (G.open.filter(Boolean).length === N * N - M) finish(true); else paint(); return true;
  }
  function flag(i) { if (!G || G.over || G.open[i]) return false; G.flag[i] = !G.flag[i]; paint(); return G.flag[i]; }
  function finish(win) {
    G.over = true; G.win = win; clearInterval(timer); st.n++; const secs = Math.round((performance.now() - G.t0) / 1000), today = new Date().toDateString();
    if (win) {
      st.w++; let msg = L(`🌱 다 피했다! ${secs}초`, `🌱 Dry shoes! ${secs}s`);
      const pb = st.bestBy[G.lv]; if (!pb || secs < pb) { st.bestBy[G.lv] = secs; msg += L(" (최고)", " (best)"); }
      if (G.lv === 1 && (!st.best || secs < st.best)) st.best = secs;
      if (st.day !== today) { st.day = today; K.rpg.addXP(70, L("비 온 뒤 잔디밭", "Puddle sweeper")); msg += " +70 XP"; }
      K.toast(msg, true);
    } else { K.audio?.blip?.(140, .2); K.toast(L("💦 첨벙! 신발이 젖었다", "💦 Splash! Wet shoes")); }
    save(); K.emit("sweeper", { win, secs, lv: G.lv }); paint();
  }
  function hud() { const s = document.querySelector("#card .sw-s"); if (!s || !G) return; const f = G.flag.filter(Boolean).length, t = G.mine && !G.over ? Math.round((performance.now() - G.t0) / 1000) : 0; s.textContent = G.over ? (G.win ? L("성공! 신발이 뽀송하다", "Cleared! Shoes still dry") : L("웅덩이를 밟았다", "You stepped in a puddle")) : L(`💧 ${M - f}  ⏱ ${t}초  최고 ${st.bestBy[G.lv] ? st.bestBy[G.lv] + "초" : "-"}`, `💧 ${M - f}  ⏱ ${t}s  best ${st.bestBy[G.lv] ? st.bestBy[G.lv] + "s" : "-"}`); }
  const COLS = ["", "#2b6cb0", "#2f855a", "#c53030", "#553c9a", "#975a16", "#2c7a7b", "#1a202c", "#718096"];
  function paint() {
    const cs = document.querySelectorAll("#card .sw-c"); if (!G || cs.length !== N * N) return;
    cs.forEach((b, i) => {
      const o = G.open[i], show = G.over && G.mine && G.mine[i]; b.className = "sw-c" + (o ? " o" : "") + (i === G.boom ? " boom" : "");
      b.textContent = o ? (count(i) || "") : show ? "💧" : G.flag[i] ? "🚩" : ""; b.style.color = o ? COLS[count(i)] : "";
    });
    const m = document.querySelector("#card .sw-m"); if (m) m.textContent = G.mode ? L("🚩 깃발 꽂기", "🚩 Flag mode") : L("👟 밟기", "👟 Step mode");
    hud();
  }
  function draw() {
    const card = document.getElementById("card"); if (!card || !G) return;
    if (!css) { css = true; const s = document.createElement("style"); s.textContent = `.sw-lv{display:flex;gap:4px;justify-content:center;margin-bottom:4px}#hud #card .sw-lv button{min-height:30px;padding:2px 8px;font-size:13px}#hud #card .sw-lv button.sel{background:#ffd447;color:#222}.sw-g{display:grid;grid-template-columns:repeat(${N},1fr);gap:2px;width:min(320px,82vw);margin:6px auto;user-select:none;-webkit-user-select:none}#hud #card .sw-c,.sw-c{min-height:0;aspect-ratio:1;padding:0;border:0;border-radius:4px;background:#5c9a4a;box-shadow:inset 0 -3px 0 #3f7533;font:700 15px/1 sans-serif;color:#fff;-webkit-touch-callout:none}#hud #card .sw-c.o{background:#e8dcc0;box-shadow:none}#hud #card .sw-c.boom{background:#7fb6e6}.sw-s{text-align:center;font-size:13.5px;margin:4px 0}`; document.head.append(s); }
    card.innerHTML = `<h2>🌱 ${L("비 온 뒤 잔디밭", "Puddle sweeper")}</h2><div class="sw-lv"></div><div class="sw-s"></div><div class="sw-g"></div><div class="row"></div>`;
    const lvb = card.querySelector(".sw-lv");
    [[L("이슬비", "Drizzle"), 7], [L("소나기", "Shower"), 10], [L("장대비", "Downpour"), 15]].forEach(([t, m], k) => { const b = document.createElement("button"); b.type = "button"; b.className = "ghost" + (k === G.lv ? " sel" : ""); b.textContent = `${t} 💧${m}`; b.onclick = () => start({ lv: k }); lvb.append(b); });
    const g = card.querySelector(".sw-g");
    for (let i = 0; i < N * N; i++) {
      const b = document.createElement("button"); b.type = "button"; b.className = "sw-c"; let lp = 0, long = false;
      b.onpointerdown = () => { long = false; lp = setTimeout(() => { long = true; flag(i); }, 420); };
      b.onpointerup = b.onpointerleave = () => clearTimeout(lp);
      b.onclick = () => { if (long) return; G.mode ? flag(i) : open(i); };
      b.oncontextmenu = e => { e.preventDefault(); clearTimeout(lp); if (!long) flag(i); long = true; };
      g.append(b);
    }
    const row = card.querySelector(".row");
    const m = document.createElement("button"); m.type = "button"; m.className = "sw-m ghost"; m.onclick = () => { G.mode = 1 - G.mode; paint(); }; row.append(m);
    const a = document.createElement("button"); a.type = "button"; a.textContent = L("새 판", "New"); a.onclick = () => start({ lv: G.lv }); row.append(a);
    const x = document.createElement("button"); x.type = "button"; x.id = "c-close"; x.textContent = L("닫기", "Close"); x.onclick = () => { clearInterval(timer); G = null; K.closeCard(); }; row.append(x);
    paint(); card.hidden = false;
  }
  K.onBuilt(() => {
    if (K.fun) K.fun.add({ id: "sweeper", icon: "🌧️", t: ["비 온 뒤 잔디밭", "Puddle sweeper"], d: ["숨은 물웅덩이를 피해 잔디 열기(지뢰찾기)", "Uncover the lawn without stepping in puddles"], cat: "mini", fn: () => start(), badge: () => st.day === new Date().toDateString() ? "" : L("오늘 XP", "XP today") });
  });
  K.sweeper = { start, open, flag, get game() { return G; }, get state() { return st; } };
})();
