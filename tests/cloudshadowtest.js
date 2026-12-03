// 구름 그림자: 한낮엔 KRPG.cloudShadow.strength 가 오르고(땅 셰이더에 붙음), 밤엔 0 으로 내려간다. 콘솔 오류 없어야 한다.
// node tests/run.js tests/cloudshadowtest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 900, height: 560 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  page.on("console", m => { if (m.type() === "error" && /shader|program|WebGL/i.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await page.goto(base + "index.html?server=off&gfx=mid", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && __g.clock && window.KRPG && KRPG.cloudShadow, null, { timeout: 90000 });
  await page.evaluate(() => { __g.clock.setTime(13, 0); __g.closeCard && __g.closeCard(); });
  await page.waitForTimeout(3000);
  const day = await page.evaluate(() => KRPG.cloudShadow.strength);
  await page.screenshot({ path: `${out}/cloudshadow.png` });
  await page.evaluate(() => __g.clock.setTime(22, 0));
  // 그늘 세기는 게임 시간으로 천천히 줄어 헤드리스(느린 프레임)에선 기다려 본다
  await page.waitForFunction(() => KRPG.cloudShadow.strength < .1, null, { timeout: 30000 }).catch(() => {});
  const night = await page.evaluate(() => KRPG.cloudShadow.strength);
  console.log("INFO", JSON.stringify({ day, night }));
  if (!(day > .3) || !(night < .1)) throw Error("cloud shadow wrong " + JSON.stringify({ day, night }));
  if (errs.length) throw Error(errs.join("\n"));
};
