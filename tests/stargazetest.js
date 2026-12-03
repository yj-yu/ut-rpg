// 별 보기(campus-stargaze.js): 맑은 밤 별 쪽을 보면 이름표가 뜨고 새 별자리가 저장된다. node tests/run.js tests/stargazetest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 600 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  await page.goto(base + "index.html?server=off&weather=off", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && window.KRPG && KRPG.stargaze && KRPG.stars, null, { timeout: 90000 });
  await page.evaluate(() => { __g.closeCard && __g.closeCard(); KRPG.clock.setTime(21, 0); });
  await page.waitForFunction(() => KRPG.skyDome.material.uniforms.uNight.value > .7 && KRPG.stars.up.length > 5, null, { timeout: 60000 });
  // 떠 있는 별 가운데 가장 낮은 것 쪽으로 카메라를 돌린다
  await page.evaluate(async () => { const c = KRPG.player.cam, S = KRPG.skyDome.material.uniforms.uStars.value; let lo = -1; S.forEach((s, i) => { if (s.y > .2 && (lo < 0 || s.y < S[lo].y)) lo = i; });
    const v = S[lo]; let best = 1e9, by = 0;
    for (let k = 0; k < 36; k++) { c.yaw = k / 36 * 6.283; await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      const d = new KRPG.T.Vector3(); KRPG.camera.getWorldDirection(d); const h = Math.hypot(d.x, d.z), e = (d.x * v.x + d.z * v.z) / (h * Math.hypot(v.x, v.z)); if (-e < best) { best = -e; by = c.yaw; } }
    c.yaw = by; c.pitch = -.5; });
  await page.waitForFunction(() => KRPG.stargaze.on, null, { timeout: 20000 }).catch(() => {});
  const r = await page.evaluate(() => ({ on: KRPG.stargaze.on, star: KRPG.stargaze.star, count: KRPG.stargaze.count, ach: !!KRPG.achieve?.list.find(a => a.id === "stars5") }));
  await page.screenshot({ path: `${out}/stargaze.png` });
  console.log("INFO", JSON.stringify(r));
  if (!r.on || !r.count) throw Error("no star label");
  if (errs.length) throw Error(errs.join("\n"));
};
