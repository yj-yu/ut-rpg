// node tests/catchballtest.js : 두 브라우저가 같은 방에서 ⚾로 공을 주고받으며 잡은 횟수가 이어지고, 놓치면 끝나는지 본다.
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
      await page.goto(base); await page.waitForFunction(() => window.__g && window.__g.catchball && window.__g.net, null, { timeout: 120000 });
      await page.evaluate(([n, w]) => { document.getElementById("mp-name").value = n; window.__g.net.join({ room: "catchballtest", name: n, endpoint: w }); }, [name, ws]);
      await page.waitForFunction(() => window.__g.net.online, null, { timeout: 20000 }); return { page, errors }; };
    const a = await open("가람"), b = await open("나래");
    await until(a.page, () => window.__g.net.peers.size === 1); await until(b.page, () => window.__g.net.peers.size === 1);
    await new Promise(r => setTimeout(r, 1200));
    const at = await a.page.evaluate(() => { const P = window.__g.player.pos; return [P.x, P.z]; });
    await b.page.evaluate(at => { const P = window.__g.player.pos; P.x = at[0] + 8; P.z = at[1]; }, at);
    await new Promise(r => setTimeout(r, 1500));
    const idOf = page => page.evaluate(() => window.__g.net.id);
    const ia = await idOf(a.page), ib = await idOf(b.page);
    await a.page.evaluate(() => { document.getElementById("c-close")?.click(); document.getElementById("card")?.setAttribute("hidden", ""); window.__g.social.open(); });
    await a.page.evaluate(() => document.querySelector("#campus-social .cs-ball").click());
    await until(b.page, () => window.__g.catchball.incoming);
    await new Promise(r => setTimeout(r, 1100));
    await b.page.evaluate(() => document.getElementById("campus-ball").click());
    await until(a.page, () => window.__g.catchball.combo === 1);
    await b.page.screenshot({ path: (process.argv[2] || "/tmp") + "/catchball.png" });
    await b.page.evaluate(ia => window.__g.catchball.throwTo(ia), ia);
    await until(a.page, () => window.__g.catchball.incoming); await new Promise(r => setTimeout(r, 1100));
    await a.page.keyboard.press("KeyC");
    await until(b.page, () => window.__g.catchball.combo === 2); await until(a.page, () => window.__g.catchball.combo === 2);
    await a.page.evaluate(ib => window.__g.catchball.throwTo(ib), ib); // b는 안 잡는다
    await until(a.page, () => document.getElementById("toasts").innerText.includes("다 같이 2번"), null, 10000).catch(async e => { console.log("a toasts:", await a.page.evaluate(() => document.getElementById("toasts").innerText.replace(/\n/g, " / ")), await a.page.evaluate(() => JSON.stringify([window.__g.catchball.holder, window.__g.net.id]))); throw e; });
    console.log("ok: combo 2 then drop", (await a.page.evaluate(() => document.getElementById("toasts").innerText)).split("\n").filter(x => x.includes("점")).slice(-1)[0]);
    if (a.errors.length || b.errors.length) throw Error(a.errors.concat(b.errors).join("\n"));
    ok = true; console.log("PASS catchballtest");
  } catch (e) { console.log("FAIL catchballtest", e); }
  await browser.close(); srv.kill(); process.exit(ok ? 0 : 1);
})();
