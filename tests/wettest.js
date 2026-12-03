// 젖은 땅: 비가 오면 웅덩이가 생기고, KRPG.weather.wet 이 올라가고 땅이 짙어지며(색, 거칠기 내려감) 비가 그치면 다시 마른다.
// 자동 테스트에선 날씨가 꺼져 있어 ?weather=on 으로 켠다. node tests/run.js tests/wettest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 600 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  await page.route(/open-meteo/, r => r.fulfill({ contentType: "application/json", body: JSON.stringify({ current: { temperature_2m: 12, weather_code: 0, cloud_cover: 10 } }) }));
  await page.goto(base + "index.html?server=off&weather=on", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && window.KRPG && KRPG.weather && KRPG.ground, null, { timeout: 90000 });
  const g = () => page.evaluate(() => ({ pud: KRPG.puddles ? (KRPG.puddles.mesh.visible ? KRPG.puddles.count : 0) : -1, wet: KRPG.weather.wet, r: KRPG.ground.material.roughness, c: KRPG.ground.material.color.r }));
  const dry = await g();
  await page.evaluate(() => { KRPG.weather.kind = "rain"; KRPG.weather.wet = .95; });
  await page.waitForTimeout(1200);
  const wet = await g();
  await page.screenshot({ path: `${out}/wet.png` });
  console.log("INFO", JSON.stringify({ dry, wet }));
  if (wet.pud === 0 || dry.pud > 0 || !(wet.wet > .9) || !(wet.r < dry.r - .2) || !(wet.c < dry.c - .1)) throw Error("wet ground wrong " + JSON.stringify({ dry, wet }));
  if (errs.length) throw Error(errs.join("\n"));
};
