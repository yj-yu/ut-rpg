// 물안개: ?pondmist=on 이면 가장 가까운 연못 곁에서 물안개 덩이(KRPG.pondmist)가 생기고, 건물 안에서는 그친다. 콘솔 오류 없어야 한다.
// node tests/run.js tests/pondmisttest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 600 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  page.on("console", m => { if (m.type() === "error" && /shader|program|WebGL/i.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await page.goto(base + "index.html?server=off&pondmist=on", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && window.KRPG && KRPG.pondmist && KRPG.nature, null, { timeout: 90000 });
  await page.evaluate(() => __g.closeCard && __g.closeCard());
  const has = await page.evaluate(() => { const p = KRPG.nature.ponds; if (!p.length) return false; const d = p.reduce((a, b) => b.p.length > a.p.length ? b : a); KRPG.player.pos.x = d.p[0][0] + 4; KRPG.player.pos.z = d.p[0][1] + 4; return true; });
  if (!has) { console.log("INFO no ponds on this map, skip"); return; }
  await page.waitForFunction(() => KRPG.pondmist.live > 3, null, { timeout: 30000 }).catch(() => {});
  const r = await page.evaluate(() => ({ ...KRPG.pondmist, vis: KRPG.scene.getObjectByName("pond-mist").visible }));
  await page.screenshot({ path: `${out}/pondmist.png` });
  await page.evaluate(() => { KRPG.inside = true; });
  await page.waitForTimeout(400);
  const inside = await page.evaluate(() => KRPG.pondmist.on);
  console.log("INFO", JSON.stringify({ r, inside }));
  if (!r.on || !r.live || !r.vis || inside) throw Error("pondmist wrong " + JSON.stringify({ r, inside }));
  if (errs.length) throw Error(errs.join("\n"));
};
