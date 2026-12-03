// 미세먼지와 황사: ?weather=on&haze=on 이면 KRPG.weather.haze가 서고, 하늘이 누르스름해지며 안개가 가까워지고, 날씨 줄에 황사가 뜬다.
// node tests/run.js tests/hazetest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const res = {};
  for (const q of ["", "&haze=on"]) {
    const page = await browser.newPage({ viewport: { width: 1000, height: 600 } }), errs = [];
    page.on("pageerror", e => errs.push(e.message));
    await page.goto(base + "index.html?server=off&weather=on" + q, { waitUntil: "commit" });
    await page.waitForFunction(() => window.__g && window.__g.player && window.KRPG && KRPG.clock, null, { timeout: 90000 });
    await page.evaluate(() => { __g.closeCard && __g.closeCard(); KRPG.clock.setTime(13, 0); });
    await page.waitForTimeout(6000);
    res[q || "clean"] = await page.evaluate(() => ({ haze: KRPG.weather.haze, far: Math.round(KRPG.scene.fog.far), sky: "#" + KRPG.scene.background.getHexString(), tag: document.getElementById("gk-time")?.textContent || "" }));
    await page.screenshot({ path: `${out}/haze${q ? "-on" : ""}.png` });
    if (errs.length) throw Error(errs.join("\n"));
    await page.close();
  }
  console.log("INFO", JSON.stringify(res));
  const a = res.clean, b = res["&haze=on"];
  if (!(b.haze > .5) || !(b.far < a.far) || a.sky === b.sky || !/황사/.test(b.tag)) throw Error("haze wrong");
};
