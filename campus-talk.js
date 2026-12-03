/* campus-talk.js: 길을 걷는 사람(K.combat.pedestrians)에게 E로 말 걸기, 그리고 심부름(K.errand).
   대사는 시간대와 가까운 건물, 학교 이름(SCHOOL.short)으로 조립한다. 가끔 부탁을 하는데, 받으면 목적지 건물에
   빛기둥이 서고 화면 왼쪽 아래에 남은 거리가 뜬다. 도착하면 XP. 심부름은 한 번에 하나(campus-encounters.js도 쓴다). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), $ = id => document.getElementById(id);
  const S = window.SCHOOL, SN = () => L(S.short[0], S.short[1]);
  const bname = B => (I18N.lang === "en" && B.b.en) || B.b.n || L("이름 없는 건물", "Unnamed building");
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const hour = () => K.clock ? K.clock.hour : new Date().getHours();

  // 심부름: {icon, text(), B 또는 at:[x,z], xp, limit(초), done()}
  let errand = null, beacon = null, box = null, tick = 0;
  function target(e) { return e.B ? e.B.c : e.at; }
  function startErrand(e) {
    if (errand) { K.toast(L("하던 심부름부터 끝내자.", "Finish your current errand first.")); return false; }
    errand = Object.assign({ left: e.limit || 240 }, e);
    if (beacon) { const [x, z] = target(errand); beacon.position.set(x, K.hAt(x, z) + 15, z); beacon.visible = true; }
    K.toast(errand.icon + " " + errand.text(), true); render(); return true;
  }
  function endErrand(ok) {
    if (!errand) return;
    const e = errand; errand = null; if (beacon) beacon.visible = false; render();
    if (ok) { K.rpg.addXP(e.xp, L("심부름", "Errand")); K.toast(L(`✓ 심부름 끝! +${e.xp} XP`, `✓ Errand done! +${e.xp} XP`), true); e.done && e.done(); K.emit("errand", { ok: true }); }
    else { K.toast(L("시간이 지나 심부름을 놓쳤다. 다음에 또 기회가 있겠지.", "Time ran out on the errand. There will be other chances.")); K.emit("errand", { ok: false }); }
  }
  function render() {
    if (!box) return;
    if (!errand) { box.hidden = true; return; }
    const P = K.player.pos, [x, z] = target(errand), d = errand.B ? Math.max(0, K.distToBuilding(errand.B, P.x, P.z)) : Math.hypot(x - P.x, z - P.z);
    box.hidden = false; box.textContent = `${errand.icon} ${errand.text()}  ${Math.round(d)}m  ${Math.floor(errand.left / 60)}:${String(Math.floor(errand.left % 60)).padStart(2, "0")}`;
  }
  K.errand = { start: startErrand, end: endErrand, get active() { return errand; } };

  // 사람과 대화
  const greet = () => { const h = hour(); return h < 11 ? pick([L("좋은 아침이에요!", "Good morning!"), L("1교시 가는 길이에요. 아직 잠이 덜 깼어요.", "Heading to first period. Still half asleep.")]) : h < 17 ? pick([L("안녕하세요!", "Hi there!"), L("점심 뭐 먹을지 고민 중이에요.", "Still deciding what to get for lunch.")]) : h < 21 ? pick([L("수업 끝! 이제 좀 살 것 같아요.", "Classes are over. I can breathe again."), L("저녁 먹으러 가요.", "Off to get dinner.")]) : pick([L("이 시간에도 불 켜진 방이 많네요.", "Lots of windows still lit at this hour."), L("밤 캠퍼스는 조용해서 좋아요.", "I like how quiet campus gets at night.")]); };
  function chat(person) {
    const P = K.player.pos, near = K.buildingsNear(P.x, P.z, 120).filter(B => B.b.n && B.b.in), B = near.length ? pick(near) : null;
    const lines = [
      greet(),
      L(`${SN()} 캠퍼스는 처음엔 넓어 보여도 금방 익숙해져요.`, `${SN()} feels huge at first, but you get used to it fast.`),
      L("셔틀 시간표는 외워 두면 편해요.", "Memorize the shuttle times. Trust me."),
      L("고양이 보셨어요? 아까 이 근처에 있었는데.", "Have you seen the cat? It was around here a minute ago."),
      L("과제 마감이 오늘이라 뛰어가는 중이에요!", "Assignment due today, so I'm in a hurry!"),
      L("길 잃으면 지도 열어 보세요. 저도 아직 가끔 헤매요.", "If you get lost, open the map. I still do sometimes.")
    ];
    if (B) lines.push(L(`${bname(B)}에 가 봤어요? 안에 은근 볼 게 많아요.`, `Have you been inside ${bname(B)}? There's more there than you'd think.`));
    if (K.loreLines) lines.push(...K.loreLines(B));
    if (K.clock && K.clock.night) lines.push(L("가로등 켜진 길로 다니세요. 그게 제일 예뻐요.", "Take the lamp-lit paths. They're the prettiest."));
    return pick(lines);
  }
  const ERRANDS = [
    { icon: "📒", kind: null, xp: 40, t: n => [`${n}에 있는 친구한테 이 노트 좀 전해 줄 수 있어요?`, `Could you take this notebook to my friend at ${n}?`], g: n => [`노트 전하기: ${n}`, `Deliver notebook: ${n}`] },
    { icon: "☂️", kind: null, xp: 35, t: n => [`${n} 앞에 우산을 두고 왔어요. 대신 가져다줄래요?`, `I left my umbrella outside ${n}. Could you grab it for me?`], g: n => [`우산 찾기: ${n}`, `Fetch umbrella: ${n}`] },
    { icon: "📚", kind: "library", xp: 45, t: n => [`${n}에 이 책 좀 반납해 주세요. 오늘이 마감이에요!`, `Could you return this book to ${n}? It's due today!`], g: n => [`책 반납: ${n}`, `Return book: ${n}`] },
    { icon: "☕", kind: "food", xp: 35, t: n => [`${n}에서 커피 한 잔만 부탁해도 될까요? 실험이 안 끝나요.`, `Could you grab me a coffee from ${n}? My experiment won't finish itself.`], g: n => [`커피 심부름: ${n}`, `Coffee run: ${n}`] }
  ];
  function offer(person) {
    const P = K.player.pos, all = (K.buildings || []).filter(B => B.b.in && B.b.n);
    const e = pick(ERRANDS);
    let pool = all.filter(B => (!e.kind || B.b.k === e.kind || (e.kind === "food" && K.campusFood?.isFood(B))) && (d => d > 80 && d < 600)(Math.hypot(B.c[0] - P.x, B.c[1] - P.z)));
    if (!pool.length) pool = all.filter(B => (d => d > 80 && d < 600)(Math.hypot(B.c[0] - P.x, B.c[1] - P.z)));
    if (!pool.length) return null;
    const B = pick(pool), n = bname(B);
    return { line: L(...e.t(n)), errand: { icon: e.icon, B, xp: e.xp, limit: 120 + Math.hypot(B.c[0] - P.x, B.c[1] - P.z) * .6, text: () => L(...e.g(bname(B))) } };
  }
  function nearest() {
    const P = K.player.pos; let best = null, bd = 2.4;
    for (const p of K.combat?.pedestrians || []) {
      if (p.driver || !p.hp || p.anger || p.prone) continue;
      const d = Math.hypot(p.position.x - P.x, p.position.z - P.z); if (d < bd) { bd = d; best = p; }
    }
    return best;
  }
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  function talk(person) {
    person.rest = Math.max(person.rest || 0, 4);
    const P = K.player.pos; person.yaw = Math.atan2(P.x - person.position.x, P.z - person.position.z);
    const o = !errand && Math.random() < .35 ? offer(person) : null, name = person.name ? person.name() : L("지나가는 사람", "Passerby");
    const card = $("card");
    card.innerHTML = `<h2>💬 ${esc(name)}</h2><div class="fact">${esc(o ? o.line : chat(person))}</div><div class="row"></div>`;
    const row = card.querySelector(".row"), btn = (t, f, ghost) => { const b = document.createElement("button"); b.type = "button"; b.textContent = t; if (ghost) b.className = "ghost"; b.onclick = f; row.append(b); return b; };
    if (o) { btn(L("도와줄게요", "Sure, I'll help"), () => { K.closeCard(); startErrand(o.errand); }); btn(L("다음에요", "Maybe later"), () => K.closeCard(), true); }
    else btn(L("반가웠어요", "Nice talking"), () => K.closeCard(), true);
    const c = document.createElement("button"); c.id = "c-close"; c.hidden = true; c.onclick = () => K.closeCard(); row.append(c);
    card.hidden = false;
    if (!person.talked) { person.talked = 1; K.rpg.addXP(3, L("대화", "Chat")); }
    K.emit("talk", { offer: !!o, person });
    return true;
  }
  let cardWasOpen = false;
  K.onFrame(() => { const c = $("card"); cardWasOpen = !!c && !c.hidden; });
  K.on("act", () => {
    if (cardWasOpen || K.vehicles?.active) return;
    if (K.npcs?.near?.()) return; // 학교 자체 NPC(예: 시립대 npc.js)가 가까우면 양보
    const p = nearest(); if (!p) return;
    if (!$("card").hidden) K.closeCard?.(); // 같은 E로 열린 건물 카드보다 눈앞 사람이 먼저
    talk(p);
  });
  // 건물에 닿으면 심부름 끝(카드를 열지 않아도 6m 안이면 된다)
  K.on("visit", e => { if (errand && errand.B && e && e.B === errand.B) endErrand(true); });
  K.talk = { talk, nearest, offer };

  K.onBuilt(() => {
    const T = K.T;
    beacon = new T.Mesh(new T.CylinderGeometry(1.2, 1.2, 30, 12, 1, true), new T.MeshBasicMaterial({ color: "#ffd24a", transparent: true, opacity: .28, depthWrite: false, side: T.DoubleSide }));
    beacon.visible = false; beacon.name = "errand-beacon"; K.scene.add(beacon);
    box = document.createElement("div"); box.id = "errand"; box.hidden = true; ($("hud") || document.body).append(box);
    (K.helpLines = K.helpLines || []).push(L("지나가는 사람 옆에서 E로 말 걸기. 부탁을 들어주면 노란 빛기둥으로 가면 된다.", "Press E next to a passerby to chat. Accept a favor and head for the yellow beam."));
  });
  K.onFrame((dt, end) => {
    if (!errand) return;
    errand.left -= dt;
    if (errand.left <= 0) return endErrand(false);
    if (!end || (tick += dt) < .4) return; tick = 0;
    const P = K.player.pos, [x, z] = target(errand);
    if (errand.B ? K.distToBuilding(errand.B, P.x, P.z) < 6 : Math.hypot(x - P.x, z - P.z) < 3) return endErrand(true);
    if (beacon) beacon.material.opacity = .2 + .1 * Math.sin(performance.now() / 300);
    render();
  });
})();
