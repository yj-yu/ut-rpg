// 정월대보름, 추석 달 알림(campus-bigmoon.js): ?bigmoon=chuseok 이고 밤에 달이 떠 있으면 알림이 한 번 뜬다(KRPG.bigmoon.today).
// node tests/run.js tests/bigmoontest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 900, height: 560 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  await page.goto(base + "index.html?server=off&weather=off&bigmoon=chuseok", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && window.KRPG && KRPG.bigmoon && KRPG.clock && KRPG.moon, null, { timeout: 90000 });
  let got = false; await page.exposeFunction("__bm", () => { got = true; });
  await page.evaluate(() => { __g.closeCard && __g.closeCard(); try { localStorage.clear(); } catch (e) {} KRPG.on("bigmoon", () => window.__bm()); });
  // 달이 떠 있는 밤 시각을 찾는다
  const h = await page.evaluate(async () => { for (const h of [20, 22, 0, 2, 4, 18]) { KRPG.clock.setTime(h, 0); await new Promise(r => setTimeout(r, 1500)); if (KRPG.moon.alt > 10 && KRPG.skyDome.material.uniforms.uNight.value > .5) return h; } return -1; });
  await page.waitForTimeout(4000);
  console.log("INFO hour", h, "today", await page.evaluate(() => KRPG.bigmoon.today), "toast", got);
  if (h >= 0 && !got) throw Error("no big moon toast");
  if (errs.length) throw Error(errs.join("\n"));
};
