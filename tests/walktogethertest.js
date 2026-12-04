// node tests/walktogethertest.js : 두 브라우저가 같은 방에서 나란히 왔다 갔다 걸어서 같이 걷기 200m 알림을 받는지 본다.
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
      await page.goto(base); await page.waitForFunction(() => window.__g && window.__g.walkTogether && window.__g.net, null, { timeout: 120000 });
      await page.evaluate(([n, w]) => { document.getElementById("mp-name").value = n; window.__g.net.join({ room: "walktogethertest", name: n, endpoint: w }); }, [name, ws]);
      await page.waitForFunction(() => window.__g.net.online, null, { timeout: 20000 }); return { page, errors }; };
    const a = await open("가람"), b = await open("나래");
    await until(a.page, () => window.__g.net.peers.size === 1); await until(b.page, () => window.__g.net.peers.size === 1);
    await new Promise(r => setTimeout(r, 1200));
    const at = await a.page.evaluate(() => { const P = window.__g.player.pos; return [P.x, P.z]; });
    const walk = (page, dz) => page.evaluate(([at, dz]) => { let i = 0; const P = window.__g.player.pos; P.x = at[0]; P.z = at[1] + dz;
      window.__walk = setInterval(() => { P.x = at[0] + 1.5 * i; P.z = at[1] + dz; i++; }, 250); }, [at, dz]);
    await walk(a.page, 0); await walk(b.page, 3);
    await until(a.page, () => document.getElementById("toasts").innerText.includes("나란히"), null, 30000);
    await until(a.page, () => document.getElementById("toasts").innerText.includes("200m"), null, 90000);
    console.log("pairs", JSON.stringify(await a.page.evaluate(() => window.__g.walkTogether.pairs)));
    if (!(Object.values(await a.page.evaluate(() => window.__g.walkTogether.pairs))[0] >= 200)) throw Error("누적 없음");
    console.log("a:", await a.page.evaluate(() => [...document.querySelectorAll("#toasts *")].map(e => e.textContent).filter(t => t.includes("👣")).slice(-1)[0]));
    if (a.errors.length || b.errors.length) throw Error(a.errors.concat(b.errors).join("\n"));
    ok = true; console.log("PASS walktogethertest");
  } catch (e) { console.log("FAIL walktogethertest", e); }
  await browser.close(); srv.kill(); process.exit(ok ? 0 : 1);
})();
