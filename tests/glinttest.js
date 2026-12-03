// 유리창 노을 반사: 해 질 녘(17시 40분)이면 벽 재질의 반사 세기(KRPG.buildingMeshes.glint)가 켜지고 한낮엔 꺼진다. 셰이더 오류 없어야 한다.
// node tests/run.js tests/glinttest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 600 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  page.on("console", m => { if (m.type() === "error" && /shader|program|WebGL/i.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await page.goto(base + "index.html?server=off", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && window.KRPG && KRPG.buildingMeshes && KRPG.buildingMeshes.glint, null, { timeout: 90000 });
  await page.evaluate(() => __g.clock.setTime(17, 40));
  await page.waitForFunction(() => KRPG.buildingMeshes.glint.value > .3, null, { timeout: 15000 }).catch(() => {});
  const dusk = await page.evaluate(() => KRPG.buildingMeshes.glint.value);
  await page.evaluate(() => new Promise(res => {
    const R = __g.renderer, orig = R.render.bind(R); let n = 0; const e = KRPG.player.pos;
    R.render = (s, c) => { const sd = KRPG.sunDir; c.position.set(e.x, e.y + 2, e.z); c.lookAt(e.x - sd.x * 100, e.y + 8, e.z - sd.z * 100); c.updateMatrixWorld(); orig(s, c); if (n++ === 2) { R.render = orig; res(); } };
  }));
  await page.screenshot({ path: `${out}/glint.png` });
  await page.evaluate(() => __g.clock.setTime(12, 0));
  await page.waitForFunction(() => KRPG.buildingMeshes.glint.value === 0, null, { timeout: 15000 }).catch(() => {});
  const noon = await page.evaluate(() => KRPG.buildingMeshes.glint.value);
  console.log("INFO", JSON.stringify({ dusk, noon }));
  if (!(dusk > .3) || noon !== 0) throw Error("glint wrong " + JSON.stringify({ dusk, noon }));
  if (errs.length) throw Error(errs.join("\n"));
};
