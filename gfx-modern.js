/* gfx-modern.js — 전 캠퍼스 RPG 공용 경량 최신 그래픽 향상 모듈 (window.GfxModern)
   gwanak-rpg(window.__g)와 전국 국립대/KAIST/UOS(window.KRPG) 어느 레포에나 <script src="gfx-modern.js"></script>
   한 줄로 그대로 붙여 쓸 수 있다. 드로우콜 +0, 셰이더 끊김 없음.
   1) 네이티브 AgX 필름 톤매핑 (Three.js r150+, 노을/조명/벚꽃 하이라이트 색 번짐 개선, 비용 0ms)
   2) 비등방성 필터링(Anisotropy) 자동 최적화 — 도로/바닥/외벽 비스듬한 시야 흐림 제거 (프레임당 소량 분산 처리)
   3) 표준 PBR 재질(MeshStandardMaterial) 스페큘러 안티에일리어싱(fwidth 기반 미세 거칠기 보정, 기존 커스텀 셰이더 비침범)
   4) 공용 레포용 그림자 텍셀 스냅 안정화 (render.js가 없는 레포에서 이동 시 그림자 떨림 제거)
   5) 무중단 동적 해상도 스케일링(DRS) — render.js가 없는 레포에서 프레임 저하 시 셰이더 재컴파일 없이 부드럽게 방어
   ?gfxmod=0 끄기, ?drs=0 DRS만 끄기. API: window.GfxModern = {version, ready, stats(), setEnabled(b)} */
(function () {
  "use strict";
  if (window.GfxModern) return;
  const QS = new URLSearchParams(location.search);
  const OFF = QS.get("gfxmod") === "0" || QS.get("gfx") === "0" || QS.get("gfx") === "off";
  const NO_FOG = QS.get("fog") === "0";
  const NO_IBL = QS.get("ibl") === "0";
  const MOBILE = !!window.__isMobile || Math.min(innerWidth, innerHeight) < 760 || /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent || "");

  const ST = {
    version: "1.0.0",
    engine: "unknown",
    agx: false,
    anisoMax: 1,
    anisoUpgraded: 0,
    specAAPatched: 0,
    shadowSnap: false,
    drsActive: false,
    drsScale: 1,
    fogActive: false,
    envSize: 0,
    envBakes: 0,
    errors: 0,
  };

  // Shared plain objects (not THREE.Vector/Color) so UniformsUtils.clone/merge shares by reference
  const FOG_A = { x: 0, y: 0.00028, z: 1 / 170, w: 0 };       // x:enable, y:density, z:1/scaleH, w:baseY
  const FOG_B = { x: 0, y: 1, z: 0, w: 0 };                    // xyz:sunDir, w:mieStrength
  const FOG_SUN = { x: 1, y: 0.85, z: 0.65 };                  // linear RGB sun-side haze

  const API = (window.GfxModern = {
    version: ST.version,
    off: OFF,
    ready: false,
    enabled: !OFF,
    fogUniforms: { gmFogA: FOG_A, gmFogB: FOG_B, gmSunHaze: FOG_SUN },
    stats: () => Object.assign({}, ST, { ready: API.ready, enabled: API.enabled }),
    setEnabled(on) {
      API.enabled = !!on;
      if (!API.enabled) {
        FOG_A.x = 0;
        ST.fogActive = false;
        if (ST.drsActive && DRS.basePR && DRS.renderer) {
          DRS.scale = 1;
          DRS.renderer.setPixelRatio(DRS.basePR);
          ST.drsScale = 1;
        }
      }
    },
  });
  if (OFF) return;

  (function patchFogChunks() {
    const T = window.THREE;
    if (!T || NO_FOG || !T.ShaderChunk || !T.ShaderChunk.fog_fragment) return;
    const C = T.ShaderChunk;
    // Yield cleanly if gwanak-rpg/render.js (gwFogA) or a prior patch (gmFogA) already patched fog
    if (C.fog_fragment.indexOf("gwFogA") >= 0 || C.fog_fragment.indexOf("gmFogA") >= 0) return;
    C.fog_pars_vertex = "#ifdef USE_FOG\n\tvarying float vFogDepth;\n\tvarying vec3 vFogW;\n#endif";
    C.fog_vertex = "#ifdef USE_FOG\n\tvFogDepth = - mvPosition.z;\n\tvFogW = vec3( dot( viewMatrix[0].xyz, mvPosition.xyz ), dot( viewMatrix[1].xyz, mvPosition.xyz ), dot( viewMatrix[2].xyz, mvPosition.xyz ) );\n#endif";
    C.fog_pars_fragment = [
      "#ifdef USE_FOG",
      "\tuniform vec3 fogColor;",
      "\tvarying float vFogDepth;",
      "\tvarying vec3 vFogW;",
      "\tuniform vec4 gmFogA;",
      "\tuniform vec4 gmFogB;",
      "\tuniform vec3 gmSunHaze;",
      "\t#ifdef FOG_EXP2",
      "\t\tuniform float fogDensity;",
      "\t#else",
      "\t\tuniform float fogNear;",
      "\t\tuniform float fogFar;",
      "\t#endif",
      "#endif"
    ].join("\n");
    C.fog_fragment = `#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	vec3 gmFC = fogColor;
	if ( gmFogA.x > 0.5 ) {
		float gmD = length( vFogW );
		vec3 gmDir = vFogW / max( gmD, 0.001 );
		float gmB = gmFogA.z;
		float gmDy = gmDir.y * gmD * gmB;
		float gmHf = exp( - max( cameraPosition.y - gmFogA.w, 0.0 ) * gmB ) * ( abs( gmDy ) > 0.0001 ? ( 1.0 - exp( - gmDy ) ) / gmDy : 1.0 );
		float gmEf = 1.0 - exp( - gmFogA.y * gmD * gmHf );
		float gmS = max( dot( gmDir, gmFogB.xyz ), 0.0 );
		float gmMie = gmFogB.w * ( pow( gmS, 2.5 ) * 0.32 + pow( gmS, 10.0 ) * 0.68 );
		vec3 gmSunOut = linearToOutputTexel( vec4( gmSunHaze, 1.0 ) ).rgb;
		gmFC = mix( fogColor, gmSunOut, clamp( gmMie, 0.0, 1.0 ) );
		float gmVal = smoothstep( 52.0, -4.0, cameraPosition.y + vFogW.y ) * smoothstep( 85.0, 420.0, gmD ) * ( 0.05 + 0.10 * gmFogB.w );
		fogFactor = clamp( max( fogFactor, gmEf ) + gmVal * ( 1.0 - fogFactor ), 0.0, 1.0 );
		float gmLum = dot( gl_FragColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) );
		gl_FragColor.rgb = mix( gl_FragColor.rgb, vec3( gmLum ), fogFactor * 0.20 );
	}
	gl_FragColor.rgb = mix( gl_FragColor.rgb, gmFC, fogFactor );
#endif`;
    const addU = (u) => {
      u.gmFogA = { value: FOG_A };
      u.gmFogB = { value: FOG_B };
      u.gmSunHaze = { value: FOG_SUN };
    };
    addU(T.UniformsLib.fog);
    for (const k in T.ShaderLib) {
      const u = T.ShaderLib[k] && T.ShaderLib[k].uniforms;
      if (u && u.fogColor) addU(u);
    }
  })();

  const DRS = {
    on: QS.get("drs") !== "0" && !navigator.webdriver,
    renderer: null,
    basePR: 1,
    scale: 1,
    ema: 16.7,
    bad: 0,
    good: 0,
    last: 0,
    prevT: 0,
  };

  const seenTex = new WeakSet();
  const seenMat = new WeakSet();

  function upgradeTexture(tex, targetAniso) {
    if (!tex || seenTex.has(tex)) return false;
    seenTex.add(tex);
    if (!tex.isTexture || tex.isDataTexture || tex.isDepthTexture || tex.isRenderTargetTexture || tex.isCubeTexture) return false;
    if (tex.generateMipmaps === false) return false;
    const cur = tex.anisotropy || 1;
    if (cur >= targetAniso) return false;
    tex.anisotropy = targetAniso;
    tex.needsUpdate = true;
    ST.anisoUpgraded++;
    return true;
  }

  // 기존 onBeforeCompile 훅이 없는 순수 MeshStandardMaterial에만 경량 스페큘러 AA(Toksvig/Kaplanyan 근사)를 덧붙인다.
  function patchSpecAA(mat, T) {
    if (!mat || seenMat.has(mat)) return false;
    seenMat.add(mat);
    if (!mat.isMeshStandardMaterial || mat.userData?.gfxSpecAA || mat.userData?.nlHook) return false;
    const baseCompile = T.Material.prototype.onBeforeCompile;
    if (mat.onBeforeCompile && mat.onBeforeCompile !== baseCompile) return false;
    mat.userData = mat.userData || {};
    mat.userData.gfxSpecAA = 1;
    const prevKey = mat.customProgramCacheKey;
    const baseKey = T.Material.prototype.customProgramCacheKey;
    mat.onBeforeCompile = function (sh) {
      // normal 은 normal_fragment_begin 에서 생기므로 roughnessmap 자리 대신 normal_fragment_maps 뒤에 넣는다(roughnessFactor 는 그 앞에서 이미 정해짐)
      if (sh.fragmentShader.indexOf("#include <normal_fragment_maps>") < 0 || sh.fragmentShader.indexOf("#include <roughnessmap_fragment>") < 0) return;
      sh.fragmentShader = sh.fragmentShader.replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
        {
          vec3 gmDx = dFdx( normal );
          vec3 gmDy = dFdy( normal );
          float gmVar = clamp( max( dot( gmDx, gmDx ), dot( gmDy, gmDy ) ), 0.0, 0.25 );
          roughnessFactor = clamp( sqrt( roughnessFactor * roughnessFactor + gmVar * 0.35 ), 0.04, 1.0 );
        }`
      );
    };
    mat.customProgramCacheKey = function () {
      return (prevKey && prevKey !== baseKey ? prevKey.call(this) : "") + "|gmSpecAA2";
    };
    mat.needsUpdate = true;
    ST.specAAPatched++;
    return true;
  }

  function scanScene(scene, T, targetAniso, budget) {
    if (!scene || !API.enabled) return;
    let ops = 0;
    const stack = [scene];
    while (stack.length && ops < budget) {
      const obj = stack.pop();
      if (!obj) continue;
      if (obj.children && obj.children.length) {
        for (let i = obj.children.length - 1; i >= 0; i--) stack.push(obj.children[i]);
      }
      const ms = obj.material;
      if (!ms) continue;
      const list = Array.isArray(ms) ? ms : [ms];
      for (let i = 0; i < list.length && ops < budget; i++) {
        const m = list[i];
        if (!m) continue;
        if (m.map && upgradeTexture(m.map, targetAniso)) ops++;
        if (m.normalMap && upgradeTexture(m.normalMap, targetAniso)) ops++;
        if (m.roughnessMap && upgradeTexture(m.roughnessMap, targetAniso)) ops++;
        if (patchSpecAA(m, T)) ops++;
      }
    }
  }

  function installShadowSnap(sun, renderer, hostScene, T) {
    if (!sun || !sun.shadow || !sun.shadow.camera || !renderer) return;
    const V_UP = new T.Vector3(0, 1, 0);
    const V_FW = new T.Vector3();
    const V_RT = new T.Vector3();
    const V_U2 = new T.Vector3();
    const V_CTR = new T.Vector3();
    const origRender = renderer.render.bind(renderer);
    renderer.render = function (scene, cam) {
      if (scene === hostScene && API.enabled && sun.castShadow && sun.shadow.camera.isOrthographicCamera && (renderer.shadowMap.autoUpdate || renderer.shadowMap.needsUpdate)) {
        const sc = sun.shadow.camera;
        const size = Math.max(1, sun.shadow.mapSize.x || 1024);
        const span = Math.abs(sc.right - sc.left);
        if (span > 1) {
          V_FW.subVectors(sun.position, sun.target.position);
          const dist = V_FW.length();
          if (dist > 1) {
            V_FW.multiplyScalar(1 / dist);
            V_RT.crossVectors(V_UP, V_FW);
            if (V_RT.lengthSq() < 1e-6) V_RT.set(1, 0, 0);
            V_RT.normalize();
            V_U2.crossVectors(V_FW, V_RT);
            const texel = span / size;
            V_CTR.copy(sun.target.position);
            const a = Math.round(V_CTR.dot(V_RT) / texel) * texel;
            const b = Math.round(V_CTR.dot(V_U2) / texel) * texel;
            const c = V_CTR.dot(V_FW);
            V_CTR.copy(V_RT).multiplyScalar(a).addScaledVector(V_U2, b).addScaledVector(V_FW, c);
            sun.target.position.copy(V_CTR);
            sun.position.copy(V_CTR).addScaledVector(V_FW, dist);
            sun.target.updateMatrixWorld();
          }
          if (sun.shadow.normalBias === 0) sun.shadow.normalBias = 0.025;
        }
      }
      return origRender(scene, cam);
    };
    ST.shadowSnap = true;
  }

  function hasExternalPixelRatioScaler(host) {
    const p = (host && host.perf) || (window.KRPG && window.KRPG.perf);
    return !!(p && p.managesPixelRatio !== false);
  }

  function startDRS(renderer, host) {
    if (!DRS.on || !renderer || hasExternalPixelRatioScaler(host)) return;
    DRS.renderer = renderer;
    DRS.basePR = renderer.getPixelRatio() || 1;
    ST.drsActive = true;
    function tick(now) {
      if (hasExternalPixelRatioScaler(host)) {
        if (DRS.scale !== 1) renderer.setPixelRatio(DRS.basePR);
        ST.drsActive = false;
        DRS.scale = 1;
        ST.drsScale = 1;
        return;
      }
      requestAnimationFrame(tick);
      if (!API.enabled || document.hidden) {
        DRS.prevT = 0;
        return;
      }
      if (!DRS.prevT) {
        DRS.prevT = now;
        return;
      }
      const rdt = Math.min(0.25, (now - DRS.prevT) / 1000);
      DRS.prevT = now;
      const ms = rdt * 1000;
      if (ms > 120) return;
      DRS.ema = DRS.ema * 0.92 + ms * 0.08;
      if (DRS.ema > 23) {
        DRS.bad += rdt;
        DRS.good = 0;
      } else if (DRS.ema < 15.5) {
        DRS.good += rdt;
        DRS.bad = 0;
      } else {
        DRS.bad = Math.max(0, DRS.bad - rdt * 0.5);
        DRS.good = Math.max(0, DRS.good - rdt * 0.5);
      }
      if (now - DRS.last < 1400) return;
      let next = DRS.scale;
      if (DRS.bad >= 1.8 && DRS.scale > 0.72) next = Math.max(0.72, Math.round((DRS.scale - 0.08) * 100) / 100);
      else if (DRS.good >= 3.5 && DRS.scale < 1) next = Math.min(1, Math.round((DRS.scale + 0.06) * 100) / 100);
      if (next !== DRS.scale) {
        DRS.scale = next;
        ST.drsScale = next;
        DRS.bad = DRS.good = 0;
        DRS.last = now;
        renderer.setPixelRatio(Math.max(0.6, DRS.basePR * next));
      }
    }
    requestAnimationFrame(tick);
  }

  function findHost() {
    const g = window.__g;
    if (g && g.renderer && g.scene && g.camera) return { host: g, engine: window.KRPG === g ? "krpg" : "gwanak" };
    const k = window.KRPG;
    if (k && k.renderer && k.scene && k.camera) return { host: k, engine: "krpg" };
    return null;
  }

  function envCubeSize(host) {
    const t = (host.tier || (MOBILE ? "low" : "mid")).toLowerCase();
    return t === "high" ? 128 : t === "low" ? 32 : 64;
  }

  function envSupportsHalfFloat(R, T) {
    return !!(R.capabilities && R.capabilities.isWebGL2 && T.HalfFloatType &&
      (R.extensions.has("EXT_color_buffer_float") || R.extensions.has("EXT_color_buffer_half_float")));
  }

  function install(found) {
    const T = window.THREE;
    if (!T) return;
    const { host, engine } = found;
    const R = host.renderer;
    const scene = host.scene;
    ST.engine = engine;

    // 1) 네이티브 AgX 필름 톤매핑 (Three.js r150+)
    if (T.AgXToneMapping !== undefined) {
      R.toneMapping = T.AgXToneMapping;
      ST.agx = true;
    } else if (T.ACESFilmicToneMapping !== undefined && R.toneMapping === T.NoToneMapping) {
      R.toneMapping = T.ACESFilmicToneMapping;
    }

    // 2) 비등방성 필터링 상한 계산
    const maxA = R.capabilities && R.capabilities.getMaxAnisotropy ? R.capabilities.getMaxAnisotropy() : 1;
    const targetAniso = Math.max(1, Math.min(MOBILE ? 4 : 8, maxA));
    ST.anisoMax = targetAniso;

    // 3) render.js(window.GFX)가 없는 공용/국립대 레포에서는 그림자 텍셀 스냅 + DRS + 높이 안개/Mie + PMREM 하늘 IBL 활성화
    const hasNativeGFX = !!(window.GFX && !window.GFX.off);
    if (!hasNativeGFX) {
      let sun = host.sun || null;
      if (!sun) scene.traverse((o) => { if (!sun && o.isDirectionalLight) sun = o; });
      if (sun) installShadowSnap(sun, R, scene, T);
      if (!hasExternalPixelRatioScaler(host)) startDRS(R, host);

      const _fogWarm = new T.Color("#ffb670");
      const _fogDaySun = new T.Color("#fff0d6");
      const _fogTmp = new T.Color();
      function updateFog() {
        if (NO_FOG || !API.enabled || !host.scene || !host.scene.fog) { FOG_A.x = 0; ST.fogActive = false; return; }
        const fogCol = host.scene.fog.color;
        const sd = host.sunDir;
        const wx = host.weather || {};
        const rainK = wx.kind === "fog" ? 1.0 : wx.kind === "snow" ? 0.9 : wx.kind === "rain" ? 0.78 : Math.min(1, (wx.cloud || 0) * 0.35 + (wx.haze || 0) * 0.65);
        const uNight = host.skyDome?.material?.uniforms?.uNight?.value;
        const day = uNight != null ? Math.max(0, Math.min(1, 1 - uNight)) : Math.max(0, Math.min(1, ((host.sun?.intensity ?? 1) - 0.15) / 1.4));
        const sy = sd ? sd.y : 0.5;
        const sunUp = Math.max(0, Math.min(1, (sy + 0.04) / 0.14));
        const lowSun = Math.max(0, Math.min(1, 1 - Math.max(0, sy) / 0.45));

        FOG_A.x = 1;
        FOG_A.y = 0.00028 + rainK * 0.00092;
        FOG_A.z = 1 / (170 + rainK * 80);
        FOG_A.w = 0;
        if (sd) { FOG_B.x = sd.x; FOG_B.y = sd.y; FOG_B.z = sd.z; }
        FOG_B.w = (0.22 + 0.68 * lowSun) * sunUp * day * (1 - rainK * 0.85);
        _fogTmp.copy(_fogDaySun).lerp(_fogWarm, lowSun);
        _fogTmp.lerp(fogCol, 0.35 + 0.65 * rainK);
        FOG_SUN.x = _fogTmp.r; FOG_SUN.y = _fogTmp.g; FOG_SUN.z = _fogTmp.b;
        ST.fogActive = true;
      }

      const ENV = {
        pm: null, scene: null, uni: null, cube: null, cam: null, rt: null,
        size: 0, key: "", lastAt: 0, lastLuma: -1, lastSunY: -2
      };
      const _envDeep = new T.Color("#2f63b0"), _envNight = new T.Color("#050a18"), _envHsl = {};

      function bakeEnv(force) {
        if (NO_IBL || !API.enabled || !host.scene || !R) return;
        const now = performance.now();
        const size = envCubeSize(host);
        const fog = host.scene.fog?.color || host.scene.background;
        if (!fog || !fog.isColor) return;
        const sd = host.sunDir;
        const sy = sd ? sd.y : 0.5;
        const sx = sd ? sd.x : 0, sz = sd ? sd.z : 1;
        const wx = host.weather || {};
        const fogLuma = fog.r * 0.2126 + fog.g * 0.7152 + fog.b * 0.0722;
        const key = [
          size,
          Math.round(sy * 16),
          Math.round(Math.atan2(sx, sz) * 6),
          Math.round(fogLuma * 24),
          Math.round((wx.cloud || 0) * 4),
          wx.kind || ""
        ].join("|");

        const bigJump = ENV.lastLuma < 0 || Math.abs(fogLuma - ENV.lastLuma) > 0.12 || Math.abs(sy - ENV.lastSunY) > 0.18;
        const minGap = bigJump ? 250 : 6000;
        if (!force && ENV.rt && (key === ENV.key || now - ENV.lastAt < minGap)) return;

        ENV.key = key; ENV.lastAt = now; ENV.lastLuma = fogLuma; ENV.lastSunY = sy;
        const prevShadow = R.shadowMap ? R.shadowMap.enabled : false;
        try {
          if (!ENV.pm) ENV.pm = new T.PMREMGenerator(R);
          if (!ENV.scene) {
            ENV.uni = {
              uHorizon: { value: new T.Color() },
              uZenith: { value: new T.Color() },
              uGround: { value: new T.Color() },
              uSunDir: { value: new T.Vector3(0, 1, 0) },
              uSunCol: { value: new T.Color(1, 0.95, 0.85) },
              uSunI: { value: 0 },
              uScale: { value: 0.45 }
            };
            const envMat = new T.ShaderMaterial({
              uniforms: ENV.uni, side: T.BackSide, depthWrite: false, fog: false, toneMapped: false,
              vertexShader: "varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
              fragmentShader: [
                "uniform vec3 uHorizon, uZenith, uGround, uSunDir, uSunCol; uniform float uSunI, uScale; varying vec3 vD;",
                "void main(){",
                "  vec3 d = normalize(vD);",
                "  vec3 c;",
                "  if (d.y >= 0.0) {",
                "    c = mix(uHorizon, uZenith, pow(d.y, 0.55)) * uScale;",
                "    float s = max(dot(d, uSunDir), 0.0);",
                "    c += uSunCol * (pow(s, 8.0) * 0.25 + pow(s, 128.0) * 1.4) * uSunI;",
                "  } else {",
                "    c = mix(uHorizon * uScale, uGround, smoothstep(0.0, 0.35, -d.y));",
                "  }",
                "  gl_FragColor = vec4(c, 1.0);",
                "}"
              ].join("\n")
            });
            ENV.scene = new T.Scene();
            ENV.scene.add(new T.Mesh(new T.SphereGeometry(50, 16, 8), envMat));
          }

          const su = host.skyDome?.material?.uniforms;
          ENV.uni.uHorizon.value.copy(fog);
          if (su && su.uZenith) {
            ENV.uni.uZenith.value.copy(su.uZenith.value);
          } else {
            fog.getHSL(_envHsl);
            const day = Math.max(0, Math.min(1, (_envHsl.l - 0.12) / 0.45));
            ENV.uni.uZenith.value.copy(fog).lerp(_envDeep, 0.55 * day).lerp(_envNight, (1 - day) * 0.6);
          }
          const uNight = su?.uNight?.value ?? (fogLuma < 0.06 ? 1 : 0);
          const day = Math.max(0, Math.min(1, 1 - uNight));
          const cl = wx.cloud || 0;
          const wetK = (wx.kind === "rain" || wx.kind === "snow" || wx.kind === "fog") ? 0.85 : cl * 0.6;
          ENV.uni.uScale.value = 0.28 + 0.18 * day;
          if (host.hemi) {
            ENV.uni.uGround.value.copy(host.hemi.groundColor).multiplyScalar(0.18 + 0.28 * day);
          } else {
            ENV.uni.uGround.value.setRGB(0.12, 0.14, 0.11).multiplyScalar(0.2 + 0.8 * day);
          }
          if (sd) ENV.uni.uSunDir.value.copy(sd).normalize();
          if (host.sun) ENV.uni.uSunCol.value.copy(host.sun.color);
          ENV.uni.uSunI.value = day * Math.max(0, Math.min(1, (sy + 0.02) / 0.18)) * (1 - wetK * 0.8);

          if (!ENV.cube || ENV.size !== size) {
            if (ENV.cube) ENV.cube.dispose();
            ENV.size = size;
            ENV.cube = new T.WebGLCubeRenderTarget(size, {
              type: envSupportsHalfFloat(R, T) ? T.HalfFloatType : T.UnsignedByteType,
              generateMipmaps: false
            });
            ENV.cam = new T.CubeCamera(0.5, 100, ENV.cube);
          }
          if (R.shadowMap) R.shadowMap.enabled = false;
          ENV.cam.update(R, ENV.scene);
          const old = ENV.rt;
          ENV.rt = ENV.pm.fromCubemap(ENV.cube.texture, old && old.height === size * 4 ? old : null);
          host.scene.environment = ENV.rt.texture;
          if (old && old !== ENV.rt) old.dispose();
          ST.envSize = size;
          ST.envBakes++;
        } catch (e) {
          if (ST.errors++ < 3) console.warn("[gfx-modern] env", e);
          ENV.lastAt = now + 30000;
        } finally {
          if (R.shadowMap) R.shadowMap.enabled = prevShadow;
        }
      }

      API.refreshEnv = () => bakeEnv(true);
      updateFog();
      setTimeout(() => { updateFog(); bakeEnv(true); }, 300);
      if (typeof host.onFrame === "function") {
        host.onFrame(() => {
          updateFog();
          bakeEnv(false);
        });
      } else {
        setInterval(() => {
          if (document.hidden) return;
          updateFog();
          bakeEnv(false);
        }, 500);
      }
      if (R.domElement) {
        R.domElement.addEventListener("webglcontextlost", () => {
          if (ENV.rt) { ENV.rt.dispose(); ENV.rt = null; }
          if (ENV.cube) { ENV.cube.dispose(); ENV.cube = null; }
          ENV.pm = null;
          ENV.key = "";
        });
      }
    }

    // 4) 텍스처 비등방성 필터링 & 스페큘러 AA를 끊김 없이 주기적으로 분산 적용
    const runScan = () => {
      if (document.hidden || !API.enabled) return;
      try {
        scanScene(scene, T, targetAniso, 24);
      } catch (e) {
        if (ST.errors++ < 3) console.warn("[gfx-modern]", e);
      }
    };
    setTimeout(runScan, 1200);
    setInterval(runScan, 4000);
    API.ready = true;
  }

  (function wait(n) {
    const found = findHost();
    if (found && window.THREE) {
      try {
        install(found);
      } catch (e) {
        ST.errors++;
        console.warn("[gfx-modern] install", e);
        API.ready = true;
      }
    } else if (n < 600) {
      setTimeout(() => wait(n + 1), 150);
    }
  })(0);
})();
