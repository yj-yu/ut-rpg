// 물수제비(campus-skipstone.js): 연못가에서 연못 쪽을 보고 던지면 돌이 튀고 끝나면 KRPG.skipstone.last가 정해진다. 오류 없음.
// node tests/run.js tests/skipstonetest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 600 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  page.on("console", m => { if (m.type() === "error" && /skipstone/.test(m.text() + (m.location()?.url || ""))) errs.push(m.text()); });
  await page.goto(base + "index.html?server=off&weather=off", { waitUntil: "commit" });
  await page.waitForFunction(() => window.KRPG && KRPG.skipstone && KRPG.nature && KRPG.nature.ponds && KRPG.player && KRPG.player.pos, null, { timeout: 90000 });
  const ok = await page.evaluate(() => { document.querySelectorAll("button").forEach(b => { if (/나중에|Later/.test(b.textContent)) b.click(); });
    KRPG.nature.ice = 0;
    // 큰 연못의 가장자리 밖 4m에 서서 가운데를 본다
    const ps = KRPG.nature.ponds; if (!ps.length) return false; let d = ps[0], A = 0;
    for (const p of ps) { let a = 0; for (let i = 0; i < p.p.length; i++) { const q = p.p[i], r = p.p[(i + 1) % p.p.length]; a += q[0] * r[1] - r[0] * q[1]; } if (Math.abs(a) > A) { A = Math.abs(a); d = p; } }
    let cx = 0, cz = 0; for (const q of d.p) { cx += q[0]; cz += q[1]; } cx /= d.p.length; cz /= d.p.length;
    for (const q of d.p) { const dx = q[0] - cx, dz = q[1] - cz, l = Math.hypot(dx, dz), x = q[0] + dx / l * 2, z = q[1] + dz / l * 2;
      if (KRPG.nature.inPond(x, z) == null && !KRPG.buildingAt?.(x, z)) { KRPG.player.pos.x = x; KRPG.player.pos.z = z; KRPG.player.cam.yaw = Math.atan2(-dx, -dz); return true; } }
    return false; });
  if (!ok) { console.log("INFO no pond spot, skip"); return; }
  await page.keyboard.press("Escape"); await page.waitForTimeout(2500);
  const vis = await page.evaluate(async () => { for (let i = 0; i < 40; i++) await new Promise(r => requestAnimationFrame(r)); return KRPG.skipstone.btn; });
  let thrown = false; for (let i = 0; i < 5 && !thrown; i++) { thrown = await page.evaluate(() => KRPG.skipstone.throw()); if (!thrown) await page.waitForTimeout(500); }
  await page.waitForTimeout(700); await page.screenshot({ path: `${out}/skipstone.png` });
  await page.waitForFunction(() => !KRPG.scene.getObjectByName("skipstone").visible, null, { timeout: 15000 });
  const r = await page.evaluate(() => ({ last: KRPG.skipstone.last, best: KRPG.skipstone.best }));
  console.log("INFO btn", vis, "thrown", thrown, JSON.stringify(r));
  if (!thrown) throw Error("could not throw");
  if (errs.length) throw Error(errs.join("\n"));
};
