/* campus-rush.js: 야식 배달 러시. 식당 건물 카드에서 시작하는 시간 제한 놀이.
   90초로 시작해 노란 화살표 빛기둥이 가리키는 건물로 야식을 나른다. 배달할 때마다 거리만큼 시간이 늘고 연속 배달 보너스가 커진다.
   시간이 다 되면 끝, 배달 수가 점수. 걷기든 차든 상관없다. 빛기둥 하나와 칩 하나만 쓴다.
   저장 "<학교id>.rush" {best, runs, total} . API: K.rush {start(B), stop(), state, active} . 이벤트 K.emit("rush", {score, best}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".rush";
  const FOOD_RX = /식당|학생회관|카페|푸드|cafeteria|dining|café|cafe/i;
  let st = { best: 0, runs: 0, total: 0 }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  const bname = B => (I18N.lang === "en" && B.b.en) || B.b.n || L("이름 없는 건물", "Unnamed building");
  const isFood = B => (K.campusFood ? K.campusFood.isFood(B) : false) || B.b.k === "food" || FOOD_RX.test(B.b.n || "") || FOOD_RX.test(B.b.en || "");
  const ORDERS = [["떡볶이", "tteokbokki"], ["치킨", "fried chicken"], ["김밥 세 줄", "three gimbap rolls"], ["컵라면 박스", "a box of cup noodles"], ["샌드위치", "sandwiches"], ["아이스 아메리카노 넷", "four iced americanos"], ["족발", "jokbal"], ["피자 두 판", "two pizzas"], ["붕어빵 한 봉지", "a bag of fish-shaped buns"], ["과일 도시락", "fruit boxes"]];
  const WHO = [["밤샘 중인 연구실", "the lab pulling an all-nighter"], ["동아리 회의", "the club meeting"], ["시험공부 모임", "the study group"], ["축제 준비팀", "the festival crew"], ["조별 과제 팀", "the group project team"], ["야간 근무 중인 분들", "the night-shift staff"]];
  let run = null, beam = null, chip = null, tick = 0;
  const pick = a => a[Math.floor(Math.random() * a.length)];
  function nextTarget() {
    const P = K.player.pos, all = K.buildings.filter(B => B.b.in && B.b.n && B !== run.at);
    let pool = all.filter(B => (d => d > 70 && d < 260)(Math.hypot(B.c[0] - P.x, B.c[1] - P.z)));
    if (!pool.length) pool = all; if (!pool.length) return stop();
    const B = pick(pool), d = Math.hypot(B.c[0] - P.x, B.c[1] - P.z);
    run.B = B; run.at = B; run.order = pick(ORDERS); run.who = pick(WHO);
    run.bonus = Math.max(14, d / (K.vehicles?.active ? 9 : 5.5));
    beam.position.set(B.c[0], K.hAt(B.c[0], B.c[1]) + 20, B.c[1]); beam.visible = true;
    K.toast(L(`🛵 ${bname(B)}의 ${run.who[0]}에게 ${run.order[0]}!`, `🛵 ${run.order[1]} for ${run.who[1]} at ${bname(B)}!`));
  }
  function start(from) {
    if (run) return false;
    if (K.race?.active) { K.toast(L("달리기를 먼저 끝내자.", "Finish the race first.")); return false; }
    if (K.errand?.active) { K.toast(L("하던 심부름부터 끝내자.", "Finish your current errand first.")); return false; }
    run = { left: 90, n: 0, chain: 0, at: from || null, B: null };
    K.toast(L("🛵 야식 배달 러시 시작! 90초 안에 최대한 많이", "🛵 Late-night delivery rush! Deliver as many as you can, 90 seconds on the clock"), true);
    nextTarget(); return true;
  }
  function stop(quiet) {
    if (!run) return;
    const n = run.n; run = null; if (beam) beam.visible = false; if (chip) chip.hidden = true;
    if (quiet) return;
    st.runs++; st.total += n; const best = n > st.best; if (best) st.best = n; save();
    const xp = 10 + n * 15 + (best && n ? 50 : 0);
    K.rpg.addXP(xp, L("배달 러시", "Delivery rush"));
    K.toast(L(`🛵 러시 끝! 배달 ${n}건${best && n ? " 최고 기록!" : ""} +${xp} XP`, `🛵 Rush over! ${n} deliveries${best && n ? ", a new best!" : ""} +${xp} XP`), true);
    K.audio?.tune([[659, 0, .15], [523, 150, .15], [784, 300, .35]]);
    K.emit("rush", { score: n, best });
  }
  function deliver() {
    run.n++; run.chain++; run.left += run.bonus;
    const xp = 8 + 4 * Math.min(run.chain, 6);
    K.rpg.addXP(xp, L("배달", "Delivery"));
    K.toast(L(`✓ 배달 완료 ${run.n}건! +${Math.round(run.bonus)}초 +${xp} XP`, `✓ Delivered (${run.n})! +${Math.round(run.bonus)} s +${xp} XP`), run.chain >= 3);
    K.audio?.blip(880 + run.chain * 80, .12, "triangle", .1, 1320);
    nextTarget();
  }
  K.on("card", ({ B, row }) => {
    if (!row || !B || !B.b.in || run) return;
    const anyFood = K.buildings.some(o => o.b.in && isFood(o));
    if (anyFood ? !isFood(B) : B.b.k !== "club" && B.b.k !== "admin") return;
    const b = document.createElement("button"); b.type = "button";
    b.textContent = L("🛵 야식 배달 러시", "🛵 Delivery rush"); b.title = L(`최고 ${st.best}건`, `Best: ${st.best}`);
    b.onclick = () => { K.closeCard(); start(B); }; row.prepend(b);
  });
  K.onBuilt(() => {
    const T = K.T;
    beam = new T.Mesh(new T.CylinderGeometry(1.6, 1.6, 40, 10, 1, true), new T.MeshBasicMaterial({ color: "#ff9a3c", transparent: true, opacity: .26, depthWrite: false, side: T.DoubleSide }));
    beam.visible = false; beam.name = "rush-beam"; K.scene.add(beam);
    chip = document.createElement("div"); chip.id = "rush-chip"; chip.hidden = true; (document.getElementById("hud") || document.body).append(chip);
    const css = document.createElement("style");
    css.textContent = "#hud #rush-chip{position:fixed;left:50%;top:64px;transform:translateX(-50%);z-index:8;padding:7px 14px;border-radius:999px;background:rgba(18,26,38,.9);color:#ffc98a;font:600 15px/1.2 ui-monospace,Menlo,monospace;pointer-events:none;box-shadow:0 4px 14px rgba(0,0,0,.25)}#hud #rush-chip[hidden]{display:none}#hud #rush-chip.low{color:#ff7a6a}@media (max-width:700px){#hud #rush-chip{top:54px;font-size:13px}}";
    document.head.append(css);
    (K.helpLines = K.helpLines || []).push(L("🛵 식당 건물 카드에서 야식 배달 러시를 시작할 수 있다. 주황 빛기둥 건물로 계속 나르면 시간이 늘어난다.", "🛵 Start a delivery rush from a cafeteria card. Keep delivering to the orange beam to earn more time."));
  });
  K.onFrame((dt, end) => {
    if (!run) return;
    run.left -= dt;
    if (run.left <= 0) return stop();
    if (beam) beam.material.opacity = .2 + .08 * Math.sin(performance.now() / 200);
    if (!end || (tick += dt) < .1) return; tick = 0;
    const P = K.player.pos, B = run.B; if (!B) return;
    if (K.distToBuilding(B, P.x, P.z) < (K.vehicles?.active ? 9 : 6)) return deliver();
    if (chip) {
      const d = Math.round(Math.max(0, K.distToBuilding(B, P.x, P.z)));
      chip.hidden = false; chip.className = run.left < 15 ? "low" : "";
      chip.textContent = `🛵 ${run.n}  ${Math.floor(run.left / 60)}:${String(Math.floor(run.left % 60)).padStart(2, "0")}  ${bname(B)} ${d}m`;
    }
  });
  K.rush = { start, stop, get state() { return st; }, get active() { return run; } };
})();
