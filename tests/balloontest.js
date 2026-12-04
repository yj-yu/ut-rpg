// node tests/balloontest.js : 로컬 서버에 두 브라우저가 같은 방으로 들어가 풍선을 띄우고, 둘이 나눠 다 터뜨리면 끝나는지 본다.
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
      await page.goto(base); await page.waitForFunction(() => window.__g && window.__g.balloon && window.__g.net, null, { timeout: 120000 });
      await page.evaluate(([n, w]) => { document.getElementById("mp-name").value = n; window.__g.net.join({ room: "balloontest", name: n, endpoint: w }); }, [name, ws]);
      await page.waitForFunction(() => window.__g.net.online, null, { timeout: 20000 }); return { page, errors }; };
    const a = await open("가람"), b = await open("나래");
    await until(a.page, () => window.__g.net.peers.size === 1); await until(b.page, () => window.__g.net.peers.size === 1);
    await a.page.evaluate(() => window.__g.balloon.start());
    await until(b.page, () => window.__g.balloon.on && !document.getElementById("campus-balloon").hidden);
    const pts = await b.page.evaluate(() => window.__g.balloon.pts);
    console.log("balloons:", pts.length, JSON.stringify(pts.map(q => q.map(Math.round))));
    await b.page.evaluate(q => { document.getElementById("c-close")?.click(); const P = window.__g.player.pos; P.x = q[0] + 9; P.z = q[1] + 9; }, pts[0]); await new Promise(r => setTimeout(r, 1500));
    await b.page.screenshot({ path: (process.argv[2] || "/tmp") + "/balloon-up.png" });
    let cur = pts;
    for (let w = 1; w <= 3; w++) {
      if (w > 1) { await until(a.page, w => window.__g.balloon.wave === w && window.__g.balloon.left > 0, w, 30000); cur = await a.page.evaluate(() => window.__g.balloon.pts); console.log("wave", w, cur.length); }
      for (let i = 0; i < cur.length; i++) {
        const pg = i % 2 ? a.page : b.page, q = cur[i];
        await pg.evaluate(q => { const P = window.__g.player.pos; P.x = q[0] + 1; P.z = q[1]; }, q);
        await until(a.page, n => window.__g.balloon.left <= n || !window.__g.balloon.on, cur.length - i - 1);
      }
    }
    await until(a.page, () => !window.__g.balloon.on);
    await until(b.page, () => document.getElementById("toasts").innerText.includes("3단계까지 다 깼어요"));
    await b.page.evaluate(() => { document.getElementById("c-close")?.click(); }); await new Promise(r => setTimeout(r, 800));
    await b.page.screenshot({ path: (process.argv[2] || "/tmp") + "/balloon.png" });
    if (a.errors.length || b.errors.length) throw Error(a.errors.concat(b.errors).join("\n"));
    ok = true; console.log("PASS balloontest");
  } catch (e) { console.log("FAIL balloontest", e); }
  await browser.close(); srv.kill(); process.exit(ok ? 0 : 1);
})();
