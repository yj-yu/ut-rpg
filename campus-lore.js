/* campus-lore.js: 학교마다 다른 이야깃거리(content/lore.json)를 걷는 사람 대사에 섞는다.
   lore.json: { "talk": [{"t":"한국어","en":"English"}], "near": [{"rx":"건물 이름 정규식","t":"...","en":"..."}] }
   talk는 아무 데서나, near는 그 이름의 건물이 가까이(120m) 있을 때만 나온다. 파일이 없으면 아무것도 안 한다.
   학교 개성 키(모두 선택, 영어는 en):
     "fortune": {"lines":[{"t","en"}], "items":[{"i":"이모지","n","en":{"n"}}]}  오늘의 운세에 학교 운세 문장과 행운의 물건을 섞는다(campus-fortune.js).
     "cheer": {"n":"응원단 이름","d":"한 줄 소개","calls":[{"t":"짧은 구호","en"}],"en":{"n","d"}}  응원 따라하기 제목과 성공 구호(campus-cheer.js). 노래 가사는 넣지 않는다.
     이 달의 학교 행사는 "seasons"(campus-season.js)에 둔다.
   campus-talk.js가 K.loreLines(B)를 불러 대사 후보에 더한다. 첫 화면 내려받기를 늘리지 않게 부팅 뒤에 받는다. */
(function () {
  "use strict";
  const K = window.KRPG; if (!K) return;
  let talk = [], near = [];
  K.lore = { fortune: null, cheer: null };
  const txt = o => (I18N.lang === "en" && o.en) ? o.en : o.t;
  const pick = (a, n) => { const b = a.slice(), out = []; while (b.length && out.length < n) out.push(b.splice(Math.floor(Math.random() * b.length), 1)[0]); return out; };
  function load() {
    fetch("content/lore.json").then(r => r.ok ? r.json() : null).then(j => {
      if (!j) return;
      talk = (j.talk || []).filter(o => o && o.t);
      const X = I18N.data({ fortune: j.fortune || null, cheer: j.cheer || null });
      K.lore.fortune = X.fortune; K.lore.cheer = X.cheer;
      near = (j.near || []).filter(o => o && o.t && o.rx).map(o => { try { return Object.assign({ re: new RegExp(o.rx) }, o); } catch (e) { return null; } }).filter(Boolean);
    }).catch(() => {});
  }
  K.onBuilt(() => setTimeout(load, 1500));
  // B: 말 거는 곳 가까운 건물(없으면 null). 학교 대사 두 줄과 가까운 건물 이야기를 돌려준다
  K.loreLines = function (B) {
    const out = pick(talk, 2).map(txt);
    const P = K.player && K.player.pos;
    if (near.length && P && K.buildingsNear) {
      const names = K.buildingsNear(P.x, P.z, 120).map(b => b.b.n || "").filter(Boolean);
      for (const o of near) if (names.some(n => o.re.test(n))) out.push(txt(o));
    }
    return out;
  };
})();
