// 고추잠자리: ?redflies=on 이면 잔디밭 곁에서 잠자리 점(KRPG.redflies)이 보이고, 건물 안에서는 숨는다. 콘솔 오류 없어야 한다.
// node tests/run.js tests/redfliestest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 600 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  await page.goto(base + "index.html?server=off&redflies=on", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && window.KRPG && KRPG.redflies && KRPG.nature, null, { timeout: 90000 });
  await page.evaluate(() => { __g.closeCard && __g.closeCard(); const P = KRPG.player.pos, la = KRPG.nature.landAt; for (let k = 0; k < 4000; k++) { const x = P.x + (Math.random() - .5) * 900, z = P.z + (Math.random() - .5) * 900; if (la(x, z) === 1 && la(x + 15, z) === 1 && la(x, z + 15) === 1) { P.x = x; P.z = z; break; } } });
  await page.waitForFunction(() => KRPG.redflies.n > 0, null, { timeout: 30000 }).catch(() => {});
  const r = await page.evaluate(() => ({ ...KRPG.redflies, vis: KRPG.scene.getObjectByName("red-dragonflies").visible }));
  await page.evaluate(() => { KRPG.inside = true; });
  await page.waitForTimeout(500);
  const inside = await page.evaluate(() => KRPG.scene.getObjectByName("red-dragonflies").visible);
  console.log("INFO", JSON.stringify({ r, inside }));
  if (!r.on || !r.n || !r.vis || inside) throw Error("redflies wrong");
  if (errs.length) throw Error(errs.join("\n"));
};
