// 캐릭터 굽기(campus-avatarbake.js) 검사: 내 캐릭터가 한 메시로 구워지고, 옷 색을 바꾸면 다시 구워지는지. node tests/run.js tests/avatarbaketest.js /tmp/out
module.exports = async ({ browser, base }) => {
  const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
  const errs = []; page.on("pageerror", e => errs.push(e.message));
  await page.goto(base + "index.html?gfx=low", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g?.avatar?.status === "ready", null, { timeout: 120000 });
  await page.waitForTimeout(1500);
  const top = () => page.evaluate(() => { let b = null; window.__g.avatar.model.traverse(o => { if (o.name === "avatar-baked") b = o; }); if (!b) return null; const c = b.geometry.attributes.color.array; let r = 0; for (let i = 0; i < c.length; i += 3) if (c[i] > .5 && c[i + 1] < .05 && c[i + 2] < .05) r++; return { red: r, uuid: b.geometry.uuid }; });
  const a = await top();
  await page.evaluate(() => { const p = window.__g.avatar.profile; p.colors = { ...p.colors, top: "#ff0000" }; return window.__g.avatar.apply(p); });
  await page.waitForTimeout(1200);
  const b = await top();
  console.log(JSON.stringify({ a, b, stats: await page.evaluate(() => window.__g.avatarBake.stats), errs }));
  if (!b || b.red <= (a?.red || 0) || errs.length) throw new Error("recolor not baked");
};
