/* campus-flock.js: 낮 하늘에 새 떼. 서너 무리가 캠퍼스 위를 천천히 돌며 날고, 무리 안에서도 조금씩 흩어졌다 모인다.
   날갯짓은 날개 폭을 접었다 펴는 것으로 흉내 낸다. 해 뜬 뒤부터 해 지기 전까지, 비나 눈이 오지 않을 때만, 건물 밖에서만.
   V자 날개 모양 InstancedMesh 하나(그리기 호출 1번), 1초에 30번만 고친다. API: KRPG.flock {mesh, on} */
(function () {
  "use strict";
  const K = window.KRPG;
  K.onBuilt(function () {
    const T = K.T, N_FLOCK = K.tier === "low" ? 3 : 4, PER = K.tier === "low" ? 9 : 14;
    // 날개 두 장(V자). 몸 가운데가 원점, 앞이 +z
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute([0, 0, .25, -1, .18, -.15, 0, 0, -.2, 0, 0, .25, 0, 0, -.2, 1, .18, -.15], 3));
    g.computeVertexNormals();
    const mat = new T.MeshBasicMaterial({ color: "#26282c", side: T.DoubleSide, fog: true });
    const mesh = new T.InstancedMesh(g, mat, N_FLOCK * PER);
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage); mesh.frustumCulled = false; mesh.visible = false; mesh.count = 0; mesh.name = "sky-flock";
    K.scene.add(mesh);
    const state = K.flock = { mesh, on: false };
    let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const flocks = [];
    for (let f = 0; f < N_FLOCK; f++) {
      const birds = [];
      for (let i = 0; i < PER; i++) birds.push({ ox: (rnd() - .5) * 14, oy: (rnd() - .5) * 5, oz: (rnd() - .5) * 14, ph: rnd() * 6.28, fr: 7 + rnd() * 4, wob: rnd() * 6.28 });
      flocks.push({ ang: rnd() * 6.28, r: 60 + rnd() * 90, h: 38 + rnd() * 26, sp: (.05 + rnd() * .05) * (rnd() < .5 ? -1 : 1), cx: 0, cz: 0, set: false, birds });
    }
    const M = new T.Matrix4(), Q = new T.Quaternion(), P = new T.Vector3(), S = new T.Vector3(), E = new T.Euler(0, 0, 0, "YXZ");
    let acc = 0, t = 0;
    K.onFrame(function (dt) {
      t += dt; acc += dt; if (acc < 1 / 30) return; const step = acc; acc = 0;
      const h = K.clock?.hour ?? 12, wx = K.weather?.kind, me = K.player?.pos;
      const on = h > 6.3 && h < 18.8 && wx !== "rain" && wx !== "snow" && !K.inside && !!me;
      state.on = mesh.visible = on; if (!on) return;
      let n = 0;
      for (const F of flocks) {
        // 무리 중심은 나를 따라 천천히 옮겨 와서 늘 하늘 어딘가에 보이게 한다(너무 멀어지면 다시 다가온다)
        if (!F.set || Math.hypot(F.cx - me.x, F.cz - me.z) > 320) { F.cx = me.x + (rnd() - .5) * 200; F.cz = me.z + (rnd() - .5) * 200; F.set = true; }
        F.cx += (me.x - F.cx) * step * .01; F.cz += (me.z - F.cz) * step * .01;
        F.ang += F.sp * step;
        const fx = F.cx + Math.cos(F.ang) * F.r, fz = F.cz + Math.sin(F.ang) * F.r, yaw = Math.atan2(-Math.sin(F.ang), Math.cos(F.ang)) + (F.sp > 0 ? 0 : Math.PI);
        const base = (K.hAt ? K.hAt(fx, fz) : 0) + F.h;
        for (const b of F.birds) {
          const w = t * .4 + b.wob;
          P.set(fx + b.ox + Math.sin(w) * 3, base + b.oy + Math.sin(w * 1.3) * 1.5, fz + b.oz + Math.cos(w * .9) * 3);
          const flap = Math.sin(t * b.fr + b.ph), glide = Math.sin(t * .3 + b.ph) > .55; // 가끔은 날개를 편 채 미끄러진다
          E.set(glide ? 0 : flap * .12, yaw + Math.sin(w) * .25, Math.sin(w * .7) * .2); Q.setFromEuler(E);
          M.compose(P, Q, S.set(glide ? 1 : .55 + .45 * Math.abs(flap), glide ? 1 : .4 + flap * 1.2, 1).multiplyScalar(.7)); mesh.setMatrixAt(n++, M);
        }
      }
      mesh.count = n; mesh.instanceMatrix.needsUpdate = true;
    });
  });
})();
