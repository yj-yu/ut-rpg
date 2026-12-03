// 서리: 영하 맑은 새벽(6시 반)이면 KRPG.weather.frost 가 오르고 땅에 눈 셰이더가 붙으며, 정오엔 0이 된다. 콘솔 오류 없어야 한다.
// 자동 테스트에선 날씨가 꺼져 있어 ?weather=on 으로 켠다. node tests/run.js tests/frosttest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 600 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  page.on("console", m => { if (m.type() === "error" && /shader|program|WebGL/i.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await page.route(/open-meteo/, r => r.fulfill({ contentType: "application/json", body: JSON.stringify({ current: { temperature_2m: -4, weather_code: 0, cloud_cover: 5 } }) }));
  await page.goto(base + "index.html?server=off&weather=on", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && __g.clock && window.KRPG && KRPG.weather && KRPG.weather.temp === -4 && KRPG.ground, null, { timeout: 90000 });
  await page.evaluate(() => { __g.closeCard && __g.closeCard(); __g.clock.setTime(6, 30); });
  await page.waitForTimeout(1200);
  const dawn = await page.evaluate(() => ({ f: KRPG.weather.frost, g: !!KRPG.ground.material.userData.snowCover }));
  await page.screenshot({ path: `${out}/frost.png` });
  await page.evaluate(() => __g.clock.setTime(12, 0));
  await page.waitForTimeout(800);
  const noon = await page.evaluate(() => KRPG.weather.frost);
  console.log("INFO", JSON.stringify({ dawn, noon }));
  if (!(dawn.f > .9) || !dawn.g || noon > 0) throw Error("frost wrong " + JSON.stringify({ dawn, noon }));
  if (errs.length) throw Error(errs.join("\n"));
};
