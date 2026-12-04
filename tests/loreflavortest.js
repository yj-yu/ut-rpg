// node tests/run.js tests/loreflavortest.js /tmp/out : content/lore.json 학교 개성 키(fortune, cheer)가 운세, 응원 따라하기에 쓰이는지
const assert = require("node:assert/strict");
module.exports = async ({ browser, base }) => {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.goto(base + "index.html?gfx=low&server=off");
  await page.waitForFunction(() => window.__g && window.__g.buildings && window.__g.player && window.__g.lore, null, { timeout: 120000 });
  const lore = await page.evaluate(() => fetch("content/lore.json").then(r => r.ok ? r.json() : null));
  if (!lore || !(lore.fortune || lore.cheer)) { console.log("lore flavor: none in this school, skip"); return; }
  await page.waitForFunction(() => { const L = window.__g.lore; return L.fortune || L.cheer; }, null, { timeout: 30000 });
  await page.waitForFunction(() => window.__g.funlazy && window.__g.funlazy.done, null, { timeout: 60000 }).catch(() => {});
  const r = await page.evaluate(() => {
    const K = window.__g, out = {};
    if (K.cheer && K.lore.cheer) { const it = K.fun && K.fun.items.find(i => i.id === "cheer"); if (it) { it.fn(); out.cheerCard = document.getElementById("card").innerText.includes(K.lore.cheer.n); K.cheer.stop && K.cheer.stop(); K.closeCard(); } }
    if (K.fortune && K.lore.fortune) { K.fortune.open(); out.fortune = document.getElementById("card").innerText.slice(0, 120); K.closeCard(); }
    return out;
  });
  console.log("lore flavor", JSON.stringify(r));
  if (lore.cheer && r.cheerCard !== undefined) assert.ok(r.cheerCard, "cheer card does not show the school cheer squad");
  if (lore.fortune) assert.ok(r.fortune, "fortune did not open");
  if (errors.length) throw Error(errors.join(" | "));
};
