// 건물 외벽: 외벽 종류(K.buildingStyles)가 오류 없이 서는지, 시작 자리 둘레 거리 눈높이와 캠퍼스 밖 동네를 몇 장 찍는다.
// node tests/run.js tests/facadetest.js <출력폴더>
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message)); page.on("console", m => { if (m.type() === "error" && !/Failed to load resource|net::|WebSocket/.test(m.text())) errs.push(m.text()); });
  await page.goto(base + "index.html?gfx=" + (process.env.GFX || "mid") + "&server=off&weather=off", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player, null, { timeout: 90000 });
  await page.waitForTimeout(1500);
  await page.evaluate(h => { try { window.__g.role && window.__g.role.setRole("fresh"); } catch (e) {} try { window.__g.clock.setTime(Math.floor(h), Math.round((h % 1) * 60)); } catch (e) {} }, +(process.env.HOUR || 12));
  for (let i = 0; i < 3; i++) { try { await page.click("text=/^(계속|Continue)$/", { timeout: 1200 }); } catch (e) { break; } }
  await page.evaluate(() => { const K = window.__g, R = K.renderer, r = R.render.bind(R); R.render = (sc, c) => { const s = window.__shotCam; if (s && c && c.isPerspectiveCamera) { c.position.set(s[0], s[1], s[2]); c.lookAt(s[3], s[4], s[5]); c.updateMatrixWorld(); } return r(sc, c); }; const st = document.createElement("style"); st.textContent = "body > *:not(canvas):not(#c){visibility:hidden !important}"; document.head.appendChild(st); });
  // 시점 고르기: 캠퍼스 안 큰 건물 3개, 캠퍼스 밖 건물 2개를 각자 가까운 바깥 쪽에서 비스듬히
  const views = await page.evaluate(F => { // FOCUS=정규식이면 그 이름 건물만(거리 제한 없음)
    const K = window.__g, P = K.player.pos, B = K.buildings, out = [];
    const area = b => (b.box[2] - b.box[0]) * (b.box[3] - b.box[1]);
    const near = (f, n) => B.filter(f).map(b => [b, Math.hypot(b.c[0] - P.x, b.c[1] - P.z)]).filter(q => q[1] < (F ? 1e9 : 700)).sort((a, b) => a[1] - b[1]).slice(0, 40).sort((a, b) => area(b[0]) - area(a[0])).slice(0, n).map(q => q[0]);
    for (const [tag, b] of [...near(b => b.b.in && b.top - b.y0 > (F ? 3 : 9) && (!F || new RegExp(F).test(b.b.n || "")), 3).map(b => ["in", b]), ...near(b => !b.b.in, 2).map(b => ["out", b])]) {
      let best = null; const p = b.p;
      for (let i = 0; i < p.length; i++) { const a = p[i], c = p[(i + 1) % p.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]); if (!best || L > best.L) best = { a, c, L }; }
      const mx = (best.a[0] + best.c[0]) / 2, mz = (best.a[1] + best.c[1]) / 2, nx = (best.c[1] - best.a[1]) / best.L, nz = -(best.c[0] - best.a[0]) / best.L;
      const d = Math.max(18, (b.top - b.y0) * 1.3), sx = (best.c[0] - best.a[0]) / best.L, sz = (best.c[1] - best.a[1]) / best.L, y = K.hAt(mx + nx * d, mz + nz * d);
      out.push({ tag, n: b.b.n || "", st: b.style, cam: [mx + nx * d - sx * d * .5, y + 1.7, mz + nz * d - sz * d * .5, mx, b.y0 + (b.top - b.y0) * .45, mz], P: [mx + nx * d, mz + nz * d] });
    }
    out.push({ tag: "air", n: "", cam: [P.x + 120, K.hAt(P.x, P.z) + 90, P.z + 140, P.x, K.hAt(P.x, P.z), P.z], P: [P.x, P.z] });
    return out;
  }, process.env.FOCUS || "");
  let i = 0;
  for (const v of views) {
    await page.evaluate(v => { const K = window.__g; K.player.pos.x = v.P[0]; K.player.pos.z = v.P[1]; window.__shotCam = v.cam; }, v);
    await page.waitForTimeout(2200);
    await page.screenshot({ path: `${out}/facade-${i++}-${v.tag}.png` });
    console.log(i - 1, v.tag, v.st, v.n);
  }
  const st = await page.evaluate(() => window.__g.buildingStyles && window.__g.buildingStyles.count);
  console.log("styles", JSON.stringify(st));
  if (errs.length) throw Error("errors: " + errs.join(" | "));
  await page.close();
};
