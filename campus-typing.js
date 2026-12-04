/* campus-typing.js: 과제 마감 타자. 마감 60초 전, 화면에 뜨는 짧은 문장을 그대로 쳐서 과제를 낸다. 맞게 친 문장마다 글자 수만큼 점수,
   한 문장을 다 맞히면 다음 문장. 친 만큼 초록으로, 틀린 자리는 빨갛게. 한 번에 맞힌 문장은 2초 더. 한 판에 같은 문장은 다시 안 나온다. 한글 조합 중에는 판정하지 않고(compositionend 뒤에) 비교한다. 영어판은 영어 문장.
   하루 첫 판 점수로 XP(최대 80), 최고 타수(분당 글자) 기록. 놀거리 미니게임 탭. DOM만 쓴다.
   저장 "<학교id>.typing" {best, day} . API: K.typing {start({fast}), submit(text), stop(), game, state} . 이벤트 K.emit("typing", {cpm}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".typing", TIME = 60;
  const LINES = [
    ["과제는 미리미리", "Start homework early"], ["도서관 자리 맡아 줘", "Save me a library seat"], ["오늘 학식 뭐 나와", "What's on the cafeteria menu"],
    ["셔틀 놓치면 걸어가자", "If we miss the shuttle we walk"], ["조별과제 회의는 저녁 일곱 시", "Group meeting at seven tonight"], ["출석 부를 때 대답하기", "Answer when they call the roll"],
    ["시험 범위는 중간 이후", "The exam covers after the midterm"], ["캠퍼스 고양이 간식 챙기기", "Bring treats for the campus cat"], ["보고서 마감은 자정까지", "The report is due at midnight"],
    ["우산 챙겨 비 온대", "Bring an umbrella, rain is coming"], ["동아리 방에서 만나", "Meet me at the club room"], ["교수님 면담은 수요일", "Office hours are on Wednesday"],
    ["발표 자료 마지막 장 확인", "Check the last slide of the deck"], ["기숙사 통금 전에 들어가기", "Get back before dorm curfew"], ["수강신청은 아홉 시 정각", "Course registration opens at nine sharp"],
    ["노트북 충전기 어디 뒀더라", "Where did I leave my laptop charger"], ["엠티 회비는 내일까지", "Retreat fees are due tomorrow"], ["열람실은 조용히", "Quiet in the reading room"],
    ["실험 보고서 그래프 다시 그리기", "Redraw the graphs in the lab report"], ["비 오는 날 정문 앞 붕어빵", "Fish bread by the main gate on a rainy day"], ["중간고사 끝나면 치킨", "Fried chicken after midterms"],
    ["택배는 기숙사 일 층", "Parcels are on the dorm ground floor"], ["팀장은 사다리 타기로", "We pick the team lead by ladder game"], ["학생증 두고 왔다", "I left my student ID at home"],
    ["축제 공연 줄 서기", "Line up for the festival show"], ["졸업 사진 찍는 날", "Graduation photo day"], ["첫 수업은 아홉 시", "First class is at nine"]
  ];
  let st = { best: 0, day: "" }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let G = null, timer = 0, css = false;
  const pick = () => { if (!G) return 0; let free = LINES.map((_, i) => i).filter(i => !G.used.includes(i) && i !== G.i); if (!free.length) { G.used = [G.i]; free = LINES.map((_, i) => i).filter(i => i !== G.i); } const i = free[Math.floor(Math.random() * free.length)]; G.used.push(i); return i; };
  const target = () => L(LINES[G.i][0], LINES[G.i][1]);
  function start(opt) {
    stop(true); G = { i: -1, used: [], chars: 0, done: 0, clean: 0, errs: 0, dirty: false, left: TIME, over: false, fast: !!(opt && opt.fast), t0: performance.now() }; G.i = pick();
    let last = performance.now();
    timer = setInterval(() => { if (!G || G.over) return; const now = performance.now(); G.left -= (now - last) / 1000 * (G.fast ? 10 : 1); last = now; const t = document.querySelector("#card .ty-t"); if (t) t.textContent = `⏱ ${Math.max(0, Math.ceil(G.left))}`; if (G.left <= 0) end(); }, 200);
    draw(); return G;
  }
  const norm = s => String(s || "").replace(/\s+/g, " ").trim();
  function submit(text) {
    if (!G || G.over) return false; const want = norm(target()), got = norm(text);
    if (got !== want) { if (want.startsWith(got)) { hl(got); return false; } const inp = document.querySelector("#card .ty-in"); if (inp) inp.classList.add("bad"); if (!G.dirty) { G.dirty = true; G.errs++; } hl(got); return false; }
    G.chars += want.replace(/ /g, "").length; G.done++; G.bonus = 0;
    if (!G.dirty) { G.clean++; G.left += 2; G.bonus = 2; K.audio?.blip?.(990, .05); } else K.audio?.blip?.(760, .04);
    G.dirty = false; G.i = pick(); draw(); return true;
  }
  function end() {
    if (!G || G.over) return; G.over = true; clearInterval(timer); timer = 0;
    const mins = Math.max(.1, (TIME - Math.max(0, G.left)) / 60), cpm = Math.round(G.chars / (G.fast ? 1 : mins)), today = new Date().toDateString();
    G.cpm = cpm; let msg = L(`⌨️ 제출 완료! ${G.done}문장, 분당 ${cpm}타`, `⌨️ Submitted! ${G.done} lines, ${cpm} chars a minute`);
    if (cpm > st.best && G.done) { st.best = cpm; msg += L(" (최고)", " (best)"); }
    if (st.day !== today && G.done) { st.day = today; const xp = Math.min(80, 15 + G.done * 8); K.rpg.addXP(xp, L("과제 마감 타자", "Deadline typing")); msg += ` +${xp} XP`; }
    save(); K.toast(msg, G.done >= 6); K.emit("typing", { cpm }); draw();
  }
  function stop(silent) { if (timer) clearInterval(timer); timer = 0; if (G && !G.over && !silent && G.done) end(); G = null; }
  function hl(got) {
    const q = document.querySelector("#card .ty-q"); if (!q || !G || G.over) return; const want = target(); let n = 0;
    while (n < got.length && n < want.length && got[n] === want[n]) n++;
    const esc = t => t.replace(/[&<>]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
    q.innerHTML = `<b>${esc(want.slice(0, n))}</b>${n < got.length ? `<span class="ty-bad">${esc(want.slice(n, n + 1) || " ")}</span>${esc(want.slice(n + 1))}` : esc(want.slice(n))}`;
  }
  function draw() {
    const card = document.getElementById("card"); if (!card || !G) return;
    if (!css) { css = true; const s = document.createElement("style"); s.textContent = ".ty-top{display:flex;justify-content:space-between;font-size:13px;opacity:.9}.ty-q{margin:10px 0 6px;padding:10px;border-radius:10px;background:rgba(255,255,255,.08);font-size:18px;text-align:center;word-break:keep-all}#hud #card .ty-in,.ty-in{width:100%;box-sizing:border-box;padding:9px 10px;border-radius:9px;border:2px solid rgba(255,255,255,.25);font:16px system-ui;background:#fff;color:#111}.ty-in.bad{border-color:#e0533c}.ty-q b{color:#7ee08f;font-weight:600}.ty-q .ty-bad{color:#ff8a78;text-decoration:underline}.ty-b{color:#7ee08f;font-size:13px;text-align:center;min-height:16px}.ty-r{text-align:center;font-size:13px;line-height:1.6;margin:6px 0;color:#cfe3f5}"; document.head.append(s); }
    card.innerHTML = `<h2>⌨️ ${L("과제 마감 타자", "Deadline typing")}</h2><div class="ty-top"><span class="ty-t">⏱ ${Math.max(0, Math.ceil(G.left))}</span><span>${L(`${G.done}문장 제출, 최고 분당 ${st.best}타`, `${G.done} lines in, best ${st.best} cpm`)}</span></div><div class="ty-q"></div><div class="ty-b">${!G.over && G.bonus ? L(`✨ 한 번에 맞힘! +${G.bonus}초 (${G.clean}번째)`, `✨ Clean line! +${G.bonus}s (${G.clean} so far)`) : ""}</div>${G.over ? `<div class="ty-r">${L(`${G.done}문장, 분당 ${G.cpm}타<br>한 번에 맞힌 문장 ${G.clean}, 고쳐 친 문장 ${G.errs}`, `${G.done} lines, ${G.cpm} cpm<br>Clean lines ${G.clean}, fixed lines ${G.errs}`)}</div>` : ""}${G.over ? "" : `<input class="ty-in" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="send">`}<div class="row"></div>`;
    card.querySelector(".ty-q").textContent = G.over ? L("마감! 수고했다.", "Deadline! Nice work.") : target();
    const inp = card.querySelector(".ty-in");
    if (inp) {
      let comp = false;
      inp.addEventListener("keydown", e => { e.stopPropagation(); if (e.key === "Enter" && !comp) { submit(inp.value); } });
      inp.addEventListener("keyup", e => e.stopPropagation());
      inp.addEventListener("compositionstart", () => { comp = true; });
      inp.addEventListener("compositionend", () => { comp = false; setTimeout(() => { if (G && !G.over) submit(inp.value); }, 0); });
      inp.addEventListener("input", () => { inp.classList.remove("bad"); if (!comp) submit(inp.value); });
      setTimeout(() => inp.focus(), 30);
    }
    const row = card.querySelector(".row");
    if (G.over) { const a = document.createElement("button"); a.type = "button"; a.textContent = L("한 판 더", "Again"); a.onclick = () => start(); row.append(a); }
    const c = document.createElement("button"); c.type = "button"; c.id = "c-close"; c.textContent = L("닫기", "Close"); c.onclick = () => { stop(); K.closeCard(); }; row.append(c);
    card.hidden = false;
  }
  K.onBuilt(() => {
    if (K.fun) K.fun.add({ id: "typing", icon: "⌨️", t: ["과제 마감 타자", "Deadline typing"], d: ["60초 안에 문장을 쳐서 과제 내기", "Type the lines to hand it in within 60 seconds"], cat: "mini", fn: () => start(), badge: () => st.day === new Date().toDateString() ? "" : L("오늘 XP", "XP today") });
  });
  K.typing = { start, submit, stop, end, target: () => G ? target() : "", get game() { return G; }, get state() { return st; } };
})();
