/* campus-wordchain.js: 같은 방 끝말잇기. 🙌 창의 "🔤 끝말잇기"를 누르면 첫 낱말이 나오고, 방 사람 누구나(차례 없이) 앞 낱말 끝 글자로 시작하는 낱말을 넣는다.
   한글은 두음법칙(ㄹ→ㄴ,ㅇ / ㄴ→ㅇ)도 된다. 영어판은 끝 알파벳으로 잇는다. 20초 동안(길어질수록 한 개에 0.5초씩 줄어 10초까지) 아무도 못 이으면 끝나고 "다 같이 몇 개 이었는지"만 남긴다(순위 없음).
   한 개라도 이은 사람 8XP(하루 3번). 사전 검사는 없으니 서로 웃으며 봐 주기. 서버: room.js social wcStart, wcSay → kind "wc", "wcNo". 시험: tests/wordchaintest.js */
window.KRPG.onBuilt(K => {
  "use strict";
  const L = (a, b) => I18N.L(a, b), S = window.SCHOOL || { id: "kaist" }, $ = id => document.getElementById(id);
  const KEY = S.id + ".wordchain", today = () => new Date().toISOString().slice(0, 10);
  const load = () => { let o = {}; try { o = JSON.parse(localStorage.getItem(KEY) || "{}"); } catch (e) {} if (o.day !== today()) o = { day: today(), n: 0, best: o.best || 0 }; return o; };
  const save = o => { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} };
  const net = () => (K.net && K.net.online ? K.net : null), me = () => net() && net().id;
  const FIRST_KO = ["캠퍼스", "도서관", "기숙사", "학생증", "강의실", "동아리", "운동장", "자전거", "시간표", "새내기", "축제", "과제"];
  const FIRST_EN = ["campus", "library", "lecture", "student", "coffee", "festival", "bicycle", "notebook"];
  const G = { on: false, last: "", n: 0, ends: 0, log: [] };
  const box = document.createElement("div"); box.id = "campus-wc"; box.hidden = true;
  box.innerHTML = '<div class="wc-top"></div><div class="wc-log"></div><form class="wc-form"><input maxlength="14" autocomplete="off" enterkeyhint="send"><button type="submit"></button></form>';
  ($("hud") || document.body).append(box);
  const top = box.querySelector(".wc-top"), log = box.querySelector(".wc-log"), form = box.querySelector("form"), inp = form.querySelector("input");
  form.querySelector("button").textContent = L("잇기", "Say");
  inp.placeholder = L("이어 말할 낱말", "Next word");
  inp.addEventListener("keydown", e => e.stopPropagation());
  inp.addEventListener("keyup", e => e.stopPropagation());
  const ends = w => {
    const ch = w[w.length - 1], c = ch.charCodeAt(0) - 0xac00; if (c < 0 || c > 11171) return ch;
    const cho = Math.floor(c / 588), jung = Math.floor(c % 588 / 28), jong = c % 28, mk = k => String.fromCharCode(0xac00 + (k * 21 + jung) * 28 + jong), y = [2, 3, 6, 7, 12, 17, 20].includes(jung);
    if (cho === 5) return `${ch}(${mk(y ? 11 : 2)})`;
    if (cho === 2 && y) return `${ch}(${mk(11)})`;
    return ch;
  };
  function draw() {
    box.hidden = !G.on; if (!G.on) return;
    const s = Math.max(0, Math.ceil((G.ends - performance.now()) / 1000));
    const best = load().best || 0, rec = best && G.n > best ? L("  🎉 새 기록!", "  🎉 New record!") : best ? L(`  기록 ${best}개`, `  best ${best}`) : "";
    top.textContent = L(`🔤 끝말잇기  ${G.n}개째  ${s}초`, `🔤 Word chain  ${G.n} linked  ${s}s`) + rec + "\n" + L(`"${G.last}" 다음은 ${ends(G.last)} 자로 시작`, `"${G.last}" → starts with ${ends(G.last)}`);
    top.classList.toggle("wc-hurry", s <= 5);
  }
  function addLog(t) { G.log.push(t); if (G.log.length > 4) G.log.shift(); log.textContent = G.log.join("\n"); }
  function stop(msg) { G.on = false; draw(); inp.blur(); if (msg) { K.toast(msg, true); K.chat?.sys?.(msg); } }
  form.onsubmit = e => {
    e.preventDefault(); const n = net(), w = inp.value.trim(); if (!n || !w || !G.on) return;
    n.social({ kind: "wcSay", w }); inp.value = "";
  };
  K.on("netSocial", m => {
    if (!m) return;
    if (m.kind === "wcNo") {
      const why = { bad: L("한글 2~8자나 영어 3~14자로 넣어요", "Use 2 to 8 Hangul or 3 to 14 English letters"), used: L("벌써 나온 낱말이에요", "That word was already used"), head: L("끝 글자로 시작해야 해요", "It must start with the last letter") }[m.why] || "";
      if (why) { K.toast(`🔤 ${why}`); K.audio?.blip(220, .12, "square", .04, 160); }
      return;
    }
    if (m.kind !== "wc") return;
    if (m.done) {
      if (!G.on) return;
      const mine = Array.isArray(m.ids) && m.ids.includes(me()), n = Number(m.n) || 0;
      const prev = load().best || 0, rec = n > prev && n >= 5;
      if (mine) { const o = load(); o.best = Math.max(o.best, n); if (o.n < 3) { o.n++; K.rpg && K.rpg.addXP(8, L("끝말잇기", "Word chain")); } save(o); }
      const by = m.by && typeof m.by === "object" ? Object.keys(m.by).slice(0, 12).map(x => String(x).slice(0, 20)).join(", ") : "";
      K.audio?.tune?.([[659, 0, .08], [784, 90, .08], [988, 180, .2]]);
      stop(n ? (rec ? L(`🎉 새 기록! `, `🎉 New record! `) : "") + L(`🔤 끝말잇기 끝! 다 같이 ${n}개를 이었어요. 마지막 "${String(m.last || "").slice(0, 14)}". 함께한 사람: ${by}`, `🔤 Word chain over! Together you linked ${n} words. Last one "${String(m.last || "").slice(0, 14)}". With ${by}`)
        : L("🔤 끝말잇기 끝. 첫 낱말에서 막혔어요, 다음엔 같이 이어 봐요", "🔤 Word chain over. Stuck on the first word, try again together"));
      return;
    }
    if (typeof m.w !== "string" || !(m.left > 0)) return;
    const was = G.on;
    Object.assign(G, { on: true, last: m.w.slice(0, 14), n: Number(m.n) || 0, ends: performance.now() + m.left });
    if (m.start || m.late || !was) { G.log = []; log.textContent = ""; }
    const who = String(m.name || "").slice(0, 20);
    if (m.start) {
      addLog(L(`${who}: ${G.last} (첫 낱말)`, `${who}: ${G.last} (first word)`));
      K.toast(m.id === me() ? L("🔤 끝말잇기를 열었어요! 아래 칸에 이어 말해요", "🔤 Word chain started! Type the next word below") : L(`🔤 ${who}님이 끝말잇기를 열었어요!`, `🔤 ${who} started a word chain!`));
      K.audio?.blip(600, .1, "triangle", .05, 900);
    } else if (!m.late) {
      addLog(`${who}: ${G.last}`); K.audio?.blip(m.id === me() ? 1200 : 900, .05, "sine", .04, 0);
      if (G.n && G.n % 10 === 0) { K.toast(L(`🔤 ${G.n}개째! 이제 ${Math.round(m.left / 1000)}초 안에 이어야 해요`, `🔤 ${G.n} linked! Now you have ${Math.round(m.left / 1000)}s per word`)); K.audio?.tune?.([[659, 0, .06], [880, 70, .12]]); }
    }
    draw();
  });
  K.on("netStatus", st => { if (st && st.state !== "online" && G.on) stop(); });
  let acc = 0;
  K.onFrame(dt => {
    if (!G.on) return;
    if (performance.now() > G.ends + 6000) { stop(); return; }
    if ((acc += dt) < .25) return; acc = 0; draw();
  });
  function start() {
    const n = net();
    if (!n) { K.toast(L("방에 들어가야 끝말잇기를 할 수 있어요 (🌐 함께)", "Join a room first for the word chain (🌐 Online)")); return; }
    if (n.peers.size < 1) { K.toast(L("같은 방에 한 명은 더 있어야 해요", "You need at least one more person in the room")); return; }
    if (G.on) { K.toast(L("벌써 끝말잇기 중이에요", "A word chain is already going")); return; }
    const list = I18N.lang === "en" ? FIRST_EN : FIRST_KO;
    n.social({ kind: "wcStart", w: list[Math.floor(Math.random() * list.length)] }); K.social && K.social.close && K.social.close();
    setTimeout(() => { if (G.on && !K.mobile) inp.focus(); }, 400);
  }
  const sRow = document.querySelector("#campus-social .cs-row");
  if (sRow) { const b = document.createElement("button"); b.type = "button"; b.textContent = L("🔤 끝말잇기", "🔤 Word chain"); b.title = L("방 사람들과 차례 없이 끝말잇기. 20초 안에 아무도 못 이으면 끝", "Word chain with your room, no turns. Ends after 20 quiet seconds"); b.onclick = start; sRow.insertBefore(b, sRow.querySelector(".cs-x")); }
  K.wordchain = { start, say: w => { const n = net(); n && n.social({ kind: "wcSay", w }); }, get on() { return G.on; }, get last() { return G.last; }, get n() { return G.n; } };
  (K.helpLines = K.helpLines || []).push(L("🙌 창의 🔤 끝말잇기: 방 사람 누구나 차례 없이 끝 글자로 이어 말한다. 두음법칙도 된다. 20초 동안 아무도 못 이으면 끝.", "🔤 Word chain in the 🙌 panel: anyone in the room adds a word starting with the last letter, no turns. Ends after 20 quiet seconds."));
});
