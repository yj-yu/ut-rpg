/* gta.js: GTA처럼 노는 부분. 차 타기와 운전, 길 위 교통, 행인, 주먹, 수배 별, 순찰차 추격.
   학교와 상관없이 campus.json 의 길(D.r)만으로 돈다(지거국 *-rpg 공용 엔진).
   차 모양은 KAIST RPG의 fleet-*.js(실제 차종 치수)와 먼 거리용 실루엣 content/vehicles/distance.json 을 쓰고, 첫 화면이 뜬 뒤 쉬는 틈에 받는다(첫 화면 용량 예산).
   조작: F 타기/내리기, 운전 중 W/S 가속과 후진, A/D 핸들, Space 브레이크, 걸을 때 Q 주먹. 휴대폰은 🚗, 👊 단추.
   API: K.gta {ready, cars, peds, wanted(), enter(), exit(), punch(), driving()} . 이벤트: "gta-ready", "wanted" */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), $ = id => document.getElementById(id);
  const FILES = ["fleet-specs.js", "fleet-roadster.js", "fleet-details.js", "fleet-police-model.js", "fleet-models.js", "fleet-adapter.js"];
  const CIVIL = ["avante", "sonata", "tucson", "ray", "sorento", "grandeur", "modely", "bongo"];
  const DRIVE = /^(primary|secondary|tertiary|residential|unclassified|service|living_street)(_link)?$/;
  const WALK = /^(footway|pedestrian|path|living_street)$/;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const G = K.gta = { ready: false, cars: [], peds: [] };

  function load(i) {
    if (i >= FILES.length) return init();
    const s = document.createElement("script"); s.src = FILES[i];
    s.onload = () => load(i + 1); s.onerror = () => console.warn("gta: could not load " + FILES[i]);
    document.head.appendChild(s);
  }
  K.onBuilt(() => { const go = () => load(0); (window.requestIdleCallback || (f => setTimeout(f, 800)))(go, { timeout: 2500 }); });

  /* 차 모델: 바퀴를 뺀 부품을 재질별로 합쳐 그리기 호출을 줄인다 */
  const T = () => window.THREE;
  function merged(id) {
    const THREE = T(), root = K.createFleetModel(id);
    root.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), groups = new Map(), drop = [];
    const wheels = new Set(K.getFleetWheels(root) || []);
    root.traverse(o => {
      if (!o.isMesh || !o.visible) return;
      for (let p = o; p && p !== root; p = p.parent) if (wheels.has(p)) return;
      const key = o.material; (groups.get(key) || groups.set(key, []).get(key)).push(o); drop.push(o);
    });
    const out = new THREE.Group();
    for (const [mat, list] of groups) {
      if (list.length < 2) continue;
      const geos = list.map(o => { let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld)); return g; });
      const n = geos.reduce((a, g) => a + g.attributes.position.count, 0), names = ["position", "normal", "uv", "color"].filter(a => geos.every(g => g.attributes[a]));
      const G2 = new THREE.BufferGeometry();
      for (const a of names) {
        const size = geos[0].attributes[a].itemSize, arr = new Float32Array(n * size); let off = 0;
        for (const g of geos) { const src = g.attributes[a]; for (let i = 0; i < src.count; i++) for (let k = 0; k < size; k++) arr[off++] = src.getComponent ? src.getComponent(i, k) : src.array[i * size + k]; }
        G2.setAttribute(a, new THREE.BufferAttribute(arr, size));
      }
      if (!names.includes("normal")) G2.computeVertexNormals();
      geos.forEach(g => g.dispose());
      const m = new THREE.Mesh(G2, mat); m.castShadow = true; out.add(m);
      for (const o of list) o.visible = false;
    }
    // 합친 부품은 원래 모델 묶음 안에 둔다(멀리서는 updateFleetLOD 가 한 덩어리 실루엣으로 바꾼다)
    (root.children[0] || root).add(out); root.userData.mergedParts = out;
    return root;
  }

  function init() {
    if (!window.FleetModels || !K.createFleetModel) return;
    const THREE = T(), D = K.D, P = K.player, tier = K.tier || "mid";
    /* 길 그래프: 같은 좌표를 공유하는 점이 교차로 */
    const nodes = new Map(), key = p => p[0] + "," + p[1];
    const node = p => { const k = key(p); let n = nodes.get(k); if (!n) nodes.set(k, n = { k, x: p[0], z: p[1], nb: [] }); return n; };
    for (const r of D.r) {
      if (!DRIVE.test(r.t || "") || r.tu || r.p.length < 2) continue;
      const lane = r.t === "service" || r.t === "living_street" ? 1.0 : 1.6;
      for (let i = 1; i < r.p.length; i++) {
        const a = node(r.p[i - 1]), b = node(r.p[i]); if (a === b) continue;
        const len = Math.hypot(b.x - a.x, b.z - a.z); if (len < .5) continue;
        a.nb.push({ n: b, len, lane }); b.nb.push({ n: a, len, lane });
      }
    }
    // 가장 큰 덩어리만 쓴다(끊긴 주차장 길에 갇히지 않게)
    let best = []; const seen = new Set();
    for (const n of nodes.values()) {
      if (seen.has(n)) continue; const comp = [], st = [n]; seen.add(n);
      while (st.length) { const c = st.pop(); comp.push(c); for (const e of c.nb) if (!seen.has(e.n)) { seen.add(e.n); st.push(e.n); } }
      if (comp.length > best.length) best = comp;
    }
    const NET = best.filter(n => n.nb.length);
    if (NET.length < 4) { console.warn("gta: no road network"); return; }
    const near = (x, z, lo, hi) => { const c = NET.filter(n => { const d = Math.hypot(n.x - x, n.z - z); return d > lo && d < hi; }); return c.length ? c[(Math.random() * c.length) | 0] : NET[(Math.random() * NET.length) | 0]; };

    /* HUD */
    const hud = document.createElement("div"); hud.id = "gta-hud";
    hud.innerHTML = `<div id="wanted" hidden></div>`;
    const speedo = document.createElement("div"); speedo.id = "speedo"; speedo.hidden = true;
    document.body.append(hud, speedo);
    const bCar = document.createElement("button"), bHit = document.createElement("button");
    bCar.id = "b-car"; bCar.textContent = "🚗"; bCar.setAttribute("aria-label", L("차 타기/내리기", "Enter or exit car"));
    bHit.id = "b-hit"; bHit.textContent = "👊"; bHit.setAttribute("aria-label", L("주먹", "Punch"));
    document.body.append(bCar, bHit);
    const touchy = matchMedia("(pointer:coarse)").matches || K.mobile;
    bCar.hidden = bHit.hidden = !touchy;
    bCar.onclick = () => toggle(); bHit.onclick = () => punch();

    /* 차 */
    const nCivil = tier === "low" ? 5 : tier === "high" ? 12 : 9, nPed = tier === "low" ? 5 : tier === "high" ? 12 : 8;
    function makeCar(id, police) {
      const mesh = merged(id), spec = FleetSpecs[id];
      K.scene.add(mesh);
      const c = { id, mesh, spec, police, x: 0, z: 0, yaw: 0, speed: 0, ai: true, hp: 100, wait: 0, edge: null, s: 0, roll: 0, steer: 0, smoke: 0 };
      G.cars.push(c); return c;
    }
    function placeOnRoad(c, n) {
      const e = n.nb[(Math.random() * n.nb.length) | 0];
      c.from = n; c.edge = e; c.s = Math.random() * e.len; c.ai = true; c.speed = 0; c.hp = 100; c.wait = 0; c.mesh.visible = true;
      poseAI(c, 0);
    }
    function nextEdge(c) {
      const at = c.edge.n, back = c.from, opts = at.nb.filter(e => e.n !== back);
      c.from = at; c.edge = opts.length ? opts[(Math.random() * opts.length) | 0] : at.nb.find(e => e.n === back) || at.nb[0]; c.s = 0;
    }
    function poseAI(c, dt) {
      const a = c.from, b = c.edge.n, f = c.s / c.edge.len, dx = (b.x - a.x) / c.edge.len, dz = (b.z - a.z) / c.edge.len;
      // 오른쪽 차선(한국은 우측 통행): 진행 방향 (dx,dz)의 오른쪽은 (-dz,dx)
      const tx = a.x + (b.x - a.x) * f - dz * c.edge.lane, tz = a.z + (b.z - a.z) * f + dx * c.edge.lane;
      const want = Math.atan2(dx, dz);
      if (dt) { let d = want - c.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); c.yaw += d * Math.min(1, dt * 5); c.x += (tx - c.x) * Math.min(1, dt * 6); c.z += (tz - c.z) * Math.min(1, dt * 6); }
      else { c.yaw = want; c.x = tx; c.z = tz; }
    }
    for (let i = 0; i < nCivil; i++) placeOnRoad(makeCar(CIVIL[i % CIVIL.length], false), near(P.pos.x, P.pos.z, 25, 260));

    /* 행인: 학생 모양을 빌려 쓴다 */
    const walkRoads = D.r.filter(r => WALK.test(r.t || "") && r.p.length > 1);
    const pedRoads = walkRoads.length > 5 ? walkRoads : D.r.filter(r => DRIVE.test(r.t || "") && r.p.length > 1);
    const COLORS = ["#c2410c", "#0f766e", "#7c3aed", "#be123c", "#15803d", "#1d4ed8", "#a16207", "#475569"];
    function placePed(p) {
      const near2 = pedRoads.filter(r => r.p.some(q => Math.abs(q[0] - P.pos.x) < 220 && Math.abs(q[1] - P.pos.z) < 220));
      const pool = near2.length ? near2 : pedRoads, r = pool[(Math.random() * pool.length) | 0];
      p.road = r; p.i = 1 + ((Math.random() * (r.p.length - 1)) | 0); p.dir = 1; p.down = 0; p.flee = 0;
      const q = r.p[p.i - 1]; p.x = q[0] + (Math.random() - .5) * 2; p.z = q[1] + (Math.random() - .5) * 2;
    }
    for (let i = 0; i < nPed; i++) {
      const mesh = K.makeStudent ? K.makeStudent(COLORS[i % COLORS.length]) : new THREE.Mesh(new THREE.BoxGeometry(.5, 1.7, .3));
      K.scene.add(mesh); const p = { mesh, speed: 1.2 + Math.random() * .5, t: Math.random() * 6 }; placePed(p); G.peds.push(p);
    }

    /* 수배 */
    let stars = 0, calm = 0, bustT = 0;
    const police = [];
    function crime(n, why) {
      const before = stars; stars = clamp(stars + n, 0, 5); calm = 0;
      if (stars > before) { K.toast(L(`수배 ${"★".repeat(stars)}  ${why[0]}`, `Wanted ${"★".repeat(stars)}  ${why[1]}`)); K.emit("wanted", stars); }
      paintStars();
    }
    function paintStars() {
      const el = $("wanted"); el.hidden = !stars;
      el.textContent = "★".repeat(stars) + "☆".repeat(5 - stars);
      while (police.length < Math.min(4, stars)) { const c = makeCar("ioniq5police", true); c.ai = false; const n = near(P.pos.x, P.pos.z, 120, 240); c.x = n.x; c.z = n.z; c.yaw = Math.atan2(P.pos.x - n.x, P.pos.z - n.z); police.push(c); }
      while (police.length > Math.min(4, stars)) { const c = police.pop(); K.scene.remove(c.mesh); G.cars.splice(G.cars.indexOf(c), 1); }
    }
    G.wanted = () => stars;
    G.clearWanted = () => { stars = 0; paintStars(); };

    /* 타고 내리기 */
    let car = null;
    G.driving = () => !!car;
    function toggle() { if (car) G.exit(); else G.enter(); }
    G.enter = function () {
      if (P.down) return false;
      let pick = null, bd = 5.5;
      for (const c of G.cars) { const d = Math.hypot(c.x - P.pos.x, c.z - P.pos.z); if (d < bd && c.hp > 0) { bd = d; pick = c; } }
      if (!pick) { K.toast(L("가까이에 탈 수 있는 차가 없어요", "No car close enough to get in")); return false; }
      if (pick.ai && !pick.police) {
        const ped = G.peds.find(p => !p.down); // 운전하던 사람이 내려서 달아난다
        if (ped) { ped.x = pick.x + Math.cos(pick.yaw) * 2.2; ped.z = pick.z - Math.sin(pick.yaw) * 2.2; ped.flee = 6; }
        crime(1, ["차를 빼앗았다", "Car stolen"]);
      }
      if (pick.police) { crime(2, ["순찰차를 빼앗았다", "Stole a patrol car"]); police.splice(police.indexOf(pick), 1); pick.police = false; }
      car = pick; car.ai = false; car.speed = Math.max(0, car.speed * .3); P.vehicle = car;
      bCar.classList.add("on"); $("speedo").hidden = false;
      if (!G.shownDriveTip) { G.shownDriveTip = 1; K.toast(L("W/S 가속, A/D 핸들, Space 브레이크, F 내리기", "W/S throttle, A/D steer, Space brake, F to exit")); }
      return true;
    };
    G.exit = function () {
      if (!car) return false;
      const sx = Math.cos(car.yaw), sz = -Math.sin(car.yaw); // 왼쪽 문 옆
      let ok = null;
      for (const k of [2.4, -2.4, 3.5, -3.5]) { const x = car.x + sx * k, z = car.z + sz * k; if (!P.blocked(x, z)) { ok = [x, z]; break; } }
      if (!ok) ok = [car.x, car.z + 3];
      P.pos.x = ok[0]; P.pos.z = ok[1]; P.vehicle = null; car.speed = 0; car.parked = true; car = null;
      bCar.classList.remove("on"); $("speedo").hidden = true;
      return true;
    };
    G.car = () => car;

    /* 주먹 */
    let cool = 0;
    function punch() {
      if (car || P.down || cool > 0) return false;
      cool = .45; K.emit("punch");
      const fx = Math.sin(P.yaw), fz = Math.cos(P.yaw);
      for (const p of G.peds) {
        if (p.down) continue;
        const dx = p.x - P.pos.x, dz = p.z - P.pos.z, d = Math.hypot(dx, dz);
        if (d < 1.9 && (dx * fx + dz * fz) / (d || 1) > .3) { knock(p, fx, fz); crime(1, ["행인을 때렸다", "Hit a passerby"]); return true; }
      }
      for (const c of police) if (Math.hypot(c.x - P.pos.x, c.z - P.pos.z) < 3.2) { crime(1, ["순찰차를 쳤다", "Hit a patrol car"]); return true; }
      return false;
    }
    G.punch = punch;
    addEventListener("keydown", e => {
      if (e.target.tagName === "INPUT" || e.repeat) return;
      if (e.code === "KeyF") toggle();
      else if (e.code === "KeyQ") punch();
    });
    function knock(p, fx, fz) { p.down = 6; p.flee = 0; p.x += fx * .8; p.z += fz * .8; p.mesh.rotation.x = -Math.PI / 2; }

    /* 체포 */
    function busted() {
      if (car) G.exit();
      P.down = 2.5; stars = 0; paintStars();
      K.toast(L("붙잡혔다! 정문에서 다시 시작해요", "Busted! Back to the main gate"), true);
      setTimeout(() => { const s = window.SCHOOL && SCHOOL.start; if (s) { P.pos.x = s[0]; P.pos.z = s[1]; } P.down = 0; }, 2500);
    }

    /* 매 프레임 */
    const keys = {}; addEventListener("keydown", e => { keys[e.code] = true; }); addEventListener("keyup", e => { keys[e.code] = false; });
    const blockedCar = (x, z) => P.blocked(x, z);
    let f = 0, respawnT = 0;
    K.onFrame(dt => {
      dt = Math.min(dt, .05); f++; cool = Math.max(0, cool - dt);
      const px = P.pos.x, pz = P.pos.z;
      /* 내가 모는 차 */
      if (car) {
        const st = P.stick || { x: 0, y: 0 };
        let th = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) - st.y;
        let sr = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + st.x;
        th = clamp(th, -1, 1); sr = clamp(sr, -1, 1);
        const brake = keys.Space, max = car.spec.kind === "moto" ? 24 : car.spec.mass > 2.5 ? 18 : 26;
        if (brake) car.speed = Math.sign(car.speed) * Math.max(0, Math.abs(car.speed) - 18 * dt);
        else if (th > 0) car.speed = Math.min(max, car.speed + (car.speed < 0 ? 14 : 7) * th * dt);
        else if (th < 0) car.speed = Math.max(-7, car.speed + (car.speed > 0 ? 14 : 5) * th * dt);
        else car.speed *= 1 - Math.min(1, dt * .6);
        car.steer += (sr * .55 - car.steer) * Math.min(1, dt * 8);
        const wb = car.spec.length * .6;
        car.yaw -= car.speed / wb * Math.tan(car.steer) * dt;
        const nx = car.x + Math.sin(car.yaw) * car.speed * dt, nz = car.z + Math.cos(car.yaw) * car.speed * dt;
        const nose = car.spec.length / 2 * Math.sign(car.speed || 1);
        if (blockedCar(nx + Math.sin(car.yaw) * nose, nz + Math.cos(car.yaw) * nose)) {
          if (Math.abs(car.speed) > 9) { car.hp -= Math.abs(car.speed) * 1.5; K.toast(L("쾅!", "Crash!")); }
          car.speed *= -.25;
        } else { car.x = nx; car.z = nz; }
        P.pos.x = car.x; P.pos.z = car.z; P.yaw = car.yaw;
        $("speedo").textContent = Math.round(Math.abs(car.speed) * 3.6) + " km/h";
        if (car.hp <= 0) { K.toast(L("차가 멈췄다. 연기가 난다", "The car broke down in a cloud of smoke"), true); const c = car; G.exit(); c.dead = 8; }
        // 사람이나 다른 차와 부딪힘
        for (const p of G.peds) if (!p.down && Math.hypot(p.x - car.x, p.z - car.z) < 1.9 && Math.abs(car.speed) > 3) { knock(p, Math.sin(car.yaw), Math.cos(car.yaw)); crime(1, ["사람을 치었다", "Ran someone over"]); }
        for (const o of G.cars) {
          if (o === car || !o.mesh.visible) continue;
          const dx = o.x - car.x, dz = o.z - car.z, d = Math.hypot(dx, dz), r = (o.spec.length + car.spec.length) / 4 + .6;
          if (d < r) {
            o.x += dx / d * (r - d) * .6; o.z += dz / d * (r - d) * .6; car.x -= dx / d * (r - d) * .4; car.z -= dz / d * (r - d) * .4;
            if (Math.abs(car.speed) > 6) { o.hp -= Math.abs(car.speed); if (o.police) crime(1, ["순찰차를 들이받았다", "Rammed a patrol car"]); }
            o.wait = 3; car.speed *= .4;
          }
        }
      }
      /* 교통 */
      for (const c of G.cars) {
        if (c === car) continue;
        if (c.dead) { c.dead -= dt; c.speed = 0; if (c.dead <= 0) { c.dead = 0; c.hp = 100; c.parked = false; if (!c.police) placeOnRoad(c, near(px, pz, 120, 300)); } continue; }
        if (c.police) { chase(c, dt); continue; }
        if (c.parked) { if (Math.hypot(c.x - px, c.z - pz) > 320) { c.parked = false; placeOnRoad(c, near(px, pz, 120, 300)); } continue; }
        if (!c.ai) continue;
        // 앞에 사람이나 차가 있으면 멈춘다
        let target = c.wait > 0 ? 0 : (c.edge.lane < 1.2 ? 6 : 9);
        c.wait = Math.max(0, c.wait - dt);
        if ((f + G.cars.indexOf(c)) % 3 === 0) {
          const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
          const ahead = (x, z, r) => { const dx = x - c.x, dz = z - c.z, along = dx * fx + dz * fz; return along > 0 && along < r && Math.abs(dx * fz - dz * fx) < 2.2; };
          c.block = ahead(px, pz, 9) || G.cars.some(o => o !== c && o.mesh.visible && ahead(o.x, o.z, 8)) || G.peds.some(p => !p.down && ahead(p.x, p.z, 6));
        }
        if (c.block) target = 0;
        c.speed += clamp(target - c.speed, -10 * dt, 3 * dt);
        c.s += c.speed * dt;
        while (c.s > c.edge.len) { c.s -= c.edge.len; nextEdge(c); }
        poseAI(c, dt);
        if (Math.hypot(c.x - px, c.z - pz) > 420) placeOnRoad(c, near(px, pz, 150, 320));
      }
      for (const c of G.cars) {
        const d = Math.hypot(c.x - px, c.z - pz), vis = d < (tier === "low" ? 260 : 380);
        c.mesh.visible = vis;
        if (!vis) continue;
        c.mesh.position.set(c.x, K.hAt(c.x, c.z) + .03, c.z); c.mesh.rotation.y = c.yaw;
        c.roll += c.speed * dt / .33;
        if (K.updateFleetLOD) K.updateFleetLOD(c.mesh, d, c === car);
        if (d < 60 && K.poseFleetWheels) K.poseFleetWheels(c.mesh, c.roll, c === car ? -c.steer : 0);
      }
      /* 행인 */
      for (const p of G.peds) {
        if (p.down) { p.down -= dt; if (p.down <= 0) { p.down = 0; p.mesh.rotation.x = 0; p.flee = 4; } }
        else {
          const r = p.road.p, q = r[p.i], dx = q[0] - p.x, dz = q[1] - p.z, d = Math.hypot(dx, dz), sp = p.flee > 0 ? 4.5 : p.speed;
          if (p.flee > 0) p.flee -= dt;
          if (d < .6) { p.i += p.dir; if (p.i >= r.length || p.i < 0) { p.dir = -p.dir; p.i = clamp(p.i + 2 * p.dir, 0, r.length - 1); } }
          else { p.x += dx / d * sp * dt; p.z += dz / d * sp * dt; p.mesh.rotation.y = Math.atan2(dx, dz); }
          p.t += dt * sp * 1.6;
          const u = p.mesh.userData; if (u.legL) { const a = Math.sin(p.t) * .6; u.legL.rotation.x = a; u.legR.rotation.x = -a; }
        }
        const dd = Math.hypot(p.x - px, p.z - pz);
        if (dd > 300) placePed(p);
        p.mesh.visible = dd < 200;
        if (p.mesh.visible) p.mesh.position.set(p.x, K.hAt(p.x, p.z) + (p.down ? .25 : 0), p.z);
      }
      /* 수배가 식는다 */
      if (stars) {
        const close = police.some(c => Math.hypot(c.x - px, c.z - pz) < 90);
        calm = close ? 0 : calm + dt;
        if (calm > 12) { calm = 2; stars--; K.toast(stars ? L(`수배 ${"★".repeat(stars)}`, `Wanted ${"★".repeat(stars)}`) : L("수배가 풀렸다", "Wanted level cleared")); paintStars(); }
        // 내가 멈춰 있는데 순찰차가 바로 옆이면 체포
        const slow = car ? Math.abs(car.speed) < 2 : (P.speed || 0) < 6;
        bustT = police.some(c => Math.hypot(c.x - px, c.z - pz) < (car ? 5.5 : 3.5)) && slow ? bustT + dt : 0;
        if (bustT > 1.6) { bustT = 0; busted(); }
      }
    });
    function chase(c, dt) {
      const dx = P.pos.x - c.x, dz = P.pos.z - c.z, d = Math.hypot(dx, dz);
      if (c.wait > 0) { c.wait -= dt; c.speed *= .9; }
      else {
        let want = Math.atan2(dx, dz), dy = Math.atan2(Math.sin(want - c.yaw), Math.cos(want - c.yaw));
        c.yaw += clamp(dy, -1.6 * dt, 1.6 * dt);
        const top = d < 8 ? 3 : 12 + stars * 2;
        c.speed += clamp(top - c.speed, -12 * dt, 6 * dt);
      }
      const nx = c.x + Math.sin(c.yaw) * c.speed * dt, nz = c.z + Math.cos(c.yaw) * c.speed * dt;
      if (!blockedCar(nx, nz)) { c.x = nx; c.z = nz; }
      else { c.yaw += 1.2 * dt * (Math.random() < .5 ? 1 : -1); c.speed *= .5; if (blockedCar(c.x, c.z)) { const n = near(P.pos.x, P.pos.z, 60, 160); c.x = n.x; c.z = n.z; } }
      if (d > 400) { const n = near(P.pos.x, P.pos.z, 120, 220); c.x = n.x; c.z = n.z; }
      // 경광등 깜빡임
      const red = c.mesh.getObjectByName("patrol-red"), blue = c.mesh.getObjectByName("patrol-blue");
      if (red && blue) { const on = (performance.now() / 250 | 0) % 2; red.visible = !!on; blue.visible = !on; }
    }

    (K.helpLines = K.helpLines || []).push(L("F: 차 타기/내리기, Q: 주먹(사람을 때리거나 차를 빼앗으면 수배 별이 붙어요)", "F: get in or out of a car, Q: punch (hitting people or stealing cars gets you wanted stars)"));
    G.ready = true; K.emit("gta-ready", G);
    if (!navigator.webdriver) setTimeout(() => K.toast(L("길에 차가 다녀요. 가까이 가서 F(🚗)로 타 보세요", "Cars are on the roads. Walk up and press F (🚗) to drive")), 4000);
  }
})();
