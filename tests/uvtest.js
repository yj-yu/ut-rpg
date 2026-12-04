// 자외선: 가짜 날씨 hourly.uv_index 9면 KRPG.weather.uv가 9, 오류 없음(알림은 10~16시에만).
// node tests/run.js tests/uvtest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 800, height: 500 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  await page.addInitScript(() => { Date.prototype.getHours = function () { return 13; }; });
  await page.route(/api\.open-meteo\.com/, r => r.fulfill({ contentType: "application/json", body: JSON.stringify({ current: { temperature_2m: 29, weather_code: 0, cloud_cover: 0 }, hourly: { precipitation_probability: [0, 0, 0], weather_code: [0, 0, 0], uv_index: [9.2, 8, 7] } }) }));
  await page.goto(base + "index.html?gfx=low&server=off&weather=on", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.weather && window.__g.weather.code === 0, null, { timeout: 90000 });
  const r = await page.evaluate(() => ({ uv: KRPG.weather.uv, said: localStorage.getItem((window.SCHOOL?.id || "campus") + ".uv") }));
  console.log("INFO", JSON.stringify(r));
  if (r.uv !== 9.2 || !r.said) throw Error("uv wrong");
  if (errs.length) throw Error(errs.join("\n"));
};
