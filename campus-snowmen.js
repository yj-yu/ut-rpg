/* campus-snowmen.js: 눈이 넉넉히 쌓이면(KRPG.weather.snow > .6) 누군가 만들어 둔 눈사람이 잔디밭과 빈 땅 여기저기 서 있다.
   땅을 30m 칸으로 나눠 칸마다 정해진 운(같은 자리, 같은 모양)으로 넷 중 하나쯤에 세운다. 내 둘레 90m 안만, 많아야 휴대폰 8, 그 밖 16개.
   눈덩이 둘, 숯 눈, 당근 코, 나뭇가지 팔을 합친 메시 하나를 InstancedMesh 하나로(그리기 호출 1번). 눈이 녹으면 숨는다.
   끄기: ?snowmen=off. API: KRPG.snowmen {on, count} */
(function () {
  "use strict";
  const K = window.KRPG;
  if (new URLSearchParams(location.search).get("snowmen") === "off") return;
  K.onBuilt(function () {
    const T = K.T, MAX = K.mobile ? 8 : 16, CELL = 30;
    const part = (g, hex) => { g = g.index ? g.toNonIndexed() : g; const c = new T.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute("color", new T.BufferAttribute(a, 3)); return g; };
    const geos = [
      part(new T.SphereGeometry(.42, 12, 8).translate(0, .38, 0), "#f4f7fb"),
      part(new T.SphereGeometry(.29, 12, 8).translate(0, .98, 0), "#f4f7fb"),
      part(new T.SphereGeometry(.035, 5, 4).translate(-.1, 1.06, .25), "#22252a"),
      part(new T.SphereGeometry(.035, 5, 4).translate(.1, 1.06, .25), "#22252a"),
      part(new T.ConeGeometry(.04, .22, 6).rotateX(Math.PI / 2).translate(0, .98, .38), "#e8742a"),
      part(new T.CylinderGeometry(.015, .02, .6, 4).rotateZ(1.1).translate(-.52, .78, 0), "#5b4330"),
      part(new T.CylinderGeometry(.015, .02, .6, 4).rotateZ(-1.0).translate(.52, .8, 0), "#5b4330"),
      part(new T.CylinderGeometry(.21, .23, .2, 10).translate(0, 1.3, 0), "#b33a3a") // 털모자 대신 빨간 양동이
    ];
    const n = geos.reduce((s, g) => s + g.attributes.position.count, 0), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
    let o = 0; for (const g of geos) { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); col.set(g.attributes.color.array, o * 3); o += g.attributes.position.count; }
    const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.BufferAttribute(pos, 3)); geo.setAttribute("normal", new T.BufferAttribute(nor, 3)); geo.setAttribute("color", new T.BufferAttribute(col, 3));
    const mesh = new T.InstancedMesh(geo, new T.MeshLambertMaterial({ vertexColors: true }), MAX);
    mesh.count = 0; mesh.visible = false; mesh.frustumCulled = false; mesh.castShadow = !K.mobile; mesh.name = "snowmen"; K.scene.add(mesh);
    const M = new T.Matrix4(), Q = new T.Quaternion(), P = new T.Vector3(), S = new T.Vector3(), UP = new T.Vector3(0, 1, 0);
    const h32 = (a, b) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ ((window.SCHOOL?.id || "c").length * 97); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
    const state = K.snowmen = { on: false, count: 0, at: [] };
    let ax = 1e9, az = 1e9;
    function place(px, pz) {
      ax = px; az = pz; const list = [];
      const c0 = Math.floor((px - 90) / CELL), c1 = Math.floor((px + 90) / CELL), r0 = Math.floor((pz - 90) / CELL), r1 = Math.floor((pz + 90) / CELL);
      for (let i = c0; i <= c1; i++) for (let j = r0; j <= r1; j++) {
        if (h32(i, j) > .27) continue;
        const x = (i + .2 + h32(j, i) * .6) * CELL, z = (j + .2 + h32(i + 7, j - 3) * .6) * CELL;
        const la = K.nature?.landAt ? K.nature.landAt(x, z) : 0; if (la !== 0 && la !== 1) continue;
        if (K.waterAt && K.waterAt(x, z) != null) continue;
        list.push({ x, z, d: Math.hypot(x - px, z - pz), yaw: h32(i * 3, j * 5) * 6.283, s: .8 + h32(i - 1, j + 9) * .45 });
      }
      list.sort((a, b) => a.d - b.d); let k = 0;
      for (const s of list.slice(0, MAX)) { Q.setFromAxisAngle(UP, s.yaw); P.set(s.x, (K.hAt ? K.hAt(s.x, s.z) : 0) - .05, s.z); S.setScalar(s.s); M.compose(P, Q, S); mesh.setMatrixAt(k++, M); }
      mesh.count = state.count = k; mesh.instanceMatrix.needsUpdate = true; state.at = list.slice(0, k).map(s => [s.x, s.z]);
    }
    K.onFrame(function () {
      const W = K.weather || {}, pl = K.player?.pos;
      const on = !!pl && (W.snow || 0) > .6 && !K.inside;
      state.on = on;
      if (on && Math.hypot(pl.x - ax, pl.z - az) > 25) place(pl.x, pl.z);
      mesh.visible = on && mesh.count > 0;
    });
  });
})();
