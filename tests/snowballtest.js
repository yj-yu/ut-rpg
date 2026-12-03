// 눈싸움: 눈이 쌓이면 B 키로 눈뭉치를 던지고(KRPG.snowball.thrown), 앞에 선 사람에게 맞는다(hits). 눈이 없으면 못 던진다. 콘솔 오류 없어야 한다.
// node tests/run.js tests/snowballtest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 600 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  await page.goto(base + "index.html?server=off", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && window.KRPG && KRPG.snowball && KRPG.combat?.pedestrians?.length, null, { timeout: 90000 });
  const dry = await page.evaluate(() => { __g.closeCard && __g.closeCard(); return KRPG.snowball.throw(); });
  await page.evaluate(() => { KRPG.weather = Object.assign(KRPG.weather || {}, { snow: .9 }); });
  // 가까운 사람 하나를 내 앞 5m에 세워 두고 던진다
  await page.evaluate(() => { const P = KRPG.player, q = KRPG.combat.pedestrians.find(q => q.position && !q.driver); window.__q = q; const yaw = P.yaw || 0; window.__hold = setInterval(() => { q.position.set(P.pos.x + Math.sin(yaw) * 5, P.pos.y, P.pos.z + Math.cos(yaw) * 5); }, 16); });
  await page.waitForTimeout(300);
  for (let i = 0; i < 4 && !(await page.evaluate(() => KRPG.snowball.hits)); i++) { await page.keyboard.press("b"); await page.waitForTimeout(700); }
  const r = await page.evaluate(() => ({ thrown: KRPG.snowball.thrown, hits: KRPG.snowball.hits, btn: !document.getElementById("b-snowball")?.hidden }));
  await page.screenshot({ path: `${out}/snowball.png` });
  await page.evaluate(() => clearInterval(window.__hold));
  console.log("INFO", JSON.stringify({ dry, r }));
  if (dry || !(r.thrown > 0) || !(r.hits > 0) || !r.btn) throw Error("snowball wrong " + JSON.stringify({ dry, r }));
  if (errs.length) throw Error(errs.join("\n"));
};
