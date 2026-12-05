/* campus-style.js: 꾸미기. 업적(campus-achieve.js), 코인, 달리기 성과로 모자, 안경, 목도리 같은 소품을 연다.
   👕 단추나 캐릭터 꾸미기 창에서 고른다. 머리 소품(hat, face)은 userData.propAnchor(새 캐릭터 머리 틀) || torso,
   몸 소품(neck, back)은 userData.bodyAnchor(새 캐릭터 가슴 틀, 등 소품은 등판에 맞춘 backAnchor) || torso에 붙는다. 소품은 작은 메시 몇 개뿐(재질 공유).
   저장 "<학교id>.style" {hat, face, neck, back} . ITEMS 순서는 멀티 전송 번호라 뒤에만 더한다. API: K.style {items, wear(id), open()} . 이벤트 K.emit("style", {id}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".style";
  let st = { hat: "", face: "", neck: "", back: "", seen: {} }, fresh = true; try { const raw = localStorage.getItem(KEY); fresh = !raw; st = Object.assign(st, JSON.parse(raw || "{}")); } catch (e) {}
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
    { id: "lanyard", slot: "neck", icon: "🪪", t: ["학생증 목걸이", "Student ID lanyard"], need: () => achN() >= 10, hint: ["업적 열 개", "Any 10 achievements"] },
    // 2026-12 귀여운 소품: 대부분 처음부터 쓸 수 있다(꾸미기 자체가 재미가 되게)
    { id: "bear", slot: "hat", icon: "🐻", t: ["곰돌이 귀", "Bear ears"], need: () => true, hint: ["처음부터", "From the start"] },
    { id: "bunny", slot: "hat", icon: "🐰", t: ["토끼 귀", "Bunny ears"], need: () => true, hint: ["처음부터", "From the start"] },
    { id: "beret", slot: "hat", icon: "🎨", t: ["베레모", "Beret"], need: () => true, hint: ["처음부터", "From the start"] },
    { id: "ribbon", slot: "hat", icon: "🎀", t: ["큰 리본", "Big ribbon"], need: () => true, hint: ["처음부터", "From the start"] },
    { id: "flower", slot: "hat", icon: "🌼", t: ["꽃 머리핀", "Flower hairpin"], need: () => true, hint: ["처음부터", "From the start"] },
    { id: "phones", slot: "hat", icon: "🎧", t: ["헤드폰", "Headphones"], need: () => true, hint: ["처음부터", "From the start"] },
    { id: "sprout", slot: "hat", icon: "🌱", t: ["새싹", "Sprout"], need: () => true, hint: ["처음부터", "From the start"] },
    { id: "frog", slot: "hat", icon: "🐸", t: ["개구리 모자", "Frog hat"], need: () => lv() >= 2, hint: ["레벨 2", "Level 2"] },
    { id: "chick", slot: "hat", icon: "🐥", t: ["병아리 친구", "Chick buddy"], need: () => lv() >= 4, hint: ["레벨 4", "Level 4"] },
    { id: "straw", slot: "hat", icon: "👒", t: ["밀짚모자", "Straw hat"], need: () => lv() >= 3, hint: ["레벨 3", "Level 3"] },
    { id: "hearts", slot: "face", icon: "😍", t: ["하트 안경", "Heart glasses"], need: () => true, hint: ["처음부터", "From the start"] },
    { id: "bandaid", slot: "face", icon: "🩹", t: ["볼 반창고", "Cheek bandage"], need: () => true, hint: ["처음부터", "From the start"] },
    { id: "bowtie", slot: "neck", icon: "🎀", t: ["나비넥타이", "Bow tie"], need: () => true, hint: ["처음부터", "From the start"] },
    { id: "backpack", slot: "back", icon: "🎒", t: ["학교 색 백팩", "School-color backpack"], need: () => true, hint: ["처음부터", "From the start"] },
    { id: "tote", slot: "back", icon: "👜", t: ["에코백", "Tote bag"], need: () => true, hint: ["처음부터", "From the start"] },
    { id: "bearpack", slot: "back", icon: "🧸", t: ["곰인형 가방", "Teddy backpack"], need: () => lv() >= 3, hint: ["레벨 3", "Level 3"] },
    { id: "wings", slot: "back", icon: "🪽", t: ["천사 날개", "Angel wings"], need: () => lv() >= 6, hint: ["레벨 6", "Level 6"] },
    { id: "guitar", slot: "back", icon: "🎸", t: ["기타 가방", "Guitar case"], need: () => lv() >= 5, hint: ["레벨 5", "Level 5"] },
    // 외투(outer): 새 캐릭터는 입은 상의를 한 겹 부풀린 껍질로 감싼다(campus-avatar.js). c 색, t 두께(m), 옛 인형에는 안 보인다
    { id: "padding", slot: "outer", icon: "🧥", t: ["검은 패딩", "Black puffer"], outer: { c: "#24272e", t: .03 }, need: () => true, hint: ["처음부터", "From the start"] },
    { id: "whitepad", slot: "outer", icon: "☁️", t: ["흰 패딩", "White puffer"], outer: { c: "#eef0f2", t: .03 }, need: () => true, hint: ["처음부터", "From the start"] },
    { id: "coat", slot: "outer", icon: "🧥", t: ["낙타색 코트", "Camel coat"], outer: { c: "#b48a5c", t: .014 }, need: () => true, hint: ["처음부터", "From the start"] },
    { id: "fleece", slot: "outer", icon: "🐑", t: ["뽀글이 후리스", "Fleece jacket"], outer: { c: "#efe7d6", t: .022 }, need: () => true, hint: ["처음부터", "From the start"] },
    { id: "cardigan", slot: "outer", icon: "🧶", t: ["가디건", "Cardigan"], outer: { c: "#7f93ad", t: .009 }, need: () => true, hint: ["처음부터", "From the start"] },
    { id: "windbreaker", slot: "outer", icon: "🌬️", t: ["학교 색 바람막이", "School-color windbreaker"], outer: { c: "school", t: .012 }, need: () => lv() >= 2, hint: ["레벨 2", "Level 2"] },
    // 2026-12 재미있는 복장: 캠퍼스 생활(실험실, 밤샘, 축제, 비, 겨울)에서 고른 것. 뒤에만 더한다(번호가 멀티 전송 값)
    { id: "dino", slot: "hat", icon: "🦖", t: ["공룡 모자", "Dino hood"], need: () => lv() >= 2, hint: ["레벨 2", "Level 2"] },
    { id: "earmuffs", slot: "hat", icon: "🎀", t: ["털 귀마개", "Fluffy earmuffs"], need: () => true, hint: ["처음부터", "From the start"] },
    { id: "antlers", slot: "hat", icon: "🦌", t: ["루돌프 뿔", "Reindeer antlers"], need: () => new Date().getMonth() === 11 || got("advent5"), hint: ["12월 또는 어드벤트 달력 다섯 칸", "December, or 5 advent calendar doors"] },
    { id: "umbrella", slot: "hat", icon: "☂️", t: ["우산 모자", "Umbrella hat"], need: () => got("rain") || lv() >= 3, hint: ["업적 '비 오는 날의 산책' 또는 레벨 3", "Achievement 'Walking in the rain' or Level 3"] },
    { id: "glowband", slot: "hat", icon: "✨", t: ["축제 야광 머리띠", "Festival glow headband"], need: () => got("night") || lv() >= 5, hint: ["업적 '밤 산책자' 또는 레벨 5", "Achievement 'Night owl' or Level 5"] },
    { id: "sleepmask", slot: "hat", icon: "😴", t: ["밤샘 수면안대", "All-nighter sleep mask"], need: () => true, hint: ["처음부터", "From the start"] },
    { id: "groucho", slot: "face", icon: "🥸", t: ["변장 안경", "Disguise glasses"], need: () => true, hint: ["처음부터", "From the start"] },
    { id: "goggles", slot: "face", icon: "🥽", t: ["실험 보안경", "Lab goggles"], need: () => true, hint: ["처음부터", "From the start"] },
    { id: "camera", slot: "neck", icon: "📷", t: ["목걸이 카메라", "Neck camera"], need: () => got("photo10") || lv() >= 2, hint: ["업적 '캠퍼스 사진가' 또는 레벨 2", "Achievement 'Campus photographer' or Level 2"] },
    { id: "cape", slot: "back", icon: "🦸", t: ["학교 색 망토", "School-color cape"], need: () => lv() >= 4, hint: ["레벨 4", "Level 4"] },
    { id: "turtle", slot: "back", icon: "🐢", t: ["거북이 등껍질 가방", "Turtle shell backpack"], need: () => true, hint: ["처음부터", "From the start"] },
    { id: "balloon", slot: "back", icon: "🎈", t: ["풍선", "Balloon"], need: () => true, hint: ["처음부터", "From the start"] },
    { id: "labcoat", slot: "outer", icon: "🥼", t: ["실험 가운", "Lab coat"], outer: { c: "#f6f7f9", t: .013 }, need: () => true, hint: ["처음부터", "From the start"] },
    { id: "neon", slot: "outer", icon: "🦺", t: ["형광 점퍼", "Neon jacket"], outer: { c: "#d6ef3c", t: .02 }, need: () => true, hint: ["처음부터", "From the start"] },
    { id: "pinkpad", slot: "outer", icon: "🌸", t: ["분홍 패딩", "Pink puffer"], outer: { c: "#f4b6c8", t: .03 }, need: () => true, hint: ["처음부터", "From the start"] }
  ];
  // 세계(학교)마다 시대 소품: SCHOOL.style = {hide:[id], items:[{id, slot, icon, t, need, hint, build(add, T, ctx), cover, outer}], start:[id]}
  // build는 make와 같은 좌표(머리 중심 y 1.65, 앞 +z)로 메시를 더한다. cover: 머리를 눌러 담는 모자. 번호가 멀티 전송 값이라 같은 세계 안에서는 순서를 지킨다.
  const SS = window.SCHOOL.style || {};
  if (SS.hide) for (let i = ITEMS.length - 1; i >= 0; i--) if (SS.hide.includes(ITEMS[i].id)) ITEMS.splice(i, 1);
  for (const it of SS.items || []) if (it && it.id && !ITEMS.some(i => i.id === it.id)) ITEMS.push(Object.assign({ need: () => true, hint: ["처음부터", "From the start"] }, it));
  const SLOTS = ["hat", "face", "neck", "back", "outer"];
  if (fresh && SS.start) for (const id of SS.start) { const it = ITEMS.find(i => i.id === id); if (it) st[it.slot] = id; }
  const anchorFor = (ud, slot) => ud && ((slot === "back" ? ud.backAnchor || ud.bodyAnchor : slot === "neck" || slot === "outer" ? ud.bodyAnchor : slot === "hat" ? ud.hatAnchor || ud.propAnchor : ud.propAnchor) || ud.torso);
  const item = id => ITEMS.find(i => i.id === id);

  // 소품 메시: 머리 중심(몸통 좌표 y 1.65, 반지름 약 .12), 앞이 +z
  const mats = new Map();
  const mat = (c, extra) => { const k = c + (extra ? JSON.stringify(extra) : ""); if (!mats.has(k)) mats.set(k, new K.T.MeshStandardMaterial(Object.assign({ color: c, roughness: .7 }, extra || {}))); return mats.get(k); };
  // 가방 멜빵: 등 틀(backAnchor)은 등판에 맞춰 앞뒤로 움직이므로 가슴 앞까지 내려오는 끈은 떠 보인다. 어깨 위로만 넘긴다.
  const straps = (add, c, xs) => { for (const x of xs || [-1, 1]) add(new K.T.BoxGeometry(.03, .018, .17), c, x * .085, 1.455, -.05); };
  function make(id) {
    const T = K.T, g = new T.Group(), add = (geo, c, x, y, z, extra) => { const m = new T.Mesh(geo, mat(c, extra)); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
    const own = item(id);
    if (own && own.build) own.build(add, T, { C, C2, mat, straps });
    else switch (id) {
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
      case "bear": for (const x of [-1, 1]) { add(new T.SphereGeometry(.048, 12, 8), "#8a5a3c", x * .1, 1.8, -.01).scale.set(1, 1, .55); add(new T.SphereGeometry(.026, 10, 6), "#e8b9a0", x * .1, 1.8, .012).scale.set(1, 1, .4); } add(new T.TorusGeometry(.125, .008, 6, 20, Math.PI), "#6b4430", 0, 1.72, 0); break;
      case "bunny": for (const x of [-1, 1]) { const e = add(new T.CapsuleGeometry(.028, .14, 4, 10), "#fbf7f2", x * .05, 1.9, -.01); e.rotation.z = -x * .18; e.scale.set(1, 1, .6); const i = add(new T.CapsuleGeometry(.014, .1, 4, 8), "#f6b9c9", x * .05, 1.9, .006); i.rotation.z = -x * .18; i.scale.set(1, 1, .4); } add(new T.TorusGeometry(.125, .008, 6, 20, Math.PI), "#f6b9c9", 0, 1.72, 0); break;
      case "beret": { const b = add(new T.SphereGeometry(.15, 18, 10), "#b23a48", -.02, 1.765, -.01); b.scale.set(1, .32, 1); b.rotation.z = .18; add(new T.CylinderGeometry(.008, .008, .03, 6), "#b23a48", -.03, 1.82, 0); } break;
      case "ribbon": for (const x of [-1, 1]) { const w = add(new T.ConeGeometry(.045, .08, 4), "#f06292", x * .045 + .07, 1.8, .03); w.rotation.z = x * Math.PI / 2; } add(new T.SphereGeometry(.02, 8, 6), "#d84c7e", .07, 1.8, .035); break;
      case "flower": for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; add(new T.SphereGeometry(.022, 8, 6), "#fff6fb", .095 + Math.cos(a) * .028, 1.76 + Math.sin(a) * .028, .06).scale.set(1, 1, .5); } add(new T.SphereGeometry(.018, 8, 6), "#f5c542", .095, 1.76, .068); break;
      case "phones": add(new T.TorusGeometry(.14, .013, 6, 22, Math.PI), "#2b2e36", 0, 1.67, 0); for (const x of [-1, 1]) { const c = add(new T.CylinderGeometry(.045, .045, .035, 16), C(), x * .135, 1.65, 0); c.rotation.z = Math.PI / 2; } break;
      case "sprout": add(new T.CylinderGeometry(.006, .006, .07, 5), "#4c9a3a", 0, 1.81, 0); for (const x of [-1, 1]) { const l = add(new T.SphereGeometry(.03, 8, 6), "#6cc04a", x * .03, 1.85, 0); l.scale.set(1, .45, .7); l.rotation.z = x * .5; } break;
      case "frog": { const h = add(new T.SphereGeometry(.145, 16, 10, 0, Math.PI * 2, 0, Math.PI * .55), "#7bc96f", 0, 1.715, 0); h.scale.set(1, .95, 1); for (const x of [-1, 1]) { add(new T.SphereGeometry(.04, 10, 8), "#fbfbf6", x * .06, 1.85, .07); add(new T.SphereGeometry(.018, 8, 6), "#1d1d1f", x * .06, 1.855, .105); } } break;
      case "chick": { add(new T.SphereGeometry(.06, 12, 10), "#ffd84d", 0, 1.83, 0); add(new T.SphereGeometry(.04, 10, 8), "#ffd84d", 0, 1.9, .02); const b = add(new T.ConeGeometry(.012, .025, 4), "#f08a24", 0, 1.9, .065); b.rotation.x = Math.PI / 2; for (const x of [-1, 1]) add(new T.SphereGeometry(.007, 6, 4), "#1d1d1f", x * .016, 1.91, .055); } break;
      case "straw": add(new T.CylinderGeometry(.1, .13, .09, 16), "#e2c47a", 0, 1.79, 0); add(new T.CylinderGeometry(.24, .24, .012, 24), "#e8cd88", 0, 1.75, 0); add(new T.CylinderGeometry(.131, .131, .025, 16), "#d0505a", 0, 1.765, 0); break;
      case "hearts": for (const x of [-1, 1]) for (const k of [-1, 1]) add(new T.SphereGeometry(.022, 8, 6), "#ff4f8b", x * .048 + k * .013, 1.674, .127, { roughness: .3 }).scale.set(1, 1, .4); for (const x of [-1, 1]) { const t = add(new T.ConeGeometry(.031, .035, 4), "#ff4f8b", x * .048, 1.652, .127, { roughness: .3 }); t.rotation.z = Math.PI; t.scale.set(1, 1, .4); } break;
      case "bandaid": { const b = add(new T.BoxGeometry(.05, .018, .006), "#f1c9a5", .06, 1.615, .12); b.rotation.z = .5; } break;
      case "bowtie": for (const x of [-1, 1]) { const w = add(new T.ConeGeometry(.03, .05, 4), "#c0392b", x * .025, 1.47, .1); w.rotation.z = x * Math.PI / 2; } add(new T.SphereGeometry(.013, 8, 6), "#962d22", 0, 1.47, .105); break;
      case "backpack": add(new T.BoxGeometry(.24, .28, .11), C(), 0, 1.28, -.17); add(new T.BoxGeometry(.18, .1, .04), C2(), 0, 1.2, -.235); straps(add, "#2b2e36"); break;
      case "tote": { const b = add(new T.BoxGeometry(.04, .24, .2), "#efe6cf", .2, 1.1, 0); b.rotation.z = -.08; add(new T.TorusGeometry(.12, .007, 4, 16, Math.PI), "#efe6cf", .17, 1.24, 0).rotation.y = Math.PI / 2; add(new T.BoxGeometry(.045, .06, .08), C(), .2, 1.1, 0); } break;
      case "bearpack": { add(new T.SphereGeometry(.12, 14, 10), "#b07a52", 0, 1.26, -.2).scale.set(1, 1.05, .8); add(new T.SphereGeometry(.09, 14, 10), "#b07a52", 0, 1.43, -.2); for (const x of [-1, 1]) add(new T.SphereGeometry(.035, 8, 6), "#b07a52", x * .07, 1.51, -.2); add(new T.SphereGeometry(.03, 8, 6), "#e7c9a8", 0, 1.41, -.27); straps(add, "#6b4430"); } break;
      case "wings": for (const x of [-1, 1]) { const w = add(new T.SphereGeometry(.14, 12, 8), "#fbfbff", x * .14, 1.36, -.2); w.scale.set(1, .6, .22); w.rotation.z = x * .5; } break;
      case "guitar": { const b = add(new T.CapsuleGeometry(.11, .3, 4, 12), "#2f2a2a", .03, 1.25, -.17); b.rotation.z = .35; b.scale.set(1, 1, .45); straps(add, "#2b2e36", [-1]); } break;
      case "dino": { add(new T.SphereGeometry(.146, 16, 10, 0, Math.PI * 2, 0, Math.PI * .5), "#6fbf5a", 0, 1.73, -.005); for (let i = 0; i < 5; i++) { const a = -.2 + i * .42, c = add(new T.ConeGeometry(.03, .075, 4), "#f2a33a", 0, 1.73 + .143 * Math.cos(a), -.005 - .143 * Math.sin(a)); c.rotation.x = -a; } for (let i = -2; i <= 2; i++) { const a = i * .2, t = add(new T.ConeGeometry(.01, .022, 4), "#fbfbf6", Math.sin(a) * .145, 1.722, Math.cos(a) * .145 - .005); t.rotation.x = Math.PI; } for (const x of [-1, 1]) { add(new T.SphereGeometry(.026, 10, 8), "#fbfbf6", x * .055, 1.845, .095); add(new T.SphereGeometry(.012, 8, 6), "#1d1d1f", x * .055, 1.848, .117); } } break;
      case "earmuffs": add(new T.TorusGeometry(.14, .011, 6, 22, Math.PI), "#f3a6be", 0, 1.66, 0); for (const x of [-1, 1]) add(new T.SphereGeometry(.058, 12, 10), "#fdf0f3", x * .138, 1.65, 0).scale.set(.62, 1, 1); break;
      case "antlers": add(new T.TorusGeometry(.125, .008, 6, 20, Math.PI), "#6b4430", 0, 1.72, 0); for (const x of [-1, 1]) { const b = add(new T.CylinderGeometry(.01, .014, .17, 6), "#9a6b45", x * .08, 1.87, -.01); b.rotation.z = -x * .3; const c = add(new T.CylinderGeometry(.007, .009, .075, 6), "#9a6b45", x * .118, 1.9, -.01); c.rotation.z = -x * 1.05; const d = add(new T.CylinderGeometry(.006, .008, .06, 6), "#9a6b45", x * .062, 1.925, -.01); d.rotation.z = x * .45; } break;
      case "umbrella": { add(new T.TorusGeometry(.128, .008, 6, 22), "#4a4a50", 0, 1.74, 0).rotation.x = Math.PI / 2; add(new T.CylinderGeometry(.006, .006, .14, 5), "#d9d9d9", 0, 1.83, 0); for (let i = 0; i < 6; i++) add(new T.ConeGeometry(.27, .1, 2, 1, true, i * Math.PI / 3, Math.PI / 3), i % 2 ? "#ffffff" : C(), 0, 1.94, 0, { side: T.DoubleSide }); add(new T.SphereGeometry(.016, 8, 6), C(), 0, 2.0, 0); } break;
      case "glowband": { add(new T.TorusGeometry(.125, .008, 6, 20, Math.PI), "#26262c", 0, 1.72, 0); const glow = c => ({ emissive: c, emissiveIntensity: 1.1, roughness: .4 }); for (const x of [-1, 1]) { const s = add(new T.CylinderGeometry(.004, .004, .09, 4), "#26262c", x * .065, 1.86, 0); s.rotation.z = -x * .3; const c = x < 0 ? "#ff5fb0" : "#59e1ff"; add(new T.OctahedronGeometry(.032), c, x * .08, 1.92, 0, glow(c)).scale.set(1, 1, .45); } } break;
      case "sleepmask": { add(new T.TorusGeometry(.126, .006, 6, 24), "#2b2e45", 0, 1.712, -.004).rotation.x = Math.PI / 2; add(new T.BoxGeometry(.15, .05, .024), "#3d4270", 0, 1.715, .13); for (const x of [-1, 1]) add(new T.TorusGeometry(.017, .004, 4, 10, Math.PI), "#fbfbf6", x * .036, 1.721, .143).rotation.z = Math.PI; } break;
      case "groucho": { for (const s of [-1, 1]) { add(new T.TorusGeometry(.033, .008, 6, 16), "#1b1b1f", s * .048, 1.666, .128); const b = add(new T.BoxGeometry(.06, .016, .016), "#1b1b1f", s * .048, 1.712, .124); b.rotation.z = s * .12; const m = add(new T.CapsuleGeometry(.012, .04, 4, 8), "#1b1b1f", s * .027, 1.596, .138); m.rotation.z = s * 1.25; } add(new T.BoxGeometry(.03, .006, .006), "#1b1b1f", 0, 1.668, .128); add(new T.SphereGeometry(.03, 12, 10), "#f2a48f", 0, 1.627, .148).scale.set(1, 1.1, 1); } break;
      case "goggles": { const l = add(new T.BoxGeometry(.18, .056, .03), "#bfe8ff", 0, 1.668, .13, { transparent: true, opacity: .35, roughness: .1, depthWrite: false }); l.castShadow = false; for (const y of [-1, 1]) add(new T.BoxGeometry(.186, .008, .036), "#f2c230", 0, 1.668 + y * .029, .13); add(new T.TorusGeometry(.135, .007, 4, 24), "#3a3a3a", 0, 1.668, 0).rotation.x = Math.PI / 2; } break;
      case "camera": { add(new T.TorusGeometry(.12, .005, 4, 20, Math.PI), "#1b1b1f", 0, 1.45, .02).rotation.x = Math.PI * .6; add(new T.BoxGeometry(.09, .06, .045), "#2b2e36", 0, 1.31, .155); const l = add(new T.CylinderGeometry(.022, .022, .03, 14), "#111216", 0, 1.31, .19, { roughness: .2, metalness: .4 }); l.rotation.x = Math.PI / 2; add(new T.BoxGeometry(.026, .012, .02), "#d9dde2", -.025, 1.346, .155); add(new T.SphereGeometry(.008, 6, 4), "#e0453a", .03, 1.343, .16); } break;
      case "cape": { const c = add(new T.CylinderGeometry(.15, .26, .46, 12, 1, true, Math.PI - .85, 1.7), C(), 0, 1.22, .01, { side: T.DoubleSide }); c.scale.z = .9; } break;
      case "turtle": { const d = add(new T.SphereGeometry(.15, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), "#5f9e4a", 0, 1.27, -.13); d.rotation.x = -Math.PI / 2; d.scale.set(1, .62, 1.15); add(new T.TorusGeometry(.15, .016, 6, 22), "#e3c98a", 0, 1.27, -.125).scale.set(1, 1.15, 1); for (const [x, y, z] of [[0, 1.27, -.225], [-.07, 1.34, -.205], [.07, 1.34, -.205], [-.07, 1.2, -.205], [.07, 1.2, -.205]]) add(new T.SphereGeometry(.042, 8, 6), "#3f7a33", x, y, z).scale.set(1, 1, .3); straps(add, "#6b4f35"); } break;
      case "balloon": { const s = add(new T.CylinderGeometry(.002, .002, .72, 3), "#e8e8e8", .13, 1.66, -.2); s.rotation.set(-.11, 0, -.083); add(new T.SphereGeometry(.11, 14, 10), "#ff5a6e", .16, 2.14, -.24, { roughness: .3 }).scale.set(1, 1.15, 1); add(new T.ConeGeometry(.014, .022, 6), "#ff5a6e", .16, 2.015, -.24); } break;
      case "lanyard": add(new T.TorusGeometry(.12, .006, 4, 20, Math.PI), C(), 0, 1.45, .02).rotation.x = Math.PI * .6; add(new T.BoxGeometry(.08, .11, .008), "#f7f7f4", 0, 1.3, .15); break;
    }
    // 외투는 표시만 남기고(그리기는 campus-avatar.js가 몸에 맞춰서) 색을 알려 준다
    const it = item(id); if (it && it.outer) g.userData.outer = { c: it.outer.c === "school" ? C() : it.outer.c, t: it.outer.t };
    g.name = "style-" + id; return g;
  }
  const worn = {}; // slot -> Group
  function apply() {
    const ud = K.player?.mesh?.userData; if (!anchorFor(ud, "hat")) return; // 새 캐릭터(campus-avatar.js)를 입으면 그 머리, 가슴 틀
    for (const slot of SLOTS) {
      const id = st[slot], cur = worn[slot], torso = anchorFor(ud, slot);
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
  let chk = 0; K.onFrame(dt => { if ((chk += dt) < .5) return; chk = 0; const ud = K.player?.mesh?.userData; if (Object.keys(worn).some(s => worn[s].parent !== anchorFor(ud, s)) || SLOTS.some(s => st[s] && !worn[s])) apply(); });
  K.style = { items: ITEMS, slots: SLOTS, wear, open, apply, make, anchorFor, item, worn: () => SLOTS.map(k => st[k]).filter(id => id && item(id) && item(id).need()), get state() { return st; } };
})();
