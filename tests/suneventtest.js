// 해돋이, 해넘이 알림(campus-sunevent.js): 게임 시계가 오늘 해 뜨는 시각, 지는 시각을 지나면 KRPG.sunevent.last가 rise, set이 된다.
// node tests/run.js tests/suneventtest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 900, height: 560 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  await page.goto(base + "index.html?server=off&weather=off", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && window.KRPG && KRPG.sunevent && KRPG.clock && KRPG.clock.sun, null, { timeout: 90000 });
  await page.evaluate(() => { __g.closeCard && __g.closeCard(); try { localStorage.clear(); } catch (e) {} });
  // 시계를 바꾼 뒤 프레임이 실제로 돌도록 requestAnimationFrame으로 기다린다(setTimeout만 쓰면 헤드리스에서 프레임이 안 돌 때가 있다)
  const cross = h => page.evaluate(async h => { const set = x => KRPG.clock.setTime(Math.floor(x), Math.round((x % 1) * 60)), wait = async ms => { const t0 = performance.now(); while (performance.now() - t0 < ms) await new Promise(r => requestAnimationFrame(r)); };
    set(h - .1); await wait(2500); set(h + .05); await wait(2500); return KRPG.sunevent.last; }, h);
  const st = await page.evaluate(() => ({ rise: KRPG.clock.sun.rise, set: KRPG.clock.sun.set }));
  const a = await cross(st.rise), b = await cross(st.set);
  console.log("INFO", JSON.stringify(st), a, b);
  if (a !== "rise" || b !== "set") throw Error("sun events wrong");
  if (errs.length) throw Error(errs.join("\n"));
};
