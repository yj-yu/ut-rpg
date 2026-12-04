/* campus-loginbonus.js: 출석 선물판. 하루에 한 번(실제 날짜) 들어오면 일곱 칸 선물판의 다음 칸을 저절로 받는다. 연속이 아니어도 된다(쉬어도 칸은 그대로).
   칸: 코인 1, XP 40, 코인 2, XP 80, 코인 3, XP 120, 일곱째 칸은 코인 6과 XP 200. 일곱 칸을 채우면 판이 새로 시작하고 완주 횟수가 는다.
   받을 때 토스트 하나, 놀거리 '오늘' 탭에서 판을 볼 수 있다. 자동 테스트(navigator.webdriver)에서는 저절로 받지 않는다(K.loginbonus.claim()으로).
   저장 "<학교id>.loginbonus" {day, n, laps} . API: K.loginbonus {claim(), open(), state, GIFTS} . 이벤트 K.emit("loginbonus", {n}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".loginbonus";
  const GIFTS = [["🪙", 1, 0], ["⭐", 0, 40], ["🪙", 2, 0], ["⭐", 0, 80], ["🪙", 3, 0], ["⭐", 0, 120], ["🎁", 6, 200]];
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
  let st = { day: "", n: 0, laps: 0 }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  const txt = g => [g[1] ? L(`코인 ${g[1]}개`, `${g[1]} coin${g[1] > 1 ? "s" : ""}`) : "", g[2] ? `${g[2]} XP` : ""].filter(Boolean).join(", ");
  function claim() {
    if (st.day === today()) return null;
    const i = st.n % 7, g = GIFTS[i]; st.day = today(); st.n++; if (st.n % 7 === 0) st.laps++; save();
    if (g[1]) K.gacha?.give(g[1]); if (g[2]) K.rpg.addXP(g[2], L("출석 선물", "Daily gift"));
    K.toast(L(`${g[0]} 출석 선물 ${i + 1}일째: ${txt(g)}${i === 6 ? "! 선물판 완주" : ""}`, `${g[0]} Daily gift, day ${i + 1}: ${txt(g)}${i === 6 ? ". Board complete!" : ""}`), i === 6);
    K.emit("loginbonus", { n: st.n }); return g;
  }
  function open() {
    const card = document.getElementById("card"); if (!card) return; claim();
    const done = st.n % 7 === 0 && st.n ? 7 : st.n % 7;
    card.innerHTML = `<h2>🗓️ ${L("출석 선물판", "Daily gift board")}</h2><div class="fact">${L("하루 한 번 들어오면 다음 칸을 받는다. 쉬어도 칸은 그대로 남는다.", "Come by once a day for the next square. Missing a day doesn't reset it.")}</div><div class="lb-g">${GIFTS.map((g, i) => `<div class="lb-c${i < done ? " on" : ""}${i === 6 ? " big" : ""}"><small>${L(`${i + 1}일`, `Day ${i + 1}`)}</small><b>${i < done ? "✅" : g[0]}</b><small>${txt(g)}</small></div>`).join("")}</div><p class="lb-n">${L(`완주 ${st.laps}번. 다음 선물은 내일.`, `Completed ${st.laps} time${st.laps === 1 ? "" : "s"}. Next gift tomorrow.`)}</p><div class="row"><button type="button" id="c-close">${L("닫기", "Close")}</button></div>`;
    card.querySelector("#c-close").onclick = () => K.closeCard(); card.hidden = false;
  }
  K.onBuilt(() => {
    const css = document.createElement("style"); css.textContent = ".lb-g{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin:8px 0}.lb-c{border-radius:10px;padding:6px 4px;text-align:center;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.14);display:flex;flex-direction:column;gap:2px}.lb-c b{font-size:24px}.lb-c small{font-size:10.5px;opacity:.85}.lb-c.on{background:rgba(95,191,122,.2);border-color:#5fbf7a}.lb-c.big{grid-column:span 2;border-color:#ffd447}.lb-n{text-align:center;font-size:12.5px;opacity:.85}";
    document.head.append(css);
    if (K.fun) K.fun.add({ id: "loginbonus", icon: "🗓️", t: ["출석 선물판", "Daily gift board"], d: ["하루 한 번 들어오면 선물 한 칸", "One gift square for each day you visit"], cat: "daily", fn: open, badge: () => st.day === today() ? "" : L("받기", "Claim") });
    if (!navigator.webdriver) setTimeout(claim, 4000);
  });
  K.loginbonus = { claim, open, GIFTS, get state() { return st; } };
})();
