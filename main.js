/* main.js: 부팅 순서. campus.json 받기 → 세계 세우기(world.js) → 고리(onBuilt) 실행 → 그리기 시작. */
(function () {
  "use strict";
  const $ = id => document.getElementById(id), L = (a, b) => I18N.L(a, b);
  const prog = (v, m) => { $("loadbar").style.width = v + "%"; if (m) $("loadmsg").textContent = m; try { window.KaistLoading?.progress(v, m); } catch (e) { console.warn(e); } };
  prog(10, L("지도 펴는 중", "Unfolding the map"));
  fetch("campus.json").then(r => { if (!r.ok) throw Error(r.status); return r.json(); }).then(D => {
    try { window.CampusNamesEn?.(D); } catch (e) { console.warn(e); } // 영어 이름 없는 건물에 자동 영어 이름(campus-names-en.js)
    prog(55, L("건물 세우는 중", "Raising buildings"));
    return new Promise(r => requestAnimationFrame(() => setTimeout(() => r(D), 0)));
  }).then(D => {
    const K = KRPG.buildWorld(D, $("view"));
    prog(70, L("캐릭터와 소품 받는 중", "Loading characters and props"));
    // 세계는 로딩 화면 뒤에서 먼저 돌고(begin), 에셋이 다 오면 로딩 화면이 닫히며 들어간다(enter). loading.js finish 참고.
    let started = false;
    const begin = () => { if (!started) { started = true; K.start(); } };
    const enter = () => { begin(); $("loading")?.remove(); $("hud").hidden = false; K.entered = true; window.__g = K; try { K.emit("entered"); } catch (e) { console.warn(e); } /* 테스트와 콘솔 디버그용 */ };
    try { if (window.KaistLoading) window.KaistLoading.finish(enter, begin); else enter(); } catch (e) { console.warn(e); enter(); }
  }).catch(e => { console.error(e); $("loadmsg").textContent = L("지도를 불러오지 못했어요: ", "Could not load the map: ") + e.message; window.KaistLoading?.fail(); });
})();
