/* campus-garden.js: 캠퍼스 텃밭. 기숙사 옆(없으면 시작 자리 가까이) 빈 땅에 네 칸짜리 텃밭이 있다. 옆에서 E(또는 🎮 놀거리)로 연다.
   코인으로 씨앗을 사서 심으면 실제 시간으로 자란다(상추 1시간부터 호박 24시간까지). 물을 주면(칸마다 2시간에 한 번) 조금 빨리 자란다.
   다 자라면 거둬서 코인과 XP. 나무 틀과 흙 판, 줄기 InstancedMesh 하나, 열매 InstancedMesh 하나(그리기 호출 4번), 100m 밖에서는 숨긴다.
   저장 "<학교id>.garden" {tiles:[{c, t0, w, lw}|null x4], harvest, kinds:{id:개수}} . API: K.garden {open(), plant(i,c), water(i), harvest(i), progress(i), pos, state, CROPS} . 이벤트 K.emit("harvest", {c}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), SID = window.SCHOOL.id, KEY = SID + ".garden", HOUR = 36e5;
  // [id, 아이콘, 이름, 영어, 시간, 씨앗 값, 거둘 때 코인, XP, 열매 색]
  const CROPS = [["lettuce", "🥬", "상추", "Lettuce", 1, 1, 3, 15, "#6fbf4a"], ["radish", "🌱", "열무", "Young radish", 3, 2, 5, 30, "#9fd36a"], ["tomato", "🍅", "방울토마토", "Cherry tomatoes", 6, 3, 8, 50, "#e0402f"],
    ["sunflower", "🌻", "해바라기", "Sunflower", 12, 3, 10, 80, "#f4c430"], ["pumpkin", "🎃", "호박", "Pumpkin", 24, 5, 18, 150, "#e8822a"]];
  let st = { tiles: [null, null, null, null], harvest: 0, kinds: {} }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  const wallet = () => (K.gacha ? K.gacha.wallet() : 0);
  const crop = id => CROPS.find(c => c[0] === id);
  let g = null, stems = null, fruits = null, px = 0, pz = 0, yaw = 0, tick = 0;
  const OFF = [[-.7, -.7], [.7, -.7], [-.7, .7], [.7, .7]];
  function progress(i) { const t = st.tiles[i]; if (!t) return 0; const c = crop(t.c); return c ? Math.min(1, (Date.now() - t.t0) / (c[4] * HOUR) + (t.w || 0) * .15) : 0; }
  function spot() {
    const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647, r = seeded(97 + SID.length * 131);
    const dorms = K.buildings.filter(B => B.b.in && B.b.k === "dorm");
    if (K.openSpot) for (const B of dorms.concat(K.buildings.filter(B => B.b.in).slice(0, 3))) { const p = K.openSpot(B, r, 5, 10); if (p && !(K.roadAt && K.roadAt(p[0], p[1]))) return p; }
    const s = window.SCHOOL.start || [0, 0]; return [s[0] - 14, s[1] + 10];
  }
  function build() {
    const T = K.T; [px, pz] = spot(); yaw = 0; g = new T.Group(); g.name = "campus-garden";
    const soil = new T.Mesh(new T.BoxGeometry(3.2, .22, 3.2), new T.MeshLambertMaterial({ color: "#5a3f2a" })); soil.position.y = .11; soil.receiveShadow = true; g.add(soil);
    const rim = new T.Mesh(new T.BoxGeometry(3.6, .3, 3.6), new T.MeshLambertMaterial({ color: "#8a6a48" })); rim.position.y = .1; g.add(rim); soil.position.y = .16; // 나무 틀 위로 흙이 살짝 낮게
    stems = new T.InstancedMesh(new T.CylinderGeometry(.05, .07, 1, 6), new T.MeshLambertMaterial({ color: "#3f8a3a" }), 4);
    fruits = new T.InstancedMesh(new T.SphereGeometry(.22, 10, 8), new T.MeshLambertMaterial({ color: "#ffffff" }), 4);
    g.add(stems, fruits); g.position.set(px, K.hAt(px, pz), pz); K.scene.add(g); refresh();
  }
  function refresh() {
    if (!g) return; const T = K.T, M = new T.Matrix4(), C = new T.Color();
    for (let i = 0; i < 4; i++) {
      const t = st.tiles[i], c = t && crop(t.c), p = progress(i), [ox, oz] = OFF[i];
      if (!c) { M.makeScale(0, 0, 0); stems.setMatrixAt(i, M); fruits.setMatrixAt(i, M); continue; }
      const h = .15 + p * (c[0] === "sunflower" ? 1.6 : c[0] === "pumpkin" ? .35 : .6);
      M.makeScale(1, h, 1).setPosition(ox, .22 + h / 2, oz); stems.setMatrixAt(i, M);
      const fs = p < .3 ? .25 : p < 1 ? .5 + p * .4 : c[0] === "pumpkin" ? 1.8 : 1.1;
      M.makeScale(fs, fs * (c[0] === "lettuce" || c[0] === "radish" ? .6 : 1), fs).setPosition(ox, .22 + (c[0] === "pumpkin" ? .2 : h), oz); fruits.setMatrixAt(i, M);
      fruits.setColorAt(i, C.set(p >= 1 ? c[8] : "#7fbf5a"));
    }
    stems.instanceMatrix.needsUpdate = fruits.instanceMatrix.needsUpdate = true; if (fruits.instanceColor) fruits.instanceColor.needsUpdate = true;
  }
  const near = () => g && Math.hypot(K.player.pos.x - px, K.player.pos.z - pz) < 3.6;
  function plant(i, id) {
    const c = crop(id); if (!c || st.tiles[i]) return false;
    if (wallet() < c[5]) { K.toast(L(`🪙 씨앗 값이 모자라다 (${wallet()}/${c[5]})`, `🪙 Not enough coins for seeds (${wallet()}/${c[5]})`)); return false; }
    if (K.gacha) K.gacha.give(-c[5]); st.tiles[i] = { c: id, t0: Date.now(), w: 0, lw: 0 }; save(); refresh();
    K.toast(L(`${c[1]} ${c[2]} 씨앗을 심었다. 약 ${c[4]}시간 뒤에 거둔다`, `${c[1]} Planted ${c[3].toLowerCase()}. Ready in about ${c[4]} h`)); K.audio?.blip?.(440, .05); return true;
  }
  function water(i) {
    const t = st.tiles[i]; if (!t || progress(i) >= 1) return false;
    if (Date.now() - (t.lw || 0) < 2 * HOUR) { K.toast(L("💧 흙이 아직 촉촉하다. 조금 있다가 주자.", "💧 The soil is still damp. Water it a bit later.")); return false; }
    t.lw = Date.now(); t.w = Math.min(3, (t.w || 0) + 1); save(); refresh(); K.rpg.addXP(3, L("물주기", "Watering"));
    K.toast(L("💧 물을 줬다. 쑥쑥 자란다", "💧 Watered. It perks right up")); return true;
  }
  function harvest(i) {
    const t = st.tiles[i], c = t && crop(t.c); if (!c || progress(i) < 1) return false;
    st.tiles[i] = null; st.harvest++; st.kinds[c[0]] = (st.kinds[c[0]] || 0) + 1; save(); refresh();
    if (K.gacha) K.gacha.give(c[6]); K.rpg.addXP(c[7], L("텃밭", "Garden"));
    K.toast(L(`${c[1]} ${c[2]} 수확! 코인 ${c[6]}개, +${c[7]} XP`, `${c[1]} Harvested ${c[3].toLowerCase()}! ${c[6]} coins, +${c[7]} XP`), true);
    K.audio?.tune([[523, 0, .08], [659, 80, .08], [784, 160, .2]]); K.emit("harvest", { c: c[0] }); return true;
  }
  function fmt(ms) { const m = Math.max(1, Math.ceil(ms / 6e4)); return m >= 60 ? L(`${Math.floor(m / 60)}시간 ${m % 60}분`, `${Math.floor(m / 60)}h ${m % 60}m`) : L(`${m}분`, `${m} min`); }
  function open(sel) {
    const card = document.getElementById("card"); if (!card) return;
    const here = near(), d = g ? Math.round(Math.hypot(K.player.pos.x - px, K.player.pos.z - pz) / 10) * 10 : 0;
    card.innerHTML = `<h2>🌱 ${L("캠퍼스 텃밭", "Campus garden")}</h2><div class="fact">${here ? L(`가진 코인 ${wallet()}개. 칸을 골라 심고, 물 주고, 거두자.`, `You have ${wallet()} coins. Pick a plot to plant, water or harvest.`) : L(`텃밭은 여기서 약 ${d}m. 옆에 가야 돌볼 수 있다.`, `The garden is about ${d} m away. Go next to it to tend it.`)}</div><div class="gd-grid"></div><div class="gd-seeds"></div><div class="fact"><small>${L(`지금까지 ${st.harvest}번 거뒀다`, `Harvested ${st.harvest} times so far`)}</small></div><div class="row"></div>`;
    const grid = card.querySelector(".gd-grid");
    for (let i = 0; i < 4; i++) {
      const t = st.tiles[i], c = t && crop(t.c), p = progress(i), b = document.createElement("button"); b.type = "button"; b.className = "gd-t" + (sel === i ? " on" : "") + (p >= 1 ? " ripe" : "");
      if (!c) b.textContent = L("빈 칸 +", "Empty +");
      else { const left = c[4] * HOUR * (1 - p); b.innerHTML = "<b></b><small></small>"; b.querySelector("b").textContent = `${c[1]} ${L(c[2], c[3])}`; b.querySelector("small").textContent = p >= 1 ? L("다 자랐다! 거두기", "Ripe! Harvest") : L(`${Math.floor(p * 100)}%, 약 ${fmt(left)}`, `${Math.floor(p * 100)}%, about ${fmt(left)}`); }
      b.disabled = !here;
      b.onclick = () => { if (!c) return open(i); if (p >= 1) harvest(i); else water(i); open(); };
      grid.append(b);
    }
    if (here && sel != null && !st.tiles[sel]) {
      const seeds = card.querySelector(".gd-seeds");
      CROPS.forEach(c => { const b = document.createElement("button"); b.type = "button"; b.className = "gd-s"; b.textContent = `${c[1]} ${L(c[2], c[3])} 🪙${c[5]}, ${c[4]}h`; b.disabled = wallet() < c[5]; b.onclick = () => { plant(sel, c[0]); open(); }; seeds.append(b); });
    }
    const x = document.createElement("button"); x.type = "button"; x.id = "c-close"; x.className = "ghost"; x.textContent = L("닫기", "Close"); x.onclick = () => K.closeCard(); card.querySelector(".row").append(x);
    card.hidden = false;
  }
  K.onBuilt(() => {
    build();
    const css = document.createElement("style");
    css.textContent = ".gd-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:6px;margin:8px 0}#hud #card .gd-t{display:flex;flex-direction:column;align-items:flex-start;justify-content:center;min-height:56px;padding:6px 8px;background:#3b2c20;color:#f3ebe0;border:2px solid #6b4e36;box-shadow:none;text-align:left}#hud #card .gd-t.on{border-color:#ffd447}#hud #card .gd-t.ripe{border-color:#7cff8a}#hud #card .gd-t small{font-size:11px;opacity:.85}.gd-seeds{display:flex;flex-wrap:wrap;gap:6px}#hud #card .gd-s{min-height:0;padding:6px 8px;font-size:12px;background:#24313f;color:#e8eef5;border:1px solid #3e5368;box-shadow:none}";
    document.head.append(css);
    if (K.fun) K.fun.add({ id: "garden", icon: "🌱", t: ["캠퍼스 텃밭", "Campus garden"], d: ["씨앗 심고 실제 시간으로 키우기", "Plant seeds that grow in real time"], fn: () => open(), badge: () => { const r = st.tiles.filter((t, i) => t && progress(i) >= 1).length; return r ? L(`${r}칸 수확`, `${r} ripe`) : ""; } });
    (K.helpLines = K.helpLines || []).push(L("🌱 캠퍼스 텃밭: 기숙사 옆 텃밭에서 E. 씨앗은 실제 시간으로 자란다.", "🌱 Campus garden: press E at the plot by the dorms. Seeds grow in real time."));
  });
  K.on("act", () => { if (near() && !(K.vehicles && K.vehicles.active)) open(); });
  K.onFrame(dt => {
    if (!g || (tick += dt) < 1) return; tick = 0;
    const d = Math.hypot(K.player.pos.x - px, K.player.pos.z - pz); g.visible = d < 100; if (g.visible) refresh();
  });
  K.garden = { open, plant, water, harvest, progress, CROPS, get pos() { return [px, pz]; }, get state() { return st; }, age(i, ms) { if (st.tiles[i]) { st.tiles[i].t0 -= ms; save(); refresh(); } } };
})();
