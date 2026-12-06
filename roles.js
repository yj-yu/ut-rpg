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
  // 2장: 1장(roles.json)을 마친 역할에 열리는 이야기. 학교마다 건물 종류(k)로 캠퍼스 안 이름 있는 건물을 골라 채운다
  const CH = [
    { n: ["축제 주간", "Festival Week"], steps: [
      ["club", "{s}에서 축제 부스 자리 받기(E)", "Get a festival booth spot at {s} (E)", "배치도 앞에 사람이 몰려 있다. 우리 부스는 생각보다 명당이다.", "A crowd around the booth map. Our spot is better than expected."],
      ["food", "{s}에서 부스용 음료 상자 받아 오기(E)", "Pick up drink boxes for the booth at {s} (E)", "상자 두 개를 겹쳐 들었다. 오늘 팔 수 있는 만큼 팔아 보자.", "Two boxes stacked in your arms. Sell as much as you can today."],
      ["lecture", "{s} 게시판에 홍보 포스터 붙이기(E)", "Put up a poster on the board at {s} (E)", "빈자리를 겨우 찾았다. 테이프가 모자라 옆 부스에 빌렸다.", "You finally find a free spot. You borrow tape from the next booth."],
      ["dorm", "{s}에 들러 친구 불러내기(E)", "Drag a friend out of {s} (E)", "축제 소리에 창문 몇 개가 열려 있다. 친구는 슬리퍼 차림으로 따라 나왔다.", "Festival noise has a few windows open. Your friend follows you out in slippers."],
      ["admin", "{s}에 부스 정리 확인 받기(E)", "Get your booth cleanup signed off at {s} (E)", "불 꺼진 부스 거리. 확인 도장을 받고 나서야 다리가 아프다는 걸 알았다.", "The booth street is dark. Only after the stamp do you notice your aching legs."]] },
    { n: ["시험 기간", "Exam Week"], steps: [
      ["library", "{s}에서 열람실 자리 잡기(E)", "Find a seat in the reading room at {s} (E)", "빈자리 하나. 가방을 내려놓는 순간 시험 기간이 시작된 기분이다.", "One empty seat. The moment you drop your bag, exam week begins."],
      ["lab", "{s}에서 실험 보고서 마무리(E)", "Finish the lab report at {s} (E)", "그래프 축 이름을 고치다 보니 해가 졌다.", "Fixing axis labels, you notice the sun has set."],
      ["food", "{s}에서 늦은 저녁(E)", "Late dinner at {s} (E)", "식당 문 닫기 십 분 전. 남은 반찬이 오늘은 유난히 맛있다.", "Ten minutes before closing. The leftover side dishes taste extra good tonight."],
      ["lecture", "{s} 시험장 미리 가 보기(E)", "Scout the exam room at {s} (E)", "내일 앉을 자리를 확인했다. 이상하게 마음이 조금 놓인다.", "You check where you will sit tomorrow. Oddly, it calms you a little."],
      ["dorm", "{s}에서 일찍 자기(E)", "Get to bed early at {s} (E)", "알람을 세 개 맞췄다. 오늘만큼은 밤을 새우지 않기로 한다.", "Three alarms set. Tonight, no all-nighter."]] },
    { n: ["졸업식 날", "Graduation Day"], steps: [
      ["admin", "{s}에서 학위복 빌리기(E)", "Borrow a gown at {s} (E)", "학위모가 생각보다 작다. 거울 앞에서 몇 번이나 고쳐 쓴다.", "The cap is smaller than you thought. You adjust it a few times at the mirror."],
      ["library", "{s} 앞에서 마지막 사진(E)", "One last photo in front of {s} (E)", "여기서 보낸 밤을 세어 보려다 그만둔다. 그냥 웃으며 찍는다.", "You try to count the nights spent here, then give up and smile for the photo."],
      ["club", "{s}에서 후배들 인사 받기(E)", "Say goodbye to juniors at {s} (E)", "꽃다발 하나와 손편지 몇 장. 주머니가 금세 두둑해졌다.", "One bouquet and a few handwritten notes. Your pockets fill up fast."],
      ["food", "{s}에서 마지막 학식(E)", "Last cafeteria meal at {s} (E)", "늘 먹던 메뉴를 골랐다. 오늘은 줄이 길어도 괜찮다.", "You pick the usual. Today the long line doesn't bother you."],
      ["lecture", "{s} 빈 강의실 둘러보기(E)", "Look around an empty classroom at {s} (E)", "처음 들어왔던 날의 자리. 거기 잠깐 앉았다 일어난다.", "The seat from your first day. You sit there a moment, then stand up."]] },
    { n: ["비 오는 저녁", "A Rainy Evening"], steps: [
      ["food", "{s} 처마 밑에서 비 피하기(E)", "Shelter from the rain at {s} (E)", "우산을 두고 왔다. 처마 밑에 낯선 사람 셋과 나란히 선다.", "You forgot your umbrella. You stand under the eaves with three strangers."],
      ["library", "{s}에서 비 그칠 때까지 책 보기(E)", "Read at {s} until the rain stops (E)", "창밖 빗소리가 좋아 한 장만 더, 한 장만 더 하게 된다.", "The rain on the window keeps you reading one more page, then another."],
      ["club", "{s}에서 빌린 우산 돌려주기(E)", "Return a borrowed umbrella at {s} (E)", "우산 손잡이에 붙은 이름표 덕분에 주인을 금방 찾았다.", "Thanks to the name tag on the handle, you find the owner quickly."],
      ["lecture", "{s} 복도에서 젖은 신발 말리기(E)", "Dry your shoes in the hallway at {s} (E)", "복도에 발자국이 길게 남는다. 미화 담당 분께 고개 숙여 인사한다.", "Your footprints trail down the hall. You bow to the cleaning staff on your way."],
      ["dorm", "{s}로 돌아가기(E)", "Head back to {s} (E)", "비 그친 길에 가로등 불빛이 번진다. 오늘 캠퍼스는 조금 다르게 보였다.", "Streetlights shimmer on the wet path. Campus looked a little different today."]] }
  ];
  function addChapters() {
    const inside = K.buildings.filter(B => B.b.in && B.b.n && !/^\d+$/.test(B.b.n));
    if (inside.length < 5) return;
    const en = I18N.lang === "en", base = DATA.roles.filter(r => !r.ch);
    base.forEach((r, i) => {
      const c = CH[i % CH.length], used = new Set(); let seed = [...r.id].reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7) >>> 0;
      const steps = c.steps.map(([k, t, te, say, se]) => {
        const pool = inside.filter(B => B.b.k === k && !used.has(B)), any = inside.filter(B => !used.has(B));
        const list = pool.length ? pool : any; seed = (seed * 16807) % 2147483647;
        const B = list[seed % list.length]; used.add(B);
        const nm = (en && B.b.en) || B.b.n;
        return { b: B.b.n, xp: 50, t: (en ? te : t).replace("{s}", nm), say: en ? se : say };
      });
      DATA.roles.push({ id: r.id + "2", ch: r.id, icon: r.icon, color: r.color, xp: 250, n: en ? `${r.n} II: ${c.n[1]}` : `${r.n} 2장: ${c.n[0]}`, d: en ? "Unlocked after the first story." : "1장을 마치면 열린다.", steps });
    });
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
    el.innerHTML = st ? `<b>${esc(r.icon + " " + r.n)}</b> ${esc(st.t)} <span style="color:#a7b3bd">(${S.step + 1}/${r.steps.length})</span>`
      : `<b>${esc(r.icon + " " + r.n)}</b> ${esc(L("이야기 끝! ⇄ 로 다른 역할도 해 보세요", "Story done! Try another role with ⇄"))}`;
  }

  function pick() {
    if (!DATA) return;
    $("card").innerHTML = `<h2>${esc(L("누구로 걸어 볼까요?", "Who will you be today?"))}</h2><div class="sub">${esc(L("역할마다 캠퍼스를 도는 길이 달라요. 언제든 ⇄ 로 바꿀 수 있어요.", "Each role walks a different route. Switch any time with ⇄."))}</div>` +
      DATA.roles.filter(r => !r.ch || S.done[r.ch]).map(r => `<button class="rolebtn" data-r="${r.id}"><span>${esc(r.icon)}</span><b>${esc(r.n)}${S.done[r.id] ? " ✓" : ""}</b><small>${esc(r.d)}</small></button>`).join("") +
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
  function inLoading() {
    const LD = window.KaistLoading; if (!LD?.ask || !$("loading") || navigator.webdriver) return false; // 자동 시험은 예전처럼 들어간 뒤 카드
    const el = document.createElement("div"); el.id = "ks-role";
    el.innerHTML = `<p>${esc(L("누구로 걸어 볼까요?", "Who will you be today?"))}</p><small class="ks-rs">${esc(L("역할마다 캠퍼스를 도는 길이 달라요. 언제든 ⇄ 로 바꿀 수 있어요.", "Each role walks a different route. Switch any time with ⇄."))}</small>` +
      DATA.roles.filter(r => !r.ch || S.done[r.ch]).map(r => `<button type="button" class="rolebtn" data-r="${r.id}"><span>${esc(r.icon)}</span><b>${esc(r.n)}</b><small>${esc(r.d)}</small></button>`).join("") +
      `<button type="button" class="ks-later">${esc(L("나중에 고를게요", "Maybe later"))}</button>`;
    let ok = false; try { ok = LD.ask(el); } catch (e) {}
    if (!ok) return false;
    let decided = false;
    const done = () => { decided = true; try { LD.release(el); } catch (e) {} el.remove(); };
    for (const b of el.querySelectorAll(".rolebtn")) b.onclick = () => { done(); setRole(b.dataset.r); };
    el.querySelector(".ks-later").onclick = done;
    el.addEventListener("keydown", e => e.stopPropagation());
    // 고르기 전에 로딩 화면이 닫히면(바로 시작) 예전처럼 들어간 뒤 카드로 묻는다
    K.on("entered", () => { if (!decided && !S.role) { el.remove(); const iv = setInterval(() => { if (S.role) return clearInterval(iv); if ($("card").hidden && !$("campus-play")) { clearInterval(iv); pick(); } }, 600); } });
    return true;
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
      if (!r.ch && DATA.roles.some(x => x.ch === r.id)) setTimeout(() => K.toast(L("2장이 열렸어요. ⇄ 로 이어서 해 보세요", "Chapter II unlocked. Continue with ⇄"), true), 2500);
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
      findSpots(); addChapters(); look(); paint();
      K.spots = SPOTS; K.role = { state: S, pick, setRole, target: () => { const st = step(); return st && target(st); } };
      // 처음이면 도움말 카드가 닫힌 뒤 역할 고르기
      // 2026-12-06: 아직 로딩 화면이면 그 안에서 고르게 한다(들어간 뒤 창이 연달아 뜨지 않게). '나중에'면 이번 접속에서는 다시 묻지 않는다.
      if (!S.role && inLoading()) return;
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
