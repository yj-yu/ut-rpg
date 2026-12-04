/* campus-poll.js: 같은 방 "어디로 갈까" 투표. 🙌 창의 "🗳 어디로 갈까"를 누르면 근처 이름 있는 건물 세 곳이 후보로 뜨고, 방 사람들이 20초 동안 한 표씩(바꿔도 된다) 고른다.
   끝나면 가장 많이 나온 곳(같으면 제비뽑기)에 📍 모이기 표시가 찍힌다(campus-social.js의 ping 표시를 그대로 쓴다). 3분 안에 그곳 15m 안에 오면 8XP(하루 3번).
   서버: room.js social pollStart {opts}, vote {i} → kind "poll" {start|late|counts|done, win}. 시험: tests/polltest.js */
window.KRPG.onBuilt(K => {
  "use strict";
  const L = (a, b) => I18N.L(a, b), S = window.SCHOOL || { id: "kaist" }, $ = id => document.getElementById(id);
  const KEY = S.id + ".poll", today = () => new Date().toISOString().slice(0, 10);
  const load = () => { let o = {}; try { o = JSON.parse(localStorage.getItem(KEY) || "{}"); } catch (e) {} if (o.day !== today()) o = { day: today(), n: 0, all: o.all || 0 }; return o; };
  const save = o => { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} };
  const net = () => (K.net && K.net.online ? K.net : null);
  const P = { on: false, opts: [], counts: [], mine: -1, ends: 0, name: "", goal: null };
  const box = document.createElement("div"); box.id = "campus-poll"; box.hidden = true;
  ($("hud") || document.body).append(box);
  const nm = o => L(o.n, o.en || o.n);
  function draw() {
    box.hidden = !P.on; if (!P.on) return;
    const s = Math.max(0, Math.ceil((P.ends - performance.now()) / 1000));
    box.textContent = "";
    const h = document.createElement("b"); h.textContent = L(`🗳 ${P.name}님: 어디로 갈까?  ${s}초`, `🗳 ${P.name}: where should we go?  ${s}s`); box.append(h);
    P.opts.forEach((o, i) => {
      const b = document.createElement("button"); b.type = "button"; b.className = i === P.mine ? "pl-on" : "";
      const d = Math.round(Math.hypot(o.x - K.player.pos.x, o.z - K.player.pos.z));
      b.textContent = `${nm(o)}  ${d}m  ${"●".repeat(Math.min(P.counts[i] || 0, 9))}${(P.counts[i] || 0) > 9 ? "+" : ""}`;
      b.onclick = () => { const n = net(); if (!n) return; P.mine = i; n.social({ kind: "vote", i }); draw(); };
      box.append(b);
    });
  }
  K.on("netSocial", m => {
    if (!m || m.kind !== "poll") return;
    if (Array.isArray(m.counts)) P.counts = m.counts.map(c => Number(c) || 0);
    if (m.done) {
      if (!P.on && !m.opts) return;
      P.on = false; draw();
      const opts = Array.isArray(m.opts) ? m.opts : P.opts, w = opts[m.win];
      if (!w || !Number.isFinite(w.x) || !Number.isFinite(w.z)) return;
      const total = P.counts.reduce((a, b) => a + b, 0);
      const msg = total ? L(`🗳 투표 결과: ${nm(w)} 앞에서 모여요! (${P.counts[m.win]}표)`, `🗳 Vote result: meet at ${nm(w)}! (${P.counts[m.win]} vote${P.counts[m.win] === 1 ? "" : "s"})`)
        : L(`🗳 아무도 안 골라서 제비뽑기로 ${nm(w)}`, `🗳 Nobody voted, so the draw picked ${nm(w)}`);
      K.chat?.sys?.(msg);
      K.emit("netSocial", { t: "social", kind: "ping", id: "poll", name: L("🗳 투표", "🗳 Vote") + " " + nm(w), x: w.x, z: w.z });
      P.goal = { x: w.x, z: w.z, until: performance.now() + 180000, name: nm(w) };
      return;
    }
    if (Array.isArray(m.opts) && (m.start || m.late)) {
      const opts = m.opts.slice(0, 4).filter(o => o && typeof o.n === "string" && Number.isFinite(o.x) && Number.isFinite(o.z)).map(o => ({ n: o.n.slice(0, 40), en: String(o.en || o.n).slice(0, 60), x: o.x, z: o.z }));
      if (opts.length < 2 || !(m.left > 0)) return;
      Object.assign(P, { on: true, opts, mine: -1, ends: performance.now() + m.left, name: String(m.name || "").slice(0, 20) });
      if (m.start) { K.toast(L(`🗳 ${P.name}님이 어디로 갈지 투표를 열었어요. 20초 안에 골라요`, `🗳 ${P.name} opened a vote on where to go. Pick within 20s`)); K.audio?.blip(740, .1, "triangle", .05, 990); }
    }
    draw();
  });
  K.on("netStatus", st => { if (st && st.state !== "online") { P.on = false; P.goal = null; draw(); } });
  let acc = 0;
  K.onFrame(dt => {
    if ((acc += dt) < .3) return; acc = 0;
    if (P.on) { if (performance.now() > P.ends + 6000) { P.on = false; } draw(); }
    const mt = P.meet, n = K.net && K.net.online ? K.net : null;
    if (mt && n) { // 내가 닿은 뒤: 방 사람이 모두 20m 안에 오면 다 모였다고 한 번 축하
      if (performance.now() > mt.until) P.meet = null;
      else {
        let c = 1; for (const [, p] of n.peers) if (p.position && Math.hypot(p.position.x - mt.x, p.position.z - mt.z) < 20) c++;
        const all = n.peers.size + 1;
        if (c > mt.c && c < all) K.toast(L(`🗳 ${mt.name}에 ${c}/${all}명 모였어요`, `🗳 ${c}/${all} gathered at ${mt.name}`));
        mt.c = Math.max(mt.c, c);
        if (all >= 2 && c >= all) {
          P.meet = null; const o = load(); if ((o.full || 0) < 3) { o.full = (o.full || 0) + 1; save(o); K.rpg && K.rpg.addXP(6, L("투표한 곳에 다 같이 모임", "Everyone met at the voted spot")); }
          K.toast(L(`🎉 ${all}명 다 모였어요! 한 장 찍어 볼까요?`, `🎉 All ${all} of you made it! Time for a photo?`)); K.chat?.sys?.(L(`🗳 ${mt.name}에 ${all}명 다 모임`, `🗳 All ${all} gathered at ${mt.name}`));
          K.audio?.tune?.([[523, 0, .1], [659, 100, .1], [784, 200, .1], [1047, 300, .3]]);
        }
      }
    }
    const g = P.goal; if (!g) return;
    if (performance.now() > g.until) { P.goal = null; return; }
    if (Math.hypot(g.x - K.player.pos.x, g.z - K.player.pos.z) < 15) {
      P.goal = null; P.meet = { x: g.x, z: g.z, until: g.until, name: g.name, c: 1 }; const o = load(); o.all++;
      if (o.n < 3) { o.n++; K.rpg && K.rpg.addXP(8, L("투표한 곳에 모임", "Met at the voted spot")); }
      save(o); K.toast(L(`🗳 ${g.name}에 도착! 다 같이 모였나요?`, `🗳 Made it to ${g.name}! Is everyone here?`)); K.audio?.tune?.([[659, 0, .08], [880, 90, .2]]);
    }
  });
  function pick() {
    const Pp = K.player.pos, seen = new Set(), list = (K.buildings || []).filter(B => B && B.b && B.b.n && B.c && (d => d > 60 && d < 400)(Math.hypot(B.c[0] - Pp.x, B.c[1] - Pp.z)));
    for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
    const out = [];
    for (const B of list) {
      if (out.length >= 3) break;
      const n = String(B.b.n).slice(0, 40); if (seen.has(n)) continue; seen.add(n);
      const s = K.openSpot ? K.openSpot(B, Math.random, 3, 8) : null, x = s ? s[0] : B.c[0], z = s ? s[1] : B.c[1];
      out.push({ n, en: String(B.b.en || n).slice(0, 60), x, z });
    }
    return out;
  }
  function start() {
    const n = net();
    if (!n) { K.toast(L("방에 들어가야 투표를 열 수 있어요 (🌐 함께)", "Join a room first to open a vote (🌐 Online)")); return; }
    if (n.peers.size < 1) { K.toast(L("같은 방에 한 명은 더 있어야 해요", "You need at least one more person in the room")); return; }
    if (P.on) { K.toast(L("벌써 투표 중이에요", "A vote is already open")); return; }
    const opts = pick(); if (opts.length < 2) { K.toast(L("근처에 이름 있는 건물이 모자라요", "Not enough named buildings nearby")); return; }
    n.social({ kind: "pollStart", opts }); K.social && K.social.close && K.social.close();
  }
  const sRow = document.querySelector("#campus-social .cs-row");
  if (sRow) { const b = document.createElement("button"); b.type = "button"; b.textContent = L("🗳 어디로 갈까", "🗳 Where to?"); b.title = L("근처 건물 세 곳으로 방 사람들과 20초 투표, 정해진 곳에 모이기", "20 second room vote between three nearby buildings, then meet there"); b.onclick = start; sRow.insertBefore(b, sRow.querySelector(".cs-x")); }
  K.poll = { start, pick, vote: i => { const n = net(); if (n) { P.mine = i; n.social({ kind: "vote", i }); } }, get on() { return P.on; }, get counts() { return P.counts.slice(); }, get goal() { return P.goal; } };
  (K.helpLines = K.helpLines || []).push(L("🙌 창의 🗳 어디로 갈까: 근처 건물 세 곳을 두고 방 사람들과 20초 투표, 뽑힌 곳에 📍가 찍힌다. 방 사람이 다 모이면 축하가 뜬다.", "🗳 Where to? in the 🙌 panel: a 20 second room vote between three nearby buildings; the winner gets a 📍 marker, and you get a cheer when the whole room gathers there."));
});
