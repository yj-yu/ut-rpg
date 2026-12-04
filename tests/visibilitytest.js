// 실제 가시거리: 가짜 날씨 가시거리 3km면 안개 거리(scene.fog.far)가 맑은 날(30km)보다 짧아야 한다.
// node tests/run.js tests/visibilitytest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  async function run(vis) {
    const page = await browser.newPage({ viewport: { width: 800, height: 500 } }), errs = [];
    page.on("pageerror", e => errs.push(e.message));
    await page.route(/api\.open-meteo\.com/, r => r.fulfill({ contentType: "application/json", body: JSON.stringify({ current: { temperature_2m: 5, weather_code: 1, cloud_cover: 20, visibility: vis }, hourly: { precipitation_probability: [0, 0, 0], weather_code: [1, 1, 1] } }) }));
    await page.goto(base + "index.html?gfx=low&server=off&weather=on", { waitUntil: "commit" });
    await page.waitForFunction(() => window.__g && window.__g.player && window.__g.weather && window.__g.weather.code === 1, null, { timeout: 90000 });
    await page.evaluate(() => KRPG.clock?.setTime?.(13, 0));
    await page.waitForTimeout(2500);
    const r = await page.evaluate(() => ({ far: KRPG.scene.fog && KRPG.scene.fog.far, vis: KRPG.weather.vis }));
    await page.close(); if (errs.length) throw Error(errs.join("\n")); return r;
  }
  const a = await run(30000), b = await run(3000);
  console.log("INFO clear", JSON.stringify(a), "hazy", JSON.stringify(b));
  if (!(b.far < a.far * .8)) throw Error("visibility not applied");
};
