// 다가오는 유성우 알림: 날짜를 12월 6일로 두면 KRPG.meteors.next가 쌍둥이자리(8일 뒤)이고 알림이 뜬다.
// node tests/run.js tests/showernexttest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 900, height: 560 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  await page.addInitScript(() => { const R = Date, fake = new R(2026, 11, 6, 20).getTime(), off = fake - R.now();
    class D extends R { constructor(...a) { if (a.length) super(...a); else super(R.now() + off); } static now() { return R.now() + off; } } window.Date = D; try { localStorage.clear(); } catch (e) {} });
  await page.goto(base + "index.html?server=off&weather=off", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && window.KRPG && KRPG.meteors, null, { timeout: 90000 });
  const toasts = []; await page.exposeFunction("__t", t => toasts.push(t));
  await page.evaluate(() => { const o = KRPG.toast; KRPG.toast = (m, ...r) => { window.__t(String(m)); return o && o(m, ...r); }; });
  await page.waitForTimeout(11000);
  const n = await page.evaluate(() => KRPG.meteors.next);
  console.log("INFO", JSON.stringify(n), toasts.filter(t => /유성우|meteor/.test(t)));
  if (!n || n.en !== "Geminid" || n.inDays !== 8) throw Error("next shower wrong");
  if (!toasts.some(t => /유성우|meteor/.test(t))) throw Error("no toast");
  if (errs.length) throw Error(errs.join("\n"));
};
