// 분수: 랜드마크 분수(kind fountain) 옆에 서면 따뜻한 날 낮에는 물줄기(KRPG.fountain.live)가 솟고, 영하면 쉰다.
// 분수가 없는 학교는 건너뛴다. 자동 테스트에선 날씨가 꺼져 있어 ?weather=on 으로 켠다. node tests/run.js tests/fountaintest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const res = {};
  for (const temp of [18, -4]) {
    const page = await browser.newPage({ viewport: { width: 1000, height: 600 } }), errs = [];
    page.on("pageerror", e => errs.push(e.message));
    page.on("console", m => { if (m.type() === "error" && /shader|program|WebGL/i.test(m.text())) errs.push(m.text().slice(0, 300)); });
    await page.route(/open-meteo/, r => r.fulfill({ contentType: "application/json", body: JSON.stringify({ current: { temperature_2m: temp, weather_code: 1, cloud_cover: 20 } }) }));
    await page.goto(base + "index.html?server=off&weather=on", { waitUntil: "commit" });
    await page.waitForFunction(() => window.__g && window.__g.player && window.KRPG && KRPG.fountain && KRPG.weather && KRPG.weather.code === 1, null, { timeout: 90000 });
    const has = await page.evaluate(() => { const f = (KRPG.campusLandmarks?.list || []).find(l => l.o?.kind === "fountain"); if (!f) return false; __g.clock.setTime(13, 0); KRPG.player.pos.set(f.x + 12, KRPG.player.pos.y, f.z + 12); return true; });
    if (!has) { console.log("INFO no fountain here"); await page.close(); return; }
    if (temp > 0) await page.waitForFunction(() => KRPG.fountain.live > 10, null, { timeout: 20000 }).catch(() => {}); else await page.waitForTimeout(3000);
    res[temp] = await page.evaluate(() => ({ on: KRPG.fountain.on, live: KRPG.fountain.live }));
    if (temp > 0) await page.screenshot({ path: `${out}/fountain.png` });
    if (errs.length) throw Error(errs.join("\n"));
    await page.close();
  }
  console.log("INFO", JSON.stringify(res));
  if (!(res[18].live > 10) || res[-4].on || res[-4].live) throw Error("fountain wrong " + JSON.stringify(res));
};
