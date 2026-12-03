// 걷는 사람의 마음(campus-mind.js)과 자동 품질 조절(campus-perf.js): 키 없이 대화, 소문, 직접 말하기, 기억, 휴대폰 차 범위
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message)); page.on("console", m => { if (m.type() === "error") errs.push(m.text()); });
  await page.goto(base + "index.html?gfx=low&server=off", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.mind && window.__g.talk && window.__g.combat, null, { timeout: 90000 });
  await page.waitForTimeout(1500);
  const r = await page.evaluate(async () => {
    const K = window.__g, o = {}, wait = ms => new Promise(r => setTimeout(r, ms)), card = () => document.getElementById("card");
    document.querySelectorAll("dialog[open]").forEach(d => d.close()); K.closeCard();
    const p = K.combat.pedestrians.find(p => !p.driver && p.hp);
    const orig = Math.random; Math.random = () => .9; K.talk.talk(p); Math.random = orig; // 부탁 말고 대화
    o.head = card().querySelector("h2").textContent; o.mindCard = !!card().querySelector(".mind-acts");
    const b = [...card().querySelectorAll(".mind-acts button")];
    b[1].click(); await wait(50); o.rumor = card().querySelector(".mind-line").textContent;
    [...card().querySelectorAll(".mind-acts button")][2].click(); await wait(80);
    const t = document.getElementById("mindText"); t.value = "고양이 봤어요?"; document.getElementById("mindSend").click(); await wait(200);
    o.reply = card().querySelector(".mind-line").textContent;
    o.aff = K.mind.of(p).m.aff; o.convo = K.mind.of(p).m.convo.length;
    o.range = K.trafficRange; o.perf = !!K.perf;
    K.closeCard();
    return o;
  });
  console.log(JSON.stringify(r));
  await page.screenshot({ path: `${out}/mind.png` });
  if (!r.mindCard || !r.rumor || !r.reply || r.convo < 2 || r.aff < 1 || r.range !== 220 || !r.perf) throw Error("mind check failed " + JSON.stringify(r));
  if (errs.length) throw Error("errors: " + errs.join(" | "));
  await page.close();
};
