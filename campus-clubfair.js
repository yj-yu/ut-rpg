/* campus-clubfair.js: 동아리 박람회. 시작 자리 가까운 빈 땅에 천막 여섯 동이 한 줄로 선다. 천막 앞에서 E를 누르면 동아리 소개와 도장,
   그리고 그 동아리다운 놀이로 바로 가는 '체험' 단추(밴드 합주, 농구, 네컷, 학점 쌓기, OX 퀴즈, 학식 배식. 없는 모듈이면 단추 없음).
   도장 판은 주마다 새로, 여섯 개를 다 찍으면 XP 120과 코인 3개. 천막 지붕, 기둥, 탁자, 현수막이 InstancedMesh 넷(그리기 호출 4번), 150m 밖 숨김.
   저장 "<학교id>.clubfair" {week, stamps:[번호], done} . API: K.clubfair {open(i), stamp(i), tents, state, CLUBS} . 이벤트 K.emit("club", {i, n}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".clubfair";
  // [아이콘, 천막 색, 한국어 이름, 영어 이름, 한국어 소개, 영어 소개, 체험(함수 이름)]
  const CLUBS = [
    ["🎸", "#e0533c", "밴드 동아리", "Band club", "합주실은 늘 시끄럽지만 공연 날엔 다들 조용히 운다.", "The practice room is always loud, but everyone tears up on show night.", () => K.band && K.band.start && (() => K.band.start())],
    ["🏀", "#f08a24", "농구 동아리", "Basketball club", "점심 먹고 한 게임, 저녁 먹고 또 한 게임.", "One game after lunch, another after dinner.", () => K.hoops && (() => K.toast(L("🏀 정문 안쪽 골대에서 연속 골에 도전!", "🏀 Go for a streak at the hoop inside the main gate!")))],
    ["📷", "#3b8fd9", "사진 동아리", "Photo club", "같은 건물을 백 번 찍어도 빛은 매번 다르다.", "Shoot the same building a hundred times and the light is never the same.", () => K.fourcut && (() => K.fourcut.start())],
    ["♟️", "#7a5cc7", "보드게임 동아리", "Board game club", "규칙 설명이 게임보다 길 때도 있다.", "Sometimes explaining the rules takes longer than the game.", () => K.g2048 && (() => K.g2048.start())],
    ["🔭", "#2f9e6e", "과학 동아리", "Science club", "실험이 실패해도 결과는 결과다.", "A failed experiment is still a result.", () => K.quiz && (() => K.quiz.open())],
    ["🍳", "#d4a017", "요리 동아리", "Cooking club", "시식은 언제나 환영, 설거지는 같이.", "Tasters always welcome, dishes done together.", () => K.cook && (() => K.cook.start())]
  ];
  const week = () => { const d = new Date(), j = new Date(d.getFullYear(), 0, 1); return d.getFullYear() + "-" + Math.floor(((d - j) / 864e5 + j.getDay()) / 7); };
  let st = { week: "", stamps: [], done: "" }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  const fresh = () => { const w = week(); if (st.week !== w) { st.week = w; st.stamps = []; st.done = ""; save(); } };
  let tents = [], grp = null, tick = 0, cx = 0, cz = 0;
  function props() { const o = []; if (K.hoops) o.push(K.hoops.pos); if (K.advent && K.advent.tree) o.push([K.advent.tree.position.x, K.advent.tree.position.z]); if (K.garden && K.garden.pos) o.push(K.garden.pos); return o; }
  function free(x, z, pr) { if (pr && pr.some(p => Math.hypot(p[0] - x, p[1] - z) < 12)) return false; return !((K.buildingAt && K.buildingAt(x, z)) || (K.roadAt && K.roadAt(x, z)) || (K.waterAt && K.waterAt(x, z) != null)); }
  function spot() {
    const s = window.SCHOOL.start || [0, 0], pr = props();
    for (const r of [34, 44, 56, 70]) for (let i = 0; i < 18; i++) {
      const a = i / 18 * Math.PI * 2 + 2.3, x = s[0] + Math.sin(a) * r, z = s[1] + Math.cos(a) * r, ux = Math.cos(a), uz = -Math.sin(a); let ok = true;
      for (let k = -1; k <= 6 && ok; k++) for (const o of [-2.5, 0, 2.5]) { const px = x + ux * (k - 2.5) * 4.2 + Math.sin(a) * o, pz = z + uz * (k - 2.5) * 4.2 + Math.cos(a) * o; if (!free(px, pz, pr)) ok = false; }
      if (ok && !(K.buildingsNear && K.buildingsNear(x, z, 16).length)) return [x, z, ux, uz, a];
    }
    return null;
  }
  function build() {
    const p = spot(); if (!p) return; const T = K.T, [x, z, ux, uz, a] = p; cx = x; cz = z; grp = new T.Group(); grp.name = "clubfair";
    const roof = new T.InstancedMesh(new T.ConeGeometry(2.1, 1.1, 4, 1), new T.MeshStandardMaterial({ roughness: .8 }), 6);
    const legs = new T.InstancedMesh(new T.CylinderGeometry(.05, .05, 2.2, 5), new T.MeshStandardMaterial({ color: "#c9ced4", metalness: .6, roughness: .4 }), 24);
    const table = new T.InstancedMesh(new T.BoxGeometry(2.2, .08, .8), new T.MeshStandardMaterial({ color: "#f2f2ee", roughness: .7 }), 6);
    const sign = new T.InstancedMesh(new T.BoxGeometry(2.6, .45, .04), new T.MeshStandardMaterial({ roughness: .8 }), 6);
    const M = new T.Matrix4(), Q = new T.Quaternion(), Qr = new T.Quaternion(), S = new T.Vector3(1, 1, 1), V = new T.Vector3(), C = new T.Color(), up = new T.Vector3(0, 1, 0);
    Q.setFromAxisAngle(up, a + Math.PI); Qr.setFromAxisAngle(up, a + Math.PI + Math.PI / 4);
    // 천막 앞쪽(손님 쪽)은 바깥(-sin a, -cos a)이 아니라 시작 자리 쪽
    const fx = -Math.sin(a), fz = -Math.cos(a);
    CLUBS.forEach((c, i) => {
      const tx = x + ux * (i - 2.5) * 4.2, tz = z + uz * (i - 2.5) * 4.2, gy = K.hAt(tx, tz);
      M.compose(V.set(tx, gy + 2.75, tz), Qr, S); roof.setMatrixAt(i, M); roof.setColorAt(i, C.set(c[1]));
      let k = 0; for (const sx of [-1.4, 1.4]) for (const sz of [-1.4, 1.4]) { const lx = tx + ux * sx + fx * sz, lz = tz + uz * sx + fz * sz; M.compose(V.set(lx, K.hAt(lx, lz) + 1.1, lz), Q, S); legs.setMatrixAt(i * 4 + k++, M); }
      M.compose(V.set(tx + fx * .9, gy + .75, tz + fz * .9), Q, S); table.setMatrixAt(i, M);
      M.compose(V.set(tx + fx * 1.42, gy + 2.0, tz + fz * 1.42), Q, S); sign.setMatrixAt(i, M); sign.setColorAt(i, C.set(c[1]).offsetHSL(0, 0, -.12));
      tents.push({ x: tx + fx * 1.9, z: tz + fz * 1.9, i });
    });
    [roof, legs, table, sign].forEach(m => { m.castShadow = !K.mobile; grp.add(m); });
    K.scene.add(grp);
  }
  const nearTent = () => { const P = K.player.pos; let b = -1, bd = 2.6; for (const t of tents) { const d = Math.hypot(P.x - t.x, P.z - t.z); if (d < bd) { bd = d; b = t.i; } } return b; };
  function stamp(i) {
    fresh(); if (st.stamps.includes(i)) return false; st.stamps.push(i); save();
    K.rpg.addXP(15, L("동아리 박람회", "Club fair")); K.audio?.blip?.(660, .05);
    if (st.stamps.length === CLUBS.length && !st.done) { st.done = st.week; save(); K.rpg.addXP(120, L("동아리 박람회", "Club fair")); K.gacha?.give(3); K.toast(L("🎪 도장 여섯 개 완성! +120 XP, 코인 3개", "🎪 All six stamps! +120 XP, 3 coins"), true); }
    K.emit("club", { i, n: st.stamps.length }); return true;
  }
  function open(i) {
    const card = document.getElementById("card"); if (!card) return; fresh();
    if (i == null || i < 0) {
      const d = grp ? Math.round(Math.hypot(K.player.pos.x - cx, K.player.pos.z - cz) / 10) * 10 : 0;
      card.innerHTML = `<h2>🎪 ${L("동아리 박람회", "Club fair")}</h2><div class="fact">${grp ? L(`천막 여섯 동이 정문 안쪽, 여기서 약 ${d}m에 서 있다. 천막 앞에서 E를 누르면 도장을 찍어 준다. 도장 판은 매주 새로.`, `Six tents stand inside the main gate, about ${d} m from here. Press E at each tent for a stamp. The card resets every week.`) : L("이 캠퍼스에는 박람회 천막을 칠 빈 땅이 없다.", "There's no open ground for the fair on this campus.")}</div><div class="cf-st">${CLUBS.map((c, k) => `<span class="${st.stamps.includes(k) ? "on" : ""}">${c[0]}</span>`).join("")}</div><div class="row"><button type="button" id="c-close">${L("닫기", "Close")}</button></div>`;
    } else {
      const c = CLUBS[i], first = stamp(i), act = c[6]();
      card.innerHTML = `<h2>${c[0]} ${L(c[2], c[3])}</h2><div class="fact"></div><div class="cf-st">${CLUBS.map((x, k) => `<span class="${st.stamps.includes(k) ? "on" : ""}">${x[0]}</span>`).join("")}</div><p class="cf-n">${first ? L("도장 쾅! +15 XP", "Stamped! +15 XP") : L("이번 주 도장은 이미 받았다.", "Already stamped this week.")}</p><div class="row">${act ? `<button type="button" id="cf-try">${L("체험하기", "Try it")}</button>` : ""}<button type="button" id="c-close">${L("닫기", "Close")}</button></div>`;
      card.querySelector(".fact").textContent = L(c[4], c[5]);
      if (act) card.querySelector("#cf-try").onclick = () => { K.closeCard(); act(); };
    }
    card.querySelector("#c-close").onclick = () => K.closeCard(); card.hidden = false;
  }
  K.onBuilt(() => {
    build(); fresh();
    const css = document.createElement("style"); css.textContent = ".cf-st{display:flex;gap:8px;justify-content:center;margin:8px 0}.cf-st span{width:40px;height:40px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:22px;border:2px dashed rgba(255,255,255,.3);opacity:.45}.cf-st span.on{opacity:1;border:2px solid #e0533c;background:rgba(224,83,60,.15)}.cf-n{text-align:center;font-size:13px}";
    document.head.append(css);
    if (K.fun) K.fun.add({ id: "clubfair", icon: "🎪", t: ["동아리 박람회", "Club fair"], d: ["천막 여섯 동 도장 찍고 체험하기, 매주 새로", "Collect six tent stamps and try each club, weekly"], cat: "daily", fn: () => open(), ok: () => !!grp, badge: () => { fresh(); return st.stamps.length < 6 ? `${st.stamps.length}/6` : "✓"; } });
    (K.helpLines = K.helpLines || []).push(L("🎪 동아리 박람회: 정문 안쪽 천막 앞에서 E로 도장과 체험.", "🎪 Club fair: press E at the tents inside the main gate for stamps and tryouts."));
  });
  K.on("act", () => { if (K.vehicles && K.vehicles.active) return; const i = nearTent(); if (i >= 0) open(i); });
  K.onFrame(dt => { if (!grp || (tick += dt) < .5) return; tick = 0; grp.visible = Math.hypot(K.player.pos.x - cx, K.player.pos.z - cz) < 150; });
  K.clubfair = { open, stamp, CLUBS, get tents() { return tents; }, get state() { return st; } };
})();
