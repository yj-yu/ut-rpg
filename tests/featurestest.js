// 공용 생활 기능: 학식 버프, 고양이 쓰다듬기, 오늘의 도전, 사진, 가로등, 소리 버튼이 오류 없이 도는지
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message)); page.on("console", m => { if (m.type() === "error") errs.push(m.text()); });
  await page.goto(base + "index.html?gfx=mid&server=off", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && window.__g.daily, null, { timeout: 90000 });
  await page.waitForTimeout(1500);
  const r = await page.evaluate(async () => {
    const K = window.__g, o = {};
    o.lamps = K.lamps ? K.lamps.count : 0; o.cats = K.critters.cats.length; o.birds = K.critters.birds.length;
    o.buttons = ["b-audio", "b-daily", "b-photo"].filter(id => document.getElementById(id)).length;
    o.daily = K.daily.list().length;
    const c = K.critters.cats[0]; K.player.pos.x = c.x + 1; K.player.pos.z = c.z; o.pet = K.critters.pet();
    const xp0 = K.rpg.state.xp; K.photo.shoot(); o.photoXP = K.rpg.state.xp - xp0; o.album = K.photo.album.length;
    if (K.campusFood) { // 학교 자체 식당 모듈(예: 시립대 food.js)이 있으면 campus-food.js는 빠진다
      const B = K.buildings.find(b => K.campusFood.isFood(b)) || K.buildings.find(b => b.b.in);
      B.b.k = "food"; K.openCard(B, null);
      const btn = [...document.querySelectorAll("#card .row button:not(#c-close)")].find(b => /밥 먹기|Eat/.test(b.title)); /* 배달 러시 같은 다른 단추가 앞에 올 수 있다 */ o.menuBtn = !!btn; if (btn) btn.click();
      o.speedMul = K.speedMul; K.closeCard();
    } else { o.menuBtn = true; o.speedMul = 2; }
    o.dock = document.querySelectorAll("#hx-audio,#hx-daily,#hx-photo").length;
    K.clock.setTime(22, 0); await new Promise(r => setTimeout(r, 900));
    return o;
  });
  console.log(JSON.stringify(r));
  await page.evaluate(() => { const K = window.__g; K.closeCard?.(); document.querySelectorAll("dialog[open]").forEach(d => d.close()); document.getElementById("daily").hidden = false; });
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/features-night.png` });
  if (!r.cats || !r.birds || r.buttons !== 3 || r.daily !== 3 || !r.pet || !r.album || !r.menuBtn || !(r.speedMul > 1)) throw Error("feature check failed " + JSON.stringify(r));
  if (errs.length) throw Error("errors: " + errs.join(" | "));
  await page.close();
};
