/* campus-street.js: 정문 스폰 둘레부터 거리 디테일을 세운다. 학교마다 다른 것은 campus.json(OSM 길, 건널목, 버스정류장, 가게)과 SCHOOL 뿐이다.
   - 차도: 아스팔트 띠(세계 좌표 무늬라 겹쳐도 이음매가 없다), 노란 중앙선, 흰 가장자리선, 정지선
   - 인도: 블록 포장 띠와 연석(차도 쪽 턱), 건널목(OSM crossing + 시작 자리 앞), 건널목 끝 점자 블록과 볼라드
   - 소품: 버스정류장 쉼터(OSM bus_stop, 정문 앞은 꼭 하나), 신호등(traffic_signals), 벤치와 휴지통, 자전거 거치대와 자전거,
     건물 입구(유리문, 차양, 디딤판, 화분, 건물 이름판), 가게 앞(차양, 간판, 유리), 교명석, 캠퍼스 안내도(실제 지도를 그린 판)
   그리기 호출: 아스팔트 1, 인도 1, 노면 표시 1, 소품 1, 글자판 1. 휴대폰(low)은 시작 자리 480m 안만 만든다.
   땅 높이는 지형 삼각형과 똑같이 계산해(K.groundY) 띠가 땅에 묻히거나 뜨지 않게 한다.
   ?street=off 로 끈다. API: KRPG.street { counts, groundY, roadWidth } */
(function () {
  "use strict";
  const K = window.KRPG, T = window.THREE, S = window.SCHOOL || {};
  if (!K || !K.onBuilt || !T) return;
  const QS = new URLSearchParams(location.search);
  const L = (ko, en) => window.I18N ? I18N.L(ko, en == null ? ko : en) : ko;
  const LL = a => Array.isArray(a) ? L(a[0], a[1] == null ? a[0] : a[1]) : (a || "");

  // 차로 폭(m). 캔버스에 그린 길(world.js RW)보다 조금 넓게 덮는다
  const WID = { motorway: 14, trunk: 12, primary: 11.5, secondary: 9.5, tertiary: 8.4, residential: 6.6, unclassified: 6.2, service: 5, living_street: 5.2 };
  const roadWidth = t => { if (!t) return 0; const b = t.replace(/_link$/, ""); return WID[b] ? WID[b] * (b === t ? 1 : .75) : 0; };
  K.roadWidth = roadWidth;
  if (QS.get("street") === "off") return;
  const DRIVE = /^(motorway|trunk|primary|secondary|tertiary)(_link)?$|^(residential|unclassified|service|living_street)$/;
  const SIDEW = { primary: 3.2, secondary: 3, tertiary: 2.6, residential: 2, unclassified: 2, trunk: 3.2 };
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const PI = Math.PI;

  K.onBuilt(function () {
    const t0 = performance.now();
    const D = K.D; if (!D || !D.hm) return;
    const LOW = K.tier === "low", MOB = !!K.mobile;
    const [X0, Z0, X1, Z1] = D.bounds, GN = D.hm.n, HV = D.hm.v, BASE = K.BASE || 0;
    // 지형 메시(PlaneGeometry)의 삼각형과 똑같은 높이. 칸마다 (0,1)-(1,0) 대각선으로 나뉜다
    function gY(x, z) {
      const u = clamp((x - X0) / (X1 - X0), 0, 1) * (GN - 1), v = clamp((z - Z0) / (Z1 - Z0), 0, 1) * (GN - 1);
      const c = Math.min(GN - 2, Math.floor(u)), r = Math.min(GN - 2, Math.floor(v)), fu = u - c, fv = v - r, k = r * GN + c;
      const A = HV[k], Dd = HV[k + 1], B = HV[k + GN], C = HV[k + GN + 1];
      return (fu + fv <= 1 ? A + (Dd - A) * fu + (B - A) * fv : C + (B - C) * (1 - fu) + (Dd - C) * (1 - fv)) - BASE;
    }
    K.groundY = gY;
    const ST = S.start || [0, 0], SX = ST[0], SZ = ST[1];
    const R = LOW || MOB ? 480 : K.tier === "high" ? 1e9 : 800, R2 = R * R;
    const near = (x, z, r) => (x - SX) * (x - SX) + (z - SZ) * (z - SZ) < (r ? r * r : R2);
    const inB = (x, z) => x > X0 + 2 && x < X1 - 2 && z > Z0 + 2 && z < Z1 - 2;
    function pip(x, z, p) { let ins = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, zi] = p[i], [xj, zj] = p[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) ins = !ins; } return ins; }
    const campusPolys = (D.campus || []).filter(p => p && p.length > 2);
    const inCampus = (x, z) => !campusPolys.length || campusPolys.some(p => pip(x, z, p));
    const bAt = (x, z) => K.buildingAt ? K.buildingAt(x, z) : null;

    /* ---------- 차도 선분 격자: 다른 차도 위인지, 가장 가까운 차도 ---------- */
    const roads = (D.r || []).map((r, i) => ({ r, i, t: r.t, w: roadWidth(r.t) })).filter(o => o.w && !o.r.tu && o.r.p && o.r.p.length > 1 && DRIVE.test(o.t));
    const CELL = 16, grid = new Map(), key = (i, j) => i * 100003 + j;
    for (const o of roads) {
      const half = o.w / 2;
      for (let i = 1; i < o.r.p.length; i++) {
        const a = o.r.p[i - 1], b = o.r.p[i], seg = { a, b, half, o };
        const gx0 = Math.floor((Math.min(a[0], b[0]) - half - 4) / CELL), gx1 = Math.floor((Math.max(a[0], b[0]) + half + 4) / CELL);
        const gz0 = Math.floor((Math.min(a[1], b[1]) - half - 4) / CELL), gz1 = Math.floor((Math.max(a[1], b[1]) + half + 4) / CELL);
        for (let gx = gx0; gx <= gx1; gx++) for (let gz = gz0; gz <= gz1; gz++) { const k = key(gx, gz); let l = grid.get(k); if (!l) grid.set(k, l = []); l.push(seg); }
      }
    }
    function segInfo(s, x, z) {
      const dx = s.b[0] - s.a[0], dz = s.b[1] - s.a[1], l2 = dx * dx + dz * dz || 1, t = clamp(((x - s.a[0]) * dx + (z - s.a[1]) * dz) / l2, 0, 1);
      return { d: Math.hypot(s.a[0] + dx * t - x, s.a[1] + dz * t - z), t, dx, dz, px: s.a[0] + dx * t, pz: s.a[1] + dz * t };
    }
    // (x,z)가 skip 이 아닌 차도 위(가장자리 + m 안)인가
    function onOther(x, z, skip, m) {
      const l = grid.get(key(Math.floor(x / CELL), Math.floor(z / CELL))); if (!l) return false;
      for (const s of l) { if (s.o === skip) continue; if (segInfo(s, x, z).d < s.half + m) return true; }
      return false;
    }
    function nearestRoad(x, z, maxD, test) {
      let best = null;
      for (let gx = Math.floor((x - maxD) / CELL); gx <= Math.floor((x + maxD) / CELL); gx++) for (let gz = Math.floor((z - maxD) / CELL); gz <= Math.floor((z + maxD) / CELL); gz++) {
        for (const s of grid.get(key(gx, gz)) || []) {
          if (test && !test(s.o)) continue;
          const q = segInfo(s, x, z); if (q.d < maxD && (!best || q.d < best.d)) best = Object.assign(q, { s });
        }
      }
      if (!best) return null;
      const l = Math.hypot(best.dx, best.dz) || 1; best.ux = best.dx / l; best.uz = best.dz / l; best.nx = -best.uz; best.nz = best.ux;
      best.side = (x - best.px) * best.nx + (z - best.pz) * best.nz >= 0 ? 1 : -1; best.half = best.s.half; best.o = best.s.o;
      return best;
    }
    const onFoot = (x, z) => { const r = K.roadAt && K.roadAt(x, z); return r && !DRIVE.test(r.type) ? r.type : null; };

    /* ---------- 텍스처: 아스팔트, 보도블록 ---------- */
    let seed = 1234567; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    function canvasTex(n, draw, rep) {
      const c = document.createElement("canvas"); c.width = c.height = n; draw(c.getContext("2d"), n);
      const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace;
      t.anisotropy = Math.min(LOW ? 2 : 8, K.renderer.capabilities.getMaxAnisotropy()); if (rep) t.repeat.set(rep, rep); return t;
    }
    const asphaltTex = canvasTex(LOW ? 128 : 256, (g, n) => {
      g.fillStyle = "#7a7b7c"; g.fillRect(0, 0, n, n);
      for (let i = 0; i < n * n * .35; i++) { const v = 85 + rnd() * 60 | 0; g.fillStyle = `rgba(${v},${v},${v + 3},${.25 + rnd() * .35})`; g.fillRect(rnd() * n, rnd() * n, 1 + rnd(), 1 + rnd()); }
      for (let i = 0; i < 7; i++) { const x = rnd() * n, y = rnd() * n, r = 10 + rnd() * n * .25, gr = g.createRadialGradient(x, y, 0, x, y, r); const d = rnd() < .5; gr.addColorStop(0, d ? "rgba(40,40,44,.10)" : "rgba(170,170,165,.08)"); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) { g.save(); g.translate(ox, oy); g.fillRect(x - r, y - r, r * 2, r * 2); g.restore(); } }
    });
    const paverTex = canvasTex(LOW ? 128 : 256, (g, n) => {
      // 20x10cm 블록, 2m 한 장 = 10x20 칸, 줄마다 반 칸 어긋남. 회색 바탕에 가끔 붉은 블록
      const cw = n / 10, ch = n / 20;
      g.fillStyle = "#8f8a83"; g.fillRect(0, 0, n, n);
      for (let j = 0; j < 20; j++) for (let i = -1; i < 10; i++) {
        const x = i * cw + (j % 2 ? cw / 2 : 0), y = j * ch, red = rnd() < .035, v = red ? 0 : (rnd() - .5) * 14;
        g.fillStyle = red ? `rgb(${168 + rnd() * 14 | 0},${138 + rnd() * 10 | 0},${126 + rnd() * 8 | 0})` : `rgb(${184 + v | 0},${180 + v | 0},${172 + v | 0})`;
        g.fillRect(x + 1, y + 1, cw - 2, ch - 2);
        g.fillStyle = "rgba(255,255,255,.08)"; g.fillRect(x + 1, y + 1, cw - 2, 1);
      }
    });

    /* ---------- 띠 만들기 ---------- */
    function Strip(uvScale) { this.p = []; this.n = []; this.u = []; this.c = []; this.s = uvScale; }
    Strip.prototype.v = function (x, y, z, nx, ny, nz, c) { this.p.push(x, y, z); this.n.push(nx, ny, nz); if (this.s) this.u.push(x / this.s, z / this.s); if (c) this.c.push(c.r, c.g, c.b); };
    Strip.prototype.quad = function (a, b, c, d, nor, col) { // a b c d 순서(위에서 볼 때 반시계)
      const N = nor || [0, 1, 0];
      // 앞면(반시계)이 N 쪽을 보게 순서를 고른다
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      const f = (uy * vz - uz * vy) * N[0] + (uz * vx - ux * vz) * N[1] + (ux * vy - uy * vx) * N[2];
      for (const q of f >= 0 ? [a, b, c, a, c, d] : [a, c, b, a, d, c]) this.v(q[0], q[1], q[2], N[0], N[1], N[2], col);
    };
    Strip.prototype.mesh = function (mat, name) {
      if (!this.p.length) return null;
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(this.p, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(this.n, 3));
      if (this.u.length) g.setAttribute("uv", new T.Float32BufferAttribute(this.u, 2)); if (this.c.length) g.setAttribute("color", new T.Float32BufferAttribute(this.c, 3));
      g.computeBoundingSphere(); const m = new T.Mesh(g, mat); m.name = name; m.receiveShadow = K.renderer.shadowMap.enabled; m.matrixAutoUpdate = false; K.scene.add(m); return m;
    };
    // 폴리라인을 step 간격으로 촘촘하게(꼭짓점 유지), 각 점의 평균 법선과 마이터 배율
    function dense(p, step) {
      const out = [];
      for (let i = 0; i < p.length - 1; i++) {
        const a = p[i], b = p[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / step));
        for (let k = 0; k < n; k++) out.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n, k === 0 ? i : -1]);
      }
      out.push([p[p.length - 1][0], p[p.length - 1][1], p.length - 1]);
      const N = out.map((q, i) => {
        const a = out[Math.max(0, i - 1)], b = out[Math.min(out.length - 1, i + 1)];
        let dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
        let m = 1;
        if (i > 0 && i < out.length - 1) { const a2 = out[i - 1], b2 = out[i + 1]; let ex = q[0] - a2[0], ez = q[1] - a2[1], el = Math.hypot(ex, ez) || 1; m = 1 / Math.max(.45, (ex / el) * dx + (ez / el) * dz); }
        return [-dz, dx, m];
      });
      return { pts: out, N };
    }

    /* ---------- 소품 합치기(정점 색 메시 하나) ---------- */
    const props = { p: [], n: [], c: [] }, propsS = { p: [], n: [], c: [] }, tpl = new Map(); // propsS: 작은 소품(휴대폰은 150m 밖에서 숨김)
    function T_(k, mk) { let t = tpl.get(k); if (!t) { const g0 = mk(), g = g0.index ? g0.toNonIndexed() : g0; if (!g.attributes.normal) g.computeVertexNormals(); const pa = g.attributes.position.array; let rr = 0; for (let i = 0; i < pa.length; i++) rr = Math.max(rr, Math.abs(pa[i])); t = { p: pa, n: g.attributes.normal.array, r: rr }; tpl.set(k, t); } return t; }
    const box = (w, h, d) => T_(`b${w},${h},${d}`, () => new T.BoxGeometry(w, h, d));
    const cyl = (a, b, h, n) => T_(`c${a},${b},${h},${n}`, () => new T.CylinderGeometry(a, b, h, n || 8));
    const cylO = (a, b, h, n) => T_(`o${a},${b},${h},${n}`, () => new T.CylinderGeometry(a, b, h, n || 8, 1, true)); // 뚜껑 없는 띠(속이 다른 기둥에 가려질 때)
    const disc = (r, n) => T_(`d${r},${n}`, () => new T.CircleGeometry(r, n || 8)); // 앞(+z)만 보이는 원판: 얇은 원기둥 대신(면 1/4)
    const ico = (r, d) => T_(`i${r},${d}`, () => new T.IcosahedronGeometry(r, d || 0));
    const torus = (Rr, r, arc, n, rs) => T_(`t${Rr},${r},${arc},${n}${rs ? "," + rs : ""}`, () => new T.TorusGeometry(Rr, r, rs || 5, n || 10, arc)); // rs: 관 단면 칸(가는 관은 3이면 충분)
    // 위아래 면 없는 상자: 땅에 박히고 꼭대기가 눈높이보다 한참 위거나 아주 가는 기둥(면 12 → 8)
    const boxO = (w, h, d) => T_(`B${w},${h},${d}`, () => { const g = new T.BoxGeometry(w, h, d).toNonIndexed(), q = new T.BufferGeometry(); for (const k of ["position", "normal"]) { const a = g.attributes[k].array; q.setAttribute(k, new T.BufferAttribute(new Float32Array([...a.slice(0, 36), ...a.slice(72)]), 3)); } return q; });
    // 밑면 없는 상자: 땅이나 다른 소품 위에 얹혀 밑이 안 보일 때(면 12 → 10)
    const boxB = (w, h, d) => T_(`U${w},${h},${d}`, () => { const g = new T.BoxGeometry(w, h, d).toNonIndexed(), q = new T.BufferGeometry(); for (const k of ["position", "normal"]) { const a = g.attributes[k].array; q.setAttribute(k, new T.BufferAttribute(new Float32Array([...a.slice(0, 54), ...a.slice(72)]), 3)); } return q; });
    // 아래 반쪽 띠: 주차 차 바퀴처럼 위 반이 차체에 가려질 때(x축으로 눕히면 θ PI~2PI가 아래)
    const cylH = (r, h, n) => T_(`h${r},${h},${n}`, () => new T.CylinderGeometry(r, r, h, n || 4, 1, true, PI, PI));
    const rock = () => T_("rock", () => { const g = new T.DodecahedronGeometry(1, 1); const p = g.attributes.position; const r = i => { const v = Math.sin(Math.round(p.getX(i) * 97) * 12.9898 + Math.round(p.getY(i) * 97) * 78.233 + Math.round(p.getZ(i) * 97) * 37.719) * 43758.5453; return v - Math.floor(v); }; for (let i = 0; i < p.count; i++) { const k = .9 + r(i) * .2; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } g.computeVertexNormals(); return g; });
    // 화분 덤불처럼 작게 쓰는 바위: 면 36개(큰 바위 144개의 1/4)
    const rockS = () => T_("rockS", () => { const g = new T.IcosahedronGeometry(1, 0).toNonIndexed(); /* 20면: 화분 덤불은 작아 12각 36면과 구분이 안 된다 */ const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = Math.sin(Math.round(p.getX(i) * 97) * 12.9898 + Math.round(p.getY(i) * 97) * 78.233 + Math.round(p.getZ(i) * 97) * 37.719) * 43758.5453, k = .9 + (v - Math.floor(v)) * .2; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } g.computeVertexNormals(); return g; });
    const UPV = new T.Vector3(0, 1, 0), M4 = new T.Matrix4(), Mloc = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), V = new T.Vector3(), SC = new T.Vector3(), NM = new T.Matrix3(), col = new T.Color();
    // W: 놓는 자리(x, y, z, yaw). 지역 좌표: x 옆, y 위, z 앞
    function put(t, color, W, p, r, s) {
      E.set((r && r[0]) || 0, (r && r[1]) || 0, (r && r[2]) || 0); Q.setFromEuler(E);
      Mloc.compose(V.set(p[0], p[1], p[2]), Q, SC.set(...(s || [1, 1, 1])));
      M4.compose(V.set(W[0], W[1], W[2]), Q.setFromAxisAngle(UPV, W[3] || 0), SC.set(1, 1, 1)).multiply(Mloc);
      NM.getNormalMatrix(M4); col.set(color); const e = M4.elements, m = NM.elements, sz = (t.r || 1) * Math.max(...(s || [1, 1, 1])), out = sz < .7 ? propsS : props;
      for (let i = 0; i < t.p.length; i += 3) {
        const x = t.p[i], y = t.p[i + 1], z = t.p[i + 2];
        out.p.push(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]);
        let nx = t.n[i], ny = t.n[i + 1], nz = t.n[i + 2];
        const ax = m[0] * nx + m[3] * ny + m[6] * nz, ay = m[1] * nx + m[4] * ny + m[7] * nz, az = m[2] * nx + m[5] * ny + m[8] * nz, l = Math.hypot(ax, ay, az) || 1;
        out.n.push(ax / l, ay / l, az / l); out.c.push(col.r, col.g, col.b);
      }
    }
    const free = (x, z, r) => inB(x, z) && !bAt(x, z) && !(K.buildingsNear && K.buildingsNear(x, z, r).some(B => K.distToBuilding(B, x, z) < r));

    /* ---------- 1. 차도, 인도, 연석, 노면 표시 ---------- */
    const asph = new Strip(6), side = new Strip(2), mark = new Strip(0), curb = new Strip(0);
    const SWC = new T.Color("#ffffff"), MANH = new T.Color("#4a4c4f"), GRATE = new T.Color("#2f3133"), WHITE = new T.Color("#eceae4"), YEL = new T.Color("#e2b43a"), TACT = new T.Color("#e7c23a"), CURB = new T.Color("#bdbab3"), CURBS = new T.Color("#9e9b94");
    const YR = .035, YS = .075, YC = .14; // 차도, 인도, 연석 윗면 높이(땅에서)
    const benchSpots = [], stats = { roads: 0, sidewalkM: 0, crossings: 0, stops: 0, signals: 0, benches: 0, racks: 0, entrances: 0, shops: 0 };
    const nodeCount = new Map(), pk = q => q[0] + "," + q[1];
    for (const o of roads) for (const q of o.r.p) nodeCount.set(pk(q), (nodeCount.get(pk(q)) || 0) + 1);
    const STEP = LOW || MOB ? 6 : 4.5;
    // 들어 올린 차도 자리(3m 칸마다 가장 큰 값). 건널목, 맨홀, 과속방지턱처럼 차도 위에 얹는 것은 rY로 높이를 잡는다
    const LIFT = new Map(), LC = 3;
    const liftMark = (x, z, r, v) => { for (let i = Math.floor((x - r) / LC); i <= Math.floor((x + r) / LC); i++) for (let j = Math.floor((z - r) / LC); j <= Math.floor((z + r) / LC); j++) { const k = key(i, j); if (!(LIFT.get(k) >= v)) LIFT.set(k, v); } };
    const rY = (x, z) => gY(x, z) + (LIFT.get(key(Math.floor(x / LC), Math.floor(z / LC))) || 0);
    K.roadY = rY;
    for (const o of roads) {
      if (!o.r.p.some(q => near(q[0], q[1]) && inB(q[0], q[1]))) continue;
      stats.roads++;
      const { pts, N } = dense(o.r.p, STEP), hw = o.w / 2, base = o.t.replace(/_link$/, "");
      const sw = o.t === base ? SIDEW[base] || 0 : 0;
      const centerYellow = /^(primary|secondary|tertiary|trunk)$/.test(base) ? 2 : /^(residential|unclassified)$/.test(base) ? 1 : 0;
      const edges = /^(primary|secondary|trunk)$/.test(base);
      let swRun = [0, 0], dRun = 17, pRun = 0, poles = [];
      const wantPoles = /^(residential|unclassified|tertiary)$/.test(base);
      // 띠 들어 올리기: 아스팔트 한 칸은 귀퉁이 높이로만 그리므로, 칸 안에 지형 꼭짓점이 솟아 있으면 땅에 그린 옛 길(밝은 색)이 뚫고 나온다.
      // 칸 안 몇 점에서 지형이 띠 평면보다 얼마나 높은지 재서 그 칸의 양 끝 점을 그만큼 올린다(삼각형은 늘리지 않는다)
      // 차로 폭을 3m 안팎 칸 NC개로 나눠 지형 굴곡을 따라가게 하고, 남는 솟음만 들어 올린다
      const lift = new Float32Array(pts.length), NC = Math.max(1, Math.round(o.w / (LOW || MOB ? 4 : 3)));
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1], na = N[i], nb = N[i + 1], cw = hw;
        const P = (q, n, d) => { const x = q[0] + n[0] * d * n[2], z = q[1] + n[1] * d * n[2]; return [x, gY(x, z), z]; };
        let ex = 0;
        for (let c = 0; c < NC; c++) {
        const d0 = c === 0 ? -cw : -hw + 2 * hw * c / NC, d1 = c === NC - 1 ? cw : -hw + 2 * hw * (c + 1) / NC;
        const A = P(a, na, d0), B = P(b, nb, d0), C = P(b, nb, d1), Dd = P(a, na, d1);
        for (let si = 0; si <= 4; si++) for (let ui = 0; ui <= 2; ui++) {
          const s = si / 4, u = ui / 2, x = A[0] + (B[0] - A[0]) * s + (Dd[0] - A[0]) * u + (A[0] - B[0] + C[0] - Dd[0]) * s * u, z = A[2] + (B[2] - A[2]) * s + (Dd[2] - A[2]) * u + (A[2] - B[2] + C[2] - Dd[2]) * s * u;
          const h = s >= u ? A[1] + (B[1] - A[1]) * s + (C[1] - B[1]) * u : A[1] + (C[1] - Dd[1]) * s + (Dd[1] - A[1]) * u; // 대각선 A-C로 나뉜 두 삼각형
          ex = Math.max(ex, gY(x, z) - h);
        }
        }
        ex = Math.min(1.5, ex); lift[i] = Math.max(lift[i], ex); lift[i + 1] = Math.max(lift[i + 1], ex);
      }
      for (let i = 0; i < pts.length; i++) { pts[i].lift = lift[i]; if (lift[i] > .005) liftMark(pts[i][0], pts[i][1], hw + 1, lift[i]); }
      stats.liftMax = Math.max(stats.liftMax || 0, ...lift);
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1], na = N[i], nb = N[i + 1];
        const off = (q, n, d, y) => { const x = q[0] + n[0] * d * n[2], z = q[1] + n[1] * d * n[2]; return [x, gY(x, z) + y + (q.lift || 0), z]; };
        // 아스팔트
        for (let c = 0; c < NC; c++) { const d0 = -hw + 2 * hw * c / NC, d1 = -hw + 2 * hw * (c + 1) / NC; asph.quad(off(a, na, d0, YR), off(b, nb, d0, YR), off(b, nb, d1, YR), off(a, na, d1, YR)); }
        // 아스팔트를 길 가운데 선 주변 아래로 살짝 덮어 내려 경사 이음새가 보이지 않게(양 옆 치마)
        const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, segL = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const other = onOther(mx, mz, o, -0.4);
        // 중앙선(다른 차도와 겹치는 교차로 안에서는 그리지 않는다)
        if (centerYellow && !other && !onOther(mx, mz, o, 1.5)) {
          for (const c of centerYellow === 2 ? [-.16, .16] : [0]) mark.quad(off(a, na, c - .07, YR + .006), off(b, nb, c - .07, YR + .006), off(b, nb, c + .07, YR + .006), off(a, na, c + .07, YR + .006), null, YEL);
          if (edges) for (const sd of [-1, 1]) { const e = sd * (hw - .35); mark.quad(off(a, na, e - .07, YR + .006), off(b, nb, e - .07, YR + .006), off(b, nb, e + .07, YR + .006), off(a, na, e + .07, YR + .006), null, WHITE); }
        }
        // 맨홀(가운데에서 조금 비켜)과 연석 옆 빗물받이, 40m마다(시작 자리 450m 안)
        if ((dRun += segL) > 40 && !other && near(mx, mz, 450)) {
          dRun = 0; const ux = (b[0] - a[0]) / segL, uz = (b[1] - a[1]) / segL, nx = -uz, nz = ux, mo = hw > 3.5 ? 1.6 : .9;
          const cxm = mx + nx * mo, czm = mz + nz * mo, ring = [];
          for (let k = 0; k < 10; k++) { const t = k / 10 * 2 * PI, x = cxm + Math.cos(t) * .34, z = czm + Math.sin(t) * .34; ring.push([x, rY(x, z) + YR + .007, z]); }
          const cy = [cxm, rY(cxm, czm) + YR + .007, czm]; for (let k = 0; k < 10; k++) mark.quad(cy, ring[k], ring[(k + 1) % 10], cy, null, MANH);
          for (const sd of sw ? [-1, 1] : []) { const gx = mx + nx * sd * (hw - .3), gz = mz + nz * sd * (hw - .3), P = (s1, t1) => { const x = gx + ux * s1 + nx * t1, z = gz + uz * s1 + nz * t1; return [x, rY(x, z) + YR + .007, z]; }; mark.quad(P(-.45, -.2), P(.45, -.2), P(.45, .2), P(-.45, .2), null, GRATE); }
          stats.manholes = (stats.manholes || 0) + 1;
        }
        // 캠퍼스 밖 골목, 동네 길은 전봇대(한쪽, 32m마다). 전선은 길이 끝나면 잇는다
        if (wantPoles && !inCampus(mx, mz) && near(mx, mz, LOW || MOB ? 300 : 650) && (pRun += segL) > 32) {
          pRun = 0; const d = hw + (sw ? .18 + .45 : .7), px = mx + (na[0] + nb[0]) / 2 * d, pz = mz + (na[1] + nb[1]) / 2 * d;
          if (free(px, pz, .5) && !onOther(px, pz, o, .2)) poles.push([px, gY(px, pz) + (sw ? YS : 0), pz, Math.atan2(na[0], na[1])]);
          else poles.push(null);
        }
        // 인도와 연석: 건물 안, 다른 차도 위, 지도 밖이면 끊는다
        if (sw) for (const sd of [-1, 1]) {
          const d0 = hw + .18, d1 = hw + .18 + sw, md = sd * (d0 + sw / 2);
          const cx = mx + (na[0] + nb[0]) / 2 * md, cz = mz + (na[1] + nb[1]) / 2 * md;
          const ok = inB(cx, cz) && !bAt(cx, cz) && !bAt(cx + (na[0] * sd) * sw / 2, cz + (na[1] * sd) * sw / 2) && !onOther(cx, cz, o, .2) && !onOther(mx + na[0] * sd * hw, mz + na[1] * sd * hw, o, .1);
          if (!ok) { swRun[sd > 0 ? 1 : 0] = 0; continue; }
          stats.sidewalkM += segL;
          const A = sd > 0 ? [a, na, b, nb] : [b, nb, a, na]; // 바깥 법선이 위를 보게 순서를 맞춘다
          const [p, pn, q, qn] = A;
          side.quad(off(p, pn, sd * (d0 + .18), YS), off(q, qn, sd * (d0 + .18), YS), off(q, qn, sd * d1, YS), off(p, pn, sd * d1, YS), null, SWC);
          // 연석: 윗면, 차도 쪽 옆면, 인도 바깥 옆면
          curb.quad(off(p, pn, sd * d0 - sd * .18, YC), off(q, qn, sd * d0 - sd * .18, YC), off(q, qn, sd * (d0 + .18), YC), off(p, pn, sd * (d0 + .18), YC), null, CURB);
          const fn = [-pn[0] * sd, 0, -pn[1] * sd];
          curb.quad(off(q, qn, sd * (d0 - .18), YR - .02), off(p, pn, sd * (d0 - .18), YR - .02), off(p, pn, sd * (d0 - .18), YC), off(q, qn, sd * (d0 - .18), YC), fn, CURBS);
          const on = [pn[0] * sd, 0, pn[1] * sd];
          curb.quad(off(p, pn, sd * d1, -.05 - (p.lift || 0)), off(q, qn, sd * d1, -.05 - (q.lift || 0)), off(q, qn, sd * d1, YS), off(p, pn, sd * d1, YS), on, CURBS); // 띠를 들어 올린 곳도 바깥 옆면은 땅까지
          // 벤치 자리: 캠퍼스 안이나 시작 자리 250m 안, 이어진 인도 40m마다
          const k = sd > 0 ? 1 : 0; swRun[k] += segL;
          if (swRun[k] > 44 && (inCampus(cx, cz) || near(cx, cz, 250))) {
            swRun[k] = 0; const bd = sd * (d1 - .55), bx = mx + na[0] * bd, bz = mz + na[1] * bd;
            if (!bAt(bx, bz)) benchSpots.push({ x: bx, z: bz, yaw: Math.atan2(-na[0] * sd, -na[1] * sd), y: gY(bx, bz) + YS });
          }
        }
      }
      // 전봇대와 전선(두 가닥, 가운데가 처지게 두 토막)
      for (let i = 0; i < poles.length; i++) {
        const P0 = poles[i]; if (!P0) continue; const W = [P0[0], P0[1], P0[2], P0[3]];
        put(cylO(.13, .17, 9, 7), "#9a968c", W, [0, 4.5, 0]); /* 9m 꼭대기와 땅속 밑면은 안 보여 띠만 */ put(box(1.8, .12, .12), "#6a6a66", W, [0, 8.2, 0]); put(cylO(.28, .28, .7, 8), "#7d7f80", W, [.4, 7.3, .2]); put(disc(.28, 8), "#7d7f80", W, [.4, 6.95, .2], [PI / 2, 0, 0]); // 7m 위 통: 윗면은 안 보여 밑면만
        const P1 = poles[i + 1]; if (!P1) continue;
        for (const ox of [-.75, .75]) {
          const ax = P0[0] + Math.cos(P0[3]) * ox, az = P0[2] - Math.sin(P0[3]) * ox, bx = P1[0] + Math.cos(P1[3]) * ox, bz = P1[2] - Math.sin(P1[3]) * ox;
          const ay = P0[1] + 8.3, by = P1[1] + 8.3, mxw = (ax + bx) / 2, mzw = (az + bz) / 2, myw = (ay + by) / 2 - .6;
          for (const [q0, q1] of [[[ax, ay, az], [mxw, myw, mzw]], [[mxw, myw, mzw], [bx, by, bz]]]) {
            const dx = q1[0] - q0[0], dy = q1[1] - q0[1], dz = q1[2] - q0[2], Lw = Math.hypot(dx, dy, dz); if (Lw < .1) continue;
            const yaw = Math.atan2(dx, dz), pitch = -Math.atan2(dy, Math.hypot(dx, dz));
            put(box(.03, .03, Lw), "#2a2a2a", [(q0[0] + q1[0]) / 2, (q0[1] + q1[1]) / 2, (q0[2] + q1[2]) / 2, yaw], [0, 0, 0], [pitch, 0, 0]);
          }
        }
        stats.poles = (stats.poles || 0) + 1; (K.streetPoles = K.streetPoles || []).push([P0[0], P0[2]]);
      }
      // 길 끝과 갈림목은 둥근 판으로 메운다
      const nodeLift = new Map(); for (const q of pts) if (q[2] >= 0) nodeLift.set(q[2], q.lift || 0);
      for (const q of [o.r.p[0], o.r.p[o.r.p.length - 1]].concat(o.r.p.filter(q => nodeCount.get(pk(q)) > 1))) {
        if (!inB(q[0], q[1])) continue;
        const lq = nodeLift.get(o.r.p.indexOf(q)) || 0, n = 10, ctr = [q[0], gY(q[0], q[1]) + YR - .002 + lq, q[1]];
        for (let k = 0; k < n; k++) {
          const a1 = k / n * 2 * PI, a2 = (k + 1) / n * 2 * PI, p1 = [q[0] + Math.cos(a1) * hw, 0, q[1] + Math.sin(a1) * hw], p2 = [q[0] + Math.cos(a2) * hw, 0, q[1] + Math.sin(a2) * hw];
          p1[1] = gY(p1[0], p1[2]) + YR - .002 + lq; p2[1] = gY(p2[0], p2[2]) + YR - .002 + lq;
          asph.quad(ctr, p2, p1, ctr);
        }
      }
    }

    /* ---------- 1b. 보행로: 캠퍼스 걷는 길도 블록 포장(색만 조금씩 다르게). 차도 위와 건물 안은 건너뛴다 ---------- */
    const FW = { footway: [2.4, "#f3e6d2"], pedestrian: [5, "#efe4d4"], path: [1.8, "#d9c7a6"], cycleway: [2.2, "#d99a86"], steps: [2.2, "#e2ddd4"], track: [3, "#c9b48f"] };
    const FY = .045;
    for (const r of D.r || []) {
      const f = FW[r.t]; if (!f || r.tu || !r.p || r.p.length < 2) continue;
      if (!r.p.some(q => near(q[0], q[1], LOW || MOB ? 360 : R) && inB(q[0], q[1]))) continue;
      const { pts, N } = dense(r.p, STEP), hw = f[0] / 2 + .15, tint = new T.Color(f[1]);
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1], na = N[i], nb = N[i + 1], mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
        if (!inB(mx, mz) || bAt(mx, mz) || onOther(mx, mz, null, .1)) continue;
        const off = (q, n, d) => { const x = q[0] + n[0] * d * n[2], z = q[1] + n[1] * d * n[2]; return [x, gY(x, z) + FY, z]; };
        side.quad(off(a, na, -hw), off(b, nb, -hw), off(b, nb, hw), off(a, na, hw), null, tint);
        stats.footM = (stats.footM || 0) + Math.hypot(b[0] - a[0], b[1] - a[1]);
      }
      // 꺾이는 곳 둥근 판
      for (const q of r.p.slice(1, -1)) { if (!inB(q[0], q[1]) || bAt(q[0], q[1]) || onOther(q[0], q[1], null, .1)) continue; const n = 8, c0 = [q[0], gY(q[0], q[1]) + FY - .003, q[1]];
        for (let k = 0; k < n; k++) { const a1 = k / n * 2 * PI, a2 = (k + 1) / n * 2 * PI, p1 = [q[0] + Math.cos(a1) * hw, 0, q[1] + Math.sin(a1) * hw], p2 = [q[0] + Math.cos(a2) * hw, 0, q[1] + Math.sin(a2) * hw]; p1[1] = gY(p1[0], p1[2]) + FY - .003; p2[1] = gY(p2[0], p2[2]) + FY - .003; side.quad(c0, p2, p1, c0, null, tint); } }
    }


    /* 글자판(아틀라스 하나) */
    const labels = [];
    function label(text, W, p, w, h, opt) { if (!text) return null; const l = Object.assign({ text, W, p, w, h }, opt || {}); labels.push(l); return l; }

    /* ---------- 2. 건널목 ---------- */
    const crossings = [];
    function crossingAt(x, z, why) {
      const nr = nearestRoad(x, z, 9); if (!nr) return;
      if (crossings.some(c => Math.hypot(c.x - nr.px, c.z - nr.pz) < 12)) return;
      const hw = nr.half, ux = nr.ux, uz = nr.uz, nx = nr.nx, nz = nr.nz, cw = hw > 4.5 ? 5 : 4, sw = SIDEW[nr.o.t] || 0;
      crossings.push({ x: nr.px, z: nr.pz, why });
      // 줄무늬: 길 방향으로 긴 막대를 길을 가로질러 0.9m 간격
      for (let d = -hw + .5; d <= hw - .4; d += .9) {
        const c = [nr.px + nx * d, nr.pz + nz * d], h1 = cw / 2, w1 = .25;
        const P = (s, t) => { const xx = c[0] + ux * s + nx * t, zz = c[1] + uz * s + nz * t; return [xx, rY(xx, zz) + YR + .008, zz]; };
        mark.quad(P(-h1, -w1), P(-h1, w1), P(h1, w1), P(h1, -w1), null, WHITE);
      }
      // 큰길은 정지선
      if (hw >= 4) for (const sd of [-1, 1]) {
        const s0 = sd * (cw / 2 + 2.2);
        const P = (s, t) => { const xx = nr.px + ux * s + nx * t, zz = nr.pz + uz * s + nz * t; return [xx, rY(xx, zz) + YR + .008, zz]; };
        const t0 = sd > 0 ? 0 : -hw + .3, t1 = sd > 0 ? hw - .3 : 0;
        mark.quad(P(s0 - .2, t0), P(s0 - .2, t1), P(s0 + .2, t1), P(s0 + .2, t0), null, WHITE);
      }
      // 건널목 양 끝: 점자 블록(노랑)과 볼라드 셋(인도가 있으면 인도 위, 없으면 길가)
      for (const sd of [-1, 1]) {
        const dd = hw + .18 + (sw ? .7 : .6), bx = nr.px + nx * sd * dd, bz = nr.pz + nz * sd * dd;
        if (!inB(bx, bz) || bAt(bx, bz)) continue;
        const y = gY(bx, bz) + (sw ? YS : .01), yaw = Math.atan2(nx * sd, nz * sd);
        const P = (s, t) => { const xx = bx + ux * s + nx * sd * t, zz = bz + uz * s + nz * sd * t; return [xx, gY(xx, zz) + (sw ? YS : .01) + .012, zz]; };
        mark.quad(P(-cw / 2, -.2), P(-cw / 2, .2), P(cw / 2, .2), P(cw / 2, -.2), null, TACT);
        for (const s of [-cw / 2 - .6, cw / 2 + .6, 0]) {
          if (s === 0 && cw < 5) continue;
          const ox = bx + ux * s + nx * sd * .45, oz = bz + uz * s + nz * sd * .45;
          if (bAt(ox, oz)) continue;
          put(cylO(.11, .13, .85, 8), "#5a5f66", [ox, y, oz, yaw], [0, .425, 0]); put(disc(.11, 8), "#5a5f66", [ox, y, oz, yaw], [0, .85, 0], [-PI / 2, 0, 0]); // 밑면은 땅에 묻혀 윗면 원판만
          put(cylO(.115, .115, .07, 8), "#e9e4d6", [ox, y, oz, yaw], [0, .7, 0]);
        }
        // 넓은 길 건널목: 보행 신호기(맞은편을 보게)
        if (hw >= 4) { const px = bx + ux * (cw / 2 + 1.1) + nx * sd * .5, pz = bz + uz * (cw / 2 + 1.1) + nz * sd * .5;
          if (free(px, pz, .3)) { const W = [px, y, pz, Math.atan2(-nx * sd, -nz * sd)];
            put(cyl(.07, .08, 3.1, 8), "#6e747b", W, [0, 1.55, 0]); put(box(.42, .85, .3), "#2b2f33", W, [0, 2.75, .12]);
            put(box(.3, .3, .04), "#e0453a", W, [0, 2.95, .28]); put(box(.3, .3, .04), "#1f4a33", W, [0, 2.55, .28]); } }
      }
      stats.crossings++;
    }
    // 정문 앞: 시작 자리에서 가장 가까운 차도에 건널목 하나는 꼭
    const startRoad = nearestRoad(SX, SZ, 90, o => o.w >= 6);
    if (startRoad) crossingAt(startRoad.px, startRoad.pz, "start");
    const pois = (D.poi || []).filter(q => q.c && inB(q.c[0], q.c[1]) && near(q.c[0], q.c[1]));
    const byNear = (a, b) => Math.hypot(a.c[0] - SX, a.c[1] - SZ) - Math.hypot(b.c[0] - SX, b.c[1] - SZ);
    for (const q of pois.filter(q => q.t === "crossing").sort(byNear).slice(0, LOW ? 40 : 160)) crossingAt(q.c[0], q.c[1], "osm");

    /* ---------- 3. 버스정류장 ---------- */
    const short = LL(S.short) || "";
    const stopList = pois.filter(q => q.t === "bus_stop").sort(byNear).slice(0, LOW ? 8 : 30).map(q => ({ x: q.c[0], z: q.c[1], name: q.en && window.I18N && I18N.lang === "en" ? q.en : q.n }));
    if (startRoad && !stopList.some(s => Math.hypot(s.x - SX, s.z - SZ) < 140)) {
      // 정문 앞 정류장이 지도에 없으면 시작 자리 쪽 길가, 건널목에서 14m 비켜서
      stopList.unshift({ x: startRoad.px + startRoad.ux * 16 + startRoad.nx * startRoad.side * 5, z: startRoad.pz + startRoad.uz * 16 + startRoad.nz * startRoad.side * 5, name: L(short + " 정문", short + " Main Gate") });
    }
    let named = 0; const builtStops = [];
    for (const s of stopList) {
      const nr = nearestRoad(s.x, s.z, 25, o => o.w >= 5); if (!nr) continue;
      const sw = SIDEW[nr.o.t] || 0, d = nr.half + .18 + (sw ? Math.min(sw, 2.6) - .9 : 1.4), sd = nr.side;
      let x = nr.px + nr.nx * sd * d, z = nr.pz + nr.nz * sd * d;
      if (!free(x, z, 1.2) || onOther(x, z, null, .3)) continue;
      const yaw = Math.atan2(-nr.nx * sd, -nr.nz * sd), y = gY(x, z) + (sw ? YS : 0), W = [x, y, z, yaw];
      // 쉼터: 뒤 유리, 옆 유리, 지붕, 기둥, 의자, 표지판
      put(box(4.2, .14, 1.9), "#3e464f", W, [0, 2.62, .1]);
      put(box(4.2, .05, 1.95), "#7aa7c7", W, [0, 2.7, .1]);
      put(box(4.0, 1.9, .05), "#a9c4d4", W, [0, 1.4, -.75]);
      put(box(.05, 1.9, 1.1), "#a9c4d4", W, [-2.0, 1.4, -.2]);
      for (const px of [-2.05, 2.05]) put(box(.09, 2.6, .09), "#4b535c", W, [px, 1.3, -.8]);
      put(box(2.6, .08, .45), "#b98a55", W, [.3, .48, -.48]); put(box(2.6, .4, .05), "#4b535c", W, [.3, .24, -.62]);
      // 노선도 판(흰 바탕에 색 줄 셋과 정류장 점)
      put(box(1.1, 1.3, .04), "#f3f3ef", W, [1.45, 1.45, -.71]);
      ["#2a6fc9", "#3c9a4a", "#d9472f"].forEach((c, k) => { put(box(.9, .05, .02), c, W, [1.45, 1.85 - k * .35, -.68]); for (let j = 0; j < 5; j++) put(box(.06, .06, .02), "#ffffff", W, [1.08 + j * .18, 1.85 - k * .35, -.665]); });
      put(cyl(.05, .05, 3.0, 6), "#5b636c", W, [2.6, 1.5, .55]);
      put(cyl(.33, .33, .06, 16), "#2c6ab1", W, [2.6, 2.85, .55], [PI / 2, 0, 0]);
      label("BUS", W, [2.6, 2.85, .59], .46, .2, { bg: "#2c6ab1", fg: "#ffffff", cell: "bus", back: true, pri: 1 });
      if (named++ < (LOW ? 4 : 10)) label(s.name, W, [0, 2.62, 1.06], 3.4, .36, { bg: "#1e3f6e", fg: "#ffffff", pri: 2 });
      if (named === 1) {
        K.gateStop = { x, z, name: s.name };
        // 정문 정류장: 지붕 끝 학교 색 띠, 옆 유리 광고판(학교 이름), 도착 안내 전광판
        const sc = (S.colors && S.colors.main) || "#1e3f6e";
        put(box(4.24, .2, .06), sc, W, [0, 2.62, .99]);
        put(box(1.3, 1.5, .08), sc, W, [-1.2, 1.35, -.7]);
        label(short, W, [-1.2, 1.6, -.65], 1.0, .34, { bg: sc, fg: "#ffffff", pri: 2.2 });
        put(box(1.4, .3, .12), "#1b1d20", W, [.6, 2.38, .2]);
        label(L("버스 곧 도착", "Bus arriving soon"), W, [.6, 2.38, .265], 1.3, .22, { bg: "#141518", fg: "#ffb43a", back: true, pri: 2.3 });
      }
      // 차도 가장자리 노란 정차 구역(앞뒤 8m)
      {
        const Pm = (a, o) => { const xx = nr.px + nr.ux * a + nr.nx * sd * o, zz = nr.pz + nr.uz * a + nr.nz * sd * o; return [xx, rY(xx, zz) + YR + .006, zz]; };
        const o0 = nr.half - 2.8, o1 = nr.half - .25, w = .1;
        mark.quad(Pm(-8, o0 - w), Pm(8, o0 - w), Pm(8, o0 + w), Pm(-8, o0 + w), null, YEL);
        for (const a of [-8, 8]) mark.quad(Pm(a - w, o0), Pm(a + w, o0), Pm(a + w, o1), Pm(a - w, o1), null, YEL);
      }
      stats.stops++; builtStops.push([x, z]);
    }
    // 쉼터를 못 세운 정류장(멀거나 자리가 좁은 곳)은 표지 기둥만: 파란 판에 버스 모양, 아래 노선 판
    {
      let poles = 0; const pmax = LOW ? 10 : MOB ? 30 : 70;
      for (const q of pois.filter(q => q.t === "bus_stop").sort(byNear)) {
        if (poles >= pmax) break;
        if (!near(q.c[0], q.c[1], LOW || MOB ? 420 : 900) || builtStops.some(b => Math.hypot(b[0] - q.c[0], b[1] - q.c[1]) < 25)) continue;
        const nr = nearestRoad(q.c[0], q.c[1], 25, o => o.w >= 5); if (!nr) continue;
        const sw = SIDEW[nr.o.t] || 0, sd = nr.side, d = nr.half + .18 + (sw ? .55 : .9), x = nr.px + nr.nx * sd * d, z = nr.pz + nr.nz * sd * d;
        if (!free(x, z, .4) || onOther(x, z, null, .1) || bAt(x, z)) continue;
        const W = [x, gY(x, z) + (sw ? YS : 0), z, Math.atan2(nr.ux, nr.uz)];
        put(cyl(.05, .05, 2.9, 6), "#8d949a", W, [0, 1.45, 0]);
        put(box(.05, .62, .62), "#1f5fbf", W, [0, 2.6, 0]);
        for (const fx of [.03, -.03]) { put(box(.02, .22, .36), "#ffffff", W, [fx, 2.62, 0]); put(box(.02, .06, .32), "#1f5fbf", W, [fx * 1.2, 2.66, 0]); put(box(.02, .07, .07), "#1b1c1e", W, [fx * 1.3, 2.49, -.11]); put(box(.02, .07, .07), "#1b1c1e", W, [fx * 1.3, 2.49, .11]); }
        put(box(.04, .7, .42), "#f2f2ee", W, [0, 1.85, 0]);
        for (let k = 0; k < 3; k++) for (const fx of [.025, -.025]) put(box(.02, .08, .3), ["#2f7d4a", "#2c5aa0", "#c8312f"][k], W, [fx, 2.06 - k * .2, 0]);
        poles++; builtStops.push([x, z]); (K.busPoles = K.busPoles || []).push({ x, z, y: W[1] + 1.5, nx: nr.nx * sd, nz: nr.nz * sd });
      }
      stats.busPoles = poles;
    }
    // 정문 앞 정류장 옆 빨간 우체통
    if (builtStops.length) {
      const [bx, bz] = builtStops[0], nr = nearestRoad(bx, bz, 20);
      if (nr) for (const a of [3.2, -3.2, 4.6, -4.6]) {
        const x = bx + nr.ux * a, z = bz + nr.uz * a; if (!free(x, z, .4) || onOther(x, z, null, .2) || bAt(x, z)) continue;
        const W = [x, gY(x, z) + YS, z, Math.atan2(-nr.nx * nr.side, -nr.nz * nr.side)];
        put(box(.5, 1.0, .45), "#d0262d", W, [0, .55, 0]); put(cyl(.25, .25, .5, 10), "#d0262d", W, [0, 1.05, 0], [0, 0, PI / 2], [1, 1, .9]);
        put(box(.36, .03, .02), "#2a1a1a", W, [0, .85, .23]); put(box(.54, .06, .49), "#a51d23", W, [0, .06, 0]);
        put(box(.2, .2, .02), "#ffffff", W, [0, .6, .232]); put(box(.08, .12, .02), "#d0262d", W, [0, .6, .24]);
        K.postBox = { x, z, y: W[1] + .6, nx: Math.sin(W[3]), nz: Math.cos(W[3]) }; break;
      }
    }
    // 정문 둘레 넓은 인도에 콘크리트 화분(키 작은 떨기나무), 24m 남짓마다 번갈아
    {
      let pl = 0; const pmax = LOW ? 12 : 60;
      for (const o of roads) {
        const sw = SIDEW[o.t] || 0; if (sw < 2 || pl >= pmax) continue;
        let acc = 12, k = 0;
        for (let i = 0; i < o.r.p.length - 1 && pl < pmax; i++) {
          const a = o.r.p[i], b = o.r.p[i + 1], Lg = Math.hypot(b[0] - a[0], b[1] - a[1]); if (Lg < 1) continue;
          const ux = (b[0] - a[0]) / Lg, uz = (b[1] - a[1]) / Lg;
          for (let t = 0; t < Lg; t += 3) {
            acc += 3; if (acc < 24) continue;
            const x0 = a[0] + ux * t, z0 = a[1] + uz * t; if (Math.hypot(x0 - SX, z0 - SZ) > (LOW || MOB ? 200 : 320)) continue;
            const sd = k++ % 2 ? 1 : -1, off = o.w / 2 + sw - .55, x = x0 - uz * sd * off, z = z0 + ux * sd * off;
            if (!free(x, z, .9) || onOther(x, z, null, .3) || bAt(x, z) || bAt(x - uz * sd * .8, z + ux * sd * .8)) continue;
            const W = [x, gY(x, z) + YS, z, Math.atan2(ux, uz)];
            put(box(.62, .5, 1.5), "#b8b3a8", W, [0, .25, 0]); put(box(.5, .04, 1.38), "#5a4632", W, [0, .49, 0]);
            for (const zz of [-.45, 0, .45]) put(ico(.32, 0), "#4f7f3c", W, [0, .7, zz], null, [1, .8, 1]);
            if (k % 3 === 0) for (const zz of [-.25, .25]) put(ico(.12, 0), "#d75b8a", W, [.12, .95, zz]);
            pl++; acc = 0; (K.streetPlanters = K.streetPlanters || []).push({ x, z, y: W[1], nx: -uz * sd, nz: ux * sd });
          }
        }
      }
      stats.planters = pl;
    }

    /* ---------- 4. 신호등 ---------- */
    for (const q of pois.filter(q => q.t === "traffic_signals").slice(0, LOW ? 6 : 24)) {
      const nr = nearestRoad(q.c[0], q.c[1], 14, o => o.w >= 6); if (!nr) continue;
      for (const sd of [-1, 1]) {
        const d = nr.half + .6, x = nr.px + nr.nx * sd * d + nr.ux * sd * 8, z = nr.pz + nr.nz * sd * d + nr.uz * sd * 8;
        if (!free(x, z, .6)) continue;
        const W = [x, gY(x, z) + (SIDEW[nr.o.t] ? YS : 0), z, Math.atan2(-nr.nx * sd, -nr.nz * sd)], arm = Math.min(nr.half, 5);
        put(cyl(.11, .14, 5.6, 8), "#6e747b", W, [0, 2.8, 0]);
        put(box(.12, .12, arm), "#6e747b", W, [0, 5.4, arm / 2]);
        put(box(1.25, .38, .32), "#2b2f33", W, [0, 5.15, arm - .2]);
        for (const [i, c] of [["#5a1d1d", -.4], ["#5c4a14", 0], ["#38e07a", .4]].map((v, i) => [i, v])) put(box(.26, .26, .05), c[0], W, [c[1], 5.15, arm - .02]);
        stats.signals++;
      }
    }

    /* ---------- 5. 건물 입구와 이름판 ---------- */
    const Bs = (K.buildings || []).filter(B => B.b.in && near(B.c[0], B.c[1], LOW || MOB ? 420 : 1e9)).sort((a, b) => Math.hypot(a.c[0] - SX, a.c[1] - SZ) - Math.hypot(b.c[0] - SX, b.c[1] - SZ)).slice(0, LOW ? 40 : 160);
    const entrances = [];
    let plates = 0;
    for (const B of Bs) {
      const p = B.p; let best = null;
      for (let i = 0; i < p.length; i++) {
        const a = p[i], c = p[(i + 1) % p.length], dx = c[0] - a[0], dz = c[1] - a[1], Lg = Math.hypot(dx, dz); if (Lg < 6) continue;
        const nx = dz / Lg, nz = -dx / Lg, mx = (a[0] + c[0]) / 2, mz = (a[1] + c[1]) / 2;
        if (bAt(mx + nx * 2, mz + nz * 2)) continue;
        let sc = Math.min(Lg, 30) * .15;
        for (let k = 3; k <= 14; k += 1.5) { const x = mx + nx * k, z = mz + nz * k; const r = K.roadAt && K.roadAt(x, z); if (r) { sc += (DRIVE.test(r.type) ? 6 : 10) - k * .4; break; } if (bAt(x, z)) { sc -= 6; break; } }
        const ds = Math.hypot(SX - mx, SZ - mz) || 1; sc += ((SX - mx) * nx + (SZ - mz) * nz) / ds * 2.5;
        if (!best || sc > best.sc) best = { sc, mx, mz, nx, nz, Lg };
      }
      if (!best) continue;
      const { mx, mz, nx, nz } = best, x = mx + nx * .02, z = mz + nz * .02, y = gY(mx + nx * 1.2, mz + nz * 1.2), yaw = Math.atan2(nx, nz), W = [x, y, z, yaw];
      const hgt = B.top - y; if (hgt < 3.6) continue;
      const roomy = !onOther(mx + nx * 4.5, mz + nz * 4.5, null, .3) && !bAt(mx + nx * 4.5, mz + nz * 4.5);
      const big = roomy && best.Lg > 24 && hgt > 9, dw = big ? 3.6 : 2.4, cw = dw + (big ? 2.6 : 1.8);
      // 큰 입구는 45cm 높은 현관: 앞 계단 두 단, 한쪽에 난간 달린 경사로
      const lift = big && best.Lg > 34 ? .45 : 0, Wd = [x, y + lift, z, yaw], dep = big ? 3.4 : 2.4;
      put(box(dw, 2.5, .14), "#33414e", Wd, [0, 1.25, .04]);
      put(box(dw + .3, .14, .2), "#cfd2d4", Wd, [0, 2.57, .05]);
      for (const sx of [-1, 0, 1]) put(boxO(.09, 2.5, .2), "#cfd2d4", Wd, [sx * dw / 2, 1.25, .05]); // 위는 문틀 들보, 아래는 땅
      put(box(cw, .22, big ? 3 : 2), "#e2e0da", Wd, [0, 3.25, (big ? 3 : 2) / 2]);
      put(box(cw + .02, .06, (big ? 3 : 2) + .02), "#8c9196", Wd, [0, 3.13, (big ? 3 : 2) / 2]);
      if (big) for (const sx of [-1, 1]) put(cyl(.08, .08, 3.15 + lift, 8), "#9aa0a6", W, [sx * (cw / 2 - .3), (3.15 + lift) / 2, 2.7]);
      put(box(cw + .6, .16 + lift, dep), "#c4beb2", W, [0, (.16 + lift) / 2 - .06, dep / 2]);
      let rampSide = 0;
      if (lift) {
        for (let k = 1; k <= 2; k++) put(box(cw + .6, lift * (3 - k) / 3 + .02, .35), "#cbc5b9", W, [0, (lift * (3 - k) / 3) / 2, dep + .35 * (k - .5)]);
        for (const sd of [1, -1]) {
          const rl = lift * 12, x0 = sd * (cw / 2 + .3), cxr = x0 + sd * rl / 2, wx = x + Math.cos(yaw) * (x0 + sd * rl) + nx * .7, wz = z - Math.sin(yaw) * (x0 + sd * rl) + nz * .7;
          if (bAt(wx, wz) || !free(wx + nx * 1.2, wz + nz * 1.2, .3)) continue;
          const ang = Math.atan2(lift, rl) * -sd;
          put(box(rl, .12, 1.4), "#bfb9ad", W, [cxr, lift / 2 - .02, .75], [0, 0, ang]);
          for (let q = 0; q <= 4; q++) { const t = q / 4, px = x0 + sd * rl * t, py = lift * (1 - t); put(box(.05, .9, .05), "#8a9096", W, [px, py + .45, 1.42]); }
          put(box(rl * 1.01, .05, .05), "#8a9096", W, [cxr, lift / 2 + .9, 1.42], [0, 0, ang]);
          rampSide = sd; break;
        }
      }
      for (const sx of [-1, 1]) {
        if (sx === rampSide) continue;
        const px = sx * (cw / 2 + .7), wx = x + Math.cos(yaw) * px + nx * .6, wz = z - Math.sin(yaw) * px + nz * .6;
        if (bAt(wx, wz)) continue;
        put(box(.8, .62, .8), "#8e8b85", W, [px, .31, .6]); put(rockS(), "#55803f", W, [px, .78, .6], null, [.42, .3, .42]);
      }
      const nm = B.b.n && (window.I18N && I18N.lang === "en" && B.b.en ? B.b.en : B.b.n);
      if (nm && plates++ < (LOW ? 20 : 40) && hgt > 4.6) label(nm, Wd, [0, Math.min(hgt - .6 - lift, 4.05), .03], Math.min(cw + 1.2, 7), .62, { bg: "#30353c", fg: "#ffffff", back: false, pri: 4 });
      entrances.push({ x: x + nx * 2.5, z: z + nz * 2.5, B, yaw, lift });
      stats.entrances++;
    }
    K.entrances = entrances;

    /* ---------- 6. 자전거 거치대 ---------- */
    function rack(x, z, yaw, n, bikes, roof) {
      const y = gY(x, z) + .01, W = [x, y, z, yaw];
      for (let i = 0; i < n; i++) { const ox = (i - (n - 1) / 2) * .9; put(torus(.38, .03, PI, 8, 3), "#9aa1a8", W, [ox, .45, 0], [0, PI / 2, 0]); put(box(.06, .45, .06), "#9aa1a8", W, [ox, .22, -.38]); put(box(.06, .45, .06), "#9aa1a8", W, [ox, .22, .38]); }
      put(box(n * .9, .04, .08), "#7f868d", W, [0, .02, 0]);
      for (let i = 0; i < bikes; i++) {
        const ox = (i * 2 - (n - 1) / 2 + .45) * .9; if (Math.abs(ox) > n * .45) continue;
        const c = ["#2b6cb0", "#c0392b", "#2d2d2d", "#e0e0e0", "#2e8b57"][(i + n) % 5];
        for (const wz of [-.52, .52]) put(torus(.33, .035, 2 * PI, 8, 3), "#1f2124", W, [ox + .18, .34, wz], [0, PI / 2, 0]);
        put(box(.05, .05, 1.0), c, W, [ox + .18, .55, 0]); put(box(.05, .45, .05), c, W, [ox + .18, .55, -.18], [.35, 0, 0]);
        put(box(.07, .05, .22), "#222", W, [ox + .18, .82, -.2]); put(box(.5, .04, .04), "#333", W, [ox + .18, .88, .45]);
      }
      if (roof) { // 자전거 보관대 지붕(반투명 판 느낌의 밝은 회색)
        const hx = n * .45 + .25;
        for (const sx of [-hx, hx]) for (const sz of [-.95, .95]) put(box(.07, sz < 0 ? 2.05 : 2.3, .07), "#7d848b", W, [sx, sz < 0 ? 1.03 : 1.15, sz]);
        put(box(hx * 2 + .3, .05, 2.2), "#c3cdd4", W, [0, 2.2, 0], [-.11, 0, 0]);
        put(box(hx * 2 + .3, .08, .08), "#7d848b", W, [0, 2.32, 1.02]);
      }
      stats.racks++; (K.bikeRacks = K.bikeRacks || []).push({ x, z, y: y, nx: Math.sin(yaw), nz: Math.cos(yaw), roof: !!roof });
    }
    for (const a of (D.a || []).filter(a => a.t === "bicycle_parking" && a.p && a.p.length > 2).slice(0, 12)) {
      let cx = 0, cz = 0; for (const q of a.p) { cx += q[0]; cz += q[1]; } cx /= a.p.length; cz /= a.p.length;
      if (!near(cx, cz) || !free(cx, cz, .8)) continue;
      const e = a.p[1][0] - a.p[0][0], f = a.p[1][1] - a.p[0][1]; rack(cx, cz, Math.atan2(e, f), 6, 3, free(cx, cz, 1.6));
    }
    entrances.slice(0, LOW ? 6 : 24).forEach((en, i) => {
      if (i % 2) return; const s = (i % 4 ? 1 : -1), yaw = en.yaw, rx = Math.cos(yaw), rz = -Math.sin(yaw);
      const x = en.x + rx * s * 5.5, z = en.z + rz * s * 5.5; if (!free(x, z, 1.2) || onOther(x, z, null, .5)) return;
      rack(x, z, yaw + PI / 2, 5, 2 + (i % 3), i % 4 === 0 && free(x, z, 1.6) && !onOther(x, z, null, 1.3));
    });

    /* ---------- 7. 벤치, 휴지통 ---------- */
    function bench(x, z, yaw, y) {
      const W = [x, y == null ? gY(x, z) : y, z, yaw];
      for (const sx of [-.75, .75]) { put(box(.07, .45, .5), "#2f3338", W, [sx, .22, 0]); put(box(.07, .5, .06), "#2f3338", W, [sx, .7, -.24], [-.15, 0, 0]); }
      for (const dz of [-.18, -.06, .06, .18]) put(box(1.7, .04, .1), "#a3714a", W, [0, .46, dz]);
      for (const dy of [.62, .78]) put(box(1.7, .1, .035), "#a3714a", W, [0, dy, -.27], [-.15, 0, 0]);
      stats.benches++;
    }
    const maxBench = LOW ? 30 : 120;
    for (const s of benchSpots.sort((a, b) => Math.hypot(a.x - SX, a.z - SZ) - Math.hypot(b.x - SX, b.z - SZ)).slice(0, maxBench)) {
      if (!free(s.x, s.z, .8)) continue; bench(s.x, s.z, s.yaw, s.y);
      if (stats.benches % 2) { const x = s.x + Math.cos(s.yaw) * 1.4, z = s.z - Math.sin(s.yaw) * 1.4; put(cyl(.24, .22, .82, 10), "#3d5a4a", [x, s.y, z, 0], [0, .41, 0]); put(cyl(.26, .26, .06, 10), "#2d3236", [x, s.y, z, 0], [0, .84, 0]); }
    }
    // 캠퍼스 보행로를 따라 벤치(시작 자리 300m 안)
    let fb = 0;
    for (const r of (D.r || []).filter(r => /^(footway|pedestrian|path)$/.test(r.t) && r.p && r.p.length > 1)) {
      if (fb > (LOW ? 12 : 50)) break;
      let run = 20, sd = 1;
      for (let i = 1; i < r.p.length; i++) {
        const a = r.p[i - 1], b = r.p[i], Lg = Math.hypot(b[0] - a[0], b[1] - a[1]); if (!Lg) continue; run += Lg;
        if (run < 48) continue;
        const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2; if (!near(mx, mz, 300) || !inCampus(mx, mz)) continue;
        const nx = -(b[1] - a[1]) / Lg, nz = (b[0] - a[0]) / Lg, x = mx + nx * sd * 2.1, z = mz + nz * sd * 2.1;
        if (!free(x, z, 1) || (K.roadAt && K.roadAt(x, z))) continue;
        run = 0; sd = -sd; bench(x, z, Math.atan2(-nx * -sd, -nz * -sd)); fb++;
      }
    }

    /* ---------- 8. 가게 앞(편의점, 카페, 식당) ---------- */
    const SHOP = { convenience: ["#1f8a4c", "편의점", "Convenience store"], cafe: ["#6b4a2f", "카페", "Cafe"], fast_food: ["#c0392b", "분식", "Snack bar"], restaurant: ["#9b3d2a", "식당", "Restaurant"], ice_cream: ["#d4607a", "아이스크림", "Ice cream"], bakery: ["#b7792f", "빵집", "Bakery"], books: ["#2e5c8a", "서점", "Bookstore"], copyshop: ["#4a6b7c", "복사", "Copy shop"], supermarket: ["#2b7a3d", "마트", "Market"], bank: ["#2a5596", "은행", "Bank"] };
    for (const q of pois.filter(q => SHOP[q.t]).sort(byNear).slice(0, LOW ? 8 : 30)) {
      const cands = K.buildingsNear ? K.buildingsNear(q.c[0], q.c[1], 16) : []; let best = null;
      for (const B of cands) {
        const p = B.p; for (let i = 0; i < p.length; i++) {
          const a = p[i], c = p[(i + 1) % p.length], dx = c[0] - a[0], dz = c[1] - a[1], Lg = Math.hypot(dx, dz); if (Lg < 4.5) continue;
          const t = clamp(((q.c[0] - a[0]) * dx + (q.c[1] - a[1]) * dz) / (Lg * Lg), .5 * 4 / Lg, 1 - .5 * 4 / Lg), px = a[0] + dx * t, pz = a[1] + dz * t, d = Math.hypot(px - q.c[0], pz - q.c[1]);
          const nx = dz / Lg, nz = -dx / Lg; if (bAt(px + nx * 1.5, pz + nz * 1.5)) continue;
          const road = nearestRoad(px + nx * 3, pz + nz * 3, 14) ? -3 : 0;
          if (!best || d + road < best.d) best = { d: d + road, px, pz, nx, nz, Lg, B };
        }
      }
      if (!best || best.d > 18) continue;
      const [cc, ko, en] = SHOP[q.t], yaw = Math.atan2(best.nx, best.nz), x = best.px + best.nx * .03, z = best.pz + best.nz * .03, y = gY(best.px + best.nx, best.pz + best.nz), W = [x, y, z, yaw];
      if (best.B.top - y < 3.8) continue;
      const w = Math.min(best.Lg - 1, 7.5);
      put(box(w, 2.5, .08), "#2e3d4a", W, [0, 1.3, .03]);
      for (let k = 0; k <= Math.floor(w / 1.6); k++) put(box(.07, 2.5, .12), "#d9dbdd", W, [-w / 2 + k * w / Math.floor(w / 1.6), 1.3, .05]);
      put(box(w + .2, .75, .16), cc, W, [0, 3.0, .08]);
      put(box(w + .2, .07, 1.3), cc, W, [0, 2.6, .62], [.32, 0, 0]);
      put(box(w + .2, .07, 1.3), "#f4f1ea", W, [0, 2.585, .62], [.32, 0, 0], [.98, 1, 1]);
      const nm = q.en && window.I18N && I18N.lang === "en" ? q.en : q.n;
      label(nm || L(ko, en), W, [0, 3.0, .17], Math.min(w, 5.5), .55, { bg: cc, fg: "#ffffff", back: false, pri: 3 });
      stats.shops++; (K.streetShops = K.streetShops || []).push({ x: x + best.nx * 2, z: z + best.nz * 2, y: y, nx: best.nx, nz: best.nz });
      // 입간판(A자)과 카페 앞 파라솔 탁자
      { const ax = x + best.nx * 1.6 + Math.cos(yaw) * (w / 2 - .4), az = z + best.nz * 1.6 - Math.sin(yaw) * (w / 2 - .4);
        if (free(ax, az, .3) && !onOther(ax, az, null, .3)) { const W2 = [ax, gY(ax, az) + .07, az, yaw]; for (const sg of [-1, 1]) put(box(.55, .85, .03), sg > 0 ? cc : "#f4f1ea", W2, [0, .42, sg * .12], [-sg * .28, 0, 0]); } }
      if (/cafe|ice_cream|bakery|fast_food/.test(q.t)) for (const k of [-1, 1]) {
        const tx = x + best.nx * 3.2 + Math.cos(yaw) * k * 1.9, tz = z + best.nz * 3.2 - Math.sin(yaw) * k * 1.9; if (!free(tx, tz, 1.2) || onOther(tx, tz, null, .5)) continue;
        const W3 = [tx, gY(tx, tz) + .02, tz, 0];
        put(cyl(.4, .4, .04, 12), "#e8e4da", W3, [0, .74, 0]); put(cyl(.04, .04, .74, 6), "#5b5f63", W3, [0, .37, 0]);
        put(cyl(.03, .03, 2.3, 6), "#e8e4da", W3, [0, 1.15, 0]); put(cyl(.05, 1.25, .45, 8), k > 0 ? cc : "#f0ece2", W3, [0, 2.2, 0]);
        for (let c = 0; c < 3; c++) { const a2 = c / 3 * 2 * PI; put(box(.38, .42, .38), "#7a5a3a", W3, [Math.cos(a2) * .75, .21, Math.sin(a2) * .75]); }
      }
    }

    /* ---------- 9. 정문: 교명석과 캠퍼스 안내도 ---------- */
    const full = LL(S.full) || short;
    const gate = K.campusLandmarks && K.campusLandmarks.list.find(l => l.o && l.o.kind === "gate" && Math.hypot(l.x - SX, l.z - SZ) < 260);
    function spotNear(cx, cz, tries, need) { for (const [ox, oz] of tries) { const x = cx + ox, z = cz + oz; if (free(x, z, need) && !onOther(x, z, null, 1.2) && !(K.roadAt && K.roadAt(x, z) && DRIVE.test(K.roadAt(x, z).type))) return [x, z]; } return null; }
    let stoneAt = null;
    {
      let cand = [];
      if (gate) {
        const ax = Math.cos(gate.yaw), az = -Math.sin(gate.yaw), zx = Math.sin(gate.yaw), zz = Math.cos(gate.yaw), w = (gate.o.w || 14) / 2;
        const inw = ((SX - gate.x) * zx + (SZ - gate.z) * zz) >= 0 ? 1 : -1;
        for (const sd of [1, -1]) for (const o of [7, 10, 14]) for (const f of [6, 9, 4]) cand.push([gate.x - SX + ax * sd * (w + o) + zx * inw * f, gate.z - SZ + az * sd * (w + o) + zz * inw * f]);
      }
      const yw = S.yaw || 0, fx = -Math.sin(yw), fz = -Math.cos(yw), rx = Math.cos(yw), rz = -Math.sin(yw);
      for (const sd of [1, -1]) for (const f of [9, 13, 6, 18]) cand.push([fx * f + rx * sd * 7, fz * f + rz * sd * 7]);
      const at = spotNear(SX, SZ, cand, 3);
      if (at) {
        const yaw = Math.atan2(SX - at[0], SZ - at[1]), y = gY(at[0], at[1]), W = [at[0], y, at[1], yaw];
        put(box(5.6, .4, 2.6), "#8e897f", W, [0, .1, 0]);
        put(rock(), "#a69e90", W, [0, 1.45, 0], null, [2.6, 1.35, 1.0]);
        put(box(4.2, 1.0, .14), "#b3ab9b", W, [0, 1.5, 1.1], [-.05, 0, 0]);
        put(rock(), "#968f82", W, [-2.4, .55, .3], [.4, 1, 0], [.8, .55, .7]);
        put(rock(), "#9c9588", W, [2.6, .45, .1], [.2, 2, .3], [.6, .45, .6]);
        label(full, W, [0, 1.5, 1.25], 3.9, .78, { bg: "#b9b1a2", fg: "#2b2722", serif: true, back: false, pri: 0 });
        stoneAt = at;
      }
    }
    // 안내도: 교명석과 겹치지 않는 시작 자리 옆, 시작 자리를 본다
    let boardAt = null;
    {
      const yw = S.yaw || 0, fx = -Math.sin(yw), fz = -Math.cos(yw), rx = Math.cos(yw), rz = -Math.sin(yw), cand = [];
      for (const sd of [-1, 1]) for (const f of [6, 10, 3, 14]) for (const s of [5, 8]) cand.push([fx * f + rx * sd * s, fz * f + rz * sd * s]);
      const at = spotNear(SX, SZ, cand.filter(c => !stoneAt || Math.hypot(SX + c[0] - stoneAt[0], SZ + c[1] - stoneAt[1]) > 6), 1.6);
      if (at) {
        const yaw = Math.atan2(SX - at[0], SZ - at[1]), W = [at[0], gY(at[0], at[1]), at[1], yaw];
        for (const sx of [-1.45, 1.45]) put(box(.14, 2.8, .14), "#3b4b5e", W, [sx, 1.4, 0]);
        put(box(3.1, 2.05, .12), "#2d3b4c", W, [0, 1.75, 0]); put(box(3.2, .14, .6), "#2d3b4c", W, [0, 2.85, 0]);
        label("@map", W, [0, 1.75, .07], 2.9, 1.82, { cell: "map", back: true, at, pri: 0 }); // 앞뒤 모두 지도(시작 카메라가 어느 쪽에서 보든)
        boardAt = at;
      }
    }

    /* ---------- 10. 주차장: 아스팔트 바닥과 가장자리를 따라 주차 칸 선 ---------- */
    const parkSlots = [];
    // 큰 삼각형은 지형을 따라가게 6m 아래로 쪼갠다
    function fillPoly(poly, strip, y, col) {
      let ar = 0; for (let i = 0; i < poly.length; i++) { const a = poly[i], c = poly[(i + 1) % poly.length]; ar += a[0] * c[1] - c[0] * a[1]; }
      const ring = poly.slice(); if (ring.length > 3 && ring[0][0] === ring[ring.length - 1][0] && ring[0][1] === ring[ring.length - 1][1]) ring.pop();
      let tris; try { tris = T.ShapeUtils.triangulateShape(ring.map(q => new T.Vector2(q[0], q[1])), []); } catch (e) { return; }
      const P = q => [q[0], gY(q[0], q[1]) + y, q[1]];
      const sub = (a, b, c, d) => {
        const lab = Math.hypot(a[0] - b[0], a[1] - b[1]), lbc = Math.hypot(b[0] - c[0], b[1] - c[1]), lca = Math.hypot(c[0] - a[0], c[1] - a[1]), m = Math.max(lab, lbc, lca);
        if (m < 7 || d > 7) { strip.quad(P(a), P(b), P(c), P(a), null, col); return; }
        if (m === lab) { const q = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; sub(a, q, c, d + 1); sub(q, b, c, d + 1); }
        else if (m === lbc) { const q = [(b[0] + c[0]) / 2, (b[1] + c[1]) / 2]; sub(a, b, q, d + 1); sub(a, q, c, d + 1); }
        else { const q = [(c[0] + a[0]) / 2, (c[1] + a[1]) / 2]; sub(a, b, q, d + 1); sub(q, b, c, d + 1); }
      };
      for (const t of tris) sub(ring[t[0]], ring[t[1]], ring[t[2]], 0);
    }
    const lots = (D.a || []).filter(a => a.t === "parking" && a.p && a.p.length > 2).map(a => { let cx = 0, cz = 0; for (const q of a.p) { cx += q[0]; cz += q[1]; } return { a, cx: cx / a.p.length, cz: cz / a.p.length }; })
      .filter(o => near(o.cx, o.cz, LOW || MOB ? 420 : R) && inB(o.cx, o.cz)).sort((a, b) => Math.hypot(a.cx - SX, a.cz - SZ) - Math.hypot(b.cx - SX, b.cz - SZ)).slice(0, LOW ? 12 : 60);
    const asphC = new T.Color("#ffffff");
    let gates = 0;
    for (const { a } of lots) {
      const poly = a.p; if (poly.length > 200) continue;
      // 주차장 바닥은 아스팔트 띠 메시에(같은 재질) 조금 낮게 깐다
      fillPoly(poly, asph, YR - .006);
      let ar = 0; for (let i = 0; i < poly.length; i++) { const p0 = poly[i], c = poly[(i + 1) % poly.length]; ar += p0[0] * c[1] - c[0] * p0[1]; }
      const sgn = ar > 0 ? 1 : -1; let stalls = 0;
      for (let i = 0; i < poly.length; i++) {
        const p0 = poly[i], c = poly[(i + 1) % poly.length], dx = c[0] - p0[0], dz = c[1] - p0[1], Lg = Math.hypot(dx, dz); if (Lg < 7) continue;
        const ux = dx / Lg, uz = dz / Lg, nx = -uz * sgn, nz = ux * sgn; // 안쪽(다각형 방향에 따라)
        const tx = p0[0] + ux * Lg / 2 + nx * 2.5, tz = p0[1] + uz * Lg / 2 + nz * 2.5; const inward = pip(tx, tz, poly) ? 1 : -1;
        for (let s = 1.2; s <= Lg - 1.2; s += 2.5) {
          const x0 = p0[0] + ux * s + nx * inward * .6, z0 = p0[1] + uz * s + nz * inward * .6, x1 = x0 + nx * inward * 5, z1 = z0 + nz * inward * 5;
          if (!pip(x1, z1, poly) || bAt(x0, z0) || bAt(x1, z1) || onOther((x0 + x1) / 2, (z0 + z1) / 2, null, 0)) continue;
          const w = .06, Pm = (x, z, o) => [x + ux * o, rY(x, z) + YR + .006, z + uz * o];
          mark.quad(Pm(x0, z0, -w), Pm(x1, z1, -w), Pm(x1, z1, w), Pm(x0, z0, w), null, WHITE); stalls++;
          if (s + 2.5 <= Lg - 1.2) { const cx = (x0 + x1) / 2 + ux * 1.25, cz = (z0 + z1) / 2 + uz * 1.25; const fx = nx * inward, fz = nz * inward; if ([[1, 1], [1, -1], [-1, 1], [-1, -1]].every(([p, q]) => pip(cx + ux * p * 1.05 + fx * q * 2.3, cz + uz * p * 1.05 + fz * q * 2.3, poly))) parkSlots.push([cx, cz, Math.atan2(fx, fz)]); }
        }
      }
      stats.parking = (stats.parking || 0) + 1; stats.stalls = (stats.stalls || 0) + stalls;
      // 들어오는 곳: 차도에 가장 붙은 변 한 곳에 차단기, 정산기, P 표지
      if (stalls >= 6 && gates < (LOW ? 4 : 24)) {
        let bg = null;
        for (let i = 0; i < poly.length; i++) {
          const p0 = poly[i], c = poly[(i + 1) % poly.length], Lg = Math.hypot(c[0] - p0[0], c[1] - p0[1]);
          for (let s = 1.5; s < Lg - 1.5; s += 2) {
            const x = p0[0] + (c[0] - p0[0]) * s / Lg, z = p0[1] + (c[1] - p0[1]) * s / Lg, nr = nearestRoad(x, z, 9, o => o.w >= 5);
            if (nr && (!bg || nr.d - nr.half < bg.sc)) bg = { x, z, nr, sc: nr.d - nr.half };
          }
        }
        if (bg && bg.sc < 2.5) {
          const { nr } = bg, sd = nr.side, x = bg.x + nr.nx * sd * 1.6, z = bg.z + nr.nz * sd * 1.6;
          if (!bAt(x, z) && !onOther(x, z, null, .3) && free(x, z, .6)) {
            const W = [x, rY(x, z) + YR, z, Math.atan2(-nr.uz, nr.ux)];
            put(box(.34, 1.0, .34), "#e2b21f", W, [-2, .5, 0]); put(box(.4, .08, .4), "#3a3d41", W, [-2, 1.02, 0]);
            for (let k = 0; k < 7; k++) put(box(.5, .09, .06), k % 2 ? "#f4f4f2" : "#c8282d", W, [-1.6 + k * .5, .95, 0]);
            put(box(.08, .7, .08), "#6d7278", W, [1.65, .35, 0]);
            put(box(.55, 1.35, .45), "#5d6670", W, [-2.8, .68, .7 * sd]); put(box(.4, .3, .03), "#9ccbe8", W, [-2.8, 1.05, .7 * sd + .23]);
            put(box(.08, 2.6, .08), "#80868c", W, [-3.6, 1.3, 0]);
            // P 표지(글자 칸을 쓰지 않고 판과 막대로)
            put(box(.62, .62, .05), "#1f5fbf", W, [-3.6, 2.85, 0]);
            for (const zz of [.035, -.035]) { const m = zz > 0 ? 1 : -1, X = o => -3.6 + o * m; put(box(.08, .42, .02), "#ffffff", W, [X(-.1), 2.85, zz]); put(box(.2, .07, .02), "#ffffff", W, [X(-.02), 3.03, zz]); put(box(.2, .07, .02), "#ffffff", W, [X(-.02), 2.86, zz]); put(box(.07, .2, .02), "#ffffff", W, [X(.08), 2.945, zz]); }
            gates++; (K.parkingGates = K.parkingGates || []).push({ x, z, yaw: W[3] });
          }
        }
      }
    }
    stats.parkingGates = gates;

    /* ---------- 10b. 주차된 차(장식, 칸의 절반 남짓) ---------- */
    {
      const CAR = ["#f2f2f0", "#f2f2f0", "#c9ccd0", "#c9ccd0", "#2b2d31", "#2b2d31", "#6f747b", "#24344f", "#8a1f22", "#e9e3d3"];
      const cmax = LOW ? 40 : MOB ? 80 : 220, placedCars = []; let cars = 0;
      parkSlots.sort((a, b) => Math.hypot(a[0] - SX, a[1] - SZ) - Math.hypot(b[0] - SX, b[1] - SZ));
      for (const [x, z, yaw] of parkSlots) {
        if (cars >= cmax) break;
        const h = Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1; if (h < .42) continue;
        if (!free(x, z, 1.2) || entrances.some(e => Math.hypot(e.x - x, e.z - z) < 7) || (K.parkingGates || []).some(g => Math.hypot(g.x - x, g.z - z) < 7) || placedCars.some(p => Math.hypot(p[0] - x, p[1] - z) < (Math.abs(Math.sin(p[2] - yaw)) > .3 ? 4.7 : 2.45))) continue;
        placedCars.push([x, z, yaw]);
        const W = [x, rY(x, z) + YR, z, yaw + (h > .9 ? PI : 0)], c = CAR[Math.floor(h * 97) % CAR.length], suv = h > .78;
        put(box(1.78, suv ? .78 : .62, 4.3), c, W, [0, suv ? .56 : .5, 0]);
        put(box(1.58, suv ? .56 : .5, suv ? 2.7 : 2.2), "#22282f", W, [0, suv ? 1.22 : 1.06, suv ? -.35 : -.2]);
        put(box(1.5, .07, suv ? 2.5 : 1.8), c, W, [0, suv ? 1.5 : 1.31, suv ? -.35 : -.25]);
        for (const sx of [-.82, .82]) for (const sz of [-1.35, 1.35]) { put(cylH(.33, .22, 4), "#1b1c1e", W, [sx, .33, sz], [0, 0, PI / 2]); put(disc(.33, 8), "#1b1c1e", W, [sx * 1.134, .33, sz], [0, sx * PI / 2 / .82, 0]); } // 바퀴: 안쪽 면은 차 밑, 위 반 띠는 차체에 가려 바깥 원판과 아래 반 띠만
        put(box(1.5, .12, .04), "#f4f1e6", W, [0, .62, 2.16]); put(box(1.5, .1, .04), "#b3262b", W, [0, .68, -2.16]);
        cars++; (K.parkedCars = K.parkedCars || []).push({ x, z, yaw: W[3], w: 1.8, l: 4.3 });
      }
      stats.parkedCars = cars;
    }

    /* ---------- 11. 옥상 설비: 계단실, 실외기, 물탱크(캠퍼스 건물) ---------- */
    let roofN = 0;
    for (const B of (K.buildings || []).filter(B => B.b.in && near(B.c[0], B.c[1], LOW || MOB ? 420 : R)).sort((a, b) => Math.hypot(a.c[0] - SX, a.c[1] - SZ) - Math.hypot(b.c[0] - SX, b.c[1] - SZ)).slice(0, LOW ? 30 : 150)) {
      const [x0, z0, x1, z1] = B.box, w = x1 - x0, d = z1 - z0; if (w < 12 || d < 12) continue;
      const h = B.b.h || 8; if (h < 6) continue;
      let sd = Math.floor(((B.c[0] * 13.7 + B.c[1] * 7.3) % 1 + 1) * 1e5); const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
      const inside = (x, z, m) => pip(x, z, B.p) && pip(x + m, z, B.p) && pip(x - m, z, B.p) && pip(x, z + m, B.p) && pip(x, z - m, B.p);
      const top = B.top + .7; // 파라펫 위로 살짝(world.js 파라펫 .7m)
      const yaw = (() => { let best = 0, bl = 0; for (let i = 0; i < B.p.length; i++) { const a = B.p[i], c = B.p[(i + 1) % B.p.length], l = Math.hypot(c[0] - a[0], c[1] - a[1]); if (l > bl) { bl = l; best = Math.atan2(c[0] - a[0], c[1] - a[1]); } } return best; })();
      const items = [["stair", 1], ["ac", 2 + Math.floor(r() * 4)], ["tank", r() < .5 ? 1 : 0], ["vent", 1 + Math.floor(r() * 3)]];
      for (const [kind, n] of items) for (let k = 0; k < n; k++) {
        for (let t = 0; t < 8; t++) {
          const x = x0 + w * (.15 + r() * .7), z = z0 + d * (.15 + r() * .7);
          if (!inside(x, z, kind === "stair" ? 4 : 2.2)) continue;
          const W = [x, B.top - .02, z, yaw];
          if (kind === "stair") { put(box(4.2, 3, 3.2), "#cfcac0", W, [0, 1.5, 0]); put(box(4.5, .25, 3.5), "#9c978d", W, [0, 3.1, 0]); put(box(1.1, 2.1, .08), "#5c646c", W, [0, 1.05, 1.62]); }
          else if (kind === "ac") { put(box(1.3, .9, .8), "#d6d8d6", W, [0, .45, 0]); put(disc(.3, 12), "#5a5f63", W, [0, .905, 0], [-PI / 2, 0, 0]); put(box(1.5, .12, 1), "#8a8e90", W, [0, .06, 0]); }
          else if (kind === "tank") { put(cyl(1.1, 1.1, 2.2, 14), "#8fb3c7", W, [0, 1.6, 0]); for (const sx of [-.7, .7]) put(box(.12, .6, 1.6), "#6b7075", W, [sx, .3, 0]); }
          else { put(cylO(.22, .22, 1.2, 8), "#a9adb0", W, [0, .6, 0]); /* 위는 갓, 아래는 옥상 */ put(cyl(.32, .32, .12, 8), "#8d9194", W, [0, 1.22, 0]); }
          roofN++; break;
        }
      }
    }
    stats.roof = roofN;

    /* ---------- 12. 캠퍼스 담장: 낮은 돌 담 + 쇠 울타리. 길이 지나는 곳(출입구)과 건물은 비운다 ---------- */
    let fenceM = 0;
    for (const poly of campusPolys) {
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i], c = poly[(i + 1) % poly.length], dx = c[0] - a[0], dz = c[1] - a[1], Lg = Math.hypot(dx, dz); if (Lg < .5) continue;
        const yaw = Math.atan2(dx, dz) + PI / 2;
        let prev = 0, prevEnd = null, run = 0; // prev: 1 담장 칸, 2 길 틈
        // 돌 담, 덮개, 가로대 둘은 2.5m 칸마다 따로 두지 않고 끊기지 않은 구간을 한 줄로 잇는다(비탈은 기울여서, 땅이 휘면 끊는다)
        let wr = [];
        const wfits = q => { const f = wr[0]; return wr.every(o => Math.abs(f[1] + (q[1] - f[1]) * (o[0] - f[0]) / (q[0] - f[0] || 1) - o[1]) < .1); };
        const wflush = () => {
          if (!wr.length) return; const f = wr[0], l = wr[wr.length - 1], r0 = f[2], r1 = l[3], L = r1 - r0, k = l[0] > f[0] ? (l[1] - f[1]) / (l[0] - f[0]) : 0, sm = (r0 + r1) / 2;
          const W = [a[0] + dx * sm / Lg, f[1] + k * (sm - f[0]), a[1] + dz * sm / Lg, yaw], len = Math.hypot(L, k * L), R = [0, 0, -Math.atan(k)];
          put(box(len, .55, .32), "#b9b2a5", W, [0, .2, 0], R); put(box(len, .06, .38), "#a49d90", W, [0, .5, 0], R);
          for (const yy of [.75, 1.72]) put(box(len, .05, .05), "#3c4349", W, [0, yy, 0], R); wr = [];
        };
        const pillar = (x, z) => { const W = [x, gY(x, z), z, yaw]; put(box(.7, 2.0, .7), "#a8a196", W, [0, 1.0, 0]); put(box(.86, .14, .86), "#8f897e", W, [0, 2.07, 0]); };
        for (let s = 0; s < Lg; s += 2.5) {
          const e = Math.min(2.5, Lg - s); if (e < .4) { wflush(); continue; }
          const mx = a[0] + dx * (s + e / 2) / Lg, mz = a[1] + dz * (s + e / 2) / Lg;
          if (!near(mx, mz, LOW || MOB ? 380 : R) || !inB(mx, mz)) { prev = 0; wflush(); continue; }
          if (K.waterAt && K.waterAt(mx, mz) != null) { prev = 0; wflush(); continue; } // 바다, 연못 위로는 담장을 세우지 않는다
          const rd = K.roadAt && K.roadAt(mx, mz);
          if (rd || onOther(mx, mz, null, 3)) { if (prev === 1 && prevEnd) pillar(prevEnd[0], prevEnd[1]); prev = 2; wflush(); continue; }
          if (bAt(mx, mz) || (K.buildingsNear && K.buildingsNear(mx, mz, 1.5).some(B => K.distToBuilding(B, mx, mz) < 1.2))) { prev = 0; wflush(); continue; }
          if (prev === 2) pillar(a[0] + dx * s / Lg, a[1] + dz * s / Lg);
          prev = 1; prevEnd = [a[0] + dx * (s + e) / Lg, a[1] + dz * (s + e) / Lg];
          if (++run % 10 === 0) { const W0 = [a[0] + dx * s / Lg, 0, a[1] + dz * s / Lg, yaw]; W0[1] = gY(W0[0], W0[2]); put(box(.42, 1.75, .42), "#b1aa9d", W0, [0, .88, 0]); }
          // 다음 칸이 길이면 이 칸 끝에 기둥을 크게(문기둥 느낌)
          const y = gY(mx, mz), W = [mx, y, mz, yaw];
          put(boxB(.12, 1.35, .12), "#3c4349", W, [-e / 2 + .06, 1.15, 0]); // 밑은 담 위에 얹혀 안 보임
          { const q = [s + e / 2, y, s, s + e]; if (wr.length && !wfits(q)) wflush(); wr.push(q); }
          if (!LOW && near(mx, mz, 260)) { for (let q = .5; q < e; q += .5) put(boxO(.03, 1.0, .03), "#3c4349", W, [-e / 2 + q, 1.24, 0]); } else put(box(e, .95, .02), "#4a5157", W, [0, 1.24, 0]);
          fenceM += e;
        }
        wflush();
      }
    }
    stats.fenceM = Math.round(fenceM);

    /* ---------- 13. 랜드마크 둘레 포장 광장 ---------- */
    const waterA = (D.a || []).filter(a => /water|basin|reservoir|fountain/.test(a.t) && a.p);
    for (const lm of (K.campusLandmarks && K.campusLandmarks.list) || []) {
      if (!lm.o || lm.o.kind === "gate" || lm.o.kind === "ship" || !near(lm.x, lm.z)) continue;
      const rr = Math.min(14, Math.max(5, lm.r || 8)), ring = [];
      for (let k = 0; k < 20; k++) { const a1 = k / 20 * 2 * PI; ring.push([lm.x + Math.cos(a1) * rr, lm.z + Math.sin(a1) * rr]); }
      if (ring.some(q => bAt(q[0], q[1]))) continue;
      if (lm.o.kind === "fountain" || waterA.some(a => ring.some(q => pip(q[0], q[1], a.p)) || pip(lm.x, lm.z, a.p))) continue; // 물 위(연못 분수)는 광장을 깔지 않는다
      fillPoly(ring, side, FY + .004, new T.Color("#e8dccb"));
      (K.noGrass = K.noGrass || []).push([lm.x, lm.z, rr + .3]); K.grassDirty = true;
      // 광장 가장자리 화강석 테두리, 둘레 벤치와 볼라드 조명, 이름 표석
      for (let k = 0; k < ring.length; k++) {
        const a = ring[k], c = ring[(k + 1) % ring.length], ya = gY(a[0], a[1]) + FY, yc = gY(c[0], c[1]) + FY;
        const ox = (a[0] - lm.x) / rr, oz = (a[1] - lm.z) / rr, qx = (c[0] - lm.x) / rr, qz = (c[1] - lm.z) / rr;
        curb.quad([a[0], ya + .12, a[1]], [c[0], yc + .12, c[1]], [c[0] - qx * .35, yc + .12, c[1] - qz * .35], [a[0] - ox * .35, ya + .12, a[1] - oz * .35], [0, 1, 0], CURB);
        curb.quad([a[0], ya - .05, a[1]], [c[0], yc - .05, c[1]], [c[0], yc + .12, c[1]], [a[0], ya + .12, a[1]], [ox, 0, oz], CURBS);
      }
      let sd = Math.floor(((lm.x * 7.1 + lm.z * 3.3) % 1 + 1) * 1e5); const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
      const a0 = rnd() * 2 * PI;
      for (let k = 0; k < 4; k++) {
        const ang = a0 + k * PI / 2, bx = lm.x + Math.cos(ang) * (rr - 1.4), bz = lm.z + Math.sin(ang) * (rr - 1.4);
        if (!free(bx, bz, .8)) continue;
        const W = [bx, gY(bx, bz) + FY, bz, Math.atan2(lm.x - bx, lm.z - bz)];
        put(box(1.8, .08, .45), "#b98a55", W, [0, .46, 0]); put(box(1.8, .42, .06), "#b98a55", W, [0, .72, -.22]);
        for (const sx of [-.75, .75]) put(box(.08, .46, .45), "#4b535c", W, [sx, .23, 0]);
        const lx = lm.x + Math.cos(ang + PI / 4) * (rr - .6), lz = lm.z + Math.sin(ang + PI / 4) * (rr - .6);
        if (free(lx, lz, .3)) { const W2 = [lx, gY(lx, lz) + FY, lz, 0]; put(cyl(.1, .12, .8, 8), "#3c4148", W2, [0, .4, 0]); put(cyl(.11, .11, .14, 8), "#f3e7c2", W2, [0, .74, 0]); }
      }
      const nm = LL(lm.name);
      if (nm && !LOW) {
        const ang = Math.atan2(SZ - lm.z, SX - lm.x), px = lm.x + Math.cos(ang) * (rr - 2.4), pz = lm.z + Math.sin(ang) * (rr - 2.4);
        if (free(px, pz, .6)) {
          const W = [px, gY(px, pz) + FY, pz, Math.atan2(Math.cos(ang), Math.sin(ang))];
          put(box(1.3, .7, .3), "#5d5a55", W, [0, .35, 0]);
          label(nm, W, [0, .4, .16], 1.15, .3, { bg: "#5d5a55", fg: "#f1ead8", pri: 3.6, serif: true });
        }
      }
      stats.plazas = (stats.plazas || 0) + 1;
    }
    // 시작 자리가 잔디 한가운데(차도, 보행로에서 먼 곳)면 둥근 포장 마당과 가까운 차도까지 이어지는 길을 깐다
    {
      const nrS = nearestRoad(SX, SZ, 30), foot = onFoot(SX, SZ), gap = nrS ? nrS.d - nrS.half - (SIDEW[nrS.o.t] || 0) - .6 : 99;
      // 주차장, 운동장 면에 걸치지 않게 반지름을 줄인다
      const hard = (D.a || []).filter(a => /parking|pitch|track|stadium|water|basin/.test(a.t) && a.p && a.p.length > 2);
      let rr = Math.min(8, gap);
      const hitHard = r0 => { for (let k = 0; k < 16; k++) { const a1 = k / 16 * 2 * PI, x = SX + Math.cos(a1) * r0, z = SZ + Math.sin(a1) * r0; if (hard.some(a => pip(x, z, a.p))) return true; } return hard.some(a => pip(SX, SZ, a.p)); };
      while (rr >= 4.5 && hitHard(rr)) rr -= .5;
      if (rr >= 4.5 && !foot && !bAt(SX, SZ)) {
        const ring = []; for (let k = 0; k < 24; k++) { const a1 = k / 24 * 2 * PI; ring.push([SX + Math.cos(a1) * rr, SZ + Math.sin(a1) * rr]); }
        if (!ring.some(q => bAt(q[0], q[1]))) {
          fillPoly(ring, side, FY + .003, new T.Color("#ddd6c8"));
          (K.noGrass = K.noGrass || []).push([SX, SZ, rr + .3]); K.grassDirty = true;
          for (let k = 0; k < ring.length; k++) {
            const a = ring[k], c = ring[(k + 1) % ring.length], ya = gY(a[0], a[1]) + FY, yc = gY(c[0], c[1]) + FY, ox = (a[0] - SX) / rr, oz = (a[1] - SZ) / rr, qx = (c[0] - SX) / rr, qz = (c[1] - SZ) / rr;
            curb.quad([a[0], ya + .08, a[1]], [c[0], yc + .08, c[1]], [c[0] - qx * .3, yc + .08, c[1] - qz * .3], [a[0] - ox * .3, ya + .08, a[1] - oz * .3], [0, 1, 0], CURB);
            curb.quad([a[0], ya - .05, a[1]], [c[0], yc - .05, c[1]], [c[0], yc + .08, c[1]], [a[0], ya + .08, a[1]], [ox, 0, oz], CURBS);
          }
          for (let k = 0; k < 6; k++) { const ang = k / 6 * 2 * PI + .3, lx = SX + Math.cos(ang) * (rr - .7), lz = SZ + Math.sin(ang) * (rr - .7); if (free(lx, lz, .3)) { const W2 = [lx, gY(lx, lz) + FY, lz, 0]; put(cyl(.1, .12, .8, 8), "#3c4148", W2, [0, .4, 0]); put(cyl(.11, .11, .14, 8), "#f3e7c2", W2, [0, .74, 0]); } }
          const nr = nearestRoad(SX, SZ, 90);
          if (nr) {
            const dx = nr.px - SX, dz = nr.pz - SZ, dl = Math.hypot(dx, dz), ux = dx / dl, uz = dz / dl, L0 = rr - .5, L1 = dl - nr.half - .2, w = 1.6;
            if (L1 > L0 + 1) {
              let ok = true; for (let t = L0; t < L1; t += 2) if (bAt(SX + ux * t, SZ + uz * t)) ok = false;
              if (ok) for (let t = L0; t <= L1; t += 2) (K.noGrass = K.noGrass || []).push([SX + ux * t, SZ + uz * t, w + .2]);
              if (ok) fillPoly([[SX + ux * L0 - uz * w, SZ + uz * L0 + ux * w], [SX + ux * L1 - uz * w, SZ + uz * L1 + ux * w], [SX + ux * L1 + uz * w, SZ + uz * L1 - ux * w], [SX + ux * L0 + uz * w, SZ + uz * L0 - ux * w]], side, FY + .002, new T.Color("#d6cfc1"));
            }
          }
          stats.spawnPlaza = 1;
        }
      }
    }
    // 셔틀 정류장 자리(vehicles.js K.vehicles.stops)가 잔디 위면 길가에서 정류장 뒤까지 포장 바닥
    {
      let sp = 0;
      for (const st of ((K.vehicles && K.vehicles.stops) || []).slice(0, LOW ? 6 : 16)) {
        if (!near(st.x, st.z) || onFoot(st.x, st.z) || bAt(st.x, st.z)) continue;
        const nr = nearestRoad(st.x, st.z, 12); if (!nr) continue;
        const d0 = nr.half - .8, d1 = nr.d + 1.8; if (d1 - d0 < 1.2) continue;
        const sd = nr.side, P = (a, o) => [nr.px + nr.ux * a + nr.nx * sd * o, nr.pz + nr.uz * a + nr.nz * sd * o];
        const quad = [P(-4.5, d0), P(4.5, d0), P(4.5, d1), P(-4.5, d1)]; if (quad.some(q => bAt(q[0], q[1]))) continue;
        fillPoly(quad, side, FY + .002, new T.Color("#d9d2c4"));
        for (let a = -4; a <= 4; a += 2) { const c = P(a, (d0 + d1) / 2); (K.noGrass = K.noGrass || []).push([c[0], c[1], Math.max(1.3, (d1 - d0) / 2 + .2)]); }
        K.grassDirty = true; sp++;
      }
      stats.shuttlePads = sp;
    }
    // 안심 비상벨 기둥: 회색 기둥 위 CCTV 두 대와 경광등, 허리 높이 노란 비상벨 함(정문 정류장, 시작 마당, 정문 가까운 정류장과 주차장 입구)
    {
      const spots = [];
      if (builtStops.length) spots.push([builtStops[0][0], builtStops[0][1], 5]);
      if (stats.spawnPlaza) spots.push([SX, SZ, 9]);
      for (const b of builtStops.slice(1)) spots.push([b[0], b[1], 5]);
      for (const g of (K.parkingGates || [])) spots.push([g.x, g.z, 4]);
      let eb = 0; const emax = LOW ? 4 : MOB ? 8 : 16, done = [];
      for (const [cx, cz, rad] of spots) {
        if (eb >= emax) break;
        if (!near(cx, cz, LOW || MOB ? 300 : 600) || done.some(q => Math.hypot(q[0] - cx, q[1] - cz) < 40)) continue;
        for (let k = 0; k < 8; k++) {
          const a = k / 8 * 2 * PI + .4, x = cx + Math.cos(a) * rad, z = cz + Math.sin(a) * rad;
          if (!free(x, z, .5) || onOther(x, z, null, .3) || bAt(x, z) || (K.noGrass || []).some(c => c[2] < 9 && Math.hypot(c[0] - x, c[1] - z) < c[2] - .4)) continue;
          const nr = nearestRoad(x, z, 30); if (nr && nr.d < nr.half + .3) continue;
          const fx = nr ? -nr.nx * nr.side : cx - x, fz = nr ? -nr.nz * nr.side : cz - z, W = [x, gY(x, z) + (onFoot(x, z) ? YS : FY), z, Math.atan2(fx, fz)];
          put(box(.36, .12, .36), "#8e8b84", W, [0, .06, 0]);
          put(cyl(.07, .09, 4.2, 8), "#9aa0a6", W, [0, 2.2, 0]);
          put(box(.34, .62, .2), "#f2c230", W, [0, 1.25, .14]); put(box(.3, .1, .02), "#2a2b2e", W, [0, 1.48, .245]);
          put(cyl(.07, .07, .04, 10), "#d8262c", W, [0, 1.2, .25], [PI / 2, 0, 0]); put(box(.26, .05, .02), "#ffffff", W, [0, 1.04, .245]);
          put(cyl(.05, .07, .14, 8), "#e53a2f", W, [0, 1.63, .14]);
          put(box(.06, .06, .7), "#9aa0a6", W, [0, 4.05, .3]); put(box(.06, .06, .7), "#9aa0a6", W, [0, 4.05, -.3]);
          for (const dz of [.62, -.62]) { put(box(.14, .13, .3), "#eef0f0", W, [0, 3.95, dz]); put(cyl(.05, .05, .03, 8), "#1b1c1e", W, [0, 3.95, dz + Math.sign(dz) * .16], [PI / 2, 0, 0]); }
          put(cyl(.09, .11, .16, 8), "#d23a2f", W, [0, 4.4, 0]); put(cyl(.06, .06, .05, 8), "#6a6e73", W, [0, 4.5, 0]);
          eb++; done.push([cx, cz]); (K.streetBells = K.streetBells || []).push({ x, z, y: W[1] + 1.2, nx: Math.sin(W[3]), nz: Math.cos(W[3]) }); break;
        }
      }
      stats.emergencyBells = eb;
    }
    // 공유 전동 킥보드: 정문 정류장, 가까운 정류장, 시작 자리 가까운 입구 앞 인도에 두세 대씩 살짝 기울어 서 있다
    {
      const spots = builtStops.slice(0, 4).map(b => [b[0], b[1], 6]).concat(entrances.slice(0, LOW ? 3 : 10).filter((e, i) => i % 2 === 0).map(e => [e.x, e.z, 3.5]));
      const COLS = ["#2fb36b", "#f0c43a", "#e0733a", "#3b8fd8"];
      let ks = 0, grp = 0; const kmax = LOW ? 6 : MOB ? 12 : 30;
      for (const [cx, cz, rad] of spots) {
        if (ks >= kmax) break;
        for (let k = 0; k < 10; k++) {
          const a = k / 10 * 2 * PI + grp, x = cx + Math.cos(a) * rad, z = cz + Math.sin(a) * rad;
          if (!free(x, z, 1) || onOther(x, z, null, .3) || bAt(x, z) || (K.streetBells || []).some(b => Math.hypot(b.x - x, b.z - z) < 2)) continue;
          const nr = nearestRoad(x, z, 25); if (nr && nr.d < nr.half + .5) continue;
          const yaw0 = nr ? Math.atan2(nr.ux, nr.uz) : a, n = 2 + ((grp * 7 + k) % 2), colr = COLS[(grp + k) % COLS.length], y0 = gY(x, z) + (onFoot(x, z) ? YS : FY);
          for (let j = 0; j < n && ks < kmax; j++) {
            const off = (j - (n - 1) / 2) * .62, W = [x + Math.sin(yaw0) * off, y0, z + Math.cos(yaw0) * off, yaw0 + PI / 2 + (j % 2 ? .12 : -.08)], tilt = [0, 0, .12];
            put(box(.17, .05, .95), "#2b2d31", W, [0, .12, 0], tilt); put(box(.15, .015, .8), "#5a5d62", W, [0, .152, .02], tilt);
            put(box(.18, .06, .3), colr, W, [0, .13, -.5], tilt);
            for (const wz of [.47, -.47]) put(cyl(.1, .1, .05, 10), "#1d1e20", W, [0, .1, wz], [0, 0, PI / 2]);
            put(box(.05, 1.0, .05), colr, W, [-.07, .65, .44], [-.12, 0, .12]); put(box(.5, .04, .04), "#2b2d31", W, [-.13, 1.14, .48], [0, 0, .12]);
            put(box(.08, .06, .06), "#f5f5f0", W, [-.12, 1.06, .49], [0, 0, .12]);
            ks++;
          }
          (K.streetScooters = K.streetScooters || []).push({ x, z, y: y0 + .6, nx: Math.sin(yaw0), nz: Math.cos(yaw0) }); grp++; break;
        }
      }
      stats.scooters = ks;
    }
    // 길가 현수막: 정문 둘레 차도 옆 풀밭이나 인도 끝에 기둥 둘과 천(동아리 모집, 축제 알림 느낌의 색 띠), 35m 남짓마다
    {
      let hb = 0; const hmax = LOW ? 4 : MOB ? 8 : 16, PAL = [["#ffffff", "#1f5fbf", "#e8b73a"], ["#fff4d6", "#d2452f", "#2b2d31"], ["#eaf6ee", "#2f8f57", "#1f3f6e"], ["#f6ecff", "#7a4fc2", "#e0733a"], [(S.colors && S.colors.main) || "#1e3f6e", "#ffffff", (S.colors && (S.colors.accent || S.colors.sub)) || "#e8b73a"]];
      const sorted = roads.filter(o => o.w >= 6).map(o => ({ o, d: Math.min(...o.r.p.map(q => Math.hypot(q[0] - SX, q[1] - SZ))) })).sort((a, b) => a.d - b.d).slice(0, 6);
      for (const { o } of sorted) {
        const p = o.r.p; let acc = 17;
        for (let i = 0; i < p.length - 1 && hb < hmax; i++) {
          const a = p[i], c = p[i + 1], dx = c[0] - a[0], dz = c[1] - a[1], Lg = Math.hypot(dx, dz); if (Lg < .1) continue;
          const ux = dx / Lg, uz = dz / Lg;
          for (let t = 0; t < Lg && hb < hmax; t += 1) {
            if ((acc += 1) < 35) continue;
            const mx = a[0] + ux * t, mz = a[1] + uz * t; if (!near(mx, mz, 260)) continue;
            const sd = (hb + i) % 2 ? 1 : -1, off = o.w / 2 + (SIDEW[o.t] || 0) + 1.6, x = mx - uz * sd * off, z = mz + ux * sd * off;
            const e1x = x + ux * 1.6, e1z = z + uz * 1.6, e2x = x - ux * 1.6, e2z = z - uz * 1.6;
            if (!free(x, z, 1.2) || !free(e1x, e1z, .3) || !free(e2x, e2z, .3) || onOther(x, z, null, .4) || onOther(e1x, e1z, null, .2) || onOther(e2x, e2z, null, .2) || (K.noGrass || []).some(q => Math.hypot(q[0] - x, q[1] - z) < q[2] + 1) || [[x, z], [e1x, e1z], [e2x, e2z], [x + uz * sd * 1.5, z - ux * sd * 1.5]].some(q => onFoot(q[0], q[1]) || bAt(q[0], q[1]))) continue;
            const W = [x, Math.min(gY(e1x, e1z), gY(e2x, e2z)), z, Math.atan2(uz * sd, -ux * sd)], pal = PAL[(hb * 3 + i) % PAL.length];
            for (const px of [-1.6, 1.6]) put(cyl(.035, .04, 2.6, 6), "#7d8389", W, [px, 1.3, 0]);
            put(box(3.1, .85, .02), pal[0], W, [0, 2.05, 0]);
            put(box(3.1, .16, .025), pal[1], W, [0, 2.4, 0]); put(box(3.1, .06, .025), pal[2], W, [0, 1.7, 0]);
            for (let k = 0; k < 5; k++) put(box(.32 + (k * 37 % 5) * .06, .16, .026), pal[1], W, [-1.1 + k * .55, 2.05, 0]);
            put(box(1.6, .08, .026), pal[2], W, [-.4, 1.86, 0]);
            for (const px of [-1.6, 1.6]) for (const py of [2.45, 1.65]) put(box(.08, .03, .03), "#e9e6df", W, [px * .985, py, 0]);
            hb++; acc = 0; (K.streetBanners = K.streetBanners || []).push({ x, z, y: W[1] + 2, nx: Math.sin(W[3]), nz: Math.cos(W[3]) });
          }
        }
      }
      stats.banners = hb;
    }

    /* ---------- 14. 길안내 표지판: 캠퍼스 보행로 갈림목에 가까운 건물 셋(방향 화살표 + 이름) ---------- */
    {
      const deg = new Map(), at = new Map();
      for (const r of D.r || []) if (/^(footway|pedestrian|path|living_street|service|residential|unclassified)$/.test(r.t) && r.p) for (const q of r.p) { const k = pk(q); deg.set(k, (deg.get(k) || 0) + 1); at.set(k, q); }
      const named = (K.buildings || []).filter(B => B.b.in && B.b.n && B.b.n.length < 14);
      const nodes = [...deg].filter(([k, n]) => n >= 3).map(([k]) => at.get(k)).filter(q => inCampus(q[0], q[1]) && near(q[0], q[1], LOW || MOB ? 300 : 650))
        .sort((a, b) => Math.hypot(a[0] - SX, a[1] - SZ) - Math.hypot(b[0] - SX, b[1] - SZ));
      const placed = [], maxSign = LOW ? 4 : 14;
      for (const q of nodes) {
        if (placed.length >= maxSign) break;
        if (placed.some(p => Math.hypot(p[0] - q[0], p[1] - q[1]) < 90)) continue;
        // 갈림목 옆 빈자리(길 밖)
        let spot = null; for (let k = 0; k < 12 && !spot; k++) { const a1 = k / 12 * 2 * PI, x = q[0] + Math.cos(a1) * 4, z = q[1] + Math.sin(a1) * 4; if (free(x, z, 1) && !(K.roadAt && K.roadAt(x, z))) spot = [x, z]; }
        if (!spot) continue;
        const cand = named.map(B => ({ B, d: Math.hypot(B.c[0] - spot[0], B.c[1] - spot[1]), a: Math.atan2(B.c[0] - spot[0], B.c[1] - spot[1]) })).filter(o => o.d > 50 && o.d < 450).sort((a, b) => a.d - b.d);
        const pick = []; for (const o of cand) { if (pick.length >= 3) break; if (pick.some(p => Math.abs(Math.atan2(Math.sin(p.a - o.a), Math.cos(p.a - o.a))) < .6)) continue; if (pick.some(p => p.B.b.n === o.B.b.n)) continue; pick.push(o); }
        if (pick.length < 2) continue;
        const y = gY(spot[0], spot[1]);
        put(cyl(.06, .07, 3.1, 8), "#4b5560", [spot[0], y, spot[1], 0], [0, 1.55, 0]);
        put(cyl(.11, .11, .14, 8), "#4b5560", [spot[0], y, spot[1], 0], [0, 3.12, 0]);
        pick.forEach((o, i) => {
          const W = [spot[0], y, spot[1], o.a - PI / 2], h = 2.75 - i * .42, nm = (window.I18N && I18N.lang === "en" && o.B.b.en) || o.B.b.n;
          // 판(길쭉한 상자, 끝을 화살표처럼 뾰족하게) - 앞뒤 글자
          put(box(1.55, .32, .05), "#24496e", W, [.85, h, 0]);
          put(box(.24, .24, .05), "#24496e", W, [1.62, h, 0], [0, 0, PI / 4]);
          label(nm, W, [.82, h, .03], 1.4, .26, { bg: "#24496e", fg: "#ffffff", back: true, pri: 3.5 });
        });
        placed.push(spot); stats.signs = (stats.signs || 0) + 1; (K.streetSigns = K.streetSigns || []).push(spot);
      }
    }

    /* ---------- 15. 건물 둘레 포장(물받이 띠), 모서리 빗물 홈통, 길가 소화전 ---------- */
    {
      const AW_ = 1.1, AY = FY + .006, APC = new T.Color("#d3d0c8"), PLC = new T.Color("#8f8c86");
      let aprons = 0, pipes = 0, gasN = 0;
      const nearB = (K.buildings || []).filter(B => near(B.c[0], B.c[1], LOW || MOB ? 360 : R)).sort((a, b) => Math.hypot(a.c[0] - SX, a.c[1] - SZ) - Math.hypot(b.c[0] - SX, b.c[1] - SZ)).slice(0, LOW ? 50 : 260);
      for (const B of nearB) {
        const p = B.p, n = p.length; if (!p || n < 3) continue;
        // 바깥 법선 방향: 가장 긴 변의 가운데에서 확인
        let li = 0, ll = 0; for (let i = 0; i < n; i++) { const a = p[i], c = p[(i + 1) % n], l = Math.hypot(c[0] - a[0], c[1] - a[1]); if (l > ll) { ll = l; li = i; } }
        if (ll < 3) continue;
        let sg = 1; { const a = p[li], c = p[(li + 1) % n], nx = (c[1] - a[1]) / ll, nz = -(c[0] - a[0]) / ll; if (pip((a[0] + c[0]) / 2 + nx * .3, (a[1] + c[1]) / 2 + nz * .3, p)) sg = -1; }
        const en = []; for (let i = 0; i < n; i++) { const a = p[i], c = p[(i + 1) % n], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1; en.push([sg * (c[1] - a[1]) / l, -sg * (c[0] - a[0]) / l]); }
        const plinth = B.b.in && B.top - gY(B.c[0], B.c[1]) > 5;
        const vn = p.map((q, i) => { const e0 = en[(i + n - 1) % n], e1 = en[i]; let x = e0[0] + e1[0], z = e0[1] + e1[1]; const l = Math.hypot(x, z) || 1; x /= l; z /= l; const m = 1 / Math.max(.5, x * e1[0] + z * e1[1]); return [x * m, z * m]; });
        for (let i = 0; i < n; i++) {
          const a = p[i], c = p[(i + 1) % n], na = vn[i], nc = vn[(i + 1) % n], L = Math.hypot(c[0] - a[0], c[1] - a[1]); if (L < .5) continue;
          const k = Math.max(1, Math.ceil(L / 4));
          for (let s = 0; s < k; s++) {
            const t0 = s / k, t1 = (s + 1) / k;
            const P = (t, o) => { const x = a[0] + (c[0] - a[0]) * t + (na[0] + (nc[0] - na[0]) * t) * o, z = a[1] + (c[1] - a[1]) * t + (na[1] + (nc[1] - na[1]) * t) * o; return [x, gY(x, z) + AY, z]; };
            const mo = P((t0 + t1) / 2, AW_ * .7);
            if (bAt(mo[0], mo[2]) || onOther(mo[0], mo[2], null, 0)) continue;
            side.quad(P(t0, -.06), P(t1, -.06), P(t1, AW_), P(t0, AW_), null, APC);
            // 1층 아래 돌 띠(물막이 화강석), 벽에서 3cm 나와서
            if (plinth) { const a0 = P(t0, .03), a1 = P(t1, .03); curb.quad([a0[0], a0[1] - .15, a0[2]], [a1[0], a1[1] - .15, a1[2]], [a1[0], a1[1] + .5, a1[2]], [a0[0], a0[1] + .5, a0[2]], [en[i][0], 0, en[i][1]], PLC); }
          }
        }
        aprons++;
        // 빗물 홈통: 볼록한 모서리 하나 건너 하나, 3층 이상
        const h = B.top - gY(B.c[0], B.c[1]); if (!B.b.in || h < 7 || pipes > (LOW ? 60 : 400)) continue;
        for (let i = 0; i < n; i += 2) {
          const e0 = en[(i + n - 1) % n], e1 = en[i]; if (e0[0] * e1[0] + e0[1] * e1[1] > .7) continue; // 거의 곧은 꼭짓점 건너뜀
          const q = p[i], x = q[0] + vn[i][0] * .09, z = q[1] + vn[i][1] * .09; if (bAt(x, z)) continue;
          const y = gY(x, z), hh = B.top - y;
          put(cyl(.065, .065, 1, 6), "#9a9fa3", [x, y, z, 0], [0, hh / 2, 0], null, [1, hh, 1]);
          put(box(.2, .12, .2), "#8a8f93", [x, y, z, 0], [0, hh - .1, 0]);
          put(box(.16, .1, .32), "#8a8f93", [x, y, z, Math.atan2(vn[i][0], vn[i][1])], [0, .08, .12]);
          pipes++;
        }
        // 가스 계량기와 노란 가스관: 가장 긴 변이 아닌 옆 변 하나(입구에서 떨어진 곳)
        if (gasN < (LOW ? 12 : 90)) for (let j = 1; j < n; j++) {
          const i = (li + j) % n, a = p[i], c = p[(i + 1) % n], Lg = Math.hypot(c[0] - a[0], c[1] - a[1]); if (Lg < 8) continue;
          const t = .25 + ((i * 7) % 5) * .1, ex = en[i][0], ez = en[i][1], x = a[0] + (c[0] - a[0]) * t + ex * .2, z = a[1] + (c[1] - a[1]) * t + ez * .2;
          if (bAt(x + ex * .3, z + ez * .3) || onOther(x, z, null, .3) || entrances.some(e => Math.hypot(e.x - x, e.z - z) < 6)) continue;
          const W = [x, gY(x, z), z, Math.atan2(ex, ez)];
          put(box(.5, .62, .26), "#a7acaf", W, [0, 1.05, .02]); put(box(.3, .16, .02), "#e8eef0", W, [0, 1.12, .16]);
          put(cyl(.035, .035, 1, 6), "#e0b21c", W, [-.12, .37, .05], null, [1, .74, 1]);
          put(cyl(.035, .035, 1, 6), "#e0b21c", W, [.14, 2.1, .05], null, [1, 1.5, 1]);
          put(cyl(.035, .035, 1, 6), "#e0b21c", W, [.14 + .6, 2.85, .05], [0, 0, PI / 2], [1, 1.2, 1]);
          gasN++; (K.gasMeters = K.gasMeters || []).push({ x, z, y: W[1], nx: ex, nz: ez }); break;
        }
      }
      stats.gas = gasN;
      // 소화전: 차도 가장자리 인도 위, 100m 남짓마다
      let hyd = 0; const hmax = LOW ? 10 : 50, hyds = [];
      for (const r of D.r || []) {
        const rw = roadWidth(r.t); if (!rw || r.tu || !r.p || !DRIVE.test(r.t)) continue;
        let acc = 37;
        for (let i = 0; i < r.p.length - 1 && hyd < hmax; i++) {
          const a = r.p[i], b = r.p[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1) continue;
          const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
          for (let s = 0; s < L; s += 4) {
            acc += 4; if (acc < 105) continue;
            const x0 = a[0] + ux * s, z0 = a[1] + uz * s; if (!near(x0, z0, LOW || MOB ? 360 : 650)) continue;
            const sd = (hyd % 2) ? 1 : -1, x = x0 - uz * sd * (rw / 2 + .55), z = z0 + ux * sd * (rw / 2 + .55);
            if (!free(x, z, .8) || onOther(x, z, null, 0) || hyds.some(h => Math.hypot(h[0] - x, h[1] - z) < 60)) continue;
            const W = [x, gY(x, z) + YS, z, Math.atan2(-uz * sd, ux * sd)];
            put(cylO(.13, .15, .62, 10), "#c62a2a", W, [0, .31, 0]); // 위는 테, 아래는 땅
            put(cyl(.17, .17, .08, 10), "#c62a2a", W, [0, .62, 0]);
            put(cyl(.1, .14, .14, 10), "#e0b83a", W, [0, .72, 0]);
            for (const sx of [-1, 1]) { put(cylO(.06, .06, .14, 8), "#c62a2a", W, [sx * .17, .42, 0], [0, 0, PI / 2]); put(disc(.06, 8), "#c62a2a", W, [sx * .24, .42, 0], [0, sx * PI / 2, 0]); } // 안쪽 끝은 몸통 속
            put(cyl(.075, .075, .1, 8), "#e0b83a", W, [0, .42, .17], [PI / 2, 0, 0]);
            hyds.push([x, z]); hyd++; acc = 0;
          }
        }
      }
      stats.aprons = aprons; stats.downpipes = pipes; stats.hydrants = hyd;
    }

    // 도로명 로마자(국어의 로마자 표기법 기본 규칙만: 받침 이어 읽기, ㄹ 동화, 로/길/대로 붙임표). big: 큰길이면 끝 "대로"를 daero로
    function roma(s, big) {
      const I = ["g", "kk", "n", "d", "tt", "r", "m", "b", "pp", "s", "ss", "", "j", "jj", "ch", "k", "t", "p", "h"];
      const V = ["a", "ae", "ya", "yae", "eo", "e", "yeo", "ye", "o", "wa", "wae", "oe", "yo", "u", "wo", "we", "wi", "yu", "eu", "ui", "i"];
      const F = ["", "k", "k", "k", "n", "n", "n", "t", "l", "k", "m", "l", "l", "l", "p", "l", "m", "p", "p", "t", "t", "ng", "t", "t", "k", "t", "p", "t"];
      const FL = ["", "g", "kk", "ks", "n", "nj", "nh", "d", "r", "lg", "lm", "lb", "ls", "lt", "lp", "lh", "m", "b", "ps", "s", "ss", "ng", "j", "ch", "k", "t", "p", "h"];
      const word = w => {
        const sy = [...w].map(c => { const k = c.charCodeAt(0) - 0xac00; return k >= 0 && k < 11172 ? [Math.floor(k / 588), Math.floor(k % 588 / 28), k % 28] : c; });
        let out = "";
        sy.forEach((x, i) => {
          if (typeof x === "string") { out += x; return; }
          const prev = sy[i - 1], nx = sy[i + 1];
          let ini = I[x[0]];
          if (Array.isArray(prev) && prev[2]) { if (x[0] === 11) ini = ""; else if (x[0] === 5) ini = prev[2] === 8 || prev[2] === 4 ? "l" : "n"; }
          if (i === 0 && x[0] === 5) ini = "r";
          let fin = "";
          if (x[2]) { if (Array.isArray(nx) && nx[0] === 11 && x[2] !== 21) fin = FL[x[2]]; else if (Array.isArray(nx) && nx[0] === 5 && (x[2] === 8 || x[2] === 4)) fin = "l"; else fin = F[x[2]]; }
          out += ini + V[x[1]] + fin;
        });
        return out;
      };
      const m = s.match(big ? /^(.+?)(대로|로|길)(\d*)(.*)$/ : /^(.+?)(로|길)(\d*)(.*)$/);
      const cap = t => t.charAt(0).toUpperCase() + t.slice(1);
      if (!m) return cap(word(s));
      const base = m[1], suf = m[2], num = m[3], rest = m[4];
      let r = cap(word(base)) + "-" + (suf === "대로" ? "daero" : suf === "로" ? "ro" : "gil");
      if (num) r += " " + num + (/^번길/.test(rest) ? "beon-gil" : /^길/.test(rest) ? "-gil" : word(rest));
      else if (rest) r += " " + word(rest);
      return r;
    }

    /* ---------- 16. 도로명판: 이름 있는 차도의 갈림목 모퉁이에 파란 판(한글 + 로마자) ---------- */
    {
      const pk = q => Math.round(q[0] * 2) + "," + Math.round(q[1] * 2), ends = new Map();
      for (const r of D.r || []) if (r.p && !r.tu && roadWidth(r.t)) for (const q of r.p) { const k = pk(q); const l = ends.get(k) || []; l.push(r); ends.set(k, l); }
      const cand = [];
      for (const [k, l] of ends) {
        if (l.length < 2) continue; const nm = l.find(r => r.n && DRIVE.test(r.t)); if (!nm) continue;
        const q = nm.p.find(q => pk(q) === k); if (!near(q[0], q[1], LOW || MOB ? 320 : 700)) continue;
        cand.push({ q, r: nm });
      }
      cand.sort((a, b) => Math.hypot(a.q[0] - SX, a.q[1] - SZ) - Math.hypot(b.q[0] - SX, b.q[1] - SZ));
      const put_ = [], maxN = LOW ? 5 : 18;
      for (const { q, r } of cand) {
        if (put_.length >= maxN) break;
        if (put_.some(p => Math.hypot(p[0] - q[0], p[1] - q[1]) < 70 && p[2] === r.n)) continue;
        if (put_.some(p => Math.hypot(p[0] - q[0], p[1] - q[1]) < 25)) continue;
        const i = r.p.indexOf(q), o = r.p[i + 1] || r.p[i - 1]; if (!o) continue;
        let ux = o[0] - q[0], uz = o[1] - q[1]; const L = Math.hypot(ux, uz) || 1; ux /= L; uz /= L;
        const off = roadWidth(r.t) / 2 + 1.2; let spot = null;
        for (const [a, sd] of [[6, 1], [6, -1], [10, 1], [10, -1]]) { const x = q[0] + ux * a - uz * sd * off, z = q[1] + uz * a + ux * sd * off; if (free(x, z, .6) && !onOther(x, z, null, .3)) { spot = [x, z]; break; } }
        if (!spot) continue;
        const y = gY(spot[0], spot[1]) + YS, W = [spot[0], y, spot[1], Math.atan2(ux, uz) + PI / 2];
        put(cyl(.05, .06, 3.2, 8), "#6e767d", W, [0, 1.6, 0]);
        put(box(1.5, .62, .05), "#1f4fa0", W, [0, 2.85, 0]);
        put(box(1.56, .68, .03), "#e8e8e8", W, [0, 2.85, 0]);
        label(r.n, W, [0, 2.95, .035], 1.4, .34, { bg: "#1f4fa0", fg: "#ffffff", back: true, pri: 3.8 });
        label(roma(r.n, /^(trunk|primary|motorway)/.test(r.t)), W, [0, 2.69, .035], 1.4, .2, { bg: "#1f4fa0", fg: "#ffffff", back: true, pri: 3.9 });
        put_.push([q[0], q[1], r.n]); (K.roadNameSigns = K.roadNameSigns || []).push(spot);
      }
      stats.roadSigns = put_.length;
    }

    /* ---------- 17. 캠퍼스 밖 길가 건물: 1층 가게 줄, 벽 실외기, 옥상 물탱크와 난간 ---------- */
    {
      const GEN = [["#2f6f9e", "부동산", "Real estate"], ["#8a3b2e", "분식", "Snack bar"], ["#4b6b3a", "약국", "Pharmacy"], ["#6b4a2f", "카페", "Cafe"], ["#3e4f7a", "복사 인쇄", "Print shop"], ["#9a6a20", "치킨", "Fried chicken"], ["#5a3d6e", "노래방", "Karaoke"], ["#2e7065", "세탁소", "Laundry"], ["#7a2f4f", "미용실", "Hair salon"], ["#4a4f57", "문구", "Stationery"], ["#1f7a52", "편의점", "Convenience store"], ["#1f7a52", "편의점", "Convenience store"]];
      const offB = (K.buildings || []).filter(B => !B.b.in && near(B.c[0], B.c[1], LOW || MOB ? 300 : 620))
        .sort((a, b) => Math.hypot(a.c[0] - SX, a.c[1] - SZ) - Math.hypot(b.c[0] - SX, b.c[1] - SZ)).slice(0, LOW ? 40 : 220);
      let fronts = 0, acs = 0, tanks = 0; const fmax = LOW ? 10 : 60;
      for (const B of offB) {
        const p = B.p, n = p.length; if (!p || n < 3) continue;
        const y0 = gY(B.c[0], B.c[1]), hgt = B.top - y0; if (hgt < 5) continue;
        let sd = Math.floor(((B.c[0] * 31.7 + B.c[1] * 17.3) % 1 + 1) * 1e5); const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
        // 길 쪽 변 고르기
        let best = null; const edges = [];
        for (let i = 0; i < n; i++) {
          const a = p[i], c = p[(i + 1) % n], dx = c[0] - a[0], dz = c[1] - a[1], Lg = Math.hypot(dx, dz); if (Lg < 4) continue;
          let nx = dz / Lg, nz = -dx / Lg; const mx = (a[0] + c[0]) / 2, mz = (a[1] + c[1]) / 2;
          if (pip(mx + nx * .3, mz + nz * .3, p)) { nx = -nx; nz = -nz; }
          if (bAt(mx + nx * 1.5, mz + nz * 1.5)) continue;
          const e = { a, c, Lg, nx, nz, mx, mz }; edges.push(e);
          const nr = nearestRoad(mx + nx * 3, mz + nz * 3, 12);
          if (nr && Lg > 6 && (!best || Lg > best.Lg)) best = e;
        }
        // 1층 가게(길에 붙은 변)
        if (best && fronts < fmax && hgt < 40) {
          const { a, c, Lg, nx, nz } = best, ux = (c[0] - a[0]) / Lg, uz = (c[1] - a[1]) / Lg, k = Math.min(3, Math.floor(Lg / 5));
          for (let s = 0; s < k && fronts < fmax; s++) {
            const w = Lg / k - .6, t = (s + .5) * Lg / k, px = a[0] + ux * t + nx * .03, pz = a[1] + uz * t + nz * .03, W = [px, gY(px + nx, pz + nz), pz, Math.atan2(nx, nz)];
            const g = GEN[Math.floor(r() * GEN.length)];
            put(box(w, 2.6, .08), "#2a3642", W, [0, 1.35, .03]);
            put(box(w, .06, .14), "#cfd2d4", W, [0, 2.66, .06]);
            put(box(.07, 2.6, .12), "#cfd2d4", W, [-w / 2, 1.35, .05]); put(box(.07, 2.6, .12), "#cfd2d4", W, [w / 2, 1.35, .05]);
            put(box(.07, 2.6, .12), "#cfd2d4", W, [w * .1, 1.35, .05]);
            put(box(w, .7, .14), g[0], W, [0, 3.1, .07]);
            if (r() < .5) { put(box(w, .06, 1.1), g[0], W, [0, 2.75, .55], [.3, 0, 0]); }
            if (!LOW || fronts < 6) label(L(g[1], g[2]), W, [0, 3.1, .15], Math.min(w * .8, 3.2), .5, { bg: g[0], fg: "#ffffff", pri: 3.7 });
            // 편의점, 치킨집 앞 플라스틱 탁자와 의자
            const tx = px + nx * 1.7, tz = pz + nz * 1.7;
            if ((g[1] === "편의점" || g[1] === "치킨") && w > 2.4 && !bAt(tx, tz) && !onOther(tx, tz, null, .5)) {
              const TW = [tx, gY(tx, tz) + .01, tz, W[3]], pc = g[1] === "편의점" ? "#2d6db3" : "#c23b30";
              put(box(.8, .04, .8), pc, TW, [0, .72, 0]); put(box(.6, .7, .6), pc, TW, [0, .36, 0], null, [.18, 1, .18]);
              for (const [cx, cz] of [[-.62, 0], [.62, 0]]) { put(box(.4, .04, .4), pc, TW, [cx, .42, cz]); put(box(.08, .42, .08), pc, TW, [cx, .21, cz]); put(box(.04, .4, .4), pc, TW, [cx + Math.sign(cx) * .2, .64, cz]); }
              (K.streetTables = K.streetTables || []).push({ x: tx, z: tz, y: TW[1], nx, nz });
              if (g[1] === "편의점") { put(box(.06, 2.1, .06), "#ddd", TW, [0, 1.05, 0]); put(cyl(.02, 1.1, .35, 8), "#2f8f5a", TW, [0, 2.2, 0]); }
            }
            // 분식, 치킨집 앞 배달 오토바이(가게 가장자리, 길과 나란히)
            if ((g[1] === "치킨" || g[1] === "분식") && w > 2) {
              const bx = px + nx * 1.5 + ux * (w / 2 - .5), bz = pz + nz * 1.5 + uz * (w / 2 - .5);
              if (!bAt(bx, bz) && !onOther(bx, bz, null, .4) && free(bx, bz, .9)) {
                const MW = [bx, gY(bx, bz) + .01, bz, Math.atan2(ux, uz)], mc = g[1] === "치킨" ? "#d8d4cc" : "#c0392b";
                for (const wz of [-.6, .6]) put(torus(.24, .07, 2 * PI, 10), "#1b1c1e", MW, [0, .3, wz], [0, PI / 2, 0]);
                put(box(.34, .3, 1.0), mc, MW, [0, .5, -.05]); put(box(.3, .1, .62), "#202226", MW, [0, .72, -.15]);
                put(box(.3, .7, .14), mc, MW, [0, .72, .5], [-.25, 0, 0]); put(box(.7, .05, .05), "#333", MW, [0, 1.12, .58]);
                put(box(.5, .46, .5), "#e9e6df", MW, [0, 1.02, -.6]); put(box(.52, .1, .52), g[0], MW, [0, 1.1, -.6]);
                (K.streetBikes = K.streetBikes || []).push({ x: bx, z: bz, y: MW[1], nx, nz });
              }
            }
            fronts++; (K.streetFronts = K.streetFronts || []).push([px + nx * 2, pz + nz * 2]);
          }
        }
        // 벽 실외기: 길 반대 쪽이나 옆 벽, 2층부터
        if (acs < (LOW ? 40 : 300)) for (const e of edges) {
          if (e === best || r() < .4) continue;
          const ux = (e.c[0] - e.a[0]) / e.Lg, uz = (e.c[1] - e.a[1]) / e.Lg, fl = Math.floor(hgt / 3.1);
          for (let f = 1; f < Math.min(fl, 6); f++) {
            if (r() < .45) continue;
            const t = e.Lg * (.2 + r() * .6), px = e.a[0] + ux * t + e.nx * .05, pz = e.a[1] + uz * t + e.nz * .05, W = [px, y0 + f * 3.1 + .02, pz, Math.atan2(e.nx, e.nz)];
            put(box(.85, .62, .32), "#d8d9d6", W, [0, .31, .18]);
            put(disc(.22, 10), "#4b4f53", W, [-.12, .31, .345]);
            put(box(.95, .04, .45), "#6f7377", W, [0, -.02, .2]);
            acs++;
          }
        }
        // 옥상 물탱크와 난간(낮은 건물)
        if (hgt < 22 && tanks < (LOW ? 15 : 120) && r() < .35) {
          const [x0, z0, x1, z1] = B.box, x = x0 + (x1 - x0) * (.3 + r() * .4), z = z0 + (z1 - z0) * (.3 + r() * .4);
          if (pip(x, z, p) && pip(x + 1.2, z, p) && pip(x - 1.2, z, p) && pip(x, z + 1.2, p) && pip(x, z - 1.2, p)) {
            const W = [x, B.top - .02, z, 0];
            const tc = r() < .5 ? "#3f8a5a" : "#4f86b0"; put(cylO(.75, .75, 1.3, 12), tc, W, [0, 1.05, 0]); put(disc(.75, 12), tc, W, [0, 1.7, 0], [-PI / 2, 0, 0]); // 밑은 받침에 가려 윗면만
            put(boxB(1.8, .4, 1.8), "#80848a", W, [0, .2, 0]);
            tanks++;
          }
        }
      }
      stats.offFronts = fronts; stats.wallAC = acs; stats.offTanks = tanks;
    }

    /* ---------- 18. 캠퍼스 안: 과속방지턱, 입구 옆 자판기와 분리수거함, 큰 건물 꼭대기 이름 ---------- */
    {
      // 과속방지턱: 캠퍼스 안 차도, 120m 남짓마다(노란 검은 줄)
      let bumps = 0; const bmax = LOW ? 8 : 40;
      for (const r of D.r || []) {
        const rw = roadWidth(r.t); if (!rw || r.tu || !r.p || !DRIVE.test(r.t) || /^(trunk|primary|motorway)/.test(r.t)) continue;
        let acc = 50; const ow = roads.find(o => o.r === r);
        for (let i = 0; i < r.p.length - 1 && bumps < bmax; i++) {
          const a = r.p[i], b = r.p[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1) continue;
          const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
          for (let s = 0; s < L; s += 5) {
            acc += 5; if (acc < 120) continue;
            const x = a[0] + ux * s, z = a[1] + uz * s;
            if (!inCampus(x, z) || !near(x, z, LOW || MOB ? 360 : 700) || onOther(x, z, ow, 1) || crossings.some(c => Math.hypot(c.x - x, c.z - z) < 15)) continue;
            const W = [x, rY(x, z) + YR, z, Math.atan2(ux, uz)], n = Math.max(4, Math.round(rw / .9)), sw = rw / n;
            for (let k = 0; k < n; k++) put(box(sw, .07, 1.4), k % 2 ? "#26272a" : "#e2b43a", W, [-rw / 2 + sw * (k + .5), .02, 0]);
            put(box(rw, .04, 1.9), "#3a3b3e", W, [0, 0, 0]);
            bumps++; acc = 0; (K.streetBumps = K.streetBumps || []).push({ x, z, y: rY(x, z), nx: ux, nz: uz });
          }
        }
      }
      // 입구 옆 자판기와 분리수거함
      let vend = 0;
      entrances.slice(0, LOW ? 6 : 30).forEach((en, i) => {
        if (i % 2) return;
        const B = en.B, yaw = en.yaw, rx = Math.cos(yaw), rz = -Math.sin(yaw), fx = Math.sin(yaw), fz = Math.cos(yaw);
        for (const sd of [1, -1]) {
          const x = en.x - fx * 1.9 + rx * sd * 4.2, z = en.z - fz * 1.9 + rz * sd * 4.2; if (!free(x, z, .4) || onOther(x, z, null, .5)) continue;
          const W = [x, gY(x, z) + .02, z, yaw];
          put(box(1.0, 1.85, .75), i % 4 ? "#c8312f" : "#2c5aa0", W, [0, .93, 0]);
          put(box(.78, 1.0, .03), "#dfe6ea", W, [-.05, 1.2, .38]);
          for (let k = 0; k < 3; k++) for (let j = 0; j < 4; j++) put(box(.12, .2, .02), ["#e45b4f", "#f2c14e", "#4f9de4", "#56b06a"][(k + j) % 4], W, [-.4 + j * .18, .85 + k * .28 + .1, .395]);
          put(box(.22, .5, .03), "#1d2024", W, [.38, 1.25, .38]);
          put(box(.6, .14, .03), "#1d2024", W, [0, .32, .38]);
          ["#2f7d4a", "#2c5aa0", "#c9a227", "#8a8f93"].forEach((c, j) => { const bx = x + rx * (1.0 + j * .55), bz = z + rz * (1.0 + j * .55); if (free(bx, bz, .25)) { const W2 = [bx, gY(bx, bz) + .02, bz, yaw]; put(box(.48, .9, .5), c, W2, [0, .45, 0]); put(box(.5, .05, .52), "#e6e6e2", W2, [0, .92, 0]); } });
          vend++; (K.streetVend = K.streetVend || []).push({ x, z, y: gY(x, z), nx: fx, nz: fz }); break;
        }
      });
      // 지붕 있는 분리수거장: 홀수 입구에서 옆으로 9m, 벽에 붙여서
      let bays = 0;
      entrances.slice(0, LOW ? 8 : 40).forEach((en, i) => {
        if (i % 2 !== 1 || bays >= (LOW ? 3 : 14)) return;
        const yaw = en.yaw, rx = Math.cos(yaw), rz = -Math.sin(yaw), fx = Math.sin(yaw), fz = Math.cos(yaw);
        for (const sd of [-1, 1]) {
          const x = en.x - fx * (1.35 + (en.lift ? 0 : 0)) + rx * sd * 9, z = en.z - fz * 1.35 + rz * sd * 9;
          if (!free(x, z, 1.2) || onOther(x, z, null, 1.5) || bAt(x, z) || bAt(x + rx * 1.7, z + rz * 1.7) || bAt(x - rx * 1.7, z - rz * 1.7) || bAt(x + fx * 1.1, z + fz * 1.1)) continue;
          const W = [x, gY(x, z) + .02, z, yaw];
          put(box(3.4, .1, 2.0), "#b9b6ae", W, [0, .05, 0]);
          for (const px of [-1.65, 1.65]) for (const pz of [-.9, .9]) put(box(.08, 2.3, .08), "#5c6a5a", W, [px, 1.15, pz]);
          for (const px of [-1.65, 1.65]) put(box(.04, 1.5, 1.8), "#6f8a6b", W, [px, .85, 0]);
          put(box(3.3, 1.5, .04), "#6f8a6b", W, [0, .85, -.9]);
          put(box(3.7, .06, 2.3), "#8d9a8a", W, [0, 2.32, .05], [.08, 0, 0]);
          ["#2f7d4a", "#2c5aa0", "#c9a227", "#8a8f93", "#2f7d4a"].forEach((c, j) => { const bx = -1.3 + j * .65; put(box(.56, .95, .6), c, W, [bx, .58, -.2]); put(box(.6, .06, .66), c, W, [bx, 1.08, -.22], [-.1, 0, 0]); });
          if (!LOW) label(L("분리수거", "Recycling"), W, [0, 1.95, .93], 1.5, .32, { bg: "#2f6b45", fg: "#ffffff", pri: 4.2 });
          put(box(1.6, .36, .03), "#2f6b45", W, [0, 1.95, .91]);
          bays++; (K.streetBays = K.streetBays || []).push({ x, z, y: gY(x, z), nx: fx, nz: fz }); break;
        }
      });
      stats.recycleBays = bays;
      // 입구 앞 게시판: 나무 틀 코르크 판에 색색 포스터(글자 없이 색 띠로)
      let boards = 0; const POST = ["#f4e3a1", "#f7c6c7", "#bfe1f2", "#d5ecc2", "#ffffff", "#f2d1a8", "#d9cdef"];
      entrances.slice(0, LOW ? 8 : 40).forEach((en, i) => {
        if (i % 4 !== 3 || boards >= (LOW ? 3 : 14)) return;
        const yaw = en.yaw, rx = Math.cos(yaw), rz = -Math.sin(yaw), fx = Math.sin(yaw), fz = Math.cos(yaw);
        for (const sd of [1, -1]) {
          const x = en.x + fx * 2.2 + rx * sd * 3.6, z = en.z + fz * 2.2 + rz * sd * 3.6;
          if (!free(x, z, 1.2) || onOther(x, z, null, .8) || bAt(x, z) || bAt(x + rx * 1.2, z + rz * 1.2) || bAt(x - rx * 1.2, z - rz * 1.2)) continue;
          const W = [x, gY(x, z) + .02, z, yaw + sd * .35];
          for (const px of [-1.05, 1.05]) put(box(.1, 2.1, .1), "#6b4a2f", W, [px, 1.05, 0]);
          put(box(2.1, 1.25, .06), "#6b4a2f", W, [0, 1.45, 0]); put(box(1.95, 1.1, .02), "#b98a57", W, [0, 1.45, .035]);
          put(box(2.3, .08, .3), "#4f3a26", W, [0, 2.12, .05], [.25, 0, 0]);
          let k = (i * 7) % POST.length;
          for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) {
            if ((r * 4 + c + i) % 5 === 4) continue;
            const pw = .34 + ((r + c + i) % 3) * .04, ph = .42 + ((c + i) % 2) * .06, cx = -.72 + c * .48, cy = 1.72 - r * .55, col = POST[k++ % POST.length];
            for (const fz2 of [.048, -.048]) {
              if (fz2 < 0) continue;
              put(box(pw, ph, .01), col, W, [cx, cy, fz2], [0, 0, ((r + c) % 3 - 1) * .05]);
              put(box(pw * .7, .05, .01), "#3a3d44", W, [cx, cy + ph * .28, fz2 + .006]);
              put(box(pw * .55, .03, .01), "#7a7f88", W, [cx, cy + ph * .1, fz2 + .006]);
            }
          }
          boards++; (K.streetBoards = K.streetBoards || []).push({ x, z, y: gY(x, z), nx: Math.sin(W[3]), nz: Math.cos(W[3]) }); break;
        }
      });
      stats.noticeBoards = boards;
      // 큰 캠퍼스 건물 꼭대기 벽에 건물 이름(가까운 몇 곳)
      let tops = 0;
      for (const en of entrances) {
        if (tops >= (LOW ? 3 : 12)) break;
        const B = en.B, nm = B.b.n && ((window.I18N && I18N.lang === "en" && B.b.en) || B.b.n); if (!nm || nm.length > 16) continue;
        const y0 = gY(en.x, en.z), h = B.top - y0; if (h < 14) continue;
        const fx = Math.sin(en.yaw), fz = Math.cos(en.yaw), x = en.x - fx * 2.5 + fx * .06, z = en.z - fz * 2.5 + fz * .06;
        const w = Math.min(18, nm.length * 1.45 + 1.2), W = [x, B.top - .25, z, en.yaw];
        label(nm, W, [0, 0, 0], w, 1.6, { bg: "#00000000", fg: "#1f2a36", pri: 3.65, serif: false, clear: true });
        tops++; (K.streetTops = K.streetTops || []).push({ x, z, y: B.top, nx: fx, nz: fz });
      }
      stats.bumps = bumps; stats.vending = vend; stats.topNames = tops;
    }

    /* ---------- 19. 운동장: 흰 선(네모난 곳), 둘레 공막이 울타리, 긴 변 한쪽 계단 관람석 ---------- */
    {
      let fields = 0;
      for (const ar of D.a || []) {
        if (!/^(pitch|track)$/.test(ar.t) || !ar.p || ar.p.length < 4) continue;
        let p = ar.p; if (Math.hypot(p[0][0] - p[p.length - 1][0], p[0][1] - p[p.length - 1][1]) < .5) p = p.slice(0, -1);
        const cx = p.reduce((s, q) => s + q[0], 0) / p.length, cz = p.reduce((s, q) => s + q[1], 0) / p.length;
        if (!near(cx, cz, LOW || MOB ? 360 : 750)) continue;
        if (fields >= (LOW ? 3 : 14)) break;
        // 선: 네모(점 4개)인 축구장만
        if (ar.t === "pitch" && p.length === 4) {
          const e1 = [p[1][0] - p[0][0], p[1][1] - p[0][1]], e2 = [p[2][0] - p[1][0], p[2][1] - p[1][1]], l1 = Math.hypot(...e1), l2 = Math.hypot(...e2);
          const ll = Math.max(l1, l2), ww = Math.min(l1, l2);
          if (ll > 30 && ww > 15) {
            const u = l1 >= l2 ? [e1[0] / l1, e1[1] / l1] : [e2[0] / l2, e2[1] / l2], v = [-u[1], u[0]], hl = ll / 2 - 2, hw = ww / 2 - 2, lw = .08;
            const Pt = (a, b) => { const x = cx + u[0] * a + v[0] * b, z = cz + u[1] * a + v[1] * b; return [x, gY(x, z) + .03, z]; };
            const seg = (a0, b0, a1, b1) => { const dl = Math.hypot(a1 - a0, b1 - b0) || 1, na = -(b1 - b0) / dl * lw, nb = (a1 - a0) / dl * lw, n = Math.max(1, Math.ceil(dl / 6)); for (let k = 0; k < n; k++) { const t0 = k / n, t1 = (k + 1) / n, A = a0 + (a1 - a0) * t0, B = b0 + (b1 - b0) * t0, A2 = a0 + (a1 - a0) * t1, B2 = b0 + (b1 - b0) * t1; mark.quad(Pt(A - na, B - nb), Pt(A2 - na, B2 - nb), Pt(A2 + na, B2 + nb), Pt(A + na, B + nb), null, WHITE); } };
            seg(-hl, -hw, hl, -hw); seg(hl, -hw, hl, hw); seg(hl, hw, -hl, hw); seg(-hl, hw, -hl, -hw); seg(0, -hw, 0, hw);
            const cr = Math.min(9.15, hw * .5); for (let k = 0; k < 24; k++) { const a1 = k / 24 * 2 * PI, a2 = (k + 1) / 24 * 2 * PI; seg(Math.cos(a1) * cr, Math.sin(a1) * cr, Math.cos(a2) * cr, Math.sin(a2) * cr); }
            const bw = Math.min(20, hw * .8), bd = Math.min(16.5, hl * .3);
            for (const sd of [-1, 1]) { seg(sd * hl, -bw, sd * (hl - bd), -bw); seg(sd * (hl - bd), -bw, sd * (hl - bd), bw); seg(sd * (hl - bd), bw, sd * hl, bw); }
          }
        }
        // 공막이 울타리(기둥 4m마다, 높이 4m, 가로대 셋)
        let longest = null;
        for (let i = 0; i < p.length; i++) {
          const a = p[i], c = p[(i + 1) % p.length], dx = c[0] - a[0], dz = c[1] - a[1], Lg = Math.hypot(dx, dz); if (Lg < 2) continue;
          if (!longest || Lg > longest.Lg) longest = { a, c, Lg };
          const yaw = Math.atan2(dx, dz) + PI / 2;
          // 가로대는 4m 칸마다 따로 두지 않고 끊기지 않은 구간을 한 줄로 잇는다(비탈은 기울여서, 땅이 휘면 끊는다. 경북대 소품 삼각형 약 2만 줄임)
          let run = [];
          const fits = q => { const f = run[0]; return run.every(o => Math.abs(f[1] + (q[1] - f[1]) * (o[0] - f[0]) / (q[0] - f[0] || 1) - o[1]) < .12); };
          const rails = () => {
            if (!run.length) return; const f = run[0], l = run[run.length - 1], r0 = f[2], r1 = l[3], L = r1 - r0, k = l[0] > f[0] ? (l[1] - f[1]) / (l[0] - f[0]) : 0, sm = (r0 + r1) / 2;
            const mx = a[0] + dx * sm / Lg, mz = a[1] + dz * sm / Lg, W = [mx, f[1] + k * (sm - f[0]), mz, yaw];
            for (const yy of [.15, 2, 3.95]) put(box(Math.hypot(L, k * L), .05, .05), "#5c6a5e", W, [0, yy, 0], [0, 0, -Math.atan(k)]); run = []; // 지역 +x는 s가 줄어드는 쪽
          };
          for (let s = 0; s < Lg; s += 4) {
            const e = Math.min(4, Lg - s); if (e < .5) continue;
            const mx = a[0] + dx * (s + e / 2) / Lg, mz = a[1] + dz * (s + e / 2) / Lg; if (bAt(mx, mz) || onOther(mx, mz, null, .5)) { rails(); continue; }
            const W = [mx, gY(mx, mz), mz, yaw], q = [s + e / 2, W[1], s, s + e];
            put(boxO(.08, 4, .08), "#5c6a5e", W, [-e / 2, 2, 0]);
            if (run.length && !fits(q)) rails(); run.push(q);
          }
          rails();
        }
        // 관람석: 가장 긴 변 바깥, 3단 계단
        if (longest && longest.Lg > 25) {
          const { a, c, Lg } = longest, ux = (c[0] - a[0]) / Lg, uz = (c[1] - a[1]) / Lg; let nx = -uz, nz = ux;
          if (pip((a[0] + c[0]) / 2 + nx * 2, (a[1] + c[1]) / 2 + nz * 2, p)) { nx = -nx; nz = -nz; }
          const sl = Math.min(30, Lg * .6), mx = (a[0] + c[0]) / 2 + nx * 2.6, mz = (a[1] + c[1]) / 2 + nz * 2.6;
          const ok = [-sl / 2, 0, sl / 2].every(t => { const x = mx + ux * t + nx * 1.5, z = mz + uz * t + nz * 1.5; return free(x, z, 1.6) && !onOther(x, z, null, .5) && !(D.a || []).some(o => /^(pitch|track|stadium)$/.test(o.t) && o.p && pip(x, z, o.p)); });
          if (ok) {
            const W = [mx, gY(mx, mz), mz, Math.atan2(-nx, -nz)];
            for (let k = 0; k < 3; k++) { put(box(sl, .45 * (k + 1), .8), "#bdb8ae", W, [0, .225 * (k + 1), -.4 - k * .8]); put(box(sl, .06, .35), k % 2 ? "#2f6db0" : "#c8463b", W, [0, .45 * (k + 1) + .03, -.3 - k * .8]); }
          }
        }
        fields++; (K.streetFields = K.streetFields || []).push({ x: cx, z: cz, y: gY(cx, cz), nx: .6, nz: .8 });
      }
      stats.fields = fields;
    }

    /* ---------- 글자판 아틀라스 ---------- */
    let textMesh = null;
    if (labels.length) {
      const SCL = LOW ? .5 : 1, AW = 2048, AH = 2048, MAPW = 1024, MAPH = 680, CW = 409, CH = 76;
      const cv = document.createElement("canvas"); cv.width = AW * SCL; cv.height = AH * SCL; const g = cv.getContext("2d"); g.scale(SCL, SCL);
      const cells = []; for (let y = 0; y + CH <= MAPH; y += CH) for (let x = MAPW; x + CW <= AW; x += CW) cells.push([x, y]);
      for (let y = MAPH; y + CH <= AH; y += CH) for (let x = 0; x + CW <= AW; x += CW) cells.push([x, y]);
      const FONT = (fs, serif) => `bold ${fs}px ${serif ? '"Noto Serif KR","Nanum Myeongjo","Batang",serif' : '"Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif'}`;
      const uvOf = (x, y, w, h) => [x / AW, 1 - (y + h) / AH, (x + w) / AW, 1 - y / AH];
      const done = new Map(); let ci = 0;
      for (const l of labels.slice().sort((a, b) => (a.pri == null ? 9 : a.pri) - (b.pri == null ? 9 : b.pri))) {
        const k = l.cell === "map" ? "@map" : (l.cell || "") + "|" + l.text + "|" + l.bg + "|" + l.fg;
        if (done.has(k)) { l.uv = done.get(k); continue; }
        if (l.cell === "map") { drawMap(g, 0, 0, MAPW, MAPH, l.at); l.uv = uvOf(0, 0, MAPW, MAPH); done.set(k, l.uv); continue; }
        if (ci >= cells.length) { l.skip = true; stats.labelSkip = (stats.labelSkip || 0) + 1; continue; }
        const [x0, y0] = cells[ci++], ar = l.w / l.h, ch = Math.min(CH, CW / ar), cw = Math.min(CW, ch * ar);
        if (!l.clear) { g.fillStyle = l.bg || "#30353c"; g.fillRect(x0, y0, cw, ch); }
        if (!l.serif && !l.clear) { g.strokeStyle = "rgba(255,255,255,.18)"; g.lineWidth = 3; g.strokeRect(x0 + 4, y0 + 4, cw - 8, ch - 8); }
        g.fillStyle = l.fg || "#fff"; g.textAlign = "center"; g.textBaseline = "middle";
        let fs = Math.floor(ch * .62); do { g.font = FONT(fs, l.serif); fs -= 2; } while (g.measureText(l.text).width > cw - ch * .5 && fs > 10);
        if (l.serif) { g.fillStyle = "rgba(255,255,255,.35)"; g.fillText(l.text, x0 + cw / 2 + 1.5, y0 + ch / 2 + 2.5); g.fillStyle = l.fg; }
        g.fillText(l.text, x0 + cw / 2, y0 + ch / 2 + 1);
        l.uv = uvOf(x0, y0, cw, ch); done.set(k, l.uv);
      }
      const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = Math.min(8, K.renderer.capabilities.getMaxAnisotropy());
      const st = new Strip(0); const uvs = [];
      for (const l of labels) {
        if (l.skip || !l.uv) continue;
        for (const flip of l.back ? [0, 1] : [0]) {
          E.set(0, flip ? PI : 0, 0); Q.setFromEuler(E);
          Mloc.compose(V.set(l.p[0], l.p[1], flip ? -l.p[2] : l.p[2]), Q, SC.set(1, 1, 1));
          M4.compose(V.set(l.W[0], l.W[1], l.W[2]), Q.setFromAxisAngle(UPV, l.W[3]), SC.set(1, 1, 1)).multiply(Mloc);
          const hw = l.w / 2, hh = l.h / 2, [u0, v0, u1, v1] = l.uv;
          const c4 = [[-hw, -hh, u0, v0], [hw, -hh, u1, v0], [hw, hh, u1, v1], [-hw, hh, u0, v1]].map(([a, b, u, v]) => { const p = new T.Vector3(a, b, 0).applyMatrix4(M4); return [p.x, p.y, p.z, u, v]; });
          const nn = new T.Vector3(0, 0, 1).transformDirection(M4);
          for (const k of [0, 1, 2, 0, 2, 3]) { st.v(c4[k][0], c4[k][1], c4[k][2], nn.x, nn.y, nn.z); uvs.push(c4[k][3], c4[k][4]); }
        }
      }
      st.u = uvs;
      textMesh = st.mesh(new T.MeshStandardMaterial({ map: tex, roughness: .55, metalness: .05, alphaTest: .5, polygonOffset: true, polygonOffsetFactor: -2 }), "street-labels");
      if (textMesh) textMesh.receiveShadow = false;
    }

    // 안내도: 캠퍼스 경계, 길, 건물(종류 색), 물, 현위치. 북쪽이 위
    function drawMap(g, x0, y0, w, h, at) {
      let bx = [Infinity, Infinity, -Infinity, -Infinity];
      const grow = (x, z) => { bx[0] = Math.min(bx[0], x); bx[1] = Math.min(bx[1], z); bx[2] = Math.max(bx[2], x); bx[3] = Math.max(bx[3], z); };
      for (const p of campusPolys) for (const q of p) grow(q[0], q[1]);
      if (!isFinite(bx[0])) for (const B of K.buildings || []) if (B.b.in) { grow(B.box[0], B.box[1]); grow(B.box[2], B.box[3]); }
      if (!isFinite(bx[0])) bx = [SX - 300, SZ - 300, SX + 300, SZ + 300];
      if (at) grow(at[0], at[1]);
      const pad = 30, TH = 78; bx = [bx[0] - pad, bx[1] - pad, bx[2] + pad, bx[3] + pad];
      const sc = Math.min((w - 40) / (bx[2] - bx[0]), (h - TH - 30) / (bx[3] - bx[1])), ox = x0 + (w - (bx[2] - bx[0]) * sc) / 2, oz = y0 + TH + 10 + (h - TH - 30 - (bx[3] - bx[1]) * sc) / 2;
      const P = (x, z) => [ox + (x - bx[0]) * sc, oz + (z - bx[1]) * sc];
      g.save(); g.beginPath(); g.rect(x0, y0, w, h); g.clip();
      g.fillStyle = "#f4f1e8"; g.fillRect(x0, y0, w, h);
      const C = S.colors || {}; g.fillStyle = C.main || "#1f4e96"; g.fillRect(x0, y0, w, TH);
      g.fillStyle = "#fff"; g.textAlign = "left"; g.textBaseline = "middle"; g.font = FONT2(40); g.fillText(full, x0 + 28, y0 + TH / 2);
      g.textAlign = "right"; g.font = FONT2(30); g.fillText(L("캠퍼스 안내도", "Campus Map"), x0 + w - 28, y0 + TH / 2);
      const path = pts => { g.beginPath(); pts.forEach((q, i) => { const [a, b] = P(q[0], q[1]); i ? g.lineTo(a, b) : g.moveTo(a, b); }); };
      g.fillStyle = "#dfe9cf"; for (const p of campusPolys) { path(p); g.closePath(); g.fill(); }
      for (const a of D.a || []) if (/water|basin|reservoir/.test(a.t)) { g.fillStyle = "#9cc9e2"; path(a.p); g.closePath(); g.fill(); } else if (/pitch|stadium|track/.test(a.t)) { g.fillStyle = "#b9d39f"; path(a.p); g.closePath(); g.fill(); }
      g.lineCap = g.lineJoin = "round";
      for (const pass of [0, 1]) for (const r of D.r || []) { const rw = roadWidth(r.t); if (!rw || r.tu) continue; g.strokeStyle = pass ? "#ffffff" : "#b9b4a8"; g.lineWidth = Math.max(2, rw * sc) + (pass ? 0 : 2.5); path(r.p); g.stroke(); }
      g.setLineDash([4, 4]); g.strokeStyle = "#c9a77a"; g.lineWidth = 1.6; for (const r of D.r || []) if (/footway|pedestrian|path/.test(r.t)) { path(r.p); g.stroke(); } g.setLineDash([]);
      const KC = { lecture: "#e7b98a", lab: "#a9c2db", dorm: "#d8b4d8", food: "#f0cf7a", library: "#d79a7a", club: "#b5d8b0", admin: "#c9c3e6", other: "#cfc9bd" };
      for (const B of K.buildings || []) { if (B.box[2] < bx[0] || B.box[0] > bx[2] || B.box[3] < bx[1] || B.box[1] > bx[3]) continue; g.fillStyle = B.b.in ? KC[B.b.k] || KC.other : "#dedad2"; path(B.p); g.closePath(); g.fill(); g.strokeStyle = "#8f877a"; g.lineWidth = 1; g.stroke(); }
      // 큰 건물 이름 몇 개
      g.fillStyle = "#2b2b2b"; g.textAlign = "center"; g.font = FONT2(15);
      const named = (K.buildings || []).filter(B => B.b.in && B.b.n).sort((a, b) => (b.box[2] - b.box[0]) * (b.box[3] - b.box[1]) - (a.box[2] - a.box[0]) * (a.box[3] - a.box[1])).slice(0, 16), boxes = [];
      for (const B of named) { const [a, b] = P(B.c[0], B.c[1]), t = (window.I18N && I18N.lang === "en" && B.b.en) || B.b.n, tw = g.measureText(t).width; if (boxes.some(q => Math.abs(q[0] - a) < (q[2] + tw) / 2 + 4 && Math.abs(q[1] - b) < 18)) continue; boxes.push([a, b, tw]); g.fillStyle = "rgba(255,255,255,.75)"; g.fillRect(a - tw / 2 - 3, b - 10, tw + 6, 20); g.fillStyle = "#2b2b2b"; g.fillText(t, a, b + 1); }
      if (at) { const [a, b] = P(at[0], at[1]); g.fillStyle = "#e63946"; g.beginPath(); g.arc(a, b, 11, 0, 2 * PI); g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 3; g.stroke(); g.fillStyle = "#e63946"; g.font = FONT2(22); g.textAlign = "left"; g.fillText(L("현위치", "You are here"), a + 16, b); }
      g.fillStyle = "#555"; g.font = FONT2(14); g.textAlign = "right"; g.fillText("N ↑   © OpenStreetMap contributors", x0 + w - 16, y0 + h - 14);
      g.restore();
    }
    function FONT2(fs) { return `bold ${fs}px "Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif`; }

    /* ---------- 메시 ---------- */
    const asphMat = new T.MeshStandardMaterial({ map: asphaltTex, roughness: .92, metalness: 0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    const sideMat = new T.MeshStandardMaterial({ map: paverTex, vertexColors: true, roughness: .9, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    const roadU = {
      uRdWet: { value: 0 },
      uRdDay: { value: 1 },
      uRdSky: { value: new T.Color("#b9d8ef") }
    };
    const RD_NOISE = "float rdH(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}\n" +
      "float rdN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(rdH(i),rdH(i+vec2(1.0,0.0)),f.x),mix(rdH(i+vec2(0.0,1.0)),rdH(i+vec2(1.0,1.0)),f.x),f.y);}\n";
    function enhanceRoadMat(mat, isAsph) {
      mat.userData = mat.userData || {};
      mat.userData.gfxSpecAA = 1; // SpecAA 내장(gfx-modern.js 중복 패치 방지)
      const dryK = isAsph ? 0.032 : 0.018;
      const wetK = isAsph ? 0.085 : 0.055;
      const pudK = isAsph ? 0.10 : 0.06;
      mat.onBeforeCompile = function (sh) {
        sh.uniforms.uRdWet = roadU.uRdWet;
        sh.uniforms.uRdDay = roadU.uRdDay;
        sh.uniforms.uRdSky = roadU.uRdSky;
        sh.vertexShader = sh.vertexShader
          .replace("#include <common>", "#include <common>\nvarying vec3 vRdW;\nvarying vec3 vRdN;")
          .replace("#include <begin_vertex>", "#include <begin_vertex>\nvRdW = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvRdN = normalize(mat3(modelMatrix) * objectNormal);");
        let fs = sh.fragmentShader.replace("#include <common>",
          "#include <common>\nuniform float uRdWet;\nuniform float uRdDay;\nuniform vec3 uRdSky;\nvarying vec3 vRdW;\nvarying vec3 vRdN;\n" + (LOW ? "" : RD_NOISE));
        fs = fs.replace("#include <color_fragment>", [
          "#include <color_fragment>",
          "float rdPud = 0.0;",
          LOW ? "" : (isAsph ? "{ float rw1 = rdN(vRdW.xz * 0.16), rw2 = rdN(vRdW.xz * 0.85 + 4.1); diffuseColor.rgb *= 0.95 + 0.10 * (rw1 * 0.65 + rw2 * 0.35); }" : ""),
          LOW ? "" : "if (uRdWet > 0.01) { float rBasin = rdN(vRdW.xz * 0.38) * 0.65 + rdN(vRdW.xz * 1.25 + 7.3) * 0.35; rdPud = smoothstep(0.64 - 0.06 * uRdWet, 0.74 - 0.04 * uRdWet, rBasin) * uRdWet; diffuseColor.rgb *= 1.0 - 0.18 * rdPud; }"
        ].filter(Boolean).join("\n"));
        fs = fs.replace("#include <roughnessmap_fragment>",
          "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.12, rdPud);");
        fs = fs.replace("#include <normal_fragment_maps>", [
          "#include <normal_fragment_maps>",
          "{ vec3 gmDx = dFdx(normal); vec3 gmDy = dFdy(normal);",
          "  float gmVar = clamp(max(dot(gmDx, gmDx), dot(gmDy, gmDy)), 0.0, 0.25);",
          "  roughnessFactor = clamp(sqrt(roughnessFactor * roughnessFactor + gmVar * 0.35), 0.04, 1.0); }"
        ].join("\n"));
        fs = fs.replace("#include <emissivemap_fragment>", [
          "#include <emissivemap_fragment>",
          "{ vec3 rdV = normalize(cameraPosition - vRdW);",
          "  float rdFr = pow(1.0 - clamp(dot(normalize(vRdN), rdV), 0.0, 1.0), 4.0);",
          `  totalEmissiveRadiance += uRdSky * rdFr * (${dryK.toFixed(3)} + ${wetK.toFixed(3)} * uRdWet + ${pudK.toFixed(3)} * rdPud) * (0.18 + 0.82 * uRdDay); }`
        ].join("\n"));
        sh.fragmentShader = fs;
      };
      mat.customProgramCacheKey = () => (isAsph ? "street-asph-v1" : "street-side-v1") + (LOW ? "-l" : "");
      mat.needsUpdate = true;
    }
    enhanceRoadMat(asphMat, true);
    enhanceRoadMat(sideMat, false);
    const markMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .7, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    for (let i = 0; i < curb.p.length / 3; i++) { props.p.push(curb.p[i * 3], curb.p[i * 3 + 1], curb.p[i * 3 + 2]); props.n.push(curb.n[i * 3], curb.n[i * 3 + 1], curb.n[i * 3 + 2]); props.c.push(curb.c[i * 3], curb.c[i * 3 + 1], curb.c[i * 3 + 2]); }
    // 200m 칸으로 나눠 메시를 만든다: 카메라 뒤와 먼 칸은 그리지 않는다(절두체 컬링 + 거리)
    const tileGroups = [];
    function tiled(P, N, U, C, mat, name, shadow, TILE, far) {
      if (!P.length) return null;
      const bk = new Map();
      for (let t = 0; t < P.length / 9; t++) {
        const o = t * 9, cx = (P[o] + P[o + 3] + P[o + 6]) / 3, cz = (P[o + 2] + P[o + 5] + P[o + 8]) / 3, k = TILE >= 1e5 ? "all" : Math.floor(cx / TILE) + "," + Math.floor(cz / TILE);
        let b = bk.get(k); if (!b) bk.set(k, b = []); b.push(t);
      }
      const grp = new T.Group(); grp.name = name; grp.matrixAutoUpdate = false;
      for (const [, list] of bk) {
        const p = new Float32Array(list.length * 9), n = new Float32Array(list.length * 9), u = U && U.length ? new Float32Array(list.length * 6) : null, c = C && C.length ? new Float32Array(list.length * 9) : null;
        list.forEach((t, j) => { for (let q = 0; q < 9; q++) { p[j * 9 + q] = P[t * 9 + q]; n[j * 9 + q] = N[t * 9 + q]; if (c) c[j * 9 + q] = C[t * 9 + q]; } if (u) for (let q = 0; q < 6; q++) u[j * 6 + q] = U[t * 6 + q]; });
        const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(p, 3)); g.setAttribute("normal", new T.BufferAttribute(n, 3));
        if (u) g.setAttribute("uv", new T.BufferAttribute(u, 2)); if (c) g.setAttribute("color", new T.BufferAttribute(c, 3));
        g.computeBoundingSphere();
        const m = new T.Mesh(g, mat); m.name = name; m.matrixAutoUpdate = false; m.receiveShadow = K.renderer.shadowMap.enabled; m.castShadow = !!shadow; grp.add(m);
      }
      grp.userData.tris = P.length / 9; grp.userData.far = far; K.scene.add(grp); tileGroups.push(grp); return grp;
    }
    const FAR = LOW || MOB ? 520 : 900, FT = LOW || MOB ? 400 : 1e6; // 휴대폰은 400m 칸(삼각형 줄이기), 데스크톱은 칸 없이 하나로(그리기 호출 줄이기)
    const aM = tiled(asph.p, asph.n, asph.u, asph.c, asphMat, "street-asphalt", false, FT, FAR), sM = tiled(side.p, side.n, side.u, side.c, sideMat, "street-sidewalk", false, FT, FAR), mM = tiled(mark.p, mark.n, null, mark.c, markMat, "street-markings", false, FT, FAR);
    const propMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .72, metalness: .08 });
    const pM = tiled(props.p, props.n, null, props.c, propMat, "street-props", !LOW, FT, FAR);
    // 작은 소품(0.7m 미만)은 멀면 몇 픽셀이라 데스크톱도 500m 칸으로 나눠 중간 품질 280m, 높음 420m 밖을 숨긴다(경북대 데스크톱 전체 삼각형 0.99M → 0.89M, 그리기 호출 +2)
    const HI = K.tier === "high", psM = tiled(propsS.p, propsS.n, null, propsS.c, propMat, "street-props-small", !LOW, LOW || MOB ? 150 : 500, LOW || MOB ? 150 : HI ? 420 : 280);
    // 먼 칸 숨기기(휴대폰 520m, 그 밖 900m 너머, 휴대폰 작은 소품은 150m). 시야 거리 안 건물 부품은 그대로 둔다
    let ft = 0;
    (K.onRender || K.onFrame)((dt, end, wallDt) => {
      if ((ft += wallDt || dt) < .4) return; ft = 0; const cp = K.camera.position;
      for (const grp of tileGroups) { const far = grp.userData.far; for (const m of grp.children) { const sp = m.geometry.boundingSphere; m.visible = Math.hypot(sp.center.x - cp.x, sp.center.z - cp.z) - sp.radius < far; } }
    });
    // 젖은 날: 아스팔트와 보도블록이 어둡고 반들거린다(+ 프레넬 하늘 광택)
    let wt = 0, lastWet = -1;
    (K.onRender || K.onFrame)((dt, end, wallDt) => {
      if ((wt += wallDt || dt) < .5) return; wt = 0;
      const fog = K.scene.fog ? K.scene.fog.color : K.scene.background;
      if (fog && fog.isColor) roadU.uRdSky.value.copy(fog);
      const sdY = K.sunDir ? K.sunDir.y : 1;
      const un = K.skyDome?.material?.uniforms?.uNight?.value || 0;
      roadU.uRdDay.value = Math.max(0, Math.min(1, sdY * 3 + .15)) * (1 - un);
      const wet = Math.round(((K.weather && K.weather.wet) || 0) * 20) / 20; if (wet === lastWet) return; lastWet = wet;
      roadU.uRdWet.value = wet;
      asphMat.roughness = .92 - .55 * wet; asphMat.color.setScalar(1 - .35 * wet); sideMat.roughness = .9 - .4 * wet; sideMat.color.setScalar(1 - .25 * wet);
    });
    const tris = m => !m ? 0 : m.userData && m.userData.tris != null ? m.userData.tris : m.geometry.attributes.position.count / 3;
    K.street = { counts: stats, groundY: gY, roadWidth, meshes: { asphalt: aM, sidewalk: sM, markings: mM, props: pM, labels: textMesh }, stone: stoneAt, board: boardAt,
      tris: tris(aM) + tris(sM) + tris(mM) + tris(pM) + tris(psM) + tris(textMesh), ms: Math.round(performance.now() - t0) };
  });
})();
