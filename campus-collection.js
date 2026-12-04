/* campus-collection.js: 📔 수집 도감. 여러 놀이에서 모은 것을 한 창에 모아 보여 준다(굿즈, 숨은 고양이, 물고기, 자판기 음료,
   텃밭 작물, 고양이 선물, 꾸미기 소품). 갈래마다 칸(모은 것은 아이콘, 아직은 ?)과 막대, 맨 위에 전체 몇 %.
   전체 25, 50, 75, 100%를 처음 넘길 때 XP와 코인(한 번씩). 다른 모듈의 K.* 상태만 읽는다(없는 놀이는 건너뜀).
   저장 "<학교id>.collection" {paid:[25,50..]} . API: K.collection {open(), sections(), total(), state} . 이벤트 K.emit("collection", {pct}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".collection", MARKS = [25, 50, 75, 100];
  let st = { paid: [] }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  // 갈래: [아이콘, 이름, 영어, 칸 목록 [아이콘, 이름(ko), 이름(en), 모았나]]
  function sections() {
    const out = [];
    if (K.gacha && K.gacha.ITEMS) out.push(["🎰", "학교 굿즈", "School merch", K.gacha.ITEMS.map(i => [i[2], i[3][0], i[3][1], !!K.gacha.state.got[i[0]]])]);
    if (K.hideseek && K.hideseek.CATS) out.push(["🐈", "숨은 고양이", "Hidden cats", K.hideseek.CATS.map((c, i) => ["🐈", c[0][0], c[0][1], !!K.hideseek.state.found[i]])]);
    if (K.fishing && K.fishing.FISH && K.fishing.hasWater && K.fishing.hasWater()) {
      const f = K.fishing.FISH.filter(x => x[2] < 9 && (x[1] === "p" ? K.nature && K.nature.ponds && K.nature.ponds.length : K.seaAt));
      if (f.length) out.push(["🎣", "물고기", "Fish", f.map(x => [x[3], x[4][0], x[4][1], !!(K.fishing.state.got[x[0]] && K.fishing.state.got[x[0]][0])])]);
    }
    if (K.vending && K.vending.DRINKS && K.streetVend && K.streetVend.length) out.push(["🥤", "자판기 음료", "Vending drinks", K.vending.DRINKS.map(d => [d[1], d[3], d[4], !!K.vending.state.tried[d[0]]])]);
    if (K.garden && K.garden.CROPS) out.push(["🌱", "텃밭 작물", "Garden crops", K.garden.CROPS.map(c => [c[1], c[2], c[3], !!K.garden.state.kinds[c[0]]])]);
    if (K.detector && K.detector.RELICS) out.push(["🧲", "땅속 물건", "Buried finds", K.detector.RELICS.map(r => [r[1], r[4], r[5], !!K.detector.state.got[r[0]]])]);
    if (K.cattreat && K.cattreat.GIFTS) out.push(["🎁", "고양이 선물", "Cat gifts", K.cattreat.GIFTS.map(g => [g[1], g[2], g[3], K.cattreat.state.gifts.includes(g[0])])]);
    if (K.style && K.style.items) out.push(["👕", "꾸미기 소품", "Style items", K.style.items.map(i => { let ok = false; try { ok = !!i.need(); } catch (e) {} return [i.icon, i.t[0], i.t[1], ok]; })]);
    return out;
  }
  function total() { let a = 0, n = 0; for (const s of sections()) { n += s[3].length; a += s[3].filter(x => x[3]).length; } return { a, n, pct: n ? Math.floor(a * 100 / n) : 0 }; }
  function reward() {
    const t = total(); let got = false;
    for (const m of MARKS) if (t.pct >= m && !st.paid.includes(m)) {
      st.paid.push(m); got = true; const xp = m * 3; K.rpg.addXP(xp, L("수집 도감", "Collection"));
      if (K.gacha) K.gacha.give(m / 25 * 2);
      K.toast(L(`📔 도감 ${m}% 달성! +${xp} XP, 코인 ${m / 25 * 2}개`, `📔 Collection ${m}% complete! +${xp} XP, ${m / 25 * 2} coins`), true);
      K.emit("collection", { pct: m });
    }
    if (got) save(); return got;
  }
  function open() {
    const card = document.getElementById("card"); if (!card) return;
    reward(); const t = total();
    card.innerHTML = `<h2>📔 ${L("수집 도감", "Collection book")}</h2><div class="fact"><b>${t.pct}%</b> ${L(`(${t.a}/${t.n}) 25, 50, 75, 100%마다 선물`, `(${t.a}/${t.n}) Rewards at 25, 50, 75 and 100%`)}<div class="cl-bar"><i style="width:${t.pct}%"></i></div></div><div class="cl-secs"></div><div class="row"></div>`;
    const box = card.querySelector(".cl-secs");
    for (const [ic, ko, en, cells] of sections()) {
      const a = cells.filter(c => c[3]).length, sec = document.createElement("section"); sec.className = "cl-sec";
      const h = document.createElement("h3"); h.textContent = `${ic} ${L(ko, en)} ${a}/${cells.length}`; sec.append(h);
      const grid = document.createElement("div"); grid.className = "cl-grid";
      cells.forEach(c => { const s = document.createElement("span"); s.className = "cl-c" + (c[3] ? "" : " no"); s.textContent = c[3] ? c[0] : "?"; s.title = c[3] ? L(c[1], c[2]) : L("아직", "Not yet"); grid.append(s); });
      sec.append(grid); box.append(sec);
    }
    const x = document.createElement("button"); x.type = "button"; x.id = "c-close"; x.textContent = L("닫기", "Close"); x.onclick = () => K.closeCard(); card.querySelector(".row").append(x);
    card.hidden = false;
  }
  K.onBuilt(() => {
    const css = document.createElement("style");
    css.textContent = ".cl-bar{height:8px;border-radius:99px;background:rgba(255,255,255,.12);margin-top:6px;overflow:hidden}.cl-bar i{display:block;height:100%;background:#ffd447}.cl-secs{max-height:56vh;overflow:auto;margin:6px 0}.cl-sec h3{font-size:13px;margin:10px 0 5px}.cl-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(34px,1fr));gap:4px}.cl-c{display:flex;align-items:center;justify-content:center;aspect-ratio:1;border-radius:8px;background:#24313f;font-size:19px}.cl-c.no{font-size:13px;color:#7f93a8;opacity:.6}";
    document.head.append(css);
    if (K.fun) K.fun.add({ id: "collection", icon: "📔", cat: "grow", t: ["수집 도감", "Collection book"], d: ["모은 것 한눈에, 25%마다 선물", "Everything you've collected, gifts every 25%"], fn: open, badge: () => `${total().pct}%` });
  });
  let tick = 0;
  K.onFrame(dt => { if ((tick += dt) < 15) return; tick = 0; reward(); });
  K.collection = { open, sections, total, reward, get state() { return st; } };
})();
