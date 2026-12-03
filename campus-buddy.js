/* campus-buddy.js: 같이 다니는 고양이. 숨은 고양이 찾기(campus-hideseek.js)에서 만난 고양이 한 마리를 골라 데리고 다닌다.
   👕 꾸미기 창 아래 "같이 다니는 고양이" 줄에서 고른다. 뒤를 졸졸 따라오고, 멈추면 앉아 꼬리를 흔들고, 차를 타면 같이 탄다(안 보임).
   옆에서 E를 누르면 쓰다듬기(1분에 한 번 pet 이벤트). 하루에 같이 400m를 걸으면 코인 3개를 물어 온다(굿즈 뽑기에 쓰인다).
   메시 다섯(그룹 하나, 재질 하나). 저장 "<학교id>.buddy" {i, day, walk, gift} . API: K.buddy {set(i), mesh, state} */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".buddy";
  let st = { i: -1, day: -1, walk: 0, gift: 0 }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  const day = () => K.clock ? K.clock.day : Math.floor(Date.now() / 864e5);
  const found = () => (K.hideseek ? Object.keys(K.hideseek.state.found).map(Number) : []);
  const CAT = i => K.hideseek && K.hideseek.CATS[i];
  let g = null, mat = null, tail = null, body = null, head = null, lastPet = 0, sit = 0, savedT = 0;
  function build() {
    const T = K.T; mat = new T.MeshLambertMaterial({ color: "#888" });
    body = new T.Mesh(new T.SphereGeometry(.2, 10, 8), mat); body.scale.set(1, .9, 1.25); body.position.y = .2;
    head = new T.Mesh(new T.SphereGeometry(.13, 10, 8), mat); head.position.set(0, .4, .2);
    const e1 = new T.Mesh(new T.ConeGeometry(.045, .09, 4), mat); e1.position.set(-.07, .52, .2); const e2 = e1.clone(); e2.position.x = .07;
    tail = new T.Mesh(new T.CylinderGeometry(.025, .03, .34, 6), mat); tail.geometry.translate(0, .17, 0); tail.position.set(0, .15, -.22); tail.rotation.x = -.6;
    g = new T.Group(); g.name = "buddy-cat"; g.add(body, head, e1, e2, tail); g.traverse(o => { if (o.isMesh) o.castShadow = !K.mobile; });
    g.scale.setScalar(.9); g.visible = false; K.scene.add(g);
  }
  function set(i) {
    if (i !== -1 && !found().includes(i)) return false;
    st.i = st.i === i ? -1 : i; save();
    if (!g) return true;
    const c = CAT(st.i);
    if (c) {
      mat.color.set(c[1]); const P = K.player.pos; g.position.set(P.x - 1.2, K.hAt(P.x - 1.2, P.z), P.z); g.visible = true;
      K.toast(L(`🐈 ${c[0][0]}이(가) 따라오기 시작했다`, `🐈 ${c[0][1]} started following you`));
    } else g.visible = false;
    return true;
  }
  function pet() {
    if (!g || !g.visible || st.i < 0) return false;
    const P = K.player.pos; if (Math.hypot(g.position.x - P.x, g.position.z - P.z) > 2.2) return false;
    const c = CAT(st.i), now = performance.now();
    K.toast(L(`😽 ${c[0][0]}이(가) 골골송을 부른다`, `😽 ${c[0][1]} is purring`));
    K.audio?.blip(220, .35, "sine", .05, 180);
    if (now - lastPet > 60000) { lastPet = now; K.emit("pet", { name: "buddy" + st.i, first: false }); }
    sit = 3; return true;
  }
  // 👕 꾸미기 창에 고양이 줄
  K.on("stylecard", ({ card }) => {
    const grid = card && card.querySelector(".sty-grid"); if (!grid || !K.hideseek) return;
    const h = document.createElement("div"); h.className = "fact"; h.style.gridColumn = "1/-1";
    const sm = document.createElement("small"); const f = found();
    sm.textContent = f.length ? L("🐈 같이 다니는 고양이 (숨은 고양이 찾기에서 만난 아이들)", "🐈 Cat buddy (cats you found in hide and seek)") : L("🐈 같이 다니는 고양이: 숨은 고양이를 찾으면 데리고 다닐 수 있다", "🐈 Cat buddy: find a hidden cat and it can tag along");
    h.append(sm); grid.append(h);
    for (const i of f) {
      const c = CAT(i); if (!c) continue;
      const b = document.createElement("button"); b.type = "button"; b.className = "sty" + (st.i === i ? " on" : "");
      const ic = document.createElement("span"); ic.textContent = "🐈"; ic.style.textShadow = `0 0 0 ${c[1]}`; ic.style.color = "transparent";
      const t = document.createElement("small"); t.textContent = L(c[0][0], c[0][1]);
      b.append(ic, t); b.onclick = () => { set(i); K.style && K.style.open(); }; grid.append(b);
    }
  });
  K.on("act", () => { if (!K.vehicles?.active) pet(); });
  K.onBuilt(() => {
    build();
    const c = CAT(st.i); if (c && found().includes(st.i)) { mat.color.set(c[1]); const P = K.player.pos; g.position.set(P.x - 1.2, K.hAt(P.x - 1.2, P.z), P.z); g.visible = true; } else st.i = -1;
    (K.helpLines = K.helpLines || []).push(L("🐈 찾은 숨은 고양이는 👕 창에서 골라 데리고 다닐 수 있다. 같이 많이 걸으면 코인을 물어 온다.", "🐈 Pick a hidden cat you found in the 👕 panel and it will follow you. Walk together and it brings you coins."));
  });
  const tmp = { x: 0, z: 0 };
  K.onFrame(dt => {
    if (!g || st.i < 0) return;
    const P = K.player.pos, inCar = !!(K.vehicles && K.vehicles.active);
    if (inCar) { g.visible = false; return; }
    if (!g.visible) { g.visible = true; g.position.set(P.x - 1, K.hAt(P.x - 1, P.z), P.z); }
    const dx = P.x - g.position.x, dz = P.z - g.position.z, d = Math.hypot(dx, dz), now = performance.now() / 1000;
    if (d > 30) { g.position.set(P.x - dx / d * 1.6, 0, P.z - dz / d * 1.6); g.position.y = K.hAt(g.position.x, g.position.z); return; }
    let sp = d > 1.7 ? Math.min(11, (d - 1.5) * 3.2) : 0;
    if (sit > 0) { sit -= dt; sp = 0; }
    if (sp > 0) {
      const step = Math.min(sp * dt, d - 1.5); tmp.x = g.position.x + dx / d * step; tmp.z = g.position.z + dz / d * step;
      g.position.x = tmp.x; g.position.z = tmp.z; g.rotation.y = Math.atan2(dx, dz);
      g.position.y = K.hAt(tmp.x, tmp.z) + Math.abs(Math.sin(now * 12)) * .05 * Math.min(1, sp / 3);
      body.scale.y = .9; tail.rotation.x = -.9; tail.rotation.z = 0;
      // 같이 걸은 거리, 하루 400m마다 코인 3개(하루 두 번까지)
      const dd = day(); if (st.day !== dd) { st.day = dd; st.walk = 0; st.gift = 0; }
      st.walk += step;
      if (st.walk >= 400 * (st.gift + 1) && st.gift < 2) {
        st.gift++; save();
        if (K.gacha) K.gacha.give(3);
        const c = CAT(st.i); K.toast(L(`🪙 ${c[0][0]}이(가) 반짝이는 코인 3개를 물어 왔다!`, `🪙 ${c[0][1]} brought you 3 shiny coins!`), true);
        K.audio?.tune([[880, 0, .08], [1175, 90, .15]]);
      }
      if ((savedT += dt) > 10) { savedT = 0; save(); }
    } else {
      body.scale.y = .78; g.position.y = K.hAt(g.position.x, g.position.z) - .02;
      tail.rotation.x = -.5; tail.rotation.z = Math.sin(now * 2.5) * .45;
      head.rotation.y = Math.sin(now * .7) * .4;
    }
  });
  K.buddy = { set, pet, get mesh() { return g; }, get state() { return st; } };
})();
