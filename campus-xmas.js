/* campus-xmas.js: 12월(실제 달력)에는 정문 옆 잔디밭에 커다란 성탄 나무가 선다. 밤(17시~새벽 6시)이면 꼬마전구가 반짝이고 꼭대기 별이 빛난다.
   자리는 정문 랜드마크(kind "gate") 둘레 10~30m에서 길과 건물이 아닌 땅(KRPG.nature.landAt 0, 1)을 고르고, 없으면 깃발(campus-flags.js) 옆.
   나무와 장식은 메시 하나(정점 색), 전구는 점 160개짜리 Points 하나, 별 하나(그리기 호출 3번). 300m 밖이면 숨긴다.
   끄기: ?xmas=off, 시험: ?xmas=on 이면 달을 보지 않는다. API: KRPG.xmas {on, at, lit} */
(function () {
  "use strict";
  const K = window.KRPG;
  const QS = new URLSearchParams(location.search), force = QS.get("xmas") === "on";
  if (QS.get("xmas") === "off") return;
  K.onBuilt(function () {
    if (!force && new Date().getMonth() !== 11) { K.xmas = { on: false, at: null, lit: false }; return; }
    const T = K.T;
    const free = (x, z) => { const la = K.nature?.landAt ? K.nature.landAt(x, z) : 0; return (la === 0 || la === 1) && !(K.waterAt && K.waterAt(x, z) != null); };
    let spot = null;
    const g = (K.campusLandmarks?.list || []).find(l => l.o?.kind === "gate"), centres = [];
    if (g) centres.push([g.x, g.z]); if (K.flags?.at) centres.push(K.flags.at);
    for (const [cx, cz] of centres) for (let r = 10; r <= 34 && !spot; r += 4) for (let a = 0; a < 6.283; a += .4) { const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; if (free(x, z) && free(x + 3.5, z) && free(x - 3.5, z) && free(x, z + 3.5) && free(x, z - 3.5)) { spot = [x, z]; break; } }
    if (!spot) { K.xmas = { on: false, at: null, lit: false }; return; }
    const [x0, z0] = spot, y0 = K.hAt ? K.hAt(x0, z0) : 0, H = 9;
    // 나무: 원뿔 네 단 + 줄기 + 빨갛고 금빛 공 장식(정점 색으로 한 메시)
    const parts = [], col = (gm, hex) => { gm = gm.index ? gm.toNonIndexed() : gm; const c = new T.Color(hex), n = gm.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); gm.setAttribute("color", new T.BufferAttribute(a, 3)); parts.push(gm); };
    col(new T.CylinderGeometry(.35, .45, 1.6, 8).translate(0, .8, 0), "#5a3d26");
    for (let k = 0; k < 4; k++) { const r = 3.1 - k * .65, h = 3.2 - k * .3, yb = 1.2 + k * 1.75; col(new T.ConeGeometry(r, h, 14, 1).translate(0, yb + h / 2, 0), k % 2 ? "#1f5a34" : "#24653b"); }
    const BALL = ["#c8302c", "#e3b23c", "#c8302c", "#dfe6ee"];
    for (let i = 0; i < 26; i++) { const t = i / 26, yy = 1.6 + t * 6.2, rr = (3.0 - t * 2.6) * .92, a = i * 2.4; col(new T.SphereGeometry(.17, 6, 5).translate(Math.cos(a) * rr, yy, Math.sin(a) * rr), BALL[i % 4]); }
    const n = parts.reduce((s, p) => s + p.attributes.position.count, 0), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), cc = new Float32Array(n * 3);
    let o = 0; for (const p of parts) { pos.set(p.attributes.position.array, o * 3); nor.set(p.attributes.normal.array, o * 3); cc.set(p.attributes.color.array, o * 3); o += p.attributes.position.count; }
    const tg = new T.BufferGeometry(); tg.setAttribute("position", new T.BufferAttribute(pos, 3)); tg.setAttribute("normal", new T.BufferAttribute(nor, 3)); tg.setAttribute("color", new T.BufferAttribute(cc, 3));
    const group = new T.Group(); group.name = "xmas-tree"; group.position.set(x0, y0, z0);
    const tree = new T.Mesh(tg, new T.MeshLambertMaterial({ vertexColors: true })); tree.castShadow = !K.mobile; group.add(tree);
    // 전구: 나무를 감아 올라가는 나선 위 점들, 저마다 다른 박자로 깜빡인다
    const NL = 160, lp = new Float32Array(NL * 3), lc = new Float32Array(NL * 3), lph = new Float32Array(NL), LC = ["#ffd27a", "#ff6b5a", "#7fd0ff", "#a8ff8a", "#ffd27a"];
    const C = new T.Color();
    for (let i = 0; i < NL; i++) { const t = i / NL, yy = 1.3 + t * 7.2, rr = (3.15 - t * 2.75), a = t * 6.283 * 7; lp[i * 3] = Math.cos(a) * rr; lp[i * 3 + 1] = yy; lp[i * 3 + 2] = Math.sin(a) * rr; C.set(LC[i % LC.length]).toArray(lc, i * 3); lph[i] = Math.random() * 6.283; }
    const lgeo = new T.BufferGeometry(); lgeo.setAttribute("position", new T.BufferAttribute(lp, 3)); lgeo.setAttribute("color", new T.BufferAttribute(lc, 3)); lgeo.setAttribute("aPh", new T.BufferAttribute(lph, 1));
    const lmat = new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexColors: true,
      uniforms: { uT: { value: 0 }, uOn: { value: 1 }, uScale: { value: 600 } },
      vertexShader: "attribute float aPh; varying vec3 vC; varying float vA; uniform float uT; uniform float uOn; uniform float uScale; void main(){ vC = color; vA = uOn * (0.55 + 0.45 * sin(uT * 2.2 + aPh * 3.0)); vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = 0.32 * uScale / -mv.z; }",
      fragmentShader: "varying vec3 vC; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = (1.0 - smoothstep(0.0, 1.0, d)) * vA; if (a < 0.02) discard; gl_FragColor = vec4(vC * a, a); }"
    });
    const lights = new T.Points(lgeo, lmat); lights.frustumCulled = false; lights.renderOrder = 2; group.add(lights);
    const star = new T.Mesh(new T.OctahedronGeometry(.45, 0).scale(1, 1.25, .45), new T.MeshBasicMaterial({ color: "#ffd75a", toneMapped: false }));
    star.position.y = H; group.add(star);
    K.scene.add(group);
    const state = K.xmas = { on: true, at: [x0, z0], lit: false };
    let t = 0;
    K.onFrame(function (dt) {
      const P = K.player?.pos; if (!P) return;
      const near = Math.abs(P.x - x0) < 300 && Math.abs(P.z - z0) < 300; group.visible = near; if (!near) return;
      t += dt; const h = K.clock?.hour ?? 12, lit = h >= 17 || h < 6;
      state.lit = lit; lights.visible = lit; lmat.uniforms.uT.value = t;
      lmat.uniforms.uScale.value = K.renderer ? K.renderer.domElement.height * .9 : 600;
      star.rotation.y += dt * .6; star.material.color.set(lit ? "#ffe27a" : "#d9b44a");
    });
  });
})();
