/* campus-snowroll.js: 눈사람 만들기. 눈이 쌓인 날(KRPG.weather.snow > .3) H(휴대폰은 ⛄ 단추)로 눈덩이를 굴리기 시작한다.
   걸을수록 눈덩이가 커지고, 한 번 더 누르면 몸통을 내려놓는다. 두 번째로 굴린 머리를 몸통 옆에서 얹으면 눈사람 완성(숯 눈, 당근 코).
   크기만큼 XP(하루 다섯 개까지). 만든 눈사람은 이번 접속 동안 그 자리에 서 있고, 눈이 녹으면 같이 사라진다.
   공 하나(구 메시, 재질 공유) + 눈사람마다 메시 넷, 많아야 다섯. 저장 "<학교id>.snowroll" {day, made, total, big}
   API: K.snowroll {press(), ball, made, state, ok()} . 이벤트 K.emit("snowman", {cm}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".snowroll", MAX = 5;
  let st = { day: "", made: 0, total: 0, big: 0 }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  const today = () => new Date().toDateString();
  const ok = () => (K.weather && K.weather.snow || 0) > .3 && !K.inside;
  let T = null, snowMat = null, coalMat = null, carrotMat = null, sphere = null, ball = null, base = null, btn = null, lastX = 0, lastZ = 0;
  const made = [];
  function newBall(stage) {
    const m = new T.Mesh(sphere, snowMat); m.castShadow = !K.mobile; m.rotation.order = "YXZ"; m.name = "snowroll-ball"; K.scene.add(m);
    ball = { m, r: .15, stage }; const P = K.player.pos; lastX = P.x; lastZ = P.z; place(); return ball;
  }
  function place() {
    const P = K.player.pos, yaw = K.player.yaw || 0, d = ball.r + .45, x = P.x + Math.sin(yaw) * d, z = P.z + Math.cos(yaw) * d;
    ball.m.position.set(x, K.hAt(x, z) + ball.r * .92, z); ball.m.scale.setScalar(ball.r); ball.m.rotation.y = yaw;
  }
  function finish(head) {
    // 몸통 위에 머리, 눈 둘, 코 하나
    const b = base, g = new T.Group(); g.name = "snowroll-man";
    const top = head.m; K.scene.remove(top); top.position.set(0, b.r * 1.75 + head.r * .85, 0); top.scale.setScalar(head.r);
    const body = b.m; K.scene.remove(body); body.position.set(0, b.r * .92, 0);
    const e1 = new T.Mesh(sphere, coalMat); e1.scale.setScalar(head.r * .12); e1.position.set(-head.r * .35, top.position.y + head.r * .25, head.r * .88); const e2 = e1.clone(); e2.position.x *= -1;
    const nose = new T.Mesh(new T.ConeGeometry(head.r * .12, head.r * .6, 6), carrotMat); nose.rotation.x = Math.PI / 2; nose.position.set(0, top.position.y, head.r * 1.1);
    g.add(body, top, e1, e2, nose); g.position.set(b.x, K.hAt(b.x, b.z), b.z); g.rotation.y = (K.player.yaw || 0) + Math.PI; K.scene.add(g);
    made.push(g); if (made.length > MAX) { const o = made.shift(); K.scene.remove(o); }
    const cm = Math.round((b.r * 2 + head.r * 2) * 100);
    if (st.day !== today()) { st.day = today(); st.made = 0; }
    st.made++; st.total++; const big = cm > st.big; st.big = Math.max(st.big, cm); save();
    const xp = st.made <= 5 ? Math.min(150, Math.round(cm * .6)) : 5;
    K.rpg.addXP(xp, L("눈사람", "Snowman"));
    K.toast(L(`⛄ 눈사람 완성! 키 ${cm}cm${big ? " (최고 기록)" : ""} +${xp} XP`, `⛄ Snowman done! ${cm} cm tall${big ? " (new record)" : ""} +${xp} XP`), true);
    K.audio?.tune([[659, 0, .08], [784, 90, .08], [1047, 180, .3]]);
    K.emit("snowman", { cm }); base = null; ball = null;
  }
  function press() {
    if (!T) return false;
    if (!ok() && !ball) { K.toast(L("⛄ 눈이 넉넉히 쌓인 날에만 눈덩이를 굴릴 수 있다.", "⛄ You can only roll snowballs when there's plenty of snow on the ground.")); return false; }
    if (K.vehicles && K.vehicles.active) return false;
    if (!ball) { newBall(base ? 1 : 0); K.toast(base ? L("⛄ 머리를 굴리자. 몸통보다 작게!", "⛄ Now roll a head, smaller than the body!") : L("⛄ 눈덩이를 굴리기 시작했다. 걸을수록 커진다", "⛄ Started rolling a snowball. It grows as you walk")); return true; }
    if (ball.stage === 0) { base = { m: ball.m, r: ball.r, x: ball.m.position.x, z: ball.m.position.z }; ball = null; K.toast(L("⛄ 몸통을 내려놨다. 한 번 더 눌러 머리를 굴리자", "⛄ Body placed. Press again to roll the head")); return true; }
    const P = K.player.pos;
    if (Math.hypot(base.x - P.x, base.z - P.z) > 2.2 + base.r) { K.toast(L("⛄ 몸통 바로 옆에서 눌러 머리를 얹자", "⛄ Stand right next to the body to put the head on")); return true; }
    if (ball.r > base.r) { K.toast(L("⛄ 머리가 몸통보다 크다! 새로 굴리자", "⛄ The head is bigger than the body! Roll a new one")); K.scene.remove(ball.m); ball = null; return true; }
    finish(ball); return true;
  }
  K.onBuilt(() => {
    T = K.T; sphere = new T.SphereGeometry(1, 16, 12);
    snowMat = new T.MeshStandardMaterial({ color: "#f4f7fb", roughness: .95 }); coalMat = new T.MeshStandardMaterial({ color: "#1b1b1e", roughness: .8 }); carrotMat = new T.MeshStandardMaterial({ color: "#f07a22", roughness: .7 });
    btn = document.createElement("button"); btn.type = "button"; btn.id = "snowroll-btn"; btn.hidden = true; btn.textContent = "⛄"; btn.title = L("눈덩이 굴리기 (H)", "Roll a snowball (H)"); btn.setAttribute("aria-label", btn.title);
    btn.onclick = () => { btn.blur(); press(); }; (document.getElementById("hud") || document.body).append(btn);
    const css = document.createElement("style");
    css.textContent = "#snowroll-btn{position:fixed;right:16px;bottom:200px;z-index:8;width:54px;height:54px;border:0;border-radius:50%;background:rgba(240,246,252,.92);font-size:28px;box-shadow:0 4px 14px rgba(0,0,0,.3)}#snowroll-btn[hidden]{display:none}";
    document.head.append(css);
    (K.helpLines = K.helpLines || []).push(L("⛄ 눈 쌓인 날 H로 눈덩이를 굴려 눈사람 만들기.", "⛄ On snowy days press H to roll snowballs and build a snowman."));
  });
  addEventListener("keydown", e => {
    if (e.code !== "KeyH" || e.repeat || /INPUT|TEXTAREA/.test((document.activeElement || {}).tagName || "")) return;
    if (!ok() && !ball && !base) return; press();
  });
  let tick = 0;
  K.onFrame(dt => {
    if (!T) return;
    if ((tick += dt) > .5) { tick = 0; const show = ok() || !!ball || !!base; if (btn.hidden === show) btn.hidden = !show; if (!(K.weather && K.weather.snow > .05) && made.length) { for (const g of made) K.scene.remove(g); made.length = 0; } }
    if (!ball) return;
    const P = K.player.pos, d = Math.hypot(P.x - lastX, P.z - lastZ); lastX = P.x; lastZ = P.z;
    if (d > 0 && d < 3) { const cap = ball.stage ? .55 : .8; ball.r = Math.min(cap, ball.r + d * .012 * (ok() ? 1 : 0)); ball.m.rotation.x += d / Math.max(.1, ball.r); }
    place();
  });
  K.snowroll = { press, ok, get ball() { return ball; }, get base() { return base; }, get made() { return made.length; }, get state() { return st; } };
})();
