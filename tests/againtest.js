// node tests/againtest.js : 두 브라우저가 같은 방에서 끝말잇기가 끝나면 한 판 더 카드가 뜨고, 다른 사람이 눌러 다음 판이 이어지는지 본다.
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
      await page.goto(base); await page.waitForFunction(() => window.__g && window.__g.again && window.__g.wordchain && window.__g.net, null, { timeout: 120000 });
      await page.evaluate(([n, w]) => { document.getElementById("mp-name").value = n; window.__g.net.join({ room: "againtest", name: n, endpoint: w }); }, [name, ws]);
      await page.waitForFunction(() => window.__g.net.online, null, { timeout: 20000 }); return { page, errors }; };
    const a = await open("가람"), b = await open("나래");
    await until(a.page, () => window.__g.net.peers.size === 1); await until(b.page, () => window.__g.net.peers.size === 1);
    await new Promise(r => setTimeout(r, 1200));
    await a.page.evaluate(() => window.__g.wordchain.start());
    await until(b.page, () => window.__g.wordchain.on);
    await until(b.page, () => window.__g.again.open, null, 40000);
    await until(a.page, () => window.__g.again.open, null, 5000);
    await b.page.evaluate(() => { const c = document.getElementById("card"); if (c) c.style.display = "none"; });
    await b.page.screenshot({ path: (process.argv[2] || "/tmp") + "/again.png" });
    await b.page.evaluate(() => document.querySelector("#campus-again button").click());
    await until(a.page, () => window.__g.wordchain.on, null, 10000);
    await until(a.page, () => window.__g.again.streak === 1 && !window.__g.again.open, null, 5000);
    console.log("again ok, streak", await a.page.evaluate(() => window.__g.again.streak));
    if (a.errors.length || b.errors.length) throw Error(a.errors.concat(b.errors).join("\n"));
    ok = true; console.log("PASS againtest");
  } catch (e) { console.log("FAIL againtest", e); }
  await browser.close(); srv.kill(); process.exit(ok ? 0 : 1);
})();
