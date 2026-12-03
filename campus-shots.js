/* campus-shots.js: 찍은 사진 올리기와 캠퍼스 갤러리.
   1) P로 찍으면(campus-photo.js의 "photo" 이벤트) 아래에 작은 띠가 뜬다: 올리기, 저장, 닫기. 화면 글자와 단추는 원래 그림에 안 들어간다.
   2) 올리기: 한 줄 설명을 붙여 공용 서버(univ-world의 /photos)에 보낸다. 학교와 장소, 여권 이름은 자동으로 붙는다.
      긴 변 1280px JPEG로 줄여 600KB 아래로 보낸다. 서버가 30초에 한 장, 하루 15장으로 막는다.
   3) 🖼 단추나 G: 갤러리. 우리 학교와 모든 캠퍼스 탭, 크게 보기, 내 사진 지우기, 신고.
   내가 올린 사진의 지우기 토큰은 localStorage "univ.myphotos"(모든 캠퍼스 공유, 같은 github.io)에 둔다. */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), S = window.SCHOOL, $ = id => document.getElementById(id);
  const MINE = "univ.myphotos", MAXB = 560 * 1024;
  const mine = () => { try { return JSON.parse(localStorage.getItem(MINE) || "{}"); } catch (e) { return {}; } };
  const keep = m => { try { localStorage.setItem(MINE, JSON.stringify(m)); } catch (e) { /* 저장 못 함 */ } };
  let last = null, bar = null, barTimer = 0, names = null;

  function base() {
    const q = new URLSearchParams(location.search).get("server");
    const raw = q || window.UNIV_SERVER || "";
    if (!raw || raw === "off") return null;
    try { const u = new URL(raw, location.href); u.protocol = u.protocol === "wss:" ? "https:" : u.protocol === "ws:" ? "http:" : u.protocol; u.pathname = u.pathname.replace(/\/ws$/, ""); u.search = ""; return u.href.replace(/\/$/, ""); } catch (e) { return null; }
  }
  const passport = () => (K.travel ? K.travel.passport() : {}) || {};
  const myName = () => ($("mp-name") && $("mp-name").value.trim()) || passport().name || L("학생", "Student");
  function schoolName(id) {
    if (id === S.id) return L(S.short[0], S.short[1]);
    if (!names) { names = {}; fetch("https://yj-yu.github.io/univ-rpg/games.json").then(r => r.json()).then(j => { for (const g of (j.games || [])) { const t = (I18N.lang === "en" && g.en) || g.ko || {}; names[g.id] = t.short || g.id; } if (grid) drawGrid(); }).catch(() => {}); }
    return names[id] || id;
  }
  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function btn(text, fn, cls) { const b = el("button", cls || "", text); b.type = "button"; b.onclick = fn; return b; }

  // 찍은 직후 띠
  function showBar(e) {
    last = { full: e.full, place: e.name, at: Date.now() };
    if (!bar) {
      bar = el("div", "cs-bar"); bar.setAttribute("role", "status");
      document.body.append(bar);
    }
    bar.replaceChildren();
    const im = el("img"); im.src = e.full; im.alt = "";
    bar.append(im, el("span", "", L("방금 찍은 사진", "Your new shot")),
      btn(L("📤 올리기", "📤 Share"), () => { hideBar(); openUpload(); }),
      btn(L("💾 저장", "💾 Save"), () => { saveLocal(last.full); hideBar(); }, "ghost"),
      btn("✕", hideBar, "ghost"));
    bar.hidden = false;
    clearTimeout(barTimer); barTimer = setTimeout(hideBar, 9000);
  }
  function hideBar() { if (bar) bar.hidden = true; clearTimeout(barTimer); }
  function saveLocal(src) { const a = document.createElement("a"); a.href = src; a.download = S.id + "-" + Date.now() + ".jpg"; a.click(); }

  // 1280px 아래로 줄이고 600KB를 넘지 않게 질을 낮춘다
  function shrink(src) {
    return new Promise((res, rej) => {
      const im = new Image();
      im.onload = () => {
        const s = Math.min(1, 1280 / Math.max(im.width, im.height)), c = document.createElement("canvas");
        c.width = Math.round(im.width * s); c.height = Math.round(im.height * s);
        c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
        let q = .85, out = c.toDataURL("image/jpeg", q);
        while (out.length * .75 > MAXB && q > .4) { q -= .1; out = c.toDataURL("image/jpeg", q); }
        res({ img: out, w: c.width, h: c.height });
      };
      im.onerror = rej; im.src = src;
    });
  }

  function dialog(id) {
    let d = $(id);
    if (!d) { d = document.createElement("dialog"); d.id = id; d.className = "album cs"; document.body.append(d); d.addEventListener("keydown", e => { if (e.key !== "Escape") e.stopPropagation(); }); }
    d.replaceChildren(); return d;
  }

  function openUpload() {
    if (!last) return;
    const srv = base(), d = dialog("cs-up");
    d.append(el("h2", "", L("📤 사진 올리기", "📤 Share a photo")));
    const im = el("img", "cs-prev"); im.src = last.full; im.alt = ""; d.append(im);
    const cap = el("input"); cap.maxLength = 80; cap.placeholder = L("한 줄 설명 (80자까지, 안 써도 돼요)", "One line caption (up to 80 characters, optional)"); cap.style.width = "100%";
    const place = el("input"); place.maxLength = 40; place.value = last.place || ""; place.style.width = "100%";
    const lab = (t, x) => { const l = el("label", "cs-lab"); l.append(el("span", "", t), x); return l; };
    d.append(lab(L("설명", "Caption"), cap), lab(L("장소", "Place"), place));
    d.append(el("p", "fact", L(`${S.short[0]}, ${myName()} 이름으로 모든 캠퍼스 갤러리에 공개돼요. 얼굴이나 개인정보가 보이는 사진은 올리지 마세요. 내 사진은 갤러리에서 언제든 지울 수 있어요.`,
      `Shared publicly to every campus gallery as ${myName()} from ${S.short[1]}. Please don't post faces or personal info. You can delete your photos from the gallery any time.`)));
    const msg = el("p", "cs-msg"); d.append(msg);
    const row = el("div", "row");
    const go = btn(L("올리기", "Share"), async () => {
      if (!srv) { msg.textContent = L("서버 주소가 없어 올릴 수 없어요. 💾 저장은 돼요.", "No server address, so sharing is off. 💾 Save still works."); return; }
      go.disabled = true; msg.textContent = L("올리는 중...", "Uploading...");
      try {
        const s = await shrink(last.full);
        const r = await fetch(srv + "/photos", { method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ img: s.img, w: s.w, h: s.h, school: S.id, name: myName(), caption: cap.value, place: place.value }) });
        const j = await r.json().catch(() => ({}));
        if (!r.ok) {
          msg.textContent = j.error === "slow" ? L("조금 있다가 다시 올려 주세요(30초에 한 장).", "Please wait a bit (one photo per 30 seconds).")
            : j.error === "daily" ? L("오늘은 여기까지! 하루 15장까지 올릴 수 있어요.", "That's it for today. You can share 15 photos a day.")
            : j.error === "busy" ? L("오늘 갤러리가 꽉 찼어요. 내일 다시 와 주세요.", "The gallery is full for today. Try again tomorrow.")
            : L("올리지 못했어요. 잠시 뒤 다시 해 주세요.", "Couldn't upload. Please try again later.");
          go.disabled = false; return;
        }
        const m = mine(); m[j.id] = j.del; keep(m);
        d.close(); K.toast(L("📤 갤러리에 올렸어요!", "📤 Shared to the gallery!"), true);
        K.rpg?.addXP?.(5, L("사진 올리기", "Photo share"));
        K.emit("photo-shared", j.photo);
      } catch (e) { msg.textContent = L("연결이 안 돼요. 💾 저장으로 내 기기에 남길 수 있어요.", "No connection. Use 💾 Save to keep it on your device."); go.disabled = false; }
    });
    row.append(go, btn(L("💾 저장", "💾 Save"), () => saveLocal(last.full), "ghost"), btn(L("닫기", "Close"), () => d.close(), "ghost"));
    d.append(row); d.showModal(); cap.focus();
  }

  // 갤러리
  let tab = "school", items = [], more = false, loading = false;
  async function load(reset) {
    const srv = base(); if (!srv || loading) return;
    loading = true;
    if (reset) { items = []; more = false; }
    const q = new URLSearchParams({ limit: "24" });
    if (tab === "school") q.set("school", S.id);
    if (!reset && items.length) q.set("before", items[items.length - 1].id);
    try { const j = await (await fetch(srv + "/photos?" + q)).json(); items = items.concat(j.photos || []); more = !!j.more; }
    catch (e) { more = false; }
    loading = false; drawGrid();
  }
  let grid, moreBtn, tabs = {};
  function openGallery() {
    const d = dialog("cs-gal");
    d.append(el("h2", "", L("🖼 캠퍼스 갤러리", "🖼 Campus gallery")));
    const tr = el("div", "cs-tabs");
    tabs.school = btn(L(S.short[0], S.short[1]), () => { tab = "school"; mark(); load(true); });
    tabs.all = btn(L("모든 캠퍼스", "All campuses"), () => { tab = "all"; mark(); load(true); });
    tabs.hub = el("a", "ghost", L("허브에서 크게 보기", "Open on the hub")); tabs.hub.href = "https://yj-yu.github.io/univ-rpg/gallery.html"; tabs.hub.target = "_blank"; tabs.hub.rel = "noopener";
    tr.append(tabs.school, tabs.all, tabs.hub); d.append(tr);
    grid = el("div", "cs-grid"); d.append(grid);
    const row = el("div", "row");
    moreBtn = btn(L("더 보기", "Load more"), () => load(false), "ghost");
    row.append(btn(L("📷 지금 찍기", "📷 Take one now"), () => { d.close(); setTimeout(() => K.photo && K.photo.shoot(), 60); }), moreBtn, btn(L("닫기", "Close"), () => d.close(), "ghost"));
    d.append(row); mark(); d.showModal();
    if (!base()) { grid.replaceChildren(el("p", "fact", L("서버 주소가 없어 갤러리를 볼 수 없어요.", "No server address, so the gallery is off."))); return; }
    load(true);
  }
  function mark() { for (const k of ["school", "all"]) tabs[k].classList.toggle("on", k === tab); }
  function drawGrid() {
    if (!grid) return;
    grid.replaceChildren();
    if (!items.length) grid.append(el("p", "fact", tab === "school" ? L("아직 우리 학교 사진이 없어요. 첫 사진을 올려 보세요!", "No photos from this campus yet. Be the first!") : L("아직 사진이 없어요.", "No photos yet.")));
    const srv = base();
    for (const p of items) {
      const f = el("figure");
      const im = el("img"); im.loading = "lazy"; im.src = `${srv}/photos/${p.id}.jpg`; im.alt = p.caption || p.place || "";
      const cap = el("figcaption", "", (p.caption || p.place || "") );
      const by = el("small", "", `${schoolName(p.school)}, ${p.name}`);
      f.append(im, cap, by); f.onclick = () => openOne(p); grid.append(f);
    }
    if (moreBtn) moreBtn.hidden = !more;
  }
  function openOne(p) {
    const srv = base(), d = dialog("cs-one"), m = mine();
    const im = el("img", "cs-big"); im.src = `${srv}/photos/${p.id}.jpg`; im.alt = p.caption || "";
    d.append(im);
    if (p.caption) d.append(el("p", "cs-cap", p.caption));
    const when = new Date(p.at).toLocaleString(I18N.lang === "en" ? "en-US" : "ko-KR", { dateStyle: "medium", timeStyle: "short" });
    d.append(el("p", "fact", [schoolName(p.school), p.place, p.name, when].filter(Boolean).join(", ")));
    const msg = el("p", "cs-msg"); d.append(msg);
    const row = el("div", "row");
    const post = (path, body) => fetch(`${srv}/photos/${p.id}/${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body || {}) });
    if (m[p.id]) row.append(btn(L("🗑 내 사진 지우기", "🗑 Delete my photo"), async () => {
      const r = await post("delete", { del: m[p.id] }).catch(() => null);
      if (r && (r.ok || r.status === 404)) { delete m[p.id]; keep(m); items = items.filter(x => x.id !== p.id); d.close(); drawGrid(); K.toast(L("사진을 지웠어요", "Photo deleted")); }
      else msg.textContent = L("지우지 못했어요. 잠시 뒤 다시 해 주세요.", "Couldn't delete. Please try again later.");
    }));
    else row.append(btn(L("🚩 신고", "🚩 Report"), async () => {
      const r = await post("report").catch(() => null);
      msg.textContent = r && r.ok ? L("신고했어요. 여러 사람이 신고하면 숨겨져요.", "Reported. Photos reported by several people get hidden.") : L("신고하지 못했어요.", "Couldn't report.");
    }, "ghost"));
    row.append(btn(L("💾 저장", "💾 Save"), () => saveLocal(im.src), "ghost"), btn(L("닫기", "Close"), () => d.close(), "ghost"));
    d.append(row); d.showModal();
  }

  const css = el("style");
  css.textContent = `.cs-bar{position:fixed;left:50%;bottom:86px;transform:translateX(-50%);z-index:60;display:flex;gap:8px;align-items:center;padding:8px 10px;border-radius:12px;background:rgba(18,26,38,.92);color:#eef2f7;box-shadow:0 8px 24px rgba(0,0,0,.35);font-size:14px;max-width:calc(100vw - 32px)}
.cs-bar[hidden]{display:none}
.cs-bar img{width:64px;height:40px;object-fit:cover;border-radius:6px}
.cs-bar button{padding:7px 10px;border-radius:8px;border:1px solid rgba(255,255,255,.16);background:#2f4260;color:#eef2f7;font:inherit;cursor:pointer}
.cs-bar button.ghost{background:transparent}
dialog.cs .cs-prev{width:100%;max-height:40vh;object-fit:contain;border-radius:8px;background:#0b111b}
dialog.cs .cs-lab{display:grid;gap:4px;margin:8px 0;font-size:13px;opacity:.95}
dialog.cs .cs-msg{min-height:1em;margin:6px 0;color:#f3c04f}
dialog.cs .cs-tabs{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px}
dialog.cs .cs-tabs .on{background:#f3c04f;color:#172231}
dialog.cs .cs-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:8px;max-height:58vh;overflow:auto}
dialog.cs figure{margin:0;cursor:pointer}
dialog.cs figure img{width:100%;aspect-ratio:16/10;object-fit:cover;border-radius:6px;background:#0b111b}
dialog.cs figcaption{font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
dialog.cs figure small{font-size:11px;opacity:.7}
dialog.cs .cs-big{width:100%;max-height:62vh;object-fit:contain;border-radius:8px;background:#0b111b}
dialog.cs .cs-cap{font-size:16px;margin:8px 0 2px}
@media (max-width:600px){.cs-bar{bottom:150px;font-size:13px}.cs-bar span{display:none}}`;
  document.head.append(css);

  K.shots = { openGallery, openUpload, base, get last() { return last; } };
  K.on("photo", e => { if (e && e.full) showBar(e); });
  addEventListener("keydown", e => {
    if (e.code !== "KeyG" || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target.matches?.("input, textarea, select") || document.querySelector("dialog[open]")) return;
    openGallery();
  });
  K.onBuilt(() => {
    K.addButton("gallery", "🖼", L("캠퍼스 갤러리 (G)", "Campus gallery (G)"), openGallery);
    (K.helpLines = K.helpLines || []).push(L("P로 찍은 사진은 📤 올리기로 갤러리에 공개할 수 있어요. G나 🖼로 모든 캠퍼스 사진 보기.", "Share a P shot to the gallery with 📤 Share. Press G or 🖼 to see photos from every campus."));
  });
})();
