/* campus-gatefit.js: 정문을 길에 맞춰 세우는 계산(그림 없음). 브라우저에서는 window.GateFit, node에서는 require로 쓴다.
   campus-landmarks.js가 정문 자리를 정할 때, tests/gatetest.js가 검사할 때 같은 코드를 쓴다.
   1) align: 가까운 차도에 붙이고 정문 가로축(x)을 길에 직각으로(rot이 있으면 그 방향 그대로)
   2) fit: 땅에 닿는 부품(기둥, 돌, 담)이 차도와 겹치지 않는 자리를 길 따라 앞뒤, 옆으로 조금씩 옮겨 찾는다.
      정문 자료에 fit:false를 두면 옮기지 않는다. 옮길 거리는 fitRange(기본 24m). */
(function (root) {
  "use strict";
  const D2R = Math.PI / 180;
  const RW = { motorway: 14, trunk: 12, primary: 11, secondary: 9, tertiary: 8, residential: 6, unclassified: 6, service: 4.5, living_street: 5, pedestrian: 5 };
  const rwOf = t => { if (!t) return 0; const b = t.replace(/_link$/, ""); return RW[b] ? RW[b] * (b === t ? 1 : .75) : 0; };

  function seg(x, z, ax, az, bx, bz) {
    const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2));
    return { d: Math.hypot(ax + dx * t - x, az + dz * t - z), dx, dz, qx: ax + dx * t, qz: az + dz * t };
  }
  function roadsOf(D) { return (D.r || []).filter(r => !r.tu && r.p && r.p.length > 1 && rwOf(r.t)); }

  // 가까운 차도에 붙이기. road: 붙은 길, i: 선분 번호, t: 선분 위 비율
  function align(D, x, z, maxD) {
    let best = null;
    for (const r of D.r || []) {
      const rw = RW[r.t]; if (!rw || r.tu || !r.p) continue;
      for (let i = 1; i < r.p.length; i++) {
        const s = seg(x, z, r.p[i - 1][0], r.p[i - 1][1], r.p[i][0], r.p[i][1]);
        if (s.d < maxD && (!best || s.d - rw * .3 < best.d - best.rw * .3)) best = { d: s.d, x: s.qx, z: s.qz, dx: s.dx, dz: s.dz, rw, road: r, i };
      }
    }
    if (!best) return null;
    return { x: best.x, z: best.z, yaw: yawAcross(best.dx, best.dz), w: best.rw + 6, road: best.road, i: best.i };
  }
  // 길 방향 (dx, dz)에 정문 가로축(x)이 직각이 되는 yaw
  function yawAcross(dx, dz) { const l = Math.hypot(dx, dz) || 1; return Math.atan2(-dx / l, -dz / l); }
  // 길을 따라 (x, z)에서 앞뒤 R미터 안의 점들(1m 간격)과 그 자리의 yaw
  function alongRoad(road, x, z, R) {
    const p = road.p, out = []; let acc = 0, at = null;
    const cum = [0]; for (let i = 1; i < p.length; i++) cum.push(cum[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
    let bd = 1e9;
    for (let i = 1; i < p.length; i++) { const g = seg(x, z, p[i - 1][0], p[i - 1][1], p[i][0], p[i][1]); if (g.d < bd) { bd = g.d; at = cum[i - 1] + Math.hypot(g.qx - p[i - 1][0], g.qz - p[i - 1][1]); } }
    for (let u = -R; u <= R; u += 1) {
      acc = at + u; if (acc < 0 || acc > cum[cum.length - 1]) continue;
      let i = 1; while (i < p.length - 1 && cum[i] < acc) i++;
      const L = (cum[i] - cum[i - 1]) || 1, f = (acc - cum[i - 1]) / L, dx = p[i][0] - p[i - 1][0], dz = p[i][1] - p[i - 1][1];
      out.push({ u, x: p[i - 1][0] + dx * f, z: p[i - 1][1] + dz * f, yaw: yawAcross(dx, dz) });
    }
    return out;
  }

  // 땅에 닿는 부품의 발자국: 지역 좌표 [x, z, 반지름] 원 여러 개(긴 담은 원을 줄지어)
  function footprints(o) {
    const out = [], st = o.style || "arch", w = o.w || 16;
    const line = (cx, cz, len, wid, ang) => { // 길이 len, 폭 wid인 띠를 원으로
      const r = Math.max(.15, wid / 2), n = Math.max(1, Math.ceil(len / Math.max(.6, wid))), c = Math.cos(ang), s = Math.sin(ang);
      for (let i = 0; i < n; i++) { const u = n === 1 ? 0 : -len / 2 + r + (len - 2 * r) * i / (n - 1); out.push([cx + u * c, cz - u * s, r]); }
    };
    if (st === "parts" && Array.isArray(o.parts)) {
      for (const q of o.parts) {
        if (q.t === "plate" || q.t === "roof") continue;
        const s = q.s || [1, 1, 1], k = q.k || [1, 1, 1], p0 = q.p || [0, 0, 0], rep = q.rep || [1, 0, 0, 0], rr = q.r || [0, 0, 0];
        if (Math.abs(rr[0]) > 20 || Math.abs(rr[2]) > 20) continue; // 크게 기운 것(날개, 띠)은 빼고
        let make;
        if (q.t === "cyl") { const r = Math.max(s[0], s[1]) * Math.max(k[0], k[2]); if (p0[1] - s[2] * k[1] / 2 > 1.2) continue; make = (x, z) => out.push([x, z, r]); }
        else if (q.t === "ball") { const r = s[0] * Math.max(k[0], k[2]) * .8; if (p0[1] - s[0] * k[1] > 1.2) continue; make = (x, z) => out.push([x, z, r]); }
        else if (q.t === "box" || !q.t) {
          const bw = s[0] * k[0], bh = s[1] * k[1], bd = s[2] * k[2];
          if (p0[1] - bh / 2 > 1.2 || bh < .6) continue; // 공중 들보, 바닥 판은 빼고
          const a = (rr[1] || 0) * D2R;
          make = (x, z) => bw >= bd ? line(x, z, bw, bd, a) : line(x, z, bd, bw, a + Math.PI / 2);
        } else continue;
        for (let i = 0; i < rep[0]; i++) {
          const x = p0[0] + rep[1] * i, z = p0[2] + (rep[3] || 0) * i;
          if (Math.abs(x) < 1.6 && o.median !== false) continue; // 가운데 분리대(교표 기둥, 차단기 부스)는 길 한가운데가 제자리
          make(x, z); if (q.m) make(-x, z);
        }
      }
    } else if (st === "hanok") { const W = Math.min(w, o.mid ? 40 : 12), m2 = (o.mid || W / 3) / 2; for (const x of [-W / 2, -m2, m2, W / 2]) for (const z of [-1.6, 1.6]) out.push([x, z, .45]); }
    else if (st === "rainbow") out.push([w / 2, 0, .6], [-w / 2, 0, .6]);
    else { const pw = (o.pw || (st === "pylon" ? 1.8 : 1.6)) + .5; out.push([w / 2, 0, pw / 2], [-w / 2, 0, pw / 2]); }
    return out;
  }

  // 자리 (x, z, yaw)에서 발자국이 차도에 들어간 깊이의 합
  function overlap(roads, fp, x, z, yaw, hits) {
    const c = Math.cos(yaw), s = Math.sin(yaw); let sum = 0;
    for (const [lx, lz, r] of fp) {
      const wx = x + lx * c + lz * s, wz = z - lx * s + lz * c;
      for (const rd of roads) {
        const rw = rwOf(rd.t), p = rd.p;
        let m = 0;
        for (let i = 1; i < p.length; i++) { const g = seg(wx, wz, p[i - 1][0], p[i - 1][1], p[i][0], p[i][1]); const o = rw / 2 + r - .2 - g.d; if (o > m) m = o; }
        if (m > 0) { sum += m; if (hits) hits.push({ lx: +lx.toFixed(1), lz: +lz.toFixed(1), t: rd.t, over: +m.toFixed(1) }); }
      }
    }
    return sum;
  }

  // 정문 하나의 최종 자리. 반환 { x, z, yaw, w, moved, over }
  function place(D, o) {
    let x = o.at[0], z = o.at[1], yaw = o.rot != null ? o.rot * D2R : 0, w = o.w, a = null;
    if (o.rot == null) { a = align(D, x, z, o.snap || 25); if (a) { x = a.x; z = a.z; yaw = a.yaw; if (!w) w = Math.max(10, Math.min(26, a.w)); } }
    const oo = w === o.w ? o : Object.assign({}, o, { w });
    const R = o.fitRange || 24, near = R + 45;
    const roads = roadsOf(D).filter(r => r.p.some(q => Math.abs(q[0] - x) < near * 3 && Math.abs(q[1] - z) < near * 3) && r.p.some((q, i) => i && seg(x, z, r.p[i - 1][0], r.p[i - 1][1], q[0], q[1]).d < near));
    const fp = footprints(oo);
    const base = overlap(roads, fp, x, z, yaw);
    if (o.fit === false || base <= 0) return { x, z, yaw, w, moved: 0, over: base };
    // 붙은 길을 따라 앞뒤로 옮겨 보며(방향도 그 자리 길에 맞춤) 부품이 차도에 덜 들어가는 자리. 멀수록 벌점
    const c0 = Math.cos(yaw), s0 = Math.sin(yaw);
    const cand = a ? alongRoad(a.road, x, z, R) : [];
    if (!a) for (let u = -R; u <= R; u += 1) cand.push({ u, x: x + u * s0, z: z + u * c0, yaw });
    // 옆으로도 조금(길이 문 안쪽을 지나는 동안만: 가장 안쪽 기둥까지 거리의 절반)
    const inner = Math.min(...fp.filter(f => Math.abs(f[1]) < 4).map(f => Math.abs(f[0]) - f[2]), 99), V = Math.max(0, Math.min(5, Math.floor(inner / 2)));
    let best = { x, z, yaw, cost: base * 10, over: base, u: 0, v: 0 };
    for (const q of cand) for (let v = -V; v <= V; v += .5) {
      const c = Math.cos(q.yaw), s = Math.sin(q.yaw), px = q.x + v * c, pz = q.z - v * s;
      const ov = overlap(roads, fp, px, pz, q.yaw), cost = ov * 10 + Math.abs(q.u) * .08 + Math.abs(v) * .3;
      if (cost < best.cost - 1e-6) best = { x: px, z: pz, yaw: q.yaw, cost, over: ov, u: q.u, v };
    }
    return { x: best.x, z: best.z, yaw: best.yaw, w, moved: Math.hypot(best.u, best.v), over: best.over };
  }

  const API = { RW, rwOf, align, alongRoad, footprints, overlap, place, roadsOf };
  if (typeof module !== "undefined" && module.exports) module.exports = API;
  if (root) root.GateFit = API;
})(typeof window !== "undefined" ? window : null);
