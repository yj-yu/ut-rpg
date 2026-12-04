// 갈래 줄(campus-dock.js): 줄에는 큰 갈래만, 갈래를 누르면 그 기능 판이 화면 안에 뜨고, 기능 단추는 판으로 옮겨졌는지
module.exports = async ({ browser, base, out }) => {
  for (const [name, opts] of [["desktop", { viewport: { width: 1280, height: 800 } }], ["phone", { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }]]) {
    const page = await browser.newPage(opts), errs = [];
    page.on("pageerror", e => errs.push(e.message));
    await page.goto(base + "index.html?server=off&gfx=low", { waitUntil: "commit" });
    await page.waitForFunction(() => window.__g && window.__g.dock && document.getElementById("hx-cat-play"), null, { timeout: 90000 });
    await page.waitForTimeout(2500);
    await page.waitForFunction(() => window.__g.role, null, { timeout: 30000 }); await page.evaluate(() => window.__g.role.setRole("fresh"));
    await page.evaluate(() => { for (const b of document.querySelectorAll("button")) if (/나중에|Later/.test(b.textContent)) b.click(); document.querySelectorAll("dialog[open]").forEach(d => d.close()); });
    await page.waitForTimeout(1200); await page.evaluate(() => window.__g.closeCard());
    await page.waitForFunction(() => getComputedStyle(document.getElementById("hx-cat-play")).visibility === "visible", null, { timeout: 20000 });
    const bar = await page.evaluate(() => [...document.querySelectorAll("#hx-bar>button")].filter(b => getComputedStyle(b).display !== "none").map(b => b.id));
    console.log(name, "bar:", bar.join(" "));
    if (bar.length > 9) throw Error(name + ": too many bar buttons " + bar.length);
    for (const id of ["hx-menu", "hx-map", "hx-quest", "hx-cat-play", "hx-cat-together", "hx-cat-me", "hx-cat-settings"]) if (!bar.includes(id)) throw Error(name + ": missing " + id);
    for (const cat of ["play", "together", "me", "settings"]) {
      await page.click("#hx-cat-" + cat, { timeout: 5000 }); await page.waitForTimeout(250);
      const r = await page.evaluate(() => { const p = document.getElementById("dk-panel"), b = p.getBoundingClientRect(); return { open: !p.hidden, n: [...p.querySelectorAll("button")].filter(x => x.offsetWidth).length, x: b.x, y: b.y, r: b.right, b: b.bottom }; });
      console.log(name, cat, JSON.stringify(r));
      if (!r.open || r.n < 2 || r.x < 0 || r.y < 0 || r.r > innerW(opts) || r.b > opts.viewport.height) throw Error(name + ": panel " + cat + " bad " + JSON.stringify(r));
      await page.screenshot({ path: `${out}/dock-${name}-${cat}.png` });
    }
    await page.keyboard.press("Escape"); await page.waitForTimeout(200);
    if (await page.evaluate(() => !document.getElementById("dk-panel").hidden)) throw Error(name + ": Esc did not close");
    if (errs.length) throw Error(name + " errors: " + errs.join(" | "));
    await page.close();
  }
  function innerW(o) { return o.viewport.width; }
};
