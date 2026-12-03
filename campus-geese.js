/* campus-geese.js: 늦가을과 겨울(자연 모듈 달 10~2월) 낮과 해 질 녘에 기러기 떼가 V자로 줄지어 하늘 높이 캠퍼스를 가로지른다.
   몇 분에 한 번(3~7분), 9~15마리가 내 머리 위 70~110m 높이로 지나가며 가까울 때 끼룩 소리(KRPG.audio.blip)를 몇 번 낸다.
   새는 몸통과 두 날개 InstancedMesh 하나(그리기 호출 1번, 지나갈 때만). 날갯짓은 날개 끝을 위아래로 접는 셈. 비, 눈, 짙은 안개, 밤이면 없다.
   끄기: ?geese=off, 시험: ?geese=on 이면 철과 시각을 보지 않고 곧 지나간다. API: KRPG.geese {on, n, passes, honks} */
(function () {
  "use strict";
  const K = window.KRPG;
  const QS = new URLSearchParams(location.search), force = QS.get("geese") === "on";
  if (QS.get("geese") === "off") return;
  K.onBuilt(function () {
    const T = K.T, MAX = 15;
    // 몸통(가운데 가는 마름모)과 날개 두 장. 날개 바깥 꼭짓점은 aTip=1이라 셰이더에서 위아래로 접힌다
    const v = [
      0, 0, .9, .12, 0, 0, 0, 0, -.7, -.12, 0, 0, // 몸통 (머리가 +z)
      .1, 0, .2, 1.1, 0, -.15, .1, 0, -.25, // 오른 날개
      -.1, 0, .2, -1.1, 0, -.15, -.1, 0, -.25 // 왼 날개
    ], tip = [0, 0, 0, 0, 0, 1, 0, 0, 1, 0];
    const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.Float32BufferAttribute(v, 3)); geo.setAttribute("aTip", new T.Float32BufferAttribute(tip, 1));
    geo.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 7, 8, 9]);
    const ph = new Float32Array(MAX); for (let i = 0; i < MAX; i++) ph[i] = Math.random() * 6.283;
    geo.setAttribute("aPh", new T.InstancedBufferAttribute(ph, 1));
    const mat = new T.ShaderMaterial({
      side: T.DoubleSide, uniforms: { uT: { value: 0 }, uCol: { value: new T.Color("#2c2a28") } },
      vertexShader: "attribute float aTip; attribute float aPh; uniform float uT;\n" +
        "void main(){ vec3 p = position; p.y += aTip * sin(uT * 5.5 + aPh) * 0.55; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.0); }",
      fragmentShader: "uniform vec3 uCol; void main(){ gl_FragColor = vec4(uCol, 1.0); }"
    });
    const mesh = new T.InstancedMesh(geo, mat, MAX); mesh.frustumCulled = false; mesh.visible = false; mesh.count = 0; mesh.name = "geese"; K.scene.add(mesh);
    const state = K.geese = { on: false, n: 0, passes: 0, honks: 0 };
    const m4 = new T.Matrix4(), q = new T.Quaternion(), p3 = new T.Vector3(), sc = new T.Vector3(1.4, 1.4, 1.4), UP = new T.Vector3(0, 1, 0);
    let next = force ? 2 : 60 + Math.random() * 120, fly = null, t = 0;
    K.onFrame(function (dt) {
      t += dt; mat.uniforms.uT.value = t;
      const P = K.player?.pos, W = K.weather || {}, h = K.clock?.hour ?? 12, mo = K.nature?.month || new Date().getMonth() + 1;
      if (fly) {
        fly.s += dt * fly.v; const L = fly.L;
        if (fly.s > L) { fly = null; mesh.visible = false; state.on = false; state.n = 0; return; }
        // 무리 가운데: 시작점에서 진행 방향으로, 앞장선 새 뒤로 두 줄(V)이 벌어진다. 줄 끝은 조금씩 흔들린다
        const cx = fly.x0 + fly.dx * fly.s, cz = fly.z0 + fly.dz * fly.s, yaw = Math.atan2(fly.dx, fly.dz);
        q.setFromAxisAngle(UP, yaw);
        for (let i = 0; i < fly.n; i++) {
          const k = Math.ceil(i / 2), side = i % 2 ? 1 : -1, back = k * 2.6, lat = side * k * 2.1;
          const wob = Math.sin(t * .9 + i * 1.7) * .4;
          p3.set(cx - fly.dx * back + fly.dz * (lat + wob), fly.y + Math.sin(t * .7 + i) * .3 - k * .15, cz - fly.dz * back - fly.dx * (lat + wob));
          m4.compose(p3, q, sc); mesh.setMatrixAt(i, m4);
        }
        mesh.instanceMatrix.needsUpdate = true;
        // 머리 위 가까이(수평 90m 안) 올 때 끼룩끼룩
        const d = Math.hypot(cx - P.x, cz - P.z);
        if (d < 90 && (fly.honk -= dt) <= 0) { fly.honk = .5 + Math.random() * 1.4; K.audio?.blip?.(560 + Math.random() * 90, .16, "triangle", .05, 470); state.honks++; }
        return;
      }
      const season = mo >= 10 || mo <= 2, day = h > 7 && h < 18.8;
      const ok = !!P && !K.inside && !["rain", "snow", "fog", "storm"].includes(W.kind) && (force || (season && day));
      if (!ok || (next -= dt) > 0) return;
      next = force ? 25 : 180 + Math.random() * 240;
      // 내 둘레 지나는 곧은 길: 아무 방향에서 와서 내 가까이(0~60m 옆)를 지나 반대편으로
      const a = Math.random() * 6.283, off = (Math.random() - .5) * 120, R = 380, dx = Math.cos(a), dz = Math.sin(a);
      const n = 9 + 2 * ((Math.random() * 4) | 0);
      fly = { x0: P.x - dx * R - dz * off, z0: P.z - dz * R + dx * off, dx, dz, L: R * 2, s: 0, v: 13 + Math.random() * 4, y: (K.hAt ? K.hAt(P.x, P.z) : P.y) + 70 + Math.random() * 40, n, honk: 0 };
      mesh.count = n; mesh.visible = true; state.on = true; state.n = n; state.passes++;
    });
  });
})();
