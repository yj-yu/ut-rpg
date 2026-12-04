// 우박: 가짜 날씨 96(우박 동반 뇌우)이면 KRPG.weather.hail이고 굵은 흰 알갱이(크기 .12)가 보인다. 오류 없음.
// node tests/run.js tests/hailtest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 800, height: 500 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  await page.route(/api\.open-meteo\.com/, r => r.fulfill({ contentType: "application/json", body: JSON.stringify({ current: { temperature_2m: 18, weather_code: 96, cloud_cover: 95 }, hourly: { precipitation_probability: [0, 0, 0], weather_code: [1, 1, 1] } }) }));
  await page.goto(base + "index.html?gfx=low&server=off&weather=on", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && window.__g.weather && window.__g.weather.code === 96, null, { timeout: 90000 });
  await page.evaluate(() => KRPG.clock?.setTime?.(15, 0));
  await page.evaluate(async () => { for (let i = 0; i < 60; i++) await new Promise(r => requestAnimationFrame(r)); });
  const r = await page.evaluate(() => ({ hail: KRPG.weather.hail, drops: KRPG.scene.children.some(o => o.isPoints && o.visible && o.material.size === .12) }));
  await page.screenshot({ path: `${out}/hail.png` });
  console.log("INFO", JSON.stringify(r));
  if (!r.hail || !r.drops) throw Error("no hail");
  if (errs.length) throw Error(errs.join("\n"));
};
