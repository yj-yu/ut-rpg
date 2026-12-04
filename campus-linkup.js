/* campus-linkup.js: 동아리 깃발 길 잇기(플로 퍼즐). 같은 색 깃발 두 개를 산책길로 잇고 운동장 모든 칸을 길로 채운다. 길은 겹칠 수 없다.
   판은 격자 전체를 한 번에 지나는 길(백바이트로 섞음)을 3칸 이상 토막으로 잘라 만들어 언제나 풀린다. 5x5, 6x6, 7x7.
   손가락이나 마우스로 깃발에서 끌어 길을 그린다. 다른 길을 가로지르면 그 길이 끊긴다. 힌트 2번(한 색의 길을 보여 줌).
   하루 첫 완성 XP 40(7x7 +30), 7x7 하루 첫 완성 코인 1. 저장 "<학교id>.linkup" {w, hard, day, coin} .
   API: K.linkup {start({lv, seed}), down(i), enter(i), up(), hint(), solve(), done(), game, state} . 이벤트 K.emit("linkup", {lv}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".linkup";
  const COL = ["#e8505b", "#3b82f6", "#22b35e", "#f2b705", "#a855f7", "#f97316", "#14b8a6", "#ec4899", "#8b5a2b", "#64748b"];
  let st = { w: 0, hard: 0, day: "", coin: "" }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let G = null, css = false;
  function rng(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function make(N, r) {
    let p = []; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) p.push(y * N + (y % 2 ? N - 1 - x : x));
    const nb = i => { const x = i % N, y = (i / N) | 0, o = []; if (x > 0) o.push(i - 1); if (x < N - 1) o.push(i + 1); if (y > 0) o.push(i - N); if (y < N - 1) o.push(i + N); return o; };
    for (let t = 0; t < N * N * 30; t++) { // 백바이트: 끝점 옆 칸으로 이어 붙이고 사이를 뒤집는다
      if (r() < .5) p.reverse();
      const e = p[0], c = nb(e).filter(n => n !== p[1]), n = c[Math.floor(r() * c.length)], k = p.indexOf(n);
      p = p.slice(0, k).reverse().concat(p.slice(k));
    }
    const segs = []; let i = 0; const tot = N * N, want = N + (N >= 7 ? 1 : 0);
    while (i < tot) { const left = tot - i, rest = want - segs.length - 1; let len = rest <= 0 ? left : Math.max(3, Math.min(left - 3 * rest, Math.round(left / (rest + 1) + (r() - .5) * 4))); if (left - len > 0 && left - len < 3) len = left; segs.push(p.slice(i, i + len)); i += len; }
    return segs;
  }
  function start(o) {
    o = o || {}; const lv = o.lv == null ? (K.funlv ? K.funlv.get("linkup", G ? G.lv : 0) : G ? G.lv : 0) : o.lv, N = 5 + lv, r = rng(o.seed == null ? (Date.now() & 0xffffff) : o.seed);
    const sol = make(N, r);
    G = { lv, N, sol, ends: sol.map(s => [s[0], s[s.length - 1]]), path: sol.map(() => []), cur: -1, over: false, hints: 2, t0: Date.now() };
    draw(); return G;
  }
  const endOf = i => G.ends.findIndex(e => e[0] === i || e[1] === i);
  const owner = i => G.path.findIndex(p => p.includes(i));
  const adj = (a, b) => { const N = G.N; return Math.abs(a - b) === N || (Math.abs(a - b) === 1 && ((a / N) | 0) === ((b / N) | 0)); };
  const full = c => { const p = G.path[c], e = G.ends[c]; return p.length >= 2 && e.includes(p[0]) && e.includes(p[p.length - 1]) && p[0] !== p[p.length - 1]; };
  function down(i) {
    if (!G || G.over) return false; const e = endOf(i), w = owner(i);
    if (e >= 0) { G.path[e] = [i]; G.cur = e; }
    else if (w >= 0) { const p = G.path[w]; G.path[w] = p.slice(0, p.indexOf(i) + 1); G.cur = w; }
    else return false;
    paint(); return true;
  }
  function enter(i) {
    if (!G || G.over || G.cur < 0) return false; const c = G.cur, p = G.path[c], last = p[p.length - 1];
    if (i === last) return false; const j = p.indexOf(i);
    if (j >= 0) { G.path[c] = p.slice(0, j + 1); paint(); return true; }
    if (!adj(last, i) || full(c)) return false;
    const e = endOf(i); if (e >= 0 && e !== c) return false;
    const w = owner(i); if (w >= 0 && w !== c) { const q = G.path[w]; G.path[w] = q.slice(0, q.indexOf(i)); }
    p.push(i); K.audio?.blip?.(520 + c * 40, .01); paint(); return true;
  }
  function up() { if (!G) return; G.cur = -1; check(); }
  function done() { return G ? G.path.filter((_, c) => full(c)).length : 0; }
  function check() {
    if (!G || G.over) return; const cov = new Set(G.path.flat()).size;
    if (done() === G.ends.length && cov === G.N * G.N) win(); else paint();
  }
  function hint() {
    if (!G || G.over || G.hints <= 0) return false; const c = G.ends.findIndex((_, k) => !full(k) || G.path[k].join() !== G.sol[k].join() && G.path[k].slice().reverse().join() !== G.sol[k].join()); if (c < 0) return false;
    G.hints--; G.sol[c].forEach(i => { const w = owner(i); if (w >= 0 && w !== c) { const q = G.path[w]; G.path[w] = q.slice(0, q.indexOf(i)); } }); G.path[c] = G.sol[c].slice(); check(); return true;
  }
  function solve() { if (!G || G.over) return; G.path = G.sol.map(s => s.slice()); check(); }
  function win() {
    G.over = true; const td = new Date().toDateString(), s = Math.round((Date.now() - G.t0) / 1000); st.w++; if (G.lv === 2) st.hard++;
    let msg = L(`🎌 깃발 길 완성! ${s}초`, `🎌 All flags linked! ${s}s`);
    if (st.day !== td) { st.day = td; const xp = 40 + (G.lv === 2 ? 30 : 0); K.rpg.addXP(xp, L("깃발 길 잇기", "Flag paths")); msg += ` +${xp} XP`; }
    if (G.lv === 2 && st.coin !== td && K.gacha) { st.coin = td; K.gacha.give(1); msg += L(", 코인 1", ", 1 coin"); }
    save(); K.toast(msg, true); K.audio?.tune?.([[523, 0, .08], [659, 90, .08], [784, 180, .16]]); K.emit("linkup", { lv: G.lv }); paint();
  }
  function paint() {
    const card = document.getElementById("card"); if (!card || !G) return; const N = G.N;
    const own = Array(N * N).fill(-1); G.path.forEach((p, c) => p.forEach(i => own[i] = c));
    card.querySelectorAll(".lk-c").forEach((b, i) => {
      const e = endOf(i), w = own[i], c = e >= 0 ? e : w; b.style.setProperty("--k", c >= 0 ? COL[c % COL.length] : "transparent");
      b.className = "lk-c" + (e >= 0 ? " end" : "") + (w >= 0 ? " on" : "") + (c >= 0 && full(c) ? " ok" : "");
      const p = w >= 0 ? G.path[w] : null, k = p ? p.indexOf(i) : -1, ln = [];
      if (p) [p[k - 1], p[k + 1]].forEach(j => { if (j == null) return; ln.push(j === i - 1 ? "l" : j === i + 1 ? "r" : j === i - N ? "u" : "d"); });
      b.dataset.l = ln.join("");
    });
    const cov = new Set(G.path.flat()).size, s = card.querySelector(".lk-s");
    if (s) s.textContent = G.over ? L("다 이었다! 🎉", "All linked! 🎉") : L(`이은 깃발 ${done()}/${G.ends.length}  채운 칸 ${Math.round(cov / N / N * 100)}%`, `Linked ${done()}/${G.ends.length}  filled ${Math.round(cov / N / N * 100)}%`);
    const h = card.querySelector(".lk-h"); if (h) { h.textContent = L(`💡 힌트 ${G.hints}`, `💡 Hint ${G.hints}`); h.disabled = G.hints <= 0 || G.over; }
  }
  function draw() {
    const card = document.getElementById("card"); if (!card || !G) return; const N = G.N;
    if (!css) { css = true; const s = document.createElement("style"); s.textContent = ".lk-g{display:grid;gap:0;margin:6px auto;width:min(300px,82vw);background:#2c3a2f;border-radius:8px;padding:4px;touch-action:none;user-select:none}.lk-c{position:relative;aspect-ratio:1;border:1px solid rgba(255,255,255,.08)}.lk-c.on{background:color-mix(in srgb,var(--k) 28%,transparent)}.lk-c.end::after{content:'';position:absolute;inset:16%;border-radius:50%;background:var(--k);box-shadow:0 0 0 2px rgba(255,255,255,.5)}.lk-c.ok.end::after{box-shadow:0 0 0 3px #fff}.lk-c i{position:absolute;background:var(--k);display:none}.lk-c i.l{left:0;right:35%;top:35%;bottom:35%}.lk-c i.r{left:35%;right:0;top:35%;bottom:35%}.lk-c i.u{top:0;bottom:35%;left:35%;right:35%}.lk-c i.d{top:35%;bottom:0;left:35%;right:35%}.lk-c[data-l*=l] i.l,.lk-c[data-l*=r] i.r,.lk-c[data-l*=u] i.u,.lk-c[data-l*=d] i.d{display:block}.lk-c.end::after{z-index:1}.lk-s{text-align:center;font-size:13px;min-height:18px}.lk-lv{display:flex;gap:4px;justify-content:center}#hud #card .lk-lv button{min-height:30px;padding:2px 10px}#hud #card .lk-lv button.sel{background:#ffd447;color:#222}"; document.head.append(s); }
    card.innerHTML = `<h2>🎌 ${L("깃발 길 잇기", "Flag paths")}</h2><div class="fact"><small>${L("같은 색 동아리 깃발 두 개를 끌어서 길로 잇는다. 길은 겹칠 수 없고, 운동장 모든 칸을 길로 채워야 완성.", "Drag to link each pair of same-colour club flags. Paths can't cross, and every square must be filled.")}</small></div><div class="lk-lv"></div><div class="lk-s"></div><div class="lk-g" style="grid-template-columns:repeat(${N},1fr)"></div><div class="row"></div>`;
    const lvb = card.querySelector(".lk-lv");
    ["5x5", "6x6", "7x7"].forEach((t, k) => { const b = document.createElement("button"); b.type = "button"; b.className = "ghost" + (k === G.lv ? " sel" : ""); b.textContent = t; b.onclick = () => start({ lv: k }); lvb.append(b); });
    const g = card.querySelector(".lk-g");
    for (let i = 0; i < N * N; i++) { const c = document.createElement("div"); c.className = "lk-c"; c.innerHTML = '<i class="l"></i><i class="r"></i><i class="u"></i><i class="d"></i>'; g.append(c); }
    const at = ev => { const r = g.getBoundingClientRect(), x = Math.floor((ev.clientX - r.left - 4) / ((r.width - 8) / N)), y = Math.floor((ev.clientY - r.top - 4) / ((r.height - 8) / N)); return x >= 0 && y >= 0 && x < N && y < N ? y * N + x : -1; };
    g.onpointerdown = ev => { const i = at(ev); if (i >= 0 && down(i)) { try { g.setPointerCapture(ev.pointerId); } catch (e) {} ev.preventDefault(); } };
    g.onpointermove = ev => { if (!G || G.cur < 0) return; const i = at(ev); if (i < 0) return; const p = G.path[G.cur], last = p[p.length - 1]; if (i === last) return;
      if (!adj(last, i) && !p.includes(i)) { const lx = last % N, ly = (last / N) | 0, ix = i % N, iy = (i / N) | 0; let x = lx, y = ly; while (x !== ix || y !== iy) { if (x !== ix) x += Math.sign(ix - x); else y += Math.sign(iy - y); if (!enter(y * N + x)) break; } } else enter(i); };
    g.onpointerup = g.onpointercancel = () => up();
    const row = card.querySelector(".row");
    const h = document.createElement("button"); h.type = "button"; h.className = "ghost lk-h"; h.onclick = hint; row.append(h);
    const n = document.createElement("button"); n.type = "button"; n.textContent = L("새 판", "New board"); n.onclick = () => start({ lv: G.lv }); row.append(n);
    const x = document.createElement("button"); x.type = "button"; x.id = "c-close"; x.textContent = L("닫기", "Close"); x.onclick = () => { G = null; K.closeCard(); }; row.append(x);
    paint(); card.hidden = false;
  }
  K.onBuilt(() => {
    if (K.fun) K.fun.add({ id: "linkup", icon: "🎌", t: ["깃발 길 잇기", "Flag paths"], d: ["같은 색 깃발을 잇고 모든 칸 채우기", "Link same-colour flags and fill every square"], cat: "mini", fn: () => start(), badge: () => st.day === new Date().toDateString() ? "✓" : st.w ? `${st.w}` : "" });
  });
  K.linkup = { start, down, enter, up, hint, solve, done, get game() { return G; }, get state() { return st; } };
})();
