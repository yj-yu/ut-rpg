/* roles.js: 역할 고르기와 역할별 이야기 길, 건물이 아닌 명소 발견.
   자료: content/roles.json (ko + en). 저장: localStorage "<학교id>.role.v1" {role, step, done:{역할:1}, spots:{id:1}}
   명소 좌표는 campus.json 에서 이름(area)이나 종류(area_t)로 찾고, 못 찾으면 roles.json 의 c 를 쓴다.
   peak 가 있으면 고도 격자에서 x > peak 인 곳 가운데 가장 높은 곳(뒷산 정상). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), $ = id => document.getElementById(id);
  const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const SAVE = window.SCHOOL.id + ".role.v1";
  let S = { role: null, step: 0, done: {}, spots: {} };
  try { Object.assign(S, JSON.parse(localStorage.getItem(SAVE) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(SAVE, JSON.stringify(S)); } catch (e) {} };
  let DATA = null, SPOTS = {};
  const ready = fetch("content/roles.json").then(r => r.json()).then(j => { DATA = I18N.data(j); }).catch(e => console.warn("roles", e));

  function findSpots() {
    const D = K.D, out = {};
    for (const s of DATA.spots) {
      let c = null;
      if (s.peak) { // 고도 격자에서 가장 높은 곳. peak 가 수면 x > peak, [x0,z0,x1,z1] 이면 그 네모 안
        const [X0, Z0, X1, Z1] = D.bounds, n = D.hm.n, box = Array.isArray(s.peak) ? s.peak : [s.peak, -1e9, 1e9, 1e9]; let best = -1e9;
        for (let r = 0; r < n; r++) for (let q = 0; q < n; q++) {
          const x = X0 + (X1 - X0) * q / (n - 1), z = Z0 + (Z1 - Z0) * r / (n - 1), v = D.hm.v[r * n + q];
          if (x > box[0] && z > box[1] && x < box[2] && z < box[3] && v > best) { best = v; c = [x, z]; }
        }
      } else if (s.near) { // 건물 이름: 그 건물 앞(중심에서 바깥쪽 dx, dz)
        const B = K.buildings.find(B => B.b.n === s.near);
        if (B) c = [B.c[0] + (s.dx || 0), B.c[1] + (s.dz || 0)];
      }
      if (!c && s.area) {
        const a = D.a.find(a => a.n === s.area || (s.area_t && a.t === s.area_t && Math.hypot(cen(a.p)[0] - s.c[0], cen(a.p)[1] - s.c[1]) < 80));
        if (a) c = cen(a.p);
      }
      out[s.id] = Object.assign({}, s, { c: c || s.c });
    }
    SPOTS = out;
  }
  const cen = p => [p.reduce((a, q) => a + q[0], 0) / p.length, p.reduce((a, q) => a + q[1], 0) / p.length];
  const bld = name => K.buildings.find(B => B.b.n === name);

  // 이야기 길 한 걸음의 목표: 건물 이름 또는 명소 id
  function target(st) {
    if (st.spot) { const s = SPOTS[st.spot]; return s && { x: s.c[0], z: s.c[1], r: s.r || 18, name: s.n }; }
    const B = bld(st.b); if (!B) return null;
    const nm = (I18N.lang === "en" && B.b.en) || B.b.n;
    return { x: B.c[0], z: B.c[1], B, name: nm };
  }
  const role = () => DATA && DATA.roles.find(r => r.id === S.role);
  const step = () => { const r = role(); return r && r.steps[S.step]; };

  function paint() {
    const el = $("rolequest"); if (!el) return;
    const r = role(), st = step();
    if (!r) { el.hidden = true; return; }
    el.hidden = false;
    el.innerHTML = st ? `<b>${esc(r.icon + " " + r.n)}</b> ${esc(st.t)} <span style="color:#5b6475">(${S.step + 1}/${r.steps.length})</span>`
      : `<b>${esc(r.icon + " " + r.n)}</b> ${esc(L("이야기 끝! ⇄ 로 다른 역할도 해 보세요", "Story done! Try another role with ⇄"))}`;
  }

  function pick() {
    if (!DATA) return;
    $("card").innerHTML = `<h2>${esc(L("누구로 걸어 볼까요?", "Who will you be today?"))}</h2><div class="sub">${esc(L("역할마다 캠퍼스를 도는 길이 달라요. 언제든 ⇄ 로 바꿀 수 있어요.", "Each role walks a different route. Switch any time with ⇄."))}</div>` +
      DATA.roles.map(r => `<button class="rolebtn" data-r="${r.id}"><span>${esc(r.icon)}</span><b>${esc(r.n)}${S.done[r.id] ? " ✓" : ""}</b><small>${esc(r.d)}</small></button>`).join("") +
      `<div class="row"><button class="ghost" id="c-close">${esc(L("나중에", "Later"))}</button></div>`;
    $("card").hidden = false; $("c-close").onclick = K.closeCard;
    for (const b of $("card").querySelectorAll(".rolebtn")) b.onclick = () => setRole(b.dataset.r);
  }
  function setRole(id) {
    const r = DATA.roles.find(r => r.id === id); if (!r) return;
    if (S.role !== id) { S.role = id; S.step = 0; }
    if (S.step >= r.steps.length) S.step = 0;
    save(); K.closeCard(); look(); paint();
    K.toast(L(`${r.n}(으)로 시작! ${r.steps[S.step].t}`, `Playing as ${r.n}. ${r.steps[S.step].t}`));
    K.emit("role", r);
  }
  function look() { const r = role(); if (r && K.makeStudent) K.player.setLook(K.makeStudent(r.color)); }

  function arrive(st) {
    const r = role(); if (!r) return;
    K.rpg.addXP(st.xp || 40, st.t);
    showLine(st.say, st.t);
    S.step++;
    if (S.step >= r.steps.length) {
      S.done[r.id] = 1; save();
      K.toast(L(`${r.n} 이야기 완료! +${r.xp} XP`, `${r.n} story complete! +${r.xp} XP`), true);
      K.rpg.addXP(r.xp, r.n);
    } else { save(); K.toast(L(`다음: ${r.steps[S.step].t}`, `Next: ${r.steps[S.step].t}`)); }
    paint();
  }
  function showLine(text, head) {
    $("card").innerHTML = `<h2>${esc(head)}</h2><div class="fact">${esc(text)}</div><div class="row"><button id="c-close">${esc(L("계속", "Continue"))}</button></div>`;
    $("card").hidden = false; $("c-close").onclick = K.closeCard;
  }

  K.onBuilt(function () {
    // HUD: 역할 줄, 역할 바꾸기 단추
    const col = document.createElement("div"); col.id = "qcol"; $("quest").before(col); col.appendChild($("quest"));
    const q = document.createElement("div"); q.id = "rolequest"; q.hidden = true; col.appendChild(q);
    const b = document.createElement("button"); b.id = "b-role"; b.textContent = "⇄"; b.setAttribute("aria-label", L("역할 바꾸기", "Switch role")); $("menu").prepend(b);
    b.onclick = () => ready.then(pick);
    ready.then(() => {
      if (!DATA) return;
      findSpots(); look(); paint();
      K.spots = SPOTS; K.role = { state: S, pick, setRole, target: () => { const st = step(); return st && target(st); } };
      // 처음이면 도움말 카드가 닫힌 뒤 역할 고르기
      if (!S.role) { const iv = setInterval(() => { if (S.role) return clearInterval(iv); if ($("card").hidden) { clearInterval(iv); pick(); } }, 600); }
    });
    // 건물 카드(E)로 목표 건물을 열면 도착
    K.on("visit", e => { const st = step(); if (st && st.b && e.B.b.n === st.b) setTimeout(() => arrive(st), 50); });
    let f = 0; const T0 = performance.now();
    K.onFrame(() => {
      if (!DATA || !SPOTS) return;
      const P = K.player;
      if ((f++ % 10) === 0) {
        // 명소 발견
        for (const id in SPOTS) {
          const s = SPOTS[id]; if (S.spots[id]) continue;
          if (Math.hypot(P.pos.x - s.c[0], P.pos.z - s.c[1]) < (s.r || 18)) {
            S.spots[id] = 1; save(); K.rpg.addXP(15, s.n);
            K.toast(L(`명소 발견: ${s.n}  +15 XP`, `Landmark found: ${s.n}  +15 XP`), true);
            const st0 = step();
            // 시작하자마자(조작법 카드가 떠 있을 때) 만난 명소는 카드를 덮지 않고 알림으로만 보여 준다
            if (!(st0 && st0.spot === id)) { if (!$("card").hidden || performance.now() - T0 < 15000) K.toast(s.d); else showLine(s.d, s.n); }
          }
        }
        // 이야기 길: 명소 목표는 다가가면 도착
        const st = step();
        if (st && st.spot) { const t = target(st); if (t && Math.hypot(P.pos.x - t.x, P.pos.z - t.z) < t.r) arrive(st); }
      }
      // 미니맵에 목표 표시(ui.js 가 그린 뒤 덧그림)
      const st = step(), t = st && target(st), cv = $("mini");
      if (!t || !cv) return;
      const g = cv.getContext("2d"), W = cv.width, k = W / 2 / 240;
      let dx = (t.x - P.pos.x) * k, dz = (t.z - P.pos.z) * k; const m = Math.hypot(dx, dz), lim = W / 2 - 10;
      if (m > lim) { dx *= lim / m; dz *= lim / m; }
      g.save(); g.translate(W / 2, W / 2); g.rotate(P.cam.yaw);
      g.fillStyle = "#f4b400"; g.strokeStyle = "#7a5200"; g.lineWidth = 1.5;
      g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, rr = i % 2 ? 3 : 7; g.lineTo(dx + Math.cos(a) * rr, dz + Math.sin(a) * rr); } g.closePath(); g.fill(); g.stroke();
      g.restore();
    });
  });
})();
