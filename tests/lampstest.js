// 가로등 불빛: 22시에 길바닥 불빛과 빛무리가 켜지고, 12시에 꺼져야 한다. 콘솔 오류 없어야 한다.
// node tests/run.js tests/lampstest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 600 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  await page.goto(base + "index.html?server=off", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && __g.clock && window.KRPG && KRPG.lamps, null, { timeout: 90000 });
  await page.evaluate(() => { __g.clock.setTime(22, 0); __g.closeCard && __g.closeCard(); });
  await page.waitForTimeout(1500);
  const night = await page.evaluate(() => ({ n: KRPG.lamps.count, p: !!(KRPG.lamps.pools && KRPG.lamps.pools.visible), h: !!(KRPG.lamps.halos && KRPG.lamps.halos.visible) }));
  await page.screenshot({ path: `${out}/lamps-night.png` });
  await page.evaluate(() => __g.clock.setTime(12, 0));
  await page.waitForTimeout(1500);
  const day = await page.evaluate(() => !!(KRPG.lamps.pools && KRPG.lamps.pools.visible));
  console.log("INFO", JSON.stringify({ night, day }));
  if (night.n && (!night.p || !night.h || day)) throw Error("lamp light wrong " + JSON.stringify({ night, day }));
  if (errs.length) throw Error(errs.join("\n"));
};
