/* campus-yacht.js: 요트 주사위(혼자 하기). 주사위 다섯 개를 한 턴에 세 번까지 굴리고(눌러서 고정), 12칸 점수표 중 하나에 적는다. 12턴 합계.
   칸: 1~6(그 눈의 합, 합 63 이상이면 보너스 35), 초이스(합), 포카드(같은 눈 넷 이상이면 다섯 개 합), 풀하우스(3+2면 합), 스몰 스트레이트(넷 연속 15), 라지 스트레이트(다섯 연속 30), 요트(다섯 같음 50).
   하루 첫 판 XP(20 + 점수/8, 최대 60), 200점 이상 하루 코인 1. 저장 "<학교id>.yacht" {best, plays, yachts, day, coin} .
   API: K.yacht {start({seed}), roll(), hold(i), pick(cat), score(dice, cat), game, state} . 이벤트 K.emit("yacht", {score}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".yacht", FACE = ["", "⚀", "⚁", "⚂", "⚃", "⚄", "⚅"];
  const CATS = ["1", "2", "3", "4", "5", "6", "ch", "4k", "fh", "ss", "ls", "y"];
  const NAME = { "1": ["⚀ 1", "⚀ Ones"], "2": ["⚁ 2", "⚁ Twos"], "3": ["⚂ 3", "⚂ Threes"], "4": ["⚃ 4", "⚃ Fours"], "5": ["⚄ 5", "⚄ Fives"], "6": ["⚅ 6", "⚅ Sixes"], ch: ["초이스", "Choice"], "4k": ["포카드", "Four of a kind"], fh: ["풀하우스", "Full house"], ss: ["스몰 스트레이트", "Small straight"], ls: ["라지 스트레이트", "Large straight"], y: ["요트", "Yacht"] };
  let st = { best: 0, plays: 0, yachts: 0, day: "", coin: "" }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let G = null, css = false;
  function rng(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function score(d, c) {
    const cnt = [0, 0, 0, 0, 0, 0, 0]; d.forEach(v => cnt[v]++); const sum = d.reduce((a, b) => a + b, 0), has = s => s.every(v => cnt[v]);
    if (/^[1-6]$/.test(c)) return cnt[+c] * +c;
    if (c === "ch") return sum; if (c === "4k") return cnt.some(n => n >= 4) ? sum : 0;
    if (c === "fh") return cnt.includes(3) && cnt.includes(2) || cnt.includes(5) ? sum : 0;
    if (c === "ss") return has([1, 2, 3, 4]) || has([2, 3, 4, 5]) || has([3, 4, 5, 6]) ? 15 : 0;
    if (c === "ls") return has([1, 2, 3, 4, 5]) || has([2, 3, 4, 5, 6]) ? 30 : 0;
    if (c === "y") return cnt.includes(5) ? 50 : 0; return 0;
  }
  const upper = () => ["1", "2", "3", "4", "5", "6"].reduce((a, c) => a + (G.sc[c] || 0), 0);
  const total = () => CATS.reduce((a, c) => a + (G.sc[c] || 0), 0) + (upper() >= 63 ? 35 : 0);
  function start(o) {
    o = o || {}; G = { r: rng(o.seed == null ? (Date.now() & 0xffffff) : o.seed), d: [0, 0, 0, 0, 0], held: [0, 0, 0, 0, 0], rolls: 0, sc: {}, turn: 1, over: false };
    draw(); return G;
  }
  function roll() {
    if (!G || G.over || G.rolls >= 3) return false; G.d = G.d.map((v, i) => G.held[i] && G.rolls ? v : 1 + Math.floor(G.r() * 6)); G.rolls++; K.audio?.blip?.(300 + G.rolls * 80, .05);
    paint(true); return true;
  }
  function hold(i) { if (!G || G.over || !G.rolls || G.rolls >= 3 || i < 0 || i > 4) return false; G.held[i] = G.held[i] ? 0 : 1; paint(); return true; }
  function pick(c) {
    if (!G || G.over || !G.rolls || !CATS.includes(c) || c in G.sc) return false; const p = score(G.d, c); G.sc[c] = p; if (c === "y" && p) st.yachts++;
    K.audio?.blip?.(p ? 760 : 240, .05); G.rolls = 0; G.held = [0, 0, 0, 0, 0]; G.turn++;
    if (G.turn > 12) end(); else paint(); return true;
  }
  function end() {
    G.over = true; st.plays++; const td = new Date().toDateString(), s = total();
    let msg = L(`⛵ 요트 주사위 ${s}점`, `⛵ Yacht dice: ${s} points`); if (s > st.best) { st.best = s; msg += L(" (최고 기록!)", " (new best!)"); }
    if (st.day !== td) { st.day = td; const xp = Math.min(60, 20 + Math.floor(s / 8)); K.rpg.addXP(xp, L("요트 주사위", "Yacht dice")); msg += ` +${xp} XP`; }
    if (s >= 200 && st.coin !== td && K.gacha) { st.coin = td; K.gacha.give(1); msg += L(", 코인 1", ", 1 coin"); }
    save(); K.toast(msg, s >= 150); K.emit("yacht", { score: s }); paint();
  }
  function paint(rolled) {
    const card = document.getElementById("card"); if (!card || !G) return;
    card.querySelectorAll(".yc-d").forEach((b, i) => { b.textContent = G.rolls ? FACE[G.d[i]] : "🎲"; b.classList.toggle("held", !!G.held[i] && G.rolls > 0); b.classList.toggle("spin", !!rolled && !G.held[i]); b.disabled = !G.rolls || G.rolls >= 3 || G.over; });
    card.querySelectorAll(".yc-r").forEach(b => { const c = b.dataset.c, done = c in G.sc, v = done ? G.sc[c] : G.rolls ? score(G.d, c) : ""; b.querySelector("i").textContent = v; b.className = "yc-r" + (done ? " done" : G.rolls ? " can" : "") + (!done && G.rolls && v ? " good" : ""); b.disabled = done || !G.rolls || G.over; });
    const rb = card.querySelector(".yc-roll"); if (rb) { rb.disabled = G.rolls >= 3 || G.over; rb.textContent = L(`🎲 굴리기 (${3 - G.rolls}번 남음)`, `🎲 Roll (${3 - G.rolls} left)`); }
    const s = card.querySelector(".yc-s"); if (s) s.textContent = G.over ? L(`끝! ${total()}점  최고 ${st.best}`, `Final ${total()}  best ${st.best}`) : L(`${G.turn}/12턴  위 칸 합 ${upper()}/63  합계 ${total()}`, `Turn ${G.turn}/12  upper ${upper()}/63  total ${total()}`);
  }
  function draw() {
    const card = document.getElementById("card"); if (!card || !G) return;
    if (!css) { css = true; const s = document.createElement("style"); s.textContent = ".yc-ds{display:flex;gap:6px;justify-content:center;margin:6px 0}#hud #card .yc-d{width:46px;height:52px;min-height:0;padding:0;border:0;border-radius:10px;background:#f6f1e4;color:#222;font-size:40px;line-height:1;box-shadow:0 3px 0 #b9ab8a}#hud #card .yc-d.held{background:#ffd447;box-shadow:0 0 0 2px #fff,0 3px 0 #b08a12;transform:translateY(-3px)}#hud #card .yc-d.spin{animation:ycs .3s}@keyframes ycs{0%{transform:rotate(-20deg) scale(.8)}100%{transform:none}}.yc-t{display:grid;grid-template-columns:1fr 1fr;gap:3px;margin:4px 0}#hud #card .yc-r{display:flex;justify-content:space-between;align-items:center;min-height:30px;padding:2px 8px;font-size:12px;border-radius:6px;background:rgba(127,127,127,.18);color:inherit;box-shadow:none}#hud #card .yc-r i{font-style:normal;font-weight:700;opacity:.5}#hud #card .yc-r.can i{opacity:.9}#hud #card .yc-r.good{background:rgba(255,212,71,.22)}#hud #card .yc-r.done{background:rgba(80,160,100,.25)}#hud #card .yc-r.done i{opacity:1;color:#9be7a8}.yc-s{text-align:center;font-size:13px}"; document.head.append(s); }
    card.innerHTML = `<h2>⛵ ${L("요트 주사위", "Yacht dice")}</h2><div class="fact"><small>${L("한 턴에 세 번까지 굴리고, 남길 주사위는 눌러서 고정한다. 그다음 점수표 한 칸을 골라 적는다. 12칸을 다 채우면 끝. 1~6 칸 합이 63 이상이면 보너스 35.", "Roll up to three times a turn, tapping dice to keep them. Then score one box. Twelve boxes, twelve turns. Upper boxes totalling 63 or more earn a 35 bonus.")}</small></div><div class="yc-s"></div><div class="yc-ds"></div><div class="row yc-rr"></div><div class="yc-t"></div><div class="row"></div>`;
    const ds = card.querySelector(".yc-ds"); for (let i = 0; i < 5; i++) { const b = document.createElement("button"); b.type = "button"; b.className = "yc-d"; b.setAttribute("aria-label", L(`${i + 1}번 주사위 고정`, `Keep die ${i + 1}`)); b.onclick = () => hold(i); ds.append(b); }
    const rr = card.querySelector(".yc-rr"), rb = document.createElement("button"); rb.type = "button"; rb.className = "yc-roll"; rb.onclick = roll; rr.append(rb);
    const t = card.querySelector(".yc-t"); CATS.forEach(c => { const b = document.createElement("button"); b.type = "button"; b.className = "yc-r"; b.dataset.c = c; b.innerHTML = `<span>${L(NAME[c][0], NAME[c][1])}</span><i></i>`; b.onclick = () => pick(c); t.append(b); });
    const row = card.querySelector(".row:last-child");
    const n = document.createElement("button"); n.type = "button"; n.className = "ghost"; n.textContent = L("새 판", "New game"); n.onclick = () => start(); row.append(n);
    const x = document.createElement("button"); x.type = "button"; x.id = "c-close"; x.textContent = L("닫기", "Close"); x.onclick = () => { G = null; K.closeCard(); }; row.append(x);
    paint(); card.hidden = false;
  }
  K.onBuilt(() => {
    if (K.fun) K.fun.add({ id: "yacht", icon: "⛵", t: ["요트 주사위", "Yacht dice"], d: ["주사위 다섯 개로 12칸 점수표 채우기", "Fill 12 boxes with five dice"], cat: "mini", fn: () => start(), badge: () => st.day === new Date().toDateString() ? "✓" : st.best ? L(`최고 ${st.best}`, `Best ${st.best}`) : "" });
  });
  K.yacht = { start, roll, hold, pick, score, get game() { return G; }, get state() { return st; } };
})();
