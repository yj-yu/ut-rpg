/* campus-skipstone.js: 연못가에서 물수제비 뜨기. 물가(앞쪽 3m가 연못)에 서면 🪨 단추가 뜨고 K 키나 단추로 돌을 던진다.
   돌은 바라보는 쪽으로 날아가 물에 닿을 때마다 튀고(속도 7할쯤 남김) 물결 고리가 퍼진다. 느려지거나 물가에 닿으면 멈춘다.
   연못이 얼었으면(KRPG.nature.ice) 튀지 않고 얼음 위를 미끄러진다. 가장 많이 튄 수는 저장, 다섯 번이면 업적.
   돌 하나, 물결 고리 여덟 개를 돌려 쓰고 던질 때만 움직인다. 끄기: ?skipstone=off. API: KRPG.skipstone {best, last, throw()} */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), QS = new URLSearchParams(location.search);
  if (QS.get("skipstone") === "off") return;
  const KEY = (window.SCHOOL?.id || "campus") + ".skipstone";
  let best = 0; try { best = +localStorage.getItem(KEY) || 0; } catch (e) {}
  const api = K.skipstone = { get best() { return best; }, last: 0, throw: () => false };
  K.onBuilt(function () {
    if (K.achieve?.list && !K.achieve.list.some(a => a.id === "skip5")) K.achieve.list.push({ id: "skip5", icon: "🪨", t: ["물수제비 고수", "Stone skipper"], d: ["물수제비 다섯 번 튀기기", "Skip a stone five times"], xp: 120, goal: 5, val: () => best });
    const T = K.T || window.THREE, N = K.nature; if (!T || !N?.inPond) return;
    const stone = new T.Mesh(new T.SphereGeometry(.09, 8, 6), new T.MeshStandardMaterial({ color: 0x6d6a66, roughness: .85 }));
    stone.scale.set(1, .35, .8); stone.visible = false; stone.name = "skipstone"; K.scene.add(stone);
    const ringGeo = new T.RingGeometry(.8, 1, 24); ringGeo.rotateX(-Math.PI / 2);
    const rings = Array.from({ length: 8 }, () => { const m = new T.Mesh(ringGeo, new T.MeshBasicMaterial({ color: 0xdfeefa, transparent: true, opacity: 0, depthWrite: false })); m.visible = false; m.userData.t = 9; K.scene.add(m); return m; });
    let ri = 0, fly = null;
    const facing = () => { const y = K.player.cam.yaw; return [Math.sin(y), Math.cos(y)]; };
    const water = (x, z) => N.inPond(x, z);
        function canThrow() {
      const P = K.player?.pos; if (!P || K.inside || K.vehicles?.active || fly) return false;
      if (water(P.x, P.z) != null) return false;
      const [fx, fz] = facing(); return water(P.x + fx * 3, P.z + fz * 3) != null || water(P.x + fx * 5, P.z + fz * 5) != null;
    }
    function ring(x, y, z, big) { K.emit?.("splash", { x, z }); const m = rings[ri++ % rings.length]; m.position.set(x, y + .02, z); m.userData.t = 0; m.userData.s = big ? 1.6 : 1; m.visible = true; }
    function go() {
      if (!canThrow()) return false;
      const P = K.player.pos, [fx, fz] = facing(), sp = 11 + Math.random() * 3;
      fly = { x: P.x + fx * .6, y: (K.hAt ? K.hAt(P.x, P.z) : P.y) + 1.3, z: P.z + fz * .6, vx: fx * sp, vz: fz * sp, vy: 1.5, n: 0, pond: null, ice: (N.ice || 0) > .6, sink: 0 };
      stone.position.set(fly.x, fly.y, fly.z); stone.visible = true; K.audio?.blip?.(520, .08, "triangle", .03, -200);
      return true;
    }
    api.throw = go;
    K.fun?.add?.({ id: "skipstone", icon: "🪨", cat: "out", t: ["물수제비", "Stone skipping"], d: ["연못가에서 돌 튕기기", "Skip a stone across a pond"],
      fn: () => { if (!go()) K.toast?.(L("🪨 연못가에 바짝 서서 물 쪽을 보고 던져요", "🪨 Stand right at the pond's edge and face the water")); } });
    (K.helpLines = K.helpLines || []).push(L("🪨 연못가에서 물 쪽을 보고 K 키로 물수제비", "🪨 Face the water at a pond's edge and press K to skip a stone"));
    function end(msg) {
      const n = fly.n; api.last = n; fly = null; stone.visible = false;
      if (n > best) { best = n; try { localStorage.setItem(KEY, String(n)); } catch (e) {} }
      K.toast?.(msg || (n ? L(`🪨 물수제비 ${n}번!${n >= best && n > 1 ? " 내 최고 기록" : ""}`, `🪨 Skipped ${n} time${n > 1 ? "s" : ""}!${n >= best && n > 1 ? " Personal best" : ""}`) : L("🪨 퐁당. 돌이 바로 가라앉았어요. 더 낮게 던져 봐요", "🪨 Plop. Straight to the bottom. Try a flatter throw")));
      K.achieve?.check?.(); K.emit?.("skipstone", { n });
    }
    const btn = document.createElement("button"); btn.type = "button"; btn.id = "skipstone-btn"; btn.hidden = true; btn.textContent = "🪨";
    btn.title = L("물수제비 뜨기 (K)", "Skip a stone (K)"); btn.setAttribute("aria-label", btn.title); btn.onclick = () => { btn.blur(); go(); };
    (document.getElementById("hud") || document.body).append(btn);
    const css = document.createElement("style"); css.textContent = "#skipstone-btn{position:fixed;right:16px;bottom:300px;z-index:8;width:54px;height:54px;border:0;border-radius:50%;background:rgba(230,240,248,.92);font-size:26px;box-shadow:0 4px 14px rgba(0,0,0,.3)}#skipstone-btn[hidden]{display:none}"; document.head.append(css);
    addEventListener("keydown", e => { if (e.code !== "KeyK" || e.repeat || /INPUT|TEXTAREA/.test(document.activeElement?.tagName || "")) return; go(); });
    let tick = 0;
    K.onFrame(function (dt) {
      if ((tick += dt) > .4) { tick = 0; const s = canThrow(); api.btn = s; if (btn.hidden === s) btn.hidden = !s; }
      for (const m of rings) if (m.visible) { const t = (m.userData.t += dt); const k = t / 1.4; if (k >= 1) { m.visible = false; continue; } const s = (.2 + k * 1.6) * m.userData.s; m.scale.set(s, 1, s); m.material.opacity = .55 * (1 - k); }
      if (!fly) return; dt = Math.min(dt, .05);
      const f = fly;
      if (f.sink > 0) { f.sink -= dt; f.y -= dt * .6; stone.position.y = f.y; if (f.sink <= 0) end(); return; }
      f.x += f.vx * dt; f.z += f.vz * dt; f.vy -= 9.8 * dt; f.y += f.vy * dt;
      stone.position.set(f.x, f.y, f.z); stone.rotation.y += dt * 25;
      const pi = water(f.x, f.z), base = pi != null ? pi : (K.hAt ? K.hAt(f.x, f.z) : 0); // inPond는 물 높이를 돌려준다
      if (pi == null && f.pond != null) { // 물가에 닿음
        f.y = Math.max(f.y, base); stone.position.y = f.y; return end(f.n ? L(`🪨 물수제비 ${f.n}번 튀고 건너편 물가에 닿았어요!`, `🪨 ${f.n} skips, all the way to the far bank!`) : null);
      }
      if (f.y > base) return;
      if (pi == null) { stone.visible = false; fly = null; return; } // 땅에 떨어짐
      f.pond = 1; f.y = base;
      const sp = Math.hypot(f.vx, f.vz);
      if (f.ice) { // 얼음 위: 미끄러짐
        f.vy = 0; const k = Math.max(0, 1 - dt * .6); f.vx *= k; f.vz *= k; if (f.n === 0) { f.n = 0; f.slide = 1; }
        if (sp < .8) { fly = null; api.last = 0; K.toast?.(L("🧊 연못이 얼어서 돌이 얼음 위를 또르르 미끄러졌어요", "🧊 The pond is frozen. The stone just skitters across the ice")); setTimeout(() => { stone.visible = false; }, 2500); }
        return;
      }
      if (sp < 4.5 || Math.random() < .06) { ring(f.x, base, f.z, true); f.sink = .6; K.audio?.blip?.(160, .15, "sine", .04, -60); return; }
      f.n++; ring(f.x, base, f.z, false); K.audio?.blip?.(700 + f.n * 40, .05, "sine", .03, 300);
      const k = .66 + Math.random() * .12; f.vx *= k; f.vz *= k; f.vy = Math.min(2.2, sp * k * .16);
    });
  });
})();
