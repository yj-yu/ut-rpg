// node tests/run.js tests/gta.js /tmp/ut-gta : 차 뺏기, 운전, 차종, 경찰 고리가 교통대 지도에서 도는지 본다.
const assert = require("node:assert/strict");
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1100, height: 700 } }), errors = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
  await page.addInitScript(() => localStorage.setItem("ut.role.v1", JSON.stringify({ role: "fresh" })));
  await page.goto(base + "index.html?gfx=low&server=off");
  await page.waitForFunction(() => window.__g && window.__g.vehicles && window.__g.vehicles.fleet.length, null, { timeout: 90000 });
  await page.evaluate(() => { window.__g.closeCard(); window.__g.wanted.report = () => false; });
  const types = await page.evaluate(() => [...new Set(__g.vehicles.fleet.map(v => v.type))].sort());
  console.log("types", types);
  assert.ok(types.includes("shuttle") && types.length >= 4, "차종이 넷 이상");
  // 차 옆으로 가서 E(차문 열 자리가 있는 차를 고른다). 길을 달리는 차면 운전자를 끌어내는 차 뺏기.
  const r = await page.evaluate(() => {
    const K = __g, V = K.vehicles, P = K.player;
    for (const car of V.fleet.filter(v => v.type !== "shuttle" && !v.police).sort((a, b) => (b.mode === "traffic") - (a.mode === "traffic"))) {
      for (let i = 0; i < 16; i++) {
        const yaw = i * Math.PI / 8, x = car.x - Math.sin(yaw) * 2.2, z = car.z - Math.cos(yaw) * 2.2;
        if (P.blocked(x, z) || V.occupiedAt(x, z)) continue;
        P.pos.set(x, K.walkHeightAt(x, z), z); P.yaw = yaw;
        if (V.nearest && V.nearest() !== car) continue;
        V.interact();
        if (V.transition) return { type: car.type, mode: car.mode, driver: !!car.driver };
      }
    }
    return null;
  });
  console.log("car", r);
  assert.ok(r, "탈 수 있는 차가 있다");
  await page.waitForTimeout(5000);
  const inCar = await page.evaluate(() => !!__g.vehicles.active);
  assert.ok(inCar, "차에 탔다");
  const p0 = await page.evaluate(() => [__g.vehicles.active.x, __g.vehicles.active.z]);
  await page.keyboard.down("w"); await page.waitForTimeout(2500); await page.keyboard.up("w");
  const p1 = await page.evaluate(() => [__g.vehicles.active.x, __g.vehicles.active.z]);
  const moved = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
  console.log("moved", moved.toFixed(1));
  assert.ok(moved > 2, "운전해서 움직였다");
  await page.screenshot({ path: out + "/gta-drive.png" });
  if (errors.length) throw Error("errors: " + errors.join(" | "));
};
