// 나비(campus-butterflies.js): ?butterflies=on 이면 내 둘레 꽃밭에 나비가 나타나고(KRPG.butterflies.n) 오류 없어야 한다. 가까이에서 찍는다.
// node tests/run.js tests/butterfliestest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 600 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  await page.goto(base + "index.html?server=off&weather=off&butterflies=on", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && window.KRPG && KRPG.butterflies && KRPG.nature, null, { timeout: 90000 });
  await page.evaluate(() => { __g.closeCard && __g.closeCard(); const fl = KRPG.nature.flowerList; if (fl.length) { const f = fl[fl.length >> 1]; KRPG.player.pos.x = f.x + 1.5; KRPG.player.pos.z = f.z + 1.5; } KRPG.clock?.setTime?.(12, 0); });
  await page.waitForTimeout(4000);
  // 가장 가까운 나비 쪽을 본다
  await page.evaluate(async () => { const c = KRPG.player.cam, m = KRPG.scene.getObjectByName("butterflies"), T = KRPG.T, mt = new T.Matrix4(), p = new T.Vector3(); if (!m || !m.count) return; m.getMatrixAt(0, mt); p.setFromMatrixPosition(mt);
    let b2 = 1e9, by = 0; for (let k = 0; k < 36; k++) { c.yaw = k / 36 * 6.283; await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); const q = p.clone().project(KRPG.camera); if (q.z < 1 && Math.abs(q.x) < b2) { b2 = Math.abs(q.x); by = c.yaw; } }
    c.yaw = by; c.pitch = .25; if (c.dist) c.dist = 3.5; document.querySelectorAll("button").forEach(b => { if (/나중에|Later/.test(b.textContent)) b.click(); }); });
  await page.waitForTimeout(800);
  const r = await page.evaluate(() => ({ n: KRPG.butterflies.n, sit: KRPG.butterflies.sitting, flowers: KRPG.nature.flowerList.length }));
  await page.screenshot({ path: `${out}/butterflies.png` });
  console.log("INFO", JSON.stringify(r));
  if (!(r.n >= 3)) throw Error("no butterflies");
  if (errs.length) throw Error(errs.join("\n"));
};
