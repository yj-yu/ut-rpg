/* campus-sugang.js: 수강신청 미니게임. 🎮 놀거리에서 연다. 09:59:55부터 시계가 흐르고, 10시 정각에 접속 대기 화면을 지나
   과목표가 열린다. 자리 수가 눈앞에서 줄어드는 동안 장바구니에 담긴 다섯 과목을 빨리 눌러 잡는다. 다섯 다 잡으면 "올클".
   과목 이름은 지어낸 일반 과목, 교수 이름 없음. 잡은 과목마다 하루 한 번 XP(최대 100), 올클이면 코인 3과 업적(sugangall).
   저장 "<학교id>.sugang" {best, plays, all, day, xp} . API: K.sugang {open(), start(opt), pick(i), game, state} . 이벤트 K.emit("sugang", {got, all}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".sugang";
  // [이름, 영어, 인기(자리가 빨리 찬다)]
  const POOL = [["글쓰기의 기초", "Writing Basics", 1], ["미적분학 1", "Calculus 1", .6], ["교양 배드민턴", "Badminton (elective)", 1.6], ["와인과 문화", "Wine and Culture", 2],
    ["컴퓨터의 개념", "Concepts of Computing", 1.1], ["대학 영어", "College English", .7], ["영화로 보는 역사", "History through Film", 1.8], ["일반화학 실험", "General Chemistry Lab", .8],
    ["심리학 개론", "Intro to Psychology", 1.5], ["통계학의 이해", "Understanding Statistics", .9], ["요가와 명상", "Yoga and Meditation", 1.9], ["창업 아이디어 실습", "Startup Idea Studio", 1.2]];
  let st = { best: 0, plays: 0, all: 0, day: "", xp: 0 }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let G = null, timer = 0;
  const card = () => document.getElementById("card");
  function start(opt = {}) {
    const c = card(); if (!c) return null; clearInterval(timer);
    const list = POOL.slice().sort(() => Math.random() - .5).slice(0, 8);
    const wish = list.slice().sort(() => Math.random() - .5).slice(0, 5);
    G = { list: list.map(p => ({ p, seats: 20 + Math.floor(Math.random() * 25), got: false, wish: wish.includes(p) })), t: opt.fast ? 0 : -5, phase: "clock", queue: 0, msg: "", got: 0, end: 0 };
    G.queue = 800 + Math.floor(Math.random() * 1500);
    st.plays++; save();
    c.innerHTML = `<h2>📝 ${L("수강신청", "Course registration")}</h2><div class="sg-clock"></div><div class="fact sg-msg"></div><div class="sg-grid"></div><div class="row"></div>`;
    const x = document.createElement("button"); x.type = "button"; x.id = "c-close"; x.className = "ghost"; x.textContent = L("그만두기", "Give up"); x.onclick = () => { finish(true); K.closeCard(); }; c.querySelector(".row").append(x);
    c.hidden = false; render();
    timer = setInterval(step, 100);
    return G;
  }
  function step() {
    const c = card(); if (!G || !c || c.hidden || !c.querySelector(".sg-clock")) { clearInterval(timer); if (G && !G.end) finish(true); return; }
    G.t += .1;
    if (G.phase === "clock" && G.t >= 0) { G.phase = "queue"; }
    if (G.phase === "queue") { G.queue = Math.max(0, G.queue - 180 - Math.floor(Math.random() * 220)); if (!G.queue) { G.phase = "open"; G.open = G.t; } }
    if (G.phase === "open") {
      G.list.forEach(o => { if (o.seats > 0 && Math.random() < .3 * o.p[2]) o.seats = Math.max(0, o.seats - (Math.random() < .4 ? 2 : 1)); }); // 인기 과목은 3~5초, 덜 붐비는 과목은 10초 넘게
      if (G.t - G.open > 14 || G.list.every(o => !o.wish || o.got || o.seats === 0)) return finish(false);
    }
    render();
  }
  function render() {
    const c = card(); if (!c || !G) return; const ck = c.querySelector(".sg-clock"); if (!ck) return;
    const sec = Math.floor(G.t), s = 60 + sec, hh = sec < 0 ? "09" : "10", mm = sec < 0 ? "59" : "00", ss = String(sec < 0 ? s : sec).padStart(2, "0");
    ck.textContent = `${hh}:${mm}:${ss}`;
    const msg = c.querySelector(".sg-msg"), grid = c.querySelector(".sg-grid");
    if (G.phase === "clock") { msg.textContent = L("장바구니 다섯 과목을 노리자. 10시 정각에 열린다.", "Your cart has five courses. It opens at 10:00 sharp."); grid.innerHTML = ""; G.list.filter(o => o.wish).forEach(o => { const d = document.createElement("div"); d.className = "sg-w"; d.textContent = "🛒 " + L(o.p[0], o.p[1]); grid.append(d); }); return; }
    if (G.phase === "queue") { msg.textContent = L(`접속 대기 중... 앞에 ${G.queue.toLocaleString()}명`, `In the queue... ${G.queue.toLocaleString()} people ahead of you`); grid.innerHTML = ""; return; }
    msg.textContent = G.msg || L(`잡은 과목 ${G.got}/5`, `Courses secured ${G.got}/5`);
    if (!grid.children.length || grid.firstChild.className === "sg-w") {
      grid.innerHTML = "";
      G.list.forEach((o, i) => { const b = document.createElement("button"); b.type = "button"; b.className = "sg-c"; b.innerHTML = "<b></b><small></small>"; b.onclick = () => pick(i); grid.append(b); });
    }
    G.list.forEach((o, i) => { const b = grid.children[i]; if (!b) return; b.querySelector("b").textContent = (o.wish ? "🛒 " : "") + L(o.p[0], o.p[1]); b.querySelector("small").textContent = o.got ? L("신청 완료", "Registered") : o.seats ? L(`남은 자리 ${o.seats}`, `${o.seats} seats left`) : L("정원 마감", "Full"); b.className = "sg-c" + (o.got ? " ok" : !o.seats ? " full" : o.wish ? " wish" : ""); });
  }
  function pick(i) {
    if (!G || G.phase !== "open" || G.end) return false; const o = G.list[i]; if (!o || o.got) return false;
    if (!o.wish) { G.msg = L("장바구니에 없는 과목이다!", "That one isn't in your cart!"); render(); return false; }
    if (!o.seats) { G.msg = L("😭 정원이 다 찼다...", "😭 Already full..."); render(); return false; }
    o.got = true; o.seats--; G.got++; G.msg = L(`✅ ${o.p[0]} 신청 완료!`, `✅ ${o.p[1]} registered!`); K.audio?.blip?.(700 + G.got * 80, .05); render(); return true;
  }
  function finish(quit) {
    if (!G || G.end) return; G.end = 1; clearInterval(timer);
    const got = G.got, all = got === 5, today = new Date().toDateString();
    if (st.day !== today) { st.day = today; st.xp = 0; }
    const xp = Math.max(0, Math.min(100 - st.xp, got * 20)); st.xp += xp; if (got > st.best) st.best = got; if (all) st.all++; save();
    if (xp) K.rpg.addXP(xp, L("수강신청", "Course registration")); if (all && K.gacha) K.gacha.give(3);
    if (!quit) {
      const c = card(), msg = c && c.querySelector(".sg-msg");
      const t = all ? L("🎉 올클! 다섯 과목 모두 잡았다. 코인 3개", "🎉 Clean sweep! All five courses secured. 3 coins") : got ? L(`이번 학기는 ${got}과목. 정정 기간을 노려 보자`, `${got} courses this term. There's always the add/drop period`) : L("한 과목도 못 잡았다... 다음엔 꼭", "Not a single course... next time for sure");
      if (msg) msg.textContent = t + (xp ? ` +${xp} XP` : "");
      K.toast(t + (xp ? ` +${xp} XP` : ""), all);
      const row = c && c.querySelector(".row");
      if (row) { const b = document.createElement("button"); b.type = "button"; b.textContent = L("🔁 다시", "🔁 Again"); b.onclick = () => start(); row.prepend(b); const x = row.querySelector("#c-close"); if (x) { x.textContent = L("닫기", "Close"); x.onclick = () => K.closeCard(); } }
    }
    K.emit("sugang", { got, all });
  }
  function open() {
    const c = card(); if (!c) return;
    c.innerHTML = `<h2>📝 ${L("수강신청", "Course registration")}</h2><div class="fact">${L("10시 정각, 접속 대기를 지나면 과목표가 열린다. 자리가 눈앞에서 줄어드는 동안 🛒 장바구니 과목 다섯 개를 빨리 눌러 잡자.", "At 10:00 sharp, once you're through the queue, the course list opens. Seats drain fast, so grab the five 🛒 cart courses quickly.")}</div><div class="fact"><small>${L(`최고 ${st.best}과목, 올클 ${st.all}번, ${st.plays}번 도전`, `Best ${st.best} courses, ${st.all} clean sweeps, ${st.plays} tries`)}</small></div><div class="row"></div>`;
    const row = c.querySelector(".row"), b = document.createElement("button"); b.type = "button"; b.textContent = L("📝 시작", "📝 Start"); b.onclick = () => start(); row.append(b);
    const x = document.createElement("button"); x.type = "button"; x.id = "c-close"; x.className = "ghost"; x.textContent = L("닫기", "Close"); x.onclick = () => K.closeCard(); row.append(x);
    c.hidden = false;
  }
  K.onBuilt(() => {
    const css = document.createElement("style");
    css.textContent = ".sg-clock{font:700 34px/1.2 ui-monospace,monospace;text-align:center;color:#ffd447;margin:4px 0}.sg-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:6px;margin:8px 0}.sg-w{padding:8px;border-radius:8px;background:#24313f;color:#e8eef5;font-size:13px}#hud #card .sg-c{display:flex;flex-direction:column;align-items:flex-start;gap:2px;min-height:52px;padding:6px 8px;text-align:left;background:#24313f;color:#e8eef5;border:2px solid #3e5368;box-shadow:none}#hud #card .sg-c b{font-size:13px}#hud #card .sg-c small{font-size:11px;opacity:.8}#hud #card .sg-c.wish{border-color:#ffd447}#hud #card .sg-c.ok{background:#1f4a2e;border-color:#56b06a}#hud #card .sg-c.full{opacity:.45}";
    document.head.append(css);
    if (K.fun) K.fun.add({ id: "sugang", icon: "📝", t: ["수강신청", "Course registration"], d: ["10시 정각, 장바구니 다섯 과목 잡기", "10:00 sharp: grab your five cart courses"], fn: open, badge: () => st.best ? `${st.best}/5` : "" });
  });
  K.sugang = { open, start, pick, finish, get game() { return G; }, get state() { return st; } };
})();
