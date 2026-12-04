/* campus-numball.js: 강의실 번호 맞히기(숫자야구). 숨은 강의실 번호는 서로 다른 숫자 셋(첫 자리는 1~9). 세 자리를 넣으면 자리까지 맞은 숫자는 S(스트라이크), 숫자만 맞으면 B(볼), 하나도 없으면 아웃.
   열 번 안에 맞히면 성공. 숫자 단추 0~9와 지우기, 키보드 숫자와 Enter. 하루 첫 성공 XP(시도 적을수록 많이, 최대 70), 다섯 번 안이면 하루 코인 1. DOM만 쓴다.
   저장 "<학교id>.numball" {w, best, day, coin} . API: K.numball {start(seed), guess(s), judge(a,b), game, state} . 이벤트 K.emit("numball", {tries}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".numball", MAXT = 10;
  let st = { w: 0, best: 0, day: "", coin: "" }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let G = null, css = false;
  function rng(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function start(seed) {
    const r = rng(seed == null ? (Date.now() & 0xffffff) : seed), d = []; while (d.length < 3) { const v = Math.floor(r() * 10); if ((d.length || v) && !d.includes(v)) d.push(v); }
    G = { ans: d.join(""), hist: [], cur: "", over: false, won: false }; draw(); return G;
  }
  function judge(a, b) { let s = 0, bl = 0; for (let i = 0; i < 3; i++) { if (a[i] === b[i]) s++; else if (b.includes(a[i])) bl++; } return [s, bl]; }
  function guess(g) {
    if (!G || G.over) return null; g = String(g == null ? G.cur : g);
    if (!/^[1-9]\d\d$/.test(g) || new Set(g).size < 3) { K.toast(L("⚾ 서로 다른 숫자 셋, 첫 자리는 0이 아니게", "⚾ Three different digits, not starting with 0")); return null; }
    const [s, b] = judge(g, G.ans); G.hist.push([g, s, b]); G.cur = ""; K.audio?.blip?.(s === 3 ? 1200 : 400 + s * 200 + b * 60, .03);
    if (s === 3) win(); else if (G.hist.length >= MAXT) { G.over = true; K.toast(L(`⚾ 아쉽다. 답은 ${G.ans}호`, `⚾ So close. It was room ${G.ans}`)); K.emit("numball", { tries: 0 }); }
    paint(); return [s, b];
  }
  function win() {
    G.over = G.won = true; const n = G.hist.length, td = new Date().toDateString(); st.w++;
    let msg = L(`⚾ ${G.ans}호 찾았다! ${n}번 만에`, `⚾ Room ${G.ans} found in ${n} tries!`); if (!st.best || n < st.best) { st.best = n; msg += L(" (최고)", " (best)"); }
    if (st.day !== td) { st.day = td; const xp = Math.min(70, 20 + (MAXT - n) * 6); K.rpg.addXP(xp, L("강의실 번호 맞히기", "Room number guess")); msg += ` +${xp} XP`; }
    if (n <= 5 && st.coin !== td && K.gacha) { st.coin = td; K.gacha.give(1); msg += L(", 코인 1", ", 1 coin"); }
    save(); K.toast(msg, true); K.emit("numball", { tries: n });
  }
  function key(k) { if (!G || G.over) return; if (k === "del") G.cur = G.cur.slice(0, -1); else if (k === "ok") return guess(); else if (G.cur.length < 3 && !G.cur.includes(k) && !(k === "0" && !G.cur)) G.cur += k; paint(); }
  function paint() {
    const card = document.getElementById("card"), h = card && card.querySelector(".nb-h"); if (!h || !G) return;
    h.innerHTML = ""; G.hist.forEach(([g, s, b], i) => { const d = document.createElement("div"); d.className = "nb-r"; d.textContent = `${i + 1}. ${g}  ` + (s || b ? `${s}S ${b}B` : L("아웃", "Out")); if (s === 3) d.classList.add("ok"); h.append(d); }); h.scrollTop = 1e4;
    card.querySelector(".nb-cur").textContent = G.over ? (G.won ? L(`🎉 ${G.ans}호`, `🎉 Room ${G.ans}`) : `${G.ans}`) : (G.cur + "___").slice(0, 3).split("").join(" ");
    card.querySelector(".nb-s").textContent = L(`남은 기회 ${MAXT - G.hist.length}`, `${MAXT - G.hist.length} tries left`);
  }
  function draw() {
    const card = document.getElementById("card"); if (!card || !G) return;
    if (!css) { css = true; const s = document.createElement("style"); s.textContent = ".nb-cur{text-align:center;font:700 28px monospace;letter-spacing:4px;margin:4px 0;color:#ffd447}.nb-h{max-height:22vh;overflow:auto;font:14px monospace;margin:4px auto;width:min(260px,80vw)}.nb-r{padding:2px 6px;border-bottom:1px solid rgba(255,255,255,.08)}.nb-r.ok{color:#8fd19e}.nb-s{text-align:center;font-size:12px;opacity:.8}.nb-k{display:grid;grid-template-columns:repeat(5,1fr);gap:4px;width:min(260px,80vw);margin:6px auto}#hud #card .nb-k button{min-height:40px;padding:0;font-size:18px}"; document.head.append(s); }
    card.innerHTML = `<h2>⚾ ${L("강의실 번호 맞히기", "Room number guess")}</h2><div class="fact"><small>${L("서로 다른 숫자 세 자리. 자리까지 맞으면 S, 숫자만 맞으면 B. 열 번 안에!", "Three different digits. S means right digit and spot, B means right digit wrong spot. Ten tries!")}</small></div><div class="nb-cur"></div><div class="nb-s"></div><div class="nb-h"></div><div class="nb-k"></div><div class="row"></div>`;
    const kb = card.querySelector(".nb-k"); ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "del", "ok"].forEach(k => { const b = document.createElement("button"); b.type = "button"; b.className = k === "ok" ? "" : "ghost"; b.textContent = k === "del" ? "⌫" : k === "ok" ? L("확인", "Go") : k; if (k === "ok") b.style.gridColumn = "span 3"; b.onclick = () => key(k); kb.append(b); });
    const row = card.querySelector(".row");
    const n = document.createElement("button"); n.type = "button"; n.className = "ghost"; n.textContent = L("새 문제", "New game"); n.onclick = () => start(); row.append(n);
    const x = document.createElement("button"); x.type = "button"; x.id = "c-close"; x.textContent = L("닫기", "Close"); x.onclick = () => { G = null; K.closeCard(); }; row.append(x);
    paint(); card.hidden = false;
  }
  addEventListener("keydown", e => {
    if (!G) return; const c = document.getElementById("card"); if (!c || c.hidden || !c.querySelector(".nb-k")) { G = null; return; }
    const d = /^(?:Digit|Numpad)(\d)$/.exec(e.code); let k = d ? d[1] : e.code === "Backspace" ? "del" : e.code === "Enter" || e.code === "NumpadEnter" ? "ok" : null;
    if (k == null) return; e.preventDefault(); e.stopImmediatePropagation(); key(k);
  }, true);
  K.onBuilt(() => {
    if (K.fun) K.fun.add({ id: "numball", icon: "⚾", t: ["강의실 번호 맞히기", "Room number guess"], d: ["숫자야구로 숨은 강의실 번호 찾기", "Find the hidden room number, bulls and cows style"], cat: "mini", fn: () => start(), badge: () => st.day === new Date().toDateString() ? "✓" : st.best ? L(`최고 ${st.best}번`, `Best ${st.best}`) : "" });
  });
  K.numball = { start, guess, judge, get game() { return G; }, get state() { return st; } };
})();
