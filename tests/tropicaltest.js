// 열대야: 밤 11시(브라우저 시계 고정)에 가짜 날씨 27°C(체감 30°C)면 alert tropical, 오류 없음.
// node tests/run.js tests/tropicaltest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 600 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  await page.addInitScript(() => { const gh = Date.prototype.getHours; Date.prototype.getHours = function () { return 23; }; });
  await page.route(/api\.open-meteo\.com/, r => r.fulfill({ contentType: "application/json", body: JSON.stringify({ current: { temperature_2m: 27, apparent_temperature: 30, weather_code: 1, cloud_cover: 10 }, hourly: { precipitation_probability: [0, 0, 0], weather_code: [1, 1, 1] } }) }));
  await page.goto(base + "index.html?gfx=low&server=off&weather=on", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.weather && window.__g.weather.code === 1, null, { timeout: 90000 });
  await page.waitForTimeout(1000);
  const r = await page.evaluate(() => ({ alert: __g.weather.alert, temp: __g.weather.temp }));
  console.log("INFO", JSON.stringify(r));
  if (r.alert !== "tropical") throw Error("alert wrong");
  if (errs.length) throw Error(errs.join("\n"));
};
