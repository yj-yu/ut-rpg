// 별자리(campus-sky.js): 실제 날짜와 게임 시각으로 밝은 별 자리를 잡는다. 북극성은 늘 북쪽 하늘(높이는 위도쯤),
// 12월 새벽 1시엔 오리온(베텔게우스)이 떠 있고, 저녁 8시엔 직녀(Vega)가 서쪽에 있다. 밤하늘을 찍는다. 셰이더 오류 없어야 한다.
// node tests/run.js tests/starstest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 600 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  page.on("console", m => { if (m.type() === "error" && /shader|program|WebGL/i.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await page.goto(base + "index.html?server=off&weather=off", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && window.KRPG && KRPG.stars && KRPG.clock, null, { timeout: 90000 });
  await page.evaluate(() => __g.closeCard && __g.closeCard());
  const at = h => page.evaluate(h => new Promise(res => { KRPG.clock.setTime(h, 0); setTimeout(() => res({ h: KRPG.clock.hour, lst: KRPG.stars.lst, up: KRPG.stars.up.slice(), pol: KRPG.skyDome.material.uniforms.uStars.value[21].y }), 3500); }), h);
  const eve = await at(20), late = await at(1);
  const mo = new Date().getMonth() + 1;
  console.log("INFO month", mo, JSON.stringify({ eve, late }));
  // 저녁 9시, 동쪽에 막 떠오른 오리온 쪽을 보고 찍는다
  await at(21);
  await page.evaluate(async () => { const c = KRPG.player.cam; if (!c) return; const v = KRPG.skyDome.material.uniforms.uStars.value[3]; let best = 1e9, by = 0;
    for (let k = 0; k < 24; k++) { c.yaw = k / 24 * 6.283; await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      const p = KRPG.camera.position.clone().add(new KRPG.T.Vector3(v.x, v.y, v.z).multiplyScalar(500)).project(KRPG.camera); if (p.z < 1 && Math.abs(p.x) < best) { best = Math.abs(p.x); by = c.yaw; } }
    c.yaw = by; c.pitch = -.5; document.querySelectorAll("body *").forEach(e => { if (e.tagName !== "CANVAS" && !e.querySelector("canvas")) e.style.visibility = "hidden"; }); });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${out}/stars.png` });
  if (!(late.pol > .5 && late.pol < .7)) throw Error("Polaris height wrong " + late.pol);
  if (mo === 12 || mo === 1) { if (!late.up.includes("Betelgeuse")) throw Error("Orion not up at 1am"); if (!eve.up.includes("Vega")) throw Error("Vega not up at 8pm"); }
  if (errs.length) throw Error(errs.join("\n"));
};
