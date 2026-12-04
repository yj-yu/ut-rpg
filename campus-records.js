/* campus-records.js: 🏅 내 기록장. 여러 미니게임의 내 최고 기록을 한 창에 모아 보여 준다(다른 사람과 비교하지 않는 개인 기록). 칸을 누르면 그 놀이를 바로 연다.
   다른 모듈의 K.*.state만 읽는다. 없는 놀이, 아직 안 한 놀이는 '-'. 기록이 있는 놀이 수가 10, 20개가 되면 한 번씩 XP.
   저장 "<학교id>.records" {paid:[10,20]} . API: K.records {rows(), open(), state} . */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".records";
  let st = { paid: [] }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  const u = (ko, en) => v => L(`${v}${ko}`, `${v} ${en}`);
  // [놀거리 id, 모듈 이름, 값 읽기, 보여 주기]
  const DEF = [
    ["hoops", "hoops", s => s.best, u("연속 골", "in a row")], ["memory", "memory", s => s.best, u("번 뒤집기", "flips")], ["g2048", "g2048", s => s.top || s.best, v => String(v)],
    ["cook", "cook", s => s.best, u("그릇", "bowls")], ["jumprope", "jumprope", s => s.best, u("번", "jumps")], ["typing", "typing", s => s.best, u("타", "cpm")],
    ["bubbles", "bubbles", s => s.best, u("점", "pts")], ["band", "band", s => s.best, u("점", "pts")], ["arcade", "arcade", s => s.best, u("점", "pts")], ["sugang", "sugang", s => s.best, u("과목", "courses")],
    ["cheer", "cheer", s => s.best, u("단계", "levels")], ["whack", "whack", s => s.best, u("점", "pts")], ["stack", "stack", s => s.best, u("권", "books")], ["guess", "guess", s => s.best, u("점", "pts")],
    ["omok", "omok", s => s.w, u("승", "wins")], ["dodge", "dodge", s => s.best, u("점", "pts")], ["flap", "flap", s => s.best, u("점", "pts")], ["sweeper", "sweeper", s => s.best, u("초", "s")], ["reflex", "reflex", s => s.best, u("ms", "ms")], ["bricks", "bricks", s => s.best, u("점", "pts")],
    ["slidepuzzle", "slidepuzzle", s => s.best3, u("수(3x3)", "moves (3x3)")], ["spotdiff", "spotdiff", s => s.wins, u("번 찾음", "solved")],
  ];
  function rows() {
    const out = [];
    for (const [id, mod, get, fmt] of DEF) {
      const m = K[mod]; if (!m) continue; let s = null; try { s = m.state; } catch (e) {} if (!s) continue;
      const it = K.fun && K.fun.items && K.fun.items.find(x => x.id === id); if (!it) continue;
      let v = 0; try { v = get(s) || 0; } catch (e) {} out.push({ id, it, v, txt: v ? fmt(v) : "-" });
    }
    return out;
  }
  function reward(rs) {
    const n = rs.filter(r => r.v).length; let got = false;
    for (const m of [10, 20]) if (n >= m && !st.paid.includes(m)) { st.paid.push(m); got = true; const xp = m * 8; K.rpg.addXP(xp, L("내 기록장", "My records")); K.toast(L(`🏅 기록이 있는 놀이 ${m}개! +${xp} XP`, `🏅 Records in ${m} games! +${xp} XP`), true); }
    if (got) save(); return n;
  }
  function open() {
    const card = document.getElementById("card"); if (!card) return; const rs = rows(), n = reward(rs);
    card.innerHTML = `<h2>🏅 ${L("내 기록장", "My records")}</h2><div class="fact"><small>${L(`기록이 있는 놀이 ${n}/${rs.length}. 10개, 20개를 채우면 선물. 누르면 바로 한 판.`, `${n}/${rs.length} games with a record. Gifts at 10 and 20. Tap one to play.`)}</small></div><div class="rc-l"></div><div class="row"></div>`;
    const box = card.querySelector(".rc-l");
    rs.forEach(r => { const b = document.createElement("button"); b.type = "button"; b.className = "rc-i" + (r.v ? "" : " no"); const a = document.createElement("span"); a.textContent = `${r.it.icon} ${L(r.it.t[0], r.it.t[1])}`; const v = document.createElement("b"); v.textContent = r.txt; b.append(a, v); b.onclick = () => { K.closeCard(); setTimeout(() => r.it.fn(), 60); }; box.append(b); });
    const x = document.createElement("button"); x.type = "button"; x.id = "c-close"; x.textContent = L("닫기", "Close"); x.onclick = () => K.closeCard(); card.querySelector(".row").append(x);
    card.hidden = false;
  }
  K.onBuilt(() => {
    const css = document.createElement("style"); css.textContent = ".rc-l{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:5px;margin:8px 0;max-height:56vh;overflow:auto}#hud #card .rc-i{display:flex;justify-content:space-between;align-items:center;gap:8px;text-align:left;padding:7px 10px;min-height:0}#hud #card .rc-i b{color:#ffd447;font-size:13px;white-space:nowrap}#hud #card .rc-i.no{opacity:.55}"; document.head.append(css);
    if (K.fun) K.fun.add({ id: "records", icon: "🏅", cat: "grow", t: ["내 기록장", "My records"], d: ["미니게임 최고 기록 모아 보기", "All your mini game bests in one place"], fn: open, badge: () => { const rs = rows(); return `${rs.filter(r => r.v).length}/${rs.length}`; } });
  });
  K.records = { rows, open, get state() { return st; } };
})();
