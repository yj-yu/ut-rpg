/* campus-fishing.js: 물가 낚시. 연못이나 바닷가에 서서 🎣 단추로 찌를 던지고, 찌가 쑥 들어가면 당긴다.
   당길 때는 막대 위를 오가는 표시가 초록 칸에 왔을 때 눌러야 한다(희귀할수록 칸이 좁고 빠르다). 잡은 물고기는 크기만 재고 놓아준다.
   연못 물고기 13종(밤, 겨울, 비 오는 날에만 나오는 것도, 연못이 얼면 얼음 구멍 낚시로 빙어가 잘 잡힌다), 바다 물고기 8종, 가끔 쓰레기(주우면 캠퍼스가 깨끗해진다).
   물(연못 K.nature.inPond, 바다 K.waterAt)이 없는 캠퍼스에서는 단추를 달지 않는다.
   저장 "<학교id>.fishing" {got:{id:[마리, 최대cm]}, n} . API: K.fishing {open(), cast(), land(id), waterNear(), state, FISH} . 이벤트 K.emit("fish", {id, first, size}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".fishing";
  let st = { got: {}, n: 0 }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  // [id, 물(p 연못, s 바다), 희귀(0~3, 9 쓰레기), 아이콘, 이름, 크기cm[최소, 최대], 조건]
  const night = () => !!(K.clock && K.clock.night), winter = () => /winter/.test((K.nature && K.nature.season) || ""), rain = () => /rain|storm/.test((K.weather && K.weather.kind) || "");
  const FISH = [
    ["crucian", "p", 0, "🐟", ["붕어", "Crucian carp"], [8, 30]], ["minnow", "p", 0, "🐟", ["피라미", "Pale chub"], [5, 15]], ["ricefish", "p", 0, "🐟", ["송사리", "Ricefish"], [2, 4]],
    ["loach", "p", 0, "🐍", ["미꾸라지", "Pond loach"], [8, 18]], ["carp", "p", 1, "🐟", ["잉어", "Common carp"], [30, 80]], ["goldfish", "p", 1, "🐠", ["금붕어", "Goldfish"], [6, 20]],
    ["koi", "p", 1, "🎏", ["비단잉어", "Koi"], [30, 70]], ["catfish", "p", 1, "🐟", ["메기", "Catfish"], [25, 60], night], ["smelt", "p", 1, "🐟", ["빙어", "Pond smelt"], [8, 14], winter],
    ["snakehead", "p", 2, "🐊", ["가물치", "Snakehead"], [40, 90], rain], ["turtle", "p", 2, "🐢", ["자라", "Softshell turtle"], [15, 35]], ["mandarin", "p", 2, "🐡", ["쏘가리", "Mandarin fish"], [20, 45]],
    ["goldcarp", "p", 3, "✨", ["황금 잉어", "Golden carp"], [50, 100]],
    ["mackerel", "s", 0, "🐟", ["고등어", "Mackerel"], [20, 40]], ["goby", "s", 0, "🐟", ["망둥어", "Goby"], [8, 20]], ["jack", "s", 0, "🐟", ["전갱이", "Horse mackerel"], [15, 35]],
    ["rockfish", "s", 1, "🐟", ["볼락", "Rockfish"], [15, 30], night], ["filefish", "s", 1, "🐡", ["쥐치", "Filefish"], [15, 30]], ["octopus", "s", 2, "🐙", ["문어", "Octopus"], [30, 90]],
    ["bream", "s", 2, "🐟", ["감성돔", "Black sea bream"], [25, 50]], ["redbream", "s", 3, "🎣", ["참돔", "Red sea bream"], [40, 90]],
    ["can", "*", 9, "🥫", ["빈 캔", "Empty can"], [7, 12]], ["umbrella", "*", 9, "☂️", ["물에 빠진 우산", "Drowned umbrella"], [60, 90]], ["sock", "*", 9, "🧦", ["양말 한 짝", "A single sock"], [20, 25]]
  ];
  const RN = [["흔함", "Common"], ["드묾", "Rare"], ["아주 드묾", "Epic"], ["전설", "Legendary"]], RC = ["#cfd6df", "#6fc3ff", "#c58bff", "#ffd447"];
  const hasWater = () => !!((K.nature && K.nature.ponds && K.nature.ponds.length) || K.seaAt);
  const waterAt = (x, z) => { const p = K.nature && K.nature.inPond ? K.nature.inPond(x, z) : null; if (p != null) return { lv: p, k: "p" }; const s = K.waterAt ? K.waterAt(x, z) : null; return s != null ? { lv: s, k: "s" } : null; };
  // 플레이어 둘레 1.5~6m에서 가장 가까운 물 한 점(바라보는 쪽 먼저)
  function waterNear() {
    const P = K.player.pos, yaw = K.player.cam ? K.player.cam.yaw : 0;
    for (const r of [2, 3, 4.5, 6]) for (let i = 0; i < 16; i++) {
      const a = yaw + Math.PI + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI / 8, x = P.x + Math.sin(a) * r, z = P.z + Math.cos(a) * r, w = waterAt(x, z);
      if (w) return { x, z, lv: w.lv, k: w.k };
    }
    return null;
  }
  function nearestPond() {
    const P = K.player.pos; let best = Infinity;
    for (const o of (K.nature && K.nature.ponds) || []) for (const q of o.p) best = Math.min(best, Math.hypot(q[0] - P.x, q[1] - P.z));
    return best;
  }
  function pick(k, ice) {
    if (ice) { const sm = FISH.find(f => f[0] === "smelt"); if (Math.random() < .7) return sm; }
    if (Math.random() < .08) { const j = FISH.filter(f => f[2] === 9); return j[Math.floor(Math.random() * j.length)]; }
    const ok = FISH.filter(f => f[1] === k && f[2] < 9 && (!f[6] || f[6]()));
    let r = Math.random() * 100, rare = 0; const RW = [58, 30, 10, 2]; for (let i = 0; i < 4; i++) { if (r < RW[i]) { rare = i; break; } r -= RW[i]; }
    let pool = ok.filter(f => f[2] === rare); while (!pool.length && rare > 0) pool = ok.filter(f => f[2] === --rare);
    return pool[Math.floor(Math.random() * pool.length)];
  }
  function land(id) {
    const f = FISH.find(x => x[0] === id); if (!f) return null;
    const size = Math.round(f[5][0] + Math.random() ** 1.6 * (f[5][1] - f[5][0])), g = st.got[id] || [0, 0], first = !g[0], big = size > g[1];
    st.got[id] = [g[0] + 1, Math.max(g[1], size)]; st.n++; save();
    const junk = f[2] === 9, xp = junk ? 15 : (first ? [30, 60, 120, 300] : [8, 15, 30, 80])[f[2]];
    K.rpg.addXP(xp, L("낚시", "Fishing"));
    K.toast(junk ? L(`${f[3]} ${f[4][0]}을(를) 건져 올렸다. 물이 깨끗해졌다! +${xp} XP`, `${f[3]} Fished out ${f[4][1].toLowerCase()}. The water's cleaner now! +${xp} XP`)
      : L(`${f[3]} ${f[4][0]} ${size}cm! ${first ? "(처음 잡음) " : big ? "(최고 기록) " : ""}잘 놓아줬다. +${xp} XP`, `${f[3]} ${f[4][1]}, ${size} cm! ${first ? "(first catch) " : big ? "(new record) " : ""}Released it gently. +${xp} XP`), !junk && (f[2] >= 1 || first));
    K.audio?.tune(f[2] >= 2 && !junk ? [[523, 0, .08], [659, 70, .08], [784, 140, .08], [1047, 210, .3]] : [[660, 0, .08], [880, 90, .15]]);
    const all = FISH.filter(x => x[2] < 9 && (x[1] === "p" ? K.nature?.ponds?.length : K.seaAt));
    if (first && !junk && all.length && all.every(x => st.got[x[0]])) { K.rpg.addXP(300, L("물고기 도감 완성", "Fish collection")); K.toast(L("🎣 이 캠퍼스 물고기를 다 만났다!", "🎣 You've met every fish on this campus!"), true); }
    K.emit("fish", { id, first, size });
    return { id, size, first };
  }
  /* 낚시 한 판: cast → wait → bite → reel → 끝 */
  let S = null, bob = null, hole = null, ui = null;
  function cast() {
    if (S) return false;
    if (K.vehicles && K.vehicles.active) { K.toast(L("차에서 내려서 던지자.", "Get out of the car first.")); return false; }
    const w = waterNear();
    if (!w) { const d = nearestPond(); K.toast(d < Infinity ? L(`🎣 물가에 바짝 서서 던지자. 가장 가까운 연못까지 약 ${Math.round(d / 10) * 10}m.`, `🎣 Stand right at the water's edge. Nearest pond is about ${Math.round(d / 10) * 10} m away.`) : L("🎣 물가에 바짝 서서 던지자.", "🎣 Stand right at the water's edge.")); return false; }
    const P = K.player.pos;
    const ice = w.k === "p" && (K.nature?.ice || 0) > .5; // 언 연못: 얼음 구멍 낚시, 빙어가 잘 잡힌다
    S = { w, ice, phase: "wait", t: 2 + Math.random() * 5, x0: P.x, z0: P.z, fish: pick(w.k, ice), hits: 0, miss: 0, m: 0, dir: 1 };
    bob.position.set(w.x, w.lv + .02, w.z); bob.visible = true; hole.position.set(w.x, w.lv + .012, w.z); hole.visible = ice;
    showUI(ice ? L("🧊 얼음에 구멍을 뚫고 찌를 내렸다…", "🧊 Drilled a hole in the ice and dropped the line…") : L("🎣 찌를 보며 기다리는 중…", "🎣 Watching the float…"), false);
    K.audio?.blip(500, .15, "sine", .08, 300);
    return true;
  }
  function stop(msg) { if (!S) return; S = null; bob.visible = false; hole.visible = false; ui.hidden = true; if (msg) K.toast(msg); }
  function showUI(txt, bar) {
    ui.hidden = false; ui.querySelector(".fx-t").textContent = txt; ui.querySelector(".fx-bar").hidden = !bar;
    ui.querySelector(".fx-go").textContent = bar ? L("당기기 (E)", "Reel (E)") : S && S.phase === "bite" ? L("챔질! (E)", "Strike! (E)") : L("거두기", "Pull in");
  }
  function press() {
    if (!S) return;
    if (S.phase === "wait") return stop(L("찌를 거뒀다.", "Pulled the line in."));
    if (S.phase === "bite") {
      S.phase = "reel"; S.need = S.fish[2] === 9 ? 1 : 1 + Math.min(2, S.fish[2]); S.speed = 1 + (S.fish[2] === 9 ? 0 : S.fish[2]) * .45;
      const w = Math.max(.12, .3 - (S.fish[2] === 9 ? 0 : S.fish[2]) * .06), c = .2 + Math.random() * .6; S.z = [Math.max(0, c - w / 2), Math.min(1, c + w / 2)];
      const z = ui.querySelector(".fx-zone"); z.style.left = S.z[0] * 100 + "%"; z.style.width = (S.z[1] - S.z[0]) * 100 + "%";
      showUI(L(`걸렸다! 표시가 초록 칸에 올 때 당기자 (${S.need}번)`, `Hooked! Reel when the marker is in the green (${S.need}x)`), true);
      return;
    }
    if (S.phase === "reel") {
      if (S.m >= S.z[0] && S.m <= S.z[1]) { S.hits++; K.audio?.blip(700 + S.hits * 120, .1, "triangle", .1); if (S.hits >= S.need) { const f = S.fish; stop(); land(f[0]); return; } ui.querySelector(".fx-t").textContent = L(`좋아! 한 번 더 (${S.hits}/${S.need})`, `Nice! Again (${S.hits}/${S.need})`); }
      else { S.miss++; K.audio?.blip(160, .15, "square", .08); if (S.miss >= 3) return stop(L("💨 줄이 풀려 놓쳤다. 다시 던져 보자.", "💨 The line went slack and it got away. Cast again.")); ui.querySelector(".fx-t").textContent = L(`앗, 빗나갔다 (남은 기회 ${3 - S.miss})`, `Missed (${3 - S.miss} tries left)`); }
    }
  }
  function open() {
    const card = document.getElementById("card"); if (!card) return;
    const list = FISH.filter(f => f[2] === 9 || (f[1] === "p" ? K.nature?.ponds?.length : K.seaAt)), fish = list.filter(f => f[2] < 9), n = fish.filter(f => st.got[f[0]]).length;
    card.innerHTML = `<h2>🎣 ${L("낚시", "Fishing")}</h2><div class="fact">${L(`물가에 바짝 서서 찌를 던지고, 찌가 쑥 들어가면 챔질. 잡은 물고기는 재고 놓아준다. 만난 물고기 ${n}/${fish.length}`, `Stand at the water's edge and cast. Strike when the float dips. Every catch is measured and released. Species met: ${n}/${fish.length}`)}</div><div class="gc-grid"></div><div class="row"></div>`;
    const grid = card.querySelector(".gc-grid");
    for (const f of list) {
      const g = st.got[f[0]], d = document.createElement("div"); d.className = "gc" + (g ? "" : " no"); d.style.borderColor = f[2] === 9 ? "#8a8f96" : RC[f[2]];
      const i = document.createElement("span"); i.textContent = g ? f[3] : "❔";
      const t = document.createElement("small"); t.textContent = g ? L(...f[4]) + (f[2] < 9 ? ` ${g[1]}cm` : "") + (g[0] > 1 ? ` x${g[0]}` : "") : f[2] === 9 ? L("쓰레기", "Junk") : L(...RN[f[2]]);
      d.append(i, t); grid.append(d);
    }
    const row = card.querySelector(".row"), b = document.createElement("button"); b.type = "button"; b.textContent = L("🎣 던지기", "🎣 Cast");
    b.onclick = () => { K.closeCard(); cast(); }; row.append(b);
    const c = document.createElement("button"); c.type = "button"; c.id = "c-close"; c.className = "ghost"; c.textContent = L("닫기", "Close"); c.onclick = () => K.closeCard(); row.append(c);
    card.hidden = false;
  }
  K.onBuilt(() => setTimeout(() => {
    const T = K.T, g = new T.Group(); g.name = "fishing-bobber";
    const top = new T.Mesh(new T.SphereGeometry(.07, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), new T.MeshLambertMaterial({ color: "#e8322b" }));
    const bot = new T.Mesh(new T.SphereGeometry(.07, 10, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new T.MeshLambertMaterial({ color: "#f4f4f4" }));
    const stick = new T.Mesh(new T.CylinderGeometry(.008, .008, .16, 4), new T.MeshLambertMaterial({ color: "#ffd447" })); stick.position.y = .1;
    g.add(top, bot, stick); g.visible = false; K.scene.add(g); bob = g;
    hole = new T.Mesh(new T.CircleGeometry(.32, 16), new T.MeshBasicMaterial({ color: "#1d3440", depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); hole.rotation.x = -Math.PI / 2; hole.visible = false; hole.name = "fishing-icehole"; K.scene.add(hole);
    ui = document.createElement("div"); ui.id = "fish-ui"; ui.hidden = true;
    ui.innerHTML = `<div class="fx-t"></div><div class="fx-bar" hidden><i class="fx-zone"></i><b class="fx-m"></b></div><button type="button" class="fx-go"></button>`;
    ui.querySelector(".fx-go").onclick = e => { e.currentTarget.blur(); press(); };
    (document.getElementById("hud") || document.body).append(ui);
    const css = document.createElement("style");
    css.textContent = "#fish-ui{position:fixed;left:50%;bottom:120px;transform:translateX(-50%);z-index:9;min-width:260px;max-width:calc(100vw - 32px);padding:10px 14px;border-radius:14px;background:rgba(18,26,38,.92);color:#eef3f8;font:600 14px/1.3 system-ui,sans-serif;text-align:center;box-shadow:0 6px 18px rgba(0,0,0,.3);pointer-events:auto}#fish-ui[hidden],#fish-ui .fx-bar[hidden]{display:none}#fish-ui .fx-bar{position:relative;height:16px;margin:8px 0;border-radius:8px;background:#3a4656;overflow:hidden}#fish-ui .fx-zone{position:absolute;top:0;bottom:0;background:#3ec46d}#fish-ui .fx-m{position:absolute;top:-2px;bottom:-2px;width:5px;margin-left:-2px;background:#fff;border-radius:3px}#fish-ui .fx-go{margin-top:6px;padding:8px 18px;border:0;border-radius:999px;background:#ffd447;color:#1a1a1a;font-weight:700;font-size:15px}.gc-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(84px,1fr));gap:6px;margin:8px 0;max-height:46vh;overflow:auto}.gc{display:flex;flex-direction:column;align-items:center;gap:3px;padding:8px 4px;border-radius:9px;border:2px solid;background:rgba(127,127,127,.12)}.gc span{font-size:24px;line-height:1}.gc small{font-size:11px;text-align:center;line-height:1.25}.gc.no{opacity:.5;border-style:dashed}";
    document.head.append(css);
    if (!hasWater() || K.boat) return; // 해양대처럼 학교 전용 바다 낚시(K.boat 모듈)가 있으면 그쪽을 쓴다
    if (K.fun) K.fun.add({ id: "fishing", icon: "🎣", t: ["낚시", "Fishing"], d: ["연못이나 바닷가에서 찌 던지기", "Cast a line at a pond or the sea"], fn: () => (S ? press() : open()) }); else if (K.addButton) K.addButton("fishing", "🎣", L("낚시", "Fishing"), () => (S ? press() : open()));
    (K.helpLines = K.helpLines || []).push(L("🎣 연못이나 바닷가에 바짝 서서 낚시. 찌가 들어가면 E, 표시가 초록 칸에 오면 다시 E.", "🎣 Fish at a pond or the seaside. Press E when the float dips, then again when the marker hits the green."));
  }, 0));
  addEventListener("keydown", e => {
    if (!S || e.repeat || (e.key !== "e" && e.key !== "E" && e.code !== "Space")) return;
    if (/INPUT|TEXTAREA/.test((document.activeElement || {}).tagName || "")) return;
    e.preventDefault(); e.stopImmediatePropagation(); press();
  }, true);
  K.onFrame(dt => {
    if (!S) return;
    const P = K.player.pos; if (Math.hypot(P.x - S.x0, P.z - S.z0) > 3) return stop(L("움직여서 줄을 거뒀다.", "You moved, so you reeled in."));
    const now = performance.now() / 1000;
    if (S.phase === "wait") { bob.position.y = S.w.lv + .02 + Math.sin(now * 2.2) * .015; if ((S.t -= dt) <= 0) { S.phase = "bite"; S.t = 1.3; showUI(L("❗ 찌가 쑥 들어갔다!", "❗ The float dipped!"), false); K.audio?.blip(980, .12, "square", .1); } }
    else if (S.phase === "bite") { bob.position.y = S.w.lv - .06 + Math.sin(now * 30) * .02; if ((S.t -= dt) <= 0) stop(L("💨 너무 늦었다. 미끼만 먹고 갔다.", "💨 Too slow. It took the bait and left.")); }
    else if (S.phase === "reel") {
      S.m += S.dir * dt * .9 * S.speed; if (S.m > 1) { S.m = 1; S.dir = -1; } if (S.m < 0) { S.m = 0; S.dir = 1; }
      ui.querySelector(".fx-m").style.left = S.m * 100 + "%"; bob.position.y = S.w.lv - .03 + Math.sin(now * 14) * .03;
    }
  });
  K.fishing = { open, cast, land, press, stop, waterNear, hasWater, FISH, get active() { return S; }, get state() { return st; } };
})();
