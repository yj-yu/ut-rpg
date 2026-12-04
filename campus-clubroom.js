/* campus-clubroom.js: 동아리방 키우기(방치형). 📣 홍보를 누르면 🔥 열정이 모이고, 열정으로 동아리방 살림(의자, 기타, 소파, 빔 프로젝터, 야식 냉장고, 트로피)을 들이면 가만히 있어도 열정이 쌓인다.
   메가폰은 누를 때 얻는 열정을 두 배로. 값은 살 때마다 15%씩 오른다. 창을 닫아도 시간으로 계산해 쌓이고(최대 8시간), 매 프레임 계산은 하지 않는다(창이 열려 있을 때만 0.5초마다 화면 갱신).
   모은 열정 합계가 천, 만, 십만, 백만을 처음 넘을 때 XP(십만, 백만은 코인도). 저장 "<학교id>.clubroom" {p, tot, own:[], mega, t, paid:[]} .
   API: K.clubroom {open(), tap(), buy(i), tick(now), rate(), ITEMS, state} . 이벤트 K.emit("clubroom", {i, n}) 살림을 들일 때. */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".clubroom", CAP = 8 * 3600;
  // [아이콘, 이름 ko, en, 초당 열정, 첫 값]
  const ITEMS = [["🪑", "접이식 의자", "Folding chair", .2, 15], ["🎸", "중고 기타", "Used guitar", 1, 100], ["🛋️", "물려받은 소파", "Hand-me-down sofa", 5, 600], ["📽️", "빔 프로젝터", "Projector", 20, 3000], ["🍕", "야식 냉장고", "Snack fridge", 80, 15000], ["🏆", "대회 트로피", "Contest trophy", 300, 80000]];
  const MARKS = [[1e3, 30, 0], [1e4, 60, 0], [1e5, 100, 2], [1e6, 200, 4]];
  let st = { p: 0, tot: 0, own: [], mega: 0, t: 0, paid: [] }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  ITEMS.forEach((_, i) => { st.own[i] = st.own[i] || 0; });
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let iv = 0, css = false;
  const rate = () => ITEMS.reduce((a, it, i) => a + it[3] * st.own[i], 0);
  const cost = i => Math.ceil(ITEMS[i][4] * Math.pow(1.15, st.own[i]));
  const megaCost = () => 50 * Math.pow(4, st.mega);
  const fmt = v => v >= 1e6 ? (v / 1e6).toFixed(2) + "M" : v >= 1e4 ? (v / 1e3).toFixed(1) + "k" : String(Math.floor(v));
  function gain(v) { st.p += v; st.tot += v; }
  function tick(now) {
    now = now || Date.now(); if (!st.t) { st.t = now; return 0; } const s = Math.min(CAP, Math.max(0, (now - st.t) / 1000)); st.t = now; const g = rate() * s; if (g) gain(g); return g;
  }
  function milestones() {
    for (const [m, xp, c] of MARKS) if (st.tot >= m && !st.paid.includes(m)) {
      st.paid.push(m); K.rpg.addXP(xp, L("동아리방 키우기", "Club room")); if (c && K.gacha) K.gacha.give(c);
      K.toast(L(`🔥 열정 ${fmt(m)} 모음! +${xp} XP${c ? `, 코인 ${c}` : ""}`, `🔥 ${fmt(m)} passion gathered! +${xp} XP${c ? `, ${c} coins` : ""}`), true);
    }
  }
  function tap() { tick(); gain(Math.pow(2, st.mega)); K.audio?.blip?.(700, .01); milestones(); save(); paint(); return st.p; }
  function buy(i) {
    tick(); if (i === "mega") { const c = megaCost(); if (st.p < c) return false; st.p -= c; st.mega++; }
    else { const c = cost(i); if (st.p < c) return false; st.p -= c; st.own[i]++; K.emit("clubroom", { i, n: st.own[i] }); }
    K.audio?.blip?.(980, .03); milestones(); save(); paint(); return true;
  }
  function paint() {
    const card = document.getElementById("card"), box = card && card.querySelector(".cr-l"); if (!box) { clearInterval(iv); iv = 0; return; }
    card.querySelector(".cr-p").textContent = `🔥 ${fmt(st.p)}`; card.querySelector(".cr-r").textContent = L(`초당 ${fmt(rate() < 10 ? Math.round(rate() * 10) / 10 : rate())}  누르면 +${Math.pow(2, st.mega)}`, `${fmt(rate() < 10 ? Math.round(rate() * 10) / 10 : rate())}/s  tap +${Math.pow(2, st.mega)}`);
    box.querySelectorAll("button").forEach(b => { const i = b.dataset.i, c = i === "mega" ? megaCost() : cost(+i); b.disabled = st.p < c; b.querySelector("b").textContent = `🔥${fmt(c)}`; b.querySelector("em").textContent = i === "mega" ? `x${Math.pow(2, st.mega)}` : `${st.own[+i]}`; });
    const room = card.querySelector(".cr-room"); room.textContent = ITEMS.map((it, i) => it[0].repeat(Math.min(5, st.own[i]))).join("") || L("텅 빈 동아리방", "An empty club room");
  }
  function open() {
    const card = document.getElementById("card"); if (!card) return; const g = tick(); milestones(); save();
    if (!css) { css = true; const s = document.createElement("style"); s.textContent = ".cr-top{display:flex;align-items:center;justify-content:space-between;gap:8px}.cr-p{font:700 22px sans-serif;color:#ffb347}.cr-r{font-size:12px;opacity:.8}.cr-room{min-height:30px;margin:6px 0;padding:6px;border-radius:8px;background:#3a2f28;font-size:20px;letter-spacing:2px;text-align:center;word-break:break-all}#hud #card .cr-tap{font-size:26px;min-width:64px;min-height:56px;border-radius:14px}.cr-l{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:5px;max-height:44vh;overflow:auto}#hud #card .cr-l button{display:grid;grid-template-columns:auto 1fr auto;align-items:center;gap:6px;text-align:left;min-height:0;padding:6px 8px;font-size:12px}#hud #card .cr-l button span{font-size:20px}#hud #card .cr-l button b{color:#ffb347;font-weight:600}#hud #card .cr-l button em{grid-column:3;font-style:normal;opacity:.75}#hud #card .cr-l button:disabled{opacity:.45}"; document.head.append(s); }
    card.innerHTML = `<h2>🔥 ${L("동아리방 키우기", "Club room")}</h2><div class="cr-top"><div><div class="cr-p"></div><div class="cr-r"></div></div><button type="button" class="cr-tap" title="${L("홍보하기", "Promote")}">📣</button></div><div class="cr-room"></div><div class="cr-l"></div>${g >= 1 ? `<div class="fact"><small>${L(`없는 동안 열정 ${fmt(g)} 쌓임`, `${fmt(g)} passion gathered while you were away`)}</small></div>` : ""}<div class="row"></div>`;
    card.querySelector(".cr-tap").onclick = tap;
    const box = card.querySelector(".cr-l");
    const mk = (i, ic, t, d) => { const b = document.createElement("button"); b.type = "button"; b.className = "ghost"; b.dataset.i = i; b.title = d; const s = document.createElement("span"); s.textContent = ic; const w = document.createElement("div"); w.textContent = t; const c = document.createElement("b"); w.append(document.createElement("br"), c); const e = document.createElement("em"); b.append(s, w, e); b.onclick = () => buy(i === "mega" ? "mega" : +i); box.append(b); };
    mk("mega", "📢", L("메가폰", "Megaphone"), L("누를 때 열정 두 배", "Doubles passion per tap"));
    ITEMS.forEach((it, i) => mk(String(i), it[0], L(it[1], it[2]), L(`초당 +${it[3]}`, `+${it[3]}/s`)));
    const x = document.createElement("button"); x.type = "button"; x.id = "c-close"; x.textContent = L("닫기", "Close"); x.onclick = () => { clearInterval(iv); iv = 0; K.closeCard(); }; card.querySelector(".row").append(x);
    paint(); card.hidden = false; clearInterval(iv); iv = setInterval(() => { const c = document.getElementById("card"); if (!c || c.hidden || !c.querySelector(".cr-l")) { clearInterval(iv); iv = 0; save(); return; } tick(); milestones(); paint(); }, 500);
  }
  K.onBuilt(() => {
    if (K.fun) K.fun.add({ id: "clubroom", icon: "🔥", t: ["동아리방 키우기", "Club room"], d: ["눌러 모으고 살림 들이기, 없는 동안에도 쌓임", "Tap, furnish, and earn even while away"], cat: "grow", fn: open, badge: () => !st.tot ? "" : `🔥${fmt(st.p + (st.t ? rate() * Math.min(CAP, (Date.now() - st.t) / 1000) : 0))}` });
  });
  addEventListener("pagehide", () => { if (st.t) { tick(); save(); } });
  K.clubroom = { open, tap, buy, tick, rate, ITEMS, get state() { return st; } };
})();
