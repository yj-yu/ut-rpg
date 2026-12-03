// 사람과 말 걸기, 심부름, 돌발 사건(지갑, 버스킹, 소나기)이 오류 없이 도는지
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message)); page.on("console", m => { if (m.type() === "error") errs.push(m.text()); });
  await page.goto(base + "index.html?gfx=mid", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && window.__g.talk && window.__g.encounters, null, { timeout: 90000 });
  await page.waitForTimeout(1500);
  const r = await page.evaluate(async () => {
    const K = window.__g, o = {}, wait = ms => new Promise(r => setTimeout(r, ms));
    document.querySelectorAll("dialog[open]").forEach(d => d.close()); K.closeCard();
    const p = (K.combat.pedestrians || []).find(p => !p.driver && p.hp);
    o.peds = (K.combat.pedestrians || []).length;
    if (p) { o.talk = K.talk.talk(p); o.cardText = document.getElementById("card").innerText.slice(0, 80); K.closeCard(); }
    // 심부름: 지어낸 부탁을 받고 목적지로 순간이동
    const of = K.talk.offer(); o.offer = !!of;
    if (of) { K.errand.start(of.errand); o.errandBox = !document.getElementById("errand").hidden; const B = of.errand.B;
      let spot = null; for (let a = 0; a < 32 && !spot; a++) for (let r = 4; r < 40 && !spot; r += 2) { const x = B.c[0] + Math.cos(a / 5) * r, z = B.c[1] + Math.sin(a / 5) * r; if (!K.buildingAt(x, z) && K.distToBuilding(B, x, z) < 5) spot = [x, z]; }
      if (spot) { K.player.pos.x = spot[0]; K.player.pos.z = spot[1]; }
      await wait(1500); o.errandDone = !K.errand.active; if (K.errand.active) K.errand.end(false); }
    o.lost = K.encounters.spawn("lost"); const at = K.encounters.current?.at;
    if (at) { K.player.pos.x = at[0]; K.player.pos.z = at[1]; K.closeCard(); await wait(400); K.closeCard(); await wait(100); K.emit("act"); await wait(300); o.wallet = !!K.errand.active; if (K.errand.active) K.errand.end(false); }
    o.busk = K.encounters.spawn("busk"); const bat = K.encounters.current?.at; if (bat) { K.player.pos.x = bat[0] + 2; K.player.pos.z = bat[1]; await wait(1000); }
    o.buskOn = K.encounters.current?.kind;
    return o;
  });
  console.log(JSON.stringify(r));
  await page.screenshot({ path: `${out}/talk.png` });
  if (!r.offer || !r.errandBox || !r.lost || !r.wallet || !r.busk) throw Error("talk check failed " + JSON.stringify(r));
  if (errs.length) throw Error("errors: " + errs.join(" | "));
  await page.close();
};
