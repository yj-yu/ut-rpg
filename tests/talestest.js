// node tests/run.js tests/talestest.js /tmp/out : 학교 이야기 길(content/tales.json, campus-tales.js)이 읽히고, 길을 시작하면 장소에 도착 처리, 명물을 주우면 도감이 느는지
const assert = require("node:assert/strict");
module.exports = async ({ browser, base }) => {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.goto(base + "index.html?gfx=low&server=off");
  await page.waitForFunction(() => window.__g && window.__g.buildings && window.__g.player, null, { timeout: 120000 });
  const has = await page.evaluate(() => fetch("content/tales.json").then(r => r.ok));
  if (!has) { console.log("tales: no content/tales.json, skip"); return; }
  await page.waitForFunction(() => window.__g.tales && window.__g.tales.data, null, { timeout: 60000 });
  const r = await page.evaluate(async () => {
    const K = window.__g, T = K.tales, pl = T.places();
    const raf = n => new Promise(f => { let k = 0; const s = () => (++k >= n ? f() : requestAnimationFrame(s)); requestAnimationFrame(s); });
    K.closeCard && K.closeCard();
    const t = pl.trails[0]; T.start(t.id); K.closeCard();
    // 첫 장소로 옮겨 도착
    const tr = T.data.trails.find(x => x.id === t.id);
    const before = T.state.step[t.id] || 0;
    const p = K.tales.places(); // 자리 확인용
    const first = (() => { for (const s of tr.steps) { return s; } })();
    // 내부 좌표: 빛기둥 위치를 쓴다
    await raf(5);
    const beam = K.scene.children.find(o => o.geometry && o.geometry.type === "CylinderGeometry" && o.visible && o.material && o.material.color && o.material.color.getHex() === 0xb48cff);
    if (beam) { K.player.pos.x = beam.position.x; K.player.pos.z = beam.position.z; }
    for (let i = 0; i < 30 && (T.state.step[t.id] || 0) === before; i++) { const c = document.getElementById("card"); if (!/\(1\//.test(c.innerText)) K.closeCard(); await raf(2); }
    const arrived = (T.state.step[t.id] || 0) > before;
    K.closeCard();
    const f = p.finds[0]; let found = 0;
    if (f) { K.player.pos.x = f.c[0]; K.player.pos.z = f.c[1]; await raf(30); found = Object.keys(T.state.found).length; K.closeCard(); }
    let met = -1;
    if (p.folks && p.folks.length) { const k = p.folks[0]; K.player.pos.x = k.c[0] + 1; K.player.pos.z = k.c[1]; for (let i = 0; i < 30 && !Object.keys(T.state.met || {}).length; i++) { const c = document.getElementById("card"); if (!c.hidden) { if (!(window.__g.tales.data.folks || []).some(f => c.innerText.includes(f.n))) K.closeCard(); } await raf(2); } met = Object.keys(T.state.met || {}).length; K.closeCard(); }
    // 뒷얘기: 이어진 길을 다 걸은 뒤 다시 가면 heard
    let heard = -1;
    const fk = (T.data.folks || []).find(f => f.trail && T.state.met[f.id]);
    if (fk) {
      const at = p.folks.find(x => x.id === fk.id); T.state.done[fk.trail] = 1;
      K.player.pos.x = at.c[0] + 40; await raf(12); K.player.pos.x = at.c[0] + 1; K.player.pos.z = at.c[1];
      for (let i = 0; i < 30 && !(T.state.heard || {})[fk.id]; i++) { const c = document.getElementById("card"); if (!c.hidden && !c.innerText.includes(fk.n)) K.closeCard(); await raf(2); }
      heard = (T.state.heard || {})[fk.id] ? 1 : 0; K.closeCard();
    }
    T.open(); const hb = document.getElementById("tl-hint"); if (hb) hb.click(); const hint = hb ? hb.textContent : "";
    const card = document.getElementById("card").innerText; K.closeCard();
    return { heard, hint, met, folks: (p.folks || []).length, trails: pl.trails, finds: p.finds.length, beam: !!beam, arrived, found, card: card.slice(0, 80), fun: !!(K.fun && K.fun.items.some(i => i.id === "tales")) };
  });
  console.log("tales", JSON.stringify(r));
  assert.ok(r.trails.length >= 2, "too few trails");
  assert.ok(r.trails.every(t => t.n >= 3), "a trail resolved fewer than 3 places");
  assert.ok(r.finds >= 6, "too few finds placed");
  assert.ok(r.beam, "no beam for the active trail");
  assert.ok(r.arrived, "walking to the beam did not advance the trail");
  assert.ok(r.found >= 1, "picking a find did not count");
  assert.ok(r.met !== 0, "walking up to a story folk did not start a talk");
  assert.ok(r.heard !== 0, "a folk did not tell the after-story once the linked trail was done");
  assert.ok(!r.hint || /m/.test(r.hint), "nearest-find hint gave no distance");
  assert.ok(r.fun, "no tales item in the fun menu");
  if (errors.length) throw Error(errors.join(" | "));
};
