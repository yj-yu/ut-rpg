// 웅덩이 첨벙(campus-puddlesplash.js): 물 웅덩이를 내 앞에 두고 걸어 들어가면 KRPG.puddleSplash.n이 늘고 물방울이 보인다. 언 웅덩이면 안 튄다.
// node tests/run.js tests/puddlesplashtest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 600 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  await page.goto(base + "index.html?server=off&weather=off", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && window.KRPG && KRPG.puddleSplash && KRPG.puddles, null, { timeout: 90000 });
  const r = await page.evaluate(async () => { __g.closeCard && __g.closeCard(); const P = KRPG.player.pos; const fake = { ice: false, vis: [[P.x + 3, P.z, 3, 1, 0]] };
    Object.defineProperty(KRPG, "puddles", { get: () => fake, configurable: true });
    const x0 = P.x, t0 = performance.now(); let seen = 0;
    while (performance.now() - t0 < 2500) { await new Promise(r => requestAnimationFrame(r)); P.x = x0 + (performance.now() - t0) / 1000 * 4; if (KRPG.scene.getObjectByName("puddle-splash").visible) seen++; }
    const n1 = KRPG.puddleSplash.n; fake.ice = true; P.x = x0; const t1 = performance.now();
    while (performance.now() - t1 < 2000) { await new Promise(r => requestAnimationFrame(r)); P.x = x0 + (performance.now() - t1) / 1000 * 4; }
    return { n1, n2: KRPG.puddleSplash.n, seen }; });
  console.log("INFO", JSON.stringify(r));
  if (!(r.n1 >= 1 && r.seen > 0)) throw Error("no splash");
  if (r.n2 !== r.n1) throw Error("splashed on ice");
  if (errs.length) throw Error(errs.join("\n"));
};
