/* campus-balloonwar.js: 축제 물풍선 대전(배틀십). 7x7 운동장에 서로 몰래 축제 천막(4칸, 3칸, 2칸, 2칸)을 세우고, 번갈아 칸을 골라 물풍선을 던진다.
   맞으면 💦, 빗나가면 ○, 천막 칸을 모두 적시면 그 천막은 철수. 상대 천막을 먼저 다 적시는 쪽이 이긴다. 맞히면 한 번 더 던지지 않는다(번갈아).
   내 천막은 무작위로 세워 아래 작은 판에 보인다(🔄로 다시 세우기, 첫 풍선 전까지). 선배: 쉬움은 아무 데나, 보통은 맞힌 칸 둘레를 노림, 어려움은 체크무늬로 찾고 맞으면 줄을 따라감.
   하루 첫 승 XP 40(어려움 +30), 어려움 하루 첫 승 코인 1. DOM만 쓴다. 저장 "<학교id>.balloonwar" {w, l, day, coin, hard} .
   API: K.balloonwar {start({lv, seed, fast}), shoot(i), reroll(), game, state} . 이벤트 K.emit("balloonwar", {win, shots}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".balloonwar", N = 7, SHIPS = [4, 3, 2, 2];
  let st = { w: 0, l: 0, day: "", coin: "", hard: 0 }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let G = null, css = false, tm = 0;
  function rng(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function place(r) { // 칸마다 천막 번호(0 = 빈 칸), 천막끼리 붙지 않게
    for (let t = 0; t < 200; t++) {
      const g = Array(N * N).fill(0); let ok = true;
      SHIPS.forEach((len, k) => { if (!ok) return; let done = false;
        for (let u = 0; u < 100 && !done; u++) { const h = r() < .5, x = Math.floor(r() * (h ? N - len + 1 : N)), y = Math.floor(r() * (h ? N : N - len + 1)), cs = [];
          for (let j = 0; j < len; j++) cs.push((y + (h ? 0 : j)) * N + x + (h ? j : 0));
          if (cs.every(i => { const cx = i % N, cy = (i / N) | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = cx + dx, Y = cy + dy; if (X >= 0 && Y >= 0 && X < N && Y < N && g[Y * N + X]) return false; } return true; })) { cs.forEach(i => g[i] = k + 1); done = true; } }
        if (!done) ok = false; });
      if (ok) return g;
    }
    return null;
  }
  function start(o) {
    o = o || {}; clearTimeout(tm); const lv = o.lv == null ? (K.funlv ? K.funlv.get("balloonwar", G ? G.lv : 1) : G ? G.lv : 1) : o.lv, r = rng(o.seed == null ? (Date.now() & 0xffffff) : o.seed);
    G = { lv, r, foe: place(r), me: place(r), seenF: Array(N * N).fill(0), seenM: Array(N * N).fill(0), turn: 1, over: false, shots: 0, aiHits: [], fast: !!o.fast, msg: "" };
    draw(); return G;
  }
  function reroll() { if (!G || G.shots || G.over) return false; G.me = place(G.r); paint(); return true; }
  const sunk = (g, seen, k) => g.every((v, i) => v !== k || seen[i]);
  const allSunk = (g, seen) => g.every((v, i) => !v || seen[i]);
  function shoot(i) {
    if (!G || G.over || G.turn !== 1 || G.seenF[i]) return false;
    G.seenF[i] = 1; G.shots++; const k = G.foe[i];
    if (k) { K.audio?.blip?.(760, .02); G.msg = sunk(G.foe, G.seenF, k) ? L(`⛺ ${SHIPS[k - 1]}칸 천막 철수!`, `⛺ The ${SHIPS[k - 1]}-tent is soaked out!`) : L("💦 맞았다!", "💦 Hit!"); }
    else { K.audio?.blip?.(300, .015); G.msg = L("빗나감", "Miss"); }
    if (allSunk(G.foe, G.seenF)) return end(true);
    G.turn = 2; paint(); const go = () => { if (!G || G.over) return; ai(); }; if (G.fast) go(); else tm = setTimeout(go, 450); return true;
  }
  function aiPick() {
    const free = []; for (let i = 0; i < N * N; i++) if (!G.seenM[i]) free.push(i);
    if (G.lv === 0) return free[Math.floor(G.r() * free.length)];
    const open = G.aiHits.filter(i => !sunk(G.me, G.seenM, G.me[i]));
    if (open.length) {
      const nb = i => [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => [i % N + dx, ((i / N) | 0) + dy]).filter(([x, y]) => x >= 0 && y >= 0 && x < N && y < N).map(([x, y]) => y * N + x).filter(j => !G.seenM[j]);
      if (G.lv === 2 && open.length >= 2) { const a = Math.min(...open), b = Math.max(...open), h = ((a / N) | 0) === ((b / N) | 0); const ends = h ? [a - 1, b + 1].filter(j => j >= 0 && ((j / N) | 0) === ((a / N) | 0)) : [a - N, b + N].filter(j => j >= 0 && j < N * N); const c = ends.filter(j => !G.seenM[j]); if (c.length) return c[0]; }
      const c = open.flatMap(nb); if (c.length) return c[Math.floor(G.r() * c.length)];
    }
    if (G.lv === 2) { const par = free.filter(i => ((i % N) + ((i / N) | 0)) % 2 === 0); if (par.length) return par[Math.floor(G.r() * par.length)]; }
    return free[Math.floor(G.r() * free.length)];
  }
  function ai() {
    const i = aiPick(); G.seenM[i] = 1; if (G.me[i]) { G.aiHits.push(i); K.audio?.blip?.(240, .03); }
    if (allSunk(G.me, G.seenM)) return end(false);
    G.turn = 1; paint();
  }
  function end(win) {
    G.over = true; const td = new Date().toDateString(); let msg;
    if (win) { st.w++; if (G.lv === 2) st.hard++; msg = L(`🎈 선배 천막을 다 적셨다! ${G.shots}번 던짐`, `🎈 All the senior's tents soaked in ${G.shots} throws!`);
      if (st.day !== td) { st.day = td; const xp = 40 + (G.lv === 2 ? 30 : 0); K.rpg.addXP(xp, L("축제 물풍선 대전", "Festival balloon battle")); msg += ` +${xp} XP`; }
      if (G.lv === 2 && st.coin !== td && K.gacha) { st.coin = td; K.gacha.give(1); msg += L(", 코인 1", ", 1 coin"); } }
    else { st.l++; msg = L("내 천막이 다 젖었다. 다음엔 이긴다", "All my tents got soaked. Next time!"); }
    save(); K.toast(msg, win); K.emit("balloonwar", { win, shots: G.shots }); paint();
  }
  function cell(g, seen, i, show) { const v = g[i], s = seen[i]; return s ? (v ? (sunk(g, seen, v) ? "⛺" : "💦") : "○") : show && v ? "⛺" : ""; }
  function paint() {
    const card = document.getElementById("card"); if (!card || !G) return;
    card.querySelectorAll(".bw2-f").forEach((b, i) => { const s = G.seenF[i], v = G.foe[i]; b.textContent = cell(G.foe, G.seenF, i, G.over); b.className = "bw2-f" + (s ? (v ? " hit" : " miss") : G.over && v ? " reveal" : ""); b.disabled = !!s || G.over || G.turn !== 1; });
    card.querySelectorAll(".bw2-m").forEach((b, i) => { const s = G.seenM[i], v = G.me[i]; b.textContent = cell(G.me, G.seenM, i, true); b.className = "bw2-m" + (v ? " tent" : "") + (s ? (v ? " hit" : " miss") : ""); });
    const left = (g, seen) => SHIPS.filter((_, k) => !sunk(g, seen, k + 1)).length;
    const s = card.querySelector(".bw2-s"); if (s) s.textContent = (G.msg ? G.msg + "  " : "") + L(`선배 천막 ${left(G.foe, G.seenF)}  내 천막 ${left(G.me, G.seenM)}`, `Senior tents ${left(G.foe, G.seenF)}  mine ${left(G.me, G.seenM)}`) + (G.over ? "" : G.turn === 2 ? L("  선배 차례", "  senior's turn") : "");
    const rr = card.querySelector(".bw2-rr"); if (rr) rr.disabled = !!G.shots || G.over;
  }
  function draw() {
    const card = document.getElementById("card"); if (!card || !G) return;
    if (!css) { css = true; const s = document.createElement("style"); s.textContent = ".bw2-g{display:grid;grid-template-columns:repeat(7,1fr);gap:2px;margin:6px auto;padding:4px;border-radius:6px;background:#3f7d4e}.bw2-g.foe{width:min(280px,80vw)}.bw2-g.me{width:min(150px,44vw);background:#55606c}#hud #card .bw2-f{aspect-ratio:1;min-height:0;padding:0;border:0;border-radius:3px;background:#6fae73;box-shadow:none;font-size:16px;line-height:1;color:#123}#hud #card .bw2-f.hit{background:#7ec8f0}#hud #card .bw2-f.miss{background:#5c955f;color:#d7ecd8}#hud #card .bw2-f.reveal{background:#b9c98a}.bw2-m{aspect-ratio:1;display:flex;align-items:center;justify-content:center;border-radius:2px;background:#8a96a3;font-size:10px;line-height:1}.bw2-m.tent{background:#e9d9a8}.bw2-m.hit{background:#7ec8f0}.bw2-s{text-align:center;font-size:13px;min-height:18px}.bw2-lb{text-align:center;font-size:12px;opacity:.75}.bw2-lv{display:flex;gap:4px;justify-content:center}#hud #card .bw2-lv button{min-height:30px;padding:2px 10px}#hud #card .bw2-lv button.sel{background:#ffd447;color:#222}"; document.head.append(s); }
    card.innerHTML = `<h2>🎈 ${L("축제 물풍선 대전", "Festival balloon battle")}</h2><div class="fact"><small>${L("선배 운동장 칸을 눌러 물풍선을 던진다. 숨은 천막(4, 3, 2, 2칸)을 먼저 다 적시면 승리. 아래는 내 운동장.", "Tap the senior's field to throw a water balloon. Soak all hidden tents (4, 3, 2, 2) first. Your field is below.")}</small></div><div class="bw2-lv"></div><div class="bw2-s"></div><div class="bw2-g foe"></div><div class="bw2-lb">${L("내 운동장", "My field")}</div><div class="bw2-g me"></div><div class="row"></div>`;
    const lvb = card.querySelector(".bw2-lv");
    [L("쉬움", "Easy"), L("보통", "Normal"), L("어려움", "Hard")].forEach((t, k) => { const b = document.createElement("button"); b.type = "button"; b.className = "ghost" + (k === G.lv ? " sel" : ""); b.textContent = t; b.onclick = () => start({ lv: k }); lvb.append(b); });
    const f = card.querySelector(".bw2-g.foe"), m = card.querySelector(".bw2-g.me");
    for (let i = 0; i < N * N; i++) { const b = document.createElement("button"); b.type = "button"; b.className = "bw2-f"; b.setAttribute("aria-label", L(`${(i % N) + 1}열 ${((i / N) | 0) + 1}행`, `Col ${(i % N) + 1} row ${((i / N) | 0) + 1}`)); b.onclick = () => shoot(i); f.append(b); const c = document.createElement("span"); c.className = "bw2-m"; m.append(c); }
    const row = card.querySelector(".row");
    const rr = document.createElement("button"); rr.type = "button"; rr.className = "ghost bw2-rr"; rr.textContent = L("🔄 천막 다시", "🔄 Re-pitch"); rr.onclick = reroll; row.append(rr);
    const n = document.createElement("button"); n.type = "button"; n.textContent = L("새 판", "New game"); n.onclick = () => start({ lv: G.lv }); row.append(n);
    const x = document.createElement("button"); x.type = "button"; x.id = "c-close"; x.textContent = L("닫기", "Close"); x.onclick = () => { clearTimeout(tm); G = null; K.closeCard(); }; row.append(x);
    paint(); card.hidden = false;
  }
  K.onBuilt(() => {
    if (K.fun) K.fun.add({ id: "balloonwar", icon: "🎈", t: ["축제 물풍선 대전", "Festival balloon battle"], d: ["숨은 천막을 물풍선으로 먼저 적시기", "Find and soak the hidden tents first"], cat: "mini", fn: () => start(), badge: () => st.day === new Date().toDateString() ? "✓" : st.w ? `${st.w}` : "" });
  });
  K.balloonwar = { start, shoot, reroll, get game() { return G; }, get state() { return st; } };
})();
