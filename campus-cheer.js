/* campus-cheer.js: 응원 따라하기. 응원단장이 보여 주는 동작 순서(📣 🙌 👏 💃 네 가지)를 기억했다가 그대로 따라 한다(누르기나 화살표, WASD).
   한 판 맞힐 때마다 동작이 하나씩 늘고 조금 빨라진다. 한 판에 한 번은 틀려도 같은 순서를 다시 보여 주고(🎟️), 두 번째 틀리면 끝. 따라 하는 중에는 몇 번째인지 보이고 5단계마다 축하. 최고 길이 기록, 하루 첫 판 XP(최대 80), 5단계를 넘기면 내 머리 위에 🎉.
   창이 열려 있는 동안만 화살표를 잡는다. DOM만 쓴다.
   저장 "<학교id>.cheer" {best, day} . API: K.cheer {start(seed), press(k), game, state} . 이벤트 K.emit("cheer", {n}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".cheer";
  const PADS = [["📣", "#e0533c", "외치기", "Shout"], ["🙌", "#3b8fd9", "두 손 번쩍", "Hands up"], ["👏", "#2f9e6e", "박수", "Clap"], ["💃", "#d4a017", "한 바퀴", "Spin"]];
  const KEYS = { ArrowUp: 0, KeyW: 0, ArrowLeft: 1, KeyA: 1, ArrowRight: 2, KeyD: 2, ArrowDown: 3, KeyS: 3 };
  let st = { best: 0, day: "" }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let G = null, css = false, r = Math.random;
  const NOTE = [523, 659, 784, 1047];
  function rng(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function start(seed) { r = seed == null ? Math.random : rng(seed); G = { seq: [], at: 0, phase: "show", over: false, lit: -1, timers: [], retry: 1 }; draw(); next(); return G; }
  function next(again) {
    if (!G) return; if (!again) G.seq.push(Math.floor(r() * 4)); G.at = 0; G.phase = "show"; status(L("👀 잘 봐!", "👀 Watch!"));
    const step = Math.max(260, 620 - G.seq.length * 30);
    G.seq.forEach((k, i) => { G.timers.push(setTimeout(() => lit(k, step * .7), 500 + i * step)); });
    G.timers.push(setTimeout(() => { if (G && !G.over) { G.phase = "play"; prog(); } }, 500 + G.seq.length * step));
  }
  function lit(k, ms) { if (!G) return; G.lit = k; paint(); K.audio?.blip?.(NOTE[k], .12, "triangle", .08); setTimeout(() => { if (G && G.lit === k) { G.lit = -1; paint(); } }, ms); }
  function press(k) {
    if (!G || G.over || G.phase !== "play") return false; lit(k, 180);
    if (G.seq[G.at] !== k) {
      if (G.retry > 0) { G.retry--; G.phase = "show"; K.audio?.blip?.(220, .15); status(L("😅 아차! 한 번 더 보여 줄게", "😅 Oops! Watch once more")); paintRetry(); G.timers.push(setTimeout(() => next(true), 900)); return false; }
      end(); return false;
    }
    G.at++; if (G.at < G.seq.length) prog(); if (G.at >= G.seq.length) { G.phase = "show"; if (G.seq.length === 5 && K.social && K.social.emote) try { K.social.emote(4); } catch (e) {} const big = G.seq.length % 5 === 0; if (big) K.audio?.tune?.([[523, 0, .08], [659, 90, .08], [784, 180, .08], [1047, 270, .16]]); status(big ? L(`🎉 ${G.seq.length}단계! 응원석이 들썩인다`, `🎉 Level ${G.seq.length}! The stands are roaring`) : L(`✨ ${G.seq.length}단계 성공!`, `✨ Level ${G.seq.length} cleared!`)); G.timers.push(setTimeout(() => next(), big ? 1100 : 700)); }
    return true;
  }
  function end() {
    if (!G || G.over) return; G.over = true; G.timers.forEach(clearTimeout); const n = G.seq.length - 1, today = new Date().toDateString();
    let msg = L(`📣 ${n}단계까지 따라 했다`, `📣 You kept up for ${n} level${n === 1 ? "" : "s"}`);
    if (n > st.best) { st.best = n; if (n >= 3) msg += L(" (최고)", " (best)"); }
    if (st.day !== today && n >= 1) { st.day = today; const xp = Math.min(80, 10 + n * 8); K.rpg.addXP(xp, L("응원 따라하기", "Cheer along")); msg += ` +${xp} XP`; }
    const CH = K.lore && K.lore.cheer, calls = CH && (CH.calls || []).filter(o => o && o.t);
    if (n >= 3 && calls && calls.length) msg += `  ${calls[Math.floor(Math.random() * calls.length)].t}`;
    save(); K.toast(msg, n >= 8); K.emit("cheer", { n }); K.audio?.blip?.(180, .2); draw();
  }
  function stop() { if (G) { G.timers.forEach(clearTimeout); if (!G.over && G.seq.length > 1) end(); } G = null; }
  function prog() { status(L(`👉 따라 해! ${G.at}/${G.seq.length}`, `👉 Your turn! ${G.at}/${G.seq.length}`)); }
  function paintRetry() { const e = document.querySelector("#card .ch-r"); if (e && G) e.textContent = G.retry > 0 ? L("🎟️ 한 번 더 보기 1", "🎟️ Second look 1") : L("🎟️ 다 씀", "🎟️ Used"); }
  function status(t) { const s = document.querySelector("#card .ch-st"); if (s) s.textContent = t; }
  function paint() { document.querySelectorAll("#card .ch-p").forEach((b, i) => b.classList.toggle("on", G && G.lit === i)); }
  function draw() {
    const card = document.getElementById("card"); if (!card || !G) return;
    if (!css) { css = true; const s = document.createElement("style"); s.textContent = ".ch-st{text-align:center;font-size:15px;margin:4px 0;min-height:20px}.ch-r{text-align:center;font-size:12px;opacity:.8}.ch-g{display:grid;grid-template-columns:repeat(3,1fr);grid-template-rows:repeat(3,1fr);gap:8px;width:min(270px,72vw);aspect-ratio:1;margin:8px auto}#hud #card .ch-p,.ch-p{min-height:0;padding:0;border-radius:18px;font-size:34px;border:0;opacity:.55;transition:opacity .08s,transform .08s;box-shadow:none;display:flex;flex-direction:column;align-items:center;justify-content:center}#hud #card .ch-p.on{opacity:1;transform:scale(1.08)}.ch-p small{font-size:10px;color:#fff}.ch-c{grid-column:2;grid-row:2;display:flex;align-items:center;justify-content:center;font-size:12.5px;text-align:center;opacity:.85}"; document.head.append(s); }
    const CH = K.lore && K.lore.cheer;
    card.innerHTML = `<h2>📣 ${L("응원 따라하기", "Cheer along")}</h2>${CH && CH.n ? `<div class="fact" style="text-align:center;opacity:.85">${String(CH.n).replace(/[&<>]/g, "")}${CH.d ? `<br><small>${String(CH.d).replace(/[&<>]/g, "")}</small>` : ""}</div>` : ""}<div class="ch-st"></div><div class="ch-g"></div><div class="ch-r"></div><div class="row"></div>`;
    const g = card.querySelector(".ch-g"), at = [[1, 2], [2, 1], [2, 3], [3, 2]];
    PADS.forEach((p, i) => { const b = document.createElement("button"); b.type = "button"; b.className = "ch-p"; b.style.background = p[1]; b.style.gridRow = at[i][0]; b.style.gridColumn = at[i][1]; b.innerHTML = `${p[0]}<small></small>`; b.lastChild.textContent = L(p[2], p[3]); b.onpointerdown = e => { e.preventDefault(); press(i); }; b.onclick = e => { if (e.detail === 0) press(i); }; g.append(b); });
    const c = document.createElement("div"); c.className = "ch-c"; c.textContent = L(`최고 ${st.best}단계`, `Best: level ${st.best}`); g.append(c);
    const row = card.querySelector(".row");
    if (G.over) { const a = document.createElement("button"); a.type = "button"; a.textContent = L("다시", "Again"); a.onclick = () => start(); row.append(a); }
    const x = document.createElement("button"); x.type = "button"; x.id = "c-close"; x.textContent = L("닫기", "Close"); x.onclick = () => { stop(); K.closeCard(); }; row.append(x);
    paintRetry(); card.hidden = false; if (G.over) status(L("틀렸다! 다시 해 볼까?", "Missed! Try again?"));
  }
  addEventListener("keydown", e => {
    if (!G) return; const card = document.getElementById("card"); if (!card || card.hidden || !card.querySelector(".ch-g")) { stop(); return; }
    const k = KEYS[e.code]; if (k == null) return; e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) press(k);
  }, true);
  addEventListener("keyup", e => { if (G && KEYS[e.code] != null) e.stopImmediatePropagation(); }, true);
  K.onBuilt(() => {
    if (K.fun) K.fun.add({ id: "cheer", icon: "📣", t: ["응원 따라하기", "Cheer along"], d: ["응원 동작 순서를 기억해 따라 하기", "Remember the cheer moves and repeat them"], cat: "mini", fn: () => start(), badge: () => st.day === new Date().toDateString() ? "" : L("오늘 XP", "XP today") });
  });
  K.cheer = { start, press, stop, get game() { return G; }, get state() { return st; } };
})();
