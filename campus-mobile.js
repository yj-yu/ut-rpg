/* campus-mobile.js: 휴대폰과 태블릿에서 편하게.
   - body.mb-touch(손가락 기기), body.mb-land(가로로 눕힌 낮은 화면), body.mb-port(세로)
   - 아래 행동 줄(#hx-bar)은 자주 쓰는 단추 넷과 ⋯ 만 남기고, 나머지는 ⋯ 를 누르면 뜨는 판(#mb-sheet)으로 옮긴다.
     단추를 옮기기만 하므로 id, 배지, 클릭 동작은 그대로다. 뒤늦게 붙는 단추도 MutationObserver로 따라 옮긴다.
     원래 #hx-more(설정)는 줄에 숨겨 두고(다른 모듈이 insertBefore 기준으로 쓴다) 판에 '설정' 단추를 따로 단다.
   - 판에는 전체 화면(지원하는 브라우저), 앱으로 설치(beforeinstallprompt), iPhone 홈 화면 추가 안내를 더한다.
   - 서비스 워커(sw.js)를 등록한다: 홈 화면 앱, 다시 올 때 빠른 로딩, 끊겨도 혼자 놀기. ?sw=off 면 등록을 지운다. 자동 테스트에서는 등록하지 않는다.
   - 자리 배치는 campus-mobile.css. 데스크톱(마우스)에서는 아무것도 바꾸지 않는다. */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), $ = id => document.getElementById(id);
  const QS = new URLSearchParams(location.search);

  /* 서비스 워커 */
  if ("serviceWorker" in navigator && isSecureContext) {
    if (QS.get("sw") === "off") navigator.serviceWorker.getRegistrations().then(rs => rs.forEach(r => r.unregister())).catch(() => {});
    else if (!navigator.webdriver) addEventListener("load", () => setTimeout(() => navigator.serviceWorker.register("sw.js").catch(e => console.warn("sw", e)), 4000));
  }

  const coarse = matchMedia("(pointer:coarse)");
  const touch = () => coarse.matches || (K.mobile && navigator.maxTouchPoints > 0);
  const body = document.body;
  const typing = () => { const a = document.activeElement; return !!a && a.matches?.("input:not([type=checkbox]):not([type=range]), textarea, [contenteditable=true]"); };
  function classes() {
    // 글자판이 뜨면 안드로이드는 창 높이가 줄어든다. 입력 중에는 세로, 가로 배치를 바꾸지 않는다
    if (typing() && body.classList.contains("mb-touch")) return;
    const t = touch(), land = t && innerWidth > innerHeight && innerHeight <= 520;
    body.classList.toggle("mb-touch", t);
    body.classList.toggle("mb-land", land);
    body.classList.toggle("mb-port", t && !land && innerHeight > innerWidth);
  }
  classes();
  addEventListener("resize", classes);
  // 창(dialog)을 열면 브라우저가 첫 입력칸에 초점을 줘 휴대폰 글자판이 바로 뜬다(큰 지도 검색칸). 손가락 기기에서는 그 자동 초점만 거둔다.
  // 창을 연 코드가 바로 다음에 직접 focus()하는 칸(사진 설명 등)은 그대로 뜬다
  const D = window.HTMLDialogElement && HTMLDialogElement.prototype;
  if (D && D.showModal && !D.showModal.mbWrapped) {
    const orig = D.showModal;
    D.showModal = function () { const r = orig.apply(this, arguments); if (touch() && typing() && this.contains(document.activeElement)) document.activeElement.blur(); return r; };
    D.showModal.mbWrapped = true;
  }
  // 글자판 높이를 --mb-kb로: 채팅 창 같은 아래 판을 글자판 위로 올린다
  const vv = window.visualViewport;
  if (vv) {
    const kb = () => { const h = typing() ? Math.max(0, Math.round(innerHeight - vv.height - vv.offsetTop)) : 0; document.documentElement.style.setProperty("--mb-kb", h + "px"); };
    vv.addEventListener("resize", kb); vv.addEventListener("scroll", kb);
    addEventListener("focusout", () => setTimeout(() => { kb(); classes(); }, 300));
  }
  addEventListener("orientationchange", () => setTimeout(classes, 200));
  coarse.addEventListener?.("change", classes);

  /* 앱 설치 */
  let installEvt = null;
  addEventListener("beforeinstallprompt", e => { e.preventDefault(); installEvt = e; refreshExtras(); });
  addEventListener("appinstalled", () => { installEvt = null; refreshExtras(); K.toast?.(L("홈 화면에 설치했어요", "Installed to your home screen")); });
  const standalone = () => matchMedia("(display-mode: standalone), (display-mode: fullscreen)").matches || navigator.standalone === true;
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const canFull = () => !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen) && !standalone();
  function toggleFull() {
    const d = document, el = d.documentElement;
    if (d.fullscreenElement || d.webkitFullscreenElement) (d.exitFullscreen || d.webkitExitFullscreen).call(d);
    else { const p = (el.requestFullscreen || el.webkitRequestFullscreen).call(el, { navigationUI: "hide" }); p?.catch?.(() => {}); }
  }

  /* 배터리 아끼기: 화면을 초당 30번만 그려 휴대폰이 덜 뜨겁고 오래 간다(설정은 기기마다 univ.eco) */
  function setEco(on, quiet) {
    K.maxFps = on ? 30 : 0;
    try { localStorage.setItem("univ.eco", on ? "1" : "0"); } catch (e) {}
    if (!quiet) K.toast?.(on ? L("배터리 아끼기: 화면을 초당 30번 그려요", "Battery saver: drawing 30 frames a second") : L("배터리 아끼기를 껐어요", "Battery saver off"));
  }
  try { if (localStorage.getItem("univ.eco") === "1") setEco(true, true); } catch (e) {}

  /* 아래 행동 줄 정리 */
  const PRIMARY = ["hx-menu", "hx-map", "hx-quest", "hx-chat", "hx-mbmore"];
  let sheet = null, more = null, extras = null;
  function mkBtn(id, icon, label, fn) {
    const b = document.createElement("button"); b.type = "button"; b.id = id;
    const i = document.createElement("span"); i.className = "i"; i.setAttribute("aria-hidden", "true"); i.textContent = icon;
    const t = document.createElement("span"); t.textContent = label; b.append(i, t);
    b.addEventListener("click", fn); return b;
  }
  function openSheet(on) {
    if (!sheet) return;
    const show = on === undefined ? sheet.hidden : on;
    sheet.hidden = !show; more?.setAttribute("aria-expanded", String(show));
    if (show) { refreshExtras(); K.player?.clearInput?.(); }
  }
  function refreshExtras() {
    if (!extras) return;
    extras.replaceChildren();
    if (!docked) extras.append(mkBtn("mb-settings", "⚙️", L("설정", "Settings"), () => { openSheet(false); $("hx-more")?.click(); }));
    if (!docked) extras.append(mkBtn("mb-help", "❓", L("조작법", "Controls"), () => { openSheet(false); $("b-help")?.click(); }));
    extras.append(mkBtn("mb-tips", "👆", L("손가락 안내", "Touch tips"), () => { openSheet(false); coach(true); }));
    const eco = !!K.maxFps;
    extras.append(mkBtn("mb-eco", eco ? "🔋" : "🪫", eco ? L("배터리 아끼는 중", "Battery saver on") : L("배터리 아끼기", "Battery saver"), () => { openSheet(false); setEco(!K.maxFps); }));
    if (canFull()) extras.append(mkBtn("mb-full", "⛶", L("전체 화면", "Fullscreen"), () => { openSheet(false); toggleFull(); }));
    if (installEvt) extras.append(mkBtn("mb-install", "📲", L("앱으로 설치", "Install app"), async () => {
      openSheet(false); const e = installEvt; installEvt = null; try { await e.prompt(); } catch (_) {} refreshExtras();
    }));
    else if (ios && !standalone()) extras.append(mkBtn("mb-ios", "📲", L("홈 화면에 추가", "Add to Home Screen"), () => {
      openSheet(false);
      K.toast?.(L("Safari 아래 공유 단추(□↑)를 누르고 '홈 화면에 추가'를 고르세요", "In Safari, tap Share (□↑) and choose 'Add to Home Screen'"), true);
    }));
  }
  function tidy() {
    const bar = $("hx-bar"); if (!bar || !sheet || !body.classList.contains("mb-touch")) return;
    if (!more.isConnected) bar.append(more);
    const have = new Set([...bar.children].map(b => b.id));
    // 채팅이 없는 판이면 역할 단추를 대신 남긴다
    const keep = new Set(PRIMARY); if (!have.has("hx-chat") && !$("hx-chat")) keep.add("hx-role");
    for (const b of [...bar.children]) {
      if (b.tagName !== "BUTTON" || keep.has(b.id) || b.id === "hx-more") continue;
      sheet.querySelector(".mb-grid").append(b);
    }
    if (bar.lastElementChild !== more) bar.append(more);
    // 판 안 단추에 새 소식 점이나 배지가 있으면 ⋯ 에도 점
    more.classList.toggle("dot", !!sheet.querySelector(".mb-grid .dot, .mb-grid .hx-bdg"));
  }
  let docked = false;
  function setup() {
    const bar = $("hx-bar"); if (!bar || sheet || docked) return !!sheet || docked;
    // 갈래 줄(campus-dock.js)이 있으면 ⋯ 판 대신 '설정' 갈래에 휴대폰 칸을 더한다
    if (K.dock) {
      docked = true;
      K.dock.section("settings", L("휴대폰", "Phone"), g => { if (!body.classList.contains("mb-touch")) return; extras = g; refreshExtras(); extras = null; });
      return true;
    }
    more = mkBtn("hx-mbmore", "⋯", L("더보기", "More"), e => { e.stopPropagation(); openSheet(); });
    more.setAttribute("aria-haspopup", "true"); more.setAttribute("aria-expanded", "false");
    sheet = document.createElement("div"); sheet.id = "mb-sheet"; sheet.hidden = true;
    sheet.setAttribute("role", "menu"); sheet.setAttribute("aria-label", L("더 많은 기능", "More features"));
    const grid = document.createElement("div"); grid.className = "mb-grid";
    extras = document.createElement("div"); extras.className = "mb-grid mb-extra";
    sheet.append(grid, extras);
    // 판 안 단추를 누르면 판을 닫는다(단추 자기 동작은 그대로 돈다)
    sheet.addEventListener("click", e => { if (e.target.closest("button")) setTimeout(() => openSheet(false), 0); });
    ($("hud") || body).append(sheet);
    document.addEventListener("pointerdown", e => { if (!sheet.hidden && !sheet.contains(e.target) && !more.contains(e.target)) openSheet(false); }, true);
    addEventListener("keydown", e => { if (e.key === "Escape" && !sheet.hidden) openSheet(false); });
    new MutationObserver(() => tidy()).observe(bar, { childList: true });
    new MutationObserver(() => tidy()).observe(grid, { subtree: true, attributes: true, attributeFilter: ["class"], childList: true });
    tidy(); refreshExtras();
    // 화면이 데스크톱 쪽으로 바뀌면(태블릿 키보드 등) 단추를 줄로 되돌린다
    addEventListener("resize", () => {
      if (body.classList.contains("mb-touch")) return tidy();
      openSheet(false);
      for (const b of [...grid.children]) bar.insertBefore(b, $("hx-more"));
      more.remove();
    });
    return true;
  }
  const wait = () => { if (!setup()) setTimeout(wait, 500); };
  K.onBuilt(() => setTimeout(wait, 0));

  /* 카드 아래 단추가 긴 글에 밀려 화면 밖으로 나가지 않게: 카드가 열리면 맨 위로 */
  K.onBuilt(() => {
    const card = $("card"); if (!card) return;
    new MutationObserver(() => { if (!card.hidden) card.scrollTop = 0; }).observe(card, { attributes: true, attributeFilter: ["hidden"] });
  });

  /* 떠다니는 막대: 왼쪽 아래 넓은 자리 어디를 눌러도 막대가 그 손가락 밑으로 와서 바로 걷는다(손을 떼면 제자리).
     player.js의 막대 처리를 그대로 쓰려고, 막대를 옮긴 뒤 같은 pointerId로 pointerdown을 막대에 넘긴다(막대가 포인터를 잡는다). */
  K.onBuilt(() => {
    const stick = $("stick"), hud = $("hud"); if (!stick || !hud || !touch()) return;
    const zone = document.createElement("div"); zone.id = "mb-stickzone"; zone.setAttribute("aria-hidden", "true");
    hud.prepend(zone);
    const home = () => { stick.style.left = stick.style.top = stick.style.bottom = ""; stick.classList.remove("mb-float"); };
    zone.addEventListener("pointerdown", e => {
      if (stick.hidden || e.pointerType === "mouse" || !$("card")?.hidden || (sheet && !sheet.hidden)) return;
      const w = stick.offsetWidth || 120;
      stick.style.left = Math.max(4, e.clientX - w / 2) + "px"; stick.style.top = Math.max(4, e.clientY - w / 2) + "px"; stick.style.bottom = "auto";
      stick.classList.add("mb-float");
      try { stick.dispatchEvent(new PointerEvent("pointerdown", { pointerId: e.pointerId, pointerType: e.pointerType, clientX: e.clientX, clientY: e.clientY, isPrimary: e.isPrimary, bubbles: true })); } catch (_) {}
    });
    for (const ev of ["pointerup", "pointercancel", "lostpointercapture"]) stick.addEventListener(ev, () => { if (stick.classList.contains("mb-float")) setTimeout(home, 0); });
    // 짧은 손끝 떨림(지원하는 기기만): 행동 단추
    const buzz = () => { try { navigator.vibrate?.(12); } catch (_) {} };
    $("b-act")?.addEventListener("pointerdown", buzz); $("b-punch")?.addEventListener("pointerdown", buzz);
  });

  /* 처음 온 휴대폰 사용자에게는 긴 조작법 카드 대신 화면 위 그림 안내(손가락 자리 표시). 한 번 보면 univ.coach.v1(모든 캠퍼스 공유) */
  const COACH = "univ.coach.v1";
  let coachSeen = false; try { coachSeen = !!localStorage.getItem(COACH); } catch (_) {}
  K.coachFirst = touch() && !coachSeen && !navigator.webdriver;
  let coachEl = null;
  function coach(force) {
    if (coachEl || !touch()) return;
    const busy = () => !$("card")?.hidden || document.querySelector("dialog[open]") || $("hud")?.hidden;
    if (busy()) { if (force !== false) setTimeout(() => coach(force), 600); return; }
    coachEl = document.createElement("div"); coachEl.id = "mb-coach";
    ($("hud") || body).append(coachEl); // 말풍선 너비를 재려면 먼저 화면에 붙인다
    const tip = (target, text, side) => {
      const r = target && target.getBoundingClientRect(); if (!r || !r.width) return;
      const d = document.createElement("div"); d.className = "mb-tip mb-" + side; d.textContent = text;
      coachEl.append(d);
      if (side === "up") {
        // 말풍선 꼬리는 단추 위, 몸통은 화면 안으로
        d.style.left = "0px"; const w = d.offsetWidth; d.style.width = w + "px"; const x = Math.min(Math.max(8, r.left), innerWidth - 8 - w);
        d.style.left = x + "px"; d.style.bottom = (innerHeight - r.top + 10) + "px";
        d.style.setProperty("--tail", Math.max(10, Math.min(w - 24, r.left + r.width / 2 - x - 7)) + "px");
      } else { d.style.right = (innerWidth - r.left + 10) + "px"; d.style.top = Math.max(8, r.top + r.height / 2 - 18) + "px"; }
    };
    tip($("mb-stickzone") && $("stick"), L("👆 왼쪽 아래 아무 데나 누르고 밀면 걸어요", "👆 Touch anywhere bottom left and slide to walk"), "up");
    if (body.classList.contains("mb-land")) tip($("b-punch"), L("E: 차 타기, 말 걸기, 건물 보기. 주먹은 차에서 브레이크", "E: drive, talk, building info. Punch brakes in a car"), "up");
    else {
      tip($("b-act"), L("E: 차 타기, 말 걸기, 건물 보기", "E: drive, talk, building info"), "left");
      tip($("b-punch"), L("주먹(차에서는 브레이크)", "Punch (brake in a car)"), "left");
    }
    if (docked) tip($("hx-cat-me"), L("🎒 사진, 도전, 여행은 여기. 🎮 놀거리도 눌러 봐요", "🎒 photos, challenges, travel. Try 🎮 Play too"), "up");
    else tip($("hx-mbmore"), L("⋯ 사진, 도전, 여행은 여기", "⋯ photos, challenges, travel"), "up");
    const look = document.createElement("div"); look.className = "mb-look";
    look.textContent = L("👋 오른쪽 화면을 끌면 둘러보기, 두 손가락으로 확대", "👋 Drag the right side to look around, pinch to zoom"); coachEl.append(look);
    const ok = document.createElement("div"); ok.className = "mb-ok";
    const b1 = document.createElement("button"); b1.type = "button"; b1.textContent = L("알겠어요", "Got it");
    const b2 = document.createElement("button"); b2.type = "button"; b2.className = "ghost"; b2.textContent = L("조작법 전부 보기", "All controls");
    ok.append(b2, b1); coachEl.append(ok);
    const done = () => { if (!coachEl) return; coachEl.remove(); coachEl = null; try { localStorage.setItem(COACH, "1"); } catch (_) {} };
    b1.onclick = done; b2.onclick = () => { done(); $("b-help")?.click(); };
    // 몇 걸음 걸으면 저절로 닫는다
    const start = K.player?.pos?.clone?.();
    const t = setInterval(() => {
      if (!coachEl) return clearInterval(t);
      if (start && K.player.pos.distanceTo(start) > 6) { clearInterval(t); setTimeout(done, 1500); }
    }, 500);
  }
  K.onBuilt(() => { if (K.coachFirst) setTimeout(() => coach(true), 2500); });

  /* 미니맵 아래 시계: 누르면 날짜와 시간 조절 단추를 펼치고 접는다(손가락 기기에서만 접혀 있음) */
  K.onBuilt(() => setTimeout(() => {
    const t = $("gk-time"); if (!t) return;
    t.addEventListener("click", e => { if (!body.classList.contains("mb-touch") || e.target.closest("button")) return; t.classList.toggle("mb-open"); });
  }, 0));

  /* 큰 지도(#kaist-map): 휠이 없는 손가락 기기에 두 손가락 확대와 +, − 단추. 지도 모듈의 휠 처리(한 번에 16%)를 그대로 부른다 */
  K.onBuilt(() => setTimeout(() => {
    const cv = $("gk-map-canvas"), dlg = $("kaist-map"); if (!cv || !dlg) return;
    const wheel = dir => cv.dispatchEvent(new WheelEvent("wheel", { deltaY: dir, bubbles: true, cancelable: true }));
    const pts = new Map(); let base = 0;
    const gap = () => { const [a, b] = [...pts.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
    cv.addEventListener("touchstart", e => { for (const t of e.changedTouches) pts.set(t.identifier, { x: t.clientX, y: t.clientY }); if (pts.size === 2) base = gap(); }, { passive: true });
    cv.addEventListener("touchmove", e => {
      for (const t of e.changedTouches) if (pts.has(t.identifier)) pts.set(t.identifier, { x: t.clientX, y: t.clientY });
      if (pts.size !== 2 || !base) return;
      const r = gap() / base;
      if (r > 1.16) { wheel(-1); base = gap(); } else if (r < 1 / 1.16) { wheel(1); base = gap(); }
    }, { passive: true });
    const end = e => { for (const t of e.changedTouches) pts.delete(t.identifier); base = pts.size === 2 ? gap() : 0; };
    cv.addEventListener("touchend", end, { passive: true }); cv.addEventListener("touchcancel", end, { passive: true });
    const zoom = document.createElement("div"); zoom.className = "mb-mapzoom";
    for (const [t, d, label] of [["+", -1, L("확대", "Zoom in")], ["−", 1, L("축소", "Zoom out")]]) {
      const b = document.createElement("button"); b.type = "button"; b.textContent = t; b.setAttribute("aria-label", label);
      b.addEventListener("click", () => { wheel(d); wheel(d); }); zoom.append(b);
    }
    cv.insertAdjacentElement("afterend", zoom);
    const note = $("gk-map-status"), first = note?.textContent;
    new MutationObserver(() => { if (dlg.open && touch() && note && note.textContent === first) note.textContent = L("끌어서 옮기고, 두 손가락이나 +, − 로 확대해요.", "Drag to pan. Pinch or use + and − to zoom."); })
      .observe(dlg, { attributes: true, attributeFilter: ["open"] });
  }, 0));

  K.mobileUI = { coach: () => coach(true), open: () => openSheet(true), close: () => openSheet(false), touch, fullscreen: toggleFull };
})();
