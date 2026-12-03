/* campus-treasure.js: 깜짝 보물 사냥. 노는 동안 6~9분마다 캠퍼스 어딘가(150~350m)에 보물 상자가 나타난다.
   2분 안에 찾아가면 XP와 보상 상자(campus-weekly.js). 화면 위 칩이 카메라 기준 화살표와 거리, 남은 시간을 보여 준다.
   자동 테스트(navigator.webdriver)에서는 저절로 나오지 않는다. 저장 "<학교id>.treasure" {found, missed}
   API: K.treasure {spawn(), active, state} . 이벤트 K.emit("treasure", {ok}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".treasure";
  const LIMIT = 120, AUTO = !navigator.webdriver && !/[?&]treasure=off/.test(location.search);
  let st = { found: 0, missed: 0 }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let cur = null, box = null, lid = null, beam = null, chip = null, wait = 360 + Math.random() * 180, tick = 0;
  const ARROWS = ["⬆️", "↗️", "➡️", "↘️", "⬇️", "↙️", "⬅️", "↖️"];
  function spawn() {
    if (cur || !box) return false;
    if (K.race?.active || K.rush?.active) return false;
    const P = K.player.pos, inb = K.buildings.filter(B => B.b.in && (d => d > 150 && d < 350)(Math.hypot(B.c[0] - P.x, B.c[1] - P.z)));
    const pool = inb.length ? inb : K.buildings.filter(B => B.b.in); if (!pool.length) return false;
    let p = null; for (let t = 0; t < 8 && !p; t++) p = K.openSpot(pool[Math.floor(Math.random() * pool.length)], Math.random, 4, 12);
    if (!p) return false;
    cur = { x: p[0], z: p[1], left: LIMIT };
    const y = K.hAt(p[0], p[1]);
    box.position.set(p[0], y, p[1]); box.rotation.y = Math.random() * 6.28; box.visible = true; lid.rotation.x = 0;
    beam.position.set(p[0], y + 20, p[1]); beam.visible = true;
    K.toast(L("💰 깜짝 보물 상자가 나타났다! 2분 안에 찾아가자", "💰 A surprise treasure chest appeared! Reach it within 2 minutes"), true);
    K.audio?.tune([[392, 0, .1], [523, 90, .1], [659, 180, .1], [784, 270, .25]]);
    return true;
  }
  function end(ok) {
    if (!cur) return;
    cur = null; beam.visible = false; chip.hidden = true;
    if (ok) {
      st.found++; save(); lid.rotation.x = -1.2; setTimeout(() => { if (!cur) box.visible = false; }, 1500);
      const xp = 120; K.rpg.addXP(xp, L("보물 상자", "Treasure chest"));
      if (K.weekly) { K.weekly.state.chests++; K.weekly.roll?.(); }
      K.toast(L(`💰 보물을 찾았다! +${xp} XP, 보상 상자 하나 🎁`, `💰 Treasure found! +${xp} XP and a reward chest 🎁`), true);
      K.audio?.tune([[523, 0, .1], [659, 80, .1], [784, 160, .1], [1047, 240, .4]]);
    } else {
      st.missed++; save(); box.visible = false;
      K.toast(L("💨 보물 상자가 사라졌다. 다음엔 더 빨리!", "💨 The treasure chest vanished. Faster next time!"));
    }
    wait = 360 + Math.random() * 180;
    K.emit("treasure", { ok });
  }
  K.onBuilt(() => {
    const T = K.T, wood = new T.MeshStandardMaterial({ color: "#8a5a2b", roughness: .8 }), gold = new T.MeshStandardMaterial({ color: "#f3c04f", metalness: .7, roughness: .3, emissive: "#3d2a00" });
    box = new T.Group(); box.name = "treasure";
    const base = new T.Mesh(new T.BoxGeometry(1, .6, .7), wood); base.position.y = .3;
    lid = new T.Group(); lid.position.set(0, .6, -.35);
    const top = new T.Mesh(new T.CylinderGeometry(.35, .35, 1, 12, 1, false, 0, Math.PI), wood); top.rotation.z = Math.PI / 2; top.position.z = .35; lid.add(top);
    const band = new T.Mesh(new T.BoxGeometry(1.04, .1, .74), gold); band.position.y = .55;
    const lock = new T.Mesh(new T.BoxGeometry(.16, .2, .05), gold); lock.position.set(0, .5, .37);
    box.add(base, lid, band, lock); box.visible = false; box.traverse(o => { if (o.isMesh) o.castShadow = !K.mobile; }); K.scene.add(box);
    beam = new T.Mesh(new T.CylinderGeometry(1.4, 1.4, 40, 10, 1, true), new T.MeshBasicMaterial({ color: "#ffd447", transparent: true, opacity: .25, depthWrite: false, side: T.DoubleSide }));
    beam.visible = false; beam.name = "treasure-beam"; K.scene.add(beam);
    chip = document.createElement("div"); chip.id = "treasure-chip"; chip.hidden = true; (document.getElementById("hud") || document.body).append(chip);
    const css = document.createElement("style");
    css.textContent = "#hud #treasure-chip{position:fixed;left:50%;top:104px;transform:translateX(-50%);z-index:8;padding:7px 14px;border-radius:999px;background:rgba(18,26,38,.9);color:#ffe08a;font:600 15px/1.2 ui-monospace,Menlo,monospace;pointer-events:none;box-shadow:0 4px 14px rgba(0,0,0,.25)}#hud #treasure-chip[hidden]{display:none}@media (max-width:700px){#hud #treasure-chip{top:92px;font-size:13px}}";
    document.head.append(css);
    (K.helpLines = K.helpLines || []).push(L("💰 가끔 깜짝 보물 상자가 나타난다. 위쪽 화살표를 따라 2분 안에 가면 보상 상자까지.", "💰 Surprise treasure chests pop up now and then. Follow the arrow at the top and reach it within 2 minutes for a reward chest."));
  });
  const fwd = new THREE.Vector3();
  K.onFrame((dt, end_) => {
    if (!box) return;
    if (!cur) {
      if (AUTO && !document.hidden && K.player && (wait -= dt) <= 0) { if (!spawn()) wait = 30; }
      return;
    }
    cur.left -= dt;
    if (cur.left <= 0) return end(false);
    beam.material.opacity = .18 + .1 * Math.sin(performance.now() / 220);
    if (!end_ || (tick += dt) < .15) return; tick = 0;
    const P = K.player.pos, dx = cur.x - P.x, dz = cur.z - P.z, d = Math.hypot(dx, dz);
    if (d < (K.vehicles?.active ? 5 : 2.6)) return end(true);
    K.camera.getWorldDirection(fwd);
    let a = Math.atan2(dx, dz) - Math.atan2(fwd.x, fwd.z); a = Math.atan2(Math.sin(a), Math.cos(a));
    const arrow = ARROWS[(Math.round(-a / (Math.PI / 4)) + 8) % 8]; // 오른쪽이 음의 각
    chip.hidden = false; chip.textContent = `💰 ${arrow} ${Math.round(d)}m  ${Math.floor(cur.left / 60)}:${String(Math.floor(cur.left % 60)).padStart(2, "0")}`;
  });
  K.treasure = { spawn, end, get active() { return cur; }, get state() { return st; } };
})();
