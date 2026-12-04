/* campus-funlevels.js: 단계 있는 카드 놀이(쉬움, 보통, 어려움이나 판 크기)의 단계 기억과 다음 단계 권하기.
   - 마지막으로 고른 단계를 기억해 다음에 창을 열면 그 단계로 시작한다.
   - 어떤 단계를 처음 이기면 그 단계 단추에 ✓, 다음 단계가 있으면 다음에 열 때 그 단계를 권한다(단추에 ✨).
   - 맨 위 단계를 처음 이기면 한 번 XP 50("정복"). 놀이 모듈은 start에서 K.funlv.get(id, 기본)만 부르면 되고, 이기는 것은 각 놀이 이벤트로 안다.
   저장 "<학교id>.funlv" {id: {last, beat: [0|1...], next}} . API: K.funlv {get(id, def), state} . */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".funlv";
  // 놀이 id: [단계 수, 이겼는지 판단]
  const W = e => e && e.win, ALL = () => true;
  const GAMES = { balloonwar: [3, W], connect4: [3, W], dots: [3, W], reversi: [3, W], mancala: [3, W], hanoi: [3, ALL], peg: [2, e => e && e.left === 1], icepath: [3, ALL], lightsout: [3, ALL], linkup: [3, ALL], maze: [3, ALL], skyline: [2, ALL], sudoku: [3, ALL], tiles: [3, ALL], watersort: [3, ALL], wires: [3, ALL], memory: [3, ALL], sweeper: [3, W] };
  let st = {}; try { st = JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  const rec = id => st[id] = st[id] || { last: null, beat: [], next: null };
  function get(id, def) { const r = st[id]; if (!r) return def; if (r.next != null) return r.next; return r.last != null ? r.last : def; }
  const NAMES = [L("쉬움", "Easy"), L("보통", "Normal"), L("어려움", "Hard")];
  function beat(id, lv) {
    const g = GAMES[id], r = rec(id); if (!g || lv == null || lv < 0) return; const first = !r.beat[lv]; r.beat[lv] = 1; r.next = null;
    if (first && lv + 1 < g[0] && !r.beat[lv + 1]) { r.next = lv + 1; const bs = document.querySelectorAll('#card div[class$="-lv"] button'), nm = bs[lv + 1] ? bs[lv + 1].textContent.replace(/[✓✨\s]+$/, "") : String(lv + 2); setTimeout(() => K.toast(L(`✨ 다음엔 '${nm}'에 도전해 보자`, `✨ Next time, try '${nm}'`)), 2200); }
    if (first && lv === g[0] - 1) { K.rpg.addXP(50, L("맨 윗단계 정복", "Top level cleared")); setTimeout(() => K.toast(L("🏔️ 맨 윗단계 정복! +50 XP", "🏔️ Top level cleared! +50 XP"), true), 2200); K.emit("funlvtop", { id }); }
    save(); deco();
  }
  Object.keys(GAMES).forEach(id => K.on(id, e => { try { const g = GAMES[id], m = K[id]; if (!g[1](e)) return; const lv = e && e.lv != null ? e.lv : m && m.game ? m.game.lv : null; beat(id, lv); } catch (x) {} }));
  function cur() { // 지금 창이 어느 놀이인지(제목으로)
    const card = document.getElementById("card"); if (!card || card.hidden || !K.fun || !K.fun.items) return null; const h = card.querySelector("h2"); if (!h) return null; const t = h.textContent.trim();
    const it = K.fun.items.find(x => GAMES[x.id] && (t.endsWith(x.t[0]) || t.endsWith(x.t[1]))); return it ? it.id : null;
  }
  function deco() {
    const id = cur(); if (!id) return; const card = document.getElementById("card"), box = card.querySelector('div[class$="-lv"]'); if (!box) return; const r = rec(id), bs = [...box.querySelectorAll("button")];
    bs.forEach((b, k) => { b.classList.toggle("lvok", !!r.beat[k]); b.classList.toggle("lvnext", r.next === k); if (b.classList.contains("sel") && r.last !== k) { r.last = k; if (r.next === k) r.next = null; save(); } });
  }
  K.onBuilt(() => {
    const card = document.getElementById("card"); if (!card || !window.MutationObserver) return;
    const s = document.createElement("style"); s.textContent = '#hud #card button.lvok::after{content:" ✓";color:#5fd07a;font-weight:700}#hud #card button.lvnext::after{content:" ✨"}#hud #card button.lvok.lvnext::after{content:" ✓✨"}'; document.head.append(s);
    new MutationObserver(() => { try { deco(); } catch (e) {} }).observe(card, { childList: true, attributes: true, attributeFilter: ["hidden"] });
  });
  K.funlv = { get, beat, NAMES, get state() { return st; } };
})();
