// node tests/socialtest.js : 로컬 서버(server/index.js)에 두 브라우저가 같은 방으로 들어가
// 감정표현, 여기로 모여, 채팅 말풍선, 찾아가기, /presence(접속자와 이번 주 방문)를 확인한다.
const { spawn } = require("node:child_process");
const path = require("node:path");
const { chromium } = require("playwright");
(async () => {
  const port = 8900 + Math.floor(Math.random() * 90);
  const srv = spawn(process.execPath, [path.join(__dirname, "..", "server", "index.js")], { env: { ...process.env, PORT: port, HOST: "127.0.0.1" }, stdio: "inherit" });
  await new Promise(r => setTimeout(r, 1500));
  const ws = `ws://127.0.0.1:${port}/ws`, base = `http://127.0.0.1:${port}/?gfx=low&chat=1&server=${encodeURIComponent(ws)}`;
  const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
  let ok = false;
  try {
    const open = async name => { const page = await browser.newPage({ viewport: { width: 900, height: 700 } }), errors = []; page.on("pageerror", e => errors.push(e.message));
      await page.goto(base); await page.waitForFunction(() => window.__g && window.__g.social && window.__g.net, null, { timeout: 120000 });
      await page.evaluate(([n, w]) => { document.getElementById("mp-name").value = n; window.__g.net.join({ room: "socialtest", name: n, endpoint: w }); }, [name, ws]);
      await page.waitForFunction(() => window.__g.net.online, null, { timeout: 20000 }); return { page, errors }; };
    const a = await open("가람"), b = await open("나래");
    await a.page.waitForFunction(() => window.__g.net.peers.size === 1, null, { timeout: 20000 });
    await b.page.waitForFunction(() => window.__g.net.peers.size === 1, null, { timeout: 20000 });
    await a.page.evaluate(() => window.__g.social.emote(0));
    await b.page.waitForFunction(() => window.__g.social.made >= 1, null, { timeout: 8000, polling: 200 });
    await a.page.evaluate(() => window.__g.social.ping());
    await b.page.waitForFunction(() => window.__g.social.pings >= 1, null, { timeout: 8000, polling: 200 });
    await a.page.evaluate(() => window.__g.chat.say("여기 분수대 앞!"));
    await b.page.waitForFunction(() => window.__g.social.made >= 2, null, { timeout: 8000, polling: 200 });
    await b.page.evaluate(() => { const [id] = window.__g.net.peers.keys(); window.__g.social.follow(id); window.__g.social.open(); });
    await b.page.evaluate(() => { document.querySelectorAll("dialog[open]").forEach(d => d.close()); window.__g.closeCard?.(); document.getElementById("card").hidden = true; window.__g.social.emote(4); window.__g.social.open(); });
    await b.page.waitForTimeout(600);
    const hint = await b.page.evaluate(() => document.getElementById("campus-follow").innerText);
    await b.page.screenshot({ path: "/tmp/social.png" });
    const pres = await (await fetch(`http://127.0.0.1:${port}/presence`)).json();
    console.log("hint:", JSON.stringify(hint), "presence:", JSON.stringify(pres));
    if (!/가람/.test(hint)) throw Error("follow hint missing");
    if (pres.n < 2 || !pres.week || pres.week.total < 1) throw Error("presence mismatch");
    if (a.errors.length || b.errors.length) throw Error(a.errors.concat(b.errors).join("\n"));
    ok = true; console.log("PASS socialtest");
  } catch (e) { console.log("FAIL socialtest", e); }
  await browser.close(); srv.kill(); process.exit(ok ? 0 : 1);
})();
