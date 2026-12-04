// 렌즈 빗방울(campus-lensdrops.js): ?lensdrops=on 이면 화면에 방울이 맺히고(KRPG.lensdrops.made 늘어남) 돌려 쓴다. 오류 없어야 한다.
// node tests/run.js tests/lensdropstest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 600 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  await page.goto(base + "index.html?server=off&lensdrops=on", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && window.KRPG && KRPG.lensdrops, null, { timeout: 90000 });
  await page.evaluate(() => { __g.closeCard && __g.closeCard(); document.querySelectorAll("button").forEach(b => { if (/나중에|Later/.test(b.textContent)) b.click(); }); });
  await page.waitForTimeout(6000);
  const r = await page.evaluate(() => ({ n: KRPG.lensdrops.n, made: KRPG.lensdrops.made }));
  await page.screenshot({ path: `${out}/lensdrops.png` });
  console.log("INFO", JSON.stringify(r));
  if (!(r.made >= 8 && r.n >= 1 && r.n <= 14)) throw Error("drops wrong");
  if (errs.length) throw Error(errs.join("\n"));
};
