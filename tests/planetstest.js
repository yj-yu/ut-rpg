// 행성(campus-sky.js): 실제 날짜로 금성, 화성, 목성, 토성 자리를 셈한다. 새벽 6시와 밤 9시 둘 중에 떠 있는 행성이 있어야 하고 하늘 셰이더 오류가 없어야 한다.
// node tests/run.js tests/planetstest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 600 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  page.on("console", m => { if (m.type() === "error" && /shader|program|WebGL/i.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await page.goto(base + "index.html?server=off&weather=off", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && window.KRPG && KRPG.stars && KRPG.clock && KRPG.planetsRaDec, null, { timeout: 90000 });
  await page.evaluate(() => __g.closeCard && __g.closeCard());
  const at = h => page.evaluate(h => new Promise(res => { KRPG.clock.setTime(h, 0); setTimeout(() => res(KRPG.stars.planets.slice()), 3000); }), h);
  const m = await at(6), e = await at(21);
  // 2026-12-04 자리 대조(행성 표와 몇 도 안): 토성 적경 0.5시 언저리
  const sat = await page.evaluate(() => KRPG.planetsRaDec((Date.UTC(2026, 11, 4) - Date.UTC(2000, 0, 1, 12)) / 864e5)[3]);
  console.log("INFO dawn", m.join(","), "| night", e.join(","), "| saturn", sat[1].toFixed(2), sat[2].toFixed(1));
  if (!m.length && !e.length) throw Error("no planets up");
  if (!(sat[1] > .2 && sat[1] < .9 && Math.abs(sat[2]) < 4)) throw Error("saturn position off");
  if (errs.length) throw Error(errs.join("\n"));
};
