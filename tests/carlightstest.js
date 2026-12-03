// 밤 차 불빛: 21시로 맞추면 차 앞뒤 등과 길바닥 불빛이 켜지고, 낮 12시면 꺼져야 한다. 콘솔 오류 없어야 한다.
// node tests/run.js tests/carlightstest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 640 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  await page.goto(base + "index.html?server=off", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && __g.clock && __g.carLights, null, { timeout: 90000 });
  await page.evaluate(() => { __g.clock.setTime(21, 0); __g.closeCard && __g.closeCard(); });
  await page.waitForTimeout(800);
  const night = await page.evaluate(() => ({ on: __g.carLights.on, lamps: __g.carLights.lamps.count, pools: __g.carLights.pools.count }));
  await page.screenshot({ path: `${out}/carlights-night.png` });
  await page.evaluate(() => __g.clock.setTime(12, 0));
  await page.waitForTimeout(500);
  const day = await page.evaluate(() => ({ on: __g.carLights.on, vis: __g.carLights.lamps.visible }));
  console.log("INFO", JSON.stringify({ night, day }));
  if (!night.on || !(night.lamps > 0) || day.on || day.vis) throw Error("car lights wrong " + JSON.stringify({ night, day }));
  if (errs.length) throw Error(errs.join("\n"));
};
