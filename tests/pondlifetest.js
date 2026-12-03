// 연못 생기: 연못 가까이 가면 물고기가 올라와 물결(KRPG.pondlife.rings)이 번진다. 여름(달력을 7월로 바꿈) 낮엔 잠자리도. 콘솔 오류 없어야 한다.
// node tests/run.js tests/pondlifetest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const ctx = await browser.newContext({ viewport: { width: 1000, height: 600 } });
  await ctx.addInitScript(() => { Date.prototype.getMonth = function () { return 6; }; });
  const page = await ctx.newPage(), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  page.on("console", m => { if (m.type() === "error" && /shader|program|WebGL/i.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await page.goto(base + "index.html?server=off", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && window.KRPG && KRPG.pondlife && KRPG.nature, null, { timeout: 90000 });
  const pond = await page.evaluate(() => { __g.closeCard && __g.closeCard(); KRPG.clock?.setTime?.(13, 0); const pd = (KRPG.nature.ponds || [])[0]; if (!pd) return null; const q = pd.p[0]; KRPG.player.pos.set(q[0] + 6, KRPG.player.pos.y, q[1] + 6); return q; });
  if (pond) await page.waitForFunction(() => KRPG.pondlife.rings > 1 && KRPG.pondlife.flies > 0, null, { timeout: 45000 }).catch(() => {});
  const r = await page.evaluate(() => ({ near: KRPG.pondlife.near, rings: KRPG.pondlife.rings, flies: KRPG.pondlife.flies }));
  console.log("INFO", JSON.stringify({ pond, r }));
  if (pond && (!r.near || !(r.rings > 1) || !(r.flies > 0))) throw Error("pond life wrong " + JSON.stringify({ pond, r }));
  if (errs.length) throw Error(errs.join("\n"));
  await ctx.close();
};
