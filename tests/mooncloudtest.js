// 달빛 구름(campus-sky.js): 보름 무렵 밤, 구름 낀 하늘에서 달 쪽을 찍는다. 셰이더 오류 없어야 한다.
// node tests/run.js tests/mooncloudtest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 600 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  page.on("console", m => { if (m.type() === "error" && /shader|program|WebGL/i.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await page.route(/api\.open-meteo\.com/, r => r.fulfill({ contentType: "application/json", body: JSON.stringify({ current: { temperature_2m: 5, weather_code: 2, cloud_cover: 55 } }) }));
  await page.goto(base + "index.html?server=off&weather=on", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && window.KRPG && KRPG.moon && KRPG.moon.dir, null, { timeout: 90000 });
  await page.evaluate(() => { __g.closeCard && __g.closeCard(); const m = KRPG.moon; Object.defineProperty(m, "phase", { configurable: true, get: () => .5, set() {} }); m.illum = 1; KRPG.clock.setTime(0, 30); });
  await page.waitForFunction(() => KRPG.skyDome.material.uniforms.uNight.value > .7 && KRPG.moon.dir.y > .3, null, { timeout: 60000 }).catch(() => {});
  await page.evaluate(async () => { const c = KRPG.player.cam, v = KRPG.moon.dir; let best = 1e9, by = 0;
    for (let k = 0; k < 24; k++) { c.yaw = k / 24 * 6.283; await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      const p = KRPG.camera.position.clone().add(v.clone().multiplyScalar(500)).project(KRPG.camera); if (p.z < 1 && Math.abs(p.x) < best) { best = Math.abs(p.x); by = c.yaw; } }
    c.yaw = by; c.pitch = -.5; document.querySelectorAll("body *").forEach(e => { if (e.tagName !== "CANVAS" && !e.querySelector("canvas")) e.style.visibility = "hidden"; }); });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${out}/mooncloud.png` });
  if (errs.length) throw Error(errs.join("\n"));
};
