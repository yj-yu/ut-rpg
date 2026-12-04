/* campus-dock.js: 모든 학교가 같이 쓰는 아래 행동 줄(서울대 관악 RPG 화면 기준).
   줄에는 큰 갈래만 둔다: 메뉴, 지도, 퀘스트 + 갈래 단추(놀거리, 함께, 내 생활, 설정). 갈래를 누르면 그 갈래 기능이 판으로 뜬다.
   K.addButton으로 붙는 기능 단추는 줄에 붙었다가 여기서 자기 갈래 판으로 옮겨진다(단추 그대로라 배지, 숨김, 이름 바뀜이 그대로 산다).
   학교마다 다르게 하는 곳은 school.js의 SCHOOL.ui(선택):
     cats: {기능id: "play"|"together"|"me"|"settings"}  갈래 바꾸기
     pin: ["fishing"]   그 학교의 대표 기능을 줄에 바로 꺼내 두기(최대 2개)
     accent: "school"   강조색을 서울대 호박색 대신 학교 색(SCHOOL.colors.accent)으로
   학교 색(SCHOOL.colors)과 상징물(SCHOOL.mascot.emoji)은 상태판 머리와 갈래 판 테두리에 쓴다.
   다른 모듈은 K.dock.assign(id, cat), K.dock.section(cat, 제목, fill), K.dock.open(cat)을 쓸 수 있다. */
(function () {
  "use strict";
  // KRPG, I18N이 없는 따로 엔진(POSTECH 등)에서도 돌도록 자리만 채운다(전역은 건드리지 않음)
  const I = window.I18N || { L: a => a, lang: "ko" };
  const K = window.KRPG || { onBuilt: f => (document.readyState === "loading" ? addEventListener("DOMContentLoaded", f) : f()) };
  const L = (a, b) => I.L(a, b), $ = id => document.getElementById(id);
  const S = window.SCHOOL || {}, UI = S.ui || {};
  const CATS = [
    ["play", "🎮", L("놀거리", "Play")],
    ["together", "👥", L("함께", "Together")],
    ["me", "🎒", L("내 생활", "My life")],
    ["settings", "⚙️", L("설정", "Settings")]
  ];
  // 줄에 남기는 단추(갈래 판으로 옮기지 않음)
  const KEEP = new Set(["hx-menu", "hx-map", "hx-quest", "hx-more", "hx-mbmore"]);
  // 기능 id → 갈래. 여기 없는 새 기능은 놀거리로 간다.
  const MAP = {
    funmenu: "play", race: "play", fishing: "play", kite: "play", fireworks: "play", snowball: "play", riddle: "play",
    photohunt: "play", bingo: "play", nupzuki: "play", arcade: "play", goose: "play",
    online: "together", chat: "together", social: "together", notes: "together", gallery: "together",
    role: "me", style: "me", achieve: "me", photo: "me", travel: "me", daily: "me",
    audio: "settings", season: "settings"
  };
  Object.assign(MAP, UI.cats || {});
  // 학교마다 줄에 바로 꺼내 두는 대표 놀이(그 학교다운 것). school.js의 SCHOOL.ui.pin이 있으면 그쪽이 먼저다.
  const SIGNATURE = {
    kyungpook: ["tales"], pnu: ["cheer"], chonnam: ["tales"], jbnu: ["cook"], chungnam: ["tales"], kangwon: ["fishing"],
    gnu: ["fireworks"], cbnu: ["garden"], jejunu: ["kite"], uos: ["skyline"], seoultech: ["wires"], pknu: ["fishing"],
    inu: ["skyline"], kmou: ["fishing", "yacht"], kongju: ["quiz"], changwon: ["tales"], kumoh: ["climb"], hanbat: ["robovac"],
    gknu: ["tales"], kunsan: ["fishing"], mokpo: ["fishing"], sunchon: ["garden"], ut: ["arcade"], hknu: ["garden"],
    mmu: ["fishing", "yacht"], knue: ["quiz"], knsu: ["race", "hoops"], gist: ["wires"], dgist: ["robovac"], unist: ["wires"]
  };
  // 줄에 꺼낸 놀이의 짧은 이름(줄 칸이 좁아서)
  const SHORT = {
    tales: ["이야기", "Stories"], yacht: ["요트", "Yacht"], cheer: ["응원", "Cheer"], cook: ["배식 알바", "Cafeteria"], fireworks: ["불꽃놀이", "Fireworks"],
    garden: ["텃밭", "Garden"], kite: ["연날리기", "Kite"], skyline: ["스카이라인", "Skyline"], wires: ["전선 잇기", "Wires"], quiz: ["OX 퀴즈", "OX quiz"],
    climb: ["계단", "Stairs"], robovac: ["로봇청소기", "Robovac"], arcade: ["셔틀 잡기", "Shuttle"], race: ["달리기", "Race"], hoops: ["농구", "Hoops"], fishing: ["낚시", "Fishing"]
  };
  const PIN = (UI.pin || SIGNATURE[S.id] || []).slice(0, 2).map(id => "hx-" + id);
  const sections = { play: [], together: [], me: [], settings: [] };

  /* 학교 색 입히기 */
  (function theme() {
    const c = S.colors || {}, r = document.documentElement.style;
    if (c.main) r.setProperty("--sc-main", c.main);
    if (c.accent) r.setProperty("--sc-accent", c.accent);
    if (UI.accent === "school" && c.accent) r.setProperty("--amber", c.accent);
    document.body?.classList.add("dk-themed");
  })();

  let bar = null, panel = null, grids = {}, cur = null, catBtn = {};
  const catOf = b => { const id = (b.id || "").replace(/^hx-/, ""); return MAP[id] || "play"; };
  function mk(id, icon, label, fn) {
    const b = document.createElement("button"); b.type = "button"; b.id = id;
    const i = document.createElement("span"); i.className = "i"; i.setAttribute("aria-hidden", "true"); i.textContent = icon;
    const t = document.createElement("span"); t.textContent = label; b.append(i, t);
    if (fn) b.addEventListener("click", fn); return b;
  }
  function close() {
    if (!panel || panel.hidden) return;
    panel.hidden = true; cur = null;
    for (const k in catBtn) { catBtn[k].classList.remove("on"); catBtn[k].setAttribute("aria-expanded", "false"); }
  }
  function open(cat) {
    if (!panel) return;
    if (cur === cat) return close();
    cur = cat; K.player?.clearInput?.();
    for (const k in catBtn) { const on = k === cat; catBtn[k].classList.toggle("on", on); catBtn[k].setAttribute("aria-expanded", String(on)); }
    const [, icon, label] = CATS.find(c => c[0] === cat);
    panel.querySelector(".dk-ti").textContent = icon + " " + label;
    mascotLine();
    for (const k in grids) grids[k].hidden = k !== cat;
    // 갈래에 딸린 덧붙임 칸(휴대폰 설정 같은 것)은 열 때마다 새로 채운다
    const extra = panel.querySelector(".dk-extra"); extra.replaceChildren();
    for (const [title, fill] of sections[cat]) {
      const h = document.createElement("div"); h.className = "dk-sub"; h.textContent = title;
      const g = document.createElement("div"); g.className = "dk-grid";
      try { fill(g, mk); } catch (e) { console.warn("dock section", e); }
      if (g.childElementCount) extra.append(h, g);
    }
    const empty = !grids[cat].querySelector("button:not([hidden])") && !extra.childElementCount;
    panel.querySelector(".dk-empty").hidden = !empty;
    panel.hidden = false;
    // 데스크톱은 갈래 단추 위에 띄우고, 휴대폰은 아래 판(CSS)
    const r = catBtn[cat].getBoundingClientRect(), w = panel.offsetWidth;
    panel.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + "px";
    panel.style.setProperty("--tail", Math.max(14, Math.min(w - 14, r.left + r.width / 2 - parseFloat(panel.style.left))) + "px");
  }
  function mascotLine() {
    const foot = panel.querySelector(".dk-foot"), M = S.mascot, lines = (M && M.lines) || [];
    if (!M || !M.emoji || !lines.length) { foot.hidden = true; return; }
    const ln = lines[Math.floor(Math.random() * lines.length)], nm = (M.name || [])[I.lang === "en" ? 1 : 0] || "";
    foot.replaceChildren();
    const e = document.createElement("span"); e.className = "dk-fe"; e.textContent = M.emoji;
    const t = document.createElement("span"); t.textContent = (nm ? nm + ": " : "") + (Array.isArray(ln) ? ln[I.lang === "en" ? 1 : 0] || ln[0] : ln);
    foot.append(e, t); foot.hidden = false;
  }
  function badges() {
    for (const [k] of CATS) {
      const g = grids[k]; if (!g) continue;
      const dot = !!g.querySelector("button:not([hidden]).dot, button:not([hidden]) .dot, button:not([hidden]) .hx-bdg");
      catBtn[k].classList.toggle("dot", dot);
    }
  }
  // 대표 기능이 단추가 아니라 놀거리 창 항목(K.fun)이면 줄에 단추를 만들어 준다
  function pinFun() {
    let left = false;
    for (const hid of PIN) {
      if ($(hid)) continue;
      const it = K.fun?.items.find(x => "hx-" + x.id === hid);
      if (!it) { left = true; continue; }
      const sh = SHORT[it.id], b = mk(hid, it.icon, sh ? L(sh[0], sh[1]) : L(it.t[0], it.t[1]).replace(/\s*\(.*\)$/, "").split(" ").pop(), () => it.fn()); b.title = L(it.t[0], it.t[1]);
      bar.insertBefore(b, catBtn.play || null);
    }
    return left;
  }
  function tidy() {
    if (!bar) return;
    for (const b of [...bar.children]) {
      if (b.tagName !== "BUTTON" || KEEP.has(b.id) || b.classList.contains("dk-cat")) continue;
      if (PIN.includes(b.id)) { b.classList.add("dk-pin"); continue; }
      grids[catOf(b)].append(b);
    }
    // 순서: 메뉴, 지도, 퀘스트, 학교 대표 기능, 갈래 단추, (숨은 설정)
    const order = ["hx-menu", "hx-map", "hx-quest", ...PIN, ...CATS.map(c => "hx-cat-" + c[0])];
    const want = order.map(id => $(id)).filter(el => el && el.parentNode === bar);
    const more = $("hx-more"); if (more && more.parentNode === bar) want.push(more);
    const now = [...bar.children].filter(el => want.includes(el));
    // 순서가 다를 때만 다시 꽂는다(관찰자가 다시 부르니 같으면 건드리지 않음)
    if (now.some((el, i) => el !== want[i])) for (const el of want) bar.append(el);
    const mb = $("hx-mbmore"); if (mb) mb.hidden = true;
    badges();
  }
  function setup() {
    bar = $("hx-bar"); if (!bar) return false;
    if (panel) return true;
    document.body.classList.add("dk-on");
    for (const [k, icon, label] of CATS) {
      const b = mk("hx-cat-" + k, icon, label, e => { e.stopPropagation(); open(k); });
      b.classList.add("dk-cat"); b.setAttribute("aria-haspopup", "true"); b.setAttribute("aria-expanded", "false");
      catBtn[k] = b; bar.insertBefore(b, $("hx-more"));
    }
    panel = document.createElement("div"); panel.id = "dk-panel"; panel.hidden = true; panel.setAttribute("role", "menu");
    const head = document.createElement("div"); head.className = "dk-head";
    const ti = document.createElement("strong"); ti.className = "dk-ti";
    const x = document.createElement("button"); x.type = "button"; x.className = "dk-x"; x.textContent = "✕"; x.setAttribute("aria-label", L("닫기", "Close")); x.onclick = close;
    head.append(ti, x); panel.append(head);
    for (const [k] of CATS) { const g = document.createElement("div"); g.className = "dk-grid"; g.dataset.cat = k; g.hidden = true; grids[k] = g; panel.append(g); }
    const empty = document.createElement("p"); empty.className = "dk-empty"; empty.textContent = L("아직 여기 기능이 없어요", "Nothing here yet"); panel.append(empty);
    const extra = document.createElement("div"); extra.className = "dk-extra"; panel.append(extra);
    // 판 아래 학교 상징물 한마디(학교마다 다른 말, 열 때마다 바뀜)
    const foot = document.createElement("div"); foot.className = "dk-foot"; foot.hidden = true; panel.append(foot);
    // 학교 이름 표: 판 머리 오른쪽
    if (S.short) { const tag = document.createElement("span"); tag.className = "dk-school"; tag.textContent = (I.lang === "en" ? S.short[1] : S.short[0]) || ""; head.insertBefore(tag, x); }
    // 내 생활 갈래 맨 앞: 우리 학교(이야기 길, 상징물)
    sections.me.unshift([L("우리 학교", "Our campus"), (g, mk) => {
      if (K.tales?.open) g.append(mk("dk-tales", "📜", L("우리 학교 이야기", "Campus stories"), () => K.tales.open()));
      const M = S.mascot;
      if (M && M.emoji) {
        const nm = (M.name || [])[I.lang === "en" ? 1 : 0] || L("상징물", "Mascot"), met = K.mascots?.met?.(), tot = K.mascots?.total;
        g.append(mk("dk-mascot", M.emoji, nm + (tot ? " " + (met || 0) + "/" + tot : ""), () => K.toast?.(M.emoji + " " + ((M.about || [])[I.lang === "en" ? 1 : 0] || nm), true)));
      }
      if (K.travel?.open) g.append(mk("dk-passport", "🛂", L("다른 학교로 여행", "Visit other campuses"), () => K.travel.open()));
    }]);
    // 설정 갈래 기본 칸: 설정 창, 조작법, 언어
    sections.settings.unshift([L("게임", "Game"), (g, mk) => {
      if ($("hx-more")) g.append(mk("dk-settings", "🛠️", L("설정 창", "Settings"), () => $("hx-more").click()));
      if ($("b-help")) g.append(mk("dk-help", "❓", L("조작법", "Controls"), () => $("b-help").click()));
      if ($("b-lang")) g.append(mk("dk-lang", "🌏", I.lang === "en" ? "한국어" : "English", () => $("b-lang").click()));
    }]);
    // 놀거리 갈래: 놀거리 창(campus-funmenu.js)의 탭을 바로 여는 칸, 오늘 할 거리, 즐겨찾기
    if (K.fun) sections.play.unshift([L("놀거리 모음", "All games"), (g, mk) => {
      const F = K.fun, n = F.items.filter(it => !(it.ok && !it.ok())).length;
      g.append(mk("dk-fun-all", "🎮", L("전체", "All") + (n ? " " + n : ""), () => F.open("all")));
      for (const [t, ic, ko, en] of [["daily", "📅", "오늘", "Today"], ["mini", "🕹️", "미니게임", "Mini games"], ["puzzle", "🧩", "퍼즐", "Puzzles"], ["out", "🌳", "밖에서", "Outdoors"], ["grow", "🌱", "키우기", "Collect"]]) g.append(mk("dk-fun-" + t, ic, L(ko, en), () => F.open(t)));
      if (F.fav.length) g.append(mk("dk-fun-fav", "⭐", L("즐겨찾기", "Favorites"), () => F.open("fav")));
    }], [L("오늘 할 거리", "To do today"), (g, mk) => {
      const bd = it => { try { return it.badge ? it.badge() || "" : ""; } catch (e) { return ""; } };
      const todo = K.fun.items.filter(it => !(it.ok && !it.ok())).map(it => [it, bd(it)]).filter(([, b]) => b && !/끝|완료|✓|✔|done|Done|Finished|Complete/.test(b));
      const favs = K.fun.items.filter(it => K.fun.fav.includes(it.id) && !todo.some(([x]) => x === it));
      for (const [it, b] of [...todo.slice(0, 8), ...favs.slice(0, Math.max(0, 8 - todo.length)).map(it => [it, ""])]) {
        const t = mk("dk-fun-it-" + it.id, it.icon, L(it.t[0], it.t[1]), () => it.fn());
        if (b) { const e = document.createElement("span"); e.className = "hx-bdg"; e.textContent = String(b).slice(0, 6); t.append(e); }
        g.append(t);
      }
    }]);
    panel.addEventListener("click", e => { if (e.target.closest(".dk-grid button")) setTimeout(close, 0); });
    (bar.closest("#hud") || document.body).append(panel);
    document.addEventListener("pointerdown", e => { if (!panel.hidden && !panel.contains(e.target) && !e.target.closest(".dk-cat")) close(); }, true);
    addEventListener("keydown", e => { if (e.key === "Escape" && !panel.hidden) { close(); e.stopPropagation(); } }, true);
    addEventListener("resize", close);
    new MutationObserver(tidy).observe(bar, { childList: true });
    const mo = new MutationObserver(badges);
    for (const k in grids) mo.observe(grids[k], { subtree: true, childList: true, attributes: true, attributeFilter: ["class", "hidden"] });
    // 상태판 머리: 학교 상징물
    const head2 = document.querySelector("#stat .gk-status-head");
    if (head2 && S.mascot?.emoji && !head2.querySelector(".dk-masc")) { const m = document.createElement("span"); m.className = "dk-masc"; m.textContent = S.mascot.emoji; m.title = (S.mascot.name || [])[I.lang === "en" ? 1 : 0] || ""; head2.prepend(m); }
    tidy();
    if (PIN.length) { let n = 0; const t = setInterval(() => { if (!pinFun() || ++n > 30) clearInterval(t); }, 1000); pinFun(); }
    return true;
  }
  K.dock = {
    open: cat => { setup(); open(cat); }, close,
    assign: (id, cat) => { MAP[id] = cat; const b = $("hx-" + id); if (b && grids[cat] && b.parentNode !== bar) { grids[cat].append(b); badges(); } },
    section: (cat, title, fill) => { (sections[cat] || sections.play).push([title, fill]); },
    button: cat => catBtn[cat] || null,
    // 판 안 기능 단추를 보이게(그 갈래 판을 연다). 시험과 안내 말풍선이 쓴다
    reveal: id => { setup(); const g = $(id)?.closest(".dk-grid"); if (g && cur !== g.dataset.cat) open(g.dataset.cat); return !!g; }
  };
  const wait = () => { if (!setup()) setTimeout(wait, 400); };
  window.CampusDock = K.dock;
  K.onBuilt(() => setTimeout(wait, 0));
})();
