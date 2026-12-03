// 하늘 돔: 부팅 뒤 KRPG.skyDome 이 장면에 있고, 낮 12시 꼭대기 색이 지평선보다 짙고, 밤 22시엔 별이 켜지고 달이 지평선 위에 있어야 한다. 콘솔 오류 없어야 한다.
// node tests/run.js tests/skytest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 600 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  await page.goto(base + "index.html?server=off", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && __g.clock && KRPG.skyDome, null, { timeout: 90000 });
  const at = async h => { await page.evaluate(h => __g.clock.setTime(h, 0), h); await page.waitForTimeout(500);
    return page.evaluate(() => { const u = KRPG.skyDome.material.uniforms, hz = {}, zn = {}; u.uHorizon.value.getHSL(hz); u.uZenith.value.getHSL(zn); return { hz: hz.l, zn: zn.l, night: u.uNight.value, moonY: u.uMoonDir ? u.uMoonDir.value.y : 0, inScene: !!KRPG.skyDome.parent }; }); };
  const day = await at(12), night = await at(22);
  await page.screenshot({ path: `${out}/sky-night.png` });
  console.log("INFO", JSON.stringify({ day, night }));
  if (!day.inScene || !(day.zn < day.hz) || day.night > .01 || night.night < .5 || !(night.moonY > 0)) throw Error("sky dome wrong " + JSON.stringify({ day, night }));
  if (errs.length) throw Error(errs.join("\n"));
};
