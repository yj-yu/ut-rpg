/* campus-funmenu.js: 🎮 놀거리 모음. 놀이 모듈이 아래 단추 줄에 하나씩 단추를 달면 휴대폰에서 줄이 너무 길어져서,
   놀이 단추는 여기 한 창에 모은다. 창에는 아이콘, 이름, 한 줄 설명, 오늘 상태(있으면)가 보인다.
   다른 모듈보다 먼저 읽는다(index.html에서 campus-coins.js 앞). API: K.fun {add({id, icon, t, d, fn, badge, ok, cat}), open(tab), items, before(창 열기 직전에 부를 함수 목록), toggleFav(id), fav} .
   위에 갈래 탭(전체, 오늘, 미니게임, 밖에서, 키우기). 배지(오늘 할 거리)가 있는 놀이가 앞에, 오늘 끝낸 놀이는 뒤에 온다. 모듈이 cat을 안 주면 아래 CAT 표를 따른다. 고른 탭은 "<학교id>.funtab"에 기억. */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), items = [], TKEY = window.SCHOOL.id + ".funtab";
  const TABS = [["all", "전체", "All"], ["fav", "★ 즐겨찾기", "★ Favorites"], ["daily", "오늘", "Today"], ["mini", "미니게임", "Mini games"], ["puzzle", "퍼즐", "Puzzles"], ["out", "밖에서", "Outdoors"], ["grow", "키우기", "Collect"]];
  // 미니게임이 많아 머리 쓰는 것은 퍼즐 탭으로 나눈다(모듈은 cat "mini" 그대로 둬도 됨)
  const PUZ = new Set(["icepath", "skyline", "mancala", "linkup", "balloonwar", "connect4", "cardgolf", "watersort", "dots", "peg", "reversi", "hanoi", "sokoban", "lightsout", "sudoku", "wires", "maze", "tiles", "nonogram", "slidepuzzle", "wordsearch", "numball", "chosung", "g2048", "sweeper", "memory", "spotdiff", "match3", "omok", "guess"]);
  const CAT = { advent: "daily", bingo: "daily", fortune: "daily", photohunt: "daily", quiz: "daily", race: "daily", riddle: "daily", plogging: "daily",
    arcade: "mini", band: "mini", sugang: "mini", fireworks: "out", fishing: "out", fourcut: "out", hoops: "out", kite: "out", plane: "out", cattreat: "grow", gacha: "grow", garden: "grow" };
  let tab = "all"; try { tab = localStorage.getItem(TKEY) || "all"; } catch (e) {}
  // 아직 한 번도 안 열어 본 놀이에 '새로' 표시. 이 기능이 처음 돌 때 이미 있던 놀이는 본 것으로 친다(그 뒤 새로 생긴 놀이만 표시).
  const SKEY = window.SCHOOL.id + ".funseen"; let seen = null; try { seen = JSON.parse(localStorage.getItem(SKEY) || "null"); } catch (e) {}
  const saveSeen = () => { try { localStorage.setItem(SKEY, JSON.stringify(seen)); } catch (e) {} };
  // 즐겨찾기: 칸 오른쪽 위 ☆를 누르면 ★, 전체 탭에서 맨 앞에 오고 ★ 탭에 모인다
  const FKEY = window.SCHOOL.id + ".funfav"; let fav = []; try { fav = JSON.parse(localStorage.getItem(FKEY) || "[]"); } catch (e) {}
  const saveFav = () => { try { localStorage.setItem(FKEY, JSON.stringify(fav)); } catch (e) {} };
  function toggleFav(id) { const k = fav.indexOf(id); if (k >= 0) fav.splice(k, 1); else fav.push(id); saveFav(); return k < 0; }
  function add(it) { if (!it || !it.id || items.some(x => x.id === it.id)) return; items.push(it); }
  const before = [];
  function open(t) {
    for (const f of before) { try { f(); } catch (e) { console.warn(e); } } // 다른 모듈이 칸을 꾸밀 기회(추천 놀이 ⭐ 등)
    const card = document.getElementById("card"); if (!card) return;
    if (t && TABS.some(x => x[0] === t)) { tab = t; try { localStorage.setItem(TKEY, t); } catch (e) {} }
    card.innerHTML = `<h2>🎮 ${L("놀거리", "Things to do")}</h2><div class="pl-tabs" role="tablist"></div><div class="pl-find"><input class="pl-q" type="search" placeholder="${L("놀이 찾기", "Search")}" aria-label="${L("놀이 찾기", "Search")}"><button type="button" class="pl-rnd ghost" title="${L("아무거나 하나", "Pick one for me")}">🎲 ${L("뭐 하지?", "Surprise me")}</button></div><div class="pl-list"></div><div class="row"></div>`;
    const tabs = card.querySelector(".pl-tabs"), shown = items.filter(it => !(it.ok && !it.ok()));
    const catOf = it => PUZ.has(it.id) ? "puzzle" : it.cat || CAT[it.id] || "out"; const inTab = (it, t) => t === "all" || (t === "fav" ? fav.includes(it.id) : catOf(it) === t); if (!shown.some(it => inTab(it, tab))) tab = "all";
    for (const [id, ko, en] of TABS) {
      const n = shown.filter(it => inTab(it, id)).length; if (!n) continue;
      const b = document.createElement("button"); b.type = "button"; b.className = "pl-tab" + (id === tab ? " on" : ""); b.setAttribute("role", "tab"); b.setAttribute("aria-selected", id === tab ? "true" : "false");
      b.textContent = `${L(ko, en)} ${n}`; b.onclick = () => open(id); tabs.append(b);
    }
    const list = card.querySelector(".pl-list");
    if (!seen && (!K.funlazy || K.funlazy.done)) { seen = items.map(x => x.id); saveSeen(); }
    // 오늘 할 거리(배지가 있는 것)를 앞으로, 끝난 것(끝, 완료, ✓)은 뒤로, 나머지는 넣은 순서대로
    const bd = it => { try { return it.badge ? it.badge() || "" : ""; } catch (e) { return ""; } };
    const rank = b => !b ? 1 : /끝|완료|✓|✔|done|Done|Finished|Complete/.test(b) ? 2 : 0;
    const ordered = shown.map((it, k) => [it, k, bd(it)]).sort((a, b) => (fav.includes(b[0].id) ? 1 : 0) - (fav.includes(a[0].id) ? 1 : 0) || rank(a[2]) - rank(b[2]) || a[1] - b[1]);
    for (const [it, , badge] of ordered) {
      if (!inTab(it, tab)) continue;
      const b = document.createElement("button"); b.type = "button"; b.className = "pl-it";
      const i = document.createElement("span"); i.className = "pl-i"; i.textContent = it.icon;
      const tx = document.createElement("span"); tx.className = "pl-tx";
      const n = document.createElement("b"); n.textContent = L(it.t[0], it.t[1]);
      const d = document.createElement("small"); d.textContent = it.d ? L(it.d[0], it.d[1]) : "";
      tx.append(n, d);
      b.append(i, tx);
      const on = fav.includes(it.id), fv = document.createElement("span"); fv.className = "pl-fav" + (on ? " on" : ""); fv.textContent = on ? "★" : "☆"; fv.setAttribute("role", "switch"); fv.setAttribute("aria-checked", on ? "true" : "false"); fv.title = L("즐겨찾기", "Favorite");
      fv.onclick = e => { e.stopPropagation(); e.preventDefault(); const now = toggleFav(it.id); fv.textContent = now ? "★" : "☆"; fv.classList.toggle("on", now); fv.setAttribute("aria-checked", now ? "true" : "false"); K.toast(now ? L(`★ ${it.t[0]} 즐겨찾기에 넣었어요`, `★ Added ${it.t[1]} to favorites`) : L(`☆ ${it.t[0]} 즐겨찾기에서 뺐어요`, `☆ Removed ${it.t[1]} from favorites`)); };
      b.append(fv);
      if (badge) { const g = document.createElement("em"); g.className = "pl-b"; g.textContent = badge; b.append(g); }
      if (seen && !seen.includes(it.id)) { const nw = document.createElement("em"); nw.className = "pl-new"; nw.textContent = L("새로", "New"); n.append(nw); }
      b.dataset.q = (it.t[0] + " " + it.t[1] + " " + (it.d ? it.d[0] + " " + it.d[1] : "")).toLowerCase(); b.onclick = () => { if (seen && !seen.includes(it.id)) { seen.push(it.id); saveSeen(); } K.closeCard(); it.fn(); }; list.append(b);
    }
    const q = card.querySelector(".pl-q"); q.onkeydown = e => e.stopPropagation(); q.onkeyup = e => e.stopPropagation();
    q.oninput = () => { const v = q.value.trim().toLowerCase(); list.querySelectorAll(".pl-it").forEach(b => { b.hidden = !!v && !b.dataset.q.includes(v); }); };
    card.querySelector(".pl-rnd").onclick = () => { const bs = [...list.querySelectorAll(".pl-it")].filter(b => !b.hidden); if (!bs.length) return; const b = bs[Math.floor(Math.random() * bs.length)]; K.toast(L(`🎲 오늘은 이거! ${b.querySelector("b").firstChild.textContent}`, `🎲 Try this: ${b.querySelector("b").firstChild.textContent}`)); b.click(); };
    const c = document.createElement("button"); c.type = "button"; c.id = "c-close"; c.textContent = L("닫기", "Close"); c.onclick = () => K.closeCard(); card.querySelector(".row").append(c);
    card.hidden = false;
  }
  K.onBuilt(() => {
    const css = document.createElement("style");
    css.textContent = "#hud #card .pl-it.pl-it{position:relative;padding-right:30px}.pl-fav{position:absolute;top:50%;right:4px;transform:translateY(-50%);font-size:16px;line-height:1;padding:4px;opacity:.45;cursor:pointer}.pl-fav.on{opacity:1;color:#ffd447}.pl-tabs{display:flex;gap:6px;overflow-x:auto;margin:6px 0 2px;scrollbar-width:none}#hud #card .pl-tab,.pl-tab{flex:none;min-height:0;padding:5px 11px;border-radius:999px;border:1px solid rgba(255,255,255,.18);background:transparent;color:inherit;font-size:12.5px;box-shadow:none}#hud #card .pl-tab.on{background:#ffd447;color:#1a1a1a;border-color:#ffd447;font-weight:700}.pl-find{display:flex;gap:6px;margin:6px 0 0}.pl-q{flex:1;min-width:0;padding:6px 10px;border-radius:999px;border:1px solid rgba(255,255,255,.2);background:rgba(0,0,0,.25);color:inherit;font:inherit;font-size:13px}#hud #card .pl-rnd{flex:none;min-height:0;padding:5px 12px;border-radius:999px;font-size:12.5px}#hud #card .pl-it[hidden]{display:none}.pl-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:6px;margin:8px 0;max-height:58vh;overflow:auto}#hud #card .pl-it,.pl-it{display:flex;align-items:center;gap:10px;text-align:left;padding:8px 10px;border-radius:10px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.07);color:inherit;font:inherit;cursor:pointer;box-shadow:none}#hud #card .pl-it:hover{background:rgba(255,255,255,.15)}.pl-i{font-size:24px;line-height:1;flex:none}.pl-tx{display:flex;flex-direction:column;gap:2px;min-width:0;flex:1}.pl-tx b{font-size:14px}.pl-tx small{font-size:11.5px;opacity:.8;line-height:1.3}.pl-new{font-style:normal;font-size:10px;font-weight:700;margin-left:6px;padding:1px 6px;border-radius:999px;background:#e0533c;color:#fff;vertical-align:1px}.pl-b{font-style:normal;font-size:11px;padding:2px 7px;border-radius:999px;background:#ffd447;color:#1a1a1a;font-weight:700;flex:none}";
    document.head.append(css);
    if (K.addButton) K.addButton("funmenu", "🎮", L("놀거리", "Play"), open);
  });
  K.fun = { add, open, items, before, toggleFav, get fav() { return fav; } };
})();
