/* campus-chosung.js: 초성 퀴즈. 우리 학교 건물 이름(K.buildings)과 캠퍼스 낱말의 초성(영어판은 첫 글자와 빈칸)을 보고 답을 쳐 넣는다. 다섯 문제, 문제마다 40초.
   💡 힌트는 글자 하나를 연다(점수 깎임). 맞히면 남은 초 + 10점(힌트마다 -8), 힌트 없이 이어 맞히면 2연속부터 +5씩 더. 띄어쓰기는 보지 않는다. 학교 건물이 적으면 캠퍼스 낱말로 채운다.
   하루 첫 판 XP(최대 60), 다섯 문제 다 맞히면 하루 코인 1. DOM만 쓴다. 저장 "<학교id>.chosung" {best, day, coin} .
   API: K.chosung {start(seed), answer(s), hint(), skip(), cho(s), words(), game, state} . 이벤트 K.emit("chosung", {score, right}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".chosung", Q = 5, TL = 40;
  const CH = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";
  const WORDS = [["도서관", "Library"], ["학생식당", "Cafeteria"], ["기숙사", "Dormitory"], ["수강신청", "Registration"], ["중간고사", "Midterm"], ["기말고사", "Final exam"], ["동아리", "Club"], ["축제", "Festival"], ["셔틀버스", "Shuttle bus"], ["졸업식", "Graduation"], ["장학금", "Scholarship"], ["강의실", "Classroom"], ["과제", "Assignment"], ["시간표", "Timetable"], ["학생증", "Student ID"], ["운동장", "Playground"], ["새내기", "Freshman"], ["엠티", "Retreat"], ["팀플", "Team project"], ["공강", "Free period"], ["출석", "Attendance"], ["교양", "Liberal arts"], ["전공", "Major"], ["학점", "Credits"], ["휴학", "Leave of absence"], ["벚꽃", "Cherry blossom"], ["자판기", "Vending machine"], ["열람실", "Reading room"]];
  let st = { best: 0, day: "", coin: "" }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let G = null, css = false, iv = 0;
  const en = () => I18N.lang === "en";
  function cho(s) { return [...s].map(c => { const k = c.charCodeAt(0) - 0xac00; return k >= 0 && k < 11172 ? CH[Math.floor(k / 588)] : c; }).join(""); }
  const norm = s => String(s).replace(/\s+/g, "").toLowerCase();
  function words() {
    const out = [], seen = new Set();
    for (const B of K.buildings || []) { const n = B.b && B.b.n, e = B.b && B.b.en; if (!n || !B.b.in) continue; const ko = n.replace(/\s+/g, " ").trim(); if (!/^[가-힣 ]{3,10}$/.test(ko) || seen.has(ko)) continue; if (en() && !(e && /^[A-Za-z .]{4,24}$/.test(e))) continue; seen.add(ko); out.push([ko, e || ko, 1]); }
    return out;
  }
  function rng(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function start(seed) {
    const r = rng(seed == null ? (Date.now() & 0xffffff) : seed), bw = words().sort(() => r() - .5).slice(0, 3), gw = WORDS.map(w => [w[0], w[1], 0]).sort(() => r() - .5), qs = bw.concat(gw).slice(0, Q).sort(() => r() - .5);
    G = { qs, i: 0, score: 0, right: 0, open: new Set(), hints: 0, left: TL, over: false, msg: "" }; draw(); tickOn(); return G;
  }
  const ans = q => en() ? q[1] : q[0];
  function shown(q) {
    const a = ans(q); return [...a].map((c, k) => c === " " ? " " : G.open.has(k) ? c : en() ? (k === 0 || a[k - 1] === " " ? c : "_") : cho(c)).join("");
  }
  function next(ok) {
    const q = G.qs[G.i]; if (ok) { G.streak = G.hints ? 0 : (G.streak || 0) + 1; const sb = G.streak >= 2 ? (G.streak - 1) * 5 : 0, p = Math.max(5, G.left + 10 - G.hints * 8) + sb; G.score += p; G.right++; G.msg = L(`⭕ 정답! +${p}`, `⭕ Correct! +${p}`) + (sb ? L(` (힌트 없이 ${G.streak}연속 +${sb})`, ` (${G.streak} in a row, no hints +${sb})`) : ""); K.audio?.blip?.(990, .04); } else { G.streak = 0; G.msg = L(`정답은 "${q[0]}"`, `It was "${q[1]}"`); K.audio?.blip?.(200, .04); }
    G.i++; G.open = new Set(); G.hints = 0; G.left = TL; if (G.i >= G.qs.length) return finish(); draw();
  }
  function answer(s) { if (!G || G.over) return null; const ok = norm(s) === norm(ans(G.qs[G.i])); if (ok) next(true); else { G.msg = L("❌ 땡! 다시", "❌ Nope, try again"); K.audio?.blip?.(260, .02); paint(); } return ok; }
  function hint() { if (!G || G.over) return -1; const a = ans(G.qs[G.i]), hid = [...a].map((c, k) => k).filter(k => a[k] !== " " && !G.open.has(k)); if (hid.length <= 1) return -1; const k = hid[Math.floor(Math.random() * hid.length)]; G.open.add(k); G.hints++; paint(); return k; }
  function skip() { if (G && !G.over) next(false); }
  function finish() {
    G.over = true; clearInterval(iv); const sc = G.score, td = new Date().toDateString();
    let msg = L(`🔡 초성 퀴즈 ${G.right}/${Q}, ${sc}점`, `🔡 Initials quiz ${G.right}/${Q}, ${sc} pts`); if (sc > st.best) { st.best = sc; if (sc) msg += L(" (최고)", " (best)"); }
    if (st.day !== td && G.right > 0) { st.day = td; const xp = Math.min(60, 10 + G.right * 10); K.rpg.addXP(xp, L("초성 퀴즈", "Initials quiz")); msg += ` +${xp} XP`; }
    if (G.right === Q && st.coin !== td && K.gacha) { st.coin = td; K.gacha.give(1); msg += L(", 코인 1", ", 1 coin"); }
    save(); K.toast(msg, G.right === Q); K.emit("chosung", { score: sc, right: G.right }); draw();
  }
  function tickOn() { clearInterval(iv); iv = setInterval(() => { const c = document.getElementById("card"); if (!G || G.over || !c || c.hidden || !c.querySelector(".cs-q")) { clearInterval(iv); return; } if (--G.left <= 0) next(false); else paint(); }, 1000); }
  function paint() {
    const card = document.getElementById("card"); if (!card || !G || !card.querySelector(".cs-q")) return; if (G.over) return;
    const q = G.qs[G.i]; card.querySelector(".cs-q").textContent = shown(q); card.querySelector(".cs-k").textContent = q[2] ? L("우리 학교 건물", "A building on campus") : L("캠퍼스 낱말", "Campus word");
    card.querySelector(".cs-s").textContent = L(`${G.i + 1}/${Q}번  ⏱ ${G.left}초  ${G.score}점`, `Q${G.i + 1}/${Q}  ⏱ ${G.left}s  ${G.score} pts`); card.querySelector(".cs-m").textContent = G.msg;
  }
  function draw() {
    const card = document.getElementById("card"); if (!card || !G) return;
    if (!css) { css = true; const s = document.createElement("style"); s.textContent = ".cs-q{text-align:center;font:700 30px/1.3 sans-serif;letter-spacing:6px;color:#ffd447;margin:8px 0 2px;word-break:keep-all}.cs-k,.cs-s,.cs-m{text-align:center;font-size:12.5px;opacity:.85}.cs-m{min-height:18px;color:#8fd19e}.cs-f{display:flex;gap:6px;margin:6px 0}.cs-in{flex:1;min-width:0;padding:8px 10px;border-radius:8px;border:1px solid rgba(255,255,255,.25);background:rgba(0,0,0,.3);color:inherit;font:inherit;font-size:16px}"; document.head.append(s); }
    if (G.over) { card.innerHTML = `<h2>🔡 ${L("초성 퀴즈", "Initials quiz")}</h2><div class="fact"><b>${G.right}/${Q}</b> ${L(`${G.score}점, 최고 ${st.best}`, `${G.score} pts, best ${st.best}`)}<br><small>${G.msg}</small></div><div class="row"></div>`; }
    else card.innerHTML = `<h2>🔡 ${L("초성 퀴즈", "Initials quiz")}</h2><div class="cs-k"></div><div class="cs-q"></div><div class="cs-s"></div><div class="cs-m"></div><form class="cs-f"><input class="cs-in" autocomplete="off" enterkeyhint="done" placeholder="${L("정답 쓰기", "Type the answer")}"><button type="submit">${L("확인", "Go")}</button></form><div class="row"></div>`;
    const row = card.querySelector(".row");
    if (!G.over) {
      const f = card.querySelector(".cs-f"), inp = card.querySelector(".cs-in"); inp.onkeydown = inp.onkeyup = e => e.stopPropagation();
      f.onsubmit = e => { e.preventDefault(); if (answer(inp.value)) return; inp.select(); };
      const h = document.createElement("button"); h.type = "button"; h.className = "ghost"; h.textContent = L("💡 힌트", "💡 Hint"); h.onclick = () => { hint(); }; row.append(h);
      const sk = document.createElement("button"); sk.type = "button"; sk.className = "ghost"; sk.textContent = L("넘기기", "Skip"); sk.onclick = skip; row.append(sk);
    } else { const a = document.createElement("button"); a.type = "button"; a.textContent = L("다시", "Again"); a.onclick = () => start(); row.append(a); }
    const c = document.createElement("button"); c.type = "button"; c.id = "c-close"; c.textContent = L("닫기", "Close"); c.onclick = () => { clearInterval(iv); G = null; K.closeCard(); }; row.append(c);
    paint(); card.hidden = false; if (!G.over) setTimeout(() => { const i = card.querySelector(".cs-in"); if (i && matchMedia("(pointer:fine)").matches) i.focus(); }, 50);
  }
  K.onBuilt(() => {
    if (K.fun) K.fun.add({ id: "chosung", icon: "🔡", t: ["초성 퀴즈", "Initials quiz"], d: ["우리 학교 건물과 캠퍼스 낱말 초성 맞히기", "Guess campus buildings and words from their initials"], cat: "mini", fn: () => start(), badge: () => st.day === new Date().toDateString() ? (st.best ? L(`최고 ${st.best}`, `Best ${st.best}`) : "✓") : L("오늘 XP", "XP today") });
  });
  K.chosung = { start, answer, hint, skip, cho, words, get game() { return G; }, get state() { return st; } };
})();
