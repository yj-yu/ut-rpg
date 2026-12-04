// 정문: 학교별 실제 모양 정문(style "parts")이 오류 없이 서는지, 가까이와 중간 거리에서 한 장씩 찍는다.
// node tests/run.js tests/gatetest.js <출력폴더>
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message)); page.on("console", m => { if (m.type() === "error" && !/Failed to load resource|net::|WebSocket/.test(m.text())) errs.push(m.text()); });
  await page.goto(base + "index.html?gfx=mid&server=off&weather=off", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player, null, { timeout: 90000 });
  await page.waitForTimeout(1500);
  await page.evaluate(() => { try { window.__g.role && window.__g.role.setRole("fresh"); } catch (e) {} });
  for (let i = 0; i < 3; i++) { try { await page.click("text=/^(계속|Continue)$/", { timeout: 1200 }); } catch (e) { break; } }
  const g = await page.evaluate(() => { const L = window.__g.campusLandmarks; const m = L && L.list.find(m => m.id === "gate"); return m && { x: m.x, z: m.z, yaw: m.yaw, style: m.o.style }; });
  if (!g) throw Error("no gate landmark; errors: " + errs.join(" | "));
  console.log("gate", JSON.stringify(g));
  // 플레이어 카메라는 나무, 건물 가림에 당겨지므로 찍을 때만 카메라를 직접 둔다
  await page.evaluate(() => { const K = window.__g, R = K.renderer, r = R.render.bind(R); R.render = (sc, c) => { const s = window.__shotCam; if (s && c && c.isPerspectiveCamera) { c.position.set(s[0], s[1], s[2]); c.lookAt(s[3], s[4], s[5]); c.updateMatrixWorld(); } return r(sc, c); }; });
  for (const [tag, dist, hgt, side] of [["close", 26, 5, .55], ["mid", 62, 20, .4]]) {
    await page.evaluate(([m, dist, hgt, side]) => { const K = window.__g, P = K.player, a = m.yaw + side, y0 = (K.hAt ? K.hAt(m.x, m.z) : 0);
      P.pos.x = m.x + Math.sin(a) * 12; P.pos.z = m.z + Math.cos(a) * 12;
      window.__shotCam = [m.x + Math.sin(a) * dist, y0 + hgt, m.z + Math.cos(a) * dist, m.x, y0 + 4, m.z];
      const c = document.getElementById("card"); if (c) c.hidden = true; }, [g, dist, hgt, side]);
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `${out}/gate-${tag}.png` });
  }
  await page.evaluate(() => { window.__shotCam = null; });
  if (errs.length) throw Error("errors: " + errs.join(" | "));
  await page.close();
};
