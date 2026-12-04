// node tests/hidetest.js : 두 브라우저가 같은 방에서 한 사람이 보물을 숨기고, 다른 사람이 뜨거움 단계를 받다가 다가가 찾는지 본다.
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
      await page.goto(base); await page.waitForFunction(() => window.__g && window.__g.hide && window.__g.net, null, { timeout: 120000 });
      await page.evaluate(([n, w]) => { document.getElementById("mp-name").value = n; window.__g.net.join({ room: "hidetest", name: n, endpoint: w }); }, [name, ws]);
      await page.waitForFunction(() => window.__g.net.online, null, { timeout: 20000 }); return { page, errors }; };
    const a = await open("가람"), b = await open("나래");
    await until(a.page, () => window.__g.net.peers.size === 1); await until(b.page, () => window.__g.net.peers.size === 1);
    await new Promise(r => setTimeout(r, 1200));
    const at = await a.page.evaluate(() => { const P = window.__g.player.pos; return [P.x, P.z]; });
    await b.page.evaluate(at => { const P = window.__g.player.pos; P.x = at[0] + 40; P.z = at[1]; }, at); await new Promise(r => setTimeout(r, 800)); // b는 40m 떨어져서
    await a.page.evaluate(() => window.__g.hide.start());
    await until(b.page, () => window.__g.hide.on && window.__g.hide.lvl >= 0);
    console.log("lvl near start:", await b.page.evaluate(() => window.__g.hide.lvl), "chip:", await b.page.textContent("#campus-hide"));
    await until(a.page, () => /가장 가까운 사람 나래 \d+m/.test(document.getElementById("campus-hide").textContent));
    console.log("hider chip:", await a.page.textContent("#campus-hide"));
    await b.page.evaluate(at => { const P = window.__g.player.pos; P.x = at[0] + 1; P.z = at[1] + 1; }, at);
    await until(a.page, () => !window.__g.hide.on && document.getElementById("toasts").innerText.includes("찾았어요") && document.getElementById("toasts").innerText.includes("초 만에"));
    await b.page.evaluate(() => { document.getElementById("c-close")?.click(); }); await new Promise(r => setTimeout(r, 800));
    await b.page.screenshot({ path: (process.argv[2] || "/tmp") + "/hide.png" });
    if (a.errors.length || b.errors.length) throw Error(a.errors.concat(b.errors).join("\n"));
    ok = true; console.log("PASS hidetest");
  } catch (e) { console.log("FAIL hidetest", e); }
  await browser.close(); srv.kill(); process.exit(ok ? 0 : 1);
})();
