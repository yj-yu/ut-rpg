/* campus-spotdiff.js: 다른 그림 찾기. 지금 보이는 캠퍼스 화면을 두 장으로 찍어, 아래 그림에만 다섯 군데를 살짝 바꾼다(색, 좌우 뒤집기, 지우기, 옮겨 붙이기, 밝기).
   두 그림 어디든 다른 곳을 누르면 동그라미가 쳐진다. 다섯 번 틀리면 끝. 다 찾으면 하루 첫 판 XP 60(틀린 만큼 줄어듦), 놀거리 미니게임 탭.
   그림 바꾸기는 canvas 합성 모드만 써서(필터 없이) 휴대폰 사파리에서도 된다. 3D 그리기 호출 없음(찍을 때 렌더 한 번).
   저장 "<학교id>.spotdiff" {day, wins} . API: K.spotdiff {start(seed), tap(x, y), game, state} . 이벤트 K.emit("spotdiff", {miss}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".spotdiff", W = 300, H = 210, ND = 5, MISS = 5;
  let st = { day: "", wins: 0 }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let G = null, css = false;
  function rng(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function shot() {
    K.renderer.render(K.scene, K.camera);
    const src = K.renderer.domElement, c = document.createElement("canvas"); c.width = W; c.height = H;
    const sw = Math.min(src.width, src.height * W / H), sh = sw * H / W; c.getContext("2d").drawImage(src, (src.width - sw) / 2, (src.height - sh) / 2, sw, sh, 0, 0, W, H); return c;
  }
  function start(seed) {
    const r = seed == null ? Math.random : rng(seed), A = shot(), B = document.createElement("canvas"); B.width = W; B.height = H;
    const b = B.getContext("2d"); b.drawImage(A, 0, 0);
    const kinds = ["hue", "flip", "erase", "copy", "dark", "bright"].sort(() => r() - .5).slice(0, ND), diffs = [];
    for (const k of kinds) {
      let x, y, rad, t = 0; do { rad = 15 + r() * 7; x = rad + 6 + r() * (W - 2 * rad - 12); y = rad + 6 + r() * (H - 2 * rad - 12); t++; } while (t < 50 && diffs.some(d => Math.hypot(d.x - x, d.y - y) < d.r + rad + 12));
      b.save(); b.beginPath(); b.arc(x, y, rad, 0, 6.283); b.clip();
      if (k === "hue") { b.globalCompositeOperation = "hue"; b.fillStyle = r() < .5 ? "#ff2a8a" : "#20c0ff"; b.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
      else if (k === "flip") { b.translate(x, y); b.scale(-1, -1); b.drawImage(A, x - rad, y - rad, rad * 2, rad * 2, -rad, -rad, rad * 2, rad * 2); }
      else if (k === "erase") { const p = A.getContext("2d").getImageData(Math.max(0, x - rad - 4) | 0, y | 0, 1, 1).data; b.fillStyle = `rgb(${p[0]},${p[1]},${p[2]})`; b.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
      else if (k === "copy") { const ox = x > W / 2 ? -70 : 70; b.drawImage(A, x - rad + ox, y - rad, rad * 2, rad * 2, x - rad, y - rad, rad * 2, rad * 2); }
      else if (k === "dark") { b.fillStyle = "rgba(0,0,0,.38)"; b.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
      else { b.globalCompositeOperation = "screen"; b.fillStyle = "rgba(255,240,200,.32)"; b.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
      b.restore(); diffs.push({ x, y, r: rad, k, found: false });
    }
    G = { A, B, diffs, miss: 0, over: false, t0: performance.now() }; draw(); return G;
  }
  function mark(cv, d, ok) { const g = cv.getContext("2d"); g.save(); g.lineWidth = 3; g.strokeStyle = ok ? "#ffd447" : "#ff4d4d"; g.beginPath(); g.arc(d.x, d.y, ok ? d.r + 3 : 7, 0, 6.283); g.stroke(); g.restore(); }
  function tap(x, y) {
    if (!G || G.over) return null;
    const d = G.diffs.find(d => !d.found && Math.hypot(d.x - x, d.y - y) < d.r + 8);
    const ca = document.querySelector("#card .sd-a"), cb = document.querySelector("#card .sd-b");
    if (d) { d.found = true; [ca, cb].forEach(c => c && mark(c, d, true)); K.audio?.blip?.(880, .05); }
    else { G.miss++; [ca, cb].forEach(c => c && mark(c, { x, y }, false)); K.audio?.blip?.(200, .06); }
    const n = G.diffs.filter(d => d.found).length;
    if (n === ND) win(); else if (G.miss >= MISS) lose();
    status(); return !!d;
  }
  function win() {
    G.over = true; st.wins++; const today = new Date().toDateString(), secs = Math.round((performance.now() - G.t0) / 1000); let msg = L(`🔎 다섯 군데 다 찾았다! ${secs}초`, `🔎 Found all five! ${secs}s`);
    if (st.day !== today) { st.day = today; const xp = Math.max(20, 60 - G.miss * 8); K.rpg.addXP(xp, L("다른 그림 찾기", "Spot the difference")); msg += ` +${xp} XP`; }
    save(); K.toast(msg, true); K.emit("spotdiff", { miss: G.miss });
  }
  function lose() {
    G.over = true;
    document.querySelectorAll("#card .sd-a, #card .sd-b").forEach(c => { const g = c.getContext("2d"); G.diffs.forEach(d => { if (d.found) return; g.save(); g.setLineDash([4, 3]); g.lineWidth = 2; g.strokeStyle = "#ffffff"; g.beginPath(); g.arc(d.x, d.y, d.r + 3, 0, 6.283); g.stroke(); g.restore(); }); });
    K.toast(L("🔎 기회를 다 썼다. 남은 곳을 점선으로 보여 준다.", "🔎 Out of tries. The rest are shown dotted."));
  }
  function status() { const s = document.querySelector("#card .sd-st"); if (s && G) s.textContent = L(`찾은 곳 ${G.diffs.filter(d => d.found).length}/${ND}, 남은 기회 ${MISS - G.miss}`, `Found ${G.diffs.filter(d => d.found).length}/${ND}, ${MISS - G.miss} tries left`); }
  function draw() {
    const card = document.getElementById("card"); if (!card || !G) return;
    if (!css) { css = true; const s = document.createElement("style"); s.textContent = ".sd-w{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;margin:6px 0}.sd-w canvas{width:min(300px,84vw);height:auto;border-radius:8px;cursor:crosshair;touch-action:manipulation}.sd-st{text-align:center;font-size:13px;opacity:.9}"; document.head.append(s); }
    card.innerHTML = `<h2>🔎 ${L("다른 그림 찾기", "Spot the difference")}</h2><div class="sd-st"></div><div class="sd-w"></div><div class="row"></div>`;
    const w = card.querySelector(".sd-w");
    for (const [src, cls] of [[G.A, "sd-a"], [G.B, "sd-b"]]) {
      const c = document.createElement("canvas"); c.width = W; c.height = H; c.className = cls; c.getContext("2d").drawImage(src, 0, 0);
      c.onclick = e => { const rc = c.getBoundingClientRect(); tap((e.clientX - rc.left) * W / rc.width, (e.clientY - rc.top) * H / rc.height); }; w.append(c);
    }
    G.diffs.forEach(d => { if (d.found) w.querySelectorAll("canvas").forEach(c => mark(c, d, true)); });
    const row = card.querySelector(".row");
    const again = document.createElement("button"); again.type = "button"; again.textContent = L("다른 곳에서 다시", "New picture"); again.onclick = () => { K.closeCard(); setTimeout(() => start(), 120); }; row.append(again);
    const c = document.createElement("button"); c.type = "button"; c.id = "c-close"; c.textContent = L("닫기", "Close"); c.onclick = () => { G = null; K.closeCard(); }; row.append(c);
    status(); card.hidden = false;
  }
  K.onBuilt(() => {
    if (K.fun) K.fun.add({ id: "spotdiff", icon: "🔎", t: ["다른 그림 찾기", "Spot the difference"], d: ["지금 풍경에서 다섯 군데 찾기", "Find five changes in the view you're looking at"], cat: "mini", fn: () => setTimeout(() => start(), 120), badge: () => st.day === new Date().toDateString() ? "" : L("오늘 XP", "XP today") });
  });
  K.spotdiff = { start, tap, get game() { return G; }, get state() { return st; } };
})();
