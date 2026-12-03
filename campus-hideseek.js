/* campus-hideseek.js: 숨은 고양이 찾기. 게임 날짜마다 특별한 고양이 한 마리가 캠퍼스 구석에 숨는다.
   150m 안에 들어가면 화면 위 칩이 "발자국"부터 "바로 근처"까지 알려 주고, 옆에서 E(또는 그냥 아주 가까이)로 찾는다.
   찾은 고양이는 도감에 남는다(학교마다 12마리). 메시 하나. 저장 "<학교id>.hideseek" {day, found:{이름 번호:날}, n}
   API: K.hideseek {cat, find(), state} . 이벤트 K.emit("hideseek", {i, first}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), SID = window.SCHOOL.id, KEY = SID + ".hideseek";
  const CATS = [
    [["낮잠왕 모카", "Mocha the nap king"], "#8a5a3c"], [["도서관 지킴이 먹물", "Inkblot, library guard"], "#26262b"], [["학식 단골 치즈", "Cheddar, cafeteria regular"], "#e8a24a"],
    [["새벽반 회색이", "Ash of the dawn shift"], "#8d9098"], [["복도 순찰 양말이", "Socks on hallway patrol"], "#efe9df"], [["벤치 주인 호박", "Pumpkin, bench owner"], "#d67b2c"],
    [["시험기간 부엉이", "Exam-week owl cat"], "#6b5a48"], [["잔디밭 구름이", "Cloud of the lawn"], "#f4f2ee"], [["계단참 삼색이", "Calico of the landing"], "#c9a27a"],
    [["주차장 고등어", "Mackerel of the car park"], "#6f7680"], [["동아리방 턱시도", "Tuxedo of the club room"], "#2f2f35"], [["정문 앞 보리", "Barley by the gate"], "#b89160"]
  ];
  let st = { day: -1, found: {}, n: 0, today: 0 }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
  const hash = str => { let h = 2166136261; for (const c of str) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0) % 2147483646 + 1; };
  const day = () => K.clock ? K.clock.day : Math.floor(Date.now() / 864e5);
  let cat = null, mesh = null, tail = null, chip = null, tick = 0, hinted = false;
  function place() {
    if (!mesh) return;
    const d = day(); if (st.day !== d) { st.day = d; st.today = 0; save(); }
    const inb = K.buildings.filter(B => B.b.in); if (!inb.length) return;
    const r = seeded(hash(SID + ":hide:" + d)); let p = null;
    // 시작 자리에서 너무 가깝지 않은 곳
    for (let t = 0; t < 12 && !p; t++) { const q = K.openSpot(inb[Math.floor(r() * inb.length)], r, 3, 9); if (q && Math.hypot(q[0] - window.SCHOOL.start[0], q[1] - window.SCHOOL.start[1]) > 120) p = q; }
    if (!p) p = K.openSpot(inb[0], r, 3, 9); if (!p) return;
    const i = Math.floor(r() * CATS.length);
    cat = { i, x: p[0], z: p[1], name: CATS[i][0], hidden: !st.today };
    mesh.material.color.set(CATS[i][1]); mesh.position.set(cat.x, K.hAt(cat.x, cat.z), cat.z); mesh.rotation.y = r() * 6.28; mesh.visible = cat.hidden;
    hinted = false;
  }
  function find() {
    if (!cat || !cat.hidden) return false;
    const P = K.player.pos; if (Math.hypot(cat.x - P.x, cat.z - P.z) > 3) return false;
    cat.hidden = false; mesh.visible = false; st.today = 1; st.n++;
    const first = !st.found[cat.i]; if (first) st.found[cat.i] = day() + 1; save();
    const xp = first ? 90 : 40, got = Object.keys(st.found).length;
    K.rpg.addXP(xp, L("숨은 고양이", "Hidden cat"));
    K.toast(L(`🐾 찾았다! ${cat.name[0]} ${first ? `(도감 ${got}/${CATS.length})` : ""} +${xp} XP`, `🐾 Found ${cat.name[1]}! ${first ? `(Collection ${got}/${CATS.length})` : ""} +${xp} XP`), true);
    if (first && got === CATS.length) { K.rpg.addXP(300, L("숨은 고양이 도감 완성", "Hidden cat collection")); K.toast(L("🐾 숨은 고양이 도감을 다 채웠다!", "🐾 Hidden cat collection complete!"), true); }
    K.audio?.tune([[1047, 0, .08], [1319, 80, .08], [1568, 160, .25]]);
    K.emit("hideseek", { i: cat.i, first }); if (chip) chip.hidden = true;
    return true;
  }
  K.onBuilt(() => {
    const T = K.T, m = new T.MeshLambertMaterial({ color: "#888" });
    const body = new T.Mesh(new T.SphereGeometry(.2, 10, 8), m); body.scale.set(1, .9, 1.25); body.position.y = .2;
    const head = new T.Mesh(new T.SphereGeometry(.13, 10, 8), m); head.position.set(0, .4, .2);
    const e1 = new T.Mesh(new T.ConeGeometry(.045, .09, 4), m); e1.position.set(-.07, .52, .2); const e2 = e1.clone(); e2.position.x = .07;
    tail = new T.Mesh(new T.CylinderGeometry(.025, .03, .34, 6), m); tail.geometry.translate(0, .17, 0); tail.position.set(0, .15, -.22); tail.rotation.x = -.6;
    mesh = new T.Group(); mesh.add(body, head, e1, e2, tail); mesh.name = "hideseek-cat"; mesh.traverse(o => { if (o.isMesh) o.castShadow = !K.mobile; });
    // 그룹이라 그리기 호출 5. 한 마리뿐이고 150m 밖에서는 숨긴다
    mesh.material = m; K.scene.add(mesh); place();
    chip = document.createElement("div"); chip.id = "hide-chip"; chip.hidden = true; (document.getElementById("hud") || document.body).append(chip);
    const css = document.createElement("style");
    css.textContent = "#hud #hide-chip{position:fixed;right:12px;top:156px;z-index:8;padding:6px 11px;border-radius:999px;background:rgba(18,26,38,.88);color:#ffd2e6;font-size:13px;font-weight:600;pointer-events:none;box-shadow:0 4px 14px rgba(0,0,0,.25)}#hud #hide-chip[hidden]{display:none}@media (max-width:700px){#hud #hide-chip{top:auto;bottom:232px;right:8px;font-size:12px}}";
    document.head.append(css);
    (K.helpLines = K.helpLines || []).push(L("🐾 날마다 숨은 고양이 한 마리. 발자국 알림이 뜨면 주변을 살피고, 옆에서 E.", "🐾 One hidden cat every day. When the paw-print hint shows up, look around and press E next to it."));
  });
  K.on("act", () => { if (!K.vehicles?.active) find(); });
  K.onFrame((dt, end) => {
    if (!cat || !mesh) return;
    if (cat.hidden && tail) tail.rotation.z = Math.sin(performance.now() / 300) * .4;
    if (!end || (tick += dt) < .25) return; tick = 0;
    if (K.clock && K.clock.day !== st.day) place();
    if (!cat.hidden) return;
    const P = K.player.pos, d = Math.hypot(cat.x - P.x, cat.z - P.z);
    mesh.visible = d < 150;
    if (d < 1.4) { find(); return; }
    if (chip) {
      chip.hidden = d > 150;
      if (d <= 150) chip.textContent = d < 15 ? L("🐾 바로 근처! 야옹 소리가 난다", "🐾 Right here! You hear a meow") : d < 50 ? L("🐾 발자국이 또렷해졌다", "🐾 The paw prints are getting clearer") : L("🐾 작은 발자국이 보인다", "🐾 You spot tiny paw prints");
      if (d < 15 && !hinted) { hinted = true; K.audio?.blip(1400, .15, "sine", .05, 1700); }
    }
  });
  K.hideseek = { get cat() { return cat; }, find, place, get state() { return st; }, CATS };
})();
