// node tests/roomgamestest.js : 🙌 창 위 줄에는 모이기, 사진, 쪽지만 남고 방 놀이 단추는 🎲 같이 놀기 칸으로 모이는지, 펼치고 접히는지 본다(휴대폰 화면도).
const { spawn } = require("node:child_process");
const path = require("node:path");
const { chromium } = require("playwright");
(async () => {
  const port = 8900 + Math.floor(Math.random() * 90);
  const srv = spawn(process.execPath, [process.env.UNIV_SERVER_JS || path.join(__dirname, "..", "server", "index.js")], { env: { ...process.env, PORT: port, HOST: "127.0.0.1", STATIC_ROOT: path.join(__dirname, "..") }, stdio: "inherit" });
  await new Promise(r => setTimeout(r, 1500));
  const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
  let ok = false;
  try {
    for (const [w, h, tag] of [[1200, 800, "desk"], [390, 780, "phone"]]) {
      const page = await (await browser.newContext({ viewport: { width: w, height: h }, isMobile: tag === "phone", hasTouch: tag === "phone" })).newPage(), errors = [];
      page.on("pageerror", e => errors.push(e.message));
      await page.goto(`http://127.0.0.1:${port}/?gfx=low&server=off`); await page.waitForFunction(() => window.__g && window.__g.roomGames, null, { timeout: 120000 });
      await page.evaluate(() => { document.getElementById("c-close")?.click(); document.getElementById("card")?.setAttribute("hidden", ""); document.getElementById("world-letter")?.remove(); window.__g.social.open(); });
      const info = await page.evaluate(() => ({ top: [...document.querySelectorAll("#campus-social .cs-row button")].map(b => b.textContent), games: window.__g.roomGames.count }));
      console.log(tag, "top:", info.top.join(" | "), "games:", info.games);
      if (info.top.length > 4 || info.games < 5) throw Error("정리가 안 됨");
      await page.evaluate(() => { if (!window.__g.roomGames.open) window.__g.roomGames.toggle(); });
      await page.evaluate(() => { const c = document.getElementById("card"); if (c) c.style.display = "none"; });
      await page.screenshot({ path: (process.argv[2] || "/tmp") + `/roomgames-${tag}.png` });
      if (errors.length) throw Error(errors.join("\n"));
    }
    ok = true; console.log("PASS roomgamestest");
  } catch (e) { console.log("FAIL roomgamestest", e); }
  await browser.close(); srv.kill(); process.exit(ok ? 0 : 1);
})();
