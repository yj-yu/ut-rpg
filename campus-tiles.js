/* campus-tiles.js: 사물함 정리(셋 모으기). 겹겹이 쌓인 물건 패 가운데 위가 비어 있는 패만 누를 수 있다. 누른 패는 아래 칸(일곱 칸)으로 가고, 같은 물건 셋이 모이면 사라진다.
   칸이 가득 차면 끝. 판은 마지막에 놓은 패부터 거꾸로 셋씩 짝이 맞게 만들어서 늘 풀 수 있다(어떤 순서로 집는지는 내 몫). ↶ 되돌리기와 🔀 섞기 한 번씩.
   쉬움 6가지 x 6장, 보통 8가지 x 6장, 어려움 10가지 x 6장. 하루 첫 성공 XP 50(어려움 +20). DOM만 쓴다.
   저장 "<학교id>.tiles" {w, day} . API: K.tiles {start({lv, seed}), pick(i), free(i), undo(), shuffle(), game, state} . 이벤트 K.emit("tiles", {lv}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".tiles", IC = ["🍙", "🥤", "📎", "✏️", "📒", "🎧", "🔑", "🧦", "🍫", "🧴"], TYPES = [6, 8, 10], TRAY = 7, GW = 12, GH = 14;
  let st = { w: 0, day: "" }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let G = null, css = false;
  function rng(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  const over = (a, b) => Math.abs(a.x - b.x) < 2 && Math.abs(a.y - b.y) < 2;
  function start(o = {}) {
    const lv = o.lv == null ? (K.funlv ? K.funlv.get("tiles", G ? G.lv : 1) : G ? G.lv : 1) : o.lv, r = rng(o.seed == null ? (Date.now() & 0xffffff) : o.seed), nt = TYPES[lv], n = nt * 6, tiles = [];
    for (let i = 0; i < n; i++) { const t = { x: Math.floor(r() * (GW - 1)), y: Math.floor(r() * (GH - 1)), z: 0, k: -1, gone: false }; for (const u of tiles) if (over(t, u)) t.z = Math.max(t.z, u.z + 1); tiles.push(t); }
    const order = []; for (let k = 0; k < nt; k++) order.push(k, k); for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    for (let i = 0; i < n; i++) tiles[n - 1 - i].k = order[Math.floor(i / 3)];
    G = { lv, tiles, tray: [], hist: [], undo: 1, shuf: 1, over: false, won: false }; draw(); return G;
  }
  function free(i) { const t = G.tiles[i]; if (t.gone) return false; for (let j = 0; j < G.tiles.length; j++) { const u = G.tiles[j]; if (j !== i && !u.gone && u.z > t.z && over(t, u)) return false; } return true; }
  function pick(i) {
    if (!G || G.over || !free(i)) return false; const t = G.tiles[i]; t.gone = true; G.hist.push(i);
    let at = G.tray.length; for (let k = G.tray.length - 1; k >= 0; k--) if (G.tray[k] === t.k) { at = k + 1; break; } G.tray.splice(at, 0, t.k); K.audio?.blip?.(520, .012);
    const same = G.tray.filter(k => k === t.k).length; if (same >= 3) { G.tray = G.tray.filter(k => k !== t.k); G.hist = []; K.audio?.blip?.(990, .03); }
    if (G.tiles.every(x => x.gone) && !G.tray.length) win(); else if (G.tray.length >= TRAY) lose(); paint(); return true;
  }
  function undo() { if (!G || G.over || !G.undo || !G.hist.length) return false; const i = G.hist.pop(), t = G.tiles[i]; const k = G.tray.lastIndexOf(t.k); if (k < 0) return false; G.tray.splice(k, 1); t.gone = false; G.undo--; paint(); return true; }
  function shuffle() { if (!G || G.over || !G.shuf) return false; const left = G.tiles.filter(t => !t.gone), ks = left.map(t => t.k).sort(() => Math.random() - .5); left.forEach((t, i) => { t.k = ks[i]; }); G.shuf--; G.hist = []; paint(); return true; }
  function win() { G.over = G.won = true; st.w++; const td = new Date().toDateString(); let msg = L("🗄️ 사물함 정리 끝!", "🗄️ Locker all sorted!"); if (st.day !== td) { st.day = td; const xp = 50 + (G.lv === 2 ? 20 : 0); K.rpg.addXP(xp, L("사물함 정리", "Locker sort")); msg += ` +${xp} XP`; } save(); K.toast(msg, true); K.emit("tiles", { lv: G.lv }); }
  function lose() { G.over = true; K.toast(L("🗄️ 칸이 꽉 찼다. 다시 해 보자", "🗄️ The tray is full. Try again")); }
  function paint() {
    const card = document.getElementById("card"), bd = card && card.querySelector(".tl-b"); if (!bd || !G) return;
    bd.querySelectorAll(".tl-t").forEach(b => { const i = +b.dataset.i, t = G.tiles[i]; b.hidden = t.gone; if (t.gone) return; b.textContent = IC[t.k]; b.classList.toggle("blk", !free(i)); });
    const tr = card.querySelector(".tl-tray"); tr.innerHTML = ""; for (let k = 0; k < TRAY; k++) { const s = document.createElement("span"); s.textContent = G.tray[k] != null ? IC[G.tray[k]] : ""; tr.append(s); }
    card.querySelector(".tl-s").textContent = G.over ? (G.won ? L("다 정리했다!", "All sorted!") : L("칸이 꽉 찼다", "Tray full")) : L(`남은 패 ${G.tiles.filter(t => !t.gone).length}`, `${G.tiles.filter(t => !t.gone).length} tiles left`);
    const u = card.querySelector(".tl-u"), sh = card.querySelector(".tl-sh"); if (u) u.disabled = G.over || !G.undo || !G.hist.length; if (sh) sh.disabled = G.over || !G.shuf;
  }
  function draw() {
    const card = document.getElementById("card"); if (!card || !G) return;
    if (!css) { css = true; const s = document.createElement("style"); s.textContent = ".tl-b{position:relative;width:min(300px,80vw);aspect-ratio:13/15;margin:6px auto;border-radius:10px;background:#3b4a5a}#hud #card .tl-t{position:absolute;width:15.4%;height:13.3%;min-height:0;padding:0;border:1px solid #b9ab8a;border-radius:6px;background:#f6efdc;font-size:20px;line-height:1;box-shadow:0 2px 0 #a8946a}#hud #card .tl-t.blk{filter:brightness(.55);pointer-events:none}.tl-tray{display:grid;grid-template-columns:repeat(7,1fr);gap:3px;width:min(300px,80vw);margin:4px auto;padding:4px;border-radius:8px;background:#5a4636}.tl-tray span{aspect-ratio:1;display:flex;align-items:center;justify-content:center;border-radius:5px;background:rgba(255,255,255,.12);font-size:19px}.tl-s{text-align:center;font-size:13px}.tl-lv{display:flex;gap:4px;justify-content:center}#hud #card .tl-lv button{min-height:30px;padding:2px 10px}#hud #card .tl-lv button.sel{background:#ffd447;color:#222}"; document.head.append(s); }
    card.innerHTML = `<h2>🗄️ ${L("사물함 정리", "Locker sort")}</h2><div class="tl-lv"></div><div class="tl-s"></div><div class="tl-b"></div><div class="tl-tray"></div><div class="row"></div>`;
    const lvb = card.querySelector(".tl-lv"); [L("쉬움", "Easy"), L("보통", "Normal"), L("어려움", "Hard")].forEach((t, k) => { const b = document.createElement("button"); b.type = "button"; b.className = "ghost" + (k === G.lv ? " sel" : ""); b.textContent = t; b.onclick = () => start({ lv: k }); lvb.append(b); });
    const bd = card.querySelector(".tl-b"); G.tiles.map((t, i) => [t, i]).sort((a, b) => a[0].z - b[0].z).forEach(([t, i]) => { const b = document.createElement("button"); b.type = "button"; b.className = "tl-t"; b.dataset.i = i; b.style.left = (t.x / 13 * 100 + t.z * .6) + "%"; b.style.top = (t.y / 15 * 100 - t.z * .5) + "%"; b.style.zIndex = 1 + t.z; b.onclick = () => pick(i); bd.append(b); });
    const row = card.querySelector(".row");
    const u = document.createElement("button"); u.type = "button"; u.className = "ghost tl-u"; u.textContent = "↶"; u.title = L("되돌리기(한 번)", "Undo (once)"); u.onclick = undo; row.append(u);
    const sh = document.createElement("button"); sh.type = "button"; sh.className = "ghost tl-sh"; sh.textContent = "🔀"; sh.title = L("섞기(한 번)", "Shuffle (once)"); sh.onclick = shuffle; row.append(sh);
    const nb = document.createElement("button"); nb.type = "button"; nb.textContent = L("새 판", "New board"); nb.onclick = () => start({ lv: G.lv }); row.append(nb);
    const c = document.createElement("button"); c.type = "button"; c.id = "c-close"; c.textContent = L("닫기", "Close"); c.onclick = () => { G = null; K.closeCard(); }; row.append(c);
    paint(); card.hidden = false;
  }
  K.onBuilt(() => {
    if (K.fun) K.fun.add({ id: "tiles", icon: "🗄️", t: ["사물함 정리", "Locker sort"], d: ["겹친 물건 패를 셋씩 모아 치우기", "Clear stacked tiles in sets of three"], cat: "mini", fn: () => start(), badge: () => st.day === new Date().toDateString() ? "✓" : st.w ? `${st.w}` : "" });
  });
  K.tiles = { start, pick, free: i => G ? free(i) : false, undo, shuffle, get game() { return G; }, get state() { return st; } };
})();
