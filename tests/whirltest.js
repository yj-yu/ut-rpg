// 회오리: ?whirl=on 이면 곧 내 앞에서 작은 회오리(KRPG.whirl)가 일어 몇 초 돌다가 흩어진다. 콘솔 오류 없어야 한다.
// node tests/run.js tests/whirltest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 600 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  page.on("console", m => { if (m.type() === "error" && /shader|program|WebGL/i.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await page.goto(base + "index.html?server=off&whirl=on", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && window.KRPG && KRPG.whirl, null, { timeout: 90000 });
  await page.evaluate(() => __g.closeCard && __g.closeCard());
  await page.waitForFunction(() => KRPG.whirl.on, null, { timeout: 60000 }).catch(() => {});
  const r = await page.evaluate(() => ({ ...KRPG.whirl, vis: KRPG.scene.getObjectByName("whirl").visible }));
  await page.screenshot({ path: `${out}/whirl.png` });
  await page.waitForFunction(() => !KRPG.whirl.on, null, { timeout: 60000 }).catch(() => {});
  const ended = await page.evaluate(() => !KRPG.whirl.on);
  console.log("INFO", JSON.stringify({ r, ended }));
  if (!r.on || !r.vis || !r.count || !ended) throw Error("whirl wrong " + JSON.stringify({ r, ended }));
  if (errs.length) throw Error(errs.join("\n"));
};
