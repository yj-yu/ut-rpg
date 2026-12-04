/* campus-birdcalls.js: 숲(KRPG.nature.landAt 2) 가까이에서 들리는 철과 시각 따라 다른 새 소리. 소리만 내고 그리지 않는다(그리기 호출 0).
   아침(해 뜬 뒤~10시) 나무 둘레: 까치 "깍깍깍"(하루 처음 들으면 "반가운 손님이 오려나" 알림 한 번).
   밤(해 지고 1시간 뒤~새벽 4시) 숲 40m 안: 늦봄과 여름(5~8월)은 소쩍새 "소쩍, 소쩍"(몇 번 되풀이), 그 밖 철은 부엉이 "부엉, 부엉".
   소리는 KRPG.audio.blip(🔊 끄기, 효과음 따름). 비, 눈, 건물 안이면 없다. 끄기: ?birdcalls=off, 시험: ?birdcalls=on 이면 숲과 시각을 보지 않는다.
   API: KRPG.birdcalls {last, n} */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), QS = new URLSearchParams(location.search), force = QS.get("birdcalls") === "on";
  if (QS.get("birdcalls") === "off") return;
  const state = K.birdcalls = { last: "", n: 0 };
  const play = (seq) => seq.forEach(([f, at, d, ty, v, sl]) => setTimeout(() => K.audio?.blip?.(f, d, ty, v, sl), at));
  // 까치: 거칠고 짧은 소리 서너 번
  const magpie = () => { const n = 3 + (Math.random() * 3 | 0), s = []; for (let i = 0; i < n; i++) s.push([1450 + Math.random() * 200, i * 170, .07, "square", .018, 1150]); play(s); };
  // 소쩍새: "소-쩍" 두 음(높고 짧게, 조금 낮게), 2초 남짓 간격으로 몇 번
  const scops = () => { const n = 3 + (Math.random() * 3 | 0), s = []; for (let i = 0; i < n; i++) { const t = i * 2200; s.push([1150, t, .12, "sine", .05, 1080], [930, t + 260, .2, "sine", .05, 880]); } play(s); };
  // 부엉이: 낮게 "부-엉" 두 번
  const owl = () => play([[330, 0, .3, "sine", .07, 300], [300, 420, .45, "sine", .07, 270], [330, 1700, .3, "sine", .06, 300], [300, 2120, .45, "sine", .06, 270]]);
  K.onBuilt(function () {
    let scan = 0, wood = 1e9, next = force ? 2 : 15 + Math.random() * 20;
    K.onFrame(function (dt) {
      const P = K.player?.pos; if (!P || K.inside) return;
      const W = K.weather || {}; if (W.kind === "rain" || W.kind === "snow" || W.kind === "storm") return;
      // 숲까지 거리: 2초마다 내 둘레 몇 점(10~60m)을 훑는다
      if ((scan -= dt) <= 0) { scan = 2; wood = 1e9; const la = K.nature?.landAt; if (la) for (const r of [0, 12, 25, 40, 60]) for (let k = 0; k < (r ? 8 : 1); k++) { const a = k / 8 * 6.283; if (la(P.x + Math.cos(a) * r, P.z + Math.sin(a) * r) === 2) { wood = Math.min(wood, r); } } }
      if ((next -= dt) > 0) return;
      const h = K.clock?.hour ?? 12, st = K.clock?.sun, rise = st ? st.rise : 6.5, set = st ? st.set : 18.5, mo = K.nature?.month || new Date().getMonth() + 1;
      const night = h >= set + 1 || h < 4, morning = h >= rise && h < 10;
      if (force || (night && wood <= 40)) {
        next = 20 + Math.random() * 40;
        if (mo >= 5 && mo <= 8) { scops(); state.last = "scops"; } else { owl(); state.last = "owl"; } state.n++;
      } else if (morning && wood <= 60) {
        next = 25 + Math.random() * 35; magpie(); state.last = "magpie"; state.n++;
        const key = (window.SCHOOL?.id || "campus") + ".magpie", day = new Date().toDateString(); let last = ""; try { last = localStorage.getItem(key) || ""; } catch (e) {}
        if (last !== day) { try { localStorage.setItem(key, day); } catch (e) {} K.toast?.(L("🐦 아침 까치 소리. 반가운 손님이 오려나", "🐦 A magpie chatters in the morning. In Korea, that means a welcome guest is coming")); }
      } else next = 8;
    });
  });
})();
