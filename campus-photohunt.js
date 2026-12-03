/* campus-photohunt.js: 사진 찾기. 캠퍼스 어딘가에서 찍은 작은 사진 한 장을 보여 주고, 그 자리를 찾아가 같은 쪽을 바라보면 성공.
   게임 날짜마다 한 문제, 하루에 한 번 다른 사진으로 바꿀 수 있다. 사진은 문제를 낼 때 한 번만 작은 렌더 타깃(320x200)에 그린다.
   🔍 단추. 저장 "<학교id>.photohunt" {day, done, reroll, n} . API: K.photohunt {open(), state, target} . 이벤트 K.emit("photohunt", {n}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), SID = window.SCHOOL.id, KEY = SID + ".photohunt";
  const W = 320, H = 200, NEAR = 14, ANGLE = 50 * Math.PI / 180;
  let st = { day: -1, done: 0, reroll: 0, n: 0 }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
  const hash = str => { let h = 2166136261; for (const c of str) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0) % 2147483646 + 1; };
  const day = () => K.clock ? K.clock.day : Math.floor(Date.now() / 864e5);
  let target = null, img = null, tick = 0;
  function make() {
    const d = day(); if (st.day !== d) { st.day = d; st.done = 0; st.reroll = 0; save(); }
    const inb = K.buildings.filter(B => B.b.in && B.b.n); if (!inb.length) return null;
    const r = seeded(hash(SID + ":ph:" + d + ":" + st.reroll));
    for (let t = 0; t < 10; t++) {
      const B = inb[Math.floor(r() * inb.length)], p = K.openSpot(B, r, 22, 42); if (!p) continue;
      // 건물 쪽을 보되 조금 비껴서
      const yaw = Math.atan2(B.c[0] - p[0], B.c[1] - p[1]) + (r() - .5) * .6;
      return { B, x: p[0], z: p[1], yaw, y: K.hAt(p[0], p[1]) + 1.7 };
    }
    return null;
  }
  // 한 번만 작은 화면에 그려서 그림으로 바꾼다
  function snapshot(t) {
    const T = K.T, R = K.renderer, cam = new T.PerspectiveCamera(60, W / H, .5, 900);
    cam.position.set(t.x, t.y, t.z); cam.lookAt(t.x + Math.sin(t.yaw) * 20, t.y + 3, t.z + Math.cos(t.yaw) * 20);
    const rt = new T.WebGLRenderTarget(W, H), px = new Uint8Array(W * H * 4), pm = K.player.mesh, vis = pm && pm.visible;
    const prev = R.getRenderTarget();
    try {
      if (pm) pm.visible = false;
      R.setRenderTarget(rt); R.render(K.scene, cam); R.readRenderTargetPixels(rt, 0, 0, W, H, px);
    } finally { R.setRenderTarget(prev); if (pm) pm.visible = vis; rt.dispose(); }
    const c = document.createElement("canvas"); c.width = W; c.height = H;
    const g = c.getContext("2d"), id = g.createImageData(W, H);
    for (let y = 0; y < H; y++) id.data.set(px.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4); // 위아래 뒤집기
    // 렌더 타깃은 선형 색이라 화면보다 어둡다: 감마를 대략 맞춘다
    const lut = new Uint8Array(256); for (let i = 0; i < 256; i++) lut[i] = Math.round(255 * Math.pow(i / 255, 1 / 2.2));
    if (R.outputColorSpace && R.outputColorSpace !== "srgb-linear") for (let i = 0; i < id.data.length; i += 4) { id.data[i] = lut[id.data[i]]; id.data[i + 1] = lut[id.data[i + 1]]; id.data[i + 2] = lut[id.data[i + 2]]; }
    g.putImageData(id, 0, 0);
    return c.toDataURL("image/jpeg", .8);
  }
  function ensure() {
    const d = day();
    if (target && st.day === d && target.reroll === st.reroll) return target;
    target = make(); if (!target) return null;
    target.reroll = st.reroll; img = null; return target;
  }
  function open() {
    const card = document.getElementById("card"); if (!card) return;
    const t = ensure();
    if (!t) { K.toast(L("이 캠퍼스에서는 사진 찾기를 만들 수 없다.", "Photo hunt isn't available on this campus.")); return; }
    if (!img) { try { img = snapshot(t); } catch (e) { console.warn("photohunt", e); img = ""; } }
    const P = K.player.pos, far = Math.round(Math.hypot(t.x - P.x, t.z - P.z) / 50) * 50;
    card.innerHTML = `<h2>🔍 ${L("사진 찾기", "Photo hunt")}</h2>
      ${img ? `<img class="ph-img" alt="" src="${img}">` : ""}
      <div class="fact">${st.done ? L("오늘 문제는 이미 풀었다! 내일 새 사진이 온다.", "Already solved today! A new photo arrives tomorrow.") : L(`이 사진을 찍은 자리를 찾아 같은 쪽을 바라보자. 여기서 약 ${far}m.`, `Find where this photo was taken and face the same way. About ${far} m from here.`)}</div>
      <div class="fact"><small>${L(`지금까지 맞힌 사진 ${st.n}장`, `Photos found so far: ${st.n}`)}</small></div><div class="row"></div>`;
    const row = card.querySelector(".row"), btn = (txt, f, ghost) => { const b = document.createElement("button"); b.type = "button"; b.textContent = txt; if (ghost) b.className = "ghost"; b.onclick = f; row.append(b); };
    if (!st.done && st.reroll < 1) btn(L("다른 사진으로", "Different photo"), () => { st.reroll++; save(); target = null; open(); }, true);
    if (!st.done && far > 150) btn(L("힌트: 근처 건물", "Hint: nearby building"), () => K.toast(L(`💡 ${t.B.b.n} 근처`, `💡 Near ${t.B.b.en || t.B.b.n}`), true), true);
    const c = document.createElement("button"); c.type = "button"; c.id = "c-close"; c.textContent = L("찾으러 가기", "Go find it"); c.onclick = () => K.closeCard(); row.append(c);
    card.hidden = false;
  }
  const fwd = new THREE.Vector3();
  function check() {
    if (!target || st.done || st.day !== day()) return false;
    const P = K.player.pos; if (Math.hypot(target.x - P.x, target.z - P.z) > NEAR) return false;
    K.camera.getWorldDirection(fwd);
    let da = Math.atan2(fwd.x, fwd.z) - target.yaw; da = Math.atan2(Math.sin(da), Math.cos(da));
    if (Math.abs(da) > ANGLE) return false;
    st.done = 1; st.n++; save();
    K.rpg.addXP(100, L("사진 찾기", "Photo hunt"));
    K.toast(L("🔍 바로 여기다! 사진 찾기 성공 +100 XP", "🔍 This is the spot! Photo hunt solved +100 XP"), true);
    K.audio?.tune([[784, 0, .1], [988, 100, .1], [1175, 200, .1], [1568, 300, .35]]);
    K.emit("photohunt", { n: st.n }); return true;
  }
  K.onBuilt(() => {
    const css = document.createElement("style");
    css.textContent = ".ph-img{display:block;width:100%;max-width:420px;aspect-ratio:16/10;object-fit:cover;border-radius:10px;margin:6px auto 8px;box-shadow:0 4px 14px rgba(0,0,0,.3)}";
    document.head.append(css);
    if (K.fun) K.fun.add({ id: "photohunt", icon: "🔍", t: ["사진 찾기", "Photo hunt"], d: ["사진 속 자리를 찾아 같은 쪽 바라보기", "Find where the photo was taken"], fn: open, badge: () => st.done && st.day === day() ? L("오늘 끝", "Done") : "" }); else if (K.addButton) K.addButton("photohunt", "🔍", L("사진 찾기", "Photo hunt"), open);
    (K.helpLines = K.helpLines || []).push(L("🔍 사진 찾기: 사진 속 자리에 가서 같은 쪽을 바라보면 성공. 하루에 한 문제.", "🔍 Photo hunt: go to the spot in the photo and face the same way. One puzzle a day."));
  });
  K.onFrame((dt, end) => { if (!end || !target || st.done || (tick += dt) < .3) return; tick = 0; check(); });
  K.photohunt = { open, check, get state() { return st; }, get target() { return ensure(); } };
})();
