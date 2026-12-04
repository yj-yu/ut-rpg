// 진눈깨비: 가짜 날씨 비(61)에 기온 0.5°C면 KRPG.weather.sleet이고 흰 알갱이가 보이며, 8°C면 아니다.
// node tests/run.js tests/sleettest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  async function run(vis) {
    const page = await browser.newPage({ viewport: { width: 800, height: 500 } }), errs = [];
    page.on("pageerror", e => errs.push(e.message));
    await page.route(/api\.open-meteo\.com/, r => r.fulfill({ contentType: "application/json", body: JSON.stringify({ current: { temperature_2m: vis, weather_code: 61, cloud_cover: 90 }, hourly: { precipitation_probability: [0, 0, 0], weather_code: [1, 1, 1] } }) }));
    await page.goto(base + "index.html?gfx=low&server=off&weather=on", { waitUntil: "commit" });
    await page.waitForFunction(() => window.__g && window.__g.player && window.__g.weather && window.__g.weather.code === 61, null, { timeout: 90000 });
    await page.evaluate(() => KRPG.clock?.setTime?.(13, 0));
    await page.waitForTimeout(2500);
    const r = await page.evaluate(() => ({ sleet: KRPG.weather.sleet, drops: KRPG.scene.children.some(o => o.isPoints && o.visible && o.material.size === .07) }));
    await page.close(); if (errs.length) throw Error(errs.join("\n")); return r;
  }
  const a = await run(8), b = await run(0.5);
  console.log("INFO warm", JSON.stringify(a), "cold", JSON.stringify(b));
  if (a.sleet || !b.sleet || !b.drops) throw Error("sleet wrong");
};
