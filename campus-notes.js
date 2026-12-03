/* campus-notes.js: 캠퍼스 쪽지. 서 있는 자리에 한 줄 쪽지(60자)를 붙이면 같은 캠퍼스에 들어온 사람 모두가 그 자리에서 본다.
   하루 3장, 24시간 뒤 사라짐, 같은 캠퍼스에만. 다가가면(3m) 아래 카드에 글, 쓴 사람, ❤️(한 사람 한 번), 🚩 신고(셋이면 사라짐),
   내 쪽지면 🗑 떼기. 서버는 univ-world ChatHub(server/chat.js note), 채팅 연결(K.chat)로 주고받는다(campus-chat.js가 chatHub로 넘김).
   그리기: 쪽지 기둥 전부를 InstancedMesh 둘(기둥, 종이)로 그려 그리기 호출은 2번. 60m 밖은 숨긴다.
   단추: 🙌 창의 "📝 쪽지", 키 N. 시험: tests/notestest.js */
window.KRPG.onBuilt(K => {
  "use strict";
  const T = THREE, L = (a, b) => I18N.L(a, b), $ = id => document.getElementById(id);
  const MAX = 60, NEAR = 3, SEE = 60;
  const notes = new Map(); // id → {id, at, x, z, name, color, text, likes, mine}
  let liked = new Set(); try { liked = new Set(JSON.parse(localStorage.getItem("univ.notes.liked") || "[]")); } catch (e) {}
  const saveLiked = () => { try { localStorage.setItem("univ.notes.liked", JSON.stringify([...liked].slice(-200))); } catch (e) {} };
  const gy = (x, z) => (K.walkHeightAt ? K.walkHeightAt(x, z) : 0) || 0;

  // 기둥과 종이(노란 포스트잇). 종이는 늘 카메라 쪽을 보며 살짝 흔들린다.
  const poleGeo = new T.CylinderGeometry(.04, .05, 1.8, 6); poleGeo.translate(0, .9, 0);
  const paperGeo = new T.BoxGeometry(.6, .6, .04); paperGeo.translate(0, 2.05, 0);
  const pole = new T.InstancedMesh(poleGeo, new T.MeshLambertMaterial({ color: 0x8a6a48 }), MAX);
  const paper = new T.InstancedMesh(paperGeo, new T.MeshLambertMaterial({ color: 0xffffff, emissive: 0x3a3410 }), MAX);
  for (const m of [pole, paper]) { m.count = 0; m.frustumCulled = false; m.name = "campus-notes"; K.scene.add(m); }
  const PAL = [0xffe066, 0xffb3c7, 0xb5e48c, 0x9bd0ff], col = new T.Color(), dummy = new T.Object3D();
  let shown = []; // 지금 그리는 쪽지(순서 = 인스턴스 번호)
  function layout() {
    const p = K.player && K.player.pos; if (!p) return;
    shown = [...notes.values()].filter(n => Math.hypot(n.x - p.x, n.z - p.z) < SEE).slice(-MAX);
    shown.forEach((n, i) => {
      if (n.y == null) n.y = gy(n.x, n.z);
      col.setHex(n.mine ? 0x9bd0ff : PAL[n.id % 3]); paper.setColorAt(i, col);
    });
    pole.count = paper.count = shown.length;
    if (paper.instanceColor) paper.instanceColor.needsUpdate = true;
  }
  let t = 0;
  function place(dt) {
    t += dt;
    shown.forEach((n, i) => {
      dummy.position.set(n.x, n.y, n.z); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); pole.setMatrixAt(i, dummy.matrix);
      const c = K.camera.position; dummy.rotation.set(Math.sin(t * 1.3 + n.id) * .06, Math.atan2(c.x - n.x, c.z - n.z) + Math.sin(t * .9 + n.id) * .15, 0); dummy.updateMatrix(); paper.setMatrixAt(i, dummy.matrix);
    });
    pole.instanceMatrix.needsUpdate = paper.instanceMatrix.needsUpdate = true;
  }

  // 가까운 쪽지 카드
  const card = document.createElement("div"); card.id = "campus-note"; card.hidden = true; card.setAttribute("role", "status");
  const txt = document.createElement("p"); txt.className = "cn-text";
  const meta = document.createElement("small"); meta.className = "cn-meta";
  const acts = document.createElement("div"); acts.className = "cn-acts";
  const bLike = document.createElement("button"); bLike.type = "button";
  const bRep = document.createElement("button"); bRep.type = "button"; bRep.textContent = "🚩"; bRep.title = L("신고", "Report");
  const bDel = document.createElement("button"); bDel.type = "button"; bDel.textContent = L("🗑 떼기", "🗑 Remove");
  const bRe = document.createElement("button"); bRe.type = "button"; bRe.textContent = L("💬 답글", "💬 Reply");
  const reList = document.createElement("div"); reList.className = "cn-re";
  const reForm = document.createElement("form"); reForm.className = "cn-reform"; reForm.hidden = true;
  const reIn = document.createElement("input"); reIn.maxLength = 40; reIn.placeholder = L("답글 한 줄 (40자)", "One-line reply (40 chars)"); reIn.setAttribute("aria-label", reIn.placeholder);
  const reGo = document.createElement("button"); reGo.type = "submit"; reGo.textContent = L("달기", "Post");
  reForm.append(reIn, reGo); reIn.addEventListener("keydown", e => { e.stopPropagation(); if (e.key === "Escape") { reForm.hidden = true; reIn.blur(); } });
  acts.append(bLike, bRe, bDel, bRep); card.append(txt, meta, reList, acts, reForm);
  let near = null, lastId = 0;
  const ago = at => { const m = Math.max(1, Math.round((Date.now() - at) / 60000)); return m < 60 ? L(`${m}분 전`, `${m} min ago`) : L(`${Math.round(m / 60)}시간 전`, `${Math.round(m / 60)} h ago`); };
  function showCard(n) {
    if (n && n.id !== lastId) { lastId = n.id; reForm.hidden = true; reIn.value = ""; } // 다른 쪽지로 옮길 때만 비운다(잠깐 멀어졌다 와도 쓰던 답글은 남게)
    near = n; card.hidden = !n; if (!n) return;
    txt.textContent = "📝 " + n.text;
    meta.textContent = `${String(n.name || L("누군가", "Someone")).slice(0, 12)}, ${ago(n.at)}`;
    bLike.textContent = `${liked.has(n.id) ? "❤️" : "🤍"} ${n.likes || 0}`; bLike.disabled = n.mine || liked.has(n.id);
    bDel.hidden = !n.mine; bRep.hidden = !!n.mine;
    const re = Array.isArray(n.re) ? n.re : []; reList.replaceChildren(); reList.hidden = !re.length;
    re.forEach((r, i) => {
      const row = document.createElement("div"); const b = document.createElement("b"); b.textContent = String(r.name || "").slice(0, 12) + " ";
      const t = document.createElement("span"); t.textContent = String(r.text || "").slice(0, 40);
      const x = document.createElement("button"); x.type = "button"; x.className = "cn-rerep"; x.textContent = "🚩"; x.title = L("이 답글 신고", "Report this reply");
      x.onclick = () => { send({ t: "noteReport", id: n.id, re: i }); x.disabled = true; };
      row.append(b, t, x); reList.append(row);
    });
    bRe.hidden = re.length >= 5; if (re.length >= 5) reForm.hidden = true;
  }
  bRe.onclick = () => { reForm.hidden = !reForm.hidden; if (!reForm.hidden) setTimeout(() => reIn.focus(), 30); bRe.blur(); };
  reForm.onsubmit = e => {
    e.preventDefault(); const text = reIn.value.replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 40); if (!text || !near) return;
    if (!K.chat || !K.chat.open) { K.toast(L("서버에 아직 연결되지 않았어요", "Not connected yet")); return; }
    send({ t: "noteReply", id: near.id, text }); reIn.value = ""; reForm.hidden = true; reIn.blur();
  };
  bLike.onclick = () => { if (!near) return; send({ t: "noteLike", id: near.id }); liked.add(near.id); saveLiked(); showCard(near); bLike.blur(); };
  bDel.onclick = () => { if (near) send({ t: "noteDel", id: near.id }); bDel.blur(); };
  bRep.onclick = () => { if (near) send({ t: "noteReport", id: near.id }); bRep.blur(); };

  // 쓰기 창
  const form = document.createElement("form"); form.id = "campus-note-write"; form.hidden = true;
  const input = document.createElement("input"); input.maxLength = 60; input.placeholder = L("여기에 남길 한 줄 (60자, 하루 3장)", "A line to leave here (60 chars, 3 a day)"); input.setAttribute("aria-label", L("쪽지 내용", "Note text"));
  const go = document.createElement("button"); go.type = "submit"; go.textContent = L("붙이기", "Stick");
  const no = document.createElement("button"); no.type = "button"; no.textContent = "✕"; no.title = L("닫기", "Close");
  form.append(input, go, no);
  input.addEventListener("keydown", e => { e.stopPropagation(); if (e.key === "Escape") closeWrite(); });
  no.onclick = closeWrite;
  form.onsubmit = e => {
    e.preventDefault(); const text = input.value.replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 60); if (!text) return;
    if (!K.chat || !K.chat.open) { K.toast(L("서버에 아직 연결되지 않아 쪽지를 붙일 수 없어요", "Not connected yet, can't stick a note")); return; }
    const p = K.player.pos; send({ t: "note", x: p.x, z: p.z, text }); input.value = ""; closeWrite();
  };
  function openWrite() {
    if (!K.chat) return;
    if (K.vehicles && K.vehicles.active) { K.toast(L("차에서 내려서 붙여요", "Get out of the car first")); return; }
    form.hidden = false; setTimeout(() => input.focus(), 30); K.social && K.social.close && K.social.close();
  }
  function closeWrite() { form.hidden = true; input.blur(); }
  ($("hud") || document.body).append(card, form);

  const send = m => K.chat && K.chat.send(m);
  let told = false; // 들어와서 한 번만 알린다
  K.on("chatHub", m => {
    if (m.t === "notes") {
      notes.clear(); for (const n of m.list || []) notes.set(n.id, n); layout();
      const others = [...notes.values()].filter(n => !n.mine).length;
      if (others && !told) { told = true; setTimeout(() => K.toast(L(`📝 이 캠퍼스에 쪽지 ${others}장이 붙어 있어요. 미니맵의 노란 점을 찾아가 보세요`, `📝 ${others} note${others > 1 ? "s are" : " is"} stuck around this campus. Look for yellow dots on the minimap`)), 6000); }
    }
    else if (m.t === "noteNew" && m.note) {
      notes.set(m.note.id, m.note); while (notes.size > 200) notes.delete(notes.keys().next().value); layout();
      if (m.note.mine) { K.toast(L("📝 쪽지를 붙였어요. 이 캠퍼스에 오는 사람들이 24시간 동안 봐요", "📝 Note stuck. People on this campus will see it for 24 hours")); K.audio?.blip(990, .1, "triangle", .06, 1320); }
    }
    else if (m.t === "noteGone") { notes.delete(m.id); layout(); if (near && near.id === m.id) showCard(null); }
    else if (m.t === "noteLiked") { const n = notes.get(m.id); if (n) { n.likes = m.likes; if (near === n) showCard(n); } }
    else if (m.t === "noteLikedMine") { K.toast(L(`❤️ 내 쪽지 "${String(m.text).slice(0, 16)}"에 마음 ${m.likes}개`, `❤️ Your note "${String(m.text).slice(0, 16)}" got ${m.likes} heart${m.likes > 1 ? "s" : ""}`)); K.audio?.blip(1500, .06, "sine", .04); }
    else if (m.t === "noteReplied") { const n = notes.get(m.id); if (n) { n.re = Array.isArray(m.re) ? m.re.slice(0, 5) : []; if (near === n) showCard(n); } }
    else if (m.t === "noteRepliedMine") { K.toast(L(`💬 ${String(m.name || "").slice(0, 12)}님이 내 쪽지 "${String(m.note || "").slice(0, 16)}"에 답글: ${String(m.text || "").slice(0, 40)}`, `💬 ${String(m.name || "").slice(0, 12)} replied to your note "${String(m.note || "").slice(0, 16)}": ${String(m.text || "").slice(0, 40)}`)); K.audio?.blip(1200, .06, "sine", .04); }
    else if (m.t === "noteFull") K.toast(L("이 쪽지는 답글이 꽉 찼어요 (5개)", "This note already has 5 replies"));
    else if (m.t === "noteLimit") K.toast(L("쪽지는 하루에 3장까지예요. 내일 또 붙여요", "That's 3 notes for today. Come back tomorrow"));
    else if (m.t === "noteReported") K.toast(L("신고했어요. 여러 사람이 신고하면 쪽지가 사라져요", "Reported. Several reports remove a note"));
  });

  let acc = 0, relay = 0;
  K.onFrame(dt => {
    if (!shown.length && !notes.size) return;
    place(dt);
    if ((acc += dt) < .25) return; acc = 0;
    if ((relay += .25) > 2) { relay = 0; layout(); } // 걸어 다니며 보이는 쪽지 다시 고르기
    const p = K.player.pos; let best = null, bd = NEAR;
    for (const n of shown) { const d = Math.hypot(n.x - p.x, n.z - p.z); if (d < bd) { bd = d; best = n; } }
    if (best !== near) showCard(best);
  });

  // 🙌 창에 "📝 쪽지" 단추, 키 N
  const sRow = document.querySelector("#campus-social .cs-row");
  if (sRow) { const b = document.createElement("button"); b.type = "button"; b.textContent = L("📝 쪽지", "📝 Note"); b.title = L("여기에 쪽지 붙이기 (N)", "Stick a note here (N)"); b.onclick = openWrite; sRow.insertBefore(b, sRow.querySelector(".cs-x")); }
  else if (K.addButton) K.addButton("notes", "📝", L("쪽지 (N)", "Note (N)"), openWrite);
  addEventListener("keydown", e => {
    if (e.code !== "KeyN" || e.repeat || e.target.matches?.("input, textarea, select, [contenteditable=true]") || document.querySelector("dialog[open]")) return;
    e.preventDefault(); form.hidden ? openWrite() : closeWrite();
  });
  // 미니맵: 쪽지 자리에 작은 노란 네모(내 것은 하늘색)
  (K.miniHooks = K.miniHooks || []).push((g, pos, k, R) => {
    for (const n of notes.values()) {
      const dx = n.x - pos.x, dz = n.z - pos.z; if (Math.hypot(dx, dz) > R) continue;
      g.fillStyle = n.mine ? "#5aaaf0" : "#f5c400"; g.strokeStyle = "#5a4a00"; g.lineWidth = .8;
      g.fillRect(dx * k - 2.5, dz * k - 2.5, 5, 5); g.strokeRect(dx * k - 2.5, dz * k - 2.5, 5, 5);
    }
  });
  K.notes = { get list() { return [...notes.values()]; }, get near() { return near; }, get drawn() { return pole.count; }, openWrite, write: text => { input.value = text; form.requestSubmit(); }, like: () => bLike.click(), remove: () => bDel.click(), reply: text => { reIn.value = text; reForm.requestSubmit(); } };
  (K.helpLines = K.helpLines || []).push(L("N 또는 🙌 창의 📝: 서 있는 자리에 한 줄 쪽지를 붙인다(하루 3장, 24시간). 쪽지 기둥에 다가가면 읽고 ❤️나 💬 답글(40자)을 달 수 있다.", "N or 📝 in the 🙌 panel: stick a one-line note where you stand (3 a day, lasts 24 hours). Walk up to a note post to read it, give it a ❤️ or a 💬 reply (40 chars)."));
});
