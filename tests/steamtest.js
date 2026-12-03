// 옥상 김: 추운 날(기온 0°C로 흉내)이면 둘레 큰 건물 옥상에서 김(KRPG.steam.live)이 피고, 따뜻하면(20°C) 없다. 콘솔 오류 없어야 한다.
// 자동 테스트에선 날씨가 꺼져 있어 ?weather=on 으로 켠다. node tests/run.js tests/steamtest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const res = {};
  for (const temp of [0, 20]) {
    const page = await browser.newPage({ viewport: { width: 1000, height: 600 } }), errs = [];
    page.on("pageerror", e => errs.push(e.message));
    page.on("console", m => { if (m.type() === "error" && /shader|program|WebGL/i.test(m.text())) errs.push(m.text().slice(0, 300)); });
    await page.route(/open-meteo/, r => r.fulfill({ contentType: "application/json", body: JSON.stringify({ current: { temperature_2m: temp, weather_code: 1, cloud_cover: 20 } }) }));
    await page.goto(base + "index.html?server=off&weather=on", { waitUntil: "commit" });
    await page.waitForFunction(() => window.__g && window.__g.player && window.KRPG && KRPG.steam && KRPG.weather && KRPG.weather.code === 1, null, { timeout: 90000 });
    if (temp === 0) await page.waitForFunction(() => KRPG.steam.live > 3, null, { timeout: 20000 }).catch(() => {});
    else await page.waitForTimeout(3000);
    res[temp] = await page.evaluate(() => ({ live: KRPG.steam.live, vents: KRPG.steam.vents.length }));
    if (temp === 0) await page.screenshot({ path: `${out}/steam.png` });
    if (errs.length) throw Error(errs.join("\n"));
    await page.close();
  }
  console.log("INFO", JSON.stringify(res));
  if (res[0].vents && !(res[0].live > 3)) throw Error("no steam on a cold day");
  if (res[20].live) throw Error("steam on a warm day");
};
