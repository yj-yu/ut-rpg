// GTA 스모크: 차가 길에 깔리고, 가까운 차에 타서 달리고, 내리고, 행인을 때리면 수배 별이 붙는지
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message)); page.on("console", m => { if (m.type() === "error") errs.push(m.text()); });
  await page.goto(base + "index.html?gfx=mid", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.gta && window.__g.gta.ready, null, { timeout: 90000 });
  await page.evaluate(() => window.__g.closeCard());
  const info = await page.evaluate(() => { const K = window.__g; return { cars: K.gta.cars.length, peds: K.gta.peds.length }; });
  console.log("gta", JSON.stringify(info));
  if (info.cars < 3) throw Error("no traffic");
  await page.waitForTimeout(1500);
  // 가장 가까운 차 옆으로 옮겨 타기
  const entered = await page.evaluate(() => { const K = window.__g, c = K.gta.cars.find(c => !c.police); K.player.pos.x = c.x + 1; K.player.pos.z = c.z + 1; return K.gta.enter(); });
  if (!entered || !(await page.evaluate(() => window.__g.gta.driving()))) throw Error("could not enter car");
  const p0 = await page.evaluate(() => [window.__g.player.pos.x, window.__g.player.pos.z]);
  await page.keyboard.down("KeyW"); await page.waitForTimeout(2500); await page.keyboard.up("KeyW");
  const p1 = await page.evaluate(() => [window.__g.player.pos.x, window.__g.player.pos.z]);
  const moved = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]); console.log("drove", moved.toFixed(1), "m");
  await page.screenshot({ path: out + "/gta-drive.png" });
  if (moved < 1) throw Error("car did not move"); // 소프트웨어 렌더러는 초당 몇 프레임이라 거리가 짧다
  await page.evaluate(() => window.__g.gta.exit());
  // 행인을 바로 앞에 두고 주먹
  const hit = await page.evaluate(() => { const K = window.__g, P = K.player, p = K.gta.peds[0]; p.x = P.pos.x + Math.sin(P.yaw) * 1.2; p.z = P.pos.z + Math.cos(P.yaw) * 1.2; return K.gta.punch(); });
  await page.waitForTimeout(1500);
  const stars = await page.evaluate(() => window.__g.gta.wanted()); console.log("punch", hit, "stars", stars);
  await page.screenshot({ path: out + "/gta-wanted.png" });
  if (!stars) throw Error("no wanted stars");
  const calls = await page.evaluate(() => window.__g.renderer.info.render.calls); console.log("draw calls", calls);
  if (errs.length) throw Error(errs.join(" | "));
};
