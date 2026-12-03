// 발자국: 눈이 쌓인 땅을 걸으면 KRPG.footprints 에 발자국이 쌓이고, 눈이 녹으면 숨는다. 콘솔 오류 없어야 한다.
// 자동 테스트에선 날씨가 꺼져 있어 ?weather=on 으로 켠다. node tests/run.js tests/footprintstest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 600 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  await page.route(/open-meteo/, r => r.fulfill({ contentType: "application/json", body: JSON.stringify({ current: { temperature_2m: -2, weather_code: 0, cloud_cover: 10 } }) }));
  await page.goto(base + "index.html?server=off&weather=on", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && window.KRPG && KRPG.footprints && KRPG.weather && KRPG.weather.code === 0, null, { timeout: 90000 });
  await page.evaluate(() => { __g.closeCard && __g.closeCard(); KRPG.weather.kind = "snow"; KRPG.weather.snow = .95; });
  // 걷는 것처럼 조금씩 옮긴다
  await page.keyboard.down("w"); await page.waitForTimeout(2500); await page.keyboard.up("w");
  const walk = await page.evaluate(() => ({ n: KRPG.footprints.count, vis: KRPG.footprints.mesh.visible }));
  await page.screenshot({ path: `${out}/footprints.png` });
  await page.evaluate(() => { KRPG.weather.kind = "clear"; KRPG.weather.snow = 0; });
  await page.waitForTimeout(500);
  const melt = await page.evaluate(() => KRPG.footprints.mesh.visible);
  console.log("INFO", JSON.stringify({ walk, melt }));
  if (!(walk.n > 2) || !walk.vis || melt) throw Error("footprints wrong " + JSON.stringify({ walk, melt }));
  if (errs.length) throw Error(errs.join("\n"));
};
