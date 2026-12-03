/* campus-photo.js: 사진 모드. P 키나 📷 버튼으로 HUD를 숨기고 한 장 찍는다. 작은 썸네일 12장까지 앨범(localStorage)에 남고,
   처음 찍는 건물 앞이면 XP를 더 준다. 원본 크기는 내려받기 버튼으로 저장. */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".album";
  let album = []; try { album = JSON.parse(localStorage.getItem(KEY) || "[]"); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(album.slice(-12))); } catch (e) { album.shift(); } };
  function nearestName() {
    const P = K.player; let best = null, bd = 60;
    for (const B of K.buildingsNear(P.pos.x, P.pos.z, 60)) { const d = K.distToBuilding(B, P.pos.x, P.pos.z); if (d < bd && (B.b.n || B.b.en)) { bd = d; best = B; } }
    return best;
  }
  function shoot() {
    const hud = document.getElementById("hud"), was = hud && hud.hidden;
    if (hud) hud.hidden = true;
    K.renderer.render(K.scene, K.camera);
    const src = K.renderer.domElement, full = src.toDataURL("image/jpeg", .9);
    const c = document.createElement("canvas"), w = 192, h = Math.round(w * src.height / src.width); c.width = w; c.height = h;
    c.getContext("2d").drawImage(src, 0, 0, w, h);
    if (hud) hud.hidden = was;
    const B = nearestName(), name = B ? ((I18N.lang === "en" && B.b.en) || B.b.n) : L("캠퍼스", "Campus"), key = B ? K.rpg.key(B) : "campus";
    const first = !album.some(p => p.k === key);
    album.push({ k: key, n: name, t: Date.now(), img: c.toDataURL("image/jpeg", .7) }); save();
    const flash = document.createElement("div"); flash.style.cssText = "position:fixed;inset:0;background:#fff;opacity:.85;pointer-events:none;z-index:99;transition:opacity .4s";
    document.body.append(flash); requestAnimationFrame(() => { flash.style.opacity = "0"; }); setTimeout(() => flash.remove(), 450);
    K.audio?.blip(1800, .06, "square", .06);
    K.toast(L(`📷 찰칵! ${name}`, `📷 Snap! ${name}`), first);
    if (first) K.rpg.addXP(B ? 12 : 4, L("사진", "Photo"));
    K.emit("photo", { name, first, full });
    return full;
  }
  function openAlbum() {
    let d = document.getElementById("album");
    if (!d) { d = document.createElement("dialog"); d.id = "album"; d.className = "album"; document.body.append(d); }
    d.replaceChildren();
    const h = document.createElement("h2"); h.textContent = L("📷 내 사진첩", "📷 My album"); d.append(h);
    const grid = document.createElement("div"); grid.style.cssText = "display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:8px;max-height:60vh;overflow:auto";
    if (!album.length) { const p = document.createElement("p"); p.textContent = L("아직 사진이 없다. P 키로 찍어 보자.", "No photos yet. Press P to take one."); d.append(p); }
    for (const p of album.slice().reverse()) {
      const f = document.createElement("figure"); f.style.margin = "0";
      const im = document.createElement("img"); im.src = p.img; im.alt = p.n; im.style.cssText = "width:100%;border-radius:6px";
      const cap = document.createElement("figcaption"); cap.textContent = p.n; cap.style.fontSize = "12px"; f.append(im, cap); grid.append(f);
    }
    d.append(grid);
    const row = document.createElement("div"); row.className = "row";
    const snap = document.createElement("button"); snap.type = "button"; snap.textContent = L("지금 찍기", "Take one now"); snap.onclick = () => { d.close(); setTimeout(shoot, 60); };
    const dl = document.createElement("button"); dl.type = "button"; dl.className = "ghost"; dl.textContent = L("원본으로 찍어 저장", "Save full size");
    dl.onclick = () => { d.close(); setTimeout(() => { const a = document.createElement("a"); a.href = shoot(); a.download = window.SCHOOL.id + "-" + Date.now() + ".jpg"; a.click(); }, 60); };
    const close = document.createElement("button"); close.type = "button"; close.className = "ghost"; close.textContent = L("닫기", "Close"); close.onclick = () => d.close();
    row.append(snap, dl, close); d.append(row); d.showModal();
  }
  K.photo = { shoot, openAlbum, get album() { return album; } };
  addEventListener("keydown", e => {
    if (e.code !== "KeyP" || e.repeat || e.target.matches?.("input, textarea, select") || document.querySelector("dialog[open]")) return;
    if (e.shiftKey) openAlbum(); else shoot();
  });
  K.onBuilt(() => {
    const m = document.getElementById("menu");
    if (m) K.addButton("photo", "📷", L("사진첩 (P)", "Album (P)"), openAlbum);
    (K.helpLines = K.helpLines || []).push(L("P 사진 찍기, Shift+P 사진첩. 🎯 오늘의 도전. 식당 카드에서 밥 먹기. 고양이 옆에서 E로 쓰다듬기.", "P takes a photo, Shift+P opens the album. 🎯 daily challenges. Eat from a cafeteria card. Press E next to a cat to pet it."));
  });
})();
