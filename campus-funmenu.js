/* campus-funmenu.js: 🎮 놀거리 모음. 놀이 모듈이 아래 단추 줄에 하나씩 단추를 달면 휴대폰에서 줄이 너무 길어져서,
   놀이 단추는 여기 한 창에 모은다. 창에는 아이콘, 이름, 한 줄 설명, 오늘 상태(있으면)가 보인다.
   다른 모듈보다 먼저 읽는다(index.html에서 campus-coins.js 앞). API: K.fun {add({id, icon, t, d, fn, badge}), open(), items} */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), items = [];
  function add(it) { if (!it || !it.id || items.some(x => x.id === it.id)) return; items.push(it); }
  function open() {
    const card = document.getElementById("card"); if (!card) return;
    card.innerHTML = `<h2>🎮 ${L("놀거리", "Things to do")}</h2><div class="pl-list"></div><div class="row"></div>`;
    const list = card.querySelector(".pl-list");
    for (const it of items) {
      if (it.ok && !it.ok()) continue;
      const b = document.createElement("button"); b.type = "button"; b.className = "pl-it";
      const i = document.createElement("span"); i.className = "pl-i"; i.textContent = it.icon;
      const tx = document.createElement("span"); tx.className = "pl-tx";
      const n = document.createElement("b"); n.textContent = L(it.t[0], it.t[1]);
      const d = document.createElement("small"); d.textContent = it.d ? L(it.d[0], it.d[1]) : "";
      tx.append(n, d);
      b.append(i, tx);
      let badge = ""; try { badge = it.badge ? it.badge() || "" : ""; } catch (e) {}
      if (badge) { const g = document.createElement("em"); g.className = "pl-b"; g.textContent = badge; b.append(g); }
      b.onclick = () => { K.closeCard(); it.fn(); }; list.append(b);
    }
    const c = document.createElement("button"); c.type = "button"; c.id = "c-close"; c.textContent = L("닫기", "Close"); c.onclick = () => K.closeCard(); card.querySelector(".row").append(c);
    card.hidden = false;
  }
  K.onBuilt(() => {
    const css = document.createElement("style");
    css.textContent = ".pl-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:6px;margin:8px 0;max-height:58vh;overflow:auto}#hud #card .pl-it,.pl-it{display:flex;align-items:center;gap:10px;text-align:left;padding:8px 10px;border-radius:10px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.07);color:inherit;font:inherit;cursor:pointer;box-shadow:none}#hud #card .pl-it:hover{background:rgba(255,255,255,.15)}.pl-i{font-size:24px;line-height:1;flex:none}.pl-tx{display:flex;flex-direction:column;gap:2px;min-width:0;flex:1}.pl-tx b{font-size:14px}.pl-tx small{font-size:11.5px;opacity:.8;line-height:1.3}.pl-b{font-style:normal;font-size:11px;padding:2px 7px;border-radius:999px;background:#ffd447;color:#1a1a1a;font-weight:700;flex:none}";
    document.head.append(css);
    if (K.addButton) K.addButton("funmenu", "🎮", L("놀거리", "Play"), open);
  });
  K.fun = { add, open, items };
})();
