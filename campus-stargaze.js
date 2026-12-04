/* campus-stargaze.js: 맑은 밤 가만히 서 있으면(1초 남짓) 화면 가운데 가까운 밝은 별이나 행성(campus-sky.js의 KRPG.stars, 실제 별자리 자리)에 이름표가 뜬다.
   처음 찾은 별자리는 알림으로 알려 주고 학교별로 저장한다("<학교id>.stars"). 다섯, 열 곳을 찾으면 업적(KRPG.achieve 목록에 더함).
   가볍게: 0.3초에 한 번 36개 별을 화면에 비춰 가운데 위쪽에 가장 가까운 것 하나만 고른다. 그리기 호출 없음(이름표는 HTML 하나).
   끄기: ?stargaze=off. API: KRPG.stargaze {on, star, found, count} */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), QS = new URLSearchParams(location.search);
  if (QS.get("stargaze") === "off") return;
  const KEY = (window.SCHOOL?.id || "campus") + ".stars";
  // 별 이름 → [별자리 키, 한국어 이름, 영어 이름]
  const C = {
    orion: [L("오리온자리", "Orion"), ["Betelgeuse", "Rigel", "Bellatrix", "Alnilam", "Alnitak", "Mintaka", "Saiph"]],
    canis: [L("큰개자리", "Canis Major"), ["Sirius"]], cmi: [L("작은개자리", "Canis Minor"), ["Procyon"]],
    taurus: [L("황소자리", "Taurus"), ["Aldebaran", "Alcyone"]], auriga: [L("마차부자리", "Auriga"), ["Capella"]],
    gemini: [L("쌍둥이자리", "Gemini"), ["Pollux", "Castor"]], dipper: [L("북두칠성", "Big Dipper"), ["Dubhe", "Merak", "Phecda", "Megrez", "Alioth", "Mizar", "Alkaid"]],
    umi: [L("작은곰자리", "Little Dipper"), ["Polaris"]], cas: [L("카시오페이아자리", "Cassiopeia"), ["Schedar", "Caph", "Navi", "Ruchbah", "Segin"]],
    lyra: [L("거문고자리", "Lyra"), ["Vega"]], aquila: [L("독수리자리", "Aquila"), ["Altair"]], cygnus: [L("백조자리", "Cygnus"), ["Deneb"]],
    bootes: [L("목동자리", "Bootes"), ["Arcturus"]], virgo: [L("처녀자리", "Virgo"), ["Spica"]], scorpius: [L("전갈자리", "Scorpius"), ["Antares"]],
    leo: [L("사자자리", "Leo"), ["Regulus"]], psa: [L("남쪽물고기자리", "Piscis Austrinus"), ["Fomalhaut"]], aries: [L("양자리", "Aries"), ["Hamal"]]
  };
  const NAME = {
    Betelgeuse: L("베텔게우스", "Betelgeuse"), Rigel: L("리겔", "Rigel"), Bellatrix: L("벨라트릭스", "Bellatrix"), Alnilam: L("오리온 허리띠", "Orion's Belt"), Alnitak: L("오리온 허리띠", "Orion's Belt"), Mintaka: L("오리온 허리띠", "Orion's Belt"), Saiph: L("사이프", "Saiph"),
    Sirius: L("시리우스, 밤하늘에서 가장 밝은 별", "Sirius, the brightest star at night"), Procyon: L("프로키온", "Procyon"), Aldebaran: L("알데바란", "Aldebaran"), Alcyone: L("플레이아데스(좀생이별)", "Pleiades"),
    Capella: L("카펠라", "Capella"), Pollux: L("폴룩스", "Pollux"), Castor: L("카스토르", "Castor"), Polaris: L("북극성, 늘 북쪽에", "Polaris, always due north"),
    Vega: L("직녀성(베가)", "Vega, the Weaver Girl star"), Altair: L("견우성(알타이르)", "Altair, the Cowherd star"), Deneb: L("데네브", "Deneb"), Arcturus: L("아르크투루스", "Arcturus"),
    Spica: L("스피카", "Spica"), Antares: L("안타레스", "Antares"), Regulus: L("레굴루스", "Regulus"), Fomalhaut: L("포말하우트", "Fomalhaut"), Hamal: L("하말", "Hamal"),
    Dubhe: L("두베", "Dubhe"), Merak: L("메라크", "Merak"), Phecda: L("페크다", "Phecda"), Megrez: L("메그레즈", "Megrez"), Alioth: L("알리오트", "Alioth"), Mizar: L("미자르", "Mizar"), Alkaid: L("알카이드", "Alkaid"),
    Schedar: L("쉐다르", "Schedar"), Caph: L("카프", "Caph"), Navi: L("나비", "Navi"), Ruchbah: L("루크바", "Ruchbah"), Segin: L("세긴", "Segin")
  };
  // 행성(campus-sky.js uPl 순서). 별자리 개수에는 넣지 않는다
  const PLAN = ["Venus", "Mars", "Jupiter", "Saturn"];
  Object.assign(NAME, { Venus: L("금성, 새벽엔 샛별 저녁엔 개밥바라기", "Venus, the morning and evening star"), Mars: L("화성, 붉은 행성", "Mars, the red planet"), Jupiter: L("목성, 가장 큰 행성", "Jupiter, the largest planet"), Saturn: L("토성, 고리가 있는 행성", "Saturn, the ringed planet") });
  const OF = {}; for (const k in C) for (const s of C[k][1]) OF[s] = k;
  const ORDER = ["Betelgeuse", "Rigel", "Bellatrix", "Alnilam", "Alnitak", "Mintaka", "Saiph", "Sirius", "Procyon", "Aldebaran", "Capella", "Pollux", "Castor", "Alcyone", "Dubhe", "Merak", "Phecda", "Megrez", "Alioth", "Mizar", "Alkaid", "Polaris",
    "Schedar", "Caph", "Navi", "Ruchbah", "Segin", "Vega", "Altair", "Deneb", "Arcturus", "Spica", "Antares", "Regulus", "Fomalhaut", "Hamal"]; // campus-sky.js STARS 순서
  let found = {}; try { found = JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) {}
  const state = K.stargaze = { on: false, star: "", found, get count() { return Object.keys(found).length; } };
  K.onBuilt(function () {
    const u = K.skyDome?.material?.uniforms; if (!u || !u.uStars) return;
    const tag = document.createElement("div");
    tag.style.cssText = "position:fixed;z-index:4;pointer-events:none;transform:translate(-50%,-150%);padding:3px 8px;border-radius:10px;background:rgba(10,16,34,.62);color:#e8eeff;font:12px/1.3 system-ui,sans-serif;white-space:nowrap;display:none;text-align:center";
    document.body.appendChild(tag);
    if (K.achieve?.list && !K.achieve.list.some(a => a.id === "stars5")) {
      K.achieve.list.push({ id: "stars5", icon: "🔭", t: ["별 보는 밤", "Stargazer"], d: ["별자리 다섯 곳 찾기", "Find 5 constellations"], xp: 120, goal: 5, val: () => state.count },
        { id: "stars10", icon: "🌌", t: ["캠퍼스 천문대", "Campus observatory"], d: ["별자리 열 곳 찾기", "Find 10 constellations"], xp: 300, goal: 10, val: () => state.count });
    }
    const v = new K.T.Vector3();
    let t = 0, cur = -1, still = 0, px = 0, pz = 0, rc = null; addEventListener("resize", () => { rc = null; });
    K.onFrame(function (dt) {
      if ((t += dt) < .3 && cur < 0) return;
      const cam = K.camera;
      const P = K.player?.pos; if (P) { if (Math.abs(P.x - px) + Math.abs(P.z - pz) > .05) still = 0; else still += dt; px = P.x; pz = P.z; }
      const night = still > 1.2 && (u.uNight?.value || 0) > .6 && (u.uCover?.value ?? 0) < .6 && !K.inside;
      if (t >= .3) {
        t = 0; cur = -1;
        if (night) {
          // 화면에 보이는 별 가운데 화면 가운데(위쪽으로 조금)에 가장 가까운 것. 3인칭 카메라는 높이 못 올려다보니 화면 안이면 된다
          let best = .45 * .45;
          const all = u.uPl ? u.uStars.value.concat(u.uPl.value) : u.uStars.value;
          all.forEach((s, i) => { if (s.y < .17 || !s.w) return; v.set(s.x, s.y, s.z).multiplyScalar(500).add(cam.position).project(cam);
            if (v.z > 1 || Math.abs(v.x) > .95 || v.y > .95 || v.y < -.2) return; const k = v.x * v.x * .6 + (v.y - .45) * (v.y - .45); if (k < best) { best = k; cur = i; } });
          if (cur >= 0) {
            const nm = cur >= 36 ? PLAN[cur - 36] : ORDER[cur], ck = OF[nm]; state.star = nm;
            if (ck && !found[ck]) { found[ck] = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(found)); } catch (e) {}
              K.toast?.(L(`🔭 새 별자리: ${C[ck][0]} (${state.count}곳 찾음)`, `🔭 New constellation: ${C[ck][0]} (${state.count} found)`), true); K.emit?.("stargaze", { id: ck }); K.achieve?.check?.(); }
            tag.innerHTML = `${NAME[nm] || nm}<br><span style="opacity:.7">${ck ? C[ck][0] : PLAN.includes(nm) ? L("행성", "Planet") : ""}</span>`;
          }
        }
        state.on = cur >= 0;
      }
      if (cur < 0) { tag.style.display = "none"; return; }
      // 별 자리를 화면 좌표로(카메라를 따라 매 프레임)
      const s = cur >= 36 ? u.uPl.value[cur - 36] : u.uStars.value[cur]; v.set(s.x, s.y, s.z).multiplyScalar(500).add(cam.position).project(cam);
      if (v.z > 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1) { tag.style.display = "none"; return; }
      const r = rc || (rc = K.renderer.domElement.getBoundingClientRect());
      tag.style.left = (r.left + (v.x + 1) / 2 * r.width) + "px"; tag.style.top = (r.top + (1 - v.y) / 2 * r.height) + "px"; tag.style.display = "block";
    });
  });
})();
