/* campus-carstyle.js: 차 꾸미기. 업적으로 차 밑 네온(색 넷), 안테나 학교 깃발, 초보운전 스티커를 연다.
   내가 탄 차(K.vehicles.active)에만 붙이고 내리면 뗀다. 메시 서넛, 재질 공유. 👕 꾸미기 창 아래에 "내 차" 줄로 보인다.
   저장 "<학교id>.carstyle" {glow, flag, sticker} . API: K.carstyle {items, set(id), apply()} */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".carstyle";
  let st = { glow: "", flag: 0, sticker: 0 }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  const got = id => !!(K.achieve && K.achieve.state.got[id]);
  const SC = () => (window.SCHOOL.colors && window.SCHOOL.colors.main) || "#1a5fb4";
  const SC2 = () => (window.SCHOOL.colors && window.SCHOOL.colors.accent) || "#f3c04f";
  const GLOWS = [
    { id: "school", icon: "💠", c: SC, t: ["학교 색 네온", "School-color neon"], need: () => got("drive3k"), hint: ["업적 '교내 드라이버'", "Achievement 'Campus driver'"] },
    { id: "cyan", icon: "🩵", c: () => "#38f2ff", t: ["하늘색 네온", "Cyan neon"], need: () => got("racegold"), hint: ["달리기 금메달", "A race gold medal"] },
    { id: "pink", icon: "🩷", c: () => "#ff5fb8", t: ["분홍 네온", "Pink neon"], need: () => got("rush5"), hint: ["업적 '야식 배달 에이스'", "Achievement 'Late-night delivery ace'"] },
    { id: "gold", icon: "💛", c: () => "#ffd447", t: ["황금 네온", "Gold neon"], need: () => got("gold5"), hint: ["황금 배지 다섯 개 모두", "All five golden badges"] }
  ];
  const EXTRA = [
    { id: "flag", icon: "🚩", t: ["안테나 학교 깃발", "School antenna flag"], need: () => got("streak3") || got("landmark3"), hint: ["사흘 연속 출석 또는 '명소 순례'", "3-day streak or 'Landmark pilgrim'"] },
    { id: "sticker", icon: "🔰", t: ["초보운전 스티커", "Beginner driver sticker"], need: () => true, hint: ["처음부터", "From the start"] }
  ];
  let parts = null, car = null, glowMat = null;
  function build() {
    const T = K.T;
    // 가운데가 밝고 가장자리로 흐려지는 둥근 빛(캔버스 한 번)
    const gc = document.createElement("canvas"); gc.width = gc.height = 64; const gg = gc.getContext("2d"), rg = gg.createRadialGradient(32, 32, 4, 32, 32, 32);
    rg.addColorStop(0, "#fff"); rg.addColorStop(.55, "rgba(255,255,255,.55)"); rg.addColorStop(1, "rgba(255,255,255,0)"); gg.fillStyle = rg; gg.fillRect(0, 0, 64, 64);
    glowMat = new T.MeshBasicMaterial({ color: "#ffffff", map: new T.CanvasTexture(gc), transparent: true, opacity: .55, depthWrite: false, blending: T.AdditiveBlending });
    const glow = new T.Mesh(new T.PlaneGeometry(1, 1), glowMat); glow.rotation.x = -Math.PI / 2; glow.name = "carstyle-glow";
    const flag = new T.Group(); flag.name = "carstyle-flag";
    const pole = new T.Mesh(new T.CylinderGeometry(.012, .012, .9, 5), new T.MeshStandardMaterial({ color: "#2b2d31", metalness: .6, roughness: .4 })); pole.position.y = .45;
    const cloth = new T.Mesh(new T.PlaneGeometry(.42, .26), new T.MeshLambertMaterial({ color: SC(), side: T.DoubleSide })); cloth.position.set(0, .76, -.22); cloth.rotation.y = Math.PI / 2;
    const stripe = new T.Mesh(new T.PlaneGeometry(.42, .06), new T.MeshLambertMaterial({ color: SC2(), side: T.DoubleSide })); stripe.position.set(.002, .7, -.22); stripe.rotation.y = Math.PI / 2;
    flag.add(pole, cloth, stripe); flag.userData.cloth = [cloth, stripe];
    // 초보운전: 노란 판(글자는 캔버스로 한 번)
    const cv = document.createElement("canvas"); cv.width = 128; cv.height = 64; const g = cv.getContext("2d");
    g.fillStyle = "#ffd400"; g.fillRect(0, 0, 128, 64); g.fillStyle = "#1a1a1a"; g.font = "bold 30px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText(L("초보운전", "NEW"), 64, 34);
    const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace;
    const sticker = new T.Mesh(new T.PlaneGeometry(.36, .18), new T.MeshBasicMaterial({ map: tex })); sticker.name = "carstyle-sticker"; sticker.rotation.y = Math.PI;
    parts = { glow, flag, sticker };
  }
  function detach() { if (!parts) return; for (const p of Object.values(parts)) p.parent && p.parent.remove(p); car = null; }
  function apply() {
    const v = K.vehicles && K.vehicles.active;
    if (!v || !v.mesh || v.type === "shuttle" || v.police) { detach(); return; }
    if (!parts) build();
    detach(); car = v;
    const s = v.spec || { width: 1.8, length: 4.4, height: 1.5 }, m = v.mesh, sc = m.scale.x || 1;
    const G = GLOWS.find(x => x.id === st.glow);
    if (G && G.need()) { glowMat.color.set(G.c()); parts.glow.scale.set((s.width + .9) / sc, (s.length + 1) / sc, 1); parts.glow.position.set(0, .04 / sc, 0); m.add(parts.glow); }
    if (st.flag && EXTRA[0].need()) { parts.flag.position.set(-s.width * .3 / sc, s.height * .92 / sc, -s.length * .25 / sc); parts.flag.scale.setScalar(1 / sc); m.add(parts.flag); }
    if (st.sticker) { parts.sticker.position.set(s.width * .22 / sc, s.height * .55 / sc, -(s.length / 2 + .02) / sc); parts.sticker.scale.setScalar(1 / sc); m.add(parts.sticker); }
  }
  function set(id) {
    if (GLOWS.some(g => g.id === id)) { const G = GLOWS.find(g => g.id === id); if (!G.need()) return false; st.glow = st.glow === id ? "" : id; }
    else if (id === "flag") { if (!EXTRA[0].need()) return false; st.flag = st.flag ? 0 : 1; }
    else if (id === "sticker") st.sticker = st.sticker ? 0 : 1;
    else return false;
    save(); apply(); return true;
  }
  const isOn = id => id === "flag" ? !!st.flag : id === "sticker" ? !!st.sticker : st.glow === id;
  // 👕 꾸미기 창에 "내 차" 줄 붙이기
  K.on("stylecard", ({ card }) => {
    const grid = card && card.querySelector(".sty-grid"); if (!grid) return;
    const h = document.createElement("div"); h.className = "fact"; h.style.gridColumn = "1/-1";
    const sm = document.createElement("small"); sm.textContent = L("🚗 내 차 꾸미기 (차를 타면 보인다)", "🚗 Car style (shows when you're driving)"); h.append(sm); grid.append(h);
    for (const it of [...GLOWS, ...EXTRA]) {
      const ok = it.need(), b = document.createElement("button"); b.type = "button";
      b.className = "sty" + (isOn(it.id) ? " on" : "") + (ok ? "" : " lock"); b.disabled = !ok;
      const i = document.createElement("span"); i.textContent = ok ? it.icon : "🔒";
      const t = document.createElement("small"); t.textContent = ok ? L(...it.t) : L(...it.hint);
      b.append(i, t); b.onclick = () => { set(it.id); K.style && K.style.open(); }; grid.append(b);
    }
  });
  let last = null, t = 0;
  K.onFrame((dt) => {
    const v = K.vehicles && K.vehicles.active;
    if (v !== last) { last = v; apply(); }
    if (car && parts && parts.flag.parent) { t += dt; const w = Math.sin(t * 9) * .25 * Math.min(1, Math.abs(car.speed || 0) / 8); for (const c of parts.flag.userData.cloth) c.rotation.y = Math.PI / 2 + w; }
    if (car && glowMat && parts.glow.parent) glowMat.opacity = K.clock && K.clock.night ? 1 : .8;
  });
  K.carstyle = { items: [...GLOWS, ...EXTRA], set, apply, get state() { return st; } };
})();
