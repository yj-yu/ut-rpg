// 성탄 나무: ?xmas=on 이면 정문 옆(없으면 깃발 옆)에 성탄 나무가 서고(KRPG.xmas.at), 밤이면 전구가 켜진다(lit). 콘솔 오류 없어야 한다.
// node tests/run.js tests/xmastest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 600 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  page.on("console", m => { if (m.type() === "error" && /shader|program|WebGL/i.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await page.goto(base + "index.html?server=off&xmas=on", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && window.KRPG && KRPG.xmas, null, { timeout: 90000 });
  const at = await page.evaluate(() => { __g.closeCard && __g.closeCard(); const a = KRPG.xmas.at; if (a) KRPG.player.pos.set(a[0] + 25, KRPG.player.pos.y, a[1] + 25); return a; });
  await page.evaluate(() => { KRPG.clock?.setTime?.(20, 0); const [x, z] = KRPG.xmas.at || [0, 0], y = KRPG.hAt ? KRPG.hAt(x, z) : 0, cam = KRPG.camera; KRPG.onFrame(() => { cam.position.set(x + 15, y + 5, z + 15); cam.lookAt(x + 7, y + 5, z - 3); }); });
  await page.waitForFunction(() => KRPG.xmas.lit, null, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(600);
  const r = await page.evaluate(() => ({ lit: KRPG.xmas.lit, vis: KRPG.scene.getObjectByName("xmas-tree")?.visible }));
  await page.screenshot({ path: `${out}/xmas.png` });
  console.log("INFO", JSON.stringify({ at, r }));
  if (!at || !r.lit || !r.vis) throw Error("xmas wrong " + JSON.stringify({ at, r }));
  if (errs.length) throw Error(errs.join("\n"));
};
