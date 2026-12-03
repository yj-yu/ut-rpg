// node tests/run.js tests/gtatest.js /tmp/out : KAIST에서 옮긴 차, 주먹, 수배가 이 학교 지도에서 도는지
const assert = require("node:assert/strict");
module.exports = async ({ browser, base }) => {
  const page = await browser.newPage({ viewport: { width: 1100, height: 720 } });
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
  await page.goto(base + "?gfx=low");
  await page.waitForFunction(() => window.__g && window.__g.vehicles && window.__g.player, null, { timeout: 120000 });
  const info = await page.evaluate(() => {
    const K = window.__g, hooks = K.frameHooks.splice(0);
    let now = performance.now();
    window.stepGame = n => { for (let i = 0; i < n; i++) { now += 1000 / 30; for (const h of hooks) h(1 / 30, now, 1 / 30); } K.renderer.render(K.scene, K.camera); };
    const R = K.schoolRoutes;
    return { cars: K.vehicles.fleet.length, shuttles: K.vehicles.shuttles.length, stops: K.vehicles.stops.map(s => s.name),
      routes: Object.fromEntries(Object.entries(R).map(([k, v]) => [k, v && v.length])) };
  });
  console.log("fleet", JSON.stringify(info));
  assert.ok(info.cars >= 5, "too few cars");
  // 가까운 차로 가서 타기
  const before = await page.evaluate(() => {
    const K = window.__g, P = K.player, V = K.vehicles;
    stepGame(30);
    const cars = V.fleet.filter(v => v.type !== "shuttle" && !v.police).sort((a, b) => Math.hypot(a.x - P.pos.x, a.z - P.pos.z) - Math.hypot(b.x - P.pos.x, b.z - P.pos.z));
    let car;
    for (car of cars.slice(0, 8)) {
      car.speed = 0; car.mode = "parked";
      const side = [[3, 0], [-3, 0], [0, 3], [0, -3]].find(([dx, dz]) => !P.blocked(car.x + dx, car.z + dz) && !V.occupiedAt(car.x + dx, car.z + dz));
      if (!side) continue;
      P.pos.set(car.x + side[0], K.walkHeightAt(car.x + side[0], car.z + side[1]), car.z + side[1]);
      stepGame(2); V.interact(); stepGame(240);
      if (V.active) break;
    }
    return { active: !!V.active, model: car.modelId, x: car.x, z: car.z };
  });
  console.log("enter", JSON.stringify(before));
  assert.ok(before.active, "could not get in a car");
  await page.evaluate(() => { const K = window.__g, P = K.player, V = K.vehicles, v = V.active, R = K.schoolRoutes.north;
    // 곧은 길 위에 차를 놓고 길 방향을 보게 한다
    // 앞이 30m 넘게 트인 곧은 길 조각을 고른다
    let a = R[0], b = R[1];
    for (const r of Object.values(K.schoolRoutes)) for (let i = 1; r && i < r.length; i++) {
      const p = r[i - 1], q = r[i], L = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (L < 35) continue;
      let ok = true;
      for (let s = 0; s <= 30 && ok; s += 2) { const x = p[0] + (q[0] - p[0]) * s / L, z = p[1] + (q[1] - p[1]) * s / L;
        ok = !P.blocked(x, z) && Math.abs(K.walkHeightAt(x, z) - K.walkHeightAt(p[0], p[1])) < s * .12 + .3 && !V.occupiedAt(x, z, 3, v); }
      if (ok) { a = p; b = q; break; }
    }
    v.x = a[0]; v.z = a[1]; v.yaw = Math.atan2(b[0] - a[0], b[1] - a[1]);
    v.mesh.position.set(v.x, K.walkHeightAt(v.x, v.z) + .035, v.z); v.mesh.rotation.y = v.yaw; });
  const start = await page.evaluate(() => { const v = window.__g.vehicles.active; return { x: v.x, z: v.z, tr: window.__g.vehicles.transition?.phase || null }; });
  console.log("dbg", await page.evaluate(() => { const K = window.__g, v = K.vehicles.active; const c = document.getElementById("card");
    for (let i = 0; i < 30; i++) K.vehicles.drive(1 / 30, 0, 1, false);
    return JSON.stringify({ card: c.hidden, dlg: !!document.querySelector("dialog[open]"), speed: v.speed, x: v.x, mode: v.mode, hp: v.hp, impact: !!v.impact, blocked: K.player.blocked(v.x, v.z) }); }));
  await page.keyboard.down("w");
  for (let i = 0; i < 6; i++) await page.evaluate(() => stepGame(15));
  await page.keyboard.up("w");
  const after = await page.evaluate(() => { const v = window.__g.vehicles.active; return { x: v.x, z: v.z, kmh: v.speed * 3.6 }; });
  console.log("drive", JSON.stringify(start), JSON.stringify(after)); before.x = start.x; before.z = start.z;
  const moved = Math.hypot(after.x - before.x, after.z - before.z);
  console.log("drove", moved.toFixed(1), "m");
  assert.ok(moved > 1, "car did not move");
  const star = await page.evaluate(() => { const K = window.__g; K.wanted.report?.("test", 2); stepGame(5); return K.wanted.level; });
  console.log("wanted", star, "draw calls", await page.evaluate(() => window.__g.renderer.info.render.calls));
  await page.screenshot({ path: require("path").join(process.argv[3] || "/tmp", "gta.png") });
  assert.deepEqual(errors, []);
};
