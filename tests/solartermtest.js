// 24절기(campus-solarterm.js): 브라우저 날짜를 2026-12-22(동지)로 바꾸면 KRPG.solarTerm.today가 동지이고 시계 아래에 표시된다.
// node tests/run.js tests/solartermtest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 600 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  await page.addInitScript(() => { const t = Date.UTC(2026, 11, 22, 3), R = Date; window.Date = class extends R { constructor(...a) { super(...(a.length ? a : [t + (R.now() - t0)])); } static now() { return t + (R.now() - t0); } }; const t0 = R.now(); window.Date.UTC = R.UTC; window.Date.parse = R.parse; });
  await page.goto(base + "index.html?server=off", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && window.KRPG && KRPG.solarTerm, null, { timeout: 90000 });
  await page.waitForFunction(() => document.getElementById("gk-term"), null, { timeout: 20000 }).catch(() => {});
  const r = await page.evaluate(() => ({ t: KRPG.solarTerm.today?.ko, next: KRPG.solarTerm.next?.ko, tag: document.getElementById("gk-term")?.textContent }));
  console.log("INFO", JSON.stringify(r));
  if (r.t !== "동지" || !/동지|Winter Solstice/.test(r.tag || "")) throw Error("solar term wrong");
  if (errs.length) throw Error(errs.join("\n"));
};
