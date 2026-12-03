// 상징물 테스트: 로딩 화면에 학교 이름과 상징물이 나오고, 세계에 상징물이 서 있는지.
module.exports = async ({ browser, base, out }) => {
  const p = await browser.newPage({ viewport: { width: 1100, height: 720 } });
  const errs = []; p.on("pageerror", e => errs.push(String(e)));
  await p.route(/campus\.json$/, async r => { await new Promise(s => setTimeout(s, 1500)); r.continue(); });
  await p.goto(base + "index.html?server=off");
  await p.waitForSelector(".ks-badge", { timeout: 15000 });
  await p.waitForTimeout(900);
  await p.screenshot({ path: out + "/mascot-loading.png" });
  await p.waitForFunction(() => window.__g && window.__g.mascots, null, { timeout: 90000 });
  const info = await p.evaluate(() => { const K = window.__g, m = K.mascots.list[0], P = K.player; P.pos.set(m.x + 4, P.pos.y, m.z + 4); return { n: K.mascots.total, kind: window.SCHOOL.mascot.kind }; });
  await p.waitForTimeout(1500);
  await p.screenshot({ path: out + "/mascot-world.png" });
  if (errs.length) throw Error(errs.join("\n"));
  if (!(info.n > 0)) throw Error("상징물이 없음");
  console.log("mascots", info);
};
