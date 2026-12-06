/* campus-nature.js: 캠퍼스 자연을 예쁘게. world.js 의 기본 나무(줄기 하나에 잎 공 하나)를 바꾸고 둘레를 채운다.
   - 나무 여덟 종류: 참나무, 느티나무, 은행나무, 벚나무, 단풍나무, 목련, 소나무, 메타세쿼이아. 잎 덩어리는 공 여러 개를 합친 구름 모양이고
     아래쪽이 어둡게 구워져 있다(baked AO). 가까운 나무는 고운 모양, 먼 나무는 거친 모양(LOD 2단계, 그리기 호출 그대로).
   - 캠퍼스 큰길에는 가로수(은행, 느티, 벚, 메타세쿼이아), 건물 둘레에는 회양목, 철쭉, 개나리 같은 화단, 잔디와 공원에는 꽃 무더기와 바위.
   - 플레이어 둘레 잔디 포기(가까운 칸만 다시 깐다, 끝에서는 작아져 경계가 안 보인다).
   - 연못과 저수지 물(하늘을 비추고 잔물결과 햇빛 반짝임), 땅에는 얼룩덜룩한 잔디 결.
   - 지도 바깥 먼 산 능선 세 겹(공기 원근: 멀수록 안개 색). 바다 쪽(해양대, 제주)에는 산을 세우지 않는다.
   - 계절: 게임 날짜(campus-clock.js)의 달을 따른다. 3월 개나리, 목련, 이른 벚꽃 / 4월 벚꽃 / 5월 철쭉 / 여름 짙은 초록 / 10~11월 은행 노랑, 단풍 빨강 /
     겨울 빈 가지와 누런 잔디. 🌸 단추나 ?season=spring|summer|autumn|winter 로 바꿀 수 있다.
   - 바람: campus-wind.js 가 K.trees.leaf 재질을 흔든다(잎 LOD 두 개가 재질을 같이 쓴다). 나머지(침엽수, 화단, 잔디)는 여기서 같은 세기(K.wind.strength)로 흔든다.
   - 가을, 초겨울 나무 밑 낙엽과 4월 벚꽃잎, 연못가 갈대와 물 위 연잎.
   그리기 호출: 줄기 1, 활엽 2(가까이, 멀리), 침엽 1, 화단 1, 꽃 1, 바위 1, 잔디 1, 물 1, 산 1, 낙엽 1, 갈대 1, 연잎 1. 끄기: ?nature=off
   API: KRPG.nature { season, month, setSeason(s), counts } */
(function () {
  "use strict";
  const K = window.KRPG; if (!K) return;
  const QS = new URLSearchParams(location.search);
  if (QS.get("nature") === "off") return;
  const L = (a, b) => (window.I18N ? I18N.L(a, b) : a);

  K.onBuilt(function () {
    const T = K.T, D = K.D, scene = K.scene, hAt = K.hAt, TIER = K.tier;
    const LOW = TIER === "low", HIGH = TIER === "high";
    const [X0, Z0, X1, Z1] = D.bounds, CX = (X0 + X1) / 2, CZ = (Z0 + Z1) / 2;
    const shadows = !!K.renderer.shadowMap.enabled;
    let seed = 9137; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const hash2 = (x, z) => { let h = Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263) + 1013904223; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
    const pip = (x, z, p) => { let ins = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const xi = p[i][0], zi = p[i][1], xj = p[j][0], zj = p[j][1]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) ins = !ins; } return ins; };
    const inCampus = (x, z) => !D.campus || !D.campus.length || D.campus.some(r => pip(x, z, r));
    // 바다(해양대 등): 바다 격자이거나 바다 높이보다 낮은 땅에는 풀과 나무를 두지 않는다
    const sea = (x, z) => (K.seaAt ? K.seaAt(x, z) > .3 || (K.seaLevel != null && hAt(x, z) < K.seaLevel + .3) : false);

    /* 땅 쓰임 지도(저해상도 캔버스 한 장): R 잔디/공원, G 숲, B 막힘(길, 건물, 물, 주차장, 운동장) */
    const MS = LOW ? 768 : 1280, ASP = (Z1 - Z0) / (X1 - X0);
    const mw = ASP > 1 ? Math.round(MS / ASP) : MS, mh = Math.round(mw * ASP);
    const mc = document.createElement("canvas"); mc.width = mw; mc.height = mh;
    const mg = mc.getContext("2d"), msx = mw / (X1 - X0), msz = mh / (Z1 - Z0);
    const MX = x => (x - X0) * msx, MZ = z => (z - Z0) * msz;
    const mpoly = pts => { mg.beginPath(); pts.forEach((p, i) => i ? mg.lineTo(MX(p[0]), MZ(p[1])) : mg.moveTo(MX(p[0]), MZ(p[1]))); mg.closePath(); };
    mg.fillStyle = "#000"; mg.fillRect(0, 0, mw, mh); mg.globalCompositeOperation = "lighter";
    const LAWN = /^(grass|park|garden|meadow|village_green|cemetery|scrub|recreation_ground)$/, WOOD = /^(wood|forest)$/, HARD = /^(water|basin|reservoir|swimming_pool|parking|pitch|track|stadium|construction|farmland)$/;
    for (const a of D.a) { if (a.p.length < 3) continue; mg.fillStyle = LAWN.test(a.t) ? "#ff0000" : WOOD.test(a.t) ? "#00ff00" : HARD.test(a.t) ? "#0000ff" : null; if (!LAWN.test(a.t) && !WOOD.test(a.t) && !HARD.test(a.t)) continue; mpoly(a.p); mg.fill(); }
    mg.globalCompositeOperation = "source-over";
    const RW = { motorway: 14, trunk: 12, primary: 11, secondary: 9, tertiary: 8, residential: 6, unclassified: 6, service: 4.5, living_street: 5, pedestrian: 5, footway: 2.4, path: 1.8, cycleway: 2.2, steps: 2.2, track: 3, waterway: 3 };
    mg.strokeStyle = "#0000ff"; mg.lineCap = "round";
    for (const r of D.r) { const w = RW[r.t]; if (!w || r.tu) continue; mg.lineWidth = Math.max(1, (w + 1.6) * msx); mg.beginPath(); r.p.forEach((p, i) => i ? mg.lineTo(MX(p[0]), MZ(p[1])) : mg.moveTo(MX(p[0]), MZ(p[1]))); mg.stroke(); }
    mg.fillStyle = "#0000ff"; mg.lineWidth = Math.max(1, 2.2 * msx);
    for (const b of D.b) { if (b.p.length < 3) continue; mpoly(b.p); mg.fill(); mg.stroke(); }
    const MD = mg.getImageData(0, 0, mw, mh).data;
    // 0 빈 땅, 1 잔디, 2 숲, 3 막힘
    function landAt(x, z) {
      if (x < X0 || x > X1 || z < Z0 || z > Z1) return 3;
      const i = (Math.min(mh - 1, MZ(z) | 0) * mw + Math.min(mw - 1, MX(x) | 0)) * 4;
      if (MD[i + 2] > 120) return 3;
      if (MD[i] > 120) return 1; if (MD[i + 1] > 120) return 2; return 0;
    }
    const freeAt = (x, z) => landAt(x, z) !== 3 && !sea(x, z) && !(K.waterAt && K.waterAt(x, z) != null);

    /* 계절 */
    const SEASON_KEY = (window.SCHOOL ? window.SCHOOL.id : "campus") + ".season.v1";
    const SEASONS = { spring: 4, summer: 7, autumn: 10, winter: 1 };
    let forced = QS.get("season") || null;
    if (!forced) try { forced = localStorage.getItem(SEASON_KEY) || null; } catch (e) {}
    if (forced && !SEASONS[forced] && !/^\d+$/.test(forced)) forced = null;
    const gameMonth = () => { const day = K.clock ? K.clock.day : 0; return new Date(2026, 2, 2 + day).getMonth() + 1; };
    const curMonth = () => forced ? (SEASONS[forced] || Math.max(1, Math.min(12, +forced))) : gameMonth();

    // 잎 색: [색조, 채도, 밝기] 또는 null(빈 가지). r은 나무마다 고정된 0..1
    const hsl = (h, s, l) => [h, s, l];
    function leafOf(sp, m, r) {
      const g = (l) => hsl(.26 + r * .05, .42 + r * .1, l + r * .06); // 여름 초록
      const winter = m === 12 || m <= 2;
      switch (sp) {
        case "oak": case "zelkova":
          if (m === 3) return r < .45 ? null : hsl(.2 + r * .03, .5, .56);
          if (m === 4) return hsl(.23, .52, .48 + r * .05);
          if (m === 5) return hsl(.25, .5, .38 + r * .05);
          if (m >= 6 && m <= 8) return g(.27);
          if (m === 9) return hsl(.23 + r * .03, .42, .32);
          if (m === 10) return r < .5 ? hsl(.11 + r * .06, .6, .42) : sp === "zelkova" ? hsl(.05 + r * .04, .62, .4) : hsl(.16, .45, .36);
          if (m === 11) return r < .4 ? null : hsl(.06 + r * .04, .55, .34);
          return r < .78 ? null : hsl(.07, .32, .3);
        case "ginkgo":
          if (m === 3) return r < .7 ? null : hsl(.2, .55, .6);
          if (m === 4) return hsl(.21, .58, .55);
          if (m >= 5 && m <= 9) return hsl(.22 + r * .02, .5, .4 + r * .05);
          if (m === 10) return r < .45 ? hsl(.15, .7, .52) : hsl(.13, .85, .55);
          if (m === 11) return r < .3 ? null : hsl(.125 + r * .01, .92, .54);
          return r < .95 ? null : hsl(.12, .5, .4);
        case "cherry":
          if (m === 3) return r < .45 ? null : hsl(.94, .78, .84 + r * .04);
          if (m === 4) return r < .55 ? hsl(.94, .8, .82 + r * .05) : hsl(.96, .6, .9);
          if (m >= 5 && m <= 8) return g(.3);
          if (m === 9) return hsl(.2, .4, .34);
          if (m === 10) return hsl(.03 + r * .04, .62, .44);
          if (m === 11) return r < .6 ? null : hsl(.03, .55, .38);
          return r < .95 ? null : hsl(.05, .3, .3);
        case "maple":
          if (m === 3) return r < .6 ? null : hsl(.2, .5, .52);
          if (m === 4) return hsl(.22, .55, .5);
          if (m >= 5 && m <= 9) return g(.3);
          if (m === 10) return r < .55 ? hsl(.01 + r * .03, .78, .46) : hsl(.07, .82, .5);
          if (m === 11) return r < .3 ? null : hsl(.0 + r * .02, .72, .4);
          return winter && r < .9 ? null : hsl(.02, .4, .3);
        case "magnolia":
          if (m === 3) return r < .25 ? null : (r < .6 ? hsl(.1, .2, .95) : hsl(.93, .35, .9));
          if (m === 4) return hsl(.23, .45, .45);
          if (m >= 5 && m <= 10) return g(.3);
          if (m === 11) return r < .5 ? null : hsl(.09, .4, .35);
          return r < .9 ? null : hsl(.08, .3, .32);
        case "pine": return winter ? hsl(.3 + r * .03, .3, .2 + r * .05) : hsl(.31 + r * .04, .36, .22 + r * .06);
        case "meta":
          if (m === 3) return hsl(.21, .38, .42);
          if (m >= 4 && m <= 9) return hsl(.28, .42, .3 + r * .05);
          if (m === 10) return hsl(.12, .45, .36);
          if (m === 11) return hsl(.06, .62, .38);
          return hsl(.05, .42, .3);
      }
      return g(.3);
    }
    // 잔디, 화단 색 바꾸기(땅 셰이더와 잔디 포기)
    function grassTint(m) {
      if (m === 12 || m <= 2) return [1.12, .98, .74];
      if (m === 3) return [1.06, 1.02, .82];
      if (m === 4 || m === 5) return [.96, 1.04, .86];
      if (m >= 6 && m <= 8) return [.9, 1.02, .88];
      if (m === 9) return [1.0, 1.0, .84];
      if (m === 10) return [1.05, .99, .8];
      return [1.1, .97, .76];
    }

    /* 모양 만들기 */
    const geoFrom = (pos, nor, col) => { const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(nor, 3)); g.setAttribute("color", new T.Float32BufferAttribute(col, 3)); g.computeBoundingSphere(); return g; };
    // 공 여러 개를 합친 잎 덩어리. 법선은 공 중심에서 바깥으로(부드러운 빛), 꼭짓점 색에 아래쪽 그늘을 굽는다
    function cloudGeo(lobes, detail, ymin, ymax, jit) {
      const pos = [], nor = [], col = []; let s = 77; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
      for (const [ox, oy, oz, rad] of lobes) {
        const g = new T.IcosahedronGeometry(rad, detail), p = g.attributes.position;
        for (let i = 0; i < p.count; i++) {
          let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const l = Math.hypot(x, y, z) || 1;
          const k = 1 + (Math.sin(x * 5.1 + z * 3.3 + oy) * .5 + Math.sin(y * 6.7 + x * 2.1) * .5) * jit;
          x *= k; y *= k; z *= k;
          const wy = oy + y, t = Math.max(0, Math.min(1, (wy - ymin) / (ymax - ymin)));
          const shade = .6 + .42 * Math.pow(t, .8) + (r() - .5) * .08 + Math.max(0, (x * (ox >= 0 ? 1 : -1)) / rad) * .04;
          pos.push(ox + x, wy, oz + z); nor.push(p.getX(i) / l, p.getY(i) / l, p.getZ(i) / l); col.push(shade, shade, shade);
        }
        g.dispose();
      }
      return geoFrom(pos, nor, col);
    }
    const BROAD_LOBES = [[0, -.2, 0, 1.55], [1.15, .1, .35, 1.12], [-1.05, .05, -.45, 1.18], [.25, .75, -1.0, 1.02], [-.35, .95, .85, 1.0], [.5, -.75, .9, .9], [-.6, -.7, -.8, .9]];
    const canopyNear = cloudGeo(LOW ? BROAD_LOBES.slice(0, 5) : BROAD_LOBES.slice(0, 6), LOW ? 0 : 1, -2.4, 2.4, LOW ? .06 : .1);
    const canopyFar = cloudGeo(BROAD_LOBES.slice(0, 4), 0, -2.4, 2.4, .05);
    // 줄기와 가지(가지는 잎이 없는 겨울에 보인다). 높이 0부터, 잎 덩어리 중심은 4.2m
    function trunkGeo() {
      const pos = [], nor = [], col = [];
      const add = (g, m, shade) => { g.applyMatrix4(m); const n = g.toNonIndexed(); n.computeVertexNormals(); const p = n.attributes.position, q = n.attributes.normal; for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(q.getX(i), q.getY(i), q.getZ(i)); const v = shade * (.75 + .25 * Math.min(1, p.getY(i) / 4)); col.push(v, v, v); } g.dispose(); n.dispose(); };
      const m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler();
      add(new T.CylinderGeometry(.13, .27, 4.6, LOW ? 5 : 7, 1, true), m.makeTranslation(0, 2.3, 0), 1);
      const br = LOW ? [[.75, 0, 2.6], [.7, 2.2, 3.0], [.8, 4.1, 3.3]] : [[.75, 0, 2.5], [.7, 2.1, 2.9], [.8, 4.2, 3.2], [.55, 1.1, 3.7], [.6, 3.2, 3.9]];
      for (const [tilt, yaw, y] of br) {
        const len = 2.1 - y * .18, g = new T.CylinderGeometry(.04, .09, len, 4, 1, true); g.translate(0, len / 2, 0);
        q.setFromEuler(e.set(0, yaw, tilt)); m.compose(new T.Vector3(0, y, 0), q, new T.Vector3(1, 1, 1)); add(g, m, .95);
      }
      return geoFrom(pos, nor, col);
    }
    const trunkG = trunkGeo();
    // 침엽수: 원뿔 몇 단. 높이 0..1 정규화된 꼴로(나무마다 늘린다)
    function coneGeo(tiers, seg) {
      const pos = [], nor = [], col = [];
      tiers.forEach(([y0, h, r], ti) => {
        const g = new T.ConeGeometry(r, h, seg, 1, true); g.translate(0, y0 + h / 2, 0); const n = g.toNonIndexed(); n.computeVertexNormals();
        const p = n.attributes.position, q = n.attributes.normal;
        for (let i = 0; i < p.count; i++) { const y = p.getY(i); pos.push(p.getX(i), y, p.getZ(i)); nor.push(q.getX(i), q.getY(i) * .6 + .4, q.getZ(i)); const t = (y - y0) / h, v = .55 + .35 * t + ti * .04; col.push(v, v, v); }
        g.dispose(); n.dispose();
      });
      return geoFrom(pos, nor, col);
    }
    const pineG = coneGeo([[.18, .34, .3], [.38, .3, .24], [.56, .27, .17], [.73, .27, .1]], LOW ? 6 : 8);
    const shrubG = cloudGeo([[0, 0, 0, .75], [.55, -.08, .2, .55], [-.5, -.1, -.15, .58]], 0, -.75, .75, .08);
    shrubG.scale(1, .72, 1);
    // 꽃 무더기: 작은 꽃송이 여럿(줄기는 잔디 포기가 대신한다)
    const flowerG = (() => {
      const pos = [], nor = [], col = []; let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
      for (let k = 0; k < 6; k++) {
        const g = new T.OctahedronGeometry(.07 + r() * .04, 0), a = r() * 6.28, d = Math.sqrt(r()) * .38, y = .12 + r() * .22;
        g.translate(Math.cos(a) * d, y, Math.sin(a) * d); const p = g.attributes.position;
        for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(0, 1, 0); const v = .85 + r() * .15; col.push(v, v, v); }
        g.dispose();
      }
      for (let k = 0; k < 4; k++) { // 아래 초록 잎
        const a = r() * 6.28, d = r() * .3, x = Math.cos(a) * d, z = Math.sin(a) * d, w = .07, h = .18 + r() * .1, ry = r() * 3.14, c = Math.cos(ry) * w, sn = Math.sin(ry) * w;
        pos.push(x - c, 0, z - sn, x + c, 0, z + sn, x, h, z); for (let i = 0; i < 3; i++) { nor.push(0, 1, 0); col.push(-1, -1, -1); }
      }
      return geoFrom(pos, nor, col);
    })();
    // 잔디 포기: 가는 잎 다섯 장(법선은 위로, 땅과 같은 빛)
    const tuftG = (() => {
      const pos = [], nor = [], col = []; let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
      for (let k = 0; k < (LOW ? 6 : 9); k++) {
        const a = r() * 6.28, d = r() * .25, x = Math.cos(a) * d, z = Math.sin(a) * d, ry = r() * 3.14, w = .03 + r() * .02, h = .14 + r() * .16, lean = (r() - .5) * .14;
        const c = Math.cos(ry) * w, sn = Math.sin(ry) * w;
        pos.push(x - c, 0, z - sn, x + c, 0, z + sn, x + lean, h, z + lean * .6);
        nor.push(0, 1, 0, 0, 1, 0, 0, 1, 0); col.push(.78, .78, .78, .78, .78, .78, 1.12, 1.12, 1.12);
      }
      return geoFrom(pos, nor, col);
    })();
    const rockG = (() => { const g = new T.DodecahedronGeometry(1, 0).toNonIndexed(), p = g.attributes.position, col = [];
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + Math.sin(x * 4.1 + z * 2.7) * .12 + Math.sin(y * 5.3) * .08; p.setXYZ(i, x * k * 1.2, y * k * .7, z * k); const v = .7 + .3 * Math.max(0, y); col.push(v, v, v * .97); }
      g.computeVertexNormals(); g.setAttribute("color", new T.Float32BufferAttribute(col, 3)); return g; })();
    // 꽃 아래 잎은 꼭짓점 색 -1 로 표시해 셰이더에서 초록으로 칠한다
    flowerG.attributes.color.array.forEach((v, i, a) => { if (v < 0) a[i] = -1; });

    /* 바람: campus-wind.js 와 같은 식, 같은 세기(K.wind.strength)를 따른다 */
    const windU = { uWindT: { value: 0 }, uWindA: { value: .1 } }, snowU = { value: 0 };
    function windify(mat, ymin, ymax, amp, key, extraFrag, snowK = .7) {
      mat.onBeforeCompile = sh => {
        sh.uniforms.uWindT = windU.uWindT; sh.uniforms.uWindA = windU.uWindA; sh.uniforms.uNatSnow = snowU;
        // 눈이 쌓이면(campus-weather.js W.snow) 잎과 풀 위가 하얘진다
        sh.fragmentShader = "uniform float uNatSnow;\n" + sh.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>\n diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.93, 0.97), uNatSnow * ${snowK.toFixed(2)});`);
        sh.vertexShader = "uniform float uWindT; uniform float uWindA;\n" + sh.vertexShader.replace("#include <begin_vertex>", [
          "#include <begin_vertex>",
          "#ifdef USE_INSTANCING", " vec2 wp = vec2(instanceMatrix[3][0], instanceMatrix[3][2]);", "#else", " vec2 wp = vec2(0.0);", "#endif",
          ` float wk = clamp((position.y - (${ymin.toFixed(3)})) / ${(ymax - ymin).toFixed(3)}, 0.0, 1.0); wk *= wk; float ph = dot(wp, vec2(0.045, 0.031));`,
          ` transformed.x += (sin(uWindT * 1.3 + ph) + sin(uWindT * 3.1 + ph * 2.0) * 0.25) * uWindA * ${amp.toFixed(3)} * wk;`,
          ` transformed.z += cos(uWindT * 1.05 + ph * 1.3) * uWindA * ${(amp * .6).toFixed(3)} * wk;`].join("\n"));
        if (extraFrag) sh.fragmentShader = extraFrag(sh.fragmentShader);
      };
      mat.customProgramCacheKey = () => "nature-" + key;
    }

    /* 식생 투과광(SSS) & 수관 가장자리 하늘빛(림): 드로우콜 +0, 계절·인스턴스 색 자동 반영 */
    const folU = {
      uFolSun: { value: new T.Vector4(0.4, 0.8, 0.4, 1.0) },
      uFolSunCol: { value: new T.Color("#fff1d8") },
      uFolSky: { value: new T.Color("#b9d8ef") }
    };
    function foliageSSS(mat, key, sssK = 1.0, rimK = 1.0) {
      const prev = mat.onBeforeCompile, base = T.Material.prototype.onBeforeCompile;
      const prevKey = mat.customProgramCacheKey, baseKey = T.Material.prototype.customProgramCacheKey;
      mat.onBeforeCompile = function (sh, r) {
        if (prev && prev !== base) prev.call(this, sh, r);
        sh.uniforms.uFolSun = folU.uFolSun;
        sh.uniforms.uFolSunCol = folU.uFolSunCol;
        sh.uniforms.uFolSky = folU.uFolSky;
        sh.vertexShader = sh.vertexShader
          .replace("#include <common>", "#include <common>\nvarying vec3 vFolW;\nvarying vec3 vFolN;")
          .replace("#include <begin_vertex>", [
            "#include <begin_vertex>",
            "{ vec4 fWP = vec4(transformed, 1.0);",
            "#ifdef USE_INSTANCING",
            "  fWP = instanceMatrix * fWP;",
            "#endif",
            "  vFolW = (modelMatrix * fWP).xyz;",
            "  vec3 fNo = objectNormal;",
            "#ifdef USE_INSTANCING",
            "  fNo = mat3(instanceMatrix) * fNo;",
            "#endif",
            "  vFolN = normalize(mat3(modelMatrix) * fNo); }"
          ].join("\n"));
        sh.fragmentShader = sh.fragmentShader
          .replace("#include <common>", "#include <common>\nuniform vec4 uFolSun;\nuniform vec3 uFolSunCol;\nuniform vec3 uFolSky;\nvarying vec3 vFolW;\nvarying vec3 vFolN;")
          .replace("#include <lights_fragment_end>", [
            "#include <lights_fragment_end>",
            "{ vec3 fn = normalize(vFolN);",
            "#ifdef DOUBLE_SIDED",
            "  fn *= float(gl_FrontFacing) * 2.0 - 1.0;",
            "#endif",
            "  vec3 fv = normalize(cameraPosition - vFolW);",
            "  vec3 fl = uFolSun.xyz;",
            "  float fDay = uFolSun.w;",
            "  vec3 fHalf = normalize(fl + fn * 0.35);",
            "  float fBack = pow(clamp(dot(fv, -fHalf), 0.0, 1.0), 3.0);",
            "  float fWrap = clamp(dot(fn, fl) * 0.45 + 0.55, 0.0, 1.0);",
            "  float fUp = clamp(fn.y * 0.5 + 0.5, 0.0, 1.0);",
            "  vec3 fSssCol = diffuseColor.rgb * vec3(1.18, 1.12, 0.72) * uFolSunCol;",
            `  float fSss = (fBack * 0.52 + fWrap * fUp * 0.15) * fDay * ${sssK.toFixed(2)};`,
            `  float fRim = pow(1.0 - clamp(dot(fn, fv), 0.0, 1.0), 2.8) * smoothstep(-0.2, 0.7, fn.y) * ${rimK.toFixed(2)};`,
            "  reflectedLight.directDiffuse += fSssCol * fSss;",
            "  reflectedLight.indirectDiffuse += diffuseColor.rgb * uFolSky * (fRim * (0.12 + 0.12 * fDay)); }"
          ].join("\n"));
      };
      mat.customProgramCacheKey = function () {
        return (prevKey && prevKey !== baseKey ? prevKey.call(this) : "") + "|folsss-" + key;
      };
      mat.needsUpdate = true;
    }

    /* 나무 자리: world.js 가 숲, 공원 안에 고른 자리를 그대로 쓰고(카메라 가림 판정과 같게), 가로수와 잔디밭 나무를 더한다 */
    const old = K.trees || {}, basePts = old.points || [];
    for (const m of [old.trunk, old.leaf]) if (m) { scene.remove(m); m.geometry.dispose(); m.material.dispose(); }
    const trees = []; // {x, z, s, r, sp}
    const zoneAt = (x, z) => landAt(x, z);
    for (const t of basePts) {
      const lz = zoneAt(t[0], t[1]), r = t[3];
      const sp = lz === 2 ? (r < .42 ? "pine" : r < .72 ? "oak" : r < .86 ? "zelkova" : "maple")
        : (r < .2 ? "pine" : r < .42 ? "cherry" : r < .6 ? "zelkova" : r < .74 ? "maple" : r < .86 ? "oak" : r < .93 ? "magnolia" : "meta");
      trees.push({ x: t[0], z: t[1], s: t[2], r: hash2(t[0] * 7, t[1] * 7), sp });
    }
    // 가로수: 캠퍼스 안 차도와 큰 보행로 양쪽에 10~12m 간격. 길마다 한 종류
    const near = new Map(), CELLT = 5, keyT = (x, z) => Math.floor(x / CELLT) + "," + Math.floor(z / CELLT);
    const crowded = (x, z, d) => { const cx = Math.floor(x / CELLT), cz = Math.floor(z / CELLT); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const p of near.get((cx + i) + "," + (cz + j)) || []) if ((p[0] - x) ** 2 + (p[1] - z) ** 2 < d * d) return true; return false; };
    const mark = (x, z) => { const k = keyT(x, z); if (!near.has(k)) near.set(k, []); near.get(k).push([x, z]); };
    for (const t of trees) mark(t.x, t.z);
    const STREET = /^(primary|secondary|tertiary|residential|unclassified|pedestrian|living_street|service)$/;
    const MAXS = LOW ? 450 : HIGH ? 2200 : 1300; let nStreet = 0;
    const roadsSorted = D.r.filter(r => STREET.test(r.t) && !r.tu && r.p.length > 1).sort((a, b) => (RW[b.t] || 0) - (RW[a.t] || 0));
    for (const r of roadsSorted) {
      if (nStreet >= MAXS) break;
      const hr = hash2(r.p[0][0] * 3 + r.p.length, r.p[0][1] * 3), sp = hr < .36 ? "ginkgo" : hr < .62 ? "zelkova" : hr < .86 ? "cherry" : "meta";
      const gap = r.t === "service" ? 14 : sp === "meta" ? 8 : 11, off = (RW[r.t] || 6) / 2 + 2.2;
      let acc = gap * .5;
      for (let i = 1; i < r.p.length && nStreet < MAXS; i++) {
        const a = r.p[i - 1], b = r.p[i], dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz); if (len < .5) continue;
        const nx = -dz / len, nz = dx / len;
        for (; acc < len; acc += gap) {
          const px = a[0] + dx * acc / len, pz = a[1] + dz * acc / len;
          if (!inCampus(px, pz)) continue;
          for (const side of [-1, 1]) {
            const x = px + nx * off * side, z = pz + nz * off * side;
            if (!freeAt(x, z) || crowded(x, z, 5)) continue;
            trees.push({ x, z, s: .85 + hash2(x * 13, z * 13) * .3, r: hash2(x * 5, z * 5), sp, street: 1 }); mark(x, z); nStreet++;
          }
        }
        acc -= len;
      }
    }
    // 캠퍼스 잔디밭에 띄엄띄엄 선 나무
    const nLawn = LOW ? 150 : HIGH ? 700 : 400; let placed = 0;
    for (let t = 0; t < nLawn * 12 && placed < nLawn; t++) {
      const x = X0 + rnd() * (X1 - X0), z = Z0 + rnd() * (Z1 - Z0), lz = landAt(x, z);
      if (lz !== 1 && !(lz === 0 && rnd() < .35)) continue;
      if (!inCampus(x, z) || !freeAt(x, z) || crowded(x, z, 9)) continue;
      const r = rnd(); trees.push({ x, z, s: .8 + rnd() * .5, r: rnd(), sp: r < .25 ? "pine" : r < .45 ? "cherry" : r < .6 ? "magnolia" : r < .75 ? "maple" : r < .9 ? "zelkova" : "oak" }); mark(x, z); placed++;
    }
    // 카메라 가림 판정(player.js)이 쓰는 점 목록: [x, z, 크기, 무작위]
    const SHAPE = { // 잎 중심 높이, 잎 크기(가로, 세로), 줄기 늘림(가로, 세로)
      oak: [4.4, 1.15, 1.0, 1.0, 1.0], zelkova: [5.4, 1.5, .95, 1.05, 1.2], ginkgo: [5.8, .82, 1.55, .95, 1.3], cherry: [3.9, 1.35, .85, 1.0, .9],
      maple: [3.7, .95, .9, .85, .85], magnolia: [3.9, .9, 1.05, .8, .9]
    };
    const conif = trees.filter(t => t.sp === "pine" || t.sp === "meta"), broad = trees.filter(t => !(t.sp === "pine" || t.sp === "meta"));
    K.trees = { points: trees.map(t => [t.x, t.z, t.s, t.r]), list: trees };

    /* 재질 */
    const leafMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .92, metalness: 0 });
    foliageSSS(leafMat, "leaf", 1.0, 1.0);
    const trunkMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
    const pineMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .95, side: T.DoubleSide });
    windify(pineMat, 0, 1, .35, "pine");
    foliageSSS(pineMat, "pine", 0.65, 0.75);
    const shrubMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .95 });
    windify(shrubMat, -.6, .6, .3, "shrub");
    foliageSSS(shrubMat, "shrub", 0.85, 0.85);
    const flowerMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .8, side: T.DoubleSide });
    windify(flowerMat, 0, .35, .6, "flower", f => f.replace("#include <color_fragment>", "#include <color_fragment>\n#if defined( USE_COLOR_ALPHA ) || defined( USE_COLOR )\n if (vColor.r < 0.0) diffuseColor.rgb = vec3(0.16, 0.3, 0.1) * uGrass;\n#endif").replace("void main() {", "uniform vec3 uGrass;\nvoid main() {"));
    const tuftMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: T.DoubleSide });
    windify(tuftMat, 0, .6, 1.4, "tuft", null, .85);
    if (!LOW) foliageSSS(tuftMat, "tuft", 0.75, 0.65);
    const rockMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .9 });
    windify(rockMat, 0, 1, 0, "rock", null, .55);
    // 꽃 아래 잎 색에 계절 잔디 색을 곱한다
    const grassU = { value: new T.Vector3(1, 1, 1) };
    { const ob = flowerMat.onBeforeCompile; flowerMat.onBeforeCompile = sh => { ob(sh); sh.uniforms.uGrass = grassU; }; }

    const M = new T.Matrix4(), Q = new T.Quaternion(), V = new T.Vector3(), S = new T.Vector3(), C = new T.Color(), UP = new T.Vector3(0, 1, 0);
    function inst(geo, mat, n, name) { const m = new T.InstancedMesh(geo, mat, Math.max(1, n)); m.count = 0; m.name = name; m.frustumCulled = false; m.matrixAutoUpdate = false; m.updateMatrix(); m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.setColorAt(0, C.set(1, 1, 1)); scene.add(m); return m; }

    /* 줄기: 모든 나무 */
    const trunkM = inst(trunkG, trunkMat, trees.length, "nature-trunks");
    trees.forEach((t, i) => {
      const y = hAt(t.x, t.z), s = t.s, sh = SHAPE[t.sp];
      if (t.sp === "pine") { M.compose(V.set(t.x, y - .2, t.z), Q.setFromAxisAngle(UP, t.r * 6.28), S.set(s * 1.1, s * 1.25, s * 1.1)); C.setHSL(.04, .5, .32 + t.r * .05); }
      else if (t.sp === "meta") { M.compose(V.set(t.x, y - .2, t.z), Q.setFromAxisAngle(UP, t.r * 6.28), S.set(s * 1.0, s * 2.4, s * 1.0)); C.setHSL(.05, .45, .3); }
      else { M.compose(V.set(t.x, y - .2, t.z), Q.setFromAxisAngle(UP, t.r * 6.28), S.set(s * sh[3], s * sh[4], s * sh[3])); C.setHSL(.07, .28, t.sp === "cherry" ? .22 : t.sp === "ginkgo" ? .3 : .26 + t.r * .04); }
      trunkM.setMatrixAt(i, M); trunkM.setColorAt(i, C);
    });
    trunkM.count = trees.length; trunkM.castShadow = HIGH; trunkM.receiveShadow = shadows;

    /* 활엽 잎: 가까운(고운) 것과 먼(거친) 것, 재질 공유 */
    const leafNear = inst(canopyNear, leafMat, broad.length, "nature-leaves"), leafFar = inst(canopyFar, leafMat, broad.length, "nature-leaves-far");
    leafNear.castShadow = HIGH; leafNear.receiveShadow = leafFar.receiveShadow = shadows;
    const pineM = inst(pineG, pineMat, conif.length, "nature-conifers"); pineM.castShadow = HIGH; pineM.receiveShadow = shadows;
    K.trees.leaf = leafNear; K.trees.trunk = trunkM; K.trees.conifer = pineM; K.trees.leafFar = leafFar;
    const bMat = new Float32Array(broad.length * 16), bCol = new Float32Array(broad.length * 3), bOn = new Uint8Array(broad.length);
    function colorTrees(m) {
      broad.forEach((t, i) => {
        const c = leafOf(t.sp, m, t.r); bOn[i] = c ? 1 : 0; if (!c) return;
        C.setHSL(c[0], Math.min(1, c[1]), Math.min(.95, c[2])); bCol[i * 3] = C.r; bCol[i * 3 + 1] = C.g; bCol[i * 3 + 2] = C.b;
      });
      conif.forEach((t, i) => {
        const c = leafOf(t.sp, m, t.r), y = hAt(t.x, t.z), s = t.s;
        if (t.sp === "pine") M.compose(V.set(t.x, y + .3, t.z), Q.setFromAxisAngle(UP, t.r * 6.28), S.set(s * 9.5, s * 11, s * 9.5));
        else M.compose(V.set(t.x, y + .1, t.z), Q.setFromAxisAngle(UP, t.r * 6.28), S.set(s * 6, s * 19, s * 6));
        pineM.setMatrixAt(i, M); C.setHSL(c[0], c[1], c[2]); pineM.setColorAt(i, C);
      });
      pineM.count = conif.length; pineM.instanceMatrix.needsUpdate = true; if (pineM.instanceColor) pineM.instanceColor.needsUpdate = true;
    }
    broad.forEach((t, i) => {
      const y = hAt(t.x, t.z), s = t.s, sh = SHAPE[t.sp];
      const ja = hash2(t.x * 17, t.z * 11), jb = hash2(t.x * 5, t.z * 23);
      Q.setFromEuler(new T.Euler((ja - .5) * .16, t.r * 6.28, (jb - .5) * .16));
      M.compose(V.set(t.x + (ja - .5) * .5 * s, y + sh[0] * s * sh[4], t.z + (jb - .5) * .5 * s), Q, S.set(s * sh[1] * (.88 + ja * .24), s * sh[2] * (.9 + jb * .2), s * sh[1] * (.88 + jb * .24)));
      M.toArray(bMat, i * 16);
    });
    let lodX = 1e9, lodZ = 1e9, lodFX = 0, lodFZ = 0;
    const NEAR_R = LOW ? 70 : HIGH ? 220 : 140;
    function relod(px, pz) {
      lodX = px; lodZ = pz; let n = 0, f = 0; const R2 = NEAR_R * NEAR_R;
      const cx = K.camera.position.x, cz = K.camera.position.z, [vx, vz] = VC_ON ? vcView() : [0, 0]; lodFX = vx; lodFZ = vz;
      const nm = leafNear.instanceMatrix.array, fm = leafFar.instanceMatrix.array, nc = leafNear.instanceColor.array, fc = leafFar.instanceColor.array;
      for (let i = 0; i < broad.length; i++) {
        if (!bOn[i]) continue;
        const t = broad[i]; if ((t.x - cx) * vx + (t.z - cz) * vz < -VC_BACK) continue;
        const d2 = (t.x - px) ** 2 + (t.z - pz) ** 2, close = d2 < R2; if (LOW && d2 > 360000) continue;
        if (close) { nm.set(bMat.subarray(i * 16, i * 16 + 16), n * 16); nc[n * 3] = bCol[i * 3]; nc[n * 3 + 1] = bCol[i * 3 + 1]; nc[n * 3 + 2] = bCol[i * 3 + 2]; n++; }
        else { fm.set(bMat.subarray(i * 16, i * 16 + 16), f * 16); fc[f * 3] = bCol[i * 3]; fc[f * 3 + 1] = bCol[i * 3 + 1]; fc[f * 3 + 2] = bCol[i * 3 + 2]; f++; }
      }
      leafNear.count = n; leafFar.count = f;
      leafNear.instanceMatrix.needsUpdate = leafFar.instanceMatrix.needsUpdate = true; leafNear.instanceColor.needsUpdate = leafFar.instanceColor.needsUpdate = true;
    }

    /* 화단: 캠퍼스 건물 둘레(입구 쪽 길은 비운다)와 공원 덤불 */
    const shrubs = []; const MAXSH = LOW ? 900 : HIGH ? 4200 : 2400;
    for (const B of K.buildings) {
      if (!B.b.in || shrubs.length >= MAXSH) continue;
      const p = B.p, hb = hash2(B.c[0], B.c[1]), cap = shrubs.length + Math.round(MAXSH * .75 / Math.max(20, K.buildings.filter(b => b.b.in).length));
      for (let i = 0; i < p.length && shrubs.length < MAXSH && shrubs.length < cap; i++) {
        const a = p[i], b = p[(i + 1) % p.length], dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
        if (len < 4 || hash2(i * 31 + hb * 1000, len) < .3) continue;
        const nx = dz / len, nz = -dx / len, kind = hash2(i + hb * 77, 3) ;
        for (let d = 1.2; d < len - 1.2 && shrubs.length < cap; d += 2.1) {
          const x = a[0] + dx * d / len + nx * 1.5, z = a[1] + dz * d / len + nz * 1.5;
          if (K.buildingAt(x, z) || (K.roadAt && K.roadAt(x, z)) || sea(x, z)) continue;
          shrubs.push({ x, z, s: .95 + hash2(x * 9, z * 9) * .5, r: hash2(x * 3, z * 3), k: kind < .45 ? "box" : kind < .8 ? "azalea" : "forsythia", yaw: Math.atan2(dx, dz) });
        }
      }
    }
    for (let t = 0; t < MAXSH * 6 && shrubs.length < MAXSH; t++) {
      const x = X0 + rnd() * (X1 - X0), z = Z0 + rnd() * (Z1 - Z0), lz = landAt(x, z); if (lz !== 1 && lz !== 2) continue;
      if (!freeAt(x, z)) continue; const r = rnd(), n = 1 + Math.floor(rnd() * 4);
      for (let k = 0; k < n; k++) shrubs.push({ x: x + (rnd() - .5) * 3, z: z + (rnd() - .5) * 3, s: .7 + rnd() * .6, r: rnd(), k: lz === 2 ? "wild" : r < .4 ? "azalea" : r < .7 ? "box" : "forsythia", yaw: rnd() * 6.28 });
    }
    const shrubM = inst(shrubG, shrubMat, shrubs.length, "nature-shrubs"); shrubM.receiveShadow = shadows; shrubM.castShadow = HIGH;
    function shrubColor(k, m, r) {
      if (k === "box") return [.3 + r * .03, .4, m === 12 || m <= 2 ? .2 : .24 + r * .04];
      if (k === "wild") return m === 12 || m <= 2 ? [.08, .3, .3] : m === 10 || m === 11 ? [.06 + r * .05, .55, .36] : [.25, .4, .28 + r * .05];
      if (k === "forsythia") return m === 3 || (m === 4 && r < .5) ? [.14, .92, .55] : m === 12 || m <= 2 ? [.08, .3, .32] : [.24, .45, .34];
      // 철쭉, 진달래: 3월 말 연분홍, 4~5월 진분홍, 다홍
      if (m === 3) return r < .4 ? [.9, .5, .72] : [.3, .3, .24];
      if (m === 4 || m === 5) return r < .33 ? [.92, .7, .58] : r < .66 ? [.97, .72, .62] : [.0, .7, .55];
      if (m === 10 || m === 11) return [.02, .55, .32];
      return [.3, .35, m === 12 || m <= 2 ? .2 : .25];
    }
    function colorShrubs(m) {
      shrubs.forEach((b, i) => { const c = shrubColor(b.k, m, b.r); C.setHSL(c[0], c[1], c[2]); shrubM.setColorAt(i, C); });
      if (shrubM.instanceColor) shrubM.instanceColor.needsUpdate = true;
    }
    shrubs.forEach((b, i) => { M.compose(V.set(b.x, hAt(b.x, b.z) + .35 * b.s, b.z), Q.setFromAxisAngle(UP, b.yaw), S.set(b.s, b.s, b.s)); shrubM.setMatrixAt(i, M); });
    shrubM.count = shrubs.length;

    /* 꽃 무더기: 잔디밭, 공원 */
    const flowers = []; const MAXF = LOW ? 500 : HIGH ? 3200 : 1700;
    for (let t = 0; t < MAXF * 10 && flowers.length < MAXF; t++) {
      const x = X0 + rnd() * (X1 - X0), z = Z0 + rnd() * (Z1 - Z0), lz = landAt(x, z);
      if (!(lz === 1 || (lz === 0 && rnd() < .25 && inCampus(x, z)))) continue; if (!freeAt(x, z)) continue;
      const n = 2 + Math.floor(rnd() * 6), r = rnd();
      for (let k = 0; k < n; k++) flowers.push({ x: x + (rnd() - .5) * 2.6, z: z + (rnd() - .5) * 2.6, s: .8 + rnd() * .5, r, yaw: rnd() * 6.28 });
    }
    const flowerM = inst(flowerG, flowerMat, flowers.length, "nature-flowers");
    function flowerColor(m, r) { // 봄 노랑, 분홍, 하양, 보라 / 여름 빨강, 주황, 보라 / 가을 코스모스, 국화
      const P = m >= 3 && m <= 5 ? [[.14, .9, .6], [.93, .7, .75], [.0, 0, .96], [.75, .5, .65], [.08, .9, .6]]
        : m >= 6 && m <= 8 ? [[.0, .8, .55], [.07, .9, .55], [.78, .55, .6], [.14, .85, .6], [.0, 0, .95]]
        : m >= 9 && m <= 11 ? [[.92, .6, .72], [.0, 0, .95], [.13, .85, .55], [.85, .5, .55], [.04, .75, .5]] : null;
      return P ? P[Math.floor(r * P.length) % P.length] : null;
    }
    const noG = (x, z) => !!K.noGrass && K.noGrass.some(c => (x - c[0]) * (x - c[0]) + (z - c[1]) * (z - c[1]) < c[2] * c[2]);
    function placeFlowers(m) {
      let n = 0;
      flowers.forEach(f => { const c = flowerColor(m, f.r); if (!c || noG(f.x, f.z)) return; M.compose(V.set(f.x, hAt(f.x, f.z) - .02, f.z), Q.setFromAxisAngle(UP, f.yaw), S.set(f.s, f.s, f.s)); flowerM.setMatrixAt(n, M); C.setHSL(c[0], c[1], c[2]); flowerM.setColorAt(n, C); n++; });
      flowerM.count = n; flowerM.instanceMatrix.needsUpdate = true; if (flowerM.instanceColor) flowerM.instanceColor.needsUpdate = true;
    }

    /* 바위: 숲속과 물가 */
    const rocks = []; const MAXR = LOW ? 140 : HIGH ? 800 : 420;
    for (let t = 0; t < MAXR * 15 && rocks.length < MAXR; t++) {
      const x = X0 + rnd() * (X1 - X0), z = Z0 + rnd() * (Z1 - Z0), lz = landAt(x, z);
      if (lz !== 2 && !(lz === 1 && rnd() < .15)) continue; if (!freeAt(x, z)) continue;
      rocks.push([x, z, .35 + Math.pow(rnd(), 2.5) * 1.6, rnd()]);
    }
    const rockM = inst(rockG, rockMat, rocks.length, "nature-rocks"); rockM.receiveShadow = shadows; rockM.castShadow = HIGH;
    rocks.forEach((r, i) => { M.compose(V.set(r[0], hAt(r[0], r[1]) - r[2] * .25, r[1]), Q.setFromEuler(new T.Euler(r[3] * .4, r[3] * 6.28, 0)), S.set(r[2], r[2], r[2])); rockM.setMatrixAt(i, M); C.setHSL(.09, .06 + r[3] * .06, .42 + r[3] * .14); rockM.setColorAt(i, C); });
    rockM.count = rocks.length;

    /* 잔디 포기: 플레이어 둘레 칸마다 정해진 자리에(움직여도 같은 자리에 다시 난다) */
    const TR = LOW ? 26 : HIGH ? 60 : 42, TN = LOW ? 1100 : HIGH ? 7000 : 3600, TC = 4;
    const perCell = Math.max(2, Math.ceil(TN / (Math.PI * TR * TR / (TC * TC))));
    const tuftM = inst(tuftG, tuftMat, TN, "nature-grass");
    let tuftCX = 1e9, tuftCZ = 1e9, tuftBase = new T.Color();
    function relayTufts(px, pz) {
      const ci = Math.floor(px / TC), cj = Math.floor(pz / TC); tuftCX = ci; tuftCZ = cj;
      const R = Math.ceil(TR / TC); let n = 0; const ma = tuftM.instanceMatrix.array, ca = tuftM.instanceColor.array;
      for (let dj = -R; dj <= R && n < TN; dj++) for (let di = -R; di <= R && n < TN; di++) {
        const gi = ci + di, gj = cj + dj, cx = (gi + .5) * TC, cz = (gj + .5) * TC, dc = Math.hypot(cx - px, cz - pz); if (dc > TR + TC) continue;
        const lz = landAt(cx, cz); if (lz === 3) continue;
        const dens = lz === 1 ? 1 : lz === 2 ? .55 : .4, k = Math.round(perCell * dens);
        for (let q = 0; q < k && n < TN; q++) {
          const h1 = hash2(gi * 92821 + q * 7, gj * 68917 + q * 13), h2 = hash2(gi * 3571 + q * 31, gj * 1999 - q * 17), x = gi * TC + h1 * TC, z = gj * TC + h2 * TC;
          const d = Math.hypot(x - px, z - pz); if (d > TR) continue;
          if (landAt(x, z) === 3 || (K.seaAt && sea(x, z))) continue;
          if (K.noGrass && K.noGrass.some(c => (x - c[0]) * (x - c[0]) + (z - c[1]) * (z - c[1]) < c[2] * c[2])) continue; // 포장 마당(campus-street.js)
          const fade = Math.min(1, (TR - d) / (TR * .3)), s = (.7 + h1 * .7) * fade;
          const y = hAt(x, z), c = Math.cos(h2 * 6.28), sn = Math.sin(h2 * 6.28), o = n * 16;
          ma[o] = c * s; ma[o + 1] = 0; ma[o + 2] = -sn * s; ma[o + 3] = 0; ma[o + 4] = 0; ma[o + 5] = s * (.8 + h2 * .5); ma[o + 6] = 0; ma[o + 7] = 0;
          ma[o + 8] = sn * s; ma[o + 9] = 0; ma[o + 10] = c * s; ma[o + 11] = 0; ma[o + 12] = x; ma[o + 13] = y - .02; ma[o + 14] = z; ma[o + 15] = 1;
          const v = .85 + h2 * .3; ca[n * 3] = tuftBase.r * v; ca[n * 3 + 1] = tuftBase.g * v; ca[n * 3 + 2] = tuftBase.b * v; n++;
        }
      }
      tuftM.count = n; tuftM.instanceMatrix.needsUpdate = true; tuftM.instanceColor.needsUpdate = true;
    }

    /* 물: 연못, 저수지 면. 땅을 조금 파서 물가를 만들고 하늘을 비춘다 */
    const ponds = D.a.filter(a => /^(water|basin|reservoir|pond)$/.test(a.t) && a.p.length > 2 && !(K.seaAt && sea(a.p[0][0], a.p[0][1])));
    let waterMesh = null; const pondInfo = [];
    const waterU = { uTime: { value: 0 }, uSky: { value: new T.Color("#bcd7ee") }, uZenith: { value: new T.Color("#4f83c4") }, uSunCol: { value: new T.Color("#fff1d8") }, uDeep: { value: new T.Color("#2e5a63") }, uSunDir: { value: new T.Vector3(0, 1, 0) }, uSun: { value: 1 }, uWind: { value: .15 }, uRain: { value: 0 }, uIce: { value: 0 }, uSnowI: { value: 0 } }; // uIce: 얼음 덮임(0..1), uSnowI: 얼음 위 눈
    if (ponds.length) {
      const pos = [], shore = [], idx = []; const gpos = K.ground.geometry.attributes.position; let carved = false;
      const distRing = (x, z, ring) => {
        let m2 = Infinity;
        for (let i = 0; i < ring.length; i++) {
          const a = ring[i], b = ring[(i + 1) % ring.length], dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz || 1;
          const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / L2));
          const ex = a[0] + dx * t - x, ez = a[1] + dz * t - z, d2 = ex * ex + ez * ez;
          if (d2 < m2) m2 = d2;
        }
        return Math.min(1, Math.sqrt(m2) / 3.5);
      };
      for (const a of ponds) {
        let lv = Infinity; for (const q of a.p) lv = Math.min(lv, hAt(q[0], q[1]));
        let ccx = 0, ccz = 0; for (const q of a.p) { ccx += q[0]; ccz += q[1]; } ccx /= a.p.length; ccz /= a.p.length; lv = Math.min(lv, hAt(ccx, ccz)) + .15; pondInfo.push([a, lv]);
        // 물 아래 땅 꼭짓점을 낮춘다(보이는 땅만, 걷는 높이 hAt 는 그대로)
        let bx0 = Infinity, bz0 = Infinity, bx1 = -Infinity, bz1 = -Infinity; for (const q of a.p) { bx0 = Math.min(bx0, q[0]); bz0 = Math.min(bz0, q[1]); bx1 = Math.max(bx1, q[0]); bz1 = Math.max(bz1, q[1]); }
        for (let i = 0; i < gpos.count; i++) { const x = gpos.getX(i), z = gpos.getZ(i); if (x < bx0 || x > bx1 || z < bz0 || z > bz1) continue; if (pip(x, z, a.p) && gpos.getY(i) > lv - 1.2) { gpos.setY(i, lv - 1.2); carved = true; } }
        let ar = 0; for (let i = 0; i < a.p.length; i++) { const p = a.p[i], q = a.p[(i + 1) % a.p.length]; ar += p[0] * q[1] - q[0] * p[1]; }
        const ring = ar < 0 ? a.p.slice().reverse() : a.p, base = pos.length / 3;
        for (const q of ring) { pos.push(q[0], lv, q[1]); shore.push(0); }
        const midMap = new Map();
        const midOf = (i0, i1) => {
          const k = i0 < i1 ? i0 * 65536 + i1 : i1 * 65536 + i0;
          let m = midMap.get(k);
          if (m != null) return m;
          const mx = (ring[i0][0] + ring[i1][0]) * .5, mz = (ring[i0][1] + ring[i1][1]) * .5;
          m = pos.length / 3;
          pos.push(mx, lv, mz);
          shore.push(distRing(mx, mz, ring));
          midMap.set(k, m);
          return m;
        };
        for (const t of T.ShapeUtils.triangulateShape(ring.map(q => new T.Vector2(q[0], q[1])), [])) {
          const a0 = base + t[0], b0 = base + t[2], c0 = base + t[1];
          const ab = midOf(t[0], t[2]), bc = midOf(t[2], t[1]), ca = midOf(t[1], t[0]);
          idx.push(a0, ab, ca, ab, b0, bc, ca, bc, c0, ab, bc, ca);
        }
      }
      if (carved) { gpos.needsUpdate = true; K.ground.geometry.computeVertexNormals(); }
      const wg = new T.BufferGeometry(); wg.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); wg.setAttribute("aShore", new T.Float32BufferAttribute(shore, 1)); wg.setIndex(idx); wg.computeBoundingSphere();
      const wm = new T.ShaderMaterial({
        uniforms: T.UniformsUtils.merge([T.UniformsLib.fog, {}]), transparent: true, fog: true, depthWrite: true,
        vertexShader: ["attribute float aShore; varying vec3 vW; varying float vShore;", "#include <fog_pars_vertex>", "void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; vShore = aShore; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;", "#include <fog_vertex>", "}"].join("\n"),
        fragmentShader: ["uniform float uTime; uniform vec3 uSky; uniform vec3 uZenith; uniform vec3 uSunCol; uniform vec3 uDeep; uniform vec3 uSunDir; uniform float uSun; uniform float uWind; uniform float uRain; uniform float uIce; uniform float uSnowI; varying vec3 vW; varying float vShore;", "#include <fog_pars_fragment>",
          "float wHash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }",
          "void main(){ vec2 p = vW.xz; float ws = 0.65 + clamp(uWind, 0.0, 1.0) * 1.1; float t = uTime * (0.85 + clamp(uWind, 0.0, 1.0) * 0.5); float amp = 0.042 * ws;",
          " float nx = amp * (sin(p.x * 0.8 + t * 1.2) + 0.6 * sin((p.x + p.y) * 1.7 - t * 1.6) + 0.3 * sin(p.y * 3.9 + t * 2.3));",
          " float nz = amp * (cos(p.y * 0.9 - t) + 0.6 * cos((p.y - p.x) * 1.5 + t * 1.4) + 0.3 * cos(p.x * 4.3 - t * 2.1));",
          " if (uRain > 0.01 && uIce < 0.99) {",
          "   for (int k = 0; k < 2; k++) {",
          "     float fk = float(k); vec2 gp = p * 0.48 + vec2(fk * 3.7, fk * 5.1); vec2 gi = floor(gp); vec2 gf = fract(gp) - 0.5;",
          "     float h = wHash(gi + fk * 17.3); vec2 dc = gf - (vec2(h, fract(h * 13.7)) - 0.5) * 0.5;",
          "     float rd = length(dc); float rt = fract(uTime * (0.85 + h * 0.35) + h);",
          "     float ring = sin((rd - rt * 0.45) * 28.0) * exp(-abs(rd - rt * 0.45) * 14.0) * (1.0 - rt);",
          "     vec2 rdir = dc / max(rd, 0.001); float rk = ring * 0.14 * uRain * (1.0 - uIce);",
          "     nx += rdir.x * rk; nz += rdir.y * rk;",
          "   } }",
          " vec3 N = normalize(vec3(nx * (1.0 - uIce), 1.0, nz * (1.0 - uIce))); vec3 V = normalize(cameraPosition - vW);",
          " float fr = 0.04 + 0.96 * pow(1.0 - max(dot(N, V), 0.0), 5.0);",
          " vec3 R = reflect(-V, N); vec3 skyRef = mix(uSky, uZenith, pow(clamp(R.y, 0.0, 1.0), 0.55));",
          " vec3 shallow = mix(uDeep * vec3(1.15, 1.32, 1.18), vec3(0.22, 0.36, 0.34), 0.35);",
          " vec3 baseWater = mix(shallow, uDeep, smoothstep(0.0, 0.85, vShore));",
          " vec3 c = mix(baseWater, skyRef, clamp(fr * 1.15 + 0.06, 0.0, 1.0));",
          " float sd = max(dot(R, normalize(uSunDir)), 0.0);",
          " float glint = (pow(sd, 36.0) * 0.28 + pow(sd, 240.0) * 2.4) * uSun * (1.0 - uIce * 0.85);",
          " c += uSunCol * glint;",
          // 언 연못: 물결이 멎고 푸르스름한 흰 얼음, 금 간 무늬와 군데군데 눈
          " if (uIce > 0.0) { vec2 q = p * 0.35; float cr = abs(sin(q.x * 3.1 + sin(q.y * 2.3)) * sin(q.y * 2.7 + sin(q.x * 1.9))); float crack = 1.0 - smoothstep(0.0, 0.05, cr);",
          "   float blot = 0.5 + 0.5 * sin(p.x * 0.7 + sin(p.y * 0.5) * 2.0) * sin(p.y * 0.6 + 1.3);",
          "   vec3 ice = mix(vec3(0.46, 0.57, 0.63), vec3(0.76, 0.83, 0.87), blot * 0.55 + fr * 0.45) - crack * 0.06;",
          "   ice = mix(ice, vec3(0.95, 0.97, 0.99), clamp(uSnowI * (0.5 + blot), 0.0, 1.0));",
          "   c = mix(c, ice, uIce); }",
          " float wa = mix(0.55, 0.94, smoothstep(0.0, 0.55, vShore));",
          " gl_FragColor = vec4(c, mix(wa, 1.0, uIce));", "#include <tonemapping_fragment>", "#include <colorspace_fragment>", "#include <fog_fragment>", "}"].join("\n")
      });
      Object.assign(wm.uniforms, waterU);
      waterMesh = new T.Mesh(wg, wm); waterMesh.name = "nature-water"; waterMesh.renderOrder = 2; waterMesh.matrixAutoUpdate = false; waterMesh.updateMatrix(); scene.add(waterMesh);
    }

    /* 먼 산: 지도를 둘러싼 능선 세 겹. 카메라를 반쯤 따라와 어디서 봐도 지도 밖에 있다. 아래쪽은 안개 색에 묻힌다 */
    const hd = Math.hypot(X1 - X0, Z1 - Z0) / 2, NL = LOW ? 2 : 3, NA = LOW ? 128 : 220;
    const mtnU = { uFog: { value: new T.Color() }, uSunDir: { value: new T.Vector3(0, 1, 0) }, uLight: { value: 1 } };
    let mtn = null;
    {
      const pos = [], col = [], hz = [], idx = []; let ms = 4242; const mr = () => (ms = (ms * 16807) % 2147483647) / 2147483647;
      const edgeSea = a => { if (!K.seaAt) return 0; let s = 0; for (const f of [.7, .85, .98]) { const x = CX + Math.sin(a) * (X1 - X0) / 2 * f, z = CZ + Math.cos(a) * (Z1 - Z0) / 2 * f; s += sea(x, z) ? 1 : 0; } return s / 3; };
      const seaK = []; for (let i = 0; i <= NA; i++) seaK.push(edgeSea(i / NA * Math.PI * 2));
      for (let l = 0; l < NL; l++) {
        const R = Math.min(3600 - hd * .5, hd * 1.5 + 260 + l * 420), base = pos.length / 3;
        const ph = [mr() * 6.28, mr() * 6.28, mr() * 6.28, mr() * 6.28, mr() * 6.28], amp = [120, 210, 330][l] * (LOW ? .9 : 1), lift = [45, 90, 140][l];
        const hcol = [[.2, .3, .22], [.28, .36, .36], [.38, .44, .5]][l], haze = [.14, .28, .44][l];
        for (let i = 0; i <= NA; i++) {
          const a = i / NA * Math.PI * 2;
          let n = .5 * Math.sin(3 * a + ph[0]) + .28 * Math.sin(7 * a + ph[1]) + .14 * Math.sin(15 * a + ph[2]) + .07 * Math.sin(31 * a + ph[3]) + .04 * Math.sin(63 * a + ph[4]);
          n = Math.pow(Math.max(0, n * .5 + .5), 1.6);
          const sk = Math.max(seaK[i], seaK[(i + 3) % (NA + 1)] * .7, seaK[(i + NA - 2) % (NA + 1)] * .7);
          const h = (lift + amp * n) * (1 - sk * .97), x = Math.sin(a) * R, z = Math.cos(a) * R;
          for (const [y, hzv, sh] of [[-90, 1, .8], [h * .45, haze + .22, .9], [h, haze, 1.08]]) { pos.push(x, y, z); col.push(hcol[0] * sh, hcol[1] * sh, hcol[2] * sh); hz.push(Math.min(1, hzv)); }
          if (i < NA) { const v = base + i * 3; for (let r = 0; r < 2; r++) idx.push(v + r, v + 3 + r, v + r + 1, v + r + 1, v + 3 + r, v + 4 + r); }
        }
      }
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new T.Float32BufferAttribute(col, 3)); g.setAttribute("haze", new T.Float32BufferAttribute(hz, 1)); g.setIndex(idx); g.computeVertexNormals();
      const mm = new T.ShaderMaterial({
        uniforms: mtnU, side: T.DoubleSide, fog: false, toneMapped: true, depthWrite: true,
        vertexShader: "attribute float haze; attribute vec3 color; varying vec3 vC; varying float vH; varying vec3 vN; void main(){ vC = color; vH = haze; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
        fragmentShader: ["uniform vec3 uFog; uniform vec3 uSunDir; uniform float uLight; varying vec3 vC; varying float vH; varying vec3 vN;",
          "void main(){ vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; float sh = 0.72 + 0.4 * max(dot(n, normalize(vec3(uSunDir.x, max(uSunDir.y, 0.15), uSunDir.z))), 0.0);",
          " gl_FragColor = vec4(vC * sh * uLight, 1.0);", "#include <tonemapping_fragment>", "#include <colorspace_fragment>",
          " vec3 fogSrgb = linearToOutputTexel(vec4(uFog, 1.0)).rgb;",
          " gl_FragColor.rgb = mix(gl_FragColor.rgb, fogSrgb, clamp(vH, 0.0, 1.0));", "}"].join("\n")
      });
      mtn = new T.Mesh(g, mm); mtn.name = "nature-mountains"; mtn.frustumCulled = false; mtn.renderOrder = -1; scene.add(mtn);
    }

    /* 땅 결: 잔디밭을 얼룩덜룩하게, 계절 따라 잔디 색을 바꾼다(땅 재질에 몇 줄) */
    const groundU = { uGrass: grassU };
    {
      const gm = K.ground.material, prev = gm.onBeforeCompile;
      gm.onBeforeCompile = (sh, r) => {
        if (prev) prev(sh, r);
        sh.uniforms.uNatGrass = grassU;
        sh.vertexShader = "varying vec3 vNatW;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vNatW = (modelMatrix * vec4(transformed, 1.0)).xyz;");
        sh.fragmentShader = ["uniform vec3 uNatGrass; varying vec3 vNatW;",
          "float natH(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }",
          "float natN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(natH(i), natH(i + vec2(1.0, 0.0)), f.x), mix(natH(i + vec2(0.0, 1.0)), natH(i + vec2(1.0, 1.0)), f.x), f.y); }",
          sh.fragmentShader].join("\n").replace("#include <map_fragment>", ["#include <map_fragment>",
          " float natGreen = smoothstep(0.015, 0.08, diffuseColor.g - max(diffuseColor.r * 0.92, diffuseColor.b));",
          " { vec2 wp = vNatW.xz; float n1 = natN(wp * 0.045), n2 = natN(wp * 0.31 + 7.0)" + (LOW ? ", n3 = 0.5;" : ", n3 = natN(wp * 2.3 + 3.0);"),
          "   vec3 tint = mix(vec3(1.0), uNatGrass, natGreen);",
          "   float mott = 0.84 + 0.2 * n1 + 0.1 * n2 + 0.07 * n3;",
          "   diffuseColor.rgb *= tint * mix(0.95 + 0.06 * n3, mott, natGreen);",
          "   diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.1, 1.05, 0.78), natGreen * smoothstep(0.6, 0.85, n1) * 0.5); }"].join("\n"))
          .replace("#include <roughnessmap_fragment>", [
            "#include <roughnessmap_fragment>",
            " roughnessFactor = clamp(mix(roughnessFactor * 0.78, min(1.0, roughnessFactor + 0.06), natGreen), 0.25, 1.0);"
          ].join("\n"));
      };
      const ck = gm.customProgramCacheKey ? gm.customProgramCacheKey.bind(gm) : null;
      gm.customProgramCacheKey = () => (ck ? ck() : "") + "+nature2";
      gm.needsUpdate = true;
    }

    /* 낙엽과 꽃잎: 가을, 초겨울에는 나무 밑에 떨어진 잎, 4월에는 벚나무 밑 꽃잎. 납작한 작은 잎 조각 무더기 하나를 나무마다 */
    const litterG = (() => {
      const pos = [], nor = [], col = []; let s2 = 31; const r = () => (s2 = (s2 * 16807) % 2147483647) / 2147483647;
      for (let k = 0; k < (LOW ? 14 : 34); k++) {
        const a = r() * 6.28, d = Math.pow(r(), .7) * 1.0, x = Math.cos(a) * d, z = Math.sin(a) * d, ry = r() * 6.28, w = .09 + r() * .06, v = .75 + r() * .45;
        for (const [u, q] of [[1, 0], [-.5, .6], [-.5, -.6]]) { pos.push(x + (Math.cos(ry) * u - Math.sin(ry) * q) * w, r() * .02, z + (Math.sin(ry) * u + Math.cos(ry) * q) * w); nor.push(0, 1, 0); col.push(v, v * (.9 + r() * .2), v); }
      }
      return geoFrom(pos, nor, col);
    })();
    const litterMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .95, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    windify(litterMat, 0, 1, 0, "litter", null, .9);
    const litterM = inst(litterG, litterMat, broad.length, "nature-litter"); litterM.receiveShadow = shadows;
    function placeLitter(m) {
      let n = 0;
      broad.forEach(t => {
        let c = null;
        if (m === 4 && t.sp === "cherry") c = [.95, .6, .88];
        else if (m === 10 && t.r < .5) c = t.sp === "ginkgo" ? [.13, .85, .55] : t.sp === "maple" ? [.02, .7, .45] : [.08, .55, .4];
        else if (m === 11 || (m === 12 && t.r < .7)) c = t.sp === "ginkgo" ? [.125, .9, .52] : t.sp === "maple" || t.sp === "cherry" ? [.02, .62, .4] : [.07, .5, .34 + t.r * .06];
        if (!c) return;
        const sc = (t.sp === "zelkova" ? 3.6 : 2.6) * t.s * (m === 4 ? .9 : 1.1);
        M.compose(V.set(t.x, hAt(t.x, t.z) + .02, t.z), Q.setFromAxisAngle(UP, t.r * 9), S.set(sc, 1, sc)); litterM.setMatrixAt(n, M); C.setHSL(c[0], c[1], c[2]); litterM.setColorAt(n, C); n++;
      });
      litterM.count = n; litterM.instanceMatrix.needsUpdate = true; if (litterM.instanceColor) litterM.instanceColor.needsUpdate = true;
    }

    /* 물가 갈대와 연잎: 연못 가장자리를 따라 갈대 포기, 물 위에 연잎 */
    const reeds = [], pads = [];
    for (const [a, lv] of pondInfo) {
      let per = 0; for (let i = 0; i < a.p.length; i++) per += Math.hypot(a.p[(i + 1) % a.p.length][0] - a.p[i][0], a.p[(i + 1) % a.p.length][1] - a.p[i][1]);
      if (per > 4000) continue; // 큰 강, 저수지는 건너뛴다
      for (let i = 0; i < a.p.length; i++) {
        const p = a.p[i], q = a.p[(i + 1) % a.p.length], dx = q[0] - p[0], dz = q[1] - p[1], len = Math.hypot(dx, dz);
        for (let d = 0; d < len; d += 1.3) {
          const h = hash2(p[0] * 7 + d * 13, p[1] * 3 + d), off = (h - .5) * 2.4;
          if (h < .25) continue; // 군데군데 비운다
          const x = p[0] + dx * d / len + dz / len * off, z = p[1] + dz * d / len - dx / len * off;
          if (K.buildingAt(x, z) || (K.roadAt && K.roadAt(x, z))) continue;
          reeds.push([x, z, lv, .8 + h * .7, h]);
        }
      }
      let bx0 = Infinity, bz0 = Infinity, bx1 = -Infinity, bz1 = -Infinity; for (const q of a.p) { bx0 = Math.min(bx0, q[0]); bz0 = Math.min(bz0, q[1]); bx1 = Math.max(bx1, q[0]); bz1 = Math.max(bz1, q[1]); }
      const nPads = Math.min(LOW ? 30 : 90, Math.round(per / 6));
      for (let k = 0, tries = 0; k < nPads && tries < nPads * 20; tries++) {
        const cx = bx0 + rnd() * (bx1 - bx0), cz = bz0 + rnd() * (bz1 - bz0); if (!pip(cx, cz, a.p)) continue;
        const n = 2 + Math.floor(rnd() * 5); for (let j = 0; j < n && k < nPads; j++, k++) pads.push([cx + (rnd() - .5) * 2.5, cz + (rnd() - .5) * 2.5, lv + .03, .35 + rnd() * .35, rnd()]);
      }
    }
    const reedMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: T.DoubleSide });
    windify(reedMat, 0, .6, 2.2, "reed", null, .7);
    if (!LOW) foliageSSS(reedMat, "reed", 0.85, 0.75);
    const reedM = inst(tuftG, reedMat, reeds.length, "nature-reeds");
    reeds.forEach((r, i) => { M.compose(V.set(r[0], Math.min(hAt(r[0], r[1]), r[2]) - .1, r[1]), Q.setFromAxisAngle(UP, r[4] * 6.28), S.set(r[3] * 2.2, r[3] * 4.2, r[3] * 2.2)); reedM.setMatrixAt(i, M); });
    reedM.count = reeds.length;
    const padG = (() => { const g = new T.CircleGeometry(1, LOW ? 7 : 10, .35, 5.9); g.rotateX(-Math.PI / 2); const n = g.attributes.position.count, col = []; for (let i = 0; i < n; i++) col.push(.85, .85, .85); g.setAttribute("color", new T.Float32BufferAttribute(col, 3)); return g; })();
    const padM = inst(padG, new T.MeshStandardMaterial({ vertexColors: true, roughness: .55, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1 }), pads.length, "nature-lilypads");
    function colorPond(m) {
      const winter = m === 12 || m <= 2;
      reeds.forEach((r, i) => { if (winter || m === 11) C.setHSL(.1 + r[4] * .02, .4, .45 + r[4] * .1); else if (m === 10) C.setHSL(.14, .4, .42); else if (m <= 4) C.setHSL(.2, .4, .4); else C.setHSL(.25 + r[4] * .03, .45, .3 + r[4] * .06); reedM.setColorAt(i, C); });
      if (reedM.instanceColor) reedM.instanceColor.needsUpdate = true;
      let n = 0;
      if (!winter && m !== 3) pads.forEach(p => { M.compose(V.set(p[0], p[2], p[1]), Q.setFromAxisAngle(UP, p[4] * 6.28), S.set(p[3], 1, p[3])); padM.setMatrixAt(n, M); C.setHSL(m >= 10 ? .12 : .27 + p[4] * .04, .45, m >= 10 ? .3 : .24 + p[4] * .06); padM.setColorAt(n, C); n++; });
      padM.count = n; padM.instanceMatrix.needsUpdate = true; if (padM.instanceColor) padM.instanceColor.needsUpdate = true;
    }

    /* 계절 바꾸기 */
    let month = -1;
    /* 카메라 뒤 덜어내기: 나무 줄기, 침엽수, 덤불, 꽃, 바위 인스턴스 가운데 카메라 앞 반쪽(뒤로 여유 VC_BACK m)만 그린다.
       그리기 호출은 그대로이고, 카메라가 15m 넘게 움직이거나 14도 넘게 돌 때만 다시 고른다. 화면 안에 들어오는 것은 빼지 않는다.
       휴대폰(낮음)은 안개(250m부터 짙어짐)에 묻히는 먼 것을 덜어낸다: 꽃 120m, 덤불 200m, 바위 300m, 줄기 450m, 먼 잎 600m 밖(데스크톱은 아래 VD). 침엽수와 산 실루엣은 그대로. 위에서 내려다보면(지도 보기) 다 그린다. 끄기: ?vcull=off */
    const VC_ON = new URLSearchParams(location.search).get("vcull") !== "off", VC_BACK = HIGH ? 60 : 25;
    // 데스크톱도 작은 것은 멀면 몇 픽셀이라 덜어낸다(중간 품질: 덤불 300m, 꽃 200m, 바위 450m, 줄기 520m. 높음은 1.5배). 그리기 호출은 그대로
    const VD = (lo, mid) => LOW ? lo : HIGH ? mid * 1.5 : mid;
    const VC = [[trunkM, VD(450, 520)], [pineM, 0], [shrubM, VD(200, 300)], [flowerM, VD(120, 200)], [rockM, VD(300, 450)]];
    let vcX = 1e9, vcZ = 1e9, vcFX = 0, vcFZ = 0, vcN = 0;
    const vcStat = { drawn: 0, total: 0, runs: 0 };
    function vcRestore() { for (const [m] of VC) { const u = m.userData; if (!u.mm) continue; m.instanceMatrix.array.set(u.mm); if (u.mc && m.instanceColor) m.instanceColor.array.set(u.mc); m.count = u.mn; } }
    function vcSnap() { for (const [m] of VC) { const u = m.userData; u.mn = m.count; u.mm = m.instanceMatrix.array.slice(0, m.count * 16); u.mc = m.instanceColor ? m.instanceColor.array.slice(0, m.count * 3) : null; } }
    function vcApply(cx, cz, fx, fz) {
      vcX = cx; vcZ = cz; vcFX = fx; vcFZ = fz; vcStat.runs++; let drawn = 0, total = 0;
      for (const [m, maxD] of VC) {
        const u = m.userData; if (!u.mm) continue; const mm = u.mm, mc = u.mc, ma = m.instanceMatrix.array, ca = m.instanceColor ? m.instanceColor.array : null, D2 = maxD * maxD;
        let n = 0;
        for (let i = 0; i < u.mn; i++) {
          const dx = mm[i * 16 + 12] - cx, dz = mm[i * 16 + 14] - cz;
          if (VC_ON && dx * fx + dz * fz < -VC_BACK) continue;
          if (maxD && dx * dx + dz * dz > D2) continue;
          ma.set(mm.subarray(i * 16, i * 16 + 16), n * 16); if (ca && mc) { ca[n * 3] = mc[i * 3]; ca[n * 3 + 1] = mc[i * 3 + 1]; ca[n * 3 + 2] = mc[i * 3 + 2]; }
          n++;
        }
        m.count = n; m.instanceMatrix.needsUpdate = true; if (ca) m.instanceColor.needsUpdate = true; drawn += n; total += u.mn;
      }
      vcStat.drawn = drawn; vcStat.total = total;
    }
    const vcDir = new T.Vector3(), vcOut = [0, 0];
    function vcView() { const cam = K.camera; cam.getWorldDirection(vcDir); const hl = Math.hypot(vcDir.x, vcDir.z); if (hl < .25) { vcOut[0] = 0; vcOut[1] = 0; } else { vcOut[0] = vcDir.x / hl; vcOut[1] = vcDir.z / hl; } return vcOut; }
    function applySeason(m) {
      vcRestore();
      month = m; colorTrees(m); colorShrubs(m); placeFlowers(m); placeLitter(m); colorPond(m);
      const g = grassTint(m); grassU.value.set(g[0], g[1], g[2]);
      tuftBase.setRGB(.27 * g[0], .42 * g[1], .15 * g[2]); if (m === 12 || m <= 2) tuftBase.setRGB(.42, .38, .2); tuftCX = 1e9;
      vcSnap(); { const f = vcView(); vcApply(K.camera.position.x, K.camera.position.z, f[0], f[1]); }
      relod(K.player ? K.player.pos.x : CX, K.player ? K.player.pos.z : CZ);
    }
    applySeason(curMonth());
    const nameOf = m => m === 12 || m <= 2 ? "winter" : m <= 5 ? "spring" : m <= 8 ? "summer" : "autumn";
    const ICON = { spring: "🌸", summer: "🌿", autumn: "🍁", winter: "❄️" }, LABEL = { spring: ["봄", "Spring"], summer: ["여름", "Summer"], autumn: ["가을", "Autumn"], winter: ["겨울", "Winter"] };
    const ORDER = [null, "spring", "summer", "autumn", "winter"];
    let btn = null;
    function setSeason(s) {
      forced = s && SEASONS[s] ? s : null;
      try { if (forced) localStorage.setItem(SEASON_KEY, forced); else localStorage.removeItem(SEASON_KEY); } catch (e) {}
      applySeason(curMonth()); refreshBtn(); return api.season;
    }
    function refreshBtn() { const s = nameOf(month), ic = ICON[s]; if (btn) btn.textContent = ic; const hx = document.getElementById("hx-season"); if (hx && hx.firstChild) hx.firstChild.textContent = ic; }
    if (K.addButton) {
      btn = K.addButton("season", ICON[nameOf(month)], L("계절 바꾸기", "Change season"), () => {
        const i = ORDER.indexOf(forced), next = ORDER[(i + 1) % ORDER.length]; setSeason(next);
        const s = nameOf(month);
        K.toast && K.toast(next ? `${ICON[s]} ${L(LABEL[s][0] + " 풍경으로 바꿨어요", LABEL[s][1] + " scenery")}` : `${ICON[s]} ${L("게임 날짜의 계절을 따라가요", "Following the in-game date")} (${L(LABEL[s][0], LABEL[s][1])})`);
      });
    }

    const ICE_ON = new URLSearchParams(location.search).get("ice") === "on";
    const api = K.nature = {
      ice: 0,
      get month() { return month; }, get season() { return nameOf(month); }, get forced() { return forced; }, setSeason,
      counts: { reeds: reeds.length, pads: pads.length, trees: trees.length, street: nStreet, shrubs: shrubs.length, flowers: flowers.length, rocks: rocks.length, ponds: ponds.length, tufts: TN },
      landAt,
      get flowerList() { return flowers; }, // 꽃 자리 {x, z, ...} (나비가 쓴다)
      vcull: vcStat,
      ponds: pondInfo.map(([a, lv]) => ({ p: a.p, lv })), // 낚시(campus-fishing.js)가 쓴다
      inPond: (x, z) => { for (const [a, lv] of pondInfo) if (pip(x, z, a.p)) return lv; return null; }
    };

    /* 매 프레임: 바람 박자, 물결, 산 색(안개 따라), 잔디 포기와 잎 LOD 는 움직였을 때만 */
    let slow = 0; const WHITE = new T.Color(1, 1, 1);
    (K.onRender || K.onFrame)(function (dt) {
      windU.uWindT.value += dt; windU.uWindA.value = K.wind ? K.wind.strength : .1;
      waterU.uTime.value += dt; snowU.value = K.weather ? Math.max(K.weather.snow || 0, (K.weather.frost || 0) * .4) : 0; // 눈, 새벽 서리
      // 연못 얼음: 실제 기온이 영하 2°C 아래면 얼기 시작해 영하 6°C면 다 언다(?ice=on 시험). 녹고 어는 데 몇 초
      { const tp = K.weather?.temp, want = ICE_ON ? 1 : Number.isFinite(tp) ? Math.max(0, Math.min(1, (-2 - tp) / 4)) : 0;
        waterU.uIce.value += (want - waterU.uIce.value) * Math.min(1, dt * .3); waterU.uSnowI.value = Math.min(1, (K.weather?.snow || 0) * 1.2); api.ice = waterU.uIce.value; }
      const cam = K.camera, P = K.player, px = P ? P.pos.x : cam.position.x, pz = P ? P.pos.z : cam.position.z;
      if (mtn) mtn.position.set(CX + (cam.position.x - CX) * .5, 0, CZ + (cam.position.z - CZ) * .5);
      if (K.grassDirty) { // 다른 모듈(campus-street.js 포장 마당)이 K.noGrass를 늘렸을 때: 풀은 다시 심고, 그 안의 떨기나무와 꽃은 치운다
        K.grassDirty = false; tuftCX = 1e9;
        let snap = false;
        for (const m of [shrubM, flowerM, rockM]) {
          const u = m.userData, arr = u.mm || m.instanceMatrix.array, cnt = u.mm ? u.mn : m.count; let hit = 0;
          for (let i = 0; i < cnt; i++) if (noG(arr[i * 16 + 12], arr[i * 16 + 14])) { for (let k = 0; k < 11; k++) arr[i * 16 + k] = 0; hit++; }
          if (hit) { if (u.mm) snap = true; else m.instanceMatrix.needsUpdate = true; }
        }
        if (snap) vcApply(vcX, vcZ, vcFX, vcFZ);
      }
      if (!K.inside) {
        if (Math.floor(px / TC) !== tuftCX || Math.floor(pz / TC) !== tuftCZ) relayTufts(px, pz);
        if (VC_ON && (vcN = (vcN + 1) % 3) === 0) { // 세 프레임에 한 번 카메라를 보고, 많이 움직였거나 돌았으면 다시 고른다
          const f = vcView(), c = cam.position, turned = f[0] * vcFX + f[1] * vcFZ < .97 || (f[0] === 0) !== (vcFX === 0);
          if (turned || (c.x - vcX) ** 2 + (c.z - vcZ) ** 2 > 225) vcApply(c.x, c.z, f[0], f[1]);
          if (f[0] * lodFX + f[1] * lodFZ < .97 || (f[0] === 0) !== (lodFX === 0)) relod(px, pz);
        }
        if ((px - lodX) ** 2 + (pz - lodZ) ** 2 > 400) relod(px, pz);
      }
      const fog = scene.fog ? scene.fog.color : scene.background;
      if (fog && fog.isColor) mtnU.uFog.value.copy(fog);
      if ((slow += dt) < .4) return; slow = 0;
      if (fog && fog.isColor) waterU.uSky.value.copy(fog).lerp(WHITE, .12);
      const sd = K.sunDir || UP; mtnU.uSunDir.value.copy(sd); waterU.uSunDir.value.copy(sd);
      const day = Math.max(0, Math.min(1, sd.y * 3 + .15)); mtnU.uLight.value = .25 + .75 * day; waterU.uSun.value = day * (K.weather && /rain|cloudy|fog/.test(K.weather.kind || "") ? .25 : 1);
      // 밤에는 물에 해 대신 달이 비친다(하늘 셰이더의 밤 정도 uNight와 달 방향, 달 밝기 KRPG.moon.illum)
      const su = K.skyDome?.material?.uniforms, un = su?.uNight?.value || 0;
      if (su?.uZenith?.value) waterU.uZenith.value.copy(su.uZenith.value);
      else if (fog && fog.isColor) waterU.uZenith.value.copy(fog).multiplyScalar(.55);
      if (K.sun?.color) waterU.uSunCol.value.copy(K.sun.color);
      waterU.uWind.value = K.wind ? (K.wind.strength || .15) : .15;
      waterU.uRain.value = K.weather && K.weather.kind === "rain" ? 1 : 0;
      const folSunVis = day * (1 - un) * (K.weather && /rain|cloudy|fog/.test(K.weather.kind || "") ? .25 : 1);
      folU.uFolSun.value.set(sd.x, sd.y, sd.z, folSunVis);
      if (K.sun?.color) folU.uFolSunCol.value.copy(K.sun.color);
      if (fog && fog.isColor) folU.uFolSky.value.copy(fog);
      if (un > 0) mtnU.uLight.value *= 1 - .55 * un; // 밤 산은 어둡게
      if (un > 0 && su.uMoonDir) { const md = su.uMoonDir.value; waterU.uSunDir.value.lerp(md, un); waterU.uSun.value = waterU.uSun.value * (1 - un) + un * (md.y > .02 ? .35 * (K.moon?.illum ?? .5) : 0) * (K.weather && /rain|cloudy|fog/.test(K.weather.kind || "") ? .2 : 1); }
      waterU.uDeep.value.setRGB(.06 + .12 * day, .14 + .2 * day, .16 + .2 * day);
      if (!forced) { const m = gameMonth(); if (m !== month) applySeason(m); }
    });
    relayTufts(K.player ? K.player.pos.x : CX, K.player ? K.player.pos.z : CZ);
  });
})();
