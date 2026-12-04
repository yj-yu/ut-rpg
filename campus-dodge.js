/* campus-dodge.js: 운동장 피구. 30초 동안 내 둘레 18m 원 밖에서 공이 날아온다. 옆으로 비키거나 점프(스페이스)로 피한다. 세 번 맞으면 끝.
   피한 공 수가 점수, 가끔 오는 금빛 공은 2점. 원 밖으로 나가면 공이 멈추고 시간도 멈춘다(돌아오면 이어서). 차 안이면 시작하지 않는다.
   공은 InstancedMesh 하나(최대 10개), 바닥 원은 Line 하나. 하루 첫 판 XP(최대 70), 25점이면 하루 코인 1.
   저장 "<학교id>.dodge" {best, day, coin} . API: K.dodge {start(), stop(), list, score, lives, on, state} . 이벤트 K.emit("dodge", {score}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".dodge", MAX = 10, TIME = 30, R = 18;
  let st = { best: 0, day: "", coin: "" }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let mesh = null, ring = null, chip = null, list = [], on = false, left = 0, score = 0, lives = 3, spawnT = 0, cx = 0, cz = 0, inv = 0, tick = 0, el = 0;
  function spawn() {
    const P = K.player.pos, a = Math.random() * Math.PI * 2, x = cx + Math.cos(a) * R, z = cz + Math.sin(a) * R, gold = Math.random() < .15;
    const tx = P.x + (Math.random() - .5) * 2, tz = P.z + (Math.random() - .5) * 2, sp = 9 + Math.min(8, el * .25) + (gold ? 3 : 0);
    const dx = tx - x, dz = tz - z, d = Math.hypot(dx, dz) || 1, hi = Math.random() < .35;
    list.push({ x, z, y: K.hAt(x, z) + (hi ? .55 : .35), vx: dx / d * sp, vz: dz / d * sp, gold, low: !hi, t: 0, hit: false });
  }
  function start() {
    if (on) return false; if (K.vehicles && K.vehicles.active) { K.toast(L("🏐 차에서 내려서 하자.", "🏐 Get out of the car first.")); return false; }
    const P = K.player.pos; cx = P.x; cz = P.z; on = true; left = TIME; score = 0; lives = 3; list = []; spawnT = 1; inv = 0; el = 0;
    const T = K.T, pts = []; for (let i = 0; i <= 64; i++) { const a = i / 64 * Math.PI * 2, x = cx + Math.cos(a) * R, z = cz + Math.sin(a) * R; pts.push(new T.Vector3(x, K.hAt(x, z) + .08, z)); }
    ring.geometry.dispose(); ring.geometry = new T.BufferGeometry().setFromPoints(pts); ring.visible = true; mesh.visible = true; chip.hidden = false; upd();
    K.toast(L("🏐 공을 피하자! 낮은 공은 점프, 높은 공은 옆으로", "🏐 Dodge the balls! Jump the low ones, sidestep the high ones"));
    return true;
  }
  function stop() {
    if (!on) return; on = false; chip.hidden = true; mesh.visible = false; ring.visible = false; list = [];
    const today = new Date().toDateString(); let msg = L(`🏐 끝! ${score}점`, `🏐 Game over! ${score} points`);
    if (score > st.best) { st.best = score; if (score) msg += L(" (최고)", " (best)"); }
    if (st.day !== today && score > 0) { st.day = today; const xp = Math.min(70, 10 + score * 2); K.rpg.addXP(xp, L("운동장 피구", "Field dodgeball")); msg += ` +${xp} XP`; }
    if (score >= 25 && st.coin !== today && K.gacha) { st.coin = today; K.gacha.give(1); msg += L(", 코인 1", ", 1 coin"); }
    save(); K.toast(msg, score >= 25); K.emit("dodge", { score });
  }
  function upd() { chip.textContent = `🏐 ${score}  ${"❤️".repeat(lives)}${"🤍".repeat(3 - lives)}  ⏱ ${Math.max(0, Math.ceil(left))}`; }
  K.onBuilt(() => {
    const T = K.T;
    mesh = new T.InstancedMesh(new T.SphereGeometry(.32, 14, 10), new T.MeshLambertMaterial({ color: "#ffffff" }), MAX);
    mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(MAX * 3), 3); mesh.count = 0; mesh.frustumCulled = false; mesh.visible = false; mesh.name = "dodge"; K.scene.add(mesh);
    ring = new T.Line(new T.BufferGeometry(), new T.LineBasicMaterial({ color: "#ffd447", transparent: true, opacity: .8 })); ring.visible = false; ring.frustumCulled = false; K.scene.add(ring);
    chip = document.createElement("div"); chip.id = "dodge-chip"; chip.hidden = true; document.body.append(chip);
    const css = document.createElement("style"); css.textContent = "#dodge-chip{position:fixed;left:50%;top:64px;transform:translateX(-50%);z-index:8;padding:7px 14px;border-radius:999px;background:rgba(18,26,38,.85);color:#ffe7b0;font:600 15px/1.2 ui-monospace,Menlo,monospace;pointer-events:none;white-space:pre}body.mb-port #dodge-chip{top:calc(var(--gk-map-bottom,270px) + 32px)}";
    document.head.append(css);
    if (K.fun) K.fun.add({ id: "dodge", icon: "🏐", t: ["운동장 피구", "Field dodgeball"], d: ["30초 동안 날아오는 공 피하기, 낮은 공은 점프", "Dodge balls for 30 seconds, jump the low ones"], cat: "out", fn: start, badge: () => st.day === new Date().toDateString() ? (st.best ? L(`최고 ${st.best}`, `Best ${st.best}`) : "") : L("오늘 XP", "XP today") });
  });
  K.onFrame(dt => {
    if (!on) return; dt = Math.min(dt, .05);
    if (K.vehicles && K.vehicles.active) return stop();
    const P = K.player.pos, out = Math.hypot(P.x - cx, P.z - cz) > R; if (out) { if ((tick += dt) > .25) { tick = 0; chip.textContent = L("🏐 원 안으로 돌아오자", "🏐 Back inside the ring"); } return; }
    left -= dt; el += dt; inv = Math.max(0, inv - dt); if (left <= 0) return stop();
    if ((spawnT -= dt) <= 0 && list.length < MAX) { spawn(); spawnT = Math.max(.35, 1.1 - el * .025); }
    const gy = K.hAt(P.x, P.z), feet = (P.y != null ? P.y : gy) - gy, mm = new K.T.Matrix4(), C = new K.T.Color(), gold = new K.T.Color("#ffd447"), red = new K.T.Color("#e2553f");
    for (let i = list.length - 1; i >= 0; i--) {
      const b = list[i]; b.t += dt; b.x += b.vx * dt; b.z += b.vz * dt; b.y = K.hAt(b.x, b.z) + (b.low ? .35 : 1.45);
      const dx = b.x - P.x, dz = b.z - P.z;
      if (!b.hit && dx * dx + dz * dz < .55 * .55) {
        b.hit = true; const dodged = b.low ? feet > .45 : false;
        if (!dodged && inv <= 0) { lives--; inv = .8; K.audio?.blip?.(150, .15); list.splice(i, 1); if (lives <= 0) { upd(); return stop(); } upd(); continue; }
      }
      if (Math.hypot(b.x - cx, b.z - cz) > R + 1 && b.t > .5) { if (!b.hit || b.low) { score += b.gold ? 2 : 1; K.audio?.blip?.(b.gold ? 1100 : 760, .02); } list.splice(i, 1); continue; }
    }
    list.forEach((b, i) => { mm.makeRotationY(b.t * 6).setPosition(b.x, b.y, b.z); mesh.setMatrixAt(i, mm); mesh.setColorAt(i, b.gold ? gold : C.copy(red)); });
    mesh.count = list.length; mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    if ((tick += dt) > .25) { tick = 0; upd(); }
  });
  K.dodge = { start, stop, get list() { return list; }, get score() { return score; }, get lives() { return lives; }, get on() { return on; }, get state() { return st; } };
})();
