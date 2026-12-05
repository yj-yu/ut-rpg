/* campus-fxlazy.js: 처음 몇 초에 안 보여도 되는 작은 생물, 날씨 효과(새 떼, 나비, 반딧불, 오리, 다람쥐, 발자국, 물튀김, 고드름 등 29개, 약 145KB)를 세계가 세워진 뒤에 받는다.
   첫 화면 내려받기 양을 줄이려고 index.html에서 빼고 여기 목록으로 옮겼다(2026-12-05). campus-funlazy.js와 같은 방법: onBuilt 뒤 쉬는 틈(늦어도 1초)에 순서대로 <script>를 붙이고,
   K.onBuilt를 바로 실행으로 바꿔서 늦게 온 모듈도 장면에 자기 것을 더한다. 여기 넣는 모듈은 onBuilt, onFrame만 쓰고 다른 모듈이 부팅 때 읽지 않아야 한다(K.이름을 다른 파일이 쓰면 넣지 않는다).
   하늘(campus-sky 계열), 날씨 본체, 자연(campus-nature), 소리처럼 다른 모듈이 기대는 것은 넣지 않는다. API: K.fxlazy {list, done, ready(Promise)} . */
(function () {
  "use strict";
  const K = window.KRPG;
  const LIST = ["campus-birdcalls.js", "campus-puddlesplash.js", "campus-snowdrop.js", "campus-lensdrops.js", "campus-flock.js", "campus-breath.js", "campus-footprints.js", "campus-spray.js", "campus-fireflies.js", "campus-blobs.js", "campus-splash.js", "campus-falling.js", "campus-plane.js", "campus-steam.js", "campus-moths.js", "campus-dew.js", "campus-icicles.js", "campus-snowmen.js", "campus-pondlife.js", "campus-ducks.js", "campus-squirrels.js", "campus-motes.js", "campus-kites.js", "campus-pondmist.js", "campus-eavesdrip.js", "campus-whirl.js", "campus-geese.js", "campus-redflies.js", "campus-butterflies.js"];
  let res; const ready = new Promise(r => res = r);
  const api = K.fxlazy = { list: LIST, done: false, ready };
  function load() {
    const run = fn => { try { fn(K); } catch (e) { console.error(e); } };
    K.onBuilt = run; // 이미 세워진 뒤라 바로 실행
    let left = LIST.length;
    const fin = () => { if (--left <= 0 && !api.done) { api.done = true; res(); } };
    for (const f of LIST) { const s = document.createElement("script"); s.src = f; s.async = false; s.onload = fin; s.onerror = () => { console.warn("fxlazy", f); fin(); }; document.head.append(s); }
  }
  K.onBuilt(() => { const go = () => setTimeout(load, 0); if (window.requestIdleCallback) requestIdleCallback(go, { timeout: 1000 }); else setTimeout(go, 300); });
})();
