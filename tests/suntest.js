// 해 길: 8시엔 해가 동쪽(KRPG.sunDir.x > 0), 정오엔 남쪽 하늘(z > 0, 겨울에도 y > .35), 17시엔 서쪽(x < 0). 해 빛(K.sun)이 그 방향에 있어야 한다.
// node tests/run.js tests/suntest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 900, height: 560 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  await page.goto(base + "index.html?server=off", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && __g.clock && window.KRPG && KRPG.sunDir, null, { timeout: 90000 });
  const at = async h => { await page.evaluate(h => __g.clock.setTime(h, 0), h); await page.waitForTimeout(1500);
    return page.evaluate(() => { const S = KRPG.sun, d = S.position.clone().sub(S.target.position).normalize(); return { dir: KRPG.sunDir.toArray(), light: d.toArray() }; }); };
  const m = await at(8), n = await at(12), e = await at(17);
  console.log("INFO", JSON.stringify({ m, n, e }));
  if (!(m.dir[0] > .3) || !(e.dir[0] < -.3) || !(n.dir[2] > .3 && n.dir[1] > .35) || Math.abs(e.light[0] - e.dir[0]) > .05) throw Error("sun path wrong");
  if (errs.length) throw Error(errs.join("\n"));
};
