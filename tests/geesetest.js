// 기러기 떼: ?geese=on 이면 곧 V자 기러기 떼(KRPG.geese)가 머리 위로 지나간다. 셰이더 오류 없어야 한다.
// node tests/run.js tests/geesetest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 600 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  page.on("console", m => { if (m.type() === "error" && /shader|program|WebGL/i.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await page.goto(base + "index.html?server=off&geese=on", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && window.KRPG && KRPG.geese, null, { timeout: 90000 });
  await page.evaluate(() => __g.closeCard && __g.closeCard());
  await page.waitForFunction(() => KRPG.geese.on, null, { timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(3000);
  const r = await page.evaluate(() => ({ ...KRPG.geese, vis: KRPG.scene.getObjectByName("geese").visible }));
  await page.evaluate(() => { const P = KRPG.player; if (P.cam) P.cam.pitch = -.6; document.querySelectorAll("body *").forEach(e => { if (e.tagName !== "CANVAS" && !e.querySelector("canvas")) e.style.visibility = "hidden"; }); });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${out}/geese.png` });
  console.log("INFO", JSON.stringify(r));
  if (!r.on || !r.n || !r.vis) throw Error("geese wrong " + JSON.stringify(r));
  if (errs.length) throw Error(errs.join("\n"));
};
