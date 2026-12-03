// 둥근 그늘: 그림자를 못 쓰는 gfx=low 에서는 나와 사람, 차 밑에 그늘(KRPG.blobs)이 깔리고, 그림자가 켜진 gfx=mid 에서는 숨는다.
// node tests/run.js tests/blobstest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const res = {};
  for (const gfx of ["low", "mid"]) {
    const page = await browser.newPage({ viewport: { width: 1000, height: 600 } }), errs = [];
    page.on("pageerror", e => errs.push(e.message));
    await page.goto(base + `index.html?server=off&gfx=${gfx}`, { waitUntil: "commit" });
    await page.waitForFunction(() => window.__g && window.__g.player && window.KRPG && KRPG.blobs, null, { timeout: 90000 });
    await page.evaluate(() => { __g.closeCard && __g.closeCard(); __g.clock.setTime(15, 0); });
    await page.waitForFunction(() => KRPG.blobs.count > 0 || !KRPG.blobs.mesh.visible, null, { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(800);
    res[gfx] = await page.evaluate(() => ({ n: KRPG.blobs.count, vis: KRPG.blobs.mesh.visible, trees: KRPG.blobs.treeCount, tv: KRPG.blobs.trees.visible }));
    if (gfx === "low") await page.screenshot({ path: `${out}/blobs-low.png` });
    if (errs.length) throw Error(errs.join("\n"));
    await page.close();
  }
  console.log("INFO", JSON.stringify(res));
  if (!(res.low.n > 0) || !res.low.vis || res.mid.vis) throw Error("blob shadows wrong " + JSON.stringify(res));
};
