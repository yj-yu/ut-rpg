// 개구리 소리: 초여름(달력을 6월로 바꿈) 밤에 연못 가까이 가면 개구리가 운다(KRPG.audio.frogs가 는다). 콘솔 오류 없어야 한다.
// 소리는 사람 손짓(클릭) 뒤에 켜지므로 webdriver를 감추고 한 번 누른다. node tests/run.js tests/frogtest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const ctx = await browser.newContext({ viewport: { width: 1000, height: 600 } });
  await ctx.addInitScript(() => { Object.defineProperty(Navigator.prototype, "webdriver", { get: () => false }); Date.prototype.getMonth = function () { return 5; }; });
  const page = await ctx.newPage(), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  await page.goto(base + "index.html?server=off&weather=off", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && window.KRPG && KRPG.nature && KRPG.audio, null, { timeout: 120000 });
  await page.mouse.click(500, 300);
  const pond = await page.evaluate(() => {
    __g.closeCard && __g.closeCard(); KRPG.clock?.setTime?.(22, 0);
    if (!KRPG.audio.on) KRPG.audio.toggle();
    const P = KRPG.player.pos;
    for (const l of KRPG.campusLandmarks?.list || []) for (const [dx, dz] of [[0, 0], [5, 0], [-5, 0], [0, 5], [0, -5]]) if (KRPG.nature.inPond(l.x + dx, l.z + dz) != null) { P.set(l.x + 14, P.y, l.z + 14); return [l.x, l.z]; }
    for (let r = 0; r < 900; r += 6) for (let a = 0; a < 6.283; a += 4 / Math.max(r, 4)) { const x = P.x + Math.cos(a) * r, z = P.z + Math.sin(a) * r; if (KRPG.nature.inPond(x, z) != null) { P.set(x + 8, P.y, z + 8); return [x, z]; } }
    return null;
  });
  if (pond) await page.waitForFunction(() => (KRPG.audio.frogs || 0) > 1, null, { timeout: 20000 }).catch(() => {});
  const frogs = await page.evaluate(() => KRPG.audio.frogs || 0);
  console.log("INFO", JSON.stringify({ pond, frogs }));
  if (pond && !(frogs > 1)) throw Error("no frogs by the pond " + JSON.stringify({ pond, frogs }));
  if (errs.length) throw Error(errs.join("\n"));
  await ctx.close();
};
