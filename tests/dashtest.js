// node tests/dashtest.js : 로컬 서버에 두 브라우저가 같은 방으로 들어가 깃발 경주를 부르고, 깃발에 먼저 닿은 사람이 1등을 받는지 본다.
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
      await page.goto(base); await page.waitForFunction(() => window.__g && window.__g.dash && window.__g.net, null, { timeout: 120000 });
      await page.evaluate(([n, w]) => { document.getElementById("mp-name").value = n; window.__g.net.join({ room: "dashtest", name: n, endpoint: w }); }, [name, ws]);
      await page.waitForFunction(() => window.__g.net.online, null, { timeout: 20000 }); return { page, errors }; };
    const a = await open("가람"), b = await open("나래");
    await until(a.page, () => window.__g.net.peers.size === 1); await until(b.page, () => window.__g.net.peers.size === 1);
    await a.page.evaluate(() => window.__g.dash.start());
    await until(b.page, () => window.__g.dash.on && !document.getElementById("campus-dash").hidden);
    const t = await b.page.evaluate(() => window.__g.dash.target);
    console.log("flag:", JSON.stringify(t));
    await b.page.evaluate(t => { const P = window.__g.player.pos; P.x = t.x + 2; P.z = t.z; }, t); // b가 깃발 옆으로
    if (!/^[⬆↗➡↘⬇↙⬅↖]/.test(await b.page.evaluate(() => document.getElementById("campus-dash").textContent))) throw Error("화살표 없음");
    await until(b.page, () => window.__g.dash.rank === 1);
    const tm = await b.page.evaluate(t => [window.__g.dash.times[0], window.__g.dash.best[t.label]], t); console.log("time/best", tm);
    if (!(tm[0] > 0 && tm[1] > 0)) throw Error("기록 없음");
    await until(a.page, () => document.getElementById("toasts").innerText.includes("1등"));
    await b.page.evaluate(() => { document.getElementById("c-close")?.click(); }); await new Promise(r => setTimeout(r, 800));
    await b.page.screenshot({ path: (process.argv[2] || "/tmp") + "/dash.png" });
    if (a.errors.length || b.errors.length) throw Error(a.errors.concat(b.errors).join("\n"));
    ok = true; console.log("PASS dashtest");
  } catch (e) { console.log("FAIL dashtest", e); }
  await browser.close(); srv.kill(); process.exit(ok ? 0 : 1);
})();
