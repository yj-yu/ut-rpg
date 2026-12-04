// 낙엽 차기(campus-falling.js): 가을에 깔린 잎 위를 뛰어 지나가면 잎이 차여 날아오른다(KRPG.falling.kicked). 오류 없음.
// node tests/run.js tests/leafkicktest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 600 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  page.on("console", m => { if (m.type() === "error") errs.push(m.text().slice(0, 300)); });
  await page.goto(base + "index.html?server=off&weather=off&season=autumn", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && window.KRPG && KRPG.falling && KRPG.trees && KRPG.nature, null, { timeout: 90000 });
  const t = await page.evaluate(() => { const t = KRPG.trees.list.find(t => /maple|zelkova|oak|ginkgo/.test(t.sp)); if (!t) return null; __g.closeCard && __g.closeCard(); KRPG.player.pos.set(t.x + 4, KRPG.player.pos.y, t.z + 4); return [t.x, t.z]; });
  if (!t) { console.log("INFO no tree, skip"); return; }
  await page.waitForFunction(() => KRPG.falling.fallen > 10, null, { timeout: 30000 }).catch(() => {});
  // 나무 밑을 초속 8m로 가로질러 왔다 갔다 한다
  const r = await page.evaluate(async ([tx, tz]) => { const P = KRPG.player.pos; let last = performance.now();
    let s = 0, dir = 1, x = tx - 4; const t0 = performance.now();
    while (performance.now() - t0 < 5000) { await new Promise(r => requestAnimationFrame(r)); const now = performance.now(), dt = Math.min(.1, (now - last) / 1000); last = now;
      x += dir * 9 * dt; if (x > tx + 4) dir = -1; else if (x < tx - 4) dir = 1; s += dt; P.x = x; P.z = tz + Math.sin(s * 3) * 1.5; }
    return { kicked: KRPG.falling.kicked || 0, fallen: KRPG.falling.fallen, live: KRPG.falling.live }; }, t);
  await page.screenshot({ path: `${out}/leafkick.png` });
  console.log("INFO", JSON.stringify(r));
  if (!(r.kicked > 0)) throw Error("no leaves kicked");
  if (errs.length) throw Error(errs.join("\n"));
};
