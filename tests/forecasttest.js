// 곧 올 비(campus-weather.js): 지금은 흐림, 한 시간 뒤 비 80%인 응답을 끼우면 KRPG.weather.soon과 알림, 날씨 줄에 비 소식이 나온다.
// node tests/run.js tests/forecasttest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  await page.route(/api\.open-meteo\.com/, r => r.fulfill({ contentType: "application/json", body: JSON.stringify({ current: { temperature_2m: 9, weather_code: 3, cloud_cover: 80 }, hourly: { precipitation_probability: [30, 80, 90], weather_code: [3, 61, 63] } }) }));
  await page.goto(base + "index.html?gfx=low&server=off&weather=on", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && window.__g.weather && window.__g.weather.code === 3, null, { timeout: 90000 });
  await page.evaluate(() => window.__g.closeCard && window.__g.closeCard());
  await page.waitForTimeout(2000);
  const r = await page.evaluate(() => ({ soon: __g.weather.soon, tag: document.querySelector("#gk-time a")?.textContent }));
  console.log("INFO", JSON.stringify(r));
  await page.screenshot({ path: `${out}/forecast.png` });
  if (!r.soon || r.soon.kind !== "rain" || r.soon.inH !== 1) throw Error("soon wrong");
  if (!/1시간 안에 비|rain within 1h/.test(r.tag || "")) throw Error("badge missing forecast " + r.tag);
  if (errs.length) throw Error(errs.join("\n"));
};
