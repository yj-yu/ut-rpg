/* ui.js: 화면 글자들(레벨 칸, 퀘스트, 미니맵, 알림, 건물 카드, 도움말). 그래픽과 무관한 DOM만 다룬다. */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), $ = id => document.getElementById(id);
  const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const KIND = { lecture: ["강의동", "Lecture hall"], lab: ["연구 시설", "Research facility"], dorm: ["기숙사", "Dormitory"], food: ["식당, 카페", "Food and cafe"], library: ["도서관", "Library"], club: ["학생 공간", "Student space"], admin: ["행정", "Administration"], other: ["기타", "Other"] };

  /* 알림(2026-12-06): 로딩 화면 뒤에서 세계가 먼저 도는 동안 생긴 알림은 모아 두었다가 들어간 뒤 보여 주고,
     한꺼번에 몰리면 조금씩 띄워 내보낸다(읽기 전에 밀려 사라지지 않게). 같은 글이 겹치면 하나만. */
  const tq = []; let tLast = 0, tTimer = 0;
  function show(msg, gold) {
    tLast = performance.now();
    const d = document.createElement("div"); d.className = "toast" + (gold ? " gold" : ""); d.textContent = msg;
    $("toasts").appendChild(d); setTimeout(() => d.remove(), gold ? 4200 : 2600);
    while ($("toasts").children.length > 4) $("toasts").firstChild.remove();
  }
  function pump() {
    if (tTimer || !tq.length || !K.entered) return;
    tTimer = setTimeout(() => { tTimer = 0; const t = tq.shift(); if (t) show(t[0], t[1]); pump(); }, Math.max(0, 450 - (performance.now() - tLast)));
  }
  function toast(msg, gold) {
    if (tq.some(t => t[0] === msg)) return;
    if (K.entered && !tq.length && performance.now() - tLast >= 450) return show(msg, gold);
    tq.push([msg, !!gold]);
    if (tq.length > 8) { const i = tq.findIndex(t => !t[1]); tq.splice(i < 0 ? 0 : i, 1); }
    pump();
  }
  K.on("entered", () => { tLast = performance.now() + 500; pump(); });
  K.toast = toast;

  function stat() {
    const R = K.rpg, S = R.state, lv = R.level(), a = R.need(lv), b = R.need(lv + 1);
    $("lvl").textContent = L(`Lv.${lv}  ${S.xp} XP`, `Lv.${lv}  ${S.xp} XP`);
    $("xpbar").style.width = Math.round((S.xp - a) / (b - a) * 100) + "%";
    $("title").textContent = R.titleOf(lv) + "  " + L(`발견 ${Object.keys(S.seen).length}`, `Found ${Object.keys(S.seen).length}`);
    const q = R.current && R.current();
    $("quest").innerHTML = q ? `<b>${esc(L("퀘스트", "Quest"))}</b> ${esc(q.t)} <span style="color:#5b6475">(${R.progress(q)}/${q.goal})</span>`
      : `<b>${esc(L("퀘스트", "Quest"))}</b> ${esc(L("모든 탐험 퀘스트 완료! 다음 이야기를 기다리는 중", "All exploration quests done! More stories coming"))}`;
  }

  /* 건물 카드 */
  let cardB = null;
  function openCard(B, res) {
    cardB = B; const b = I18N.lang === "en" && B.b.en ? Object.assign({}, B.b, { n: B.b.en }) : B.b;
    const name = b.n || b.d || b.address || L("이름 없는 건물", "Unnamed building");
    const district=b.district===0?L("어은동","Eoeun-dong"):b.district===1?L("궁동","Gung-dong"):"";
    const floors=district && b.hs==="default" ? L(`약 ${B.floors}층`,`about ${B.floors} floors`) : L(`${B.floors}층`, `${B.floors} floor${B.floors > 1 ? "s" : ""}`);
    const sub = [b.d && I18N.lang === "en" ? b.d.replace(/^(.+)호관$/, "Bldg $1") : b.d, L(KIND[b.k]?.[0] || "기타", KIND[b.k]?.[1] || "Other"), floors, district || (b.in ? "" : L("캠퍼스 밖", "Off campus")), b.address && b.address!==name ? b.address : "", b.footprintSource==="address-estimate" ? L("주소 기반 추정 외곽","Estimated footprint") : ""].filter(Boolean).join("   ");
    const f = res && res.fact;
    $("card").innerHTML = `<h2>${esc(name)}</h2><div class="sub">${esc(sub)}</div>` +
      (f ? `<div class="fact">${f.gold ? "💡 " : ""}${esc(f.t)}</div>` : "") +
      (res && res.first ? `<div style="color:#1a73e8;font-weight:700">+${b.in ? 20 : 5} XP  ${esc(L("처음 와 봤다", "First visit"))}</div>` : "") +
      `<div class="row"><button class="ghost" id="c-close">${esc(L("닫기", "Close"))}</button></div>`;
    $("card").hidden = false; $("c-close").onclick = closeCard;
    K.emit("card", { B, res, row: $("card").querySelector(".row") });
  }
  function closeCard() { $("card").hidden = true; cardB = null; }
  K.openCard = openCard; K.closeCard = closeCard;

  function help() {
    cardB = null;
    const touch = !$("stick").hidden;
    const controls = touch ? [
      [L("이동", "Move"), L("왼쪽 막대. 시점은 화면을 끌어 조절", "Use the left stick. Drag the view to look around")],
      [L("공격", "Punch"), L("상대를 바라보고 주먹 버튼", "Face a target and tap Punch")],
      [L("상호작용", "Interact"), L("차 옆에서 E로 탈취, 타고 있을 때 E로 하차. 주행 중에는 뛰어내리며 속도에 따라 HP가 줄어듭니다. 건물 옆에서는 건물 카드 열기", "Tap E to take a vehicle or get out. Jumping from a moving vehicle costs HP based on speed. Tap E by a building to open its card")],
      [L("운전", "Drive"), L("막대를 앞뒤로 밀어 가속하거나 후진하고 좌우로 조향. 제동 버튼을 길게 눌러 정지", "Use the stick to accelerate, reverse and steer. Hold Brake to stop")]
    ] : [
      [L("이동", "Move"), L("WASD 또는 방향키. Shift를 누르면 달리기", "WASD or arrows. Hold Shift to run")],
      [L("점프", "Jump"), L("도보 상태에서 스페이스바", "Space while on foot")],
      [L("시점", "Camera"), L("마우스 끌기로 회전, 휠로 확대", "Drag to look around, scroll to zoom")],
      [L("공격", "Punch"), L("상대를 바라보고 F 또는 왼쪽 클릭", "Face a target and press F or left-click")],
      ["E", L("차 옆에서 탈취, 탑승 중 하차. 달리는 차에서 뛰면 속도에 따라 HP가 줄어듭니다. 건물 옆에서는 건물 카드 열기", "Take a vehicle or get out. Jumping at speed costs HP. Open a building card when on foot near a building")],
      [L("운전", "Drive"), L("W/S로 가속과 후진, A/D로 조향. 스페이스로 제동", "W/S to accelerate or reverse, A/D to steer. Space to brake")]
    ];
    controls.push([L("수배", "Wanted"), L("차를 빼앗거나 사람이나 남의 차를 치면 신고가 들어올 수 있습니다. 오른쪽 아래 별이 뜨면 순찰차가 들이받고, 차에서 내리면 순경이 쫓아와 주먹을 휘두릅니다.", "Stealing a vehicle or hitting someone or their car can get you reported. When stars appear in the lower right, patrol cars ram your vehicle. On foot, officers chase you and throw punches.")]);
    controls.push([L("눈싸움", "Snowball"), L("눈이 쌓인 날 B 키나 ❄️ 단추로 눈뭉치를 던집니다. 맞은 사람이 되던지기도 해요.", "On snowy days press B or the ❄️ button to throw a snowball. People may throw one back.")]);
    // 셔틀 근무는 첫 정류장에서 시작한다(학교마다 이름이 달라 실제 정류장 이름을 쓴다)
    const home = K.shuttleJob?.stops?.[0] || K.shuttleJob?.route?.stops?.[0];
    const hn = home ? L(home.name, home.en || home.name) : L("첫", "first");
    controls.push([L("셔틀 알바", "Shuttle shift"), L(`${hn} 정류장 표지(미니맵 🚌)에서 E로 근무를 시작합니다. 미니맵의 셔틀 노선을 따라 각 정류장에 멈춰 E로 승하차하세요. 하차한 학생 한 명당 10 XP를 받으며, ${hn} 정류장으로 돌아오면 한 바퀴가 끝납니다.`, `Press E at the ${hn} stop sign (🚌 on the minimap). Follow the shuttle route on the minimap, stop at each platform and press E to let riders on and off. Each rider dropped off earns 10 XP, and the loop ends back at ${hn}.`)]);
    // 학교 파일이 더하는 조작(예: 해양대 배)과 공용 기능 안내
    for (const c of K.helpControls || []) controls.push(c);
    $("card").innerHTML = `<h2>${esc(L("조작법", "Controls"))}</h2><div class="sub">${esc(L(window.SCHOOL.short[0] + " RPG", window.SCHOOL.short[1] + " RPG"))}</div>` +
      `<dl class="controls">${controls.map(([key, action]) => `<dt>${esc(key)}</dt><dd>${esc(action)}</dd>`).join("")}</dl>` +
      `<div class="fact">${esc(L("건물을 처음 찾거나 퀘스트를 완료하거나 주먹 대결에서 이기면 XP를 받습니다. 레벨이 오르면 새 칭호를 얻을 수 있습니다.", "Earn XP by discovering buildings, completing quests, or winning fistfights. Higher levels unlock new titles."))}</div>` + (K.helpLines || []).map(t => `<div class="fact">${esc(t)}</div>`).join("") +
      `<div class="row"><button id="c-close">${esc(L("시작하기", "Let's go"))}</button></div>`;
    $("card").hidden = false; $("c-close").onclick = closeCard;
  }

  /* 미니맵: 건물 윤곽은 한 번만 그려 두고, 매 프레임 내 위치만 */
  let mini = null;
  function drawMiniBase() {
    const D = K.D, [X0, Z0, X1, Z1] = D.bounds, c = document.createElement("canvas"); c.width = c.height = 1024;
    const g = c.getContext("2d"), s = 1024 / Math.max(X1 - X0, Z1 - Z0), tx = x => (x - X0) * s, tz = z => (z - Z0) * s;
    g.fillStyle = "#e8efe0"; g.fillRect(0, 0, 1024, 1024);
    g.fillStyle = "#84b5c0";
    for (const water of K.waterBodies) {
      g.beginPath();
      for (const ring of [water.outer,...water.holes]) {
        ring.forEach(([x,z],i) => i ? g.lineTo(tx(x),tz(z)) : g.moveTo(tx(x),tz(z)));
        g.closePath();
      }
      g.fill("evenodd");
    }
    for (const a of D.a) if (/water/.test(a.t)) { g.beginPath(); a.p.forEach((p, i) => i ? g.lineTo(tx(p[0]), tz(p[1])) : g.moveTo(tx(p[0]), tz(p[1]))); g.fill(); }
    g.strokeStyle = "#ffffff"; g.lineWidth = 2;
    for (const r of D.r) { if (!/primary|secondary|tertiary|residential|service|unclassified/.test(r.t)) continue; g.beginPath(); r.p.forEach((p, i) => i ? g.lineTo(tx(p[0]), tz(p[1])) : g.moveTo(tx(p[0]), tz(p[1]))); g.stroke(); }
    for (const B of K.buildings) {
      g.fillStyle = B.b.in ? "#9aa7b8" : "#c8c6c0"; g.beginPath();
      for (const ring of [B.p,...B.holes]) {
        ring.forEach((p,i) => i ? g.lineTo(tx(p[0]),tz(p[1])) : g.moveTo(tx(p[0]),tz(p[1])));
        g.closePath();
      }
      g.fill("evenodd");
    }
    mini = { c, s, X0, Z0 };
  }
  function openShuttleMap() {
    const job=K.shuttleJob, stops=job.stops, active=job.stop;
    const stopName=s=>esc(L(s.name,s.en)), start=stops[0];
    const list=stops.map((s,i)=>
      `<li${s===active ? ' aria-current="step"' : ""}><b>${i+1}</b>${stopName(s)}</li>`).join("");
    const title=L(window.SCHOOL.short[0]+" 교내 셔틀 노선도",window.SCHOOL.short[1]+" campus shuttle route");
    cardB=null;
    $("card").innerHTML=`<h2>${title}</h2><div class="sub">${stopName(start)} ${L("출발 및 도착","round trip")}</div>`+
      `<div class="route-layout"><canvas id="olev-map" width="610" height="484" role="img" aria-label="${title}"></canvas>`+
      `<ol class="route-stops">${list}</ol></div><div class="row"><span class="route-source">${L("게임 속 노선(실제 셔틀과 다를 수 있어요)","In-game route (may differ from the real shuttle)")}</span><button id="c-close">${L("닫기","Close")}</button></div>`;
    $("card").hidden=false; $("c-close").onclick=closeCard;
    const cv=$("olev-map"), g=cv.getContext("2d"), W=cv.width,H=cv.height, track=[];
    for(let s=0;s<job.route.length;s+=5) track.push(job.route.at(s));
    const xs=track.map(p=>p.x), zs=track.map(p=>p.z);
    const xMin=Math.min(...xs), xMax=Math.max(...xs), zMin=Math.min(...zs), zMax=Math.max(...zs);
    const k=Math.min((W-62)/(xMax-xMin),(H-62)/(zMax-zMin));
    const X=x=>(x-(xMin+xMax)/2)*k+W/2, Y=z=>(z-(zMin+zMax)/2)*k+H/2;
    g.fillStyle="#e8efe0"; g.fillRect(0,0,W,H);
    g.drawImage(mini.c,X(mini.X0),Y(mini.Z0),1024*k/mini.s,1024*k/mini.s);
    g.beginPath(); track.forEach((p,i)=>i ? g.lineTo(X(p.x),Y(p.z)) : g.moveTo(X(p.x),Y(p.z)));
    g.closePath(); g.lineCap="round"; g.lineJoin="round"; g.strokeStyle="#fff"; g.lineWidth=10; g.stroke();
    g.strokeStyle="#08746e"; g.lineWidth=5; g.stroke();
    // Use the actual direction of travel for each arrow, including the return leg.
    stops.forEach((a,i)=>{
      const b=stops[(i+1)%stops.length], span=(b.s-a.s+job.route.length)%job.route.length;
      const p=job.route.at(a.s+span/2), q=job.route.at(a.s+span/2+3);
      g.save(); g.translate(X(p.x),Y(p.z)); g.rotate(Math.atan2(q.z-p.z,q.x-p.x));
      g.beginPath(); g.moveTo(8,0); g.lineTo(-6,-6); g.lineTo(-3,0); g.lineTo(-6,6);
      g.closePath(); g.fillStyle="#075b65"; g.fill(); g.restore();
    });
    stops.forEach((stop,i)=>{
      const x=X(stop.x),y=Y(stop.z),selected=stop===active;
      g.beginPath(); g.arc(x,y,selected?17:14,0,Math.PI*2);
      g.fillStyle=selected?"#00505b":"#fff"; g.fill(); g.lineWidth=2; g.strokeStyle="#075b65"; g.stroke();
      g.fillStyle=selected?"#fff":"#075b65"; g.font="bold 20px system-ui"; g.textAlign="center";
      g.textBaseline="middle"; g.fillText(String(i+1),x,y);
    });
    g.font="15px system-ui"; g.textBaseline="bottom"; g.textAlign="left";
    const credit="© OpenStreetMap contributors";
    g.fillStyle="#fffffff0"; g.fillRect(0,H-21,g.measureText(credit).width+9,21);
    g.fillStyle="#364345"; g.fillText(credit,4,H-2);
  }
  function drawMini() {
    const cv = $("mini"), g = cv.getContext("2d"), W = cv.width, P = K.player, S = K.rpg.state;
    const R = 240; // 보이는 반경(m)
    g.save(); g.clearRect(0, 0, W, W); g.beginPath(); g.arc(W / 2, W / 2, W / 2, 0, Math.PI * 2); g.clip();
    g.translate(W / 2, W / 2); g.rotate(P.cam.yaw); // 카메라가 보는 쪽이 위
    const k = W / 2 / R, ms = mini.s;
    g.drawImage(mini.c, (mini.X0 - P.pos.x) * k, (mini.Z0 - P.pos.z) * k, 1024 / ms * k, 1024 / ms * k);
    for (const B of K.buildingsNear(P.pos.x, P.pos.z, R)) if (S.seen[K.rpg.key(B)]) { g.fillStyle = "#1a73e8"; g.fillRect((B.c[0] - P.pos.x) * k - 2, (B.c[1] - P.pos.z) * k - 2, 4, 4); }
    g.fillStyle = "#485669";
    for (const car of K.vehicles.fleet) {
      if (car.mode !== "traffic" || car.type === "shuttle" || Math.hypot(car.x - P.pos.x, car.z - P.pos.z) > R) continue;
      g.save(); g.translate((car.x - P.pos.x) * k, (car.z - P.pos.z) * k);
      g.rotate(-car.yaw); g.fillRect(-1.5, -2.5, 3, 5); g.restore();
    }
    for (const bus of K.vehicles.shuttles) {
      g.save(); g.translate((bus.x - P.pos.x) * k, (bus.z - P.pos.z) * k);
      g.rotate(-P.cam.yaw); g.fillStyle = "#004191"; g.fillRect(-5, -6, 10, 12);
      g.fillStyle = "#fff"; g.fillRect(-3, -4, 6, 4); g.fillRect(-3, 3, 2, 1); g.fillRect(1, 3, 2, 1);
      g.restore();
    }
    const job=K.shuttleJob, stop=job.marker;
    if (job.phase!=="idle" || !K.vehicles.active) {
      const xy=p=>[(p.x-P.pos.x)*k,(p.z-P.pos.z)*k];
      if (job.phase==="driving") {
        const line=job.line, start=Math.max(0,job.checkpoint-1);
        g.beginPath(); g.moveTo(...xy(line[start]));
        for(let i=start+1;i<line.length;i++) g.lineTo(...xy(line[i]));
        g.strokeStyle="#07817c"; g.lineWidth=2.3; g.stroke();
      }
      const [x,y]=xy(stop), d=Math.hypot(x,y), inset=Math.min(1,(W/2-9)/(d || 1));
      g.save(); g.translate(x*inset,y*inset); g.rotate(-P.cam.yaw);
      g.fillStyle="#086963"; g.strokeStyle="#fff"; g.lineWidth=1.6;
      g.beginPath(); g.roundRect(-6,-7,12,14,3); g.fill(); g.stroke();
      g.fillStyle="white"; g.fillRect(-3.5,-4.5,7,5); g.fillRect(-3.5,2.5,2,1.5); g.fillRect(1.5,2.5,2,1.5); g.restore();
    }
    for (const unit of K.wanted.units) {
      const mark = (p, color, radius) => {
        g.beginPath(); g.arc((p.x - P.pos.x) * k, (p.z - P.pos.z) * k, radius, 0, Math.PI * 2);
        g.fillStyle = color; g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 1; g.stroke();
      };
      if (unit.car) mark(unit.car, "#b32945", 3.8);
      if (unit.officer?.visible) mark(unit.officer.position, "#b32945", 2.2);
    }
    // 다른 모듈이 미니맵에 점을 더하는 고리: K.miniHooks.push((g, pos, k, R) => ...) (g는 플레이어 중심, 지도 방향으로 돌아가 있다)
    for (const f of K.miniHooks || []) { try { f(g, P.pos, k, R); } catch (e) { console.error(e); } }
    for (const peer of K.net?.peers.values() || []) {
      const p = peer.position || peer;
      g.beginPath(); g.arc((p.x - P.pos.x) * k, (p.z - P.pos.z) * k, 3.5, 0, 2 * Math.PI);
      g.fillStyle = "#6337aa"; g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 1; g.stroke();
    }
    g.rotate(Math.PI - P.yaw);
    g.fillStyle = "#e5383b"; g.beginPath(); g.moveTo(0, -7); g.lineTo(5, 5); g.lineTo(-5, 5); g.closePath(); g.fill();
    g.restore();
  }

  K.onBuilt(function () {
    $("b-help").onclick = help; $("b-help").setAttribute("aria-label", L("도움말", "Help"));
    $("b-lang").setAttribute("aria-label", I18N.lang === "en" ? "한국어로 보기" : "Switch to English");
    $("b-shuttle-map").textContent=L("노선도","Route map");
    $("b-shuttle-map").onclick=openShuttleMap;
    $("b-lang").textContent = I18N.lang === "en" ? "한" : "EN";
    $("b-lang").onclick = () => I18N.set(I18N.lang === "en" ? "ko" : "en");
    drawMiniBase(); stat();
    const overwork = $("overwork");
    $("overwork-title").textContent = L("과로", "Overworked");
    function health({ hp, maxHp, down }) {
      $("hp").max = maxHp; $("hp").value = hp;
      $("hp-value").textContent = hp + "/" + maxHp;
      overwork.hidden = !down;
      document.body.classList.toggle("overworked", down);
      $("hud").inert = down;
      if (down) closeCard();
    }
    health(K.combat);
    K.on("health", health);
    K.on("targetHealth", target => {
      $("opponent").hidden = !target;
      if (target) {
        $("enemy-name").textContent = target.name;
        $("enemy-hp").max = target.maxHp; $("enemy-hp").value = target.hp;
      }
    });
    $("b-act").ariaLabel = L("상호작용", "Interact");
    const touch = !$("stick").hidden;
    let driving;
    const specialControls = $("fleet-controls"), specialKeys = $("fleet-keys");
    const buttons = [...specialControls.querySelectorAll("button")];
    const captions = {lift:L("상승","Ascend"),boost:L("부스트","Boost"),roof:L("지붕 개폐","Toggle roof")};
    for (const button of buttons) button.textContent = captions[button.dataset.fleet];
    const condition = $("condition"), carHP = $("car-hp"), hpText = $("car-hp-value");
    const wanted = $("wanted"), stars = [...$("wanted-stars").children];
    let lastCarHP, lastLevel = 0, lastState = "";
    function updateStatus() {
      const car = K.vehicles.active;
      condition.hidden = !car;
      if (car && (lastCarHP !== car.hp || carHP.max !== car.maxHp)) {
        const percent = Math.round(1000 * car.hp / car.maxHp) / 10;
        lastCarHP = car.hp;
        carHP.max = car.maxHp; carHP.value = car.hp;
        hpText.textContent = percent + "%";
        carHP.dataset.wear = percent <= 25 ? "critical" : percent <= 60 ? "worn" : "";
        $("condition-label").textContent = car.hp > 0 ? L("차량 내구도", "Condition") : L("차량 고장", "Disabled");
      }
      const { level, searching } = K.wanted;
      wanted.hidden = !level;
      if (level !== lastLevel) {
        lastLevel = level;
        stars.forEach((star, i) => star.classList.toggle("lit", i < level));
        lastState = "";
      }
      if (!level) return;
      const state = searching ? "searching" : "pursuit";
      if (lastState !== state) {
        lastState = wanted.dataset.state = state;
        const label = searching ? L("수색 중", "Searching") : L("추격 중", "In pursuit");
        $("wanted-state").textContent = L("수배 " + level + "단계", "Wanted " + level + "/5") + "  |  " + label;
      }
    }
    K.on("wanted", updateStatus);
    function updateDriveControl() {
      const car = K.vehicles.active;
      if (car === driving) return;
      driving = car;
      const passenger = car && car === K.vehicles.passenger;
      $("b-punch").hidden = !touch || !!passenger;
      $("b-punch").textContent = car ? L("제동", "Brake") : L("주먹", "Punch");
      $("b-act").textContent="E";
      $("b-act").ariaLabel=L("상호작용","Interact");
      const rocket = car?.modelId === "roadster", roof = car?.modelId === "sl63";
      specialControls.hidden = !rocket && !roof;
      specialKeys.hidden = touch;
      specialKeys.textContent = rocket ? L("Space 상승  /  Ctrl 부스트","Space to ascend  /  Ctrl to boost") : L("R 지붕 개폐","R to toggle roof");
      for (const button of buttons) button.hidden = !touch || !(button.dataset.fleet === "roof" ? roof : rocket);
    }
    updateDriveControl();
    // 처음 온 사람: 휴대폰은 campus-mobile.js의 그림 안내. 데스크톱은 로딩 화면에서 키를 보여 줬으면 긴 카드 대신 짧은 알림 하나(loading.js taught)
    const firstHelp = () => {
      if (K.rpg.state.xp || K.coachFirst) return;
      if (window.KaistLoading?.taught) toast(L("❓ 조작법은 언제든 메뉴의 ❓에서 다시 볼 수 있어요", "❓ You can see all controls any time from ❓ in the menu"));
      else setTimeout(() => { if ($("card").hidden) help(); }, 400);
    };
    if (K.entered) firstHelp(); else K.on("entered", firstHelp);

    K.on("xp", stat);
    K.on("levelup", e => toast(L(`레벨 업! Lv.${e.level}  ${e.title}`, `Level up! Lv.${e.level}  ${e.title}`), true));
    K.on("quest", q => toast(L(`퀘스트 완료: ${q.t}  +${q.xp} XP`, `Quest complete: ${q.t}  +${q.xp} XP`), true));
    K.on("act", () => {
      if (!$("card").hidden) return closeCard();
      if (K.combat.down || K.combat.recovering) return;
      // A driver of a non-shuttle vehicle must be able to exit, even next to a shuttle desk.
      if (K.vehicles.active && K.vehicles.active.type!=="shuttle" && K.vehicles.interact()) return;
      if (K.seaInteract?.()) return;
      // A nearby vacant starter car takes priority over a nearby shuttle desk.
      // Keep assigned shuttle boarding/service actions otherwise unchanged.
      if (K.vehicles.starterNearby?.() && K.vehicles.interact()) return;
      if (K.shuttleJob.interact() || K.vehicles.interact()) return;
      if (near) openCard(near, K.rpg.visit(near));
    });
    K.on("close", closeCard);

    // 가까운 건물 찾기(4프레임에 한 번)
    let near = null, f = 0, miniAt = 0;
    K.onFrame(() => {
      if ((f++ & 3) === 0) {
        const P = K.player; let best = null, bd = 6;
        for (const B of K.buildingsNear(P.pos.x, P.pos.z, 8)) { const d = K.distToBuilding(B, P.pos.x, P.pos.z); if (d < bd) { bd = d; best = B; } }
        near = best;
        if (cardB && cardB !== near) closeCard();
        updateDriveControl();
        updateStatus();
        const h = $("hint");
        const shift=$("shuttle-shift"), status=K.shuttleJob.status();
        shift.hidden=!status;
        if (status) {
          if (shift.querySelector("strong").textContent!==status[0]) shift.querySelector("strong").textContent=status[0];
          if (shift.lastElementChild.textContent!==status[1]) shift.lastElementChild.textContent=status[1];
        }
        const drivingNonShuttle=K.vehicles.active && K.vehicles.active.type!=="shuttle";
        let msg = drivingNonShuttle ? K.vehicles.prompt() :
          K.seaPrompt?.() || (K.vehicles.starterNearby?.() && K.vehicles.prompt()) || K.shuttleJob.prompt() || K.vehicles.prompt();
        if (!msg && near) {
          const b = near.b;
          msg = ((I18N.lang === "en" && b.en) || b.n || b.d || b.address || L("건물", "Building")) +
            (K.rpg.state.seen[K.rpg.key(near)] ? "" : L("  (처음)", "  (new)"));
        }
        if (!msg && K.npcs?.near()) msg = L(`${K.npcs.near().t.n}과 이야기`, `Talk to ${K.npcs.near().t.n}`);
        if (msg) {
          if (!K.shuttleJob.servicing) msg = (touch ? "Ⓔ  " : "E  ") + msg;
          if (driving) msg += "  |  " + Math.round(Math.abs(P.speed) * 3.6) + " km/h";
        }
        if(msg && h.textContent!==msg)h.textContent=msg;
        h.hidden = !msg || !!K.vehicles.transition || K.combat.down || K.combat.recovering || !$("card").hidden;
      }
      // 미니맵: 접혀 있으면 안 그리고, 휴대폰에서는 초당 15번만(2D 캔버스 합성이 휴대폰에선 무겁다)
      const now = performance.now(), mc = $("mini");
      if (mc && mc.offsetParent !== null && (!K.mobile || now - miniAt > 66)) { miniAt = now; drawMini(); }
    });
  });
})();
