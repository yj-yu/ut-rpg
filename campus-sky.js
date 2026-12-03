/* campus-sky.js: 한 가지 색이던 하늘을 위로 갈수록 짙어지는 하늘 돔으로. 지평선은 안개 색(campus-clock.js가 시간 따라 바꾼다, 톤매핑 없이 예전 배경처럼)과
   같아서 먼 땅과 이어진다. 해 둘레는 따뜻하게 번지고, 밤에는 희미한 별과 달이 보인다. 구름은 천천히 흐르고 실제 날씨가 흐리면 많아진다. 구 하나(그리기 호출 1번), 계산은 셰이더에서.
   끄기: ?sky=flat. 맑은 밤엔 가끔 별똥별. API: KRPG.skyDome, KRPG.meteors {n} */
(function () {
  "use strict";
  const K = window.KRPG;
  if (new URLSearchParams(location.search).get("sky") === "flat") return;
  K.onBuilt(function () {
    const T = K.T, scene = K.scene, cam = K.camera; if (!cam || !scene.fog) return;
    const uni = { uHorizon: { value: new T.Color() }, uZenith: { value: new T.Color() }, uSunDir: { value: new T.Vector3(0, 1, 0) }, uSun: { value: 0 }, uNight: { value: 0 },
      uMoonDir: { value: new T.Vector3(0, 1, 0) }, uTime: { value: 0 }, uCover: { value: .3 }, uCloudCol: { value: new T.Color(1, 1, 1) }, uMA: { value: new T.Vector3(0, 1, 0) }, uMB: { value: new T.Vector3(1, 0, 0) }, uMet: { value: new T.Vector2(0, 0) }, uOct: { value: K.tier === "low" ? 3 : 4 } };
    const mat = new T.ShaderMaterial({
      uniforms: uni, side: T.BackSide, depthWrite: false, fog: false, toneMapped: false,
      vertexShader: "varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }",
      fragmentShader: [
        "uniform vec3 uHorizon; uniform vec3 uZenith; uniform vec3 uSunDir; uniform float uSun; uniform float uNight; uniform vec3 uMoonDir; uniform float uTime; uniform float uCover; uniform vec3 uCloudCol; uniform vec3 uMA; uniform vec3 uMB; uniform vec2 uMet; uniform int uOct; varying vec3 vDir;",
        "float h(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }",
        "float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);",
        " return mix(mix(h(vec3(i, 0.0)), h(vec3(i + vec2(1.0, 0.0), 0.0)), f.x), mix(h(vec3(i + vec2(0.0, 1.0), 0.0)), h(vec3(i + vec2(1.0, 1.0), 0.0)), f.x), f.y); }",
        "float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int k = 0; k < 5; k++){ if (k >= uOct) break; s += a * n2(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; } return s; }",
        "void main(){ vec3 d = normalize(vDir); float y = max(d.y, 0.0);",
        " vec3 c = mix(uHorizon, uZenith, pow(y, 0.55));",
        " float s = max(dot(d, normalize(uSunDir)), 0.0);",
        " c += vec3(1.0, 0.78, 0.5) * (pow(s, 12.0) * 0.28 + pow(s, 600.0) * 0.9) * uSun;",
        // 지평선 아래는 안개 색뿐이라 별과 구름 계산을 건너뛴다. 별과 달은 밤에만, 하늘이 구름으로 덮이면(비, 눈, 흐림) 가려진다
        " if (y > 0.0) {",
        "  float st = 0.0, un = uNight * (1.0 - smoothstep(0.6, 0.85, uCover)); if (un > 0.0) { vec3 q = floor(d * 380.0); st = step(0.9965, h(q)) * smoothstep(0.08, 0.35, y) * un;",
        // 달: 시각 따라 하늘을 가로지르는 둥근 원판과 옅은 달무리. 원판 안에 무늬를 조금 넣는다
        "   float m = dot(d, uMoonDir); float disk = smoothstep(0.99955, 0.99975, m);",
        "   c += (vec3(0.92, 0.94, 1.0) * disk * (0.82 + 0.18 * n2(d.xz * 900.0)) + vec3(0.55, 0.6, 0.75) * pow(max(m, 0.0), 260.0) * 0.18) * un; st *= 1.0 - disk;",
        // 별똥별: 맑은 밤 가끔 하늘에 짧은 빛줄기가 긋는다(uMet.y가 0이면 건너뛴다). A에서 B로 가는 큰 원 위의 꼬리 달린 선분
        "   if (uMet.y > 0.0) { vec3 mn = normalize(cross(uMA, uMB)); vec3 mh = normalize(mix(uMA, uMB, uMet.x)), mt = normalize(mix(uMA, uMB, max(0.0, uMet.x - 0.3)));",
        "    float off = abs(dot(d, mn)); if (off < 0.004 && dot(cross(mt, d), mn) > 0.0 && dot(cross(d, mh), mn) > 0.0) { float a = acos(clamp(dot(mt, d), -1.0, 1.0)) / max(1e-4, acos(clamp(dot(mt, mh), -1.0, 1.0)));",
        "     c += vec3(0.9, 0.95, 1.0) * (1.0 - smoothstep(0.0, 0.004, off)) * a * a * uMet.y * un; } } }",
        // 구름: 하늘을 위쪽 평면에 펼쳐 놓고 잡음을 깐다. 지평선 가까이는 안개에 묻히게 흐린다
        "  vec2 uv = d.xz / (y + 0.12) * 1.6 + vec2(uTime * 0.012, uTime * 0.004);",
        "  float th = 0.66 - uCover * 0.36; float cl = smoothstep(th, th + 0.2, fbm(uv)) * smoothstep(0.0, 0.25, y);",
        "  vec3 cc = uCloudCol * (0.82 + 0.18 * n2(uv * 3.4 + 3.0)) + vec3(1.0, 0.8, 0.6) * pow(s, 6.0) * 0.35 * uSun;",
        "  c = mix(c + vec3(st * 0.85), mix(cc, uHorizon, 1.0 - smoothstep(0.0, 0.3, y)), cl * 0.92);",
        " }",
        " gl_FragColor = vec4(c, 1.0);",
        " #include <colorspace_fragment>",
        "}"].join("\n")
    });
    const dome = new T.Mesh(new T.SphereGeometry(1, 32, 16), mat);
    dome.scale.setScalar(Math.min(3000, cam.far * .9)); dome.frustumCulled = false; dome.renderOrder = -10; dome.name = "sky-dome";
    scene.add(dome); K.skyDome = dome;
    const met = K.meteors = { t: -1, wait: 8, n: 0 };
    const deep = new T.Color("#2f63b0"), night = new T.Color("#050a18"), hsl = {};
    K.onFrame(function (dt) {
      dome.position.copy(cam.position);
      const hz = scene.fog.color; uni.uHorizon.value.copy(hz);
      // 밝기로 낮과 밤을 가늠해 하늘 꼭대기 색을 정한다(낮엔 짙은 파랑 쪽, 밤엔 거의 검정)
      hz.getHSL(hsl); const L = hsl.l, day = Math.max(0, Math.min(1, (L - .12) / .45));
      uni.uZenith.value.copy(hz).lerp(deep, .55 * day).lerp(night, (1 - day) * .6);
      uni.uNight.value = Math.max(0, 1 - day * 3);
      // 달은 18시쯤 동쪽(+x)에서 떠서 자정에 남쪽 하늘 높이, 6시쯤 서쪽으로 진다
      const hr = K.clock?.hour ?? 0, a = (((hr - 18) % 24 + 24) % 24) / 12 * Math.PI;
      uni.uMoonDir.value.set(Math.cos(a) * .85, Math.max(.06, Math.sin(a) * .8), .45).normalize();
      // 구름 양은 실제 날씨(campus-weather.js의 cloud, 0..1)를 따르고, 날씨를 모를 때도 맑은 날 구름 몇 점은 띄운다
      const W = K.weather || {}, wet = W.kind === "rain" || W.kind === "snow";
      uni.uTime.value += dt; uni.uCover.value += ((wet ? .85 : .28 + .55 * (W.cloud || 0)) - uni.uCover.value) * Math.min(1, dt);
      // 구름 색: 낮엔 흰색, 비 오면 회색, 밤엔 지평선 색보다 조금 밝게
      uni.uCloudCol.value.setRGB(1, 1, 1).multiplyScalar(wet ? .62 : .95).lerp(hz, .35).lerp(hz, 1 - day).offsetHSL(0, 0, (1 - day) * .04);
      // 별똥별: 맑은 밤에 20~60초마다 한 번, 0.7초쯤 걸려 긋는다
      if (uni.uNight.value > .5 && uni.uCover.value < .6) {
        if (met.t < 0 && (met.wait -= dt) <= 0) { const az = Math.random() * 6.28, el = .5 + Math.random() * .5, dz = az + (Math.random() < .5 ? -1 : 1) * (.25 + Math.random() * .25);
          uni.uMA.value.set(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)); uni.uMB.value.set(Math.cos(dz) * Math.cos(el - .3), Math.sin(el - .3), Math.sin(dz) * Math.cos(el - .3)); met.t = 0; met.wait = 20 + Math.random() * 40; met.n++; }
      }
      if (met.t >= 0) { met.t += dt / .7; uni.uMet.value.set(Math.min(1, met.t), met.t < 1 ? Math.sin(Math.min(1, met.t) * Math.PI) : 0); if (met.t >= 1) { met.t = -1; uni.uMet.value.y = 0; } }
      const S = K.sun; if (S) { uni.uSunDir.value.copy(S.position).sub(S.target ? S.target.position : new T.Vector3()).normalize(); uni.uSun.value = Math.min(1, S.intensity / 1.2) * (uni.uSunDir.value.y > -.05 ? 1 : 0); }
    });
  });
})();
