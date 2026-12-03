// 유성우(campus-sky.js): ?shower=gem 이면 쌍둥이자리 유성우로 맑은 밤 별똥별이 잦아지고(4~12초), 알림이 뜬다. 셰이더 오류 없어야 한다.
// node tests/run.js tests/showertest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 600 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  page.on("console", m => { if (m.type() === "error" && /shader|program|WebGL/i.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await page.goto(base + "index.html?server=off&weather=off&shower=gem", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && window.KRPG && KRPG.meteors && KRPG.stars, null, { timeout: 90000 });
  await page.evaluate(() => { __g.closeCard && __g.closeCard(); KRPG.clock.setTime(23, 0); });
  await page.waitForFunction(() => KRPG.skyDome.material.uniforms.uNight.value > .7, null, { timeout: 60000 });
  const n0 = await page.evaluate(() => { KRPG.meteors.wait = 0; return KRPG.meteors.n; });
  await page.waitForFunction(n => KRPG.meteors.n >= n + 2, n0, { timeout: 120000 }).catch(() => {});
  const r = await page.evaluate(() => ({ n: KRPG.meteors.n, shower: KRPG.meteors.shower, wait: KRPG.meteors.wait, toast: document.body.innerText.includes("유성우") || document.body.innerText.includes("meteor shower") }));
  console.log("INFO", JSON.stringify(r));
  if (r.shower !== "gem" || r.n < n0 + 2) throw Error("no shower meteors");
  if (!(r.wait <= 12)) throw Error("shower wait too long");
  if (errs.length) throw Error(errs.join("\n"));
};
