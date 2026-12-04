// node tests/tagtest.js : 로컬 서버에 두 브라우저가 같은 방으로 들어가 술래잡기를 시작하고, 술래가 가까이 가서 잡는지 본다.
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
      await page.goto(base); await page.waitForFunction(() => window.__g && window.__g.tag && window.__g.net, null, { timeout: 120000 });
      await page.evaluate(([n, w]) => { document.getElementById("mp-name").value = n; window.__g.net.join({ room: "tagtest", name: n, endpoint: w }); }, [name, ws]);
      await page.waitForFunction(() => window.__g.net.online, null, { timeout: 20000 }); return { page, errors }; };
    const a = await open("가람"), b = await open("나래");
    await until(a.page, () => window.__g.net.peers.size === 1); await until(b.page, () => window.__g.net.peers.size === 1);
    // 처음에는 b를 멀리 두고 시작
    await b.page.evaluate(() => { window.__g.player.pos.x += 30; });
    await new Promise(r => setTimeout(r, 1500));
    await a.page.evaluate(() => window.__g.tag.start());
    await until(b.page, () => window.__g.tag.on && window.__g.tag.it !== window.__g.net.id && !document.getElementById("campus-tag").hidden);
    const aid = await a.page.evaluate(() => window.__g.net.id), bid = await b.page.evaluate(() => window.__g.net.id);
    await until(a.page, id => window.__g.tag.it === id, aid);
    // b가 a 옆으로 오면 a가 저절로 잡는다
    await b.page.evaluate(() => { window.__g.player.pos.x -= 30; });
    await a.page.bringToFront();
    await until(a.page, id => window.__g.tag.it === id, bid, 30000);
    await until(a.page, () => document.getElementById("campus-tag").classList.contains("near") && /\d+m/.test(document.getElementById("campus-tag").textContent));
    const hold = await a.page.evaluate(() => window.__g.tag.hold); console.log("hold", JSON.stringify(hold));
    if (!(hold[aid] > 500)) throw Error("술래 시간 안 셈");
    await a.page.screenshot({ path: (process.argv[2] || "/tmp") + "/tag-near.png" });
    await b.page.bringToFront();
    await until(b.page, () => document.getElementById("campus-tag").classList.contains("it"));
    await b.page.evaluate(() => { document.getElementById("c-close")?.click(); }); await new Promise(r => setTimeout(r, 800));
    await b.page.screenshot({ path: (process.argv[2] || "/tmp") + "/tag.png" });
    if (a.errors.length || b.errors.length) throw Error(a.errors.concat(b.errors).join("\n"));
    ok = true; console.log("PASS tagtest");
  } catch (e) { console.log("FAIL tagtest", e); }
  await browser.close(); srv.kill(); process.exit(ok ? 0 : 1);
})();
