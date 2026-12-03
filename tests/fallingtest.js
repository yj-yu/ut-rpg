// 떨어지는 잎: 가을(?season=autumn)이면 둘레 활엽수에서 단풍잎이, 봄(?season=spring, 4월)이면 벚꽃잎이 떨어진다(KRPG.falling.live).
// 여름엔 없다. 콘솔 오류 없어야 한다. node tests/run.js tests/fallingtest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const res = {};
  for (const season of ["autumn", "spring", "summer"]) {
    const page = await browser.newPage({ viewport: { width: 1000, height: 600 } }), errs = [];
    page.on("pageerror", e => errs.push(e.message));
    page.on("console", m => { if (m.type() === "error" && /shader|program|WebGL/i.test(m.text())) errs.push(m.text().slice(0, 300)); });
    await page.goto(base + `index.html?server=off&season=${season}`, { waitUntil: "commit" });
    await page.waitForFunction(() => window.__g && window.__g.player && window.KRPG && KRPG.falling && KRPG.trees && KRPG.nature, null, { timeout: 90000 });
    // 활엽수(봄엔 벚나무) 옆으로 나를 옮긴다
    const moved = await page.evaluate(s => { const t = KRPG.trees.list.find(t => s === "spring" ? t.sp === "cherry" : /maple|zelkova|oak|ginkgo/.test(t.sp)); if (!t) return false; __g.closeCard && __g.closeCard(); KRPG.player.pos.set(t.x + 4, KRPG.player.pos.y, t.z + 4); return true; }, season);
    await page.waitForFunction(() => KRPG.falling.live > 2, null, { timeout: 15000 }).catch(() => {});
    if (season === "autumn") await page.waitForFunction(() => KRPG.falling.fallen > 2, null, { timeout: 20000 }).catch(() => {});
    res[season] = await page.evaluate(() => ({ live: KRPG.falling.live, kind: KRPG.falling.kind, fallen: KRPG.falling.fallen }));
    res[season].moved = moved;
    if (season !== "summer") await page.screenshot({ path: `${out}/falling-${season}.png` });
    if (errs.length) throw Error(errs.join("\n"));
    await page.close();
  }
  console.log("INFO", JSON.stringify(res));
  if (res.autumn.moved && !(res.autumn.live > 2)) throw Error("no autumn leaves");
  if (res.autumn.moved && !(res.autumn.fallen > 2)) throw Error("no fallen leaves on the ground");
  if (res.spring.moved && !(res.spring.live > 2)) throw Error("no spring petals");
  if (res.summer.live) throw Error("leaves in summer");
};
