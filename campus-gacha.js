/* campus-gacha.js: 캠퍼스 굿즈 뽑기. 주운 코인(campus-coins.js)을 써서 뽑기 기계를 돌린다.
   식당 건물 카드(식당이 없으면 동아리, 행정 건물)에 단추. 한 번에 코인 8개. 굿즈 20종(흔함, 드묾, 아주 드묾, 전설), 겹치면 XP로 바꿔 준다.
   저장 "<학교id>.gacha" {spent, got:{id:개수}, pulls} . API: K.gacha {pull(), wallet(), give(n) 코인 보태기, state, ITEMS, open()} . 이벤트 K.emit("gacha", {id, rare, first}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".gacha", COST = 8;
  const FOOD_RX = /식당|학생회관|카페|푸드|cafeteria|dining|café|cafe/i;
  let st = { spent: 0, got: {}, pulls: 0 }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  const SN = () => L(window.SCHOOL.short[0], window.SCHOOL.short[1]);
  // r: 0 흔함, 1 드묾, 2 아주 드묾, 3 전설
  const ITEMS = [
    ["pen", 0, "🖊️", ["학교 로고 볼펜", "School logo pen"]], ["note", 0, "📓", ["스프링 노트", "Spiral notebook"]], ["sticker", 0, "🏷️", ["건물 스티커", "Building sticker"]],
    ["badge", 0, "📛", ["새내기 배지", "Freshman pin"]], ["cup", 0, "🥤", ["텀블러", "Tumbler"]], ["socks", 0, "🧦", ["학교 색 양말", "School-color socks"]],
    ["key", 0, "🔑", ["사물함 열쇠고리", "Locker keyring"]], ["clip", 0, "📎", ["책갈피 클립", "Bookmark clip"]],
    ["mascot", 1, "🧸", ["마스코트 인형", "Mascot plush"]], ["hoodie", 1, "🧥", ["과잠 미니어처", "Mini varsity jacket"]], ["umbrella", 1, "☂️", ["학교 우산", "School umbrella"]],
    ["map", 1, "🗺️", ["옛 캠퍼스 지도 엽서", "Old campus map postcard"]], ["cat", 1, "🐈", ["캠퍼스 고양이 키링", "Campus cat keyring"]], ["shuttle", 1, "🚌", ["셔틀 버스 모형", "Shuttle bus model"]],
    ["snow", 2, "🔮", ["캠퍼스 스노볼", "Campus snow globe"]], ["record", 2, "💿", ["응원가 음반", "Fight song record"]], ["lamp", 2, "🏮", ["가로등 무드등", "Street lamp night light"]],
    ["diploma", 2, "📜", ["미니 졸업장", "Mini diploma"]], ["clock", 3, "🕰️", ["시계탑 오르골", "Clock tower music box"]], ["crown", 3, "🎖️", ["개교 기념 메달", "Founding anniversary medal"]]
  ];
  const RW = [62, 27, 9, 2], RN = [["흔함", "Common"], ["드묾", "Rare"], ["아주 드묾", "Epic"], ["전설", "Legendary"]], RC = ["#cfd6df", "#6fc3ff", "#c58bff", "#ffd447"];
  const wallet = () => (K.coins ? K.coins.state.total : 0) - st.spent;
  const isFood = B => (K.campusFood ? K.campusFood.isFood(B) : false) || B.b.k === "food" || FOOD_RX.test(B.b.n || "") || FOOD_RX.test(B.b.en || "");
  function pull() {
    if (wallet() < COST) { K.toast(L(`🪙 코인이 모자라다 (${wallet()}/${COST}). 길에 떠 있는 코인을 주워 오자`, `🪙 Not enough coins (${wallet()}/${COST}). Go grab the floating coins`)); return null; }
    st.spent += COST; st.pulls++;
    let r = Math.random() * 100, rare = 0; for (let i = 0; i < 4; i++) { if (r < RW[i]) { rare = i; break; } r -= RW[i]; }
    const pool = ITEMS.filter(i => i[1] === rare), it = pool[Math.floor(Math.random() * pool.length)], first = !st.got[it[0]];
    st.got[it[0]] = (st.got[it[0]] || 0) + 1; save();
    const xp = first ? [20, 40, 80, 200][rare] : [5, 10, 20, 50][rare];
    K.rpg.addXP(xp, L("굿즈 뽑기", "Merch capsule"));
    K.toast(L(`${it[2]} ${RN[rare][0]}! ${SN()} ${it[3][0]}${first ? " (새 굿즈)" : ""} +${xp} XP`, `${it[2]} ${RN[rare][1]}! ${SN()} ${it[3][1]}${first ? " (new)" : ""} +${xp} XP`), rare >= 1 || first);
    K.audio?.tune(rare >= 2 ? [[523, 0, .08], [659, 70, .08], [784, 140, .08], [1047, 210, .08], [1319, 280, .35]] : [[660, 0, .08], [880, 90, .15]]);
    if (first && Object.keys(st.got).length === ITEMS.length) { K.rpg.addXP(300, L("굿즈 도감 완성", "Merch collection")); K.toast(L("🎰 굿즈 20종을 다 모았다!", "🎰 All 20 merch items collected!"), true); }
    K.emit("gacha", { id: it[0], rare, first });
    return it;
  }
  function open() {
    const card = document.getElementById("card"); if (!card) return;
    const n = Object.keys(st.got).length;
    card.innerHTML = `<h2>🎰 ${L("굿즈 뽑기", "Merch capsules")}</h2><div class="fact">${L(`한 번에 코인 ${COST}개. 가진 코인 ${wallet()}개. 모은 굿즈 ${n}/${ITEMS.length}`, `${COST} coins a pull. You have ${wallet()}. Collected ${n}/${ITEMS.length}`)}</div><div class="gc-grid"></div><div class="row"></div>`;
    const grid = card.querySelector(".gc-grid");
    for (const it of ITEMS) {
      const c = st.got[it[0]] || 0, d = document.createElement("div"); d.className = "gc" + (c ? "" : " no"); d.style.borderColor = RC[it[1]];
      const i = document.createElement("span"); i.textContent = c ? it[2] : "❔";
      const t = document.createElement("small"); t.textContent = c ? L(...it[3]) + (c > 1 ? ` x${c}` : "") : L(RN[it[1]][0], RN[it[1]][1]);
      d.append(i, t); grid.append(d);
    }
    const row = card.querySelector(".row"), b = document.createElement("button"); b.type = "button";
    b.textContent = L(`🎰 뽑기 (코인 ${COST})`, `🎰 Pull (${COST} coins)`); b.disabled = wallet() < COST; b.onclick = () => { pull(); open(); }; row.append(b);
    const c = document.createElement("button"); c.type = "button"; c.id = "c-close"; c.className = "ghost"; c.textContent = L("닫기", "Close"); c.onclick = () => K.closeCard(); row.append(c);
    card.hidden = false;
  }
  K.on("card", ({ B, row }) => {
    if (!row || !B || !B.b.in) return;
    const anyFood = K.buildings.some(o => o.b.in && isFood(o));
    if (anyFood ? !isFood(B) : B.b.k !== "club" && B.b.k !== "admin") return;
    const b = document.createElement("button"); b.type = "button"; b.textContent = L("🎰 굿즈 뽑기", "🎰 Merch capsules");
    b.onclick = () => { K.closeCard(); open(); }; row.prepend(b);
  });
  K.onBuilt(() => {
    const css = document.createElement("style");
    css.textContent = ".gc-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(84px,1fr));gap:6px;margin:8px 0;max-height:46vh;overflow:auto}.gc{display:flex;flex-direction:column;align-items:center;gap:3px;padding:8px 4px;border-radius:9px;border:2px solid;background:rgba(127,127,127,.12)}.gc span{font-size:24px;line-height:1}.gc small{font-size:11px;text-align:center;line-height:1.25}.gc.no{opacity:.5;border-style:dashed}";
    document.head.append(css);
    (K.helpLines = K.helpLines || []).push(L("🎰 주운 코인으로 식당 건물 카드의 굿즈 뽑기를 돌릴 수 있다. 20종 모으기.", "🎰 Spend picked-up coins on merch capsules from a cafeteria card. Collect all 20."));
  });
  K.onBuilt(() => { if (K.fun) K.fun.add({ id: "gacha", icon: "🎰", t: ["굿즈 뽑기", "Merch capsules"], d: ["코인 8개로 학교 굿즈 20종 모으기", "Spend 8 coins, collect 20 merch items"], fn: open }); });
  K.gacha = { pull, open, wallet, ITEMS, give(n) { st.spent -= n; save(); }, get state() { return st; } };
})();
