/* mascot.js: 학교 상징물(window.SCHOOL.mascot)을 캠퍼스에 풀어 놓는다. 바깥 모델 파일 없이 낮은 폴리곤 도형을 합쳐
   한 개의 InstancedMesh(그리기 호출 1번)로 그린다. 로딩 화면(loading.js)도 같은 모델을 돌려 보여 준다.
   SCHOOL.mascot = { kind, name:[ko,en], about:[ko,en], body, accent, dark, count, scale, lines:[[ko,en],...], source }
   kind: tiger lion bear horse deer dog ox cat eagle seagull crane magpie owl duck phoenix dragon whale dolphin turtle blob hareubang
   API: window.SchoolMascot { build(opts) → BufferGeometry, preview(canvas) → stop(), kinds }, KRPG.mascots { list, mesh, met() } */
(function () {
  "use strict";
  const T = window.THREE; if (!T) return;
  const L = (ko, en) => window.I18N ? I18N.L(ko, en) : ko;
  const S = window.SCHOOL || {};
  const M = Object.assign({ kind: "blob", count: 6, scale: 1 }, S.mascot || {});
  const C = S.colors || {};

  /* ---------- 도형 합치기 ---------- */
  function Parts() { this.g = []; }
  Parts.prototype.add = function (geo, color, p, r, s) {
    let g = geo.index ? geo.toNonIndexed() : geo;
    g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(p[0], p[1], p[2]), new T.Quaternion().setFromEuler(new T.Euler((r || [])[0] || 0, (r || [])[1] || 0, (r || [])[2] || 0)), new T.Vector3(...(s || [1, 1, 1]))));
    const n = g.attributes.position.count, c = new T.Color(color), a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.setAttribute("color", new T.BufferAttribute(a, 3)); this.g.push(g); return this;
  };
  // 좌우 대칭으로 두 개
  Parts.prototype.pair = function (geo, color, p, r, s) {
    this.add(geo.clone(), color, p, r, s);
    return this.add(geo, color, [-p[0], p[1], p[2]], r ? [r[0], -(r[1] || 0), -(r[2] || 0)] : r, s);
  };
  Parts.prototype.merge = function () {
    let n = 0; for (const g of this.g) n += g.attributes.position.count;
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3); let o = 0;
    for (const g of this.g) { pos.set(g.attributes.position.array, o * 3); col.set(g.attributes.color.array, o * 3); o += g.attributes.position.count; g.dispose(); }
    const out = new T.BufferGeometry();
    out.setAttribute("position", new T.BufferAttribute(pos, 3)); out.setAttribute("color", new T.BufferAttribute(col, 3));
    out.computeVertexNormals(); out.computeBoundingSphere(); return out;
  };
  const ball = (r, d) => new T.IcosahedronGeometry(r, d == null ? 1 : d);
  const box = (w, h, d) => new T.BoxGeometry(w, h, d);
  const cone = (r, h, n) => new T.ConeGeometry(r, h, n || 6);
  const cyl = (a, b, h, n) => new T.CylinderGeometry(a, b, h, n || 6);
  const FWD = [Math.PI / 2, 0, 0]; // 원뿔 끝을 앞(+z)으로

  function eyes(P, x, y, z, r, white) {
    if (white !== false) P.pair(ball(r * 1.25, 1), "#ffffff", [x, y, z - r * .25]);
    P.pair(ball(r, 1), "#1b1b22", [x, y, z + r * .2]);
    P.pair(ball(r * .32, 0), "#ffffff", [x - r * .25, y + r * .3, z + r * .85]);
  }

  /* ---------- 네발 동물 ---------- */
  function quad(o) {
    const P = new Parts(), b = o.body, li = o.belly || "#f4efe6", dk = o.dark || "#2a2520";
    const legH = o.legH || .42, bh = o.bodyH || .5, bw = o.bodyW || .5, len = o.len || 1.05, hr = o.head || .3;
    const by = legH + bh * .45;
    P.add(ball(.5), b, [0, by, 0], 0, [bw * 2, bh * 2, len * 2 * .95]);
    P.add(ball(.5), li, [0, by - bh * .28, .05], 0, [bw * 1.6, bh * 1.3, len * 1.6]);
    for (const z of [len * .3, -len * .32]) P.pair(cyl(.075, .065, legH + .1), o.legs || b, [bw * .3, legH / 2, z]);
    for (const z of [len * .3, -len * .32]) P.pair(ball(.085, 0), o.hoof || li, [bw * .3, .04, z + .03], 0, [1, .6, 1.3]);
    let hy = by + bh * .55, hz = len * .5 + hr * .5;
    if (o.neck) { P.add(cyl(.13, .17, .55), b, [0, by + .32, len * .42], [-.7, 0, 0]); hy += .32; hz += .12; }
    P.add(ball(hr), b, [0, hy, hz], 0, [1, .95, 1.05]);
    const sn = o.snout || .55;
    P.add(ball(hr * .55), o.muzzle || li, [0, hy - hr * .28, hz + hr * .7 * sn + hr * .2], 0, [1.2, .85, .7 + sn]);
    P.add(ball(hr * .16, 0), dk, [0, hy - hr * .1, hz + hr * (1.05 + sn * .5)]);
    eyes(P, hr * .42, hy + hr * .22, hz + hr * .72, hr * .17);
    const ex = hr * .62, ey = hy + hr * .78;
    if (o.ears === "round") P.pair(ball(hr * .3, 1), b, [ex, ey, hz - hr * .1], 0, [1, 1, .55]);
    else if (o.ears === "long") P.pair(cone(hr * .2, hr * 1.1, 5), b, [ex * .8, ey + hr * .3, hz - hr * .2], [-.25, 0, -.25]);
    else if (o.ears !== "none") P.pair(cone(hr * .22, hr * .6, 4), b, [ex, ey, hz - hr * .05], [-.1, 0, -.35]);
    if (o.horns === "antler") { for (const s of [1, -1]) { P.add(cyl(.025, .035, .5, 4), o.hornC || "#8a6a45", [s * hr * .35, hy + hr + .2, hz - .05], [-.2, 0, -s * .35]); P.add(cyl(.02, .025, .26, 4), o.hornC || "#8a6a45", [s * hr * .62, hy + hr + .36, hz + .05], [.6, 0, -s * .6]); } }
    else if (o.horns === "horn") P.pair(cone(.05, .28, 5), o.hornC || "#e8dcc0", [hr * .5, hy + hr * .8, hz - .05], [-.3, 0, -.6]);
    if (o.horns === "uni") P.add(cone(.06, .42, 6), o.hornC || "#ffd86b", [0, hy + hr * .95, hz + hr * .35], [.5, 0, 0]);
    if (o.wings) P.pair(box(.04, .45, .6), o.wings, [bw * .6, by + bh * .6, 0], [0, 0, -.7]);
    if (o.plates) for (let i = 0; i < 5; i++) P.add(cone(.09, .2, 4), o.plates, [0, by + bh * .95 - Math.abs(i - 2) * .03, len * .3 - i * len * .17]);
    if (o.mane === "horse") { for (let i = 0; i < 5; i++) P.add(box(.07, .16, .14), dk, [0, by + .3 + i * .12, len * .3 + i * .07], [-.6, 0, 0]); }
    if (o.mane === "lion") P.add(ball(hr * 1.45, 1), o.maneC || "#a8611f", [0, hy, hz - hr * .25], 0, [1.1, 1.1, .7]);
    if (o.stripes) for (let i = -2; i <= 2; i++) P.add(box(bw * 1.9, .05, .07), dk, [0, by + bh * .55, i * len * .17], [0, 0, 0], [1, 1, 1]);
    if (o.spots) for (let i = 0; i < 6; i++) P.add(ball(.07, 0), o.spots, [(i % 2 ? 1 : -1) * bw * .7, by + .05 + (i % 3) * .08, -len * .3 + i * len * .12], 0, [.4, 1, 1]);
    const tz = -len * .5;
    if (o.tail === "short") P.add(ball(.1, 0), b, [0, by + .12, tz - .02]);
    else if (o.tail === "bushy") P.add(ball(.18, 1), o.tailC || b, [0, by + .25, tz - .1], 0, [.8, 1.6, .8]);
    else if (o.tail === "horse") P.add(cone(.12, .55, 6), dk, [0, by - .05, tz - .12], [-2.6, 0, 0]);
    else if (o.tail === "thick") P.add(cone(.16, .9, 6), o.tailC || b, [0, by - .05, tz - .38], [-1.75, 0, 0]);
    else if (o.tail !== "none") { P.add(cyl(.045, .035, .6), b, [0, by + .2, tz - .2], [-.9, 0, 0]); if (o.stripes) P.add(ball(.07, 0), dk, [0, by + .42, tz - .42]); }
    return P;
  }

  /* ---------- 새 ---------- */
  function bird(o) {
    const P = new Parts(), b = o.body, li = o.belly || "#ffffff", w = o.wing || b;
    const legH = o.legH || .32, sz = o.size || 1, by = legH + .28 * sz;
    P.add(ball(.3 * sz), b, [0, by, 0], [-.25, 0, 0], [1, .95, 1.3]);
    P.add(ball(.24 * sz), li, [0, by - .04, .12 * sz], [-.25, 0, 0], [1, 1, 1.15]);
    let hy = by + .3 * sz, hz = .3 * sz;
    if (o.longNeck) { P.add(cyl(.05, .07, .55), o.neckC || li, [0, by + .38, .28], [.35, 0, 0]); hy += .38; hz += .14; }
    const hr = (o.head || .19) * sz;
    P.add(ball(hr), o.headC || b, [0, hy, hz]);
    P.add(cone(hr * .45, hr * (o.beakL || 1.3), 5), o.beak || "#f2b134", [0, hy - hr * .15, hz + hr * (.75 + (o.beakL || 1.3) * .4)], o.hook ? [1.9, 0, 0] : FWD);
    eyes(P, hr * .5, hy + hr * .2, hz + hr * .55, hr * .2);
    P.pair(ball(.22 * sz, 1), w, [.27 * sz, by + .03, -.05], [-.3, 0, .25], [.35, .9, 1.35]);
    if (o.wingTip) P.pair(ball(.12 * sz, 0), o.wingTip, [.3 * sz, by - .05, -.32 * sz], 0, [.3, .6, 1.4]);
    P.add(box(.26 * sz, .05, .3 * sz), o.tailC || w, [0, by + .02, -.48 * sz], [-.35, 0, 0]);
    if (o.plumes) o.plumes.forEach((c, i) => P.add(cone(.07, .9 + i * .12, 4), c, [(i - (o.plumes.length - 1) / 2) * .12, by + .2 + i * .04, -.75 - i * .06], [-2.0 + i * .08, 0, (i - 1) * .18]));
    if (o.crest) for (let i = 0; i < 3; i++) P.add(cone(.04, .22, 4), o.crest, [0, hy + hr * .85, hz - .02 - i * .07], [-.4 - i * .25, 0, 0]);
    if (o.cap) P.add(ball(hr * .7, 1), o.cap, [0, hy + hr * .5, hz], 0, [1.1, .5, 1.1]);
    P.pair(cyl(.025, .025, legH + .05, 4), o.legC || "#e5a03c", [.1 * sz, legH / 2, 0]);
    P.pair(box(.09, .03, .14), o.legC || "#e5a03c", [.1 * sz, .015, .05]);
    return P;
  }

  /* ---------- 용 ---------- */
  function dragon(o) {
    const P = quad({ body: o.body, belly: o.belly || "#f0e1a0", dark: o.dark, legH: .4, bodyH: .46, bodyW: .46, len: 1.1, head: .3, neck: true, snout: .9, ears: "none", tail: "none", muzzle: o.body });
    const by = .4 + .46 * .45;
    P.pair(cone(.05, .35, 5), o.hornC || "#f6e3a1", [.12, by + .32 + .62, .68], [-.6, 0, -.25]);
    for (let i = 0; i < 6; i++) P.add(ball(.16 - i * .022, 0), o.body, [0, by + .05 - i * .04, -.55 - i * .2]);
    for (let i = 0; i < 6; i++) P.add(cone(.05, .14, 4), o.accent || "#ffcf3f", [0, by + .25 - i * .015, .3 - i * .17]);
    P.pair(box(.03, .5, .55), o.wing || o.accent || "#ffcf3f", [.32, by + .45, -.05], [0, 0, -.6]);
    P.pair(cyl(.012, .012, .25, 3), o.accent || "#ffcf3f", [.2, by + .4 + .62 - .3, 1.02], [1.4, .6, 0]);
    return P;
  }

  /* ---------- 고래, 돌고래 (땅 위를 둥실 헤엄친다) ---------- */
  function sea(o) {
    const P = new Parts(), b = o.body, li = o.belly || "#f3f6fa", dol = o.kind === "dolphin";
    const len = dol ? .85 : 1.05;
    P.add(ball(.5), b, [0, 0, 0], 0, [dol ? .55 : .95, dol ? .55 : .8, len * 2]);
    P.add(ball(.5), li, [0, -.12, .12], 0, [dol ? .45 : .8, dol ? .35 : .55, len * 1.75]);
    if (dol) P.add(cone(.09, .3, 6), b, [0, -.04, len + .12], FWD);
    P.add(box(.9, .05, .3), o.tailC || b, [0, .05, -len - .12], [.2, 0, 0], [1, 1, 1]);
    P.pair(box(.05, .25, .3), b, [.25, -.12, .18], [.3, 0, .9]);
    if (dol) P.add(box(.04, .26, .26), b, [0, .3, -.08], [-.6, 0, 0]);
    eyes(P, dol ? .2 : .36, .08, len * .62, .07);
    if (!dol) P.add(cyl(.02, .045, .25, 5), o.spout || "#bfe6ff", [0, .55, .25]);
    if (o.cheek) P.pair(ball(.07, 0), o.cheek, [dol ? .22 : .38, -.06, len * .55], 0, [.3, .6, 1]);
    P.g.forEach(g => g.translate(0, 0.62, 0));
    return P;
  }

  /* ---------- 거북 ---------- */
  function turtle(o) {
    const P = new Parts();
    P.add(new T.SphereGeometry(.5, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), o.body, [0, .14, 0], 0, [1.1, .9, 1.3]);
    P.add(cyl(.56, .56, .06, 10), o.belly || "#e4d39a", [0, .14, 0], 0, [1, 1, 1.18]);
    P.add(ball(.16), o.skin || "#86b86b", [0, .25, .7]);
    eyes(P, .08, .3, .8, .035);
    for (const z of [.4, -.4]) P.pair(box(.28, .06, .16), o.skin || "#86b86b", [.5, .1, z], [0, z > 0 ? -.4 : .4, 0]);
    return P;
  }

  /* ---------- 사람 모양 캐릭터 ---------- */
  function blob(o) {
    const P = new Parts(), b = o.body, a = o.accent || "#ffd54a";
    if (o.shape === "box") P.add(box(.95, .95, .8), b, [0, .6, 0]);
    else if (o.shape === "drop") { P.add(ball(.5, 2), b, [0, .58, 0], 0, [1, .95, .95]); P.add(cone(.36, .55, 10), b, [0, 1.15, 0]); }
    else P.add(ball(.5, 2), b, [0, .62, 0], 0, [1, 1.08, .95]);
    if (o.tail) P.add(cone(.13, .6, 6), o.tail, [0, .3, -.5], [-1.9, 0, 0]);
    if (o.scarf) P.add(cyl(.42, .45, .1, 10), o.scarf, [0, .98, 0]);
    P.add(ball(.32, 1), o.belly || "#ffffff", [0, .52, .22], 0, [1, 1.05, .6]);
    eyes(P, .17, .8, .4, .085);
    P.pair(ball(.06, 0), o.cheek || "#ff9fb4", [.3, .66, .38], 0, [1, .6, .4]);
    P.pair(ball(.13, 1), b, [.5, .55, .05], [0, 0, .5], [.6, 1.1, .6]);
    P.pair(ball(.14, 1), o.feet || a, [.2, .07, .08], 0, [1, .55, 1.3]);
    if (o.hat === "grad") { P.add(cyl(.27, .27, .14, 8), "#1e2230", [0, 1.17, 0]); P.add(box(.66, .04, .66), "#1e2230", [0, 1.25, 0], [0, .78, 0]); P.add(cyl(.01, .01, .25, 3), a, [.24, 1.13, .24]); }
    else if (o.hat === "sprout") { P.add(cyl(.02, .02, .18, 4), "#4a8a3a", [0, 1.25, 0]); P.pair(ball(.1, 0), "#6cc04a", [.1, 1.35, 0], [0, 0, .6], [1, .35, .6]); }
    else if (o.hat === "spark") { for (let i = 0; i < 3; i++) P.add(cone(.07, .3, 4), a, [(i - 1) * .16, 1.22 - Math.abs(i - 1) * .05, 0], [0, 0, (1 - i) * .5]); }
    else if (o.hat === "horn") P.add(cone(.09, .32, 6), a, [0, 1.3, .05]);
    else if (o.hat === "antler") { for (const s of [1, -1]) { P.add(cyl(.03, .04, .3, 4), a, [s * .2, 1.25, 0], [0, 0, -s * .4]); P.add(cyl(.025, .03, .16, 4), a, [s * .34, 1.36, 0], [0, 0, s * .5]); } }
    else if (o.hat === "candle") { P.add(cyl(.12, .14, .22, 8), "#ffffff", [0, 1.22, 0]); P.add(cone(.07, .2, 6), "#ffb52e", [0, 1.42, 0]); }
    else if (o.hat === "fin") P.add(box(.05, .3, .4), a, [0, 1.25, -.05], [-.3, 0, 0]);
    if (o.snout) { P.add(ball(.16, 1), o.snout, [0, .7, .44], 0, [1.2, .8, .7]); P.add(ball(.05, 0), "#2a2020", [0, .76, .54]); }
    if (o.ears === "round") P.pair(ball(.13, 1), o.earC || b, [.33, 1.1, 0], 0, [1, 1, .5]);
    else if (o.ears === "point") P.pair(cone(.12, .3, 4), b, [.3, 1.18, 0], [0, 0, -.35]);
    return P;
  }

  /* ---------- 돌하르방 ---------- */
  function hareubang(o) {
    const P = new Parts(), b = o.body || "#6b6b70", d = o.dark || "#55555a";
    P.add(cyl(.36, .42, .95, 10), b, [0, .48, 0]);
    P.add(ball(.36, 1), b, [0, 1.05, .02], 0, [1, 1.1, 1]);
    P.add(cyl(.3, .36, .28, 10), d, [0, 1.38, -.02]);
    P.add(ball(.3, 1), d, [0, 1.5, -.02], 0, [1, .45, 1]);
    P.pair(ball(.11, 1), "#e9e6df", [.15, 1.12, .3], 0, [1, 1, .55]);
    P.pair(ball(.06, 0), "#1b1b22", [.15, 1.12, .36]);
    P.add(ball(.09, 1), b, [0, .98, .36], 0, [1, 1.4, 1]);
    P.add(box(.2, .04, .05), d, [0, .86, .34]);
    P.add(box(.5, .1, .12), d, [0, .66, .36], [0, 0, .12]);
    P.add(box(.5, .1, .12), d, [0, .56, .37], [0, 0, -.12]);
    return P;
  }

  const KINDS = {
    tiger: o => quad({ body: o.body || "#f29b2e", belly: o.belly || "#fff6e6", dark: o.dark || "#2b2117", stripes: true, ears: "round", tail: "long", head: .32 }),
    leopard: o => quad({ body: o.body || "#e9b44c", belly: "#fff5df", dark: "#3a2a1a", spots: o.dark || "#3a2a1a", ears: "round", tail: "long", head: .3, legH: .45 }),
    lion: o => quad({ body: o.body || "#e6b25a", dark: "#6a3a12", mane: "lion", maneC: o.accent || "#a8611f", ears: "round", tail: "long" }),
    bear: o => quad({ body: o.body || "#8a5a36", belly: o.belly || "#e8cfa8", ears: "round", tail: "short", legH: .32, bodyH: .58, bodyW: .6, head: .34, snout: .45 }),
    horse: o => quad({ body: o.body || "#f4f3ee", belly: o.belly || "#ffffff", dark: o.dark || "#cfc8b8", neck: true, mane: "horse", tail: "horse", legH: .62, bodyH: .48, bodyW: .42, len: 1.15, snout: 1, hoof: "#5a4a3a", muzzle: o.muzzle || "#e6ddd0", horns: o.horn ? "uni" : null, hornC: o.horn, wings: o.wings }),
    deer: o => quad({ body: o.body || "#b9814c", belly: "#f3e3cc", neck: true, horns: "antler", tail: "short", legH: .62, bodyH: .42, bodyW: .38, spots: "#f6ead6", snout: .8 }),
    dog: o => quad({ body: o.body || "#e3c08c", belly: o.belly || "#fff7ea", ears: "long", tail: "bushy", head: .36, legH: .32, spots: o.dark }),
    ox: o => quad({ body: o.body || "#8b5a2b", belly: o.belly || "#c99a6a", dark: o.dark || "#3a2414", stripes: !!o.stripes, horns: "horn", ears: "point", tail: "long", legH: .45, bodyH: .58, bodyW: .58, len: 1.2, head: .32, snout: .4 }),
    cat: o => quad({ body: o.body || "#f0a64a", belly: "#fff3e0", stripes: true, dark: "#c96f1e", ears: "point", tail: "long", legH: .3, head: .34, snout: .35 }),
    dino: o => quad({ body: o.body || "#4fb38a", belly: o.belly || "#e6f4c8", ears: "none", tail: "thick", neck: true, legH: .38, bodyH: .5, bodyW: .46, head: .32, snout: .7, plates: o.accent || "#2f7fa8" }),
    eagle: o => bird({ body: o.body || "#6b4a2e", belly: o.belly || "#7a5534", headC: o.headC || "#ffffff", beak: "#f2b134", hook: true, size: 1.15, wing: o.wing || o.body || "#5a3d25", tailC: o.tailC || "#ffffff" }),
    seagull: o => bird({ body: "#ffffff", belly: "#ffffff", wing: o.body || "#b8c3cf", wingTip: "#2a2f38", beak: "#f2c94c", legC: "#f2b134" }),
    crane: o => bird({ body: "#ffffff", belly: "#ffffff", wing: "#ffffff", wingTip: "#222222", tailC: "#222222", neckC: "#222222", longNeck: true, cap: "#d7262e", beak: "#d9c9a0", beakL: 1.8, legH: .62, legC: "#3a3a3a" }),
    magpie: o => bird({ body: "#1b1e2a", belly: "#ffffff", wing: "#24345e", wingTip: "#ffffff", tailC: "#1d2a4f", beak: "#1b1b22", legC: "#222222" }),
    owl: o => bird({ body: o.body || "#8b6b47", belly: o.belly || "#e7d5b5", head: .26, beak: "#e0a83a", hook: true, beakL: .7, legH: .2, crest: o.body || "#8b6b47" }),
    duck: o => bird({ body: o.body || "#f4f1ea", belly: "#ffffff", beak: "#f29a2e", beakL: 1, legC: "#f29a2e", legH: .22 }),
    phoenix: o => bird({ body: o.body || "#e2382f", belly: o.belly || "#ffd54a", wing: o.accent || "#ff8a2a", beak: "#ffd54a", crest: "#ffd54a", plumes: [o.accent || "#ff8a2a", "#ffd54a", o.body || "#e2382f", "#3aa8d8", "#ffd54a"], longNeck: true, neckC: o.body || "#e2382f", legH: .4, legC: "#ffd54a", size: 1.1 }),
    dragon: o => dragon({ body: o.body || "#2f8f6a", belly: o.belly, dark: o.dark || "#1d4f3b", accent: o.accent, hornC: o.hornC }),
    whale: o => sea({ kind: "whale", body: o.body || "#f4f7fb", belly: o.belly || "#ffffff", cheek: o.cheek || "#ffb3c1", spout: o.accent || "#9fd6ff" }),
    dolphin: o => sea({ kind: "dolphin", body: o.body || "#5b8fc9", belly: o.belly || "#eef5ff", cheek: o.cheek }),
    seal: o => sea({ kind: "dolphin", body: o.body || "#8d98a6", belly: o.belly || "#dfe5ea", cheek: o.cheek || "#ffb3c1" }),
    turtle: o => turtle({ body: o.body || "#4f7f43", belly: o.belly, skin: o.skin }),
    blob: o => blob({ body: o.body || C.main || "#2c6fd6", belly: o.belly, accent: o.accent || C.accent, hat: o.hat || "grad", ears: o.ears, earC: o.earC, cheek: o.cheek, feet: o.feet, shape: o.shape, tail: o.tail, scarf: o.scarf, snout: o.snout }),
    hareubang: o => hareubang({ body: o.body, dark: o.dark })
  };
  const FLOAT = { whale: 1, dolphin: 1 }, BIRD = { eagle: 1, seagull: 1, crane: 1, magpie: 1, owl: 1, duck: 1, phoenix: 1 };
  /* 여러 캐릭터를 함께 두는 학교는 SCHOOL.mascot.cast = [{kind, name, body, ...}, ...] */
  const CAST = (M.cast && M.cast.length ? M.cast : [M]).map(c => Object.assign({}, M, { cast: null }, c));
  function build(o) { o = typeof o === "string" ? Object.assign({}, M, { kind: o }) : (o || CAST[0]); return (KINDS[o.kind] || KINDS.blob)(o).merge(); }
  const mat = () => new T.MeshLambertMaterial({ vertexColors: true, flatShading: true });

  /* ---------- 로딩 화면 미리 보기 ---------- */
  function preview(canvas) {
    let r; try { r = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" }); } catch (e) { return null; }
    const w = canvas.clientWidth || 140, h = canvas.clientHeight || 140;
    r.setPixelRatio(Math.min(2, devicePixelRatio || 1)); r.setSize(w, h, false);
    const sc = new T.Scene(), cam = new T.PerspectiveCamera(32, w / h, .1, 50);
    sc.add(new T.HemisphereLight(0xffffff, 0x7a8aa0, 2.2)); const d = new T.DirectionalLight(0xffffff, 1.6); d.position.set(2, 4, 3); sc.add(d);
    const m = mat(), meshes = CAST.slice(0, 4).map(o => new T.Mesh(build(o), m));
    let size = 1, cy = .6;
    meshes.forEach((mesh, i) => { const g = mesh.geometry; g.computeBoundingBox(); const bb = g.boundingBox; size = Math.max(size, bb.max.x - bb.min.x, bb.max.y - bb.min.y, bb.max.z - bb.min.z); cy = (bb.min.y + bb.max.y) / 2; mesh.visible = i === 0; sc.add(mesh); });
    cam.position.set(0, cy + size * .35, size * 2.6); cam.lookAt(0, cy, 0);
    let on = true; const t0 = performance.now();
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    (function loop(now) { if (!on) return; const t = (now - t0) / 1000, k = Math.floor(t / 3) % meshes.length; meshes.forEach((mesh, i) => { mesh.visible = i === k; mesh.rotation.y = still ? .6 : t * 1.1; mesh.position.y = still ? 0 : Math.abs(Math.sin(t * 3.2)) * size * .06; }); r.render(sc, cam); requestAnimationFrame(loop); })(t0);
    return function stop() { on = false; meshes.forEach(x => x.geometry.dispose()); m.dispose(); r.dispose(); try { r.forceContextLoss(); } catch (e) {} };
  }
  window.SchoolMascot = { build, preview, kinds: Object.keys(KINDS), opts: M, cast: CAST };

  /* ---------- 캠퍼스에 풀어 놓기 ---------- */
  const K = window.KRPG; if (!K || !K.onBuilt || !S.mascot) return;
  const nm = o => { const n = o.name || ["상징물", "Mascot"]; return L(n[0], n[1] || n[0]); };
  const LINES = (M.lines || []).concat([
    ["반가워요! 오늘도 캠퍼스 순찰 중이에요.", "Hi there! Just patrolling the campus as usual."],
    ["학교 구경 왔어요? 제가 길 안내 좀 해 볼게요.", "Here for a tour? Let me show you around."],
    ["시험 기간엔 저도 도서관 앞을 지켜요.", "During exams I keep watch by the library."],
    ["같이 사진 한 장 어때요?", "How about a photo together?"]
  ]);
  const KEY = "mascot.met." + (S.id || "school");
  K.onBuilt(K => {
    const tier = K.tier || "mid", N = Math.max(CAST.length, Math.min(12, Math.round((M.count || 6) * (tier === "low" ? .7 : 1))));
    const B = K.bounds || [-500, -500, 500, 500], st = S.start || [0, 0];
    const free = (x, z) => x > B[0] + 5 && x < B[2] - 5 && z > B[1] + 5 && z < B[3] - 5 && !(K.buildingAt && K.buildingAt(x, z)) && !(K.buildingsNear && K.distToBuilding && [...K.buildingsNear(x, z, 2)].some(b => K.distToBuilding(b, x, z) < 1.5));
    const inCampus = (K.buildings || []).filter(b => b.b && b.b.in);
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    function spot(i) {
      for (let t = 0; t < 60; t++) {
        let cx = st[0], cz = st[1], R = 20 + rnd() * 70;
        if (i % 2 && inCampus.length) { const b = inCampus[Math.floor(rnd() * inCampus.length)]; cx = b.c[0]; cz = b.c[1]; R = 18 + rnd() * 20; }
        const a = rnd() * 6.283, x = cx + Math.cos(a) * R, z = cz + Math.sin(a) * R;
        if (free(x, z)) return [x, z];
      }
      return [st[0] + (rnd() - .5) * 8, st[1] + (rnd() - .5) * 8];
    }
    // 캐릭터마다 InstancedMesh 하나(그리기 호출 = 캐릭터 수)
    const groups = CAST.map(o => ({ o, idx: [] })), list = [];
    for (let i = 0; i < N; i++) {
      const gI = i % CAST.length, g = groups[gI], o = g.o, h = spot(i);
      const fl = !!FLOAT[o.kind] && !o.ground, bd = !!BIRD[o.kind];
      const m = { o, gI, slot: g.idx.length, home: h, x: h[0], z: h[1], yaw: rnd() * 6.28, tx: h[0], tz: h[1], wait: rnd() * 3, ph: rnd() * 6, greet: 0, fl, bd, sp: fl ? .8 : bd ? .9 : 1.25, sc: o.scale || 1 };
      g.idx.push(i); list.push(m);
    }
    const material = mat();
    for (const g of groups) { g.mesh = new T.InstancedMesh(build(g.o), material, g.idx.length); g.mesh.castShadow = tier !== "low"; g.mesh.frustumCulled = false; g.mesh.name = "school-mascot"; K.scene.add(g.mesh); }
    let met = {}; try { met = JSON.parse(localStorage.getItem(KEY) || "{}"); } catch (e) {}
    const m4 = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0), v = new T.Vector3(), s3 = new T.Vector3();
    let time = 0; const told = {};
    function greet(m, i) {
      const pool = m.o.lines && m.o.lines.length && Math.random() < .5 ? m.o.lines : LINES, line = pool[Math.floor(Math.random() * pool.length)];
      K.toast?.(nm(m.o) + ": " + L(line[0], line[1]));
      if (!met[i]) {
        met[i] = 1; try { localStorage.setItem(KEY, JSON.stringify(met)); } catch (e) {}
        K.rpg?.addXP?.(10, L(nm(m.o) + " 만나기", "Met " + nm(m.o)));
        if (Object.keys(met).length === N) { K.toast?.(L("캠퍼스의 " + nm(M) + " " + N + "마리를 모두 만났어요!", "You met all " + N + " campus mascots!"), true); K.rpg?.addXP?.(40, L("상징물 도감 완성", "Mascot collection complete")); }
      }
      const ab = m.o.about; if (ab && !told[m.gI]) { told[m.gI] = 1; setTimeout(() => K.toast?.(L(ab[0], ab[1] || ab[0])), 1400); }
    }
    K.onFrame(dt => {
      dt = Math.min(dt || .016, .1); time += dt;
      const pp = K.player?.pos;
      for (let i = 0; i < N; i++) {
        const m = list[i], pd = pp ? Math.hypot(pp.x - m.x, pp.z - m.z) : 1e9;
        let moving = false;
        if (pd < 3.2) { m.yaw = Math.atan2(pp.x - m.x, pp.z - m.z); if (time > m.greet) { m.greet = time + 40; greet(m, i); } }
        else if (m.wait > 0) m.wait -= dt;
        else {
          const dx = m.tx - m.x, dz = m.tz - m.z, d = Math.hypot(dx, dz);
          if (d < .4) { m.wait = 2 + Math.random() * 5; const a = Math.random() * 6.283, R = 4 + Math.random() * 16; m.tx = m.home[0] + Math.cos(a) * R; m.tz = m.home[1] + Math.sin(a) * R; if (!free(m.tx, m.tz)) { m.tx = m.home[0]; m.tz = m.home[1]; } }
          else {
            const nx = m.x + dx / d * m.sp * dt, nz = m.z + dz / d * m.sp * dt;
            if (K.buildingAt && K.buildingAt(nx, nz)) { m.tx = m.home[0]; m.tz = m.home[1]; m.wait = 1; }
            else { m.x = nx; m.z = nz; moving = true; let dy = Math.atan2(dx, dz) - m.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); m.yaw += dy * Math.min(1, dt * 5); }
          }
        }
        const gy = K.hAt ? K.hAt(m.x, m.z) : 0;
        const y = gy + (m.fl ? .6 + Math.sin(time * 1.6 + m.ph) * .18 : 0) + (moving ? Math.abs(Math.sin(time * (m.bd ? 11 : 8) + m.ph)) * (m.bd ? .09 : .06) * m.sc : 0) + (pd < 3.2 ? Math.abs(Math.sin(time * 6)) * .12 : 0);
        q.setFromAxisAngle(up, m.yaw + (m.fl ? Math.sin(time * .9 + m.ph) * .15 : 0));
        m4.compose(v.set(m.x, y, m.z), q, s3.set(m.sc, m.sc, m.sc)); groups[m.gI].mesh.setMatrixAt(m.slot, m4);
      }
      for (const g of groups) g.mesh.instanceMatrix.needsUpdate = true;
    });
    K.mascots = { list, groups, met: () => Object.keys(met).length, total: N };
  });
})();
