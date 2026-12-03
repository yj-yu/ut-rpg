// 깃발: 본부 건물 앞(없으면 정문 옆)에 태극기와 교기가 걸리고 바람에 펄럭인다(KRPG.flags). 콘솔 오류 없어야 한다.
// node tests/run.js tests/flagstest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 600 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  page.on("console", m => { if (m.type() === "error" && /shader|program|WebGL/i.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await page.goto(base + "index.html?server=off", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && window.KRPG && KRPG.flags, null, { timeout: 90000 });
  const info = await page.evaluate(() => { __g.closeCard && __g.closeCard(); const [x, z] = KRPG.flags.at; KRPG.player.pos.set(x + 20, KRPG.player.pos.y, z + 20); return { at: KRPG.flags.at, n: KRPG.flags.flags.length }; });
  await page.evaluate(() => { const v = new KRPG.T.Vector3(); KRPG.flags.flags[0].getWorldPosition(v); const cam = KRPG.camera; KRPG.onFrame(() => { cam.position.set(v.x + 4, v.y - 1, v.z + 7); cam.lookAt(v.x + 1.5, v.y, v.z); }); });
  await page.waitForTimeout(900);
  const vis = await page.evaluate(() => KRPG.scene.getObjectByName("campus-flags").visible);
  await page.screenshot({ path: `${out}/flags.png` });
  console.log("INFO", JSON.stringify({ info, vis }));
  if (info.n !== 2 || !vis) throw Error("flags wrong " + JSON.stringify({ info, vis }));
  if (errs.length) throw Error(errs.join("\n"));
};
