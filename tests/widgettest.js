// 놀이 모듈이 띄우는 단추, 띠, 칩(코인, 술래, 농구, 물수제비, 낚시 등)을 모두 보이게 하고 위쪽 판, 막대, E, 주먹, 아래 줄과 겹치는지 본다(세로, 가로 휴대폰, 데스크톱).
// 새 놀이 단추를 넣으면 W에 id를 더하고 자리는 campus-mobile.css 「놀이 단추 자리」에 둔다. node tests/run.js tests/widgettest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const W = ["ach-tray","bubbles-chip","coin-chip","detector-ui","disc-ui","dodge-chip","fish-ui","golf-ui","hide-chip","hoops-btn","hoops-meter","jumprope-ui","golf-ui","race-chip","raceghost-tag","robo-chip","rush-chip","skipstone-btn","snowroll-btn","treasure-chip"];
  const P = ["#stat","#overview>*","#gk-mini-panel","#qn-tracker","#hx-bar","#stick","#b-act","#b-punch"];
  for (const [n, vp] of [["p", { width: 390, height: 844 }], ["l", { width: 844, height: 390 }], ["d", { width: 1280, height: 800 }]]) {
    const page = await browser.newPage(n === "d" ? { viewport: vp } : { viewport: vp, isMobile: true, hasTouch: true });
    await page.goto(base + "index.html?server=off", { waitUntil: "commit" });
    await page.waitForFunction(() => window.__g && window.__g.role && document.getElementById("hx-bar"), null, { timeout: 90000 });
    await page.evaluate(() => { window.__g.role.setRole("fresh"); window.__g.closeCard(); });
    for (let i = 0; i < 4; i++) { await page.waitForTimeout(600); await page.evaluate(() => window.__g.closeCard()); }
    const res = await page.evaluate(([W, P]) => {
      const out = [];
      const rects = []; for (const s of P) for (const e of document.querySelectorAll(s)) { if (!e.offsetParent && getComputedStyle(e).position !== "fixed") continue; const r = e.getBoundingClientRect(); if (r.width && getComputedStyle(e).display !== "none") rects.push([s + (e.id ? "#" + e.id : ""), r]); }
      for (const id of W) { const e = document.getElementById(id); if (!e) continue;
        e.hidden = false; e.style.display = getComputedStyle(e).display === "none" ? "flex" : ""; if (!e.textContent.trim()) e.textContent = "XXXXXX";
        const r = e.getBoundingClientRect();
        const hits = rects.filter(([s, q]) => r.x < q.right - 1 && q.x < r.right - 1 && r.y < q.bottom - 1 && q.y < r.bottom - 1).map(h => h[0]);
        const off = r.x < 0 || r.y < 0 || r.right > innerWidth || r.bottom > innerHeight;
        if (hits.length || off) out.push(`${id} [${Math.round(r.x)},${Math.round(r.y)},${Math.round(r.width)}x${Math.round(r.height)}] ${off ? "OFF " : ""}${hits.join(" ")}`);
      }
      return out;
    }, [W, P]);
    if (res.length) throw Error(n + ": " + res.join(" / "));
    console.log(n, "ok");
    await page.close();
  }
};
