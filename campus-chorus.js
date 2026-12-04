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
  const recent = []; let last = 0, made = 0, chain = null;
  // 합동 잇기: 합동이 되면 다음에 할 감정표현을 모두에게 같은 규칙으로 정해 준다(앞 감정표현과 몇 번째인지로 정하니 서버가 필요 없다).
  // 7초 안에 같이 하면 연속이 이어지고(30초 쉬는 시간 없이), 5연속이면 큰 축하. 하루 최고 연속은 best5.
  const nextOf = (e, k) => (e + 1 + k) % 6, MAXC = 5;
  const net = () => (K.net && K.net.online ? K.net : null);
  function check(e) {
    const now = performance.now(), n = net(); if (!n) return;
    while (recent.length && now - recent[0].t > WIN) recent.shift();
    const P = K.player.pos, who = new Set();
    const linked = chain && e === chain.next && now < chain.until;
    for (const r of recent) {
      if (r.e !== e || (linked && r.t < chain.from)) continue;
      if (r.who === "me") { who.add("me"); continue; }
      const p = n.peers.get(r.who); if (p && p.position && Math.hypot(p.position.x - P.x, p.position.z - P.z) <= NEAR) who.add(r.who);
    }
    if (!who.has("me") || who.size < 2 || (!linked && now - last < 30000)) return;
    last = now; made++;
    const k = linked ? chain.n + 1 : 1;
    chain = k < MAXC ? { next: nextOf(e, k), until: now + 7000, from: now, n: k } : null;
    const em0 = EM[e] || "✨";
    if (k >= 2) {
      const o = load(); o.chain = Math.max(o.chain || 0, k); if (k === MAXC && !o.big) { o.big = 1; K.rpg && K.rpg.addXP(15, L(`합동 ${MAXC}연속`, `${MAXC} group emotes in a row`)); } save(o);
      K.audio?.tune?.([[784, 0, .08], [988, 70, .08], [1175 + k * 60, 140, .2]]);
    }
    if (chain) setTimeout(() => K.toast(L(`🎵 ${k > 1 ? `${k}연속! ` : ""}다음은 ${EM[chain.next]} (${chain.next + 1}번), 7초 안에 같이`, `🎵 ${k > 1 ? `${k} in a row! ` : ""}Next: ${EM[chain.next]} (key ${chain.next + 1}) together within 7 s`)), 600);
    else { K.toast(L(`🎆 합동 ${MAXC}연속 완성! ${em0}`, `🎆 ${MAXC} group emotes in a row! ${em0}`)); K.chat?.sys?.(L(`🎆 합동 ${MAXC}연속`, `🎆 ${MAXC} group emotes in a row`)); K.audio?.tune?.([[659, 0, .1], [880, 100, .1], [1047, 200, .1], [1319, 300, .1], [1760, 400, .35]]); return; }
    if (k >= 2) return;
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
  K.chorus = { get made() { return made; }, get chain() { return chain && performance.now() < chain.until ? { next: chain.next, n: chain.n } : null; } };
  (K.helpLines = K.helpLines || []).push(L("가까이 있는 사람들과 5초 안에 같은 감정표현을 하면 합동! 셋 이상이면 XP. 합동이 되면 다음 감정표현이 나오고, 7초 안에 같이 하면 연속으로 이어진다(5연속까지).", "Do the same emote with people nearby within 5 seconds for a group emote. Three or more earns XP. Each group emote suggests the next one; match it within 7 seconds to keep the chain going (up to 5)."));
});
