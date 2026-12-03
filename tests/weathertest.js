// 실제 날씨: Open-Meteo 응답을 비로 바꿔 끼우고 빗줄기, 회색 하늘, 시계 아래 날씨 줄이 나오는지. 콘솔 오류 없어야 한다.
// node tests/run.js tests/weathertest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  await page.route(/api\.open-meteo\.com/, r => r.fulfill({ contentType: "application/json", body: JSON.stringify({ current: { temperature_2m: 6.4, weather_code: 63, cloud_cover: 95 } }) }));
  await page.goto(base + "index.html?gfx=low&server=off&weather=on", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && window.__g.weather && window.__g.weather.code === 63, null, { timeout: 90000 });
  await page.evaluate(() => window.__g.closeCard && window.__g.closeCard());
  await page.waitForTimeout(1500);
  const r = await page.evaluate(() => ({ kind: __g.weather.kind, light: __g.weather.light, tag: document.querySelector("#gk-time a")?.textContent, drops: __g.scene.children.some(o => o.isPoints && o.visible) }));
  console.log("INFO", JSON.stringify(r));
  await page.screenshot({ path: `${out}/weather-rain.png` });
  if (r.kind !== "rain" || !r.drops || !/6°C/.test(r.tag || "")) throw Error("weather not applied " + JSON.stringify(r));
  if (errs.length) throw Error(errs.join("\n"));
};
