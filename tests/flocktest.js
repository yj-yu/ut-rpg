// 하늘 새 떼: 10시엔 날고(KRPG.flock.on, 새가 있음), 22시엔 숨는다. 콘솔 오류 없어야 한다.
// node tests/run.js tests/flocktest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 600 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  await page.goto(base + "index.html?server=off", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && __g.clock && window.KRPG && KRPG.flock, null, { timeout: 90000 });
  await page.evaluate(() => { __g.clock.setTime(10, 0); __g.closeCard && __g.closeCard(); });
  await page.waitForTimeout(800);
  const day = await page.evaluate(() => ({ on: KRPG.flock.on, n: KRPG.flock.mesh.count }));
  await page.screenshot({ path: `${out}/flock-day.png` });
  await page.evaluate(() => __g.clock.setTime(22, 0));
  await page.waitForTimeout(800);
  const night = await page.evaluate(() => ({ on: KRPG.flock.on, vis: KRPG.flock.mesh.visible }));
  console.log("INFO", JSON.stringify({ day, night }));
  if (!day.on || !(day.n > 0) || night.on || night.vis) throw Error("flock wrong " + JSON.stringify({ day, night }));
  if (errs.length) throw Error(errs.join("\n"));
};
