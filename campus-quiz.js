/* campus-quiz.js: 캠퍼스 OX 퀴즈. 학교 상식(content/facts.json)으로 하루 다섯 문제를 낸다.
   맞는 문장은 그대로, 틀린 문장은 숫자 하나(연도, 개수, 거리)를 살짝 바꿔 만든다(한국어와 영어 문장을 같이 바꾼다). 답하면 원래 문장을 보여 준다.
   도서관 건물 카드(없으면 행정 건물)에 단추. 실제 날짜마다 새 문제. 저장 "<학교id>.quiz" {date, done, right, total, best}
   API: K.quiz {open(), make(), state} . 이벤트 K.emit("quiz", {right, n}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), SID = window.SCHOOL.id, KEY = SID + ".quiz", N = 5;
  let st = { date: "", done: 0, right: 0, total: 0, best: 0, perfect: 0, ans: [] }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  const today = () => { const d = new Date(); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); };
  const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
  const hash = str => { let h = 2166136261; for (const c of str) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0) % 2147483646 + 1; };
  const NUM = /\d[\d,]*(\.\d+)?/g;
  let facts = null, qs = null;
  fetch("content/facts.json").then(r => r.ok ? r.json() : null).then(j => { facts = (j && j.facts || []).filter(f => f.t && f.en); }).catch(() => { facts = []; });
  // 숫자 하나를 그럴듯하게 바꾼 문장(ko, en). 숫자가 두 문장에 같이 없으면 null
  function fake(f, r) {
    const ko = [...new Set(f.t.match(NUM) || [])], en = new Set(f.en.match(NUM) || []);
    const both = ko.filter(x => en.has(x) && x.replace(/,/g, "") !== "0" && !f.t.includes("·" + x) && !f.t.includes(x + "·") && !new RegExp("(^|[^\\d])" + x + "\\s?(월|일|시|분|학번)").test(f.t)); if (!both.length) return null;
    const s = both[Math.floor(r() * both.length)], v = +s.replace(/,/g, "");
    let w;
    if (/\./.test(s)) w = (v * (r() < .5 ? .7 : 1.4)).toFixed(s.split(".")[1].length);
    else if (v >= 1800 && v <= 2100) w = String(v + (r() < .5 ? -1 : 1) * (2 + Math.floor(r() * 9)));
    else if (v <= 3) w = String(v + 1 + Math.floor(r() * 2));
    else { const k = r() < .5 ? .5 + r() * .3 : 1.3 + r() * .7; w = String(Math.max(1, Math.round(v * k))); if (w === String(v)) w = String(v + 1); if (s.includes(",")) w = (+w).toLocaleString("en-US"); }
    const rep = t => t.replace(new RegExp("(^|[^\\d,.])" + s.replace(/[.,]/g, "\\$&") + "(?![\\d])", "g"), (m, a) => a + w);
    const t = rep(f.t), e = rep(f.en); if (t === f.t || e === f.en) return null;
    return { t, en: e };
  }
  function make() {
    if (!facts || !facts.length) return null;
    const r = seeded(hash(SID + ":quiz:" + today())), pool = facts.slice();
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    const out = [];
    for (const f of pool) {
      if (out.length >= N) break;
      const wantX = r() < .5, x = wantX ? fake(f, r) : null;
      out.push(x ? { q: x, ok: false, real: f } : { q: f, ok: true, real: f });
    }
    return out;
  }
  function open() {
    const card = document.getElementById("card"); if (!card) return;
    if (st.date !== today()) { st.date = today(); st.done = 0; st.right = 0; st.ans = []; save(); }
    if (!qs || qs.date !== st.date) { qs = make(); if (qs) qs.date = st.date; }
    if (!qs || !qs.length) { K.toast(L("퀴즈 문제를 불러오는 중이다. 잠시 뒤에 다시.", "Loading quiz questions. Try again in a moment.")); return; }
    const i = st.done;
    if (i >= qs.length) {
      card.innerHTML = `<h2>⭕ ${L("캠퍼스 OX 퀴즈", "Campus true or false")}</h2><div class="fact">${L(`오늘 ${qs.length}문제 중 ${st.right}개를 맞혔다. 내일 새 문제가 온다.`, `You got ${st.right} of ${qs.length} today. New questions tomorrow.`)}</div><div class="fact"><small>${L(`지금까지 ${st.total}문제, 만점 ${st.perfect}번`, `${st.total} answered so far, ${st.perfect} perfect days`)}</small></div><div class="row"><button type="button" id="c-close">${L("닫기", "Close")}</button></div>`;
      card.querySelector("#c-close").onclick = () => K.closeCard(); card.hidden = false; return;
    }
    const q = qs[i];
    card.innerHTML = `<h2>⭕ ${L("캠퍼스 OX 퀴즈", "Campus true or false")} <small>${i + 1}/${qs.length}</small></h2><div class="fact qz-q"></div><div class="row qz-row"></div>`;
    card.querySelector(".qz-q").textContent = L(q.q.t, q.q.en);
    const row = card.querySelector(".qz-row");
    const answer = yes => {
      const good = yes === q.ok; st.done++; st.total++; if (good) st.right++; st.ans.push(good ? 1 : 0);
      if (good) { K.rpg.addXP(25, L("OX 퀴즈", "Quiz")); K.audio?.tune([[784, 0, .08], [1047, 80, .15]]); } else K.audio?.blip(200, .2, "square", .07, 140);
      const last = st.done >= qs.length;
      if (last) { st.best = Math.max(st.best, st.right); if (st.right === qs.length) { st.perfect++; K.rpg.addXP(100, L("OX 퀴즈 만점", "Perfect quiz")); K.toast(L("⭕ 오늘 퀴즈 만점! +100 XP", "⭕ Perfect quiz today! +100 XP"), true); } K.emit("quiz", { right: st.right, n: qs.length }); }
      save();
      row.innerHTML = "";
      const res = document.createElement("div"); res.className = "fact"; res.style.width = "100%";
      res.textContent = (good ? L("⭕ 정답! +25 XP ", "⭕ Correct! +25 XP ") : L("❌ 아쉽다. ", "❌ Not quite. ")) + (q.ok ? L("맞는 말이다.", "That's true.") : L("원래는 이렇다: ", "Actually: ") + L(q.real.t, q.real.en));
      row.append(res);
      const nx = document.createElement("button"); nx.type = "button"; nx.textContent = last ? L("결과 보기", "See results") : L("다음 문제", "Next"); nx.onclick = open; row.append(nx);
    };
    for (const [yes, lab] of [[true, L("⭕ 맞다", "⭕ True")], [false, L("❌ 틀리다", "❌ False")]]) { const b = document.createElement("button"); b.type = "button"; b.textContent = lab; b.onclick = () => answer(yes); row.append(b); }
    const c = document.createElement("button"); c.type = "button"; c.id = "c-close"; c.className = "ghost"; c.textContent = L("나중에", "Later"); c.onclick = () => K.closeCard(); row.append(c);
    card.hidden = false;
  }
  K.on("card", ({ B, row }) => {
    if (!row || !B || !B.b.in) return;
    const anyLib = K.buildings.some(o => o.b.in && o.b.k === "library");
    if (anyLib ? B.b.k !== "library" : B.b.k !== "admin") return;
    const b = document.createElement("button"); b.type = "button"; b.textContent = L("⭕ OX 퀴즈", "⭕ True or false");
    b.onclick = () => { K.closeCard(); open(); }; row.append(b);
  });
  K.onBuilt(() => {
    const css = document.createElement("style"); css.textContent = ".qz-q{font-size:16px;line-height:1.5;padding:12px}.qz-row{flex-wrap:wrap}";
    document.head.append(css);
    (K.helpLines = K.helpLines || []).push(L("⭕ 도서관 건물 카드에서 하루 다섯 문제 캠퍼스 OX 퀴즈.", "⭕ Five campus true-or-false questions a day from the library card."));
  });
  K.onBuilt(() => { if (K.fun) K.fun.add({ id: "quiz", icon: "⭕", t: ["캠퍼스 OX 퀴즈", "Campus true or false"], d: ["학교 상식 하루 다섯 문제", "Five campus facts a day"], fn: open, badge: () => st.date === today() && st.done >= N ? L("오늘 끝", "Done") : "" }); });
  K.quiz = { open, make, fake, get state() { return st; }, get facts() { return facts; } };
})();
