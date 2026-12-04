/* campus-chat.js: 쉽게 온라인 + 모든 캠퍼스 전체 채팅.
   1) 자동 접속: 시작하고 몇 초 뒤 이 학교 광장 방(plaza)에 여권 이름으로 들어간다. 이미 방에 있거나, 끄기를 골랐거나, 자동 테스트면 안 한다.
   2) 전체 채팅: 같은 서버의 /ws?chat=1 에 붙어 모든 캠퍼스의 말을 한곳에서 본다. 탭으로 전체, 우리 학교, 우리 방만 골라 보기.
      T 키나 💬 단추로 열고, 글은 200자, 1.5초에 한 번. 화면에는 textContent로만 찍는다.
   설정은 localStorage "univ.online"(auto|off)에 둬서 모든 캠퍼스가 같이 쓴다. */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), S = window.SCHOOL, $ = id => document.getElementById(id);
  const PREF = "univ.online", auto = () => { try { return localStorage.getItem(PREF) !== "off"; } catch (e) { return true; } };
  const query = new URLSearchParams(location.search);
  let ws = null, retry = 0, retryTimer = 0, tab = "all", who = { n: 0, schools: {} }, unread = 0, list = [], names = {};
  let panel, box, input, tabs = {}, badge, status, menuFor = 0;
  // 숨긴 사람(보낸 사람 열쇠 k): 모든 캠퍼스가 같이 쓰는 localStorage "univ.chat.muted", 200명까지
  let muted = new Set(); try { muted = new Set(JSON.parse(localStorage.getItem("univ.chat.muted") || "[]")); } catch (e) {}
  const saveMuted = () => { try { localStorage.setItem("univ.chat.muted", JSON.stringify([...muted].slice(-200))); } catch (e) {} };
  const passport = () => (K.travel ? K.travel.passport() : {}) || {};
  const myName = () => ($("mp-name") && $("mp-name").value.trim()) || passport().name || L("학생", "Student");
  const myRoom = () => (K.net && K.net.online && K.net.status().room) || "";
  const sname = id => id === S.id ? L(S.short[0], S.short[1]) : names[id] || id;

  function endpoint() {
    const base = query.get("server") || window.UNIV_SERVER || ($("mp-server") && $("mp-server").value) || "";
    if (!base || base === "off") return null; // ?server=off: 혼자 하기, 채팅도 끈다
    try { const u = new URL(base, location.href); if (u.protocol === "https:") u.protocol = "wss:"; if (u.protocol === "http:") u.protocol = "ws:"; if (u.pathname === "/") u.pathname = "/ws"; return u; } catch (e) { return null; }
  }
  function connect() {
    clearTimeout(retryTimer);
    const u = endpoint(); if (!u) return setStatus(L("서버 주소가 없어 채팅을 쓸 수 없어요", "No server address, chat is off"));
    u.searchParams.set("chat", "1"); u.searchParams.set("name", myName()); u.searchParams.set("school", S.id);
    u.searchParams.set("room", myRoom()); const c = passport().color; if (c) u.searchParams.set("color", c); if (passport().id) u.searchParams.set("pid", passport().id); try { if (localStorage.getItem("univ.friends.hide") === "1") u.searchParams.set("hide", "1"); } catch (e) {}
    try { ws = new WebSocket(u); } catch (e) { return later(); }
    setStatus(L("채팅 연결 중...", "Connecting chat..."));
    ws.onopen = () => { retry = 0; setStatus(""); K.emit("chatOpen"); };
    ws.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch (x) { return; } receive(m); };
    ws.onclose = () => { ws = null; later(); };
  }
  function later() { retry = Math.min(retry + 1, 6); setStatus(L("채팅 다시 연결하는 중...", "Reconnecting chat...")); retryTimer = setTimeout(connect, 1000 * 2 ** retry); }
  const send = m => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); };
  // 내 이름이 불린 말: 줄을 강조하고, 창이 닫혀 있으면 알림(10초에 한 번)
  let lastAt = 0;
  const callsMe = m => { const me = myName(); if (!m || !m.text || [...me].length < 2 || m.name === me) return false; return String(m.text).toLowerCase().includes(me.toLowerCase()); };
  function receive(m) {
    if (m.t === "history") { list = m.list || []; render(); }
    else if (m.t === "chat") { K.emit("chatMsg", m);
      if (callsMe(m) && visible(m) && Date.now() - lastAt > 10000) { lastAt = Date.now(); if (panel.hidden) K.toast(L(`💬 ${String(m.name).slice(0, 20)}님이 나를 불렀어요: ${String(m.text).slice(0, 40)}`, `💬 ${String(m.name).slice(0, 20)} mentioned you: ${String(m.text).slice(0, 40)}`)); K.audio?.blip(1050, .08, "sine", .05, 1400); } list.push(m); if (list.length > 120) list.shift(); if (panel.hidden && visible(m)) { unread++; showBadge(); } render(); if (!panel.hidden || m.school === S.id) K.audio?.blip(1300, .05, "sine", .04); }
    else if (m.t === "who") { who = m; renderTabs(); }
    else if (m.t === "where") K.emit("friendsWhere", Array.isArray(m.list) ? m.list : []);
    else if (m.t === "dm") K.emit("friendDm", m);
    else if (m.t === "dmSent") K.emit("friendDmSent", m);
    else if (m.t === "heart") { const x = list.find(o => o.id === m.id); if (x) { x.h = m.n; render(); } }
    else if (m.t === "hearted") { K.toast(L(`❤️ 내 말에 마음이 ${m.n}개 모였어요`, `❤️ Your message got ${m.n} heart${m.n > 1 ? "s" : ""}`)); K.audio?.blip(1500, .06, "sine", .04); K.emit("chatHearted", m); }
    else if (m.t === "hide" && m.k) { list = list.filter(x => x.k !== m.k); render(); }
    else if (m.t === "muted") setStatus(L("신고가 쌓여 잠시 말할 수 없어요", "You've been reported and are muted for a while"), 4000);
    else if (m.t === "reported") setStatus(L("신고했어요. 여러 사람이 신고하면 그 사람은 잠시 말을 못 해요", "Reported. If several people report, they get muted for a while"), 3000);
    else if (m.t === "slow") setStatus(L("조금 천천히 보내 주세요", "Slow down a little"), 2000);
    else K.emit("chatHub", m); // 그 밖의 것(캠퍼스 쪽지 등)은 다른 모듈이 받는다
  }
  const hearted = new Set(); // 이번 접속에서 내가 마음을 누른 말
  const visible = m => !(m.k && muted.has(m.k)) && (tab === "all" || (tab === "school" ? m.school === S.id : !!myRoom() && m.school === S.id && m.room === myRoom()));
  function setStatus(t, ms) { if (!status) return; status.textContent = t; status.hidden = !t; if (ms) setTimeout(() => { if (status.textContent === t) status.hidden = true; }, ms); }
  function showBadge() { if (badge) { badge.textContent = unread > 9 ? "9+" : String(unread); badge.hidden = !unread; } }
  function renderTabs() {
    const n = who.n || 0, mine = (who.schools || {})[S.id] || 0;
    tabs.all.textContent = L(`전체 ${n}`, `All ${n}`);
    tabs.school.textContent = L(`${S.short[0]} ${mine}`, `${S.short[1]} ${mine}`);
    tabs.room.textContent = myRoom() ? L(`방 ${myRoom()}`, `Room ${myRoom()}`) : L("방", "Room");
    for (const k in tabs) tabs[k].classList.toggle("on", k === tab);
  }
  function render() {
    if (!box) return;
    const shown = list.filter(visible).slice(-60), atEnd = box.scrollTop + box.clientHeight >= box.scrollHeight - 30;
    box.replaceChildren();
    if (!shown.length) { const p = document.createElement("div"); p.className = "cc-empty"; p.textContent = tab === "room" && !myRoom() ? L("멀티 방에 들어가면 방 사람들 말만 따로 볼 수 있어요.", "Join a room to see just your room's messages.") : L("아직 조용해요. 먼저 인사해 보세요!", "Quiet so far. Say hi!"); box.append(p); }
    for (const m of shown) {
      if (m.sys) { const r = document.createElement("div"); r.className = "cc-m cc-sys"; r.textContent = m.text; box.append(r); continue; } // 이 화면에만 남는 방 놀이 소식
      const row = document.createElement("div"); row.className = "cc-m" + (m.school === S.id ? " mine" : "") + (callsMe(m) ? " cc-at" : "");
      const tag = document.createElement("span"); tag.className = "cc-s"; tag.textContent = sname(m.school) + (m.room && m.school === S.id ? " #" + m.room : "");
      const nm = document.createElement("b"); nm.textContent = m.name; nm.style.color = /^#[0-9a-f]{6}$/i.test(m.color || "") ? m.color : "";
      const tx = document.createElement("span"); tx.textContent = " " + m.text;
      const hb = document.createElement("button"); hb.type = "button"; hb.className = "cc-heart" + (hearted.has(m.id) ? " on" : "");
      hb.textContent = (hearted.has(m.id) ? "❤️" : "♡") + (m.h ? " " + m.h : ""); hb.title = L("마음 누르기", "Send a heart");
      hb.onclick = () => { if (hearted.has(m.id)) return; hearted.add(m.id); send({ t: "heart", id: m.id }); render(); };
      row.append(tag, nm, tx, hb); box.append(row);
      if (m.k) { nm.style.cursor = "pointer"; nm.title = L("숨기기, 신고", "Hide or report"); nm.onclick = () => { menuFor = menuFor === m.id ? 0 : m.id; render(); }; }
      if (menuFor === m.id) {
        const act = document.createElement("div"); act.className = "cc-act";
        const hide = document.createElement("button"); hide.type = "button"; hide.textContent = L("🔇 이 사람 숨기기", "🔇 Hide this person");
        hide.onclick = () => { muted.add(m.k); saveMuted(); menuFor = 0; render(); };
        const rep = document.createElement("button"); rep.type = "button"; rep.textContent = L("🚩 신고", "🚩 Report");
        rep.onclick = () => { send({ t: "report", id: m.id }); muted.add(m.k); saveMuted(); menuFor = 0; render(); };
        const re = document.createElement("button"); re.type = "button"; re.textContent = L("↩ 답하기", "↩ Reply");
        re.onclick = () => { input.value = "@" + String(m.name).slice(0, 20) + " " + input.value.replace(/^@\S+\s*/, ""); menuFor = 0; render(); input.focus(); };
        act.append(re, hide, rep); box.append(act);
      }
    }
    if (atEnd || !panel.hidden) box.scrollTop = box.scrollHeight;
  }
  function toggle(open) {
    panel.hidden = open === undefined ? !panel.hidden : !open;
    if (!panel.hidden) { unread = 0; showBadge(); render(); if (!(K.mobileUI && K.mobileUI.touch())) setTimeout(() => input.focus(), 30); /* 휴대폰은 글자판이 글을 가리니 입력칸을 누를 때만 */ if (!ws) connect(); }
  }
  function say() {
    const t = input.value.trim(); if (!t) return;
    if (!ws || ws.readyState !== 1) { setStatus(L("채팅이 아직 연결되지 않았어요", "Chat isn't connected yet"), 2000); return; }
    send({ t: "say", text: t.slice(0, 200) }); input.value = "";
    input.blur(); // 보내고 나면 바로 다시 걸을 수 있게(입력칸에 남아 있으면 WASD가 글자로 들어가 멈춘 것처럼 느껴진다)
  }
  function autoJoin() {
    if (!auto() || (K.play && K.play.asking) || navigator.webdriver || !K.net || K.net.online || query.get("autojoin") || !endpoint()) return;
    const st = K.net.status(); if (st.state === "connecting" || st.state === "online") return;
    K.net.join({ room: "plaza", name: myName(), endpoint: endpoint().href });
  }
  let sysN = 0;
  const sys = text => { list.push({ sys: true, id: "s" + (++sysN), at: Date.now(), school: S.id, room: myRoom(), text: String(text).slice(0, 200) }); if (list.length > 120) list.shift(); render(); };
  K.chat = { toggle, connect, send, sys, unmuteAll: () => { muted.clear(); saveMuted(); render(); }, get open() { return !!ws && ws.readyState === 1; }, say: t => { input.value = t; say(); }, get list() { return list; }, get who() { return who; }, receive, setTab: t => { tab = t; renderTabs(); render(); } };

  K.onBuilt(() => {
    panel = document.createElement("section"); panel.id = "campus-chat"; panel.hidden = true;
    const head = document.createElement("div"); head.className = "cc-head";
    for (const k of ["all", "school", "room"]) { const b = document.createElement("button"); b.type = "button"; b.onclick = () => { tab = k; renderTabs(); render(); }; tabs[k] = b; head.append(b); }
    const x = document.createElement("button"); x.type = "button"; x.className = "cc-x"; x.textContent = "✕"; x.title = L("닫기", "Close"); x.onclick = () => toggle(false); head.append(x);
    box = document.createElement("div"); box.className = "cc-list";
    status = document.createElement("div"); status.className = "cc-status"; status.hidden = true;
    const form = document.createElement("form"); form.className = "cc-form";
    input = document.createElement("input"); input.maxLength = 200; input.placeholder = L("모든 캠퍼스에 말하기 (Enter)", "Talk to every campus (Enter)"); input.setAttribute("aria-label", L("채팅 입력", "Chat message"));
    input.addEventListener("keydown", e => { e.stopPropagation(); if (e.key === "Escape") { input.blur(); toggle(false); } });
    const go = document.createElement("button"); go.type = "submit"; go.textContent = L("보내기", "Send");
    form.append(input, go); form.onsubmit = e => { e.preventDefault(); say(); };
    const opt = document.createElement("label"); opt.className = "cc-opt";
    const cb = document.createElement("input"); cb.type = "checkbox"; cb.checked = auto();
    cb.onchange = () => { try { localStorage.setItem(PREF, cb.checked ? "auto" : "off"); } catch (e) {} if (cb.checked) autoJoin(); };
    opt.append(cb, document.createTextNode(" " + L("들어오면 광장 방에 자동 접속", "Auto-join the plaza room")));
    const un = document.createElement("button"); un.type = "button"; un.className = "cc-unmute";
    const showUn = () => { un.hidden = !muted.size; un.textContent = L(`숨긴 사람 ${muted.size}명 다시 보기`, `Unhide ${muted.size} people`); };
    un.onclick = () => { muted.clear(); saveMuted(); showUn(); render(); }; showUn(); setInterval(showUn, 3000);
    opt.append(un);
    // 빠른 말: 휴대폰에서 글자를 치지 않고 한 번에(서버 속도 제한은 같다)
    const quick = document.createElement("div"); quick.className = "cc-quick";
    for (const [ko, en] of [["👋 안녕하세요!", "👋 Hi there!"], ["🙌 같이 가요", "🙌 Let's go together"], ["📍 여기로 와요", "📍 Come over here"], ["😂 ㅋㅋㅋ", "😂 lol"], ["🙏 고마워요", "🙏 Thanks!"]]) {
      const q = document.createElement("button"); q.type = "button"; q.textContent = L(ko, en);
      q.onclick = () => { q.blur(); if (!ws || ws.readyState !== 1) { setStatus(L("채팅이 아직 연결되지 않았어요", "Chat isn't connected yet"), 2000); return; } send({ t: "say", text: L(ko, en) }); };
      quick.append(q);
    }
    panel.append(head, box, status, quick, form, opt);
    ($("hud") || document.body).append(panel);
    const b = K.addButton ? K.addButton("chat", "💬", L("채팅 (T)", "Chat (T)"), () => toggle()) : null;
    badge = document.createElement("span"); badge.className = "cc-badge"; badge.hidden = true;
    const dock = $("hx-chat"); (dock || b)?.append(badge);
    renderTabs();
    if (/github\.io$/.test(location.hostname)) fetch("https://yj-yu.github.io/univ-rpg/games.json").then(r => r.ok ? r.json() : null).then(j => { for (const g of (j && j.games) || []) names[g.id] = I18N.lang === "en" ? (g.en && g.en.short) || g.id : (g.ko && g.ko.short) || g.id; render(); }).catch(() => {});
    if (!navigator.webdriver || query.get("chat")) connect();
    setTimeout(autoJoin, 2500);
    (K.helpLines = K.helpLines || []).push(L("T 또는 💬: 모든 캠퍼스 전체 채팅. 들어오면 이 학교 광장 방에 자동으로 접속한다(채팅창에서 끌 수 있다).", "T or 💬 opens chat with every campus. You auto-join this school's plaza room (turn it off in the chat panel)."));
  });
  addEventListener("keydown", e => {
    if (e.code !== "KeyT" || e.repeat || e.target.matches?.("input, textarea, select, [contenteditable=true]") || document.querySelector("dialog[open]")) return;
    e.preventDefault(); toggle(true);
  });
  K.on("netStatus", s => { renderTabs(); if (s && s.state === "online") { send({ t: "hello", name: myName(), room: myRoom() }); } else send({ t: "hello", room: "" }); });
})();
