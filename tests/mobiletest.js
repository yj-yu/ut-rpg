// 휴대폰 화면 배치(campus-mobile.js, .css): 아래 줄이 화면 안에 들어오고, ⋯ 판이 열리고, 가로 화면에서 조작 단추가 판에 가리지 않는지
// node tests/run.js tests/mobiletest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const rect = (page, sel) => page.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); const st = getComputedStyle(e); return st.display === "none" || st.visibility === "hidden" || !r.width ? null : { x: r.x, y: r.y, w: r.width, h: r.height, r: r.right, b: r.bottom }; }, sel);
  const hit = (a, b) => a && b && a.x < b.r - 1 && b.x < a.r - 1 && a.y < b.b - 1 && b.y < a.b - 1;
  async function boot(vp, mobile) {
    const page = await browser.newPage(mobile ? { viewport: vp, isMobile: true, hasTouch: true } : { viewport: vp });
    const errs = []; page.on("pageerror", e => errs.push(e.message));
    await page.goto(base + "index.html?server=off", { waitUntil: "commit" });
    await page.waitForFunction(() => window.__g && window.__g.player && window.__g.role && document.getElementById("hx-bar"), null, { timeout: 90000 });
    await page.evaluate(() => { const K = window.__g; K.role.setRole("fresh"); K.closeCard(); });
    for (let i = 0; i < 4; i++) { await page.waitForTimeout(700); await page.evaluate(() => window.__g.closeCard()); }
    await page.waitForTimeout(800);
    return { page, errs };
  }
  for (const [name, vp] of [["portrait", { width: 390, height: 844 }], ["small", { width: 360, height: 640 }], ["land", { width: 844, height: 390 }]]) {
    const { page, errs } = await boot(vp, true);
    const cls = await page.evaluate(() => document.body.className);
    if (!/mb-touch/.test(cls)) throw Error(name + ": no mb-touch class: " + cls);
    const bar = await page.evaluate(() => [...document.querySelectorAll("#hx-bar>button")].filter(b => getComputedStyle(b).display !== "none").map(b => { const r = b.getBoundingClientRect(); return { id: b.id, x: r.x, r: r.right, b: r.bottom }; }));
    console.log(name, "bar:", bar.map(b => b.id).join(" "));
    if (bar.length > 9) throw Error(name + ": bar has " + bar.length + " buttons");
    for (const b of bar) if (b.x < 0 || b.r > vp.width || b.b > vp.height) throw Error(name + ": bar button off screen " + b.id);
    // 조작 단추가 다른 판과 겹치지 않는지
    const ctl = { stick: await rect(page, "#stick"), act: await rect(page, "#b-act"), punch: await rect(page, "#b-punch") };
    for (const s of ["#gk-mini-panel", "#qn-tracker", "#overview", "#hx-bar", "#shuttle-shift"]) {
      const r = await rect(page, s);
      for (const [k, c] of Object.entries(ctl)) if (hit(c, r)) throw Error(`${name}: ${k} overlaps ${s} ${JSON.stringify([c, r])}`);
    }
    await page.screenshot({ path: `${out}/mobile-${name}.png` });
    // 갈래 줄(campus-dock.js): 설정 갈래를 누르면 판이 뜨고 휴대폰 칸(배터리 등)이 있다
    await page.click("#hx-cat-settings");
    await page.waitForTimeout(300);
    const sheet = await page.evaluate(() => { const s = document.getElementById("dk-panel"); return s && !s.hidden && [...s.querySelectorAll("button")].map(b => b.id); });
    console.log(name, "sheet:", sheet && sheet.join(" "));
    if (!sheet || !sheet.includes("mb-eco") || !sheet.includes("dk-settings")) throw Error(name + ": dock panel did not open");
    const sr = await rect(page, "#dk-panel");
    if (sr.y < 0 || sr.r > vp.width || sr.b > vp.height) throw Error(name + ": dock panel off screen " + JSON.stringify(sr));
    await page.screenshot({ path: `${out}/mobile-${name}-sheet.png` });
    // 판 안 단추를 누르면 판이 닫힌다(소리 켜고 끄기를 두 번)
    await page.click("#dk-panel .dk-grid button:visible >> nth=0");
    await page.waitForTimeout(300);
    if (await page.evaluate(() => !document.getElementById("dk-panel").hidden)) throw Error(name + ": dock panel stayed open");
    await page.click("#hx-cat-settings"); await page.waitForTimeout(200); await page.click("#dk-panel .dk-grid button:visible >> nth=0"); await page.waitForTimeout(200);
    // 떠다니는 막대: 왼쪽 아래 빈 곳을 눌러 위로 끌면 걷는다
    for (let i = 0; i < 3; i++) { await page.evaluate(() => window.__g.closeCard()); await page.waitForTimeout(400); }
    const zone = await rect(page, "#mb-stickzone");
    if (!zone) throw Error(name + ": no stick zone");
    const cdp = await page.context().newCDPSession(page);
    const p0 = await page.evaluate(() => window.__g.player.pos.toArray());
    const sx = zone.x + zone.w * .85, sy = zone.y + zone.h * .6;
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: sx, y: sy }] });
    for (let i = 1; i <= 6; i++) { await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: sx, y: sy - i * 10 }] }); await page.waitForTimeout(60); }
    await page.waitForTimeout(900);
    const moved = await page.evaluate(() => { const s = document.getElementById("stick").getBoundingClientRect(); return { float: document.getElementById("stick").classList.contains("mb-float"), x: s.x + s.width / 2, y: s.y + s.height / 2 }; });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await page.waitForTimeout(300);
    const p1 = await page.evaluate(() => window.__g.player.pos.toArray());
    const walked = Math.hypot(p1[0] - p0[0], p1[2] - p0[2]);
    console.log(name, "float stick:", JSON.stringify(moved), "walked", walked.toFixed(1));
    if (!moved.float || Math.abs(moved.x - sx) > 4 || walked < .5) throw Error(name + ": floating stick did not walk");
    if (await page.evaluate(() => document.getElementById("stick").classList.contains("mb-float"))) throw Error(name + ": stick did not go home");
    // 채팅 창: 탭부터 입력칸까지 화면 안
    if (await page.evaluate(() => !!(window.__g.chat && document.getElementById("hx-chat")))) {
      await page.evaluate(() => window.__g.dock ? window.__g.dock.open("together") : 0); await page.waitForTimeout(200);
      await page.click("#hx-chat"); await page.waitForTimeout(300);
      const ch = await rect(page, "#campus-chat .cc-head"), cf = await rect(page, "#campus-chat .cc-form");
      if (!ch || !cf || ch.y < 0 || cf.b > vp.height || cf.r > vp.width) throw Error(name + ": chat off screen " + JSON.stringify([ch, cf]));
      await page.evaluate(() => window.__g.chat.toggle(false));
    }
    // 처음 사용자 그림 안내: 말풍선이 화면 안에 있고 '알겠어요'로 닫힌다
    await page.evaluate(() => window.__g.mobileUI.coach());
    await page.waitForTimeout(500);
    const tips = await page.evaluate(() => [...document.querySelectorAll("#mb-coach .mb-tip, #mb-coach .mb-look")].map(e => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.right, r.bottom, r.width]; }));
    for (const t of tips) if (t[0] < 0 || t[1] < 0 || t[2] > vp.width + 1 || t[3] > vp.height + 1 || t[4] < 80) throw Error(name + ": coach tip off screen or squashed " + t);
    if (tips.length < 3) throw Error(name + ": coach tips missing");
    await page.screenshot({ path: `${out}/mobile-${name}-coach.png` });
    await page.click("#mb-coach .mb-ok button:not(.ghost)");
    if (await page.evaluate(() => !!document.getElementById("mb-coach"))) throw Error(name + ": coach did not close");
    if (errs.length) throw Error(name + " errors: " + errs.join(" | "));
    await page.close();
  }
  // 큰 지도: 손가락 기기의 + 단추로 확대된다
  {
    const { page, errs } = await boot({ width: 390, height: 844 }, true);
    await page.click("#hx-map"); await page.waitForTimeout(600);
    if (await page.evaluate(() => document.activeElement && document.activeElement.tagName === "INPUT")) throw Error("map search got focus on touch (keyboard would pop up)");
    const px = () => page.evaluate(() => { const c = document.getElementById("gk-map-canvas"); const d = c.getContext("2d").getImageData(c.width / 2 - 40, c.height / 2 - 40, 80, 80).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i]; return s; });
    const a = await px(); await page.click("#kaist-map .mb-mapzoom button"); await page.waitForTimeout(400);
    if (a === await px()) throw Error("map zoom button did nothing");
    if (errs.length) throw Error("map errors: " + errs.join(" | "));
    await page.close();
  }
  // 데스크톱은 그대로
  const { page, errs } = await boot({ width: 1280, height: 800 }, false);
  const d = await page.evaluate(() => ({ cls: document.body.className, more: !!document.getElementById("hx-mbmore"), n: document.querySelectorAll("#hx-bar>button").length }));
  console.log("desktop", JSON.stringify(d));
  if (/mb-touch/.test(d.cls) || d.n < 6) throw Error("desktop layout changed");
  if (errs.length) throw Error("desktop errors: " + errs.join(" | "));
  await page.close();
};
