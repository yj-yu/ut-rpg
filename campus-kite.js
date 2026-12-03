/* campus-kite.js: 연날리기. 🪁 단추로 학교 색 방패연을 띄운다(차 안, 건물 안에서는 안 됨).
   바람(KRPG.wind)이 세거나 바람을 안고 걸으면 줄이 풀리며 높이 오르고, 가만히 있고 바람이 약하면 천천히 내려온다. 건물에 너무 붙으면 걸려 떨어진다.
   하루 최고 높이 기록, 30m 넘기면 XP. 연 면 하나, 꼬리 선 하나, 연줄 선 하나(그리기 호출 3번).
   저장 "<학교id>.kite" {best, day, today, flights} . API: K.kite {toggle(), on, alt, state} . 이벤트 K.emit("kite", {alt}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".kite";
  let st = { best: 0, day: "", today: 0, flights: 0, xp30: "" }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let on = false, kite = null, tail = null, line = null, alt = 3, len = 4, t = 0, lastX = 0, lastZ = 0, tick = 0;
  function build() {
    const T = K.T, main = (window.SCHOOL.colors && window.SCHOOL.colors.main) || "#1a5fb4", acc = (window.SCHOOL.colors && window.SCHOOL.colors.accent) || "#f3c04f";
    // 방패연: 네모 바탕, 가운데 둥근 구멍(방구멍), 위쪽 꼭지 색
    const c = document.createElement("canvas"); c.width = 64; c.height = 80; const g = c.getContext("2d");
    g.fillStyle = "#f8f4ea"; g.fillRect(0, 0, 64, 80); g.fillStyle = main; g.fillRect(0, 0, 64, 18); g.fillStyle = acc; g.beginPath(); g.arc(32, 9, 7, 0, 6.283); g.fill();
    g.strokeStyle = "#5a4a32"; g.lineWidth = 2; g.strokeRect(1, 1, 62, 78); g.beginPath(); g.moveTo(0, 0); g.lineTo(64, 80); g.moveTo(64, 0); g.lineTo(0, 80); g.moveTo(32, 0); g.lineTo(32, 80); g.stroke();
    g.globalCompositeOperation = "destination-out"; g.beginPath(); g.arc(32, 44, 11, 0, 6.283); g.fill();
    const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace;
    kite = new T.Mesh(new T.PlaneGeometry(.9, 1.15), new T.MeshLambertMaterial({ map: tex, transparent: true, alphaTest: .5, side: T.DoubleSide })); kite.name = "kite"; kite.visible = false; K.scene.add(kite);
    const tg = new T.BufferGeometry(); tg.setAttribute("position", new T.BufferAttribute(new Float32Array(10 * 3), 3));
    tail = new T.Line(tg, new T.LineBasicMaterial({ color: acc })); tail.frustumCulled = false; tail.visible = false; K.scene.add(tail);
    const lg = new T.BufferGeometry(); lg.setAttribute("position", new T.BufferAttribute(new Float32Array(2 * 3), 3));
    line = new T.Line(lg, new T.LineBasicMaterial({ color: "#e9e4d8", transparent: true, opacity: .8 })); line.frustumCulled = false; line.visible = false; K.scene.add(line);
  }
  function toggle() {
    if (!kite) return false;
    if (on) { on = false; kite.visible = tail.visible = line.visible = false; K.toast(L(`🪁 연을 거뒀다. 오늘 최고 ${Math.round(st.today)}m`, `🪁 Reeled the kite in. Today's best: ${Math.round(st.today)} m`)); return true; }
    if (K.vehicles && K.vehicles.active) { K.toast(L("🪁 차에서 내려서 날리자.", "🪁 Get out of the car first.")); return false; }
    if (K.inside) { K.toast(L("🪁 밖에서 날리자.", "🪁 Fly it outside.")); return false; }
    on = true; alt = 3; len = 5; const P = K.player.pos; lastX = P.x; lastZ = P.z; st.flights++; save();
    kite.visible = tail.visible = line.visible = true;
    K.toast(L("🪁 연을 띄웠다! 바람을 안고 걸으면 더 높이 오른다", "🪁 Kite's up! Walk into the wind to send it higher"));
    return true;
  }
  function drop(msg) { on = false; kite.visible = tail.visible = line.visible = false; K.toast(msg); }
  K.onBuilt(() => {
    build();
    if (K.fun) K.fun.add({ id: "kite", icon: "🪁", t: ["연날리기", "Kite flying"], d: ["바람을 안고 걸으면 높이 오른다", "Walk into the wind to climb"], fn: toggle, badge: () => on ? L("나는 중", "Flying") : "" }); else if (K.addButton) K.addButton("kite", "🪁", L("연날리기", "Fly a kite"), toggle);
    (K.helpLines = K.helpLines || []).push(L("🪁 연날리기: 바람을 안고 걸으면 높이 오른다. 건물에 너무 붙으면 걸린다.", "🪁 Kite flying: walk into the wind to climb. Get too close to a building and it snags."));
  });
  K.onFrame(dt => {
    if (!on) return;
    dt = Math.min(dt, .05); t += dt;
    const P = K.player.pos, W = K.wind || { strength: .1, dx: .87, dz: .49 }, ws = Math.max(.15, W.strength || .1);
    if (K.vehicles && K.vehicles.active) return drop(L("🪁 차에 타느라 연줄을 놓쳤다.", "🪁 You let go of the string to get in the car."));
    // 바람을 안고 걷기: 움직임이 바람 불어 오는 쪽(-dx,-dz)이면 힘을 받는다
    const mx = P.x - lastX, mz = P.z - lastZ; lastX = P.x; lastZ = P.z;
    const into = Math.max(0, -(mx * W.dx + mz * W.dz)) / Math.max(dt, .001);
    const lift = ws * 3.2 + Math.min(6, into) * 1.1 - 1.4;
    alt = Math.max(1.5, Math.min(60, alt + lift * dt)); len = alt * 1.25 + 2;
    const back = Math.sqrt(Math.max(1, len * len - alt * alt)), sway = Math.sin(t * 1.3) * (1 + alt * .04), bob = Math.sin(t * 2.1) * .4;
    const kx = P.x + W.dx * back + -W.dz * sway, kz = P.z + W.dz * back + W.dx * sway, ky = K.hAt(P.x, P.z) + 1.3 + alt + bob;
    kite.position.set(kx, ky, kz); kite.lookAt(P.x, ky - alt * .3, P.z); kite.rotateZ(Math.sin(t * 1.7) * .25);
    const lp = line.geometry.attributes.position.array; lp[0] = P.x; lp[1] = K.hAt(P.x, P.z) + 1.2; lp[2] = P.z; lp[3] = kx; lp[4] = ky - .4; lp[5] = kz; line.geometry.attributes.position.needsUpdate = true;
    const tp = tail.geometry.attributes.position.array;
    for (let i = 0; i < 10; i++) { tp[i * 3] = kx + W.dx * i * .25 + Math.sin(t * 5 + i * .7) * .15 * i * .2; tp[i * 3 + 1] = ky - .6 - i * .28; tp[i * 3 + 2] = kz + W.dz * i * .25 + Math.cos(t * 5 + i * .7) * .15 * i * .2; }
    tail.geometry.attributes.position.needsUpdate = true;
    if ((tick += dt) < .5) return; tick = 0;
    // 건물에 걸림: 연 자리 아래가 건물이고 연이 지붕보다 낮으면
    const B = K.buildingAt && K.buildingAt(kx, kz);
    if (B && alt < ((B.b && B.b.h) || 12) - 1) return drop(L("🪁 연이 건물에 걸려 떨어졌다. 넓은 곳에서 다시!", "🪁 The kite snagged on a building. Try again somewhere open!"));
    const today = new Date().toDateString(); if (st.day !== today) { st.day = today; st.today = 0; }
    if (alt > st.today) { st.today = alt; if (alt > st.best) st.best = alt; }
    if (alt >= 30 && st.xp30 !== today) { st.xp30 = today; K.rpg.addXP(60, L("연날리기", "Kite flying")); K.toast(L("🪁 연이 30m를 넘었다! +60 XP", "🪁 The kite passed 30 m! +60 XP"), true); K.emit("kite", { alt }); }
    save();
  });
  K.kite = { toggle, get on() { return on; }, get alt() { return alt; }, get state() { return st; } };
})();
