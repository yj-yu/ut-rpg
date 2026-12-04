/* campus-cardgolf.js: 동아리방 카드 골프(골프 솔리테어). 카드 35장이 일곱 줄로 펼쳐져 있고, 줄 맨 아래 카드가 버림 더미 맨 위보다 숫자 하나 크거나 작으면 옮길 수 있다(A와 K는 이어지지 않음, 무늬 상관없음).
   더 옮길 게 없으면 남은 더미(17장)에서 한 장 뒤집는다. 더미가 다 떨어지고 옮길 게 없으면 끝. 남은 카드가 적을수록 좋다(골프처럼). 다 치우면 남은 더미 장수만큼 보너스(점수가 음수).
   이어서 옮길수록 연속 표시(🔥). 하루 첫 판 XP(남은 카드가 적을수록, 최대 60), 3장 이하면 하루 코인 1. DOM만 쓴다.
   저장 "<학교id>.cardgolf" {best, clear, day, coin} (best = 가장 낮은 점수, 아직 없으면 null) . API: K.cardgolf {start({seed}), play(col), draw(), playable(), score(), game, state} . 이벤트 K.emit("cardgolf", {score}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".cardgolf", RK = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"], SU = ["♠", "♥", "♦", "♣"];
  let st = { best: null, clear: 0, day: "", coin: "" }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let G = null, css = false;
  function rng(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function start(o) {
    o = o || {}; const r = rng(o.seed == null ? (Date.now() & 0xffffff) : o.seed), deck = [];
    for (let s = 0; s < 4; s++) for (let k = 0; k < 13; k++) deck.push({ r: k, s });
    for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
    const cols = []; for (let c = 0; c < 7; c++) cols.push(deck.splice(0, 5));
    G = { cols, stock: deck, pile: [deck.pop()], over: false, streak: 0, maxStreak: 0 }; paint(true); return G;
  }
  const topP = () => G.pile[G.pile.length - 1];
  const fits = c => c && Math.abs(c.r - topP().r) === 1;
  const playable = () => G ? G.cols.map((c, i) => fits(c[c.length - 1]) ? i : -1).filter(i => i >= 0) : [];
  const left = () => G ? G.cols.reduce((s, c) => s + c.length, 0) : 0;
  const score = () => !G ? 0 : left() ? left() : -G.stock.length;
  function play(i) {
    if (!G || G.over) return false; const c = G.cols[i], card = c[c.length - 1]; if (!fits(card)) { K.audio?.blip?.(200, .02); return false; }
    G.pile.push(c.pop()); G.streak++; G.maxStreak = Math.max(G.maxStreak, G.streak); K.audio?.blip?.(420 + Math.min(G.streak, 12) * 45, .015);
    check(); paint(); return true;
  }
  function flip() {
    if (!G || G.over || !G.stock.length) return false; G.pile.push(G.stock.pop()); G.streak = 0; K.audio?.blip?.(300, .02); check(); paint(); return true;
  }
  function check() { if (!left() || (!G.stock.length && !playable().length)) finish(); }
  function finish() {
    G.over = true; const sc = score(), td = new Date().toDateString(); if (!left()) st.clear++;
    let msg = !left() ? L(`🃏 다 치웠다! 점수 ${sc}`, `🃏 Cleared! Score ${sc}`) : L(`🃏 ${sc}장 남김`, `🃏 ${sc} cards left`);
    if (st.best == null || sc < st.best) { st.best = sc; msg += L(" (최고)", " (best)"); }
    if (st.day !== td) { st.day = td; const xp = Math.max(15, Math.min(60, 60 - Math.max(0, sc) * 2)); K.rpg.addXP(xp, L("카드 골프", "Card golf")); msg += ` +${xp} XP`; }
    if (sc <= 3 && st.coin !== td && K.gacha) { st.coin = td; K.gacha.give(1); msg += L(", 코인 1", ", 1 coin"); }
    save(); K.toast(msg, sc <= 0); K.emit("cardgolf", { score: sc });
  }
  const face = c => `<span class="${c.s === 1 || c.s === 2 ? "rd" : ""}">${RK[c.r]}${SU[c.s]}</span>`;
  function paint(full) {
    const card = document.getElementById("card"); if (!card || !G) return;
    if (full || !card.querySelector(".cg-t")) build(card);
    const ok = new Set(playable());
    card.querySelectorAll(".cg-col").forEach((el, i) => {
      const c = G.cols[i]; el.innerHTML = c.map((x, k) => `<i class="cg-c${k === c.length - 1 ? (ok.has(i) && !G.over ? " ok" : "") : " dim"}">${face(x)}</i>`).join("") || `<i class="cg-c empty"></i>`;
      el.disabled = G.over || !c.length;
    });
    card.querySelector(".cg-pile").innerHTML = `<i class="cg-c big">${face(topP())}</i>`;
    const sb = card.querySelector(".cg-stock"); sb.innerHTML = G.stock.length ? `<i class="cg-c back">${G.stock.length}</i>` : `<i class="cg-c empty"></i>`; sb.disabled = G.over || !G.stock.length;
    const s = card.querySelector(".cg-s"); if (s) s.textContent = G.over ? L(`끝! 점수 ${score()} (낮을수록 좋음)`, `Done! Score ${score()} (lower is better)`) : L(`남은 카드 ${left()}  더미 ${G.stock.length}`, `${left()} on table  ${G.stock.length} in stock`) + (G.streak >= 3 ? `  🔥${G.streak}` : "");
    const again = card.querySelector(".cg-again"); if (again) again.hidden = !G.over;
  }
  function build(card) {
    if (!css) { css = true; const s = document.createElement("style"); s.textContent = ".cg-t{display:flex;gap:4px;justify-content:center;margin:6px auto;width:min(330px,92vw)}#hud #card .cg-col{flex:1;min-width:0;min-height:150px;height:auto;max-height:none;justify-content:flex-start;padding:0;border:0;background:transparent;box-shadow:none;display:flex;flex-direction:column;align-items:stretch}.cg-c{flex:none;display:flex;align-items:flex-start;justify-content:center;height:40px;margin-top:-18px;border-radius:5px;background:#fbfbf7;border:1px solid #9aa;font:700 13px/1 sans-serif;font-style:normal;color:#1b1f24;padding-top:3px}.cg-c:first-child{margin-top:0}.cg-c .rd{color:#d23b3b}.cg-c.dim{background:#ecebe4}.cg-c.ok{outline:3px solid #ffd447;outline-offset:-1px}.cg-c.empty{background:transparent;border:1px dashed #667}.cg-c.back{background:repeating-linear-gradient(45deg,#2f6fd1 0 5px,#2a5fb5 5px 10px);color:#fff;align-items:center;padding:0}.cg-b{display:flex;gap:16px;justify-content:center;align-items:center;margin:8px 0}#hud #card .cg-stock{width:52px;min-height:0;padding:0;border:0;background:transparent;box-shadow:none}.cg-b .cg-c{width:52px;height:70px;margin:0;font-size:18px;align-items:center;padding:0}.cg-s{text-align:center;font-size:13px;min-height:18px}"; document.head.append(s); }
    card.innerHTML = `<h2>🃏 ${L("동아리방 카드 골프", "Club room card golf")}</h2><div class="fact"><small>${L("줄 맨 아래 카드가 가운데 카드보다 하나 크거나 작으면 눌러서 옮긴다. 막히면 더미를 뒤집기. 남은 카드가 적을수록 좋다.", "Move a bottom card that is one higher or lower than the centre card. Stuck? Flip the stock. Fewer cards left is better.")}</small></div><div class="cg-s"></div><div class="cg-t"></div><div class="cg-b"><button type="button" class="cg-stock" aria-label="${L("더미 뒤집기", "Flip stock")}"></button><div class="cg-pile"></div></div><div class="row"></div>`;
    const t = card.querySelector(".cg-t"); for (let i = 0; i < 7; i++) { const b = document.createElement("button"); b.type = "button"; b.className = "cg-col"; b.setAttribute("aria-label", L(`${i + 1}번 줄`, `Column ${i + 1}`)); b.onclick = () => play(i); t.append(b); }
    card.querySelector(".cg-stock").onclick = flip;
    const row = card.querySelector(".row");
    const a = document.createElement("button"); a.type = "button"; a.className = "cg-again"; a.textContent = L("새 판", "New deal"); a.onclick = () => start(); row.append(a);
    const x = document.createElement("button"); x.type = "button"; x.id = "c-close"; x.textContent = L("닫기", "Close"); x.onclick = () => { G = null; K.closeCard(); }; row.append(x);
    card.hidden = false;
  }
  K.onBuilt(() => {
    if (K.fun) K.fun.add({ id: "cardgolf", icon: "🃏", t: ["동아리방 카드 골프", "Club room card golf"], d: ["하나 크거나 작은 카드로 줄 치우기", "Clear columns one rank up or down"], cat: "mini", fn: () => start(), badge: () => st.day === new Date().toDateString() ? (st.best != null ? L(`최고 ${st.best}`, `Best ${st.best}`) : "✓") : L("오늘 XP", "XP today") });
  });
  K.cardgolf = { start, play, draw: flip, playable, score, get game() { return G; }, get state() { return st; } };
})();
