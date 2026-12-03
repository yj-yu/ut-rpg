// 거리 디테일(campus-street.js): 차도, 인도, 건널목, 정류장, 입구, 교명석, 안내도가 생기고 오류가 없는지. 휴대폰 단계도 본다.
// node tests/run.js tests/streettest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  for (const q of ["", "&gfx=low"]) {
    const page = await browser.newPage({ viewport: { width: 1000, height: 620 } });
    const errs = []; page.on("pageerror", e => errs.push(String(e))); page.on("console", m => { if (m.type() === "error" && /street/i.test(m.text())) errs.push(m.text()); });
    await page.goto(base + "index.html?server=off&weather=off&play=off" + q, { waitUntil: "commit" });
    await page.waitForFunction(() => window.__g && window.__g.player && window.KRPG.street, null, { timeout: 200000 });
    const r = await page.evaluate(() => ({ c: KRPG.street.counts, tris: KRPG.street.tris, ms: KRPG.street.ms, a: !!KRPG.street.meshes.asphalt, gy: Math.abs(KRPG.street.groundY(SCHOOL.start[0], SCHOOL.start[1]) - KRPG.hAt(SCHOOL.start[0], SCHOOL.start[1])) }));
    console.log("street" + q, JSON.stringify(r));
    if (!r.a || r.c.roads < 1) throw new Error("차도가 없다");
    if (r.gy > 3) throw new Error("groundY가 지형과 너무 다르다");
    if (q && r.tris > 250000) throw new Error("휴대폰 삼각형이 너무 많다 " + r.tris);
    if (errs.length) throw new Error(errs.join("\n"));
    await page.screenshot({ path: `${out}/street${q ? "-low" : ""}.png` });
    await page.close();
  }
};
