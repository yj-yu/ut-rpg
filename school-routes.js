// 학교 공용 길 연결부. KAIST의 차, 주먹, 수배, 셔틀 코드(vehicles.js 등)는 KAIST 지도에 맞춘
// 고리와 함수를 기대하므로, 여기서 학교마다 campus.json 길(D.r)로 같은 모양을 만들어 준다.
// 학교마다 다른 것은 데이터뿐이다.
//   campus-traffic.js (선택): window.CampusTraffic = { east:[[x,z],...], west, north, ... } 손으로 고른 차도 고리.
//                             없거나 빠진 고리는 campus.json 차길 그래프에서 자동으로 찾는다.
//   school.js SCHOOL.shuttle (선택): { loop:"east", stops:[[id, 한국어, English, 건물 이름, [x,z], 길에서 물러설 거리], ...], name:[한국어, English] }
//                             없으면 가장 긴 고리를 8칸으로 나눠 가까운 이름 있는 건물을 정류장으로 쓴다.
(() => {
  "use strict";
  const K = window.KRPG;
  // 차가 다니는 길 종류. vehicles.js의 makeRoute가 이 기준으로 길을 고른다.
  K.ROUTE_TYPES = /^(primary|secondary|tertiary)(_link)?$|^(unclassified|service|residential|living_street)$/;
  // 자동 고리 찾기는 캠퍼스 안쪽 길 위주(큰길은 빼고)
  const LOOP_TYPES = /^(unclassified|service|residential|tertiary|secondary|living_street)$/;
  const WIDTH = { motorway: 14, trunk: 12, primary: 11, secondary: 9, tertiary: 8, residential: 6.5, unclassified: 6, service: 5, living_street: 5, pedestrian: 5, footway: 2.4, path: 1.8, cycleway: 2.2, steps: 2.2, track: 3 };
  const DRIVE = new Set(["motorway", "trunk", "primary", "secondary", "tertiary", "residential", "unclassified", "service", "living_street"]);
  K.walkHeightAt = (x, z) => K.hAt(x, z);
  K.waterAt = K.waterAt || (() => null);
  K.waterIslandAt = K.waterIslandAt || (() => null);
  K.accessibleWaterIslands = K.accessibleWaterIslands || new Set();

  // 멀티플레이 모듈이 없을 때 KAIST 차량, 전투 코드가 부르는 함수들(혼자 하기)
  if (!K.net) { const noop = () => {}; K.net = { online: false, isHost: false, id: null, peers: new Map(),
    swing: noop, hurt: noop, respawn: noop, punchPeer: noop, hurtPeer: noop, hurtCar: noop, pushCar: noop,
    claimVehicle: (key, done) => done && done(true), releaseVehicle: noop }; }

  K.onBuilt(() => {
    // KAIST ui.js가 읽는 건물 구멍, 층수, 물 영역의 기본값
    K.waterBodies = K.waterBodies || [];
    // 바다 격자(campus.json "sea": 고도 격자와 같은 칸의 "0/1" 글자열)가 있으면 바다 높이를 돌려준다. 사람과 차는 바다에 못 들어간다
    const D = K.D;
    if (typeof D.sea === "string" && D.hm) {
      const SEA = D.sea, GN = D.hm.n, [BX0, BZ0, BX1, BZ1] = D.bounds;
      K.seaLevel = K.seaLevel ?? (0 - (K.BASE || 0));
      K.seaAt = (x, z) => {
        const u = Math.max(0, Math.min(GN - 1.001, (x - BX0) / (BX1 - BX0) * (GN - 1))), v = Math.max(0, Math.min(GN - 1.001, (z - BZ0) / (BZ1 - BZ0) * (GN - 1)));
        const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, k = j * GN + i, s = n => SEA.charCodeAt(n) === 49 ? 1 : 0;
        return s(k) * (1 - fu) * (1 - fv) + s(k + 1) * fu * (1 - fv) + s(k + GN) * (1 - fu) * fv + s(k + GN + 1) * fu * fv;
      };
      K.waterAt = (x, z) => K.seaAt(x, z) > .5 && K.hAt(x, z) < K.seaLevel + .4 ? K.seaLevel : null;
    }
    for (const B of K.buildings) { B.holes = B.holes || []; B.floors = B.floors || B.b.fl; }
    // 걷는 사람들(combat.js)이 붙을 건물: KAIST 건물 번호 대신 이 학교의 이름 있는 캠퍼스 건물에서 고른다.
    // 모든 접속자가 같은 사람을 보도록 이름순으로 정하고, 서로 60m 넘게 떨어진 곳만 쓴다.
    if (!window.CampusPeople) {
      const rank = { lecture: 0, library: 0, food: 0, club: 1, dorm: 1, admin: 2, lab: 2 };
      const cands = K.buildings.filter(B => B.b.in && B.b.n).sort((a, b) => (rank[a.b.k] ?? 3) - (rank[b.b.k] ?? 3) || (a.b.n < b.b.n ? -1 : a.b.n > b.b.n ? 1 : 0));
      const picked = [];
      // 첫 화면이 비어 보이지 않게 시작 자리에서 가까운 이름 있는 건물 셋을 먼저 넣는다.
      const st = window.SCHOOL.start;
      if (st) {
        const near = cands.map(B => [Math.hypot(B.c[0] - st[0], B.c[1] - st[1]), B]).filter(([d]) => d < 160).sort((a, b) => a[0] - b[0]);
        for (const [, B] of near) { if (picked.length >= 3) break; if (picked.some(o => Math.hypot(o.c[0] - B.c[0], o.c[1] - B.c[1]) < 40 || o.b.n === B.b.n)) continue; picked.push(B); }
      }
      for (const B of cands) { if (picked.length >= 24) break; if (picked.some(o => Math.hypot(o.c[0] - B.c[0], o.c[1] - B.c[1]) < 60)) continue; if (picked.some(o => o.b.n === B.b.n)) continue; picked.push(B); }
      window.CampusPeople = {
        anchors: picked.slice(0, 8).map((B, i) => [B.b.n, i % 2 ? 0 : 36, i % 2 ? 30 : 0]),
        foot: picked.map((B, i) => [B.b.n, i < 6 ? 3 : 2]),
        meet: picked.slice(0, 6).map(B => B.b.n)
      };
    }
  });
  K.onBuilt(() => {
    const roads = K.D.r || [];
    // 길 선분 격자(20m 칸). roadAt(x,z)는 그 자리의 길 종류. 차도가 인도보다, 같으면 가까운 길이 먼저
    const CELL = 20, grid = new Map(), key = (i, j) => i * 100003 + j;
    for (const r of roads) {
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

    // 차길 그래프: 여러 길이 만나는 꼭짓점과 길 끝을 마디로, 그 사이 길을 변으로
    const streets = roads.filter(r => LOOP_TYPES.test(r.t) && r.p.length > 1 &&
      !(r.p[0][0] === r.p[r.p.length - 1][0] && r.p[0][1] === r.p[r.p.length - 1][1]));
    const pk = p => p[0] + "," + p[1], count = new Map();
    for (const r of streets) for (const p of new Set(r.p.map(pk))) count.set(p, (count.get(p) || 0) + 1);
    const node = new Map(), adj = new Map();
    const edges = [];
    for (const r of streets) {
      let last = 0, len = 0;
      for (let k = 1; k < r.p.length; k++) {
        len += Math.hypot(r.p[k][0] - r.p[k - 1][0], r.p[k][1] - r.p[k - 1][1]);
        const end = k === r.p.length - 1;
        if (!end && count.get(pk(r.p[k])) < 2) continue;
        const a = r.p[last], b = r.p[k], ka = pk(a), kb = pk(b);
        // 같은 두 마디를 잇는 길이 둘이면 makeRoute가 헷갈리니 첫 것만
        if (ka !== kb && !edges.some(e => (e.ka === ka && e.kb === kb) || (e.ka === kb && e.kb === ka))) {
          node.set(ka, a); node.set(kb, b);
          const e = { ka, kb, len, id: edges.length };
          edges.push(e);
          for (const [u, v] of [[ka, kb], [kb, ka]]) { if (!adj.has(u)) adj.set(u, []); adj.get(u).push([v, e]); }
        }
        last = k; len = 0;
      }
    }
    // 신장 나무를 만들고 나무 밖 변 하나마다 고리 하나
    const parent = new Map(), pedge = new Map(), depth = new Map(), cycles = [];
    for (const root of adj.keys()) {
      if (depth.has(root)) continue;
      depth.set(root, 0); const q = [root];
      while (q.length) {
        const u = q.shift();
        for (const [v, e] of adj.get(u)) if (!depth.has(v)) { depth.set(v, depth.get(u) + 1); parent.set(v, u); pedge.set(v, e); q.push(v); }
      }
    }
    const treeEdges = new Set([...pedge.values()].map(e => e.id));
    for (const e of edges) {
      if (treeEdges.has(e.id)) continue;
      let u = e.ka, v = e.kb; const left = [u], right = [v]; let len = e.len;
      while (u !== v) {
        if (u === undefined || v === undefined) break;
        if (depth.get(u) >= depth.get(v)) { len += pedge.get(u).len; u = parent.get(u); left.push(u); }
        else { len += pedge.get(v).len; v = parent.get(v); right.push(v); }
      }
      if (u === undefined || u !== v) continue;
      const loop = left.concat(right.slice(0, -1).reverse(), [left[0]]);
      if (new Set(loop).size !== loop.length - 1 || loop.length < 4) continue;
      let cx = 0, cz = 0; for (const k of loop) { cx += node.get(k)[0]; cz += node.get(k)[1]; }
      cycles.push({ len, keys: loop, cx: cx / loop.length, cz: cz / loop.length });
    }
    // 고리가 실제로 이어지는지 makeRoute와 같은 방법으로 확인
    const on = (r, p) => r.p.some(q => q[0] === p[0] && q[1] === p[1]);
    const valid = c => c.keys.every((k, i) => i === 0 || streets.some(r => on(r, node.get(c.keys[i - 1])) && on(r, node.get(k))) &&
      (() => { const a = node.get(c.keys[i - 1]), b = node.get(k), r = streets.find(r => on(r, a) && on(r, b));
        return r.p.findIndex(q => q[0] === a[0] && q[1] === a[1]) !== r.p.findIndex(q => q[0] === b[0] && q[1] === b[1]); })());
    // 캠퍼스 안 고리를 먼저: 마디마다 80m 안에 캠퍼스 건물이 있는 비율(campus)로 점수를 매긴다. 밖의 큰길만 도는 고리는 뒤로
    const inB = K.buildings.filter(B => B.b.in);
    const nearCampus = ([x, z]) => inB.some(B => Math.abs(B.c[0] - x) < 80 && Math.abs(B.c[1] - z) < 80);
    for (const c of cycles) c.campus = c.keys.filter(k => nearCampus(node.get(k))).length / c.keys.length;
    let pool = cycles.filter(c => c.len > 250 && c.len < 3500).filter(valid);
    if (pool.length < 2) pool = cycles.filter(c => c.len > 60).filter(valid);
    if (pool.filter(c => c.campus >= .6).length >= 2) pool = pool.filter(c => c.campus >= .6);
    pool.sort((a, b) => b.len * b.campus * b.campus - a.len * a.campus * a.campus);
    // 가장 긴 고리는 셔틀, 나머지는 서로 멀리 떨어진 것부터
    const pick = [];
    for (const c of pool) {
      if (pick.length >= 8) break;
      if (pick.every(p => Math.hypot(p.cx - c.cx, p.cz - c.cz) > 120)) pick.push(c);
    }
    for (const c of pool) { if (pick.length >= 8) break; if (!pick.includes(c)) pick.push(c); }
    while (pick.length && pick.length < 8) pick.push(pick[pick.length % Math.max(1, pick.length)]);
    const pts = c => c ? c.keys.map(k => node.get(k)) : null;
    const names = ["olev", "east", "west", "north", "research", "clinic", "southwest", "forecourt"];
    const auto = {};
    names.forEach((n, i) => auto[n] = pts(pick[i]));
    // 학교 파일(campus-traffic.js)에 손으로 고른 고리가 있으면 그것을 먼저 쓴다
    const CT = window.CampusTraffic || {}, SH = window.SCHOOL.shuttle || {};
    const ok = l => Array.isArray(l) && l.length > 2;
    K.schoolRoutes = {};
    for (const n of names) K.schoolRoutes[n] = ok(CT[n]) ? CT[n] : null;
    const shuttleLoop = CT[SH.loop] || CT.shuttle || CT.olev || CT.east;
    K.schoolRoutes.olev = ok(shuttleLoop) ? shuttleLoop : auto.olev;
    const fill = [...names.slice(1).map(n => auto[n]), auto.olev].filter(Boolean);
    let fi = 0;
    for (const n of names) if (!K.schoolRoutes[n]) K.schoolRoutes[n] = fill[fi++ % Math.max(1, fill.length)] || K.schoolRoutes.olev;
    if (!K.schoolRoutes.olev) console.warn("school-routes: 차가 돌 고리를 찾지 못함");

    // 셔틀 정류장: SCHOOL.shuttle.stops(건물 이름이나 좌표)가 있으면 그것, 없으면 고리를 8칸으로 나눠 가까운 건물 이름
    const STOPS = SH.stops || window.SCHOOL.shuttleStops || CT.stops || null;
    K.createShuttleRoute = (rs, makeRoute) => {
      const route = makeRoute("olev", rs, K.schoolRoutes.olev);
      const side = (s, setback) => { const lane = route.at(s), before = route.at(s - 2), after = route.at(s + 2);
        const dx = after.x - before.x, dz = after.z - before.z, L = Math.hypot(dx, dz) || 1;
        return { x: lane.x - setback * dz / L, z: lane.z + setback * dx / L }; };
      if (STOPS && STOPS.length) {
        const stops = STOPS.map(([id, name, en, b, c, setback = 3.5]) => {
          const B = b && K.buildings.find(B => B.b.n === b || B.b.d === b), xz = B ? B.c : c;
          if (!xz) return null;
          const s = route.nearest(xz[0], xz[1]);
          return { id, name, en, s, ...side(s, setback) };
        }).filter(Boolean).sort((a, b) => a.s - b.s);
        // 가까이 붙은 정류장은 하나만(셔틀이 너무 자주 서지 않게)
        const kept = stops.filter((st, i) => i === 0 || st.s - stops[i - 1].s > 60);
        // 정문(id "gate")이 있으면 맨 앞(알바 시작 자리)으로. 순서는 고리 그대로
        const g = Math.max(0, kept.findIndex(st => st.id === "gate"));
        route.stops = kept.slice(g).concat(kept.slice(0, g));
        if (route.stops.length >= 2) return route;
      }
      // 캠퍼스 안 이름 있는 건물 앞에만 선다(바깥 상가나 교회 이름이 정류장이 되지 않게). 이름 붙일 건물이 없는 칸은 건너뛴다
      const named = (K.D.b || []).filter(b => b.n && b.c && b.in);
      const used = new Set(), stops = [], N = Math.max(4, Math.min(8, Math.round(route.length / 220)));
      for (let i = 0; i < N; i++) {
        const s = route.length * (i + .5) / N, lane = route.at(s);
        let best = null, bd = 110;
        for (const b of named) { const d = Math.hypot(b.c[0] - lane.x, b.c[1] - lane.z); if (d < bd && !used.has(b.n)) { bd = d; best = b; } }
        if (!best) continue;
        used.add(best.n);
        stops.push({ id: "S" + (i + 1), name: best.n, en: best.en || best.n, s: route.nearest(best.c[0], best.c[1]), ...side(route.nearest(best.c[0], best.c[1]), 3.5) });
      }
      stops.sort((a, b) => a.s - b.s);
      const spaced = stops.filter((st, i) => i === 0 || st.s - stops[i - 1].s > 60);
      // 이름 붙일 건물이 거의 없으면 번호 정류장
      route.stops = spaced.length >= 3 ? spaced : [0, 1, 2, 3].map(i => { const s = route.length * (i + .5) / 4; return { id: "S" + (i + 1), name: "정류장 " + (i + 1), en: "Stop " + (i + 1), s, ...side(s, 3.5) }; });
      return route;
    };
  });
})();
window.KRPG.helpLines = window.KRPG.helpLines || [];
window.KRPG.helpLines.push(I18N.L("멀티: 같은 방 코드를 넣은 친구와 같은 캠퍼스에서 논다(방마다 16명)", "Online: play on the same campus with friends who enter the same room code (16 per room)"));
