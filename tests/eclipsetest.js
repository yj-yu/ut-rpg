// 월식(campus-eclipse.js): ?eclipse=on 이면 uEcl=1, 달이 떠 있는 밤에 붉은 달로 찍힌다. 오류 없음.
// node tests/run.js tests/eclipsetest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 900, height: 600 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  await page.goto(base + "index.html?server=off&weather=off&eclipse=on", { waitUntil: "commit" });
  await page.waitForFunction(() => window.KRPG && KRPG.skyDome && KRPG.clock && KRPG.eclipse, null, { timeout: 90000 });
  await page.evaluate(() => document.querySelectorAll("button").forEach(b => { if (/나중에|Later/.test(b.textContent)) b.click(); }));
  // 달이 높이 뜬 시각 찾기
  let best = null;
  for (let h = 0; h < 24; h++) { await page.evaluate(h => KRPG.clock.setTime(h, 0), h); await page.waitForTimeout(400); const a = await page.evaluate(() => KRPG.moon.alt); if ((KRPG => 1)() && (a > 25) && (h >= 19 || h <= 5)) { best = h; break; } }
  if (best == null) for (let h = 0; h < 24; h++) { await page.evaluate(h => KRPG.clock.setTime(h, 0), h); await page.waitForTimeout(400); if (await page.evaluate(() => KRPG.moon.alt) > 15) { best = h; break; } }
  await page.waitForTimeout(1500);
  const r = await page.evaluate(async () => { const d = KRPG.moon.dir.clone(), c = KRPG.player.cam, u = KRPG.skyDome.material.uniforms; KRPG.onFrame(() => { u.uCover.value = 0; });
    document.querySelectorAll(".modal,.help,[id*=help]").forEach(e => e.style.display = "none"); document.querySelectorAll("button").forEach(b => { if (b.textContent.trim() === "×" || b.textContent.trim() === "✕") b.click(); });
    let b2 = 1e9, by = 0; for (let k = 0; k < 36; k++) { c.yaw = k / 36 * 6.283; await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      const p = KRPG.camera.position.clone().add(d.clone().multiplyScalar(500)).project(KRPG.camera); if (p.z < 1 && Math.abs(p.x) < b2) { b2 = Math.abs(p.x); by = c.yaw; } }
    c.yaw = by; c.pitch = -.35; KRPG.scene.children.forEach(o => { if (o !== KRPG.skyDome && !o.isLight) o.visible = false; }); return { e: u.uEcl.value, alt: KRPG.moon.alt }; });
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${out}/eclipse.png` });
  console.log("INFO", best, JSON.stringify(r));
  if (r.e !== 1) throw Error("uEcl not set");
  if (errs.length) throw Error(errs.join("\n"));
};
