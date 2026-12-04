/* campus-fortune.js: 오늘의 캠퍼스 운세. 실제 날짜와 학교로 정해져서 같은 날 같은 캠퍼스 사람은 모두 같은 운세를 본다(멀티에서 이야깃거리).
   🎮 놀거리에서 쪽지를 펼치면 별점, 한 줄 운세, 행운의 건물, 행운의 물건이 나온다. 행운의 건물 벽 12m 안에 가면 하루 한 번 +50 XP와 코인 2.
   저장 "<학교id>.fortune" {day, seen, lucky, n} . API: K.fortune {open(), today(), check(), state} . 이벤트 K.emit("fortune", {lucky}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), SID = window.SCHOOL.id, KEY = SID + ".fortune";
  const LINES = [
    ["오늘은 엘리베이터가 딱 맞춰 열리는 날.", "Today the elevator doors open right as you arrive."],
    ["과제 마감이 하루 미뤄지는 꿈을 꿀지도.", "You may dream that a deadline got pushed back a day."],
    ["점심 메뉴 고르는 데 행운이 따른다. 처음 떠오른 걸 먹자.", "Lunch luck is with you. Go with your first pick."],
    ["도서관 창가 자리가 비어 있을 확률이 높다.", "Good odds of finding a free window seat in the library."],
    ["우산을 챙기면 비가 안 오고, 안 챙기면... 알지?", "Bring an umbrella and it won't rain. Forget it and... you know."],
    ["오랜만에 연락 온 동기와 좋은 이야기를 나눈다.", "An old classmate gets in touch, and it's good news."],
    ["조별 과제 단톡방이 오늘따라 활기차다.", "The group project chat is unusually lively today."],
    ["걷다가 숨은 고양이와 눈이 마주칠 운.", "You may lock eyes with a hidden cat on your walk."],
    ["자판기에서 한 캔 더 나올 것 같은 기분.", "Feels like a day the vending machine drops a bonus can."],
    ["계단을 오를수록 운이 오른다. 오늘은 계단으로.", "Your luck climbs with the stairs. Take them today."],
    ["노트북 배터리가 끝까지 버텨 준다.", "Your laptop battery holds out to the very end."],
    ["질문 하나가 수업 분위기를 바꾼다. 손을 들어 보자.", "One question changes the whole class. Raise your hand."]
  ];
  const ITEMS = [["🖊️", "삼색 볼펜", "A three-color pen"], ["☂️", "접이식 우산", "A folding umbrella"], ["🎧", "이어폰", "Earphones"], ["📒", "스프링 노트", "A spiral notebook"], ["🧣", "목도리", "A scarf"],
    ["🔋", "보조배터리", "A power bank"], ["🍫", "초콜릿 한 조각", "A piece of chocolate"], ["🧃", "팩 주스", "A juice box"], ["📎", "클립", "A paper clip"], ["🪴", "작은 화분", "A little potted plant"]];
  const dkey = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
  let st = { day: "", seen: 0, lucky: 0, n: 0 }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
  const hash = str => { let h = 2166136261; for (const c of str) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0) % 2147483646 + 1; };
  let cache = null;
  function today() {
    const d = dkey(); if (cache && cache.d === d) return cache;
    if (st.day !== d) { st.day = d; st.seen = 0; st.lucky = 0; save(); }
    const r = seeded(hash(SID + ":fortune:" + d)), inb = K.buildings.filter(B => B.b.in && B.b.n);
    // 학교 운세(content/lore.json fortune)가 있으면 절반쯤은 학교 문장, 학교 물건
    const FL = (K.lore && K.lore.fortune) || {}, sl = (FL.lines || []).filter(o => o && o.t).map(o => [o.t, o.t]), si = (FL.items || []).filter(o => o && o.n).map(o => [o.i || "🎁", o.n, o.n, 1]);
    const lp = sl.length && r() < .5 ? sl : LINES, ip = si.length && r() < .5 ? si : ITEMS;
    cache = { d, stars: 3 + Math.floor(r() * 3), line: lp[Math.floor(r() * lp.length)], item: ip[Math.floor(r() * ip.length)], B: inb.length ? inb[Math.floor(r() * inb.length)] : null, num: 1 + Math.floor(r() * 9) };
    return cache;
  }
  function open() {
    const card = document.getElementById("card"); if (!card) return;
    const f = today(); if (!st.seen) { st.seen = 1; st.n++; save(); }
    const bn = f.B ? L(f.B.b.n, f.B.b.en || f.B.b.n) : "";
    card.innerHTML = `<h2>🥠 ${L("오늘의 캠퍼스 운세", "Today's campus fortune")}</h2><div class="fact" style="text-align:center;font-size:22px;letter-spacing:3px">${"★".repeat(f.stars)}${"☆".repeat(5 - f.stars)}</div><div class="fact ft-line"></div><div class="fact ft-b"></div><div class="fact">${f.item[0]} ${L(`행운의 물건: ${f.item[1]}, 행운의 숫자 ${f.num}`, `Lucky item: ${(f.item[3] ? f.item[2] : f.item[2].toLowerCase())}, lucky number ${f.num}`)}</div><div class="fact"><small>${L("같은 날 이 캠퍼스 사람들은 모두 같은 운세를 받는다.", "Everyone on this campus gets the same fortune today.")}</small></div><div class="row"></div>`;
    card.querySelector(".ft-line").textContent = "📜 " + L(f.line[0], f.line[1]);
    card.querySelector(".ft-b").textContent = f.B ? "🏛️ " + (st.lucky ? L(`행운의 건물 ${bn}: 오늘 기운을 받았다 ✔`, `Lucky building ${bn}: luck collected ✔`) : L(`행운의 건물: ${bn}. 가까이 가면 기운을 받는다.`, `Lucky building: ${bn}. Walk up to it to collect the luck.`)) : "";
    const c = document.createElement("button"); c.type = "button"; c.id = "c-close"; c.textContent = L("닫기", "Close"); c.onclick = () => K.closeCard(); card.querySelector(".row").append(c);
    card.hidden = false;
  }
  function check() {
    const f = today(); if (!f.B || st.lucky || !st.seen) return false;
    const P = K.player.pos, d = K.distToBuilding ? K.distToBuilding(f.B, P.x, P.z) : Math.hypot(f.B.c[0] - P.x, f.B.c[1] - P.z) - 15; if (d > 12) return false;
    st.lucky = 1; save(); K.rpg.addXP(50, L("행운의 건물", "Lucky building")); if (K.gacha) K.gacha.give(2);
    K.toast(L(`🥠 오늘의 행운의 건물 ${f.B.b.n}! 기운을 받았다. +50 XP, 코인 2개`, `🥠 Today's lucky building, ${f.B.b.en || f.B.b.n}! Luck collected. +50 XP, 2 coins`), true);
    K.emit("fortune", { lucky: 1 }); return true;
  }
  K.onBuilt(() => {
    if (K.fun) K.fun.add({ id: "fortune", icon: "🥠", t: ["오늘의 운세", "Today's fortune"], d: ["행운의 건물에 가면 XP와 코인", "Visit the lucky building for XP and coins"], fn: open, badge: () => { today(); return !st.seen ? L("새 쪽지", "New") : st.lucky ? "✔" : ""; } });
  });
  let tick = 0;
  K.onFrame((dt, end) => { if (!end || (tick += dt) < 1) return; tick = 0; if (st.seen && !st.lucky) check(); });
  K.fortune = { open, today, check, get state() { return st; } };
})();
