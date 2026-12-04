// node tests/chorustest.js : 세 브라우저가 같은 방 같은 자리에서 5초 안에 같은 감정표현을 하면 합동 알림이 뜨는지 본다.
const { spawn } = require("node:child_process");
const path = require("node:path");
const { chromium } = require("playwright");
(async () => {
  const port = 8900 + Math.floor(Math.random() * 90);
  const srv = spawn(process.execPath, [process.env.UNIV_SERVER_JS || path.join(__dirname, "..", "server", "index.js")], { env: { ...process.env, PORT: port, HOST: "127.0.0.1", STATIC_ROOT: path.join(__dirname, "..") }, stdio: "inherit" });
  await new Promise(r => setTimeout(r, 1500));
  const ws = `ws://127.0.0.1:${port}/ws`, base = `http://127.0.0.1:${port}/?gfx=low&server=${encodeURIComponent(ws)}`;
  const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
  let ok = false;
  const until = async (page, fn, arg, ms = 20000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await page.evaluate(fn, arg)) return; await new Promise(r => setTimeout(r, 300)); } throw Error("timeout: " + fn); };
  try {
    const open = async name => { const page = await (await browser.newContext({ viewport: { width: 900, height: 700 } })).newPage(), errors = []; page.on("pageerror", e => errors.push(e.message));
      await page.goto(base); await page.waitForFunction(() => window.__g && window.__g.chorus && window.__g.net, null, { timeout: 120000 });
      await page.evaluate(([n, w]) => { document.getElementById("mp-name").value = n; window.__g.net.join({ room: "chorustest", name: n, endpoint: w }); }, [name, ws]);
      await page.waitForFunction(() => window.__g.net.online, null, { timeout: 20000 }); return { page, errors }; };
    const a = await open("가람"), b = await open("나래"), c = await open("다온");
    await until(a.page, () => window.__g.net.peers.size === 2); await until(c.page, () => window.__g.net.peers.size === 2);
    await new Promise(r => setTimeout(r, 1500));
    for (const p of [b.page, c.page, a.page]) { await p.evaluate(() => window.__g.social.emote(4)); await new Promise(r => setTimeout(r, 400)); }
    await until(a.page, () => document.getElementById("toasts").innerText.includes("합동"));
    const nx = await a.page.evaluate(() => window.__g.chorus.chain && window.__g.chorus.chain.next); console.log("next", nx);
    if (!Number.isInteger(nx)) throw Error("다음 감정표현 없음");
    for (const p of [b.page, c.page, a.page]) { await p.evaluate(e => window.__g.social.emote(e), nx); await new Promise(r => setTimeout(r, 400)); }
    await until(a.page, () => window.__g.chorus.chain && window.__g.chorus.chain.n === 2);
    await until(c.page, () => document.getElementById("toasts").innerText.includes("2연속"));
    console.log("made:", await a.page.evaluate(() => window.__g.chorus.made), await c.page.evaluate(() => window.__g.chorus.made));
    await b.page.evaluate(() => { document.getElementById("c-close")?.click(); }); await new Promise(r => setTimeout(r, 800));
    await b.page.screenshot({ path: (process.argv[2] || "/tmp") + "/chorus.png" });
    if (a.errors.length || b.errors.length || c.errors.length) throw Error(a.errors.concat(b.errors, c.errors).join("\n"));
    ok = true; console.log("PASS chorustest");
  } catch (e) { console.log("FAIL chorustest", e); }
  await browser.close(); srv.kill(); process.exit(ok ? 0 : 1);
})();
