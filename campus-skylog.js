/* campus-skylog.js: 하늘 일지. 드물게 보이는 하늘 일을 만나면 알림을 띄우고 적어 둔다("<학교id>.skylog").
   무지개(KRPG.rainbow), 별똥별(KRPG.meteors, 밤에 바깥), 해무리와 달무리(KRPG.halo), 빛내림(KRPG.rays), 보름달(KRPG.moon, 떠 있는 밤),
   그 겨울 첫눈(실제 날씨 KRPG.weather.kind snow, 겨울마다 한 번), 무리해(해무리에 해가 30도 아래), 은하수(KRPG.milky). 같은 일은 하루에 한 번만 알린다.
   네 가지를 보면 업적 "하늘 관찰자", 여섯 가지면 "하늘 일지 완성", 여덟 가지 모두면 "하늘 박사"(KRPG.achieve 목록에 더함).
   1초에 한 번 값 몇 개만 본다. 끄기: ?skylog=off. API: KRPG.skylog {seen, kinds, note(kind)} */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), QS = new URLSearchParams(location.search);
  if (QS.get("skylog") === "off") return;
  const KEY = (window.SCHOOL?.id || "campus") + ".skylog";
  const KIND = {
    rainbow: ["🌈", L("무지개를 봤어요. 비 그친 뒤 해 반대쪽 하늘", "You saw a rainbow, opposite the sun after the rain")],
    meteor: ["🌠", L("별똥별이 지나갔어요. 소원은 빌었나요?", "A shooting star! Did you make a wish?")],
    halo: ["⭕", L("해무리(달무리)가 졌어요. 얇은 털구름 속 얼음 알갱이가 만든 고리", "A halo around the sun or moon, made by ice crystals in thin cirrus")],
    rays: ["🌅", L("구름 사이로 빛내림이 내려요", "Sunbeams are streaming through the clouds")],
    fullmoon: ["🌕", L("오늘은 보름달이 떴어요", "There's a full moon tonight")],
    firstsnow: ["❄️", L("올겨울 첫눈이에요!", "First snow of the winter!")],
    sundog: ["🌞", L("무리해가 떴어요. 해 양옆에 작은 해가 하나씩", "Sun dogs! A little bright spot on each side of the sun")],
    milky: ["🌌", L("은하수가 보여요. 달 없는 맑은 밤에만", "You can see the Milky Way, only on clear moonless nights")],
    eclipse: ["🌑", L("붉은 달! 개기월식을 봤어요", "A blood moon! You saw a total lunar eclipse")]
  };
  let log = { seen: {}, day: {}, snowSeason: "" }; try { log = Object.assign(log, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(log)); } catch (e) {} };
  const today = () => { const d = new Date(); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); };
  function note(kind) {
    const k = KIND[kind]; if (!k) return false;
    const t = today(); if (log.day[kind] === t) return false;
    const first = !log.seen[kind]; log.day[kind] = t; log.seen[kind] = (log.seen[kind] || 0) + 1; save();
    K.toast?.(`${k[0]} ${k[1]}${first ? L(" (하늘 일지에 새로 적음)", " (new in your sky log)") : ""}`, first);
    K.emit?.("skylog", { kind, first }); K.achieve?.check?.();
    return true;
  }
  const api = K.skylog = { get seen() { return log.seen; }, get kinds() { return Object.keys(log.seen).filter(k => KIND[k]).length; }, note };
  K.onBuilt(function () {
    if (K.achieve?.list && !K.achieve.list.some(a => a.id === "sky4")) {
      K.achieve.list.push({ id: "sky4", icon: "🔭", t: ["하늘 관찰자", "Sky watcher"], d: ["하늘 일지에 네 가지 적기(무지개, 별똥별, 무리, 빛내림, 보름달, 첫눈, 무리해, 은하수)", "Log 4 kinds of sky events (rainbow, shooting star, halo, sunbeams, full moon, first snow, sun dogs, Milky Way)"], xp: 150, goal: 4, val: () => api.kinds },
        { id: "sky6", icon: "📔", t: ["하늘 일지 완성", "Sky log complete"], d: ["하늘 일지에 여섯 가지 적기", "Log 6 kinds of sky events"], xp: 400, goal: 6, val: () => api.kinds },
        { id: "sky8", icon: "🌌", t: ["하늘 박사", "Sky scholar"], d: ["하늘 일지 여덟 가지 모두(무리해, 은하수까지)", "Log all 8 kinds of sky events, sun dogs and the Milky Way included"], xp: 600, goal: 8, val: () => api.kinds });
    }
    let t = 0, met = K.meteors?.n || 0, halo = 0, rays = 0, milky = 0;
    K.onFrame(function (dt) {
      if ((t += dt) < 1) return; t = 0;
      if (K.inside) { met = K.meteors?.n || 0; return; }
      const W = K.weather || {}, u = K.skyDome?.material?.uniforms, night = (u?.uNight?.value || 0) > .5;
      if ((K.rainbow || 0) > .5) note("rainbow");
      const mn = K.meteors?.n || 0; if (mn > met && night) note("meteor"); met = mn;
      halo = (K.halo || 0) > .7 ? halo + 1 : 0; if (halo >= 5) note("halo"); // 몇 초 이어질 때
      rays = (K.rays || 0) > .7 ? rays + 1 : 0; if (rays >= 5) note("rays");
      if (halo >= 5 && (K.sunAlt ?? 90) < 30 && (K.sunAlt ?? 90) > 0 && !night) note("sundog"); // 해무리 + 낮은 해면 무리해도 뜬다
      milky = night && (K.milky || 0) > .6 ? milky + 1 : 0; if (milky >= 5) note("milky");
      if (night && (K.moon?.illum || 0) > .97 && (K.moon?.alt || 0) > 10 && (u?.uCover?.value ?? 1) < .6) note("fullmoon");
      if (W.kind === "snow") { const d = new Date(), season = d.getMonth() >= 6 ? d.getFullYear() : d.getFullYear() - 1; // 7월에 겨울 철을 넘긴다
        if (log.snowSeason !== String(season)) { log.snowSeason = String(season); save(); note("firstsnow"); } }
    });
  });
})();
