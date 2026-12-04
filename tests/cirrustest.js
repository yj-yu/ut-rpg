// 실제 구름 층과 무리: 가짜 날씨가 높은 구름 70%, 낮은 구름 10%면 해무리(KRPG.halo)가 서고, 낮은 구름 80%면 서지 않는다.
// node tests/run.js tests/cirrustest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  async function run(low, high) {
    const page = await browser.newPage({ viewport: { width: 800, height: 500 } }), errs = [];
    page.on("pageerror", e => errs.push(e.message));
    await page.route(/api\.open-meteo\.com/, r => r.fulfill({ contentType: "application/json", body: JSON.stringify({ current: { temperature_2m: 5, weather_code: 2, cloud_cover: 60, cloud_cover_low: low, cloud_cover_high: high }, hourly: { precipitation_probability: [0, 0, 0], weather_code: [2, 2, 2] } }) }));
    await page.goto(base + "index.html?gfx=low&server=off&weather=on", { waitUntil: "commit" });
    await page.waitForFunction(() => window.__g && window.__g.player && window.__g.weather && window.__g.weather.code === 2, null, { timeout: 90000 });
    await page.waitForTimeout(14000);
    const r = await page.evaluate(() => ({ halo: KRPG.halo, hi: KRPG.weather.cloudHigh, lo: KRPG.weather.cloudLow }));
    await page.close(); if (errs.length) throw Error(errs.join("\n")); return r;
  }
  const a = await run(10, 70), b = await run(80, 70);
  console.log("INFO cirrus", JSON.stringify(a), "low cloud", JSON.stringify(b));
  if (!(a.halo > .5)) throw Error("no halo under cirrus");
  if (!(b.halo < .2)) throw Error("halo under low cloud");
};
