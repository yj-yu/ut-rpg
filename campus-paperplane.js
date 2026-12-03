/* campus-paperplane.js: 종이비행기 날리기. 🎮 놀거리나 Y 키로 화면이 보는 쪽으로 종이비행기를 던진다.
   비행기는 속도와 기울기로 오르내리며 미끄러지고(활공), 바람(K.wind)에 밀리고, 건물에 부딪히면 떨어진다.
   높은 곳(언덕, 계단 위)에서 던질수록 멀리 간다. 날아간 거리 하루 최고 기록, 40m를 넘기면 하루 한 번 XP, 100m는 업적(plane100).
   비행기 메시 하나(그리기 호출 1번), 내려앉은 뒤 15초 지나면 숨긴다.
   저장 "<학교id>.plane" {best, day, today, n, xp40} . API: K.paperplane {throw(), flying, state, last} . 이벤트 K.emit("plane", {dist}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".plane", G = 9.8, S0 = 7, DRAG = .034;
  let st = { best: 0, day: "", today: 0, n: 0, xp40: "" }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let mesh = null, flying = false, s = 0, gam = 0, hx = 0, hz = 0, x0 = 0, z0 = 0, t = 0, rest = 0, last = 0, tick = 0;
  const pos = { x: 0, y: 0, z: 0 };
  function build() {
    const T = K.T, g = new T.BufferGeometry();
    // 접은 종이: 코(앞, +z) 하나에 날개 둘과 가운데 접힌 용골
    const v = [0, 0, .32, -.2, .02, -.22, 0, 0, -.22, 0, 0, .32, 0, 0, -.22, .2, .02, -.22, 0, 0, .32, 0, -.06, -.22, 0, 0, -.22];
    g.setAttribute("position", new T.Float32BufferAttribute(v, 3)); g.computeVertexNormals();
    mesh = new T.Mesh(g, new T.MeshLambertMaterial({ color: "#f6f3ea", side: T.DoubleSide })); mesh.name = "paper-plane"; mesh.visible = false; mesh.scale.setScalar(2.2); K.scene.add(mesh);
  }
  function toss() {
    if (!mesh) return false;
    if (K.vehicles && K.vehicles.active) { K.toast(L("✈️ 차에서 내려서 던지자.", "✈️ Get out of the car first.")); return false; }
    if (K.inside) { K.toast(L("✈️ 밖에서 던지자.", "✈️ Throw it outside.")); return false; }
    const P = K.player.pos, f = new K.T.Vector3(); K.camera.getWorldDirection(f); const d = Math.hypot(f.x, f.z) || 1;
    hx = f.x / d; hz = f.z / d; pos.x = P.x + hx * .6; pos.z = P.z + hz * .6; pos.y = K.hAt(P.x, P.z) + 1.7;
    x0 = pos.x; z0 = pos.z; s = 9; gam = .12; t = 0; flying = true; rest = 0; mesh.visible = true; st.n++; save();
    K.audio?.blip?.(880, .05);
    return true;
  }
  function land(crash) {
    flying = false; rest = 15; last = Math.hypot(pos.x - x0, pos.z - z0);
    const today = new Date().toDateString(); if (st.day !== today) { st.day = today; st.today = 0; }
    const rec = last > st.today; if (rec) st.today = last; const best = last > st.best; if (best) st.best = last;
    const m = Math.round(last);
    let msg = crash ? L(`✈️ 건물에 부딪혔다. ${m}m`, `✈️ It hit a building. ${m} m`) : L(`✈️ ${m}m 날았다`, `✈️ It flew ${m} m`);
    if (best && m >= 5) msg += L(" (내 최고 기록!)", " (personal best!)"); else if (rec && m >= 5) msg += L(" (오늘 최고)", " (today's best)");
    if (last >= 40 && st.xp40 !== today) { st.xp40 = today; K.rpg.addXP(40, L("종이비행기", "Paper plane")); msg += " +40 XP"; }
    save(); K.toast(msg, last >= 40);
    K.emit("plane", { dist: last });
  }
  K.onBuilt(() => {
    build();
    if (K.fun) K.fun.add({ id: "plane", icon: "✈️", t: ["종이비행기", "Paper plane"], d: ["높은 데서 던질수록 멀리 (Y 키)", "Throw from up high for distance (Y key)"], fn: () => { K.closeCard(); toss(); }, badge: () => st.today >= 1 ? `${Math.round(st.today)}m` : "" });
    (K.helpLines = K.helpLines || []).push(L("✈️ Y: 화면이 보는 쪽으로 종이비행기. 언덕이나 계단 위에서 던지면 더 멀리 간다.", "✈️ Y: throw a paper plane where the camera looks. Higher spots send it farther."));
  });
  addEventListener("keydown", e => {
    if (e.code !== "KeyY" || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const a = document.activeElement; if (a && (a.tagName === "INPUT" || a.tagName === "TEXTAREA" || a.isContentEditable)) return;
    const c = document.getElementById("card"); if (c && !c.hidden) return;
    toss();
  });
  K.onFrame(dt => {
    if (!mesh) return;
    if (!flying) { if (rest > 0 && (rest -= dt) <= 0) mesh.visible = false; return; }
    dt = Math.min(dt, .05); t += dt;
    // 활공(phugoid): 속도는 기울기와 끌림으로, 기울기는 양력과 무게의 차이로 바뀐다
    s = Math.max(2.5, s + (-G * Math.sin(gam) - DRAG * s * s) * dt);
    gam += (G / s) * (s * s / (S0 * S0) - Math.cos(gam)) * dt; gam = Math.max(-1.2, Math.min(.9, gam));
    const W = K.wind || { strength: .1, dx: .87, dz: .49 }, ws = (W.strength || .1) * 2.2, wob = Math.sin(t * 2.3) * .35;
    pos.x += (hx * s * Math.cos(gam) + W.dx * ws - hz * wob) * dt; pos.z += (hz * s * Math.cos(gam) + W.dz * ws + hx * wob) * dt; pos.y += s * Math.sin(gam) * dt;
    mesh.position.set(pos.x, pos.y, pos.z); mesh.rotation.set(0, Math.atan2(hx, hz), 0); mesh.rotateX(-gam); mesh.rotateZ(wob * .6);
    const gy = K.hAt(pos.x, pos.z);
    if (pos.y <= gy + .05) { pos.y = gy + .05; mesh.position.y = pos.y; mesh.rotation.x = 0; return land(false); }
    if (t > 40) return land(false);
    if ((tick += dt) < .1) return; tick = 0;
    const B = K.buildingAt && K.buildingAt(pos.x, pos.z);
    if (B && pos.y < gy + ((B.b && B.b.h) || 12)) { gam = -1.2; s = 3; flying = true; return land(true); }
  });
  K.paperplane = { throw: toss, get flying() { return flying; }, get state() { return st; }, get last() { return last; }, get pos() { return pos; } };
})();
