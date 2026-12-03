/* ut-gta.js: KAIST RPG의 차량, 주먹 다툼, 수배 모듈(vehicles, combat, wanted, fleet-*, shuttle-job)을 교통대 지도에서 돌리기 위한 연결부.
   시립대 RPG(uos-gta.js)에서 가져왔다. KAIST 판은 지면 메시와 도로 측량 자료로 K.roadAt, K.walkHeightAt 를 만들고, 여기서는 campus.json 길 선과 고도 격자로 같은 꼴을 흉내 낸다.
   - K.walkHeightAt(x,z): 지형 높이
   - K.roadAt(x,z): {type(highway), surfaceY, bridge, waterCrossing} 또는 null. 길 중심선에서 폭의 절반 안이면 그 길
   - 물(K.waterAt 등)은 아직 없음
   - K.net: 멀티플레이 서버가 없으므로 혼자 하기용 빈 함수
   - K.createShuttleRoute: 정문에서 출발해 캠퍼스와 대학로를 한 바퀴 도는 셔틀 노선과 정류장(ut-traffic.js 의 shuttle 고리)
   이 파일은 world.js 다음, player.js 앞에 둔다(onBuilt 순서). */
(function () {
  "use strict";
  const K = window.KRPG;
  const WIDTH = { motorway: 14, trunk: 12, primary: 11, secondary: 9, tertiary: 8, residential: 6.5, unclassified: 6, service: 5, living_street: 5, pedestrian: 5, footway: 2.4, path: 1.8, cycleway: 2.2, steps: 2.2, track: 3 };
  const DRIVE = new Set(["motorway", "trunk", "primary", "secondary", "tertiary", "residential", "unclassified", "service", "living_street"]);

  // KAIST 판 차량, 전투 모듈이 부르는 멀티플레이 함수. 이 저장소에는 서버가 없어 혼자 하기처럼 동작한다.
  if (!K.net) {
    const noop = () => {};
    K.net = { online: false, isHost: false, id: null, peers: new Map(), status: () => "off", connect: noop, disconnect: noop, emote: noop,
      swing: noop, hurt: noop, respawn: noop, punchPeer: noop, hurtPeer: noop, hurtCar: noop, pushCar: noop,
      claimVehicle: (key, done) => done && done(true), releaseVehicle: noop };
  }

  K.onBuilt(function () {
    const D = K.D;
    K.walkHeightAt = (x, z) => K.hAt(x, z);
    K.waterAt = () => null; K.waterIslandAt = () => null; K.accessibleWaterIslands = new Set(); K.waterBodies = [];
    for (const B of K.buildings) { B.holes = B.holes || []; B.floors = B.floors || B.b.fl; }

    // 길 선분 격자(20m 칸)
    const CELL = 20, grid = new Map(), key = (i, j) => i * 100003 + j;
    for (const r of D.r) {
      const w = WIDTH[r.t]; if (!w || r.tu) continue;
      const half = w / 2 + (DRIVE.has(r.t) ? .6 : .2), rank = DRIVE.has(r.t) ? 2 : r.t === "pedestrian" ? 1 : 0;
      for (let i = 1; i < r.p.length; i++) {
        const a = r.p[i - 1], b = r.p[i], seg = { a, b, half, type: r.t, rank };
        const x0 = Math.floor((Math.min(a[0], b[0]) - half) / CELL), x1 = Math.floor((Math.max(a[0], b[0]) + half) / CELL);
        const z0 = Math.floor((Math.min(a[1], b[1]) - half) / CELL), z1 = Math.floor((Math.max(a[1], b[1]) + half) / CELL);
        for (let gx = x0; gx <= x1; gx++) for (let gz = z0; gz <= z1; gz++) { const k = key(gx, gz); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(seg); }
      }
    }
    K.roadAt = (x, z) => {
      const list = grid.get(key(Math.floor(x / CELL), Math.floor(z / CELL))); if (!list) return null;
      let best = null, bestRank = -1, bestD = Infinity;
      for (const s of list) {
        const dx = s.b[0] - s.a[0], dz = s.b[1] - s.a[1], l2 = dx * dx + dz * dz || 1;
        const t = Math.max(0, Math.min(1, ((x - s.a[0]) * dx + (z - s.a[1]) * dz) / l2));
        const d = Math.hypot(s.a[0] + dx * t - x, s.a[1] + dz * t - z);
        if (d > s.half) continue;
        if (s.rank > bestRank || (s.rank === bestRank && d < bestD)) { best = s; bestRank = s.rank; bestD = d; }
      }
      return best ? { type: best.type, surfaceY: K.hAt(x, z), bridge: false, waterCrossing: false } : null;
    };
  });

  /* 교통대 셔틀: ut-traffic.js 의 shuttle 고리. 정류장은 건물 이름(없으면 좌표)으로 찾고, 정문이 첫 정류장(알바 시작 자리) */
  const STOPS = [
    ["gate", "정문", "Main Gate", null, [-31, 425], 3.5],
    ["hall", "종합강의관", "General Lecture Hall", "종합강의관", null, 3.5],
    ["civil", "건설환경관", "Civil and Environmental Engineering Hall", "건설환경관", null, 3.5],
    ["loop", "회차지", "Bus Turnaround", null, [-110, -231], 3.5],
    ["dorm", "중원생활관", "Jungwon Dormitory", "중원생활관", null, 3.5],
    ["gukwon", "국원생활관", "Gukwon Dormitory", "국원생활관", null, 3.5]
  ];
  K.createShuttleRoute = (roads, makeRoute) => {
    const CT = window.CampusTraffic, route = makeRoute("olev", roads, CT.shuttle || CT.east);
    let stops = STOPS.map(([id, name, en, b, c, setback]) => {
      const B = b && K.buildings.find(B => B.b.n === b), [x, z] = B ? B.c : c;
      const s = route.nearest(x, z), lane = route.at(s), before = route.at(s - 2), after = route.at(s + 2);
      const dx = after.x - before.x, dz = after.z - before.z, length = Math.hypot(dx, dz) || 1;
      return { id, name, en, s, x: lane.x - setback * dz / length, z: lane.z + setback * dx / length };
    }).sort((a, b) => a.s - b.s);
    // 가까이 붙은 정류장은 하나만(셔틀이 너무 자주 서지 않게), 정문을 맨 앞으로 돌린다(순서는 그대로 고리)
    stops = stops.filter((st, i) => i === 0 || st.s - stops[i - 1].s > 60);
    const g = Math.max(0, stops.findIndex(st => st.id === "gate"));
    route.stops = stops.slice(g).concat(stops.slice(0, g));
    return route;
  };
})();
