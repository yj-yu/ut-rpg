/* campus-daily.js: 오늘의 도전 세 가지. 게임 날짜(K.clock.day)가 바뀌면 새로 뽑는다.
   이벤트(visit, meal, pet, photo, 차 타기, 걸은 거리)를 세고, 다 깨면 보너스. 🎯 버튼과 HUD 한 줄로 보여 준다. */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".daily";
  const POOL = [
    { id: "visit3", ev: "visit", goal: 3, xp: 40, t: ["건물 세 곳 들르기", "Visit 3 buildings"] },
    { id: "new1", ev: "newvisit", goal: 1, xp: 50, t: ["처음 가 보는 건물 하나", "Find 1 new building"] },
    { id: "meal1", ev: "meal", goal: 1, xp: 30, t: ["학식 한 끼 먹기", "Eat a cafeteria meal"] },
    { id: "pet2", ev: "pet", goal: 2, xp: 40, t: ["고양이 두 번 쓰다듬기", "Pet cats twice"] },
    { id: "photo1", ev: "photo", goal: 1, xp: 30, t: ["캠퍼스 사진 한 장 찍기", "Take a campus photo"] },
    { id: "walk500", ev: "walk", goal: 500, xp: 40, t: ["걸어서 500m 산책", "Walk 500 m"] },
    { id: "drive1", ev: "drive", goal: 1, xp: 30, t: ["차 한 번 몰아 보기", "Drive a car once"] },
    { id: "talk2", ev: "talk", goal: 2, xp: 30, t: ["지나가는 사람 둘과 이야기", "Chat with 2 passersby"] },
    { id: "errand1", ev: "errand", goal: 1, xp: 50, t: ["부탁 하나 들어주기", "Finish a favor"] },
    { id: "lecture2", ev: "lecture", goal: 2, xp: 40, t: ["강의동 두 곳 들르기", "Visit 2 lecture halls"] }
  ];
  let st = { day: -1, ids: [], n: {}, bonus: 0 }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  const day = () => K.clock ? K.clock.day : Math.floor(Date.now() / 864e5);
  function roll() {
    const d = day(); if (st.day === d && st.ids.length) return;
    const order = POOL.map((q, i) => [((d + 7) * 2654435761 + i * 40503) % 1000, q.id]).sort((a, b) => a[0] - b[0]);
    st = { day: d, ids: order.slice(0, 3).map(o => o[1]), n: {}, bonus: 0 }; save(); render();
  }
  const list = () => st.ids.map(id => POOL.find(q => q.id === id)).filter(Boolean);
  function bump(ev, n) {
    roll(); let changed = false;
    for (const q of list()) {
      if (q.ev !== ev) continue;
      const before = st.n[q.id] || 0; if (before >= q.goal) continue;
      st.n[q.id] = Math.min(q.goal, before + (n || 1)); changed = true;
      if (st.n[q.id] >= q.goal) { K.toast(L(`🎯 오늘의 도전 완료: ${q.t[0]}`, `🎯 Daily done: ${q.t[1]}`), true); K.rpg.addXP(q.xp, L("오늘의 도전", "Daily challenge")); }
    }
    if (changed && !st.bonus && list().every(q => (st.n[q.id] || 0) >= q.goal)) { st.bonus = 1; K.toast(L("🏅 오늘의 도전 셋 다 깼다! 보너스 100 XP", "🏅 All three dailies done! Bonus 100 XP"), true); K.rpg.addXP(100, L("오늘의 도전 보너스", "Daily bonus")); }
    if (changed) { save(); render(); }
  }
  let el = null;
  function render() {
    if (!el) return;
    el.replaceChildren();
    const h = document.createElement("b"); h.textContent = L("오늘의 도전", "Today's challenges"); el.append(h);
    for (const q of list()) {
      const n = st.n[q.id] || 0, done = n >= q.goal, r = document.createElement("div");
      r.textContent = (done ? "✓ " : "○ ") + L(q.t[0], q.t[1]) + (q.goal > 1 && !done ? `  ${q.ev === "walk" ? Math.floor(n) + "/" + q.goal + "m" : n + "/" + q.goal}` : "");
      if (done) r.style.opacity = ".55"; el.append(r);
    }
  }
  K.daily = { bump, get state() { return st; }, list };
  K.on("visit", e => { bump("visit"); if (e && e.first) bump("newvisit"); if (e && e.B && e.B.b.k === "lecture") bump("lecture"); });
  K.on("meal", () => bump("meal")); K.on("pet", () => bump("pet")); K.on("photo", () => bump("photo"));
  K.on("talk", () => bump("talk")); K.on("errand", e => { if (e && e.ok) bump("errand"); });
  K.onBuilt(() => {
    const hud = document.getElementById("hud");
    el = document.createElement("section"); el.id = "daily"; el.className = "panel daily"; el.hidden = true;
    hud && hud.append(el);
    const m = document.getElementById("menu");
    if (m) K.addButton("daily", "🎯", L("오늘의 도전", "Daily"), () => { el.hidden = !el.hidden; });
    roll(); render();
  });
  let lx = null, lz = null, walked = 0, wasDriving = false, t = 0;
  K.onFrame((dt, end) => {
    if (!end || (t += dt) < .5) return; t = 0;
    const P = K.player; if (!P) return;
    const driving = !!K.vehicles?.active;
    if (driving && !wasDriving) bump("drive"); wasDriving = driving;
    if (lx !== null && !driving) { const d = Math.hypot(P.pos.x - lx, P.pos.z - lz); if (d < 20) walked += d; }
    lx = P.pos.x; lz = P.pos.z;
    if (walked >= 10) { bump("walk", walked); walked = 0; }
    if (K.clock && K.clock.day !== st.day) roll();
  });
})();
