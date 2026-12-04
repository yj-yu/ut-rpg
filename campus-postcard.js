/* campus-postcard.js: 캠퍼스 엽서. 지금 보이는 풍경을 3:2 엽서 앞면으로 찍고, 학교 이름, 가까운 건물 이름, 날짜 소인, 내가 쓴 한 줄(40자)을 얹어
   960x640 JPEG로 만든다. 내려받기 단추가 생긴다. 하루 첫 엽서 XP 25, 서로 다른 건물 앞에서 만든 엽서 수를 센다(업적 postcard5).
   그림은 이 기기에서만 만들고 아무 데도 보내지 않는다. 화면은 #card DOM, 찍을 때 렌더 한 번.
   저장 "<학교id>.postcard" {day, places:[건물 이름], n} . API: K.postcard {open(), make(msg), state} . 이벤트 K.emit("postcard", {n}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), S = window.SCHOOL, NM = k => { const v = S[k]; return Array.isArray(v) ? L(v[0], v[1] || v[0]) : v || ""; }, KEY = S.id + ".postcard", W = 960, H = 640;
  let st = { day: "", places: [], n: 0 }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let last = null;
  function nearB() { const P = K.player.pos; let b = null, bd = 60; for (const B of (K.buildingsNear ? K.buildingsNear(P.x, P.z, 60) : [])) { if (!B.b || !B.b.n) continue; const d = K.distToBuilding(B, P.x, P.z); if (d < bd) { bd = d; b = B; } } return b; }
  function make(msg) {
    msg = String(msg || "").trim().slice(0, 40);
    K.renderer.render(K.scene, K.camera);
    const src = K.renderer.domElement, c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d");
    const sw = Math.min(src.width, src.height * 1.5), sh = sw / 1.5; g.drawImage(src, (src.width - sw) / 2, (src.height - sh) / 2, sw, sh, 0, 0, W, H);
    // 흰 테두리, 아래 띠, 소인
    g.strokeStyle = "#fbf7ee"; g.lineWidth = 28; g.strokeRect(14, 14, W - 28, H - 28);
    const main = (S.colors && S.colors.main) || "#1a5fb4", acc = (S.colors && S.colors.accent) || "#f3c04f";
    const grd = g.createLinearGradient(0, H - 190, 0, H - 28); grd.addColorStop(0, "rgba(0,0,0,0)"); grd.addColorStop(1, "rgba(0,0,0,.6)"); g.fillStyle = grd; g.fillRect(28, H - 190, W - 56, 162);
    const B = nearB(), place = B ? L(B.b.n, B.b.en || B.b.n) : "";
    g.fillStyle = "#fff"; g.textBaseline = "alphabetic"; g.font = "700 26px system-ui, sans-serif"; g.fillText(L(`${NM("short") || NM("full")}에서`, `Greetings from ${NM("short") || NM("full")}`), 56, H - 112);
    if (place) { g.font = "500 18px system-ui, sans-serif"; g.globalAlpha = .9; g.fillText(`📍 ${place}`, 56, H - 84); g.globalAlpha = 1; }
    if (msg) { g.font = "italic 600 30px Georgia, 'Nanum Myeongjo', serif"; g.fillText(msg, 56, H - 46); }
    // 소인: 학교 색 동그라미 두 겹과 날짜
    const cx = W - 120, cy = 112, d = new Date(); g.save(); g.translate(cx, cy); g.rotate(-.18); g.strokeStyle = main; g.globalAlpha = .85; g.lineWidth = 4;
    g.beginPath(); g.arc(0, 0, 62, 0, 6.283); g.stroke(); g.lineWidth = 2; g.beginPath(); g.arc(0, 0, 50, 0, 6.283); g.stroke();
    g.fillStyle = main; g.textAlign = "center"; g.font = "700 15px system-ui, sans-serif"; g.fillText((Array.isArray(S.short) ? S.short[1] || S.short[0] : S.short || "").slice(0, 10), 0, -12);
    g.font = "700 20px ui-monospace, Menlo, monospace"; g.fillText(`${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}`, 0, 14);
    for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(70, -18 + k * 12); for (let x = 70; x < 150; x += 10) g.lineTo(x + 5, -18 + k * 12 + (x % 20 ? 4 : -4)); g.stroke(); }
    g.restore(); g.fillStyle = acc; g.fillRect(W - 60, 40, 18, 18);
    last = c.toDataURL("image/jpeg", .88);
    const today = new Date().toDateString(); st.n++; if (B && !st.places.includes(B.b.n)) st.places.push(B.b.n);
    if (st.day !== today) { st.day = today; K.rpg.addXP(25, L("캠퍼스 엽서", "Campus postcard")); K.toast(L("✉️ 오늘의 첫 엽서! +25 XP", "✉️ First postcard today! +25 XP")); }
    save(); K.emit("postcard", { n: st.places.length }); return last;
  }
  function open() {
    const card = document.getElementById("card"); if (!card) return;
    const B = nearB();
    card.innerHTML = `<h2>✉️ ${L("캠퍼스 엽서", "Campus postcard")}</h2><div class="fact">${L(`지금 보이는 풍경이 엽서 앞면이 된다${B ? `. 가까운 곳: ${B.b.n}` : ""}. 한 줄 남기고 만들기를 누르자.`, `The view right now becomes the front${B ? `. Nearby: ${B.b.en || B.b.n}` : ""}. Write a line and press Make.`)}</div><input id="pc-in" type="text" maxlength="40" style="width:100%;box-sizing:border-box;padding:8px;border-radius:8px;font:inherit"><div class="pc-out"></div><div class="row"></div>`;
    const inp = card.querySelector("#pc-in"); inp.placeholder = L("예: 오늘 하늘이 참 맑다", "e.g. The sky is so clear today"); inp.addEventListener("keydown", e => e.stopPropagation());
    const row = card.querySelector(".row");
    const mk = document.createElement("button"); mk.type = "button"; mk.textContent = L("만들기", "Make");
    mk.onclick = () => { card.hidden = true; requestAnimationFrame(() => { const url = make(inp.value); card.hidden = false; const out = card.querySelector(".pc-out"); out.innerHTML = `<img alt="" style="width:100%;border-radius:8px;margin-top:8px"><a class="fc-dl" download="${S.id}-postcard.jpg">${L("⬇️ 내려받기", "⬇️ Download")}</a>`; out.querySelector("img").src = url; out.querySelector("a").href = url; }); };
    row.append(mk);
    const c = document.createElement("button"); c.type = "button"; c.id = "c-close"; c.textContent = L("닫기", "Close"); c.onclick = () => K.closeCard(); row.append(c);
    card.hidden = false;
  }
  K.onBuilt(() => {
    if (K.fun) K.fun.add({ id: "postcard", icon: "✉️", t: ["캠퍼스 엽서", "Campus postcard"], d: ["지금 풍경에 한 줄 적어 엽서로", "Turn this view into a postcard with a line"], cat: "grow", fn: open, badge: () => st.places.length ? L(`${st.places.length}곳`, `${st.places.length} places`) : "" });
  });
  K.postcard = { open, make, get state() { return st; } };
})();
