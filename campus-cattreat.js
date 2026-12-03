/* campus-cattreat.js: 같이 다니는 고양이(campus-buddy.js)에게 간식 주기. 🎮 놀거리의 "고양이 간식"에서 코인 2개로 간식을 주면
   그 고양이 마음(하트)이 하나 오른다(고양이마다 하루 두 번까지, 최대 10). 하트 3, 6, 10에 고양이가 작은 선물(도토리, 단추 같은 것)을 물어 오고,
   모은 선물은 같은 창에 진열된다. 간식을 주면 고양이 머리 위로 하트가 떠오른다(스프라이트 하나).
   저장 "<학교id>.cattreat" {hearts:{고양이 번호:하트}, day, fed:{번호:오늘 횟수}, gifts:[id]} . API: K.cattreat {feed(), open(), state, GIFTS} . 이벤트 K.emit("cattreat", {i, hearts}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".cattreat", COST = 2, MAXH = 10, STEPS = [3, 6, 10];
  const GIFTS = [["acorn", "🌰", "도토리", "An acorn"], ["button", "🔘", "떨어진 단추", "A lost button"], ["leaf", "🍁", "빨간 단풍잎", "A red maple leaf"], ["cap", "🧢", "병뚜껑", "A bottle cap"],
    ["ribbon", "🎀", "리본 조각", "A scrap of ribbon"], ["clip", "📎", "종이 집게", "A paper clip"], ["cone", "🌲", "솔방울", "A pine cone"], ["pebble", "🪨", "동글동글 조약돌", "A round pebble"],
    ["feather", "🪶", "새 깃털", "A bird feather"], ["ticket", "🎟️", "학식 식권 반쪽", "Half a cafeteria ticket"]];
  let st = { hearts: {}, day: "", fed: {}, gifts: [] }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  const today = () => new Date().toDateString();
  const wallet = () => (K.gacha ? K.gacha.wallet() : 0);
  const cat = () => (K.buddy && K.buddy.state.i >= 0 && K.hideseek ? K.hideseek.CATS[K.buddy.state.i % K.hideseek.CATS.length] : null);
  const nearCat = () => { const g = K.buddy && K.buddy.mesh; if (!g || !g.visible) return false; const P = K.player.pos; return Math.hypot(g.position.x - P.x, g.position.z - P.z) < 3.5; };
  let heart = null, ht = 0;
  function makeHeart() {
    const T = K.T, c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d");
    g.fillStyle = "#ff5a7a"; g.beginPath(); g.moveTo(32, 56); g.bezierCurveTo(4, 36, 6, 10, 22, 10); g.bezierCurveTo(28, 10, 32, 16, 32, 20); g.bezierCurveTo(32, 16, 36, 10, 42, 10); g.bezierCurveTo(58, 10, 60, 36, 32, 56); g.fill();
    const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace;
    heart = new T.Sprite(new T.SpriteMaterial({ map: tex, transparent: true, depthWrite: false })); heart.scale.setScalar(.5); heart.visible = false; K.scene.add(heart);
  }
  function feed() {
    const c = cat(); if (!c) { K.toast(L("🐟 먼저 👕 꾸미기에서 같이 다닐 고양이를 고르자.", "🐟 First pick a cat to walk with in 👕 Style.")); return null; }
    if (!nearCat()) { K.toast(L("🐟 고양이가 옆에 있을 때 주자.", "🐟 Give it when your cat is right beside you.")); return null; }
    const i = K.buddy.state.i; if (st.day !== today()) { st.day = today(); st.fed = {}; }
    if ((st.fed[i] || 0) >= 2) { K.toast(L(`🐟 ${c[0][0]}은(는) 오늘 배가 부르다. 내일 또!`, `🐟 ${c[0][1]} is full for today. Tomorrow!`)); return null; }
    if (wallet() < COST) { K.toast(L(`🪙 코인이 모자라다 (${wallet()}/${COST})`, `🪙 Not enough coins (${wallet()}/${COST})`)); return null; }
    if (K.gacha) K.gacha.give(-COST);
    st.fed[i] = (st.fed[i] || 0) + 1; const h = Math.min(MAXH, (st.hearts[i] || 0) + 1), up = h > (st.hearts[i] || 0); st.hearts[i] = h;
    let msg = L(`🐟 ${c[0][0]}이(가) 간식을 맛있게 먹었다. 마음 ${h}/${MAXH}`, `🐟 ${c[0][1]} loved the treat. Heart ${h}/${MAXH}`);
    if (up && STEPS.includes(h)) {
      const left = GIFTS.filter(gf => !st.gifts.includes(gf[0])), gf = left.length ? left[(i * 3 + h) % left.length] : null;
      if (gf) { st.gifts.push(gf[0]); msg += L(`. 답례로 ${gf[1]} ${gf[2]}을(를) 물어 왔다!`, `. It brought you ${gf[1]} ${gf[3].toLowerCase()} in return!`); }
      K.rpg.addXP(h === MAXH ? 150 : 40, L("고양이 마음", "Cat's heart"));
    } else K.rpg.addXP(5, L("고양이 간식", "Cat treat"));
    save(); K.toast(msg, up && STEPS.includes(h));
    if (heart) { const g = K.buddy.mesh; heart.position.set(g.position.x, g.position.y + .7, g.position.z); heart.visible = true; ht = 1.6; }
    K.audio?.tune([[660, 0, .06], [880, 80, .12]]);
    K.emit("cattreat", { i, hearts: h });
    return h;
  }
  function open() {
    const card = document.getElementById("card"); if (!card) return;
    const c = cat(), i = K.buddy ? K.buddy.state.i : -1, h = c ? st.hearts[i] || 0 : 0;
    const hearts = c ? "❤️".repeat(h) + "🤍".repeat(MAXH - h) : "";
    card.innerHTML = `<h2>🐟 ${L("고양이 간식", "Cat treats")}</h2><div class="fact ct-who"></div><div class="fact" style="letter-spacing:1px;text-align:center">${hearts}</div><div class="fact"><small>${L(`간식 한 번에 코인 ${COST}개, 가진 코인 ${wallet()}개. 마음 3, 6, 10에 선물을 물어 온다.`, `${COST} coins a treat, you have ${wallet()}. Gifts at hearts 3, 6 and 10.`)}</small></div><div class="ct-shelf"></div><div class="row"></div>`;
    card.querySelector(".ct-who").textContent = c ? L(`같이 다니는 고양이: ${c[0][0]}`, `Walking with: ${c[0][1]}`) : L("같이 다니는 고양이가 없다. 숨은 고양이를 찾고 👕 꾸미기에서 고르자.", "No cat walking with you. Find a hidden cat, then pick it in 👕 Style.");
    const shelf = card.querySelector(".ct-shelf");
    GIFTS.forEach(gf => { const s = document.createElement("span"); s.className = "ct-g" + (st.gifts.includes(gf[0]) ? "" : " no"); s.textContent = st.gifts.includes(gf[0]) ? gf[1] : "?"; s.title = st.gifts.includes(gf[0]) ? L(gf[2], gf[3]) : ""; shelf.append(s); });
    const row = card.querySelector(".row");
    if (c) { const b = document.createElement("button"); b.type = "button"; b.textContent = L(`🐟 간식 주기 (코인 ${COST})`, `🐟 Give a treat (${COST} coins)`); b.disabled = wallet() < COST; b.onclick = () => { feed(); open(); }; row.append(b); }
    const x = document.createElement("button"); x.type = "button"; x.id = "c-close"; x.className = "ghost"; x.textContent = L("닫기", "Close"); x.onclick = () => K.closeCard(); row.append(x);
    card.hidden = false;
  }
  K.onBuilt(() => {
    makeHeart();
    const css = document.createElement("style"); css.textContent = ".ct-shelf{display:grid;grid-template-columns:repeat(5,1fr);gap:6px;margin:6px 0}.ct-g{display:flex;align-items:center;justify-content:center;aspect-ratio:1;border-radius:9px;background:#24313f;font-size:22px}.ct-g.no{opacity:.45;font-size:16px;color:#9fb0c2}"; document.head.append(css);
    if (K.fun) K.fun.add({ id: "cattreat", icon: "🐟", t: ["고양이 간식", "Cat treats"], d: ["같이 다니는 고양이 마음 키우기", "Win your walking cat's heart"], fn: open, ok: () => !!K.buddy, badge: () => { const c = cat(); return c ? "❤️" + (st.hearts[K.buddy.state.i] || 0) : ""; } });
  });
  K.onFrame(dt => { if (!heart || ht <= 0) return; ht -= dt; heart.position.y += dt * .6; heart.material.opacity = Math.min(1, ht); if (ht <= 0) heart.visible = false; });
  K.cattreat = { feed, open, GIFTS, get state() { return st; } };
})();
