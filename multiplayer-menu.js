/* Rooms can be joined on the game server itself or from a static copy of the game. */
window.KRPG.onBuilt(K => {
  const $ = id => document.getElementById(id), L = I18N.L;
  const dialog = $("multiplayer"), form = $("room-form"), room = $("mp-room");
  const name = $("mp-name"), server = $("mp-server"), button = $("b-multi");
  const query = new URLSearchParams(location.search);
  const strings = {
    "mp-title": ["멀티플레이", "Multiplayer"], "mp-room-label": ["방 코드", "Room code"],
    "mp-name-label": ["이름", "Player name"], "mp-server-label": ["서버 주소", "Server address"],
    "mp-join": ["이 코드로 입장", "Join this room"], "mp-leave": ["나가기", "Leave"], "mp-share": ["초대 링크 복사", "Copy invite"],
    "mp-server-help": ["게임 서버에서 열었다면 비워 두세요. 공개 사이트에서는 운영 중인 서버의 wss 주소를 입력하세요.",
      "Leave blank when playing on the game server. On a static site, enter your hosted server’s wss address."]
  };
  for (const [id, labels] of Object.entries(strings)) $(id).textContent = L(...labels);
  $("mp-close").ariaLabel = L("닫기", "Close");
  server.ariaLabel = $("mp-server-label").textContent;
  $("mp-invite").ariaLabel = L("방 초대 링크", "Room invitation link");
  room.title = L("영문, 숫자, 밑줄, 붙임표 1~24자", "1 to 24 letters, numbers, hyphens or underscores");
  try { name.value = localStorage.getItem(window.SCHOOL.id + ".net.name") || ""; } catch {}
  name.placeholder = L("학생", "Student");
  if (query.get("room")) room.value = query.get("room");
  server.value = query.get("server") || window.UNIV_SERVER || "";
  const needsServer = location.hostname.endsWith(".github.io") && !server.value;
  if (needsServer) $("mp-network").open = true;
  // 단추 하나로 들어가기: 광장, 친구끼리 새 방. 방 코드와 서버 주소는 "방 코드로 들어가기" 안에 접어 둔다.
  const quick = document.createElement("div"); quick.className = "mp-quick";
  const qb = (icon, title, note, fn) => { const b = document.createElement("button"); b.type = "button"; const t = document.createElement("b"); t.textContent = icon + " " + title; const n = document.createElement("small"); n.textContent = note; b.append(t, n); b.onclick = fn; quick.append(b); return b; };
  const goPlaza = qb("👥", L("광장에 들어가기", "Join the plaza"), L("이 캠퍼스에 온 사람들이 다 모이는 방", "The room everyone on this campus shares"), () => { wantShare = false; room.value = "plaza"; form.requestSubmit(); });
  const goNew = qb("🔒", L("친구끼리 방 만들기", "Make a room for friends"), L("새 방에 들어가 초대 링크를 복사해요", "Opens a new room and copies an invite link"), () => { room.value = K.play ? K.play.newRoom() : "f-" + Math.random().toString(36).slice(2, 7); wantShare = true; form.requestSubmit(); });
  const byCode = document.createElement("details"); byCode.className = "mp-code";
  const sum = document.createElement("summary"); sum.textContent = L("방 코드로 들어가기", "Join with a room code"); byCode.append(sum);
  const roomLabelEl = room.closest("label"), nameLabelEl = name.closest("label");
  form.insertBefore(quick, roomLabelEl); form.insertBefore(byCode, roomLabelEl); byCode.append(roomLabelEl, $("mp-network"), $("mp-join"));
  form.insertBefore(nameLabelEl, quick);
  let wantShare = false;
  K.on("netStatus", s => { if (wantShare && s.state === "online") { wantShare = false; setTimeout(() => $("mp-share").click(), 200); } if (s.state === "error") wantShare = false; });
  form.addEventListener("invalid", event => {
    wantShare = false;
    // Native validation cannot focus a control inside closed details.
    if (event.target === room || event.target === server) byCode.open = true;
    if (event.target === server) $("mp-network").open = true;
  }, true);
  if (needsServer || (query.get("room") && query.get("room") !== "plaza")) byCode.open = true;
  function refresh(status) {
    const online = status.state === "online", busy = online || ["connecting","retrying"].includes(status.state);
    const rl = K.play ? K.play.roomLabel(status.room) : status.room;
    button.textContent = online ? "👥 " + L(`${rl} ${status.count}명`, `${rl} ${status.count}`) : L("👥 멀티", "👥 Online");
    quick.hidden = busy; byCode.hidden = busy;
    const hx = $("hx-online"); // 아래 행동 막대의 🌐 단추에도 지금 방과 사람 수
    if (hx && hx.children.length >= 2) { hx.children[0].textContent = online ? "🟢" : busy ? "⏳" : "🌐"; hx.children[1].textContent = online ? L(`${rl} ${status.count}명`, `${rl} ${status.count}`) : L("함께", "Online"); hx.classList.toggle("on", online); }
    button.ariaLabel = $("mp-title").textContent;
    // Other entry points (quick play, friends, travel) can call net.join directly.
    // Keep the disabled form in sync with the attempted connection so recovery
    // exposes the actual room and server, not an earlier draft.
    if (status.state === "connecting") {
      if (status.room) room.value = status.room;
      if (status.endpoint) server.value = status.endpoint;
    }
    // The shared engine keeps the nickname read-only while connected.
    // Show the accepted name even when the menu opens after an external join.
    if (busy && status.name) name.value = status.name;
    room.disabled = name.disabled = server.disabled = busy;
    $("mp-join").hidden = busy;
    $("mp-share").hidden = !online;
    $("mp-leave").hidden = !busy;
    if (!online) $("mp-invite").hidden = true;
    const errors = {full:L("방이 가득 찼습니다. 다른 방 코드를 입력하세요.","Room is full. Try another room code."),
      invalid:L("방 코드나 서버 주소를 확인하세요.","Check the room code and server address.")};
    const messages = {offline: L("광장에 들어가면 이 캠퍼스에 온 사람들을 만나요.", "Join the plaza to meet everyone on this campus."),
      connecting: L("방에 접속 중…", "Joining room…"), retrying: L("연결이 끊겨 다시 접속 중…", "Reconnecting…"),
      error: errors[status.reason] || L("방에 접속하지 못했습니다. 방 코드와 서버 주소를 확인하세요.", "Could not join. Check the room code and server address.")};
    // A syntactically valid URL can still be rejected by net.join; a full or
    // unreachable room can also fail after the quick form was hidden.
    // Reveal the recovery controls, without stealing focus on async errors.
    if (status.state === "error") {
      byCode.open = true;
      if (status.reason !== "full") $("mp-network").open = true;
    }
    $("mp-status").textContent = online ? L(`${rl} 방에 ${status.count}명 접속 중`, `${status.count} online in ${rl}`) : messages[status.state];
  }
  button.onclick = () => { K.closeCard?.(); refresh(K.net.status()); dialog.showModal(); };
  $("mp-close").onclick = () => dialog.close();
  dialog.addEventListener("keydown", e => e.stopPropagation());
  form.onsubmit = event => {
    event.preventDefault();
    if (location.hostname.endsWith(".github.io") && !server.value.trim()) {
      wantShare = false;
      byCode.open = true;
      $("mp-network").open = true;
      $("mp-status").textContent = L("접속할 멀티플레이 서버 주소를 입력하세요.", "Enter the multiplayer server address.");
      server.focus(); return;
    }
    try {
      K.net.join({room: room.value.trim(), name: name.value.trim(), endpoint: server.value.trim()});
      try { localStorage.setItem(window.SCHOOL.id + ".net.name", name.value.trim()); } catch {}
    } catch {
      $("mp-status").textContent = L("방 코드나 서버 주소를 확인하세요.", "Check the room code and server address.");
    }
  };
  $("mp-leave").onclick = () => K.net.leave();
  let lanHost = null;
  K.on("netStatus", s=>{
    if (s.state!=="online" || lanHost || !["localhost","127.0.0.1","[::1]"].includes(location.hostname)) return;
    fetch("/lan-address").then(r=>r.ok ? r.json() : null).then(info=>{
      if (/^(?:\d{1,3}\.){3}\d{1,3}$/.test(info?.host)) lanHost=info.host;
    }).catch(()=>{});
  });
  $("mp-share").onclick = async () => {
    const url = new URL(location.href), s = K.net.status();
    url.searchParams.set("room", s.room);
    if (server.value && server.value !== window.UNIV_SERVER) url.searchParams.set("server",server.value);
    else url.searchParams.delete("server");
    if (lanHost && !server.value) url.hostname=lanHost;
    url.hash = "";
    try { await navigator.clipboard.writeText(url.href); $("mp-status").textContent=L("초대 링크를 복사했습니다.", "Invite copied."); }
    catch { const field=$("mp-invite"); field.hidden=false; field.value=url.href; field.select(); }
  };
  K.on("netStatus", refresh); refresh(K.net.status());
  if (query.has("room")) dialog.showModal();
});
