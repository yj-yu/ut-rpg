// 영어 화면 검사: ?lang=en 으로 부팅해 첫 화면, 놀거리 창 전부, 메뉴 단추 창을 차례로 열고 보이는 한글(글자, title, aria-label)을 모은다.
// 언어 바꾸기 단추처럼 일부러 한국어로 둔 것은 OK 목록. node tests/run.js tests/entest.js /tmp/out (데스크톱 하나, 2~3분)
const OK = /^#(dk-lang|b-lang) |@aria-label #b-lang /;
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errs = []; page.on("pageerror", e => errs.push(e.message));
  await page.goto(base + "index.html?lang=en&gfx=low", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player, null, { timeout: 90000 });
  await page.waitForTimeout(5000);
  const grab = () => page.evaluate(() => {
    const H = /[가-힣]/, res = new Set();
    const vis = el => { const s = getComputedStyle(el); if (s.display === "none" || s.visibility === "hidden" || +s.opacity === 0) return false; const b = el.getBoundingClientRect(); return b.width > 0 && b.height > 0; };
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
    while ((n = w.nextNode())) { const t = n.nodeValue.trim(); if (!t || !H.test(t)) continue; const el = n.parentElement; if (!el || el.closest("script,style") || !vis(el)) continue; let p = el, id = ""; while (p && !id) { id = p.id; p = p.parentElement; } res.add("#" + id + " :: " + t.slice(0, 90)); }
    document.querySelectorAll("[title],[aria-label],[placeholder]").forEach(el => { if (!vis(el)) return; for (const a of ["title", "aria-label", "placeholder"]) { const v = el.getAttribute(a); if (v && H.test(v)) res.add("@" + a + " #" + (el.id || el.parentElement?.id) + " :: " + v.slice(0, 90)); } });
    return [...res];
  });
  const seen = new Set(), bad = [], report = (tag, arr) => { const nw = arr.filter(x => !seen.has(x) && !OK.test(x)); bad.push(...nw.map(x => tag + " " + x)); nw.forEach(x => seen.add(x)); if (nw.length) { console.log("## " + tag); nw.forEach(x => console.log("  " + x)); } };
  await page.keyboard.press("Escape"); await page.waitForTimeout(300);
  report("start", await grab());
  const ids = await page.evaluate(() => (window.__g.fun?.items || []).map(x => x.id));
  console.log("fun items", ids.length);
  for (const id of ids) {
    try { await page.evaluate(id => { const it = window.__g.fun.items.find(x => x.id === id); it.fn(); }, id); } catch (e) { console.log("ERR", id, e.message.slice(0, 80)); }
    await page.waitForTimeout(700);
    report("fun:" + id, await grab());
    await page.keyboard.press("Escape"); await page.evaluate(() => window.__g.closeCard && window.__g.closeCard()); await page.waitForTimeout(200);
  }
  const btns = await page.evaluate(() => [...document.querySelectorAll("#menu button, #hx-bar button")].map(b => b.id).filter(Boolean));
  for (const b of btns) {
    if (/multi|lang/.test(b)) continue;
    try { await page.evaluate(b => document.getElementById(b).click(), b); } catch (e) {}
    await page.waitForTimeout(700); report("btn:" + b, await grab());
    await page.keyboard.press("Escape"); await page.evaluate(() => window.__g.closeCard && window.__g.closeCard()); await page.waitForTimeout(200);
  }
  console.log("ERRS", JSON.stringify(errs.slice(0, 8)));
  await page.close();
  if (errs.length) throw new Error("page errors: " + errs.slice(0, 3).join(" | "));
  if (bad.length) throw new Error(bad.length + " Korean strings on the English screen");
};
