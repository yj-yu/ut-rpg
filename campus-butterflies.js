/* campus-butterflies.js: 봄부터 초가을(자연 모듈 달 4~9월) 맑은 낮(9~17시)에 꽃밭(KRPG.nature.flowerList) 둘레를 나비가 팔랑팔랑 난다.
   배추흰나비, 노랑나비, 주홍 나비 세 가지 색. 가끔 꽃에 앉아 날개를 천천히 접었다 편다. 꽃이 없으면 잔디 위를 난다.
   날개 두 장 모양 하나를 InstancedMesh로(휴대폰 5, 그 밖 10마리, 그리기 호출 1번). 날갯짓은 가로 크기를 줄였다 늘려 흉내 낸다.
   비, 눈, 안개, 센 바람(KRPG.wind 0.45 넘음), 건물 안이면 없다. 끄기: ?butterflies=off, 시험: ?butterflies=on 이면 철과 시각을 보지 않는다.
   API: KRPG.butterflies {on, n, sitting} */
(function () {
  "use strict";
  const K = window.KRPG, QS = new URLSearchParams(location.search), force = QS.get("butterflies") === "on";
  if (QS.get("butterflies") === "off") return;
  K.onBuilt(function () {
    const T = K.T, N = K.mobile || K.tier === "low" ? 5 : 10;
    // 날개 두 장(몸통 쪽이 좁은 사다리꼴 둘), 가운데가 x=0
    const g = new T.BufferGeometry(), v = [];
    const wing = sgn => { const a = [0, 0, .02], b = [sgn * .16, 0, .1], c = [sgn * .14, 0, -.06], d = [0, 0, -.04]; v.push(...a, ...b, ...c, ...a, ...c, ...d); };
    wing(1); wing(-1); g.setAttribute("position", new T.Float32BufferAttribute(v, 3)); g.computeVertexNormals();
    const mesh = new T.InstancedMesh(g, new T.MeshBasicMaterial({ side: T.DoubleSide }), N);
    mesh.frustumCulled = false; mesh.visible = false; mesh.name = "butterflies"; K.scene.add(mesh);
    const COL = ["#f4f3ea", "#f3dc5a", "#e8893a"].map(c => new T.Color(c));
    const bf = Array.from({ length: N }, (_, i) => { mesh.setColorAt(i, COL[i % 3]); return { x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: 0, hx: 0, hz: 0, wait: 0, sit: 0, ok: false, ph: Math.random() * 6, yaw: 0 }; });
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    const state = K.butterflies = { on: false, n: 0, sitting: 0 };
    const m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), sc = new T.Vector3(), ps = new T.Vector3();
    const gy = (x, z, P) => K.hAt ? K.hAt(x, z) : P.y;
    function home(P) {
      // 내 둘레 6~35m 꽃 하나(없으면 잔디)
      const fl = K.nature?.flowerList || [];
      for (let k = 0; k < 14 && fl.length; k++) { const f = fl[(Math.random() * fl.length) | 0]; if (Math.abs(f.x - P.x) < 35 && Math.abs(f.z - P.z) < 35) return [f.x, f.z, true]; }
      for (let k = 0; k < 10; k++) { const a = Math.random() * 6.283, r = 6 + Math.random() * 28, x = P.x + Math.cos(a) * r, z = P.z + Math.sin(a) * r; if (K.nature?.landAt?.(x, z) === 1) return [x, z, false]; }
      return null;
    }
    let t = 0;
    K.onFrame(function (dt) {
      t += dt;
      const P = K.player?.pos, W = K.weather || {}, h = K.clock?.hour ?? 12, mo = K.nature?.month || new Date().getMonth() + 1;
      const on = !!P && !K.inside && (force || (mo >= 4 && mo <= 9 && h >= 9 && h < 17 && !["rain", "snow", "fog", "storm"].includes(W.kind) && (K.wind?.strength ?? .1) < .45));
      state.on = on; if (!on) { if (mesh.visible) mesh.visible = false; state.n = 0; return; }
      let n = 0, sitting = 0;
      for (let i = 0; i < N; i++) {
        const b = bf[i];
        if (!b.ok || Math.abs(b.x - P.x) > 50 || Math.abs(b.z - P.z) > 50) { const s = home(P); if (!s) { b.ok = false; continue; } b.hx = s[0]; b.hz = s[1]; b.x = s[0]; b.z = s[1]; b.y = gy(s[0], s[1], P) + 1; b.tx = b.x; b.ty = b.y; b.tz = b.z; b.ok = true; b.wait = 0; }
        if (b.sit > 0) b.sit -= dt;
        else if ((b.wait -= dt) <= 0) {
          // 집(꽃) 둘레 3m 안을 이리저리, 다섯에 하나는 꽃에 내려앉는다
          if (Math.random() < .2) { b.tx = b.hx + (Math.random() - .5) * .6; b.tz = b.hz + (Math.random() - .5) * .6; b.ty = gy(b.tx, b.tz, P) + .35; b.wait = 1.2; b.land = true; }
          else { const a = Math.random() * 6.283, r = Math.random() * 3; b.tx = b.hx + Math.cos(a) * r; b.tz = b.hz + Math.sin(a) * r; b.ty = gy(b.tx, b.tz, P) + .6 + Math.random() * 1.6; b.wait = .35 + Math.random() * .7; b.land = false; }
        }
        if (b.land && b.sit <= 0 && Math.abs(b.x - b.tx) + Math.abs(b.z - b.tz) + Math.abs(b.y - b.ty) < .06) { b.sit = 2 + Math.random() * 4; b.land = false; b.wait = 0; }
        const k = Math.min(1, dt * 2.6), dx = b.tx - b.x, dz = b.tz - b.z;
        if (b.sit <= 0) { b.x += dx * k; b.z += dz * k; b.y += (b.ty - b.y) * k; if (Math.abs(dx) + Math.abs(dz) > .02) b.yaw = Math.atan2(dx, dz); }
        // 날갯짓: 날 때 빠르게(위아래로 조금 출렁), 앉으면 천천히 접었다 편다
        const sit = b.sit > 0, fl = sit ? .14 + .3 * (.5 + .5 * Math.sin(t * 1.6 + b.ph)) : .15 + .85 * Math.abs(Math.sin(t * 16 + b.ph));
        if (sit) sitting++;
        ps.set(b.x, b.y + (sit ? 0 : Math.sin(t * 8 + b.ph) * .06), b.z); e.set(sit ? 0 : -.25, b.yaw, 0); q.setFromEuler(e); sc.set(fl, 1, 1);
        mesh.setMatrixAt(n++, m4.compose(ps, q, sc));
        if (n - 1 !== i) mesh.setColorAt(n - 1, COL[i % 3]);
      }
      mesh.count = n; state.n = n; state.sitting = sitting; mesh.visible = n > 0;
      if (n) { mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; }
    });
  });
})();
