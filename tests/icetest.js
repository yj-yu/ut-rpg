// 언 연못: ?ice=on 이면 연못 물낯 셰이더가 얼음(KRPG.nature.ice)으로 바뀌고 물결과 물안개가 쉰다. 셰이더 오류 없어야 한다.
// node tests/run.js tests/icetest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 600 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  page.on("console", m => { if (m.type() === "error" && /shader|program|WebGL/i.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await page.goto(base + "index.html?server=off&ice=on", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && window.KRPG && KRPG.nature, null, { timeout: 90000 });
  const has = await page.evaluate(() => { __g.closeCard && __g.closeCard(); const p = KRPG.nature.ponds; if (!p.length) return false; const d = p.reduce((a, b) => b.p.length > a.p.length ? b : a); let x = 0, z = 0; for (const q of d.p) { x += q[0]; z += q[1]; } x /= d.p.length; z /= d.p.length; const q0 = d.p[0]; KRPG.player.pos.x = q0[0] + (q0[0] - x) * .15; KRPG.player.pos.z = q0[1] + (q0[1] - z) * .15; if (KRPG.player.cam) { KRPG.player.cam.yaw = Math.atan2(q0[0] - x, q0[1] - z); KRPG.player.cam.pitch = .45; } return true; });
  if (!has) { console.log("INFO no ponds, skip"); return; }
  await page.waitForFunction(() => KRPG.nature.ice > .9, null, { timeout: 60000 }).catch(() => {});
  await page.evaluate(() => document.querySelectorAll("body *").forEach(e => { if (e.tagName !== "CANVAS" && !e.querySelector("canvas")) e.style.visibility = "hidden"; }));
  await page.waitForTimeout(1500);
  const r = await page.evaluate(() => ({ ice: KRPG.nature.ice, rings: KRPG.pondlife?.rings }));
  await page.screenshot({ path: `${out}/ice.png` });
  console.log("INFO", JSON.stringify(r));
  if (!(r.ice > .9)) throw Error("ice wrong");
  if (errs.length) throw Error(errs.join("\n"));
};
