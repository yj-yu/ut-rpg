// 무지개와 쌍무지개(campus-sky.js): ?bow=on 이면 KRPG.rainbow가 오르고 셰이더 오류가 없어야 한다. 해 반대쪽을 보고 하늘만 찍는다.
// node tests/run.js tests/rainbowtest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 600 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  page.on("console", m => { if (m.type() === "error" && /shader|program|WebGL/i.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await page.goto(base + "index.html?server=off&weather=off&bow=on", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && window.KRPG && KRPG.skyDome && KRPG.clock, null, { timeout: 90000 });
  await page.evaluate(() => { __g.closeCard && __g.closeCard(); KRPG.clock.setTime(16, 0); document.querySelectorAll("button").forEach(b => { if (/나중에|Later/.test(b.textContent)) b.click(); }); });
  await page.waitForTimeout(2500);
  await page.evaluate(async () => { const c = KRPG.player.cam, s = KRPG.skyDome.material.uniforms.uSunDir.value, a = s.clone().negate().setY(.25).normalize(); let b = 1e9, by = 0;
    for (let k = 0; k < 24; k++) { c.yaw = k / 24 * 6.283; await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); const p = KRPG.camera.position.clone().add(a.clone().multiplyScalar(500)).project(KRPG.camera); if (p.z < 1 && Math.abs(p.x) < b) { b = Math.abs(p.x); by = c.yaw; } }
    c.yaw = by; c.pitch = -.3; KRPG.onFrame(() => { KRPG.skyDome.material.uniforms.uCover.value = .1; }); KRPG.scene.children.forEach(o => { if (o !== KRPG.skyDome && !o.isLight) o.visible = false; }); });
  await page.waitForFunction(() => KRPG.rainbow > .8, null, { timeout: 30000 }).catch(() => {});
  const r = await page.evaluate(() => KRPG.rainbow);
  await page.screenshot({ path: `${out}/rainbow.png` });
  console.log("INFO rainbow", r.toFixed(2));
  if (!(r > .8)) throw Error("rainbow low");
  if (errs.length) throw Error(errs.join("\n"));
};
