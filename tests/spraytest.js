// 물보라: 길이 젖으면 내 둘레를 달리는 차 뒤로 물보라(KRPG.spray.live)가 생기고, 마르면 멈춘다. 콘솔 오류 없어야 한다.
// 자동 테스트에선 날씨가 꺼져 있어 ?weather=on 으로 켠다. node tests/run.js tests/spraytest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 600 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  page.on("console", m => { if (m.type() === "error" && /shader|program|WebGL/i.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await page.goto(base + "index.html?server=off&weather=on", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && window.KRPG && KRPG.spray && KRPG.vehicles && KRPG.vehicles.fleet, null, { timeout: 90000 });
  // 달리는 차 옆으로 나를 옮겨 놓고 비를 내린다
  const moved = await page.evaluate(() => { const v = KRPG.vehicles.fleet.find(v => v.mesh && v.mesh.visible && !v.driver); if (!v) return false; KRPG.player.pos.set(v.x + 6, KRPG.player.pos.y, v.z + 6); KRPG.weather.kind = "rain"; KRPG.weather.wet = .95; KRPG.onFrame(() => { KRPG.weather.wet = .95; }); return true; });
  let max = 0;
  for (let i = 0; i < 16; i++) { await page.waitForTimeout(400); max = Math.max(max, await page.evaluate(() => KRPG.spray.live)); }
  await page.screenshot({ path: `${out}/spray.png` });
  console.log("INFO", JSON.stringify({ moved, max }));
  if (moved && !(max > 0)) throw Error("no road spray when wet");
  if (errs.length) throw Error(errs.join("\n"));
};
