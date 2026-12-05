/* campus-landmarks.js: 학교마다 대표 랜드마크(정문, 시계탑, 석탑, 조형물, 기념비, 닻 등)를 실제 OSM 자리에 세운다.
   바깥 모델 파일 없이 도형을 합쳐 그리고, 모든 랜드마크를 메시 두 개(몸체 1, 이름판 1)로 묶어 그리기 호출을 2번만 쓴다.
   다가가면 이름과 이야기가 뜨고 처음 찾으면 XP, 모두 찾으면 보너스.
   자료: window.SCHOOL.landmarks = [{ id, kind, at:[x,z], rot(도, 없으면 정문은 가까운 길에 맞춤), fit(false면 차도 피해 옮기지 않음), mid(한옥 가운데 칸 너비), name:[ko,en], about:[ko,en], ... }]
   kind: gate(style arch|pylon|hanok|rainbow|frame|parts) clocktower pagoda stele obelisk statue animal sculpture fountain anchor rock cairn hareubang flags lighthouse ship
   API: KRPG.campusLandmarks { list, mesh, found() } , 이벤트 "landmark" */
(function () {
  "use strict";
  const K = window.KRPG, T = window.THREE, S = window.SCHOOL || {};
  if (!K || !K.onBuilt || !T || !Array.isArray(S.landmarks) || !S.landmarks.length) return;
  const L = (ko, en) => window.I18N ? I18N.L(ko, en == null ? ko : en) : ko;
  const LL = a => Array.isArray(a) ? L(a[0], a[1]) : (a || "");
  const C = S.colors || {}, MAIN = C.main || "#1f4e96", ACC = C.accent || "#d8b24a";
  const PI = Math.PI, D2R = PI / 180;

  /* ---------- 도형 합치기(색은 정점 색) ---------- */
  function Parts() { this.g = []; this.pl = []; }
  Parts.prototype.add = function (geo, color, p, r, s) {
    const g = geo.index ? geo.toNonIndexed() : geo; g.deleteAttribute("uv");
    g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(p[0], p[1], p[2]), new T.Quaternion().setFromEuler(new T.Euler((r || [])[0] || 0, (r || [])[1] || 0, (r || [])[2] || 0)), new T.Vector3(...(s || [1, 1, 1]))));
    const n = g.attributes.position.count, c = new T.Color(color), a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.setAttribute("color", new T.BufferAttribute(a, 3)); this.g.push(g); return this;
  };
  Parts.prototype.pair = function (geo, color, p, r, s) {
    this.add(geo.clone(), color, p, r, s);
    return this.add(geo, color, [-p[0], p[1], p[2]], r ? [r[0], -(r[1] || 0), -(r[2] || 0)] : r, s);
  };
  // 이름판: 가운데 p, 가로 w, 세로 h, 앞(+z)을 보게. 뒤쪽에도 같은 판(back=true)
  Parts.prototype.plate = function (text, p, w, h, opt) {
    opt = opt || {}; this.pl.push({ text, p, w, h, ry: opt.ry || 0, bg: opt.bg || "#20242c", fg: opt.fg || "#f4efe2", back: opt.back !== false, vert: !!opt.vert });
    return this;
  };
  const box = (w, h, d) => new T.BoxGeometry(w, h, d);
  const cyl = (a, b, h, n) => new T.CylinderGeometry(a, b, h, n || 8);
  const cone = (r, h, n) => new T.ConeGeometry(r, h, n || 8);
  const ball = (r, d) => new T.IcosahedronGeometry(r, d == null ? 1 : d);
  const torus = (R, r, arc, n) => new T.TorusGeometry(R, r, 6, n || 18, arc || 2 * PI);
  const shade = (hex, k) => { const c = new T.Color(hex); c.offsetHSL(0, 0, k); return "#" + c.getHexString(); };

  /* ---------- 학교별 실제 정문: 부품 목록(style:"parts") ----------
     학교 school.js의 정문 자료에 parts:[...]를 두면 그 모양대로 짓는다. 한 줄이 부품 하나.
     { t:"box", s:[가로,높이,깊이] } { t:"cyl", s:[윗반지름,아랫반지름,높이,면수] } { t:"cone", s:[반지름,높이,면수] }
     { t:"ball", s:[반지름] } { t:"arc", s:[바깥반지름,두께,깊이,각도(도, 기본 180)] } (위로 볼록한 아치, 발이 p)
     { t:"gable", s:[가로,높이,깊이] } (맞배 지붕 삼각기둥) { t:"shape", pts:[[x,y],...], d:깊이 } (정면 실루엣을 깊이만큼 밀어낸 판)
     { t:"plate", text:[ko,en] 또는 없음(정문 이름판 글), s:[가로,세로], bg, fg, vert, back }
     공통: c 색("main", "accent"도 됨), p:[x,y,z](box, cyl 등은 가운데, arc와 shape는 발/원점), r:[rx,ry,rz](도), m:1 이면 x를 뒤집어 한 벌 더.
     rep:[n,dx,dy,dz] 이면 같은 부품을 n개 간격으로 늘어놓는다(담장 살, 창 줄 등). k:[sx,sy,sz]는 늘이기.
     { t:"lancet", s:[밑너비,높이,띠두께,깊이] } 뾰족 아치, { t:"roof", k:[가로,높이,깊이] } 기와 우진각 지붕 덩이.
     OSM에 정문이 건물 상자로 그려져 길을 막으면 site.json overrides(와 campus.json)에서 그 건물에 lm:1을 두면 world.js가 세우지 않는다. */
  function colorOf(c) { return c === "main" ? MAIN : c === "accent" ? ACC : (c || "#d9d4c8"); }
  function arcGeo(R, t, d, deg) {
    const a = (deg || 180) * D2R, a0 = (PI - a) / 2, sh = new T.Shape(), n = Math.max(8, Math.round(deg / 10) || 18);
    for (let i = 0; i <= n; i++) { const q = a0 + a * i / n; const x = Math.cos(q) * R, y = Math.sin(q) * R; i ? sh.lineTo(x, y) : sh.moveTo(x, y); }
    for (let i = n; i >= 0; i--) { const q = a0 + a * i / n; sh.lineTo(Math.cos(q) * (R - t), Math.sin(q) * (R - t)); }
    const g = new T.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false, curveSegments: 1 }); g.translate(0, -Math.sin(a0) * R, -d / 2); return g;
  }
  function shapeGeo(pts, d) {
    const sh = new T.Shape(); pts.forEach((q, i) => i ? sh.lineTo(q[0], q[1]) : sh.moveTo(q[0], q[1]));
    const g = new T.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false, curveSegments: 2 }); g.translate(0, 0, -d / 2); return g;
  }
  function lancetGeo(W, H, t, d) { /* 뾰족 아치(첨두): 밑 너비 W, 꼭대기 H, 띠 두께 t, 깊이 d. 발이 y=0 */
    const R = (W * W / 4 + H * H) / W, cx = R - W / 2, n = 14, o = [], inn = [];
    for (let i = 0; i <= n; i++) { const y = H * i / n; o.push([-(Math.sqrt(Math.max(0, R * R - y * y)) - cx), y]); }
    const Ri = R - t, Hi = Math.sqrt(Math.max(0, Ri * Ri - cx * cx));
    for (let i = 0; i <= n; i++) { const y = Hi * i / n; inn.push([-(Math.sqrt(Math.max(0, Ri * Ri - y * y)) - cx), y]); }
    const right = inn.map(q => [-q[0], q[1]]), left = inn.slice(0, -1);
    const all = o.concat(o.slice(0, -1).reverse().map(q => [-q[0], q[1]])).concat(right).concat(left.reverse());
    return shapeGeo(all, d);
  }
  function gableGeo(w, h, d) { return shapeGeo([[-w / 2, 0], [w / 2, 0], [0, h]], d); }
  function buildParts(P, parts, o, plateTxt) {
    for (const q of parts) {
      const c = colorOf(q.c), s = q.s || [1, 1, 1], r = q.r ? q.r.map(v => v * D2R) : null;
      const rep = q.rep || [1, 0, 0, 0];
      for (let k = 0; k < rep[0]; k++) {
        const p = [(q.p || [0, 0, 0])[0] + rep[1] * k, (q.p || [0, 0, 0])[1] + (rep[2] || 0) * k, (q.p || [0, 0, 0])[2] + (rep[3] || 0) * k];
        if (q.t === "plate") {
          const txt = q.text ? LL(q.text) : plateTxt; if (!txt) continue;
          const opt = { bg: colorOf(q.bg || "#20242c"), fg: colorOf(q.fg || "#f4efe2"), vert: !!q.vert, back: q.back !== false, ry: (q.ry || 0) * D2R };
          P.plate(txt, p, s[0], s[1], opt); if (q.m) P.plate(txt, [-p[0], p[1], p[2]], s[0], s[1], opt);
          continue;
        }
        let g;
        switch (q.t) {
          case "cyl": g = cyl(s[0], s[1], s[2], s[3] || 12); break;
          case "cone": g = cone(s[0], s[1], s[2] || 12); break;
          case "ball": g = ball(s[0], s[1] == null ? 1 : s[1]); break;
          case "arc": g = arcGeo(s[0], s[1], s[2], s[3] || 180); break;
          case "gable": g = gableGeo(s[0], s[1], s[2]); break;
          case "shape": g = shapeGeo(q.pts, q.d || 1); break;
          case "lancet": g = lancetGeo(s[0], s[1], s[2], s[3] || 1.2); break;
          case "roof": g = cyl(.01, .7071, 1, 4); g.rotateY(PI / 4); break; // 우진각 지붕: k:[가로,높이,깊이]로 늘인다
          case "torus": g = torus(s[0], s[1], (s[2] || 360) * D2R, s[3] || 18); break;
          default: g = box(s[0], s[1], s[2]);
        }
        if (q.m) P.pair(g, c, p, r, q.k); else P.add(g, c, p, r, q.k);
      }
    }
  }

  /* ---------- 종류별 모양(발이 y=0, 정면이 +z, 가로가 x) ---------- */
  const KINDS = {
    gate(P, o) {
      const st = o.style || "arch", w = o.w || 16, h = o.h || 7, col = o.color || "#d9d4c8", acc = o.accent || MAIN;
      const plateTxt = o.plate || o.name;
      if (st === "hanok") {
        // 한옥 대문: 둥근 기둥 4개, 주춧돌, 창방, 겹처마 기와지붕, 현판
        // mid: 가운데 칸 너비(큰 길을 넘는 문은 가운데 칸을 넓힌다). 없으면 세 칸이 같다
        const wood = o.wood || "#8a3b26", roof = o.roof || "#3b3f44", W = Math.min(w, o.mid ? 40 : 12), cz = 1.6, m2 = (o.mid || W / 3) / 2;
        for (const x of [-W / 2, -m2, m2, W / 2]) for (const z of [-cz, cz]) {
          P.add(box(.9, .5, .9), "#bdb6a6", [x, .25, z]);
          P.add(cyl(.28, .3, h - .5, 10), wood, [x, .5 + (h - .5) / 2, z]);
        }
        for (const z of [-cz, cz]) P.add(box(W + .8, .45, .4), "#2f6b57", [0, h - .1, z]); // 단청 초록 창방
        P.add(box(W + .6, .3, cz * 2 + .5), wood, [0, h + .2, 0]);
        // 지붕: 낮은 사다리꼴 두 장 + 용마루, 처마 끝을 살짝 올림
        const rw = W + 4, rd = cz * 2 + 4, ry = h + .35;
        P.add(cyl(.01, 1, 1, 4), roof, [0, ry + 1.1, 0], [0, PI / 4, 0], [rw * .74, 2.2, rd * .74]);
        P.add(box(rw * .72, .45, .5), "#2a2d31", [0, ry + 2.25, 0]);
        P.pair(box(.5, .5, .6), "#2a2d31", [rw * .37, ry + 2.35, 0], [0, 0, .5]);
        for (const z of [-1, 1]) P.add(box(rw, .18, 1.2), roof, [0, ry + .05, z * (rd / 2 - .4)], [z * .25, 0, 0]);
        P.plate(plateTxt, [0, h - .95, cz + .26], Math.min(W * .45, 4.2), .9, { bg: "#1d2a2a", fg: "#e9c46a" });
        return;
      }
      if (st === "parts" && Array.isArray(o.parts)) { buildParts(P, o.parts, o, plateTxt); return; }
      if (st === "rainbow") {
        // 무지개 아치: 반원 고리를 겹쳐 쌓음
        const cols = o.colors || ["#e63946", "#f4a261", "#f6d55c", "#3caea3", "#20639b", "#5e4b9c"], R = w / 2, t = .45;
        cols.forEach((c, i) => P.add(torus(R - i * t * 1.05, t * .55, PI, 24), c, [0, .2, 0], 0, [1, 1, 2.2]));
        P.pair(box(1.2, .6, 2.4), "#c9c3b5", [R - cols.length * t * .5, .3, 0]);
        P.plate(plateTxt, [0, R + .9, 0], Math.min(w * .5, 7), 1.1, { bg: "#ffffff", fg: acc });
        return;
      }
      if (st === "pylon") {
        // 따로 선 두 탑(교문 기둥형), 한쪽 탑에 세로 이름판
        const pw = o.pw || 1.8, ph = h * 1.3;
        P.pair(box(pw, ph, pw), col, [w / 2, ph / 2, 0]);
        P.pair(box(pw + .4, .5, pw + .4), shade(col, -.12), [w / 2, ph + .25, 0]);
        P.pair(box(pw * .5, ph * .55, .08), acc, [w / 2, ph * .55, pw / 2 + .02]);
        P.pair(box(pw + .6, .6, pw + .6), "#9d978a", [w / 2, .3, 0]);
        P.plate(plateTxt, [w / 2, ph * .55, pw / 2 + .08], ph * .5, pw * .45, { vert: true });
        P.plate(plateTxt, [-w / 2, ph * .55, pw / 2 + .08], ph * .5, pw * .45, { vert: true, back: false });
        return;
      }
      if (st === "frame") {
        // 현대식 문틀: 얇은 기둥 + 넓은 판 지붕 + 학교색 띠
        P.pair(box(.8, h, 2.2), col, [w / 2, h / 2, 0]);
        P.add(box(w + 3, .7, 3.4), col, [0, h + .35, 0]);
        P.add(box(w + 3.02, .22, 3.42), acc, [0, h + .1, 0]);
        P.pair(box(1.6, .5, 3), "#8f8a7f", [w / 2, .25, 0]);
        P.plate(plateTxt, [0, h + .36, 1.72], Math.min(w * .6, 9), .6, { bg: col, fg: "#1d1d1d" });
        return;
      }
      // arch(기본): 두 기둥 + 들보 + 이름판, 기둥 위 갓
      const pw = o.pw || 1.6, bh = o.bh || 1.4;
      P.pair(box(pw, h, pw), col, [w / 2, h / 2, 0]);
      P.pair(box(pw + .5, .6, pw + .5), "#8f8a7f", [w / 2, .3, 0]);
      P.add(box(w + pw + 1.2, bh, pw * .9), col, [0, h + bh / 2, 0]);
      P.add(box(w + pw + 1.4, .25, pw * .95), acc, [0, h + bh + .12, 0]);
      P.pair(box(pw * .3, h * .7, .06), acc, [w / 2, h * .45, pw / 2 + .02]);
      P.plate(plateTxt, [0, h + bh / 2, pw * .45 + .03], Math.min(w * .7, 10), bh * .72, { bg: acc, fg: "#ffffff" });
    },
    clocktower(P, o) {
      const n = o.sides || 4, h = o.h || 20, r = o.r || 2.2, col = o.color || "#e6e0d2", cap = o.cap || "pyramid", face = r * .78;
      P.add(cyl(r * 1.5, r * 1.6, .8, n), "#9d978a", [0, .4, 0], [0, PI / n, 0]);
      P.add(cyl(r * .9, r, h, n), col, [0, h / 2 + .8, 0], [0, PI / n, 0]);
      P.add(cyl(r * 1.08, r * 1.08, .5, n), o.accent || MAIN, [0, h * .78, 0], [0, PI / n, 0]);
      const apo = r * .9 * Math.cos(PI / n) + .04;
      for (let i = 0; i < (o.faces === false ? 0 : n); i++) {
        const a = i * 2 * PI / n, y = h * .88;
        const ax = Math.sin(a) * apo, az = Math.cos(a) * apo;
        P.add(cyl(face * .62, face * .62, .1, 20), "#fbf7ea", [ax, y, az], [PI / 2, 0, -a]);
        P.add(box(.12, face * .5, .06), "#1b1b1b", [ax * 1.02, y + face * .2, az * 1.02], [0, a, 0]);
        P.add(box(face * .35, .12, .06), "#1b1b1b", [ax * 1.03 + Math.cos(a) * face * .14, y, az * 1.03 - Math.sin(a) * face * .14], [0, a, 0]);
      }
      if (cap === "spire") P.add(cone(r * .95, h * .3, n), o.roof || "#4a5560", [0, h + .8 + h * .15, 0], [0, PI / n, 0]);
      else if (cap === "flat") P.add(cyl(r * 1.15, r * 1.15, .6, n), o.roof || shade(col, -.15), [0, h + 1.1, 0], [0, PI / n, 0]);
      else P.add(cone(r * 1.2, r * 1.6, n), o.roof || "#4a5560", [0, h + .8 + r * .8, 0], [0, PI / n, 0]);
      if (o.plate) P.plate(o.plate, [0, 2.4, r * .95 * Math.cos(PI / n) + .06], r * 1.1, .55);
    },
    pagoda(P, o) {
      // 석탑: 기단 2층, 몸돌과 지붕돌을 줄여 가며 쌓고 머리장식
      const n = o.floors || 5, s = o.size || 1, stone = o.color || "#a8a59c", dark = shade(stone, -.12);
      let y = 0;
      P.add(box(5 * s, 1.1 * s, 5 * s), dark, [0, .55 * s, 0]); y += 1.1 * s;
      P.add(box(4 * s, 1.3 * s, 4 * s), stone, [0, y + .65 * s, 0]); y += 1.3 * s;
      P.add(box(4.4 * s, .25 * s, 4.4 * s), dark, [0, y + .12 * s, 0]); y += .25 * s;
      for (let i = 0; i < n; i++) {
        const k = 1 - i * .11, bh = (i ? .75 : 1.3) * s * k;
        P.add(box(2.2 * s * k, bh, 2.2 * s * k), stone, [0, y + bh / 2, 0]); y += bh;
        P.add(cyl(2.15 * s * k * 1.25, 2.5 * s * k * 1.25, .38 * s, 4), dark, [0, y + .19 * s, 0], [0, PI / 4, 0]); y += .38 * s;
        P.add(cyl(1.4 * s * k, 2 * s * k, .2 * s, 4), stone, [0, y + .1 * s, 0], [0, PI / 4, 0]); y += .2 * s;
      }
      P.add(cyl(.12 * s, .18 * s, 1.4 * s, 6), "#6e6a61", [0, y + .7 * s, 0]);
      for (let i = 0; i < 3; i++) P.add(ball(.22 * s - i * .04 * s, 0), "#6e6a61", [0, y + .4 * s + i * .4 * s, 0]);
    },
    stele(P, o) {
      const w = o.w || 2.4, h = o.h || 3.4, col = o.color || "#5b5e63";
      P.add(box(w + 1.4, .6, 1.8), "#b4ae9f", [0, .3, 0]);
      P.add(box(w + .6, .5, 1.2), "#a19b8d", [0, .85, 0]);
      P.add(box(w, h, .5), col, [0, 1.1 + h / 2, 0]);
      P.add(box(w + .3, .35, .7), shade(col, -.08), [0, 1.1 + h + .17, 0]);
      if (o.plate !== false) P.plate(o.plate || o.name, [0, 1.1 + h * .62, .26], w * .82, h * .5, { bg: col, fg: "#e8dcb8" });
    },
    obelisk(P, o) {
      const h = o.h || 12, r = o.r || 1, col = o.color || "#d8d2c4";
      P.add(box(r * 4, .8, r * 4), "#9d978a", [0, .4, 0]);
      P.add(box(r * 2.6, 1.2, r * 2.6), shade(col, -.1), [0, 1.4, 0]);
      P.add(cyl(r * .55, r, h, 4), col, [0, 2 + h / 2, 0], [0, PI / 4, 0]);
      P.add(cone(r * .55, r * 1.2, 4), o.accent || ACC, [0, 2 + h + r * .6, 0], [0, PI / 4, 0]);
      if (o.plate) P.plate(o.plate, [0, 1.4, r * 1.3 + .04], r * 2.2, .7);
    },
    statue(P, o) {
      // 받침대 위 사람 모양(청동색). pose: wave|stand|book
      const ph = o.ph || 2.2, s = o.size || 1.3, col = o.color || "#6d5a3c", base = "#b9b2a2";
      P.add(box(2.6 * s, .5, 2.6 * s), shade(base, -.1), [0, .25, 0]);
      P.add(box(1.9 * s, ph, 1.9 * s), base, [0, .5 + ph / 2, 0]);
      const y = .5 + ph;
      P.pair(cyl(.16 * s, .14 * s, 1 * s, 6), col, [.2 * s, y + .5 * s, 0]);
      P.add(cyl(.42 * s, .32 * s, 1 * s, 8), col, [0, y + 1.45 * s, 0]);
      P.add(ball(.27 * s, 1), col, [0, y + 2.18 * s, 0]);
      P.add(cyl(.11 * s, .1 * s, .85 * s, 6), col, [-.5 * s, y + 1.45 * s, 0], [0, 0, -.25]);
      if (o.pose === "wave") P.add(cyl(.11 * s, .1 * s, .85 * s, 6), col, [.55 * s, y + 2.1 * s, 0], [0, 0, 2.6]);
      else if (o.pose === "book") { P.add(cyl(.11 * s, .1 * s, .7 * s, 6), col, [.45 * s, y + 1.5 * s, .2 * s], [1.2, 0, .3]); P.add(box(.5 * s, .08 * s, .38 * s), col, [.3 * s, y + 1.62 * s, .45 * s], [.4, 0, 0]); }
      else P.add(cyl(.11 * s, .1 * s, .85 * s, 6), col, [.5 * s, y + 1.45 * s, 0], [0, 0, .25]);
      if (o.plate !== false) P.plate(o.plate || o.name, [0, .5 + ph * .55, .95 * s + .03], 1.6 * s, .45, { bg: "#2c2a26", fg: "#e2cf9a" });
    },
    sculpture(P, o) {
      // 추상 조형물: 꼬아 쌓은 판, 고리, 또는 불꽃 모양(style twist|ring|flame|wing)
      const h = o.h || 6, col = o.color || "#c9cfd6", acc = o.accent || ACC, st = o.style || "twist";
      P.add(cyl(2.2, 2.4, .6, 12), "#a6a090", [0, .3, 0]);
      if (st === "ring") { P.add(torus(h * .38, .35, 2 * PI, 28), col, [0, h * .45 + .6, 0]); P.add(torus(h * .25, .28, 2 * PI, 24), acc, [0, h * .45 + .6, 0], [0, PI / 2, 0]); }
      else if (st === "flame") { for (let i = 0; i < 5; i++) P.add(cone(.9 - i * .12, h * (.6 + i * .1), 5), i % 2 ? acc : col, [Math.sin(i * 2.4) * .5, .6 + h * (.3 + i * .05), Math.cos(i * 2.4) * .5], [Math.sin(i) * .15, i, Math.cos(i) * .15]); }
      else if (st === "wing") { P.pair(box(.3, h, 2.2), col, [.9, .6 + h / 2, 0], [0, 0, -.22]); P.add(ball(.7, 1), acc, [0, .6 + h * .95, 0]); }
      else { const nn = 9; for (let i = 0; i < nn; i++) P.add(box(2.2 - i * .12, h / nn * .8, .45), i % 3 === 2 ? acc : col, [0, .6 + (i + .5) * h / nn, 0], [0, i * .3, 0]); }
      if (o.plate) P.plate(o.plate, [0, .3, 2.45], 2.4, .5);
    },
    fountain(P, o) {
      const r = o.r || 5, stone = o.color || "#cfc8b8", water = "#6fa7c7";
      P.add(torus(r, .35, 2 * PI, 32), stone, [0, .45, 0], [PI / 2, 0, 0]);
      P.add(cyl(r, r, .2, 32), water, [0, .4, 0]);
      P.add(cyl(.5, .7, 1.6, 10), stone, [0, 1, 0]);
      P.add(cyl(1.6, .5, .4, 14), stone, [0, 1.9, 0]);
      P.add(cyl(1.4, 1.4, .1, 14), water, [0, 2.05, 0]);
      P.add(cone(.35, 2.2, 8), "#d4ecf7", [0, 3.1, 0]);
      for (let i = 0; i < 6; i++) { const a = i * PI / 3; P.add(cone(.18, 1.6, 6), "#d4ecf7", [Math.cos(a) * r * .55, 1.1, Math.sin(a) * r * .55], [Math.sin(a) * .35, 0, -Math.cos(a) * .35]); }
    },
    anchor(P, o) {
      const s = o.size || 1, col = o.color || "#2b2f36", acc = o.accent || "#b8372d";
      P.add(box(5 * s, .8, 3 * s), "#b5ae9f", [0, .4, 0]);
      const y = .8;
      P.add(cyl(.28 * s, .28 * s, 6 * s, 10), col, [0, y + 3.4 * s, 0]);
      P.add(torus(.6 * s, .16 * s, 2 * PI, 16), col, [0, y + 6.9 * s, 0]);
      P.add(cyl(.18 * s, .18 * s, 3.6 * s, 8), acc, [0, y + 5.6 * s, 0], [0, 0, PI / 2]);
      P.add(torus(2.2 * s, .26 * s, PI, 20), col, [0, y + 2.6 * s, 0], [0, 0, PI]);
      P.pair(cone(.55 * s, 1.2 * s, 4), col, [2.2 * s, y + 2.75 * s, 0], [0, 0, -.5]);
      P.add(cone(.4 * s, .7 * s, 8), col, [0, y + .3 * s, 0], [PI, 0, 0]);
      if (o.plate) P.plate(o.plate, [0, .4, 1.5 * s + .03], 4 * s, .55);
    },
    rock(P, o) {
      // 교명 표지석: 다듬지 않은 큰 돌에 학교 이름
      const w = o.w || 6, h = o.h || 2.6, col = o.color || "#8c8577";
      const g = ball(1, 1), a = g.attributes.position; let seed = 3;
      const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < a.count; i++) { const k = .85 + rnd() * .25; a.setXYZ(i, a.getX(i) * k, a.getY(i) * k, a.getZ(i) * k); }
      P.add(g, col, [0, h * .45, 0], 0, [w / 2, h / 2, 1.1]);
      P.add(cyl(w * .62, w * .66, .3, 14), "#7d8a5a", [0, .1, 0], 0, [1, 1, .45]);
      P.plate(o.plate || o.name, [0, h * .5, 1.02], w * .66, h * .32, { bg: col, fg: o.ink || "#2a2620" });
    },
    hareubang(P, o) {
      // 제주 돌하르방 한 쌍(mascot.js 모양 재사용, 없으면 단순형)
      const s = o.size || 2.4, sp = o.w || 6, col = o.color || "#5b5a57";
      const B = window.SchoolMascot && window.SchoolMascot.build;
      for (const x of [-sp / 2, sp / 2]) {
        P.add(box(1.6, .4, 1.6), "#a39e92", [x, .2, 0]);
        if (B) { try { let g = B({ kind: "hareubang", body: col, dark: shade(col, -.15) }); if (g.index) g = g.toNonIndexed(); if (!g.attributes.normal) g.computeVertexNormals(); g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(x, .4, 0), new T.Quaternion(), new T.Vector3(s, s, s))); if (g.attributes.color) { P.g.push(g); continue; } } catch (e) { /* 단순형으로 */ } }
        P.add(cyl(.55, .65, 1.6, 10), col, [x, 1.2, 0]); P.add(ball(.6, 1), col, [x, 2.4, 0], 0, [1, 1.15, 1]); P.add(cyl(.62, .62, .35, 12), shade(col, -.1), [x, 3.05, 0]);
      }
    },
    animal(P, o) {
      // 학교 상징 동물 조각상: mascot.js 모양을 크게 키워 받침 위에(청동 또는 학교색)
      const s = o.size || 3, ph = o.ph || 1.6, base = o.base || "#b9b2a2", Bm = window.SchoolMascot && window.SchoolMascot.build;
      P.add(box(2.4 * s * .8, .4, 2.4 * s * .8), shade(base, -.1), [0, .2, 0]);
      P.add(box(2 * s * .8, ph, 2 * s * .8), base, [0, .4 + ph / 2, 0]);
      const opt = Object.assign({}, S.mascot || {}, o.animal || {});
      if (o.bronze) Object.assign(opt, { body: o.bronze, belly: shade(o.bronze, .08), dark: shade(o.bronze, -.12), legs: o.bronze, accent: shade(o.bronze, .1) });
      let ok = false;
      if (Bm) { try { let g = Bm(opt); if (g.index) g = g.toNonIndexed(); if (!g.attributes.normal) g.computeVertexNormals(); g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(0, .4 + ph, 0), new T.Quaternion(), new T.Vector3(s, s, s))); if (g.attributes.color) { P.g.push(g); ok = true; } } catch (e) { /* 아래 대체 */ } }
      if (!ok) { P.add(ball(.6 * s, 1), o.bronze || MAIN, [0, .4 + ph + .6 * s, 0]); }
      if (o.plate !== false) P.plate(o.plate || o.name, [0, .4 + ph * .5, s * .8 + .03], Math.min(2 * s * .8 - .2, 3.2), .5, { bg: "#2c2a26", fg: "#e2cf9a" });
    },
    cairn(P, o) {
      // 돌탑: 둥근 돌을 원뿔꼴로 쌓음
      const h = o.h || 3, r = o.r || 1.4, col = o.color || "#8f8a80"; let seed = 11;
      const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 26; i++) { const t = i / 26, rr = r * (1 - t * .8), a = i * 2.4; P.add(ball(.32 + rnd() * .18 - t * .12, 0), shade(col, (rnd() - .5) * .12), [Math.cos(a) * rr * .7, .3 + t * h, Math.sin(a) * rr * .7], [rnd(), rnd(), 0], [1, .7, 1]); }
      P.add(ball(.35, 0), shade(col, -.08), [0, h + .4, 0], 0, [1, 1.3, 1]);
    },
    flags(P, o) {
      const n = o.n || 3, h = o.h || 12, gap = o.gap || 3, cols = o.colors || ["#ffffff", MAIN, ACC];
      for (let i = 0; i < n; i++) {
        const x = (i - (n - 1) / 2) * gap;
        P.add(cyl(.2, .2, .4, 8), "#9a958a", [x, .2, 0]);
        P.add(cyl(.07, .1, h, 6), "#d8dbe0", [x, h / 2, 0]);
        P.add(box(2.4, 1.6, .05), cols[i % cols.length], [x + 1.25, h - 1, 0]);
      }
    },
    lighthouse(P, o) {
      const h = o.h || 12, r = o.r || 1.6, a = o.color || "#ffffff", b = o.accent || "#c8302c";
      P.add(cyl(r * 1.6, r * 1.8, .8, 12), "#9d978a", [0, .4, 0]);
      const n = 4; for (let i = 0; i < n; i++) { const r0 = r * (1 - i * .08), r1 = r * (1 - (i + 1) * .08); P.add(cyl(r1, r0, h / n, 14), i % 2 ? b : a, [0, .8 + (i + .5) * h / n, 0]); }
      P.add(cyl(r * .85, r * .85, .3, 14), "#333", [0, .8 + h + .15, 0]);
      P.add(cyl(r * .55, r * .55, 1.4, 10), "#ffe9a8", [0, .8 + h + 1, 0]);
      P.add(cone(r * .8, 1.2, 12), b, [0, .8 + h + 2.3, 0]);
    },
    ship(P, o) {
      // 실습선: 선체, 흰 갑판실, 굴뚝, 마스트(길이 L, +z가 뱃머리)
      const Lh = o.len || 60, B = o.beam || 11, hull = o.color || "#20324f", acc = o.accent || "#b8372d";
      P.add(box(B, 4, Lh * .8), hull, [0, 2, -Lh * .05]);
      P.add(box(B * .707, 4, B * .707), hull, [0, 2, Lh * .35], [0, PI / 4, 0], [1, 1, 2.2]);
      P.add(box(B * 1.01, .6, Lh * .8), acc, [0, .5, -Lh * .05]);
      P.add(box(B * .8, 3, Lh * .3), "#f2f2ee", [0, 5.5, -Lh * .05]);
      P.add(box(B * .7, 2.4, Lh * .16), "#f2f2ee", [0, 8.2, -Lh * .02]);
      P.add(box(B * .72, .6, Lh * .05), "#2a3a48", [0, 8.6, Lh * .06]);
      P.add(cyl(1.2, 1.4, 4, 10), MAIN, [0, 9.5, -Lh * .2]);
      P.add(cyl(.18, .22, 10, 6), "#e8e8e8", [0, 13, Lh * .05]);
      P.add(cyl(.12, .12, B * .7, 6), "#e8e8e8", [0, 16, Lh * .05], [0, 0, PI / 2]);
      if (o.plate) P.plate(o.plate, [B / 2 + .03, 3.2, Lh * .2], Lh * .22, 1.1, { ry: PI / 2, bg: hull, fg: "#ffffff" });
    }
  };

  /* ---------- 정문 방향: 가까운 차길에 직각으로, 길 한가운데로 ---------- */
  const RW = { motorway: 14, trunk: 12, primary: 11, secondary: 9, tertiary: 8, residential: 6, unclassified: 6, service: 4.5, living_street: 5, pedestrian: 5 };
  function alignToRoad(D, x, z, maxD) {
    let best = null;
    for (const r of D.r || []) {
      const rw = RW[r.t]; if (!rw || r.tu) continue;
      const p = r.p;
      for (let i = 1; i < p.length; i++) {
        const ax = p[i - 1][0], az = p[i - 1][1], dx = p[i][0] - ax, dz = p[i][1] - az, L2 = dx * dx + dz * dz || 1;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)), qx = ax + dx * t, qz = az + dz * t, d = Math.hypot(qx - x, qz - z);
        if (d < maxD && (!best || d - rw * .3 < best.d - best.rw * .3)) best = { d, x: qx, z: qz, dx, dz, rw };
      }
    }
    if (!best) return null;
    const l = Math.hypot(best.dx, best.dz) || 1, sx = -best.dz / l, sz = best.dx / l; // 길에 직각
    return { x: best.x, z: best.z, yaw: Math.atan2(-sz, sx), w: best.rw + 6 };
  }

  /* ---------- 이름판 아틀라스(캔버스 하나) ---------- */
  function atlas(list) {
    const CW = 512, CH = 96, cols = 2, rows = Math.max(1, Math.ceil(list.length / cols));
    const cv = document.createElement("canvas"); cv.width = CW * cols; cv.height = CH * rows;
    const g = cv.getContext("2d");
    list.forEach((pl, i) => {
      const x0 = (i % cols) * CW, y0 = Math.floor(i / cols) * CH;
      g.fillStyle = pl.bg; g.fillRect(x0, y0, CW, CH);
      g.strokeStyle = "rgba(255,255,255,.25)"; g.lineWidth = 4; g.strokeRect(x0 + 6, y0 + 6, CW - 12, CH - 12);
      g.fillStyle = pl.fg; g.textAlign = "center"; g.textBaseline = "middle";
      let fs = 56; const txt = pl.text;
      do { g.font = `bold ${fs}px "Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif`; fs -= 2; } while (g.measureText(txt).width > CW - 36 && fs > 16);
      g.fillText(txt, x0 + CW / 2, y0 + CH / 2 + 2);
      pl.uv = [x0 / cv.width, 1 - (y0 + CH) / cv.height, (x0 + CW) / cv.width, 1 - y0 / cv.height];
    });
    const tex = new T.CanvasTexture(cv); tex.anisotropy = 4; if ("colorSpace" in tex) tex.colorSpace = T.SRGBColorSpace;
    return tex;
  }

  K.onBuilt(function () {
    const D = K.D || {}, hAt = K.hAt || (() => 0), tier = K.tier || "mid";
    const B = K.bounds || D.bounds || [-1e4, -1e4, 1e4, 1e4];
    const list = [], geos = [], plates = [];
    for (let o of S.landmarks) {
      const fn = KINDS[o.kind]; if (!fn || !o.at) continue;
      let x = o.at[0], z = o.at[1], yaw = o.rot != null ? o.rot * D2R : 0;
      if (o.kind === "gate" && window.GateFit) {
        // 길에 맞추고, 기둥과 담이 차도를 밟지 않게 길 따라 옮긴다(campus-gatefit.js)
        try { const g = GateFit.place(D, o); x = g.x; z = g.z; yaw = g.yaw; if (g.w !== o.w) o = Object.assign({}, o, { w: g.w }); } catch (e) { console.warn("gatefit", o.id, e); }
      } else if (o.kind === "gate" && o.rot == null) { const a = alignToRoad(D, x, z, o.snap || 25); if (a) { x = a.x; z = a.z; yaw = a.yaw; if (!o.w) o = Object.assign({}, o, { w: Math.max(10, Math.min(26, a.w)) }); } }
      if (!(x > B[0] && x < B[2] && z > B[1] && z < B[3])) continue;
      // 건물 안에 떨어지면 가까운 빈자리로(정문, 배는 그대로)
      if (o.kind !== "gate" && o.kind !== "ship" && K.buildingAt) {
        const clear = (px, pz) => !K.buildingAt(px, pz) && !(K.buildingsNear && K.distToBuilding && K.buildingsNear(px, pz, 4).some(b => K.distToBuilding(b, px, pz) < 3));
        if (!clear(x, z)) { let ok = false; for (let R = 4; R <= 60 && !ok; R += 4) for (let a = 0; a < 16 && !ok; a++) { const px = x + Math.cos(a * PI / 8) * R, pz = z + Math.sin(a * PI / 8) * R; if (clear(px, pz)) { x = px; z = pz; ok = true; } } }
      }
      if (o.kind === "animal" && !o.name) {
        const mn = (S.mascot && S.mascot.name) || ["상징물", "Mascot"];
        o = Object.assign({ name: [mn[0] + " 조각상", (mn[1] || mn[0]) + " Statue"], about: [`학교 상징물 ${mn[0]}의 모습을 크게 본뜬 조각상이에요. 게임에서 세운 것이라 실제 캠퍼스에는 없어요.`, `A big statue of ${mn[1] || mn[0]}, the school mascot. It was made for the game and is not on the real campus.`] }, o);
      }
      o = Object.assign({}, o, { name: LL(o.name), plate: o.plate === false ? false : (o.plate ? LL(o.plate) : undefined) });
      const P = new Parts();
      try { fn(P, o); } catch (e) { console.warn("landmark", o.id, e); continue; }
      // 땅에 맞춤: 발자국 네 귀퉁이 중 가장 낮은 곳, 밑으로 기초를 내림
      const rr = o.kind === "ship" ? 0 : Math.max(3, (o.w || 6) / 2);
      let y = hAt(x, z); for (const [a, b] of [[rr, 0], [-rr, 0], [0, rr], [0, -rr]]) y = Math.min(y, hAt(x + a * Math.cos(yaw), z - a * Math.sin(yaw) + b));
      if (o.kind === "ship") y = o.y != null ? o.y : y - 1;
      if (o.kind !== "ship") P.add(box(Math.max(2, (o.w || 4) * .5), 2, 2), "#8f8a7f", [0, -1, 0]);
      const M = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), yaw), new T.Vector3(1, 1, 1));
      let v0 = 0; for (const g of geos) v0 += g.attributes.position.count; let vc = 0;
      for (const g of P.g) { if (!g.attributes.normal) g.computeVertexNormals(); g.applyMatrix4(M); geos.push(g); vc += g.attributes.position.count; }
      for (const pl of P.pl) { if (!pl.text) continue; pl.M = M; plates.push(pl); if (pl.back) plates.push(Object.assign({}, pl, { flip: true })); }
      list.push({ id: o.id || o.kind + list.length, o, x, z, y, yaw, v0, vc, M, r: Math.max(8, (o.w || 6) / 2 + 6), name: o.name, about: o.about });
    }
    if (!list.length) return;

    // 몸체: 정점 색 메시 하나
    let n = 0; for (const g of geos) n += g.attributes.position.count;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3); let off = 0;
    for (const g of geos) { pos.set(g.attributes.position.array, off * 3); nor.set(g.attributes.normal.array, off * 3); col.set(g.attributes.color.array, off * 3); off += g.attributes.position.count; g.dispose(); }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.BufferAttribute(pos, 3)); geo.setAttribute("normal", new T.BufferAttribute(nor, 3)); geo.setAttribute("color", new T.BufferAttribute(col, 3));
    geo.computeBoundingSphere();
    const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .78, metalness: .05 });
    const mesh = new T.Mesh(geo, mat); mesh.name = "campus-landmarks"; mesh.castShadow = tier !== "low"; mesh.receiveShadow = tier === "high"; mesh.matrixAutoUpdate = false; mesh.updateMatrix();
    K.scene.add(mesh);

    // 이름판: 글자 아틀라스 텍스처 하나 + 사각형들
    let pmesh = null;
    if (plates.length) {
      const tex = atlas(plates.filter(p => !p.flip));
      for (const p of plates) if (p.flip) p.uv = plates.find(q => !q.flip && q.text === p.text && q.p === p.p).uv;
      const pp = [], pu = [], pn = [], v = new T.Vector3(), nm = new T.Vector3(), nmat = new T.Matrix3();
      for (const p of plates) {
        const hw = p.w / 2, hh = p.h / 2, [u0, v0, u1, v1] = p.uv, R = new T.Matrix4().makeRotationY(p.ry + (p.flip ? PI : 0));
        const L0 = new T.Matrix4().makeTranslation(p.p[0], p.p[1], p.flip ? -p.p[2] : p.p[2]).multiply(R);
        if (p.vert) L0.multiply(new T.Matrix4().makeRotationZ(-PI / 2));
        const W = new T.Matrix4().multiplyMatrices(p.M, L0); nmat.getNormalMatrix(W);
        const c = [[-hw, -hh, u0, v0], [hw, -hh, u1, v0], [hw, hh, u1, v1], [-hw, hh, u0, v1]];
        for (const i of [0, 1, 2, 0, 2, 3]) { v.set(c[i][0], c[i][1], .012).applyMatrix4(W); pp.push(v.x, v.y, v.z); pu.push(c[i][2], c[i][3]); nm.set(0, 0, 1).applyMatrix3(nmat).normalize(); pn.push(nm.x, nm.y, nm.z); }
      }
      const pg = new T.BufferGeometry();
      pg.setAttribute("position", new T.Float32BufferAttribute(pp, 3)); pg.setAttribute("uv", new T.Float32BufferAttribute(pu, 2)); pg.setAttribute("normal", new T.Float32BufferAttribute(pn, 3));
      pmesh = new T.Mesh(pg, new T.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: .45, roughness: .6, metalness: .1, polygonOffset: true, polygonOffsetFactor: -2 }));
      pmesh.name = "campus-landmark-plates"; pmesh.matrixAutoUpdate = false; pmesh.updateMatrix(); K.scene.add(pmesh);
    }

    // 실사 모델(o.model, 꼬리표 붙은 glTF JSON): 가까이 오면 불러와 도형 모델과 바꾼다. 같은 파일은 한 번만 받는다.
    const NEAR = tier === "low" ? 260 : 450, cache = {};
    function hideRange(m) {
      const a = geo.attributes.position, p0 = m.v0 * 3, x = a.array[p0], y = a.array[p0 + 1], z = a.array[p0 + 2];
      for (let i = m.v0; i < m.v0 + m.vc; i++) { a.array[i * 3] = x; a.array[i * 3 + 1] = y; a.array[i * 3 + 2] = z; }
      a.needsUpdate = true;
    }
    function placeModel(m, base) {
      const o = m.o, g = new T.Group(); g.name = "landmark-model-" + m.id;
      const copies = o.kind === "hareubang" ? [[-(o.w || 6) / 2, 0], [(o.w || 6) / 2, 0]] : [[0, 0]];
      for (const [cx, cz] of copies) { const mm = new T.Mesh(base.geo, base.mat); mm.position.set(cx, (o.my || 0), cz); mm.scale.setScalar(base.k * (o.ms || 1)); mm.rotation.y = (o.mrot || 0) * D2R; mm.castShadow = tier !== "low"; mm.updateMatrix(); mm.matrixAutoUpdate = false; g.add(mm); }
      g.applyMatrix4(m.M); g.updateMatrix(); g.matrixAutoUpdate = false; K.scene.add(g); g.updateMatrixWorld(true); m.model = g; hideRange(m);
    }
    function loadModel(m) {
      const url = m.o.model, mh = m.o.mh || 10;
      m.loading = true;
      (cache[url] = cache[url] || readGLTF(url)).then(r => { placeModel(m, { geo: r.geo, mat: r.mat, k: m.o.ml ? m.o.ml / r.len : mh / r.h }); }).catch(e => console.warn("landmark model", url, e));
    }
    async function readGLTF(url) {
      const j = await (await fetch(url)).json();
      const bufs = await Promise.all(j.buffers.map(b => fetch(b.uri).then(r => r.arrayBuffer())));
      const TA = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array, 5121: Uint8Array, 5122: Int16Array, 5120: Int8Array };
      const NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
      const acc = i => {
        const a = j.accessors[i], bv = j.bufferViews[a.bufferView], C = TA[a.componentType], n = NC[a.type], es = C.BYTES_PER_ELEMENT * n, st = bv.byteStride || es, off = (bv.byteOffset || 0) + (a.byteOffset || 0);
        let out;
        if (st === es) out = new C(bufs[bv.buffer].slice(off, off + a.count * es));
        else { out = new C(a.count * n); const dv = new C(bufs[bv.buffer]); for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) out[k * n + c] = dv[(off + k * st) / C.BYTES_PER_ELEMENT + c]; }
        if (a.normalized && C !== Float32Array) { const mx = { 5121: 255, 5120: 127, 5123: 65535, 5122: 32767 }[a.componentType], f = new Float32Array(out.length); for (let k = 0; k < out.length; k++) f[k] = Math.max(-1, out[k] / mx); out = f; }
        return { arr: out, n };
      };
      // 장면의 첫 메시(노드 변환 포함)만 쓴다
      let node = null, Mw = new T.Matrix4();
      const walk = (ni, P) => { const nd = j.nodes[ni], L = new T.Matrix4(); if (nd.matrix) L.fromArray(nd.matrix); else L.compose(new T.Vector3(...(nd.translation || [0, 0, 0])), new T.Quaternion(...(nd.rotation || [0, 0, 0, 1])), new T.Vector3(...(nd.scale || [1, 1, 1]))); const W = P.clone().multiply(L); if (nd.mesh != null && !node) { node = nd; Mw = W; } (nd.children || []).forEach(c => walk(c, W)); };
      (j.scenes[j.scene || 0].nodes || []).forEach(n => walk(n, new T.Matrix4()));
      const prim = j.meshes[node.mesh].primitives[0], at = prim.attributes, geo = new T.BufferGeometry();
      const pa = acc(at.POSITION); geo.setAttribute("position", new T.BufferAttribute(pa.arr instanceof Float32Array ? pa.arr : Float32Array.from(pa.arr), 3));
      if (at.NORMAL != null) { const na = acc(at.NORMAL); geo.setAttribute("normal", new T.BufferAttribute(Float32Array.from(na.arr), 3)); }
      if (at.TEXCOORD_0 != null) { const ua = acc(at.TEXCOORD_0); geo.setAttribute("uv", new T.BufferAttribute(Float32Array.from(ua.arr), 2)); }
      if (prim.indices != null) { const ia = acc(prim.indices); geo.setIndex(new T.BufferAttribute(ia.arr instanceof Uint8Array ? Uint16Array.from(ia.arr) : ia.arr, 1)); }
      geo.applyMatrix4(Mw); if (!geo.attributes.normal) geo.computeVertexNormals();
      geo.computeBoundingBox(); const bb = geo.boundingBox; geo.translate(-(bb.min.x + bb.max.x) / 2, -bb.min.y, -(bb.min.z + bb.max.z) / 2); geo.computeBoundingSphere();
      const mat = new T.MeshStandardMaterial({ roughness: .85, metalness: 0 });
      const pm = j.materials && j.materials[prim.material || 0], bt = pm && pm.pbrMetallicRoughness && pm.pbrMetallicRoughness.baseColorTexture;
      if (bt) {
        const im = j.images[j.textures[bt.index].source];
        let src = im.uri; if (!src) { const bv = j.bufferViews[im.bufferView]; src = URL.createObjectURL(new Blob([bufs[bv.buffer].slice(bv.byteOffset || 0, (bv.byteOffset || 0) + bv.byteLength)], { type: im.mimeType })); }
        const img = new Image(); img.src = src; await img.decode();
        const tex = new T.Texture(img); tex.flipY = false; if ("colorSpace" in tex) tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4; tex.needsUpdate = true; mat.map = tex;
      }
      return { geo, mat, h: bb.max.y - bb.min.y || 1, len: Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z) || 1 };
    }

    // 찾기: 다가가면 이름과 이야기, 처음이면 XP
    const KEY = "landmark.found." + (S.id || "school");
    let found = {}; try { found = JSON.parse(localStorage.getItem(KEY) || "{}"); } catch (e) {}
    let tick = 0, near = null;
    K.campusLandmarks = { list, mesh, plates: pmesh, found: () => Object.keys(found).length };
    K.onFrame(function (dt) {
      tick += dt || .016; if (tick < .25) return; tick = 0;
      const p = K.player && K.player.pos; if (!p) return;
      let cur = null;
      for (const m of list) if (m.o.model && !m.loading && Math.hypot(p.x - m.x, p.z - m.z) < NEAR) loadModel(m);
      for (const m of list) if (Math.hypot(p.x - m.x, p.z - m.z) < m.r) { cur = m; break; }
      if (cur && cur !== near) {
        const first = !found[cur.id];
        K.toast && K.toast("📍 " + cur.name, first);
        if (cur.about) setTimeout(() => K.toast && K.toast(LL(cur.about)), 1200);
        if (first) {
          found[cur.id] = 1; try { localStorage.setItem(KEY, JSON.stringify(found)); } catch (e) {}
          K.rpg && K.rpg.addXP && K.rpg.addXP(15, L("랜드마크 발견", "Landmark found"));
          const nf = Object.keys(found).length;
          if (nf === list.length && list.length > 1) setTimeout(() => { K.toast && K.toast(L(`🏛️ 캠퍼스 랜드마크 ${list.length}곳을 모두 찾았어요!`, `🏛️ You found all ${list.length} campus landmarks!`), true); K.rpg && K.rpg.addXP && K.rpg.addXP(50, L("랜드마크 도감 완성", "Landmark collection complete")); }, 2600);
        }
        K.emit && K.emit("landmark", { id: cur.id, first });
      }
      near = cur;
    });
  });
  window.CampusLandmarks = { kinds: Object.keys(KINDS) };
})();
