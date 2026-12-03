// 해 뜨고 지는 시각: 실제 날짜와 캠퍼스 위도로 셈한 K.clock.sun이 철에 맞고(12월이면 7시 반 넘어 뜨고 17시 반 전에 진다),
// 해 진 뒤 한 시간이면 낮이 아니며 햇빛이 한낮보다 훨씬 약하다. 콘솔 오류 없어야 한다.
// node tests/run.js tests/suntimestest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 600 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  await page.goto(base + "index.html?server=off", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && window.KRPG && KRPG.clock && KRPG.clock.sun, null, { timeout: 90000 });
  const s = await page.evaluate(() => KRPG.clock.sun), mo = new Date().getMonth() + 1;
  const at = async hh => { await page.evaluate(h => KRPG.clock.setTime(Math.floor(h), Math.round((h % 1) * 60)), hh); await page.waitForTimeout(1500); return page.evaluate(() => ({ day: KRPG.clock.isDay, sun: +KRPG.sun.intensity.toFixed(2), night: KRPG.clock.night })); };
  const noon = await at(12.5), after = await at(s.set + 1.2);
  await page.screenshot({ path: `${out}/after-sunset.png` });
  console.log("INFO", JSON.stringify({ rise: s.rise.toFixed(2), set: s.set.toFixed(2), noon, after }));
  if (mo === 12 || mo === 1) { if (!(s.rise > 7.3 && s.set < 17.6)) throw Error("winter sun times wrong"); }
  if (mo === 6 || mo === 7) { if (!(s.rise < 5.6 && s.set > 19.4)) throw Error("summer sun times wrong"); }
  if (!noon.day || after.day || !(after.sun < noon.sun * .4) || !after.night) throw Error("day/night wrong");
  if (errs.length) throw Error(errs.join("\n"));
};
