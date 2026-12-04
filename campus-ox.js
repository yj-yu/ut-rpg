/* campus-ox.js: 다 같이 OX 퀴즈(campus-quiz.js의 혼자 푸는 OX와 다른 놀이). 🙌 창의 "⭕ 다 같이 OX"를 누르면 내가 출제자가 되어
   학교 상식(content/facts.json) 한 문장이 방 전체에 뜨고, 내 왼쪽 땅에 O, 오른쪽에 X 동그라미가 생긴다. 15초 안에 맞다고 생각하는 동그라미로 뛰어간다.
   채점은 서버가 그 순간 선 자리로 한다(답은 끝날 때만 온다). 맞힌 사람 10XP(하루 3번), 출제자는 빠진다. 순위 없이 누가 맞혔는지만 남긴다.
   서버: room.js social oxStart → {t:"social", kind:"ox", start|late|done}. 시험: tests/oxtest.js */
window.KRPG.onBuilt(K => {
  "use strict";
  const T = THREE, L = (a, b) => I18N.L(a, b), S = window.SCHOOL || { id: "kaist" }, $ = id => document.getElementById(id);
  const KEY = S.id + ".ox", today = () => new Date().toISOString().slice(0, 10);
  const load = () => { let o = {}; try { o = JSON.parse(localStorage.getItem(KEY) || "{}"); } catch (e) {} if (o.day !== today()) o = { day: today(), n: 0, all: o.all || 0 }; return o; };
  const save = o => { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} };
  const net = () => (K.net && K.net.online ? K.net : null), me = () => net() && net().id;
  const NUM = /\d[\d,]*(\.\d+)?/g, r = Math.random;
  let facts = null;
  fetch("content/facts.json").then(x => x.ok ? x.json() : null).then(j => { facts = (j && j.facts || []).filter(f => f && f.t && f.en && f.t.length <= 300 && f.en.length <= 300); }).catch(() => { facts = []; });
  function fake(f, r) {
    const ko = [...new Set(f.t.match(NUM) || [])], en = new Set(f.en.match(NUM) || []);
    const both = ko.filter(x => en.has(x) && x.replace(/,/g, "") !== "0" && !f.t.includes("·" + x) && !f.t.includes(x + "·") && !new RegExp("(^|[^\\d])" + x + "\\s?(월|일|시|분|학번)").test(f.t)); if (!both.length) return null;
    const s = both[Math.floor(r() * both.length)], v = +s.replace(/,/g, "");
    let w;
    if (/\./.test(s)) w = (v * (r() < .5 ? .7 : 1.4)).toFixed(s.split(".")[1].length);
    else if (v >= 1800 && v <= 2100) w = String(v + (r() < .5 ? -1 : 1) * (2 + Math.floor(r() * 9)));
    else if (v <= 3) w = String(v + 1 + Math.floor(r() * 2));
    else { const k = r() < .5 ? .5 + r() * .3 : 1.3 + r() * .7; w = String(Math.max(1, Math.round(v * k))); if (w === String(v)) w = String(v + 1); if (s.includes(",")) w = (+w).toLocaleString("en-US"); }
    const rep = t => t.replace(new RegExp("(^|[^\\d,.])" + s.replace(/[.,]/g, "\\$&") + "(?![\\d])", "g"), (m, a) => a + w);
    const t = rep(f.t), e = rep(f.en); if (t === f.t || e === f.en) return null;
    return { t, en: e };
  }
  function pick() {
    if (!facts || !facts.length) return null;
    for (let t = 0; t < 12; t++) {
      const f = facts[Math.floor(r() * facts.length)];
      if (r() < .5) return { q: { t: f.t, en: f.en }, real: { t: f.t, en: f.en }, ok: true };
      const x = (K.quiz && K.quiz.fake ? K.quiz.fake : fake)(f, r);
      if (x && x.t.length <= 300 && x.en.length <= 300) return { q: x, real: { t: f.t, en: f.en }, ok: false };
    }
    const f = facts[0]; return { q: { t: f.t, en: f.en }, real: { t: f.t, en: f.en }, ok: true };
  }

  // 땅의 O, X 동그라미와 떠 있는 글자. 처음 쓸 때 만든다(부팅 때 그리기 호출을 늘리지 않게).
  let marks = null;
  function mark(ch, color) {
    const g = new T.Group();
    const ring = new T.Mesh(new T.RingGeometry(4.4, 5, 40), new T.MeshBasicMaterial({ color, transparent: true, opacity: .75, side: T.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = .08; ring.renderOrder = 2;
    const cv = document.createElement("canvas"); cv.width = cv.height = 128; const c = cv.getContext("2d");
    c.fillStyle = "#" + color.toString(16).padStart(6, "0"); c.beginPath(); c.arc(64, 64, 60, 0, Math.PI * 2); c.fill();
    c.fillStyle = "#fff"; c.font = "bold 92px sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(ch, 64, 70);
    const sp = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(cv), depthWrite: false })); sp.scale.set(2.6, 2.6, 1); sp.position.y = 3.4;
    g.add(ring, sp); g.visible = false; K.scene.add(g); return g;
  }
  function place(x, z) {
    if (!marks) marks = [mark("O", 0x2f7de1), mark("X", 0xe0483c)];
    const gy = (a, b) => (K.walkHeightAt ? K.walkHeightAt(a, b) : 0) || 0;
    marks[0].position.set(x - 7, gy(x - 7, z), z); marks[1].position.set(x + 7, gy(x + 7, z), z);
    marks.forEach(m => m.visible = true);
  }
  const hideMarks = () => { if (marks) marks.forEach(m => m.visible = false); };

  const box = document.createElement("div"); box.id = "campus-ox"; box.hidden = true; box.setAttribute("role", "status");
  ($("hud") || document.body).append(box);
  const G = { on: false, by: "", name: "", q: null, ends: 0, x: 0, z: 0, set: null }; // set: 골든벨 {round, of, alive(이름), aliveIds}
  function side() {
    const P = K.player && K.player.pos; if (!P) return "";
    if (Math.hypot(P.x - (G.x - 7), P.z - G.z) <= 5) return "O";
    if (Math.hypot(P.x - (G.x + 7), P.z - G.z) <= 5) return "X";
    return "";
  }
  const hEl = document.createElement("b"), qEl = document.createElement("div"), wEl = document.createElement("small"), go = document.createElement("button");
  qEl.className = "ox-q"; go.type = "button"; go.className = "ox-go"; go.textContent = L("⚡ 바로 합류", "⚡ Jump in");
  go.title = L("O, X 동그라미 사이로 바로 간다", "Go straight to the spot between O and X");
  go.onclick = () => { if (!G.on || (K.vehicles && K.vehicles.active)) return; const P = K.player.pos; P.x = G.x; P.z = G.z + 6; draw(); };
  box.append(hEl, qEl, wEl, go);
  function draw() {
    box.hidden = !G.on; if (!G.on) return;
    const s = Math.max(0, Math.ceil((G.ends - performance.now()) / 1000)), sd = side(), host = G.by === me();
    const far = !host && K.player && Math.hypot(K.player.pos.x - G.x, K.player.pos.z - G.z) > 25;
    const where = host ? L("출제자는 구경해요", "You're the quizmaster, just watch")
      : sd ? L(`지금 ${sd} 동그라미 안`, `Standing in ${sd}`) : far ? L("멀리 있어요. 바로 합류해도 돼요", "You're far away. Jump in if you like") : L("O나 X 동그라미 안으로!", "Get inside O or X!");
    const st = G.set, out = st && st.aliveIds && !host && !st.aliveIds.includes(me());
    hEl.textContent = st ? L(`🔔 골든벨 ${st.round}/${st.of}  ${s}초`, `🔔 Golden bell ${st.round}/${st.of}  ${s}s`) + (st.alive ? L(`  남은 사람 ${st.alive.length}명`, `  ${st.alive.length} still in`) : "")
      : L(`⭕❌ ${G.name}님의 OX  ${s}초`, `⭕❌ ${G.name}'s quiz  ${s}s`);
    if (out) { wEl.textContent = (sd ? L(`지금 ${sd}. `, `In ${sd}. `) : "") + L("탈락했지만 계속 풀어 봐요", "You're out, but keep playing for fun"); wEl.className = sd ? "ox-" + sd : ""; qEl.textContent = G.q ? L(G.q.t, G.q.en) : ""; go.hidden = !far; return; }
    qEl.textContent = G.q ? L(G.q.t, G.q.en) : "";
    wEl.textContent = where; wEl.className = sd ? "ox-" + sd : "";
    go.hidden = !far || !!(K.vehicles && K.vehicles.active);
  }
  function stop(msg, keep) { G.on = false; if (!keep) { hideMarks(); G.set = null; } draw(); if (msg) { K.toast(msg, true); K.chat?.sys?.(msg); } }
  const used = new Set();
  function next() { // 골든벨 출제자: 다음 문제(같은 문장은 다시 안 낸다)
    const n = net(); if (!n) return;
    let p = null; for (let t = 0; t < 10; t++) { p = pick(); if (p && !used.has(p.real.t)) break; }
    if (!p) return; used.add(p.real.t);
    n.social({ kind: "oxStart", q: p.q, real: p.real, ok: p.ok, series: true });
  }
  function bellEnd(alive) {
    const names = nm(alive), win = names.length && G.lastAlive && G.lastAlive.includes(me());
    if (win) { const o = load(); o.bell = (o.bell || 0) + 1; if ((o.bellXP || 0) < 3) { o.bellXP = (o.bellXP || 0) + 1; K.rpg && K.rpg.addXP(20, L("골든벨 끝까지 남음", "Golden bell survivor")); } save(o); K.audio?.tune?.([[784, 0, .1], [988, 110, .1], [1175, 220, .1], [1568, 330, .35]]); }
    hideMarks(); G.set = null; G.lastAlive = null;
    const msg = names.length ? L(`🔔 골든벨 끝! 끝까지 남은 사람: ${names.join(", ")}`, `🔔 Golden bell over! Still standing: ${names.join(", ")}`) : L("🔔 골든벨 끝! 이번엔 모두 탈락했어요. 다음 판에 다시", "🔔 Golden bell over! Everyone got knocked out this time");
    K.toast(msg, true); K.chat?.sys?.(msg);
  }
  const nm = a => Array.isArray(a) ? a.slice(0, 20).map(x => String(x).slice(0, 20)) : [];
  K.on("netSocial", m => {
    if (!m || m.kind !== "ox") return;
    if (m.done) {
      if (!G.on && !m.real) return;
      const right = nm(m.right), wrong = nm(m.wrong), mine = Array.isArray(m.ids) && m.ids.includes(me());
      const ans = m.ok ? L("정답은 O, 맞는 말이에요.", "The answer is O, it's true.") : L("정답은 X. 원래는 이래요: ", "The answer is X. Actually: ") + (m.real ? L(String(m.real.t || ""), String(m.real.en || "")) : "");
      const who = right.length ? L(`맞힌 사람: ${right.join(", ")}`, `Got it: ${right.join(", ")}`) : L("아무도 못 맞혔어요", "Nobody got it");
      if (mine) {
        const o = load(); o.all++; if (o.n < 3) { o.n++; K.rpg && K.rpg.addXP(10, L("다 같이 OX 정답", "Group quiz answer")); } save(o);
        K.audio?.tune?.([[784, 0, .08], [1047, 90, .1], [1319, 180, .25]]);
      } else if (G.by !== me() && wrong.length) K.audio?.blip(220, .18, "square", .05, 150);
      if (m.series) {
        G.lastAlive = Array.isArray(m.aliveIds) ? m.aliveIds.slice(0, 30) : [];
        const out = G.set && G.set.aliveIds && G.set.aliveIds.includes(me()) && !G.lastAlive.includes(me());
        if (m.revive) K.toast(L("🔔 살아 있던 사람이 모두 틀려서 이번 문제는 다 같이 부활!", "🔔 Everyone still in got it wrong, so this round everyone survives!"));
        const tail = L(` (${m.round}/${m.of}, 남은 사람 ${nm(m.alive).length}명)`, ` (${m.round}/${m.of}, ${nm(m.alive).length} still in)`) + (out || (m.round === 1 && !G.lastAlive.includes(me()) && G.by !== me()) ? L(" 나는 탈락", " You're out") : "");
        stop(`⭕❌ ${ans}${tail}`, !m.final);
        if (m.final) bellEnd(m.alive);
        else if (G.by === me()) setTimeout(next, 4000);
        return;
      }
      stop(`⭕❌ ${ans} ${who}`);
      return;
    }
    if (m.seriesEnd) { if (G.set || G.lastAlive) bellEnd(m.alive); return; }
    if (!(m.left > 0) || !m.q || !Number.isFinite(m.x) || !Number.isFinite(m.z)) return;
    Object.assign(G, { on: true, by: String(m.by || ""), name: String(m.name || "").slice(0, 20), q: { t: String(m.q.t || ""), en: String(m.q.en || "") }, ends: performance.now() + m.left, x: m.x, z: m.z });
    place(m.x, m.z);
    G.set = m.series ? { round: Number(m.round) || 1, of: Number(m.of) || 5, alive: Array.isArray(m.alive) ? nm(m.alive) : null, aliveIds: Array.isArray(m.aliveIds) ? m.aliveIds.slice(0, 30) : null } : null;
    if (m.start && m.series && m.round > 1) { K.audio?.blip(660, .1, "triangle", .05, 990); draw(); return; }
    if (m.start) {
      if (m.series) K.toast(G.by === me() ? L("🔔 골든벨 시작! 다섯 문제, 틀리면 탈락. 동그라미는 이 자리 그대로예요", "🔔 Golden bell! Five questions, one wrong and you're out. The circles stay right here")
        : L(`🔔 ${G.name}님의 골든벨! 다섯 문제, 틀리면 탈락. 15초 안에 O나 X로`, `🔔 ${G.name}'s golden bell! Five questions, one wrong and you're out. Run to O or X within 15s`));
      else K.toast(G.by === me() ? L("⭕❌ 문제를 냈어요! 내 왼쪽이 O, 오른쪽이 X. 15초 뒤 채점", "⭕❌ Question's out! O is to your left, X to your right. Judging in 15s")
        : L(`⭕❌ ${G.name}님이 OX 문제를 냈어요! 15초 안에 O나 X 동그라미로`, `⭕❌ ${G.name} asked a true or false question! Run to O or X within 15s`));
      K.audio?.blip(660, .1, "triangle", .05, 990);
    }
    draw();
  });
  K.on("netStatus", st => { if (st && st.state !== "online" && G.on) stop(); });
  let acc = 0;
  K.onFrame(dt => {
    if (!G.on) return;
    if (performance.now() > G.ends + 6000) { stop(); return; } // 결과를 못 받았을 때
    if ((acc += dt) < .2) return; acc = 0; draw();
  });
  (K.miniHooks = K.miniHooks || []).push((g, pos, k) => {
    if (!G.on) return;
    [[G.x - 7, "#2f7de1", "O"], [G.x + 7, "#e0483c", "X"]].forEach(([x, c, ch]) => {
      const dx = (x - pos.x) * k, dz = (G.z - pos.z) * k;
      g.beginPath(); g.arc(dx, dz, 6, 0, Math.PI * 2); g.fillStyle = c; g.fill();
      g.fillStyle = "#fff"; g.font = "bold 9px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(ch, dx, dz + .5);
    });
  });
  function start() {
    const n = net();
    if (!n) { K.toast(L("방에 들어가야 다 같이 OX를 할 수 있어요 (🌐 함께)", "Join a room first for the group quiz (🌐 Online)")); return; }
    if (n.peers.size < 1) { K.toast(L("같은 방에 한 명은 더 있어야 해요", "You need at least one more person in the room")); return; }
    if (G.on) { K.toast(L("벌써 OX 문제가 진행 중이에요", "A quiz is already running")); return; }
    if (K.vehicles && K.vehicles.active) { K.toast(L("차에서 내려서 내요", "Get out of the car first")); return; }
    const p = pick(); if (!p) { K.toast(L("문제를 불러오는 중이에요. 잠시 뒤에 다시", "Loading questions. Try again in a moment")); return; }
    used.clear(); used.add(p.real.t); n.social({ kind: "oxStart", q: p.q, real: p.real, ok: p.ok, series: true }); K.social && K.social.close && K.social.close();
  }
  const sRow = document.querySelector("#campus-social .cs-row");
  if (sRow) { const b = document.createElement("button"); b.type = "button"; b.textContent = L("🔔 OX 골든벨", "🔔 Golden bell quiz"); b.title = L("방 사람들에게 학교 상식 OX 다섯 문제. O, X 동그라미로 뛰어가 답하고 틀리면 탈락", "Five campus true or false questions for your room. Run to O or X; one wrong and you are out"); b.onclick = start; sRow.insertBefore(b, sRow.querySelector(".cs-x")); }
  K.ox = { start, pick, get on() { return G.on; }, get side() { return side(); }, get q() { return G.q; }, get set() { return G.set; } };
  (K.helpLines = K.helpLines || []).push(L("🙌 창의 🔔 OX 골든벨: 학교 상식 다섯 문제. 방 사람들이 15초 안에 O나 X 동그라미로 뛰어가 답하고, 틀리면 탈락, 끝까지 남으면 20XP.", "🔔 Golden bell quiz in the 🙌 panel: five campus true or false questions. Run to O or X within 15 seconds; one wrong and you are out. Last ones standing get 20 XP."));
});
