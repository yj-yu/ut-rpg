/* campus-plogging.js: 캠퍼스 줍깅(걸으며 쓰레기 줍기). 실제 날짜마다 캠퍼스 곳곳 건물 둘레에 쓰레기 12개가 떨어져 있다.
   걸어서 지나가면(1.5m) 줍고, 한 번에 6개까지 든다. 건물 입구 옆 자판기 곁 분리수거함(자판기 앞에서 E, 창 아래 ♻️)에서
   종이, 플라스틱, 캔, 일반 넷 가운데 맞는 통에 넣으면 XP, 다 맞히면 코인. 틀리면 어디에 넣는지 알려 준다.
   쓰레기는 InstancedMesh 하나(그리기 호출 1번), 줍거나 멀면 숨긴다. 자판기가 없는 캠퍼스는 🎮 놀거리 창에서 바로 분리한다.
   저장 "<학교id>.plogging" {day, got:[번호], hold:[종류], sorted, ok, total} . API: K.plogging {open(), sortOpen(), items, state} . 이벤트 K.emit("plog", {kind, ok}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), SID = window.SCHOOL.id, KEY = SID + ".plogging", N = 12, HOLD = 6;
  const BINS = [["paper", "종이", "Paper", "#2f7d4a"], ["plastic", "플라스틱", "Plastic", "#2c5aa0"], ["can", "캔", "Cans", "#c9a227"], ["general", "일반", "General", "#8a8f93"]];
  // [아이콘, 이름, 영어, 통, 색]
  const KINDS = [["📰", "전단지", "A flyer", "paper", "#f2efe6"], ["📦", "납작하게 접은 상자", "A flattened box", "paper", "#c79a62"], ["🧴", "빈 페트병", "An empty PET bottle", "plastic", "#cfe8f5"],
    ["🥡", "헹군 플라스틱 용기", "A rinsed plastic tub", "plastic", "#eeeeee"], ["🥫", "빈 음료 캔", "An empty drink can", "can", "#d84c3e"], ["🥤", "찌그러진 알루미늄 캔", "A crushed aluminum can", "can", "#b8c0c6"],
    ["🧻", "쓴 휴지", "Used tissue", "general", "#ffffff"], ["🍢", "나무 꼬치", "A wooden skewer", "general", "#b88a55"]];
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
  let st = { day: "", got: [], hold: [], sorted: 0, ok: 0, total: 0 }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
  const hash = str => { let h = 2166136261; for (const c of str) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0) % 2147483646 + 1; };
  let items = [], mesh = null, tick = 0;
  function place() {
    if (st.day !== today()) { st.day = today(); st.got = []; save(); } // 들고 있던 것(hold)은 날이 바뀌어도 남는다
    items = []; const inb = K.buildings.filter(B => B.b.in); if (!inb.length || !K.openSpot) return;
    const r = seeded(hash(SID + ":plog:" + st.day));
    for (let i = 0, t = 0; i < N && t < 80; t++) {
      const p = K.openSpot(inb[Math.floor(r() * inb.length)], r, 3, 12); if (!p) continue;
      if (K.waterAt && K.waterAt(p[0], p[1]) != null) continue;
      items.push({ i, x: p[0], z: p[1], k: Math.floor(r() * KINDS.length), a: r() * 6.28 }); i++;
    }
  }
  function build() {
    const T = K.T; mesh = new T.InstancedMesh(new T.BoxGeometry(.28, .1, .2), new T.MeshLambertMaterial({ color: "#ffffff" }), N); mesh.name = "plogging"; mesh.frustumCulled = false;
    const C = new T.Color(); for (let i = 0; i < N; i++) mesh.setColorAt(i, C.set(KINDS[i % KINDS.length][4]));
    K.scene.add(mesh); refresh();
  }
  function refresh() {
    if (!mesh) return; const T = K.T, M = new T.Matrix4(), Q = new T.Quaternion(), S = new T.Vector3(1, 1, 1), Z = new T.Vector3(0, 0, 0), V = new T.Vector3(), C = new T.Color(), E = new T.Euler();
    for (let i = 0; i < N; i++) {
      const it = items[i];
      if (!it || st.got.includes(it.i)) { M.compose(V.set(0, -999, 0), Q.identity(), Z); mesh.setMatrixAt(i, M); continue; }
      M.compose(V.set(it.x, K.hAt(it.x, it.z) + .05, it.z), Q.setFromEuler(E.set(0, it.a, .1)), S); mesh.setMatrixAt(i, M); mesh.setColorAt(i, C.set(KINDS[it.k][4]));
    }
    mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
  function pick(it) {
    if (st.hold.length >= HOLD) return false;
    st.got.push(it.i); st.hold.push(it.k); save(); refresh();
    const k = KINDS[it.k], left = items.length - st.got.length;
    K.toast(L(`♻️ ${k[0]} ${k[1]} 주웠다 (손에 ${st.hold.length}/${HOLD})${left ? "" : ". 오늘 쓰레기를 다 주웠다!"}`, `♻️ Picked up ${k[0]} ${k[2].replace(/^An? /, "a ").toLowerCase()} (holding ${st.hold.length}/${HOLD})${left ? "" : ". All of today's litter collected!"}`));
    K.audio?.blip?.(520, .04);
    if (st.hold.length === HOLD) K.toast(L("♻️ 손이 꽉 찼다. 건물 입구 자판기 옆 분리수거함으로!", "♻️ Hands full. Head to the recycling bins by a vending machine!"));
    return true;
  }
  function sortOpen() {
    const card = document.getElementById("card"); if (!card) return;
    if (!st.hold.length) { K.toast(L("♻️ 손에 든 쓰레기가 없다.", "♻️ You're not holding any litter.")); return; }
    const k = KINDS[st.hold[0]];
    card.innerHTML = `<h2>♻️ ${L("분리수거", "Sorting")}</h2><div class="fact pg-it"></div><div class="fact"><small>${L(`남은 것 ${st.hold.length}개. 맞는 통을 고르자.`, `${st.hold.length} left. Pick the right bin.`)}</small></div><div class="pg-bins"></div><div class="row"></div>`;
    card.querySelector(".pg-it").textContent = `${k[0]} ${L(k[1], k[2])}`;
    const box = card.querySelector(".pg-bins");
    BINS.forEach(b => { const e = document.createElement("button"); e.type = "button"; e.className = "pg-bin"; e.style.borderColor = b[3]; e.textContent = L(b[1], b[2]); e.onclick = () => { drop(b[0]); if (st.hold.length) sortOpen(); else K.closeCard(); }; box.append(e); });
    const c = document.createElement("button"); c.type = "button"; c.id = "c-close"; c.className = "ghost"; c.textContent = L("나중에", "Later"); c.onclick = () => K.closeCard(); card.querySelector(".row").append(c);
    card.hidden = false;
  }
  let run = 0, runOk = 0;
  function drop(bin) {
    const ki = st.hold.shift(); if (ki == null) return null; const k = KINDS[ki], ok = k[3] === bin, B = BINS.find(b => b[0] === k[3]);
    st.sorted++; st.total++; run++; if (ok) { st.ok++; runOk++; K.rpg.addXP(6, L("분리수거", "Sorting")); }
    else K.toast(L(`♻️ 아쉽다, ${k[1]}은(는) ${B[1]} 통이다.`, `♻️ Close! ${k[2]} goes in ${B[2].toLowerCase()}.`));
    if (!st.hold.length) {
      if (run >= 3 && run === runOk && K.gacha) { K.gacha.give(2); K.toast(L(`♻️ ${run}개 모두 맞게 넣었다! 코인 2개`, `♻️ All ${run} sorted right! 2 coins`), true); }
      else if (runOk) K.toast(L(`♻️ ${run}개 가운데 ${runOk}개를 맞게 넣었다`, `♻️ Sorted ${runOk} of ${run} correctly`));
      run = runOk = 0;
    }
    save(); K.emit("plog", { kind: k[3], ok }); return ok;
  }
  function open() {
    const card = document.getElementById("card"); if (!card) return;
    const left = items.filter(it => !st.got.includes(it.i)), P = K.player.pos;
    let near = null, nd = 1e9; left.forEach(it => { const d = Math.hypot(it.x - P.x, it.z - P.z); if (d < nd) { nd = d; near = it; } });
    const DIRS = [["북", "north"], ["북동", "northeast"], ["동", "east"], ["남동", "southeast"], ["남", "south"], ["남서", "southwest"], ["서", "west"], ["북서", "northwest"]];
    let hint = L("오늘 쓰레기를 다 주웠다. 고마워요!", "All of today's litter is picked up. Thank you!");
    if (near) { const a = (Math.atan2(near.x - P.x, -(near.z - P.z)) + Math.PI * 2) % (Math.PI * 2), D = DIRS[Math.round(a / (Math.PI / 4)) % 8], d = Math.round(nd / 5) * 5; hint = L(`가장 가까운 쓰레기: ${D[0]}쪽 약 ${d}m`, `Nearest litter: about ${d} m ${D[1]}`); }
    const hasBins = K.streetVend && K.streetVend.length;
    card.innerHTML = `<h2>♻️ ${L("캠퍼스 줍깅", "Campus plogging")}</h2><div class="fact">${L(`오늘 주운 것 ${st.got.length}/${items.length}, 손에 ${st.hold.length}/${HOLD}. 지나가기만 하면 줍는다.`, `Picked up today ${st.got.length}/${items.length}, holding ${st.hold.length}/${HOLD}. Just walk over litter to grab it.`)}</div><div class="fact">🧭 ${hint}</div><div class="fact"><small>${hasBins ? L("분리수거함은 건물 입구 자판기 옆에 있다(자판기 앞에서 E).", "Recycling bins stand by the vending machines at building entrances (press E there).") : L("이 캠퍼스는 여기서 바로 분리수거한다.", "On this campus you can sort right here.")} ${L(`지금까지 ${st.total}개, 맞게 넣은 것 ${st.ok}개`, `So far ${st.total} sorted, ${st.ok} correctly`)}</small></div><div class="row"></div>`;
    const row = card.querySelector(".row");
    if (!hasBins && st.hold.length) { const b = document.createElement("button"); b.type = "button"; b.textContent = L("♻️ 분리수거", "♻️ Sort"); b.onclick = sortOpen; row.append(b); }
    const c = document.createElement("button"); c.type = "button"; c.id = "c-close"; c.className = "ghost"; c.textContent = L("닫기", "Close"); c.onclick = () => K.closeCard(); row.append(c);
    card.hidden = false;
  }
  K.on("vendcard", ({ row }) => {
    if (!row || !st.hold.length) return;
    const b = document.createElement("button"); b.type = "button"; b.textContent = L(`♻️ 분리수거 (${st.hold.length})`, `♻️ Sort litter (${st.hold.length})`); b.onclick = sortOpen; row.prepend(b);
  });
  K.onBuilt(() => {
    place(); build();
    const css = document.createElement("style"); css.textContent = ".pg-it{font-size:18px;text-align:center;padding:12px}.pg-bins{display:grid;grid-template-columns:repeat(2,1fr);gap:8px;margin:8px 0}#hud #card .pg-bin{min-height:48px;background:#24313f;color:#e8eef5;border:3px solid;border-radius:10px;font-weight:700;box-shadow:none}"; document.head.append(css);
    if (K.fun) K.fun.add({ id: "plogging", icon: "♻️", t: ["캠퍼스 줍깅", "Campus plogging"], d: ["걸으며 쓰레기 줍고 분리수거", "Pick up litter as you walk, then sort it"], fn: open, badge: () => `${st.got.length}/${items.length}` });
    (K.helpLines = K.helpLines || []).push(L("♻️ 캠퍼스 줍깅: 떨어진 쓰레기를 지나가며 줍고, 입구 자판기 옆 분리수거함에 맞게 넣자.", "♻️ Campus plogging: walk over litter to pick it up, then sort it at the bins by entrance vending machines."));
  });
  K.onFrame(dt => {
    if (!mesh || (tick += dt) < .25) return; tick = 0;
    if (st.day !== today()) { place(); refresh(); }
    if (K.vehicles && K.vehicles.active) return;
    const P = K.player.pos;
    for (const it of items) if (!st.got.includes(it.i) && Math.abs(it.x - P.x) < 1.6 && Math.abs(it.z - P.z) < 1.6 && Math.hypot(it.x - P.x, it.z - P.z) < 1.5) { if (!pick(it)) break; }
  });
  K.plogging = { open, sortOpen, drop, get items() { return items; }, get state() { return st; }, KINDS, BINS };
})();
