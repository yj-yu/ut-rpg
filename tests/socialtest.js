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
  // 페이지 안 waitForFunction은 뒤에 있는 창에서 멈출 수 있어 바깥에서 자주 물어본다
  const until = async (page, fn, arg, ms = 20000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await page.evaluate(fn, arg)) return; await new Promise(r => setTimeout(r, 300)); } throw Error("timeout: " + fn); };
  try {
    const open = async name => { const page = await (await browser.newContext({ viewport: { width: 900, height: 700 } })).newPage(), errors = []; page.on("pageerror", e => errors.push(e.message));
      await page.goto(base); await page.waitForFunction(() => window.__g && window.__g.social && window.__g.net, null, { timeout: 120000 });
      await page.evaluate(([n, w]) => { document.getElementById("mp-name").value = n; window.__g.net.join({ room: "socialtest", name: n, endpoint: w }); }, [name, ws]);
      await page.waitForFunction(() => window.__g.net.online, null, { timeout: 20000 }); return { page, errors }; };
    const a = await open("가람"), b = await open("나래");
    await a.page.waitForFunction(() => window.__g.net.peers.size === 1, null, { timeout: 20000 });
    await b.page.waitForFunction(() => window.__g.net.peers.size === 1, null, { timeout: 20000 });
    await b.page.bringToFront(); // 뒤에 있는 탭은 타이머가 느려져 받기가 늦다
    await a.page.evaluate(() => window.__g.social.emote(0));
    await until(b.page, () => window.__g.social.made >= 1);
    await a.page.evaluate(() => window.__g.social.ping());
    await until(b.page, () => window.__g.social.pings >= 1);
    await a.page.evaluate(() => window.__g.chat.say("여기 분수대 앞!"));
    await until(b.page, () => window.__g.social.made >= 2);
    await b.page.evaluate(() => { const [id] = window.__g.net.peers.keys(); window.__g.social.follow(id); window.__g.social.open(); });
    await b.page.evaluate(() => { document.querySelectorAll("dialog[open]").forEach(d => d.close()); window.__g.closeCard?.(); document.getElementById("card").hidden = true; window.__g.social.emote(4); window.__g.social.open(); });
    await b.page.waitForTimeout(600);
    const hint = await b.page.evaluate(() => document.getElementById("campus-follow").innerText);
    await b.page.screenshot({ path: "/tmp/social.png" });
    // 친구: b가 a의 여권 코드를 더하면 a가 어느 캠퍼스, 어느 방인지 보인다
    const aid = await a.page.evaluate(() => window.__g.travel.passport().id);
    const bid = await b.page.evaluate(() => window.__g.travel.passport().id);
    if (aid !== bid) {
      await b.page.evaluate(id => window.__g.friends.add(id, "가람"), aid);
      await until(b.page, id => window.__g.friends.where.has(id), aid);
      console.log("friend:", JSON.stringify([...(await b.page.evaluate(() => [...window.__g.friends.where.values()]))]));
    } else console.log("friend: same passport in one browser context, skipped");
    // 꾸미기: a가 모자를 쓰면 b 화면의 a에게도 모자가 붙는다
    await a.page.evaluate(() => window.__g.style && window.__g.style.wear("cap"));
    await until(b.page, () => [...window.__g.net.peers.values()].some(p => p.lookKey === "cap"));
    await until(b.page, () => !document.querySelector("#campus-social .cs-together").hidden);
    const pres = await (await fetch(`http://127.0.0.1:${port}/presence`)).json();
    console.log("hint:", JSON.stringify(hint), "presence:", JSON.stringify(pres));
    if (!/가람/.test(hint)) throw Error("follow hint missing");
    if (pres.n < 2 || !pres.week || pres.week.total < 1) throw Error("presence mismatch");
    if (a.errors.length || b.errors.length) throw Error(a.errors.concat(b.errors).join("\n"));
    ok = true; console.log("PASS socialtest");
  } catch (e) { console.log("FAIL socialtest", e); }
  await browser.close(); srv.kill(); process.exit(ok ? 0 : 1);
})();
