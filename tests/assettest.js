// node tests/run.js tests/assettest.js /tmp/out : 부팅하고 캠퍼스를 조금 돌아다니는 동안 404로 빠진 파일(텍스처, 모델, 자료)이 없는지
const assert = require("node:assert/strict");
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1100, height: 720 } });
  const missing = new Set();
  page.on("response", r => { if (r.status() >= 400 && r.url().startsWith(base)) missing.add(r.status() + " " + r.url().slice(base.length)); });
  page.on("requestfailed", r => { if (r.url().startsWith(base)) missing.add("failed " + r.url().slice(base.length)); });
  await page.goto(base + "index.html?gfx=low&server=off");
  await page.waitForFunction(() => window.__g && window.__g.player && window.__g.vehicles, null, { timeout: 120000 });
  // 건물 몇 곳을 들러 가까이 갈 때 받는 모델과 텍스처도 불러 보게 한다
  await page.evaluate(async () => {
    const K = window.__g, P = K.player, wait = ms => new Promise(f => setTimeout(f, ms));
    K.closeCard?.();
    const pts = (window.SCHOOL.landmarks || []).map(l => l.at || l.pos || l).filter(p => Array.isArray(p) && p.length >= 2).slice(0, 6);
    for (const [x, z] of pts) { P.pos.set(x + 8, K.walkHeightAt(x + 8, z + 8), z + 8); await wait(1500); }
  });
  await page.waitForTimeout(3000);
  const list = [...missing];
  console.log("missing", JSON.stringify(list));
  assert.equal(list.length, 0, "missing files: " + list.slice(0, 8).join(", "));
};
