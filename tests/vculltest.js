// 카메라 뒤 덜어내기(campus-nature.js): 앞만 보면 그리는 나무, 덤불, 꽃 인스턴스가 전체보다 적고, 반대로 돌면 다시 고른다.
// 휴대폰 품질(?gfx=low)에서 삼각형 수도 함께 적는다. ?vcull=off와 비교. node tests/run.js tests/vculltest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  async function run(q) {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } }), errs = [];
    page.on("pageerror", e => errs.push(e.message));
    await page.goto(base + "index.html?server=off&gfx=low" + q, { waitUntil: "commit" });
    await page.waitForFunction(() => window.__g && window.__g.player && window.KRPG && KRPG.nature && KRPG.nature.vcull, null, { timeout: 90000 });
    await page.evaluate(() => __g.closeCard && __g.closeCard());
    await page.waitForTimeout(2500);
    const a = await page.evaluate(() => ({ ...KRPG.nature.vcull, tris: KRPG.renderer.info.render.triangles }));
    await page.evaluate(() => { if (KRPG.player.cam) KRPG.player.cam.yaw += Math.PI; });
    await page.waitForTimeout(1500);
    const b = await page.evaluate(() => ({ ...KRPG.nature.vcull, tris: KRPG.renderer.info.render.triangles }));
    await page.screenshot({ path: `${out}/vcull${q ? "-off" : ""}.png` });
    await page.close();
    if (errs.length) throw Error(errs.join("\n"));
    return { a, b };
  }
  const on = await run(""), off = await run("&vcull=off");
  console.log("INFO on", JSON.stringify(on), "off", JSON.stringify(off));
  if (!(on.a.total > 0 && on.a.drawn < on.a.total)) throw Error("nothing culled");
  if (!(on.b.runs > on.a.runs)) throw Error("no re-pick after turning");
  if (!(off.a.drawn >= on.a.drawn)) throw Error("off draws less");
};
