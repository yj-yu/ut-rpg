// 이슬: 맑은 아침 7시 반이면 둘레 풀밭에 반짝이는 이슬(KRPG.dew.live)이 생기고, 낮 13시엔 없다. 콘솔 오류 없어야 한다.
// node tests/run.js tests/dewtest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 600 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  page.on("console", m => { if (m.type() === "error" && /shader|program|WebGL/i.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await page.goto(base + "index.html?server=off", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && window.KRPG && KRPG.dew && KRPG.nature, null, { timeout: 90000 });
  await page.evaluate(() => __g.clock.setTime(7, 30));
  await page.waitForFunction(() => KRPG.dew.live > 3, null, { timeout: 20000 }).catch(() => {});
  const morning = await page.evaluate(() => ({ on: KRPG.dew.on, live: KRPG.dew.live }));
  await page.screenshot({ path: `${out}/dew.png` });
  await page.evaluate(() => __g.clock.setTime(13, 0));
  await page.waitForFunction(() => KRPG.dew.live === 0, null, { timeout: 15000 }).catch(() => {});
  const noon = await page.evaluate(() => ({ on: KRPG.dew.on, live: KRPG.dew.live }));
  console.log("INFO", JSON.stringify({ morning, noon }));
  if (!morning.on || !(morning.live > 3) || noon.on || noon.live) throw Error("dew wrong " + JSON.stringify({ morning, noon }));
  if (errs.length) throw Error(errs.join("\n"));
};
