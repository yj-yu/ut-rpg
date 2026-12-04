// 새 소리(campus-birdcalls.js): ?birdcalls=on 이면 곧 소리 하나(소쩍새 또는 부엉이)를 낸다. 소리는 헤드리스에서 꺼져 있어 KRPG.birdcalls.n만 본다.
// node tests/run.js tests/birdcallstest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 900, height: 600 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  await page.goto(base + "index.html?server=off&weather=off&birdcalls=on", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && window.KRPG && KRPG.birdcalls, null, { timeout: 90000 });
  await page.evaluate(() => __g.closeCard && __g.closeCard());
  await page.waitForFunction(() => KRPG.birdcalls.n > 0, null, { timeout: 60000 }).catch(() => {});
  const r = await page.evaluate(() => ({ ...KRPG.birdcalls }));
  console.log("INFO", JSON.stringify(r));
  if (!r.n || !/owl|scops/.test(r.last)) throw Error("no bird call");
  if (errs.length) throw Error(errs.join("\n"));
};
