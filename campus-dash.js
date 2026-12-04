/* campus-dash.js: 같은 방 깃발 경주. 🙌 창의 "🚩 깃발 경주"를 누르면 120~320m 떨어진 이름 있는 건물 앞에 깃발이 꽂히고,
   방 사람 모두가 2분 안에 먼저 가 닿기를 겨룬다(걸어도, 차를 타도 된다). 깃발 6m 안에 들어가면 저절로 도착을 알리고,
   서버(room.js social dash, dashDone)가 자리를 보고 도착 순서를 매긴다. 1등 30, 2등 20, 3등 10, 그 뒤 5XP(하루 5판).
   깃발은 빛기둥 하나와 미니맵 표시. 학교 대항 순위는 없고 이 판의 방 안 순서만. 시험: tests/dashtest.js */
window.KRPG.onBuilt(K => {
  "use strict";
  const T = THREE, L = (a, b) => I18N.L(a, b), S = window.SCHOOL || { id: "kaist" }, $ = id => document.getElementById(id);
  const KEY = S.id + ".dash", today = () => new Date().toISOString().slice(0, 10), XP = [30, 20, 10];
  const load = () => { let o = {}; try { o = JSON.parse(localStorage.getItem(KEY) || "{}"); } catch (e) {} if (o.day !== today()) o = { day: today(), n: 0, wins: o.wins || 0 }; return o; };
  const save = o => { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} };
  const net = () => (K.net && K.net.online ? K.net : null);
  const D = { on: false, x: 0, z: 0, label: "", ends: 0, sent: false, rank: 0, ranks: [], times: [] };
  // 깃발까지 화면 기준 방향 화살표, 건물별 내 최고 기록(<학교>.dashBest {건물: ms})
  const ARROWS = ["⬆️", "↗️", "➡️", "↘️", "⬇️", "↙️", "⬅️", "↖️"], fwd = new T.Vector3();
  const arrow = (dx, dz) => { if (!K.camera) return ""; K.camera.getWorldDirection(fwd); let a = Math.atan2(dx, dz) - Math.atan2(fwd.x, fwd.z); a = Math.atan2(Math.sin(a), Math.cos(a)); return ARROWS[(Math.round(-a / (Math.PI / 4)) + 8) % 8] + " "; };
  const BKEY = S.id + ".dashBest", bests = () => { try { return JSON.parse(localStorage.getItem(BKEY) || "{}") || {}; } catch (e) { return {}; } };
  const mmss = ms => { const s = Math.max(0, ms / 1000); return `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`; };

  const flag = new T.Group(); flag.visible = false; flag.name = "campus-dash";
  const pole = new T.Mesh(new T.CylinderGeometry(.08, .08, 4.2, 8), new T.MeshLambertMaterial({ color: 0xdddddd })); pole.position.y = 2.1; flag.add(pole);
  const cloth = new T.Mesh(new T.PlaneGeometry(1.4, .9), new T.MeshLambertMaterial({ color: 0xff4d4d, side: T.DoubleSide })); cloth.position.set(.72, 3.7, 0); flag.add(cloth);
  const beam = new T.Mesh(new T.CylinderGeometry(1.2, 1.2, 40, 12, 1, true), new T.MeshBasicMaterial({ color: 0xff6a4d, transparent: true, opacity: .2, depthWrite: false, side: T.DoubleSide })); beam.position.y = 20; flag.add(beam);
  K.scene.add(flag);

  const chip = document.createElement("div"); chip.id = "campus-dash"; chip.hidden = true; chip.setAttribute("role", "status");
  ($("hud") || document.body).append(chip);
  const fmt = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
  const bname = B => (I18N.lang === "en" && B.b.en) || B.b.n || "";
  function draw() {
    const left = D.ends - performance.now();
    chip.hidden = !D.on; if (!D.on) return;
    const P = K.player.pos, d = Math.round(Math.hypot(D.x - P.x, D.z - P.z));
    chip.textContent = D.rank ? L(`🚩 ${D.rank}등으로 도착! 남은 ${fmt(left)}`, `🚩 You finished #${D.rank}! ${fmt(left)} left`)
      : arrow(D.x - P.x, D.z - P.z) + L(`🚩 ${D.label || "깃발"}까지 ${d}m  ${fmt(left)}`, `🚩 ${d} m to ${D.label || "the flag"}  ${fmt(left)}`) + (D.best ? L(`  내 최고 ${mmss(D.best)}`, `  best ${mmss(D.best)}`) : "");
  }
  function end() {
    if (!D.on) return;
    D.on = false; flag.visible = false; draw();
    K.chat?.sys?.(D.ranks.length ? L(`🚩 깃발 경주(${D.label}): ${D.ranks.map((r, i) => `${i + 1}등 ${r}` + (D.times[i] ? ` ${mmss(D.times[i])}` : "")).join(", ")}`, `🚩 Flag race (${D.label}): ${D.ranks.map((r, i) => `#${i + 1} ${r}` + (D.times[i] ? ` ${mmss(D.times[i])}` : "")).join(", ")}`) : L(`🚩 깃발 경주(${D.label}): 아무도 못 닿음`, `🚩 Flag race (${D.label}): nobody made it`));
    if (D.ranks.length) K.toast(L(`🚩 깃발 경주 끝! ${D.ranks.map((r, i) => `${i + 1}등 ${r}`).join(", ")}`, `🚩 Flag race over! ${D.ranks.map((r, i) => `#${i + 1} ${r}`).join(", ")}`));
    else K.toast(L("🚩 깃발 경주 끝. 아무도 못 닿았어요", "🚩 Flag race over. Nobody made it"));
  }
  K.on("netSocial", m => {
    if (!m) return;
    if (m.kind === "dash" && Number.isFinite(m.x) && Number.isFinite(m.z) && m.left > 0) {
      Object.assign(D, { on: true, x: m.x, z: m.z, label: String(m.label || "").slice(0, 30), ends: performance.now() + m.left, sent: false, rank: 0, ranks: [], times: [] });
      D.best = bests()[D.label] || 0;
      const y = K.walkHeightAt ? K.walkHeightAt(m.x, m.z) || 0 : 0; flag.position.set(m.x, y, m.z); flag.visible = true;
      if (!m.late) { K.toast(m.id === (net() && net().id) ? L(`🚩 깃발을 꽂았어요: ${D.label}. 먼저 가 닿아요!`, `🚩 Flag planted at ${D.label}. Race there!`) : L(`🚩 ${String(m.name || "").slice(0, 20)}님의 깃발 경주: ${D.label}까지 먼저 가요!`, `🚩 ${String(m.name || "").slice(0, 20)} started a flag race to ${D.label}. Go!`)); K.audio?.blip(520, .18, "square", .06, 1040); }
      draw();
    } else if (m.kind === "dashRank" && D.on) {
      const who = String(m.name || "").slice(0, 20); D.ranks[m.n - 1] = who; const t = Number(m.ms) > 0 ? Number(m.ms) : 0; D.times[m.n - 1] = t;
      if (m.id === (net() && net().id)) {
        D.rank = m.n; const o = load(), xp = XP[m.n - 1] || 5;
        if (o.n < 5) { o.n++; if (m.n === 1) o.wins++; save(o); K.rpg && K.rpg.addXP(xp, L(`깃발 경주 ${m.n}등`, `Flag race #${m.n}`)); }
        else K.toast(L(`🚩 ${m.n}등으로 도착!`, `🚩 You finished #${m.n}!`));
        K.audio?.tune?.([[659, 0, .12], [880, 110, .12], [1175, 220, .3]]);
        if (t && D.label) { const b = bests(), old = b[D.label]; if (!old || t < old) { b[D.label] = Math.round(t); try { localStorage.setItem(BKEY, JSON.stringify(b)); } catch (e) {}
          K.toast(old ? L(`⏱ ${D.label} 새 기록 ${mmss(t)} (전 ${mmss(old)})`, `⏱ New best to ${D.label}: ${mmss(t)} (was ${mmss(old)})`) : L(`⏱ ${D.label}까지 ${mmss(t)}`, `⏱ ${mmss(t)} to ${D.label}`)); } }
      } else K.toast(L(`🚩 ${who}님 ${m.n}등 도착`, `🚩 ${who} finished #${m.n}`) + (t ? ` ${mmss(t)}` : ""));
      draw();
    }
  });
  K.on("netStatus", st => { if (st && st.state !== "online" && D.on) { D.on = false; flag.visible = false; draw(); } });

  let acc = 0;
  K.onFrame(dt => {
    if (!D.on) return;
    cloth.rotation.y = Math.sin(performance.now() / 300) * .25; beam.material.opacity = .15 + .07 * Math.sin(performance.now() / 260);
    if (performance.now() >= D.ends) { end(); return; }
    if ((acc += dt) < .2) return; acc = 0; draw();
    const n = net(); if (!n || D.sent || D.rank) return;
    const P = K.player.pos; if (Math.hypot(D.x - P.x, D.z - P.z) < 6) { D.sent = true; n.social({ kind: "dashDone" }); setTimeout(() => { D.sent = false; }, 1500); }
  });
  (K.miniHooks = K.miniHooks || []).push((g, pos, k, R) => {
    if (!D.on) return;
    let dx = (D.x - pos.x) * k, dz = (D.z - pos.z) * k; const r = Math.hypot(dx, dz), max = R * k - 8;
    if (r > max) { dx *= max / r; dz *= max / r; } // 멀면 테두리에 붙여 방향만
    g.fillStyle = "#ff4d4d"; g.strokeStyle = "#fff"; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(dx, dz - 7); g.lineTo(dx + 6, dz + 4); g.lineTo(dx - 6, dz + 4); g.closePath(); g.fill(); g.stroke();
  });

  // 깃발 자리 고르기: 지금 자리에서 120~320m, 이름 있는 건물 앞(가능하면 K.openSpot으로 빈 땅)
  function pick() {
    const P = K.player.pos, list = (K.buildings || []).filter(B => B.b && B.b.n && B.c && (d => d > 120 && d < 320)(Math.hypot(B.c[0] - P.x, B.c[1] - P.z)));
    if (!list.length) return null;
    const B = list[Math.floor(Math.random() * list.length)];
    let spot = K.openSpot ? K.openSpot(B, Math.random, 4, 10) : null;
    const poly = B.p || B.b.p;
    if (!spot && Array.isArray(poly) && poly.length) { // openSpot이 없으면(KAIST 판) 내 쪽 모서리에서 4m 바깥
      let v = poly[0], vd = Infinity; for (const q of poly) { const d = Math.hypot(q[0] - P.x, q[1] - P.z); if (d < vd) { vd = d; v = q; } }
      const dx = v[0] - B.c[0], dz = v[1] - B.c[1], l = Math.hypot(dx, dz) || 1; spot = [v[0] + dx / l * 4, v[1] + dz / l * 4];
    }
    return { x: spot ? spot[0] : B.c[0], z: spot ? spot[1] : B.c[1], label: bname(B) };
  }
  function start() {
    const n = net();
    if (!n) { K.toast(L("방에 들어가야 깃발 경주를 할 수 있어요 (🌐 함께)", "Join a room first for a flag race (🌐 Online)")); return; }
    if (n.peers.size < 1) { K.toast(L("같은 방에 한 명은 더 있어야 해요", "You need at least one more person in the room")); return; }
    if (D.on) { K.toast(L("벌써 깃발 경주 중이에요", "A flag race is already on")); return; }
    const t = pick(); if (!t) { K.toast(L("깃발을 꽂을 만한 건물이 근처에 없어요", "No building nearby to plant a flag")); return; }
    n.social({ kind: "dash", x: t.x, z: t.z, label: t.label }); K.social && K.social.close && K.social.close();
  }
  const sRow = document.querySelector("#campus-social .cs-row");
  if (sRow) { const b = document.createElement("button"); b.type = "button"; b.textContent = L("🚩 깃발 경주", "🚩 Flag race"); b.title = L("같은 방 사람들과 건물 앞 깃발까지 경주", "Race your room to a flag by a building"); b.onclick = start; sRow.insertBefore(b, sRow.querySelector(".cs-x")); }
  K.dash = { start, get on() { return D.on; }, get rank() { return D.rank; }, get target() { return D.on ? { x: D.x, z: D.z, label: D.label } : null; }, get times() { return D.times.slice(); }, get best() { return bests(); } };
  (K.helpLines = K.helpLines || []).push(L("🙌 창의 🚩 깃발 경주: 근처 건물 앞에 깃발을 꽂고 방 사람들과 2분 안에 먼저 닿기. 걸어도 차를 타도 된다. 막대의 화살표가 깃발 쪽을 가리키고, 건물마다 내 최고 기록이 남는다.", "🚩 Flag race in the 🙌 panel: plant a flag by a nearby building and race your room there within 2 minutes, on foot or by car. The arrow points to the flag, and your best time to each building is kept."));
});
