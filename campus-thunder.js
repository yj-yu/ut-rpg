/* campus-thunder.js: 실제 날씨가 뇌우(Open-Meteo 코드 95, 96, 99)면 10~30초마다 번개가 친다. 하늘과 구름, 땅을 비추는 빛이
   두세 번 깜빡이고, 거리에 따라 1~4초 뒤 천둥이 울린다(campus-audio.js가 "thunder" 이벤트로 소리를 낸다).
   빛 세기 몇 개와 하늘 셰이더 값만 잠깐 올린다. 먼 하늘에는 갈라지는 번개 줄기(얇은 띠 메시 하나)가 깜빡일 때만 보인다.
   건물 안에서는 조금만 비친다. 끄기: ?thunder=off. API: KRPG.thunder {flash, strikes, strike(), bolt} */
(function () {
  "use strict";
  const K = window.KRPG;
  if (new URLSearchParams(location.search).get("thunder") === "off") return;
  const STORM = [95, 96, 99];
  K.onBuilt(function () {
    const amb = K.scene.children.find(o => o.isAmbientLight), hemi = K.hemi;
    const T = K.T;
    // 번개 줄기: 하늘 꼭대기에서 땅까지 지그재그로 내려오는 띠와 곁가지 하나. 칠 때마다 모양과 자리를 새로 만든다
    const SEG = 22, BR = 7, NQ = SEG + BR, pos = new Float32Array(NQ * 4 * 3), idx = [];
    for (let i = 0; i < NQ; i++) { const b = i * 4; idx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); }
    const bg = new T.BufferGeometry(); bg.setAttribute("position", new T.BufferAttribute(pos, 3)); bg.setIndex(idx);
    const bm = new T.MeshBasicMaterial({ color: 0xe8eeff, transparent: true, opacity: 0, depthWrite: false, fog: false, toneMapped: false, blending: T.AdditiveBlending, side: T.DoubleSide });
    const bolt = new T.Mesh(bg, bm); bolt.frustumCulled = false; bolt.visible = false; bolt.name = "lightning-bolt"; bolt.renderOrder = -5; K.scene.add(bolt);
    function shape() {
      const c = K.camera.position, a = Math.random() * Math.PI * 2, r = 450 + Math.random() * 450;
      const bx = c.x + Math.cos(a) * r, bz = c.z + Math.sin(a) * r, px = -Math.sin(a), pz = Math.cos(a), top = 240 + Math.random() * 80;
      let q = 0;
      const quad = (x0, y0, z0, x1, y1, z1, w) => { const o = q++ * 12;
        pos.set([x0 - px * w, y0, z0 - pz * w, x0 + px * w, y0, z0 + pz * w, x1 - px * w, y1, z1 - pz * w, x1 + px * w, y1, z1 + pz * w], o); };
      let x = bx, y = top, z = bz, mid = null;
      for (let i = 0; i < SEG; i++) {
        const ny = top * (1 - (i + 1) / SEG), j = (Math.random() - .5) * (Math.random() < .3 ? 40 : 16), nx = x + px * j + (Math.random() - .5) * 8, nz = z + pz * j + (Math.random() - .5) * 8;
        quad(x, y, z, nx, ny, nz, 1.6 - i * .03); if (i === 7) mid = [nx, ny, nz]; x = nx; y = ny; z = nz;
      }
      // 곁가지는 가운데쯤에서 옆으로 갈라져 짧게 끝난다
      [x, y, z] = mid; const side = Math.random() < .5 ? -1 : 1;
      for (let i = 0; i < BR; i++) { const nx = x + px * side * (10 + Math.random() * 14), nz = z + pz * side * (10 + Math.random() * 14), ny = y - 12 - Math.random() * 10; quad(x, y, z, nx, ny, nz, .9 - i * .12); x = nx; y = ny; z = nz; }
      bg.attributes.position.needsUpdate = true;
    }
    const state = K.thunder = { flash: 0, strikes: 0, strike, bolt };
    let wait = 6, pulses = [], t = 0, addH = 0, addA = 0, setH = -1, setA = -1;
    function strike() {
      // 한 번 칠 때 빛이 두세 번 깜빡인다(번개 줄기가 여러 번 오가는 것처럼)
      const n = 2 + (Math.random() < .5 ? 1 : 0); pulses = [];
      for (let i = 0, at = t; i < n; i++, at += .08 + Math.random() * .18) pulses.push([at, .6 + Math.random() * .4]);
      state.strikes++; shape();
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
      bolt.visible = f > .04 && !K.inside; if (bolt.visible) bm.opacity = Math.min(1, f * 1.6);
      // 시계가 0.25초마다 빛 세기를 다시 정하므로, 내가 더한 몫만 빼고 더한다(시계가 덮어썼으면 그 값이 새 기준)
      if (hemi) { const base = hemi.intensity === setH ? hemi.intensity - addH : hemi.intensity; addH = f * 2.4; hemi.intensity = setH = base + addH; }
      if (amb) { const base = amb.intensity === setA ? amb.intensity - addA : amb.intensity; addA = f * 1.2; amb.intensity = setA = base + addA; }
      const su = K.skyDome?.material?.uniforms;
      if (su && f > 0) { const k = f * .75; su.uHorizon.value.lerp({ r: .85, g: .88, b: 1 }, k); su.uZenith.value.lerp({ r: .6, g: .65, b: .85 }, k * .7); su.uCloudCol.value.lerp({ r: .95, g: .96, b: 1 }, k); }
    });
  });
})();
