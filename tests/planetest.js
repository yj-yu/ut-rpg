// 비행기: KRPG.plane.fly()로 띄우면 하늘에 불빛 점이 보이고(낮엔 비행운도), 콘솔 오류가 없어야 한다.
// node tests/run.js tests/planetest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 600 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  page.on("console", m => { if (m.type() === "error" && /shader|program|WebGL/i.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await page.goto(base + "index.html?server=off", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && window.KRPG && KRPG.plane, null, { timeout: 90000 });
  const res = {};
  for (const hr of [14, 22]) {
    await page.evaluate(h => { __g.clock.setTime(h, 0); KRPG.plane.fly(); }, hr);
    await page.waitForTimeout(2500);
    res[hr] = await page.evaluate(() => ({ active: KRPG.plane.active, lights: KRPG.scene.getObjectByName("plane-lights").visible, trail: KRPG.scene.getObjectByName("plane-trail").visible }));
  }
  await page.evaluate(() => { __g.clock.setTime(22, 0); KRPG.plane.fly(true); }); await page.waitForTimeout(1500);
  res.sat = await page.evaluate(() => ({ sat: KRPG.plane.sat, lights: KRPG.scene.getObjectByName("plane-lights").visible }));
  console.log("INFO", JSON.stringify(res));
  if (!res[14].lights || !res[22].lights || res[22].trail || !res.sat.sat || !res.sat.lights) throw Error("plane wrong " + JSON.stringify(res));
  if (errs.length) throw Error(errs.join("\n"));
};
