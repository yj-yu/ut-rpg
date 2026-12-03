/* campus-critters.js: 캠퍼스 고양이와 비둘기. InstancedMesh 두 번(고양이 몸, 비둘기)으로 그려 그리기 호출이 적다.
   고양이 가까이에서 E를 누르면 쓰다듬기(XP, 도감 기록). 비둘기는 다가가면 날아올랐다가 다시 앉는다.
   자동 테스트(navigator.webdriver)에서도 켜지만, 움직임은 결정적이지 않아도 되는 장식이다. */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".critters";
  const CAT_NAMES = [["치즈", "Cheese"], ["고등어", "Mackerel"], ["삼색이", "Calico"], ["까망이", "Inky"], ["턱시도", "Tuxedo"], ["호떡", "Hotteok"], ["두부", "Tofu"], ["보리", "Barley"]];
  const COLORS = ["#e9a650", "#7d7f86", "#d9c3a0", "#2b2b2e", "#3a3a3e", "#b3753c", "#f1ece2", "#9a8b72"];
  let seen = {}; try { seen = JSON.parse(localStorage.getItem(KEY) || "{}"); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(seen)); } catch (e) {} };
  const cats = [], birds = [];
  let catMesh, birdMesh, petCool = 0;
  K.onBuilt(() => {
    const T = K.T, rnd = (a => () => (a = (a * 16807) % 2147483647) / 2147483647)(window.SCHOOL.id.length * 7919 + 13);
    const inb = (K.buildings || []).filter(B => B.b.in);
    const pick = () => inb[Math.floor(rnd() * inb.length)];
    if (!inb.length) return;
    const N = K.mobile ? 6 : 8, NB = K.mobile ? 16 : 28;
    // 고양이: 몸통 상자 + 머리(합친 지오메트리 하나)
    const body = new T.BoxGeometry(.32, .26, .62); body.translate(0, .25, 0);
    const head = new T.BoxGeometry(.26, .24, .24); head.translate(0, .42, .36);
    const ear1 = new T.ConeGeometry(.05, .1, 4); ear1.translate(-.08, .58, .38);
    const ear2 = ear1.clone(); ear2.translate(.16, 0, 0);
    const tail = new T.BoxGeometry(.06, .06, .4); tail.rotateX(-.7); tail.translate(0, .42, -.42);
    const merge = geos => { // BufferGeometryUtils 없이 위치, 노멀만 합친다
      const parts = geos.map(g => g.index ? g.toNonIndexed() : g), n = parts.reduce((a, g) => a + g.attributes.position.count, 0);
      const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); let o = 0;
      for (const g of parts) { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count; }
      const out = new T.BufferGeometry(); out.setAttribute("position", new T.BufferAttribute(pos, 3)); out.setAttribute("normal", new T.BufferAttribute(nor, 3)); return out;
    };
    catMesh = new T.InstancedMesh(merge([body, head, ear1, ear2, tail]), new T.MeshLambertMaterial({ color: "#ffffff" }), N);
    catMesh.castShadow = !K.mobile; catMesh.frustumCulled = false; catMesh.name = "critters-cats";
    for (let i = 0; i < N; i++) {
      const B = pick(), a = rnd() * Math.PI * 2, r = 4 + rnd() * 6, x = B.c[0] + Math.cos(a) * r, z = B.c[1] + Math.sin(a) * r;
      cats.push({ i, name: CAT_NAMES[i % CAT_NAMES.length], home: [x, z], x, z, yaw: rnd() * 6.28, t: rnd() * 5, walk: 0 });
      catMesh.setColorAt(i, new T.Color(COLORS[i % COLORS.length]));
    }
    K.scene.add(catMesh);
    const bg = merge([(() => { const g = new T.SphereGeometry(.13, 6, 4); g.scale(1, .8, 1.4); g.translate(0, .13, 0); return g; })(), (() => { const g = new T.SphereGeometry(.07, 5, 4); g.translate(0, .27, .13); return g; })()]);
    birdMesh = new T.InstancedMesh(bg, new T.MeshLambertMaterial({ color: "#8d94a3" }), NB); birdMesh.frustumCulled = false; birdMesh.name = "critters-pigeons";
    for (let i = 0; i < NB; i++) {
      const B = i % 4 === 0 || !birds.length ? pick() : null, base = B ? B.c : birds[birds.length - 1].home;
      const x = base[0] + (rnd() - .5) * (B ? 14 : 3), z = base[1] + (rnd() - .5) * (B ? 14 : 3);
      birds.push({ home: [x, z], x, z, y: 0, yaw: rnd() * 6.28, fly: 0, peck: rnd() * 3 });
    }
    K.scene.add(birdMesh);
  });
  const M = new (window.THREE.Matrix4)(), Q = new (window.THREE.Quaternion)(), S = new (window.THREE.Vector3)(1, 1, 1), V = new (window.THREE.Vector3)(), Y = new (window.THREE.Vector3)(0, 1, 0);
  function pet() {
    if (!cats.length || petCool > 0 || K.vehicles?.active) return false;
    const P = K.player.pos; let best = null, bd = 2.2;
    for (const c of cats) { const d = Math.hypot(c.x - P.x, c.z - P.z); if (d < bd) { bd = d; best = c; } }
    if (!best) return false;
    petCool = 1.5; best.walk = 0; best.t = 4; const k = best.name[0], first = !seen[k];
    seen[k] = (seen[k] || 0) + 1; save();
    K.toast(L(`${best.name[0]}가 골골송을 부른다 😺`, `${best.name[1]} starts purring 😺`), first);
    K.rpg.addXP(first ? 25 : 2, L("고양이 쓰다듬기", "Petting a cat"));
    K.audio?.tune([[1200, 0, .08], [900, 90, .12]]);
    K.emit("pet", { name: k, first });
    return true;
  }
  K.critters = { pet, get catsMet() { return Object.keys(seen).length; }, get total() { return Math.min(cats.length, CAT_NAMES.length); }, cats, birds };
  // 건물 카드를 닫는 E에는 반응하지 않고, 쓰다듬기에 성공하면 같은 E로 막 열린 건물 카드는 닫는다
  let cardWasOpen = false;
  K.onFrame(() => { const c = document.getElementById("card"); cardWasOpen = !!c && !c.hidden; });
  K.on("act", () => { if (!cardWasOpen && pet() && !document.getElementById("card").hidden) K.closeCard?.(); });
  let f = 0;
  K.onFrame((dt, end) => {
    if (!catMesh) return;
    petCool = Math.max(0, petCool - dt);
    if (!end || (K.mobile && (f++ & 1))) return;
    const step = K.mobile ? dt * 2 : dt, P = K.player.pos;
    for (const c of cats) {
      c.t -= step;
      if (c.t <= 0) { c.walk = Math.random() < .5 ? 0 : .7; c.yaw += (Math.random() - .5) * 2.4; c.t = 2 + Math.random() * 5; }
      const hd = Math.hypot(c.x - c.home[0], c.z - c.home[1]);
      if (hd > 10) c.yaw = Math.atan2(c.home[0] - c.x, c.home[1] - c.z);
      c.x += Math.sin(c.yaw) * c.walk * step; c.z += Math.cos(c.yaw) * c.walk * step;
      Q.setFromAxisAngle(Y, c.yaw); V.set(c.x, K.hAt(c.x, c.z), c.z); M.compose(V, Q, S); catMesh.setMatrixAt(c.i, M);
    }
    catMesh.instanceMatrix.needsUpdate = true;
    birds.forEach((b, i) => {
      const d = Math.hypot(b.x - P.x, b.z - P.z);
      if (d < 3.5 && b.fly <= 0) { b.fly = 3 + Math.random() * 2; b.yaw = Math.atan2(b.x - P.x, b.z - P.z); }
      if (b.fly > 0) { b.fly -= step; b.y = Math.min(6, b.y + step * 4); b.x += Math.sin(b.yaw) * step * 4; b.z += Math.cos(b.yaw) * step * 4; }
      else { b.y = Math.max(0, b.y - step * 3); if (b.y === 0) { const h = Math.hypot(b.x - b.home[0], b.z - b.home[1]); if (h > .5) { b.x += (b.home[0] - b.x) * step * .5; b.z += (b.home[1] - b.z) * step * .5; } } }
      b.peck += step * 3;
      Q.setFromAxisAngle(Y, b.yaw); V.set(b.x, K.hAt(b.x, b.z) + b.y + (b.y === 0 ? Math.max(0, Math.sin(b.peck)) * -.04 : 0), b.z); M.compose(V, Q, S); birdMesh.setMatrixAt(i, M);
    });
    birdMesh.instanceMatrix.needsUpdate = true;
  });
})();
