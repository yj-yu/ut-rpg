/* campus-carlights.js: 밤에 차에 불을 켠다. 앞 흰 등 둘, 뒤 붉은 등 둘(카메라를 보는 작은 빛무리), 앞 길바닥에 번지는 불빛 한 장.
   차 모델은 정점 색 재질 하나라 등만 따로 빛나게 할 수 없어서, 등 자리에 InstancedMesh 두 개(그리기 호출 2번)를 얹는다.
   해 질 녘(18시)부터 새벽(6시 반)까지(비구름으로 어두운 날은 낮에도), 내 둘레 250m 안 보이는 차에만. 낮에는 숨긴다.
   차가 속도를 줄이거나 멈춰 서면 뒤 등이 크고 밝아진다(브레이크 등). 브레이크 등은 낮에도 켠다.
   API: KRPG.carLights {lamps, pools, on, braking} */
(function () {
  "use strict";
  const K = window.KRPG;
  K.onBuilt(function () {
    const T = K.T, MAXC = 60;
    // 가운데가 밝고 가장자리로 사라지는 둥근 빛 그림 하나를 등(카메라를 보는 작은 빛무리)과 길바닥 불빛에 같이 쓴다
    const glow = (a0, a1) => { const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d");
      const grd = g.createRadialGradient(32, 32, 1, 32, 32, 31); grd.addColorStop(0, `rgba(255,255,255,${a0})`); grd.addColorStop(.35, `rgba(255,255,255,${a1})`); grd.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = grd; g.fillRect(0, 0, 64, 64); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; };
    const add = map => new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false });
    const lamps = new T.InstancedMesh(new T.PlaneGeometry(.75, .75), add(glow(1, .45)), MAXC * 4);
    const poolMat = add(glow(.32, .16)); poolMat.color.set("#fff0c8"); poolMat.polygonOffset = true; poolMat.polygonOffsetFactor = -2;
    const pools = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), poolMat, MAXC);
    for (const m of [lamps, pools]) { m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.count = 0; m.visible = false; m.frustumCulled = false; K.scene.add(m); }
    lamps.name = "car-lamps"; pools.name = "car-light-pools"; pools.renderOrder = 1;
    const POOL = new T.Color("#fff0c8"), WHITE = new T.Color(1, .97, .85), RED = new T.Color(1, .1, .08), BRAKE = new T.Color(1, .16, .1);
    const M = new T.Matrix4(), Q = new T.Quaternion(), S = new T.Vector3(1, 1, 1), P0 = new T.Vector3(), UP = new T.Vector3(0, 1, 0);
    const state = K.carLights = { lamps, pools, on: false, braking: 0 };
    let acc = 0; const last = new WeakMap();
    function night() {
      const h = K.clock?.hour; if (!Number.isFinite(h)) return !!K.clock?.night;
      // 비구름으로 어두운 날(햇빛 배율 0.6 아래)은 낮에도 불을 켜고 다닌다
      const s = K.clock?.sun; // 해 지기 30분 전부터 해 뜬 뒤 20분까지(철마다 다르다)
      return (s ? h >= s.set - .5 || h < s.rise + .3 : h >= 18 || h < 6.5) || (K.weather?.light ?? 1) < .6;
    }
    K.onFrame(function (dt) {
      acc += dt; if (acc < 1 / 30) return; const step = acc; acc = 0;
      const on = night() && !K.inside; state.on = on;
      pools.visible = on; lamps.visible = !K.inside;
      if (K.inside) return;
      // 젖은 길은 불빛을 더 밝고 길게 되비춘다
      const wet = K.weather?.wet || 0; poolMat.color.copy(POOL).multiplyScalar(1 + .8 * wet);
      const P = K.player?.pos, fleet = K.vehicles?.fleet || []; if (!P) return;
      let nl = 0, np = 0, nb = 0; const CQ = K.camera ? K.camera.quaternion : Q;
      for (const v of fleet) {
        if (np >= MAXC || nl > MAXC * 4 - 4) break;
        if (!v.mesh?.visible || v.exploded || v.mode === "wreck" || v.alt > 2.4) continue;
        const dist = Math.hypot(v.x - P.x, v.z - P.z); if (dist > 250) { last.delete(v); continue; }
        // 속도는 위치 변화로 잰다. 1초에 2m/s 넘게 줄거나, 달리다 멈춰 선 지 3초 안이면 브레이크 등
        const pv = last.get(v), sp = pv ? Math.hypot(v.x - pv.x, v.z - pv.z) / step : 0, sm = pv ? pv.sm + (sp - pv.sm) * Math.min(1, step * 8) : sp;
        const brk = pv ? (sm < pv.sm - 1.5 * step && sm > .3) || (sm < .5 && pv.moved > 0) : false;
        last.set(v, { x: v.x, z: v.z, sm, moved: sm > 3 ? 3 : Math.max(0, (pv?.moved || 0) - step) });
        if (!on && (!brk || dist > 120)) continue;
        if (brk) nb++;
        const L = v.spec?.length || 4.5, W = v.spec?.width || 1.8, y = v.mesh.position.y, fx = Math.sin(v.yaw), fz = Math.cos(v.yaw), rx = Math.cos(v.yaw), rz = -Math.sin(v.yaw);
        const hy = y + Math.min(.75, .2 + L * .1), bike = W < 1;
        for (const [along, col, sz] of on ? [[L / 2 + .12, WHITE, 1], [-L / 2 - .1, brk ? BRAKE : RED, brk ? 1.15 : .7]] : [[-L / 2 - .1, BRAKE, .85]]) {
          for (const sd of bike ? [0] : [-1, 1]) {
            P0.set(v.x + fx * along + rx * sd * W * .36, hy, v.z + fz * along + rz * sd * W * .36);
            M.compose(P0, CQ, S.set(sz, sz, sz)); lamps.setMatrixAt(nl, M); lamps.setColorAt(nl, col); nl++;
          }
        }
        if (!on) continue;
        Q.setFromAxisAngle(UP, v.yaw);
        // 앞 길바닥 불빛(차 앞 4~10m에 길쭉하게)
        const ahead = L / 2 + 3.6 + 1.6 * wet;
        P0.set(v.x + fx * ahead, Math.max(y, K.hAt ? K.hAt(v.x + fx * ahead, v.z + fz * ahead) : y) + .15, v.z + fz * ahead);
        M.compose(P0, Q, S.set(W * 1.9, 1, 6.5 * (1 + .5 * wet))); pools.setMatrixAt(np++, M);
      }
      lamps.count = nl; pools.count = np; state.braking = nb;
      lamps.instanceMatrix.needsUpdate = pools.instanceMatrix.needsUpdate = true;
      if (lamps.instanceColor) lamps.instanceColor.needsUpdate = true;
    });
  });
})();
