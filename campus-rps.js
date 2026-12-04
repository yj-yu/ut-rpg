/* campus-rps.js: 같은 방 두 사람 가위바위보. 🙌 창 사람 줄의 ✊를 누르고 손을 고르면 상대에게 카드가 뜨고, 상대가 20초 안에 내면 둘에게만 결과.
   먼저 낸 손은 서버만 안다. 이긴 사람 5XP(하루 3번). 순위나 전적판은 없다.
   서버: room.js social rps {to, c:0 바위|1 가위|2 보} → {kind:"rps", ask} 또는 {kind:"rps", done, a, b}. 시험: tests/rpstest.js */
window.KRPG.onBuilt(K => {
  "use strict";
  const L = (a, b) => I18N.L(a, b), S = window.SCHOOL || { id: "kaist" };
  const KEY = S.id + ".rps", today = () => new Date().toISOString().slice(0, 10);
  const load = () => { let o = {}; try { o = JSON.parse(localStorage.getItem(KEY) || "{}"); } catch (e) {} if (o.day !== today()) o = { day: today(), n: 0, all: o.all || 0 }; return o; };
  const save = o => { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} };
  const net = () => (K.net && K.net.online ? K.net : null), me = () => net() && net().id;
  const HANDS = [["✊", L("바위", "Rock")], ["✌️", L("가위", "Scissors")], ["🖐", L("보", "Paper")]];
  const clean = s => String(s || "").slice(0, 20);
  let card = null, cardT = 0, waiting = null, last = { to: "", name: "" };
  function close() { card?.remove(); card = null; clearTimeout(cardT); }
  function chooser(title, to, name, onpick) {
    close();
    card = document.createElement("div"); card.id = "campus-rps"; card.setAttribute("role", "alertdialog");
    const p = document.createElement("p"); p.textContent = title; card.append(p);
    const row = document.createElement("div"); row.className = "rps-row";
    HANDS.forEach(([e, n], c) => {
      const b = document.createElement("button"); b.type = "button"; b.textContent = `${e} ${n}`;
      b.onclick = () => { close(); const net_ = net(); if (!net_) return; net_.social({ kind: "rps", to, c }); onpick && onpick(c); };
      row.append(b);
    });
    const no = document.createElement("button"); no.type = "button"; no.className = "rps-no"; no.textContent = L("안 할래요", "Pass"); no.onclick = close; row.append(no);
    card.append(row); document.body.append(card);
    cardT = setTimeout(close, 20000);
  }
  function challenge(id, name) {
    if (!net()) return;
    last = { to: id, name };
    chooser(L(`✊ ${name}님에게 낼 손을 골라요`, `✊ Pick your hand against ${name}`), id, name, c => {
      waiting = { to: id, until: performance.now() + 20000 };
      K.toast(L(`✊ ${HANDS[c][0]} 냈어요. ${name}님이 낼 때까지 기다려요`, `✊ You threw ${HANDS[c][0]}. Waiting for ${name}`));
    });
  }
  K.on("netSocial", m => {
    if (!m || m.kind !== "rps") return;
    if (m.ask && typeof m.id === "string") {
      const name = clean(m.name) || L("누군가", "Someone");
      last = { to: m.id, name };
      chooser(L(`✊ ${name}님이 가위바위보를 걸었어요! 손을 골라요`, `✊ ${name} challenges you to rock paper scissors! Pick a hand`), m.id, name);
      K.audio?.blip(880, .08, "triangle", .05, 1100);
      return;
    }
    if (!m.done || !m.a || !m.b) return;
    const mine = m.a.id === me() ? m.a : m.b, other = mine === m.a ? m.b : m.a;
    if (![mine.c, other.c].every(c => Number.isInteger(c) && c >= 0 && c <= 2)) return;
    waiting = null; close();
    const on = clean(other.name), ha = HANDS[mine.c][0], hb = HANDS[other.c][0];
    let msg;
    if (mine.c === other.c) msg = L(`✊ ${ha} 대 ${hb}, 비겼어요! ${on}님과 한 판 더?`, `✊ ${ha} vs ${hb}, a draw! Another round with ${on}?`);
    else if ((mine.c + 1) % 3 === other.c) {
      const o = load(); o.all++; if (o.n < 3) { o.n++; K.rpg && K.rpg.addXP(5, L("가위바위보 승리", "Won rock paper scissors")); } save(o);
      msg = L(`✊ ${ha} 대 ${hb}, ${on}님을 이겼어요!`, `✊ ${ha} vs ${hb}, you beat ${on}!`);
      K.audio?.tune?.([[659, 0, .08], [988, 90, .2]]);
    } else msg = L(`✊ ${ha} 대 ${hb}, ${on}님이 이겼어요`, `✊ ${ha} vs ${hb}, ${on} wins this one`);
    K.toast(msg);
    if (mine.c === other.c && other.id) {
      // 비기면 바로 한 판 더 고를 수 있게
      setTimeout(() => chooser(L(`✊ 비겼어요. ${on}님과 다시 한 번!`, `✊ Draw. Go again with ${on}!`), other.id, on, c => { waiting = { to: other.id, until: performance.now() + 20000 }; }), 900);
    }
  });
  K.on("netStatus", st => { if (st && st.state !== "online") { close(); waiting = null; } });
  K.onFrame(() => { if (waiting && performance.now() > waiting.until) { waiting = null; K.toast(L(`✊ ${last.name}님이 손을 안 냈어요`, `✊ ${last.name} didn't throw a hand`)); } });
  (K.peerActions = K.peerActions || []).push((row, id, peer) => {
    const b = document.createElement("button"); b.type = "button"; b.className = "cs-rps"; b.textContent = "✊";
    b.title = L("가위바위보 걸기", "Challenge to rock paper scissors");
    b.onclick = e => { e.stopPropagation(); K.social && K.social.close && K.social.close(); challenge(id, clean(peer && peer.name) || L("상대", "them")); };
    row.append(b);
  });
  K.rps = { challenge, close, get waiting() { return waiting; }, get open() { return !!card; } };
  (K.helpLines = K.helpLines || []).push(L("🙌 창 사람 줄의 ✊로 같은 방 사람에게 가위바위보를 건다. 비기면 바로 한 판 더.", "✊ in a person's row in the 🙌 panel challenges them to rock paper scissors. Draws go straight to another round."));
});
