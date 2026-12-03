// 스프링클러: ?sprinkler=on 이면 둘레 잔디밭 스프링클러(KRPG.sprinkler.at)에서 물방울(live)이 뿜어지고, 비가 오면 멈춘다. 콘솔 오류 없어야 한다.
// node tests/run.js tests/sprinklertest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 600 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  page.on("console", m => { if (m.type() === "error" && /shader|program|WebGL/i.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await page.goto(base + "index.html?server=off&sprinkler=on", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && window.KRPG && KRPG.sprinkler && KRPG.nature, null, { timeout: 90000 });
  await page.evaluate(() => __g.closeCard && __g.closeCard());
  // 둘레에 스프링클러가 없으면 잔디가 넓은 곳을 찾아 옮긴다
  await page.waitForTimeout(500);
  await page.evaluate(() => { if (KRPG.sprinkler.at.length) return; const P = KRPG.player.pos; for (let r = 30; r < 600; r += 30) for (let a = 0; a < 6.28; a += .5) { const x = P.x + Math.cos(a) * r, z = P.z + Math.sin(a) * r; if (KRPG.nature.landAt(x, z) === 1 && KRPG.nature.landAt(x + 8, z) === 1 && KRPG.nature.landAt(x, z + 8) === 1) { P.set(x, P.y, z); return; } } });
  await page.waitForFunction(() => KRPG.sprinkler.live > 10, null, { timeout: 20000 }).catch(() => {});
  const wet = await page.evaluate(() => ({ at: KRPG.sprinkler.at.length, live: KRPG.sprinkler.live }));
  if (wet.at) await page.evaluate(() => { const s = KRPG.sprinkler.at[0], cam = KRPG.camera; KRPG.onFrame(() => { if (window.__free) return; cam.position.set(s.x + 8, s.y + 2.5, s.z + 8); cam.lookAt(s.x + 4, s.y + .8, s.z - 4); }); });
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${out}/sprinkler.png` });
  await page.evaluate(() => { window.__free = true; KRPG.weather = Object.assign(KRPG.weather || {}, { kind: "rain" }); });
  await page.waitForFunction(() => KRPG.sprinkler.live === 0, null, { timeout: 10000 }).catch(() => {});
  const rain = await page.evaluate(() => KRPG.sprinkler.live);
  console.log("INFO", JSON.stringify({ wet, rain }));
  if (!(wet.at > 0) || !(wet.live > 10) || rain !== 0) throw Error("sprinkler wrong " + JSON.stringify({ wet, rain }));
  if (errs.length) throw Error(errs.join("\n"));
};
