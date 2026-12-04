// 나무 눈 털림(campus-snowdrop.js): ?snowdrop=on 이면 나무 밑으로 가자마자 눈가루가 떨어진다(KRPG.snowdrop.n). 오류 없음.
// node tests/run.js tests/snowdroptest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 600 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  await page.goto(base + "index.html?server=off&weather=off&snowdrop=on", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && window.KRPG && KRPG.snowdrop && KRPG.trees && KRPG.trees.list.length, null, { timeout: 90000 });
  const r = await page.evaluate(async () => { __g.closeCard && __g.closeCard(); const t = KRPG.trees.list.find(t => t.sp === "pine") || KRPG.trees.list[0];
    KRPG.player.pos.x = t.x + .8; KRPG.player.pos.z = t.z + .8; let seen = 0;
    for (let i = 0; i < 40; i++) { await new Promise(r => requestAnimationFrame(r)); if (KRPG.scene.getObjectByName("snowdrop").visible) seen++; }
    return { n: KRPG.snowdrop.n, seen }; });
  await page.screenshot({ path: `${out}/snowdrop.png` });
  console.log("INFO", JSON.stringify(r));
  if (!(r.n >= 1 && r.seen > 0)) throw Error("no snow drop");
  if (errs.length) throw Error(errs.join("\n"));
};
