// 놀이 모듈: 코인 줍기와 콤보, 황금 배지, 캠퍼스 달리기 완주, 업적 알림과 목록이 오류 없이 도는지
module.exports = async ({ browser, base, out }) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } }), errs = [];
  page.on("pageerror", e => errs.push(e.message)); page.on("console", m => { if (m.type() === "error" && !/net::ERR_/.test(m.text())) errs.push(m.text()); }); // 바깥 주소(날씨 등)는 테스트 환경에서 막힐 수 있다
  await page.goto(base + "index.html?gfx=low&server=off", { waitUntil: "commit" });
  await page.waitForFunction(() => window.__g && window.__g.player && window.__g.coins && window.__g.race && window.__g.achieve, null, { timeout: 90000 });
  await page.waitForFunction(() => window.__g.funlazy && window.__g.funlazy.done, null, { timeout: 30000 });
  await page.waitForTimeout(1500);
  const step = () => new Promise(r => setTimeout(r, 160));
  const r = await page.evaluate(async (step) => {
    const K = window.__g, o = {}, wait = ms => new Promise(r => setTimeout(r, ms)), P = K.player.pos;
    const its = K.coins.items; o.coins = its.filter(i => !i.gold).length; o.gold = its.filter(i => i.gold).length;
    const xp0 = K.rpg.state.xp;
    for (const it of its.filter(i => !i.gold).slice(0, 3)) { P.x = it.x; P.z = it.z; await wait(220); }
    o.picked = K.coins.items.filter(i => !i.gold && !i.on).length; o.combo = K.coins.state.best; o.xp = K.rpg.state.xp - xp0;
    const g = its.find(i => i.gold); if (g) { P.x = g.x; P.z = g.z; await wait(250); } o.goldGot = K.coins.gold();
    const c = K.race.course(); o.course = c ? c.pts.length : 0;
    if (c) { K.race.start(); for (const p of c.pts) { P.x = p.x; P.z = p.z; await wait(200); } }
    o.runs = K.race.state.runs;
    if (c) { await wait(300); o.ghost = K.raceghost.has('foot') ? 1 : 0; K.race.start(); P.x = c.pts[0].x; P.z = c.pts[0].z; await wait(500); P.x = c.pts[1].x; P.z = c.pts[1].z; await wait(300); o.ghostVis = K.raceghost.mesh.visible ? 1 : 0; o.ghostTag = (document.getElementById('raceghost-tag') || {}).textContent || ''; K.race.stop(); }
    K.achieve.check(); await wait(400);
    o.ach = Object.keys(K.achieve.state.got).length; o.streak = K.achieve.state.streak;
    const hc = K.hideseek.cat; if (hc) { P.x = hc.x + .8; P.z = hc.z; await wait(400); } o.hide = K.hideseek.state.n;
    K.style.wear("cap"); K.style.wear("crown"); await wait(100); o.worn = K.player.mesh.userData.torso.children.filter(c => /^style-/.test(c.name)).length;
    const F = K.buildings.find(b => b.b.in && b.b.n); K.rush.start(F); o.rushOn = !!K.rush.active; const tB = K.rush.active && K.rush.active.B;
    if (tB) { const e0 = tB.p[0], e1 = tB.p[1]; P.x = (e0[0] + e1[0]) / 2; P.z = (e0[1] + e1[1]) / 2; for (let k = 0; k < 15 && !(K.rush.active && K.rush.active.n); k++) await wait(200); } o.rushN = K.rush.active ? K.rush.active.n : -1; K.rush.stop(); o.rushRuns = K.rush.state.runs;
    o.weekly = K.weekly.list().length; K.weekly.state.chests = 1; o.chest = K.weekly.chest(); await wait(100);
    o.weeklyEl = !!document.querySelector("#daily .weekly");
    K.closeCard(); K.photohunt.open(); o.phImg = (document.querySelector(".ph-img")?.src || "").length; K.closeCard();
    const pt = K.photohunt.target; P.x = pt.x; P.z = pt.z; K.player.cam.yaw = pt.yaw + Math.PI; await wait(700); o.ph = K.photohunt.state.done;
    const ch0 = K.weekly.state.chests; o.tsp = K.treasure.spawn(); const tr = K.treasure.active; if (tr) { P.x = tr.x; P.z = tr.z; await wait(400); }
    o.treasure = K.treasure.state.found; o.trChest = K.weekly.state.chests - ch0;
    // 낚시: 연못이 있으면 가장자리 바깥 1.6m에 서서 한 판
    o.fish = -1; if (K.fishing && K.nature && K.nature.ponds && K.nature.ponds.length) {
      const pd = K.nature.ponds.slice().sort((a, b) => b.p.length - a.p.length)[0]; let cx = 0, cz = 0; for (const q of pd.p) { cx += q[0]; cz += q[1]; } cx /= pd.p.length; cz /= pd.p.length;
      for (const q of pd.p) { const dx = q[0] - cx, dz = q[1] - cz, d = Math.hypot(dx, dz) || 1; P.x = q[0] + dx / d * 1.6; P.z = q[1] + dz / d * 1.6; if (!K.nature.inPond(P.x, P.z) && K.fishing.waterNear()) break; }
      const n0 = K.fishing.state.n; if (K.fishing.cast()) { K.fishing.active.t = 0; await wait(300); K.fishing.press(); for (let i = 0; i < 4 && K.fishing.active; i++) { const A = K.fishing.active; A.m = (A.z[0] + A.z[1]) / 2; K.fishing.press(); } }
      o.fish = K.fishing.state.n - n0;
    }
    K.fishing.land("crucian"); K.fishing.open(); o.fishGrid = document.querySelectorAll("#card .gc").length; K.closeCard();
    // 같이 다니는 고양이: 찾은 고양이 하나를 데리고 30m 걷기
    K.hideseek.state.found[3] = 1; K.buddy.set(3); await wait(200); P.x += 20; await wait(2500); o.buddy = K.buddy.mesh.visible && Math.hypot(K.buddy.mesh.position.x - P.x, K.buddy.mesh.position.z - P.z) < 6 ? 1 : 0; o.buddyWalk = Math.round(K.buddy.state.walk); { const g = K.buddy.mesh; P.x = g.position.x + 1; P.z = g.position.z; await wait(150); K.gacha.give(4); o.treat = K.cattreat.feed() || 0; K.cattreat.open(); o.ctShelf = document.querySelectorAll('#card .ct-g').length; K.closeCard(); }
    // OX 퀴즈: 문제 만들고 다섯 개 모두 정답 누르기
    for (let t = 0; t < 30 && !(K.quiz.facts && K.quiz.facts.length); t++) await wait(100);
    K.quiz.open(); o.quizN = 0; for (let t = 0; t < 5; t++) { const q = K.quiz.make()[K.quiz.state.done]; const bs = [...document.querySelectorAll("#card .qz-row button")]; (q.ok ? bs[0] : bs[1]).click(); o.quizN++; document.querySelector("#card .qz-row button").click(); }
    o.quiz = K.quiz.state.right; K.closeCard();
    // 빙고: 윗줄을 정해 두고 이벤트로 채우기
    { const B = K.bingo.state; B.cells.splice(0, 3, "pet", "meal", "photo"); B.n = {}; B.lines = []; B.full = 0; ["pet", "pet", "meal", "photo", "photo"].forEach(e => K.bingo.bump(e)); o.bingo = B.lines.length; K.bingo.open(); o.bgGrid = document.querySelectorAll("#card .bg.on").length; K.closeCard(); }
    // 합주: 시작하고 음표 시간마다 자동으로 눌러 S등급 확인(시간은 몰래 당긴다)
    K.band.start(); { const G = K.band.game; G.t0 -= 29.5; for (const n of G.song.notes) { if (!n.hit) { G.t0 = performance.now() / 1000 - n.t; K.band.judge(n.lane); } } G.t0 = performance.now() / 1000 - 31; } await wait(400); o.band = K.band.state.s;
    // 눈사람: 눈을 쌓아 두고 몸통 굴려 놓고, 머리 굴려 얹기
    { const W = K.weather || (K.weather = {}); W.snow = 1; K.snowroll.press(); for (let i = 0; i < 20; i++) { P.x += 1.5; await wait(60); } K.snowroll.press(); K.snowroll.press(); for (let i = 0; i < 6; i++) { P.z += 1.5; await wait(120); } const b = K.snowroll.base; P.x = b.x - 1; P.z = b.z; await wait(200); K.snowroll.press(); o.snowman = K.snowroll.made; o.snowDbg = [W.snow, K.inside, b.r]; }
    // 공차기: 운동장 가운데로 가서 공을 골대 쪽으로 차기
    o.goal = -1; if (K.soccer && K.soccer.pitches.length) { const p = K.soccer.pitches[0]; P.x = p.cx - p.uz * 6; P.z = p.cz + p.ux * 6; await wait(1300); const b = K.soccer.ball; b.position.x = p.cx + p.ux * (p.hl - 4); b.position.z = p.cz + p.uz * (p.hl - 4); K.soccer.kick(p.ux, p.uz, 8); await wait(1500); o.goal = K.soccer.state.total; o.pitchN = K.soccer.pitches.length; }
    // 불꽃놀이: 공짜 한 발, 터졌는지
    K.fireworks.launch(P.x + 5, P.z, true); await wait(1900); o.fw = K.fireworks.active;
    // 연날리기: 띄우고 바람 거슬러 걷기
    { const p = K.soccer && K.soccer.pitches[0]; if (p) { P.x = p.cx; P.z = p.cz; } K.kite.toggle(); const W = K.wind || { dx: 1, dz: 0 }; for (let i = 0; i < 30; i++) { P.x -= W.dx * .5; P.z -= W.dz * .5; await wait(70); } o.kite = Math.round(K.kite.alt); o.kiteOn = K.kite.on; }
    // 수수께끼 지도: 펴 보고 답 건물마다 옆에 서기
    K.riddle.open(); o.rdQ = (document.querySelector("#card .rd-q") || {}).textContent; K.closeCard();
    for (let i = 0; i < 4 && K.riddle.target; i++) { const B = K.riddle.target, q = B.p[0]; P.x = q[0] + (q[0] - B.c[0]) * .1; P.z = q[1] + (q[1] - B.c[1]) * .1; for (let k = 0; k < 10 && K.riddle.target === B; k++) { await wait(150); K.riddle.check(); } }
    o.riddle = K.riddle.state.done;
    // 어드벤트 달력: 12월이면(아니면 건너뜀) 트리 옆에서 오늘 칸 열기
    o.vend = -1; if (K.streetVend && K.streetVend.length) { const v = K.streetVend[0]; P.x = v.x + v.nx * .8; P.z = v.z + v.nz * .8; await wait(200); K.gacha.give(5); o.vendNear = K.vending.near() != null ? 1 : 0; o.vend = K.vending.buy('coffee') ? 1 : 0; o.vendSpeed = K.speedMul; K.vending.open(); o.vendGrid = document.querySelectorAll('#card .vd').length; K.closeCard(); }
    { const S = K.player.cam; S.pitch = -0.05; K.closeCard(); o.planeT = K.paperplane.throw() ? 1 : 0; let k = 0; while (K.paperplane.flying && k++ < 60) await wait(250); o.plane = Math.round(K.paperplane.last); o.planeFly = K.paperplane.flying; }
    { K.arcade.start(); const g = K.arcade.game; g.food = [g.body[0][0], g.body[0][1] - 2]; for (let k = 0; k < 15 && !K.arcade.game.score; k++) await wait(200); o.arcade = K.arcade.game.score; o.arcadeLen = K.arcade.game.body.length; K.arcade.stop(); o.arcadeOff = K.arcade.on ? 0 : 1; }
    { const it = K.plogging.items[0]; o.plogN = K.plogging.items.length; if (it) { P.x = it.x; P.z = it.z; await wait(600); o.plogHold = K.plogging.state.hold.length; o.plogOk = K.plogging.drop(K.plogging.KINDS[K.plogging.state.hold[0]][3]) ? 1 : 0; } }
    { K.sugang.start({ fast: true }); let k = 0; while (K.sugang.game.phase !== 'open' && k++ < 40) await wait(100); await wait(200); K.sugang.game.list.forEach((x, i) => { if (x.wish) K.sugang.pick(i); }); o.sugang = K.sugang.game.got; o.sgGrid = document.querySelectorAll('#card .sg-c').length; K.sugang.finish(false); K.closeCard(); }
    { K.fortune.open(); o.ftLine = (document.querySelector('#card .ft-line') || {}).textContent || ''; K.closeCard(); const B = K.fortune.today().B; if (B) { P.x = B.c[0]; P.z = B.c[1]; for (let k = 0; k < 20 && !K.fortune.state.lucky; k++) await wait(200); } o.fortune = K.fortune.state.lucky; }
    { const url = await K.fourcut.start({ fast: true }); o.fourcut = url ? url.length : 0; o.fcImg = document.querySelectorAll('#card .fc-wrap img').length; o.fcCam = Math.abs(K.player.cam.dist - 2.4) > .01 ? 1 : 0; K.closeCard(); }
    { const [gx, gz] = K.garden.pos; P.x = gx + 2; P.z = gz; await wait(200); K.gacha.give(3); o.gdPlant = K.garden.plant(0, 'lettuce') ? 1 : 0; o.gdWater = K.garden.water(0) ? 1 : 0; K.garden.age(0, 36e5); o.gdHarvest = K.garden.harvest(0) ? 1 : 0; K.garden.open(); o.gdGrid = document.querySelectorAll('#card .gd-t').length; K.closeCard(); K.garden.plant(1, 'sunflower'); K.garden.age(1, 6 * 36e5); }
    { K.collection.open(); o.clSecs = document.querySelectorAll('#card .cl-sec').length; o.clCells = document.querySelectorAll('#card .cl-c').length; o.clPct = K.collection.total().pct; K.closeCard(); }
    { const url = await K.idcard.make(); o.idcard = url ? url.length : 0; K.closeCard(); }
    { K.slidepuzzle.start(3, { steps: 1 }); o.spTiles = document.querySelectorAll('#card .sp-t').length; o.spMove = K.slidepuzzle.move(8) ? 1 : 0; o.spSolved = K.slidepuzzle.solved() ? 1 : 0; K.closeCard(); }
    { const [rx, rz] = K.hoops.pos, g = K.scene.getObjectByName('campus-hoop'), fx = rx - g.position.x, fz = rz - g.position.z, fl = Math.hypot(fx, fz) || 1; P.x = rx + fx / fl * 5; P.z = rz + fz / fl * 5; await wait(400); o.hoopBtn = document.getElementById('hoops-btn').hidden ? 0 : 1; K.hoops.shoot(.5); let k = 0; while (K.hoops.ball && k++ < 30) await wait(150); o.hoops = K.hoops.state.made; }
    { const G = K.memory.start(7); for (let k = 0; k < 8; k++) { const ij = G.deck.map((v, i) => v === k ? i : -1).filter(i => i >= 0); K.memory.flip(ij[0]); K.memory.flip(ij[1]); } o.memory = K.memory.state.best; o.mmGrid = document.querySelectorAll('#card .mm.ok').length; K.closeCard(); }
    { const G = K.g2048.start(5); G.b = [256, 256, 0, 0, 2, 4, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]; o.g2Move = K.g2048.move(0) ? 1 : 0; o.g2Top = G.top; o.g2Cells = document.querySelectorAll('#card .g2-c').length; K.g2048.stop(); o.g2Best = K.g2048.state.top; }
    { o.tcBury = K.capsule.bury('테스트 쪽지') ? 1 : 0; K.capsule.state.list[0].t -= 8 * 864e5; o.tcDig = K.capsule.dig(0) ? 1 : 0; o.tcMsg = (document.querySelector('#card .tc-msg') || {}).textContent || ''; K.closeCard(); K.capsule.open(); o.tcIn = document.querySelectorAll('#tc-in').length; K.closeCard(); }
    { const G = K.cook.start({ fast: true }); for (let n = 0; n < 3; n++) { const c = G.q[0]; c.items.forEach(k => K.cook.add(k)); } o.cookServed = G.served; o.cookBtns = document.querySelectorAll('#card .ck-b').length; let k = 0; while (!G.over && k++ < 30) await wait(200); o.cookOver = G.over ? 1 : 0; K.cook.stop(); K.closeCard(); }
    { o.dtN = K.detector.spots.length; const s0 = K.detector.spots[0]; if (s0) { K.detector.toggle(); P.x = s0.x + 8; P.z = s0.z; await wait(400); o.dtBar = parseFloat(document.querySelector('#detector-ui .dt-bar i').style.width) || 0; P.x = s0.x + .5; await wait(400); o.dtDig = K.detector.dig() ? 1 : 0; o.dtGot = Object.keys(K.detector.state.got).length; K.detector.toggle(); } }
    { K.closeCard(); K.jumprope.start(); await wait(200); K.jumprope.jump(); let k = 0; while (!K.player.jumping && k++ < 20) await wait(30); await wait(150); K.jumprope.setPhase(Math.PI - .05); await wait(250); o.rope = K.jumprope.count; o.ropeOn = K.jumprope.on ? 1 : 0; let m = 0; while (K.player.jumping && m++ < 40) await wait(30); K.jumprope.setPhase(Math.PI - .05); await wait(300); o.ropeFail = K.jumprope.on ? 0 : 1; K.jumprope.stop(false); }
    { o.cfN = K.clubfair.tents.length; const t = K.clubfair.tents[2]; if (t) { K.closeCard(); P.x = t.x; P.z = t.z; await wait(300); K.emit('act'); o.cfCard = (document.querySelector('#card h2') || {}).textContent || ''; o.cfTry = document.querySelectorAll('#cf-try').length; K.closeCard(); [0, 1, 3, 4, 5].forEach(i => K.clubfair.stamp(i)); o.cfDone = K.clubfair.state.done ? 1 : 0; } }
    { K.closeCard(); K.marble.open(); o.mbCells = document.querySelectorAll('#card .mb-c').length; for (let i = 0; i < 12; i++) K.marble.roll(1); o.mbRolls = K.marble.state.rolls; o.mbRoll = document.querySelectorAll('#card .mb-roll').length; K.closeCard(); }
    { K.closeCard(); const G = K.spotdiff.start(4); o.sdCv = document.querySelectorAll('#card .sd-w canvas').length; o.sdMiss = K.spotdiff.tap(1, 1) ? 0 : 1; G.diffs.forEach(d => K.spotdiff.tap(d.x, d.y)); o.sdOver = G.over ? 1 : 0; const a = G.A.getContext('2d').getImageData(0, 0, 300, 210).data, b = G.B.getContext('2d').getImageData(0, 0, 300, 210).data; let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 30) n++; o.sdPix = n; K.closeCard(); }
    { K.closeCard(); const G = K.typing.start({ fast: true }); o.tyIn = document.querySelectorAll('#card .ty-in').length; o.tyBad = K.typing.submit('아무 말') ? 1 : 0; for (let i = 0; i < 3; i++) K.typing.submit(K.typing.target()); o.tyDone = G.done; let k = 0; while (!G.over && k++ < 40) await wait(200); o.tyOver = G.over ? 1 : 0; K.typing.stop(true); K.closeCard(); }
    { K.closeCard(); K.bubbles.start(); await wait(200); o.bbN = K.bubbles.list.length; const b = K.bubbles.list.find(b => !b.gold); if (b) { b.x = P.x; b.z = P.z; b.y = P.y + 1; } await wait(300); o.bb = K.bubbles.score; K.bubbles.stop(); o.bbOff = K.bubbles.on ? 0 : 1; }
    { o.lbAuto = K.loginbonus.state.n; o.lb = K.loginbonus.claim() ? 1 : 0; o.lb2 = K.loginbonus.claim() ? 1 : 0; K.loginbonus.open(); o.lbCells = document.querySelectorAll('#card .lb-c.on').length; K.closeCard(); }
    { K.closeCard(); o.dgStart = K.dodge.start() ? 1 : 0; const L0 = K.dodge.list; L0.length = 0; L0.push({ x: P.x - .3, z: P.z, y: 0, vx: 2, vz: 0, gold: false, low: true, t: 0, hit: false }); await wait(250); o.dgLives = K.dodge.lives; L0.length = 0; L0.push({ x: P.x + 18.6, z: P.z, y: 0, vx: 30, vz: 0, gold: true, low: false, t: 1, hit: false }); await wait(250); o.dgScore = K.dodge.score; o.dgChip = document.getElementById('dodge-chip').hidden ? 0 : 1; K.dodge.stop(); o.dgOff = K.dodge.on ? 0 : 1; }
    { K.closeCard(); const G = K.bricks.start({ manual: true }); o.bkCv = document.querySelectorAll('#card .bk-cv').length; o.bkLaunch = K.bricks.launch() ? 1 : 0; const br = G.bricks[G.bricks.length - 1]; G.ball.x = br.x + 19; G.ball.y = br.y + 24; G.ball.vx = 0; G.ball.vy = -300; K.bricks.step(50); o.bkScore = G.score; G.ball.y = 400; G.ball.vy = 300; K.bricks.step(16); o.bkLives = G.lives; G.lives = 1; G.ball.stuck = false; G.ball.y = 400; K.bricks.step(16); o.bkOver = G.over ? 1 : 0; K.bricks.stop(); K.closeCard(); }
    { K.closeCard(); const G = K.reflex.start({ fast: true }); o.rxEarly = K.reflex.tap(); for (let k = 0; k < 5; k++) { let n = 0; while (G.phase !== 'go' && n++ < 40) await wait(60); K.reflex.tap(); } o.rxN = G.times.length; o.rxOver = G.over ? 1 : 0; o.rxBest = K.reflex.state.best; K.reflex.stop(); K.closeCard(); }
    { K.closeCard(); const G = K.sweeper.start(); o.swCells = document.querySelectorAll('#card .sw-c').length; K.sweeper.open(40); o.swMines = G.mine.filter(Boolean).length; o.swSafe = G.mine[40] || G.mine[41] ? 0 : 1; o.swOpen = G.open.filter(Boolean).length; for (let i = 0; i < 81; i++) if (!G.mine[i]) K.sweeper.open(i); o.swWin = G.win ? 1 : 0; K.sweeper.start(); K.sweeper.open(0); const m = K.sweeper.game.mine.indexOf(true); K.sweeper.open(m); o.swBoom = K.sweeper.game.over && !K.sweeper.game.win ? 1 : 0; K.closeCard(); }
    { K.closeCard(); const G = K.flap.start({ manual: true }); o.flCv = document.querySelectorAll('#card .fl-cv').length; o.flFlap = K.flap.flap() ? 1 : 0; K.flap.step(100); o.flUp = G.y < 190 ? 1 : 0; G.next = 99999; G.pipes.push({ x: 0, gy: 100, done: false, k: 0 }); K.flap.step(16); o.flScore = G.score; G.pipes.push({ x: 60, gy: 300, done: false, k: 1 }); G.y = 150; G.vy = 0; K.flap.step(16); o.flOver = G.over ? 1 : 0; K.flap.stop(); K.closeCard(); }
    { K.closeCard(); const G = K.omok.start(1); o.omCells = document.querySelectorAll('#card .om-c').length; K.omok.play(60); await wait(450); o.omAi = G.b.filter(v => v === 2).length; for (const i of [0, 1, 2, 3]) G.b[i] = 1; G.turn = 1; K.omok.play(4); o.omWin = G.winner; o.omW = K.omok.state.w; o.omGold = document.querySelectorAll('#card .om-c i.win').length; K.closeCard(); }
    { K.closeCard(); const G = K.guess.start(); o.gsImg = G ? G.rounds[0].img.length : 0; if (G) { const r = G.rounds[0]; o.gsPerfect = K.guess.guess(r.x, r.z); o.gsAgain = K.guess.guess(0, 0); const m = K.guess.toMap(r.x, r.z), b = K.guess.fromMap(m[0], m[1]); o.gsMap = Math.round(Math.hypot(b[0] - r.x, b[1] - r.z)); o.gsNext = K.guess.next() ? 1 : 0; const r2 = G.rounds[1]; o.gsFar = r2 ? K.guess.guess(r2.x + 1500, r2.z) : -9; } K.closeCard(); }
    { K.closeCard(); const rs = K.records.rows(); o.rcRows = rs.length; o.rcHave = rs.filter(r => r.v).length; K.records.open(); o.rcBtns = document.querySelectorAll('#card .rc-i').length; K.closeCard(); }
    { K.closeCard(); K.picks.list(); K.picks.state.done = []; K.picks.state.paid = false; const ls = K.picks.list(); o.pkN = ls.length; o.pkUniq = new Set(ls.map(p => p.ev)).size; const c0 = K.gacha.wallet(); ls.forEach(p => K.picks.mark(p.ev)); o.pkPaid = K.picks.state.paid ? 1 : 0; o.pkCoin = K.gacha.wallet() - c0; o.pkAgain = K.picks.mark(ls[0].ev) ? 1 : 0; K.picks.open(); o.pkBtns = document.querySelectorAll('#card .pk-i.ok').length; K.closeCard(); }
    { K.closeCard(); const G = K.stack.start({ manual: true }); o.stCv = document.querySelectorAll('#card .st-cv').length; G.cur.x = G.books[0].x; o.stPerf = K.stack.drop(); G.cur.x = G.books[1].x + 40; o.stCut = Math.round(K.stack.drop()); o.stH = K.stack.height(); G.cur.x = -400; K.stack.drop(); o.stOver = G.over ? 1 : 0; K.stack.stop(); K.closeCard(); }
    { K.closeCard(); const G = K.whack.start({ manual: true }); o.wkHoles = document.querySelectorAll('#card .wk-h').length; G.holes[0] = { good: false, k: 0, life: 9999 }; G.holes[1] = { good: true, k: 0, life: 9999 }; o.wkHit = K.whack.hit(0); o.wkGood = K.whack.hit(1); K.whack.tick(200); o.wkSpawn = G.holes.filter(Boolean).length; G.t = G.dur; K.whack.tick(1); o.wkOver = G.over ? 1 : 0; K.whack.stop(); K.closeCard(); }
    { K.closeCard(); const G = K.cheer.start(7); o.chPads = document.querySelectorAll('#card .ch-p').length; G.timers.forEach(clearTimeout); G.phase = 'play'; o.chOk = K.cheer.press(G.seq[0]) ? 1 : 0; G.timers.forEach(clearTimeout); G.phase = 'play'; G.seq.push(0); G.at = 1; K.cheer.press(1); o.chOver = G.over ? 1 : 0; o.chBest = K.cheer.state.best; K.cheer.stop(); K.closeCard(); }
    { K.closeCard(); const url = K.postcard.make('테스트 엽서'); o.pcLen = url ? url.length : 0; o.pcN = K.postcard.state.n; }
    o.advent = -1; if (K.advent.active) { const T = K.advent.tree; P.x = T.position.x + 3; P.z = T.position.z; await wait(300); o.advent = K.advent.openDoor(K.advent.today) ? 1 : 0; }
    K.coins.state.total += 20; const g0 = K.gacha.wallet(); o.gacha = !!K.gacha.pull() && K.gacha.wallet() === g0 - 8 && Object.keys(K.gacha.state.got).length === 1; K.gacha.open(); o.gcGrid = document.querySelectorAll("#card .gc").length; K.closeCard();
    o.buttons = ["b-funmenu", "b-achieve", "b-style"].filter(id => document.getElementById(id)).length; K.fun.open(); o.funItems = document.querySelectorAll("#card .pl-it").length; K.closeCard(); K.fun.open("mini"); o.funMini = document.querySelectorAll("#card .pl-it").length; o.funTabs = document.querySelectorAll("#card .pl-tab").length; K.fun.open("all"); K.closeCard();
    K.achieve.open(); o.rows = document.querySelectorAll(".ach-row").length;
    return o;
  });
  console.log(JSON.stringify(r));
  await page.screenshot({ path: `${out}/fun-achieve.png` });
  await page.evaluate(() => { window.__g.closeCard(); window.__g.race.open(); });
  await page.waitForTimeout(200); await page.screenshot({ path: `${out}/fun-race.png` });
  await page.evaluate(() => { const K = window.__g; K.closeCard(); K.style.open(); });
  await page.waitForTimeout(200); await page.screenshot({ path: `${out}/fun-style.png` });
  await page.evaluate(() => { const K = window.__g; K.closeCard(); K.player.cam.dist = 4; });
  await page.waitForTimeout(600); await page.screenshot({ path: `${out}/fun-buddy.png` });
  await page.evaluate(() => { window.__g.bingo.open(); });
  await page.waitForTimeout(200); await page.screenshot({ path: `${out}/fun-bingo.png` });
  await page.evaluate(() => { const K = window.__g; K.closeCard(); K.player.cam.yaw += 1.2; });
  await page.waitForTimeout(300); await page.evaluate(() => window.__g.slidepuzzle.start(3)); await page.waitForTimeout(200); await page.screenshot({ path: `${out}/fun-slide.png` });
  await page.evaluate(async () => { const K = window.__g; K.closeCard(); await K.idcard.make(); });
  await page.waitForTimeout(200); await page.screenshot({ path: `${out}/fun-idcard.png` });
  await page.evaluate(() => { const K = window.__g; K.closeCard(); const G = K.memory.start(3); const ij = G.deck.map((v, i) => v === 0 ? i : -1).filter(i => i >= 0); K.memory.flip(ij[0]); K.memory.flip(ij[1]); K.memory.flip(ij[0] === 0 ? 1 : 0); });
  await page.waitForTimeout(200); await page.screenshot({ path: `${out}/fun-memory.png` });
  await page.evaluate(() => { const K = window.__g; K.closeCard(); const G = K.g2048.start(9); G.b = [2, 4, 8, 16, 32, 64, 128, 256, 512, 0, 4, 0, 2, 0, 0, 8]; K.g2048.move(3); });
  await page.waitForTimeout(200); await page.screenshot({ path: `${out}/fun-2048.png` }); await page.evaluate(() => window.__g.g2048.stop());
  await page.evaluate(() => { const K = window.__g; K.closeCard(); const G = K.cook.start(); G.q.push(G.q[0]); K.cook.add(G.q[0].items[0]); G.served = 4; G.score = 62; G.combo = 3; });
  await page.waitForTimeout(300); await page.screenshot({ path: `${out}/fun-cook.png` }); await page.evaluate(() => { window.__g.cook.stop(true); window.__g.closeCard(); });
  await page.evaluate(() => { const K = window.__g; K.closeCard(); K.marble.state.day = ''; K.marble.open(); K.marble.roll(3); K.marble.roll(5); });
  await page.waitForTimeout(200); await page.screenshot({ path: `${out}/fun-marble.png` });
  await page.evaluate(() => { const K = window.__g; K.closeCard(); K.player.cam.yaw += 0.6; });
  await page.waitForTimeout(300); await page.evaluate(() => { const G = window.__g.spotdiff.start(11); window.__g.spotdiff.tap(G.diffs[0].x, G.diffs[0].y); });
  await page.waitForTimeout(200); await page.screenshot({ path: `${out}/fun-spotdiff.png` });
  await page.evaluate(() => { const K = window.__g; K.closeCard(); K.typing.start(); const t = K.typing.target(); const i = document.querySelector('#card .ty-in'); i.value = t.slice(0, 4); });
  await page.waitForTimeout(200); await page.screenshot({ path: `${out}/fun-typing.png` }); await page.evaluate(() => { window.__g.typing.stop(true); window.__g.closeCard(); });
  await page.evaluate(() => { const K = window.__g; K.closeCard(); K.postcard.open(); document.getElementById('pc-in').value = '오늘 하늘이 참 맑다'; document.querySelector('#card .row button').click(); });
  await page.waitForTimeout(600); await page.screenshot({ path: `${out}/fun-postcard.png` });
  await page.evaluate(() => { const K = window.__g; K.closeCard(); const G = K.guess.start(); if (G) { const r = G.rounds[0]; K.guess.guess(r.x + 40, r.z + 25); } });
  await page.waitForTimeout(400); await page.screenshot({ path: `${out}/fun-guess.png` });
  await page.evaluate(() => { window.__g.closeCard(); window.__g.collection.open(); });
  await page.waitForTimeout(200); await page.screenshot({ path: `${out}/fun-collection.png` });
  await page.evaluate(() => { window.__g.closeCard(); window.__g.fun.open("daily"); });
  await page.waitForTimeout(200); await page.screenshot({ path: `${out}/fun-menu.png` });
  await page.evaluate(() => { window.__g.closeCard(); window.__g.quiz.state.done = 0; window.__g.quiz.open(); });
  await page.waitForTimeout(200); await page.screenshot({ path: `${out}/fun-quiz.png` });
  await page.evaluate(() => { const K = window.__g; K.closeCard(); K.band.start(); K.band.game.t0 -= 8; });
  await page.waitForTimeout(300); await page.screenshot({ path: `${out}/fun-band.png` }); await page.evaluate(() => window.__g.band.stop());
  await page.evaluate(() => { const K = window.__g, P = K.player.pos; const m = K.scene.getObjectByName('snowroll-man'); if (m) { P.x = m.position.x - 3; P.z = m.position.z - 3; K.player.cam.dist = 5; } });
  await page.waitForTimeout(500); await page.screenshot({ path: `${out}/fun-snowman.png` });
  await page.evaluate(() => { const K = window.__g, P = K.player.pos, p = K.soccer && K.soccer.pitches[0]; if (!p) return; P.x = p.cx + p.ux * (p.hl - 9); P.z = p.cz + p.uz * (p.hl - 9); K.player.cam.yaw = Math.atan2(-p.ux, -p.uz); K.player.cam.dist = 6; });
  await page.waitForTimeout(1500); await page.screenshot({ path: `${out}/fun-soccer.png` });
  await page.evaluate(() => { const K = window.__g, P = K.player.pos, T = K.advent.tree; if (!T) return; K.achieve.state.got.advent5 = 1; K.style.wear('santa'); P.x = T.position.x; P.z = T.position.z + 6; K.player.cam.yaw = 0; K.player.cam.pitch = -0.1; K.player.cam.dist = 6; });
  await page.waitForTimeout(800); await page.screenshot({ path: `${out}/fun-advent.png` });
  await page.evaluate(() => { const K = window.__g; K.player.cam.yaw += Math.PI; K.player.cam.pitch = 0.05; K.player.cam.dist = 4; K.paperplane.throw(); });
  await page.waitForTimeout(450); await page.screenshot({ path: `${out}/fun-plane.png` });
  await page.evaluate(() => { const K = window.__g, P = K.player.pos, [rx, rz] = K.hoops.pos, g = K.scene.getObjectByName('campus-hoop'), fx = rx - g.position.x, fz = rz - g.position.z, fl = Math.hypot(fx, fz) || 1; P.x = rx + fx / fl * 6; P.z = rz + fz / fl * 6; K.player.cam.yaw = Math.atan2(fx, fz); K.player.cam.pitch = -0.15; K.player.cam.dist = 5; });
  await page.waitForTimeout(500); await page.evaluate(() => window.__g.hoops.shoot(.5)); await page.waitForTimeout(450); await page.screenshot({ path: `${out}/fun-hoops.png` });
  await page.evaluate(() => { const K = window.__g; K.closeCard(); K.player.cam.yaw = K.player.yaw + Math.PI / 2; K.player.cam.pitch = -0.05; K.player.cam.dist = 5; K.jumprope.start(); });
  await page.waitForTimeout(1700); await page.screenshot({ path: `${out}/fun-rope.png` }); await page.evaluate(() => window.__g.jumprope.stop(false));
  await page.evaluate(() => { const K = window.__g, P = K.player.pos, t = K.clubfair.tents[2]; if (!t) return; K.closeCard(); const g = K.scene.getObjectByName('clubfair').children[2], M = new K.T.Matrix4(), V = new K.T.Vector3(); g.getMatrixAt(2, M); V.setFromMatrixPosition(M); P.x = t.x + (t.x - V.x) * 3; P.z = t.z + (t.z - V.z) * 3; K.player.cam.yaw = Math.atan2(P.x - V.x, P.z - V.z); K.player.cam.dist = 7; K.player.cam.pitch = -0.15; });
  await page.waitForTimeout(600); await page.screenshot({ path: `${out}/fun-clubfair.png` });
  await page.evaluate(() => { const K = window.__g; K.closeCard(); K.player.cam.dist = 6; K.player.cam.pitch = -0.1; K.bubbles.start(); for (let i = 0; i < 10; i++) K.bubbles.list.push({ ...K.bubbles.list[0], t: 1, ph: i, gold: i % 4 === 0 }); });
  await page.waitForTimeout(1200); await page.screenshot({ path: `${out}/fun-bubbles.png` }); await page.evaluate(() => window.__g.bubbles.stop());
  await page.evaluate(() => { const K = window.__g; K.arcade.start(); const g = K.arcade.game; g.body = [[5,8],[5,9],[5,10],[6,10],[7,10],[7,11]]; g.score = 3; g.food = [9, 4]; g.step = 99; });
  await page.waitForTimeout(300); await page.screenshot({ path: `${out}/fun-arcade.png` }); await page.evaluate(() => window.__g.arcade.stop());
  await page.evaluate(() => { const K = window.__g, it = K.plogging.items[3]; if (it) { K.player.pos.x = it.x - 4; K.player.pos.z = it.z; K.player.cam.pitch = -0.4; } K.plogging.state.hold.push(2, 4); K.plogging.sortOpen(); });
  await page.waitForTimeout(400); await page.screenshot({ path: `${out}/fun-plog.png` }); await page.evaluate(() => window.__g.closeCard());
  await page.evaluate(async () => { const K = window.__g; K.sugang.start({ fast: true }); for (let k = 0; k < 40 && K.sugang.game.phase !== 'open'; k++) await new Promise(r => setTimeout(r, 100)); await new Promise(r => setTimeout(r, 1200)); const g = K.sugang.game, i = g.list.findIndex(x => x.wish); K.sugang.pick(i); });
  await page.waitForTimeout(150); await page.screenshot({ path: `${out}/fun-sugang.png` }); await page.evaluate(() => { window.__g.sugang.finish(true); window.__g.closeCard(); });
  await page.evaluate(() => { const K = window.__g, [gx, gz] = K.garden.pos; K.player.pos.x = gx + 4.5; K.player.pos.z = gz + 2; K.player.cam.yaw = Math.atan2(4.5, 2); K.player.cam.pitch = .5; K.player.cam.dist = 5; });
  await page.waitForTimeout(600); await page.screenshot({ path: `${out}/fun-garden.png` });
  await page.evaluate(async () => { const K = window.__g, T = K.advent && K.advent.tree; if (T) { K.player.pos.x = T.position.x + 4; K.player.pos.z = T.position.z + 4; K.player.yaw = Math.PI / 4; } await K.fourcut.start({ fast: true }); });
  await page.waitForTimeout(300); await page.screenshot({ path: `${out}/fun-fourcut.png` }); await page.evaluate(() => window.__g.closeCard());
  await page.evaluate(() => { const K = window.__g, P = K.player.pos, f = new THREE.Vector3(); K.camera.getWorldDirection(f); const y = Math.atan2(f.x, f.z); K.player.cam.dist = 8; K.player.cam.pitch = -0.35; K.clock.setTime && K.clock.setTime(21); for (let i = 0; i < 3; i++) K.fireworks.launch(P.x + Math.sin(y) * 30 + (i - 1) * 14, P.z + Math.cos(y) * 30, true); });
  await page.evaluate(() => { const K = window.__g; K.player.cam.pitch = -0.25; K.player.cam.dist = 7; const W = K.wind || { dx: 1, dz: 0 }; K.player.cam.yaw = Math.atan2(-W.dx, -W.dz); });
  await page.waitForTimeout(400); await page.screenshot({ path: `${out}/fun-kite.png` });
  await page.waitForTimeout(1900); await page.screenshot({ path: `${out}/fun-fireworks.png` }); await page.evaluate(() => { window.__g.clock.setTime && window.__g.clock.setTime(8); });
  const car = await page.evaluate(async () => { const K = window.__g, P = K.player.pos; K.closeCard();
    const v = K.vehicles.fleet.find(v => !v.driver && v.type !== "shuttle" && !v.police) || K.vehicles.fleet[0];
    K.carstyle.set("sticker"); K.achieve.state.got.drive3k = 1; K.carstyle.set("school"); K.achieve.state.got.streak3 = 1; K.carstyle.set("flag");
    P.x = v.x + 2; P.z = v.z; await new Promise(r => setTimeout(r, 200)); K.vehicles.interact?.(); await new Promise(r => setTimeout(r, 2500));
    const a = K.vehicles.active; K.player.cam.dist = 9; return { on: !!a, parts: a ? a.mesh.children.filter(c => /^carstyle-/.test(c.name)).length : -1 }; });
  console.log("car", JSON.stringify(car)); await page.waitForTimeout(400); await page.screenshot({ path: `${out}/fun-car.png` });
  if (car.on && car.parts !== 3) throw Error("carstyle parts " + JSON.stringify(car));
  await page.evaluate(() => { const K = window.__g; K.closeCard(); K.photohunt.open(); });
  await page.waitForTimeout(200); await page.screenshot({ path: `${out}/fun-photohunt.png` });
  if (!r.coins || r.picked < 3 || r.combo < 2 || !r.course || !r.runs || !r.ach || r.buttons !== 3 || r.funItems < 10 || r.funMini !== 18 || r.bkCv !== 1 || r.bkLaunch !== 1 || r.bkScore !== 10 || r.bkLives !== 2 || r.bkOver !== 1 || r.rxEarly !== 0 || r.rxN !== 5 || r.rxOver !== 1 || !(r.rxBest > 0) || r.rcRows < 18 || r.rcHave < 6 || r.rcBtns !== r.rcRows || r.swCells !== 81 || r.swMines !== 10 || r.swSafe !== 1 || r.swOpen < 9 || r.swWin !== 1 || r.swBoom !== 1 || r.flCv !== 1 || r.flFlap !== 1 || r.flUp !== 1 || r.flScore !== 1 || r.flOver !== 1 || r.dgStart !== 1 || r.dgLives !== 2 || r.dgScore !== 2 || r.dgChip !== 1 || r.dgOff !== 1 || r.omCells !== 121 || r.omAi !== 1 || r.omWin !== 1 || r.omW < 1 || r.omGold !== 5 || r.gsImg < 5000 || r.gsPerfect !== 1000 || r.gsAgain !== -1 || r.gsMap !== 0 || r.gsNext !== 1 || r.gsFar !== 0 || r.pkN !== 3 || r.pkUniq !== 3 || r.pkPaid !== 1 || r.pkCoin !== 2 || r.pkAgain !== 0 || r.pkBtns !== 3 || r.stCv !== 1 || r.stPerf !== 150 || r.stCut !== 110 || r.stH !== 2 || r.stOver !== 1 || r.wkHoles !== 9 || r.wkHit !== 1 || r.wkGood !== -1 || r.wkSpawn < 1 || r.wkOver !== 1 || r.chPads !== 4 || r.chOk !== 1 || r.chOver !== 1 || r.chBest !== 1 || r.pcLen < 20000 || r.pcN < 1 || (r.course && (r.ghost !== 1 || r.ghostVis !== 1)) || r.lbAuto !== 0 || r.lb !== 1 || r.lb2 !== 0 || r.lbCells !== 1 || r.bbN < 5 || r.bb < 1 || r.bbOff !== 1 || r.tyIn !== 1 || r.tyBad !== 0 || r.tyDone !== 3 || r.tyOver !== 1 || r.sdCv !== 2 || r.sdMiss !== 1 || r.sdOver !== 1 || r.sdPix < 300 || r.mbCells !== 16 || r.mbRolls !== 10 || r.mbRoll !== 0 || (r.cfN && (r.cfN !== 6 || r.cfTry !== 1 || r.cfDone !== 1)) || r.rope !== 1 || r.ropeOn !== 1 || r.ropeFail !== 1 || r.dtN < 3 || !(r.dtBar > 50) || r.dtDig !== 1 || r.dtGot !== 1 || r.cookServed !== 3 || r.cookBtns !== 6 || r.cookOver !== 1 || r.tcBury !== 1 || r.tcDig !== 1 || r.tcMsg !== '테스트 쪽지' || r.tcIn !== 1 || r.g2Move !== 1 || r.g2Top !== 512 || r.g2Cells !== 16 || r.g2Best !== 512 || r.memory !== 8 || r.mmGrid !== 16 || r.hoops < 1 || r.funTabs !== 5 || !r.hide || !r.treasure || r.trChest < 1 || !r.gacha || r.gcGrid !== 20 || r.fish === 0 || r.quiz !== 5 || r.bingo < 1 || r.band !== 1 || r.snowman !== 1 || r.goal === 0 || r.fw !== 1 || !r.kiteOn || r.kite < 4 || r.riddle !== 1 || r.advent === 0 || r.vend === 0 || r.spTiles !== 9 || r.spMove !== 1 || r.spSolved !== 1 || r.idcard < 20000 || r.clSecs < 5 || r.clCells < 40 || r.gdPlant !== 1 || r.gdWater !== 1 || r.gdHarvest !== 1 || r.gdGrid !== 4 || r.fourcut < 20000 || r.fcImg !== 1 || r.fortune !== 1 || r.ftLine.length < 5 || r.sugang < 3 || r.sgGrid !== 8 || r.plogN < 8 || r.plogHold < 1 || r.plogOk !== 1 || r.arcade !== 1 || r.arcadeLen !== 4 || r.arcadeOff !== 1 || r.treat !== 1 || r.ctShelf !== 10 || r.planeT !== 1 || r.plane < 3 || r.planeFly || (r.vend === 1 && (r.vendNear !== 1 || r.vendSpeed < 1.19 || r.vendGrid !== 6)) || r.bgGrid < 4 || !r.buddy || r.buddyWalk < 5 || r.fishGrid < 10 || r.phImg < 2000 || !r.ph || r.weekly !== 3 || !r.chest || !r.weeklyEl || !r.rushOn || r.rushN < 1 || !r.rushRuns || r.worn !== 1 || !r.rows) throw Error("fun check failed " + JSON.stringify(r));
  if (errs.length) throw Error("errors: " + errs.join(" | "));
  await page.close();
};
