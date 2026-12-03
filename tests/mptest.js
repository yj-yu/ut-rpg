// node tests/mptest.js : 로컬 방 서버(server/index.js)를 띄우고 두 브라우저가 같은 방에서 서로 보이는지, 다른 학교 방과 섞이지 않는지
const { spawn } = require("node:child_process");
const path = require("node:path");
const { chromium } = require("playwright");
(async () => {
  const port = 8800 + Math.floor(Math.random() * 100);
  const srv = spawn(process.execPath, [path.join(__dirname, "..", "server", "index.js")], { env: { ...process.env, PORT: port, HOST: "127.0.0.1" }, stdio: "inherit" });
  await new Promise(r => setTimeout(r, 1500));
  const base = `http://127.0.0.1:${port}/`, ws = process.env.WS || `ws://127.0.0.1:${port}/ws`;
  const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
  let ok = false;
  try {
    const open = async name => {
      const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
      const errors = []; page.on("pageerror", e => errors.push(e.message));
      await page.goto(base + "?gfx=low");
      await page.waitForFunction(() => window.__g && window.__g.net, null, { timeout: 120000 });
      await page.evaluate(([n, w]) => window.__g.net.join({ room: "test", name: n, endpoint: w }), [name, ws]);
      return { page, errors };
    };
    const a = await open("가나"), b = await open("다라");
    await a.page.waitForFunction(() => window.__g.net.peers.size === 1, null, { timeout: 30000 });
    await b.page.waitForFunction(() => window.__g.net.peers.size === 1, null, { timeout: 30000 });
    await a.page.evaluate(() => { const P = window.__g.player; P.pos.x += 0.8; });
    await b.page.waitForTimeout(1500);
    const seen = await b.page.evaluate(() => { const p = [...window.__g.net.peers.values()][0]; return { name: p.name, x: p.pose && p.pose.x, host: window.__g.net.isHost }; });
    const ax = await a.page.evaluate(() => window.__g.player.pos.x);
    console.log("peer", JSON.stringify(seen), "a.x", ax.toFixed(1), "status", JSON.stringify(await a.page.evaluate(() => window.__g.net.status())));
    // 다른 학교 id로 같은 방 이름에 들어가면 서로 안 보여야 한다
    const c = await browser.newPage(); await c.goto(base + "?gfx=low");
    await c.waitForFunction(() => window.__g && window.__g.net, null, { timeout: 120000 });
    await c.evaluate(w => { window.SCHOOL.id = "other"; window.__g.net.join({ room: "test", name: "x", endpoint: w }); }, ws);
    await c.waitForFunction(() => window.__g.net.online, null, { timeout: 30000 });
    const cross = await c.evaluate(() => window.__g.net.peers.size);
    console.log("other-school peers", cross);
    if (seen.name !== "가나" || cross !== 0 || Math.abs(seen.x - ax) > 0.3) throw Error("sync mismatch");
    if (a.errors.length || b.errors.length) throw Error(a.errors.concat(b.errors).join("\n"));
    ok = true; console.log("PASS mptest");
  } catch (e) { console.log("FAIL mptest", e); }
  await browser.close(); srv.kill(); process.exit(ok ? 0 : 1);
})();
