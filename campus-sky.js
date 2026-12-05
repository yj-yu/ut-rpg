/* campus-sky.js: 한 가지 색이던 하늘을 위로 갈수록 짙어지는 하늘 돔으로. 지평선은 안개 색(campus-clock.js가 시간 따라 바꾼다, 톤매핑 없이 예전 배경처럼)과
   같아서 먼 땅과 이어진다. 해 둘레는 따뜻하게 번지고, 밤에는 희미한 별과 달이 보인다. 구름은 천천히 흐르고 실제 날씨가 흐리면 많아진다. 구 하나(그리기 호출 1번), 계산은 셰이더에서.
   끄기: ?sky=flat. 맑은 밤엔 가끔 별똥별, 비 그친 뒤 해가 낮으면 무지개. 옅은 구름 낀 날 해무리, 달무리(?halo=on 시험), 해가 낮을 때 구름 사이 빛내림(?rays=on), 해 질 녘과 새벽 구름 밑 노을(?glow=on). 실제 날짜의 큰 유성우(쌍둥이자리 등, 극대 앞뒤 이틀)엔 별똥별이 잦고 복사점에서 뻗는다(?shower=gem 시험). API: KRPG.skyDome, KRPG.meteors {n, shower}, KRPG.rainbow(0..1, ?bow=on 시험, 쌍무지개), KRPG.halo(0..1), KRPG.rays(0..1), KRPG.milky(은하수 진하기 0..1, ?milky=on 시험), KRPG.glow(0..1), KRPG.sunAlt(도), KRPG.stars {lst, up(지평선 10도 위 밝은 별 이름), planets(떠 있는 행성 이름)}, KRPG.planetsRaDec(J2000 뒤 날수), KRPG.moon {phase, illum, dir, alt, light} */
(function () {
  "use strict";
  const K = window.KRPG;
  if (new URLSearchParams(location.search).get("sky") === "flat") return;
  const BOW = new URLSearchParams(location.search).get("bow") === "on", MILKY = new URLSearchParams(location.search).get("milky"), HALO = new URLSearchParams(location.search).get("halo") === "on", RAYS = new URLSearchParams(location.search).get("rays") === "on", GLOW = new URLSearchParams(location.search).get("glow") === "on";
  K.onBuilt(function () {
    const T = K.T, scene = K.scene, cam = K.camera; if (!cam || !scene.fog) return;
    const uni = { uHorizon: { value: new T.Color() }, uZenith: { value: new T.Color() }, uSunDir: { value: new T.Vector3(0, 1, 0) }, uSun: { value: 0 }, uNight: { value: 0 },
      uMoonDir: { value: new T.Vector3(0, 1, 0) }, uTime: { value: 0 }, uCover: { value: .3 }, uCloudCol: { value: new T.Color(1, 1, 1) }, uMA: { value: new T.Vector3(0, 1, 0) }, uMB: { value: new T.Vector3(1, 0, 0) }, uCOff: { value: new T.Vector2() }, uMet: { value: new T.Vector2(0, 0) }, uBow: { value: 0 }, uMoonVis: { value: 0 }, uHalo: { value: 0 }, uRays: { value: 0 }, uGlow: { value: 0 }, uStars: { value: Array.from({ length: 36 }, () => new T.Vector4(0, -1, 0, 0)) }, uPhase: { value: .5 }, uGal: { value: new T.Vector4(0, 0, 1, 0) }, uCirrus: { value: 0 }, uPl: { value: Array.from({ length: 4 }, () => new T.Vector4(0, -1, 0, 0)) }, uGC: { value: new T.Vector3(0, -1, 0) }, uOct: { value: K.tier === "low" ? 3 : 4 }, uEcl: { value: 0 } };
    const mat = new T.ShaderMaterial({
      uniforms: uni, side: T.BackSide, depthWrite: false, fog: false, toneMapped: true,
      vertexShader: "varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }",
      fragmentShader: [
        "uniform vec3 uHorizon; uniform vec3 uZenith; uniform vec3 uSunDir; uniform float uSun; uniform float uNight; uniform vec3 uMoonDir; uniform float uTime; uniform vec2 uCOff; uniform float uCover; uniform vec3 uCloudCol; uniform vec3 uMA; uniform vec3 uMB; uniform vec2 uMet; uniform float uBow; uniform float uPhase; uniform float uMoonVis; uniform float uHalo; uniform float uRays; uniform float uGlow; uniform vec4 uStars[36]; uniform vec4 uPl[4]; uniform float uCirrus; uniform vec4 uGal; uniform vec3 uGC; uniform int uOct; uniform float uEcl; varying vec3 vDir;",
        "float h(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }",
        "float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);",
        " return mix(mix(h(vec3(i, 0.0)), h(vec3(i + vec2(1.0, 0.0), 0.0)), f.x), mix(h(vec3(i + vec2(0.0, 1.0), 0.0)), h(vec3(i + vec2(1.0, 1.0), 0.0)), f.x), f.y); }",
        "float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int k = 0; k < 5; k++){ if (k >= uOct) break; s += a * n2(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; } return s; }",
        "void main(){ vec3 d = normalize(vDir); float y = max(d.y, 0.0);",
        " vec3 c = mix(uHorizon, uZenith, pow(y, 0.55));",
        " float s = max(dot(d, normalize(uSunDir)), 0.0);",
        // 해는 낮게 뜰수록 붉고, 지평선 가까이 퍼지는 빛무리가 넓다
        " float sy = normalize(uSunDir).y; vec3 sc = mix(vec3(1.0, 0.42, 0.18), vec3(1.0, 0.82, 0.58), smoothstep(0.0, 0.35, sy));",
        " c += sc * (pow(s, mix(5.0, 12.0, smoothstep(0.0, 0.3, sy))) * 0.28 + pow(s, 600.0) * 0.9) * uSun;",
        // 지평선 아래는 안개 색뿐이라 별과 구름 계산을 건너뛴다. 별과 달은 밤에만, 하늘이 구름으로 덮이면(비, 눈, 흐림) 가려진다
        " if (y > 0.0) {",
        "  float clr = 1.0 - smoothstep(0.6, 0.85, uCover), st = 0.0, un = uNight * clr, um = uMoonVis * clr; if (un > 0.0 || um > 0.0) { vec3 q = floor(d * 380.0); st = step(0.9965, h(q)) * smoothstep(0.08, 0.35, y) * un * (0.6 + 0.4 * sin(uTime * (1.5 + 3.0 * h(q + 1.7)) + h(q + 3.1) * 40.0) * (1.0 - smoothstep(0.2, 0.7, y) * 0.6));",
        // 달: 시각 따라 하늘을 가로지르는 둥근 원판과 옅은 달무리. 원판 안에 무늬를 조금 넣는다
        "   if (un > 0.0) for (int i = 0; i < 36; i++) { vec4 S = uStars[i]; float k = dot(d, S.xyz); if (k > 0.99998) st = max(st, S.w * 1.3 * smoothstep(0.999991 - 0.000006 * S.w, 0.999997, k) * smoothstep(0.02, 0.2, y) * un * (0.85 + 0.15 * sin(uTime * 2.3 + float(i) * 1.7))); }",
        // 행성: 별보다 크고 깜빡이지 않는다. 금성은 해 진 뒤 이른 저녁(개밥바라기)이나 새벽(샛별)에도 보인다
        "   { float pv = clr * smoothstep(0.12, 0.45, uNight); if (pv > 0.0) for (int i = 0; i < 4; i++) { vec4 S = uPl[i]; float k = dot(d, S.xyz); if (k > 0.99998) st = max(st, S.w * 1.25 * smoothstep(0.999989 - 0.000007 * S.w, 0.999997, k) * smoothstep(0.0, 0.12, y) * pv); } }",
        // 은하수: 은하 북극(uGal.xyz)에 수직인 띠. 궁수자리 쪽(uGC, 은하 중심)이 더 굵고 밝다. 달이 밝거나 낮은 하늘이면 옅어진다
        "   if (un > 0.0 && uGal.w > 0.0) { float g = dot(d, uGal.xyz), gc = dot(d, uGC) * 0.5 + 0.5; float wd = mix(0.10, 0.2, gc * gc); float band = exp(-g * g / (wd * wd)); if (band > 0.02) { float nn = n2(d.xz * 14.0 + d.y * 9.0) * 0.6 + n2(d.zy * 31.0 + 2.3) * 0.4; float rift = 1.0 - 0.55 * exp(-pow(g - 0.02, 2.0) / 0.0009) * smoothstep(0.55, 0.9, gc); st += band * rift * (0.35 + 0.65 * nn) * (0.45 + 0.75 * gc * gc * gc) * 0.13 * uGal.w * un * smoothstep(0.05, 0.35, y); } }",
        // 밝은 별과 별자리(실제 날짜와 게임 시각의 항성시로 자리를 잡는다): 겨울 저녁 오리온, 시리우스, 여름 밤 직녀, 견우, 데네브, 늘 북쪽 북두칠성과 카시오페이아
        "   float m = dot(d, uMoonDir); float disk = smoothstep(0.99955, 0.99975, m);",
        // 달의 위상(실제 날짜): 원판 위 좌표(u: 서쪽, v: 위)로 밝은 쪽을 가른다. 차는 달은 서쪽이, 기우는 달은 동쪽이 밝다
        "   float lit = 1.0; if (disk > 0.0) { vec3 mw = normalize(cross(uMoonDir, vec3(0.0, 1.0, 0.0))), mv = cross(mw, uMoonDir); vec3 dl = (d - uMoonDir * m) / 0.0265;",
        "    float mu = dot(dl, mw), mvv = dot(dl, mv), ph = uPhase < 0.5 ? uPhase : 1.0 - uPhase, side = uPhase < 0.5 ? mu : -mu;",
        "    lit = 0.035 + 0.965 * smoothstep(-0.06, 0.06, side - cos(6.2832 * ph) * sqrt(max(0.0, 1.0 - mvv * mvv))); }",
        "   float glow = (0.25 + 0.75 * (1.0 - cos(6.2832 * uPhase)) * 0.5) * smoothstep(-0.05, 0.1, uMoonDir.y);",
        // 은하수: 달빛이 약한 맑은 밤에만 하늘을 가로지르는 옅은 띠(별을 조금 더 촘촘히)
        "   float gal = exp(-pow(dot(d, uGal.xyz) / 0.16, 2.0)) * (1.0 - glow) * smoothstep(0.1, 0.4, y) * uGal.w;", // 은하수 띠 둘레 잔별(띠 자리는 아래 은하수와 같은 실제 은하 북극)
        "   if (gal > 0.01) { float gn = n2(d.xz * 18.0 + d.y * 7.0) * 0.6 + n2(d.zy * 41.0) * 0.4; c += vec3(0.08, 0.085, 0.115) * gal * gn * un; st = max(st, step(0.993, h(q)) * gal * un); }",
        "   vec3 mcol = mix(vec3(1.0, 0.68, 0.38), vec3(0.92, 0.94, 1.0), smoothstep(0.02, 0.22, uMoonDir.y));", // 막 떠오르거나 질 때 달은 누렇게, 높이 오르면 희게
        "   if (uEcl > 0.0) { mcol *= 1.0 - 0.8 * uEcl; mcol = mix(mcol, vec3(0.42, 0.11, 0.05), smoothstep(0.7, 1.0, uEcl)); glow *= 1.0 - 0.85 * uEcl; }", // 월식(campus-eclipse.js): 가려질수록 어둡고 다 가리면 붉은 달
        "   c += (mcol * disk * lit * (0.82 + 0.18 * n2(d.xz * 900.0)) + vec3(0.55, 0.6, 0.75) * pow(max(m, 0.0), 260.0) * 0.18 * glow) * um; st *= 1.0 - disk;",
        // 별똥별: 맑은 밤 가끔 하늘에 짧은 빛줄기가 긋는다(uMet.y가 0이면 건너뛴다). A에서 B로 가는 큰 원 위의 꼬리 달린 선분
        "   if (uMet.y > 0.0) { vec3 mn = normalize(cross(uMA, uMB)); vec3 mh = normalize(mix(uMA, uMB, uMet.x)), mt = normalize(mix(uMA, uMB, max(0.0, uMet.x - 0.3)));",
        "    float off = abs(dot(d, mn)); if (off < 0.004 && dot(cross(mt, d), mn) > 0.0 && dot(cross(d, mh), mn) > 0.0) { float a = acos(clamp(dot(mt, d), -1.0, 1.0)) / max(1e-4, acos(clamp(dot(mt, mh), -1.0, 1.0)));",
        "     c += vec3(0.9, 0.95, 1.0) * (1.0 - smoothstep(0.0, 0.004, off)) * a * a * uMet.y * un; } } }",
        // 무지개: 비가 막 그친 뒤 해가 있으면 해 반대쪽 42도 둘레에 옅은 일곱 빛 띠(uBow가 0이면 건너뛴다)
        "  if (uBow > 0.0) { float ba = acos(clamp(dot(d, -normalize(uSunDir)), -1.0, 1.0)); float bt = (ba - 0.69) / 0.045;",
        "   if (bt > 0.0 && bt < 1.0) { vec3 bc = clamp(abs(fract(vec3(0.0, 0.667, 0.333) + (1.0 - bt) * 0.75) * 6.0 - 3.0) - 1.0, 0.0, 1.0); c = mix(c, c + bc * 0.32, uBow * sin(bt * 3.14159) * smoothstep(0.0, 0.15, y)); }",
        // 쌍무지개: 51도 둘레에 색 차례가 거꾸로인 옅은 둘째 무지개, 두 무지개 사이 하늘은 조금 어둡다(알렉산더의 띠)
        "   float b2 = (ba - 0.875) / 0.06; if (b2 > 0.0 && b2 < 1.0) { vec3 bc2 = clamp(abs(fract(vec3(0.0, 0.667, 0.333) + b2 * 0.75) * 6.0 - 3.0) - 1.0, 0.0, 1.0); c = mix(c, c + bc2 * 0.16, uBow * sin(b2 * 3.14159) * smoothstep(0.0, 0.15, y)); }",
        "   if (ba > 0.74 && ba < 0.875) c *= 1.0 - 0.07 * uBow * smoothstep(0.0, 0.15, y); }",
        // 지구 그림자와 비너스 띠: 해가 지평선 언저리일 때 해 반대쪽 지평선 위에 푸르스름한 그림자 띠, 그 위로 분홍 띠
        "  if (uGlow > 0.0) { float aw = pow(max(dot(normalize(d.xz + 1e-4), -normalize(uSunDir.xz + 1e-4)), 0.0), 2.0) * uGlow; float sh = 1.0 - smoothstep(0.03, 0.09, y), belt = smoothstep(0.05, 0.1, y) * (1.0 - smoothstep(0.12, 0.26, y));",
        "   c = mix(c, vec3(0.34, 0.38, 0.52), sh * aw * 0.45); c += vec3(0.26, 0.1, 0.15) * belt * aw * 0.6; }",
        // 구름: 하늘을 위쪽 평면에 펼쳐 놓고 잡음을 깐다. 지평선 가까이는 안개에 묻히게 흐린다
        "  vec2 uv = d.xz / (y + 0.12) * 1.6 + uCOff;",
        "  float th = 0.66 - uCover * 0.36; float cl = smoothstep(th, th + 0.2, fbm(uv)) * smoothstep(0.0, 0.25, y);",
        // 털구름(권운, 권층운): 실제 높은 구름 양(KRPG.weather.cloudHigh)만큼 하늘 높이 가늘고 길게 늘어진 흰 결. 낮은 구름 뒤에 있다
        "  if (uCirrus > 0.0) { vec2 cu = d.xz / (y + 0.3) * 0.9 + uCOff * 0.4; cu = vec2(cu.x * 0.35 + cu.y * 0.5, cu.y * 3.2 - cu.x * 2.0); float ci = smoothstep(0.5, 0.82, n2(cu * 1.3) * 0.65 + n2(cu * 3.7 + 7.0) * 0.35) * smoothstep(0.05, 0.4, y) * uCirrus; c = mix(c, uCloudCol * 1.02 + vec3(1.0, 0.75, 0.55) * pow(s, 4.0) * 0.3 * uSun, ci * 0.42); }",
        "  vec3 cc = uCloudCol * (0.82 + 0.18 * n2(uv * 3.4 + 3.0)) + vec3(1.0, 0.8, 0.6) * pow(s, 6.0) * 0.35 * uSun;",
        // 달빛 구름: 밝은 달 둘레 구름은 은빛으로 밝아진다(보름에 가까울수록)
        "  if (uNight > 0.0 && uMoonDir.y > 0.0) { float mk = max(dot(d, uMoonDir), 0.0); cc += vec3(0.55, 0.6, 0.72) * (pow(mk, 24.0) * 0.35 + pow(mk, 4.0) * 0.06) * uNight * (1.0 - cos(6.2832 * uPhase)) * 0.5; }",
        // 노을: 해가 막 지거나 뜰 무렵(해 높이 -6~+8도) 구름 밑이 해 쪽부터 다홍, 분홍으로 물든다. 해가 진 뒤 잠깐 가장 짙다
        "  if (uGlow > 0.0) { float sw = 0.35 + 0.65 * pow(max(dot(normalize(d.xz + 1e-4), normalize(uSunDir.xz + 1e-4)), 0.0), 1.5); cc = mix(cc, vec3(0.98, 0.42, 0.3) * (0.55 + 0.45 * sw) + vec3(0.25, 0.05, 0.15) * (1.0 - sw), uGlow * sw * 0.75); }",
        // 밤엔 도시 불빛이 지평선과 구름 밑을 주황빛으로 옅게 물들인다(흐린 밤일수록 구름이 더 밝다)
        "  float city = uNight * smoothstep(0.0, 0.05, y) * (1.0 - smoothstep(0.05, 0.38, y)); c += vec3(0.16, 0.09, 0.04) * city; cc += vec3(0.15, 0.09, 0.045) * uNight * (0.4 + 0.6 * uCover) * (1.0 - smoothstep(0.0, 0.7, y));",
        "  c = mix(c + vec3(st * 0.85), mix(cc, uHorizon, 1.0 - smoothstep(0.0, 0.3, y)), cl * 0.92);",
        // 빛내림: 해가 낮고 구름이 듬성할 때 해에서 부챗살로 뻗는 빛줄기(해 둘레 방위각 잡음, 느리게 바뀜)
        "  if (uRays > 0.0 && s > 0.6) { vec3 sd = normalize(uSunDir), e1 = normalize(cross(sd, vec3(0.0, 1.0, 0.0))), e2 = cross(e1, sd); vec3 v = d - sd * dot(d, sd);",
        "   float az = atan(dot(v, e2), dot(v, e1)); float bm = smoothstep(0.35, 0.85, n2(vec2(az * 7.0 + 40.0, uTime * 0.015)) * 0.65 + n2(vec2(az * 19.0, 3.0 + uTime * 0.01)) * 0.35);",
        "   c += sc * bm * pow(s, 6.0) * (1.0 - pow(s, 300.0)) * 0.16 * uRays * uSun * smoothstep(0.0, 0.06, y); }",
        // 해무리, 달무리, 무리해: 얇은 털구름(권층운)이 낀 날 해나 달 둘레 22도에 옅은 고리. 안쪽 가장자리는 붉고 바깥은 희게 번진다
        "  if (uHalo > 0.0) { float ha = acos(clamp(dot(d, normalize(uSunDir)), -1.0, 1.0)) - 0.384, ma = acos(clamp(dot(d, uMoonDir), -1.0, 1.0)) - 0.384;",
        "   vec3 hr = mix(vec3(1.0, 0.72, 0.55), vec3(0.95, 0.97, 1.0), smoothstep(-0.006, 0.02, ha)) * (ha > -0.006 ? exp(-ha * ha / 0.0006) : exp(-ha * ha / 0.00002));",
        // 무리해(환일, 해개): 해가 낮을 때(높이 35도 아래) 해와 같은 높이, 양옆 22도쯤에 무지갯빛 밝은 점. 해가 높을수록 조금 더 벌어진다
        "   { vec3 sd = normalize(uSunDir); float es = asin(clamp(sd.y, -1.0, 1.0)); if (es < 0.62 && es > -0.02) { float ed = asin(clamp(d.y, -1.0, 1.0)), daz = acos(clamp(dot(normalize(d.xz + 1e-5), normalize(sd.xz + 1e-5)), -1.0, 1.0)) - 0.384 / cos(es);",
        "    float dog = exp(-daz * daz / (daz < 0.0 ? 0.00012 : 0.0016) - (ed - es) * (ed - es) / 0.0009) * (1.0 - smoothstep(0.4, 0.62, es)); hr += mix(vec3(1.0, 0.5, 0.3), vec3(0.85, 0.92, 1.0), smoothstep(-0.008, 0.03, daz)) * dog * 2.2; } }",
        "   float mr = ma > -0.006 ? exp(-ma * ma / 0.0006) : exp(-ma * ma / 0.00002);",
        "   c += (hr * 0.13 * uSun * (1.0 - uNight) + vec3(0.8, 0.84, 0.95) * mr * 0.07 * uMoonVis * uNight * (0.3 + 0.7 * uPhase * (1.0 - uPhase) * 4.0) * step(0.0, uMoonDir.y)) * uHalo * smoothstep(0.0, 0.08, y); }",
        " }",
        " gl_FragColor = vec4(c, 1.0);",
        " #include <tonemapping_fragment>",
        " #include <colorspace_fragment>",
        " vec3 hzSrgb = linearToOutputTexel(vec4(uHorizon, 1.0)).rgb;",
        " gl_FragColor.rgb = mix(hzSrgb, gl_FragColor.rgb, smoothstep(0.0, 0.10, y));",
        "}"].join("\n")
    });
    const dome = new T.Mesh(new T.SphereGeometry(1, 32, 16), mat);
    dome.scale.setScalar(Math.min(3000, cam.far * .9)); dome.frustumCulled = false; dome.renderOrder = -10; dome.name = "sky-dome";
    scene.add(dome); K.skyDome = dome;
    const met = K.meteors = { t: -1, wait: 8, n: 0, shower: "" };
    // 큰 유성우(실제 날짜, 극대 앞뒤 이틀): [id, 극대 달, 날, 복사점 적경(시), 적위(도), 한국어, 영어, 보는 쪽]
    const SHOWERS = [["qua", 1, 3, 15.3, 49, "사분의자리", "Quadrantid", ["북동쪽", "northeast"]], ["lyr", 4, 22, 18.1, 34, "거문고자리", "Lyrid", ["동쪽", "east"]],
      ["eta", 5, 6, 22.5, -1, "물병자리 에타", "Eta Aquariid", ["동쪽", "east"]], ["per", 8, 12, 3.2, 58, "페르세우스자리", "Perseid", ["북동쪽", "northeast"]],
      ["ori", 10, 21, 6.3, 16, "오리온자리", "Orionid", ["동쪽", "east"]], ["leo", 11, 17, 10.2, 22, "사자자리", "Leonid", ["동쪽", "east"]], ["gem", 12, 14, 7.5, 32, "쌍둥이자리", "Geminid", ["동쪽", "east"]]];
    const SHOW_ON = new URLSearchParams(location.search).get("shower");
    function shower() {
      const now = new Date(); let hit = null;
      for (const s of SHOWERS) { if (SHOW_ON === s[0]) { hit = s; break; } const pk = new Date(now.getFullYear(), s[1] - 1, s[2]); if (Math.abs(now - pk) < 2.5 * 864e5) hit = s; }
      met.shower = hit ? hit[0] : "";
      // 다가오는 극대(3~10일 뒤): KRPG.meteors.next {ko, en, inDays}
      met.next = null; for (const t of SHOWERS) { for (const y of [now.getFullYear(), now.getFullYear() + 1]) { const dd = Math.round((new Date(y, t[1] - 1, t[2]) - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5); if (dd >= 3 && dd <= 10 && (!met.next || dd < met.next.inDays)) met.next = { ko: t[5], en: t[6], inDays: dd }; } }
      return hit ? { id: hit[0], ra: hit[3], dec: hit[4], ko: hit[5], en: hit[6], where: hit[7] } : null;
    }
    shower(); // 시작할 때 한 번(다가오는 극대 알림용)
    const _rad = new T.Vector3(), _gp = new T.Vector3(), _metP = new T.Vector3();
    function radiant(sh) { // 별자리와 같은 식(항성시 KRPG.stars.lst, 캠퍼스 위도)
      const lst = K.stars?.lst; if (lst == null) return null; const lat = (K.D?.origin?.[1] ?? 36) * Math.PI / 180, H = (lst - sh.ra) * Math.PI / 12, de = sh.dec * Math.PI / 180, cd = Math.cos(de);
      return _rad.set(-cd * Math.sin(H), Math.sin(lat) * Math.sin(de) + Math.cos(lat) * cd * Math.cos(H), Math.sin(lat) * cd * Math.cos(H) - Math.cos(lat) * Math.sin(de)).normalize();
    }
    // 달의 위상: 실제 날짜로 2000-01-06 18:14 UTC 삭(새달)부터 29.53일 주기. phase 0 새달, .5 보름, illum 밝은 비율
    const moon = K.moon = { phase: .5, illum: 1 };
    const moonPhase = () => { moon.phase = (((Date.now() - Date.UTC(2000, 0, 6, 18, 14)) / 864e5 / 29.530589) % 1 + 1) % 1; moon.illum = (1 - Math.cos(2 * Math.PI * moon.phase)) / 2; uni.uPhase.value = moon.phase; };
    moonPhase(); setInterval(moonPhase, 10 * 60 * 1000);
    // 별: [이름, 적경(시), 적위(도), 등급]
    const STARS = [["Betelgeuse", 5.919, 7.41, .5], ["Rigel", 5.242, -8.2, .1], ["Bellatrix", 5.419, 6.35, 1.6], ["Alnilam", 5.603, -1.2, 1.7], ["Alnitak", 5.679, -1.94, 1.8], ["Mintaka", 5.533, -.3, 2.2], ["Saiph", 5.796, -9.67, 2.1],
      ["Sirius", 6.752, -16.72, -1.46], ["Procyon", 7.655, 5.22, .34], ["Aldebaran", 4.599, 16.51, .85], ["Capella", 5.278, 46, .08], ["Pollux", 7.755, 28.03, 1.14], ["Castor", 7.577, 31.89, 1.58], ["Alcyone", 3.791, 24.1, 2.9],
      ["Dubhe", 11.062, 61.75, 1.8], ["Merak", 11.031, 56.38, 2.4], ["Phecda", 11.897, 53.69, 2.4], ["Megrez", 12.257, 57.03, 3.3], ["Alioth", 12.9, 55.96, 1.8], ["Mizar", 13.399, 54.93, 2.2], ["Alkaid", 13.792, 49.31, 1.9], ["Polaris", 2.53, 89.26, 2],
      ["Schedar", .675, 56.54, 2.2], ["Caph", .153, 59.15, 2.3], ["Navi", .945, 60.72, 2.2], ["Ruchbah", 1.43, 60.24, 2.7], ["Segin", 1.906, 63.67, 3.4],
      ["Vega", 18.616, 38.78, .03], ["Altair", 19.846, 8.87, .77], ["Deneb", 20.69, 45.28, 1.25], ["Arcturus", 14.261, 19.18, -.05], ["Spica", 13.42, -11.16, 1], ["Antares", 16.49, -26.43, 1], ["Regulus", 10.139, 11.97, 1.35], ["Fomalhaut", 22.961, -29.62, 1.16], ["Hamal", 2.12, 23.46, 2]];
    // 행성 넷(금성, 화성, 목성, 토성): JPL 근사 궤도 요소(J2000, 평균 경도만 시간 따라)로 지구에서 본 적경, 적위. 몇 분의 1도 오차라 맨눈 자리로 충분하다
    const PL = [["Venus", .72333566, .00677672, 3.39467605, 181.9790995, 58517.81538729, 131.60246718, 76.67984255, 1.9],
      ["Mars", 1.52371034, .0933941, 1.84969142, -4.55343205, 19140.30268499, -23.94362959, 49.55953891, 1.05],
      ["Jupiter", 5.202887, .04838624, 1.30439695, 34.39644051, 3034.74612775, 14.72847983, 100.47390909, 1.5],
      ["Saturn", 9.53667594, .05386179, 2.48599187, 49.95424423, 1222.49362201, 92.59887831, 113.66242448, .95]];
    const EARTH = ["Earth", 1.00000261, .01671123, 0, 100.46457166, 35999.37244981, 102.93768193, 0];
    function helio(o, T) { const R = Math.PI / 180, a = o[1], e = o[2], I = o[3] * R, Lm = (o[4] + o[5] * T) * R, vp = o[6] * R, Om = o[7] * R, w = vp - Om;
      const M = ((Lm - vp) % 6.283185 + 6.283185) % 6.283185; let E = M; for (let k = 0; k < 6; k++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
      const xp = a * (Math.cos(E) - e), yp = a * Math.sqrt(1 - e * e) * Math.sin(E), cw = Math.cos(w), sw = Math.sin(w), cO = Math.cos(Om), sO = Math.sin(Om), cI = Math.cos(I), sI = Math.sin(I);
      return [(cw * cO - sw * sO * cI) * xp + (-sw * cO - cw * sO * cI) * yp, (cw * sO + sw * cO * cI) * xp + (-sw * sO + cw * cO * cI) * yp, sw * sI * xp + cw * sI * yp]; }
    function planetsRaDec(days) { const T = days / 36525, ea = helio(EARTH, T), ob = 23.4393 * Math.PI / 180;
      return PL.map(o => { const p = helio(o, T), x = p[0] - ea[0], y = p[1] - ea[1], z = p[2] - ea[2], ye = y * Math.cos(ob) - z * Math.sin(ob), ze = y * Math.sin(ob) + z * Math.cos(ob);
        return [o[0], ((Math.atan2(ye, x) * 12 / Math.PI) % 24 + 24) % 24, Math.atan2(ze, Math.hypot(x, ye)) * 180 / Math.PI, o[8]]; }); }
    K.planetsRaDec = planetsRaDec;
    const starApi = K.stars = { lst: 0, up: [], planets: [] }; let starT = 0;
    function placeStars() {
      // 오늘(실제 날짜, 한국 시각)의 게임 시각을 세계시로 바꿔 그리니치 항성시를 셈하고 캠퍼스 경도를 더한다
      const now = new Date(Date.now() + 9 * 3600e3), hr = K.clock?.hour ?? now.getUTCHours();
      const ut = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) + (hr - 9) * 3600e3, D = (ut - Date.UTC(2000, 0, 1, 12)) / 864e5;
      const lon = K.D?.origin?.[0] ?? 127.5, lat = (K.D?.origin?.[1] ?? 36) * Math.PI / 180, lst = ((18.697374558 + 24.06570982441908 * D + lon / 15) % 24 + 24) % 24;
      starApi.lst = lst; starApi.up = [];
      // 은하 북극(적경 12.86시, 적위 27.13도)과 은하 중심(17.76시, -28.94도)
      const dirOf = (ra, dec, v) => { const H = (lst - ra) * Math.PI / 12, de = dec * Math.PI / 180, cd = Math.cos(de); return v.set(-cd * Math.sin(H), Math.sin(lat) * Math.sin(de) + Math.cos(lat) * cd * Math.cos(H), Math.sin(lat) * cd * Math.cos(H) - Math.cos(lat) * Math.sin(de)); };
      const gp = dirOf(12.857, 27.13, _gp); uni.uGal.value.set(gp.x, gp.y, gp.z, uni.uGal.value.w); dirOf(17.761, -28.94, uni.uGC.value);
      starApi.planets = []; planetsRaDec(D).forEach((p, i) => { const v = dirOf(p[1], p[2], uni.uPl.value[i]); uni.uPl.value[i].w = p[3]; if (v.y > .05) starApi.planets.push(p[0]); });
      STARS.forEach((s, i) => {
        const H = (lst - s[1]) * Math.PI / 12, de = s[2] * Math.PI / 180, cd = Math.cos(de);
        const y = Math.sin(lat) * Math.sin(de) + Math.cos(lat) * cd * Math.cos(H);
        uni.uStars.value[i].set(-cd * Math.sin(H), y, Math.sin(lat) * cd * Math.cos(H) - Math.cos(lat) * Math.sin(de), Math.max(.45, Math.min(1.5, 1.2 - .25 * s[3])));
        if (y > .17) starApi.up.push(s[0]);
      });
    }
    const deep = new T.Color("#2f63b0"), night = new T.Color("#050a18"), hsl = {};
    (K.onRender || K.onFrame)(function (dt) {
      dome.position.copy(cam.position);
      { const nw = performance.now(); if (nw - starT > 2000) { starT = nw; placeStars(); } } // 실제 시간 2초마다(프레임이 느려도)
      const hz = scene.fog.color; uni.uHorizon.value.copy(hz);
      // 밝기로 낮과 밤을 가늠해 하늘 꼭대기 색을 정한다(낮엔 짙은 파랑 쪽, 밤엔 거의 검정)
      hz.getHSL(hsl); const L = hsl.l, day = Math.max(0, Math.min(1, (L - .12) / .45));
      uni.uZenith.value.copy(hz).lerp(deep, .55 * day).lerp(night, (1 - day) * .6);
      uni.uNight.value = Math.max(0, 1 - day * 3);
      // 달은 18시쯤 동쪽(+x)에서 떠서 자정에 남쪽 하늘 높이, 6시쯤 서쪽으로 진다
      // 달 길(실제 위상): 달은 해보다 날마다 50분쯤 늦게 남중한다. 새달은 해와 함께, 상현은 낮 12시쯤 떠서 저녁에 남쪽, 보름은 해 질 때 떠서 자정에 남쪽.
      // 적위는 해와 위상으로 어림(보름달은 해 반대편이라 겨울엔 높고 여름엔 낮다). 해 길과 같은 식(+x 동쪽, +z 남쪽)
      const hr = K.clock?.hour ?? 0, st = K.clock?.sun, lat = st ? st.lat : .63, noon = st ? st.noon : 12.5, sdec = st ? st.dec : 0;
      const mdec = sdec * Math.cos(2 * Math.PI * moon.phase), H = ((((hr - noon - moon.phase * 24.84) % 24) + 36) % 24 - 12) * Math.PI / 12, cd = Math.cos(mdec);
      uni.uMoonDir.value.set(-cd * Math.sin(H), Math.sin(lat) * Math.sin(mdec) + Math.cos(lat) * cd * Math.cos(H), Math.sin(lat) * cd * Math.cos(H) - Math.cos(lat) * Math.sin(mdec)).normalize();
      const alt = uni.uMoonDir.value.y; moon.dir = uni.uMoonDir.value; moon.alt = Math.asin(Math.max(-1, Math.min(1, alt))) * 57.3;
      moon.light = moon.illum * Math.max(0, Math.min(1, (alt + .02) / .12)); // 달이 떠 있어야 밤길이 밝다
      { const mq = MILKY; uni.uGal.value.w = mq === "off" ? 0 : mq === "on" ? 1 : Math.max(0, 1 - moon.light * .85); K.milky = uni.uGal.value.w * uni.uNight.value * Math.max(0, Math.min(1, (.85 - uni.uCover.value) / .25)); }
      // 낮달: 해가 떠 있어도 달이 하늘에 있으면 옅게 보인다(밤의 0.3쯤)
      uni.uMoonVis.value = alt > -.02 ? uni.uNight.value + (1 - uni.uNight.value) * .3 * Math.min(1, moon.illum * 3) : 0;
      // 구름 양은 실제 날씨(campus-weather.js의 cloud, 0..1)를 따르고, 날씨를 모를 때도 맑은 날 구름 몇 점은 띄운다
      const W = K.weather || {}, wet = W.kind === "rain" || W.kind === "snow";
      const cs = dt * (.5 + 3 * (K.wind?.strength ?? .15)); uni.uTime.value += cs; // 바람이 세면 구름이 빨리 흘러간다
      uni.uCOff.value.x -= cs * .0127 * (K.wind?.dx ?? .87); uni.uCOff.value.y -= cs * .0127 * (K.wind?.dz ?? .49); // 바람이 불어 가는 쪽으로
      uni.uCover.value += ((wet ? (W.sunshower ? .45 : .85) : .28 + .55 * (W.cloud || 0)) - uni.uCover.value) * Math.min(1, dt);
      // 구름 색: 낮엔 흰색, 비 오면 회색, 밤엔 지평선 색보다 조금 밝게
      uni.uCloudCol.value.setRGB(1, 1, 1).multiplyScalar(wet ? .62 : .95).lerp(hz, .35).lerp(hz, 1 - day).offsetHSL(0, 0, (1 - day) * .04);
      // 별똥별: 맑은 밤에 20~60초마다 한 번, 0.7초쯤 걸려 긋는다
      if (uni.uNight.value > .5 && uni.uCover.value < .6) {
        if (met.t < 0 && (met.wait -= dt) <= 0) {
          const sh = shower(), R = sh && radiant(sh);
          if (R && R.y > .05 && Math.random() < .75) {
            // 유성우: 복사점(radiant)에서 바깥으로 뻗는 길. 복사점과 수직인 아무 방향 p로 큰 원을 따라 a1에서 a2까지
            _metP.set(Math.random() - .5, Math.random() - .5, Math.random() - .5); _metP.addScaledVector(R, -_metP.dot(R)).normalize();
            const a1 = .25 + Math.random() * .45, a2 = a1 + .18 + Math.random() * .2;
            uni.uMA.value.copy(R).multiplyScalar(Math.cos(a1)).addScaledVector(_metP, Math.sin(a1)).normalize(); uni.uMB.value.copy(R).multiplyScalar(Math.cos(a2)).addScaledVector(_metP, Math.sin(a2)).normalize();
            if (uni.uMB.value.y < .08) { met.wait = .5; return; }
          } else { const az = Math.random() * 6.28, el = .5 + Math.random() * .5, dz = az + (Math.random() < .5 ? -1 : 1) * (.25 + Math.random() * .25);
            uni.uMA.value.set(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)); uni.uMB.value.set(Math.cos(dz) * Math.cos(el - .3), Math.sin(el - .3), Math.sin(dz) * Math.cos(el - .3)); }
          met.t = 0; met.wait = sh ? 4 + Math.random() * 8 : 20 + Math.random() * 40; met.n++;
          if (sh && met.told !== sh.id + new Date().getDate()) { met.told = sh.id + new Date().getDate(); K.toast?.(I18N.L(`🌠 오늘 밤은 ${sh.ko} 유성우가 한창이에요. ${sh.where[0]} 하늘을 보세요`, `🌠 The ${sh.en} meteor shower is at its peak tonight. Look ${sh.where[1]}`), true); } }
      }
      if (met.t >= 0) { met.t += dt / .7; uni.uMet.value.set(Math.min(1, met.t), met.t < 1 ? Math.sin(Math.min(1, met.t) * Math.PI) : 0); if (met.t >= 1) { met.t = -1; uni.uMet.value.y = 0; } }
      // 무지개: 땅이 아직 젖어 있고(비 그친 뒤) 비는 그쳤으며, 해가 낮게 떠 있을 때(해 높이 42도 아래) 몇 분 동안
      // 무리: 실제 높은 구름이 끼고 낮은 구름이 적은 마른 날(구름 층을 모르면 옅게 덮인 날 셋에 하루꼴). ?halo=on 이면 늘
      { const dd = Math.floor(Date.now() / 864e5), lucky = ((dd * 2654435761) >>> 0) % 3 === 0, cv = uni.uCover.value;
        // 실제 구름 층을 알면: 높은 구름(권층운) 4할 넘고 낮은 구름 4할 아래인 마른 날. 모르면 날짜 셋에 하루꼴
        const real = W.cloudHigh != null && W.cloudLow != null, want = HALO || (!wet && W.kind !== "fog" && (real ? W.cloudHigh >= .4 && W.cloudLow < .4 : lucky && cv > .45 && cv < .8)) ? 1 : 0;
        uni.uHalo.value += (want - uni.uHalo.value) * Math.min(1, dt * .2); K.halo = uni.uHalo.value; }
      { const cw = HALO ? .65 : W.cloudHigh != null && W.kind !== "rain" && W.kind !== "snow" ? Math.max(0, W.cloudHigh - .1) / .9 : 0; uni.uCirrus.value += (cw - uni.uCirrus.value) * Math.min(1, dt * .2); }
      // 빛내림: 해가 낮을 때(해 높이 17도 아래) 구름이 듬성한(.25~.75) 마른 날. ?rays=on 이면 늘
      { const sy = uni.uSunDir.value.y, cv = uni.uCover.value, want = (RAYS || (!wet && W.kind !== "fog" && cv > .25 && cv < .75 && sy > -.02 && sy < .3)) && uni.uSun.value > .1 ? 1 : 0;
        uni.uRays.value += (want - uni.uRays.value) * Math.min(1, dt * .3); K.rays = uni.uRays.value; }
      // 노을 세기: 해의 참 높이(해 길은 그림자 때문에 7도 아래로 안 내려가니 따로 셈). 해 높이 +1도쯤 가장 짙고, -6도와 +8도에서 사라진다. 흐린 날은 구름이 해를 가려 옅다
      { const st2 = K.clock?.sun, hr2 = K.clock?.hour ?? 12; let g = 0;
        if (st2) { const H = (hr2 - st2.noon) * Math.PI / 12, alt = Math.asin(Math.sin(st2.lat) * Math.sin(st2.dec) + Math.cos(st2.lat) * Math.cos(st2.dec) * Math.cos(H)) * 57.3;
          g = alt > 1 ? Math.max(0, 1 - (alt - 1) / 7) : Math.max(0, 1 - (1 - alt) / 7); K.sunAlt = alt; }
        g *= wet ? .15 : 1 - Math.max(0, uni.uCover.value - .7) * 2.5; if (GLOW) g = 1;
        uni.uGlow.value += (Math.max(0, g) - uni.uGlow.value) * Math.min(1, dt * .5); K.glow = uni.uGlow.value; }
      const sunUp = uni.uSunDir.value.y, bowWant = BOW ? 1 : W.sunshower && sunUp > .03 && sunUp < .6 ? .8 : W.kind !== "rain" && W.kind !== "snow" && (W.wet || 0) > .25 && sunUp > .03 && sunUp < .6 && uni.uSun.value > .3 ? Math.min(1, ((W.wet || 0) - .25) * 3) : 0;
      uni.uBow.value += (bowWant - uni.uBow.value) * Math.min(1, dt * .5); K.rainbow = uni.uBow.value;
      const S = K.sun; if (S) { uni.uSunDir.value.copy(S.position); if (S.target) uni.uSunDir.value.sub(S.target.position); uni.uSunDir.value.normalize(); uni.uSun.value = Math.min(1, S.intensity / 1.2) * (uni.uSunDir.value.y > -.05 ? 1 : 0); }
    });
  });
})();
