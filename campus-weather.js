/* campus-weather.js: 캠퍼스가 있는 도시의 지금 실제 날씨(Open-Meteo, CC BY 4.0)를 화면에 입힌다.
   비, 눈은 캐릭터 둘레 입자(휴대폰 160개, 그 밖 360개, 그리기 호출 1번), 흐리면 해를 어둡게, 안개면 시야를 줄인다.
   시계(campus-clock.js)가 K.weather.light, K.weather.cloud를 읽어 하늘색과 햇빛에 섞는다. 위치는 campus.json origin.
   끄기: 주소에 ?weather=off. 자동 테스트(navigator.webdriver)에서는 ?weather=on 일 때만 받는다.
   API: KRPG.weather {code, temp, kind, light(0..1 햇빛 배율), cloud(0..1), wet(0..1 땅 젖음), label()} */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b);
  const QS = new URLSearchParams(location.search);
  const W = K.weather = { code: -1, temp: null, kind: "none", light: 1, cloud: 0, at: 0, label: () => "" };
  if (QS.get("weather") === "off" || (navigator.webdriver && QS.get("weather") !== "on")) return;
  const RAIN = [51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99], SNOW = [71, 73, 75, 77, 85, 86];
  W.label = () => {
    if (W.code < 0) return "";
    const k = { rain: L("비", "Rain"), snow: L("눈", "Snow"), fog: L("안개", "Fog"), cloudy: L("흐림", "Cloudy"), partly: L("구름 조금", "Partly cloudy"), clear: L("맑음", "Clear") }[W.kind] || "";
    return k + (W.temp == null ? "" : " " + Math.round(W.temp) + "°C");
  };
  K.onBuilt(function () {
    const T = K.T, scene = K.scene, o = K.D?.origin;
    if (!o) return;
    async function refresh() {
      try {
        const q = new URLSearchParams({ latitude: o[1].toFixed(3), longitude: o[0].toFixed(3), current: "temperature_2m,weather_code,cloud_cover", timezone: "Asia/Seoul" });
        const r = await fetch("https://api.open-meteo.com/v1/forecast?" + q, { signal: AbortSignal.timeout(10000) });
        if (!r.ok) return;
        const c = (await r.json()).current || {};
        if (!Number.isFinite(c.weather_code)) return;
        W.code = c.weather_code; W.temp = Number.isFinite(c.temperature_2m) ? c.temperature_2m : null; W.at = Date.now();
        W.cloud = Math.max(0, Math.min(1, (c.cloud_cover || 0) / 100));
        W.kind = SNOW.includes(W.code) ? "snow" : RAIN.includes(W.code) ? "rain" : [45, 48].includes(W.code) ? "fog" : W.cloud > .65 ? "cloudy" : W.cloud > .25 ? "partly" : "clear";
        W.light = 1 - W.cloud * .45 - (W.kind === "rain" || W.kind === "snow" ? .15 : 0);
        K.emit("weather", W);
        badge();
      } catch (e) { /* 날씨를 못 받으면 맑은 하늘 그대로 */ }
    }
    // 시계 패널 아래 한 줄
    let tag = null;
    function badge() {
      const p = document.getElementById("gk-time"); if (!p) return;
      if (!tag) {
        tag = document.createElement("a"); tag.href = "https://open-meteo.com/"; tag.target = "_blank"; tag.rel = "noopener";
        tag.style.cssText = "display:block;margin-top:4px;color:#d6e8ff;font-size:11px;text-decoration:none";
        tag.title = L("지금 이 도시의 실제 날씨(Open-Meteo)", "Real weather in this city right now (Open-Meteo)");
        p.appendChild(tag);
      }
      tag.textContent = L("지금 바깥: ", "Outside now: ") + W.label();
    }
    refresh(); setInterval(refresh, 20 * 60 * 1000);

    const count = K.mobile ? 160 : 360, arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) { arr[i * 3] = (Math.random() - .5) * 34; arr[i * 3 + 1] = Math.random() * 22; arr[i * 3 + 2] = (Math.random() - .5) * 34; }
    const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.BufferAttribute(arr, 3));
    const mat = new T.PointsMaterial({ color: 0xbad9ff, size: .06, transparent: true, opacity: .65, depthWrite: false });
    const drops = new T.Points(geo, mat); drops.frustumCulled = false; drops.visible = false; scene.add(drops);
    const near0 = scene.fog?.near, far0 = scene.fog?.far;
    let fogOn = false;
    // 젖은 땅: 비가 오면 1분쯤에 걸쳐 땅이 짙어지고 조금 반들거리며, 그치면 3분쯤에 걸쳐 마른다. W.wet(0..1)
    const gm = K.ground?.material, far = scene.children.find(o => o.isMesh && o.material?.isMeshBasicMaterial && o.geometry?.parameters?.width === 9000);
    const g0 = gm ? { c: gm.color.clone(), r: gm.roughness } : null, f0 = far ? far.material.color.clone() : null;
    W.wet = 0; let wetShown = -1;
    K.onFrame(function (dt) {
      const P = K.player; if (!P) return;
      const wet = W.kind === "rain" || W.kind === "snow";
      drops.visible = wet && !K.inside;
      W.wet = Math.max(0, Math.min(1, W.wet + (W.kind === "rain" ? dt / 60 : -dt / 180)));
      if (g0 && Math.abs(W.wet - wetShown) > .01) {
        wetShown = W.wet; gm.color.copy(g0.c).multiplyScalar(1 - .3 * W.wet); gm.roughness = g0.r - .4 * W.wet;
        if (far) far.material.color.copy(f0).multiplyScalar(1 - .25 * W.wet);
      }
      if (drops.visible) {
        const snow = W.kind === "snow", v = (snow ? 1.5 : 14) * dt;
        drops.position.set(P.pos.x, P.pos.y - 3, P.pos.z); mat.size = snow ? .13 : .05; mat.color.set(snow ? 0xffffff : 0xbad9ff);
        for (let i = 1; i < arr.length; i += 3) { arr[i] -= v; if (arr[i] < 0) arr[i] += 22; }
        geo.attributes.position.needsUpdate = true;
      }
      const fog = W.kind === "fog";
      if (scene.fog && fog !== fogOn) { fogOn = fog; scene.fog.near = fog ? 35 : near0; scene.fog.far = fog ? 220 : far0; }
    });
  });
})();
