/* campus-riddle.js: 수수께끼 보물 지도. 실제 날짜의 주(월요일 시작)마다 수수께끼 네 개가 이어진 지도가 나온다.
   수수께끼는 건물 종류(도서관, 식당, 기숙사, 연구동, 강의동, 동아리, 행정)를 빗대어 말하고, 그 종류 건물 가운데 하나가 답이다.
   답 건물 가까이(벽에서 12m) 가면 다음 수수께끼가 열린다. 막히면 힌트로 방위와 거리를 본다. 넷을 다 풀면 250 XP, 코인 5개, 보상 상자.
   🗺️ 단추. 저장 "<학교id>.riddle" {week, ids, step, hint, done, total} . API: K.riddle {open(), check(), target, state} . 이벤트 K.emit("riddle", {step, done}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), SID = window.SCHOOL.id, KEY = SID + ".riddle", N = 4;
  const R = {
    library: [["책이 사람보다 많이 사는 집. 들어가면 다들 말소리를 낮춘다.", "A house where books outnumber people. Everyone lowers their voice inside."], ["시험 기간이면 자리 하나에 마음이 급해지는 곳.", "During exams, everyone hurries here to find a seat."]],
    food: [["열두 시 종이 울리면 줄이 가장 길어지는 곳.", "When noon strikes, this is where the line gets longest."], ["식판 부딪히는 소리와 오늘의 메뉴판이 반기는 곳.", "Clattering trays and today's menu board welcome you here."]],
    dorm: [["아침마다 알람 소리가 돌림노래처럼 울리는 곳.", "Every morning, alarms ring out here like a round."], ["택배 상자가 가장 많이 쌓이는 집.", "The building with the tallest stack of parcels."]],
    lab: [["밤늦게까지 장비가 윙윙 돌아가는 건물.", "A building where machines hum late into the night."], ["보안경과 흰 가운이 출근하는 곳.", "Where safety goggles and lab coats clock in."]],
    lecture: [["칠판과 분필, 그리고 출석 부르는 소리.", "Chalkboards, chalk and the sound of roll call."], ["앞자리는 비고 뒷자리부터 차는 방이 가득한 건물.", "A building full of rooms where the back rows fill up first."]],
    club: [["기타 소리, 회의록, 새벽까지 켜진 불.", "Guitar riffs, meeting notes and lights on until dawn."], ["포스터가 게시판을 겹겹이 덮은 건물.", "A building whose notice boards wear layers of posters."]],
    admin: [["도장과 서류가 바쁘게 오가는 곳. 증명서는 여기서.", "Stamps and paperwork bustle here. Certificates come from this place."], ["학교의 큰 결정이 나오는 건물.", "The building where the school's big decisions come from."]]
  };
  const DIRS = [["북", "north"], ["북동", "northeast"], ["동", "east"], ["남동", "southeast"], ["남", "south"], ["남서", "southwest"], ["서", "west"], ["북서", "northwest"]];
  const week = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return Math.floor((d.getTime() / 864e5 + 3) / 7); };
  let st = { week: -1, ids: [], ks: [], vs: [], step: 0, hint: 0, done: 0, total: 0 }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
  const hash = str => { let h = 2166136261; for (const c of str) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0) % 2147483646 + 1; };
  const inb = () => K.buildings.filter(B => B.b.in && R[B.b.k]);
  function roll() {
    const w = week(); if (st.week === w && st.ids.length) return true;
    const list = inb(); if (list.length < 2) return false;
    const r = seeded(hash(SID + ":riddle:" + w)), ids = [], ks = [], vs = []; let prev = null;
    for (let i = 0, t = 0; i < N && t < 60; t++) {
      const B = list[Math.floor(r() * list.length)], idx = K.buildings.indexOf(B);
      if (ids.includes(idx) || (prev && B.b.k === prev && t < 40)) continue;
      ids.push(idx); ks.push(B.b.k); vs.push(Math.floor(r() * R[B.b.k].length)); prev = B.b.k; i++;
    }
    Object.assign(st, { week: w, ids, ks, vs, step: 0, hint: 0, done: 0, seen: 0 }); save(); return true;
  }
  const target = () => (st.step < st.ids.length ? K.buildings[st.ids[st.step]] : null);
  function hint(B) {
    const P = K.player.pos, dx = B.c[0] - P.x, dz = B.c[1] - P.z, d = Math.round(Math.hypot(dx, dz) / 10) * 10;
    const a = (Math.atan2(dx, -dz) + Math.PI * 2) % (Math.PI * 2), D = DIRS[Math.round(a / (Math.PI / 4)) % 8];
    return L(`${D[0]}쪽으로 약 ${d}m`, `About ${d} m to the ${D[1]}`);
  }
  function open() {
    const card = document.getElementById("card"); if (!card) return;
    if (!roll()) { K.toast(L("이 캠퍼스에서는 보물 지도를 만들 수 없다.", "No treasure map on this campus.")); return; }
    const B = target(); if (!st.seen) { st.seen = 1; save(); }
    let body, qtext = "";
    if (st.done) body = `<div class="fact">${L("이번 주 보물 지도를 다 풀었다! 월요일에 새 지도가 온다.", "You've solved this week's map! A new one arrives on Monday.")}</div>`;
    else {
      const v = R[st.ks[st.step]][st.vs[st.step]];
      body = `<div class="fact rd-q"></div><div class="fact"><small>${L(`수수께끼 ${st.step + 1}/${st.ids.length}. 답이라고 생각하는 건물 가까이 가 보자.`, `Riddle ${st.step + 1}/${st.ids.length}. Walk up to the building you think it is.`)}</small></div>${st.hint === st.step + 1 && B ? `<div class="fact">💡 ${hint(B)}</div>` : ""}`;
      qtext = "📜 " + L(v[0], v[1]);
    }
    const dots = st.ids.map((_, i) => i < st.step || st.done ? "🟡" : i === st.step ? "📍" : "⚪").join(" ");
    card.innerHTML = `<h2>🗺️ ${L("수수께끼 보물 지도", "Riddle treasure map")}</h2><div class="fact" style="text-align:center;letter-spacing:4px">${dots}</div>${body}<div class="row"></div>`;
    const qe = card.querySelector(".rd-q"); if (qe) qe.textContent = qtext;
    const row = card.querySelector(".row");
    if (!st.done && st.hint !== st.step + 1) { const h = document.createElement("button"); h.type = "button"; h.className = "ghost"; h.textContent = L("💡 힌트 보기", "💡 Show a hint"); h.onclick = () => { st.hint = st.step + 1; save(); open(); }; row.append(h); }
    const c = document.createElement("button"); c.type = "button"; c.id = "c-close"; c.textContent = L("찾으러 가기", "Go look"); c.onclick = () => K.closeCard(); row.append(c);
    card.hidden = false;
  }
  function check() {
    if (st.done || !st.ids.length || !st.seen) return false; // 지도를 한 번 펴 본 뒤에만
    const B = target(); if (!B) return false;
    const P = K.player.pos, d = K.distToBuilding ? K.distToBuilding(B, P.x, P.z) : Math.hypot(B.c[0] - P.x, B.c[1] - P.z) - 15;
    if (d > 12) return false;
    st.step++;
    const name = L(B.b.n, B.b.en || B.b.n);
    if (st.step >= st.ids.length) {
      st.done = 1; st.total++; save();
      K.rpg.addXP(250, L("보물 지도", "Treasure map")); if (K.gacha) K.gacha.give(5); if (K.weekly) K.weekly.state.chests++;
      K.toast(L(`🗺️ 마지막 답은 ${name}! 보물을 찾았다. +250 XP, 코인 5개, 보상 상자 🎁`, `🗺️ The last answer was ${name}! Treasure found. +250 XP, 5 coins and a reward chest 🎁`), true);
      K.audio?.tune([[523, 0, .1], [659, 90, .1], [784, 180, .1], [1047, 270, .1], [1319, 360, .4]]);
    } else {
      save(); K.rpg.addXP(40, L("수수께끼", "Riddle"));
      K.toast(L(`🗺️ 정답, ${name}! 다음 수수께끼가 열렸다 (${st.step}/${st.ids.length}) +40 XP`, `🗺️ Correct, ${name}! The next riddle is open (${st.step}/${st.ids.length}) +40 XP`), true);
      K.audio?.tune([[784, 0, .08], [1047, 80, .2]]);
    }
    K.emit("riddle", { step: st.step, done: st.done });
    return true;
  }
  K.onBuilt(() => {
    roll();
    if (K.fun) K.fun.add({ id: "riddle", icon: "🗺️", t: ["수수께끼 보물 지도", "Riddle treasure map"], d: ["건물을 빗댄 수수께끼 넷", "Four riddles about campus buildings"], fn: open, badge: () => st.done ? L("완료", "Done") : st.ids.length ? `${st.step}/${st.ids.length}` : "" }); else if (K.addButton) K.addButton("riddle", "🗺️", L("보물 지도", "Treasure map"), open);
    const css = document.createElement("style"); css.textContent = ".rd-q{font-size:16px;line-height:1.5;padding:12px}"; document.head.append(css);
    (K.helpLines = K.helpLines || []).push(L("🗺️ 이번 주 수수께끼 보물 지도: 건물을 빗댄 수수께끼 넷을 풀면 보물.", "🗺️ Weekly riddle map: solve four riddles about campus buildings to find the treasure."));
  });
  let tick = 0;
  K.onFrame((dt, end) => { if (!end || st.done || (tick += dt) < .6) return; tick = 0; check(); });
  K.riddle = { open, check, roll, get target() { return target(); }, get state() { return st; } };
})();
