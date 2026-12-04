// node tests/oxtest.js : 두 브라우저가 같은 방에서 한 사람이 다 같이 OX 문제를 내고, 다른 사람이 O 동그라미에 서서 서버 채점을 받는지 본다.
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
      await page.goto(base); await page.waitForFunction(() => window.__g && window.__g.ox && window.__g.net, null, { timeout: 120000 });
      await page.evaluate(([n, w]) => { document.getElementById("mp-name").value = n; window.__g.net.join({ room: "oxtest", name: n, endpoint: w }); }, [name, ws]);
      await page.waitForFunction(() => window.__g.net.online, null, { timeout: 20000 }); return { page, errors }; };
    const a = await open("가람"), b = await open("나래");
    await until(a.page, () => window.__g.net.peers.size === 1); await until(b.page, () => window.__g.net.peers.size === 1);
    await new Promise(r => setTimeout(r, 1200));
    const at = await a.page.evaluate(() => { const P = window.__g.player.pos; return [P.x, P.z]; });
    await until(a.page, () => window.__g.ox.pick());
    await a.page.evaluate(() => window.__g.ox.start());
    await until(b.page, () => window.__g.ox.on);
    await b.page.evaluate(at => { const P = window.__g.player.pos; P.x = at[0] + 80; P.z = at[1]; }, at);
    await until(b.page, () => !document.querySelector("#campus-ox .ox-go").hidden);
    await b.page.evaluate(() => document.querySelector("#campus-ox .ox-go").click());
    const jd = await b.page.evaluate(at => Math.hypot(window.__g.player.pos.x - at[0], window.__g.player.pos.z - at[1]), at);
    console.log("after jump:", Math.round(jd)); if (jd > 10) throw Error("합류가 안 됨");
    await b.page.evaluate(at => { const P = window.__g.player.pos; P.x = at[0] - 7; P.z = at[1] + 1; }, at);
    await new Promise(r => setTimeout(r, 1500));
    console.log("side:", await b.page.evaluate(() => window.__g.ox.side), "box:", await b.page.textContent("#campus-ox"));
    await b.page.evaluate(() => { document.getElementById("c-close")?.click(); document.getElementById("card")?.setAttribute("hidden", ""); });
    await b.page.screenshot({ path: (process.argv[2] || "/tmp") + "/ox.png" });
    await until(b.page, () => !window.__g.ox.on, null, 25000);
    const t = await b.page.evaluate(() => document.getElementById("toasts").innerText);
    console.log("result:", t.split("\n").filter(x => x.includes("정답")).join(" | "));
    const isO = t.includes("정답은 O"), got = /맞힌 사람: [^\n]*나래/.test(t);
    if (!/정답은 [OX]/.test(t) || isO !== got) throw Error("채점이 맞지 않음");
    await b.page.evaluate(() => { document.getElementById("c-close")?.click(); }); await new Promise(r => setTimeout(r, 800));
    await b.page.screenshot({ path: (process.argv[2] || "/tmp") + "/ox-done.png" });
    if (a.errors.length || b.errors.length) throw Error(a.errors.concat(b.errors).join("\n"));
    ok = true; console.log("PASS oxtest");
  } catch (e) { console.log("FAIL oxtest", e); }
  await browser.close(); srv.kill(); process.exit(ok ? 0 : 1);
})();
