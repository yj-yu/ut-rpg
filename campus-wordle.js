/* campus-wordle.js: 캠퍼스 낱말 맞히기(자모 워들). 학교 생활 낱말 하나를 자모 여섯 칸으로 풀어 놓고 여섯 번 안에 맞힌다. 겹자음, 겹모음, ㅐ ㅔ는 나눠 쓴다(ㄲ = ㄱㄱ, ㅘ = ㅗㅏ, ㅐ = ㅏㅣ).
   칸 색: 초록은 자리까지 맞음, 노랑은 들어 있지만 자리가 다름, 회색은 없음. 영어 화면은 영어 낱말 다섯 글자.
   "오늘의 낱말"은 날짜로 정해져 모두 같고, "연습"은 아무 낱말. 오늘의 낱말을 맞히면 XP 40, 세 번 안이면 그날 코인 1. 키보드(두벌식 자리), 화면 자판 둘 다.
   DOM만 쓴다. 저장 "<학교id>.wordle" {w, day, coin, streak, last, dist[6]} . API: K.wordle {start({daily, word}), type(ch), back(), enter(), jamo(w), game, state} . 이벤트 K.emit("wordle", {win, tries, daily}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".wordle", TRIES = 6;
  const CHO = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ", JUNG = "ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ", JONG = ["", ..."ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ"];
  const SP = { "ㄲ": "ㄱㄱ", "ㄸ": "ㄷㄷ", "ㅃ": "ㅂㅂ", "ㅆ": "ㅅㅅ", "ㅉ": "ㅈㅈ", "ㅐ": "ㅏㅣ", "ㅒ": "ㅑㅣ", "ㅔ": "ㅓㅣ", "ㅖ": "ㅕㅣ", "ㅘ": "ㅗㅏ", "ㅙ": "ㅗㅏㅣ", "ㅚ": "ㅗㅣ", "ㅝ": "ㅜㅓ", "ㅞ": "ㅜㅓㅣ", "ㅟ": "ㅜㅣ", "ㅢ": "ㅡㅣ", "ㄳ": "ㄱㅅ", "ㄵ": "ㄴㅈ", "ㄶ": "ㄴㅎ", "ㄺ": "ㄹㄱ", "ㄻ": "ㄹㅁ", "ㄼ": "ㄹㅂ", "ㄽ": "ㄹㅅ", "ㄾ": "ㄹㅌ", "ㄿ": "ㄹㅍ", "ㅀ": "ㄹㅎ", "ㅄ": "ㅂㅅ" };
  function jamo(w) { let o = ""; for (const ch of w) { const c = ch.charCodeAt(0) - 0xAC00; if (c < 0 || c > 11171) { o += ch; continue; } for (const j of [CHO[(c / 588) | 0], JUNG[((c % 588) / 28) | 0], JONG[c % 28]]) o += SP[j] || j; } return o; }
  const KO = "학식 강의 과제 축제 졸업 입학 선배 학점 복학 전공 출석 결석 방학 정문 벤치 매점 실험 논문 개강 종강 공강 연못 단풍 김밥 총장 칠판 분필 연필 계절 학회 스터디 팀플 등산 동산 성적 장학 고백 볼링 헬스 댄스 피아노 밴드 연극 영화 음악 문학 철학 화학 공학 의학 법학 경영 경제".split(" ");
  const EN = "CLASS STUDY BOOKS NOTES EXAMS MAJOR CHALK LUNCH GRADE ESSAY PAPER LEARN TEACH DORMS CLUBS FIELD TRACK COURT BENCH PIANO MUSIC BIKES PIZZA RAMEN TRAIN SHELF LIGHT CHAIR BOARD LATTE QUIET DRAFT GLOBE TOWER CLOCK".split(" ");
  const KB_KO = ["ㅂㅈㄷㄱㅅㅛㅕㅑ", "ㅁㄴㅇㄹㅎㅗㅓㅏㅣ", "ㅋㅌㅊㅍㅠㅜㅡ"], KB_EN = ["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM"];
  const CODE = { KeyQ: "ㅂ", KeyW: "ㅈ", KeyE: "ㄷ", KeyR: "ㄱ", KeyT: "ㅅ", KeyY: "ㅛ", KeyU: "ㅕ", KeyI: "ㅑ", KeyO: "ㅏㅣ", KeyP: "ㅓㅣ", KeyA: "ㅁ", KeyS: "ㄴ", KeyD: "ㅇ", KeyF: "ㄹ", KeyG: "ㅎ", KeyH: "ㅗ", KeyJ: "ㅓ", KeyK: "ㅏ", KeyL: "ㅣ", KeyZ: "ㅋ", KeyX: "ㅌ", KeyC: "ㅊ", KeyV: "ㅍ", KeyB: "ㅠ", KeyN: "ㅜ", KeyM: "ㅡ" };
  const DBL = { KeyQ: "ㅂㅂ", KeyW: "ㅈㅈ", KeyE: "ㄷㄷ", KeyR: "ㄱㄱ", KeyT: "ㅅㅅ", KeyO: "ㅑㅣ", KeyP: "ㅕㅣ" };
  let st = { w: 0, day: "", coin: "", streak: 0, last: "", dist: [0, 0, 0, 0, 0, 0] }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let G = null, css = false, keyOn = false;
  const en = () => window.I18N && I18N.lang === "en", today = () => new Date().toDateString();
  function dayIdx(n) { const d = new Date(); let h = d.getFullYear() * 400 + d.getMonth() * 31 + d.getDate(); h = (h * 2654435761) >>> 0; return h % n; }
  function start(o) {
    o = o || {}; const E = en(), list = E ? EN : KO, daily = !!o.daily;
    if (daily && st.day === today()) { K.toast(L("🔠 오늘의 낱말은 이미 풀었어요. 연습판을 열게요", "🔠 Today's word is done. Opening practice")); }
    const w = o.word || (daily && st.day !== today() ? list[dayIdx(list.length)] : list[Math.floor(Math.random() * list.length)]);
    const ans = E ? w.toUpperCase() : jamo(w);
    G = { E, word: w, ans: [...ans], n: [...ans].length, rows: [], cur: [], over: false, win: false, daily: daily && st.day !== today(), keys: {} }; draw(); return G;
  }
  function judge(g, a) { // 워들 방식: 먼저 초록, 남은 글자 수만큼 노랑
    const r = g.map(() => "b"), left = {}; a.forEach((c, i) => { if (g[i] === c) r[i] = "g"; else left[c] = (left[c] || 0) + 1; });
    g.forEach((c, i) => { if (r[i] !== "g" && left[c]) { r[i] = "y"; left[c]--; } }); return r;
  }
  function type(ch) { if (!G || G.over) return false; for (const c of ch) { if (G.cur.length >= G.n) break; G.cur.push(c); } paint(); return true; }
  function back() { if (!G || G.over || !G.cur.length) return false; G.cur.pop(); paint(); return true; }
  function enter() {
    if (!G || G.over) return false;
    if (G.cur.length < G.n) { const s = document.querySelector("#card .wd-s"); if (s) s.textContent = L(`${G.n}칸을 다 채워요`, `Fill all ${G.n} letters`); K.audio?.blip?.(200, .02); return false; }
    const g = G.cur.slice(), r = judge(g, G.ans); G.rows.push({ g, r }); G.cur = [];
    const PR = { g: 3, y: 2, b: 1 }; g.forEach((c, i) => { const v = r[i], o = G.keys[c]; if (!o || PR[v] > PR[o]) G.keys[c] = v; });
    K.audio?.blip?.(r.every(v => v === "g") ? 900 : 440, .02);
    if (r.every(v => v === "g")) finish(true); else if (G.rows.length >= TRIES) finish(false);
    paint(); return true;
  }
  function finish(win) {
    G.over = true; G.win = win; const n = G.rows.length, td = today(); let msg;
    if (win) { st.w++; st.dist[n - 1] = (st.dist[n - 1] || 0) + 1; msg = L(`🔠 ${n}번 만에 맞혔다! "${G.word}"`, `🔠 Got it in ${n}! "${G.word}"`); }
    else msg = L(`🔠 아쉽다. 답은 "${G.word}"`, `🔠 So close. It was "${G.word}"`);
    if (G.daily) {
      const yd = new Date(Date.now() - 864e5).toDateString(); st.streak = win ? (st.last === yd ? st.streak + 1 : 1) : 0; if (win) st.last = td; st.day = td;
      if (win) { K.rpg.addXP(40, L("오늘의 낱말", "Word of the day")); msg += " +40 XP"; if (n <= 3 && st.coin !== td && K.gacha) { st.coin = td; K.gacha.give(1); msg += L(", 코인 1", ", 1 coin"); } }
    }
    save(); K.toast(msg, win); K.emit("wordle", { win, tries: n, daily: G.daily });
  }
  function paint() {
    const card = document.getElementById("card"); if (!G || !card) return;
    card.querySelectorAll(".wd-r").forEach((row, y) => {
      const R = G.rows[y], cur = y === G.rows.length ? G.cur : null;
      row.querySelectorAll(".wd-t").forEach((t, i) => { const c = R ? R.g[i] : cur ? cur[i] || "" : ""; t.textContent = c; t.className = "wd-t" + (R ? " " + R.r[i] : c ? " in" : ""); });
    });
    card.querySelectorAll(".wd-k").forEach(b => { const v = G.keys[b.dataset.k]; b.className = "wd-k" + (v ? " " + v : "") + (b.dataset.k.length > 1 ? " wide" : ""); });
    const s = card.querySelector(".wd-s");
    if (s) s.textContent = G.over ? (G.win ? L(`정답 "${G.word}"!`, `Answer "${G.word}"!`) : L(`정답은 "${G.word}"`, `The word was "${G.word}"`)) : (G.daily ? L(`오늘의 낱말, ${TRIES - G.rows.length}번 남음`, `Word of the day, ${TRIES - G.rows.length} tries left`) : L(`연습, ${TRIES - G.rows.length}번 남음`, `Practice, ${TRIES - G.rows.length} tries left`));
  }
  function onKey(e) {
    if (!G || !document.querySelector("#card .wd-g")) return; const t = e.target; if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA")) return;
    let used = true;
    if (e.key === "Enter") enter(); else if (e.key === "Backspace") back();
    else if (G.E && /^Key[A-Z]$/.test(e.code)) type(e.code.slice(3));
    else if (!G.E && CODE[e.code]) type(e.shiftKey && DBL[e.code] ? DBL[e.code] : CODE[e.code]);
    else if (!G.E && /^[ㄱ-ㅣ]$/.test(e.key)) type(SP[e.key] || e.key);
    else used = false;
    if (used) { e.preventDefault(); e.stopPropagation(); }
  }
  function draw() {
    const card = document.getElementById("card"); if (!card || !G) return;
    if (!css) { css = true; const s = document.createElement("style"); s.textContent = ".wd-g{display:grid;gap:4px;width:fit-content;margin:6px auto}.wd-r{display:flex;gap:4px}.wd-t{width:34px;height:34px;display:flex;align-items:center;justify-content:center;border:2px solid #4a5563;border-radius:4px;font:700 18px/1 sans-serif;color:#fff}.wd-t.in{border-color:#9aa5b1}.wd-t.g{background:#4caf50;border-color:#4caf50}.wd-t.y{background:#d6a92c;border-color:#d6a92c}.wd-t.b{background:#4a5563;border-color:#4a5563}.wd-kb{display:grid;gap:4px;margin:8px auto 0;width:100%;max-width:340px}.wd-kr{display:flex;gap:3px;justify-content:center}#hud #card .wd-k{flex:1;min-width:0;max-width:34px;min-height:38px;padding:0;border:0;border-radius:5px;background:#8995a3;color:#fff;font:700 15px/1 sans-serif;box-shadow:none}#hud #card .wd-k.wide{max-width:48px;flex:1.3;font-size:12px}#hud #card .wd-k.g{background:#4caf50}#hud #card .wd-k.y{background:#d6a92c}#hud #card .wd-k.b{background:#3a424d;color:#9aa5b1}.wd-s{text-align:center;font-size:13px;min-height:18px}.wd-md{display:flex;gap:4px;justify-content:center}#hud #card .wd-md button{min-height:30px;padding:2px 10px}#hud #card .wd-md button.sel{background:#ffd447;color:#222}"; document.head.append(s); }
    if (!keyOn) { keyOn = true; addEventListener("keydown", onKey, true); }
    const done = st.day === today();
    card.innerHTML = `<h2>🔠 ${L("캠퍼스 낱말 맞히기", "Campus word guess")}</h2><div class="fact"><small>${G.E ? "Guess the 5-letter campus word in six tries. Green: right spot. Yellow: in the word. Grey: not there." : "학교 생활 낱말을 자모 여섯 칸으로. ㄲ은 ㄱㄱ, ㅐ는 ㅏㅣ, ㅘ는 ㅗㅏ처럼 나눠 쓴다. 초록은 자리까지, 노랑은 들어 있음."}</small></div><div class="wd-md"></div><div class="wd-s"></div><div class="wd-g"></div><div class="wd-kb"></div><div class="row"></div>`;
    const md = card.querySelector(".wd-md");
    [[L(done ? "오늘의 낱말 ✓" : "오늘의 낱말", done ? "Daily ✓" : "Daily"), true], [L("연습", "Practice"), false]].forEach(([t, d]) => { const b = document.createElement("button"); b.type = "button"; b.className = "ghost" + (G.daily === d || (!G.daily && !d) ? " sel" : ""); b.textContent = t; b.disabled = d && done; b.onclick = () => start({ daily: d }); md.append(b); });
    const g = card.querySelector(".wd-g"); for (let y = 0; y < TRIES; y++) { const r = document.createElement("div"); r.className = "wd-r"; for (let i = 0; i < G.n; i++) { const t = document.createElement("span"); t.className = "wd-t"; r.append(t); } g.append(r); }
    const kb = card.querySelector(".wd-kb"), rows = G.E ? KB_EN : KB_KO;
    rows.forEach((keys, ri) => { const r = document.createElement("div"); r.className = "wd-kr";
      const mk = (k, lab, fn) => { const b = document.createElement("button"); b.type = "button"; b.className = "wd-k"; b.dataset.k = k; b.textContent = lab; b.onclick = fn; r.append(b); };
      if (ri === 2) mk("enter", L("확인", "Enter"), enter);
      for (const k of keys) mk(k, k, () => type(k));
      if (ri === 2) mk("back", "⌫", back);
      kb.append(r); });
    const row = card.querySelector(".row");
    const x = document.createElement("button"); x.type = "button"; x.id = "c-close"; x.textContent = L("닫기", "Close"); x.onclick = () => { G = null; K.closeCard(); }; row.append(x);
    paint(); card.hidden = false;
  }
  K.onBuilt(() => {
    if (K.fun) K.fun.add({ id: "wordle", icon: "🔠", t: ["캠퍼스 낱말 맞히기", "Campus word guess"], d: ["여섯 번 안에 오늘의 낱말 맞히기", "Guess the word of the day in six tries"], cat: "daily", fn: () => start({ daily: st.day !== today() }), badge: () => st.day === today() ? "✓" : L("오늘", "Today") });
  });
  K.wordle = { start, type, back, enter, jamo, judge, get game() { return G; }, get state() { return st; }, KO, EN };
})();
