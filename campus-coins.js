/* campus-coins.js: 캠퍼스에 흩어진 반짝이 수집품.
   - 오늘의 코인 12개: 게임 날짜(K.clock.day)마다 자리가 바뀐다. 빨리 이어 먹으면 콤보(최대 x5).
   - 황금 배지 5개: 학교마다 자리가 고정된 숨은 보물. 한 번 찾으면 영원히 남는다. 가까이 가면 "반짝임" 알림.
   InstancedMesh 하나(그리기 호출 1)로 모두 그린다. 걷든 차를 타든 지나가면 줍는다.
   API: K.coins {state, spot(B, rnd, near), left(), gold()} . 이벤트 K.emit("coin", {gold, combo, n}).
   다른 모듈이 쓰는 K.openSpot(B, rnd, r0, r1): 건물 바깥 빈 땅 한 점 [x, z] 또는 null. */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), SID = window.SCHOOL.id, KEY = SID + ".coins";
  const NC = 12, NG = 5;
  let st = { day: -1, got: [], gold: {}, total: 0, best: 0 }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
  const hash = str => { let h = 2166136261; for (const c of str) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0) % 2147483646 + 1; };
  const day = () => K.clock ? K.clock.day : Math.floor(Date.now() / 864e5);

  // 건물 둘레 r0~r1m 안의 빈 땅(다른 건물 안이 아니고 걸어갈 수 있는 곳)
  K.openSpot = (B, rnd, r0 = 5, r1 = 14) => {
    for (let k = 0; k < 14; k++) {
      const a = rnd() * Math.PI * 2, r = r0 + rnd() * (r1 - r0);
      // 중심에서 바깥으로: 벽에서 r만큼 떨어진 점을 찾는다
      let x = B.c[0] + Math.cos(a) * 4, z = B.c[1] + Math.sin(a) * 4;
      for (let s = 0; s < 40 && K.buildingAt(x, z, true); s++) { x += Math.cos(a) * 2; z += Math.sin(a) * 2; }
      x += Math.cos(a) * r; z += Math.sin(a) * r;
      if (K.player?.blocked?.(x, z)) continue;
      if (K.buildingsNear(x, z, 6).some(o => K.distToBuilding(o, x, z) < 2)) continue;
      return [x, z];
    }
    return null;
  };

  const items = []; // {x, z, gold, i(배지 번호 또는 코인 번호), on}
  let magnetUntil = 0, mesh = null, combo = 0, comboT = 0, sparkle = null, sparkCool = 0, built = false;
  function place() {
    if (!built) return;
    const inb = K.buildings.filter(B => B.b.in);
    if (!inb.length) return;
    items.length = 0;
    // 황금 배지: 학교 id로 고정. 큰길에서 조금 먼 곳(r 10~26m)
    const rg = seeded(hash(SID + ":gold"));
    for (let i = 0; i < NG; i++) {
      let p = null; for (let t = 0; t < 6 && !p; t++) p = K.openSpot(inb[Math.floor(rg() * inb.length)], rg, 10, 26);
      if (p) items.push({ x: p[0], z: p[1], gold: true, i, on: !st.gold[i] });
    }
    // 오늘의 코인
    const d = day(); if (st.day !== d) { st.day = d; st.got = []; save(); }
    const rc = seeded(hash(SID + ":coin:" + d));
    for (let i = 0; i < NC; i++) {
      let p = null; for (let t = 0; t < 6 && !p; t++) p = K.openSpot(inb[Math.floor(rc() * inb.length)], rc, 3, 12);
      if (p) items.push({ x: p[0], z: p[1], gold: false, i, on: !st.got.includes(i) });
    }
    for (const it of items) it.y = K.hAt(it.x, it.z) + 1.1;
    if (mesh) { const T = K.T, cg = new T.Color("#ffd447"), cb = new T.Color("#ff9d1c"); items.forEach((it, k) => mesh.setColorAt(k, it.gold ? cb : cg)); mesh.count = items.length; mesh.instanceColor && (mesh.instanceColor.needsUpdate = true); }
  }
  K.onBuilt(() => {
    const T = K.T;
    const g = new T.CylinderGeometry(.42, .42, .09, 18); g.rotateX(Math.PI / 2);
    mesh = new T.InstancedMesh(g, new T.MeshLambertMaterial({ color: "#ffffff", emissive: "#6b4b00" }), NC + NG);
    mesh.frustumCulled = false; mesh.name = "campus-coins"; mesh.count = 0;
    K.scene.add(mesh); built = true; place();
    sparkle = document.createElement("div"); sparkle.id = "coin-chip"; sparkle.hidden = true; (document.getElementById("hud") || document.body).append(sparkle);
    const css = document.createElement("style");
    css.textContent = "#hud #coin-chip{position:fixed;right:12px;top:118px;z-index:8;padding:6px 11px;border-radius:999px;background:rgba(18,26,38,.88);color:#ffe08a;font-size:13px;font-weight:600;pointer-events:none;box-shadow:0 4px 14px rgba(0,0,0,.25)}#hud #coin-chip[hidden]{display:none}@media (max-width:700px){#hud #coin-chip{top:auto;bottom:196px;right:8px;font-size:12px}}";
    document.head.append(css);
    (K.helpLines = K.helpLines || []).push(L("길에 떠 있는 노란 코인은 지나가기만 하면 줍는다. 빨리 이어 먹으면 콤보. 주황 황금 배지는 학교마다 다섯 개 숨어 있다.", "Walk or drive through the floating yellow coins. Chain them fast for a combo. Five orange golden badges are hidden on every campus."));
  });

  function pickUp(it) {
    it.on = false;
    if (it.gold) {
      st.gold[it.i] = 1; const n = Object.keys(st.gold).length; save();
      K.toast(L(`🏅 황금 배지 발견! (${n}/${NG})`, `🏅 Golden badge found! (${n}/${NG})`), true);
      K.rpg.addXP(n === NG ? 300 : 80, L("황금 배지", "Golden badge"));
      if (n === NG) K.toast(L("✨ 이 캠퍼스의 황금 배지를 모두 모았다!", "✨ Every golden badge on this campus collected!"), true);
      K.audio?.tune([[784, 0, .12], [988, 90, .12], [1319, 180, .3]]);
      K.emit("coin", { gold: true, n });
    } else {
      st.got.push(it.i); st.total++;
      combo = comboT > 0 ? Math.min(5, combo + 1) : 1; comboT = 9; st.best = Math.max(st.best, combo); save();
      const xp = 4 * combo, left = items.filter(o => !o.gold && o.on).length;
      K.rpg.addXP(xp, L("코인", "Coin"));
      K.toast(combo > 1 ? L(`🪙 콤보 x${combo}! +${xp} XP (남은 코인 ${left})`, `🪙 Combo x${combo}! +${xp} XP (${left} left)`) : L(`🪙 코인 +${xp} XP (남은 코인 ${left})`, `🪙 Coin +${xp} XP (${left} left)`), combo >= 3);
      K.audio?.blip(990 + combo * 120, .1, "square", .06, 1500 + combo * 120);
      if (!left) { K.rpg.addXP(60, L("오늘의 코인 전부", "All coins today")); K.toast(L("🪙 오늘 코인을 다 모았다! +60 XP", "🪙 All of today's coins collected! +60 XP"), true); }
      K.emit("coin", { gold: false, combo, n: st.total, all: !left });
    }
  }
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), V = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  let tick = 0, lastDay = null;
  K.onFrame((dt, end) => {
    if (!mesh || !items.length) return;
    if (comboT > 0) comboT -= dt;
    const t = performance.now() / 1000, P = K.player && K.player.pos;
    items.forEach((it, k) => {
      const sc = it.on ? (it.gold ? 1.5 : 1) : 0;
      Q.setFromAxisAngle(Y, t * (it.gold ? 1.6 : 2.6) + k); S.set(sc, sc, sc); V.set(it.x, it.y + Math.sin(t * 2 + k) * .15, it.z);
      mesh.setMatrixAt(k, M.compose(V, Q, S));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (!P || !end || (tick += dt) < .1) return; tick = 0;
    const R = (K.vehicles?.active ? 4.2 : 2.1) * (magnetUntil > performance.now() ? 4 : 1); let nearGold = Infinity; // 보상 상자 자석이면 반경 4배
    for (const it of items) {
      if (!it.on) continue;
      const d = Math.hypot(it.x - P.x, it.z - P.z);
      if (d < R && Math.abs((P.y || it.y) - it.y) < 6) pickUp(it);
      else if (it.gold) nearGold = Math.min(nearGold, d);
    }
    sparkCool -= .1;
    if (sparkle) {
      const show = nearGold < 70;
      sparkle.hidden = !show;
      if (show) sparkle.textContent = nearGold < 25 ? L("✨ 아주 가까이에서 반짝인다!", "✨ Something is glinting right here!") : L("✨ 근처 어딘가에서 반짝인다", "✨ Something glints nearby");
    }
    const d = day(); if (lastDay !== null && d !== lastDay) place(); lastDay = d;
  });
  K.coins = {
    get state() { return st; }, get items() { return items; }, place,
    magnet(sec) { magnetUntil = performance.now() + sec * 1000; }, left: () => items.filter(o => !o.gold && o.on).length, gold: () => Object.keys(st.gold).length, NG, NC
  };
})();
