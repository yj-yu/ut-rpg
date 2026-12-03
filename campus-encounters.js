/* campus-encounters.js: 돌발 사건. 몇 분마다 하나가 생긴다(자동 테스트에서는 저절로 안 생기고 K.encounters.spawn(kind)로만).
   lost: 누가 잃어버린 학생증 지갑. 빛나는 표시를 찾아 E로 줍고 행정 건물(본관)에 맡기면 XP(K.errand 사용).
   busk: 잔디밭 버스킹. 근처(12m)에 15초 머물면 XP, 소리가 켜져 있으면 짧은 가락.
   shower: 갑자기 소나기. 45초 안에 아무 건물 카드나 열면(들어가면) XP. 하늘이 잠깐 어두워진다. */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b);
  const pick = a => a[Math.floor(Math.random() * a.length)];
  let cur = null, mark = null, next = 150 + Math.random() * 120, t = 0;
  const bname = B => (I18N.lang === "en" && B.b.en) || B.b.n;
  function spotNear(min, max) { // 플레이어 근처 보행로 위 한 점
    const P = K.player.pos, out = [];
    for (const r of K.D.r || []) {
      if (!/^(footway|path|pedestrian|living_street|service|residential)$/.test(r.t)) continue;
      for (const [x, z] of r.p) { const d = Math.hypot(x - P.x, z - P.z); if (d > min && d < max && !K.buildingAt?.(x, z)) out.push([x, z]); }
    }
    return out.length ? pick(out) : [P.x + min, P.z];
  }
  function adminBuilding() {
    const all = (K.buildings || []).filter(B => B.b.in && B.b.n);
    return all.find(B => /본관|대학본부|행정|학생지원|Administration/i.test(B.b.n + " " + (B.b.en || ""))) || all.find(B => B.b.k === "admin") || all[0];
  }
  function place(at, color) { if (!mark) return; mark.material.color.set(color); mark.position.set(at[0], K.hAt(at[0], at[1]) + .6, at[1]); mark.visible = true; }
  function clear() { cur = null; if (mark) mark.visible = false; }
  const KINDS = {
    lost() {
      const at = spotNear(30, 140);
      cur = { kind: "lost", at, left: 240 }; place(at, "#ffd24a");
      K.toast(L("📢 누가 학생증 지갑을 잃어버렸대요. 근처에서 반짝이는 걸 찾아 E로 주워 보자.", "📢 Someone lost a student ID wallet. Look for something shiny nearby and press E."), true);
    },
    busk() {
      const at = spotNear(25, 160);
      cur = { kind: "busk", at, left: 180, stay: 0 }; place(at, "#7ad1ff");
      K.toast(L("🎸 근처 잔디에서 버스킹이 시작됐다. 가서 잠깐 들어 보자.", "🎸 Someone started busking on the lawn nearby. Go listen for a bit."), true);
    },
    shower() {
      if (K.clock && K.clock.night) return KINDS.busk();
      cur = { kind: "shower", left: 45, fog: K.scene.fog ? K.scene.fog.color.clone() : null };
      K.toast(L("🌧️ 갑자기 소나기! 45초 안에 아무 건물에나 들어가자(E).", "🌧️ Sudden shower! Duck into any building within 45 seconds (E)."), true);
    }
  };
  function spawn(kind) { if (cur || K.errand?.active) return false; (KINDS[kind] || KINDS[pick(Object.keys(KINDS))])(); K.emit("encounter", { kind: cur && cur.kind }); return !!cur; }
  function finish(ok, msg, xp) {
    const k = cur && cur.kind; if (cur && cur.kind === "shower" && cur.fog && K.scene.fog) K.scene.fog.color.copy(cur.fog);
    clear(); if (msg) K.toast(msg, ok); if (ok && xp) K.rpg.addXP(xp, L("돌발 사건", "Campus happening")); K.emit("encounterDone", { kind: k, ok });
  }
  K.encounters = { spawn, get current() { return cur; } };
  let cardWasOpen = false;
  K.onFrame(() => { const c = document.getElementById("card"); cardWasOpen = !!c && !c.hidden; });
  K.on("act", () => {
    if (cardWasOpen || !cur || cur.kind !== "lost" || K.vehicles?.active) return;
    const P = K.player.pos; if (Math.hypot(cur.at[0] - P.x, cur.at[1] - P.z) > 2.6) return;
    if (!document.getElementById("card").hidden) K.closeCard?.();
    clear(); const B = adminBuilding();
    if (!B) return;
    K.toast(L("👛 지갑을 주웠다!", "👛 Found the wallet!"));
    K.errand?.start({ icon: "👛", B, xp: 60, limit: 300, text: () => L(`지갑 맡기기: ${bname(B)}`, `Hand in wallet: ${bname(B)}`), done: () => K.toast(L("주인이 고맙다며 음료 쿠폰을 남겼다는 소식이 왔다.", "Word came back: the owner left you a drink coupon as thanks.")) });
    K.emit("encounterDone", { kind: "lost", ok: true });
  });
  K.on("visit", () => { if (cur && cur.kind === "shower") finish(true, L("☔ 비를 피했다. 창밖 빗소리가 좋다.", "☔ Made it inside. The rain sounds nice from here."), 20); });
  K.onBuilt(() => {
    const T = K.T;
    mark = new T.Mesh(new T.OctahedronGeometry(.45, 0), new T.MeshBasicMaterial({ color: "#ffd24a" }));
    mark.visible = false; mark.name = "encounter-mark"; K.scene.add(mark);
  });
  let n = 0;
  K.onFrame((dt, end) => {
    if (mark && mark.visible) { mark.rotation.y += dt * 2; mark.position.y += Math.sin(performance.now() / 250) * .004; }
    if (!end) return;
    if (!cur) {
      if (navigator.webdriver || document.hidden) return;
      if ((next -= dt) <= 0) { next = 180 + Math.random() * 180; spawn(); }
      return;
    }
    cur.left -= dt;
    if (cur.kind === "shower" && K.scene.fog) K.scene.fog.color.lerp(new K.T.Color("#5d6672"), Math.min(1, dt));
    if (cur.left <= 0) {
      const k = cur.kind;
      return finish(false, k === "shower" ? L("💦 흠뻑 젖었다. 그래도 나름 추억이다.", "💦 Soaked. Still, it's a memory.") : k === "busk" ? L("버스킹이 끝났다.", "The busking set ended.") : L("지갑은 다른 사람이 찾아 준 모양이다.", "Looks like someone else found the wallet."));
    }
    if (cur.kind === "busk" && (n++ & 7) === 0) {
      const P = K.player.pos;
      if (Math.hypot(cur.at[0] - P.x, cur.at[1] - P.z) < 12) {
        cur.stay += dt * 8;
        const beat = Math.floor(cur.stay / 3); if (beat !== cur.beat) { cur.beat = beat; K.audio?.tune([[392, 0, .25], [494, 220, .25], [587, 440, .4]]); }
        if (cur.stay >= 15) finish(true, L("👏 앵콜! 좋은 노래였다.", "👏 Encore! Great set."), 25);
      }
    }
  });
})();
