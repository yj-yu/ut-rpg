/* campus-friends.js: 캠퍼스를 넘는 친구.
   친구 코드는 여권 id다(모든 캠퍼스가 같은 출처라 하나). 코드를 주고받거나 초대 링크(?friend=코드&fname=이름)로 친구를 더하면,
   전체 채팅 서버(ChatHub)가 그 친구가 지금 어느 캠퍼스, 어느 방에 있는지 알려 준다. 같은 캠퍼스면 그 방에 들어가고,
   다른 캠퍼스면 그 캠퍼스의 같은 방으로 여행한다. 친구 목록은 localStorage "univ.friends"(모든 캠퍼스 공유),
   위치 숨기기는 "univ.friends.hide". ✉️ 쪽지는 받는 친구도 나를 친구로 둔 경우에만, 지금 접속 중일 때만 간다(서버가 저장하지 않음). 🙌 창(campus-social.js) 아래에 붙는다. */
window.KRPG.onBuilt(K => {
  "use strict";
  const L = (a, b) => I18N.L(a, b), S = window.SCHOOL, $ = id => document.getElementById(id);
  const KEY = "univ.friends", HIDE = "univ.friends.hide", PID = /^[a-z0-9]{6,24}$/, HUB = "https://yj-yu.github.io/univ-rpg/";
  const get = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const put = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  let friends = []; try { friends = (JSON.parse(get(KEY) || "[]") || []).filter(f => f && PID.test(f.pid)).slice(0, 40); } catch (e) { friends = []; }
  let where = new Map(), games = null, box, wasOnline = new Set(), first = true, openDm = "", draft = "";
  const dms = new Map(); // pid -> [{me, text, at, ok}] 이번 접속 동안만(서버도 저장하지 않는다)
  const pushDm = (pid, e) => { const l = dms.get(pid) || []; l.push(e); if (l.length > 20) l.shift(); dms.set(pid, l); };
  const me = () => (K.travel && K.travel.passport()) || {};
  const clean = s => String(s || "").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 12);
  const save = () => { put(KEY, JSON.stringify(friends)); share(); render(); };
  const share = () => { if (K.chat && K.chat.open) K.chat.send({ t: "friends", pids: friends.map(f => f.pid) }); };

  function loadGames() {
    if (games) return Promise.resolve(games);
    return fetch(HUB + "games.json").then(r => r.ok ? r.json() : null).then(j => (games = (j && j.games) || [])).catch(() => (games = []));
  }
  const schoolName = id => { const g = games && games.find(x => x.id === id); return id === S.id ? L(S.short[0], S.short[1]) : g ? (I18N.lang === "en" ? (g.en && g.en.short) || id : (g.ko && g.ko.short) || id) : id; };

  function add(pid, name, quiet) {
    pid = String(pid || "").trim().toLowerCase();
    if (!PID.test(pid)) { K.toast(L("친구 코드가 맞지 않아요", "That friend code doesn't look right")); return false; }
    if (pid === me().id) { K.toast(L("내 코드예요. 친구에게 보내 주세요!", "That's your own code. Send it to a friend!")); return false; }
    const f = friends.find(x => x.pid === pid);
    if (f) { if (name) f.name = clean(name); } else { if (friends.length >= 40) friends.shift(); friends.push({ pid, name: clean(name) || L("친구", "Friend"), at: Date.now() }); }
    save(); if (!quiet) K.toast(L("친구를 더했어요. 내 코드도 보내 주면 서로 보여요", "Friend added. Send yours back so you see each other")); return true;
  }
  function remove(pid) { friends = friends.filter(f => f.pid !== pid); where.delete(pid); save(); }
  function go(pid) {
    const w = where.get(pid); if (!w) return;
    goTo(w[2], w[3]);
  }
  function goTo(school, room) {
    if (school === S.id) {
      if (!room) { K.toast(L("친구가 이 캠퍼스에 있지만 방에는 없어요", "Your friend is here but not in a room")); return; }
      const name = ($("mp-name") && $("mp-name").value.trim()) || me().name || "";
      K.net && K.net.join({ room, name, endpoint: ($("mp-server") && $("mp-server").value.trim()) || "" });
      return;
    }
    loadGames().then(list => {
      const g = list.find(x => x.id === school); if (!g || !K.travel) { K.toast(L("그 캠퍼스 주소를 찾지 못했어요", "Couldn't find that campus")); return; }
      const u = new URL(g.url); if (room) { u.searchParams.set("room", room); u.searchParams.set("autojoin", "1"); }
      if (K.net && K.net.online) K.net.leave();
      K.travel.travelTo({ id: g.id, url: u.toString() });
    });
  }
  async function copyInvite() {
    const u = new URL(location.origin + location.pathname); u.searchParams.set("friend", me().id || ""); if (me().name) u.searchParams.set("fname", me().name);
    try { await navigator.clipboard.writeText(u.href); K.toast(L("친구 초대 링크를 복사했어요", "Friend invite link copied")); }
    catch (e) { const f = document.createElement("input"); f.readOnly = true; f.value = u.href; f.className = "cf-link"; box.append(f); f.select(); K.toast(L("이 링크를 복사해 친구에게 보내세요", "Copy this link and send it to your friend")); }
  }

  function render() {
    if (!box) return;
    const typing = !!(document.activeElement && document.activeElement.closest && document.activeElement.closest(".cf-dm"));
    box.replaceChildren();
    const head = document.createElement("div"); head.className = "cf-head";
    const t = document.createElement("b"); t.textContent = L("👫 친구", "👫 Friends");
    const code = document.createElement("span"); code.className = "cf-code"; code.textContent = L("내 코드 ", "My code ") + (me().id || "-");
    head.append(t, code); box.append(head);
    if (!friends.length) { const p = document.createElement("p"); p.className = "cs-note"; p.textContent = L("친구 코드를 주고받으면 친구가 지금 어느 캠퍼스에 있는지 보이고 바로 찾아갈 수 있어요.", "Swap friend codes to see which campus your friends are on and jump to them."); box.append(p); }
    const sorted = friends.slice().sort((a, b) => (where.has(b.pid) - where.has(a.pid)) || a.name.localeCompare(b.name));
    for (const f of sorted) {
      const w = where.get(f.pid), row = document.createElement("div"); row.className = "cs-peer cf-row" + (w ? " on" : "");
      const nm = document.createElement("span");
      nm.textContent = (w ? "🟢 " : "⚪ ") + (w ? w[1] || f.name : f.name) + "  " + (w ? schoolName(w[2]) + (w[3] ? " #" + w[3] : "") : L("접속 안 함", "Offline"));
      row.append(nm);
      if (w) { const b = document.createElement("button"); b.type = "button"; b.textContent = w[2] === S.id ? L("같이 놀기", "Join") : L("찾아가기", "Visit"); b.onclick = () => go(f.pid); row.append(b); }
      const myRoom = K.net && K.net.online && K.net.status().room;
      if (w && myRoom && !(w[2] === S.id && w[3] === myRoom)) { const b = document.createElement("button"); b.type = "button"; b.textContent = L("📨 부르기", "📨 Invite"); b.title = L("내 방으로 오라고 알리기", "Ask them to join my room"); b.onclick = () => invite(f); row.append(b); }
      const mail = document.createElement("button"); mail.type = "button"; mail.className = "cf-mail"; mail.textContent = "✉️"; mail.title = L("쪽지", "Message");
      mail.onclick = () => { openDm = openDm === f.pid ? "" : f.pid; draft = ""; render(); }; row.append(mail);
      const x = document.createElement("button"); x.type = "button"; x.className = "cf-del"; x.textContent = "✕"; x.title = L("친구 지우기", "Remove friend"); x.onclick = () => remove(f.pid); row.append(x);
      box.append(row);
      if (openDm === f.pid) box.append(dmBox(f, w));
    }
    const form = document.createElement("form"); form.className = "cf-add";
    const input = document.createElement("input"); input.placeholder = L("친구 코드", "Friend code"); input.maxLength = 24; input.setAttribute("aria-label", L("친구 코드", "Friend code"));
    input.addEventListener("keydown", e => e.stopPropagation());
    const ok = document.createElement("button"); ok.type = "submit"; ok.textContent = L("더하기", "Add");
    form.append(input, ok); form.onsubmit = e => { e.preventDefault(); if (add(input.value)) input.value = ""; };
    const tools = document.createElement("div"); tools.className = "cf-tools";
    const inv = document.createElement("button"); inv.type = "button"; inv.textContent = L("🔗 초대 링크 복사", "🔗 Copy invite link"); inv.onclick = copyInvite;
    const lab = document.createElement("label"); const cb = document.createElement("input"); cb.type = "checkbox"; cb.checked = get(HIDE) === "1";
    cb.onchange = () => { put(HIDE, cb.checked ? "1" : "0"); if (K.chat && K.chat.open) K.chat.send({ t: "hello", hide: cb.checked }); };
    lab.append(cb, document.createTextNode(" " + L("내 위치 숨기기", "Hide where I am")));
    tools.append(inv, lab);
    box.append(form, tools);
    if (typing) { const i = box.querySelector(".cf-dm input"); if (i) i.focus(); }
  }

  function dmBox(f, w) {
    const d = document.createElement("div"); d.className = "cf-dm";
    const log = document.createElement("div"); log.className = "cf-dm-log";
    const list = dms.get(f.pid) || [];
    if (!list.length) { const p = document.createElement("p"); p.className = "cs-note"; p.textContent = w ? L("쪽지는 친구도 나를 친구로 더해 뒀을 때만 가요. 저장되지 않아요.", "Messages only reach friends who added you back. Nothing is stored.") : L("친구가 접속해 있을 때만 쪽지가 가요.", "Messages only go through while your friend is online."); log.append(p); }
    for (const e of list) { const r = document.createElement("div"); r.className = e.me ? "me" : ""; r.textContent = (e.me ? L("나", "Me") : f.name) + ": " + e.text + (e.me && e.ok === false ? L(" (못 감)", " (not delivered)") : ""); log.append(r); }
    const form = document.createElement("form"); form.className = "cf-add";
    const input = document.createElement("input"); input.maxLength = 200; input.placeholder = L(`${f.name}에게 쪽지`, `Message ${f.name}`); input.setAttribute("aria-label", input.placeholder);
    input.addEventListener("keydown", e => e.stopPropagation());
    input.value = draft; input.oninput = () => { draft = input.value; };
    const ok = document.createElement("button"); ok.type = "submit"; ok.textContent = L("보내기", "Send");
    form.append(input, ok);
    form.onsubmit = e => { e.preventDefault(); const t = input.value.trim(); if (!t) return; if (!(K.chat && K.chat.open)) { K.toast(L("채팅이 아직 연결되지 않았어요", "Chat isn't connected yet")); return; } K.chat.send({ t: "dm", to: f.pid, text: t.slice(0, 200) }); input.value = draft = ""; };
    d.append(log, form); setTimeout(() => { log.scrollTop = log.scrollHeight; }, 0); return d;
  }
  // 방 초대: 친구에게 "내 방으로 와요" 쪽지를 보내고, 받은 쪽에는 가기 버튼이 있는 작은 카드가 뜬다(30초에 한 번)
  let lastInv = 0;
  function invite(f) {
    if (!(K.chat && K.chat.open)) { K.toast(L("채팅이 아직 연결되지 않았어요", "Chat isn't connected yet")); return; }
    if (Date.now() - lastInv < 30000) { K.toast(L("조금 있다가 다시 불러 주세요", "Wait a little before inviting again")); return; }
    lastInv = Date.now(); K.chat.send({ t: "dm", to: f.pid, text: L("내 방으로 와요! 같이 놀아요", "Come join my room!"), inv: 1 });
  }
  let card = null, cardT = 0;
  function inviteCard(name, school, room) {
    card?.remove(); clearTimeout(cardT);
    card = document.createElement("div"); card.id = "cf-invite"; card.setAttribute("role", "alertdialog");
    const p = document.createElement("p"); p.textContent = L(`📨 ${name}님이 ${schoolName(school)} ${room} 방으로 불러요`, `📨 ${name} invites you to room ${room} on ${schoolName(school)}`);
    const goB = document.createElement("button"); goB.type = "button"; goB.textContent = school === S.id ? L("같이 놀기", "Join") : L("찾아가기", "Visit");
    const no = document.createElement("button"); no.type = "button"; no.textContent = L("나중에", "Later");
    const close = () => { card?.remove(); card = null; clearTimeout(cardT); };
    goB.onclick = () => { close(); goTo(school, room); }; no.onclick = close;
    card.append(p, goB, no); document.body.append(card); cardT = setTimeout(close, 30000);
  }
  K.on("friendDm", m => {
    if (!PID.test(m.from || "")) return;
    const f = friends.find(x => x.pid === m.from); if (!f) return;
    const text = String(m.text || "").slice(0, 200); pushDm(f.pid, { me: false, text, at: m.at });
    const room = String(m.inv || "").slice(0, 24);
    if (room && /^[a-z0-9_-]{1,24}$/i.test(String(m.school || ""))) { inviteCard(clean(m.name) || f.name, String(m.school), room); K.audio?.blip(880, .1, "sine", .05, 1320); render(); return; }
    K.toast(L(`✉️ ${clean(m.name) || f.name}: ${text}`, `✉️ ${clean(m.name) || f.name}: ${text}`)); K.audio?.blip(1100, .08, "sine", .05, 1500);
    render();
  });
  K.on("friendDmSent", m => {
    if (!PID.test(m.to || "")) return;
    pushDm(m.to, { me: true, text: String(m.text || "").slice(0, 200), at: Date.now(), ok: !!m.ok });
    if (!m.ok) K.toast(L("쪽지가 가지 않았어요. 친구가 접속해 있고 나를 친구로 더해 뒀는지 확인해 보세요", "Not delivered. Your friend must be online and have you added too"));
    render();
  });
  // 같은 방 사람에게 바로 친구 신청(코드 몰라도 된다): 🙌 창 사람 줄의 👫. 받는 쪽 카드에서 좋아요를 누르면 서로 친구가 된다.
  const asked = new Set(), paired = new Set(); // 이번 접속에서 신청한 사람, 친구가 된 사람(방 안 id)
  (K.peerActions = K.peerActions || []).push((row, id, peer) => {
    if (!me().id || paired.has(id)) return;
    const b = document.createElement("button"); b.type = "button"; b.className = "cs-friend";
    b.textContent = asked.has(id) ? L("👫 보냄", "👫 Sent") : "👫"; b.disabled = asked.has(id); b.title = L("친구 신청", "Add as friend");
    b.onclick = () => {
      const n = K.net && K.net.online ? K.net : null; if (!n) return;
      n.social({ kind: "friendAsk", to: id, pid: me().id }); asked.add(id); b.textContent = L("👫 보냄", "👫 Sent"); b.disabled = true;
      K.toast(L(`👫 ${peer.name}님에게 친구 신청을 보냈어요`, `👫 Friend request sent to ${peer.name}`));
    };
    row.append(b);
  });
  function askCard(m) {
    card?.remove(); clearTimeout(cardT);
    const name = clean(m.name) || L("누군가", "Someone");
    card = document.createElement("div"); card.id = "cf-invite"; card.setAttribute("role", "alertdialog");
    const p = document.createElement("p"); p.textContent = L(`👫 ${name}님이 친구 하자고 해요`, `👫 ${name} wants to be friends`);
    const yes = document.createElement("button"); yes.type = "button"; yes.textContent = L("좋아요", "Sure");
    const no = document.createElement("button"); no.type = "button"; no.textContent = L("괜찮아요", "No thanks");
    const close = () => { card?.remove(); card = null; clearTimeout(cardT); };
    yes.onclick = () => {
      close(); const n = K.net && K.net.online ? K.net : null;
      if (add(m.pid, name, true)) { paired.add(m.id); n && me().id && n.social({ kind: "friendOk", to: m.id, pid: me().id }); K.toast(L(`👫 ${name}님과 친구가 됐어요. 🙌 창 아래 친구 목록에서 어디 있는지 보여요`, `👫 You and ${name} are friends now. See where they are in the 🙌 panel`)); }
    };
    no.onclick = close;
    card.append(p, yes, no); document.body.append(card); cardT = setTimeout(close, 30000);
  }
  K.on("netSocial", m => {
    if (!m || !PID.test(m.pid || "") || typeof m.id !== "string") return;
    if (m.kind === "friendAsk") { if (friends.some(f => f.pid === m.pid)) { const n = K.net && K.net.online ? K.net : null; n && me().id && n.social({ kind: "friendOk", to: m.id, pid: me().id }); return; } askCard(m); K.audio?.blip(990, .08, "sine", .05, 1320); }
    else if (m.kind === "friendOk" && asked.has(m.id)) { asked.delete(m.id); const nm = clean(m.name) || L("친구", "Friend"); if (add(m.pid, nm, true)) { paired.add(m.id); K.toast(L(`👫 ${nm}님이 친구 신청을 받았어요!`, `👫 ${nm} accepted your friend request!`)); K.audio?.blip(1320, .1, "sine", .05, 1760); } }
  });
  K.on("chatOpen", share);
  K.on("netStatus", () => render()); // 내가 방에 들어가거나 나오면 📨 부르기 버튼이 바뀐다
  K.on("friendsWhere", list => {
    const next = new Map();
    for (const r of list) if (Array.isArray(r) && PID.test(r[0])) next.set(r[0], [r[0], clean(r[1]), String(r[2] || ""), String(r[3] || "").slice(0, 24)]);
    for (const [pid, w] of next) if (!wasOnline.has(pid) && !first) K.toast(L(`👫 ${w[1]}님이 ${schoolName(w[2])}에 들어왔어요`, `👫 ${w[1]} is now on ${schoolName(w[2])}`));
    for (const [pid, w] of next) { const f = friends.find(x => x.pid === pid); if (f && w[1] && f.name !== w[1]) { f.name = w[1]; put(KEY, JSON.stringify(friends)); } }
    where = next; wasOnline = new Set(next.keys()); first = false; render();
  });

  const panel = $("campus-social");
  if (panel) { box = document.createElement("div"); box.className = "cf-box"; panel.append(box); render(); }
  if (/github\.io$/.test(location.hostname)) loadGames().then(render);
  const q = new URLSearchParams(location.search);
  if (q.get("friend")) setTimeout(() => add(q.get("friend"), q.get("fname")), 1500);
  K.friends = { add, remove, go, goTo, invite, dms, get list() { return friends.slice(); }, get where() { return where; } };
  (K.helpLines = K.helpLines || []).push(L("🙌 창의 👫 친구: 친구 코드나 초대 링크로 친구를 더하면 친구가 어느 캠퍼스에 있는지 보이고 바로 찾아갈 수 있다.", "👫 Friends in the 🙌 panel: add friends by code or invite link to see their campus and jump to them."));
});
