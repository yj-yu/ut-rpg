// 실제 바람: Open-Meteo가 서풍 40km/h를 주면 KRPG.wind가 세지고(strength) 동쪽으로 분다(dx 양수, dz 0 근처). 날씨 줄에 바람이 붙는다.
// 자동 테스트에선 날씨가 꺼져 있어 ?weather=on 으로 켠다. node tests/run.js tests/windtest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 600 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  await page.route(/open-meteo/, r => r.fulfill({ contentType: "application/json", body: JSON.stringify({ current: { temperature_2m: 12, weather_code: 1, cloud_cover: 20, wind_speed_10m: 40, wind_direction_10m: 270 } }) }));
  await page.goto(base + "index.html?server=off&weather=on", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && window.KRPG && KRPG.wind && KRPG.weather && KRPG.weather.windKmh === 40, null, { timeout: 90000 });
  await page.waitForFunction(() => KRPG.wind.strength > .3 && KRPG.wind.dx > .8, null, { timeout: 30000 }).catch(() => {});
  const r = await page.evaluate(() => ({ s: KRPG.wind.strength, dx: KRPG.wind.dx, dz: KRPG.wind.dz, tag: [...document.querySelectorAll("#gk-time a")].map(a => a.textContent).join("") }));
  console.log("INFO", JSON.stringify(r));
  if (!(r.s > .3) || !(r.dx > .8) || !(Math.abs(r.dz) < .3)) throw Error("wind wrong " + JSON.stringify(r));
  if (errs.length) throw Error(errs.join("\n"));
};
