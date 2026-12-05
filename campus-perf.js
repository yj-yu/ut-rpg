/* campus-perf.js: 휴대폰과 느린 컴퓨터에서 끊기지 않게 하는 자동 품질 조절.
   차와 사람 수는 줄이지 않는다(멀티플레이가 번호로 맞추므로 모든 기기가 같아야 한다). 대신 그리는 범위를 줄인다.
   1) 시작할 때: 휴대폰이나 ?gfx=low 면 도는 차를 220m 안에서만 그린다(K.trafficRange, vehicles.js가 읽음).
      걷는 사람은 InstancedMesh라 수가 그리기 호출에 거의 영향이 없다.
   2) 노는 동안: 3초마다 실제 화면 갱신 수(rAF)를 재서, 목표(휴대폰 30, 그 밖 45)보다 낮으면 한 단계씩 내린다.
      단계: 화면 해상도 조금 낮추기 → 그림자 끄기 → 해상도 더 낮추기 → 차 그리는 범위 더 줄이기.
      한참 넉넉하면 한 단계씩 되돌린다. 건물은 숨기지 않는다(먼 거리 컬링은 world.js 몫).
   ?perf=off 로 끈다. 자동 테스트(navigator.webdriver)에서는 런타임 조절을 쉰다(?perf=auto 로 강제).
   API: K.perf {level, fps, calls(), set(n)} */
(function () {
  "use strict";
  const K = window.KRPG = window.KRPG || {}, QS = new URLSearchParams(location.search);
  const MODE = (QS.get("perf") || "").toLowerCase();
  const lite = () => K.mobile || K.tier === "low";
  // 1) 처음부터: 휴대폰은 차를 가까운 것만 그린다
  const startRange = () => MODE !== "full" && lite() ? 220 : 0;
  K.trafficRange = startRange();
  if (MODE === "off") return;

  const target = () => Math.min(lite() ? 30 : 45, K.maxFps || 99); // 배터리 아끼기(K.maxFps)로 일부러 낮춘 것은 버거운 걸로 치지 않는다
  let level = 0, base = 1, frames = 0, t0 = 0, fps = 60, calm = 0, told = false;
  function apply() {
    const R = K.renderer; if (!R) return;
    const pr = base * (level >= 3 ? .6 : level >= 1 ? .8 : 1);
    if (Math.abs(R.getPixelRatio() - pr) > .01) R.setPixelRatio(pr);
    if (K.sun) K.sun.castShadow = level < 2 && R.shadowMap.enabled;
    K.trafficRange = level >= 4 ? (lite() ? 150 : 260) : startRange();
  }
  function set(l) { level = Math.max(0, Math.min(4, l)); apply(); K.emit && K.emit("perf", { level, fps }); }
  K.perf = { get level() { return level; }, get fps() { return fps; }, set, calls: () => K.renderer ? K.renderer.info.render.calls : 0, managesPixelRatio: true };

  const auto = MODE === "auto" || !navigator.webdriver;
  function loop(now) {
    requestAnimationFrame(loop);
    if (document.hidden) { t0 = 0; return; }
    if (!t0) { t0 = now; frames = 0; return; }
    frames++;
    if (now - t0 < 3000) return;
    fps = frames * 1000 / (now - t0); t0 = now; frames = 0;
    if (!auto) return;
    const card = document.getElementById("card"); if (card && !card.hidden) return; // 카드 보는 중엔 재지 않음
    if (fps < target() - 3 && level < 4) {
      calm = 0; set(level + 1);
      if (!told) { told = true; K.toast && K.toast(I18N.L("화면이 버거워 보여서 그래픽을 조금 가볍게 했어요.", "Things looked a bit heavy, so graphics were lightened.")); }
    } else if (fps > target() + 20 && level > 0) { if (++calm >= 4) { calm = 0; set(level - 1); } }
    else calm = 0;
  }
  K.onBuilt && K.onBuilt(() => { if (K.renderer) base = K.renderer.getPixelRatio(); setTimeout(() => requestAnimationFrame(loop), 4000); });
})();
