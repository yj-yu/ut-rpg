/* campus-slidepuzzle.js: 풍경 밀기 퍼즐. 🎮 놀거리에서 열면 지금 보이는 캠퍼스 풍경을 한 장 찍어 3x3(쉬움) 또는 4x4(어려움) 조각으로 나누고
   한 칸을 비운 채 섞는다. 빈칸 옆 조각을 눌러 밀어서 원래 그림으로 맞춘다. 제자리에 온 조각은 초록 테두리, 🔢 단추로 조각 번호를 켜고 끈다(st.nums). 맞추면 걸린 수와 시간, 하루 처음 맞추면 XP(3x3 30, 4x4 80).
   그림은 WebGL 캔버스만 찍는다(화면 글자 없음). 저장 "<학교id>.slide" {best3, best4, day3, day4, n} . API: K.slidepuzzle {open(), start(n), move(i), solved(), game, state} . 이벤트 K.emit("slide", {n, moves}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".slide";
  let st = { best3: 0, best4: 0, day3: "", day4: "", n: 0 }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let G = null;
  function shot() {
    K.renderer.render(K.scene, K.camera);
    const src = K.renderer.domElement, s = Math.min(src.width, src.height), c = document.createElement("canvas"); c.width = c.height = 360;
    c.getContext("2d").drawImage(src, (src.width - s) / 2, (src.height - s) / 2, s, s, 0, 0, 360, 360); return c.toDataURL("image/jpeg", .85);
  }
  const solved = () => !!G && G.tiles.every((t, i) => t === i);
  function start(n = 3, opt = {}) {
    const img = shot(), N = n * n, tiles = [...Array(N).keys()];
    let e = N - 1, prev = -1; const steps = opt.steps || (n === 3 ? 60 : 160);
    for (let k = 0; k < steps; k++) { // 빈칸을 무작위로 옮겨 섞는다(언제나 풀 수 있다)
      const r = Math.floor(e / n), c = e % n, nb = [];
      if (r > 0) nb.push(e - n); if (r < n - 1) nb.push(e + n); if (c > 0) nb.push(e - 1); if (c < n - 1) nb.push(e + 1);
      const opts = nb.filter(x => x !== prev), t = opts[Math.floor(Math.random() * opts.length)];
      [tiles[e], tiles[t]] = [tiles[t], tiles[e]]; prev = e; e = t;
    }
    G = { n, tiles, img, moves: 0, t0: performance.now(), done: false };
    if (solved()) return start(n, opt);
    render(); return G;
  }
  function move(i) {
    if (!G || G.done) return false; const n = G.n, e = G.tiles.indexOf(n * n - 1);
    const ok = (Math.abs(i - e) === 1 && Math.floor(i / n) === Math.floor(e / n)) || Math.abs(i - e) === n; if (!ok) return false;
    [G.tiles[e], G.tiles[i]] = [G.tiles[i], G.tiles[e]]; G.moves++; K.audio?.blip?.(500 + (i % 5) * 40, .03);
    if (solved()) finish(); render(); return true;
  }
  function finish() {
    G.done = true; st.n++; const n = G.n, secs = Math.round((performance.now() - G.t0) / 1000), today = new Date().toDateString(), bk = "best" + n, dk = "day" + n;
    const best = !st[bk] || G.moves < st[bk]; if (best) st[bk] = G.moves;
    let xp = 0; if (st[dk] !== today) { st[dk] = today; xp = n === 3 ? 30 : 80; K.rpg.addXP(xp, L("밀기 퍼즐", "Slide puzzle")); }
    save();
    K.toast(L(`🧩 맞췄다! ${G.moves}수, ${secs}초${best ? " (최고 기록)" : ""}${xp ? ` +${xp} XP` : ""}`, `🧩 Solved! ${G.moves} moves, ${secs}s${best ? " (best)" : ""}${xp ? ` +${xp} XP` : ""}`), true);
    K.emit("slide", { n, moves: G.moves });
  }
  function render() {
    const card = document.getElementById("card"); if (!card || !G) return;
    const n = G.n, N = n * n;
    if (!card.querySelector(".sp-grid")) {
      card.innerHTML = `<h2>🧩 ${L("풍경 밀기 퍼즐", "Scenery slide puzzle")}</h2><div class="fact sp-st"></div><div class="sp-grid"></div><div class="row"></div>`;
      const row = card.querySelector(".row");
      const a = document.createElement("button"); a.type = "button"; a.className = "ghost"; a.textContent = L("🔀 새로 섞기", "🔀 Reshuffle"); a.onclick = () => { K.closeCard(); setTimeout(() => { start(G ? G.n : 3); card.hidden = false; }, 120); }; row.append(a);
      const h = document.createElement("button"); h.type = "button"; h.className = "ghost sp-nb"; h.onclick = () => { st.nums = !st.nums; save(); render(); }; row.append(h);
      const x = document.createElement("button"); x.type = "button"; x.id = "c-close"; x.textContent = L("닫기", "Close"); x.onclick = () => { G = null; K.closeCard(); }; row.append(x);
    }
    const grid = card.querySelector(".sp-grid"); grid.style.gridTemplateColumns = `repeat(${n},1fr)`;
    if (grid.children.length !== N) { grid.innerHTML = ""; for (let i = 0; i < N; i++) { const b = document.createElement("button"); b.type = "button"; b.className = "sp-t"; b.onclick = () => move(i); grid.append(b); } }
    G.tiles.forEach((t, i) => {
      const b = grid.children[i], blank = t === N - 1 && !G.done;
      b.style.backgroundImage = blank ? "none" : `url(${G.img})`; b.style.backgroundSize = `${n * 100}% ${n * 100}%`;
      b.style.backgroundPosition = `${(t % n) / (n - 1) * 100}% ${Math.floor(t / n) / (n - 1) * 100}%`; b.classList.toggle("blank", blank); b.classList.toggle("ok", !blank && !G.done && t === i); b.textContent = st.nums && !blank && !G.done ? String(t + 1) : "";
    });
    const nb = card.querySelector(".sp-nb"); if (nb) nb.textContent = st.nums ? L("🔢 번호 끄기", "🔢 Hide numbers") : L("🔢 번호 보기", "🔢 Show numbers");
    const okN = G.tiles.filter((t, i) => t === i && t !== N - 1).length;
    card.querySelector(".sp-st").textContent = G.done ? L(`완성! ${G.moves}수`, `Done! ${G.moves} moves`) : L(`${G.moves}수째, 제자리 ${okN}/${N - 1}. 빈칸 옆 조각을 눌러 밀자.`, `Move ${G.moves}, ${okN}/${N - 1} in place. Tap a piece next to the gap to slide it.`);
    card.hidden = false;
  }
  function open() {
    const card = document.getElementById("card"); if (!card) return; G = null;
    card.innerHTML = `<h2>🧩 ${L("풍경 밀기 퍼즐", "Scenery slide puzzle")}</h2><div class="fact">${L("지금 보이는 풍경을 찍어 조각으로 섞는다. 카메라를 예쁜 쪽으로 돌린 뒤 시작하자.", "Snaps the view you're looking at and scrambles it. Turn the camera to a nice spot first.")}</div><div class="fact"><small>${L(`최고 3x3 ${st.best3 || "-"}수, 4x4 ${st.best4 || "-"}수, ${st.n}번 맞춤`, `Best 3x3 ${st.best3 || "-"} moves, 4x4 ${st.best4 || "-"} moves, solved ${st.n} times`)}</small></div><div class="row"></div>`;
    const row = card.querySelector(".row");
    [[3, L("3x3 쉬움", "3x3 easy")], [4, L("4x4 어려움", "4x4 hard")]].forEach(([n, t]) => { const b = document.createElement("button"); b.type = "button"; b.textContent = t; b.onclick = () => { K.closeCard(); setTimeout(() => start(n), 120); }; row.append(b); });
    const x = document.createElement("button"); x.type = "button"; x.id = "c-close"; x.className = "ghost"; x.textContent = L("닫기", "Close"); x.onclick = () => K.closeCard(); row.append(x);
    card.hidden = false;
  }
  K.onBuilt(() => {
    const css = document.createElement("style"); css.textContent = ".sp-t.ok{box-shadow:inset 0 0 0 2px #7ee08f}#hud #card .sp-t{color:#fff;font:700 18px/1 sans-serif;text-shadow:0 0 3px #000,0 0 6px #000}.sp-grid{display:grid;gap:2px;width:min(330px,100%);aspect-ratio:1;margin:8px auto;background:#101820;padding:2px;border-radius:8px}#hud #card .sp-t,.sp-t{min-height:0;padding:0;border:0;border-radius:3px;background-color:#22303e;box-shadow:none;aspect-ratio:1;cursor:pointer}#hud #card .sp-t.blank{background:#101820}"; document.head.append(css);
    if (K.fun) K.fun.add({ id: "slidepuzzle", icon: "🧩", cat: "mini", t: ["풍경 밀기 퍼즐", "Scenery slide puzzle"], d: ["지금 보이는 풍경을 섞어 맞추기", "Unscramble the view in front of you"], fn: open, badge: () => st.n ? `${st.n}` : "" });
  });
  K.slidepuzzle = { open, start, move, solved, get game() { return G; }, get state() { return st; } };
})();
