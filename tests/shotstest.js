// 사진 올리기와 갤러리: P로 찍으면 띠가 뜨고, 올리기 창에서 서버에 보내고, 갤러리에 보이고, 내 사진을 지울 수 있는지.
// 서버가 필요하다: npm start --prefix server (8787) 뒤에 SHOTS_SERVER=http://localhost:8787 node tests/run.js tests/shotstest.js /tmp/out
module.exports = async ({ browser, base, out }) => {
  const srv = process.env.SHOTS_SERVER || "http://localhost:8787";
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message));
  await page.goto(base + "index.html?gfx=low&server=" + encodeURIComponent(srv), { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && window.__g.shots, null, { timeout: 90000 });
  await page.waitForTimeout(1000);
  await page.evaluate(() => window.__g.photo.shoot());
  await page.waitForSelector(".cs-bar:not([hidden])");
  await page.screenshot({ path: `${out}/shots-bar.png` });
  await page.click(".cs-bar button");
  await page.fill("#cs-up input", "테스트 사진");
  await page.click("#cs-up .row button");
  await page.waitForFunction(() => !document.getElementById("cs-up").open, null, { timeout: 20000 });
  await page.keyboard.press("KeyG");
  await page.waitForSelector("#cs-gal figure img", { timeout: 20000 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${out}/shots-gallery.png` });
  await page.click("#cs-gal figure");
  await page.click("#cs-one .row button");
  await page.waitForFunction(() => !document.getElementById("cs-one").open, null, { timeout: 20000 });
  const left = await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem("univ.myphotos") || "{}")).length);
  if (left !== 0) throw Error("delete failed");
  if (errs.length) throw Error("errors: " + errs.join(" | "));
};
