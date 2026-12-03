// 랜드마크: 모듈이 메시를 만들고 각 랜드마크 앞에서 찍는다. 그리기 호출 수도 본다.
module.exports = async ({ browser, base, out }) => {
  for (const [name, opts, q] of [["desktop", { viewport: { width: 1280, height: 800 } }, "?gfx=mid"], ["phone", { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, "?gfx=low&lang=en"]]) {
    const page = await browser.newPage(opts), errs = [];
    page.on("pageerror", e => errs.push(e.message)); page.on("console", m => { if (m.type() === "error") errs.push(m.text()); });
    await page.goto(base + "index.html" + q, { waitUntil: "commit" });
    await page.waitForFunction(() => window.__g && window.__g.player, null, { timeout: 90000 });
    await page.waitForTimeout(1500);
    await page.evaluate(() => { try { window.__g.role && window.__g.role.setRole("fresh"); } catch (e) {} });
    if (!await page.evaluate(() => !!window.__g.campusLandmarks)) throw Error("no K.landmarks; errors: " + errs.join(" | ") + " SCHOOL.landmarks=" + await page.evaluate(() => (window.SCHOOL.landmarks || []).length));
    const L = await page.evaluate(() => window.__g.campusLandmarks.list.map(m => ({ id: m.id, x: m.x, z: m.z, y: m.y, yaw: m.yaw, name: m.name })));
    console.log(name, "landmarks", JSON.stringify(L.map(m => m.id)), "tris", await page.evaluate(() => window.__g.campusLandmarks.mesh.geometry.attributes.position.count / 3));
    if (!L.length) throw Error("no landmarks");
    for (const m of (name === "desktop" ? L : L.slice(0, 1))) {
      await page.evaluate(m => { const K = window.__g, P = K.player; P.pos.x = m.x + Math.sin(m.yaw) * 7; P.pos.z = m.z + Math.cos(m.yaw) * 7; P.cam.yaw = m.yaw; P.cam.dist = 34; P.cam.pitch = .42; try { K.closeCard && K.closeCard(); } catch (e) {} const c = document.getElementById('card'); if (c) c.hidden = true; }, m);
      await page.waitForTimeout(2600);
      await page.screenshot({ path: `${out}/${name}-${m.id}.png` });
    }
    const calls = await page.evaluate(() => window.__g.renderer.info.render.calls); console.log(name, "calls", calls);
    if (errs.length) throw Error("errors: " + errs.join(" | "));
    await page.close();
  }
};
