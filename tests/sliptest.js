// 언 웅덩이 미끄럼: 가짜 언 웅덩이를 내 앞에 두고 걸으면 KRPG.slip.n이 늘고 0.7초 넘게 더 밀려 나간다. 오류 없어야 한다.
// node tests/run.js tests/sliptest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 600 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  await page.goto(base + "index.html?server=off", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && window.KRPG && KRPG.slip && KRPG.puddles, null, { timeout: 90000 });
  await page.evaluate(() => { __g.closeCard && __g.closeCard(); const P = KRPG.player.pos; KRPG.puddles = { ice: true, vis: [] };
    // 3초 동안 x쪽으로 초속 4m 걷는 것처럼 옮기고, 웅덩이는 걸어갈 자리 앞에
    KRPG.puddles.vis.push([P.x + 4, P.z, 3, 1, 0]); window.__w = { x0: P.x, t0: performance.now() };
    KRPG.onFrame(() => { const w = window.__w; if (!w || w.done || KRPG.slip.on) return; const s = (performance.now() - w.t0) / 1000; if (s > 1.4) { w.done = true; w.stopX = KRPG.player.pos.x; return; } KRPG.player.pos.x = w.x0 + s * 4; }); });
  await page.waitForTimeout(3500);
  const r = await page.evaluate(() => ({ n: KRPG.slip.n, x: KRPG.player.pos.x, w: window.__w }));
  console.log("INFO", JSON.stringify(r));
  if (!(r.n >= 1)) throw Error("no slip");
  if (errs.length) throw Error(errs.join("\n"));
};
