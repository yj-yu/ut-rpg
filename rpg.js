/* rpg.js: 경험치, 레벨, 칭호, 건물 발견, 탐험 퀘스트, 알쓸신잡.
   저장: localStorage "<학교id>.rpg.v1" {xp, seen:{건물키:1}, done:{퀘스트id:1}, facts:[번호]}
   API: KRPG.rpg {state, addXP(n, why), visit(B), quests} . 다른 모듈은 KRPG.on("levelup"|"visit"|"quest", fn). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b);
  const SAVE = window.SCHOOL.id + ".rpg.v1";
  let S = { xp: 0, seen: {}, done: {}, facts: [] };
  try { Object.assign(S, JSON.parse(localStorage.getItem(SAVE) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(SAVE, JSON.stringify(S)); } catch (e) {} };

  // 레벨 n 까지 필요한 누적 XP: 완만한 곡선(초반은 빨리 오른다)
  const need = n => Math.round(40 * (n - 1) * (n - 1) + 60 * (n - 1));
  const levelOf = xp => { let n = 1; while (xp >= need(n + 1)) n++; return n; };
  // 칭호와 학교별 퀘스트는 school.js 에 있다(엔진 파일은 모든 *-rpg 저장소가 같다)
  const TITLES = window.SCHOOL.titles;
  const titleOf = lv => { let t = TITLES[0]; for (const x of TITLES) if (lv >= x[0]) t = x; return L(t[1], t[2]); };

  // Persist the reward ledger and XP together before notifying listeners.
  function awardXP(n, why, beforeNotify) {
    const before = levelOf(S.xp); S.xp += n; save();
    if (beforeNotify) beforeNotify();
    K.emit("xp", { n, why });
    const after = levelOf(S.xp);
    if (after > before) K.emit("levelup", { level: after, title: titleOf(after) });
  }
  const R = K.rpg = {
    state: S, need, levelOf, titleOf,
    level: () => levelOf(S.xp),
    addXP(n, why) { awardXP(n, why); }
  };
  const bkey = B => B.b.d || ("osm" + (B.b.osm || B.i));
  R.key = bkey;

  /* 퀘스트: 건물 데이터에서 바로 만든다(학교가 바뀌어도 그대로 돈다) */
  K.onBuilt(function () {
    const inside = K.buildings.filter(B => B.b.in && (B.b.n || B.b.d));
    const kind = k => inside.filter(B => B.b.k === k);
    const named = rx => inside.filter(B => rx.test(B.b.n || ""));
    // 학교별 퀘스트: {id, t:[한국어, English], kind 또는 rx(이름 정규식), goal, xp}
    const own = (window.SCHOOL.quests || []).map(q => ({ id: q.id, t: L(q.t[0], q.t[1]), list: q.kind ? kind(q.kind) : named(new RegExp(q.rx)), goal: q.goal, xp: q.xp }));
    const Q = R.quests = [
      { id: "first", t: L("첫 건물 찾기", "Find your first building"), list: inside, goal: 1, xp: 30 },
      ...own,
      { id: "all20", t: L("건물 20곳 발견", "Discover 20 buildings"), list: inside, goal: 20, xp: 200 },
      // 건물이 적은 캠퍼스는 있는 만큼만(목표가 건물 수보다 크면 깰 수 없다). school.js allGoals로 바꿀 수 있다
      ...[...new Set((window.SCHOOL.allGoals || [40, 80]).map(g => Math.min(g, inside.length)))].filter(g => g >= 5).map((g, i) => ({ id: "all" + g, t: L(`캠퍼스 건물 ${g}곳 발견`, `Discover ${g} campus buildings`), list: inside, goal: g, xp: 400 * (i + 1) }))
    ].filter(q => q.list.length >= q.goal);
    R.progress = q => q.list.filter(B => S.seen[bkey(B)]).length;
    R.current = () => Q.find(q => !S.done[q.id]) || null;
    R.check = () => {
      for (const q of Q) if (!S.done[q.id] && R.progress(q) >= q.goal) { S.done[q.id] = 1; awardXP(q.xp, q.t, () => K.emit("quest", q)); }
    };
    R.total = inside.length;
  });

  /* 건물 방문: 처음이면 XP, 카드에 알쓸신잡 하나 */
  let FACTS = null;
  fetch("content/facts.json").then(r => r.json()).then(j => { FACTS = j; }).catch(e => console.warn("facts", e));
  R.fact = B => {
    if (!FACTS) return null;
    // 아직 못 본 학교 이야기가 있으면 그것부터, 다 봤으면 건물 종류에 맞는 짧은 장면
    const i = FACTS.facts.findIndex((_, k) => !S.facts.includes(k));
    if (i >= 0 && !S.seen[bkey(B)]) { S.facts.push(i); save(); return { gold: true, t: I18N.data(FACTS.facts[i]).t }; }
    const arr = FACTS.kind[B.b.k] || FACTS.kind.other, h = (B.i * 2654435761 >>> 0) % arr.length;
    return { t: I18N.data(arr[h]).t };
  };
  R.visit = B => {
    const k = bkey(B), first = !S.seen[k];
    const fact = R.fact(B);
    if (first) { S.seen[k] = Date.now(); R.addXP(B.b.in ? 20 : 5, L("새 건물 발견", "New building")); }
    K.emit("visit", { B, first, fact });
    // Revisit can finish eligible quests if the previous visit stopped before R.check.
    if (R.check) R.check();
    return { first, fact };
  };
})();
