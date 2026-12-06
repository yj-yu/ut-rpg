/* campus-puddles.js: 비로 땅이 젖으면(KRPG.weather.wet) 길 위에 웅덩이가 생긴다. 웅덩이는 하늘 색(안개 색)을 비춰
   반짝이고(영하면 살얼음), 비가 오는 동안엔 빗방울 동심원이 퍼지며, 마르면 다시 사라진다. 자리는 길을 따라 처음 한 번만 정하고, 내 둘레 것만 그린다(50m 넘게 움직이면 다시 고른다). 모양이 조금씩 다른 납작한 원판 InstancedMesh 하나
   (그리기 호출 1번). 땅이 마르면 숨긴다. API: KRPG.puddles {mesh, count, spots, vis(그리는 웅덩이 [x, z, 너비, 길쭉함, 방향]), ice(언 웅덩이가 보임)} */
(function () {
  "use strict";
  const K = window.KRPG;
  K.onBuilt(function () {
    const T = K.T, D = K.D; if (!D || !K.hAt) return;
    const MAX = K.tier === "low" ? 110 : 220, rx = /^(tertiary|secondary|primary|residential|service|unclassified|living_street|footway|pedestrian|path)$/;
    // 길을 따라 16m마다 후보를 두고 그중 4할쯤에 웅덩이 자리를 정해 둔다(늘 같은 자리). 그리는 것은 내 둘레 170m 안 것만
    const hash = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
    const all = [];
    (D.r || []).forEach((r, ri) => {
      if (!rx.test(r.t) || !r.p) return;
      const half = /^(footway|pedestrian|path)$/.test(r.t) ? .8 : r.t === "service" ? 1.8 : 3;
      for (let i = 1; i < r.p.length; i++) {
        const [ax, az] = r.p[i - 1], [bx, bz] = r.p[i], len = Math.hypot(bx - ax, bz - az); if (len < 2) continue;
        const nx = -(bz - az) / len, nz = (bx - ax) / len;
        for (let s = 8, k = 0; s < len; s += 16, k++) {
          const h = hash(ri * 31 + i, k); if (h > .42) continue;
          const f = s / len, off = (hash(k, ri + i) * 2 - 1) * half * .7, x = ax + (bx - ax) * f + nx * off, z = az + (bz - az) * f + nz * off;
          all.push([x, z, 1.8 + hash(x, z) * 3.2, .45 + hash(z, x) * .45, hash(x + 1, z) * Math.PI]);
        }
      }
    });
    if (!all.length) return;
    // 가장자리가 흐린 둥근 웅덩이 그림
    const cv = document.createElement("canvas"); cv.width = cv.height = 64; const g = cv.getContext("2d");
    const grd = g.createRadialGradient(32, 32, 2, 32, 32, 31); grd.addColorStop(0, "rgba(255,255,255,1)"); grd.addColorStop(.6, "rgba(255,255,255,.85)"); grd.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grd; g.fillRect(0, 0, 64, 64); const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace;
    const mat = new T.MeshBasicMaterial({ map: tex, color: new T.Color(), transparent: true, opacity: 0, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -3 });
    // 비가 오는 동안에는 빗방울 동심원이 웅덩이마다 다른 박자로 퍼진다(웅덩이 픽셀에서만 계산)
    const rip = { uPT: { value: 0 }, uRain: { value: 0 }, uPSky: { value: new T.Color("#8da8c4") }, uPNight: { value: 0 }, uPIce: { value: 0 } };
    mat.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, rip);
      sh.vertexShader = "varying float vPS;\nvarying vec3 vPW;\n" + sh.vertexShader.replace("#include <begin_vertex>", [
        "#include <begin_vertex>",
        "#ifdef USE_INSTANCING",
        " vPS = fract(instanceMatrix[3][0] * 0.37 + instanceMatrix[3][2] * 0.71);",
        " vPW = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;",
        "#else",
        " vPS = 0.0; vPW = (modelMatrix * vec4(transformed, 1.0)).xyz;",
        "#endif"
      ].join("\n"));
      sh.fragmentShader = "varying float vPS; varying vec3 vPW; uniform float uPT; uniform float uRain; uniform vec3 uPSky; uniform float uPNight; uniform float uPIce;\n" + sh.fragmentShader.replace("#include <map_fragment>", [
        "#include <map_fragment>",
        "#ifdef USE_MAP",
        " vec2 rq = (vMapUv - 0.5) * 2.0; float ring = 0.0;",
        " vec3 pv = normalize(cameraPosition - vPW);",
        " float pfr = 0.08 + 0.92 * pow(1.0 - clamp(pv.y, 0.0, 1.0), 4.0);",
        " vec3 pref = mix(uPSky * 0.65, uPSky * 1.25, pfr);",
        " vec3 nightRef = vec3(0.95, 0.68, 0.36) * (0.25 + 0.75 * pfr) * uPNight * (0.55 + 0.45 * sin(vPS * 19.0 + rq.x * 3.0));",
        " diffuseColor.rgb = mix(diffuseColor.rgb * 0.75, pref + nightRef * 0.45, pfr * (1.0 - uPIce * 0.75));",
        " for (int k = 0; k < 3; k++) { float fk = float(k); vec2 c = vec2(fract(vPS * 7.0 + fk * 0.37), fract(vPS * 13.0 + fk * 0.61)) - 0.5;",
        "  float t = fract(uPT * (0.8 + fk * 0.13) + vPS + fk * 0.33); float r = length(rq - c * 0.9);",
        "  ring += (1.0 - smoothstep(0.0, 0.07, abs(r - t * 0.7))) * (1.0 - t); }",
        " diffuseColor.rgb += ring * 0.45 * uRain;",
        "#endif"].join("\n"));
    };
    mat.customProgramCacheKey = () => "puddle-ripples-v2";
    const mesh = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), mat, MAX);
    const M = new T.Matrix4(), Q = new T.Quaternion(), P = new T.Vector3(), S = new T.Vector3(), UP = new T.Vector3(0, 1, 0);
    mesh.name = "puddles"; mesh.renderOrder = 1; mesh.visible = false; mesh.frustumCulled = false; mesh.count = 0;
    K.scene.add(mesh); const state = K.puddles = { mesh, count: 0, spots: all.length, vis: [], ice: false };
    let cx = 1e9, cz = 1e9;
    function place(px, pz) {
      cx = px; cz = pz; let n = 0; state.vis = [];
      for (const [x, z, w, a, yaw] of all) {
        if (n >= MAX) break;
        if (Math.abs(x - px) > 170 || Math.abs(z - pz) > 170) continue;
        state.vis.push([x, z, w, a, yaw]);
        Q.setFromAxisAngle(UP, yaw); P.set(x, K.hAt(x, z) + .1, z); M.compose(P, Q, S.set(w, 1, w * a)); mesh.setMatrixAt(n++, M);
      }
      mesh.count = state.count = n; mesh.instanceMatrix.needsUpdate = true;
    }
    const sky = new T.Color(), dark = new T.Color("#2a333d"), ICE = new T.Color("#c9d6e2");
    let acc = 0;
    (K.onRender || K.onFrame)(function (dt) {
      // 영하면 웅덩이가 살얼음으로 얼어 희뿌옇고 빗방울 동심원도 없다
      const tp = K.weather?.temp, ice = Number.isFinite(tp) && tp <= 0; state.ice = ice && mesh.visible;
      rip.uPT.value += dt; rip.uRain.value = K.weather?.kind === "rain" && !ice ? 1 : 0; rip.uPIce.value = ice ? 1 : 0;
      if ((acc += dt) < .25) return; acc = 0;
      const wet = K.weather?.wet || 0;
      mesh.visible = wet > .35 && !K.inside;
      if (!mesh.visible) return;
      const pp = K.player?.pos; if (pp && Math.hypot(pp.x - cx, pp.z - cz) > 50) place(pp.x, pp.z);
      // 하늘(안개) 색을 비추되 조금 어둡게, 젖을수록 진하게
      sky.copy(K.scene.fog ? K.scene.fog.color : dark); mat.color.copy(dark).lerp(sky, .4); if (ice) mat.color.lerp(ICE, .55);
      rip.uPSky.value.copy(sky);
      rip.uPNight.value = K.skyDome?.material?.uniforms?.uNight?.value || (K.clock?.night ? 1 : 0);
      mat.opacity = Math.min(1, (wet - .35) / .4) * .72;
    });
  });
})();
