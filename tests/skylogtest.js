// 하늘 일지(campus-skylog.js): ?rays=on&halo=on 이면 몇 초 뒤 빛내림과 무리가 일지에 적히고, 업적 목록에 하늘 업적이 더해진다.
// node tests/run.js tests/skylogtest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 600 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  await page.goto(base + "index.html?server=off&rays=on&halo=on", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && window.KRPG && KRPG.skylog, null, { timeout: 90000 });
  await page.evaluate(() => __g.closeCard && __g.closeCard());
  await page.waitForFunction(() => KRPG.skylog.seen.halo && KRPG.skylog.seen.rays, null, { timeout: 60000 }).catch(() => {});
  const r = await page.evaluate(() => ({ seen: KRPG.skylog.seen, kinds: KRPG.skylog.kinds, again: KRPG.skylog.note("rays"), ach: !!KRPG.achieve?.list.find(a => a.id === "sky4") }));
  await page.screenshot({ path: `${out}/skylog.png` });
  console.log("INFO", JSON.stringify(r));
  if (!(r.seen.halo && r.seen.rays)) throw Error("not logged");
  if (r.again) throw Error("same kind logged twice in a day");
  if (errs.length) throw Error(errs.join("\n"));
};
