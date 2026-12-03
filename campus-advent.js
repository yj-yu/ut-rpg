/* campus-advent.js: 12월 어드벤트 달력. 실제 날짜 12월 1~25일에는 정문 안쪽 시작 자리 가까이에 반짝이는 트리가 선다.
   트리 옆에서 E(또는 🎮 놀거리의 달력)로 달력을 열고, 오늘까지의 칸을 하나씩 연다(지난 칸도 늦게 열 수 있다). 칸마다 XP나 코인,
   다섯 칸을 열면 산타 모자(👕 꾸미기, campus-style.js), 25일 칸은 큰 선물. 12월이 아니면 아무것도 만들지 않는다(?advent=on 이면 언제나).
   트리는 원뿔 셋, 줄기, 별, 전구 InstancedMesh 하나(그리기 호출 6번), 120m 밖에서는 숨긴다.
   저장 "<학교id>.advent.<해>" {open:[날짜]} . API: K.advent {open(), openDoor(d), tree, state, active} . 이벤트 K.emit("advent", {d, n}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), now = new Date(), FORCE = /[?&]advent=on/.test(location.search);
  const ACTIVE = FORCE || (now.getMonth() === 11 && now.getDate() <= 25);
  const YEAR = now.getFullYear(), KEY = window.SCHOOL.id + ".advent." + YEAR, TODAY = FORCE && now.getMonth() !== 11 ? 25 : Math.min(25, now.getDate());
  let st = { open: [] }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  // 칸마다 선물: [아이콘, XP, 코인, 한국어, 영어]
  const GIFT = d => d === 25 ? ["🎁", 300, 10, "큰 선물 상자", "A big present"] : d % 5 === 0 ? ["🍪", 80, 3, "생강 쿠키 한 봉지", "A bag of gingerbread cookies"] : d % 3 === 0 ? ["🪙", 30, 4, "반짝이는 코인 묶음", "A bundle of shiny coins"] : d % 2 === 0 ? ["☕", 50, 1, "따뜻한 코코아", "A warm cocoa"] : ["🍬", 40, 2, "지팡이 사탕", "A candy cane"];
  let tree = null, lights = null, tx = 0, tz = 0, tick = 0, tw = 0;
  function spot() {
    const s = window.SCHOOL.start || [0, 0];
    for (const r of [10, 14, 18, 24, 30]) for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2 + .3, x = s[0] + Math.sin(a) * r, z = s[1] + Math.cos(a) * r;
      if (K.buildingAt && K.buildingAt(x, z)) continue; if (K.roadAt && K.roadAt(x, z)) continue; if (K.waterAt && K.waterAt(x, z) != null) continue;
      if (K.buildingsNear && K.buildingsNear(x, z, 4).length) continue;
      return [x, z];
    }
    return [s[0] + 8, s[1] + 8];
  }
  function build() {
    const T = K.T, g = new T.Group(); g.name = "advent-tree";
    [tx, tz] = spot();
    const green = new T.MeshStandardMaterial({ color: "#1f5a35", roughness: .9 });
    [[2.6, 3.2, 1.8], [2.0, 2.8, 3.6], [1.3, 2.4, 5.2]].forEach(([r, h, y]) => { const c = new T.Mesh(new T.ConeGeometry(r, h, 12), green); c.position.y = y; c.castShadow = !K.mobile; g.add(c); });
    const trunk = new T.Mesh(new T.CylinderGeometry(.25, .32, 1, 8), new T.MeshStandardMaterial({ color: "#5b3a22" })); trunk.position.y = .5; g.add(trunk);
    const star = new T.Mesh(new T.OctahedronGeometry(.45, 0), new T.MeshStandardMaterial({ color: "#ffd447", emissive: "#ffb800", emissiveIntensity: 1.2 })); star.position.y = 6.75; star.name = "advent-star"; g.add(star);
    const N = 48; lights = new T.InstancedMesh(new T.SphereGeometry(.09, 6, 4), new T.MeshBasicMaterial({ color: "#ffffff" }), N);
    const M = new T.Matrix4(), C = new T.Color(), cols = ["#ff4d5e", "#ffd447", "#5fd3ff", "#7cff8a", "#ff9cf0"];
    for (let i = 0; i < N; i++) {
      const t = i / N, y = .9 + t * 5.4, r = (1 - t) * 2.5 + .25, a = t * Math.PI * 2 * 5.5;
      M.makeTranslation(Math.sin(a) * r, y, Math.cos(a) * r); lights.setMatrixAt(i, M); lights.setColorAt(i, C.set(cols[i % cols.length]));
    }
    g.add(lights); g.position.set(tx, K.hAt(tx, tz), tz); K.scene.add(g); tree = g;
  }
  const near = () => tree && Math.hypot(K.player.pos.x - tx, K.player.pos.z - tz) < 7;
  function openDoor(d) {
    if (d > TODAY || st.open.includes(d)) return null;
    if (!near()) { K.toast(L("🎄 트리 옆에서 열 수 있다.", "🎄 You can open it next to the tree.")); return null; }
    st.open.push(d); save();
    const g = GIFT(d); K.rpg.addXP(g[1], L("어드벤트 달력", "Advent calendar")); if (g[2] && K.gacha) K.gacha.give(g[2]);
    K.toast(L(`${g[0]} 12월 ${d}일 칸: ${g[3]}! +${g[1]} XP${g[2] ? `, 코인 ${g[2]}개` : ""}`, `${g[0]} December ${d}: ${g[4]}! +${g[1]} XP${g[2] ? `, ${g[2]} coins` : ""}`), true);
    if (st.open.length === 5) K.toast(L("🎅 다섯 칸을 열었다! 👕 꾸미기에서 산타 모자를 쓸 수 있다", "🎅 Five doors opened! The Santa hat is now in 👕 Style"), true);
    K.audio?.tune([[784, 0, .08], [988, 90, .08], [1175, 180, .08], [1568, 270, .3]]);
    K.emit("advent", { d, n: st.open.length });
    return g;
  }
  function open() {
    const card = document.getElementById("card"); if (!card || !ACTIVE) return;
    const d = tree ? Math.round(Math.hypot(K.player.pos.x - tx, K.player.pos.z - tz)) : 0;
    card.innerHTML = `<h2>🎄 ${L("어드벤트 달력", "Advent calendar")}</h2><div class="fact">${near() ? L("오늘까지의 칸을 눌러 열자. 다섯 칸을 열면 산타 모자.", "Tap the doors up to today. Open five for a Santa hat.") : L(`트리 옆에서 열 수 있다. 트리는 정문 안쪽, 여기서 약 ${Math.round(d / 10) * 10}m.`, `Open doors next to the tree, inside the main gate, about ${Math.round(d / 10) * 10} m away.`)}</div><div class="ad-grid"></div><div class="row"></div>`;
    const grid = card.querySelector(".ad-grid");
    for (let i = 1; i <= 25; i++) {
      const b = document.createElement("button"); b.type = "button"; const o = st.open.includes(i), can = i <= TODAY && !o;
      b.className = "ad" + (o ? " o" : can ? " can" : ""); b.disabled = !can || !near();
      b.textContent = o ? GIFT(i)[0] : String(i); b.onclick = () => { openDoor(i); open(); }; grid.append(b);
    }
    const c = document.createElement("button"); c.type = "button"; c.id = "c-close"; c.textContent = L("닫기", "Close"); c.onclick = () => K.closeCard(); card.querySelector(".row").append(c);
    card.hidden = false;
  }
  if (ACTIVE) {
    K.onBuilt(() => {
      build();
      const css = document.createElement("style");
      css.textContent = ".ad-grid{display:grid;grid-template-columns:repeat(5,1fr);gap:6px;margin:8px auto;max-width:330px}#hud #card .ad,.ad{aspect-ratio:1;min-height:0;padding:0;border-radius:9px;font:700 16px/1 system-ui;background:#2a3a4c;color:#e8eef5;border:2px solid #3e5368;box-shadow:none}#hud #card .ad.can{background:#b8323f;border-color:#ffd447;color:#fff}#hud #card .ad.o{background:#1f3326;border-color:#3f7a52;font-size:20px}#hud #card .ad:disabled{opacity:.75;cursor:default}";
      document.head.append(css);
      if (K.fun) K.fun.add({ id: "advent", icon: "🎄", t: ["어드벤트 달력", "Advent calendar"], d: ["12월 1~25일, 트리 옆에서 하루 한 칸", "Dec 1 to 25, one door a day by the tree"], fn: open, badge: () => { const n = TODAY - st.open.filter(x => x <= TODAY).length; return n > 0 ? L(`${n}칸`, `${n} new`) : ""; } });
      (K.helpLines = K.helpLines || []).push(L("🎄 12월에는 정문 안쪽 트리 옆에서 E로 어드벤트 달력을 연다.", "🎄 In December, press E by the tree inside the main gate to open the advent calendar."));
    });
    K.on("act", () => { if (near() && !(K.vehicles && K.vehicles.active)) open(); });
    K.onFrame(dt => {
      if (!tree || (tick += dt) < .3) return; tick = 0; tw++;
      const d = Math.hypot(K.player.pos.x - tx, K.player.pos.z - tz); tree.visible = d < 120; if (!tree.visible) return;
      // 전구가 차례로 반짝인다(색 바꾸기 대신 몇 개씩 껐다 켜기)
      const M = new K.T.Matrix4(), N = lights.count;
      for (let i = 0; i < N; i++) { const t = i / N, y = .9 + t * 5.4, r = (1 - t) * 2.5 + .25, a = t * Math.PI * 2 * 5.5, on = (i + tw) % 4 !== 0; M.makeScale(on ? 1 : .2, on ? 1 : .2, on ? 1 : .2).setPosition(Math.sin(a) * r, y, Math.cos(a) * r); lights.setMatrixAt(i, M); }
      lights.instanceMatrix.needsUpdate = true; tree.children[4].rotation.y += .1;
    });
  }
  K.advent = { open, openDoor, get tree() { return tree; }, get state() { return st; }, active: ACTIVE, get today() { return TODAY; } };
})();
