/* campus-travel.js: 캠퍼스 여권과 다른 캠퍼스로 여행.
   여권은 허브(yj-yu/univ-rpg)의 passport.js가 정한 localStorage "univ.passport.v1"을 쓴다. 모든 게임이 yj-yu.github.io
   한 출처라 이름, 색, 도장, 학교별 XP가 캠퍼스를 넘어 이어진다. 허브 passport.js를 불러 쓰고, 못 불러오면(시험, 오프라인)
   같은 형식의 작은 대체판을 쓴다. 🧭 단추: 허브 games.json의 다른 캠퍼스 목록, 거리, 방문 도장. 멀티 방에 있으면 같은 방 코드로
   넘어가 도착하자마자 다시 들어간다(?room=&autojoin=1). ?from=<학교 id>로 오면 환영 인사와 첫 방문 XP. */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), S = window.SCHOOL, HUB = "https://yj-yu.github.io/univ-rpg/";
  const KEY = "univ.passport.v1", COLORS = ["#c8432b", "#1f6f8b", "#3d7a3a", "#7a4fa3", "#c48a12", "#2b2f3a", "#d0607a", "#0f8a7a"];
  // 허브 passport.js와 같은 형식의 대체판(허브 판이 오면 그것으로 바꾼다)
  const local = (() => {
    const load = () => {
      let p = null; try { p = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) {}
      if (!p || typeof p !== "object") p = {};
      if (!p.id) p.id = Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
      if (typeof p.name !== "string") p.name = "";
      if (!p.color) p.color = COLORS[Math.floor(Math.random() * COLORS.length)];
      if (!p.stamps || typeof p.stamps !== "object") p.stamps = {};
      if (!p.xp || typeof p.xp !== "object") p.xp = {};
      if (!p.since) p.since = Date.now();
      p.total = Object.values(p.xp).reduce((a, b) => a + (+b || 0), 0); p.level = 1 + Math.floor(Math.sqrt(p.total / 50));
      return p;
    };
    const save = p => { const o = Object.assign({}, p); delete o.total; delete o.level; try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} return load(); };
    return {
      get: load,
      set(o) { const p = load(); if (o && typeof o.name === "string") p.name = o.name.replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 12); if (o && /^#[0-9a-f]{6}$/i.test(o.color || "")) p.color = o.color; return save(p); },
      stamp(id) { if (!/^[a-z0-9-]{2,24}$/.test(id || "")) return load(); const p = load(), s = p.stamps[id] || { first: Date.now(), n: 0 }; s.n++; s.last = Date.now(); p.stamps[id] = s; p.at = id; return save(p); },
      xp(id, n) { const p = load(); if (Number.isFinite(n) && (n > (p.xp[id] || 0) || !(id in p.xp))) { p.xp[id] = Math.floor(n); return save(p); } return p; },
      travel(id, url) { const p = load(), from = p.at || "hub"; const u = new URL(url, location.href); u.searchParams.set("from", from); location.href = u.toString(); },
      levelOf: xp => 1 + Math.floor(Math.sqrt((xp || 0) / 50))
    };
  })();
  const PP = () => (window.Passport && window.Passport.xp ? window.Passport : local);
  const query = new URLSearchParams(location.search), from = query.get("from");
  let games = null, me = null, dialog = null;
  const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const km = (a, b) => { const r = Math.PI / 180, x = (b.lon - a.lon) * r * Math.cos((a.lat + b.lat) * r / 2), y = (b.lat - a.lat) * r; return Math.round(Math.hypot(x, y) * 6371); };
  const gname = g => I18N.lang === "en" ? (g.en && g.en.short) || g.id : (g.ko && g.ko.short) || g.id;

  function loadHub() {
    if (navigator.webdriver || !/github\.io$/.test(location.hostname)) return; // 시험과 로컬에서는 대체판
    const s = document.createElement("script"); s.src = HUB + "passport.js"; s.async = true;
    s.onload = () => { PP().stamp && syncXP(true); }; document.head.append(s);
  }
  function fetchGames() {
    if (games) return Promise.resolve(games);
    return fetch(HUB + "games.json", { cache: "no-cache" }).then(r => r.ok ? r.json() : null).then(j => { games = (j && j.games) || []; me = games.find(g => g.id === S.id) || null; return games; }).catch(() => (games = []));
  }
  let lastXP = -1;
  function syncXP(force) { const x = K.rpg ? K.rpg.state.xp : 0; if (force || x !== lastXP) { lastXP = x; PP().xp(S.id, x); } }

  function travelTo(g) {
    const u = new URL(g.url), st = K.net && K.net.status ? K.net.status() : null;
    if (st && st.room && K.net.online) { u.searchParams.set("room", st.room); u.searchParams.set("autojoin", "1"); }
    syncXP(true);
    if (PP() === local) local.travel(g.id, u.toString()); else window.Passport.travel(g.id, u.toString());
  }
  function open() {
    if (!dialog) { dialog = document.createElement("dialog"); dialog.id = "travel"; dialog.className = "album travel"; document.body.append(dialog); }
    const p = PP().get(), stamps = Object.keys(p.stamps || {});
    dialog.replaceChildren();
    const h = document.createElement("h2"); h.textContent = L("🧭 캠퍼스 여행", "🧭 Campus travel"); dialog.append(h);
    const card = document.createElement("div"); card.className = "fact";
    card.innerHTML = `<b style="color:${esc(p.color)}">●</b> ${esc(p.name || L("이름 없는 여행자", "Nameless traveler"))}  Lv.${p.level || 1}  ` + esc(L(`도장 ${stamps.length}곳`, `${stamps.length} stamps`));
    dialog.append(card);
    const nameRow = document.createElement("div"); nameRow.className = "row";
    const inp = document.createElement("input"); inp.maxLength = 12; inp.value = p.name || ""; inp.placeholder = L("여권 이름 (12자)", "Passport name (12 chars)"); inp.style.flex = "1";
    const save = document.createElement("button"); save.type = "button"; save.className = "ghost"; save.textContent = L("이름 저장", "Save name");
    save.onclick = () => { PP().set({ name: inp.value }); const n = $name(); if (n && !n.disabled) n.value = PP().get().name; open(); };
    nameRow.append(inp, save); dialog.append(nameRow);
    const list = document.createElement("div"); list.style.cssText = "display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:6px;max-height:48vh;overflow:auto;margin-top:8px";
    list.textContent = L("캠퍼스 목록을 불러오는 중...", "Loading campuses...");
    dialog.append(list);
    const row = document.createElement("div"); row.className = "row";
    const hub = document.createElement("a"); hub.href = HUB; hub.textContent = L("허브에서 지도로 보기", "Open the hub map"); hub.className = "ghost";
    const close = document.createElement("button"); close.type = "button"; close.className = "ghost"; close.textContent = L("닫기", "Close"); close.onclick = () => dialog.close();
    row.append(hub, close); dialog.append(row);
    if (!dialog.open) dialog.showModal();
    fetchGames().then(gs => {
      list.replaceChildren();
      const others = gs.filter(g => g.id !== S.id && g.url);
      if (!others.length) { list.textContent = L("목록을 못 불러왔어요. 허브에서 골라 주세요.", "Couldn't load the list. Pick one on the hub."); return; }
      // 허브와 같이 가나다 순(학교 사이 순위처럼 보이는 정렬은 쓰지 않는다). 거리는 참고로만 적는다
      const key = g => (g.ko && (g.ko.sort || g.ko.name)) || g.id;
      others.sort((a, b) => key(a).localeCompare(key(b), "ko"));
      for (const g of others) {
        const b = document.createElement("button"); b.type = "button"; b.className = "ghost"; b.style.cssText = "text-align:left;border-left:4px solid " + (/^#[0-9a-f]{6}$/i.test(g.color || "") ? g.color : "#888");
        b.textContent = (p.stamps && p.stamps[g.id] ? "✓ " : "") + gname(g) + (me && g.lat ? `  ${km(me, g)}km` : "");
        b.title = I18N.lang === "en" ? (g.en && g.en.blurb) || "" : (g.ko && g.ko.blurb) || "";
        b.onclick = () => travelTo(g); list.append(b);
      }
    });
  }
  const $name = () => document.getElementById("mp-name");
  // 고향 학교: 여권에 가장 먼저 찍힌 학교 도장(허브 제외). 학교 이름은 games.json에서 찾고, 아직 없으면 id 그대로
  const home = () => { const st = (PP().get() || {}).stamps || {}; let best = "", t = Infinity; for (const [id, s] of Object.entries(st)) if (id !== "hub" && s && (s.first || 0) < t) { t = s.first || 0; best = id; } return best || S.id; };
  const schoolName = id => { const g = (games || []).find(x => x.id === id); return g ? gname(g) : id; };
  if (/github\.io$/.test(location.hostname)) setTimeout(fetchGames, 4000); /* 손님 학교 이름용, 첫 화면 뒤에 받는다(배포된 곳에서만) */
  K.travel = { open, home, schoolName, sync: () => syncXP(true), passport: () => PP().get(), travelTo, get local() { return PP() === local; } };

  K.onBuilt(() => {
    loadHub();
    const p = PP().stamp(S.id);
    syncXP(true);
    K.addButton ? K.addButton("travel", "🧭", L("캠퍼스 여행", "Travel"), open) : null;
    // 멀티 이름: 비어 있으면 여권 이름, 여권이 비어 있으면 멀티 이름을 여권에
    const n = $name();
    if (n) {
      if (!n.value && p.name) n.value = p.name;
      else if (n.value && !p.name) PP().set({ name: n.value });
      n.addEventListener("change", () => { if (n.value.trim()) PP().set({ name: n.value }); });
    }
    if (from && from !== S.id) {
      const seenKey = S.id + ".travel.from";
      let seen = {}; try { seen = JSON.parse(localStorage.getItem(seenKey) || "{}"); } catch (e) {}
      fetchGames().then(gs => {
        const g = gs.find(x => x.id === from), name = g ? gname(g) : from === "hub" ? L("허브", "the hub") : from;
        K.toast(L(`🧭 ${name}에서 오셨군요! ${S.short[0]}에 온 걸 환영해요.`, `🧭 Welcome to ${S.short[1]}, traveler from ${name}!`), true);
        if (!seen[from] && from !== "hub") { seen[from] = Date.now(); try { localStorage.setItem(seenKey, JSON.stringify(seen)); } catch (e) {} K.rpg.addXP(30, L("캠퍼스 여행", "Campus travel")); }
      });
    }
    if (query.get("autojoin") === "1" && query.get("room") && K.net) {
      setTimeout(() => { try { K.net.join({ room: query.get("room"), name: (n && n.value) || PP().get().name || "", endpoint: window.UNIV_SERVER || "" }); } catch (e) {} }, 1500);
    }
  });
  let t = 0;
  K.onFrame((dt, end) => { if (end && (t += dt) > 5) { t = 0; syncXP(false); } });
  K.on("levelup", () => syncXP(true));
  addEventListener("pagehide", () => syncXP(true));
})();
