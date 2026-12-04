/* campus-idcard.js: 캠퍼스 학생증. 🎮 놀거리에서 만들면 카메라를 잠깐 내 앞으로 돌려 얼굴을 찍고, 학교 색 학생증 한 장(JPEG)을 그린다.
   이름(캠퍼스 여권 이름, 없으면 새내기), 레벨과 칭호, 발견한 건물, 업적, 수집 도감 %, 몇 가지 최고 기록, 발급일, 바코드 무늬.
   내려받아 자랑할 수 있다. 처음 만들 때 +20 XP. 다른 모듈의 K.* 상태만 읽는다.
   저장 "<학교id>.idcard" {n} . API: K.idcard {make(opt), last, state} . 이벤트 K.emit("idcard"). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), S = window.SCHOOL, KEY = S.id + ".idcard";
  let st = { n: 0 }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let last = "", busy = false;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  async function portrait() {
    const P = K.player, keep = { yaw: P.cam.yaw, pitch: P.cam.pitch, dist: P.cam.dist };
    try {
      P.cam.yaw = P.yaw; P.cam.pitch = .08; P.cam.dist = 2.2; await wait(160);
      K.renderer.render(K.scene, K.camera);
      const src = K.renderer.domElement, sw = src.width, sh = src.height, ch = sh * .5, cw = ch * .8, c = document.createElement("canvas"); c.width = 192; c.height = 240;
      c.getContext("2d").drawImage(src, (sw - cw) / 2, sh * .14, cw, ch, 0, 0, 192, 240); return c;
    } finally { Object.assign(P.cam, keep); }
  }
  function stats() {
    const out = [], n = v => (Number.isFinite(v) ? v : 0);
    out.push([L("발견한 건물", "Buildings found"), n(Object.keys(K.rpg.state.seen || {}).length)]);
    if (K.achieve) out.push([L("업적", "Achievements"), `${Object.keys(K.achieve.state.got).length}/${K.achieve.list.length}`]);
    if (K.collection) out.push([L("수집 도감", "Collection"), `${K.collection.total().pct}%`]);
    if (K.hideseek) out.push([L("만난 숨은 고양이", "Hidden cats met"), Object.keys(K.hideseek.state.found).length]);
    if (K.paperplane && K.paperplane.state.best >= 1) out.push([L("종이비행기 최고", "Best paper plane"), `${Math.round(K.paperplane.state.best)} m`]);
    if (K.arcade && K.arcade.state.best) out.push([L("셔틀 꼬리잡기 최고", "Best shuttle snake"), K.arcade.state.best]);
    if (K.sugang && K.sugang.state.all) out.push([L("수강신청 올클", "Registration sweeps"), K.sugang.state.all]);
    return out.slice(0, 6);
  }
  async function make(opt = {}) {
    if (busy) return null; busy = true; K.closeCard && K.closeCard();
    try {
      const face = opt.noFace ? null : await portrait();
      const main = (S.colors && S.colors.main) || "#1a5fb4", acc = (S.colors && S.colors.accent) || "#f3c04f";
      const W = 680, H = 420, c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d");
      const rr = (x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
      rr(0, 0, W, H, 26); g.fillStyle = "#f7f5f0"; g.fill(); g.save(); rr(0, 0, W, H, 26); g.clip();
      g.fillStyle = main; g.fillRect(0, 0, W, 86); g.fillStyle = acc; g.fillRect(0, 86, W, 6);
      g.fillStyle = "#fff"; g.font = "800 30px system-ui, sans-serif"; g.textAlign = "left"; g.fillText(L(`${(S.full && S.full[0]) || S.short[0]}`, `${(S.full && S.full[1]) || S.short[1]}`), 28, 50);
      g.font = "600 15px system-ui, sans-serif"; g.fillStyle = "rgba(255,255,255,.85)"; g.fillText(L("모바일 학생증 (게임 속)", "Student ID (in game)"), 28, 74);
      // 사진 칸
      g.fillStyle = "#dfe3e8"; g.fillRect(28, 112, 192, 240); if (face) g.drawImage(face, 28, 112); g.strokeStyle = "#c5ccd4"; g.lineWidth = 2; g.strokeRect(28, 112, 192, 240);
      let name = ""; try { name = (K.travel && K.travel.passport().name) || ""; } catch (e) {}
      const lv = K.rpg.level ? K.rpg.level() : 1, title = K.rpg.titleOf ? K.rpg.titleOf(lv) : "";
      g.fillStyle = "#1d2630"; g.font = "800 30px system-ui, sans-serif"; g.fillText(name || L("새내기", "Freshman"), 246, 146);
      g.font = "600 16px system-ui, sans-serif"; g.fillStyle = main; g.fillText(`Lv.${lv}  ${title}`, 246, 172);
      g.font = "15px system-ui, sans-serif"; stats().forEach(([k, v], i) => { const y = 206 + i * 24; g.fillStyle = "#5d6b79"; g.fillText(k, 246, y); g.fillStyle = "#1d2630"; g.textAlign = "right"; g.fillText(String(v), 652, y); g.textAlign = "left"; });
      // 바코드와 발급일
      let h = 2166136261; for (const ch of (name || "x") + S.id + lv) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
      g.fillStyle = "#1d2630"; for (let x = 0; x < 300; ) { h = Math.imul(h ^ (h >>> 13), 1274126177); const w = 1 + ((h >>> 0) % 4); if (((h >>> 5) & 1)) g.fillRect(352 + x, 362, w, 36); x += w + 1; }
      const d = new Date(); g.fillStyle = "#5d6b79"; g.font = "13px system-ui, sans-serif"; g.fillText(L("발급", "Issued") + ` ${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")}`, 28, 388);
      g.restore();
      last = c.toDataURL("image/jpeg", .9); const first = !st.n; st.n++; save(); if (first) K.rpg.addXP(20, L("학생증", "Student ID"));
      show(); K.emit("idcard"); return last;
    } finally { busy = false; }
  }
  function show() {
    const card = document.getElementById("card"); if (!card) return;
    card.innerHTML = `<h2>🪪 ${L("캠퍼스 학생증", "Campus student ID")}</h2><div class="id-wrap"></div><div class="fact"><small>${L("기록이 늘면 다시 만들어 보자. 이름은 🧭 캠퍼스 여행의 여권 이름을 쓴다.", "Make a fresh one as your records grow. The name comes from your 🧭 campus travel passport.")}</small></div><div class="row"></div>`;
    if (last) { const im = new Image(); im.src = last; im.alt = L("캠퍼스 학생증", "Campus student ID"); card.querySelector(".id-wrap").append(im); }
    const row = card.querySelector(".row");
    if (last) { const a = document.createElement("a"); a.className = "fc-dl"; a.href = last; a.download = `${S.id}-student-id.jpg`; a.textContent = L("⬇️ 내려받기", "⬇️ Download"); row.append(a); }
    const b = document.createElement("button"); b.type = "button"; b.textContent = last ? L("🔁 다시 만들기", "🔁 Make again") : L("🪪 만들기", "🪪 Make"); b.onclick = () => make(); row.append(b);
    const x = document.createElement("button"); x.type = "button"; x.id = "c-close"; x.className = "ghost"; x.textContent = L("닫기", "Close"); x.onclick = () => K.closeCard(); row.append(x);
    card.hidden = false;
  }
  K.onBuilt(() => {
    const css = document.createElement("style"); css.textContent = ".id-wrap{display:flex;justify-content:center;margin:6px 0}.id-wrap img{max-width:100%;border-radius:12px;box-shadow:0 4px 14px rgba(0,0,0,.35)}#hud #card a.fc-dl,a.fc-dl{display:inline-flex;align-items:center;padding:8px 12px;border-radius:10px;background:#2f6fd0;color:#fff;text-decoration:none;font-weight:700}"; document.head.append(css);
    if (K.fun) K.fun.add({ id: "idcard", icon: "🪪", cat: "grow", t: ["캠퍼스 학생증", "Campus student ID"], d: ["내 기록을 담은 학생증 한 장", "A student ID card with your records"], fn: () => (last ? show() : make()) });
  });
  K.idcard = { make, show, get last() { return last; }, get state() { return st; } };
})();
