/* campus-records.js: 🏅 내 기록장. 여러 미니게임의 내 최고 기록을 한 창에 모아 보여 준다(다른 사람과 비교하지 않는 개인 기록). 칸을 누르면 그 놀이를 바로 연다.
   다른 모듈의 K.*.state만 읽는다. 없는 놀이, 아직 안 한 놀이는 '-'. 기록이 있는 놀이 수가 10, 20개가 되면 한 번씩 XP. 놀이마다 동, 은, 금 메달 기준(MEDAL)이 있어 처음 딸 때 XP. 기록이 바뀌면 15초마다 확인해 알린다.
   저장 "<학교id>.records" {paid:[10,20], medals:{id+단계}} . API: K.records {rows(), open(), state} . */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".records";
  let st = { paid: [], medals: {} }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  const u = (ko, en) => v => L(`${v}${ko}`, `${v} ${en}`);
  // [놀거리 id, 모듈 이름, 값 읽기, 보여 주기]
  const DEF = [
    ["hoops", "hoops", s => s.best, u("연속 골", "in a row")], ["memory", "memory", s => s.best, u("번 뒤집기", "flips")], ["g2048", "g2048", s => s.top || s.best, v => String(v)],
    ["cook", "cook", s => s.best, u("그릇", "bowls")], ["jumprope", "jumprope", s => s.best, u("번", "jumps")], ["typing", "typing", s => s.best, u("타", "cpm")],
    ["bubbles", "bubbles", s => s.best, u("점", "pts")], ["band", "band", s => s.best, u("점", "pts")], ["arcade", "arcade", s => s.best, u("점", "pts")], ["sugang", "sugang", s => s.best, u("과목", "courses")],
    ["cheer", "cheer", s => s.best, u("단계", "levels")], ["whack", "whack", s => s.best, u("점", "pts")], ["stack", "stack", s => s.best, u("권", "books")], ["guess", "guess", s => s.best, u("점", "pts")],
    ["omok", "omok", s => s.w, u("승", "wins")], ["dodge", "dodge", s => s.best, u("점", "pts")], ["flap", "flap", s => s.best, u("점", "pts")], ["sweeper", "sweeper", s => s.best, u("초", "s")], ["reflex", "reflex", s => s.best, u("ms", "ms")], ["bricks", "bricks", s => s.best, u("점", "pts")], ["timetable", "timetable", s => s.best, u("점", "pts")], ["golf", "golf", s => s.best, u("타", "strokes")], ["pingpong", "pingpong", s => s.w, u("승", "wins")], ["wordsearch", "wordsearch", s => s.best, u("초", "s")], ["match3", "match3", s => s.best, u("점", "pts")], ["nonogram", "nonogram", s => s.done.length, u("장", "pictures")], ["sokoban", "sokoban", s => s.cleared.length, u("판", "levels")], ["lightsout", "lightsout", s => s.w, u("번 성공", "cleared")], ["sudoku", "sudoku", s => s.best, u("초", "s")], ["frisbee", "frisbee", s => s.best, u("점", "pts")], ["numball", "numball", s => s.best, u("번 만에", "tries")], ["wires", "wires", s => s.best, u("초", "s")], ["crossing", "crossing", s => s.best, u("점", "pts")], ["climb", "climb", s => s.best, u("층", "floors")], ["deadline", "deadline", s => s.best, u("점", "pts")], ["maze", "maze", s => s.best, u("초", "s")], ["chosung", "chosung", s => s.best, u("점", "pts")], ["tiles", "tiles", s => s.w, u("번 정리", "sorted")], ["hanoi", "hanoi", s => s.perf, u("번 깔끔하게", "perfect")], ["reversi", "reversi", s => s.w, u("승", "wins")], ["robovac", "robovac", s => s.best, u("대", "caught")], ["peg", "peg", s => s.best, u("알 남김", "left")], ["dots", "dots", s => s.w, u("승", "wins")], ["runner", "runner", s => s.best, u("m", "m")], ["watersort", "watersort", s => s.w, u("번 정리", "sorted")], ["bowling", "bowling", s => s.best, u("점", "pts")], ["wordle", "wordle", s => s.w, u("번 맞힘", "solved")], ["cardgolf", "cardgolf", s => s.best, u("점", "pts")], ["connect4", "connect4", s => s.w, u("승", "wins")], ["oddcolor", "oddcolor", s => s.best, u("개", "found")], ["balloonwar", "balloonwar", s => s.w, u("승", "wins")], ["linkup", "linkup", s => s.w, u("판", "boards")], ["mancala", "mancala", s => s.w, u("승", "wins")], ["darts", "darts", s => s.best, u("점", "pts")], ["skyline", "skyline", s => s.w, u("판", "solved")], ["snackcatch", "snackcatch", s => s.best, u("점", "pts")], ["icepath", "icepath", s => s.par, u("판 최소 수", "perfect")], ["yacht", "yacht", s => s.best, u("점", "pts")], ["clubroom", "clubroom", s => Math.floor(s.tot), v => `🔥${v >= 1e6 ? (v / 1e6).toFixed(1) + "M" : v >= 1e4 ? (v / 1e3).toFixed(0) + "k" : v}`],
    ["slidepuzzle", "slidepuzzle", s => s.best3, u("수(3x3)", "moves (3x3)")], ["spotdiff", "spotdiff", s => s.wins, u("번 찾음", "solved")],
  ];
  // 메달 기준 [동, 은, 금, 낮을수록 좋은가]. 처음 딸 때 XP(동 10, 은 25, 금 60). 기준을 모르는 놀이는 넣지 않는다.
  const MEDAL = { hoops: [3, 6, 10], memory: [30, 24, 20, 1], g2048: [128, 256, 512], jumprope: [10, 30, 60], typing: [100, 200, 300], bubbles: [10, 20, 30], cheer: [4, 7, 10], whack: [20, 40, 60], stack: [10, 20, 30], guess: [2000, 3500, 4500], omok: [1, 3, 10], dodge: [10, 25, 40], flap: [5, 15, 30], sweeper: [180, 90, 50, 1], reflex: [350, 280, 230, 1], bricks: [150, 300, 600], timetable: [500, 2000, 5000], golf: [13, 10, 8, 1], pingpong: [1, 3, 10], slidepuzzle: [60, 40, 28, 1], spotdiff: [1, 5, 15], wordsearch: [180, 100, 60, 1], match3: [500, 900, 1400], nonogram: [1, 4, 8], sokoban: [2, 4, 6], lightsout: [1, 5, 20], hanoi: [1, 5, 15], reversi: [1, 5, 20], robovac: [2, 4, 7], peg: [4, 2, 1, 1], dots: [1, 5, 20], runner: [200, 500, 900], watersort: [1, 5, 20], bowling: [40, 65, 85], wordle: [1, 10, 30], cardgolf: [8, 4, 0, 1], connect4: [1, 5, 20], oddcolor: [10, 20, 30], balloonwar: [1, 5, 20], linkup: [1, 10, 30], mancala: [1, 5, 20], darts: [100, 180, 250], skyline: [1, 10, 30], snackcatch: [20, 50, 90], icepath: [1, 10, 30], yacht: [120, 180, 230], sudoku: [300, 150, 80, 1], clubroom: [1000, 100000, 1000000], frisbee: [4, 8, 12], numball: [8, 6, 4, 1], wires: [120, 60, 30, 1], crossing: [15, 35, 60], climb: [15, 40, 80], deadline: [200, 800, 2000], maze: [180, 90, 45, 1], chosung: [80, 160, 220], tiles: [1, 5, 20] };
  const MI = ["🥉", "🥈", "🥇"], MXP = [10, 25, 60];
  function medal(id, v) { const m = MEDAL[id]; if (!m || !v) return -1; let k = -1; for (let i = 0; i < 3; i++) if (m[3] ? v <= m[i] : v >= m[i]) k = i; return k; }
  function rows() {
    const out = [];
    for (const [id, mod, get, fmt] of DEF) {
      const m = K[mod]; if (!m) continue; let s = null; try { s = m.state; } catch (e) {} if (!s) continue;
      const it = K.fun && K.fun.items && K.fun.items.find(x => x.id === id); if (!it) continue;
      let v = 0; try { v = get(s) || 0; } catch (e) {} out.push({ id, it, v, txt: v ? fmt(v) : "-", m: medal(id, v) });
    }
    return out;
  }
  function reward(rs) {
    const n = rs.filter(r => r.v).length; let got = false;
    for (const m of [10, 20]) if (n >= m && !st.paid.includes(m)) { st.paid.push(m); got = true; const xp = m * 8; K.rpg.addXP(xp, L("내 기록장", "My records")); K.toast(L(`🏅 기록이 있는 놀이 ${m}개! +${xp} XP`, `🏅 Records in ${m} games! +${xp} XP`), true); }
    st.medals = st.medals || {};
    const fresh = [];
    for (const r of rs) for (let k = 0; k <= r.m; k++) { const key = r.id + k; if (st.medals[key]) continue; st.medals[key] = 1; got = true; fresh.push([r, k]); K.emit("medal", { id: r.id, k }); }
    if (fresh.length) {
      const xp = fresh.reduce((a, f) => a + MXP[f[1]], 0), [r, k] = fresh[fresh.length - 1]; K.rpg.addXP(xp, L("기록 메달", "Record medal"));
      K.toast(fresh.length === 1 ? L(`${MI[k]} ${r.it.t[0]} ${["동", "은", "금"][k]}메달! +${xp} XP`, `${MI[k]} ${["Bronze", "Silver", "Gold"][k]} medal in ${r.it.t[1]}! +${xp} XP`) : L(`🏅 기록 메달 ${fresh.length}개! +${xp} XP`, `🏅 ${fresh.length} record medals! +${xp} XP`), fresh.some(f => f[1] === 2));
    }
    if (got) save(); return n;
  }
  function open() {
    const card = document.getElementById("card"); if (!card) return; const rs = rows(), n = reward(rs);
    card.innerHTML = `<h2>🏅 ${L("내 기록장", "My records")}</h2><div class="fact"><small>${L(`기록이 있는 놀이 ${n}/${rs.length}. 10개, 20개를 채우면 선물. 누르면 바로 한 판.`, `${n}/${rs.length} games with a record. Gifts at 10 and 20. Tap one to play.`)}</small></div><div class="rc-l"></div><div class="row"></div>`;
    const box = card.querySelector(".rc-l");
    rs.forEach(r => { const b = document.createElement("button"); b.type = "button"; b.className = "rc-i" + (r.v ? "" : " no"); const a = document.createElement("span"); a.textContent = `${r.it.icon} ${L(r.it.t[0], r.it.t[1])}`; const v = document.createElement("b"); v.textContent = (r.m >= 0 ? MI[r.m] + " " : "") + r.txt; if (MEDAL[r.id]) { const m = MEDAL[r.id], nx = r.m + 1; if (nx < 3) b.title = L(`다음 ${MI[nx]} ${m[nx]}`, `Next ${MI[nx]} ${m[nx]}`); } b.append(a, v); b.onclick = () => { K.closeCard(); setTimeout(() => r.it.fn(), 60); }; box.append(b); });
    const x = document.createElement("button"); x.type = "button"; x.id = "c-close"; x.textContent = L("닫기", "Close"); x.onclick = () => K.closeCard(); card.querySelector(".row").append(x);
    card.hidden = false;
  }
  K.onBuilt(() => {
    const css = document.createElement("style"); css.textContent = ".rc-l{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:5px;margin:8px 0;max-height:56vh;overflow:auto}#hud #card .rc-i{display:flex;justify-content:space-between;align-items:center;gap:8px;text-align:left;padding:7px 10px;min-height:0}#hud #card .rc-i b{color:#ffd447;font-size:13px;white-space:nowrap}#hud #card .rc-i.no{opacity:.55}"; document.head.append(css);
    if (K.fun) K.fun.add({ id: "records", icon: "🏅", cat: "grow", t: ["내 기록장", "My records"], d: ["미니게임 최고 기록 모아 보기", "All your mini game bests in one place"], fn: open, badge: () => { const rs = rows(); return `🥇${rs.filter(r => r.m === 2).length} ${rs.filter(r => r.v).length}/${rs.length}`; } });
  });
  // 판이 도는 중에 지난 최고 기록을 넘으면 그 자리에서 한 번 "최고 기록 돌파!" (점수가 클수록 좋은 놀이만)
  let pbG = null, pbBase = 0, pbDone = false;
  function pbCheck() {
    if (!gid) return; const d = DEF.find(r => r[0] === gid), md = MEDAL[gid]; if (!d || (md && md[3])) return; const m = K[d[1]]; if (!m) return; let g = null; try { g = m.game; } catch (e) {} if (!g || typeof g !== "object") return;
    if (g !== pbG) { pbG = g; pbDone = false; try { pbBase = d[2](m.state) || 0; } catch (e) { pbBase = 0; } }
    if (pbDone || g.over || !pbBase) return; const live = typeof g.score === "number" ? g.score : typeof g.total === "number" ? g.total : null; if (live == null || live <= pbBase) return;
    pbDone = true; K.audio?.tune?.([[784, 0, .07], [988, 80, .07], [1319, 160, .14]]);
    const card = document.getElementById("card"), at = card && (card.querySelector(".rc-goal") || card.querySelector("h2")); if (!at) return;
    const p = document.createElement("div"); p.className = "rc-pb"; p.textContent = L(`🎉 최고 기록 돌파! (${pbBase} 넘음)`, `🎉 New personal best! (beat ${pbBase})`); at.after(p); setTimeout(() => p.remove(), 2600);
  }
  let tick = 0, pbt = 0; K.onFrame(dt => { if ((pbt += dt) > .25) { pbt = 0; try { pbCheck(); } catch (e) {} } if ((tick += dt) < 15) return; tick = 0; try { reward(rows()); } catch (e) {} });
  // 놀이 창 안 목표 줄: 창 제목이 기록장 놀이와 같으면 h2 아래에 "다음 메달까지" 한 줄. 판이 끝나는 이벤트에 바로 메달을 준다.
  function goalText(id) {
    const d = DEF.find(r => r[0] === id), m = MEDAL[id]; if (!d || !m) return ""; const mod = K[d[1]]; if (!mod) return ""; let v = 0; try { v = d[2](mod.state) || 0; } catch (e) {}
    const k = medal(id, v), nx = k + 1, best = v ? L(`최고 ${d[3](v)}`, `best ${d[3](v)}`) : L("아직 기록 없음", "no record yet");
    if (nx >= 3) return `🥇 ${L("금메달 달성", "Gold earned")}, ${best}`;
    return `${k >= 0 ? MI[k] + " " : ""}${L(`다음 ${MI[nx]} ${d[3](m[nx])}${m[3] ? " 이하" : ""}`, `next ${MI[nx]} ${d[3](m[nx])}${m[3] ? " or less" : ""}`)}, ${best}`;
  }
  let gid = "";
  function chip() {
    const card = document.getElementById("card"); if (!card || card.hidden) { gid = ""; return; } const h = card.querySelector("h2"); if (!h) return;
    const ht = h.textContent.trim(); if (!K.fun || !K.fun.items) return;
    const it = K.fun.items.find(x => MEDAL[x.id] && DEF.some(r => r[0] === x.id) && (ht.endsWith(x.t[0]) || ht.endsWith(x.t[1]))); gid = it ? it.id : ""; if (!it) return;
    let c = card.querySelector(".rc-goal"); if (!c) { c = document.createElement("div"); c.className = "rc-goal"; h.after(c); }
    c.textContent = goalText(it.id);
  }
  K.onBuilt(() => {
    const card = document.getElementById("card"); if (!card || !window.MutationObserver) return;
    const s = document.createElement("style"); s.textContent = "#card .rc-goal{text-align:center;font-size:12px;color:#ffd447;margin:-4px 0 4px;opacity:.9}#card .rc-pb{text-align:center;font:700 14px system-ui;color:#fff;background:linear-gradient(90deg,#ff7a59,#ffd447);border-radius:999px;padding:3px 10px;margin:2px auto 4px;width:max-content;max-width:90%;animation:rcpb 2.6s ease forwards}@keyframes rcpb{0%{transform:scale(.6);opacity:0}12%{transform:scale(1.08);opacity:1}20%{transform:scale(1)}80%{opacity:1}100%{opacity:0}}"; document.head.append(s);
    new MutationObserver(() => { try { chip(); } catch (e) {} }).observe(card, { childList: true, attributes: true, attributeFilter: ["hidden"] });
    const evs = new Set(DEF.map(r => r[0]).concat(DEF.map(r => r[1]), ["hoop"]));
    evs.forEach(ev => K.on(ev, () => setTimeout(() => { try { reward(rows()); chip(); } catch (e) {} }, 50)));
  });
  const golds = () => Object.keys(st.medals || {}).filter(k => k.endsWith("2")).length;
  K.records = { rows, open, medal, MEDAL, golds, goal: goalText, get state() { return st; } };
})();
