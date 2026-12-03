/* campus-friends.js: 캠퍼스를 넘는 친구.
   친구 코드는 여권 id다(모든 캠퍼스가 같은 출처라 하나). 코드를 주고받거나 초대 링크(?friend=코드&fname=이름)로 친구를 더하면,
   전체 채팅 서버(ChatHub)가 그 친구가 지금 어느 캠퍼스, 어느 방에 있는지 알려 준다. 같은 캠퍼스면 그 방에 들어가고,
   다른 캠퍼스면 그 캠퍼스의 같은 방으로 여행한다. 친구 목록은 localStorage "univ.friends"(모든 캠퍼스 공유),
   위치 숨기기는 "univ.friends.hide". 🙌 창(campus-social.js) 아래에 붙는다. */
window.KRPG.onBuilt(K => {
  "use strict";
  const L = (a, b) => I18N.L(a, b), S = window.SCHOOL, $ = id => document.getElementById(id);
  const KEY = "univ.friends", HIDE = "univ.friends.hide", PID = /^[a-z0-9]{6,24}$/, HUB = "https://yj-yu.github.io/univ-rpg/";
  const get = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const put = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  let friends = []; try { friends = (JSON.parse(get(KEY) || "[]") || []).filter(f => f && PID.test(f.pid)).slice(0, 40); } catch (e) { friends = []; }
  let where = new Map(), games = null, box, wasOnline = new Set(), first = true;
  const me = () => (K.travel && K.travel.passport()) || {};
  const clean = s => String(s || "").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 12);
  const save = () => { put(KEY, JSON.stringify(friends)); share(); render(); };
  const share = () => { if (K.chat && K.chat.open) K.chat.send({ t: "friends", pids: friends.map(f => f.pid) }); };

  function loadGames() {
    if (games) return Promise.resolve(games);
    return fetch(HUB + "games.json").then(r => r.ok ? r.json() : null).then(j => (games = (j && j.games) || [])).catch(() => (games = []));
  }
  const schoolName = id => { const g = games && games.find(x => x.id === id); return id === S.id ? L(S.short[0], S.short[1]) : g ? (I18N.lang === "en" ? (g.en && g.en.short) || id : (g.ko && g.ko.short) || id) : id; };

  function add(pid, name) {
    pid = String(pid || "").trim().toLowerCase();
    if (!PID.test(pid)) { K.toast(L("친구 코드가 맞지 않아요", "That friend code doesn't look right")); return false; }
    if (pid === me().id) { K.toast(L("내 코드예요. 친구에게 보내 주세요!", "That's your own code. Send it to a friend!")); return false; }
    const f = friends.find(x => x.pid === pid);
    if (f) { if (name) f.name = clean(name); } else { if (friends.length >= 40) friends.shift(); friends.push({ pid, name: clean(name) || L("친구", "Friend"), at: Date.now() }); }
    save(); K.toast(L("친구를 더했어요. 내 코드도 보내 주면 서로 보여요", "Friend added. Send yours back so you see each other")); return true;
  }
  function remove(pid) { friends = friends.filter(f => f.pid !== pid); where.delete(pid); save(); }
  function go(pid) {
    const w = where.get(pid); if (!w) return;
    const [, , school, room] = w;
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
      const x = document.createElement("button"); x.type = "button"; x.className = "cf-del"; x.textContent = "✕"; x.title = L("친구 지우기", "Remove friend"); x.onclick = () => remove(f.pid); row.append(x);
      box.append(row);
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
  }

  K.on("chatOpen", share);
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
  K.friends = { add, remove, go, get list() { return friends.slice(); }, get where() { return where; } };
  (K.helpLines = K.helpLines || []).push(L("🙌 창의 👫 친구: 친구 코드나 초대 링크로 친구를 더하면 친구가 어느 캠퍼스에 있는지 보이고 바로 찾아갈 수 있다.", "👫 Friends in the 🙌 panel: add friends by code or invite link to see their campus and jump to them."));
});
