/* campus-band.js: 동아리방 합주. 동아리 건물 카드(없으면 학생회관, 행정 건물)에서 30초짜리 리듬 놀이를 한다.
   네 줄로 내려오는 음표가 판정선에 닿을 때 D F J K(휴대폰은 줄을 톡)를 누른다. 맞히면 그 줄 음(5음 음계)이 난다.
   곡은 실제 날짜마다 바뀐다(학교와 날짜로 정한 운). 화면은 캔버스 하나(DOM), 3D 장면은 그대로 둔다.
   저장 "<학교id>.band" {best, plays, s} . API: K.band {open(), start(), stop(), state} . 이벤트 K.emit("band", {score, grade}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), SID = window.SCHOOL.id, KEY = SID + ".band";
  const KEYS = ["d", "f", "j", "k"], LANE_C = ["#ff6b8b", "#ffd447", "#5fd38d", "#6fc3ff"], TONE = [392, 440, 523, 587, 659, 784];
  const DUR = 30, SPEED = 1.4; // 화면 위에서 판정선까지 1.4초
  let st = { best: 0, plays: 0, s: 0 }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
  const hash = str => { let h = 2166136261; for (const c of str) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0) % 2147483646 + 1; };
  const today = () => { const d = new Date(); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); };
  function song() {
    const r = seeded(hash(SID + ":band:" + today())), bpm = 96 + Math.floor(r() * 4) * 8, beat = 60 / bpm, notes = [];
    let lane = Math.floor(r() * 4);
    for (let t = 2; t < DUR - 1; t += beat / 2) {
      const bar = Math.floor((t - 2) / (beat * 4)), dense = bar < 2 ? .35 : bar < 6 ? .55 : .7;
      if (r() > dense) continue;
      lane = (lane + (r() < .6 ? (r() < .5 ? 1 : 3) : 2)) % 4; notes.push({ t, lane, hit: 0 });
      if (bar >= 4 && r() < .12) notes.push({ t, lane: (lane + 2) % 4, hit: 0 }); // 가끔 두 줄 같이
    }
    return { bpm, notes };
  }
  let G = null, cv = null, ctx = null, wrap = null, raf = 0;
  const grade = s => s >= 95 ? "S" : s >= 85 ? "A" : s >= 70 ? "B" : s >= 50 ? "C" : "D";
  function judge(lane) {
    if (!G || G.over) return;
    const now = performance.now() / 1000 - G.t0; let best = null, bd = 1;
    for (const n of G.song.notes) { if (n.hit || n.lane !== lane) continue; const d = Math.abs(n.t - now); if (d < bd) { bd = d; best = n; } }
    G.flash[lane] = .15;
    if (!best || bd > .16) return;
    best.hit = bd < .07 ? 2 : 1; G.combo++; G.maxCombo = Math.max(G.maxCombo, G.combo); G.pts += best.hit === 2 ? 2 : 1;
    G.msg = best.hit === 2 ? L("완벽", "Perfect") : L("좋아", "Good"); G.msgT = .4;
    K.audio?.blip(TONE[(lane + G.combo) % TONE.length] * (best.hit === 2 ? 1 : .5), .18, "triangle", .1);
  }
  function draw() {
    if (!G) return;
    const now = performance.now() / 1000 - G.t0, W = cv.width, H = cv.height, lw = W / 4, hy = H * .84, dpr = cv.width / cv.clientWidth;
    ctx.clearRect(0, 0, W, H); ctx.fillStyle = "rgba(14,20,30,.93)"; ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = G.flash[i] > 0 ? LANE_C[i] + "55" : i % 2 ? "rgba(255,255,255,.04)" : "rgba(255,255,255,.07)"; ctx.fillRect(i * lw, 0, lw, H);
      G.flash[i] = Math.max(0, G.flash[i] - 1 / 60);
      ctx.fillStyle = "rgba(255,255,255,.5)"; ctx.font = `${14 * dpr}px system-ui`; ctx.textAlign = "center"; ctx.fillText(KEYS[i].toUpperCase(), i * lw + lw / 2, H - 10 * dpr);
    }
    ctx.fillStyle = "#fff"; ctx.fillRect(0, hy - 2 * dpr, W, 4 * dpr);
    for (const n of G.song.notes) {
      const dt = n.t - now; if (n.hit || dt > SPEED || dt < -.25) { if (!n.hit && dt < -.16 && !n.missed) { n.missed = 1; G.combo = 0; G.msg = L("놓침", "Miss"); G.msgT = .3; } continue; }
      const y = hy - dt / SPEED * hy; ctx.fillStyle = LANE_C[n.lane]; const r = 8 * dpr;
      ctx.beginPath(); ctx.roundRect ? ctx.roundRect(n.lane * lw + 8 * dpr, y - r, lw - 16 * dpr, r * 2, r) : ctx.rect(n.lane * lw + 8 * dpr, y - r, lw - 16 * dpr, r * 2); ctx.fill();
    }
    ctx.fillStyle = "#fff"; ctx.textAlign = "left"; ctx.font = `600 ${15 * dpr}px system-ui`;
    ctx.fillText(L(`콤보 ${G.combo}`, `Combo ${G.combo}`), 10 * dpr, 22 * dpr);
    ctx.textAlign = "right"; ctx.fillText(`${Math.max(0, Math.ceil(DUR - now))}s`, W - 10 * dpr, 22 * dpr);
    if (G.msgT > 0) { G.msgT -= 1 / 60; ctx.textAlign = "center"; ctx.font = `700 ${22 * dpr}px system-ui`; ctx.fillText(G.msg, W / 2, hy - 40 * dpr); }
    if (now >= DUR) return finish();
    raf = requestAnimationFrame(draw);
  }
  function finish() {
    if (!G || G.over) return; G.over = 1;
    const max = G.song.notes.length * 2, score = max ? Math.round(G.pts / max * 100) : 0, gr = grade(score);
    st.plays++; const first = score > st.best; st.best = Math.max(st.best, score); if (gr === "S") st.s++; save();
    const xp = Math.round(score * 1.2) + (gr === "S" ? 40 : 0); K.rpg.addXP(xp, L("동아리방 합주", "Club jam"));
    K.toast(L(`🎸 합주 끝! ${score}점 ${gr}등급 (최대 콤보 ${G.maxCombo})${first ? " 최고 기록!" : ""} +${xp} XP`, `🎸 Jam over! ${score} pts, grade ${gr} (max combo ${G.maxCombo})${first ? " New best!" : ""} +${xp} XP`), gr === "S" || gr === "A");
    K.audio?.tune("SAB".includes(gr) ? [[523, 0, .1], [659, 100, .1], [784, 200, .1], [1047, 300, .4]] : [[440, 0, .15], [392, 150, .3]]);
    K.emit("band", { score, grade: gr });
    setTimeout(stop, 900);
  }
  function stop() { cancelAnimationFrame(raf); G = null; if (wrap) wrap.hidden = true; }
  function start() {
    if (G) return;
    if (!wrap) build();
    G = { song: song(), t0: performance.now() / 1000 + .4, combo: 0, maxCombo: 0, pts: 0, flash: [0, 0, 0, 0], msg: "", msgT: 0 };
    wrap.hidden = false; const r = cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1); cv.width = r.width * dpr; cv.height = r.height * dpr;
    raf = requestAnimationFrame(draw);
  }
  function build() {
    wrap = document.createElement("div"); wrap.id = "band-ui"; wrap.hidden = true;
    cv = document.createElement("canvas"); ctx = cv.getContext("2d");
    const x = document.createElement("button"); x.type = "button"; x.textContent = "✕"; x.setAttribute("aria-label", L("그만하기", "Quit")); x.onclick = stop;
    wrap.append(cv, x); document.body.append(wrap);
    cv.addEventListener("pointerdown", e => { const r = cv.getBoundingClientRect(); judge(Math.max(0, Math.min(3, Math.floor((e.clientX - r.left) / r.width * 4)))); e.preventDefault(); });
    const css = document.createElement("style");
    css.textContent = "#band-ui{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:30;width:min(420px,calc(100vw - 32px));height:min(560px,calc(100vh - 140px));border-radius:16px;overflow:hidden;box-shadow:0 10px 30px rgba(0,0,0,.45)}#band-ui[hidden]{display:none}#band-ui canvas{width:100%;height:100%;display:block;touch-action:none}#band-ui button{position:absolute;right:8px;top:30px;width:32px;height:32px;border:0;border-radius:50%;background:rgba(255,255,255,.15);color:#fff;font-size:16px}";
    document.head.append(css);
  }
  addEventListener("keydown", e => {
    if (!G) return; const i = KEYS.indexOf((e.key || "").toLowerCase());
    if (e.key === "Escape") { stop(); return; }
    if (i < 0 || e.repeat) return; e.preventDefault(); e.stopImmediatePropagation(); judge(i);
  }, true);
  function open() {
    const card = document.getElementById("card"); if (!card) return;
    card.innerHTML = `<h2>🎸 ${L("동아리방 합주", "Club room jam")}</h2><div class="fact">${L("내려오는 음표가 하얀 선에 닿을 때 D F J K를 누른다. 휴대폰은 그 줄을 톡. 30초, 곡은 날마다 바뀐다.", "Hit D F J K as notes reach the white line. On a phone, tap the lane. 30 seconds, a new song every day.")}</div><div class="fact"><small>${L(`최고 ${st.best}점, ${st.plays}번 연주, S등급 ${st.s}번`, `Best ${st.best}, played ${st.plays} times, ${st.s} S grades`)}</small></div><div class="row"></div>`;
    const row = card.querySelector(".row"), b = document.createElement("button"); b.type = "button"; b.textContent = L("🎸 시작", "🎸 Start"); b.onclick = () => { K.closeCard(); start(); }; row.append(b);
    const c = document.createElement("button"); c.type = "button"; c.id = "c-close"; c.className = "ghost"; c.textContent = L("닫기", "Close"); c.onclick = () => K.closeCard(); row.append(c);
    card.hidden = false;
  }
  const CLUB = /동아리|학생회관|student (center|union|hall)/i;
  K.on("card", ({ B, row }) => {
    if (!row || !B || !B.b.in) return;
    const isClub = o => o.b.k === "club" || CLUB.test(o.b.n || "") || CLUB.test(o.b.en || "");
    const any = K.buildings.some(o => o.b.in && isClub(o));
    if (any ? !isClub(B) : B.b.k !== "admin") return;
    const b = document.createElement("button"); b.type = "button"; b.textContent = L("🎸 합주하기", "🎸 Jam session"); b.onclick = () => { K.closeCard(); open(); }; row.append(b);
  });
  K.onBuilt(() => { (K.helpLines = K.helpLines || []).push(L("🎸 동아리 건물 카드에서 30초 리듬 합주(D F J K).", "🎸 30-second rhythm jam from a club building card (D F J K).")); });
  K.onBuilt(() => { if (K.fun) K.fun.add({ id: "band", icon: "🎸", t: ["동아리방 합주", "Club room jam"], d: ["30초 리듬 놀이, 날마다 새 곡", "30-second rhythm game, new song daily"], fn: open }); });
  K.band = { open, start, stop, judge, song, get game() { return G; }, get state() { return st; } };
})();
