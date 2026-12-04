/* campus-jumprope.js: 줄넘기. 놀거리에서 시작하면 줄이 캐릭터를 감싸고 돈다. 줄이 발밑을 지나는 순간에 공중에 있어야 한다(스페이스 점프, 휴대폰은 🦘 단추).
   한 번 넘을 때마다 줄이 조금씩 빨라진다. 걸리면 끝, 하루 첫 판 넘은 횟수로 XP(최대 80), 최고 기록. 줄은 선 하나(그리기 호출 1번).
   점프는 player.js의 스페이스 점프를 그대로 쓴다(단추는 스페이스 키 이벤트를 보낸다). 차 안, 창이 열려 있으면 시작하지 않는다.
   저장 "<학교id>.jumprope" {best, day} . API: K.jumprope {start(), stop(), on, count, state} . 이벤트 K.emit("rope", {n}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".jumprope", NP = 24;
  let st = { best: 0, day: "" }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let rope = null, ui = null, on = false, th = 0, period = 1.3, count = 0, wait = 0;
  function start() {
    if (on) return false;
    if (K.vehicles && K.vehicles.active) { K.toast(L("🪢 차에서 내려서 하자.", "🪢 Get out of the car first.")); return false; }
    on = true; th = 0; period = 1.3; count = 0; wait = 1.2; rope.visible = true; ui.hidden = false; upd();
    K.toast(L("🪢 줄이 발밑에 올 때 스페이스(🦘)로 뛰자!", "🪢 Jump with Space (🦘) as the rope reaches your feet!")); return true;
  }
  function stop(fail) {
    if (!on) return; on = false; rope.visible = false; ui.hidden = true;
    const today = new Date().toDateString(); let msg = fail ? L(`🪢 줄에 걸렸다! ${count}번`, `🪢 Tripped! ${count} jumps`) : L(`🪢 줄넘기 끝, ${count}번`, `🪢 Done, ${count} jumps`);
    if (count > st.best) { st.best = count; if (count >= 5) msg += L(" (최고 기록)", " (new best)"); }
    if (st.day !== today && count >= 5) { st.day = today; const xp = Math.min(80, count * 3); K.rpg.addXP(xp, L("줄넘기", "Jump rope")); msg += ` +${xp} XP`; }
    save(); K.toast(msg, count >= 30); K.emit("rope", { n: count });
  }
  function upd() { ui.querySelector("b").textContent = String(count); }
  function jump() { dispatchEvent(new KeyboardEvent("keydown", { code: "Space", key: " " })); setTimeout(() => dispatchEvent(new KeyboardEvent("keyup", { code: "Space", key: " " })), 60); }
  K.onBuilt(() => {
    const T = K.T, g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(new Float32Array(NP * 3), 3));
    rope = new T.Line(g, new T.LineBasicMaterial({ color: (window.SCHOOL.colors && window.SCHOOL.colors.accent) || "#f3c04f" })); rope.frustumCulled = false; rope.visible = false; rope.name = "jumprope"; K.scene.add(rope);
    ui = document.createElement("div"); ui.id = "jumprope-ui"; ui.hidden = true; ui.innerHTML = `<span>🪢 <b>0</b></span><button type="button" class="jr-j" aria-label="${L("점프", "Jump")}">🦘</button><button type="button" class="jr-x" aria-label="${L("그만", "Stop")}">✕</button>`; document.body.append(ui);
    ui.querySelector(".jr-j").onpointerdown = e => { e.preventDefault(); jump(); }; ui.querySelector(".jr-x").onclick = () => stop(false);
    const css = document.createElement("style"); css.textContent = "#jumprope-ui{position:fixed;left:50%;transform:translateX(-50%);bottom:96px;z-index:8;display:flex;align-items:center;gap:10px;padding:6px 10px;border-radius:999px;background:rgba(18,26,36,.82);color:#fff;font-size:20px}#jumprope-ui[hidden]{display:none}#jumprope-ui b{font-size:22px;min-width:2ch;display:inline-block;text-align:center}.jr-j{border:0;border-radius:50%;width:54px;height:54px;font-size:28px;background:#ffd447}.jr-x{border:0;border-radius:50%;width:30px;height:30px;background:rgba(255,255,255,.2);color:#fff}";
    document.head.append(css);
    if (K.fun) K.fun.add({ id: "jumprope", icon: "🪢", t: ["줄넘기", "Jump rope"], d: ["줄이 발밑에 올 때 점프, 갈수록 빨라진다", "Jump as the rope comes round, it keeps speeding up"], cat: "out", fn: start, badge: () => st.best ? L(`최고 ${st.best}`, `Best ${st.best}`) : "" });
  });
  K.onFrame(dt => {
    if (!on) return; dt = Math.min(dt, .05);
    if (K.vehicles && K.vehicles.active) return stop(false);
    if (wait > 0) { wait -= dt; th = Math.PI * .1; } else {
      const prev = th; th += dt * Math.PI * 2 / period;
      // 줄이 발밑(th = π + 2πk)을 지나는 순간 판정
      const k0 = Math.floor((prev - Math.PI) / (Math.PI * 2)), k1 = Math.floor((th - Math.PI) / (Math.PI * 2));
      if (k1 > k0) { if (K.player.jumping) { count++; period = Math.max(.72, period * .985); upd(); K.audio?.blip?.(700, .02); } else return stop(true); }
    }
    const P = K.player.pos, yaw = K.player.yaw || 0, fx = Math.sin(yaw), fz = Math.cos(yaw), sx = Math.cos(yaw), sz = -Math.sin(yaw);
    const base = K.hAt(P.x, P.z), cy = base + 1.0, c = Math.cos(th), s = Math.sin(th), a = rope.geometry.attributes.position.array;
    for (let i = 0; i < NP; i++) {
      const t = i / (NP - 1), side = (t - .5) * .9, r = Math.sin(Math.PI * t) * 1.05;
      a[i * 3] = P.x + sx * side + fx * s * r; a[i * 3 + 1] = Math.max(base + .02, cy + c * r); a[i * 3 + 2] = P.z + sz * side + fz * s * r;
    }
    rope.geometry.attributes.position.needsUpdate = true;
  });
  K.jumprope = { start, stop, jump, get phase() { return [th, period, wait]; }, setPhase(t) { th = t; wait = 0; }, get on() { return on; }, get count() { return count; }, get state() { return st; } };
})();
