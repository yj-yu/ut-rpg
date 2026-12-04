/* campus-frisbee.js: 잔디 원반 던지기. 내 자리 둘레 8~28m 빈 땅에 과녁 고리 다섯 개가 놓인다. 아래 띠의 ◀ ▶로 겨냥하고 🥏를 한 번 누르면 힘 막대가 오르내리고 다시 누르면 던진다.
   원반은 포물선으로 날다 바람에 살짝 휘고, 내려앉은 자리가 가장 가까운 남은 과녁 한가운데(0.8m)면 3점, 고리 안(1.8m)이면 1점. 맞힌 과녁은 사라진다. 여덟 번 던지면 끝.
   원반이 건물에 닿으면 그 자리에 떨어진다. 하루 첫 판 XP(최대 60), 12점 이상이면 하루 코인 1. 그리기는 원반 하나, 과녁 고리 다섯 개(재질 공유), 쓰는 동안만 보인다. 띠 #disc-ui.
   키: Q, E 겨냥, U 또는 Enter 던지기. 저장 "<학교id>.frisbee" {best, day, coin} . API: K.frisbee {start(), stop(), aim(d), press(), throwAt(p), targets, on, state} . 이벤트 K.emit("frisbee", {score}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".frisbee", NT = 5, THROWS = 8, RMAX = 32;
  let st = { best: 0, day: "", coin: "" }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let on = false, targets = [], left = 0, score = 0, yaw = 0, charging = false, ph = 0, fly = null, wind = 0, disc = null, rings = [], aimLine = null, ui = null;
  const bad = (x, z) => (K.buildingAt && K.buildingAt(x, z)) || (K.waterAt && K.waterAt(x, z) != null);
  function start() {
    if (on) return false; if (K.vehicles && K.vehicles.active) { K.toast(L("🥏 차에서 내려서 하자.", "🥏 Get out of the car first.")); return false; }
    const P = K.player.pos; targets = [];
    for (let k = 0; k < 120 && targets.length < NT; k++) {
      const a = Math.random() * Math.PI * 2, r = 8 + Math.random() * 20, x = P.x + Math.cos(a) * r, z = P.z + Math.sin(a) * r;
      if (bad(x, z) || targets.some(t => Math.hypot(t.x - x, t.z - z) < 5)) continue;
      let clear = 0; for (let t = .1; t < 1; t += .1) if (!bad(P.x + (x - P.x) * t, P.z + (z - P.z) * t)) clear++; if (clear < 9) continue;
      targets.push({ x, z, hit: false });
    }
    if (targets.length < NT) { K.toast(L("🥏 여기는 좁다. 넓은 잔디로 가 보자", "🥏 Too cramped. Try a wider lawn")); return false; }
    on = true; left = THROWS; score = 0; fly = null; wind = (Math.random() - .5) * 2.4;
    targets.forEach((t, i) => { rings[i].position.set(t.x, K.hAt(t.x, t.z) + .05, t.z); rings[i].visible = true; });
    aimNear(); aimLine.visible = true; ui.hidden = false; upd();
    K.toast(L("🥏 ◀ ▶로 겨냥, 🥏 두 번(힘)으로 던지기. 과녁 한가운데 3점", "🥏 Aim with ◀ ▶, tap 🥏 twice to throw. Bullseye is 3 points")); return true;
  }
  function aimNear() { const P = K.player.pos, t = targets.filter(t => !t.hit).sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z))[0]; if (t) yaw = Math.atan2(t.z - P.z, t.x - P.x); }
  function aim(d) { if (on && !fly) yaw += d; }
  function press() { if (!on || fly || !left) return false; if (!charging) { charging = true; ph = -Math.PI / 2; return true; } charging = false; throwAt((Math.sin(ph) + 1) / 2); return true; }
  function throwAt(p) {
    if (!on || fly || !left) return null; const P = K.player.pos, d = Math.max(2, RMAX * p), T = .7 + d / 22, j = (Math.random() - .5) * .03;
    fly = { x0: P.x, z0: P.z, y0: K.hAt(P.x, P.z) + 1.2, dx: Math.cos(yaw + j), dz: Math.sin(yaw + j), d, T, t: 0 }; left--; K.audio?.blip?.(330, .03); upd(); return d;
  }
  function land(x, z) {
    let best = null, bd = 1e9; for (const t of targets) if (!t.hit) { const d = Math.hypot(t.x - x, t.z - z); if (d < bd) { bd = d; best = t; } }
    let pts = 0; if (best && bd < .8) pts = 3; else if (best && bd < 1.8) pts = 1;
    if (pts) { best.hit = true; rings[targets.indexOf(best)].visible = false; score += pts; K.audio?.tune?.(pts === 3 ? [[660, 0, .06], [990, 80, .12]] : [[660, 0, .08]]); K.toast(pts === 3 ? L("🎯 한가운데! +3", "🎯 Bullseye! +3") : L("🥏 고리 안! +1", "🥏 In the ring! +1"), pts === 3); }
    fly = null; upd(); if (!left || targets.every(t => t.hit)) return finish(); aimNear();
  }
  function finish() {
    const td = new Date().toDateString(); let msg = L(`🥏 원반 던지기 ${score}점`, `🥏 Frisbee: ${score} points`);
    if (score > st.best) { st.best = score; if (score) msg += L(" (최고)", " (best)"); }
    if (st.day !== td && score > 0) { st.day = td; const xp = Math.min(60, 15 + score * 3); K.rpg.addXP(xp, L("잔디 원반 던지기", "Lawn frisbee")); msg += ` +${xp} XP`; }
    if (score >= 12 && st.coin !== td && K.gacha) { st.coin = td; K.gacha.give(1); msg += L(", 코인 1", ", 1 coin"); }
    save(); K.toast(msg, score >= 12); K.emit("frisbee", { score }); stop(true);
  }
  function stop(done) { if (!on) return; on = false; charging = false; fly = null; disc.visible = aimLine.visible = false; rings.forEach(r => { r.visible = false; }); ui.hidden = true; if (!done) K.toast(L("🥏 원반 던지기 그만", "🥏 Frisbee stopped")); }
  function upd() { const s = ui.querySelector(".ds-s"); if (s) s.textContent = L(`${score}점  남은 원반 ${left}`, `${score} pts  ${left} left`); }
  K.onBuilt(() => {
    const T = K.T;
    disc = new T.Mesh(new T.CylinderGeometry(.14, .14, .03, 16), new T.MeshStandardMaterial({ color: "#ff7a2f", roughness: .5 })); disc.visible = false; K.scene.add(disc);
    const rm = new T.MeshBasicMaterial({ color: "#ffd447", side: T.DoubleSide }), rg = new T.RingGeometry(1.5, 1.8, 28), cg = new T.CircleGeometry(.8, 20), cm = new T.MeshBasicMaterial({ color: "#e2574c", side: T.DoubleSide });
    for (let i = 0; i < NT; i++) { const g = new T.Group(), a = new T.Mesh(rg, rm), b = new T.Mesh(cg, cm); a.rotation.x = b.rotation.x = -Math.PI / 2; b.position.y = .01; g.add(a, b); g.visible = false; K.scene.add(g); rings.push(g); }
    aimLine = new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(), new T.Vector3()]), new T.LineBasicMaterial({ color: "#ffd447" })); aimLine.visible = false; aimLine.frustumCulled = false; K.scene.add(aimLine);
    ui = document.createElement("div"); ui.id = "disc-ui"; ui.hidden = true;
    ui.innerHTML = `<button type="button" data-a="-1">◀</button><span class="ds-m"><i></i></span><button type="button" data-a="go">🥏</button><button type="button" data-a="1">▶</button><span class="ds-s"></span><button type="button" data-a="x" class="ds-x">✕</button>`;
    ui.querySelectorAll("button").forEach(b => { const a = b.dataset.a; let rep = 0; b.onpointerdown = e => { e.preventDefault(); if (a === "go") press(); else if (a === "x") stop(); else { aim(+a * .05); rep = setInterval(() => aim(+a * .03), 70); } }; b.onpointerup = b.onpointerleave = () => clearInterval(rep); });
    document.body.append(ui);
    const css = document.createElement("style"); css.textContent = "#disc-ui{position:fixed;left:50%;transform:translateX(-50%);bottom:96px;z-index:8;display:flex;align-items:center;gap:6px;padding:6px 10px;border-radius:999px;background:rgba(18,26,36,.85);color:#fff;font-size:13px}#disc-ui[hidden]{display:none}#disc-ui button{min-width:40px;min-height:40px;border:0;border-radius:50%;background:rgba(255,255,255,.14);color:#fff;font-size:18px;padding:0}#disc-ui .ds-x{min-width:30px;min-height:30px;font-size:13px;background:transparent}.ds-m{position:relative;width:80px;height:10px;border-radius:99px;background:rgba(255,255,255,.15);overflow:hidden}.ds-m i{position:absolute;left:0;top:0;bottom:0;width:0;background:#ff7a2f}body.mb-port #disc-ui{bottom:calc(228px + env(safe-area-inset-bottom,0px))}body.mb-land #disc-ui{bottom:calc(60px + env(safe-area-inset-bottom,0px))}";
    document.head.append(css);
    if (K.fun) K.fun.add({ id: "frisbee", icon: "🥏", t: ["잔디 원반 던지기", "Lawn frisbee"], d: ["과녁 고리 다섯 개에 원반 여덟 번", "Eight throws at five target rings"], cat: "out", fn: start, badge: () => st.day === new Date().toDateString() ? (st.best ? L(`최고 ${st.best}`, `Best ${st.best}`) : "") : L("오늘 XP", "XP today") });
  });
  addEventListener("keydown", e => {
    if (!on || e.repeat) return; const t = e.target; if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA")) return;
    if (e.code === "KeyU" || e.code === "Enter") { e.preventDefault(); e.stopImmediatePropagation(); press(); }
    else if (e.code === "KeyQ") { e.stopImmediatePropagation(); aim(-.05); } else if (e.code === "KeyE") { e.stopImmediatePropagation(); aim(.05); }
  }, true);
  K.onFrame(dt => {
    if (!on) return; dt = Math.min(dt, .05); if (K.vehicles && K.vehicles.active) return stop();
    const P = K.player.pos;
    if (fly) {
      fly.t += dt; const u = Math.min(1, fly.t / fly.T), s = fly.d * u, side = wind * u * u * fly.d / RMAX * 1.5;
      let x = fly.x0 + fly.dx * s - fly.dz * side, z = fly.z0 + fly.dz * s + fly.dx * side;
      const gy = K.hAt(x, z), y = fly.y0 + (gy - fly.y0) * u + Math.sin(u * Math.PI) * (1 + fly.d * .08);
      disc.visible = true; disc.position.set(x, y, z); disc.rotation.y += dt * 18;
      if (K.buildingAt && K.buildingAt(x, z) && y < 12) { x = fly.lx || fly.x0; z = fly.lz || fly.z0; K.audio?.blip?.(180, .03); disc.position.set(x, K.hAt(x, z) + .03, z); return land(x, z); }
      fly.lx = x; fly.lz = z; if (u >= 1) { disc.position.y = gy + .03; return land(x, z); }
    } else if (!charging) disc.visible = false;
    const y = K.hAt(P.x, P.z) + .3, ex = P.x + Math.cos(yaw) * 4, ez = P.z + Math.sin(yaw) * 4, a = aimLine.geometry.attributes.position;
    a.setXYZ(0, P.x, y, P.z); a.setXYZ(1, ex, K.hAt(ex, ez) + .3, ez); a.needsUpdate = true; aimLine.visible = !fly;
    const m = ui.querySelector(".ds-m i"); if (charging) { ph += dt * 3; m.style.width = ((Math.sin(ph) + 1) / 2 * 100) + "%"; } else if (!fly) m.style.width = "0";
  });
  K.frisbee = { start, stop, aim, press, throwAt, get targets() { return targets; }, get on() { return on; }, get left() { return left; }, get score() { return score; }, get state() { return st; } };
})();
