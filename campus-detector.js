/* campus-detector.js: 금속 탐지기. 날마다(실제 날짜) 캠퍼스 빈 땅 다섯 곳에 옛 물건이 묻힌다. 🧲 탐지기를 켜면 가장 가까운 것까지의 거리에 따라
   삐 소리와 막대가 빨라지고(40m 안), 1.6m 안에서 E(또는 막대의 ⛏ 단추)로 판다. 물건 14종(흔함, 드묾, 아주 드묾)을 도감에 모은다.
   팔 때 흙더미가 잠깐 솟는다(메시 하나, 파낼 때만 보임). 화면은 DOM 막대 하나. 차 안에서는 꺼진다.
   저장 "<학교id>.detector" {day, dug:[번호], got:{id:개수}} . API: K.detector {toggle(), dig(), spots, nearest(), on, state, RELICS} . 이벤트 K.emit("dig", {id}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), SID = window.SCHOOL.id, KEY = SID + ".detector", N = 5, RANGE = 40, DIG = 1.6;
  // [id, 아이콘, 무게(드묾), XP, 한국어, 영어]
  const RELICS = [
    ["cap", "🍾", 10, 15, "병뚜껑", "Bottle cap"], ["coin", "🪙", 10, 20, "옛날 동전", "Old coin"], ["key", "🗝️", 7, 25, "녹슨 사물함 열쇠", "Rusty locker key"], ["pin", "📌", 8, 15, "동아리 배지", "Club pin"],
    ["spoon", "🥄", 8, 15, "학식 숟가락", "Cafeteria spoon"], ["token", "🎟️", 6, 25, "버스 토큰", "Bus token"], ["watch", "⌚", 4, 40, "멈춘 손목시계", "Stopped wristwatch"], ["tape", "📼", 4, 40, "카세트테이프", "Cassette tape"],
    ["pager", "📟", 3, 50, "삐삐", "Pager"], ["ring", "💍", 2, 70, "졸업 반지", "Class ring"], ["medal", "🏅", 2, 70, "체육대회 메달", "Sports day medal"], ["usb", "💾", 3, 50, "플로피 디스크", "Floppy disk"],
    ["capsule", "🧪", 1, 120, "동문 타임캡슐", "Alumni time capsule"], ["crown", "👑", 1, 150, "축제 왕관", "Festival crown"]
  ];
  let st = { day: "", dug: [], got: {} }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
  const seeded = s => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
  let spots = [], on = false, ui = null, mound = null, moundT = 0, beepT = 0, tick = 0, near = null;
  function place() {
    const d = today(); if (st.day !== d) { st.day = d; st.dug = []; save(); }
    const inb = (K.buildings || []).filter(B => B.b && B.b.in); if (!inb.length || !K.openSpot) return;
    const r = seeded(hash(SID + ":dig:" + d)), tot = RELICS.reduce((a, x) => a + x[2], 0); spots = [];
    for (let i = 0; i < N; i++) {
      let p = null; for (let t = 0; t < 8 && !p; t++) p = K.openSpot(inb[Math.floor(r() * inb.length)], r, 6, 22);
      let w = r() * tot, k = 0; while (w > RELICS[k][2]) { w -= RELICS[k][2]; k++; }
      if (p) spots.push({ x: p[0], z: p[1], k, i });
    }
  }
  function nearest() { const P = K.player.pos; let b = null, bd = 1e9; for (const s of spots) { if (st.dug.includes(s.i)) continue; const d = Math.hypot(P.x - s.x, P.z - s.z); if (d < bd) { bd = d; b = s; } } return b ? { s: b, d: bd } : null; }
  function toggle() {
    if (!on && K.vehicles && K.vehicles.active) { K.toast(L("🧲 차에서 내려서 켜자.", "🧲 Get out of the car first.")); return false; }
    on = !on; ui.hidden = !on;
    const left = spots.filter(s => !st.dug.includes(s.i)).length;
    K.toast(on ? L(`🧲 탐지기 켬. 오늘 남은 신호 ${left}개. 소리가 빨라지는 쪽으로!`, `🧲 Detector on. ${left} signals left today. Follow the faster beeps!`) : L("🧲 탐지기 끔", "🧲 Detector off"));
    return true;
  }
  function dig() {
    const n = nearest(); if (!on || !n || n.d > DIG) { if (on) K.toast(L("🧲 여기엔 아무것도 없다. 소리를 따라가자.", "🧲 Nothing here. Follow the beeps.")); return null; }
    const R = RELICS[n.s.k]; st.dug.push(n.s.i); st.got[R[0]] = (st.got[R[0]] || 0) + 1; save();
    K.rpg.addXP(R[3], L("금속 탐지", "Metal detecting")); const first = st.got[R[0]] === 1;
    K.toast(L(`⛏ ${R[1]} ${R[4]} 발견! +${R[3]} XP${first ? " (도감 새 칸)" : ""}`, `⛏ Dug up a ${R[5].toLowerCase()} ${R[1]}! +${R[3]} XP${first ? " (new in the log)" : ""}`), R[2] <= 2);
    if (st.dug.length === spots.length) { K.gacha?.give(2); K.toast(L("🧲 오늘 신호를 다 팠다! 코인 2개", "🧲 All of today's signals dug up! +2 coins"), true); }
    if (mound) { mound.position.set(n.s.x, K.hAt(n.s.x, n.s.z), n.s.z); mound.visible = true; moundT = 1.6; }
    K.audio?.tune?.([[523, 0, .06], [784, 80, .12]]); K.emit("dig", { id: R[0] }); return R;
  }
  K.onBuilt(() => {
    place();
    const T = K.T; mound = new T.Mesh(new T.SphereGeometry(.45, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), new T.MeshStandardMaterial({ color: "#6b4f35", roughness: 1 })); mound.visible = false; mound.name = "dig-mound"; K.scene.add(mound);
    ui = document.createElement("div"); ui.id = "detector-ui"; ui.hidden = true; ui.innerHTML = `<span>🧲</span><div class="dt-bar"><i></i></div><button type="button" class="dt-dig" aria-label="${L("파기", "Dig")}">⛏</button>`; document.body.append(ui);
    ui.querySelector(".dt-dig").onclick = dig;
    const css = document.createElement("style"); css.textContent = "#detector-ui{position:fixed;left:50%;transform:translateX(-50%);bottom:96px;z-index:8;display:flex;align-items:center;gap:8px;padding:6px 10px;border-radius:999px;background:rgba(18,26,36,.82);color:#fff;font-size:20px}#detector-ui[hidden]{display:none}.dt-bar{width:140px;height:10px;border-radius:5px;background:rgba(255,255,255,.15);overflow:hidden}.dt-bar i{display:block;height:100%;width:0;background:linear-gradient(90deg,#5fd3ff,#ffd447,#ff5a4d);transition:width .2s}.dt-dig{border:0;border-radius:50%;width:36px;height:36px;font-size:18px;background:#ffd447;opacity:.4}.dt-dig.ok{opacity:1}";
    document.head.append(css);
    if (K.fun) K.fun.add({ id: "detector", icon: "🧲", t: ["금속 탐지기", "Metal detector"], d: ["소리를 따라 묻힌 옛 물건 파내기", "Follow the beeps and dig up old finds"], cat: "out", fn: toggle, badge: () => on ? L("켜짐", "On") : (() => { const n = spots.filter(s => !st.dug.includes(s.i)).length; return n ? L(`${n}개`, `${n} left`) : ""; })() });
    (K.helpLines = K.helpLines || []).push(L("🧲 금속 탐지기: 🎮 놀거리에서 켜고 소리가 빨라지는 쪽으로 걸어가 E로 판다.", "🧲 Metal detector: switch it on in 🎮 Play, walk toward faster beeps, press E to dig."));
  });
  K.on("act", () => { if (on && near && near.d <= DIG) dig(); });
  K.onFrame(dt => {
    if (moundT > 0) { moundT -= dt; if (moundT <= 0) mound.visible = false; else mound.scale.setScalar(Math.min(1, (1.6 - moundT) * 4)); }
    if (!on) return;
    if ((tick += dt) > .25) { tick = 0; if (today() !== st.day) place(); near = nearest(); if (K.vehicles && K.vehicles.active) { on = false; ui.hidden = true; return; }
      const p = near ? Math.max(0, 1 - near.d / RANGE) : 0; ui.querySelector(".dt-bar i").style.width = `${Math.round(p * 100)}%`; ui.querySelector(".dt-dig").classList.toggle("ok", !!(near && near.d <= DIG)); }
    if (!near || near.d > RANGE) return;
    beepT -= dt; if (beepT <= 0) { const p = 1 - near.d / RANGE; beepT = .08 + (1 - p) * 1.1; K.audio?.blip?.(500 + p * 700, .025); }
  });
  K.detector = { toggle, dig, nearest, place, RELICS, get spots() { return spots; }, get on() { return on; }, get state() { return st; } };
})();
