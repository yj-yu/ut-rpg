// 여우비: 가짜 날씨 약한 비(61)에 구름 30%면 KRPG.weather.sunshower이고, 해가 낮은 오후엔 비가 오는 중에도 무지개(KRPG.rainbow)가 선다.
// node tests/run.js tests/sunshowertest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 900, height: 560 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  await page.route(/api\.open-meteo\.com/, r => r.fulfill({ contentType: "application/json", body: JSON.stringify({ current: { temperature_2m: 22, weather_code: 61, cloud_cover: 30 }, hourly: { precipitation_probability: [0, 0, 0], weather_code: [1, 1, 1] } }) }));
  await page.goto(base + "index.html?server=off&weather=on", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.weather && window.__g.weather.code === 61 && window.KRPG && KRPG.clock, null, { timeout: 90000 });
  const r = await page.evaluate(async () => { KRPG.clock.setTime(Math.floor(KRPG.clock.sun.set) - 2, 0); const t0 = performance.now();
    while (performance.now() - t0 < 6000) await new Promise(r => requestAnimationFrame(r));
    return { ss: KRPG.weather.sunshower, bow: KRPG.rainbow, kind: KRPG.weather.kind }; });
  console.log("INFO", JSON.stringify(r));
  if (!r.ss || !(r.bow > .2)) throw Error("no sun shower rainbow");
  if (errs.length) throw Error(errs.join("\n"));
};
