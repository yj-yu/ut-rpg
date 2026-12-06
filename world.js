/* world.js: campus.json 으로 3D 세계를 세운다(지형, 바닥 그림, 건물, 나무, 빛, 품질 단계).
   그래픽 작업자는 이 파일보다 KRPG 고리(아래 API)를 쓰면 편하다. docs/GRAPHICS.md 참고.
   좌표: x 동쪽, z 남쪽(미터), y 위. 지형 높이는 해발 - BASE. */
(function () {
  "use strict";
  const T = window.THREE;
  const QS = new URLSearchParams(location.search);
  const MOBILE = innerWidth < 760 || /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent || "");
  const TIER = (QS.get("gfx") || (MOBILE ? "low" : "mid")).toLowerCase(); // low | mid | high
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

  const K = window.KRPG = window.KRPG || {};
  K.tier = TIER; K.mobile = MOBILE; K.T = T;
  K.frameHooks = []; K.onFrame = fn => K.frameHooks.push(fn);
  K.renderHooks = []; K.onRender = fn => K.renderHooks.push(fn);
  K.buildHooks = []; K.onBuilt = fn => K.buildHooks.push(fn);

  K.buildWorld = function (D, canvas) {
    const [X0, Z0, X1, Z1] = D.bounds, GN = D.hm.n, HV = D.hm.v;
    let BASE = Infinity; for (const v of HV) if (v < BASE) BASE = v;
    BASE = Math.floor(BASE);
    function hAt(x, z) {
      const u = clamp((x - X0) / (X1 - X0), 0, 1) * (GN - 1), v = clamp((z - Z0) / (Z1 - Z0), 0, 1) * (GN - 1);
      const c = Math.min(GN - 2, Math.floor(u)), r = Math.min(GN - 2, Math.floor(v)), fu = u - c, fv = v - r, k = r * GN + c;
      return HV[k] * (1 - fu) * (1 - fv) + HV[k + 1] * fu * (1 - fv) + HV[k + GN] * (1 - fu) * fv + HV[k + GN + 1] * fu * fv - BASE;
    }
    K.D = D; K.hAt = hAt; K.bounds = D.bounds; K.BASE = BASE;

    /* 렌더러, 장면, 카메라 */
    const renderer = new T.WebGLRenderer({ canvas, antialias: TIER !== "low", powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, TIER === "high" ? 2 : TIER === "mid" ? 1.5 : 1));
    renderer.setSize(innerWidth, innerHeight, false);
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.toneMapping = T.AgXToneMapping !== undefined ? T.AgXToneMapping : T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = TIER !== "low"; renderer.shadowMap.type = T.PCFSoftShadowMap;
    const scene = new T.Scene();
    const SKY = new T.Color("#bcd7ee");
    scene.background = SKY; scene.fog = new T.Fog(SKY, 250, MOBILE ? 900 : 1500);
    const camera = new T.PerspectiveCamera(55, innerWidth / innerHeight, 0.5, 4000);
    K.renderer = renderer; K.scene = scene; K.camera = camera;
    // 휴대폰 세로 화면은 가로 시야가 너무 좁아(55도 세로면 가로 27도) 땅만 보인다: 세로일 때 세로 시야를 넓힌다(최대 72도)
    const fitFov = () => { const a = innerWidth / innerHeight; camera.fov = a < 1 ? Math.min(72, 55 / Math.sqrt(a)) : 55; };
    fitFov(); camera.updateProjectionMatrix();
    addEventListener("resize", () => { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; fitFov(); camera.updateProjectionMatrix(); });

    /* 빛: 해(그림자는 플레이어 둘레만 따라다닌다), 하늘광 */
    const hemi = new T.HemisphereLight("#dbeaff", "#6b7a55", 1.1); scene.add(hemi, new T.AmbientLight("#ffffff", .45));
    const sun = new T.DirectionalLight("#fff2dc", 2.2); sun.position.set(-180, 260, 120);
    if (renderer.shadowMap.enabled) {
      sun.castShadow = true; const S = TIER === "high" ? 2048 : 1024; sun.shadow.mapSize.set(S, S);
      const span = TIER === "high" ? 90 : 75;
      const c = sun.shadow.camera; c.left = c.bottom = -span; c.right = c.top = span; c.near = 10; c.far = 700; sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.035;
    }
    const SHADOW_THROTTLE = renderer.shadowMap.enabled && TIER === "mid";
    if (SHADOW_THROTTLE) { renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true; }
    scene.add(sun, sun.target); K.sun = sun; K.hemi = hemi;
    // 해 방향(단위 벡터, x 동쪽 z 남쪽 y 위). campus-clock.js 가 시각에 따라 바꾼다. 그림자 상자는 플레이어 앞쪽 시야를 우선 덮는다
    K.sunDir = new T.Vector3(-180, 260, 120).normalize();
    const _shadFwd = new T.Vector3();
    K.followShadow = (x, z) => {
      let tx = x, tz = z;
      if (camera) {
        camera.getWorldDirection(_shadFwd);
        const hl = Math.hypot(_shadFwd.x, _shadFwd.z);
        if (hl > 0.15) { const fwd = 32 / hl; tx += _shadFwd.x * fwd; tz += _shadFwd.z * fwd; }
      }
      const ty = K.hAt ? K.hAt(tx, tz) : 0;
      sun.position.set(tx + K.sunDir.x * 330, ty + K.sunDir.y * 330, tz + K.sunDir.z * 330);
      sun.target.position.set(tx, ty, tz);
      sun.target.updateMatrixWorld();
    };

    /* 바닥: 고도 음영 + OSM 면(숲, 잔디, 물, 주차장) + 길. 캔버스 한 장을 지형에 입힌다 */
    const TEXM = MOBILE ? 2048 : 4096, ASP = (Z1 - Z0) / (X1 - X0);
    const gc = document.createElement("canvas"); gc.width = ASP > 1 ? Math.round(TEXM / ASP) : TEXM; gc.height = Math.round(gc.width * ASP);
    const g = gc.getContext("2d"), sx = gc.width / (X1 - X0), sz = gc.height / (Z1 - Z0);
    const TX = x => (x - X0) * sx, TZ = z => (z - Z0) * sz;
    { // 고도 음영
      const R = 256, RZ = Math.round(R * ASP), sm = document.createElement("canvas"); sm.width = R; sm.height = RZ;
      const c = sm.getContext("2d"), img = c.createImageData(R, RZ), d = img.data;
      for (let j = 0; j < RZ; j++) for (let i = 0; i < R; i++) {
        const x = X0 + (i + .5) / R * (X1 - X0), z = Z0 + (j + .5) / RZ * (Z1 - Z0), e = hAt(x, z);
        const sh = clamp((-(hAt(x + 6, z) - e) * .8 + (hAt(x, z + 6) - e) * .7) * .18, -1, 1), t = clamp(e / 80, 0, 1), k = (j * R + i) * 4;
        d[k] = 160 - 40 * t + sh * 26; d[k + 1] = 174 - 28 * t + sh * 24; d[k + 2] = 128 - 40 * t + sh * 18; d[k + 3] = 255;
      }
      c.putImageData(img, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(sm, 0, 0, gc.width, gc.height);
    }
    const poly = pts => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(TX(p[0]), TZ(p[1])) : g.moveTo(TX(p[0]), TZ(p[1]))); g.closePath(); };
    const ACOL = { wood: "#5f7f4e", forest: "#5f7f4e", scrub: "#7d9762", grass: "#93b276", park: "#8fae73", garden: "#93b277", meadow: "#9cb67c", pitch: "#7fae6a", track: "#c07a5a", stadium: "#c9b48a", water: "#6aa6c8", basin: "#6aa6c8", reservoir: "#6aa6c8", swimming_pool: "#77c0dc", parking: "#c2beb5", farmland: "#a9b57d", cemetery: "#8ea275", construction: "#c8b89a" };
    const ORDER = ["farmland", "meadow", "grass", "park", "garden", "scrub", "wood", "forest", "cemetery", "construction", "parking", "stadium", "track", "pitch", "water", "basin", "reservoir", "swimming_pool"];
    const areas = D.a.filter(a => ACOL[a.t]).sort((a, b) => ORDER.indexOf(a.t) - ORDER.indexOf(b.t));
    for (const a of areas) { g.fillStyle = ACOL[a.t]; poly(a.p); g.fill(); if (a.t === "pitch") { g.strokeStyle = "#f2eee0aa"; g.lineWidth = 1.2; g.stroke(); } }
    if (D.campus) { g.save(); g.globalAlpha = .10; g.fillStyle = "#e8f0ff"; for (const r of D.campus) { poly(r); g.fill(); } g.restore(); }
    const RW = { motorway: 14, trunk: 12, primary: 11, secondary: 9, tertiary: 8, residential: 6, unclassified: 6, service: 4.5, living_street: 5, pedestrian: 5, footway: 2.4, path: 1.8, cycleway: 2.2, steps: 2.2, track: 3, waterway: 3 };
    const RC = t => t === "waterway" ? "#6aa6c8" : /footway|path|steps|pedestrian|cycleway|track/.test(t) ? "#e9e0c8" : "#d7d2c6";
    g.lineCap = "round"; g.lineJoin = "round";
    for (const pass of [0, 1]) for (const r of D.r) {
      const w = RW[r.t]; if (!w || r.tu) continue;
      g.strokeStyle = pass ? RC(r.t) : "#00000022"; g.lineWidth = (w + (pass ? 0 : 1.2)) * sx;
      g.beginPath(); r.p.forEach((p, i) => i ? g.lineTo(TX(p[0]), TZ(p[1])) : g.moveTo(TX(p[0]), TZ(p[1]))); g.stroke();
    }
    // 차도 가운데 점선
    g.setLineDash([3 * sx, 4 * sx]); g.strokeStyle = "#f4f1e6aa"; g.lineWidth = .25 * sx;
    for (const r of D.r) if (/primary|secondary|tertiary/.test(r.t) && !r.tu) { g.beginPath(); r.p.forEach((p, i) => i ? g.lineTo(TX(p[0]), TZ(p[1])) : g.moveTo(TX(p[0]), TZ(p[1]))); g.stroke(); }
    g.setLineDash([]);
    const groundTex = new T.CanvasTexture(gc); groundTex.colorSpace = T.SRGBColorSpace; groundTex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    K.groundCanvas = gc; K.groundTexture = groundTex; K.toTex = (x, z) => [TX(x), TZ(z)];

    /* 지형 메시 */
    const SEG = GN - 1, tg = new T.PlaneGeometry(X1 - X0, Z1 - Z0, SEG, SEG); tg.rotateX(-Math.PI / 2);
    const pa = tg.attributes.position;
    for (let i = 0; i < pa.count; i++) { const x = pa.getX(i) + (X0 + X1) / 2, z = pa.getZ(i) + (Z0 + Z1) / 2; pa.setXYZ(i, x, hAt(x, z), z); }
    tg.computeVertexNormals();
    const ground = new T.Mesh(tg, new T.MeshStandardMaterial({ map: groundTex, roughness: .95 }));
    ground.receiveShadow = true; ground.name = "ground"; ground.matrixAutoUpdate = false; ground.updateMatrix(); scene.add(ground); K.ground = ground;
    // 지도 밖은 먼 들판 한 장
    const far = new T.Mesh(new T.PlaneGeometry(9000, 9000), new T.MeshBasicMaterial({ color: "#a4b98c" }));
    far.name = "far-ground"; far.rotation.x = -Math.PI / 2; far.position.set((X0 + X1) / 2, -2, (Z0 + Z1) / 2); far.updateMatrix(); far.matrixAutoUpdate = false; scene.add(far); K.farGround = far;

    /* 건물: 벽 한 메시 + 지붕 한 메시(그리기 호출 2번). 정점 색으로 건물마다 색을 다르게 */
    // 외벽 무늬와 종류 고르기는 campus-facades.js(KRPG.facadeKit)
    const FK = K.facadeKit, facade = FK.atlas(TIER);
    // OSM building:colour 의 이름 색(red, gray...)은 원색이라 실제 외벽 재료 색으로 바꾼다
    const MATC = { red: "#a5523e", maroon: "#7d3f33", brown: "#7b5a44", gray: "#9a9890", grey: "#9a9890", silver: "#c4c6c8", white: "#e8e4da", black: "#3e3e3e", yellow: "#d9c27a", orange: "#c98250", beige: "#d8c8a8", tan: "#c9b08a", blue: "#6d86a0", green: "#7f9a7a", pink: "#d4a6a0" };
    const matCol = c => MATC[String(c).toLowerCase()] || c;
    const ROOFC = ["#8a8f93", "#7d8a7b", "#9a9488", "#6f7c86"];
    // 캠퍼스 밖 평지붕: 한국 동네 옥상은 초록 방수 페인트가 많다. 경사 지붕은 기와와 슬레이트 색
    const ROOF_OUT = (window.SCHOOL?.facades?.roof === "gray") ? ["#8a8f93", "#9a9488", "#7f8487"] : ["#5f8f6a", "#6a9a72", "#58866a", "#8a8f93", "#5f8f6a", "#9a9488"];
    const PITCH = ["#4f5a66", "#3f5d7a", "#8a4a3a", "#6b4b3e", "#4a6650", "#5c6168", "#2f4f6f"];
    const SPLIT_BG = renderer.shadowMap.enabled;
    const wp = [], wn = [], wu = [], wc = [], wf = [], rp = [], rn = [], rc = [];
    const wpB = [], wnB = [], wuB = [], wcB = [], wfB = [], rpB = [], rnB = [], rcB = [];
    const blds = []; K.buildings = blds;
    const CELL = 20, grid = new Map(), key = (i, j) => i * 100000 + j;
    const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0) / 4294967296; };
    const col = new T.Color(), tcol = new T.Color();
    // 큰길(차 다니는 길)까지 거리: 상가, 빌라 고르기에 쓴다. 30m 격자에 길 점을 넣어 둔다
    const RG = new Map(), RCELL = 30, rkey = (i, j) => i * 100000 + j;
    for (const r of D.r) if (/primary|secondary|tertiary|trunk|residential|unclassified/.test(r.t) && !r.tu) {
      const big = /primary|secondary|tertiary|trunk/.test(r.t);
      for (let i = 1; i < r.p.length; i++) { const a = r.p[i - 1], c = r.p[i], L = Math.hypot(c[0] - a[0], c[1] - a[1]), n = Math.max(1, Math.ceil(L / 8));
        for (let k = 0; k <= n; k++) { const x = a[0] + (c[0] - a[0]) * k / n, z = a[1] + (c[1] - a[1]) * k / n, kk = rkey(Math.floor(x / RCELL), Math.floor(z / RCELL)); if (!RG.has(kk)) RG.set(kk, []); RG.get(kk).push(x, z, big ? 0 : 6); } }
    }
    const roadD = (x, z) => { let m = 99; const i0 = Math.floor(x / RCELL), j0 = Math.floor(z / RCELL); for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) { const a = RG.get(rkey(i, j)); if (a) for (let k = 0; k < a.length; k += 3) m = Math.min(m, Math.hypot(a[k] - x, a[k + 1] - z) + a[k + 2]); } return m; };
    // 가장 작은 둘레 직사각형(변 방향 중에서): 경사 지붕과 길쭉함 판단
    const obb = p => { let best = null; for (let i = 0; i < p.length; i++) { const a = p[i], c = p[(i + 1) % p.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]); if (L < .5) continue;
        const ux = (c[0] - a[0]) / L, uz = (c[1] - a[1]) / L; let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
        for (const q of p) { const u = q[0] * ux + q[1] * uz, v = -q[0] * uz + q[1] * ux; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
        const A = (u1 - u0) * (v1 - v0); if (!best || A < best.A) best = { A, ux, uz, u0, u1, v0, v1 }; } return best; };
    const count = {};
    const FAR_D = 120, FAR_D2 = FAR_D * FAR_D;
    const campRings = (D.campus || []).filter(r => r && r.length >= 3).map(r => {
      let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
      for (const q of r) { if (q[0] < x0) x0 = q[0]; if (q[0] > x1) x1 = q[0]; if (q[1] < z0) z0 = q[1]; if (q[1] > z1) z1 = q[1]; }
      return { r, x0: x0 - FAR_D, z0: z0 - FAR_D, x1: x1 + FAR_D, z1: z1 + FAR_D };
    });
    const isFarOff = (x, z) => {
      if (!campRings.length) return false;
      for (const c of campRings) {
        if (x < c.x0 || x > c.x1 || z < c.z0 || z > c.z1) continue;
        const r = c.r;
        for (let i = 0; i < r.length; i++) {
          const a = r[i], b = r[(i + 1) % r.length], dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz || 1;
          const t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / L2, 0, 1);
          const ex = a[0] + dx * t - x, ez = a[1] + dz * t - z;
          if (ex * ex + ez * ez <= FAR_D2) return false;
        }
      }
      return true;
    };
    const pipW = (x, z, p) => { let ins = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, zi] = p[i], [xj, zj] = p[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) ins = !ins; } return ins; };
    let _wp = wp, _wn = wn, _wu = wu, _wc = wc, _wf = wf, _rp = rp, _rn = rn, _rc = rc;
    const pushW = (x, y, z, nx, nz, u, v, r, g, b, st, seed) => { _wp.push(x, y, z); _wn.push(nx, 0, nz); _wu.push(u, v); _wc.push(r, g, b); _wf.push(st, seed); };
    D.b.forEach((b, idx) => {
      let p = b.p.slice(); if (p.length < 3) return;
      if (b.lm) return; // 정문처럼 campus-landmarks.js가 실제 모양으로 대신 그리는 OSM 건물(site.json overrides의 lm:1)은 상자로 세우지 않는다
      let area = 0; for (let i = 0; i < p.length; i++) { const a = p[i], c = p[(i + 1) % p.length]; area += a[0] * c[1] - c[0] * a[1]; }
      if (area < 0) p.reverse(); // 바깥을 보는 벽이 되게 한 방향으로
      area = Math.abs(area) / 2;
      let gmin = Infinity, gmax = -Infinity; for (const q of p) { const h = hAt(q[0], q[1]); gmin = Math.min(gmin, h); gmax = Math.max(gmax, h); }
      const y0 = gmin - 0.5, top = gmax + (b.h || 8); let r = hash(String(b.osm || idx));
      let cx = 0, cz = 0; for (const q of p) { cx += q[0]; cz += q[1]; } cx /= p.length; cz /= p.length;
      const ob = obb(p), sideA = ob ? ob.u1 - ob.u0 : 10, sideB = ob ? ob.v1 - ob.v0 : 10, rect = ob ? area / ob.A : 0;
      // OSM 에 겹쳐 그린 건물(같은 자리 두 윤곽, 건물 부분)은 먼저 세운 건물의 외벽을 물려받는다(다르면 같은 면에서 무늬가 깜박이며 섞인다)
      let host = null;
      const gi0 = Math.floor(cx / CELL), gj0 = Math.floor(cz / CELL);
      outerHost: for (let gi = gi0 - 1; gi <= gi0 + 1; gi++) for (let gj = gj0 - 1; gj <= gj0 + 1; gj++) {
        const cell = grid.get(key(gi, gj)); if (!cell) continue;
        for (const H of cell) { const bx = H.box; if (cx >= bx[0] && cx <= bx[2] && cz >= bx[1] && cz <= bx[3] && pipW(cx, cz, H.p)) { host = H; break outerHost; } }
      }
      if (!host) outerNear: for (let gi = gi0 - 1; gi <= gi0 + 1; gi++) for (let gj = gj0 - 1; gj <= gj0 + 1; gj++) {
        const cell = grid.get(key(gi, gj)); if (!cell) continue;
        for (const H of cell) if (Math.abs(H.c[0] - cx) < 3 && Math.abs(H.c[1] - cz) < 3) { host = H; break outerNear; }
      }
      if (host) r = host.r;
      const st = host ? host.style : FK.choose(b, { r, area, h: b.h || 8, roadD: b.in ? 99 : roadD(cx, cz), long: Math.max(sideA, sideB) / Math.max(1, Math.min(sideA, sideB)) });
      const si = FK.IDX[st]; count[st] = (count[st] || 0) + 1;
      // 색: OSM 외벽 색이 있으면 그 색, 없으면 종류별 색 후보. 캠퍼스 밖은 조금 바래게
      col.set(b.col && /^#|^[a-z]+$/.test(b.col) ? matCol(b.col) : FK.tint(st, r, b));
      if (b.col && /^#|^[a-z]+$/.test(b.col) && (st === "brick" || st === "glass")) col.lerp(tcol.set("#ffffff"), .55); // 무늬가 이미 재료 색을 가진 종류는 연하게만
      if (!b.in) col.lerp(tcol.set("#dedad2"), .25);
      const cr = col.r, cg = col.g, cb = col.b, seed = Math.floor(r * 997) / 997;
      const bay = FK.bay(st) * (b.in ? [1, .9, 1.12][Math.floor(r * 31) % 3] : 1), fh = FK.floorH(st);
      const farBg = !b.in && isFarOff(cx, cz);
      const bg = SPLIT_BG && farBg;
      _wp = bg ? wpB : wp; _wn = bg ? wnB : wn; _wu = bg ? wuB : wu; _wc = bg ? wcB : wc; _wf = bg ? wfB : wf;
      _rp = bg ? rpB : rp; _rn = bg ? rnB : rn; _rc = bg ? rcB : rc;
      // 경사 지붕: 캠퍼스 밖 작은 집과 빌라 중 직사각형에 가까운 것(일부는 평지붕 옥상으로 둔다)
      // OSM roof:shape(rs) 가 박공, 모임지붕이면 캠퍼스 안이어도 얹는다. 단독주택(bt house)은 더 자주
      const tagged = /^(gabled|hipped|pyramidal|half-hipped|gambrel|mansard|saltbox)$/.test(b.rs || ""), house = /^(house|detached|semidetached_house|bungalow|farm|hut|cabin)$/.test(b.bt || "");
      const pitched = (!farBg || TIER === "high" || tagged) && ob && rect > .72 && (tagged ? area < 3000 : !b.in && rect > .8 && area < 420 && (b.h || 8) <= 11 && st === "villa" && r * 13 % 1 < (house ? .95 : area < 160 ? .8 : .4));
      // 6m 넘는 건물(캠퍼스 밖은 high 근경만)은 지붕 가장자리에 낮은 난간(파라펫)을 같은 벽 메시에 덧붙인다(그리기 호출 그대로)
      const para = !pitched && (b.h || 8) >= 6 && (b.in || (TIER === "high" && !farBg)) ? (b.in ? .7 : .9) : 0, pr = cr * .8, pg = cg * .8, pb = cb * .8;
      const shp = b.in && !pitched && FK.shape ? FK.shape(b) : null, eave = shp && shp.eave ? Math.min(4, +shp.eave) : 0;
      const cor = eave > 0 || (b.in && !pitched && TIER !== "low" && st !== "glass" && (b.h || 8) >= 6);
      let gp = p, isObbQuad = false;
      if (farBg && p.length > 4 && ob && rect > .72) {
        const { ux, uz, u0, u1, v0, v1 } = ob;
        gp = [
          [u0 * ux - v0 * uz, u0 * uz + v0 * ux],
          [u1 * ux - v0 * uz, u1 * uz + v0 * ux],
          [u1 * ux - v1 * uz, u1 * uz + v1 * ux],
          [u0 * ux - v1 * uz, u0 * uz + v1 * ux]
        ];
        isObbQuad = true;
      }
      let run = 0;
      for (let i = 0; i < gp.length; i++) {
        const a = gp[i], c = gp[(i + 1) % gp.length], dx = c[0] - a[0], dz = c[1] - a[1], L = Math.hypot(dx, dz); if (L < .05) continue;
        const nx = dz / L, nz = -dx / L; // CCW(위에서 볼 때 x 동, z 남) 기준 바깥 법선
        // u: 벽마다 칸 수를 정수로(모서리에서 창이 반쯤 잘리지 않게), v: 땅(gmin)부터 층 수(v < 1 이 1층 칸)
        const u0 = 0, u1 = Math.max(1, Math.round(L / bay)), v0 = (y0 - gmin) / fh, v1 = (top - gmin) / fh; run += L;
        const quad = [[a[0], y0, a[1], u0, v0], [c[0], top, c[1], u1, v1], [c[0], y0, c[1], u1, v0], [a[0], y0, a[1], u0, v0], [a[0], top, a[1], u0, v1], [c[0], top, c[1], u1, v1]];
        for (const q of quad) pushW(q[0], q[1], q[2], nx, nz, q[3], q[4], cr, cg, cb, si, seed);
        if (cor) { // 처마 돌림띠(코니스): 벽에서 0.28m 내민 띠, 모서리는 끝을 늘여 덮는다. 아랫면도 그려 그늘이 지게
          const ex = eave || .28, ox = nx * ex, oz = nz * ex, tx = dx / L * ex, tz = dz / L * ex, ya = top - (eave ? .55 : .45), yb = top + (eave ? para + .1 : .15);
          const A = [a[0] + ox - tx, a[1] + oz - tz], C = [c[0] + ox + tx, c[1] + oz + tz];
          for (const [q, y] of [[A, ya], [C, yb], [C, ya], [A, ya], [A, yb], [C, yb]]) pushW(q[0], y, q[1], nx, nz, 0, 0, cr * .93, cg * .93, cb * .93, -1, 0);
          const a0 = [a[0] - tx, a[1] - tz], c0 = [c[0] + tx, c[1] + tz];
          for (const q of [a0, C, c0, a0, A, C]) { _wp.push(q[0], ya, q[1]); _wn.push(0, -1, 0); _wu.push(0, 0); _wc.push(cr * .6, cg * .6, cb * .6); _wf.push(-1, 0); }
          if (eave) for (const q of [a0, c0, C, a0, C, A]) { _wp.push(q[0], yb, q[1]); _wn.push(0, 1, 0); _wu.push(0, 0); _wc.push(cr * .85, cg * .85, cb * .85); _wf.push(-1, 0); }
        }
        if (para) { // 바깥면과 안쪽면, 무늬 없는 벽(종류 -1)
          const t1 = top + para, out = [[a, top], [c, t1], [c, top], [a, top], [a, t1], [c, t1]];
          for (const [q, y] of out) pushW(q[0], y, q[1], nx, nz, 0, 0, pr, pg, pb, -1, 0);
          for (let k = out.length - 1; k >= 0; k--) { const [q, y] = out[k]; pushW(q[0], y, q[1], -nx, -nz, 0, 0, pr * .85, pg * .85, pb * .85, -1, 0); }
        }
      }
      if (pitched) { // 박공(긴 변 따라 용마루) 또는 모임지붕(정사각형에 가까우면)
        const { ux, uz } = ob, vx = -uz, vz = ux, o = .45; let u0 = ob.u0 - o, u1 = ob.u1 + o, v0 = ob.v0 - o, v1 = ob.v1 + o;
        const along = sideA >= sideB, span = (along ? sideB : sideA), rise = Math.min(tagged ? 6 : 3.2, span * .32);
        const P = (u, v, y) => [u * ux + v * vx, y, u * uz + v * vz];
        const yE = top, yR = top + rise, hip = /hipped|pyramidal/.test(b.rs || "") || (!/gabled/.test(b.rs || "") && Math.max(sideA, sideB) / Math.max(1, span) < 1.35);
        col.set(PITCH[Math.floor(r * 53) % PITCH.length]);
        const tri = (A, B, C, cc) => { const e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
          let n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]; const l = Math.hypot(...n) || 1; n = n.map(v => v / l); if (n[1] < 0) { n = n.map(v => -v); [B, C] = [C, B]; }
          for (const q of [A, C, B]) { _rp.push(q[0], q[1], q[2]); _rn.push(n[0], n[1], n[2]); _rc.push(cc.r, cc.g, cc.b); } };
        const um = (u0 + u1) / 2, vm = (v0 + v1) / 2;
        if (along) { // 용마루가 u 방향
          const ins = hip ? (v1 - v0) / 2 : 0, R0 = P(u0 + ins, vm, yR), R1 = P(u1 - ins, vm, yR), A = P(u0, v0, yE), B = P(u1, v0, yE), C = P(u1, v1, yE), Dd = P(u0, v1, yE);
          tri(A, B, R1, col); tri(A, R1, R0, col); tri(Dd, R0, R1, col); tri(Dd, R1, C, col);
          if (hip) { tri(A, R0, Dd, col); tri(B, C, R1, col); } else { // 박공 벽(무늬 없음)
            for (const [E1, E2, Rr, sgn] of [[P(ob.u0, ob.v0, yE), P(ob.u0, ob.v1, yE), P(ob.u0, vm, yR - .2), -1], [P(ob.u1, ob.v1, yE), P(ob.u1, ob.v0, yE), P(ob.u1, vm, yR - .2), 1]])
              for (const q of [E1, Rr, E2]) pushW(q[0], q[1], q[2], ux * sgn, uz * sgn, 0, 0, cr * .92, cg * .92, cb * .92, -1, 0);
          }
        } else {
          const ins = hip ? (u1 - u0) / 2 : 0, R0 = P(um, v0 + ins, yR), R1 = P(um, v1 - ins, yR), A = P(u0, v0, yE), B = P(u1, v0, yE), C = P(u1, v1, yE), Dd = P(u0, v1, yE);
          tri(A, R0, R1, col); tri(A, R1, Dd, col); tri(B, C, R1, col); tri(B, R1, R0, col);
          if (hip) { tri(A, B, R0, col); tri(Dd, R1, C, col); } else {
            for (const [E1, E2, Rr, sgn] of [[P(ob.u1, ob.v0, yE), P(ob.u0, ob.v0, yE), P(um, ob.v0, yR - .2), -1], [P(ob.u0, ob.v1, yE), P(ob.u1, ob.v1, yE), P(um, ob.v1, yR - .2), 1]])
              for (const q of [E1, Rr, E2]) pushW(q[0], q[1], q[2], vx * sgn, vz * sgn, 0, 0, cr * .92, cg * .92, cb * .92, -1, 0);
          }
        }
      }
      // 평지붕(경사 지붕 집도 벽 위를 막는다)
      const tri = isObbQuad ? [[0, 1, 2], [0, 2, 3]] : T.ShapeUtils.triangulateShape(gp.map(q => new T.Vector2(q[0], q[1])), []);
      col.set(b.rcol && /^#|^[a-z]+$/.test(b.rcol) ? matCol(b.rcol) : b.in ? ROOFC[Math.floor(r * 97) % ROOFC.length] : ROOF_OUT[Math.floor(r * 97) % ROOF_OUT.length]);
      for (const t of tri) for (const k of [t[0], t[2], t[1]]) { _rp.push(gp[k][0], top, gp[k][1]); _rn.push(0, 1, 0); _rc.push(col.r, col.g, col.b); }
      let minx = Infinity, maxx = -Infinity, minz = Infinity, maxz = -Infinity; for (const q of p) { minx = Math.min(minx, q[0]); maxx = Math.max(maxx, q[0]); minz = Math.min(minz, q[1]); maxz = Math.max(maxz, q[1]); }
      const B = { i: idx, b, p, c: [cx, cz], y0, top, box: [minx, minz, maxx, maxz], style: st, pitched: !!pitched, r };
      blds.push(B);
      for (let i = Math.floor(minx / CELL); i <= Math.floor(maxx / CELL); i++) for (let j = Math.floor(minz / CELL); j <= Math.floor(maxz / CELL); j++) {
        const k = key(i, j); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(B);
      }
    });
    K.buildingStyles = { count, names: FK.NAMES };
    function bufGeo(pos, nor, colr, uv) {
      const ge = new T.BufferGeometry(); ge.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); ge.setAttribute("normal", new T.Float32BufferAttribute(nor, 3));
      ge.setAttribute("color", new T.Float32BufferAttribute(colr, 3)); if (uv) ge.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); ge.computeBoundingSphere(); return ge;
    }
    const wgeo = bufGeo(wp, wn, wc, wu); wgeo.setAttribute("fsd", new T.Float32BufferAttribute(wf, 2));
    const wmat = new T.MeshStandardMaterial({ map: facade, vertexColors: true, roughness: .82, metalness: .02 });
    const rmat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .9, side: T.DoubleSide });
    {
      const lowRf = TIER === "low";
      rmat.onBeforeCompile = sh => {
        sh.vertexShader = "varying vec3 vRfW;\nvarying vec3 vRfN;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vRfW = (modelMatrix * vec4(transformed, 1.0)).xyz; vRfN = normalize(mat3(modelMatrix) * objectNormal);");
        sh.fragmentShader = [
          "varying vec3 vRfW; varying vec3 vRfN;",
          "float rfH(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }",
          "float rfN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(rfH(i), rfH(i + vec2(1.0, 0.0)), f.x), mix(rfH(i + vec2(0.0, 1.0)), rfH(i + vec2(1.0, 1.0)), f.x), f.y); }",
          sh.fragmentShader
        ].join("\n").replace("#include <color_fragment>", [
          "#include <color_fragment>",
          " { vec2 rp = vRfW.xz; float n1 = rfN(rp * 0.28)" + (lowRf ? ", n2 = 0.5;" : ", n2 = rfN(rp * 1.85 + 5.1);"),
          "   float flatK = smoothstep(0.7, 0.98, abs(vRfN.y));",
          "   float grain = 0.90 + 0.14 * n1 + 0.06 * n2;",
          "   float seam = 1.0 - 0.05 * flatK * smoothstep(0.92, 0.99, abs(sin(rp.x * 0.42)) * abs(sin(rp.y * 0.42)));",
          "   float weather = mix(1.0, 0.87, smoothstep(0.58, 0.86, n1) * (0.45 + 0.35 * flatK));",
          "   diffuseColor.rgb *= grain * seam * weather; }"
        ].join("\n"));
      };
      rmat.customProgramCacheKey = () => "roof-grain-v1" + (lowRf ? "-l" : "");
    }
    const walls = new T.Mesh(wgeo, wmat);
    const roofs = new T.Mesh(bufGeo(rp, rn, rc), rmat);
    walls.castShadow = roofs.castShadow = renderer.shadowMap.enabled; walls.receiveShadow = roofs.receiveShadow = renderer.shadowMap.enabled;
    walls.matrixAutoUpdate = roofs.matrixAutoUpdate = false; walls.updateMatrix(); roofs.updateMatrix();
    walls.name = "buildings-walls"; roofs.name = "buildings-roofs"; scene.add(walls, roofs);
    let wallsBg = null, roofsBg = null;
    if (wpB.length) {
      const wbGeo = bufGeo(wpB, wnB, wcB, wuB); wbGeo.setAttribute("fsd", new T.Float32BufferAttribute(wfB, 2));
      wallsBg = new T.Mesh(wbGeo, wmat);
      wallsBg.castShadow = wallsBg.receiveShadow = false;
      wallsBg.matrixAutoUpdate = false; wallsBg.updateMatrix();
      wallsBg.name = "buildings-walls-bg"; scene.add(wallsBg);
    }
    if (rpB.length) {
      roofsBg = new T.Mesh(bufGeo(rpB, rnB, rcB), rmat);
      roofsBg.castShadow = roofsBg.receiveShadow = false;
      roofsBg.matrixAutoUpdate = false; roofsBg.updateMatrix();
      roofsBg.name = "buildings-roofs-bg"; scene.add(roofsBg);
    }
    K.buildingMeshes = { walls, roofs, facade };
    if (wallsBg) K.buildingMeshes.wallsBg = wallsBg;
    if (roofsBg) K.buildingMeshes.roofsBg = roofsBg;
    // 밤 창문: 유리 자리에만, 칸마다 해시로 켜짐(셰이더, campus-facades.js). 해 질 녘부터 켜지고 새벽에 꺼진다
    {
      walls.material.emissive = new T.Color("#ffffff"); walls.material.emissiveIntensity = 0;
      // 밤 10시부터 새벽 1시까지 불 켜진 창이 차츰 줄어 절반 남짓만 남는다
      const lateCut = { value: 0 };
      // 해 질 녘과 해 뜰 녘, 해를 마주한 유리창에 해가 금빛으로 비친다(창은 무늬에서 파란 기가 도는 곳, 반사각이 맞을 때만)
      const glint = { value: 0 }, glintDir = { value: new T.Vector3(0, 0, 1) }; K.buildingMeshes.glint = glint;
      FK.patch(walls.material, { uLateCut: lateCut, uGlint: glint, uGlintDir: glintDir, uAtlasN: { value: facade.image.width }, uAtlasMaxLod: { value: facade.image.width > 600 ? 4 : 3 } });
      let et = 0;
      const nightPeak = TIER === "high" ? .98 : TIER === "mid" ? .72 : .62;
      K.onRender(dt => {
        if ((et += dt) < .5) return; et = 0;
        const h = K.clock ? K.clock.hour : 12, glow = Math.max(0, Math.min(1, (h - 18.2) / 1.6, 1), Math.min(1, (6.3 - h) / 1));
        const v = Math.max(0, glow) * nightPeak; if (Math.abs(v - walls.material.emissiveIntensity) > .01) walls.material.emissiveIntensity = v;
        const late = h >= 12 ? Math.max(0, h - 22) / 3 : Math.min(1, (h + 2) / 3); lateCut.value = Math.min(1, late) * .55;
      });
      // 해가 낮을 때만 켠다. 반사 방향은 그릴 때마다 그 카메라 기준으로 바꿔 넣는다(창 반사는 보는 각도에 따라 달라진다)
      K.onRender(() => {
        const sd = K.sunDir, h = K.clock ? K.clock.hour : 12;
        const low = sd ? Math.max(0, Math.min((h - 15.8) / 1, (18.7 - h) / .6, 1)) + Math.max(0, Math.min((h - 5.9) / .5, (8.2 - h) / 1, 1)) : 0;
        glint.value = Math.min(1, low) * .85 * Math.max(0, (K.weather?.light ?? 1) - .45) / .55;
      });
      const syncGlint = (r, s, cam) => { if (glint.value > 0 && K.sunDir) glintDir.value.copy(K.sunDir).transformDirection(cam.matrixWorldInverse); };
      walls.onBeforeRender = syncGlint;
      if (wallsBg) wallsBg.onBeforeRender = syncGlint;
    }

    /* 건물 찾기: 20m 격자 (위에서 건물 생성과 함께 채움) */
    function pip(x, z, p) { let ins = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, zi] = p[i], [xj, zj] = p[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) ins = !ins; } return ins; }
    K.buildingAt = (x, z) => { for (const B of grid.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) || []) if (pip(x, z, B.p)) return B; return null; };
    K.buildingsNear = (x, z, r) => { const out = new Set(); for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) for (const B of grid.get(key(i, j)) || []) out.add(B); return [...out]; };
    // 다각형 가장자리까지 거리
    K.distToBuilding = (B, x, z) => { let m = Infinity; const p = B.p; for (let i = 0; i < p.length; i++) { const a = p[i], c = p[(i + 1) % p.length], dx = c[0] - a[0], dz = c[1] - a[1], L2 = dx * dx + dz * dz || 1, t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / L2, 0, 1); m = Math.min(m, Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z)); } return pip(x, z, p) ? 0 : m; };

    /* 나무: 숲, 공원 면 안에 InstancedMesh 두 개(줄기, 잎) */
    {
      const N = TIER === "low" ? 1200 : TIER === "mid" ? 3000 : 6000, pts = [];
      const zones = D.a.filter(a => /wood|forest|park|garden|scrub/.test(a.t) && a.p.length > 2);
      const zA = zones.map(a => { let s = 0; for (let i = 0; i < a.p.length; i++) { const q = a.p[i], w = a.p[(i + 1) % a.p.length]; s += q[0] * w[1] - w[0] * q[1]; } return Math.abs(s) / 2 * (/wood|forest/.test(a.t) ? 1 : .25); });
      const tot = zA.reduce((s, v) => s + v, 0); let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      zones.forEach((a, zi) => {
        let n = Math.round(N * zA[zi] / tot); let bx = [Infinity, Infinity, -Infinity, -Infinity];
        for (const q of a.p) { bx[0] = Math.min(bx[0], q[0]); bx[1] = Math.min(bx[1], q[1]); bx[2] = Math.max(bx[2], q[0]); bx[3] = Math.max(bx[3], q[1]); }
        for (let t = 0; t < n * 4 && n > 0; t++) { const x = bx[0] + rnd() * (bx[2] - bx[0]), z = bx[1] + rnd() * (bx[3] - bx[1]); if (x < X0 || x > X1 || z < Z0 || z > Z1) continue; if (pip(x, z, a.p) && !K.buildingAt(x, z)) { pts.push([x, z, .7 + rnd() * .6, rnd()]); n--; } }
      });
      const trunk = new T.InstancedMesh(new T.CylinderGeometry(.18, .28, 3, 5), new T.MeshStandardMaterial({ color: "#5b4636", roughness: 1 }), pts.length);
      const leaf = new T.InstancedMesh(new T.IcosahedronGeometry(2.4, 0), new T.MeshStandardMaterial({ color: "#ffffff", roughness: .95, flatShading: true }), pts.length);
      const m = new T.Matrix4(), q = new T.Quaternion(), s = new T.Vector3(), v = new T.Vector3(), cc = new T.Color();
      pts.forEach((t, i) => {
        const y = hAt(t[0], t[1]);
        m.compose(v.set(t[0], y + 1.5 * t[2], t[1]), q, s.set(t[2], t[2], t[2])); trunk.setMatrixAt(i, m);
        m.compose(v.set(t[0], y + 4 * t[2], t[1]), q.setFromAxisAngle(new T.Vector3(0, 1, 0), t[3] * 6), s.set(t[2] * 1.1, t[2] * 1.3, t[2] * 1.1)); leaf.setMatrixAt(i, m); q.identity();
        leaf.setColorAt(i, cc.setHSL(.24 + t[3] * .08, .38, .30 + t[3] * .1));
      });
      trunk.castShadow = leaf.castShadow = TIER === "high"; leaf.receiveShadow = renderer.shadowMap.enabled;
      trunk.matrixAutoUpdate = leaf.matrixAutoUpdate = false; trunk.updateMatrix(); leaf.updateMatrix();
      scene.add(trunk, leaf); K.trees = { trunk, leaf, points: pts };
    }

    /* 그리기 */
    // KAIST와 같은 박자: 한 프레임을 0.05초 이하 조각으로 나눠 고리에 (dt, 끝 시각, 실제 dt)를 준다
    K.fps = 60;
    let lastFrame;
    let shadFrame = 0, shadLastX = 1e9, shadLastY = 1e9, shadLastZ = 1e9, shadSunX = 0, shadSunY = 0, shadSunZ = 0, shadWasOn = true;
    function frame(now) {
      requestAnimationFrame(frame);
      if (document.hidden) return;
      // K.maxFps(예: 휴대폰 배터리 아끼기 30)가 있으면 그보다 빨리 온 화면 갱신은 건너뛴다
      if (K.maxFps && lastFrame != null && now - lastFrame < 1000 / K.maxFps - 4) return;
      const elapsed = lastFrame == null ? 0 : (now - lastFrame) / 1000;
      lastFrame = now;
      if (elapsed > 0) {
        K.fps = K.fps * .95 + (1 / elapsed) * .05;
        const duration = Math.min(.1, elapsed);
        const steps = Math.ceil(duration / .05), dt = duration / steps, wallDt = elapsed / steps;
        for (let i = 1; i <= steps; i++) {
          const end = now - (steps - i) * wallDt * 1000;
          for (const fn of K.frameHooks) { try { fn(dt, end, wallDt); } catch (e) { console.error(e); } }
        }
        for (const fn of K.renderHooks) { try { fn(duration, now, elapsed); } catch (e) { console.error(e); } }
      }
      if (SHADOW_THROTTLE && sun.castShadow) {
        const dx = sun.target.position.x - shadLastX, dy = sun.target.position.y - shadLastY, dz = sun.target.position.z - shadLastZ;
        const dsx = K.sunDir.x - shadSunX, dsy = K.sunDir.y - shadSunY, dsz = K.sunDir.z - shadSunZ;
        if (shadFrame < 4 || (shadFrame & 1) === 0 || dx * dx + dy * dy + dz * dz > 0.25 || dsx * dsx + dsy * dsy + dsz * dsz > 1e-5 || !shadWasOn) {
          renderer.shadowMap.needsUpdate = true;
          shadLastX = sun.target.position.x; shadLastY = sun.target.position.y; shadLastZ = sun.target.position.z;
          shadSunX = K.sunDir.x; shadSunY = K.sunDir.y; shadSunZ = K.sunDir.z;
        }
        shadWasOn = true;
        shadFrame++;
      } else if (SHADOW_THROTTLE) {
        shadWasOn = false;
      }
      renderer.render(scene, camera);
    }
    document.addEventListener("visibilitychange", () => { lastFrame = null; });
    K.start = () => { lastFrame = performance.now(); requestAnimationFrame(frame); };
    for (const fn of K.buildHooks) { try { fn(K); } catch (e) { console.error(e); } }
    return K;
  };
})();
