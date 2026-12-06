/* campus-cloudshadow.js: 구름 그림자가 땅 위로 천천히 지나간다. 하늘 돔(campus-sky.js)의 구름 양과 바람을 따라
   땅 재질의 햇빛(직사광)만 군데군데 줄인다. 땅 셰이더에 잡음 두 겹을 더할 뿐이라 그리기 호출은 그대로.
   휴대폰 저사양(gfx=low)과 ?sky=flat 에서는 끈다. API: KRPG.cloudShadow {strength} */
(function () {
  "use strict";
  const K = window.KRPG;
  const QS = new URLSearchParams(location.search);
  if (QS.get("sky") === "flat" || QS.get("cloudshadow") === "off") return;
  K.onBuilt(function () {
    const gm = K.ground?.material; if (!gm || K.tier === "low") return;
    const uni = { uCST: { value: 0 }, uCSO: { value: new K.T.Vector2() }, uCSC: { value: .3 }, uCSA: { value: 0 } };
    const prev = gm.onBeforeCompile, prevKey = gm.customProgramCacheKey;
    gm.onBeforeCompile = function (sh, r) {
      prev.call(this, sh, r);
      Object.assign(sh.uniforms, uni);
      sh.vertexShader = "varying vec2 vCSW;\n" + sh.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\n vCSW = (modelMatrix * vec4(transformed, 1.0)).xz;");
      sh.fragmentShader = "varying vec2 vCSW; uniform float uCST; uniform vec2 uCSO; uniform float uCSC; uniform float uCSA;\n" +
        "float csH(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\n" +
        "float csN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(csH(i), csH(i + vec2(1.0, 0.0)), f.x), mix(csH(i + vec2(0.0, 1.0)), csH(i + vec2(1.0, 1.0)), f.x), f.y); }\n" +
        sh.fragmentShader.replace("#include <lights_fragment_end>", [
          "#include <lights_fragment_end>",
          // 구름 하나가 100m 남짓, 바람 따라 흐른다. 구름 양이 많을수록 그늘이 넓다
          " vec2 cp = vCSW / 140.0 + uCSO * 6.0;",
          " float cn = csN(cp) * 0.65 + csN(cp * 2.1 + 5.3) * 0.35; float th = 0.7 - uCSC * 0.45;",
          " reflectedLight.directDiffuse *= 1.0 - uCSA * smoothstep(th, th + 0.08, cn);"
        ].join("\n"));
    };
    gm.customProgramCacheKey = function () { return prevKey.call(this) + "|cloudshadow"; };
    gm.needsUpdate = true;
    const state = K.cloudShadow = { strength: 0 };
    (K.onRender || K.onFrame)(function (dt) {
      const cs = dt * (.5 + 3 * (K.wind?.strength ?? .15)); uni.uCST.value += cs; // 하늘 구름과 같은 빠르기와 방향으로
      uni.uCSO.value.x -= cs * .0127 * (K.wind?.dx ?? .87); uni.uCSO.value.y -= cs * .0127 * (K.wind?.dz ?? .49);
      const su = K.skyDome?.material?.uniforms; if (su) uni.uCSC.value = su.uCover.value;
      // 해가 있을 때만 그늘이 보인다. 비나 눈이 오면 하늘이 다 덮여 따로 그늘이 지지 않는다
      const wx = K.weather?.kind, h = K.clock?.hour ?? 12, sunny = (K.clock?.isDay ?? (h > 6.5 && h < 18.3)) && wx !== "rain" && wx !== "snow" && wx !== "fog";
      state.strength = uni.uCSA.value += ((sunny ? .7 : 0) - uni.uCSA.value) * Math.min(1, dt);
    });
  });
})();
