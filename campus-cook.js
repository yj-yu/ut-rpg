/* campus-cook.js: 학식 배식 알바. 45초 동안 줄 선 손님 주문(반찬 2~3개)대로 식판을 채워 내준다. 재료 단추를 아무 순서로 누르면 식판에 담기고,
   맨 앞 손님 주문과 같아지면 저절로 나간다. 주문에 없는 걸 담으면 식판을 비운다. 손님마다 기다림 막대가 줄고, 다 줄면 그냥 간다.
   연속으로 내주면 점수가 더 붙는다. 하루 첫 판 점수로 XP(최대 80), 10그릇이면 코인 2개. 놀거리 미니게임 탭. DOM만 쓴다.
   저장 "<학교id>.cook" {best, day, served} . API: K.cook {start({fast}), add(k), stop(), game, state, FOOD} . 이벤트 K.emit("cook", {served}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".cook", TIME = 45;
  const FOOD = [["🍚", "밥", "Rice"], ["🍲", "국", "Soup"], ["🥬", "김치", "Kimchi"], ["🍖", "돈가스", "Cutlet"], ["🍳", "계란", "Egg"], ["🥛", "우유", "Milk"]];
  const FACE = ["🧑‍🎓", "👩‍🎓", "👨‍🎓", "🧑‍🔬", "👩‍💻", "🧑‍🏫", "🧑‍🍳"];
  let st = { best: 0, day: "", served: 0 }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let G = null, css = false, timer = 0;
  function order() { const n = Math.random() < .55 ? 2 : 3, pool = [0, 1, 2, 3, 4, 5], o = []; while (o.length < n) o.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]); return { items: o.sort(), face: FACE[Math.floor(Math.random() * FACE.length)], wait: 1 }; }
  function start(opt) {
    stop(true); G = { q: [order(), order()], tray: [], score: 0, served: 0, combo: 0, left: TIME, over: false, fast: !!(opt && opt.fast), lost: 0 };
    let last = performance.now();
    timer = setInterval(() => {
      if (!G || G.over) return; const now = performance.now(), dt = (now - last) / 1000 * (G.fast ? 6 : 1); last = now; G.left -= dt;
      const pat = G.fast ? 0 : dt / Math.max(9, 16 - G.served * .4); G.q.forEach(c => c.wait -= pat);
      if (G.q.length && G.q[0].wait <= 0) { G.q.shift(); G.combo = 0; G.lost++; G.tray = []; K.toast(L("😤 손님이 기다리다 갔다", "😤 A customer gave up waiting")); }
      if (G.q.length < 3 && Math.random() < dt * .5) G.q.push(order()); if (!G.q.length) G.q.push(order());
      if (G.left <= 0) end(); draw();
    }, 100);
    draw(); return G;
  }
  function add(k) {
    if (!G || G.over) return false; const c = G.q[0]; if (!c) return false;
    if (!c.items.includes(k) || G.tray.includes(k)) { G.tray = []; G.combo = 0; K.audio?.blip?.(180, .06); draw(); return false; }
    G.tray.push(k); K.audio?.blip?.(500 + G.tray.length * 80, .03);
    if (G.tray.length === c.items.length) { G.q.shift(); G.tray = []; G.served++; G.combo++; G.score += 10 + Math.round(c.wait * 10) + Math.min(5, G.combo - 1) * 2; K.audio?.blip?.(990, .05); if (!G.q.length) G.q.push(order()); }
    draw(); return true;
  }
  function end() {
    if (!G || G.over) return; G.over = true; clearInterval(timer); timer = 0;
    const today = new Date().toDateString(); st.served += G.served; if (G.score > st.best) st.best = G.score;
    let msg = L(`🍛 배식 끝! ${G.served}그릇, ${G.score}점`, `🍛 Shift over! ${G.served} trays, ${G.score} pts`);
    if (st.day !== today && G.served > 0) { st.day = today; const xp = Math.min(80, 10 + G.served * 6); K.rpg.addXP(xp, L("학식 배식", "Cafeteria shift")); msg += ` +${xp} XP`; if (G.served >= 10) { K.gacha?.give(2); msg += L(", 코인 2개", ", 2 coins"); } }
    save(); K.toast(msg, G.served >= 10); K.emit("cook", { served: G.served }); draw();
  }
  function stop(silent) { if (timer) clearInterval(timer); timer = 0; if (G && !G.over && !silent && G.served) end(); G = null; }
  function draw() {
    const card = document.getElementById("card"); if (!card || !G) return;
    if (!css) { css = true; const s = document.createElement("style"); s.textContent = ".ck-top{display:flex;justify-content:space-between;font-size:13px;opacity:.9;margin:2px 4px}.ck-q{display:flex;gap:6px;margin:6px 0;min-height:78px}.ck-c{flex:1;border-radius:10px;background:rgba(255,255,255,.08);padding:6px;text-align:center;border:1px solid rgba(255,255,255,.12)}.ck-c.f{border-color:#ffd447;background:rgba(255,212,71,.12)}.ck-c .fc{font-size:22px}.ck-c .it{font-size:20px;letter-spacing:2px}.ck-c i{display:block;height:4px;border-radius:2px;background:#5fbf7a;margin-top:4px}.ck-tray{min-height:40px;margin:6px auto;max-width:260px;border-radius:12px;background:#cfd6dc;color:#222;font-size:26px;text-align:center;padding:4px}.ck-f{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;max-width:320px;margin:6px auto}#hud #card .ck-b,.ck-b{min-height:0;padding:8px 2px;border-radius:10px;font-size:24px;line-height:1.1;box-shadow:none}.ck-b small{display:block;font-size:11px}"; document.head.append(s); }
    const q = G.q.map((c, i) => `<div class="ck-c${i ? "" : " f"}"><div class="fc">${c.face}</div><div class="it">${c.items.map(k => FOOD[k][0]).join("")}</div><i style="width:${Math.max(0, c.wait) * 100}%;background:${c.wait < .3 ? "#e0533c" : "#5fbf7a"}"></i></div>`).join("");
    card.innerHTML = `<h2>🍛 ${L("학식 배식", "Cafeteria shift")}</h2><div class="ck-top"><span>⏱ ${Math.max(0, Math.ceil(G.left))}${L("초", "s")}</span><span>${L(`${G.served}그릇, ${G.score}점`, `${G.served} trays, ${G.score} pts`)}${G.combo > 1 ? ` 🔥${G.combo}` : ""}</span></div><div class="ck-q">${q}</div><div class="ck-tray">${G.tray.map(k => FOOD[k][0]).join(" ") || "&nbsp;"}</div><div class="ck-f"></div><div class="row"></div>`;
    const f = card.querySelector(".ck-f");
    FOOD.forEach((x, k) => { const b = document.createElement("button"); b.type = "button"; b.className = "ck-b"; b.disabled = G.over; b.innerHTML = `${x[0]}<small></small>`; b.lastChild.textContent = L(x[1], x[2]); b.onpointerdown = e => { e.preventDefault(); add(k); }; b.onclick = e => { if (e.detail === 0) add(k); }; f.append(b); });
    const row = card.querySelector(".row");
    if (G.over) { const a = document.createElement("button"); a.type = "button"; a.textContent = L("한 판 더", "Again"); a.onclick = () => start(); row.append(a); }
    const c = document.createElement("button"); c.type = "button"; c.id = "c-close"; c.textContent = L("닫기", "Close"); c.onclick = () => { stop(); K.closeCard(); }; row.append(c);
    card.hidden = false;
  }
  addEventListener("keydown", e => {
    if (!G || G.over) return; const card = document.getElementById("card"); if (!card || card.hidden || !card.querySelector(".ck-f")) { stop(true); return; }
    const n = "123456".indexOf(e.key); if (n < 0) return; e.preventDefault(); e.stopImmediatePropagation(); add(n);
  }, true);
  K.onBuilt(() => {
    if (K.fun) K.fun.add({ id: "cook", icon: "🍛", t: ["학식 배식 알바", "Cafeteria shift"], d: ["45초 동안 주문대로 식판 채우기 (1~6 키)", "Fill trays to order for 45 seconds (keys 1 to 6)"], cat: "mini", fn: () => start(), badge: () => st.day === new Date().toDateString() ? "" : L("오늘 XP", "XP today") });
  });
  K.cook = { start, add, stop, end, FOOD, get game() { return G; }, get state() { return st; } };
})();
