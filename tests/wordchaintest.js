// node tests/wordchaintest.js : 두 브라우저가 같은 방에서 끝말잇기를 열고, 다른 사람이 입력 칸으로 잇고, 틀린 낱말은 거절되고, 20초 뒤 끝나는지 본다.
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
      await page.goto(base); await page.waitForFunction(() => window.__g && window.__g.wordchain && window.__g.net, null, { timeout: 120000 });
      await page.evaluate(([n, w]) => { document.getElementById("mp-name").value = n; window.__g.net.join({ room: "wordchaintest", name: n, endpoint: w }); }, [name, ws]);
      await page.waitForFunction(() => window.__g.net.online, null, { timeout: 20000 }); return { page, errors }; };
    const a = await open("가람"), b = await open("나래");
    await until(a.page, () => window.__g.net.peers.size === 1); await until(b.page, () => window.__g.net.peers.size === 1);
    await new Promise(r => setTimeout(r, 1200));
    await a.page.evaluate(() => window.__g.wordchain.start());
    await until(b.page, () => window.__g.wordchain.on && !!window.__g.wordchain.last);
    const first = await b.page.evaluate(() => window.__g.wordchain.last);
    const heads = { "캠퍼스": "스님", "도서관": "관광", "기숙사": "사과", "학생증": "증거", "강의실": "실내", "동아리": "이불", "운동장": "장미", "자전거": "거울", "시간표": "표정", "새내기": "기차", "축제": "제비", "과제": "제비" };
    await b.page.evaluate(() => { document.getElementById("c-close")?.click(); document.getElementById("card")?.setAttribute("hidden", ""); });
    await b.page.evaluate(w => { const i = document.querySelector("#campus-wc input"); i.value = w; i.form.requestSubmit(); }, "바나나");
    await until(b.page, () => document.getElementById("toasts").innerText.includes("끝 글자로"));
    await new Promise(r => setTimeout(r, 1000));
    await b.page.evaluate(w => { const i = document.querySelector("#campus-wc input"); i.value = w; i.form.requestSubmit(); }, heads[first]);
    await until(a.page, () => window.__g.wordchain.n === 1);
    await b.page.screenshot({ path: (process.argv[2] || "/tmp") + "/wordchain.png" });
    console.log("first:", first, "box:", await a.page.textContent("#campus-wc"));
    await until(a.page, () => !window.__g.wordchain.on, null, 30000);
    const t = await a.page.evaluate(() => document.getElementById("toasts").innerText);
    console.log("end:", t.split("\n").filter(x => x.includes("끝말잇기 끝")).join(" | "));
    if (!/다 같이 1개를 이었어요/.test(t)) throw Error("끝 알림이 없음");
    if (a.errors.length || b.errors.length) throw Error(a.errors.concat(b.errors).join("\n"));
    ok = true; console.log("PASS wordchaintest");
  } catch (e) { console.log("FAIL wordchaintest", e); }
  await browser.close(); srv.kill(); process.exit(ok ? 0 : 1);
})();
