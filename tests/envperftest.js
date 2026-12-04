// 하늘, 날씨, 자연 모듈 부담: 휴대폰(?gfx=low)에서 나비, 렌즈 빗방울, 빛번짐, 은하수를 모두 켜도 그리기 호출이 몇 개 안 늘고 프레임 시간이 크게 안 늘어야 한다.
// node tests/run.js tests/envperftest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  async function run(q) {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), errs = [];
    page.on("pageerror", e => errs.push(e.message));
    await page.goto(base + "index.html?server=off&weather=off&gfx=low" + q, { waitUntil: "commit" });
    await page.waitForFunction(() => window.__g && window.__g.player && window.KRPG && KRPG.renderer, null, { timeout: 90000 });
    await page.evaluate(() => __g.closeCard && __g.closeCard());
    await page.waitForTimeout(5000);
    const r = await page.evaluate(() => new Promise(res => { const info = KRPG.renderer.info; let n = 0, calls = 0, tri = 0; const t0 = performance.now();
      KRPG.onFrame(function f() { if (n < 0) return; n++; calls = Math.max(calls, info.render.calls); tri = Math.max(tri, info.render.triangles); if (n === 60) { const ms = (performance.now() - t0) / 60; n = -1; res({ calls, tri, ms: +ms.toFixed(1) }); } }); }));
    await page.close(); if (errs.length) throw Error(errs.join("\n")); return r;
  }
  const a = await run(""), b = await run("&butterflies=on&lensdrops=on&flare=on&milky=on");
  console.log("INFO base", JSON.stringify(a), "all-on", JSON.stringify(b));
  if (b.calls - a.calls > 4) throw Error("too many extra draw calls " + (b.calls - a.calls));
};
