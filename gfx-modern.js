/* gfx-modern.js — 전 캠퍼스 RPG 공용 경량 최신 그래픽 향상 모듈 (window.GfxModern)
   gwanak-rpg(window.__g)와 전국 국립대/KAIST/UOS(window.KRPG) 어느 레포에나 <script src="gfx-modern.js"></script>
   한 줄로 그대로 붙여 쓸 수 있다. 드로우콜 +0, 셰이더 끊김 없음.
   1) 네이티브 AgX 필름 톤매핑 (Three.js r150+, 노을/조명/벚꽃 하이라이트 색 번짐 개선, 비용 0ms)
   2) 비등방성 필터링(Anisotropy) 자동 최적화 — 도로/바닥/외벽 비스듬한 시야 흐림 제거 (프레임당 소량 분산 처리)
   3) 표준 PBR 재질(MeshStandardMaterial) 스페큘러 안티에일리어싱(fwidth 기반 미세 거칠기 보정, 기존 커스텀 셰이더 비침범)
   4) 공용 레포용 그림자 텍셀 스냅 안정화 (render.js가 없는 레포에서 이동 시 그림자 떨림 제거)
   5) 무중단 동적 해상도 스케일링(DRS) — render.js가 없는 레포에서 프레임 저하 시 셰이더 재컴파일 없이 부드럽게 방어
   ?gfxmod=0 끄기, ?drs=0 DRS만 끄기, ?post=0 high 포스트프로세싱 끄기. API: window.GfxModern = {version, ready, stats(), setEnabled(b)} */
(function () {
  "use strict";
  if (window.GfxModern) return;
  const QS = new URLSearchParams(location.search);
  const OFF = QS.get("gfxmod") === "0" || QS.get("gfx") === "0" || QS.get("gfx") === "off";
  const NO_FOG = QS.get("fog") === "0";
  const NO_IBL = QS.get("ibl") === "0";
  const NO_POST = QS.get("post") === "0";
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
    postActive: false,
    postMs: 0,
    scanSkipped: 0,
    errors: 0,
  };

  // Shared plain objects (not THREE.Vector/Color) so UniformsUtils.clone/merge shares by reference
  const FOG_A = { x: 0, y: 0.00028, z: 1 / 170, w: 0 };       // x:enable, y:density, z:1/scaleH, w:baseY
  const FOG_B = { x: 0, y: 1, z: 0, w: 0 };                    // xyz:sunDir, w:mieStrength
  const FOG_SUN = { x: 1, y: 0.85, z: 0.65 };                  // linear RGB sun-side haze

  let _onToggle = null;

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
        ST.postActive = false;
        if (ST.drsActive && DRS.basePR && DRS.renderer) {
          DRS.scale = 1;
          DRS.renderer.setPixelRatio(DRS.basePR);
          ST.drsScale = 1;
        }
      }
      if (_onToggle) _onToggle(API.enabled);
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
    if (!scene || !API.enabled) return { ops: 0, done: false };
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
    return { ops, done: stack.length === 0 };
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

  function installPost(host, R, hostScene, hostCam, T) {
    const PP = { rt: null, b1: null, b2: null, b3: null, b4: null, w: 0, h: 0, ok: true, noMsaa: false };
    const FSQ = new T.BufferGeometry();
    FSQ.setAttribute("position", new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    FSQ.setAttribute("uv", new T.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
    const QV = "varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.0,1.0);}";
    const mkPass = (fs, u) => new T.ShaderMaterial({ uniforms: u, vertexShader: QV, fragmentShader: fs, depthTest: false, depthWrite: false, toneMapped: false });

    // 1) Karis anti-firefly 1/4 bright extract
    const M_BRIGHT = mkPass(`uniform sampler2D tSrc;uniform vec2 uTx;uniform float uThr,uExp;varying vec2 vUv;
      vec3 br(vec3 c){c*=uExp;float l=dot(c,vec3(0.2126,0.7152,0.0722));float rq=clamp(l-uThr+0.35,0.0,0.7);rq=rq*rq/(2.8+0.0001);return min(c*(max(rq,l-uThr)/max(l,0.0001)),vec3(12.0));}
      float kw(vec3 c){return 1.0/(1.0+dot(c,vec3(0.2126,0.7152,0.0722)));}
      void main(){vec3 a=br(texture2D(tSrc,vUv+uTx*vec2(-1.0,-1.0)).rgb),b=br(texture2D(tSrc,vUv+uTx*vec2(1.0,-1.0)).rgb),c=br(texture2D(tSrc,vUv+uTx*vec2(-1.0,1.0)).rgb),d=br(texture2D(tSrc,vUv+uTx*vec2(1.0,1.0)).rgb);
      float wa=kw(a),wb=kw(b),wc=kw(c),wd=kw(d);gl_FragColor=vec4((a*wa+b*wb+c*wc+d*wd)/max(wa+wb+wc+wd,0.0001),1.0);}`,
      { tSrc: { value: null }, uTx: { value: new T.Vector2() }, uThr: { value: 0.95 }, uExp: { value: 1 } });

    // 2) Dual-Kawase 5-tap downsample (1/4->1/8->1/16) & 8-tap tent upsample (1/16+1/8->1/8)
    const M_KDOWN = mkPass(`uniform sampler2D tSrc;uniform vec2 uTx;varying vec2 vUv;
      void main(){vec3 c=texture2D(tSrc,vUv).rgb*4.0;
      c+=texture2D(tSrc,vUv+uTx*vec2(-1.0,-1.0)).rgb+texture2D(tSrc,vUv+uTx*vec2(1.0,-1.0)).rgb+texture2D(tSrc,vUv+uTx*vec2(-1.0,1.0)).rgb+texture2D(tSrc,vUv+uTx*vec2(1.0,1.0)).rgb;
      gl_FragColor=vec4(c*0.125,1.0);}`,
      { tSrc: { value: null }, uTx: { value: new T.Vector2() } });

    const M_KUP = mkPass(`uniform sampler2D tSrc,tAdd;uniform vec2 uTx;uniform float uMix;varying vec2 vUv;
      void main(){vec3 c=(texture2D(tSrc,vUv+vec2(-uTx.x*2.0,0.0)).rgb+texture2D(tSrc,vUv+vec2(uTx.x*2.0,0.0)).rgb+texture2D(tSrc,vUv+vec2(0.0,-uTx.y*2.0)).rgb+texture2D(tSrc,vUv+vec2(0.0,uTx.y*2.0)).rgb)*0.0833333;
      c+=(texture2D(tSrc,vUv+vec2(-uTx.x,-uTx.y)).rgb+texture2D(tSrc,vUv+vec2(uTx.x,-uTx.y)).rgb+texture2D(tSrc,vUv+vec2(-uTx.x,uTx.y)).rgb+texture2D(tSrc,vUv+vec2(uTx.x,uTx.y)).rgb)*0.1666667;
      gl_FragColor=vec4(mix(c,c+texture2D(tAdd,vUv).rgb,uMix),1.0);}`,
      { tSrc: { value: null }, tAdd: { value: null }, uTx: { value: new T.Vector2() }, uMix: { value: 0.55 } });

    // 3) HDR-safe 5-tap CAS + bloom combine + AgX + subtle split-toning + vignette + dither
    const M_COMP = mkPass(`uniform sampler2D tScene,tB1,tB2;uniform vec2 uTx;uniform float uExp,uBloom,uVig,uSat,uCon;uniform vec3 uShTint,uHiTint;
      varying vec2 vUv;
      vec3 agxCurve(vec3 x){vec3 x2=x*x,x4=x2*x2;return 15.5*x4*x2-40.14*x4*x+31.96*x4-6.868*x2*x+0.4298*x2+0.1191*x-0.00232;}
      vec3 agx(vec3 c){
        const mat3 I=mat3(vec3(0.84247906,0.04232824,0.04237565),vec3(0.0784336,0.87846864,0.0784336),vec3(0.07922375,0.07916613,0.87914297));
        const mat3 O=mat3(vec3(1.196879,-0.05289685,-0.05297163),vec3(-0.09802088,1.15190313,-0.09804345),vec3(-0.09902974,-0.09896118,1.15107367));
        c=max(c*uExp,vec3(1e-6));c=I*c;
        c=clamp((log2(c)-(-12.47393))/(4.026069-(-12.47393)),0.0,1.0);
        c=agxCurve(c);c=O*c;return clamp(pow(max(c,vec3(0.0)),vec3(2.2)),0.0,1.0);}
      vec3 srgb(vec3 c){return mix(c*12.92,1.055*pow(c,vec3(1.0/2.4))-0.055,step(vec3(0.0031308),c));}
      void main(){
        vec3 c=texture2D(tScene,vUv).rgb;
        vec3 n=texture2D(tScene,vUv+vec2(0.0,uTx.y)).rgb,s_=texture2D(tScene,vUv-vec2(0.0,uTx.y)).rgb;
        vec3 e=texture2D(tScene,vUv+vec2(uTx.x,0.0)).rgb,w=texture2D(tScene,vUv-vec2(uTx.x,0.0)).rgb;
        vec3 mn=min(c,min(min(n,s_),min(e,w))),mx=max(c,max(max(n,s_),max(e,w)));
        vec3 avg=(n+s_+e+w)*0.25;float lm=dot(mn,vec3(0.2126,0.7152,0.0722)),lx=dot(mx,vec3(0.2126,0.7152,0.0722));
        float lmn=lm/(1.0+lm),lmx=lx/(1.0+lx);float amp=clamp(min(lmn,1.0-lmx)/max(lmx,0.001),0.0,1.0);
        c=clamp(c+(c-avg)*(0.22*sqrt(amp)),mn,mx);
        vec3 b=texture2D(tB1,vUv).rgb*0.58+texture2D(tB2,vUv).rgb*0.42;c+=b*uBloom;
        c=agx(c);float l=dot(c,vec3(0.2126,0.7152,0.0722));c=mix(vec3(l),c,uSat);
        c*=mix(uShTint,uHiTint,smoothstep(0.04,0.55,l));
        c+=vec3(0.0035,0.0042,0.0062)*(1.0-smoothstep(0.0,0.14,l));
        c=srgb(clamp(c,0.0,1.0));c=clamp((c-0.5)*uCon+0.5,0.0,1.0);
        vec2 q=vUv-0.5;c*=1.0-uVig*dot(q,q)*2.0;
        c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-0.5)/255.0;
        gl_FragColor=vec4(c,1.0);}`,
      { tScene: { value: null }, tB1: { value: null }, tB2: { value: null }, uTx: { value: new T.Vector2(1 / 1280, 1 / 720) }, uExp: { value: 1 }, uBloom: { value: 0.14 }, uVig: { value: 0.22 }, uSat: { value: 1.05 }, uCon: { value: 1.05 }, uShTint: { value: new T.Color("#f2f6ff") }, uHiTint: { value: new T.Color("#fffbf4") } });

    const QS_ = new T.Scene();
    const QM = new T.Mesh(FSQ, M_KDOWN);
    const QC = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    QM.frustumCulled = false;
    QS_.add(QM);

    const _rtSz = new T.Vector2();
    const _shNight = new T.Color("#bacaff"), _shDusk = new T.Color("#c8c4f6"), _shDay = new T.Color("#f2f6ff");
    const _hiNight = new T.Color("#ffe6c8"), _hiDusk = new T.Color("#ffd29c"), _hiDay = new T.Color("#fffbf4");
    const _ovTint = new T.Color("#e8eef4");

    function disposeRTs() {
      for (const k of ["rt", "b1", "b2", "b3", "b4"]) {
        if (PP[k]) { PP[k].dispose(); PP[k] = null; }
      }
      PP.w = PP.h = 0;
    }

    const isSoftwareGL = (() => {
      try {
        const gl = R.getContext && R.getContext();
        if (!gl) return false;
        const ext = gl.getExtension("WEBGL_debug_renderer_info");
        const rStr = String((ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : "") || gl.getParameter(gl.RENDERER) || "");
        return /swiftshader|llvmpipe|software/i.test(rStr);
      } catch (e) { return false; }
    })();

    function ensureRT() {
      R.getDrawingBufferSize(_rtSz);
      const w = Math.max(2, _rtSz.x | 0), h = Math.max(2, _rtSz.y | 0);
      if (PP.rt && PP.w === w && PP.h === h) return;
      disposeRTs();
      const maxS = (R.capabilities && R.capabilities.maxSamples) || 0;
      const wantS = (PP.noMsaa || isSoftwareGL) ? 0 : Math.min(maxS, w * h > 1440000 ? 2 : 4);
      const o = { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false, stencilBuffer: false };
      PP.rt = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, samples: wantS });
      const w4 = Math.max(2, w >> 2), h4 = Math.max(2, h >> 2);
      const w8 = Math.max(2, w >> 3), h8 = Math.max(2, h >> 3);
      const w16 = Math.max(2, w >> 4), h16 = Math.max(2, h >> 4);
      PP.b1 = new T.WebGLRenderTarget(w4, h4, o);
      PP.b2 = new T.WebGLRenderTarget(w8, h8, o);
      PP.b3 = new T.WebGLRenderTarget(w16, h16, o);
      PP.b4 = new T.WebGLRenderTarget(w8, h8, o);
      PP.w = w; PP.h = h;
    }

    function syncGrade() {
      const uNight = host.skyDome?.material?.uniforms?.uNight?.value;
      const day = uNight != null ? Math.max(0, Math.min(1, 1 - uNight)) : Math.max(0, Math.min(1, ((host.sun?.intensity ?? 1) - 0.15) / 1.4));
      const sy = host.sunDir ? host.sunDir.y : 0.5;
      const lowSun = Math.max(0, Math.min(1, 1 - Math.max(0, sy - 0.08) / 0.34));
      const warm = day * lowSun * Math.max(0, Math.min(1, (sy + 0.04) / 0.14));
      const wx = host.weather || {};
      const rainK = wx.kind === "fog" ? 1.0 : wx.kind === "snow" ? 0.85 : wx.kind === "rain" ? 0.78 : Math.min(1, (wx.cloud || 0) * 0.4 + (wx.haze || 0) * 0.5);

      const C = M_COMP.uniforms;
      C.uExp.value = R.toneMappingExposure || 1.05;
      C.uShTint.value.copy(_shNight).lerp(_shDay, day).lerp(_shDusk, warm * 0.75);
      C.uHiTint.value.copy(_hiNight).lerp(_hiDay, day).lerp(_hiDusk, warm * 0.75);
      if (rainK > 0.01) {
        C.uShTint.value.lerp(_ovTint, rainK * 0.45);
        C.uHiTint.value.lerp(_ovTint, rainK * 0.45);
      }
      C.uSat.value = (0.94 + 0.11 * day + 0.05 * warm) * (1 - 0.16 * rainK);
      C.uCon.value = 1.04 + 0.01 * day;
      C.uBloom.value = 0.28 * (1 - day) + 0.11 * day + 0.12 * warm + 0.10 * rainK * (1 - day);
      C.uVig.value = 0.22;
    }

    const innerRender = R.render.bind(R);
    function pass(mat, target) {
      QM.material = mat;
      R.setRenderTarget(target);
      innerRender(QS_, QC);
    }

    R.render = function (scene, cam) {
      if (scene !== hostScene || cam !== hostCam || R.getRenderTarget() !== null || !API.enabled || !PP.ok || R.xr?.isPresenting) {
        return innerRender(scene, cam);
      }
      const prevTM = R.toneMapping;
      const prevAC = R.autoClear;
      const prevAR = R.info ? R.info.autoReset : true;
      const t0 = performance.now();
      try {
        ensureRT();
        syncGrade();
        R.toneMapping = T.NoToneMapping;
        R.setRenderTarget(PP.rt);
        innerRender(scene, cam);

        if (R.info) R.info.autoReset = false;
        R.autoClear = false;
        const U = M_BRIGHT.uniforms;
        U.tSrc.value = PP.rt.texture; U.uTx.value.set(1 / PP.w, 1 / PP.h); U.uExp.value = M_COMP.uniforms.uExp.value; U.uThr.value = 0.95;
        pass(M_BRIGHT, PP.b1);

        const D = M_KDOWN.uniforms;
        D.tSrc.value = PP.b1.texture; D.uTx.value.set(1 / PP.b1.width, 1 / PP.b1.height); pass(M_KDOWN, PP.b2);
        D.tSrc.value = PP.b2.texture; D.uTx.value.set(1 / PP.b2.width, 1 / PP.b2.height); pass(M_KDOWN, PP.b3);

        const K = M_KUP.uniforms;
        K.tSrc.value = PP.b3.texture; K.tAdd.value = PP.b2.texture; K.uTx.value.set(1 / PP.b3.width, 1 / PP.b3.height); K.uMix.value = 0.55;
        pass(M_KUP, PP.b4);

        const C = M_COMP.uniforms;
        C.tScene.value = PP.rt.texture; C.tB1.value = PP.b1.texture; C.tB2.value = PP.b4.texture; C.uTx.value.set(1 / PP.w, 1 / PP.h);
        pass(M_COMP, null);

        ST.postActive = true;
        const dt = performance.now() - t0;
        ST.postMs = Math.round((ST.postMs ? ST.postMs * 0.9 + dt * 0.1 : dt) * 10) / 10;
      } catch (e) {
        if (ST.errors++ < 3) console.warn("[gfx-modern] post", e);
        disposeRTs();
        if (!PP.noMsaa) {
          PP.noMsaa = true;
        } else {
          PP.ok = false;
          ST.postActive = false;
        }
        R.setRenderTarget(null);
        R.toneMapping = prevTM;
        R.autoClear = prevAC;
        if (R.info) R.info.autoReset = prevAR;
        return innerRender(scene, cam);
      } finally {
        R.setRenderTarget(null);
        R.toneMapping = prevTM;
        R.autoClear = prevAC;
        if (R.info) R.info.autoReset = prevAR;
      }
    };

    return disposeRTs;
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
      const TIER = (host.tier || (MOBILE ? "low" : "mid")).toLowerCase();
      let disposePost = null;
      if (TIER === "high" && !NO_POST && envSupportsHalfFloat(R, T)) {
        disposePost = installPost(host, R, scene, host.camera, T);
      }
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
      _onToggle = (enabled) => {
        if (!enabled) {
          if (ENV.rt && host.scene && host.scene.environment === ENV.rt.texture) {
            host.scene.environment = null;
          }
        } else {
          if (ENV.rt && host.scene && !host.scene.environment) {
            host.scene.environment = ENV.rt.texture;
          }
          updateFog();
        }
      };
      updateFog();
      setTimeout(() => { updateFog(); bakeEnv(true); }, 300);
      const hook = typeof host.onRender === "function" ? host.onRender : typeof host.onFrame === "function" ? host.onFrame : null;
      if (hook) {
        hook(() => {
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
          if (ENV.rt && host.scene && host.scene.environment === ENV.rt.texture) host.scene.environment = null;
          if (ENV.rt) { ENV.rt.dispose(); ENV.rt = null; }
          if (ENV.cube) { ENV.cube.dispose(); ENV.cube = null; }
          if (ENV.pm) { ENV.pm.dispose(); ENV.pm = null; }
          ENV.key = "";
          if (disposePost) { disposePost(); ST.postActive = false; }
        });
      }
    }

    // 4) 텍스처 비등방성 필터링 & 스페큘러 AA를 끊김 없이 주기적으로 분산 적용
    const scanState = { settled: false, lastLen: -1, lastTail: null, fullScans: 0 };
    const runScan = () => {
      if (document.hidden || !API.enabled) return;
      const kids = scene.children, len = kids ? kids.length : 0, tail = len ? kids[len - 1] : null;
      if (scanState.settled && len === scanState.lastLen && tail === scanState.lastTail) {
        ST.scanSkipped++;
        return;
      }
      try {
        const res = scanScene(scene, T, targetAniso, 24);
        if (res && res.done) {
          scanState.lastLen = len;
          scanState.lastTail = tail;
          if (++scanState.fullScans >= 2 && res.ops === 0) scanState.settled = true;
        } else {
          scanState.settled = false;
        }
      } catch (e) {
        if (ST.errors++ < 3) console.warn("[gfx-modern]", e);
      }
    };
    const scheduleScan = () => {
      runScan();
      setTimeout(scheduleScan, scanState.settled ? 15000 : 4000);
    };
    setTimeout(scheduleScan, 1200);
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
