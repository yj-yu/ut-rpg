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
  function classes() {
    const t = touch(), land = t && innerWidth > innerHeight && innerHeight <= 520;
    body.classList.toggle("mb-touch", t);
    body.classList.toggle("mb-land", land);
    body.classList.toggle("mb-port", t && !land && innerHeight > innerWidth);
  }
  classes();
  addEventListener("resize", classes);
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
    extras.append(mkBtn("mb-settings", "⚙️", L("설정", "Settings"), () => { openSheet(false); $("hx-more")?.click(); }));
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
  function setup() {
    const bar = $("hx-bar"); if (!bar || sheet) return !!sheet;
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

  K.mobileUI = { open: () => openSheet(true), close: () => openSheet(false), touch, fullscreen: toggleFull };
})();
