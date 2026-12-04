/* campus-chorus.js: 같은 감정표현을 가까이 있는 사람들이 5초 안에 함께 하면 "합동" 놀이.
   둘이면 짝꿍 알림, 셋 이상이면 합동 축하 소리와 XP(하루 3번). 따로 서버 메시지 없이 campus-social.js의 감정표현(netSocial emote,
   emoteSent)만 본다. 같은 무리로는 30초에 한 번. 시험: tests/chorustest.js */
window.KRPG.onBuilt(K => {
  "use strict";
  const L = (a, b) => I18N.L(a, b), S = window.SCHOOL || { id: "kaist" };
  const KEY = S.id + ".chorus", today = () => new Date().toISOString().slice(0, 10), WIN = 5000, NEAR = 8;
  const load = () => { let o = {}; try { o = JSON.parse(localStorage.getItem(KEY) || "{}"); } catch (e) {} if (o.day !== today()) o = { day: today(), n: 0, best: o.best || 0 }; return o; };
  const save = o => { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} };
  const EM = ["👋", "👍", "😂", "❤️", "🎉", "😮", "🙇", "💤"];
  const recent = []; let last = 0, made = 0;
  const net = () => (K.net && K.net.online ? K.net : null);
  function check(e) {
    const now = performance.now(), n = net(); if (!n) return;
    while (recent.length && now - recent[0].t > WIN) recent.shift();
    const P = K.player.pos, who = new Set();
    for (const r of recent) {
      if (r.e !== e) continue;
      if (r.who === "me") { who.add("me"); continue; }
      const p = n.peers.get(r.who); if (p && p.position && Math.hypot(p.position.x - P.x, p.position.z - P.z) <= NEAR) who.add(r.who);
    }
    if (!who.has("me") || who.size < 2 || now - last < 30000) return;
    last = now; made++;
    const em = EM[e] || "✨", names = [...who].filter(w => w !== "me").map(w => (n.peers.get(w) || {}).name || "").filter(Boolean).slice(0, 4).join(", ");
    if (who.size === 2) { K.toast(L(`👯 ${names}님과 손발이 척척! ${em}`, `👯 In sync with ${names}! ${em}`)); K.audio?.blip(880, .08, "triangle", .05, 1320); return; }
    K.audio?.tune?.([[659, 0, .1], [784, 90, .1], [988, 180, .1], [1319, 270, .25]]);
    const o = load(); o.best = Math.max(o.best || 0, who.size);
    if (o.n < 3) { o.n++; save(o); K.rpg && K.rpg.addXP(8, L(`${who.size}명이 함께 ${em}`, `${who.size} people ${em} together`)); } else save(o);
    K.toast(L(`🎊 합동 ${em}! ${who.size}명이 한꺼번에 (${names}님과)`, `🎊 Group ${em}! ${who.size} at once (with ${names})`));
    K.chat?.sys?.(L(`🎊 ${who.size}명이 함께 ${em}`, `🎊 ${who.size} people did ${em} together`));
  }
  K.on("emoteSent", e => { recent.push({ who: "me", e, t: performance.now() }); check(e); });
  K.on("netSocial", m => { if (m && m.kind === "emote" && Number.isInteger(m.e) && typeof m.id === "string") { recent.push({ who: m.id, e: m.e, t: performance.now() }); if (recent.length > 60) recent.shift(); check(m.e); } });
  K.chorus = { get made() { return made; } };
  (K.helpLines = K.helpLines || []).push(L("가까이 있는 사람들과 5초 안에 같은 감정표현을 하면 합동! 셋 이상이면 XP.", "Do the same emote with people nearby within 5 seconds for a group emote. Three or more earns XP."));
});
