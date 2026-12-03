// 고드름: 눈이 쌓이고 영하면 가까운 건물 처마에 고드름(KRPG.icicles.count)이 달리고, 눈이 녹으면 숨는다. 콘솔 오류 없어야 한다.
// 자동 테스트에선 날씨가 꺼져 있어 ?weather=on 으로 켠다. node tests/run.js tests/iciclestest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 600 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  page.on("console", m => { if (m.type() === "error" && /shader|program|WebGL/i.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await page.route(/open-meteo/, r => r.fulfill({ contentType: "application/json", body: JSON.stringify({ current: { temperature_2m: -4, weather_code: 0, cloud_cover: 10 } }) }));
  await page.goto(base + "index.html?server=off&weather=on", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && window.KRPG && KRPG.icicles && KRPG.weather && KRPG.weather.code === 0, null, { timeout: 90000 });
  await page.evaluate(() => { __g.closeCard && __g.closeCard(); KRPG.weather.snow = .95; });
  await page.waitForFunction(() => KRPG.icicles.count > 10 && KRPG.scene.getObjectByName("icicles").visible, null, { timeout: 20000 }).catch(() => {});
  const cold = await page.evaluate(() => ({ n: KRPG.icicles.count, vis: KRPG.scene.getObjectByName("icicles").visible }));
  // 가장 가까운 고드름을 올려다본다
  await page.evaluate(() => { const m = KRPG.scene.getObjectByName("icicles"), M = new KRPG.T.Matrix4(), v = new KRPG.T.Vector3(); m.getMatrixAt(0, M); v.setFromMatrixPosition(M); const b = KRPG.D.b.filter(b => b.c).sort((a, b) => Math.hypot(a.c[0] - v.x, a.c[1] - v.z) - Math.hypot(b.c[0] - v.x, b.c[1] - v.z))[0]; let dx = v.x - b.c[0], dz = v.z - b.c[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; const cam = KRPG.camera; KRPG.onFrame(() => { if (window.__free) return; cam.position.set(v.x + dx * 7, v.y - 2.5, v.z + dz * 7); cam.lookAt(v.x, v.y - .5, v.z); }); });
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${out}/icicles.png` });
  await page.evaluate(() => { window.__free = true; KRPG.weather.snow = 0; KRPG.weather.kind = "clear"; });
  await page.waitForTimeout(500);
  const melt = await page.evaluate(() => KRPG.scene.getObjectByName("icicles").visible);
  console.log("INFO", JSON.stringify({ cold, melt }));
  if (!(cold.n > 10) || !cold.vis || melt) throw Error("icicles wrong " + JSON.stringify({ cold, melt }));
  if (errs.length) throw Error(errs.join("\n"));
};
