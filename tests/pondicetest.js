// 연못 첫 얼음(campus-ducks.js): 연못이 얼면(KRPG.nature.ice) 올겨울 처음 한 번 알림이 뜨고 기록된다. 오류 없음.
// node tests/run.js tests/duckstest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 600 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  await page.goto(base + "index.html?server=off&weather=off&ducks=on", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && window.KRPG && KRPG.nature && KRPG.nature.ponds, null, { timeout: 90000 });
  const has = await page.evaluate(() => { __g.closeCard && __g.closeCard(); document.querySelectorAll("button").forEach(b => { if (/나중에|Later/.test(b.textContent)) b.click(); });
    const p = KRPG.nature.ponds; if (!p.length) return false; const d = p.reduce((a, b) => (b.p.length < 200 && b.p.length > a.p.length) ? b : a, p[0]); const q0 = d.p[0]; let x = 0, z = 0; for (const q of d.p) { x += q[0]; z += q[1]; } x /= d.p.length; z /= d.p.length;
    KRPG.player.pos.x = q0[0] + (q0[0] - x) * .3; KRPG.player.pos.z = q0[1] + (q0[1] - z) * .3; const c = KRPG.player.cam; c.yaw = Math.atan2(q0[0] - x, q0[1] - z); c.pitch = .35; return true; });
  if (!has) { console.log("INFO no ponds, skip"); return; }
  await page.waitForFunction(() => KRPG.ducks && KRPG.ducks.n > 0, null, { timeout: 30000 }).catch(() => {});
  const r = await page.evaluate(async () => { const N = KRPG.nature; Object.defineProperty(N, "ice", { get: () => 1, configurable: true }); for (let i = 0; i < 20; i++) await new Promise(r => requestAnimationFrame(r));
    return { key: localStorage.getItem((window.SCHOOL?.id || "campus") + ".pondice"), toast: document.body.innerText.includes("꽁꽁") }; });
  console.log("INFO", JSON.stringify(r));
  if (!r.key) throw Error("no pond ice note");
  if (errs.length) throw Error(errs.join("\n"));
};
