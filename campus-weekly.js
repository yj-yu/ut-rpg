/* campus-weekly.js: 이번 주 도전과 레벨업 보상 상자.
   - 이번 주 도전: 실제 날짜의 주(월요일 시작)마다 큰 목표 셋. 하나에 150 XP, 셋 다 깨면 보상 상자 하나 더. 🎯 오늘의 도전 창 아래에 붙는다.
   - 보상 상자: 레벨이 오를 때마다 하나. 열면 XP 꾸러미, 코인 자석(2분), 황금 배지 나침반, 숨은 고양이 나침반 중 하나.
   저장 "<학교id>.weekly" {week, ids, n, bonus, chests} . API: K.weekly {state, list(), bump(ev, n), chest()} . */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".weekly";
  const POOL = [
    { id: "coin40", ev: "coin", goal: 40, t: ["코인 40개 줍기", "Collect 40 coins"] },
    { id: "medal2", ev: "medal", goal: 2, t: ["달리기 메달 두 개", "Win 2 race medals"] },
    { id: "hide3", ev: "hide", goal: 3, t: ["숨은 고양이 세 번 찾기", "Find the hidden cat 3 times"] },
    { id: "deliver12", ev: "deliver", goal: 12, t: ["야식 12건 배달", "Make 12 rush deliveries"] },
    { id: "visit15", ev: "visit", goal: 15, t: ["건물 15곳 들르기", "Visit 15 buildings"] },
    { id: "pet8", ev: "pet", goal: 8, t: ["고양이 여덟 번 쓰다듬기", "Pet cats 8 times"] },
    { id: "walk4k", ev: "walk", goal: 4000, t: ["걸어서 4km", "Walk 4 km"], m: true },
    { id: "photo6", ev: "photo", goal: 6, t: ["사진 여섯 장", "Take 6 photos"] },
    { id: "talk8", ev: "talk", goal: 8, t: ["사람 여덟 명과 이야기", "Chat with 8 people"] },
    { id: "errand3", ev: "errand", goal: 3, t: ["부탁 세 번 들어주기", "Finish 3 favors"] },
    { id: "meal4", ev: "meal", goal: 4, t: ["학식 네 끼", "Eat 4 cafeteria meals"] }
  ];
  // 월요일 기준 주 번호(실제 날짜)
  const week = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return Math.floor((d.getTime() / 864e5 + 3) / 7); };
  let st = { week: -1, ids: [], n: {}, bonus: 0, chests: 0 }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  function roll() {
    const w = week(); if (st.week === w && st.ids.length) return;
    const order = POOL.map((q, i) => [((w + 11) * 2654435761 + i * 69069 + window.SCHOOL.id.length) % 9973, q.id]).sort((a, b) => a[0] - b[0]);
    st = Object.assign(st, { week: w, ids: order.slice(0, 3).map(o => o[1]), n: {}, bonus: 0 }); save(); render();
  }
  const list = () => st.ids.map(id => POOL.find(q => q.id === id)).filter(Boolean);
  let pend = 0;
  function bump(ev, k) {
    roll(); let changed = false;
    for (const q of list()) {
      if (q.ev !== ev) continue;
      const b = st.n[q.id] || 0; if (b >= q.goal) continue;
      st.n[q.id] = Math.min(q.goal, b + (k == null ? 1 : k)); changed = true;
      if (st.n[q.id] >= q.goal) { K.toast(L(`📆 이번 주 도전 완료: ${q.t[0]} +150 XP`, `📆 Weekly done: ${q.t[1]} +150 XP`), true); K.rpg.addXP(150, L("이번 주 도전", "Weekly challenge")); }
    }
    if (changed && !st.bonus && list().every(q => (st.n[q.id] || 0) >= q.goal)) { st.bonus = 1; st.chests++; K.toast(L("📆 이번 주 도전을 다 깼다! 보상 상자 하나 🎁", "📆 All weekly challenges done! You get a reward chest 🎁"), true); }
    if (changed && !pend) { pend = 1; setTimeout(() => { pend = 0; save(); render(); }, 300); }
  }
  // 보상 상자
  const DIRS = [["북", "north"], ["북동", "northeast"], ["동", "east"], ["남동", "southeast"], ["남", "south"], ["남서", "southwest"], ["서", "west"], ["북서", "northwest"]];
  const dir = (x, z) => { const P = K.player.pos, a = Math.atan2(x - P.x, -(z - P.z)); return DIRS[(Math.round(a / (Math.PI / 4)) + 8) % 8]; }; // z가 남쪽
  function chest() {
    if (st.chests <= 0) return false;
    st.chests--; save();
    const opts = ["xp", "magnet"];
    const gold = K.coins && K.coins.items.filter(i => i.gold && i.on);
    if (gold && gold.length) opts.push("gold");
    if (K.hideseek && K.hideseek.cat && K.hideseek.cat.hidden) opts.push("cat");
    const r = opts[Math.floor(Math.random() * opts.length)], P = K.player.pos;
    if (r === "xp") { const xp = 40 + Math.floor(Math.random() * 5) * 15; K.rpg.addXP(xp, L("보상 상자", "Reward chest")); K.toast(L(`🎁 상자에서 경험치 꾸러미! +${xp} XP`, `🎁 An XP bundle! +${xp} XP`), true); }
    else if (r === "magnet") { K.coins?.magnet(120); K.toast(L("🎁 코인 자석! 2분 동안 코인을 멀리서도 줍는다", "🎁 Coin magnet! Grab coins from further away for 2 minutes"), true); }
    else if (r === "gold") { const g = gold.reduce((a, b) => Math.hypot(a.x - P.x, a.z - P.z) < Math.hypot(b.x - P.x, b.z - P.z) ? a : b), dd = dir(g.x, g.z), m = Math.round(Math.hypot(g.x - P.x, g.z - P.z)); K.toast(L(`🎁 황금 배지 나침반: ${dd[0]}쪽 약 ${m}m`, `🎁 Badge compass: about ${m} m to the ${dd[1]}`), true); }
    else { const c = K.hideseek.cat, dd = dir(c.x, c.z), m = Math.round(Math.hypot(c.x - P.x, c.z - P.z)); K.toast(L(`🎁 고양이 간식 냄새: 오늘의 숨은 고양이는 ${dd[0]}쪽 약 ${m}m`, `🎁 Cat treat trail: today's hidden cat is about ${m} m to the ${dd[1]}`), true); }
    K.audio?.tune([[523, 0, .1], [784, 100, .1], [1047, 200, .3]]);
    K.emit("chest", { kind: r }); render(); return r;
  }
  let el = null;
  function render() {
    if (!el) return;
    el.replaceChildren();
    const h = document.createElement("b"); h.textContent = L("이번 주 도전", "This week"); el.append(h);
    for (const q of list()) {
      const n = st.n[q.id] || 0, done = n >= q.goal, r = document.createElement("div");
      r.textContent = (done ? "✓ " : "○ ") + L(q.t[0], q.t[1]) + (done ? "" : `  ${q.m ? (n / 1000).toFixed(1) + "/" + q.goal / 1000 + "km" : Math.floor(n) + "/" + q.goal}`);
      if (done) r.style.opacity = ".55"; el.append(r);
    }
    if (st.chests > 0) {
      const b = document.createElement("button"); b.type = "button"; b.className = "wk-chest";
      b.textContent = L(`🎁 보상 상자 열기 (${st.chests})`, `🎁 Open reward chest (${st.chests})`); b.onclick = () => { b.blur(); chest(); }; el.append(b);
    }
  }
  K.on("coin", e => { if (e && !e.gold) bump("coin"); });
  K.on("race", e => { if (e && e.medal) bump("medal"); });
  K.on("hideseek", () => bump("hide"));
  K.on("rush", e => { if (e && e.score) bump("deliver", e.score); });
  K.on("visit", e => { if (e && e.first) bump("visit"); });
  K.on("pet", () => bump("pet")); K.on("photo", () => bump("photo")); K.on("talk", () => bump("talk")); K.on("meal", () => bump("meal"));
  K.on("errand", e => { if (e && e.ok) bump("errand"); });
  K.on("levelup", () => { st.chests++; save(); render(); setTimeout(() => K.toast(L("🎁 레벨업 보상 상자가 생겼다. 🎯 창에서 열어 보자", "🎁 Level-up reward chest! Open it from the 🎯 panel"), true), 1200); });
  K.onBuilt(() => {
    const daily = document.getElementById("daily");
    el = document.createElement("div"); el.className = "weekly";
    const css = document.createElement("style");
    css.textContent = "#daily .weekly{margin-top:8px;padding-top:6px;border-top:1px solid rgba(255,255,255,.14)}#daily .weekly b{color:#8fd3ff}.wk-chest{margin-top:6px;width:100%;padding:6px 8px;border:0;border-radius:8px;background:#f3c04f;color:#1c2230;font-weight:700;cursor:pointer}";
    document.head.append(css);
    // campus-daily.js가 다시 그릴 때 #daily를 비우므로 빠지면 다시 붙인다
    if (daily) { daily.append(el); new MutationObserver(() => { if (!daily.contains(el)) daily.append(el); }).observe(daily, { childList: true }); }
    roll(); render();
    // 상자가 쌓여 있으면 시작할 때 한 번 알려 준다
    if (st.chests > 0) setTimeout(() => K.toast(L(`🎁 열지 않은 보상 상자 ${st.chests}개 (🎯 창)`, `🎁 ${st.chests} unopened reward chest(s) in the 🎯 panel`)), 5000);
  });
  // 걸은 거리(차 아닐 때)
  let lx = null, lz = null, t = 0;
  K.onFrame((dt, end) => {
    if (!end || (t += dt) < 1) return; t = 0;
    const P = K.player; if (!P) return;
    if (lx !== null && !K.vehicles?.active) { const d = Math.hypot(P.pos.x - lx, P.pos.z - lz); if (d > .3 && d < 25) bump("walk", d); }
    lx = P.pos.x; lz = P.pos.z;
  });
  K.weekly = { get state() { return st; }, list, bump, chest, roll };
})();
