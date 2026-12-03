/* campus-snowball.js: 눈이 쌓이면(KRPG.weather.snow > .5) B 키나 ❄️ 단추로 눈뭉치를 던진다. 걷는 사람에게 맞히면 하얗게 부서지고,
   맞은 사람은 웃으며 가끔 되던진다(맞으면 화면이 잠깐 하얘진다). 맞힐 때마다 XP 1(하루 20까지).
   공 여덟 개짜리 InstancedMesh 하나와 부서지는 눈 점 60개짜리 Points 하나(그리기 호출 2번). 차 안, 건물 안에서는 못 던진다.
   끄기: ?snowball=off. API: KRPG.snowball {throw(), hits, thrown, backs} */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => window.I18N ? I18N.L(a, b) : a;
  if (new URLSearchParams(location.search).get("snowball") === "off") return;
  K.onBuilt(function () {
    const T = K.T, NB = 8, NP = 60;
    const balls = new T.InstancedMesh(new T.SphereGeometry(.09, 8, 6), new T.MeshLambertMaterial({ color: "#f5f8fc" }), NB);
    balls.count = NB; balls.frustumCulled = false; balls.name = "snowballs"; K.scene.add(balls);
    const M = new T.Matrix4(), HIDE = new T.Matrix4().makeTranslation(0, -1e4, 0);
    for (let i = 0; i < NB; i++) balls.setMatrixAt(i, HIDE);
    const ppos = new Float32Array(NP * 3), pgeo = new T.BufferGeometry(); pgeo.setAttribute("position", new T.BufferAttribute(ppos, 3));
    const puffs = new T.Points(pgeo, new T.PointsMaterial({ color: "#ffffff", size: .07, transparent: true, opacity: .9, depthWrite: false }));
    puffs.frustumCulled = false; puffs.visible = false; puffs.name = "snowball-puffs"; K.scene.add(puffs);
    const flying = [], bits = []; for (let i = 0; i < NP; i++) bits.push({ t: 9, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 });
    let bslot = 0, pslot = 0, flash = null;
    const state = K.snowball = { hits: 0, thrown: 0, backs: 0, throw: () => throwMine() };
    const DAYKEY = (window.SCHOOL?.id || "campus") + ".snowball.v1";
    let day = { d: "", xp: 0 }; try { day = JSON.parse(localStorage.getItem(DAYKEY)) || day; } catch (e) {}
    const today = () => new Date().toISOString().slice(0, 10);
    const snowy = () => (K.weather?.snow || 0) > .5 && !K.inside && !K.vehicles?.active;
    function launch(x, y, z, vx, vy, vz, mine, target) {
      const i = bslot; bslot = (bslot + 1) % NB;
      for (let k = flying.length - 1; k >= 0; k--) if (flying[k].i === i) flying.splice(k, 1);
      flying.push({ i, x, y, z, vx, vy, vz, mine, target, t: 0 });
    }
    function burst(x, y, z) {
      for (let k = 0; k < 12; k++) { const b = bits[pslot]; pslot = (pslot + 1) % NP; b.t = 0; b.x = x; b.y = y; b.z = z; const a = Math.random() * 6.283, s = .6 + Math.random() * 1.6; b.vx = Math.cos(a) * s; b.vz = Math.sin(a) * s; b.vy = 1 + Math.random() * 2; }
      K.audio?.blip?.(220, .08, "triangle", .05, 120);
    }
    function throwMine() {
      const P = K.player; if (!P || !snowy() || !P.mesh?.visible) return false;
      const yaw = P.yaw || 0, fx = Math.sin(yaw), fz = Math.cos(yaw);
      launch(P.pos.x + fx * .4, P.pos.y + 1.5, P.pos.z + fz * .4, fx * 15, 2, fz * 15, true, null);
      state.thrown++; return true;
    }
    const LINES = [["앗 차가워! 너 딱 기다려.", "Cold! Just you wait."], ["하하, 정통으로 맞았네.", "Ha, right on target."], ["눈 오는 날엔 역시 눈싸움이지.", "Snow day means snowball fight."], ["좋아, 한 판 하자!", "Alright, you're on!"]];
    addEventListener("keydown", e => {
      if (e.code !== "KeyB" || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target.matches?.("input, textarea, select, [contenteditable=true]") || document.querySelector("dialog[open]")) return;
      if (throwMine()) e.preventDefault();
    });
    const btn = K.addButton ? K.addButton("snowball", "❄️", L("눈뭉치 (B)", "Snowball (B)"), throwMine) : null;
    let shown = null;
    const showBtn = v => { if (v === shown) return; shown = v; for (const id of ["b-snowball", "hx-snowball"]) { const el = document.getElementById(id); if (el) el.hidden = !v; } };
    K.onFrame(function (dt) {
      showBtn(snowy());
      const P = K.player?.pos, peds = K.combat?.pedestrians || [];
      for (let k = flying.length - 1; k >= 0; k--) {
        const f = flying[k]; f.t += dt; f.vy -= 9.8 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt;
        const g = K.hAt ? K.hAt(f.x, f.z) : 0; let done = f.y < g || f.t > 3;
        if (!done && f.mine) for (const q of peds) {
          if (!q.position || q.driver || q.prone > 0) continue;
          const dx = q.position.x - f.x, dz = q.position.z - f.z, dy = f.y - q.position.y;
          if (dx * dx + dz * dz < .3 && dy > 0 && dy < 1.9 * (q.stature || 1)) {
            done = true; state.hits++;
            if (day.d !== today()) day = { d: today(), xp: 0 };
            if (day.xp < 20) { day.xp++; try { localStorage.setItem(DAYKEY, JSON.stringify(day)); } catch (e) {} K.rpg?.addXP?.(1, L("눈싸움", "Snowball fight")); }
            const l = LINES[(Math.random() * LINES.length) | 0]; K.toast?.(L(l[0], l[1]));
            K.emit?.("snowballHit", { ped: q });
            // 둘에 하나는 되던진다
            if (Math.random() < .5 && P) setTimeout(() => {
              if (!snowy() || !q.position) return; const px = K.player.pos.x, pz = K.player.pos.z, ddx = px - q.position.x, ddz = pz - q.position.z, d = Math.hypot(ddx, ddz); if (d > 30 || d < 1) return;
              const tt = d / 13; launch(q.position.x, q.position.y + 1.5, q.position.z, ddx / tt, (K.player.pos.y + 1.2 - q.position.y - 1.5) / tt + 4.9 * tt, ddz / tt, false, true); state.backs++;
            }, 700 + Math.random() * 600);
            break;
          }
        }
        if (!done && !f.mine && P) {
          const dx = P.x - f.x, dz = P.z - f.z, dy = f.y - P.y;
          if (dx * dx + dz * dz < .35 && dy > 0 && dy < 2) { done = true; flash = flash || mkFlash(); flash.style.opacity = ".55"; setTimeout(() => flash && (flash.style.opacity = "0"), 160); K.toast?.(L("퍽! 눈 맞았다.", "Splat! You got hit.")); }
        }
        if (done) { burst(f.x, Math.max(f.y, g + .05), f.z); balls.setMatrixAt(f.i, HIDE); flying.splice(k, 1); }
        else balls.setMatrixAt(f.i, M.makeTranslation(f.x, f.y, f.z));
      }
      balls.instanceMatrix.needsUpdate = true;
      let live = 0;
      for (let i = 0; i < NP; i++) {
        const b = bits[i];
        if (b.t < .7) { b.t += dt; b.vy -= 9.8 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; ppos[i * 3] = b.x; ppos[i * 3 + 1] = b.y; ppos[i * 3 + 2] = b.z; live++; }
        else ppos[i * 3 + 1] = -1e4;
      }
      puffs.visible = live > 0; if (live) pgeo.attributes.position.needsUpdate = true;
    });
    function mkFlash() { const d = document.createElement("div"); d.style.cssText = "position:fixed;inset:0;background:#fff;opacity:0;pointer-events:none;transition:opacity .35s;z-index:40"; document.body.append(d); return d; }
  });
})();
