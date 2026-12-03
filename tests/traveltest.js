// 캠퍼스 여권: 들어오면 도장과 XP가 여권(univ.passport.v1)에 남고, ?from=으로 오면 환영 XP, 🧭 창이 열리는지
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message)); page.on("console", m => { if (m.type() === "error" && !/games\.json|Failed to load resource/.test(m.text())) errs.push(m.text()); });
  await page.goto(base + "index.html?gfx=low&from=kaist", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.travel, null, { timeout: 90000 });
  await page.waitForTimeout(2000);
  const r = await page.evaluate(async () => {
    const K = window.__g; K.travel.sync(); const p = K.travel.passport(), id = window.SCHOOL.id;
    document.querySelectorAll("dialog[open]").forEach(d => d.close()); K.closeCard();
    K.travel.open(); await new Promise(r => setTimeout(r, 800));
    return { stamp: !!(p.stamps && p.stamps[id]), at: p.at, xpKey: id in (p.xp || {}), travelXP: K.rpg.state.xp, dialog: !!document.querySelector("dialog#travel[open]"), btn: !!document.getElementById("b-travel") };
  });
  console.log(JSON.stringify(r));
  await page.screenshot({ path: `${out}/travel.png` });
  if (!r.stamp || !r.xpKey || !r.dialog || !r.btn || r.travelXP < 30) throw Error("travel check failed " + JSON.stringify(r));
  if (errs.length) throw Error("errors: " + errs.join(" | "));
  await page.close();
};
