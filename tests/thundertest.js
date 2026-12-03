// 번개: 뇌우(코드 95)면 KRPG.thunder 가 번개를 치고, 치는 순간 반구광이 밝아졌다가 돌아온다. 콘솔 오류 없어야 한다.
// 자동 테스트에선 날씨가 꺼져 있어 ?weather=on 으로 켠다. node tests/run.js tests/thundertest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 600 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  page.on("console", m => { if (m.type() === "error" && /shader|program|WebGL/i.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await page.route(/open-meteo/, r => r.fulfill({ contentType: "application/json", body: JSON.stringify({ current: { temperature_2m: 22, weather_code: 95, cloud_cover: 100 } }) }));
  await page.goto(base + "index.html?server=off&weather=on", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && window.KRPG && KRPG.thunder && KRPG.weather && KRPG.weather.code === 95, null, { timeout: 90000 });
  await page.waitForTimeout(1000);
  const before = await page.evaluate(() => KRPG.hemi.intensity);
  const [peak, boltSeen] = await page.evaluate(() => new Promise(res => { KRPG.thunder.strike(); let m = 0, n = 0, b = false; KRPG.onFrame(() => { if (n++ < 20) { m = Math.max(m, KRPG.hemi.intensity); b = b || KRPG.thunder.bolt.visible; } else if (n === 21) res([m, b]); }); }));
  await page.waitForTimeout(1500);
  const after = await page.evaluate(() => ({ h: KRPG.hemi.intensity, strikes: KRPG.thunder.strikes, flash: KRPG.thunder.flash, bolt: KRPG.thunder.bolt.visible }));
  console.log("INFO", JSON.stringify({ before, peak, boltSeen, after }));
  if (!boltSeen || after.bolt) throw Error("bolt not shown or not hidden " + JSON.stringify({ boltSeen, after }));
  if (!(peak > before + .5)) throw Error("no flash " + JSON.stringify({ before, peak }));
  if (Math.abs(after.h - before) > .05 || after.flash > .01) throw Error("light not restored " + JSON.stringify({ before, after }));
  if (errs.length) throw Error(errs.join("\n"));
};
