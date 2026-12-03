// node tests/run.js tests/loretest.js /tmp/out : 학교 대사(content/lore.json)가 읽히고, near 정규식마다 실제 건물이 있고, 영어가 다 있는지
const assert = require("node:assert/strict");
module.exports = async ({ browser, base }) => {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.goto(base + "index.html?gfx=low&server=off");
  await page.waitForFunction(() => window.__g && window.__g.loreLines && window.__g.buildings, null, { timeout: 120000 });
  const r = await page.evaluate(async () => {
    const j = await (await fetch("content/lore.json")).json();
    const names = window.__g.buildings.filter(B => B.b.in && B.b.n).map(B => B.b.n);
    const all = [...(j.talk || []), ...(j.near || [])], S = j.seasons || [];
    await new Promise(f => setTimeout(f, 2500));
    return { talk: (j.talk || []).length, near: (j.near || []).length,
      noEn: all.filter(o => !o.en).map(o => o.t), dot: all.filter(o => /·/.test(o.t + o.en)).map(o => o.t),
      deadRx: (j.near || []).filter(o => !names.some(n => new RegExp(o.rx).test(n))).map(o => o.rx),
      seasons: S.length, months: [...new Set(S.flatMap(s => s.months || []))].sort((a, b) => a - b),
      badSeason: S.filter(s => !s.id || !s.en || !Array.isArray(s.months) || s.months.some(m => !(m >= 1 && m <= 12)) || /\u00b7/.test(JSON.stringify(s))
        || (s.say && !s.sayEn) || (s.hint && !s.hintEn) || (s.rx ? !names.some(n => new RegExp(s.rx).test(n)) : !window.__g.buildings.some(B => B.b.in && B.b.k === s.kind))).map(s => s.id),
      lines: window.__g.loreLines(null) };
  });
  console.log("lore", JSON.stringify(r));
  assert.ok(r.talk >= 8, "too few talk lines");
  assert.deepEqual(r.noEn, [], "lines without English");
  assert.deepEqual(r.dot, [], "middle dot in lines");
  assert.deepEqual(r.deadRx, [], "near rx that matches no building");
  assert.ok(r.lines.length >= 1, "loreLines returned nothing");
  assert.deepEqual(r.badSeason, [], "season entries with missing English, bad months or no matching building");
  if (errors.length) throw Error(errors.join(" | "));
};
