/* campus-style.js: 꾸미기. 업적(campus-achieve.js), 코인, 달리기 성과로 모자, 안경, 목도리 같은 소품을 연다.
   👕 단추로 열고, 고른 것은 내 캐릭터 머리(K.player.mesh.userData.torso)에 붙인다. 소품은 작은 메시 몇 개뿐.
   저장 "<학교id>.style" {hat, face, neck} . API: K.style {items, wear(id), open()} . 이벤트 K.emit("style", {id}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".style";
  let st = { hat: "", face: "", neck: "", seen: {} }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  const C = () => (window.SCHOOL.colors && window.SCHOOL.colors.main) || "#1a5fb4";
  const C2 = () => (window.SCHOOL.colors && window.SCHOOL.colors.accent) || "#e9e3d3"; // 목도리는 재킷(학교 색)과 겹치지 않게 둘째 색
  const got = id => !!(K.achieve && K.achieve.state.got[id]);
  const achN = () => K.achieve ? Object.keys(K.achieve.state.got).length : 0;
  const lv = () => K.rpg?.level ? K.rpg.level() : 1;
  // slot: hat | face | neck . need(): 열렸나, hint: 여는 법
  const ITEMS = [
    { id: "cap", slot: "hat", icon: "🧢", t: ["학교 색 야구모자", "School-color cap"], need: () => true, hint: ["처음부터", "From the start"] },
    { id: "beanie", slot: "hat", icon: "🧶", t: ["털모자", "Beanie"], need: () => lv() >= 3, hint: ["레벨 3", "Level 3"] },
    { id: "bucket", slot: "hat", icon: "👒", t: ["벙거지", "Bucket hat"], need: () => got("photo10") || got("walk5k"), hint: ["업적 '캠퍼스 사진가' 또는 '만 보 채우기'", "Achievement 'Campus photographer' or 'Ten thousand steps'"] },
    { id: "catears", slot: "hat", icon: "🐱", t: ["고양이 귀 머리띠", "Cat ear headband"], need: () => got("cat20"), hint: ["업적 '캠퍼스 집사'", "Achievement 'Campus cat butler'"] },
    { id: "grad", slot: "hat", icon: "🎓", t: ["학사모", "Graduation cap"], need: () => lv() >= 15, hint: ["레벨 15", "Level 15"] },
    { id: "santa", slot: "hat", icon: "🎅", t: ["산타 모자", "Santa hat"], need: () => got("advent5"), hint: ["12월 어드벤트 달력 다섯 칸", "Open 5 advent calendar doors in December"] },
    { id: "crown", slot: "hat", icon: "👑", t: ["황금 왕관", "Golden crown"], need: () => got("gold5"), hint: ["황금 배지 다섯 개 모두", "All five golden badges"] },
    { id: "helmet", slot: "hat", icon: "⛑️", t: ["달리기 헬멧", "Racing helmet"], need: () => got("racegold"), hint: ["달리기 금메달", "A race gold medal"] },
    { id: "pawband", slot: "hat", icon: "🐾", t: ["발바닥 머리핀", "Paw hairpin"], need: () => got("hide6"), hint: ["업적 '고양이 탐정'", "Achievement 'Cat detective'"] },
    { id: "glasses", slot: "face", icon: "👓", t: ["동그란 안경", "Round glasses"], need: () => achN() >= 3, hint: ["업적 세 개", "Any 3 achievements"] },
    { id: "shades", slot: "face", icon: "🕶️", t: ["선글라스", "Sunglasses"], need: () => got("drive3k") || got("combo5"), hint: ["업적 '교내 드라이버' 또는 '콤보 장인'", "Achievement 'Campus driver' or 'Combo master'"] },
    { id: "mask", slot: "face", icon: "😷", t: ["마스크", "Face mask"], need: () => got("rain") || got("night"), hint: ["업적 '비 오는 날의 산책' 또는 '밤 산책자'", "Achievement 'Walking in the rain' or 'Night owl'"] },
    { id: "scarf", slot: "neck", icon: "🧣", t: ["학교 색 목도리", "School-color scarf"], need: () => got("streak3"), hint: ["사흘 연속 출석", "3-day login streak"] },
    { id: "medal", slot: "neck", icon: "🏅", t: ["메달 목걸이", "Medal necklace"], need: () => K.race && (K.race.state.medals.gold + K.race.state.medals.silver + K.race.state.medals.bronze) >= 3, hint: ["달리기 메달 세 개", "Any 3 race medals"] },
    { id: "lanyard", slot: "neck", icon: "🪪", t: ["학생증 목걸이", "Student ID lanyard"], need: () => achN() >= 10, hint: ["업적 열 개", "Any 10 achievements"] }
  ];
  const item = id => ITEMS.find(i => i.id === id);

  // 소품 메시: 머리 중심(몸통 좌표 y 1.65, 반지름 약 .12), 앞이 +z
  const mats = new Map();
  const mat = (c, extra) => { const k = c + (extra ? JSON.stringify(extra) : ""); if (!mats.has(k)) mats.set(k, new K.T.MeshStandardMaterial(Object.assign({ color: c, roughness: .7 }, extra || {}))); return mats.get(k); };
  function make(id) {
    const T = K.T, g = new T.Group(), add = (geo, c, x, y, z, extra) => { const m = new T.Mesh(geo, mat(c, extra)); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
    switch (id) {
      case "cap": add(new T.SphereGeometry(.135, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), C(), 0, 1.74, 0); { const b = add(new T.CylinderGeometry(.11, .11, .015, 16, 1, false, -Math.PI / 2, Math.PI), C(), 0, 1.745, .1); b.scale.set(1, 1, 1.1); } break;
      case "beanie": add(new T.SphereGeometry(.138, 16, 10, 0, Math.PI * 2, 0, Math.PI * .55), "#c4453c", 0, 1.72, 0); add(new T.SphereGeometry(.04, 8, 6), "#f2ede4", 0, 1.87, 0); add(new T.CylinderGeometry(.14, .14, .04, 16), "#a33a33", 0, 1.73, 0); break;
      case "bucket": add(new T.CylinderGeometry(.11, .135, .1, 16), "#cdb990", 0, 1.8, 0); add(new T.CylinderGeometry(.2, .2, .012, 20), "#bda97f", 0, 1.75, 0); break;
      case "catears": for (const s of [-1, 1]) { const e = add(new T.ConeGeometry(.045, .09, 4), "#2a2a2e", s * .075, 1.85, 0); e.rotation.z = -s * .25; } add(new T.TorusGeometry(.125, .008, 6, 20, Math.PI), "#2a2a2e", 0, 1.72, 0).rotation.z = 0; break;
      case "pawband": add(new T.SphereGeometry(.035, 8, 6), "#f08bb4", .09, 1.8, .05); for (const [x, y] of [[.06, 1.84], [.09, 1.85], [.12, 1.83]]) add(new T.SphereGeometry(.014, 6, 4), "#f08bb4", x, y, .06); break;
      case "grad": add(new T.CylinderGeometry(.13, .13, .07, 16), "#1b1b22", 0, 1.79, 0); add(new T.BoxGeometry(.32, .015, .32), "#1b1b22", 0, 1.83, 0); add(new T.CylinderGeometry(.006, .006, .14, 4), "#f3c04f", .14, 1.77, .14); break;
      case "santa": { const c = add(new T.ConeGeometry(.12, .3, 14), "#c8262f", .02, 1.86, -.02); c.rotation.z = -.35; add(new T.CylinderGeometry(.14, .14, .045, 16), "#f4f1ea", 0, 1.73, 0); add(new T.SphereGeometry(.04, 8, 6), "#f4f1ea", .11, 1.97, -.02); } break;
      case "crown": { const m = { metalness: .8, roughness: .25, emissive: "#4d3600" }; add(new T.CylinderGeometry(.115, .11, .07, 12, 1, true), "#f3c04f", 0, 1.83, 0, m).material.side = T.DoubleSide; for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; add(new T.ConeGeometry(.025, .06, 4), "#f3c04f", Math.sin(a) * .11, 1.89, Math.cos(a) * .11, m); } add(new T.SphereGeometry(.018, 8, 6), "#e0384a", 0, 1.84, .118, { emissive: "#5a0010" }); break; }
      case "helmet": add(new T.SphereGeometry(.145, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), "#f5f5f2", 0, 1.73, -.005, { roughness: .3 }); add(new T.BoxGeometry(.03, .02, .27), C(), 0, 1.873, 0); break;
      case "glasses": for (const s of [-1, 1]) add(new T.TorusGeometry(.03, .005, 6, 16), "#2b2b30", s * .048, 1.666, .125); add(new T.BoxGeometry(.03, .005, .005), "#2b2b30", 0, 1.67, .125); break;
      case "shades": add(new T.BoxGeometry(.17, .04, .012), "#111216", 0, 1.668, .124, { roughness: .15, metalness: .5 }); break;
      case "mask": add(new T.BoxGeometry(.16, .075, .03), "#eef1f4", 0, 1.6, .112); for (const x of [-1, 1]) add(new T.BoxGeometry(.006, .006, .12), "#dfe3e8", x * .1, 1.64, .05); break;
      case "scarf": add(new T.TorusGeometry(.1, .045, 8, 18), C2(), 0, 1.49, 0).rotation.x = Math.PI / 2; add(new T.BoxGeometry(.065, .2, .03), C2(), .06, 1.37, .13); break;
      case "medal": add(new T.TorusGeometry(.13, .006, 4, 20, Math.PI), "#3c6dd6", 0, 1.47, .02).rotation.x = Math.PI * .58; add(new T.CylinderGeometry(.04, .04, .01, 14), "#f3c04f", 0, 1.33, .15, { metalness: .8, roughness: .3 }).rotation.x = Math.PI / 2; break;
      case "lanyard": add(new T.TorusGeometry(.12, .006, 4, 20, Math.PI), C(), 0, 1.45, .02).rotation.x = Math.PI * .6; add(new T.BoxGeometry(.08, .11, .008), "#f7f7f4", 0, 1.3, .15); break;
    }
    g.name = "style-" + id; return g;
  }
  const worn = {}; // slot -> Group
  function apply() {
    const torso = K.player?.mesh?.userData?.torso; if (!torso) return;
    for (const slot of ["hat", "face", "neck"]) {
      const id = st[slot], cur = worn[slot];
      if (cur && cur.name === "style-" + id && cur.parent === torso) continue;
      if (cur) { cur.parent && cur.parent.remove(cur); delete worn[slot]; }
      if (id && item(id) && item(id).need()) { worn[slot] = make(id); torso.add(worn[slot]); }
    }
  }
  function wear(id) {
    const it = item(id); if (!it || !it.need()) return false;
    st[it.slot] = st[it.slot] === id ? "" : id; save(); apply(); K.emit("style", { id: st[it.slot] }); return true;
  }
  function open() {
    const card = document.getElementById("card"); if (!card) return;
    card.innerHTML = `<h2>👕 ${L("꾸미기", "Style")}</h2><div class="fact"><small>${L("업적과 기록으로 소품이 열린다. 누르면 쓰고, 한 번 더 누르면 벗는다.", "Unlock accessories with achievements and records. Tap to wear, tap again to take off.")}</small></div><div class="sty-grid"></div><div class="row"></div>`;
    const grid = card.querySelector(".sty-grid");
    for (const it of ITEMS) {
      const ok = it.need(), on = st[it.slot] === it.id, b = document.createElement("button");
      b.type = "button"; b.className = "sty" + (on ? " on" : "") + (ok ? "" : " lock"); b.disabled = !ok;
      const i = document.createElement("span"); i.textContent = ok ? it.icon : "🔒";
      const t = document.createElement("small"); t.textContent = ok ? L(...it.t) : L(...it.hint);
      b.append(i, t); b.onclick = () => { wear(it.id); open(); }; grid.append(b);
    }
    const row = card.querySelector(".row"), c = document.createElement("button"); c.type = "button"; c.id = "c-close"; c.className = "ghost"; c.textContent = L("닫기", "Close"); c.onclick = () => K.closeCard(); row.append(c);
    K.emit("stylecard", { card }); card.hidden = false;
  }
  // 새로 열린 소품 알림
  function notice() {
    let fresh = null;
    for (const it of ITEMS) if (it.need() && !st.seen[it.id]) { st.seen[it.id] = 1; if (it.id !== "cap") fresh = it; }
    save();
    if (fresh) K.toast(L(`👕 새 소품이 열렸다: ${fresh.t[0]} (👕 꾸미기)`, `👕 New accessory unlocked: ${fresh.t[1]} (👕 Style)`), true);
  }
  K.onBuilt(() => {
    const css = document.createElement("style");
    css.textContent = ".sty-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:8px;margin:8px 0;max-height:52vh;overflow:auto}"
      + ".sty{display:flex;flex-direction:column;align-items:center;gap:4px;padding:10px 6px;border-radius:10px;border:2px solid transparent;background:rgba(127,127,127,.14);color:inherit;cursor:pointer}"
      + ".sty span{font-size:26px;line-height:1}.sty small{font-size:11px;text-align:center;line-height:1.3}.sty.on{border-color:#f3c04f;background:rgba(243,192,79,.18)}.sty.lock{opacity:.55;cursor:default}";
    document.head.append(css);
    if (K.addButton) K.addButton("style", "👕", L("꾸미기", "Style"), open);
    setTimeout(() => { apply(); notice(); }, 600);
  });
  K.on("achieve", () => setTimeout(notice, 300)); K.on("levelup", () => setTimeout(notice, 300)); K.on("race", () => setTimeout(notice, 300));
  // 다른 모듈이 캐릭터 모양을 바꾸면(setLook) 다시 붙인다
  let chk = 0; K.onFrame(dt => { if ((chk += dt) < 1) return; chk = 0; if (Object.keys(worn).some(s => worn[s].parent !== K.player?.mesh?.userData?.torso) || ["hat", "face", "neck"].some(s => st[s] && !worn[s])) apply(); });
  K.style = { items: ITEMS, wear, open, apply, make, worn: () => ["hat", "face", "neck"].map(k => st[k]).filter(id => id && item(id) && item(id).need()), get state() { return st; } };
})();
