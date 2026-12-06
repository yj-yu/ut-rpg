/* campus-play.js: 멀티플레이를 누르면 바로 들어가게.
   1) 시작 고르기: 지도가 다 그려지면 "👥 함께하기 / 🚶 혼자 하기"를 고른다(관악 RPG와 같은 흐름). 세션마다 한 번, 고른 것은 기억해
      다음에는 그쪽 단추가 먼저 눌려 있다(Enter). 함께하기는 이 학교 광장 방(plaza)에 바로 들어간다. 서버 주소, 방 코드는 묻지 않는다.
      주소에 ?room= 이나 ?autojoin, ?server=off 가 있거나 자동 시험(webdriver)이면 묻지 않는다(시험에서 보려면 ?play=ask).
   2) 지금 이 캠퍼스 접속자 수를 월드 서버 GET /presence에서 한 번 읽어 함께하기 단추에 보인다.
   저장: localStorage "univ.online"(auto/off, campus-chat.js 자동 접속과 같은 값), sessionStorage "univ.play.asked". */
window.KRPG.onBuilt(K => {
  "use strict";
  const L = (a, b) => I18N.L(a, b), S = window.SCHOOL || { id: "kaist", short: ["KAIST", "KAIST"] }, $ = id => document.getElementById(id);
  const PREF = "univ.online", query = new URLSearchParams(location.search);
  const ROOMS = { plaza: ["광장", "Plaza"], campus: ["캠퍼스", "Campus"] };
  const roomLabel = key => (ROOMS[key] ? L(...ROOMS[key]) : key || "");
  const pref = () => { try { return localStorage.getItem(PREF) || ""; } catch (e) { return ""; } };
  const setPref = v => { try { localStorage.setItem(PREF, v); } catch (e) {} };
  const myName = () => (($("mp-name") && $("mp-name").value.trim()) || (K.travel && K.travel.passport().name) || "");
  const SERVER = () => query.get("server") || window.UNIV_SERVER || window.KAIST_SERVER || ""; // KAIST 판은 KAIST_SERVER
  const serverOff = () => SERVER() === "off" || !SERVER();
  const api = K.play = { asking: false, roomLabel, joinPlaza, newRoom, choose };

  function joinPlaza(room) {
    if (!K.net || serverOff()) { K.toast(L("지금은 멀티 서버에 붙을 수 없어요", "The multiplayer server isn't available right now")); return false; }
    const st = K.net.status(), want = room || "plaza";
    if ((st.state === "online" || st.state === "connecting") && st.room === want) return true;
    if (st.state !== "offline" && st.state !== "error") K.net.leave();
    K.net.join({ room: want, name: myName(), endpoint: SERVER() });
    return true;
  }
  // 친구끼리 방: 읽기 쉬운 짧은 코드(헷갈리는 0, o, 1, l 빼고)
  function newRoom() {
    const abc = "abcdefghjkmnpqrstuvwxyz23456789"; let s = "";
    for (let i = 0; i < 5; i++) s += abc[Math.floor(Math.random() * abc.length)];
    return "f-" + s;
  }
  function choose(mode) {
    api.asking = false; setPref(mode === "multi" ? "auto" : "off");
    try { sessionStorage.setItem("univ.play.asked", "1"); } catch (e) {}
    const el = $("campus-play"); if (el) el.remove();
    try { window.KaistLoading?.release?.(); } catch (e) {} // 로딩 화면 안에서 골랐으면 받기가 끝나는 대로 들어간다
    if (mode === "multi" && joinPlaza()) K.toast(K.chat && K.social ? L("광장 방에 들어가는 중이에요. T로 채팅, V로 인사해 보세요", "Joining the plaza room. Press T to chat, V to wave") : L("광장 방에 들어가는 중이에요", "Joining the plaza room"));
    else if (mode !== "multi") K.toast(L("혼자 둘러봐요. 🌐 함께 단추로 언제든 들어갈 수 있어요", "Exploring solo. Tap 🌐 Online to join others any time"));
    K.emit("playMode", mode);
  }

  let asked = false; try { asked = sessionStorage.getItem("univ.play.asked") === "1"; } catch (e) {}
  if ((asked || navigator.webdriver) && query.get("play") !== "ask" || query.has("room") || query.get("autojoin") || serverOff() || query.get("play") === "off") return;

  api.asking = true;
  const last = pref() === "off" ? "solo" : "multi";
  const box = document.createElement("div"); box.id = "campus-play"; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true");
  const card = document.createElement("div"); card.className = "cp-card";
  const h = document.createElement("h2"); h.textContent = L(`${S.short[0]} RPG`, `${S.short[1]} RPG`);
  const sub = document.createElement("p"); sub.className = "cp-sub"; sub.textContent = L("어떻게 둘러볼까요?", "How do you want to play?");
  const nameRow = document.createElement("label"); nameRow.className = "cp-name";
  const nameIn = document.createElement("input"); nameIn.maxLength = 12; nameIn.autocomplete = "off"; nameIn.placeholder = L("이름 (비워도 돼요)", "Name (optional)");
  nameIn.value = myName(); nameRow.append(document.createTextNode(L("이름", "Name")), nameIn);
  nameIn.addEventListener("keydown", e => { e.stopPropagation(); if (e.key === "Enter") { e.preventDefault(); pick(last); } });
  const btn = (mode, icon, title, note) => {
    const b = document.createElement("button"); b.type = "button"; b.className = "cp-btn" + (mode === last ? " on" : ""); b.dataset.mode = mode;
    const i = document.createElement("span"); i.className = "cp-i"; i.textContent = icon;
    const t = document.createElement("b"); t.textContent = title;
    const n = document.createElement("small"); n.textContent = note;
    b.append(i, t, n); b.onclick = () => pick(mode); return b;
  };
  const multi = btn("multi", "👥", L("함께하기", "Play together"), L("이 캠퍼스 광장 방에 바로 들어가요", "Jump straight into this campus plaza"));
  const solo = btn("solo", "🚶", L("혼자 하기", "Play solo"), L("나중에 🌐 함께 단추로 언제든 들어갈 수 있어요", "Join others any time with the 🌐 Online button"));
  const grid = document.createElement("div"); grid.className = "cp-grid"; grid.append(multi, solo);
  const foot = document.createElement("p"); foot.className = "cp-foot";
  foot.textContent = K.chat ? L("같은 방 사람끼리 보이고, 💬 채팅은 모든 캠퍼스가 함께 써요. 진행은 이 기기에 저장돼요.", "People in the same room see each other, and 💬 chat is shared by every campus. Progress is saved on this device.")
    : L("같은 방 사람끼리 서로 보이고 차도 같이 타요. 진행은 이 기기에 저장돼요.", "People in the same room see each other and can share cars. Progress is saved on this device.");
  card.append(h, sub, grid, nameRow, foot); box.append(card);
  // 불러오기 화면(#loading)이 걷힌 뒤에 띄운다
  const loadingGone = () => { const l = $("loading"); return !l || l.hidden || getComputedStyle(l).display === "none" || !document.body.contains(l); };
  // 처음 온 사람에게 뜨는 조작법 카드(#card dl.controls)나 다른 모달 창(예: KAIST 편지)이 열려 있으면 닫을 때까지 기다린다(창이 겹치지 않게)
  const helpOpen = () => { const c = $("card"); return (!!c && !c.hidden && !!c.querySelector("dl.controls")) || [...document.querySelectorAll("dialog[open]")].some(d => { try { return d.matches(":modal"); } catch (e) { return true; } }); };
  // 2026-12-06: 로딩 화면이 아직 있으면 그 안에 넣어 기다리는 동안 고르게 한다(들어간 뒤 창이 또 뜨지 않게). 못 넣으면 예전처럼 걷힌 뒤 띄운다.
  let waited = 0, inLoad = false; const show = () => {
    if (!api.asking) return;
    if (!inLoad && !loadingGone() && window.KaistLoading?.ask) {
      try { inLoad = window.KaistLoading.ask(box); } catch (e) { inLoad = false; }
      if (inLoad) { setTimeout(() => (last === "multi" ? multi : solo).focus({ preventScroll: true }), 50); return; }
    }
    if (inLoad) return;
    if (!loadingGone() && (waited += 200) < 30000) { setTimeout(show, 200); return; }
    if (helpOpen()) { setTimeout(show, 300); return; }
    document.body.append(box); setTimeout(() => (last === "multi" ? multi : solo).focus(), 50);
  };
  show();
  // 로딩 화면이 고르기 전에 닫혔으면(바로 시작, 실패) 같은 창을 화면 위로 옮긴다
  K.on("entered", () => { if (api.asking && inLoad && !document.body.contains(box)) { inLoad = false; show(); } });
  box.addEventListener("keydown", e => {
    if (e.target === nameIn) return;
    e.stopPropagation();
    if (e.key === "Escape") { e.preventDefault(); pick("solo"); }
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); (document.activeElement === multi ? solo : multi).focus(); }
  });
  function pick(mode) {
    const n = nameIn.value.replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 12);
    if (n) { if ($("mp-name")) $("mp-name").value = n; try { localStorage.setItem(S.id + ".net.name", n); } catch (e) {} if (K.travel && window.Passport && window.Passport.set) try { window.Passport.set({ name: n }); } catch (e) {} }
    choose(mode === "multi" ? "multi" : "solo");
  }
  // 지금 이 캠퍼스에 몇 명 있는지(한 번만 읽는다)
  try {
    const u = new URL(SERVER(), location.href);
    u.protocol = u.protocol === "ws:" ? "http:" : "https:"; u.pathname = "/presence"; u.search = "";
    fetch(u.href, { cache: "no-store" }).then(r => r.ok ? r.json() : null).then(j => {
      if (!j || !document.body.contains(multi)) return;
      const here = (j.schools && j.schools[S.id]) || 0, all = j.n || 0;
      multi.querySelector("small").textContent = here ? L(`지금 이 캠퍼스에 ${here}명, 모든 캠퍼스에 ${all}명`, `${here} here now, ${all} across all campuses`)
        : all ? L(`모든 캠퍼스에 ${all}명이 놀고 있어요. 첫 손님이 되어 보세요`, `${all} playing across campuses. Be the first one here`) : L("이 캠퍼스 광장 방에 바로 들어가요", "Jump straight into this campus plaza");
    }).catch(() => {});
  } catch (e) {}
});
