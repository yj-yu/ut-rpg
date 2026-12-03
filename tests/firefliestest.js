// 반딧불이: ?fireflies=on 이면 밤(22시)에 켜지고 낮(12시)엔 꺼진다. 콘솔 오류 없어야 한다. node tests/run.js tests/firefliestest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 600 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  page.on("console", m => { if (m.type() === "error" && /shader|program|WebGL/i.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await page.goto(base + "index.html?server=off&fireflies=on", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && __g.clock && window.KRPG && KRPG.fireflies, null, { timeout: 90000 });
  await page.evaluate(() => { __g.closeCard && __g.closeCard(); __g.clock.setTime(22, 0); });
  await page.waitForFunction(() => KRPG.fireflies.on, null, { timeout: 15000 }).catch(() => {});
  const night = await page.evaluate(() => KRPG.fireflies.on);
  await page.screenshot({ path: `${out}/fireflies.png` });
  await page.evaluate(() => __g.clock.setTime(12, 0));
  await page.waitForFunction(() => !KRPG.fireflies.on, null, { timeout: 15000 }).catch(() => {});
  const day = await page.evaluate(() => KRPG.fireflies.on);
  console.log("INFO", JSON.stringify({ night, day }));
  if (!night || day) throw Error("fireflies wrong " + JSON.stringify({ night, day }));
  if (errs.length) throw Error(errs.join("\n"));
};
