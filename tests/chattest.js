// node tests/chattest.js : 로컬 서버(server/index.js)를 띄우고 두 브라우저가 전체 채팅으로 말을 주고받는지, 탭 나누기가 되는지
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
    const open = async () => { const page = await browser.newPage({ viewport: { width: 900, height: 700 } }), errors = []; page.on("pageerror", e => errors.push(e.message));
      await page.goto(base); await page.waitForFunction(() => window.__g && window.__g.chat && window.__g.chat.who.n >= 1, null, { timeout: 120000 }); return { page, errors }; };
    const a = await open(), b = await open();
    await a.page.waitForFunction(() => window.__g.chat.who.n === 2, null, { timeout: 20000 });
    await a.page.evaluate(() => { window.__g.chat.toggle(true); window.__g.chat.say("안녕 모든 캠퍼스!"); });
    await b.page.waitForFunction(() => window.__g.chat.list.some(m => m.text === "안녕 모든 캠퍼스!"), null, { timeout: 10000 });
    await b.page.evaluate(() => window.__g.chat.toggle(true));
    const shown = await b.page.evaluate(() => document.querySelector("#campus-chat .cc-list").innerText);
    await b.page.evaluate(() => window.__g.chat.setTab("room"));
    const roomTab = await b.page.evaluate(() => document.querySelector("#campus-chat .cc-list").innerText);
    await b.page.screenshot({ path: "/tmp/chat.png" });
    console.log("shown:", JSON.stringify(shown), "room tab:", JSON.stringify(roomTab.slice(0, 40)));
    if (!shown.includes("안녕 모든 캠퍼스!") || roomTab.includes("안녕 모든 캠퍼스!")) throw Error("chat mismatch");
    // 내 이름이 불리면 강조와 알림
    for (const [pg, nm] of [[a.page, "가람"], [b.page, "나래"]]) await pg.evaluate(nm => { document.getElementById("mp-name").value = nm; window.__g.chat.send({ t: "hello", name: nm }); }, nm);
    await b.page.evaluate(() => { window.__g.chat.toggle(false); window.__g.chat.setTab("all"); }); await new Promise(r => setTimeout(r, 1700));
    await a.page.evaluate(() => window.__g.chat.say("나래 학식 같이 가요"));
    await b.page.waitForFunction(() => document.getElementById("toasts").innerText.includes("나를 불렀어요"), null, { timeout: 10000 });
    await b.page.evaluate(() => window.__g.chat.toggle(true));
    if (!(await b.page.evaluate(() => !!document.querySelector("#campus-chat .cc-at")))) throw Error("mention not highlighted");
    if (a.errors.length || b.errors.length) throw Error(a.errors.concat(b.errors).join("\n"));
    ok = true; console.log("PASS chattest");
  } catch (e) { console.log("FAIL chattest", e); }
  await browser.close(); srv.kill(); process.exit(ok ? 0 : 1);
})();
