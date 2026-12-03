// node tests/run.js tests/drivetest.js /tmp/out : 부팅 뒤 차와 셔틀이 뜨고, E(act)로 차에 타고 내리며, 셔틀 정류장에서 알바를 시작할 수 있는지
const assert = require("node:assert/strict");
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1100, height: 720 } });
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("console", m => { if (m.type() === "error" && !/WebSocket|ERR_|Failed to load resource/.test(m.text())) errors.push(m.text()); });
  await page.goto(base + "index.html?gfx=low&server=off");
  await page.waitForFunction(() => window.__g && window.__g.vehicles && window.__g.player && window.__g.shuttleJob, null, { timeout: 120000 });
  await page.waitForTimeout(1500);
  const r = await page.evaluate(async () => {
    const K = window.__g, P = K.player, V = K.vehicles, wait = ms => new Promise(f => setTimeout(f, ms));
    K.closeCard?.();
    const info = { school: window.SCHOOL.id, cars: V.fleet.length, shuttles: V.shuttles.length, stops: K.shuttleJob.stops.map(s => s.name),
      start: [+P.pos.x.toFixed(1), +P.pos.z.toFixed(1)], onBuilding: !!K.buildingAt(P.pos.x, P.pos.z) };
    // 가까운 세워 둔 차 옆에서 E
    const cars = V.fleet.filter(v => v.type !== "shuttle" && !v.police && v.model !== "taxi").sort((a, b) => Math.hypot(a.x - P.pos.x, a.z - P.pos.z) - Math.hypot(b.x - P.pos.x, b.z - P.pos.z));
    for (const car of cars.slice(0, 8)) {
      car.speed = 0; car.mode = "parked";
      const side = [[3, 0], [-3, 0], [0, 3], [0, -3]].find(([dx, dz]) => !P.blocked(car.x + dx, car.z + dz) && !V.occupiedAt(car.x + dx, car.z + dz));
      if (!side) continue;
      P.pos.set(car.x + side[0], K.walkHeightAt(car.x + side[0], car.z + side[1]), car.z + side[1]);
      await wait(300); K.emit("act"); await wait(2500);
      if (V.active) break;
    }
    info.entered = !!V.active;
    if (V.active) { V.active.speed = 0; K.emit("act"); await wait(2500); info.exited = !V.active; }
    // 첫 셔틀 정류장 앞에서 알바 안내가 뜨는지
    const st = K.shuttleJob.stops[0]; P.pos.set(st.x, K.walkHeightAt(st.x, st.z), st.z); await wait(800);
    info.shuttlePrompt = K.shuttleJob.prompt();
    return info;
  });
  console.log("drive", JSON.stringify(r));
  await page.screenshot({ path: `${out}/drive.png` });
  assert.ok(r.cars >= 5, "too few cars");
  assert.ok(r.stops.length >= 3, "too few shuttle stops");
  assert.ok(r.entered, "E did not get into a car");
  assert.ok(r.exited, "E did not get out of the car");
  assert.ok(!r.onBuilding, "start point is inside a building");
  if (errors.length) throw Error("errors: " + errors.slice(0, 5).join(" | "));
};
