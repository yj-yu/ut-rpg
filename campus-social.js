/* campus-social.js: 같은 방 사람들과 어울리기.
   1) 감정표현: V 키나 🙌 단추로 고르면 내 머리 위에 떠오르고, 같은 방 사람들에게도 보인다(서버 room.js "social", 0.7초에 한 번).
   2) 말풍선: 전체 채팅에서 같은 학교, 같은 방 사람이 한 말은 그 사람 머리 위에 잠깐 뜬다(campus-chat.js가 "chatMsg"를 낸다).
   3) 여기로 모여: 내 자리에 빛기둥을 세워 방 사람들에게 알린다(8초에 한 번, 60초 동안). 다른 사람 기둥에 가 닿으면 경험치.
   5) 다 같이 응원: 셋 이상이 4초 안에 같은 감정표현을 띄우면 함께 터진다. 6) 손님 맞이: 다른 학교가 고향인 사람이 오면 알리고 👋로 맞으면 경험치.
   4) 찾아가기: 방 사람 목록에서 고르면 그 사람 머리 위에 빛기둥이 붙고 화면 위에 남은 거리가 뜬다.
   화면 글자는 textContent와 캔버스로만 그린다. 혼자일 때도 감정표현은 내 머리 위에 뜬다. */
window.KRPG.onBuilt(K => {
  "use strict";
  const T = THREE, L = (a, b) => I18N.L(a, b), S = window.SCHOOL, $ = id => document.getElementById(id);
  const EMOTES = [
    ["👋", L("안녕", "Hi")], ["👍", L("좋아", "Nice")], ["😂", L("ㅋㅋㅋ", "LOL")], ["❤️", L("고마워", "Thanks")],
    ["🎉", L("축하해", "Yay")], ["😮", L("헉", "Whoa")], ["🙇", L("미안", "Sorry")], ["💤", L("졸려", "Sleepy")]
  ];
  const SAVE = S.id + ".social", day = () => new Date().toDateString();
  let save = {}; try { save = JSON.parse(localStorage.getItem(SAVE) || "{}") || {}; } catch (e) {}
  const store = () => { try { localStorage.setItem(SAVE, JSON.stringify(save)); } catch (e) {} };
  const bubbles = [], pings = new Map(); let made = 0; let follow = null, panel, list, hint, button;
  const net = () => K.net && K.net.online ? K.net : null;

  // 캔버스 글자 그림(감정표현 그림은 한 번만 만들어 같이 쓴다)
  const texCache = new Map();
  function emojiTexture(i) {
    if (texCache.has(i)) return texCache.get(i);
    const c = document.createElement("canvas"); c.width = c.height = 96; const g = c.getContext("2d");
    g.fillStyle = "rgba(255,255,255,.92)"; g.beginPath(); g.arc(48, 46, 40, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(40, 82); g.lineTo(48, 95); g.lineTo(56, 82); g.fill();
    g.font = "52px 'Apple Color Emoji','Segoe UI Emoji','Noto Color Emoji',sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText(EMOTES[i][0], 48, 50);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; texCache.set(i, t); return t;
  }
  function textTexture(text) {
    const c = document.createElement("canvas"), g = c.getContext("2d"), font = "600 26px system-ui, sans-serif";
    g.font = font; const s = [...text].slice(0, 40).join("") + ([...text].length > 40 ? "…" : "");
    c.width = Math.min(560, Math.ceil(g.measureText(s).width) + 32); c.height = 58;
    g.font = font; g.fillStyle = "rgba(255,255,255,.95)";
    const r = 14, w = c.width, h = 46; g.beginPath(); g.moveTo(r, 0); g.arcTo(w, 0, w, h, r); g.arcTo(w, h, 0, h, r); g.arcTo(0, h, 0, 0, r); g.arcTo(0, 0, w, 0, r); g.fill();
    g.beginPath(); g.moveTo(w / 2 - 8, h); g.lineTo(w / 2, 57); g.lineTo(w / 2 + 8, h); g.fill();
    g.fillStyle = "#18202b"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(s, w / 2, h / 2 + 1);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return { t, aspect: c.width / c.height };
  }

  // 누구 머리 위인가: "me" 또는 방 사람 id
  function anchor(who) {
    if (who === "me") { const p = K.player.pos, car = K.vehicles && K.vehicles.active; return { x: p.x, y: p.y + (car ? 2.6 : 2.15), z: p.z, show: true }; }
    const peer = K.net && K.net.peers.get(who); if (!peer) return null;
    const v = peer.position, k = peer.pose && peer.pose.vehicle;
    return { x: v.x, y: v.y + (k ? (k === "shuttle" ? 4.3 : 2.9) : (peer.hp > 0 ? 2.65 : 1.4)), z: v.z, show: peer.group.visible };
  }
  function bubble(who, kind, value) {
    for (let i = bubbles.length - 1; i >= 0; i--) if (bubbles[i].who === who && bubbles[i].kind === kind) drop(i);
    let mat, w, h;
    if (kind === "emote") { mat = new T.SpriteMaterial({ map: emojiTexture(value), depthWrite: false, transparent: true }); w = h = .95; }
    else { const tt = textTexture(value); mat = new T.SpriteMaterial({ map: tt.t, depthWrite: false, transparent: true }); h = .62; w = h * tt.aspect; mat.userData.own = true; }
    const s = new T.Sprite(mat); s.scale.set(w, h, 1); s.renderOrder = 5; K.scene.add(s);
    made++; bubbles.push({ who, kind, s, w, h, age: 0, life: kind === "emote" ? 2.6 : 5 });
  }
  function drop(i) { const b = bubbles[i]; K.scene.remove(b.s); if (b.s.material.userData.own) b.s.material.map.dispose(); b.s.material.dispose(); bubbles.splice(i, 1); }

  // 빛기둥(모이자 자리, 찾아가는 사람). 가는 원통 하나, 위로 갈수록 옅게 보이도록 가산 혼합.
  const beamGeo = new T.CylinderGeometry(.45, .7, 60, 12, 1, true); beamGeo.translate(0, 30, 0);
  function beam(color) {
    const m = new T.Mesh(beamGeo, new T.MeshBasicMaterial({ color, transparent: true, opacity: .32, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }));
    m.renderOrder = 4; K.scene.add(m); return m;
  }
  function removeBeam(m) { if (m) { K.scene.remove(m); m.material.dispose(); } }

  function emote(i) {
    bubble("me", "emote", i); K.audio?.blip(900 + i * 60, .06, "sine", .05);
    K.emit("emoteSent", i);
    const n = net(); if (n) { n.social({ kind: "emote", e: i }); wave("me", i); if (i === 0) greetGuests(); }
    if (n && n.peers.size && !save.hello) { save.hello = 1; store(); K.rpg?.addXP(10, L("첫 인사", "First hello")); }
    close();
  }
  function ping() {
    const n = net(); if (!n) { K.toast(L("멀티 방에 들어가면 쓸 수 있어요", "Join a room to use this")); return; }
    const p = K.player.pos; n.social({ kind: "ping", x: p.x, z: p.z });
    setPing("me", L("나", "Me"), p.x, p.z);
    K.toast(L("방 사람들에게 여기로 모이자고 했어요", "You asked your room to gather here")); close();
  }
  // 하이파이브: 4m 안의 방 사람에게 청하고, 6초 안에 서로 청하면 성공(양쪽이 각자 같은 규칙으로 판단). 하루 5번까지 10 XP.
  const fiveSent = new Map(), fiveGot = new Map();
  function five(id) {
    const n = net(), peer = n && n.peers.get(id); if (!peer) return;
    if (Math.hypot(peer.position.x - K.player.pos.x, peer.position.z - K.player.pos.z) > 4) { K.toast(L("조금 더 가까이 가서 해요", "Get a little closer")); return; }
    n.social({ kind: "five", to: id }); fiveSent.set(id, Date.now()); bubble("me", "emote", 0);
    if (Date.now() - (fiveGot.get(id) || 0) < 6000) fiveDone(id, peer.name); else K.toast(L(`🙌 ${peer.name}님에게 하이파이브!`, `🙌 High five to ${peer.name}!`));
    close();
  }
  function fiveDone(id, name) {
    fiveSent.delete(id); fiveGot.delete(id);
    bubble("me", "emote", 4); bubble(id, "emote", 4); K.audio?.blip(1400, .1, "triangle", .07, 2000);
    if (save.day !== day()) { save.day = day(); save.meet = 0; save.shot = 0; save.five = 0; }
    if ((save.five || 0) < 5) { save.five = (save.five || 0) + 1; store(); K.rpg?.addXP(10, L(`${name}님과 하이파이브`, `High five with ${name}`)); }
    else K.toast(L(`🙌 ${name}님과 짝!`, `🙌 Slap! with ${name}`));
  }
  // 단체 사진: 누르면 방 사람들에게 3초를 세 주고, 40m 안에 있는 사람은 다 같이 🎉를 띄운 채 각자 화면을 찍는다(사진첩에 남음)
  let photoCount = null, lastGroupPhoto = 0;
  function groupPhoto() {
    const n = net(); if (!n) { K.toast(L("멀티 방에 들어가면 쓸 수 있어요", "Join a room to use this")); return; }
    if (Date.now() - lastGroupPhoto < 15000) { K.toast(L("잠깐 뒤에 다시 찍어요", "Wait a moment before the next one")); return; }
    lastGroupPhoto = Date.now(); const p = K.player.pos; n.social({ kind: "photo", x: p.x, z: p.z }); close(); countdown(L("나", "Me"), p.x, p.z);
  }
  function countdown(name, x, z) {
    if (photoCount || !K.photo) return;
    const box = document.createElement("div"); box.id = "campus-groupshot"; ($("hud") || document.body).append(box);
    let n = 3; const tick = () => {
      if (n > 0) { box.textContent = L(`📸 ${name}: 단체 사진! ${n}`, `📸 ${name}: group photo! ${n}`); K.audio?.blip(700 + (3 - n) * 120, .08, "sine", .05); n--; photoCount = setTimeout(tick, 1000); return; }
      box.remove(); photoCount = null;
      const P = K.player.pos; bubble("me", "emote", 4);
      if (K.net) for (const [id, peer] of K.net.peers) if (Math.hypot(peer.position.x - x, peer.position.z - z) < 40) bubble(id, "emote", 4);
      setTimeout(() => {
        K.photo.shoot();
        if (Math.hypot(P.x - x, P.z - z) < 40 && K.net && [...K.net.peers.values()].some(p => Math.hypot(p.position.x - x, p.position.z - z) < 40)) {
          if (save.day !== day()) { save.day = day(); save.meet = 0; save.shot = 0; }
          if ((save.shot || 0) < 3) { save.shot = (save.shot || 0) + 1; store(); K.rpg?.addXP(20, L("단체 사진", "Group photo")); }
        }
      }, 450);
    };
    tick();
  }
  function setPing(id, name, x, z) {
    const old = pings.get(id); if (old) removeBeam(old.m);
    const m = beam(id === "me" ? 0x7fd3ff : 0xffd15a); m.position.set(x, K.walkHeightAt ? K.walkHeightAt(x, z) : 0, z);
    pings.set(id, { m, name, x, z, age: 0, reached: id === "me" });
  }
  function startFollow(id) {
    stopFollow(); const peer = K.net && K.net.peers.get(id); if (!peer) return;
    follow = { id, name: peer.name, m: beam(0x9cff8a) }; hint.hidden = false; close();
  }
  function stopFollow() { if (follow) removeBeam(follow.m); follow = null; if (hint) hint.hidden = true; }

  // 다 같이 응원: 같은 방에서 세 사람 이상이 4초 안에 같은 감정표현을 띄우면 파도처럼 터진다(하루 3번 20 XP)
  const recent = [];
  function wave(who, e) {
    const now = Date.now(); recent.push({ who, e, t: now });
    while (recent.length && now - recent[0].t > 4000) recent.shift();
    const people = new Set(recent.filter(r => r.e === e).map(r => r.who));
    if (people.size < 3 || !people.has("me") || now - (wave.last || 0) < 8000) return;
    wave.last = now; recent.length = 0;
    for (const id of people) bubble(id, "emote", e);
    K.audio?.blip(880, .12, "triangle", .07, 1760); setTimeout(() => K.audio?.blip(1320, .14, "triangle", .07, 2200), 140);
    if (save.day !== day()) { save.day = day(); save.meet = 0; save.shot = 0; save.five = 0; save.wave = 0; save.greet = 0; }
    if ((save.wave || 0) < 3) { save.wave = (save.wave || 0) + 1; store(); K.rpg?.addXP(20, L(`${people.size}명이 다 같이 ${EMOTES[e][0]}`, `${people.size} of you together ${EMOTES[e][0]}`)); }
    else K.toast(L(`${people.size}명이 다 같이 ${EMOTES[e][0]}!`, `${people.size} of you together ${EMOTES[e][0]}!`));
  }
  // 손님 맞이: 다른 학교가 고향인 사람이 방에 들어오면 알려 주고, 30초 안에 15m 안에서 👋를 띄우면 환영 경험치(하루 3번 15 XP)
  const guests = new Map(), seenGuest = new Set();
  function checkGuests() {
    if (!K.net || !K.net.online) return;
    for (const [id, peer] of K.net.peers) {
      const home = peer.pose && peer.pose.home;
      if (!home || home === S.id || seenGuest.has(id)) continue;
      seenGuest.add(id); guests.set(id, Date.now());
      const where = K.travel && K.travel.schoolName ? K.travel.schoolName(home) : home, name = String(peer.name || "").slice(0, 20);
      K.toast(L(`🧭 ${where}에서 ${name}님이 놀러 왔어요. 👋로 맞아 주세요`, `🧭 ${name} is visiting from ${where}. Wave 👋 to welcome them`));
    }
  }
  function greetGuests() {
    if (!K.net) return;
    for (const [id, t] of guests) {
      const peer = K.net.peers.get(id); if (!peer || Date.now() - t > 30000) { guests.delete(id); continue; }
      if (Math.hypot(peer.position.x - K.player.pos.x, peer.position.z - K.player.pos.z) > 15) continue;
      guests.delete(id);
      if (save.day !== day()) { save.day = day(); save.meet = 0; save.shot = 0; save.five = 0; save.wave = 0; save.greet = 0; }
      if ((save.greet || 0) < 3) { save.greet = (save.greet || 0) + 1; store(); K.rpg?.addXP(15, L(`${peer.name}님 환영`, `Welcomed ${peer.name}`)); }
    }
  }
  // 첫 말풍선이나 빛기둥이 뜰 때 셰이더를 처음 만드느라 한 번 멈추지 않도록, 처음 몇 프레임 동안 보이지 않을 만큼 작게 그려 둔다.
  // 재질은 버리지 않고 들고 있어야 three.js가 만든 셰이더 프로그램을 지우지 않는다.
  const warmSprite = new T.Sprite(new T.SpriteMaterial({ map: emojiTexture(0), depthWrite: false, transparent: true })), warmBeam = beam(0x7fd3ff);
  warmSprite.scale.set(.001, .001, 1); warmBeam.scale.set(.001, .001, .001); K.scene.add(warmSprite);
  let warmFrames = 0;
  K.onFrame(() => {
    if (warmFrames > 3) return;
    const p = K.player && K.player.pos; if (p) { warmSprite.position.set(p.x, p.y + 2, p.z); warmBeam.position.set(p.x, p.y, p.z); }
    if (++warmFrames > 3) { K.scene.remove(warmSprite); K.scene.remove(warmBeam); }
  });
  K.on("netSocial", m => {
    if (m.kind === "emote" && Number.isInteger(m.e) && EMOTES[m.e]) { bubble(m.id, "emote", m.e); wave(m.id, m.e); }
    else if (m.kind === "ping" && Number.isFinite(m.x) && Number.isFinite(m.z)) {
      const name = String(m.name || L("누군가", "Someone")).slice(0, 20), d = Math.round(Math.hypot(m.x - K.player.pos.x, m.z - K.player.pos.z));
      setPing(m.id, name, m.x, m.z); K.audio?.blip(660, .12, "triangle", .06, 990);
      K.toast(L(`📍 ${name}: 여기로 모여요 (${d}m)`, `📍 ${name}: gather here (${d}m)`));
    }
    else if (m.kind === "five" && typeof m.id === "string") {
      const name = String(m.name || L("누군가", "Someone")).slice(0, 20);
      fiveGot.set(m.id, Date.now()); bubble(m.id, "emote", 0);
      if (Date.now() - (fiveSent.get(m.id) || 0) < 6000) fiveDone(m.id, name);
      else K.toast(L(`🙌 ${name}님이 하이파이브를 청해요. V를 눌러 받아 주세요`, `🙌 ${name} wants a high five. Press V to answer`));
    }
    else if (m.kind === "photo" && Number.isFinite(m.x) && Number.isFinite(m.z)) {
      const name = String(m.name || L("누군가", "Someone")).slice(0, 20);
      if (Math.hypot(m.x - K.player.pos.x, m.z - K.player.pos.z) < 60) countdown(name, m.x, m.z);
      else K.toast(L(`📸 ${name}님이 단체 사진을 찍어요. 가까이 가면 같이 찍혀요`, `📸 ${name} is taking a group photo. Get close to be in it`));
    }
  });
  // 같은 학교, 같은 방에서 온 채팅은 그 사람 머리 위 말풍선으로
  K.on("chatMsg", m => {
    const n = net(); if (!n || m.school !== S.id || !m.room || m.room !== n.status().room) return;
    const mine = ($("mp-name") && $("mp-name").value.trim()) || (K.travel && K.travel.passport().name) || "";
    let who = null;
    for (const [id, p] of n.peers) if (p.name === m.name) { who = id; break; }
    if (!who && m.name === mine) who = "me";
    if (who) bubble(who, "say", String(m.text || ""));
  });
  K.on("netStatus", s => { if (!s || s.state !== "online") { stopFollow(); guests.clear(); seenGuest.clear(); for (const id of [...pings.keys()]) if (id !== "me") { removeBeam(pings.get(id).m); pings.delete(id); } } if (panel && !panel.hidden) renderList(); });

  // 꾸미기 소품(campus-style.js)을 방 사람들에게도: 내 것은 "look"으로 보내고, 남의 것은 peer.pose.look을 보고 붙인다
  const sendLook = () => { const n = net(); if (n && n.look) n.look(K.style && K.style.worn ? K.style.worn() : [], K.travel && K.travel.home ? K.travel.home() : ""); };
  K.on("style", sendLook);
  K.on("netStatus", s => { if (s && s.state === "online") setTimeout(sendLook, 300); });
  let lookTimer = 0;
  function dressPeers() {
    if (!K.net || !K.style || !K.style.make) return;
    for (const peer of K.net.peers.values()) {
      const look = peer.pose && Array.isArray(peer.pose.look) ? peer.pose.look : [];
      // 새 캐릭터(campus-avatar.js)는 소품을 캐릭터 값 안에 묶어 보낸다(styleOf). 예전 값은 소품 id 그대로.
      const ids = K.avatar && K.avatar.styleOf ? K.avatar.styleOf(look) : look.filter(id => K.style.items.some(i => i.id === id));
      const ud = peer.mesh && peer.mesh.userData; if (!ud || !(ud.propAnchor || ud.torso)) continue;
      // 캐릭터를 갈아입으면 붙일 자리가 바뀌므로 자리까지 열쇠에 넣는다
      const want = ids.join(",") + "|" + ((ud.propAnchor && ud.propAnchor.uuid) || "") + ((ud.bodyAnchor && ud.bodyAnchor.uuid) || "");
      if (peer.lookKey === want) continue;
      for (const g of peer.lookParts || []) g.removeFromParent();
      peer.lookParts = ids.map(id => { const g = K.style.make(id), it = K.style.item ? K.style.item(id) : null; (K.style.anchorFor && it ? K.style.anchorFor(ud, it.slot) : (ud.propAnchor || ud.torso)).add(g); return g; });
      peer.lookKey = want;
    }
  }
  K.onFrame(dt => {
    const cam = K.camera;
    if ((lookTimer -= dt) <= 0) { lookTimer = .5; dressPeers(); checkGuests(); }
    for (let i = bubbles.length - 1; i >= 0; i--) {
      const b = bubbles[i]; b.age += dt; const a = anchor(b.who);
      if (!a || b.age > b.life) { drop(i); continue; }
      const rise = b.kind === "emote" ? Math.min(.5, b.age * 1.4) : 0, pop = b.kind === "emote" ? Math.min(1, b.age * 6) : 1;
      const lift = b.kind === "say" && bubbles.some(o => o !== b && o.who === b.who && o.kind === "emote") ? 1.05 : 0;
      b.s.position.set(a.x, a.y + rise + lift, a.z); b.s.visible = a.show;
      // 멀어도 읽을 수 있게 조금 키운다
      const far = cam ? Math.min(2.2, Math.max(1, cam.position.distanceTo(b.s.position) / 18)) : 1;
      b.s.scale.set(b.w * pop * far, b.h * pop * far, 1);
      b.s.material.opacity = Math.min(1, (b.life - b.age) / .5);
    }
    const P = K.player.pos;
    for (const [id, p] of pings) {
      p.age += dt; p.m.material.opacity = .32 * Math.min(1, (60 - p.age) / 5) * (.8 + .2 * Math.sin(p.age * 4));
      if (p.age > 60) { removeBeam(p.m); pings.delete(id); continue; }
      if (id === "me" && K.net && K.net.online && (p.chk = (p.chk || 0) + dt) > .5) { // 내가 부른 자리: 누가 왔는지 알려 주고, 다 모이면 단체 사진 권하기
        p.chk = 0; p.came = p.came || new Set();
        for (const [pid, q] of K.net.peers) if (q.position && !p.came.has(pid) && Math.hypot(q.position.x - p.x, q.position.z - p.z) < 10) {
          p.came.add(pid); const all = K.net.peers.size, nm = String(q.name || "").slice(0, 20);
          if (p.came.size < all) K.toast(L(`📍 ${nm}님이 왔어요 (${p.came.size}/${all})`, `📍 ${nm} is here (${p.came.size}/${all})`));
          else { K.toast(L(`📍 다 모였어요! ${all + 1}명이 함께, 📸 단체 사진 어때요?`, `📍 Everyone's here! ${all + 1} of you, how about a 📸 group photo?`)); K.audio?.tune?.([[659, 0, .08], [784, 90, .08], [1047, 180, .2]]); }
        }
      }
      if (!p.reached && Math.hypot(P.x - p.x, P.z - p.z) < 8) {
        p.reached = true;
        if (save.day !== day()) { save.day = day(); save.meet = 0; }
        if ((save.meet || 0) < 5) { save.meet = (save.meet || 0) + 1; store(); K.rpg?.addXP(15, L("모임 참석", "Joined the meetup")); }
        else K.toast(L(`${p.name}님 자리에 도착!`, `Reached ${p.name}!`));
      }
    }
    if (follow) {
      const peer = K.net && K.net.peers.get(follow.id);
      if (!peer) { K.toast(L(`${follow.name}님이 방을 나갔어요`, `${follow.name} left the room`)); stopFollow(); }
      else {
        follow.m.position.set(peer.position.x, peer.position.y, peer.position.z);
        const d = Math.round(Math.hypot(peer.position.x - P.x, peer.position.z - P.z));
        hint.firstChild.textContent = d < 6 ? L(`🟢 ${follow.name}님 바로 옆이에요`, `🟢 Right next to ${follow.name}`) : L(`🟢 ${follow.name}님까지 ${d}m`, `🟢 ${d}m to ${follow.name}`);
      }
    }
  });

  // 고르는 창
  function renderList() {
    list.replaceChildren(); const n = net();
    if (!n) { const p = document.createElement("p"); p.className = "cs-note"; p.textContent = L("멀티 방에 들어가면 같은 방 사람들이 내 감정표현을 보고, 서로 찾아갈 수 있어요.", "Join a room so others see your emotes and you can find each other."); list.append(p); return; }
    if (!n.peers.size) { const p = document.createElement("p"); p.className = "cs-note"; p.textContent = L("아직 방에 나 혼자예요. 💬 채팅이나 초대 링크로 친구를 불러 보세요.", "Just you in this room. Invite friends with chat or an invite link."); list.append(p); return; }
    for (const [id, peer] of n.peers) {
      const row = document.createElement("div"); row.className = "cs-peer";
      const nm = document.createElement("span"); const d = Math.round(Math.hypot(peer.position.x - K.player.pos.x, peer.position.z - K.player.pos.z));
      nm.textContent = `${peer.name}  ${d}m`;
      const go = document.createElement("button"); go.type = "button";
      go.textContent = follow && follow.id === id ? L("그만 찾기", "Stop") : L("찾아가기", "Find");
      go.onclick = () => { if (follow && follow.id === id) { stopFollow(); renderList(); } else startFollow(id); };
      row.append(nm);
      if (d <= 4) { const hf = document.createElement("button"); hf.type = "button"; hf.className = "cs-five"; hf.textContent = "🙌"; hf.title = L("하이파이브", "High five"); hf.onclick = () => five(id); row.append(hf); }
      for (const f of K.peerActions || []) { try { f(row, id, peer); } catch (e) { console.warn(e); } } // 다른 모듈이 줄에 단추를 더한다(예: 👫 친구 신청)
      row.append(go); list.append(row);
    }
  }
  // 이번 주 다 같이 목표: 서버 /presence의 모든 캠퍼스 방문 합계(순위 없음). 단계를 넘으면 이번 주에 한 번 30 XP.
  const together = document.createElement("div"); together.className = "cs-together"; together.hidden = true;
  let lastPresence = 0;
  function presenceUrl() {
    const q = new URLSearchParams(location.search).get("server"), base = q || window.UNIV_SERVER || "";
    if (!base || base === "off") return null;
    try { const u = new URL(base, location.href); u.protocol = u.protocol === "ws:" ? "http:" : u.protocol === "wss:" ? "https:" : u.protocol; u.pathname = "/presence"; u.search = ""; return u.href; } catch (e) { return null; }
  }
  function loadTogether() {
    const url = presenceUrl(); if (!url || Date.now() - lastPresence < 30000) return; lastPresence = Date.now();
    fetch(url).then(r => r.ok ? r.json() : null).then(m => {
      if (!m || !m.week || typeof m.week.total !== "number") return;
      const total = m.week.total, steps = [50, 100, 200, 300, 500, 1000, 2000, 5000], goal = steps.find(x => x > total) || Math.ceil((total + 1) / 1000) * 1000;
      const passed = steps.filter(x => x <= total).length;
      together.replaceChildren();
      const t = document.createElement("div"); t.textContent = L(`🤝 이번 주 다 같이: 모든 캠퍼스 방문 ${total} / ${goal}`, `🤝 Together this week: ${total} / ${goal} campus visits`);
      const bar = document.createElement("i"); const fill = document.createElement("b"); fill.style.width = Math.min(100, Math.round(100 * total / goal)) + "%"; bar.append(fill);
      const sub = document.createElement("small"); sub.textContent = L(`지금 ${m.n || 0}명이 캠퍼스에 있어요. 다른 캠퍼스에 들를 때마다 한 칸씩 찹니다.`, `${m.n || 0} people on campuses now. Every visit to another campus fills it up.`);
      together.append(t, bar, sub); together.hidden = false;
      // 이번 주에 처음 보거나 새 단계를 넘겼을 때 한 번씩(이번 주 몇 단계까지 받았나를 저장)
      const [wk, got] = String(save.together || "").split(":");
      const before = wk === m.week.id ? +got || 0 : 0;
      if (passed > before) { save.together = m.week.id + ":" + passed; store(); K.rpg?.addXP(30, L("이번 주 다 같이 목표", "Together goal this week")); }
    }).catch(() => {});
  }
  function open() { panel.hidden = false; renderList(); loadTogether(); }
  function close() { if (panel) panel.hidden = true; }
  function toggle() { panel.hidden ? open() : close(); }

  panel = document.createElement("section"); panel.id = "campus-social"; panel.hidden = true;
  panel.setAttribute("aria-label", L("감정표현과 같은 방 사람들", "Emotes and room members"));
  const grid = document.createElement("div"); grid.className = "cs-grid";
  EMOTES.forEach(([e, label], i) => {
    const b = document.createElement("button"); b.type = "button"; b.title = `${label} (${i + 1})`; b.setAttribute("aria-label", label);
    const big = document.createElement("span"); big.textContent = e; const small = document.createElement("small"); small.textContent = label;
    b.append(big, small); b.onclick = () => emote(i); grid.append(b);
  });
  const row = document.createElement("div"); row.className = "cs-row";
  const pin = document.createElement("button"); pin.type = "button"; pin.textContent = L("📍 여기로 모여", "📍 Gather here"); pin.onclick = ping;
  const x = document.createElement("button"); x.type = "button"; x.className = "cs-x"; x.textContent = "✕"; x.title = L("닫기", "Close"); x.onclick = close;
  const cam = document.createElement("button"); cam.type = "button"; cam.textContent = L("📸 단체 사진", "📸 Group photo"); cam.onclick = groupPhoto;
  row.append(pin, cam, x);
  list = document.createElement("div"); list.className = "cs-list";
  panel.append(together, grid, row, list);
  hint = document.createElement("div"); hint.id = "campus-follow"; hint.hidden = true;
  const stop = document.createElement("button"); stop.type = "button"; stop.textContent = "✕"; stop.title = L("그만 찾기", "Stop"); stop.onclick = stopFollow;
  hint.append(document.createTextNode(""), stop);
  ($("hud") || document.body).append(panel, hint);
  button = K.addButton ? K.addButton("social", "🙌", L("감정표현 (V)", "Emotes (V)"), toggle) : null;

  addEventListener("keydown", e => {
    if (e.target.matches?.("input, textarea, select, [contenteditable=true]") || document.querySelector("dialog[open]")) return;
    if (e.code === "KeyV" && !e.repeat) { e.preventDefault(); toggle(); return; }
    if (!panel.hidden && /^Digit[1-8]$/.test(e.code)) { e.preventDefault(); emote(+e.code.slice(5) - 1); }
    else if (!panel.hidden && e.code === "Escape") close();
  });
  K.social = { emote, ping, groupPhoto, five, get shooting() { return !!photoCount; }, follow: startFollow, stopFollow, open, close, get bubbles() { return bubbles.length; }, get made() { return made; }, get pings() { return pings.size; }, get came() { const p = pings.get("me"); return p && p.came ? p.came.size : 0; }, get guestsSeen() { return seenGuest.size; }, wave, EMOTES };
  (K.helpLines = K.helpLines || []).push(L("V 또는 🙌: 감정표현(숫자 1~8), 같은 방 사람에게 📍 여기로 모여, 방 사람 찾아가기.", "V or 🙌: emotes (keys 1 to 8), 📍 gather here for your room, find a room member."));
});
