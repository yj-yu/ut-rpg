// 입김: 기온이 4°C 이하이면 KRPG.breath 가 켜지고 입김 점이 생긴다. 따뜻하면 안 나온다. 콘솔 오류 없어야 한다.
// 자동 테스트에선 날씨가 꺼져 있어 ?weather=on 으로 켠다. node tests/run.js tests/breathtest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 600 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  page.on("console", m => { if (m.type() === "error" && /shader|program|WebGL/i.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await page.route(/open-meteo/, r => r.fulfill({ contentType: "application/json", body: JSON.stringify({ current: { temperature_2m: -3, weather_code: 0, cloud_cover: 10 } }) }));
  await page.goto(base + "index.html?server=off&weather=on", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && window.KRPG && KRPG.breath && KRPG.weather && KRPG.weather.temp === -3, null, { timeout: 90000 });
  // 시작 연출이 끝나 캐릭터가 보일 때까지 기다린 뒤 첫 입김을 본다
  await page.waitForFunction(() => KRPG.breath.on && KRPG.breath.live > 0, null, { timeout: 20000 }).catch(() => {});
  const cold = await page.evaluate(() => ({ on: KRPG.breath.on, live: KRPG.breath.live }));
  await page.screenshot({ path: `${out}/breath.png` });
  await page.evaluate(() => { KRPG.weather.temp = 15; });
  // 남은 입김이 다 사라질 때까지(느린 화면 갱신에서도) 기다린다
  await page.waitForFunction(() => KRPG.breath.live === 0, null, { timeout: 15000 }).catch(() => {});
  const warm = await page.evaluate(() => ({ on: KRPG.breath.on, live: KRPG.breath.live }));
  console.log("INFO", JSON.stringify({ cold, warm }));
  if (!cold.on || !(cold.live > 0)) throw Error("no breath when cold " + JSON.stringify(cold));
  if (warm.on || warm.live) throw Error("breath when warm " + JSON.stringify(warm));
  if (errs.length) throw Error(errs.join("\n"));
};
