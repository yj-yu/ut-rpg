/* campus-race.js: 오늘의 캠퍼스 달리기. 게임 날짜마다 건물 여섯 곳을 잇는 코스가 바뀐다.
   🏁 단추로 코스를 보고 출발 고리에 들어가면 시계가 돈다. 고리를 차례로 지나면 기록과 메달(금, 은, 동).
   걷기(달리기)와 차 기록은 따로 남는다. 중간에 차를 타거나 내리면 그 판은 무효.
   고리는 InstancedMesh 하나, 다음 고리 빛기둥 하나. 저장 "<학교id>.race" {best:{"day:mode":초}, medals:{gold,silver,bronze}, runs}
   API: K.race {course(), start(), stop(), state, active} . 이벤트 K.emit("race", {medal, mode, time, best}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), SID = window.SCHOOL.id, KEY = SID + ".race";
  const N = 6, RING = 3.4;
  let st = { best: {}, medals: { gold: 0, silver: 0, bronze: 0 }, runs: 0 }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
  const hash = str => { let h = 2166136261; for (const c of str) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0) % 2147483646 + 1; };
  const day = () => K.clock ? K.clock.day : Math.floor(Date.now() / 864e5);
  const bname = B => (I18N.lang === "en" && B.b.en) || B.b.n || L("이름 없는 건물", "Unnamed building");
  const fmt = s => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`;

  let course = null, courseDay = null;
  function build() {
    const d = day(); if (course && courseDay === d) return course;
    const inb = K.buildings.filter(B => B.b.in && B.b.n);
    if (inb.length < N) return null;
    const rnd = seeded(hash(SID + ":race:" + d));
    for (let attempt = 0; attempt < 8; attempt++) {
      let B = inb[Math.floor(rnd() * inb.length)], used = new Set([B]);
      const pts = [];
      let p = K.openSpot(B, rnd, 4, 10); if (!p) continue; pts.push({ B, x: p[0], z: p[1] });
      while (pts.length < N) {
        const last = pts[pts.length - 1];
        const cand = inb.filter(o => !used.has(o) && (d => d > 70 && d < 200)(Math.hypot(o.c[0] - last.x, o.c[1] - last.z)));
        if (!cand.length) break;
        B = cand[Math.floor(rnd() * cand.length)]; used.add(B);
        p = K.openSpot(B, rnd, 4, 10); if (p) pts.push({ B, x: p[0], z: p[1] });
      }
      if (pts.length < N) continue;
      let len = 0; for (let i = 1; i < N; i++) len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
      const path = len * 1.3; // 건물을 돌아가는 길
      course = { day: d, pts, len, par: { foot: [path / 10, path / 8, path / 6.2], car: [path / 17, path / 13, path / 9.5] } };
      courseDay = d; return course;
    }
    return null;
  }

  let run = null; // {i: 다음 고리, t, mode, armed}
  let mesh = null, beam = null, chip = null, tick = 0;
  const mode = () => K.vehicles?.active ? "car" : "foot";
  const modeName = m => m === "car" ? L("차", "car") : L("걷기", "on foot");
  function show(on) {
    if (!mesh) return;
    mesh.visible = !!on; beam.visible = !!on;
  }
  function arm() {
    const c = build();
    if (!c) { K.toast(L("이 캠퍼스는 코스를 만들 건물이 모자라다.", "Not enough buildings here for a course.")); return false; }
    run = { i: 0, t: 0, mode: null, armed: true }; show(true); paint();
    K.toast(L(`🏁 출발 고리로 가자: ${bname(c.pts[0].B)} 앞`, `🏁 Head to the start ring by ${bname(c.pts[0].B)}`), true);
    return true;
  }
  function stop(msg) { run = null; show(false); if (chip) chip.hidden = true; if (msg) K.toast(msg); }
  function finish() {
    const c = course, m = run.mode, t = run.t, k = c.day + ":" + m, old = st.best[k];
    const par = c.par[m], medal = t <= par[0] ? "gold" : t <= par[1] ? "silver" : t <= par[2] ? "bronze" : null;
    st.runs++; if (!old || t < old) st.best[k] = +t.toFixed(2);
    // 메달은 코스와 방식마다 가장 좋은 것 하나만 센다
    const rank = x => ({ gold: 3, silver: 2, bronze: 1 })[x] || 0, mk = "medal:" + k, before = st[mk] || null;
    if (rank(medal) > rank(before)) { if (before) st.medals[before]--; st.medals[medal]++; st[mk] = medal; }
    save();
    const icon = { gold: "🥇", silver: "🥈", bronze: "🥉" }[medal] || "🏁";
    const xp = { gold: 120, silver: 80, bronze: 50 }[medal] || 20;
    K.rpg.addXP(xp, L("캠퍼스 달리기", "Campus race"));
    K.toast(L(`${icon} 완주! ${fmt(t)} (${modeName(m)})${old && t < old ? " 새 기록!" : ""} +${xp} XP`, `${icon} Finished! ${fmt(t)} (${modeName(m)})${old && t < old ? " New record!" : ""} +${xp} XP`), true);
    K.audio?.tune(medal ? [[523, 0, .15], [659, 120, .15], [784, 240, .15], [1047, 360, .5]] : [[523, 0, .2], [659, 160, .3]]);
    K.emit("race", { medal, mode: m, time: t, best: !old || t < old });
    stop();
  }
  // 고리 색과 크기: 지난 것은 숨기고, 다음 것은 밝게
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), V = new THREE.Vector3(), E = new THREE.Euler();
  function paint() {
    if (!mesh || !course) return;
    const T = K.T, cn = new T.Color("#3df2c4"), cf = new T.Color("#ffd24a"), cl = new T.Color("#5b8bd6"), cs = new T.Color("#ff6a5a");
    course.pts.forEach((p, k) => {
      const nx = course.pts[Math.min(k + 1, N - 1)], pv = course.pts[Math.max(k - 1, 0)];
      const yaw = Math.atan2((nx.x - pv.x), (nx.z - pv.z));
      const sc = !run || k < run.i ? 0 : k === run.i ? 1.15 : .8;
      E.set(0, yaw, 0); Q.setFromEuler(E); S.set(sc, sc, sc); V.set(p.x, K.hAt(p.x, p.z) + RING, p.z);
      mesh.setMatrixAt(k, M.compose(V, Q, S));
      mesh.setColorAt(k, !run ? cl : k === run.i ? (k === 0 ? cs : k === N - 1 ? cf : cn) : cl);
    });
    mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    if (run && course.pts[run.i]) { const p = course.pts[run.i]; beam.position.set(p.x, K.hAt(p.x, p.z) + 15, p.z); }
  }
  function render() {
    if (!chip || !run) return;
    const P = K.player.pos, p = course.pts[run.i], d = p ? Math.round(Math.hypot(p.x - P.x, p.z - P.z)) : 0;
    chip.hidden = false;
    chip.textContent = run.armed ? L(`🏁 출발 고리까지 ${d}m`, `🏁 ${d} m to the start ring`) : `🏁 ${run.i}/${N - 1}  ${fmt(run.t)}  ${d}m`;
  }
  function openCard() {
    const c = build(), card = document.getElementById("card"); if (!card) return;
    if (!c) { K.toast(L("이 캠퍼스는 코스를 만들 건물이 모자라다.", "Not enough buildings here for a course.")); return; }
    const bt = m => st.best[c.day + ":" + m], line = m => {
      const b = bt(m), med = st["medal:" + c.day + ":" + m];
      return `${modeName(m)}: ${b ? fmt(b) : "-"} ${({ gold: "🥇", silver: "🥈", bronze: "🥉" })[med] || ""}  <small>${L("금", "Gold")} ${fmt(c.par[m][0])} / ${L("은", "Silver")} ${fmt(c.par[m][1])} / ${L("동", "Bronze")} ${fmt(c.par[m][2])}</small>`;
    };
    const esc = s => String(s).replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
    card.innerHTML = `<h2>🏁 ${L("오늘의 캠퍼스 달리기", "Today's campus race")}</h2>
      <div class="fact">${esc(c.pts.map(p => bname(p.B)).join(" → "))}<br>${L("직선 거리", "Straight-line length")} ${Math.round(c.len)}m. ${L("고리 여섯 개를 차례로 지나면 된다. 코스는 하루마다 바뀐다.", "Pass all six rings in order. The course changes every day.")}</div>
      <div class="fact">${line("foot")}<br>${line("car")}</div>
      <div class="fact"><small>${L("모은 메달", "Medals")} 🥇${st.medals.gold} 🥈${st.medals.silver} 🥉${st.medals.bronze}</small></div><div class="row"></div>`;
    const row = card.querySelector(".row"), btn = (t, f, ghost) => { const b = document.createElement("button"); b.type = "button"; b.textContent = t; if (ghost) b.className = "ghost"; b.onclick = f; row.append(b); };
    if (run) btn(L("그만 달리기", "Quit race"), () => { K.closeCard(); stop(L("달리기를 멈췄다.", "Race cancelled."));  });
    else btn(L("코스 켜기", "Show the course"), () => { K.closeCard(); arm(); });
    btn(L("닫기", "Close"), () => K.closeCard(), true);
    const c2 = document.createElement("button"); c2.id = "c-close"; c2.hidden = true; c2.onclick = () => K.closeCard(); row.append(c2);
    card.hidden = false;
  }
  K.onBuilt(() => {
    const T = K.T;
    mesh = new T.InstancedMesh(new T.TorusGeometry(RING, .28, 8, 28), new T.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: .85 }), N);
    mesh.frustumCulled = false; mesh.visible = false; mesh.name = "race-rings"; K.scene.add(mesh);
    beam = new T.Mesh(new T.CylinderGeometry(.9, .9, 30, 10, 1, true), new T.MeshBasicMaterial({ color: "#3df2c4", transparent: true, opacity: .22, depthWrite: false, side: T.DoubleSide }));
    beam.visible = false; beam.name = "race-beam"; K.scene.add(beam);
    chip = document.createElement("div"); chip.id = "race-chip"; chip.hidden = true; (document.getElementById("hud") || document.body).append(chip);
    const css = document.createElement("style");
    css.textContent = "#hud #race-chip{position:fixed;left:50%;top:64px;transform:translateX(-50%);z-index:8;padding:7px 14px;border-radius:999px;background:rgba(18,26,38,.9);color:#9ff5dc;font:600 15px/1.2 ui-monospace,Menlo,monospace;pointer-events:none;box-shadow:0 4px 14px rgba(0,0,0,.25)}#hud #race-chip[hidden]{display:none}@media (max-width:700px){#hud #race-chip{top:54px;font-size:13px}}";
    document.head.append(css);
    if (K.fun) K.fun.add({ id: "race", icon: "🏁", t: ["캠퍼스 달리기", "Campus race"], d: ["오늘의 고리 코스, 걷기와 차 기록", "Today's ring course, on foot or by car"], fn: openCard }); else if (K.addButton) K.addButton("race", "🏁", L("캠퍼스 달리기", "Campus race"), openCard);
    (K.helpLines = K.helpLines || []).push(L("🏁 캠퍼스 달리기: 하루마다 바뀌는 고리 코스. 걷기와 차 기록이 따로, 메달은 금 은 동.", "🏁 Campus race: a ring course that changes daily. Separate records on foot and by car, gold, silver and bronze medals."));
  });
  K.onFrame((dt, end) => {
    if (!run || !course) return;
    if (course.day !== day()) return stop(L("날이 바뀌어 코스가 새로 나왔다. 🏁에서 다시 시작하자.", "A new day, a new course. Start again from 🏁."));
    if (!run.armed) {
      run.t += dt;
      if (mode() !== run.mode) return stop(L("달리는 중에 탈것을 바꿔서 이번 기록은 무효.", "You switched between foot and car mid-race, so this run doesn't count."));
      if (run.t > course.par[run.mode][2] * 1.8) return stop(L("시간이 너무 지나 이번 달리기는 끝. 🏁에서 다시 도전!", "Too slow this time. Try again from 🏁!"));
    }
    if (beam) beam.material.opacity = .16 + .08 * Math.sin(performance.now() / 250);
    if (!end || (tick += dt) < .08) return; tick = 0;
    const P = K.player.pos, p = course.pts[run.i];
    const R = K.vehicles?.active ? RING + 2.5 : RING + .6;
    if (Math.hypot(p.x - P.x, p.z - P.z) < R) {
      if (run.armed) { run.armed = false; run.mode = mode(); run.t = 0; K.toast(L(`출발! (${modeName(run.mode)})`, `Go! (${modeName(run.mode)})`), true); K.audio?.blip(660, .2, "square", .08, 990); }
      else K.audio?.blip(880 + run.i * 60, .1, "triangle", .1, 1320);
      run.i++;
      if (run.i >= N) return finish();
      paint();
    }
    render();
  });
  K.race = { course: build, start: arm, stop, open: openCard, get state() { return st; }, get active() { return run; } };
})();
