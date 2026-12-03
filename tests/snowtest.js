// 눈 쌓임: 눈이 오면 KRPG.weather.snow 가 올라가고 땅과 지붕 재질에 눈 셰이더가 붙는다. 콘솔 오류 없어야 한다.
// 자동 테스트에선 날씨가 꺼져 있어 ?weather=on 으로 켠다. node tests/run.js tests/snowtest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 600 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  page.on("console", m => { if (m.type() === "error" && /shader|program|WebGL/i.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await page.route(/open-meteo/, r => r.fulfill({ contentType: "application/json", body: JSON.stringify({ current: { temperature_2m: -2, weather_code: 0, cloud_cover: 10 } }) }));
  await page.goto(base + "index.html?server=off&weather=on", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && window.KRPG && KRPG.weather && KRPG.ground, null, { timeout: 90000 });
  await page.evaluate(() => { KRPG.weather.kind = "snow"; KRPG.weather.snow = .95; });
  await page.waitForTimeout(1500);
  const st = await page.evaluate(() => ({ snow: KRPG.weather.snow, g: !!KRPG.ground.material.userData.snowCover, r: !!(KRPG.buildingMeshes && KRPG.buildingMeshes.roofs.material.userData.snowCover) }));
  await page.screenshot({ path: `${out}/snow.png` });
  console.log("INFO", JSON.stringify(st));
  if (!(st.snow > .9) || !st.g || !st.r) throw Error("snow cover wrong " + JSON.stringify(st));
  if (errs.length) throw Error(errs.join("\n"));
};
