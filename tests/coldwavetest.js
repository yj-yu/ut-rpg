// 한파와 체감 기온: 가짜 날씨 -13°C(체감 -20°C)면 alert cold, 배지에 "체감 -20°C", 오류 없어야 한다.
// node tests/run.js tests/coldwavetest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  await page.route(/api\.open-meteo\.com/, r => r.fulfill({ contentType: "application/json", body: JSON.stringify({ current: { temperature_2m: -13, apparent_temperature: -20, weather_code: 3, cloud_cover: 80 }, hourly: { precipitation_probability: [30, 80, 90], weather_code: [3, 61, 63] } }) }));
  await page.goto(base + "index.html?gfx=low&server=off&weather=on", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && window.__g.weather && window.__g.weather.code === 3, null, { timeout: 90000 });
  await page.evaluate(() => window.__g.closeCard && window.__g.closeCard());
  await page.waitForTimeout(2000);
  const r = await page.evaluate(() => ({ alert: __g.weather.alert, feels: __g.weather.feels, tag: document.querySelector("#gk-time a")?.textContent }));
  console.log("INFO", JSON.stringify(r));
  await page.screenshot({ path: `${out}/coldwave.png` });
  if (r.alert !== "cold") throw Error("alert wrong");
  if (!/체감 -20|feels like -20/.test(r.tag || "")) throw Error("badge missing feels " + r.tag);
  if (errs.length) throw Error(errs.join("\n"));
};
