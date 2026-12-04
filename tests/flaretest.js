// 렌즈 빛번짐(campus-flare.js): ?flare=on 에서 해 쪽을 보면 KRPG.flare.vis가 오르거나(가리지 않을 때) hid가 참이어야 한다. 오류 없어야 한다.
// node tests/run.js tests/flaretest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 600 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  await page.goto(base + "index.html?server=off&flare=on", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && window.KRPG && KRPG.skyDome && KRPG.flare, null, { timeout: 90000 });
  await page.evaluate(() => __g.closeCard && __g.closeCard());
  const day = await page.evaluate(() => KRPG.skyDome.material.uniforms.uSun.value > .1 && KRPG.skyDome.material.uniforms.uSunDir.value.y > .05);
  if (!day) { console.log("INFO night now, skip"); return; }
  await page.evaluate(async () => { const c = KRPG.player.cam; if (!c) return; const s = KRPG.skyDome.material.uniforms.uSunDir.value; let best = 1e9, by = 0;
    for (let k = 0; k < 24; k++) { c.yaw = k / 24 * 6.283; await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      const p = KRPG.camera.position.clone().add(s.clone().multiplyScalar(500)).project(KRPG.camera); if (p.z < 1 && Math.abs(p.x) < best) { best = Math.abs(p.x); by = c.yaw; } }
    c.yaw = by + .25; c.pitch = -.2; document.querySelectorAll("button").forEach(b => { if (/나중에|Later/.test(b.textContent)) b.click(); }); });
  await page.waitForTimeout(2500);
  const r = await page.evaluate(() => { const p = KRPG.camera.position.clone().add(KRPG.skyDome.material.uniforms.uSunDir.value.clone().multiplyScalar(1000)).project(KRPG.camera); return { vis: KRPG.flare.vis, hid: KRPG.flare.hid, sx: +p.x.toFixed(2), sy: +p.y.toFixed(2) }; });
  await page.screenshot({ path: `${out}/flare.png` });
  console.log("INFO", JSON.stringify(r));
  if (!(r.vis > .2 || r.hid)) throw Error("flare not shown");
  if (errs.length) throw Error(errs.join("\n"));
};
