// 은하수(campus-sky.js): 맑은 밤 ?milky=on 이면 KRPG.milky가 오르고 하늘 셰이더 오류가 없어야 한다. 은하수 띠 쪽을 보고 찍는다.
// node tests/run.js tests/milkytest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 600 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  page.on("console", m => { if (m.type() === "error" && /shader|program|WebGL/i.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await page.goto(base + "index.html?server=off&weather=off&milky=on", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && window.KRPG && KRPG.stars && KRPG.clock, null, { timeout: 90000 });
  await page.evaluate(() => { __g.closeCard && __g.closeCard(); KRPG.clock.setTime(21, 0); });
  await page.waitForTimeout(3500);
  // 높이 20도 둘레에서 은하 북극과 가장 수직인 방위를 찾아 그쪽을 본다
  await page.evaluate(async () => { const c = KRPG.player.cam, u = KRPG.skyDome.material.uniforms, g = u.uGal.value, T = KRPG.T; let best = 9, bd = null;
    for (let k = 0; k < 72; k++) { const a = k / 72 * 6.283, d = new T.Vector3(Math.cos(a) * .94, .34, Math.sin(a) * .94), q = Math.abs(d.x * g.x + d.y * g.y + d.z * g.z) - .3 * (d.dot(u.uGC.value)); if (q < best) { best = q; bd = d; } }
    let b2 = 1e9, by = 0; for (let k = 0; k < 36; k++) { c.yaw = k / 36 * 6.283; await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      const p = KRPG.camera.position.clone().add(bd.clone().multiplyScalar(500)).project(KRPG.camera); if (p.z < 1 && Math.abs(p.x) < b2) { b2 = Math.abs(p.x); by = c.yaw; } }
    c.yaw = by; c.pitch = -.3; KRPG.onFrame(() => { u.uCover.value = 0; }); KRPG.scene.children.forEach(o => { if (o !== KRPG.skyDome && !o.isLight) o.visible = false; }); });
  await page.evaluate(() => document.querySelectorAll("body *").forEach(e => { if (e.tagName !== "CANVAS" && !e.querySelector("canvas")) e.style.visibility = "hidden"; }));
  await page.waitForTimeout(1200);
  const m = await page.evaluate(() => KRPG.milky);
  await page.screenshot({ path: `${out}/milky.png` });
  console.log("INFO milky", m && m.toFixed(2));
  if (!(m > .5)) throw Error("milky low");
  if (errs.length) throw Error(errs.join("\n"));
};
