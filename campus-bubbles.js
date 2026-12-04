/* campus-bubbles.js: 비눗방울 터뜨리기. 30초 동안 내 둘레에 비눗방울이 바람(KRPG.wind)을 타고 떠다닌다. 몸으로 부딪혀 터뜨리고,
   높이 뜬 금빛 방울은 점프(스페이스)해야 닿는다. 터뜨린 수가 점수(금빛은 3점), 하루 첫 판 XP(최대 70), 최고 기록.
   방울은 InstancedMesh 하나(최대 24개, 반투명, 그리기 호출 1번). 차 안이면 시작하지 않는다.
   저장 "<학교id>.bubbles" {best, day} . API: K.bubbles {start(), stop(), list, score, on, state} . 이벤트 K.emit("bubbles", {score}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".bubbles", MAX = 24, TIME = 30;
  let st = { best: 0, day: "" }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let mesh = null, list = [], on = false, left = 0, score = 0, spawnT = 0, chip = null, tick = 0;
  const M = () => new K.T.Matrix4();
  function spawn() {
    const P = K.player.pos, a = Math.random() * Math.PI * 2, r = 2 + Math.random() * 6, gold = Math.random() < .22;
    const x = P.x + Math.sin(a) * r, z = P.z + Math.cos(a) * r;
    list.push({ x, z, y: K.hAt(x, z) + (gold ? 2.3 + Math.random() * .4 : .7 + Math.random() * .8), r: gold ? .22 : .18 + Math.random() * .12, gold, t: 0, life: 7 + Math.random() * 4, ph: Math.random() * 6 });
  }
  function start() {
    if (on) return false; if (K.vehicles && K.vehicles.active) { K.toast(L("🫧 차에서 내려서 하자.", "🫧 Get out of the car first.")); return false; }
    on = true; left = TIME; score = 0; list = []; for (let i = 0; i < 8; i++) spawn(); chip.hidden = false; mesh.visible = true; upd();
    K.toast(L("🫧 비눗방울을 몸으로 터뜨리자! 금빛은 점프해야 닿는다", "🫧 Pop the bubbles by running into them! Jump for the golden ones"));
    return true;
  }
  function stop() {
    if (!on) return; on = false; chip.hidden = true; mesh.visible = false; list = [];
    const today = new Date().toDateString(); let msg = L(`🫧 끝! ${score}점`, `🫧 Time! ${score} points`);
    if (score > st.best) { st.best = score; if (score) msg += L(" (최고)", " (best)"); }
    if (st.day !== today && score > 0) { st.day = today; const xp = Math.min(70, 10 + score * 3); K.rpg.addXP(xp, L("비눗방울", "Bubbles")); msg += ` +${xp} XP`; }
    save(); K.toast(msg, score >= 20); K.emit("bubbles", { score });
  }
  function upd() { chip.textContent = `🫧 ${score}  ⏱ ${Math.max(0, Math.ceil(left))}`; }
  K.onBuilt(() => {
    const T = K.T;
    mesh = new T.InstancedMesh(new T.SphereGeometry(1, 14, 10), new T.MeshPhongMaterial({ color: "#ffffff", specular: "#ffffff", shininess: 120, emissive: "#1c2a3a", transparent: true, opacity: .5, depthWrite: false }), MAX);
    mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(MAX * 3), 3); mesh.count = 0; mesh.frustumCulled = false; mesh.visible = false; mesh.name = "bubbles"; K.scene.add(mesh);
    chip = document.createElement("div"); chip.id = "bubbles-chip"; chip.hidden = true; document.body.append(chip);
    const css = document.createElement("style"); css.textContent = "#bubbles-chip{position:fixed;left:50%;top:64px;transform:translateX(-50%);z-index:8;padding:7px 14px;border-radius:999px;background:rgba(18,26,38,.85);color:#bfe8ff;font:600 15px/1.2 ui-monospace,Menlo,monospace;pointer-events:none;white-space:pre}#bubbles-chip[hidden]{display:none}";
    document.head.append(css);
    if (K.fun) K.fun.add({ id: "bubbles", icon: "🫧", t: ["비눗방울", "Bubbles"], d: ["30초 동안 몸으로 터뜨리기, 금빛은 점프", "Pop them for 30 seconds, jump for gold ones"], cat: "out", fn: start, badge: () => st.best ? L(`최고 ${st.best}`, `Best ${st.best}`) : "" });
  });
  K.onFrame(dt => {
    if (!on) return; dt = Math.min(dt, .05); left -= dt;
    if (left <= 0 || (K.vehicles && K.vehicles.active)) return stop();
    const W = K.wind || { strength: .1, dx: .87, dz: .49 }, ws = .25 + (W.strength || .1) * 1.2, P = K.player.pos;
    const py = P.y != null ? P.y : K.hAt(P.x, P.z);
    if ((spawnT -= dt) <= 0 && list.length < MAX) { spawn(); spawnT = .35 + Math.random() * .4; }
    const mm = M(), C = new K.T.Color(), gold = new K.T.Color("#ffd447"), pale = new K.T.Color("#9fe3ff");
    for (let i = list.length - 1; i >= 0; i--) {
      const b = list[i]; b.t += dt; b.ph += dt;
      b.x += W.dx * ws * dt + Math.sin(b.ph * 1.3) * .15 * dt; b.z += W.dz * ws * dt + Math.cos(b.ph * 1.1) * .15 * dt; b.y += Math.sin(b.ph * 2) * .12 * dt + .03 * dt;
      const dx = b.x - P.x, dz = b.z - P.z, dy = b.y - (py + 1.0);
      if (dx * dx + dz * dz < (b.r + .45) ** 2 && Math.abs(dy) < (b.gold ? .55 : .95)) { score += b.gold ? 3 : 1; list.splice(i, 1); K.audio?.blip?.(b.gold ? 1320 : 980, .03); upd(); continue; }
      if (b.t > b.life) list.splice(i, 1);
    }
    list.forEach((b, i) => { const s = b.r * Math.min(1, b.t * 3) * (b.t > b.life - .4 ? Math.max(.05, (b.life - b.t) / .4) : 1); mm.makeScale(s, s, s).setPosition(b.x, b.y, b.z); mesh.setMatrixAt(i, mm); mesh.setColorAt(i, b.gold ? gold : C.copy(pale).offsetHSL(((i * .17) % 1) * .5, .2, .05)); });
    mesh.count = list.length; mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    if ((tick += dt) > .25) { tick = 0; upd(); }
  });
  K.bubbles = { start, stop, get list() { return list; }, get score() { return score; }, get on() { return on; }, get state() { return st; } };
})();
