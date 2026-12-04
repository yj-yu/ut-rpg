/* campus-roomgames.js: 🙌 창 정리. 방 놀이 단추(술래잡기, 깃발 경주, 풍선, 보물 숨기기, OX, 끝말잇기, 투표...)가 늘어 창이 길어져서,
   "🎲 같이 놀기" 접는 칸 하나에 모은다. 위 줄에는 📍 여기로 모여, 📸 단체 사진, 📝 쪽지, 닫기만 남긴다.
   다른 모듈이 나중에 .cs-row에 단추를 넣어도 MutationObserver가 칸으로 옮긴다. 펼침 여부는 기억한다. 진행 중인 놀이가 있으면 제목 옆에 점. */
window.KRPG.onBuilt(K => {
  "use strict";
  const L = (a, b) => I18N.L(a, b), S = window.SCHOOL || { id: "kaist" }, KEY = S.id + ".roomgames";
  const panel = document.getElementById("campus-social"), row = panel && panel.querySelector(".cs-row");
  if (!row) return;
  const keep = b => b.classList.contains("cs-x") || b === row.children[0] || b === row.children[1] || b.dataset.keep === "1" || /^📝/.test(b.textContent);
  [...row.children].slice(0, 2).forEach(b => b.dataset.keep = "1");
  const box = document.createElement("div"); box.className = "cs-games";
  const head = document.createElement("button"); head.type = "button"; head.className = "cs-games-h";
  const body = document.createElement("div"); body.className = "cs-games-b";
  let open = false; try { open = localStorage.getItem(KEY) === "1"; } catch (e) {}
  const active = () => !!(K.tag?.on || K.dash?.on || K.balloon?.on || K.hide?.on || K.ox?.on || K.wordchain?.on || K.poll?.on || K.catchball?.holder);
  function label() { head.textContent = (open ? "▾ " : "▸ ") + L("🎲 같이 놀기", "🎲 Play together") + ` (${body.children.length})` + (active() ? L("  ● 진행 중", "  ● on now") : ""); body.hidden = !open; }
  head.onclick = () => { open = !open; try { localStorage.setItem(KEY, open ? "1" : "0"); } catch (e) {} label(); };
  box.append(head, body); row.after(box);
  const move = () => { let n = 0; for (const b of [...row.children]) if (b.tagName === "BUTTON" && !keep(b)) { body.append(b); n++; } if (n) label(); };
  move(); label();
  new MutationObserver(move).observe(row, { childList: true });
  // 다른 모듈이 onBuilt에서 나중에 단추를 넣는 경우도 한 번 더
  setTimeout(move, 0);
  new MutationObserver(() => { if (!panel.hidden) label(); }).observe(panel, { attributes: true, attributeFilter: ["hidden"] });
  K.roomGames = { get open() { return open; }, get count() { return body.children.length; }, toggle: () => head.click() };
});
