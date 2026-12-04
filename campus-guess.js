/* campus-guess.js: 어디서 찍었게? 캠퍼스 안 어딘가에서 찍은 풍경을 보고 지도에서 그 자리를 눌러 맞힌다(다섯 판).
   가까울수록 점수(판마다 최대 1000). 판이 끝나면 진짜 자리와 거리를 지도에 그어 보여 주고(🎯 25m, 👍 80m, 🙂 200m 안), 다섯 판이 끝나면 지도에 모든 판을 번호와 함께 다시 그린다. 풍경은 임시 카메라로 한 번만 그려 찍는다(매 프레임 비용 없음).
   지도는 K.buildings 캠퍼스 안 건물 윤곽으로 2D 캔버스에 그린다. 하루 첫 판 XP(최대 90), 4000점 넘으면 하루 코인 2.
   저장 "<학교id>.guess" {best, day, coin, n} . API: K.guess {start({manual}), guess(x,z), next(), game, state} . 이벤트 K.emit("guess", {score}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".guess", ROUNDS = 5, MW = 300, MH = 300;
  let st = { best: 0, day: "", coin: "", n: 0 }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let G = null, cam = null, css = false, box = null;
  const NM = B => L(B.b.n, B.b.en || B.b.n);
  function bounds() {
    if (box) return box; let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
    for (const B of K.buildings) if (B.b.in) { a = Math.min(a, B.box[0]); b = Math.min(b, B.box[1]); c = Math.max(c, B.box[2]); d = Math.max(d, B.box[3]); }
    const pad = 40, s = Math.max(c - a, d - b) + pad * 2, cx = (a + c) / 2, cz = (b + d) / 2; box = { x0: cx - s / 2, z0: cz - s / 2, s }; return box;
  }
  const toMap = (x, z) => { const b = bounds(); return [(x - b.x0) / b.s * MW, (z - b.z0) / b.s * MH]; };
  const fromMap = (u, v) => { const b = bounds(); return [b.x0 + u / MW * b.s, b.z0 + v / MH * b.s]; };
  function shoot() {
    const T = K.T, pool = K.buildings.filter(B => B.b.in && B.b.n && B.top - B.y0 > 5); if (!pool.length) return null;
    for (let k = 0; k < 20; k++) {
      const B = pool[Math.floor(Math.random() * pool.length)], s = K.openSpot(B, Math.random, 10, 26); if (!s) continue;
      if (G && G.rounds.some(r => Math.hypot(r.x - s[0], r.z - s[1]) < 40)) continue;
      if (!cam) cam = new T.PerspectiveCamera(62, 400 / 260, .5, 1500);
      const y = K.hAt(s[0], s[1]) + 1.7; cam.position.set(s[0], y, s[1]);
      const off = (Math.random() - .5) * .9, dx = B.c[0] - s[0], dz = B.c[1] - s[1], a = Math.atan2(dz, dx) + off;
      cam.lookAt(s[0] + Math.cos(a) * 30, y + 2.5, s[1] + Math.sin(a) * 30); cam.updateMatrixWorld();
      const r = K.renderer, src = r.domElement, sz = new T.Vector2(); r.getSize(sz); cam.aspect = sz.x / sz.y; cam.updateProjectionMatrix();
      const pv = K.player && K.player.mesh ? K.player.mesh.visible : null; if (pv != null) K.player.mesh.visible = false;
      r.render(K.scene, cam); if (pv != null) K.player.mesh.visible = pv;
      const c = document.createElement("canvas"); c.width = 400; c.height = 260; const w = Math.min(src.width, src.height * 400 / 260), h = w * 260 / 400;
      c.getContext("2d").drawImage(src, (src.width - w) / 2, (src.height - h) / 2, w, h, 0, 0, 400, 260);
      return { x: s[0], z: s[1], B, img: c.toDataURL("image/jpeg", .82), pick: null, pts: 0 };
    }
    return null;
  }
  function start(opt = {}) {
    G = { rounds: [], i: 0, total: 0, over: false, manual: !!opt.manual }; const r = shoot(); if (!r) { G = null; K.toast(L("찍을 자리를 못 찾았다", "Couldn't find a spot to shoot")); return null; }
    G.rounds.push(r); draw(); return G;
  }
  function guess(x, z) {
    if (!G || G.over) return -1; const r = G.rounds[G.i]; if (!r || r.pick) return -1;
    const d = Math.hypot(x - r.x, z - r.z), pts = Math.max(0, Math.round(1000 * Math.exp(-d / 120))); r.pick = [x, z]; r.pts = pts; r.d = d; G.total += pts;
    K.audio?.blip?.(pts > 800 ? 880 : pts > 400 ? 660 : 330, .06); draw(); return pts;
  }
  function next() {
    if (!G || G.over) return false; const r = G.rounds[G.i]; if (!r || !r.pick) return false;
    if (G.i + 1 >= ROUNDS) { end(); return false; }
    const n = shoot(); if (!n) { end(); return false; } G.rounds.push(n); G.i++; draw(); return true;
  }
  function end() {
    G.over = true; st.n++; const s = G.total, today = new Date().toDateString();
    let msg = L(`🗺️ ${s}점 / ${ROUNDS * 1000}`, `🗺️ ${s} / ${ROUNDS * 1000} points`);
    if (s > st.best) { st.best = s; msg += L(" (최고)", " (best)"); }
    if (st.day !== today) { st.day = today; const xp = Math.min(90, 20 + Math.round(s / 60)); K.rpg.addXP(xp, L("어디서 찍었게", "Where was this?")); msg += ` +${xp} XP`; }
    if (s >= 4000 && st.coin !== today && K.gacha) { st.coin = today; K.gacha.give(2); msg += L(", 코인 2", ", 2 coins"); }
    save(); K.toast(msg, s >= 4000); K.emit("guess", { score: s }); draw();
  }
  function map(cv) {
    const x = cv.getContext("2d"); x.fillStyle = "#1c2a24"; x.fillRect(0, 0, MW, MH);
    x.fillStyle = "#8d98a3"; for (const B of K.buildings) { if (!B.b.in) continue; x.beginPath(); B.p.forEach((q, i) => { const [u, v] = toMap(q[0], q[1]); i ? x.lineTo(u, v) : x.moveTo(u, v); }); x.closePath(); x.fill(); }
    if (!G) return; const r = G.rounds[G.i];
    if (G.over) { G.rounds.forEach((q, k) => { if (!q.pick) return; const [a, b] = toMap(q.x, q.z), [c, d] = toMap(q.pick[0], q.pick[1]); x.strokeStyle = "#ffd447"; x.setLineDash([4, 3]); x.lineWidth = 1.5; x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke(); x.setLineDash([]); x.fillStyle = "#e74c3c"; x.beginPath(); x.arc(c, d, 4, 0, 7); x.fill(); x.fillStyle = "#2ecc71"; x.beginPath(); x.arc(a, b, 7, 0, 7); x.fill(); x.fillStyle = "#06210f"; x.font = "bold 10px sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(String(k + 1), a, b + .5); }); return; }
    if (r && r.pick) {
      const [a, b] = toMap(r.x, r.z), [c, d] = toMap(r.pick[0], r.pick[1]);
      x.strokeStyle = "#ffd447"; x.setLineDash([5, 4]); x.lineWidth = 2; x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke(); x.setLineDash([]);
      x.fillStyle = "#e74c3c"; x.beginPath(); x.arc(c, d, 5, 0, 7); x.fill(); x.fillStyle = "#2ecc71"; x.beginPath(); x.arc(a, b, 6, 0, 7); x.fill();
    }
  }
  const rate = d => d < 25 ? "🎯" : d < 80 ? "👍" : d < 200 ? "🙂" : "😵";
  const rateT = d => d < 25 ? L("바로 여기!", "Spot on!") : d < 80 ? L("가까워", "Close") : d < 200 ? L("그 근처", "Nearby") : L("멀다", "Far off");
  function draw() {
    const card = document.getElementById("card"); if (!card || !G) return; const r = G.rounds[G.i];
    if (!css) { css = true; const s = document.createElement("style"); s.textContent = ".gs-img{display:block;width:100%;max-width:400px;border-radius:8px;margin:4px auto}.gs-mp{display:block;width:min(300px,70vw);margin:6px auto;border-radius:8px;cursor:crosshair;touch-action:none}.gs-s{text-align:center;font-size:13.5px;margin:4px 0}"; document.head.append(s); }
    card.innerHTML = `<h2>🗺️ ${L("어디서 찍었게?", "Where was this?")} <small>${G.i + 1}/${ROUNDS}</small></h2><img class="gs-img" alt=""><div class="gs-s"></div><canvas class="gs-mp" width="${MW}" height="${MH}"></canvas><div class="row"></div>`;
    card.querySelector(".gs-img").src = r.img;
    const cv = card.querySelector(".gs-mp"); map(cv);
    cv.onpointerdown = e => { if (r.pick || G.over) return; const b = cv.getBoundingClientRect(), [x, z] = fromMap((e.clientX - b.left) / b.width * MW, (e.clientY - b.top) / b.height * MH); guess(x, z); };
    const s = card.querySelector(".gs-s");
    s.textContent = G.over ? L(`합계 ${G.total}점, 판마다 `, `Total ${G.total}, by round `) + G.rounds.map((q, k) => `${k + 1}${q.pick ? rate(q.d) : ""}`).join(" ") + L(`. 최고 ${st.best}점`, `. Best ${st.best}`) : r.pick ? `${rate(r.d)} ${rateT(r.d)} ` + L(`${Math.round(r.d)}m 차이, +${r.pts}점 (합계 ${G.total}). 정답: ${NM(r.B)} 근처`, `${Math.round(r.d)} m off, +${r.pts} (total ${G.total}). Answer: near ${NM(r.B)}`) : L(`이 풍경을 찍은 자리를 지도에서 눌러 보자. 합계 ${G.total}점`, `Tap the map where this was taken. Total ${G.total}`);
    const row = card.querySelector(".row");
    if (r.pick && !G.over) { const n = document.createElement("button"); n.type = "button"; n.textContent = G.i + 1 >= ROUNDS ? L("결과 보기", "See result") : L("다음", "Next"); n.onclick = next; row.append(n); }
    if (G.over) { const a = document.createElement("button"); a.type = "button"; a.textContent = L("다시", "Again"); a.onclick = () => start(); row.append(a); }
    const x = document.createElement("button"); x.type = "button"; x.id = "c-close"; x.textContent = L("닫기", "Close"); x.onclick = () => { G = null; K.closeCard(); }; row.append(x);
    card.hidden = false;
  }
  K.onBuilt(() => {
    if (K.fun) K.fun.add({ id: "guess", icon: "📍", t: ["어디서 찍었게?", "Where was this?"], d: ["풍경 사진을 보고 지도에서 자리 맞히기", "Guess where on the map each photo was taken"], cat: "mini", ok: () => K.buildings.filter(B => B.b.in && B.b.n).length >= 5, fn: () => start(), badge: () => st.day === new Date().toDateString() ? "" : L("오늘 XP", "XP today") });
  });
  K.guess = { start, guess, next, toMap, fromMap, get game() { return G; }, get state() { return st; } };
})();
