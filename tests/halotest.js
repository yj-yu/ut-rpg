// 해무리, 달무리(campus-sky.js): ?halo=on 이면 KRPG.halo가 1로 오르고 하늘 셰이더 오류가 없어야 한다. 해 쪽을 보고 찍는다.
// node tests/run.js tests/halotest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 600 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  page.on("console", m => { if (m.type() === "error" && /shader|program|WebGL/i.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await page.goto(base + "index.html?server=off&halo=on", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && window.KRPG && KRPG.skyDome, null, { timeout: 90000 });
  await page.evaluate(() => __g.closeCard && __g.closeCard());
  // 해가 화면 가운데 위쪽에 오게 카메라를 돌린다(돌려 보며 해 방향 점을 화면에 비춰 본다)
  await page.evaluate(async () => { const c = KRPG.player.cam; if (!c) return; const s = KRPG.skyDome.material.uniforms.uSunDir.value, T = KRPG.T; let best = 1e9, by = 0;
    for (let k = 0; k < 24; k++) { c.yaw = k / 24 * 6.283; await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      const p = KRPG.camera.position.clone().add(s.clone().multiplyScalar(500)).project(KRPG.camera); if (p.z < 1 && Math.abs(p.x) < best) { best = Math.abs(p.x); by = c.yaw; } }
    c.yaw = by; c.pitch = -.25; if (c.dist) c.dist = 4; });
  await page.waitForFunction(() => KRPG.halo > .8, null, { timeout: 60000 }).catch(() => {});
  await page.evaluate(() => document.querySelectorAll("body *").forEach(e => { if (e.tagName !== "CANVAS" && !e.querySelector("canvas")) e.style.visibility = "hidden"; }));
  await page.waitForTimeout(1000);
  const h = await page.evaluate(() => KRPG.halo);
  await page.screenshot({ path: `${out}/halo.png` });
  console.log("INFO halo", h.toFixed(2));
  if (!(h > .8)) throw Error("halo not on");
  if (errs.length) throw Error(errs.join("\n"));
};
