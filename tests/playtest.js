// node tests/playtest.js [출력폴더] : 시작 고르기(👥 함께하기 / 🚶 혼자 하기)와 멀티 창 단추(광장, 친구끼리 방)를 로컬 서버로 확인한다.
const { spawn } = require("node:child_process");
const path = require("node:path");
const { chromium } = require("playwright");
(async () => {
  const out = process.argv[2] || "/tmp/playtest", port = 8900 + Math.floor(Math.random() * 90);
  require("node:fs").mkdirSync(out, { recursive: true });
  const srv = spawn(process.execPath, [path.join(__dirname, "..", "server", "index.js")], { env: { ...process.env, PORT: port, HOST: "127.0.0.1" }, stdio: "inherit" });
  await new Promise(r => setTimeout(r, 1500));
  const ws = `ws://127.0.0.1:${port}/ws`, base = `http://127.0.0.1:${port}/?gfx=low&play=ask&server=${encodeURIComponent(ws)}`;
  const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
  let ok = false;
  const until = async (page, fn, arg, ms = 20000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await page.evaluate(fn, arg)) return; await new Promise(r => setTimeout(r, 300)); } throw Error("timeout: " + fn); };
  try {
    // 휴대폰: 고르기 화면 모양
    const phone = await (await browser.newContext({ viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true })).newPage();
    await phone.goto(base); await until(phone, () => (() => { const c = document.getElementById("c-close"); if (c && c.offsetParent) c.click(); document.querySelectorAll("dialog[open]").forEach(d => d.close()); return !!document.getElementById("campus-play"); })(), null, 120000);
    await phone.screenshot({ path: out + "/play-phone.png" }); await phone.context().close();
    // 데스크톱: 함께하기 → 광장 방
    const page = await (await browser.newContext({ viewport: { width: 1100, height: 760 } })).newPage(), errors = [];
    page.on("pageerror", e => errors.push(e.message));
    await page.goto(base); await until(page, () => (() => { const c = document.getElementById("c-close"); if (c && c.offsetParent) c.click(); document.querySelectorAll("dialog[open]").forEach(d => d.close()); return !!document.getElementById("campus-play"); })(), null, 120000);
    await new Promise(r => setTimeout(r, 800));
    await page.screenshot({ path: out + "/play-desktop.png" });
    await page.fill("#campus-play input", "다온");
    await page.click('#campus-play [data-mode="multi"]');
    await until(page, () => window.__g.net.online && window.__g.net.status().room === "plaza");
    if (await page.evaluate(() => !!document.getElementById("campus-play"))) throw Error("chooser still open");
    const label = await page.evaluate(() => (document.getElementById("hx-online") || document.getElementById("b-multi")).textContent);
    if (!/광장|Plaza/.test(label)) throw Error("button label " + label);
    // 멀티 창: 나가고 친구끼리 방 만들기
    await page.evaluate(() => window.__g.net.leave());
    await until(page, () => !window.__g.net.online);
    await page.evaluate(() => document.getElementById("b-multi").click()); await new Promise(r => setTimeout(r, 300));
    await page.screenshot({ path: out + "/mp-dialog.png" });
    await page.click("#multiplayer .mp-quick button:nth-child(2)");
    await until(page, () => window.__g.net.online && /^f-[a-z2-9]{5}$/.test(window.__g.net.status().room));
    console.log("label:", label, "room:", await page.evaluate(() => window.__g.net.status().room), "name:", await page.evaluate(() => window.__g.net.status().name));
    if (errors.length) throw Error(errors.join("\n"));
    ok = true; console.log("PASS playtest");
  } catch (e) { console.log("FAIL playtest", e); }
  await browser.close(); srv.kill(); process.exit(ok ? 0 : 1);
})();
