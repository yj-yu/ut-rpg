// node tests/notestest.js : 로컬 서버(server/index.js)에 두 브라우저가 들어가 캠퍼스 쪽지를 붙이고, 읽고, ❤️, 떼기를 확인한다.
const { spawn } = require("node:child_process");
const path = require("node:path");
const { chromium } = require("playwright");
(async () => {
  const port = 8900 + Math.floor(Math.random() * 90);
  const srv = spawn(process.execPath, [process.env.UNIV_SERVER_JS || path.join(__dirname, "..", "server", "index.js")], { env: { ...process.env, PORT: port, HOST: "127.0.0.1", STATIC_ROOT: path.join(__dirname, "..") }, stdio: "inherit" });
  await new Promise(r => setTimeout(r, 1500));
  const ws = `ws://127.0.0.1:${port}/ws`, base = `http://127.0.0.1:${port}/?gfx=low&chat=1&server=${encodeURIComponent(ws)}`;
  const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
  let ok = false;
  const until = async (page, fn, arg, ms = 20000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await page.evaluate(fn, arg)) return; await new Promise(r => setTimeout(r, 300)); } throw Error("timeout: " + fn); };
  try {
    const open = async () => { const page = await (await browser.newContext({ viewport: { width: 900, height: 700 } })).newPage(), errors = []; page.on("pageerror", e => errors.push(e.message));
      await page.goto(base); await page.waitForFunction(() => window.__g && window.__g.notes && window.__g.chat && window.__g.chat.open, null, { timeout: 120000 }); return { page, errors }; };
    const a = await open(), b = await open();
    await a.page.evaluate(() => window.__g.notes.write("분수대 옆 벤치 그늘 최고"));
    await until(a.page, () => window.__g.notes.list.some(n => n.mine));
    await b.page.bringToFront();
    await until(b.page, () => window.__g.notes.list.some(n => n.text === "분수대 옆 벤치 그늘 최고" && !n.mine));
    await until(b.page, () => window.__g.notes.drawn >= 1 && !!window.__g.notes.near && !document.getElementById("campus-note").hidden); // 같은 시작 자리라 바로 옆
    await b.page.evaluate(() => window.__g.notes.like());
    await until(a.page, () => window.__g.notes.list[0].likes === 1);
    await until(a.page, () => document.getElementById("toasts").innerText.includes("마음"));
    await b.page.evaluate(() => { const c = document.getElementById("c-close"); if (c) c.click(); const d = document.getElementById("card"); if (d) d.style.display = "none"; });
    await new Promise(r => setTimeout(r, 300)); await b.page.evaluate(() => { document.querySelectorAll("dialog[open]").forEach(d => d.close()); document.getElementById("world-letter")?.remove(); }); await b.page.click("#campus-note .cn-acts button:nth-child(2)"); // 💬 답글(진짜 클릭으로 눌리는지)
    await b.page.fill("#campus-note .cn-reform input", "여기 진짜 시원해요"); await b.page.press("#campus-note .cn-reform input", "Enter");
    await until(a.page, () => (window.__g.notes.list[0].re || []).length === 1);
    await until(a.page, () => document.getElementById("toasts").innerText.includes("답글"));
    await b.page.evaluate(() => { const c = document.getElementById("c-close"); if (c) c.click(); window.__g.player.pos.x += 2.2; }); await new Promise(r => setTimeout(r, 1200));
    await b.page.screenshot({ path: (process.argv[2] || "/tmp") + "/notes.png" });
    await a.page.bringToFront();
    await until(a.page, () => !!window.__g.notes.near);
    await a.page.evaluate(() => window.__g.notes.remove());
    await until(b.page, () => window.__g.notes.list.length === 0);
    if (a.errors.length || b.errors.length) throw Error(a.errors.concat(b.errors).join("\n"));
    ok = true; console.log("PASS notestest");
  } catch (e) { console.log("FAIL notestest", e); }
  await browser.close(); srv.kill(); process.exit(ok ? 0 : 1);
})();
