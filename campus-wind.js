/* campus-wind.js: 바람에 나무 잎 덩어리가 천천히 흔들린다. 나무마다 자리에 따라 박자가 달라 숲이 물결치듯 움직이고,
   비나 눈이 오면 더 세게 흔들린다. 잎 재질의 꼭짓점 셰이더에 몇 줄을 더할 뿐이라 그리기 호출과 CPU 일은 늘지 않는다
   (매 프레임 시간 값 하나만 넘긴다). 실제 바람(campus-weather.js의 windKmh, windDir)을 받으면 세기와 방향을 따른다.
   끄기: ?wind=off. API: KRPG.wind {strength, dx, dz(바람이 불어 가는 쪽, x 동 z 남)} */
(function () {
  "use strict";
  const K = window.KRPG;
  if (new URLSearchParams(location.search).get("wind") === "off") return;
  K.onBuilt(function () {
    const leaf = K.trees?.leaf; if (!leaf) return;
    const uni = { uWindT: { value: 0 }, uWindA: { value: .1 } };
    const mat = leaf.material;
    const prev = mat.onBeforeCompile, base = K.T.Material.prototype.onBeforeCompile;
    const prevKey = mat.customProgramCacheKey, baseKey = K.T.Material.prototype.customProgramCacheKey;
    mat.onBeforeCompile = function (sh, r) {
      if (prev && prev !== base) prev.call(this, sh, r);
      sh.uniforms.uWindT = uni.uWindT; sh.uniforms.uWindA = uni.uWindA;
      sh.vertexShader = "uniform float uWindT; uniform float uWindA;\n" + sh.vertexShader.replace("#include <begin_vertex>", [
        "#include <begin_vertex>",
        "#ifdef USE_INSTANCING",
        " vec2 wp = vec2(instanceMatrix[3][0], instanceMatrix[3][2]);",
        "#else",
        " vec2 wp = vec2(0.0);",
        "#endif",
        // 잎 덩어리 위쪽일수록 많이 움직이고, 바람결은 자리(wp)를 따라 번져 간다
        " float wk = clamp((position.y + 2.4) / 4.8, 0.0, 1.0); float ph = dot(wp, vec2(0.045, 0.031));",
        " transformed.x += sin(uWindT * 1.3 + ph) * uWindA * wk + sin(uWindT * 3.1 + ph * 2.0) * uWindA * 0.25 * wk;",
        " transformed.z += cos(uWindT * 1.05 + ph * 1.3) * uWindA * 0.6 * wk;"
      ].join("\n"));
    };
    mat.customProgramCacheKey = function () {
      return (prevKey && prevKey !== baseKey ? prevKey.call(this) : "") + "|campus-wind";
    };
    mat.needsUpdate = true;
    const state = K.wind = { strength: .1, dx: .87, dz: .49 };
    K.onFrame(function (dt) {
      uni.uWindT.value += dt;
      const W = K.weather || {}, wx = W.kind;
      let want = wx === "rain" || wx === "snow" ? .32 : .1 + .12 * (W.cloud || 0);
      if (Number.isFinite(W.windKmh)) want = Math.max(want * .6, Math.min(.55, .06 + W.windKmh / 45 * .4)); // 초속 12m 넘으면 가장 세게
      if (Number.isFinite(W.windDir)) { const a = W.windDir * Math.PI / 180; state.dx += (-Math.sin(a) - state.dx) * Math.min(1, dt * .5); state.dz += (Math.cos(a) - state.dz) * Math.min(1, dt * .5); }
      state.strength = uni.uWindA.value += (want - uni.uWindA.value) * Math.min(1, dt * .3);
    });
  });
})();
