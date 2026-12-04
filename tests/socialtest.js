// node tests/socialtest.js : 로컬 서버(server/index.js)에 두 브라우저가 같은 방으로 들어가
// 감정표현, 여기로 모여, 채팅 말풍선, 찾아가기, /presence(접속자와 이번 주 방문)를 확인한다.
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
  // 페이지 안 waitForFunction은 뒤에 있는 창에서 멈출 수 있어 바깥에서 자주 물어본다
  const until = async (page, fn, arg, ms = 20000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await page.evaluate(fn, arg)) return; await new Promise(r => setTimeout(r, 300)); } throw Error("timeout: " + fn); };
  try {
    const open = async name => { const page = await (await browser.newContext({ viewport: { width: 900, height: 700 } })).newPage(), errors = []; page.on("pageerror", e => errors.push(e.message));
      await page.goto(base); await page.waitForFunction(() => window.__g && window.__g.social && window.__g.net, null, { timeout: 120000 });
      await page.evaluate(([n, w]) => { document.getElementById("mp-name").value = n; window.__g.net.join({ room: "socialtest", name: n, endpoint: w }); }, [name, ws]);
      await page.waitForFunction(() => window.__g.net.online, null, { timeout: 20000 }); return { page, errors }; };
    const a = await open("가람"), b = await open("나래");
    await a.page.waitForFunction(() => window.__g.net.peers.size === 1, null, { timeout: 20000 });
    await b.page.waitForFunction(() => window.__g.net.peers.size === 1, null, { timeout: 20000 });
    await b.page.bringToFront(); // 뒤에 있는 탭은 타이머가 느려져 받기가 늦다
    await a.page.evaluate(() => window.__g.social.emote(0));
    await until(b.page, () => window.__g.social.made >= 1);
    await a.page.evaluate(() => window.__g.social.ping());
    await until(b.page, () => window.__g.social.pings >= 1);
    await b.page.evaluate(() => { const P = window.__g.player.pos; P.x += 0.5; }); // 둘 다 시작 자리 가까이
    await until(a.page, () => window.__g.social.came >= 1);
    if (!/다 모였어요/.test(await a.page.evaluate(() => document.getElementById("toasts").innerText))) throw Error("다 모였어요 알림 없음");
    await a.page.evaluate(() => window.__g.chat.say("여기 분수대 앞!"));
    await until(b.page, () => window.__g.social.made >= 2);
    // 채팅 마음: b가 a의 말에 ❤️를 누르면 a에게 알림이 간다
    await a.page.evaluate(() => { window.__hearts = 0; window.__g.on("chatHearted", () => window.__hearts++); });
    await b.page.evaluate(() => { const m = window.__g.chat.list.filter(x => x.text === "여기 분수대 앞!").pop(); window.__g.chat.send({ t: "heart", id: m.id }); });
    await until(a.page, () => window.__hearts >= 1);
    await until(b.page, () => (window.__g.chat.list.find(x => x.text === "여기 분수대 앞!") || {}).h === 1);
    await b.page.evaluate(() => { const [id] = window.__g.net.peers.keys(); window.__g.social.follow(id); window.__g.social.open(); });
    await b.page.evaluate(() => { document.querySelectorAll("dialog[open]").forEach(d => d.close()); window.__g.closeCard?.(); document.getElementById("card").hidden = true; window.__g.social.emote(4); window.__g.social.open(); });
    await b.page.waitForTimeout(600);
    const hint = await b.page.evaluate(() => document.getElementById("campus-follow").innerText);
    await b.page.screenshot({ path: "/tmp/social.png" });
    // 친구: b가 a의 여권 코드를 더하면 a가 어느 캠퍼스, 어느 방인지 보인다
    const aid = await a.page.evaluate(() => window.__g.travel.passport().id);
    const bid = await b.page.evaluate(() => window.__g.travel.passport().id);
    if (aid !== bid) {
      // 같은 방 친구 신청: a가 🙌 창 사람 줄의 👫를 누르고 b가 카드에서 좋아요
      await a.page.evaluate(() => { window.__g.social.open(); document.querySelector("#campus-social .cs-friend").click(); });
      await b.page.waitForSelector("#cf-invite", { timeout: 10000 }); console.log("ask:", await b.page.textContent("#cf-invite p"));
      await b.page.click("#cf-invite button");
      await until(a.page, id => window.__g.friends.list.some(f => f.pid === id), bid);
      await until(b.page, id => window.__g.friends.list.some(f => f.pid === id), aid);
      await a.page.evaluate(() => window.__g.social.close());
      await b.page.evaluate(id => window.__g.friends.add(id, "가람"), aid);
      await until(b.page, id => window.__g.friends.where.has(id), aid);
      // 쪽지: a도 b를 친구로 둬야 간다
      await a.page.evaluate(id => window.__g.friends.add(id, "나래"), bid);
      await new Promise(r => setTimeout(r, 2500));
      await b.page.evaluate(id => window.__g.chat.send({ t: "dm", to: id, text: "같이 갈래?" }), aid);
      await until(a.page, id => (window.__g.friends.dms.get(id) || []).some(e => e.text === "같이 갈래?"), bid);
      await new Promise(r => setTimeout(r, 1700)); // 방 초대 카드
      await b.page.evaluate(id => window.__g.friends.invite(window.__g.friends.list.find(f => f.pid === id)), aid);
      await a.page.waitForSelector("#cf-invite", { timeout: 10000 });
      console.log("invite:", await a.page.textContent("#cf-invite p")); await a.page.click("#cf-invite button + button");
      console.log("friend:", JSON.stringify([...(await b.page.evaluate(() => [...window.__g.friends.where.values()]))]));
    } else console.log("friend: same passport in one browser context, skipped");
    // 꾸미기: a가 모자를 쓰면 b 화면의 a에게도 모자가 붙는다
    // 손님 맞이: a의 여권 첫 도장을 다른 학교로 두면 소품과 함께 고향이 가고, b가 손님으로 알아본다
    await a.page.evaluate(() => { const k = "univ.passport.v1", p = JSON.parse(localStorage.getItem(k) || "{}"); p.stamps = Object.assign({ "pnu-rpg": { first: 1, n: 1 } }, p.stamps || {}); localStorage.setItem(k, JSON.stringify(p)); });
    await a.page.evaluate(() => window.__g.style && window.__g.style.wear("cap"));
    await until(b.page, () => [...window.__g.net.peers.values()].some(p => p.lookKey === "cap"));
    await until(b.page, () => window.__g.social.guestsSeen >= 1);
    await until(b.page, () => !document.querySelector("#campus-social .cs-together").hidden);
    // 하이파이브: 둘 다 시작 자리 근처라 4m 안이다(멀면 건너뜀)
    const near = await a.page.evaluate(() => { const [p] = window.__g.net.peers.values(); return Math.hypot(p.position.x - window.__g.player.pos.x, p.position.z - window.__g.player.pos.z); });
    if (near <= 4) {
      const [ida, idb] = [await a.page.evaluate(() => window.__g.net.id), await b.page.evaluate(() => window.__g.net.id)];
      await a.page.evaluate(id => window.__g.social.five(id), idb);
      await until(b.page, () => document.getElementById("toasts").innerText.includes("하이파이브"));
      await new Promise(r => setTimeout(r, 800));
      await b.page.evaluate(id => window.__g.social.five(id), ida);
      await until(b.page, () => (JSON.parse(localStorage.getItem(window.SCHOOL.id + ".social") || "{}").five || 0) >= 1 || /님과 (하이파이브|짝)/.test(document.body.innerText));
      console.log("five ok, dist", near.toFixed(1));
    } else console.log("five skipped, dist", near.toFixed(1));
    // 단체 사진: a가 찍자고 하면 b도 세고 사진첩에 한 장
    const before = await b.page.evaluate(() => window.__g.photo.album.length);
    await a.page.evaluate(() => window.__g.social.groupPhoto());
    await until(b.page, n => window.__g.photo.album.length > n, before);
    const pres = await (await fetch(`http://127.0.0.1:${port}/presence`)).json();
    console.log("hint:", JSON.stringify(hint), "presence:", JSON.stringify(pres));
    if (!/가람/.test(hint)) throw Error("follow hint missing");
    if (pres.n < 2 || !pres.week || pres.week.total < 1) throw Error("presence mismatch");
    if (a.errors.length || b.errors.length) throw Error(a.errors.concat(b.errors).join("\n"));
    ok = true; console.log("PASS socialtest");
  } catch (e) { console.log("FAIL socialtest", e); }
  await browser.close(); srv.kill(); process.exit(ok ? 0 : 1);
})();
