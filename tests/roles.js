// 역할 스모크: 처음 들어오면 도움말 뒤 역할 카드가 뜨고, 명소에 다가가면 발견되고, 이야기 길이 넘어가는지
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  await page.goto(base + "index.html?gfx=low", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.role, null, { timeout: 90000 });
  await page.waitForTimeout(1500);
  await page.evaluate(() => window.__g.closeCard());
  await page.waitForTimeout(1500);
  const picker = await page.evaluate(() => document.querySelectorAll(".rolebtn").length);
  console.log("picker buttons", picker); await page.screenshot({ path: out + "/roles-picker.png" });
  if (picker !== 4) throw Error("role picker did not open");
  const spots = await page.evaluate(() => Object.fromEntries(Object.entries(window.__g.spots).map(([k, s]) => [k, s.c.map(v => Math.round(v))])));
  console.log("spots", JSON.stringify(spots));
  await page.evaluate(() => { const K = window.__g; K.role.setRole("fresh"); const s = K.spots.gate; K.player.pos.x = s.c[0] + 3; K.player.pos.z = s.c[1]; });
  await page.waitForTimeout(2500);
  const st = await page.evaluate(() => ({ step: window.__g.role.state.step, spots: window.__g.role.state.spots, q: document.getElementById("rolequest").innerText }));
  console.log(JSON.stringify(st)); await page.screenshot({ path: out + "/roles-gate.png" });
  if (st.step !== 1 || !st.spots.gate) throw Error("gate step not reached");
  if (errs.length) throw Error(errs.join(" | "));
};
