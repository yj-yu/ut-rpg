// 자연(campus-nature.js): 나무, 화단, 꽃, 잔디, 물, 산이 생기고 계절을 바꿔도 오류가 없는지. 계절마다 한 장씩 찍는다
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message)); page.on("console", m => { if (m.type() === "error") errs.push(m.text().slice(0, 200)); });
  await page.goto(base + "index.html?gfx=mid&server=off", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.nature, null, { timeout: 120000 });
  const c = await page.evaluate(() => window.__g.nature.counts); console.log("counts", JSON.stringify(c));
  if (!(c.trees > 50 && c.shrubs > 20 && c.flowers > 20)) throw Error("too little nature: " + JSON.stringify(c));
  for (const name of ["spring", "summer", "autumn", "winter", null]) {
    const got = await page.evaluate(n => window.__g.nature.setSeason(n), name);
    if (name && got !== name) throw Error("season " + name + " -> " + got);
    await page.waitForTimeout(1200); await page.screenshot({ path: `${out}/nature-${name || "auto"}.png` });
  }
  await page.evaluate(() => window.__g.nature.setSeason(null));
  if (errs.length) throw Error("errors: " + errs.join(" | "));
  await page.close();
};
