// 햇빛 먼지: ?motes=on 이면 내 둘레에 꽃가루 점(KRPG.motes)이 떠다니고, 건물 안에서는 숨는다. 콘솔 오류 없어야 한다.
// node tests/run.js tests/motestest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 600 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  page.on("console", m => { if (m.type() === "error" && /shader|program|WebGL/i.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await page.goto(base + "index.html?server=off&motes=on", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && window.KRPG && KRPG.motes, null, { timeout: 90000 });
  await page.evaluate(() => __g.closeCard && __g.closeCard());
  await page.waitForFunction(() => KRPG.motes.on, null, { timeout: 15000 }).catch(() => {});
  const on = await page.evaluate(() => ({ on: KRPG.motes.on, vis: KRPG.scene.getObjectByName("sun-motes").visible }));
  await page.screenshot({ path: `${out}/motes.png` });
  await page.evaluate(() => { KRPG.inside = true; });
  await page.waitForTimeout(400);
  const inside = await page.evaluate(() => KRPG.scene.getObjectByName("sun-motes").visible);
  console.log("INFO", JSON.stringify({ on, inside }));
  if (!on.on || !on.vis || inside) throw Error("motes wrong " + JSON.stringify({ on, inside }));
  if (errs.length) throw Error(errs.join("\n"));
};
