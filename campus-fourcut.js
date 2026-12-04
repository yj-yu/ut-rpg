/* campus-fourcut.js: 캠퍼스 네컷. 🎮 놀거리에서 시작하면 카메라가 내 앞으로 돌아오고, 3, 2, 1 세고 네 번 찍는다(컷마다 다른 감정표현).
   네 장을 학교 색 틀에 세로로 붙이고 아래에 학교 이름과 날짜를 적은 한 장(JPEG)을 만든다. 창에서 바로 내려받을 수 있고,
   작은 미리보기 3장까지 이 기기에 남는다. 하루 처음 찍으면 +30 XP. WebGL 캔버스만 찍어서 화면 글자(HUD)는 안 들어간다.
   저장 "<학교id>.fourcut" {thumbs:[dataURL], n, day} . API: K.fourcut {start(opt), shooting, last, state} . 이벤트 K.emit("fourcut", {n}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), S = window.SCHOOL, KEY = S.id + ".fourcut";
  let st = { thumbs: [], n: 0, day: "" }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { st.thumbs = st.thumbs.slice(-1); try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e2) {} } };
  let shooting = false, last = "", box = null;
  const FW = 520, FH = 390, PAD = 24, FOOT = 120;
  function grab() {
    K.renderer.render(K.scene, K.camera);
    const src = K.renderer.domElement, sw = src.width, sh = src.height, want = FW / FH;
    let cw = sw, ch = sw / want; if (ch > sh) { ch = sh; cw = sh * want; } cw *= .7; ch *= .7; // 가운데를 당겨 찍는다(사람이 크게)
    const c = document.createElement("canvas"); c.width = FW; c.height = FH;
    c.getContext("2d").drawImage(src, (sw - cw) / 2, (sh - ch) * .36, cw, ch, 0, 0, FW, FH); return c;
  }
  function compose(frames) {
    const main = (S.colors && S.colors.main) || "#1a5fb4", acc = (S.colors && S.colors.accent) || "#f3c04f";
    const W = FW + PAD * 2, H = PAD + (FH + PAD) * 4 + FOOT, c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d");
    g.fillStyle = main; g.fillRect(0, 0, W, H);
    frames.forEach((f, i) => { const y = PAD + i * (FH + PAD); g.fillStyle = "#fff"; g.fillRect(PAD - 4, y - 4, FW + 8, FH + 8); g.drawImage(f, PAD, y); });
    const y0 = PAD + (FH + PAD) * 4, d = new Date();
    g.fillStyle = acc; g.font = "700 34px system-ui, sans-serif"; g.textAlign = "center"; g.fillText(L(`${(S.short && S.short[0]) || ""} 캠퍼스 네컷`, `${(S.short && S.short[1]) || ""} campus 4-cut`), W / 2, y0 + 44);
    g.fillStyle = "rgba(255,255,255,.85)"; g.font = "20px system-ui, sans-serif"; g.fillText(`${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")}`, W / 2, y0 + 80);
    return c;
  }
  function overlay(t) { if (!box) { box = document.createElement("div"); box.id = "fourcut-cd"; document.body.append(box); } box.hidden = !t; box.textContent = t || ""; }
  const wait = ms => new Promise(r => setTimeout(r, ms));
  async function start(opt = {}) {
    if (shooting) return null; if (K.vehicles && K.vehicles.active) { K.toast(L("📸 차에서 내려서 찍자.", "📸 Get out of the car first.")); return null; }
    shooting = true; K.closeCard && K.closeCard();
    const P = K.player, keep = { yaw: P.cam.yaw, pitch: P.cam.pitch, dist: P.cam.dist };
    const pose = () => { P.cam.yaw = P.yaw; P.cam.pitch = .1; P.cam.dist = 2.4; };
    const frames = [], step = opt.fast ? 120 : 800;
    try {
      for (let k = 0; k < 4; k++) {
        pose(); if (K.social && K.social.emote) try { K.social.emote([0, 1, 4, 3][k]); } catch (e) {}
        for (let n = 3; n > 0; n--) { overlay(`📸 ${k + 1}/4  ${n}`); K.audio?.blip?.(700 + (3 - n) * 120, .06); pose(); await wait(step); }
        overlay(""); pose(); await wait(60); frames.push(grab()); overlay("✨"); await wait(opt.fast ? 50 : 250); overlay("");
      }
    } finally { Object.assign(P.cam, keep); overlay(""); shooting = false; }
    const strip = compose(frames); last = strip.toDataURL("image/jpeg", .85);
    const th = document.createElement("canvas"); th.width = 120; th.height = Math.round(strip.height * 120 / strip.width); th.getContext("2d").drawImage(strip, 0, 0, th.width, th.height);
    st.thumbs.push(th.toDataURL("image/jpeg", .7)); st.thumbs = st.thumbs.slice(-3); st.n++;
    const today = new Date().toDateString(), first = st.day !== today; st.day = today; save();
    if (first) K.rpg.addXP(30, L("캠퍼스 네컷", "Campus 4-cut"));
    show();
    K.emit("fourcut", { n: st.n });
    return last;
  }
  function show() {
    const card = document.getElementById("card"); if (!card) return;
    card.innerHTML = `<h2>📸 ${L("캠퍼스 네컷", "Campus 4-cut")}</h2><div class="fc-wrap"></div><div class="fact"><small>${L(`지금까지 ${st.n}장. 내려받아 친구에게 보내 보자.`, `${st.n} strips so far. Download it and send it to a friend.`)}</small></div><div class="row"></div>`;
    const wrap = card.querySelector(".fc-wrap");
    if (last) { const im = new Image(); im.src = last; im.alt = L("캠퍼스 네컷 사진", "Campus 4-cut photo strip"); wrap.append(im); }
    else st.thumbs.slice().reverse().forEach(t => { const im = new Image(); im.src = t; im.className = "th"; wrap.append(im); });
    const row = card.querySelector(".row");
    if (last) { const a = document.createElement("a"); a.className = "fc-dl"; a.href = last; a.download = `${S.id}-4cut-${Date.now()}.jpg`; a.textContent = L("⬇️ 내려받기", "⬇️ Download"); row.append(a); }
    const b = document.createElement("button"); b.type = "button"; b.textContent = L("📸 찍기", "📸 Shoot"); b.onclick = () => start(); row.append(b);
    const x = document.createElement("button"); x.type = "button"; x.id = "c-close"; x.className = "ghost"; x.textContent = L("닫기", "Close"); x.onclick = () => K.closeCard(); row.append(x);
    card.hidden = false;
  }
  K.onBuilt(() => {
    const css = document.createElement("style");
    css.textContent = "#fourcut-cd{position:fixed;left:50%;top:22%;transform:translateX(-50%);z-index:40;font:800 44px/1 system-ui;color:#fff;text-shadow:0 3px 12px rgba(0,0,0,.6);pointer-events:none}#fourcut-cd[hidden]{display:none}.fc-wrap{display:flex;justify-content:center;gap:8px;margin:6px 0}.fc-wrap img{max-height:52vh;max-width:100%;border-radius:6px;box-shadow:0 4px 14px rgba(0,0,0,.35)}.fc-wrap img.th{max-height:30vh}#hud #card a.fc-dl,a.fc-dl{display:inline-flex;align-items:center;padding:8px 12px;border-radius:10px;background:#2f6fd0;color:#fff;text-decoration:none;font-weight:700}";
    document.head.append(css);
    if (K.fun) K.fun.add({ id: "fourcut", icon: "📸", t: ["캠퍼스 네컷", "Campus 4-cut"], d: ["감정표현 넣어 네 장, 세로 한 장으로", "Four poses, one photo strip"], fn: () => (st.n ? show() : start()), badge: () => st.n ? `${st.n}` : "" });
  });
  K.fourcut = { start, show, get shooting() { return shooting; }, get last() { return last; }, get state() { return st; } };
})();
