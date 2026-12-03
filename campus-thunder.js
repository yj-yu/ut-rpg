/* campus-thunder.js: 실제 날씨가 뇌우(Open-Meteo 코드 95, 96, 99)면 10~30초마다 번개가 친다. 하늘과 구름, 땅을 비추는 빛이
   두세 번 깜빡이고, 거리에 따라 1~4초 뒤 천둥이 울린다(campus-audio.js가 "thunder" 이벤트로 소리를 낸다).
   빛 세기 몇 개와 하늘 셰이더 값만 잠깐 올리므로 그리기 호출은 늘지 않는다. 건물 안에서는 조금만 비친다.
   끄기: ?thunder=off. API: KRPG.thunder {flash, strikes, strike()} */
(function () {
  "use strict";
  const K = window.KRPG;
  if (new URLSearchParams(location.search).get("thunder") === "off") return;
  const STORM = [95, 96, 99];
  K.onBuilt(function () {
    const amb = K.scene.children.find(o => o.isAmbientLight), hemi = K.hemi;
    const state = K.thunder = { flash: 0, strikes: 0, strike };
    let wait = 6, pulses = [], t = 0, addH = 0, addA = 0, setH = -1, setA = -1;
    function strike() {
      // 한 번 칠 때 빛이 두세 번 깜빡인다(번개 줄기가 여러 번 오가는 것처럼)
      const n = 2 + (Math.random() < .5 ? 1 : 0); pulses = [];
      for (let i = 0, at = t; i < n; i++, at += .08 + Math.random() * .18) pulses.push([at, .6 + Math.random() * .4]);
      state.strikes++;
      K.emit("thunder", { delay: 1 + Math.random() * 3, power: .6 + Math.random() * .4 });
    }
    K.onFrame(function (dt) {
      t += dt;
      const W = K.weather || {};
      if (STORM.includes(W.code) && (wait -= dt) <= 0) { strike(); wait = 10 + Math.random() * 20; }
      let f = 0; for (const [at, p] of pulses) { const d = t - at; if (d >= 0 && d < .35) f = Math.max(f, p * Math.exp(-d * 14)); }
      if (pulses.length && t - pulses[pulses.length - 1][0] > .4) pulses = [];
      if (K.inside) f *= .25;
      state.flash = f;
      // 시계가 0.25초마다 빛 세기를 다시 정하므로, 내가 더한 몫만 빼고 더한다(시계가 덮어썼으면 그 값이 새 기준)
      if (hemi) { const base = hemi.intensity === setH ? hemi.intensity - addH : hemi.intensity; addH = f * 2.4; hemi.intensity = setH = base + addH; }
      if (amb) { const base = amb.intensity === setA ? amb.intensity - addA : amb.intensity; addA = f * 1.2; amb.intensity = setA = base + addA; }
      const su = K.skyDome?.material?.uniforms;
      if (su && f > 0) { const k = f * .75; su.uHorizon.value.lerp({ r: .85, g: .88, b: 1 }, k); su.uZenith.value.lerp({ r: .6, g: .65, b: .85 }, k * .7); su.uCloudCol.value.lerp({ r: .95, g: .96, b: 1 }, k); }
    });
  });
})();
