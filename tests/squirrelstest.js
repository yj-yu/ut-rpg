// 청설모(campus-squirrels.js): ?squirrels=on 이면 나무 많은 곳에 청설모가 나오고(KRPG.squirrels.n), 다가가면 나무에 오른다(up). 오류 없음.
// node tests/run.js tests/squirrelstest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 600 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  page.on("console", m => { if (m.type() === "error") errs.push(m.text().slice(0, 300)); });
  await page.goto(base + "index.html?server=off&weather=off&squirrels=on", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && window.KRPG && KRPG.squirrels && KRPG.trees && KRPG.trees.list.length, null, { timeout: 90000 });
  const r = await page.evaluate(async () => { __g.closeCard && __g.closeCard();
    // 나무가 가장 빽빽한 곳(둘레 20m 안 나무 수)
    const L = KRPG.trees.list.filter(t => !t.street); let best = L[0], bn = 0; for (let i = 0; i < L.length; i += 7) { const t = L[i]; let c = 0; for (const u of L) if (Math.abs(u.x - t.x) < 20 && Math.abs(u.z - t.z) < 20) c++; if (c > bn) { bn = c; best = t; } }
    const P = KRPG.player.pos; P.x = best.x + 25; P.z = best.z; const c = KRPG.player.cam; c.yaw = Math.atan2(-1, 0); c.pitch = .3; c.dist = 9;
    const wait = async ms => { const t0 = performance.now(); while (performance.now() - t0 < ms) await new Promise(r => requestAnimationFrame(r)); };
    await wait(2500); const n = KRPG.squirrels.n;
    // 청설모 하나 곁으로 간다
    const m = KRPG.scene.getObjectByName("squirrels"), mt = new KRPG.T.Matrix4(), v = new KRPG.T.Vector3(); m.getMatrixAt(0, mt); v.setFromMatrixPosition(mt); P.x = v.x + 2; P.z = v.z + 2;
    await wait(6000); m.getMatrixAt(0, mt); const v2 = new KRPG.T.Vector3().setFromMatrixPosition(mt); return { n, up: KRPG.squirrels.up, trees: bn, d0: Math.hypot(v.x - P.x, v.z - P.z), d1: Math.hypot(v2.x - P.x, v2.z - P.z), y: [v.y, v2.y] }; });
  await page.screenshot({ path: `${out}/squirrels.png` });
  console.log("INFO", JSON.stringify(r));
  if (!(r.n >= 2)) throw Error("no squirrels");
  if (!(r.up >= 1)) throw Error("no squirrel climbed");
  if (errs.length) throw Error(errs.join("\n"));
};
