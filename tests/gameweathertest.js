// 게임 날씨: 기본은 실제 날씨를 받지 않고(api.open-meteo.com 요청 없음) 게임 날씨를 쓴다. 설정으로 실제 날씨를 켤 수 있다
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage();
  let calls = 0;
  await page.route(/open-meteo\.com/, r => { calls++; r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ current: { weather_code: 0, temperature_2m: 10, cloud_cover: 0 } }) }); });
  await page.goto(base + "/index.html?server=off&weather=game");
  await page.waitForFunction(() => window.KRPG?.weather?.code >= 0, null, { timeout: 60000 });
  const g = await page.evaluate(() => ({ real: KRPG.weather.real, kind: KRPG.weather.kind, temp: KRPG.weather.temp, api: !!KRPG.realWeather }));
  if (g.real || !g.api || calls) throw new Error("게임 날씨가 아님 " + JSON.stringify(g) + " calls=" + calls);
  await page.evaluate(() => KRPG.realWeather.set(true));
  await page.waitForFunction(() => KRPG.weather.real, null, { timeout: 10000 });
  await page.waitForTimeout(1500);
  if (!calls) throw new Error("실제 날씨를 켜도 요청이 없음");
  console.log("gameweather ok", JSON.stringify(g), "calls after toggle", calls);
  await page.close();
};
