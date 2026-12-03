// 눈사람: 눈이 쌓이면 잔디밭에 눈사람(KRPG.snowmen.count)이 서고, 눈이 녹으면 숨는다. 콘솔 오류 없어야 한다.
// 자동 테스트에선 날씨가 꺼져 있어 ?weather=on 으로 켠다. node tests/run.js tests/snowmentest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 600 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  page.on("console", m => { if (m.type() === "error" && /shader|program|WebGL/i.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await page.route(/open-meteo/, r => r.fulfill({ contentType: "application/json", body: JSON.stringify({ current: { temperature_2m: -4, weather_code: 0, cloud_cover: 10 } }) }));
  await page.goto(base + "index.html?server=off&weather=on", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && window.KRPG && KRPG.snowmen && KRPG.weather && KRPG.weather.code === 0, null, { timeout: 90000 });
  await page.evaluate(() => { __g.closeCard && __g.closeCard(); KRPG.weather.snow = .95; });
  await page.waitForFunction(() => KRPG.snowmen.count > 0 && KRPG.scene.getObjectByName("snowmen").visible, null, { timeout: 20000 }).catch(() => {});
  const cold = await page.evaluate(() => ({ n: KRPG.snowmen.count, vis: KRPG.scene.getObjectByName("snowmen").visible }));
  // 가장 가까운 눈사람을 앞에서 본다
  await page.evaluate(() => { const [x, z] = KRPG.snowmen.at[0] || [0, 0], y = KRPG.hAt ? KRPG.hAt(x, z) : 0, cam = KRPG.camera; KRPG.onFrame(() => { if (window.__free) return; cam.position.set(x + 2.6, y + 1.3, z + 2.6); cam.lookAt(x + 1.2, y + .9, z - 1.2); }); });
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${out}/snowmen.png` });
  await page.evaluate(() => { window.__free = true; KRPG.weather.snow = 0; KRPG.weather.kind = "clear"; });
  await page.waitForTimeout(500);
  const melt = await page.evaluate(() => KRPG.scene.getObjectByName("snowmen").visible);
  console.log("INFO", JSON.stringify({ cold, melt }));
  if (!(cold.n > 0) || !cold.vis || melt) throw Error("snowmen wrong " + JSON.stringify({ cold, melt }));
  if (errs.length) throw Error(errs.join("\n"));
};
