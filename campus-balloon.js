/* campus-balloon.js: 같은 방 풍선 모으기(협동). 🙌 창의 "🎈 풍선 모으기"를 누르면 내 둘레 30~140m 건물 앞에 풍선 6개가 뜨고,
   방 사람 모두가 3분 안에 힘을 합쳐 다 터뜨리면 모두 XP(하루 3번). 풍선 4m 안에 들어가면 저절로 터진다(서버가 자리로 확인).
   혼자서도 할 수 있다. 순위 없이 끝에 누가 몇 개 터뜨렸는지만 채팅 창에 남긴다.
   서버: room.js social kind balloons, pop → {t:"social", kind:"balloons", pts, popped, left, start|pop|done|late}. 시험: tests/balloontest.js */
window.KRPG.onBuilt(K => {
  "use strict";
  const T = THREE, L = (a, b) => I18N.L(a, b), S = window.SCHOOL || { id: "kaist" }, $ = id => document.getElementById(id);
  const KEY = S.id + ".balloon", today = () => new Date().toISOString().slice(0, 10), MAX = 8;
  const load = () => { let o = {}; try { o = JSON.parse(localStorage.getItem(KEY) || "{}"); } catch (e) {} if (o.day !== today()) o = { day: today(), n: 0, all: o.all || 0 }; return o; };
  const save = o => { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} };
  const net = () => (K.net && K.net.online ? K.net : null);
  const B = { on: false, pts: [], popped: [], ends: 0, sent: new Map(), joined: false };

  // 풍선: 공 하나 InstancedMesh(색은 인스턴스마다) + 줄 하나 InstancedMesh
  const COLORS = [0xff5a7a, 0xffc93c, 0x4fc3f7, 0x7ed957, 0xb388ff, 0xff8a3d, 0xff5a7a, 0x4fc3f7];
  const ball = new T.InstancedMesh(new T.SphereGeometry(.75, 14, 10), new T.MeshLambertMaterial({ color: 0xffffff }), MAX);
  const line = new T.InstancedMesh(new T.CylinderGeometry(.02, .02, 2.2, 4), new T.MeshBasicMaterial({ color: 0xeeeeee }), MAX);
  ball.count = line.count = 0; ball.frustumCulled = line.frustumCulled = false; ball.name = "campus-balloon";
  const col = new T.Color(); for (let i = 0; i < MAX; i++) ball.setColorAt(i, col.setHex(COLORS[i]));
  K.scene.add(ball, line);
  const m4 = new T.Matrix4(), hide = new T.Matrix4().makeScale(0, 0, 0), ys = [];

  const chip = document.createElement("div"); chip.id = "campus-balloon"; chip.hidden = true; chip.setAttribute("role", "status");
  ($("hud") || document.body).append(chip);
  const fmt = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
  const left = () => B.popped.filter(x => !x).length;
  function draw() {
    chip.hidden = !B.on; if (!B.on) return;
    const P = K.player.pos; let d = Infinity; B.pts.forEach((q, i) => { if (!B.popped[i]) d = Math.min(d, Math.hypot(q[0] - P.x, q[1] - P.z)); });
    const w = B.waves > 1 ? L(`${B.wave}단계  `, `Stage ${B.wave}  `) : "";
    chip.textContent = w + L(`🎈 풍선 ${B.pts.length - left()}/${B.pts.length}  가장 가까운 것 ${Math.round(d)}m  ${fmt(B.ends - performance.now())}`, `🎈 Balloons ${B.pts.length - left()}/${B.pts.length}  nearest ${Math.round(d)} m  ${fmt(B.ends - performance.now())}`);
  }
  function layout() {
    ball.count = line.count = B.on ? B.pts.length : 0;
    B.pts.forEach((q, i) => { ys[i] = (K.walkHeightAt ? K.walkHeightAt(q[0], q[1]) || 0 : 0) + 3.2; });
    ball.instanceMatrix.needsUpdate = line.instanceMatrix.needsUpdate = true;
  }
  function stop(msg) {
    if (!B.on) return;
    B.on = false; layout(); draw();
    if (msg) { K.toast(msg); K.chat?.sys?.(msg); }
  }
  const mine0 = () => B.by && net() && B.by === net().id;
  K.on("netSocial", m => {
    if (!m || m.kind !== "balloons" || !Array.isArray(m.pts)) return;
    const pts = m.pts.slice(0, MAX).filter(q => Array.isArray(q) && Number.isFinite(q[0]) && Number.isFinite(q[1]));
    if (pts.length < 4) return;
    if (m.start || m.late || !B.on) { B.sent.clear(); B.joined = true; }
    if (m.start) { B.by = m.id; B.gap = 0; }
    Object.assign(B, { on: true, wave: Math.min(9, Number(m.wave) || 1), waves: Math.min(9, Number(m.waves) || 1), pts, popped: pts.map((q, i) => !!(m.popped && m.popped[i])), ends: performance.now() + (m.left || 0) });
    layout();
    const mine = m.id && net() && m.id === net().id, who = String(m.name || "").slice(0, 20);
    if (m.start && B.wave > 1) { K.toast(L(`🎈 ${B.wave}단계! 풍선 ${pts.length}개가 더 떴어요`, `🎈 Stage ${B.wave}! ${pts.length} more balloons`)); K.audio?.blip(800, .12, "triangle", .05, 1200); }
    else if (m.start) { K.toast(mine ? L(`🎈 풍선 ${pts.length}개가 떴어요! 3분 안에 방 사람들과 다 터뜨려요`, `🎈 ${pts.length} balloons are up! Pop them all with your room in 3 minutes`) : L(`🎈 ${who}님이 풍선을 띄웠어요. 같이 터뜨려요!`, `🎈 ${who} released balloons. Help pop them!`)); K.audio?.blip(700, .12, "triangle", .05, 1050); }
    if (Number.isInteger(m.pop)) { K.audio?.blip(mine ? 1400 : 900, .05, "square", .05, 300); if (!mine && !m.done) K.toast(L(`🎈 ${who}님이 하나 터뜨림 (남은 ${left()}개)`, `🎈 ${who} popped one (${left()} left)`)); }
    if (m.done && m.more) {
      // 단계를 깼다: 시간은 그대로 이어지고, 띄운 사람이 2.5초 뒤 다음 단계 풍선을 부른다.
      K.audio?.tune?.([[784, 0, .1], [1175, 120, .2]]);
      const msg = L(`🎈 ${B.wave}단계 성공! 곧 ${B.wave + 1}단계 풍선이 떠요`, `🎈 Stage ${B.wave} cleared! Stage ${B.wave + 1} is coming`);
      K.toast(msg); K.chat?.sys?.(msg);
      B.popped = B.pts.map(() => true); B.gap = performance.now() + 13000; draw();
      if (mine0(m)) setTimeout(() => { const n = net(); if (n && !B.pts.some((q, i) => !B.popped[i])) n.social({ kind: "balloons", pts: spots(Math.min(8, 6 + B.wave)), wave: true }); }, 2500);
      return;
    }
    if (m.done) {
      const by = m.by && typeof m.by === "object" ? Object.entries(m.by).slice(0, 12).map(([n, c]) => `${String(n).slice(0, 20)} ${Number(c) || 0}`).join(", ") : "";
      if (B.joined) { const o = load(); if (o.n < 3) { o.n++; o.all++; save(o); K.rpg && K.rpg.addXP(15, L("풍선을 다 같이 터뜨림", "Popped every balloon together")); } else o.all++, save(o); }
      K.audio?.tune?.([[784, 0, .1], [988, 100, .1], [1175, 200, .1], [1568, 300, .3]]);
      stop(B.waves > 1 ? L(`🎈 ${B.waves}단계까지 다 깼어요! ${by}`, `🎈 All ${B.waves} stages cleared! ${by}`) : L(`🎈 풍선을 다 터뜨렸어요! ${by}`, `🎈 All balloons popped! ${by}`));
      return;
    }
    draw();
  });
  K.on("netStatus", st => { if (st && st.state !== "online") stop(); });

  let acc = 0;
  K.onFrame(dt => {
    if (!B.on) return;
    if (B.gap && performance.now() >= B.gap && !B.popped.some(x => !x)) { B.gap = 0; stop(L(`🎈 ${B.wave}단계까지 깼어요. 다음 풍선은 오지 않았어요`, `🎈 Cleared up to stage ${B.wave}. The next balloons never came`)); return; }
    if (performance.now() >= B.ends) { stop(L(`🎈 시간이 끝났어요. 풍선 ${left()}개가 날아갔어요`, `🎈 Time's up. ${left()} balloon${left() === 1 ? "" : "s"} floated away`)); return; }
    const t = performance.now() / 1000;
    B.pts.forEach((q, i) => {
      if (B.popped[i]) { ball.setMatrixAt(i, hide); line.setMatrixAt(i, hide); return; }
      const y = ys[i] + Math.sin(t * 1.6 + i) * .25;
      m4.makeTranslation(q[0], y, q[1]); ball.setMatrixAt(i, m4);
      m4.makeTranslation(q[0], y - 1.85, q[1]); line.setMatrixAt(i, m4);
    });
    ball.instanceMatrix.needsUpdate = line.instanceMatrix.needsUpdate = true;
    if ((acc += dt) < .2) return; acc = 0; draw();
    const n = net(); if (!n) return;
    const P = K.player.pos;
    B.pts.forEach((q, i) => {
      if (B.popped[i] || Math.hypot(q[0] - P.x, q[1] - P.z) > 4) return;
      if (performance.now() - (B.sent.get(i) || -1e9) < 1200) return;
      B.sent.set(i, performance.now()); n.social({ kind: "pop", i });
    });
  });
  (K.miniHooks = K.miniHooks || []).push((g, pos, k, R) => {
    if (!B.on) return;
    B.pts.forEach((q, i) => {
      if (B.popped[i]) return;
      let dx = (q[0] - pos.x) * k, dz = (q[1] - pos.z) * k; const r = Math.hypot(dx, dz), max = R * k - 6;
      if (r > max) { dx *= max / r; dz *= max / r; }
      g.beginPath(); g.arc(dx, dz, 4, 0, Math.PI * 2); g.fillStyle = "#" + COLORS[i].toString(16).padStart(6, "0"); g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 1; g.stroke();
    });
  });

  // 풍선 자리: 30~140m 안 건물 앞(K.openSpot), 없으면 건물 모서리 바깥, 그것도 없으면 내 둘레 고리
  function spots(n) {
    const P = K.player.pos, out = [], near = (K.buildings || []).filter(b => b && b.c && (d => d > 30 && d < 140)(Math.hypot(b.c[0] - P.x, b.c[1] - P.z)));
    for (let tries = 0; out.length < n && tries < 40 && near.length; tries++) {
      const b = near[Math.floor(Math.random() * near.length)];
      let s = K.openSpot ? K.openSpot(b, Math.random, 3, 8) : null;
      const poly = b.p || (b.b && b.b.p);
      if (!s && Array.isArray(poly) && poly.length) { const v = poly[Math.floor(Math.random() * poly.length)], dx = v[0] - b.c[0], dz = v[1] - b.c[1], l = Math.hypot(dx, dz) || 1; s = [v[0] + dx / l * 4, v[1] + dz / l * 4]; }
      if (s && Math.hypot(s[0] - P.x, s[1] - P.z) < 145 && out.every(o => Math.hypot(o[0] - s[0], o[1] - s[1]) > 15)) out.push([s[0], s[1]]);
    }
    for (let i = 0; out.length < n && i < 20; i++) { const a = Math.random() * Math.PI * 2, r = 30 + Math.random() * 80; out.push([P.x + Math.cos(a) * r, P.z + Math.sin(a) * r]); }
    return out;
  }
  function start() {
    const n = net();
    if (!n) { K.toast(L("방에 들어가야 풍선 모으기를 할 수 있어요 (🌐 함께)", "Join a room first for balloon popping (🌐 Online)")); return; }
    if (B.on) { K.toast(L("벌써 풍선이 떠 있어요", "Balloons are already up")); return; }
    n.social({ kind: "balloons", pts: spots(6) }); K.social && K.social.close && K.social.close();
  }
  const sRow = document.querySelector("#campus-social .cs-row");
  if (sRow) { const b = document.createElement("button"); b.type = "button"; b.textContent = L("🎈 풍선 모으기", "🎈 Balloons"); b.title = L("방 사람들과 3분 안에 풍선 6개 다 터뜨리기", "Pop 6 balloons with your room in 3 minutes"); b.onclick = start; sRow.insertBefore(b, sRow.querySelector(".cs-x")); }
  K.balloon = { start, get on() { return B.on; }, get left() { return left(); }, get pts() { return B.pts.slice(); }, get wave() { return B.wave || 1; } };
  (K.helpLines = K.helpLines || []).push(L("🙌 창의 🎈 풍선 모으기: 근처에 풍선 6개가 뜨면 방 사람들과 3분 안에 다 터뜨린다. 가까이 가면 저절로 터지고, 다 터뜨리면 남은 시간 안에 다음 단계(모두 3단계)가 뜬다.", "🎈 Balloons in the 🙌 panel: 6 balloons appear nearby. Pop them all with your room within 3 minutes just by walking up to them. Clear a stage and the next one (3 in all) appears while time remains."));
});
