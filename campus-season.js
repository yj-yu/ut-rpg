/* campus-season.js: 실제 달력의 이 달에 그 학교에서 있는 일(축제, 벚꽃, 시험 기간, 방학)을 작은 퀘스트로.
   content/lore.json 의 "seasons": [{id, months:[5], icon, t, en, hint, hintEn, rx(건물 이름 정규식) 또는 kind, xp, say, sayEn}]
   이 달에 맞는 항목이 있으면 부팅 몇 초 뒤 알림을 띄우고, 그 건물에 들어가면 달마다 한 번 XP를 준다.
   say는 걷는 사람 대사(K.loreLines)에 이 달에만 섞인다. 파일이나 항목이 없으면 아무것도 안 한다. */
(function () {
  "use strict";
  const K = window.KRPG; if (!K) return;
  const L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".season.v1";
  const now = new Date(), month = now.getMonth() + 1, stamp = now.getFullYear() * 100 + month;
  let done = {}; try { done = JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(done)); } catch (e) {} };
  let active = [];
  function match(s, B) {
    if (!B || !B.b) return false;
    if (s.kind) return B.b.k === s.kind;
    try { return new RegExp(s.rx).test(B.b.n || ""); } catch (e) { return false; }
  }
  function start(list) {
    active = list.filter(s => s && s.id && Array.isArray(s.months) && s.months.includes(month) && (s.rx || s.kind));
    if (!active.length) return;
    const B = K.buildings || [];
    active = active.filter(s => B.some(b => b.b.in && match(s, b)));
    const open = active.filter(s => done[s.id] !== stamp);
    if (open.length) setTimeout(() => { const s = open[0]; K.toast?.(`${s.icon || "📅"} ${L(s.t, s.en || s.t)}: ${L(s.hint || "", s.hintEn || s.hint || "")}`, true); }, 6000);
    const prev = K.loreLines;
    K.loreLines = function (B) {
      const out = prev ? prev(B) : [];
      for (const s of active) if (s.say && Math.random() < .5) out.push(L(s.say, s.sayEn || s.say));
      return out;
    };
  }
  K.on("visit", e => {
    for (const s of active) {
      if (done[s.id] === stamp || !match(s, e && e.B)) continue;
      done[s.id] = stamp; save();
      const xp = s.xp || 60;
      K.rpg?.addXP(xp, L(s.t, s.en || s.t));
      K.toast?.(`${s.icon || "📅"} ${L("이달의 캠퍼스", "This month on campus")}: ${L(s.t, s.en || s.t)} +${xp} XP`, true);
    }
  });
  K.seasonal = { month, get active() { return active.map(s => ({ id: s.id, t: L(s.t, s.en || s.t), done: done[s.id] === stamp })); } };
  K.onBuilt(() => setTimeout(() => {
    fetch("content/lore.json").then(r => r.ok ? r.json() : null).then(j => j && j.seasons && start(j.seasons)).catch(() => {});
  }, 2000));
})();
