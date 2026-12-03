// 연날리기: ?kites=on 이면 내 둘레 잔디밭에 연 날리는 사람과 연, 실(KRPG.kites)이 보이고, 건물 안에서는 내려온다. 콘솔 오류 없어야 한다.
// node tests/run.js tests/kitestest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 600 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  page.on("console", m => { if (m.type() === "error" && /shader|program|WebGL/i.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await page.goto(base + "index.html?server=off&kites=on", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && window.KRPG && KRPG.kites && KRPG.nature, null, { timeout: 90000 });
  await page.evaluate(() => __g.closeCard && __g.closeCard());
  // 잔디가 넓은 곳을 찾아 그 옆으로 옮긴다
  await page.evaluate(() => { const P = KRPG.player.pos, la = KRPG.nature.landAt, b = KRPG.D.bounds || {};
    for (let k = 0; k < 4000; k++) { const x = P.x + (Math.random() - .5) * 900, z = P.z + (Math.random() - .5) * 900; if ([[0, 0], [8, 0], [-8, 0], [0, 8], [0, -8], [16, 0], [0, 16]].every(([a, c]) => la(x + a, z + c) === 1)) { P.x = x - 40; P.z = z; break; } } });
  await page.waitForFunction(() => KRPG.kites.n > 0, null, { timeout: 30000 }).catch(() => {});
  const r = await page.evaluate(() => { const k = KRPG.kites, P = KRPG.player.pos, c = KRPG.camera; const a = k.at[0]; if (a) { c.position.set(a[0] - 30, (KRPG.hAt ? KRPG.hAt(a[0], a[1]) : 0) + 6, a[1] - 30); } return { n: k.n, on: k.on, at: k.at, vis: KRPG.scene.getObjectByName("kites").visible }; });
  await page.screenshot({ path: `${out}/kites.png` });
  await page.evaluate(() => { KRPG.inside = true; });
  await page.waitForTimeout(600);
  const inside = await page.evaluate(() => KRPG.kites.on);
  console.log("INFO", JSON.stringify({ r, inside }));
  if (!r.n || !r.vis || inside) throw Error("kites wrong " + JSON.stringify({ r, inside }));
  if (errs.length) throw Error(errs.join("\n"));
};
