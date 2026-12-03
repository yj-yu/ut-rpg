// 달 길(campus-sky.js): 실제 위상을 따라 달이 뜨고 진다. 보름이면 자정에 남쪽 높이, 정오엔 지평선 아래. 상현은 저녁에 남쪽.
// 달이 진 밤은 KRPG.moon.light가 0이라 어둡다. 셰이더 오류 없어야 한다. node tests/run.js tests/moontest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 900, height: 600 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  page.on("console", m => { if (m.type() === "error" && /shader|program|WebGL/i.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await page.goto(base + "index.html?server=off", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && window.KRPG && KRPG.moon && KRPG.moon.dir, null, { timeout: 90000 });
  async function at(phase, hour) {
    return page.evaluate(([ph, h]) => new Promise(res => {
      Object.defineProperty(KRPG.clock, "hour", { configurable: true, get: () => h });
      const m = KRPG.moon; m.phase = ph; m.illum = (1 - Math.cos(2 * Math.PI * ph)) / 2;
      setTimeout(() => res({ y: +m.dir.y.toFixed(2), x: +m.dir.x.toFixed(2), z: +m.dir.z.toFixed(2), light: +m.light.toFixed(2), vis: +KRPG.skyDome.material.uniforms.uMoonVis.value.toFixed(2) }), 600);
    }), [phase, hour]);
  }
  // 위상이 setInterval로 덮이지 않게 짧게 재고, 각 경우를 적는다
  const full0 = await at(.5, 0.5), full12 = await at(.5, 12.5), first18 = await at(.25, 18.5), new0 = await at(0.02, 0.5);
  console.log("INFO", JSON.stringify({ full0, full12, first18, new0 }));
  await page.screenshot({ path: `${out}/moon.png` });
  if (!(full0.y > .4 && full0.z > 0)) throw Error("full moon not high in south at midnight");
  if (!(full12.y < 0)) throw Error("full moon up at noon");
  if (!(first18.y > .3)) throw Error("first quarter not up in the evening");
  if (!(new0.light === 0)) throw Error("new moon night should be dark");
  if (errs.length) throw Error(errs.join("\n"));
};
