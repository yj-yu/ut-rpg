/* campus-hide.js: 같은 방 보물 숨기기(campus-treasure.js의 혼자 하는 깜짝 보물 사냥과 다른 놀이). 🙌 창의 "💎 보물 숨기기"를 누르면 지금 선 자리에 보물이 숨겨지고(방에 2명 이상, 걸어서),
   다른 사람들은 2분 동안 "뜨거워요, 따뜻해요..." 느낌만 듣고 찾는다. 남은 1분부터는 서버가 방향(각도)도 알려 줘서 칩에 카메라 기준 화살표가 뜬다. 3m 안에 들어가면 찾음. 자리는 서버만 알고 화면에는 안 그린다.
   찾은 사람 15XP, 끝까지 지킨 사람 10XP(각각 하루 3번). 서버: room.js social hideStart, sniff → kind "hide", "sniff". 시험: tests/hidetest.js */
window.KRPG.onBuilt(K => {
  "use strict";
  const L = (a, b) => I18N.L(a, b), S = window.SCHOOL || { id: "kaist" }, $ = id => document.getElementById(id);
  const KEY = S.id + ".hide", today = () => new Date().toISOString().slice(0, 10);
  const load = () => { let o = {}; try { o = JSON.parse(localStorage.getItem(KEY) || "{}"); } catch (e) {} if (o.day !== today()) o = { day: today(), found: 0, kept: 0, all: o.all || 0 }; return o; };
  const save = o => { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} };
  const net = () => (K.net && K.net.online ? K.net : null);
  const me = () => net() && net().id;
  const G = { on: false, by: "", name: "", ends: 0, lvl: -1, dir: null };
  const ARROWS = ["⬆️", "↗️", "➡️", "↘️", "⬇️", "↙️", "⬅️", "↖️"], fwd = new THREE.Vector3();
  function arrow() { // 남은 1분부터 서버가 주는 방향(atan2(dx, dz))을 카메라 기준 화살표로
    if (G.dir === null || !K.camera) return ""; K.camera.getWorldDirection(fwd);
    let a = G.dir - Math.atan2(fwd.x, fwd.z); a = Math.atan2(Math.sin(a), Math.cos(a));
    return " " + ARROWS[(Math.round(-a / (Math.PI / 4)) + 8) % 8];
  }
  const LV = [
    [L("🧊 꽁꽁 얼었어요", "🧊 Freezing"), "#5aa9e6"], [L("❄️ 차가워요", "❄️ Cold"), "#7cc0f0"], [L("🌤 미지근해요", "🌤 Lukewarm"), "#e0b050"],
    [L("☀️ 따뜻해요", "☀️ Warm"), "#f08a3c"], [L("🔥 아주 뜨거워요!", "🔥 Burning hot!"), "#e8453c"]
  ];
  const chip = document.createElement("div"); chip.id = "campus-hide"; chip.hidden = true; chip.setAttribute("role", "status");
  ($("hud") || document.body).append(chip);
  const fmt = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
  function draw() {
    chip.hidden = !G.on; if (!G.on) return;
    const t = fmt(G.ends - performance.now());
    if (G.by === me()) { // 숨긴 사람: 내 보물에 가장 가까이 온 사람과 거리(남의 자리는 원래 보이니 새 정보가 아니다)
      const n = K.net && K.net.online ? K.net : null; let who = "", d = Infinity;
      if (n && G.at) for (const [, p] of n.peers) if (p.position) { const e = Math.hypot(p.position.x - G.at[0], p.position.z - G.at[1]); if (e < d) { d = e; who = String(p.name || "").slice(0, 20); } }
      chip.textContent = L(`💎 내 보물 ${t}  `, `💎 My treasure ${t}  `) + (who ? L(`가장 가까운 사람 ${who} ${Math.round(d)}m`, `closest: ${who} ${Math.round(d)} m`) : L("아직 아무도 못 찾았어요", "nobody's found it yet"));
      chip.style.background = who && d < 8 ? "#e8453c" : who && d < 20 ? "#f08a3c" : ""; return; }
    const lv = LV[G.lvl];
    chip.textContent = L(`💎 보물 찾기 ${t}  `, `💎 Treasure hunt ${t}  `) + (lv ? lv[0] : L("느낌을 재는 중...", "Sensing...")) + (G.dir !== null ? L(`  힌트${arrow()}`, `  hint${arrow()}`) : "");
    chip.style.background = lv ? lv[1] : "";
  }
  function stop(msg) { if (!G.on) return; G.on = false; draw(); if (msg) { K.toast(msg); K.chat?.sys?.(msg); } }
  K.on("netSocial", m => {
    if (!m) return;
    if (m.kind === "sniff" && G.on && Number.isInteger(m.lvl)) {
      const up = m.lvl > G.lvl && G.lvl >= 0; G.lvl = Math.max(0, Math.min(4, m.lvl));
      if (Number.isFinite(m.dir) && G.dir === null) K.toast(L("💎 1분 남았어요! 이제 보물 쪽 화살표 힌트가 보여요", "💎 One minute left! An arrow hint now points toward the treasure"));
      G.dir = Number.isFinite(m.dir) ? m.dir : G.dir; draw();
      K.audio?.blip(300 + G.lvl * 180, .05, "sine", .03 + G.lvl * .01, up ? 600 + G.lvl * 200 : 0);
      return;
    }
    if (m.kind !== "hide") return;
    if (m.found) {
      const finder = String(m.name || "").slice(0, 20), hider = String(m.byName || "").slice(0, 20), o = load(); o.all++;
      if (m.id === me()) { if (o.found < 3) { o.found++; K.rpg && K.rpg.addXP(15, L("보물을 찾았다", "Found the treasure")); } K.audio?.tune?.([[784, 0, .1], [1047, 100, .1], [1319, 200, .3]]); }
      save(o);
      const took = G.t0 ? Math.round((performance.now() - G.t0) / 1000) : 0, tk = took ? L(` (${Math.floor(took / 60)}분 ${took % 60}초 만에)`, ` (in ${Math.floor(took / 60)}:${String(took % 60).padStart(2, "0")})`) : "";
      stop((m.by === me() ? L(`💎 ${finder}님이 내 보물을 찾았어요!`, `💎 ${finder} found your treasure!`) : L(`💎 ${finder}님이 ${hider}님의 보물을 찾았어요!`, `💎 ${finder} found ${hider}'s treasure!`)) + tk);
      return;
    }
    if (!(m.left > 0)) return;
    Object.assign(G, { on: true, by: String(m.by || ""), name: String(m.name || "").slice(0, 20), ends: performance.now() + m.left, lvl: -1, dir: null });
    if (m.start) { G.t0 = performance.now(); G.at = G.by === me() ? [K.player.pos.x, K.player.pos.z] : null; } else if (m.late) G.t0 = 0;
    if (m.start) {
      K.toast(G.by === me() ? L("💎 여기에 보물을 숨겼어요. 2분 동안 아무도 못 찾으면 내가 이겨요. 슬쩍 자리를 떠요!", "💎 Treasure hidden right here. Keep it safe for 2 minutes. Walk away casually!")
        : L(`💎 ${G.name}님이 근처에 보물을 숨겼어요! 뜨거워지는 쪽으로 찾아가요`, `💎 ${G.name} hid a treasure nearby! Follow the heat`));
      K.audio?.blip(520, .12, "triangle", .05, 780);
    }
    draw();
  });
  K.on("netStatus", st => { if (st && st.state !== "online") stop(); });

  let acc = 0, sn = 0;
  K.onFrame(dt => {
    if (!G.on) return;
    if (performance.now() >= G.ends) {
      if (G.by === me()) { const o = load(); if (o.kept < 3) { o.kept++; save(o); K.rpg && K.rpg.addXP(10, L("보물을 끝까지 지킴", "Kept the treasure hidden")); } }
      stop(L(`💎 시간 끝! ${G.name}님의 보물은 끝까지 안 들켰어요`, `💎 Time's up! ${G.name}'s treasure stayed hidden`)); return;
    }
    if ((acc += dt) < .25) return; acc = 0; draw();
    const n = net(); if (!n || G.by === n.id) return;
    if ((sn += .25) >= 1) { sn = 0; n.social({ kind: "sniff" }); }
  });
  function start() {
    const n = net();
    if (!n) { K.toast(L("방에 들어가야 보물 숨기기를 할 수 있어요 (🌐 함께)", "Join a room first to hide a treasure (🌐 Online)")); return; }
    if (n.peers.size < 1) { K.toast(L("같은 방에 한 명은 더 있어야 해요", "You need at least one more person in the room")); return; }
    if (G.on) { K.toast(L("벌써 보물 찾기 중이에요", "A treasure hunt is already on")); return; }
    if (K.vehicles && K.vehicles.active) { K.toast(L("차에서 내려서 숨겨요", "Get out of the car first")); return; }
    n.social({ kind: "hideStart" }); K.social && K.social.close && K.social.close();
  }
  const sRow = document.querySelector("#campus-social .cs-row");
  if (sRow) { const b = document.createElement("button"); b.type = "button"; b.textContent = L("💎 보물 숨기기", "💎 Hide treasure"); b.title = L("지금 자리에 보물을 숨기고 방 사람들이 2분 동안 찾기", "Hide a treasure here; your room has 2 minutes to find it"); b.onclick = start; sRow.insertBefore(b, sRow.querySelector(".cs-x")); }
  K.hide = { start, get on() { return G.on; }, get lvl() { return G.lvl; }, get by() { return G.by; } };
  (K.helpLines = K.helpLines || []).push(L("🙌 창의 💎 보물 숨기기: 선 자리에 보물을 숨기면 방 사람들이 2분 동안 뜨겁고 차가운 느낌만으로 찾는다.", "💎 Hide treasure in the 🙌 panel: hide it where you stand; your room gets 2 minutes to find it by hot and cold hints."));
});
