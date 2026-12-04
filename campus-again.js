/* campus-again.js: 방 놀이가 끝나면 "🔁 한 판 더?" 카드. 술래잡기, 깃발 경주, 풍선, 보물 숨기기, OX 골든벨, 끝말잇기가 진행 중이다가 끝나는 순간을 보고(0.5초마다 on 값),
   12초 동안 카드를 띄운다. 누르면 그 놀이의 start()를 부른다. 방의 누구든 먼저 누른 사람이 다음 판을 연다(서버의 사람별 간격은 그대로).
   한 판 더로 이어진 횟수는 채팅 시스템 줄에 남는다. 서버 일 없음. API: K.again {show(id), get streak} */
window.KRPG.onBuilt(K => {
  "use strict";
  const L = (a, b) => I18N.L(a, b);
  const net = () => (K.net && K.net.online ? K.net : null);
  const GAMES = [
    ["tag", () => K.tag, g => g.on, L("🏃 술래잡기", "🏃 Tag")],
    ["dash", () => K.dash, g => g.on, L("🚩 깃발 경주", "🚩 Flag race")],
    ["balloon", () => K.balloon, g => g.on, L("🎈 풍선 모으기", "🎈 Balloons")],
    ["hide", () => K.hide, g => g.on, L("💎 보물 숨기기", "💎 Hide treasure")],
    ["ox", () => K.ox, g => g.on || !!g.set, L("🔔 OX 골든벨", "🔔 Golden bell quiz")],
    ["wordchain", () => K.wordchain, g => g.on, L("🔤 끝말잇기", "🔤 Word chain")]
  ];
  const was = {}; let card = null, cardT = 0, acc = 0, streak = 0, lastGame = "", lastEnd = 0;
  function close() { card?.remove(); card = null; clearTimeout(cardT); }
  function show(id) {
    const g = GAMES.find(x => x[0] === id); if (!g || !g[1]() || !net()) return;
    close();
    card = document.createElement("div"); card.id = "campus-again"; card.setAttribute("role", "dialog");
    const p = document.createElement("span"); p.textContent = L(`${g[3]} 끝! 한 판 더?`, `${g[3]} over! Another round?`);
    const yes = document.createElement("button"); yes.type = "button"; yes.textContent = L("🔁 한 판 더", "🔁 Again");
    const no = document.createElement("button"); no.type = "button"; no.className = "ag-no"; no.textContent = "✕"; no.title = L("닫기", "Close");
    yes.onclick = () => { close(); const m = g[1](); if (m && m.start) { m.start(); K.audio?.blip(880, .06, "triangle", .04, 1100); } };
    no.onclick = close;
    card.append(p, yes, no); document.body.append(card);
    cardT = setTimeout(close, 12000);
  }
  K.onFrame(dt => {
    if ((acc += dt) < .5) return; acc = 0;
    for (const [id, get, on] of GAMES) {
      const g = get(); if (!g) continue;
      let now = false; try { now = !!on(g); } catch (e) {}
      if (now && !was[id]) { // 새 판 시작: 바로 앞 판과 같은 놀이를 30초 안에 다시 열었으면 이어진 판
        if (lastGame === id && performance.now() - lastEnd < 30000) { streak++; if (streak >= 1) K.chat?.sys?.(L(`🔁 ${GAMES.find(x => x[0] === id)[3]} ${streak + 1}판째`, `🔁 ${GAMES.find(x => x[0] === id)[3]} round ${streak + 1}`)); }
        else streak = 0;
        close();
      }
      if (!now && was[id]) { lastGame = id; lastEnd = performance.now(); setTimeout(() => show(id), 1500); }
      was[id] = now;
    }
  });
  K.on("netStatus", st => { if (st && st.state !== "online") close(); });
  K.again = { show, close, get streak() { return streak; }, get open() { return !!card; } };
});
