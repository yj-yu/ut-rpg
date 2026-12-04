/* campus-robovac.js: 탈출한 로봇청소기. 실험실 로봇청소기가 문틈으로 빠져나와 캠퍼스를 돌아다닌다. 60초 안에 쫓아가 1.6m까지 붙으면 잡는다(뛰기 Shift나 스틱 끝까지).
   청소기는 평소 5m/s로 돌아다니다 내가 9m 안에 오면 반대로 도망(11m/s), 5m 안이면 1초 급가속(16m/s) 뒤 2.5초 숨 고르기(6m/s). 건물과 물은 피해 방향을 튼다.
   잡으면 18~30m 떨어진 빈 땅에 다시 나타난다. 하루 첫 판 XP(최대 60), 5마리 이상이면 하루 코인 1. 그리기는 청소기 하나(몸통, 띠, 불빛), 쓰는 동안만 보인다. 칩 #robo-chip.
   저장 "<학교id>.robovac" {best, day, coin} . API: K.robovac {start(), stop(), bot, on, caught, state} . 이벤트 K.emit("robovac", {caught}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".robovac", TIME = 60, CATCH = 1.6;
  let st = { best: 0, day: "", coin: "" }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let on = false, left = 0, caught = 0, mesh = null, led = null, chip = null, last = -1;
  const bot = { x: 0, z: 0, h: 0, dash: 0, rest: 0, turn: 0 };
  const bad = (x, z) => (K.buildingAt && K.buildingAt(x, z)) || (K.waterAt && K.waterAt(x, z) != null);
  function place(r0, r1) {
    const P = K.player.pos;
    for (let k = 0; k < 80; k++) { const a = Math.random() * Math.PI * 2, r = r0 + Math.random() * (r1 - r0), x = P.x + Math.cos(a) * r, z = P.z + Math.sin(a) * r; if (!bad(x, z) && !bad(x + 2, z) && !bad(x - 2, z) && !bad(x, z + 2) && !bad(x, z - 2)) { bot.x = x; bot.z = z; bot.h = Math.random() * 6.3; bot.dash = bot.rest = 0; return true; } }
    return false;
  }
  function start() {
    if (on) return false; if (K.vehicles && K.vehicles.active) { K.toast(L("🤖 차에서 내려서 쫓아가자.", "🤖 Get out of the car to chase it.")); return false; }
    if (!place(10, 18)) { K.toast(L("🤖 여기는 너무 좁다. 넓은 데로 가 보자", "🤖 Too cramped here. Try an open area")); return false; }
    on = true; left = TIME; caught = 0; last = -1; mesh.visible = true; chip.hidden = false; K.closeCard && K.closeCard();
    K.toast(L("🤖 실험실 로봇청소기가 탈출했다! 60초 안에 쫓아가 잡자 (Shift로 뛰기)", "🤖 The lab robot vacuum escaped! Catch it within 60s (Shift to run)")); return true;
  }
  function stop(done) { if (!on) return; on = false; mesh.visible = false; chip.hidden = true; if (!done) K.toast(L("🤖 쫓기 그만", "🤖 Chase stopped")); }
  function grab() {
    caught++; K.audio?.tune?.([[700, 0, .05], [1050, 70, .1]]); K.toast(L(`🤖 잡았다! ${caught}마리째. 또 하나 튀어나왔다`, `🤖 Caught #${caught}! Another one bolts off`), true);
    if (!place(18, 30)) place(8, 18);
  }
  function finish() {
    const td = new Date().toDateString(); let msg = L(`🤖 로봇청소기 ${caught}대 잡음`, `🤖 Caught ${caught} robot vacuums`);
    if (caught > st.best) { st.best = caught; if (caught) msg += L(" (최고)", " (best)"); }
    if (st.day !== td && caught > 0) { st.day = td; const xp = Math.min(60, 15 + caught * 8); K.rpg.addXP(xp, L("로봇청소기 쫓기", "Robot vacuum chase")); msg += ` +${xp} XP`; }
    if (caught >= 5 && st.coin !== td && K.gacha) { st.coin = td; K.gacha.give(1); msg += L(", 코인 1", ", 1 coin"); }
    save(); K.toast(msg, caught >= 5); K.emit("robovac", { caught }); stop(true);
  }
  K.onBuilt(() => {
    const T = K.T, g = new T.Group();
    const body = new T.Mesh(new T.CylinderGeometry(.42, .45, .16, 20), new T.MeshStandardMaterial({ color: "#e9edf2", roughness: .35, metalness: .2 }));
    const band = new T.Mesh(new T.CylinderGeometry(.455, .455, .05, 20), new T.MeshStandardMaterial({ color: "#2b3340", roughness: .6 }));
    led = new T.Mesh(new T.SphereGeometry(.06, 8, 6), new T.MeshBasicMaterial({ color: "#3cf07a" }));
    body.position.y = .1; band.position.y = .06; led.position.set(.3, .2, 0); g.add(body, band, led); g.visible = false; K.scene.add(g); mesh = g;
    chip = document.createElement("div"); chip.id = "robo-chip"; chip.hidden = true; (document.getElementById("hud") || document.body).append(chip);
    const css = document.createElement("style"); css.textContent = "#robo-chip{position:fixed;left:50%;top:64px;transform:translateX(-50%);z-index:8;padding:7px 14px;border-radius:999px;background:rgba(18,26,38,.9);color:#9ff0c0;font:600 15px/1.2 ui-monospace,Menlo,monospace;pointer-events:none;box-shadow:0 4px 14px rgba(0,0,0,.25)}#robo-chip[hidden]{display:none}body.mb-port #robo-chip{top:calc(var(--gk-map-bottom,270px) + 32px);font-size:13px}body.mb-land #robo-chip{top:54px;font-size:13px}";
    document.head.append(css);
    if (K.fun) K.fun.add({ id: "robovac", icon: "🤖", t: ["탈출한 로봇청소기", "Runaway robot vacuum"], d: ["60초 동안 도망치는 청소기 잡기", "Chase down escaping vacuums in 60s"], cat: "out", fn: start, badge: () => st.day === new Date().toDateString() ? (st.best ? L(`최고 ${st.best}`, `Best ${st.best}`) : "") : L("오늘 XP", "XP today") });
  });
  addEventListener("keydown", e => { if (on && e.code === "Escape") stop(); });
  K.onFrame(dt => {
    if (!on) return; dt = Math.min(dt, .05); if (K.vehicles && K.vehicles.active) return stop();
    left -= dt; const P = K.player.pos, dx = bot.x - P.x, dz = bot.z - P.z, d = Math.hypot(dx, dz);
    if (d < CATCH) grab();
    if (left <= 0) return finish();
    let sp = 5, want = bot.h;
    if (bot.rest > 0) { bot.rest -= dt; sp = 6; }
    if (bot.dash > 0) { bot.dash -= dt; sp = 16; if (bot.dash <= 0) bot.rest = 2.5; }
    else if (d < 9 && bot.rest <= 0) { want = Math.atan2(dz, dx) + Math.sin(left * 1.7) * .5; sp = 11; if (d < 5) { bot.dash = 1; K.audio?.blip?.(900, .02); } }
    else if (d < 9) want = Math.atan2(dz, dx);
    else { bot.turn -= dt; if (bot.turn <= 0) { bot.turn = 1 + Math.random() * 2; bot.h += (Math.random() - .5) * 2; } want = bot.h; }
    // 앞이 막히면 좌우로 틀어 본다
    let h = want, ok = false;
    for (const o of [0, .5, -.5, 1, -1, 1.6, -1.6, 2.4, -2.4, Math.PI]) { const a = want + o; if (!bad(bot.x + Math.cos(a) * 2.2, bot.z + Math.sin(a) * 2.2)) { h = a; ok = true; break; } }
    if (!ok) sp = 0;
    let dh = h - bot.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); bot.h += dh * Math.min(1, dt * 8);
    bot.x += Math.cos(bot.h) * sp * dt; bot.z += Math.sin(bot.h) * sp * dt;
    mesh.position.set(bot.x, K.hAt(bot.x, bot.z) + .02, bot.z); mesh.rotation.y = -bot.h;
    led.material.color.setHex(bot.dash > 0 ? 0xff4d4d : bot.rest > 0 ? 0xffd447 : 0x3cf07a);
    const s = Math.ceil(left); if (s !== last) { last = s; chip.textContent = L(`🤖 ${caught}대  ⏱ ${s}초  ${Math.round(d)}m`, `🤖 ${caught}  ⏱ ${s}s  ${Math.round(d)}m`); }
  });
  K.robovac = { start, stop, get bot() { return bot; }, get on() { return on; }, get caught() { return caught; }, get state() { return st; } };
})();
