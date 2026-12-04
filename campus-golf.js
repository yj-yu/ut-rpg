/* campus-golf.js: 잔디 퍼팅. 내 자리에서 시작하는 세 홀짜리 짧은 퍼팅 코스(홀마다 15~35m 떨어진 빈 땅에 깃발). 아래 띠의 ◀ ▶로 겨냥하고
   ⛳를 한 번 누르면 힘 막대가 오르내리고 다시 누르면 친다(흰 금이 그 거리에 알맞은 힘). 공은 땅 기울기를 따라 구르고 건물 벽에 튕기며, 물에 빠지면 1타 더하고 제자리.
   공이 멈추면 내가 공 자리로 간다. 홀마다 기준 3타, 세 홀 합계가 점수(적을수록 좋음). 하루 첫 완주 XP 60, 기준타 안이면 코인 1.
   그리기: 공, 깃대, 깃발, 홀 원판, 겨냥 선(쓰는 동안만 보임). 띠 #golf-ui. 저장 "<학교id>.golf" {best, day, coin, n} .
   API: K.golf {start(), stop(), aim(d), press(), hit(p), course, ball, on, state} . 이벤트 K.emit("golf", {strokes, par}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".golf", HOLES = 3, PAR = 3, DEC = 2.6, DMAX = 45;
  let st = { best: 0, day: "", coin: "", n: 0 }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let on = false, course = [], hole = 0, strokes = [], ball = { x: 0, z: 0, vx: 0, vz: 0, moving: false, lx: 0, lz: 0 }, yaw = 0, charging = false, ph = 0, mesh = null, flag = null, aimLine = null, ui = null, tick = 0;
  const bad = (x, z) => (K.buildingAt && K.buildingAt(x, z)) || (K.waterAt && K.waterAt(x, z) != null);
  function pickHole(x0, z0) {
    for (let k = 0; k < 40; k++) {
      const a = Math.random() * Math.PI * 2, r = 15 + Math.random() * 20, x = x0 + Math.cos(a) * r, z = z0 + Math.sin(a) * r; if (bad(x, z)) continue;
      if (K.buildingsNear && K.buildingsNear(x, z, 4).some(o => K.distToBuilding(o, x, z) < 2.5)) continue;
      let clear = 0; for (let t = .1; t < 1; t += .1) if (!bad(x0 + (x - x0) * t, z0 + (z - z0) * t)) clear++;
      if (clear >= 8) return [x, z];
    }
    return null;
  }
  function placeFlag() { const [x, z] = course[hole], y = K.hAt(x, z); flag.position.set(x, y, z); flag.visible = true; }
  function start() {
    if (on) return false; if (K.vehicles && K.vehicles.active) { K.toast(L("⛳ 차에서 내려서 하자.", "⛳ Get out of the car first.")); return false; }
    const P = K.player.pos; course = []; let x = P.x, z = P.z;
    for (let i = 0; i < HOLES; i++) { const h = pickHole(x, z); if (!h) break; course.push(h); [x, z] = h; }
    if (course.length < HOLES) { K.toast(L("⛳ 여기는 너무 좁다. 넓은 잔디로 가 보자", "⛳ Too cramped here. Try a wider lawn")); return false; }
    on = true; hole = 0; strokes = [0]; ball.x = P.x; ball.z = P.z; ball.moving = false; aimAt(); placeFlag(); mesh.visible = true; aimLine.visible = true; ui.hidden = false; upd();
    K.toast(L("⛳ ◀ ▶로 겨냥하고 ⛳ 두 번(힘 정하기)으로 치자", "⛳ Aim with ◀ ▶, tap ⛳ twice to set power and putt")); return true;
  }
  function aimAt() { const [x, z] = course[hole]; yaw = Math.atan2(z - ball.z, x - ball.x); }
  function aim(d) { if (!on || ball.moving) return; yaw += d; }
  function press() {
    if (!on || ball.moving) return false;
    if (!charging) { charging = true; ph = -Math.PI / 2; return true; }
    charging = false; hit((Math.sin(ph) + 1) / 2); return true;
  }
  function hit(p) {
    if (!on || ball.moving) return null; const v = Math.sqrt(2 * DEC * DMAX * Math.max(.02, p)), j = (Math.random() - .5) * .03;
    ball.vx = Math.cos(yaw + j) * v; ball.vz = Math.sin(yaw + j) * v; ball.moving = true; ball.lx = ball.x; ball.lz = ball.z; strokes[hole]++; K.audio?.blip?.(260, .04); upd(); return v;
  }
  function sink() {
    const n = strokes[hole]; K.audio?.tune?.([[660, 0, .06], [880, 80, .06], [1320, 160, .15]]);
    K.toast(n === 1 ? L("⛳ 홀인원!", "⛳ Hole in one!") : L(`⛳ ${hole + 1}번 홀 ${n}타`, `⛳ Hole ${hole + 1} in ${n}`), n === 1);
    hole++; if (hole >= HOLES) return finish(); strokes.push(0); placeFlag(); aimAt(); upd();
  }
  function finish() {
    const tot = strokes.reduce((a, b) => a + b, 0), par = HOLES * PAR, today = new Date().toDateString(); st.n++;
    let msg = L(`⛳ 완주! ${tot}타 (기준 ${par})`, `⛳ Course done! ${tot} strokes (par ${par})`);
    if (!st.best || tot < st.best) { st.best = tot; msg += L(" (최고)", " (best)"); }
    if (st.day !== today) { st.day = today; K.rpg.addXP(60, L("잔디 퍼팅", "Lawn putting")); msg += " +60 XP"; }
    if (tot <= par && st.coin !== today && K.gacha) { st.coin = today; K.gacha.give(1); msg += L(", 코인 1", ", 1 coin"); }
    save(); K.toast(msg, tot <= par); K.emit("golf", { strokes: tot, par }); stop(true);
  }
  function stop(done) { if (!on) return; on = false; charging = false; mesh.visible = flag.visible = aimLine.visible = false; ui.hidden = true; if (!done) K.toast(L("⛳ 퍼팅 그만", "⛳ Putting stopped")); }
  function upd() { const s = ui.querySelector(".gf-s"); if (s) s.textContent = L(`${hole + 1}/${HOLES}번 홀  ${strokes[hole] || 0}타`, `Hole ${hole + 1}/${HOLES}  ${strokes[hole] || 0} strokes`); }
  K.onBuilt(() => {
    const T = K.T;
    mesh = new T.Mesh(new T.SphereGeometry(.11, 12, 8), new T.MeshStandardMaterial({ color: "#ffffff", roughness: .35 })); mesh.visible = false; K.scene.add(mesh);
    flag = new T.Group(); flag.visible = false; flag.name = "golf-flag";
    const pole = new T.Mesh(new T.CylinderGeometry(.025, .025, 2.2, 6), new T.MeshStandardMaterial({ color: "#eeeeee" })); pole.position.y = 1.1; flag.add(pole);
    const cloth = new T.Mesh(new T.PlaneGeometry(.6, .38), new T.MeshStandardMaterial({ color: "#e0442b", side: T.DoubleSide })); cloth.position.set(.3, 1.98, 0); flag.add(cloth);
    const cup = new T.Mesh(new T.CircleGeometry(.3, 16), new T.MeshBasicMaterial({ color: "#10161c" })); cup.rotation.x = -Math.PI / 2; cup.position.y = .04; flag.add(cup);
    K.scene.add(flag);
    aimLine = new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(), new T.Vector3()]), new T.LineBasicMaterial({ color: "#ffd447" })); aimLine.visible = false; aimLine.frustumCulled = false; K.scene.add(aimLine);
    ui = document.createElement("div"); ui.id = "golf-ui"; ui.hidden = true;
    ui.innerHTML = `<button type="button" data-a="-1">◀</button><span class="gf-m"><i></i><b></b></span><button type="button" data-a="go">⛳</button><button type="button" data-a="1">▶</button><span class="gf-s"></span><button type="button" data-a="x" class="gf-x">✕</button>`;
    ui.querySelectorAll("button").forEach(b => { const a = b.dataset.a; let rep = 0; b.onpointerdown = e => { e.preventDefault(); if (a === "go") press(); else if (a === "x") stop(); else { aim(+a * .05); rep = setInterval(() => aim(+a * .03), 70); } }; b.onpointerup = b.onpointerleave = () => clearInterval(rep); });
    document.body.append(ui);
    const css = document.createElement("style"); css.textContent = "#golf-ui{position:fixed;left:50%;transform:translateX(-50%);bottom:96px;z-index:8;display:flex;align-items:center;gap:6px;padding:6px 10px;border-radius:999px;background:rgba(18,26,36,.85);color:#fff;font-size:13px}#golf-ui[hidden]{display:none}#golf-ui button{min-width:40px;min-height:40px;border:0;border-radius:50%;background:rgba(255,255,255,.14);color:#fff;font-size:18px;padding:0}#golf-ui .gf-x{min-width:30px;min-height:30px;font-size:13px;background:transparent}.gf-m{position:relative;width:90px;height:10px;border-radius:5px;background:rgba(255,255,255,.18);overflow:hidden}.gf-m i{position:absolute;left:0;top:0;bottom:0;width:0;background:#4fd18b}.gf-m b{position:absolute;top:-2px;bottom:-2px;width:2px;background:#fff}.gf-s{white-space:nowrap;opacity:.9}body.mb-port #golf-ui{bottom:calc(228px + env(safe-area-inset-bottom,0px))}body.mb-land #golf-ui{bottom:calc(60px + env(safe-area-inset-bottom,0px))}";
    document.head.append(css);
    if (K.fun) K.fun.add({ id: "golf", icon: "⛳", t: ["잔디 퍼팅", "Lawn putting"], d: ["내 자리에서 시작하는 세 홀 퍼팅", "A three-hole putting course from where you stand"], cat: "out", fn: start, badge: () => st.day === new Date().toDateString() ? (st.best ? L(`최고 ${st.best}타`, `Best ${st.best}`) : "") : L("오늘 XP", "XP today") });
  });
  addEventListener("keydown", e => {
    if (!on || e.repeat) return; const t = e.target; if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA")) return;
    if (e.code === "KeyU" || e.code === "Enter") { e.preventDefault(); e.stopImmediatePropagation(); press(); }
    else if (e.code === "KeyQ") { e.stopImmediatePropagation(); aim(-.05); } else if (e.code === "KeyE") { e.stopImmediatePropagation(); aim(.05); }
  }, true);
  K.onFrame(dt => {
    if (!on) return; dt = Math.min(dt, .05);
    if (K.vehicles && K.vehicles.active) return stop();
    const by = K.hAt(ball.x, ball.z);
    if (ball.moving) {
      const sub = 4, h = dt / sub;
      for (let k = 0; k < sub && ball.moving; k++) {
        const e = .5, gx = (K.hAt(ball.x + e, ball.z) - K.hAt(ball.x - e, ball.z)) / (2 * e), gz = (K.hAt(ball.x, ball.z + e) - K.hAt(ball.x, ball.z - e)) / (2 * e);
        ball.vx -= gx * 9.8 * .6 * h; ball.vz -= gz * 9.8 * .6 * h;
        const sp = Math.hypot(ball.vx, ball.vz), ns = Math.max(0, sp - DEC * h); if (sp > 0) { ball.vx *= ns / sp; ball.vz *= ns / sp; }
        let nx = ball.x + ball.vx * h, nz = ball.z + ball.vz * h;
        if (K.buildingAt && K.buildingAt(nx, nz)) { if (K.buildingAt(nx, ball.z)) ball.vx = -ball.vx * .6; if (K.buildingAt(ball.x, nz)) ball.vz = -ball.vz * .6; if (!K.buildingAt(nx, ball.z) && !K.buildingAt(ball.x, nz)) { ball.vx = -ball.vx * .6; ball.vz = -ball.vz * .6; } K.audio?.blip?.(200, .02); nx = ball.x; nz = ball.z; }
        ball.x = nx; ball.z = nz;
        const [cx, cz] = course[hole], d = Math.hypot(ball.x - cx, ball.z - cz);
        if (d < .3 && ns < 4.5) { ball.moving = false; ball.x = cx; ball.z = cz; mesh.position.set(cx, K.hAt(cx, cz) - .05, cz); sink(); if (!on) return; ball.lx = ball.x; ball.lz = ball.z; break; }
        if (K.waterAt && K.waterAt(ball.x, ball.z) != null) { ball.moving = false; ball.x = ball.lx; ball.z = ball.lz; strokes[hole]++; K.toast(L("💦 물에 빠졌다. 1타 더하고 제자리", "💦 In the water. +1 stroke, back to the last spot")); upd(); break; }
        if (ns < .08 && Math.hypot(gx, gz) < .12) { ball.moving = false; ball.vx = ball.vz = 0; }
        if (Math.hypot(ball.x - cx, ball.z - cz) > 140) { ball.moving = false; ball.x = ball.lx; ball.z = ball.lz; strokes[hole]++; upd(); }
      }
      if (!ball.moving && on) { const P = K.player.pos; P.x = ball.x - Math.cos(yaw) * .8; P.z = ball.z - Math.sin(yaw) * .8; aimAt(); }
    }
    const y = K.hAt(ball.x, ball.z) + .11; if (on) mesh.position.set(ball.x, y, ball.z);
    const a = aimLine.geometry.attributes.position; a.setXYZ(0, ball.x, y, ball.z); a.setXYZ(1, ball.x + Math.cos(yaw) * 3, K.hAt(ball.x + Math.cos(yaw) * 3, ball.z + Math.sin(yaw) * 3) + .11, ball.z + Math.sin(yaw) * 3); a.needsUpdate = true; aimLine.visible = !ball.moving;
    const m = ui.querySelector(".gf-m");
    if (charging) { ph += dt * 3.2; m.firstChild.style.width = ((Math.sin(ph) + 1) / 2 * 100) + "%"; }
    if ((tick += dt) > .2) { tick = 0; const [cx, cz] = course[hole] || [0, 0], d = Math.hypot(cx - ball.x, cz - ball.z); m.lastChild.style.left = Math.min(98, d / DMAX * 100) + "%"; if (!charging) m.firstChild.style.width = "0"; }
  });
  K.golf = { start, stop, aim, press, hit, get course() { return course; }, get ball() { return ball; }, get hole() { return hole; }, get strokes() { return strokes; }, get on() { return on; }, get state() { return st; } };
})();
