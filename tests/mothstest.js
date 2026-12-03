// 나방: 여름밤(?moths=on 으로 달, 기온 무시) 22시면 가까운 가로등 둘레로 벌레(KRPG.moths)가 맴돌고, 낮엔 없다.
// node tests/run.js tests/mothstest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 600 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  await page.goto(base + "index.html?server=off&moths=on", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && window.KRPG && KRPG.moths && KRPG.lamps, null, { timeout: 90000 });
  await page.evaluate(() => { const a = KRPG.lamps.halos.geometry.attributes.position.array; KRPG.player.pos.set(a[0] + 5, KRPG.player.pos.y, a[2] + 5); __g.clock.setTime(22, 0); });
  await page.waitForFunction(() => KRPG.moths.on && KRPG.moths.n > 0, null, { timeout: 15000 }).catch(() => {});
  const night = await page.evaluate(() => ({ on: KRPG.moths.on, n: KRPG.moths.n }));
  await page.evaluate(() => __g.clock.setTime(13, 0));
  await page.waitForFunction(() => !KRPG.moths.on, null, { timeout: 15000 }).catch(() => {});
  const day = await page.evaluate(() => ({ on: KRPG.moths.on, vis: KRPG.scene.getObjectByName("lamp-moths").visible }));
  console.log("INFO", JSON.stringify({ night, day }));
  if (!night.on || !(night.n > 0) || day.on || day.vis) throw Error("moths wrong " + JSON.stringify({ night, day }));
  if (errs.length) throw Error(errs.join("\n"));
};
