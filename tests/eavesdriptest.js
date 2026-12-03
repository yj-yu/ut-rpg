// 낙숫물: ?eavesdrip=on 이면 가까운 건물 처마 자리(KRPG.eavesdrip.spots)에서 물방울이 떨어지고, 건물 안에서는 그친다. 콘솔 오류 없어야 한다.
// node tests/run.js tests/eavesdriptest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 600 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  page.on("console", m => { if (m.type() === "error" && /shader|program|WebGL/i.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await page.goto(base + "index.html?server=off&eavesdrip=on", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && window.KRPG && KRPG.eavesdrip, null, { timeout: 90000 });
  await page.evaluate(() => { __g.closeCard && __g.closeCard(); const b = KRPG.D.b.find(b => b.in && +b.h >= 8 && b.p.length > 3) || KRPG.D.b[0]; const q = b.p[0], c = b.c; KRPG.player.pos.x = q[0] + (q[0] - c[0]) * .3 + 3; KRPG.player.pos.z = q[1] + (q[1] - c[1]) * .3 + 3; });
  await page.waitForFunction(() => KRPG.eavesdrip.live > 2, null, { timeout: 30000 }).catch(() => {});
  const r = await page.evaluate(() => ({ ...KRPG.eavesdrip, vis: KRPG.scene.getObjectByName("eave-drips").visible }));
  await page.screenshot({ path: `${out}/eavesdrip.png` });
  await page.evaluate(() => { KRPG.inside = true; });
  await page.waitForTimeout(4000);
  const inside = await page.evaluate(() => KRPG.eavesdrip.on);
  console.log("INFO", JSON.stringify({ r, inside }));
  if (!r.on || !r.spots || !r.live || !r.vis || inside) throw Error("eavesdrip wrong " + JSON.stringify({ r, inside }));
  if (errs.length) throw Error(errs.join("\n"));
};
