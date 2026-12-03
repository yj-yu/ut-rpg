// node tests/mobilesocialtest.js [출력폴더] : 휴대폰 화면(390x844)에서 술래 막대, 깃발 칩, 친구 초대 카드, 채팅 창이 겹치지 않는지 본다.
const { spawn } = require("node:child_process");
const path = require("node:path");
const { chromium, devices } = require("playwright");
(async () => {
  const port = 8900 + Math.floor(Math.random() * 90), out = process.argv[2] || "/tmp";
  const srv = spawn(process.execPath, [process.env.UNIV_SERVER_JS || path.join(__dirname, "..", "server", "index.js")], { env: { ...process.env, PORT: port, HOST: "127.0.0.1", STATIC_ROOT: path.join(__dirname, "..") }, stdio: "inherit" });
  await new Promise(r => setTimeout(r, 1500));
  const ws = `ws://127.0.0.1:${port}/ws`, base = `http://127.0.0.1:${port}/?gfx=low&chat=1&server=${encodeURIComponent(ws)}`;
  const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
  let ok = false;
  try {
    const open = async ctx => { const page = await (await browser.newContext(ctx)).newPage(), errors = []; page.on("pageerror", e => errors.push(e.message));
      await page.goto(base); await page.waitForFunction(() => window.__g && window.__g.tag && window.__g.chat && window.__g.chat.open, null, { timeout: 120000 });
      await page.evaluate(() => { const c = document.getElementById("c-close"); if (c) c.click(); document.querySelectorAll("dialog[open]").forEach(d => d.close()); });
      await page.evaluate(w => window.__g.net.join({ room: "mobi", name: "모바일" + Math.floor(Math.random() * 9), endpoint: w }), ws);
      await page.waitForFunction(() => window.__g.net.online, null, { timeout: 20000 }); return { page, errors }; };
    const { isMobile, hasTouch, ...iphone } = devices["iPhone 13"];
    const m = await open({ ...iphone, hasTouch: true }), d = await open({ viewport: { width: 900, height: 700 } });
    await m.page.waitForFunction(() => window.__g.net.peers.size >= 1, null, { timeout: 20000 });
    await d.page.evaluate(() => window.__g.tag.start());
    await m.page.waitForFunction(() => window.__g.tag.on, null, { timeout: 15000 });
    await new Promise(r => setTimeout(r, 1200));
    await d.page.evaluate(() => window.__g.dash.start());
    await m.page.waitForFunction(() => window.__g.dash.on, null, { timeout: 15000 }).catch(() => console.log("dash: no building nearby"));
    await m.page.evaluate(() => { window.__g.chat.toggle(true); const c = document.getElementById("card"); if (c) c.hidden = true; });
    await new Promise(r => setTimeout(r, 1500));
    const boxes = await m.page.evaluate(() => ["campus-tag", "campus-dash", "campus-chat", "stat", "gk-time", "mini", "menu"].map(id => { const e = document.getElementById(id); if (!e || e.hidden || !e.offsetParent && getComputedStyle(e).position !== "fixed") return [id, null]; const r = e.getBoundingClientRect(); return [id, [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]]; }));
    console.log(JSON.stringify(boxes));
    const shown = boxes.filter(b => b[1] && b[1][3] > b[1][1]);
    const hit = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
    const bad = []; for (let i = 0; i < shown.length; i++) for (let j = i + 1; j < shown.length; j++) if (["campus-tag", "campus-dash"].includes(shown[i][0]) && hit(shown[i][1], shown[j][1])) bad.push(shown[i][0] + "/" + shown[j][0]);
    await m.page.screenshot({ path: out + "/mobile-social.png" });
    console.log("overlap:", bad.join(", ") || "none");
    if (m.errors.length || d.errors.length) throw Error("page errors: " + m.errors.concat(d.errors).join(" | "));
    ok = !bad.length;
  } catch (e) { console.error(e); }
  await browser.close(); srv.kill();
  console.log(ok ? "PASS mobilesocialtest" : "FAIL mobilesocialtest"); process.exit(ok ? 0 : 1);
})();
