// node tests/polltest.js : 두 브라우저가 같은 방에서 어디로 갈까 투표를 열고, 둘 다 같은 곳을 골라 그곳에 📍가 찍히고, 가면 도착 알림이 뜨는지 본다.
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
      await page.goto(base); await page.waitForFunction(() => window.__g && window.__g.poll && window.__g.net, null, { timeout: 120000 });
      await page.evaluate(([n, w]) => { document.getElementById("mp-name").value = n; window.__g.net.join({ room: "polltest", name: n, endpoint: w }); }, [name, ws]);
      await page.waitForFunction(() => window.__g.net.online, null, { timeout: 20000 }); return { page, errors }; };
    const a = await open("가람"), b = await open("나래");
    await until(a.page, () => window.__g.net.peers.size === 1); await until(b.page, () => window.__g.net.peers.size === 1);
    await new Promise(r => setTimeout(r, 1200));
    await until(a.page, () => window.__g.poll.pick().length >= 2);
    await a.page.evaluate(() => window.__g.poll.start());
    await until(b.page, () => window.__g.poll.on);
    await b.page.evaluate(() => { document.getElementById("c-close")?.click(); document.getElementById("card")?.setAttribute("hidden", ""); document.querySelectorAll("#campus-poll button")[1].click(); });
    await a.page.evaluate(() => window.__g.poll.vote(1));
    await until(a.page, () => window.__g.poll.counts[1] === 2);
    await b.page.screenshot({ path: (process.argv[2] || "/tmp") + "/poll.png" });
    console.log("box:", await b.page.textContent("#campus-poll"));
    await until(b.page, () => !!window.__g.poll.goal, null, 30000);
    const g = await b.page.evaluate(() => window.__g.poll.goal);
    const t = await b.page.evaluate(() => document.getElementById("toasts").innerText);
    console.log("goal:", g.name, Math.round(g.x), Math.round(g.z), "|", t.split("\n").filter(x => x.includes("모여요")).join(" | "));
    await b.page.evaluate(g => { const P = window.__g.player.pos; P.x = g.x + 2; P.z = g.z; }, g);
    await until(b.page, () => document.getElementById("toasts").innerText.includes("도착"));
    await a.page.evaluate(g => { const P = window.__g.player.pos; P.x = g.x - 3; P.z = g.z + 1; }, g);
    await until(b.page, () => document.getElementById("toasts").innerText.includes("다 모였어요"), null, 30000);
    if (a.errors.length || b.errors.length) throw Error(a.errors.concat(b.errors).join("\n"));
    ok = true; console.log("PASS polltest");
  } catch (e) { console.log("FAIL polltest", e); }
  await browser.close(); srv.kill(); process.exit(ok ? 0 : 1);
})();
