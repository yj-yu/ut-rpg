/* campus-weather.js: 캠퍼스가 있는 도시의 지금 실제 날씨(Open-Meteo, CC BY 4.0)를 화면에 입힌다.
   비, 눈은 캐릭터 둘레 입자(휴대폰 160개, 그 밖 360개, 그리기 호출 1번), 흐리면 해를 어둡게, 안개면 시야를 줄인다.
   시계(campus-clock.js)가 K.weather.light, K.weather.cloud를 읽어 하늘색과 햇빛에 섞는다. 위치는 campus.json origin.
   기본은 게임 날씨: 실제 날씨를 받지 않고 날짜와 두 시간 단위 시각으로 정한 날씨(대체로 맑고, 가끔 구름, 비, 겨울엔 눈)를 쓴다.
   모든 사람이 같은 시각에 같은 날씨를 본다. 실제 날씨는 설정 갈래의 '실제 날씨' 칸으로 켠다(SCHOOL.id + ".realwx"에 저장).
   주소: ?weather=off 날씨 끄기, ?weather=real(또는 on) 실제 날씨, ?weather=game 게임 날씨. 자동 테스트(navigator.webdriver)에서는 ?weather=on/real/game 일 때만 켠다.
   API: KRPG.weather {code, temp, feels(체감 기온), uv(자외선 지수), alert("cold" 한파, "heat" 폭염, "tropical" 열대야, "chill" 꽃샘추위, ""), kind, windKmh, windDir(불어오는 방위각), light(0..1 햇빛 배율), cloud(0..1), cloudLow, cloudHigh(0..1, 모르면 null), vis(가시거리 m), hail(우박), sunshower(여우비), sleet(진눈깨비), wet(0..1 땅 젖음), snow(0..1 눈 쌓임), frost(0..1 새벽 서리), soon(두 시간 안 비, 눈 소식 {kind, inH, prob}), haze(0..1 미세먼지, 황사), pm10, dust, label()} */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b);
  const QS = new URLSearchParams(location.search);
  const FORCE_HAZE = QS.get("haze") === "on"; // 시험: 미세먼지 매우 나쁨처럼
  const W = K.weather = { code: -1, temp: null, kind: "none", light: 1, cloud: 0, at: 0, label: () => "" };
  const QW = QS.get("weather");
  if (QW === "off" || (navigator.webdriver && !["on", "real", "game"].includes(QW))) return;
  const RKEY = (window.SCHOOL?.id || "campus") + ".realwx";
  let forced = QW === "on" || QW === "real" ? true : QW === "game" ? false : null; // 주소로 정한 값(설정을 바꾸면 풀린다)
  const isReal = () => { if (forced != null) return forced; try { return localStorage.getItem(RKEY) === "1"; } catch (e) { return false; } };
  W.real = isReal();
  const RAIN = [51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99], SNOW = [71, 73, 75, 77, 85, 86];
  W.label = () => {
    if (W.code < 0) return "";
    const k = { rain: L("비", "Rain"), snow: L("눈", "Snow"), fog: L("안개", "Fog"), cloudy: L("흐림", "Cloudy"), partly: L("구름 조금", "Partly cloudy"), clear: L("맑음", "Clear") }[W.kind] || "";
    return k + (W.temp == null ? "" : " " + Math.round(W.temp) + "°C");
  };
  K.onBuilt(function () {
    const T = K.T, scene = K.scene, o = K.D?.origin;
    if (!o) return;
    let soonKey = "";
    // 게임 날씨: 날짜와 두 시간 칸으로 정한 날씨를 Open-Meteo 응답과 같은 모양으로 만든다(아래 처리 그대로 탄다)
    const hash = n => { n = (n ^ 61) ^ (n >>> 16); n = Math.imul(n, 9); n ^= n >>> 4; n = Math.imul(n, 0x27d4eb2d); n ^= n >>> 15; return (n >>> 0) / 4294967296; };
    const TMEAN = [-2, 1, 6, 12, 18, 22, 25, 26, 21, 15, 7, 0];
    function slotWx(t) {
      const d = new Date(t), slot = Math.floor(t / 7200000), m = d.getMonth(), r = hash(slot * 7 + 3), r2 = hash(slot * 13 + 5);
      const winter = m === 11 || m <= 1, rainy = m >= 5 && m <= 7; // 장마철엔 비가 조금 잦다
      const pRain = rainy ? .16 : .08, pFog = d.getHours() >= 5 && d.getHours() < 9 ? .05 : 0;
      let code, cloud;
      if (r < pRain) { code = winter && r2 < .7 ? (r2 < .2 ? 73 : 71) : r2 < .25 ? 53 : r2 < .45 ? 80 : 61; cloud = code === 80 ? .4 : .8 + r2 * .15; }
      else if (r < pRain + pFog) { code = 45; cloud = .5; }
      else if (r < pRain + pFog + .12) { code = 3; cloud = .7 + r2 * .2; }
      else if (r < pRain + pFog + .42) { code = 2; cloud = .3 + r2 * .3; }
      else { code = r2 < .5 ? 0 : 1; cloud = r2 * .2; }
      return { code, cloud };
    }
    function gameJs() {
      const now = Date.now(), d = new Date(now), m = d.getMonth(), h = d.getHours() + d.getMinutes() / 60, cur = slotWx(now), slot = Math.floor(now / 7200000);
      const temp = TMEAN[m] + 4 * Math.sin((h - 9) / 24 * Math.PI * 2) + (hash(Math.floor(now / 86400000)) - .5) * 4 - (cur.cloud > .7 ? 1.5 : 0);
      const nx = [1, 2].map(i => slotWx(now + i * 3600000)), wet = c => [53, 61, 71, 73, 80].includes(c);
      const sunUp = h > 6.5 && h < 18.5, uv = sunUp ? Math.max(0, Math.sin((h - 6.5) / 12 * Math.PI)) * (m >= 4 && m <= 8 ? 7 : 4) * (1 - cur.cloud * .6) : 0;
      return { current: { weather_code: cur.code, temperature_2m: temp, apparent_temperature: temp, cloud_cover: cur.cloud * 100, cloud_cover_low: cur.cloud * 70, cloud_cover_high: cur.cloud * 40,
          visibility: cur.code === 45 ? 2500 : wet(cur.code) ? 12000 : 24000, wind_speed_10m: 4 + hash(slot * 17 + 1) * 12, wind_direction_10m: (m >= 10 || m <= 2 ? 300 : 200) + hash(slot * 19) * 60 },
        hourly: { weather_code: [cur.code, nx[0].code, nx[1].code], precipitation_probability: [0, ...nx.map(x => wet(x.code) ? 70 : 10)], uv_index: [uv] } };
    }
    async function refresh() {
      try {
        let js;
        W.real = isReal();
        if (!W.real) js = gameJs(); else {
        const q = new URLSearchParams({ latitude: o[1].toFixed(3), longitude: o[0].toFixed(3), current: "temperature_2m,apparent_temperature,weather_code,cloud_cover,cloud_cover_low,cloud_cover_high,visibility,wind_speed_10m,wind_direction_10m", hourly: "precipitation_probability,weather_code,uv_index", forecast_hours: "3", timezone: "Asia/Seoul" });
        const r = await fetch("https://api.open-meteo.com/v1/forecast?" + q, { signal: AbortSignal.timeout(10000) });
        if (!r.ok) return;
        js = await r.json(); }
        const c = js.current || {};
        if (!Number.isFinite(c.weather_code)) return;
        W.code = c.weather_code; W.temp = Number.isFinite(c.temperature_2m) ? c.temperature_2m : null; W.at = Date.now();
        W.feels = Number.isFinite(c.apparent_temperature) ? c.apparent_temperature : null;
        W.cloud = Math.max(0, Math.min(1, (c.cloud_cover || 0) / 100));
        // 낮은 구름, 높은 구름(털구름) 양(0..1). 높은 구름만 끼면 해무리와 무리해가 선다(campus-sky.js)
        W.vis = Number.isFinite(c.visibility) ? c.visibility : null; // 가시거리(m)
        W.cloudLow = Number.isFinite(c.cloud_cover_low) ? c.cloud_cover_low / 100 : null; W.cloudHigh = Number.isFinite(c.cloud_cover_high) ? c.cloud_cover_high / 100 : null;
        // 바람(km/h, 불어오는 방위각). 세기와 방향은 campus-wind.js가 KRPG.wind로 넘긴다
        W.windKmh = Number.isFinite(c.wind_speed_10m) ? c.wind_speed_10m : null; W.windDir = Number.isFinite(c.wind_direction_10m) ? c.wind_direction_10m : null;
        W.kind = SNOW.includes(W.code) ? "snow" : RAIN.includes(W.code) ? "rain" : [45, 48].includes(W.code) ? "fog" : W.cloud > .65 ? "cloudy" : W.cloud > .25 ? "partly" : "clear";
        // 여우비: 비가 오는데 하늘이 반 넘게 열려 있다(약한 비, 소나기). 해가 떠 있으면 하루 한 번 알림
        W.sunshower = W.kind === "rain" && W.cloud < .55 && ![65, 67, 82, 95, 96, 99].includes(W.code);
        if (W.sunshower && (K.clock?.isDay ?? true)) { const key = (window.SCHOOL?.id || "campus") + ".foxrain", day = new Date().toDateString(); let last = ""; try { last = localStorage.getItem(key) || ""; } catch (e) {}
          if (last !== day) { try { localStorage.setItem(key, day); } catch (e) {} K.toast?.(L("🌦 해가 났는데 비가 와요, 여우비예요. 해를 등지고 무지개를 찾아봐요", "🌦 Sun and rain at once, a sun shower. Turn your back to the sun and look for a rainbow")); } }
        W.light = 1 - W.cloud * .45 - (W.kind === "rain" || W.kind === "snow" ? .15 : 0);
        // 곧 올 비나 눈: 앞으로 두 시간 안에 강수 확률 60% 넘고 비, 눈 날씨 코드면 W.soon {kind, inH, prob}. 지금 이미 오면 없다
        // 자외선(지금 시각 UV 지수): 8 넘는 한낮이면 하루 한 번 알림
        { const uv = js.hourly?.uv_index?.[0]; W.uv = Number.isFinite(uv) ? uv : null; const hr = new Date().getHours();
          if (W.uv >= 8 && hr >= 10 && hr < 16) { const key = (window.SCHOOL?.id || "campus") + ".uv", day = new Date().toDateString(); let last = ""; try { last = localStorage.getItem(key) || ""; } catch (e) {}
            if (last !== day) { try { localStorage.setItem(key, day); } catch (e) {} K.toast?.(L(`😎 자외선이 아주 강해요(UV ${Math.round(W.uv)}). 나무 그늘 따라 걸어요`, `😎 Very high UV (index ${Math.round(W.uv)}). Walk in the shade of the trees`)); } } }
        W.soon = null; const hp = js.hourly?.precipitation_probability, hc = js.hourly?.weather_code;
        if (hp && hc && W.kind !== "rain" && W.kind !== "snow") for (let i = 1; i < Math.min(3, hp.length); i++) {
          const k = SNOW.includes(hc[i]) ? "snow" : RAIN.includes(hc[i]) ? "rain" : ""; if (k && hp[i] >= 60) { W.soon = { kind: k, inH: i, prob: hp[i] }; break; } }
        if (W.soon) { const key = W.soon.kind + new Date().getHours(); if (soonKey !== key) { soonKey = key; const s = W.soon;
          K.toast?.(s.kind === "snow" ? L(`❄️ ${s.inH}시간 안에 눈 소식(${s.prob}%)`, `❄️ Snow likely within ${s.inH}h (${s.prob}%)`) : L(`☂️ ${s.inH}시간 안에 비 소식(${s.prob}%), 우산 챙겨요`, `☂️ Rain likely within ${s.inH}h (${s.prob}%), grab an umbrella`)); } }
        // 한파와 폭염(기상청 주의보 기준을 빌림: 기온 -12°C 이하, 체감 33°C 이상): 하루 한 번 알림
        { const hr = new Date().getHours(); W.alert = W.temp != null && W.temp <= -12 ? "cold" : W.feels != null && W.feels >= 33 ? "heat" : W.temp != null && W.temp >= 25 && (hr >= 21 || hr < 6) ? "tropical" : W.temp != null && W.temp <= 2 && [3, 4].includes(new Date().getMonth() + 1) ? "chill" : ""; } // 꽃샘추위: 3~4월에 2°C 아래 // 열대야: 밤(21~6시)에도 25°C 넘음
        if (W.alert) { const key = (window.SCHOOL?.id || "campus") + ".wxalert", day = W.alert + new Date().toDateString(); let last = ""; try { last = localStorage.getItem(key) || ""; } catch (e) {}
          if (last !== day) { try { localStorage.setItem(key, day); } catch (e) {} K.toast?.(W.alert === "cold" ? L(`🥶 한파예요(${Math.round(W.temp)}°C). 건물 안에서 잠깐씩 몸 녹이며 다녀요`, `🥶 Cold wave (${Math.round(W.temp)}°C). Duck into buildings now and then to warm up`) : W.alert === "chill" ? L(`🌸 꽃샘추위예요(${Math.round(W.temp)}°C). 꽃은 피었는데 바람이 차요, 겉옷 챙겨요`, `🌸 A spring cold snap (${Math.round(W.temp)}°C). The blossoms are out but the wind bites, so grab a jacket`) : W.alert === "tropical" ? L(`🌙 열대야예요(밤 ${Math.round(W.temp)}°C). 연못가나 잔디밭 바람이 그나마 시원해요`, `🌙 Tropical night (${Math.round(W.temp)}°C after dark). The breeze by the pond or on the lawn helps a little`) : L(`🥵 폭염이에요(체감 ${Math.round(W.feels)}°C). 그늘로 다니고 물 자주 마셔요`, `🥵 Heat wave (feels like ${Math.round(W.feels)}°C). Stay in the shade and drink water often`)); } }
        K.emit("weather", W);
        badge();
      } catch (e) { /* 날씨를 못 받으면 맑은 하늘 그대로 */ }
    }
    // 시계 패널 아래 한 줄
    let tag = null;
    function badge() {
      const p = document.getElementById("gk-time"); if (!p) return;
      if (!tag) {
        tag = document.createElement("a"); tag.target = "_blank"; tag.rel = "noopener";
        tag.style.cssText = "display:block;margin-top:4px;color:#d6e8ff;font-size:11px;text-decoration:none";
        p.appendChild(tag);
      }
      if (W.real) { tag.href = "https://open-meteo.com/"; tag.title = L("지금 이 도시의 실제 날씨(Open-Meteo)", "Real weather in this city right now (Open-Meteo)"); }
      else { tag.removeAttribute("href"); tag.title = L("게임 날씨예요. 설정에서 실제 날씨로 바꿀 수 있어요", "Game weather. You can switch to real weather in Settings"); }
      const parts = [W.label(), W.feels != null && W.temp != null && Math.abs(W.feels - W.temp) >= 3 ? L(`체감 ${Math.round(W.feels)}°C`, `feels like ${Math.round(W.feels)}°C`) : "", W.windKmh >= 9 ? L(`바람 ${Math.round(W.windKmh / 3.6)}m/s`, `wind ${Math.round(W.windKmh / 3.6)} m/s`) : "",
        W.pm10 > 150 || W.dust > 150 ? (W.yellow ? L("황사 매우 짙음", "heavy yellow dust") : L("미세먼지 매우 나쁨", "very poor air")) : W.pm10 > 80 || W.dust > 80 ? (W.yellow ? L("황사", "yellow dust") : L("미세먼지 나쁨", "poor air")) : "",
        W.soon ? (W.soon.kind === "snow" ? L(`${W.soon.inH}시간 안에 눈 ${W.soon.prob}%`, `snow within ${W.soon.inH}h ${W.soon.prob}%`) : L(`${W.soon.inH}시간 안에 비 ${W.soon.prob}%`, `rain within ${W.soon.inH}h ${W.soon.prob}%`)) : ""].filter(Boolean);
      tag.textContent = parts.length ? (W.real ? L("지금 바깥: ", "Outside now: ") : L("캠퍼스 날씨: ", "Campus weather: ")) + parts.join(", ") : "";
    }
    // 게임 날씨는 5분마다(두 시간 칸이 바뀌면 날씨도 바뀜), 실제 날씨는 20분마다 다시 본다
    let lastPoll = 0;
    lastPoll = Date.now(); refresh();
    setInterval(() => { if (!W.real || Date.now() - lastPoll >= 20 * 60 * 1000) { lastPoll = Date.now(); refresh(); } }, 5 * 60 * 1000);
    // 설정 갈래에 '실제 날씨' 켜고 끄기 칸
    function setReal(on) {
      forced = null; try { localStorage.setItem(RKEY, on ? "1" : "0"); } catch (e) { forced = !!on; }
      lastPoll = 0; refresh().then(() => { if (W.real) air(); else { W.haze = 0; W.pm10 = null; W.dust = null; W.yellow = false; badge(); } });
      K.toast?.(on ? L("🌐 실제 날씨를 따라가요(Open-Meteo)", "🌐 Following real weather (Open-Meteo)") : L("🎮 게임 날씨로 돌아왔어요", "🎮 Back to game weather"));
    }
    let secTry = 0; const addSec = () => { if (!K.dock?.section) { if (++secTry < 20) setTimeout(addSec, 500); return; } K.dock.section("settings", L("날씨", "Weather"), (g, mk) => g.append(mk("dk-realwx", W.real ? "🌐" : "🎮", W.real ? L("실제 날씨 켜짐", "Real weather on") : L("게임 날씨(실제 날씨 끔)", "Game weather (real off)"), () => setReal(!W.real)))); }; addSec();
    K.realWeather = { get: () => W.real, set: setReal };
    // 미세먼지와 황사(Open-Meteo 대기질, 한 시간에 한 번): PM10 81 이상이면 나쁨, 151 이상이면 매우 나쁨. 황사(dust)가 짙으면 누렇게.
    // W.haze(0..1)만큼 하늘과 안개가 누르스름한 잿빛으로 바뀌고(campus-clock.js) 먼 곳이 흐려진다(아래 안개 거리)
    W.haze = 0; W.pm10 = null; W.dust = null;
    async function air() {
      if (!W.real) return; // 게임 날씨에선 맑은 공기
      try {
        const q = new URLSearchParams({ latitude: o[1].toFixed(3), longitude: o[0].toFixed(3), current: "pm10,pm2_5,dust", timezone: "Asia/Seoul" });
        const r = await fetch("https://air-quality-api.open-meteo.com/v1/air-quality?" + q, { signal: AbortSignal.timeout(10000) });
        if (!r.ok) return;
        const c = (await r.json()).current || {};
        W.pm10 = Number.isFinite(c.pm10) ? c.pm10 : null; W.dust = Number.isFinite(c.dust) ? c.dust : null;
        const v = Math.max(W.pm10 || 0, (W.dust || 0) * 1.2);
        W.haze = Math.max(0, Math.min(1, (v - 60) / 140)); W.yellow = (W.dust || 0) > 60;
        badge();
      } catch (e) { /* 대기질을 못 받으면 맑은 공기로 */ }
    }
    if (FORCE_HAZE) { W.haze = .8; W.pm10 = 170; W.dust = 120; W.yellow = true; setTimeout(badge, 1500); setTimeout(badge, 5000); } else { air(); setInterval(air, 60 * 60 * 1000); }

    const count = K.mobile ? 160 : 360, arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) { arr[i * 3] = (Math.random() - .5) * 34; arr[i * 3 + 1] = Math.random() * 22; arr[i * 3 + 2] = (Math.random() - .5) * 34; }
    const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.BufferAttribute(arr, 3));
    const mat = new T.PointsMaterial({ color: 0xbad9ff, size: .06, transparent: true, opacity: .65, depthWrite: false });
    const drops = new T.Points(geo, mat); drops.frustumCulled = false; drops.visible = false; scene.add(drops);
    // 비는 점 대신 짧은 빗줄기(선분)로 그린다. 바람이 세면 비스듬히 긋는다. 선 묶음 하나(그리기 호출 1번), 눈일 때는 점을 쓴다
    const sArr = new Float32Array(count * 6), sGeo = new T.BufferGeometry(); sGeo.setAttribute("position", new T.BufferAttribute(sArr, 3));
    const sMat = new T.LineBasicMaterial({ color: 0xa9c6e6, transparent: true, opacity: .42, depthWrite: false });
    const streaks = new T.LineSegments(sGeo, sMat); streaks.frustumCulled = false; streaks.visible = false; streaks.name = "rain-streaks"; scene.add(streaks);
    const near0 = scene.fog?.near, far0 = scene.fog?.far;
    let fogOn = false, mistOn = -1;
    // 젖은 땅: 비가 오면 1분쯤에 걸쳐 땅이 짙어지고 조금 반들거리며, 그치면 3분쯤에 걸쳐 마른다. W.wet(0..1)
    const gm = K.ground?.material, far = scene.children.find(o => o.isMesh && o.material?.isMeshBasicMaterial && o.geometry?.parameters?.width === 9000);
    const g0 = gm ? { c: gm.color.clone(), r: gm.roughness } : null, f0 = far ? far.material.color.clone() : null;
    // 젖은 벽과 지붕도 조금 짙어진다(재질 색 배율만 바꿔 비용 없음)
    const wm = K.buildingMeshes?.walls?.material, rm = K.buildingMeshes?.roofs?.material, w0 = wm?.color?.clone(), r0 = rm?.color?.clone();
    W.wet = 0; let wetShown = -1;
    // 눈 쌓임: 눈이 오면 5분쯤에 걸쳐 땅과 지붕이 하얘지고, 그치면 15분쯤에 걸쳐 녹는다. W.snow(0..1)
    // 땅, 지붕 재질의 색 계산 뒤에 흰색을 섞는 몇 줄만 더한다(그리기 호출 그대로)
    W.snow = 0; const snowU = { value: 0 };
    const snowify = (m, roads) => {
      if (!m || m.userData.snowCover) return; m.userData.snowCover = true;
      const prev = m.onBeforeCompile, prevKey = m.customProgramCacheKey;
      m.onBeforeCompile = function (sh, r) {
        if (prev) prev.call(this, sh, r);
        sh.uniforms.uSnow = snowU;
        sh.fragmentShader = "uniform float uSnow;\n" + sh.fragmentShader.replace("#include <color_fragment>",
          "#include <color_fragment>\n if (uSnow > 0.001) {" + (roads
            // 땅: 풀밭(초록)은 하얗게 덮고, 사람과 차가 다니는 회색 길은 조금만 덮여 길이 보이게 둔다
            ? " float gr = smoothstep(0.0, 0.05, diffuseColor.g - max(diffuseColor.r, diffuseColor.b)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.89, 0.93), uSnow * (0.3 + 0.7 * gr));"
            : " diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.88, 0.9, 0.94), uSnow);") + " }");
      };
      m.customProgramCacheKey = function () { return (prevKey ? prevKey.call(this) : "") + (roads ? "|snow-ground" : "|snow-roof"); };
      m.needsUpdate = true;
    };
    snowify(gm, true); snowify(rm, false);
    let wob = 0;
    let hailT = 0, hailSaid = false;
    (K.onRender || K.onFrame)(function (dt) {
      const P = K.player; if (!P) return;
      const wet = W.kind === "rain" || W.kind === "snow";
      // 진눈깨비: 비인데 기온이 1.5°C 아래이거나 어는 비(코드 66, 67)면 빗줄기에 흰 알갱이가 섞인다
      W.sleet = W.kind === "rain" && ((Number.isFinite(W.temp) && W.temp <= 1.5) || W.code === 66 || W.code === 67);
      W.hail = W.kind === "rain" && (W.code === 96 || W.code === 99); // 우박 동반 뇌우: 굵은 흰 알갱이가 섞이고 따닥따닥 소리
      if (W.hail && !K.inside && (hailT -= dt) <= 0) { hailT = .08 + Math.random() * .25; K.audio?.blip?.(1800 + Math.random() * 1600, .02, "square", .012, -600);
        if (!hailSaid) { hailSaid = true; K.toast?.(L("🧊 우박이 떨어져요! 잠깐 건물 안으로 피해요", "🧊 Hail! Duck into a building for a bit"), true); } }
      drops.visible = (W.kind === "snow" || W.sleet || W.hail) && !K.inside; streaks.visible = W.kind === "rain" && !K.inside;
      W.wet = Math.max(0, Math.min(1, W.wet + (W.kind === "rain" ? dt / 60 : -dt / 180)));
      if (g0 && Math.abs(W.wet - wetShown) > .01) {
        wetShown = W.wet; gm.color.copy(g0.c).multiplyScalar(1 - .3 * W.wet); gm.roughness = g0.r - .4 * W.wet;
        if (far && !K.clock) far.material.color.copy(f0).multiplyScalar(1 - .25 * W.wet);
        if (w0) wm.color.copy(w0).multiplyScalar(1 - .14 * W.wet);
        if (r0) rm.color.copy(r0).multiplyScalar(1 - .22 * W.wet);
      }
      W.snow = Math.max(0, Math.min(1, W.snow + (W.kind === "snow" ? dt / 300 : -dt / 900)));
      // 서리: 영하 가까운 맑은 새벽이면 풀밭과 지붕이 옅게 하얗다가 해가 오르면(10시쯤) 녹는다. W.frost(0..1), 눈과 같은 셰이더
      const hr = K.clock?.hour ?? 12, cold = Number.isFinite(W.temp) && W.temp <= 1 && W.kind !== "rain";
      W.frost = cold ? Math.max(0, Math.min(1, (10 - hr) / 2, (hr - 3) / 1.5)) : 0;
      snowU.value = Math.max(W.snow * .8, W.frost * .32);
      if (drops.visible || streaks.visible) {
        const snow = W.kind === "snow", v = (snow ? 1.5 : 14) * dt;
        for (let i = 1; i < arr.length; i += 3) { arr[i] -= v; if (arr[i] < 0) arr[i] += 22; }
        if (snow) {
          // 눈송이는 내려오며 옆으로 조금씩 흔들린다
          wob += dt; const ws = K.wind?.strength ?? .1, ddx = (K.wind?.dx ?? .87) * ws * 3 * dt, ddz = (K.wind?.dz ?? .49) * ws * 3 * dt;
          // 바람 쪽으로 흘러가고, 상자(34m) 밖으로 나가면 반대편에서 다시 들어온다
          for (let i = 0; i < arr.length; i += 3) { arr[i] += Math.sin(wob * 1.3 + i) * dt * .25 + ddx; arr[i + 2] += ddz; if (arr[i] > 17) arr[i] -= 34; else if (arr[i] < -17) arr[i] += 34; if (arr[i + 2] > 17) arr[i + 2] -= 34; else if (arr[i + 2] < -17) arr[i + 2] += 34; }
          drops.position.set(P.pos.x, P.pos.y - 3, P.pos.z); mat.size = .13; mat.color.set(0xffffff);
          geo.setDrawRange(0, W.code === 71 || W.code === 77 || W.code === 85 ? count >> 1 : count); // 약한 눈은 성기게
          geo.attributes.position.needsUpdate = true;
        } else {
          // 빗줄기 위 끝은 바람이 불어오는 쪽으로 기운다(KRPG.wind.dx, dz는 불어 가는 쪽)
          const ws = Math.min(1.4, (K.wind?.strength ?? .1) / .32), sx = -.24 * ws * (K.wind?.dx ?? .87), sz = -.24 * ws * (K.wind?.dz ?? .49);
          for (let i = 0, j = 0; i < arr.length; i += 3, j += 6) {
            sArr[j] = arr[i]; sArr[j + 1] = arr[i + 1]; sArr[j + 2] = arr[i + 2];
            sArr[j + 3] = arr[i] + sx; sArr[j + 4] = arr[i + 1] + .55; sArr[j + 5] = arr[i + 2] + sz;
          }
          streaks.position.set(P.pos.x, P.pos.y - 3, P.pos.z); sGeo.attributes.position.needsUpdate = true;
          // 이슬비(코드 51~57)는 성기고 옅게, 센 비와 뇌우는 짙게
          const drz = W.code >= 51 && W.code <= 57, heavy = [65, 67, 82, 95, 96, 99].includes(W.code);
          sGeo.setDrawRange(0, drz ? count : count * 2); sMat.opacity = drz ? .3 : heavy ? .58 : .42;
          if (W.sleet || W.hail) { drops.position.copy(streaks.position); mat.size = W.hail ? .12 : .07; mat.color.set(0xf4f8ff); geo.setDrawRange(0, W.hail ? (count / 3 | 0) : count >> 1); geo.attributes.position.needsUpdate = true; }
        }
      }
      const fog = W.kind === "fog";
      // 이른 아침 물안개: 6시 반쯤 가장 짙고 9시면 걷힌다(안개 날씨가 아닐 때). 안개 거리만 줄여 비용이 없다
      // 아침 물안개에 더해 비는 먼 곳을 조금, 눈은 꽤 흐리게 한다(0..1, 안개 거리만 줄인다)
      const h = K.clock?.hour ?? 12, mist = fog ? 0 : Math.max(0, Math.min((h - 4.8) / 1.7, (9 - h) / 2.5, 1), W.kind === "snow" ? .75 : W.kind === "rain" ? .45 : 0, (W.haze || 0) * .7, W.vis != null && W.vis < 10000 ? Math.min(.8, (10000 - W.vis) / 11000) : 0); // 실제 가시거리가 10km 아래면 먼 곳이 흐리다
      if (scene.fog && (fog !== fogOn || Math.abs(mist - mistOn) > .02)) {
        fogOn = fog; mistOn = mist;
        scene.fog.near = fog ? 35 : near0 * (1 - .6 * mist); scene.fog.far = fog ? 220 : far0 * (1 - .55 * mist);
      }
    });
  });
})();
