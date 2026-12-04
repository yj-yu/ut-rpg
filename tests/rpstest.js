// node tests/rpstest.js : 두 브라우저가 같은 방에서 🙌 창 사람 줄의 ✊로 가위바위보를 하고 둘 다 같은 결과를 받는지 본다.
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
      await page.goto(base); await page.waitForFunction(() => window.__g && window.__g.rps && window.__g.net, null, { timeout: 120000 });
      await page.evaluate(([n, w]) => { document.getElementById("mp-name").value = n; window.__g.net.join({ room: "rpstest", name: n, endpoint: w }); }, [name, ws]);
      await page.waitForFunction(() => window.__g.net.online, null, { timeout: 20000 }); return { page, errors }; };
    const a = await open("가람"), b = await open("나래");
    await until(a.page, () => window.__g.net.peers.size === 1); await until(b.page, () => window.__g.net.peers.size === 1);
    await new Promise(r => setTimeout(r, 1200));
    await a.page.evaluate(() => { document.getElementById("c-close")?.click(); document.getElementById("card")?.setAttribute("hidden", ""); document.getElementById("world-letter")?.remove(); window.__g.social.open(); });
    await a.page.evaluate(q => document.querySelector(q).click(), "#campus-social .cs-rps");
    await a.page.evaluate(q => document.querySelector(q).click(), "#campus-rps .rps-row button:nth-child(1)"); // 바위
    await until(b.page, () => !!document.querySelector("#campus-rps"));
    await b.page.screenshot({ path: (process.argv[2] || "/tmp") + "/rps.png" });
    await b.page.evaluate(q => document.querySelector(q).click(), "#campus-rps .rps-row button:nth-child(2)"); // 가위
    await until(a.page, () => document.getElementById("toasts").innerText.includes("이겼어요"));
    const ta = await a.page.evaluate(() => document.getElementById("toasts").innerText), tb = await b.page.evaluate(() => document.getElementById("toasts").innerText);
    console.log("a:", ta.split("\n").filter(x => x.includes("대")).join(" | "), " b:", tb.split("\n").filter(x => x.includes("대")).join(" | "));
    if (!/나래님을 이겼어요/.test(ta) || !/가람님이 이겼어요/.test(tb)) throw Error("결과가 맞지 않음");
    // 두 번째 판: 점수 이어서 2:0이면 3판 2선승
    await until(a.page, () => !!document.querySelector("#campus-rps")); await new Promise(r => setTimeout(r, 3200));
    await a.page.evaluate(q => document.querySelector(q).click(), "#campus-rps .rps-row button:nth-child(1)");
    await until(b.page, () => !!document.querySelector("#campus-rps") && window.__g.rps.score && true);
    await new Promise(r => setTimeout(r, 400));
    await b.page.evaluate(q => document.querySelector(q).click(), "#campus-rps .rps-row button:nth-child(2)");
    await until(a.page, () => document.getElementById("toasts").innerText.includes("2선승"));
    console.log("a2:", (await a.page.evaluate(() => document.getElementById("toasts").innerText)).split("\n").filter(x => x.includes("2선승")).join(" | "));
    if (a.errors.length || b.errors.length) throw Error(a.errors.concat(b.errors).join("\n"));
    ok = true; console.log("PASS rpstest");
  } catch (e) { console.log("FAIL rpstest", e); }
  await browser.close(); srv.kill(); process.exit(ok ? 0 : 1);
})();
