// 청둥오리(campus-ducks.js): ?ducks=on 이면 가장 가까운 연못에 오리가 뜨고(KRPG.ducks.n), 연못 밖으로 나가지 않으며 오류가 없어야 한다.
// node tests/run.js tests/duckstest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 600 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  await page.goto(base + "index.html?server=off&weather=off&ducks=on", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && window.KRPG && KRPG.nature && KRPG.nature.ponds, null, { timeout: 90000 });
  const has = await page.evaluate(() => { __g.closeCard && __g.closeCard(); document.querySelectorAll("button").forEach(b => { if (/나중에|Later/.test(b.textContent)) b.click(); });
    const p = KRPG.nature.ponds; if (!p.length) return false; const d = p.reduce((a, b) => (b.p.length < 200 && b.p.length > a.p.length) ? b : a, p[0]); const q0 = d.p[0]; let x = 0, z = 0; for (const q of d.p) { x += q[0]; z += q[1]; } x /= d.p.length; z /= d.p.length;
    KRPG.player.pos.x = q0[0] + (q0[0] - x) * .3; KRPG.player.pos.z = q0[1] + (q0[1] - z) * .3; const c = KRPG.player.cam; c.yaw = Math.atan2(q0[0] - x, q0[1] - z); c.pitch = .35; return true; });
  if (!has) { console.log("INFO no ponds, skip"); return; }
  await page.waitForFunction(() => KRPG.ducks && KRPG.ducks.n > 0, null, { timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(4000);
  const r = await page.evaluate(() => { const m = KRPG.scene.getObjectByName("ducks"), T = KRPG.T, mt = new T.Matrix4(), v = new T.Vector3(); let out = 0; for (let i = 0; i < m.count; i++) { m.getMatrixAt(i, mt); v.setFromMatrixPosition(mt); if (KRPG.nature.inPond(v.x, v.z) == null) out++; } return { n: KRPG.ducks.n, pond: KRPG.ducks.pond, out }; });
  await page.screenshot({ path: `${out}/ducks.png` });
  console.log("INFO", JSON.stringify(r));
  if (!(r.n >= 2)) throw Error("no ducks");
  if (r.out) throw Error("duck outside pond");
  if (errs.length) throw Error(errs.join("\n"));
};
