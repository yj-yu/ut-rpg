// 빗방울 고리: 비가 오면 내 둘레 땅에 고리(KRPG.splash.live)가 튀고, 비가 그치면 곧 사라진다. 콘솔 오류 없어야 한다.
// 자동 테스트에선 날씨가 꺼져 있어 ?weather=on 으로 켠다. node tests/run.js tests/splashtest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 600 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  page.on("console", m => { if (m.type() === "error" && /shader|program|WebGL/i.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await page.route(/open-meteo/, r => r.fulfill({ contentType: "application/json", body: JSON.stringify({ current: { temperature_2m: 14, weather_code: 63, cloud_cover: 100 } }) }));
  await page.goto(base + "index.html?server=off&weather=on", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && window.KRPG && KRPG.splash && KRPG.weather && KRPG.weather.kind === "rain", null, { timeout: 90000 });
  await page.evaluate(() => __g.closeCard && __g.closeCard());
  await page.waitForFunction(() => KRPG.splash.live > 3, null, { timeout: 20000 }).catch(() => {});
  const wet = await page.evaluate(() => KRPG.splash.live);
  await page.screenshot({ path: `${out}/splash.png` });
  await page.evaluate(() => { KRPG.weather.kind = "clear"; });
  await page.waitForFunction(() => KRPG.splash.live === 0, null, { timeout: 20000 }).catch(() => {});
  const dry = await page.evaluate(() => KRPG.splash.live);
  console.log("INFO", JSON.stringify({ wet, dry }));
  if (!(wet > 3) || dry !== 0) throw Error("splash wrong " + JSON.stringify({ wet, dry }));
  if (errs.length) throw Error(errs.join("\n"));
};
