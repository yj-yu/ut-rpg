/* campus-tales.js: 학교마다 다른 이야기 길(전설, 전통, 명소 따라 걷기)과 학교 명물 찾기. 자료는 content/tales.json(학교마다 다름, 없으면 아무것도 안 함).
   tales.json: {
     "trails": [{ "id", "icon", "n", "intro", "xp", "steps": [{ "at": 자리, "n": 장소 이름, "t": 도착하면 나오는 이야기 }],
                  "quiz": { "q", "o": [보기], "a": 정답 번호(0부터) }, "en": { "n", "intro" } }],
     "finds":  [{ "id", "icon", "n", "d": 설명, "at": 자리, "h": 못 찾았을 때 도감에 뜨는 단서(선택, 없으면 "OO관 근처"), "en": { "n", "d", "h" } }],
     "clubs":  [밴드, 농구, 사진, 보드게임, 과학, 요리 순서로 {"n","d","en":{"n","d"}} 또는 null]  동아리 박람회 천막에 이 학교 실제 동아리 이름을 입힌다.
     "folks":  [{ "id", "icon", "n": 이름, "role": 한 줄 소개, "at": 자리, "lines": [대사 3~5줄], "trail": 이어 줄 이야기 길 id(선택), "find": 귀띔할 명물 id(선택),
                  "after": [그 길을 다 걷고 다시 오면 들려줄 뒷얘기 1~3줄](선택, 없으면 기본 한 줄), "en": { "n", "role", "lines", "after" } }]   이야기 사람: 그 자리에 서 있는 지어낸 인물(실존 인물 금지). 가까이 가면 말을 건다.
   }
   자리(at): {"near":"건물 이름 정규식"} | {"area":"OSM 면 이름 정규식"} | {"poi":"OSM 점 이름 정규식"} | {"spot":"roles.json 명소 id"} | {"c":[x,z]}. 여러 개를 주면 앞에서부터 찾는다.
   이야기 사람은 이어진 길을 걷는 중이면 다음 장소 방향을, 다 걸었으면 뒷얘기를 들려준다(할 말이 생기면 머리 위 노란 점이 다시 뜬다).
   명물은 25m 안에 오면 방향을 알려 주고, 도감의 🧭 단추가 가장 가까운 것의 방향과 거리를 준다. 다시 걷는 길은 XP 절반, 업적은 처음만 센다.
   못 찾은 자리는 건너뛴다(지도가 바뀌어도 깨지지 않게). 이야기 길은 한 번에 하나, 다음 장소에 빛기둥과 미니맵 별(보라). 명물은 작은 보석으로 떠 있고 가까이 가면 줍는다.
   🎮 놀거리 창 칸 "우리 학교 이야기"(K.fun). 저장 "<학교id>.tales.v1" {step:{id:n}, done:{id:1}, act, found:{id:1}, met:{id:t}, heard:{id:t}}.
   API: K.tales {data, state, open(), start(id), places()} . 이벤트 K.emit("tale", {id}) , K.emit("talefind", {id}) .
   campus-funlazy.js가 첫 화면 뒤에 받는다. */
(function () {
  "use strict";
  const K = window.KRPG; if (!K) return;
  const L = (a, b) => I18N.L(a, b), SID = window.SCHOOL.id, KEY = SID + ".tales.v1";
  const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  let S = { step: {}, done: {}, act: null, found: {}, met: {}, heard: {} };
  try { Object.assign(S, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
  let near = {}, DATA = null, TR = [], FD = [], FK = [], beam = null, gems = null, gemList = [], folkMesh = [], tick = 0, busy = false, lastFolk = null;
  const card = () => document.getElementById("card");

  // 자리 찾기
  const cen = p => { let x = 0, z = 0; for (const q of p) { x += q[0]; z += q[1]; } return [x / p.length, z / p.length]; };
  const rx = s => { try { return new RegExp(s); } catch (e) { return null; } };
  function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { let a = seed || 1; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function bestB(re) {
    const all = (K.buildings || []).filter(B => B.b && ((B.b.n && re.test(B.b.n)) || (B.b.en && re.test(B.b.en))));
    if (!all.length) return null;
    const ins = all.filter(B => B.b.in), pool = ins.length ? ins : all, st = (window.SCHOOL.start || [0, 0]);
    pool.sort((a, b) => Math.hypot(a.c[0] - st[0], a.c[1] - st[1]) - Math.hypot(b.c[0] - st[0], b.c[1] - st[1]));
    return pool[0];
  }
  // 이야기 길 자리: {x, z, r, B}. 건물이면 건물 둘레까지 거리로 판정
  function place(at, seed) {
    if (!at) return null;
    const D = K.D || {};
    if (at.near) { const re = rx(at.near), B = re && bestB(re); if (B) return { x: B.c[0], z: B.c[1], r: 12, B }; }
    if (at.area) { const re = rx(at.area), a = re && (D.a || []).find(a => a.n && re.test(a.n)); if (a) { const o = cen(a.p), R = Math.max(...a.p.map(q => Math.hypot(q[0] - o[0], q[1] - o[1]))); return { x: o[0], z: o[1], r: Math.min(90, Math.max(18, R + 6)), A: a }; } }
    if (at.poi) { const re = rx(at.poi), p = re && (D.poi || []).find(p => p.n && re.test(p.n)); if (p) return { x: p.c[0], z: p.c[1], r: 15 }; }
    if (at.spot && K.spots && K.spots[at.spot]) { const c = K.spots[at.spot].c; if (c) return { x: c[0], z: c[1], r: 18 }; }
    if (Array.isArray(at.c)) return { x: at.c[0], z: at.c[1], r: 15 };
    if (Array.isArray(at.any)) { for (const a of at.any) { const p = place(a, seed); if (p) return p; } }
    return null;
  }
  // 명물 자리: 건물이면 건물 밖 빈 땅(씨앗 고정)
  function findSpot(f) {
    const p = place(f.at, f.id); if (!p) return null;
    const r = rng(hash(SID + f.id));
    if (p.B && K.openSpot) { const q = K.openSpot(p.B, r, 3, 9); if (q) return q; }
    // 연못, 호수 같은 물 면이면 가운데 말고 물가(꼭짓점에서 바깥으로 3m)
    if (p.A && /water|pond|reservoir|basin|lake/.test(p.A.t || "") && p.A.p.length > 2) {
      const v = p.A.p[Math.floor(r() * p.A.p.length)], dx = v[0] - p.x, dz = v[1] - p.z, m = Math.hypot(dx, dz) || 1;
      return [v[0] + dx / m * 3, v[1] + dz / m * 3];
    }
    for (let k = 0; k < 12; k++) {
      const a = r() * Math.PI * 2, d = k ? 3 + r() * 8 : 0, x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d;
      if (K.buildingAt && K.buildingAt(x, z, true)) continue;
      if (K.player?.blocked?.(x, z)) continue;
      return [x, z];
    }
    return [p.x, p.z];
  }
  // 명물 단서: 가장 가까운 이름 있는 건물(60m 안)
  function nearName(c) {
    let b = null, bd = 60;
    for (const B of K.buildings || []) { if (!B.b || !B.b.n || !B.c) continue; const d = Math.hypot(B.c[0] - c[0], B.c[1] - c[1]); if (d < bd) { bd = d; b = B; } }
    return b ? L(b.b.n, b.b.en || b.b.n) : "";
  }
  const DIRS = [["북", "north"], ["북동", "northeast"], ["동", "east"], ["남동", "southeast"], ["남", "south"], ["남서", "southwest"], ["서", "west"], ["북서", "northwest"]];
  // 지도 좌표: +x 동, +z 남
  function dirTo(x, z) { const a = Math.atan2(x, -z), k = ((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8; return L(DIRS[k][0], DIRS[k][1]); }
  const gy = (x, z) => (K.groundY ? K.groundY(x, z) : K.hAt ? K.hAt(x, z) : 0);

  function load() {
    fetch("content/tales.json").then(r => r.ok ? r.json() : null).then(j => {
      if (!j) return;
      DATA = I18N.data(j);
      TR = (DATA.trails || []).map(t => Object.assign({}, t, { pts: (t.steps || []).map(s => Object.assign({ p: place(s.at, t.id) }, s)).filter(s => s.p) })).filter(t => t.pts.length);
      FD = (DATA.finds || []).map(f => Object.assign({}, f, { c: findSpot(f) })).filter(f => f.c);
      FD.forEach(f => { f.near = nearName(f.c); });
      FK = (DATA.folks || []).filter(f => f.id && Array.isArray(f.lines) && f.lines.length).map(f => Object.assign({}, f, { c: findSpot(Object.assign({}, f, { id: "folk-" + f.id })) })).filter(f => f.c);
      S.met = S.met || {}; S.heard = S.heard || {};
      build(); hook(); clubs(j.clubs);
    }).catch(e => console.warn("tales", e));
  }

  // 3D: 빛기둥 하나와 명물 보석(InstancedMesh 하나)
  function build() {
    const T = window.THREE; if (!T || !K.scene) return;
    const col = new T.Color((window.SCHOOL.colors && (window.SCHOOL.colors.accent || window.SCHOOL.colors.main)) || "#b48cff");
    beam = new T.Mesh(new T.CylinderGeometry(1.1, 1.1, 60, 10, 1, true), new T.MeshBasicMaterial({ color: 0xb48cff, transparent: true, opacity: .28, depthWrite: false, side: T.DoubleSide }));
    beam.visible = false; beam.renderOrder = 2; K.scene.add(beam);
    if (FD.length) {
      gems = new T.InstancedMesh(new T.OctahedronGeometry(.55, 0), new T.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: .55, roughness: .3, metalness: .2 }), FD.length);
      gems.frustumCulled = false; K.scene.add(gems); placeGems(0);
    }
    if (FK.length) buildFolks(T);
  }
  const M4 = () => new window.THREE.Matrix4();
  function placeGems(t) {
    if (!gems) return;
    const T = window.THREE, m = M4(), q = new T.Quaternion(), s = new T.Vector3(1, 1.4, 1), y = new T.Vector3(0, 1, 0);
    gemList = FD.filter(f => !S.found[f.id]);
    gemList.forEach((f, i) => {
      q.setFromAxisAngle(y, t * 1.6 + i);
      m.compose(new T.Vector3(f.c[0], gy(f.c[0], f.c[1]) + 1.3 + Math.sin(t * 2 + i) * .18, f.c[1]), q, s); gems.setMatrixAt(i, m);
    });
    gems.count = gemList.length; gems.instanceMatrix.needsUpdate = true;
  }

  // 동아리 박람회(campus-clubfair.js) 천막 여섯 동에 이 학교 실제 동아리 이름과 소개를 입힌다. 순서: 밴드, 농구, 사진, 보드게임, 과학, 요리. null이면 그 천막은 그대로
  function clubs(raw) {
    const C = K.clubfair && K.clubfair.CLUBS; if (!Array.isArray(raw) || !Array.isArray(C)) return;
    raw.slice(0, C.length).forEach((o, i) => {
      if (!o || !o.n || !C[i]) return;
      const e = (o.en && typeof o.en === "object") ? o.en : {};
      C[i][2] = o.n; C[i][3] = e.n || o.n; if (o.d) { C[i][4] = o.d; C[i][5] = e.d || o.d; }
    });
  }
  // 이야기 사람: 몸, 머리, 모자, 머리 위 말풍선 표시. 부품마다 InstancedMesh 하나(그리기 호출 넷)
  function buildFolks(T) {
    const n = FK.length, jack = ["#5b6fa8", "#a8664f", "#4f8a74", "#9a7ab8", "#b8944f", "#6a8aa0"], hats = [window.SCHOOL.colors?.main || "#335", window.SCHOOL.colors?.accent || "#fc4"];
    const mk = (g, m) => { const o = new T.InstancedMesh(g, m, n); o.frustumCulled = false; K.scene.add(o); folkMesh.push(o); return o; };
    const body = mk(new T.CylinderGeometry(.26, .34, 1.15, 8), new T.MeshStandardMaterial({ roughness: .8 }));
    const head = mk(new T.SphereGeometry(.22, 10, 8), new T.MeshStandardMaterial({ color: "#e9c4a0", roughness: .7 }));
    const hat = mk(new T.CylinderGeometry(.24, .26, .12, 10), new T.MeshStandardMaterial({ roughness: .6 }));
    const mark = mk(new T.SphereGeometry(.2, 8, 6), new T.MeshBasicMaterial({ color: "#ffd54a" }));
    const m = new T.Matrix4(), q = new T.Quaternion(), one = new T.Vector3(1, 1, 1), up = new T.Vector3(0, 1, 0);
    FK.forEach((f, i) => {
      const y = gy(f.c[0], f.c[1]); q.setFromAxisAngle(up, (hash(f.id) % 628) / 100);
      m.compose(new T.Vector3(f.c[0], y + .62, f.c[1]), q, one); body.setMatrixAt(i, m); body.setColorAt(i, new T.Color(jack[hash(f.id) % jack.length]));
      m.compose(new T.Vector3(f.c[0], y + 1.42, f.c[1]), q, one); head.setMatrixAt(i, m);
      m.compose(new T.Vector3(f.c[0], y + 1.62, f.c[1]), q, one); hat.setMatrixAt(i, m); hat.setColorAt(i, new T.Color(hats[i % 2]));
      f.y = y;
    });
    for (const o of folkMesh) { o.instanceMatrix.needsUpdate = true; if (o.instanceColor) o.instanceColor.needsUpdate = true; }
    placeMarks(0);
  }
  function placeMarks(t) {
    const mark = folkMesh[3]; if (!mark) return;
    const T = window.THREE, m = new T.Matrix4(), q = new T.Quaternion();
    FK.forEach((f, i) => { const s = news(f) ? 1 : 0.001; m.compose(new T.Vector3(f.c[0], f.y + 2.15 + Math.sin(t * 2.5 + i) * .1, f.c[1]), q, new T.Vector3(s, s, s)); mark.setMatrixAt(i, m); });
    mark.instanceMatrix.needsUpdate = true;
  }
  // 이야기 사람이 할 말이 새로 생겼나: 처음 만남, 또는 이어진 이야기 길을 다 걷고 아직 뒷얘기를 못 들음
  const news = f => !S.met[f.id] || !!(f.trail && S.done[f.trail] && !S.heard[f.id]);
  function talkFolk(f) {
    busy = true; let k = 0;
    const first = !S.met[f.id], tl = f.trail && trail(f.trail);
    // 이어진 길을 다 걸었으면 뒷얘기(after)를 먼저, 걷는 중이면 다음 장소 귀띔을 덧붙인다
    if (!first && tl && S.done[tl.id] && !S.heard[f.id]) {
      const af = Array.isArray(f.after) ? f.after : f.after ? [f.after] : [L(`"${tl.n}" 다 걸었다면서요? 그 길 끝에서 본 풍경, 오래 기억날 거예요.`, `I hear you walked all of "${tl.n}". You'll remember the view at the end for a long time.`)];
      S.heard[f.id] = Date.now(); save(); placeMarks(performance.now() / 1000);
      K.rpg && K.rpg.addXP(20, f.n);
      let j = 0;
      const nx = () => show(`${f.icon || "🙂"} ${f.n}`, esc(af[j]), j < af.length - 1 ? [[L("다음", "Next"), () => { j++; nx(); }]] : [[L("고마워요", "Thanks"), () => { busy = false; K.closeCard(); }]]);
      return nx();
    }
    if (!first && tl && S.act === tl.id) {
      const c = cur();
      if (c && c.s) return show(`${f.icon || "🙂"} ${f.n}`, esc(L(`"${tl.n}" 걷는 중이군요. 다음은 ${c.s.n || ""}, 여기서 ${dirTo(c.s.p.x - f.c[0], c.s.p.z - f.c[1])}쪽으로 ${Math.round(Math.hypot(c.s.p.x - f.c[0], c.s.p.z - f.c[1]) / 10) * 10}m쯤이에요.`, `Walking "${tl.n}"? Next is ${c.s.n || ""}, about ${Math.round(Math.hypot(c.s.p.x - f.c[0], c.s.p.z - f.c[1]) / 10) * 10} m ${dirTo(c.s.p.x - f.c[0], c.s.p.z - f.c[1])} of here.`)), [[L("고마워요", "Thanks"), () => { busy = false; K.closeCard(); }]]);
    }
    const step = () => {
      const last = k >= f.lines.length - 1, btns = [];
      if (!last) btns.push([L("다음", "Next"), () => { k++; step(); }]);
      else {
        const t = f.trail && trail(f.trail);
        if (t && !S.done[t.id] && S.act !== t.id) btns.push([L(`"${t.n}" 걸어 보기`, `Walk "${t.n}"`), () => { busy = false; start(t.id); }]);
        btns.push([L("고마워요", "Thanks"), () => { busy = false; K.closeCard(); }]);
      }
      const fd = last && f.find && FD.find(x => x.id === f.find && !S.found[x.id]);
      const hint = fd ? `\n\n💡 ${esc(L(`반짝이는 ${fd.n}, 이 근처 어딘가에 있대요.`, `Somewhere near here: a sparkling ${fd.n}.`))}` : "";
      show(`${f.icon || "🙂"} ${f.n}`, (k === 0 && f.role ? `<i style="opacity:.75">${esc(f.role)}</i>\n` : "") + esc(f.lines[k]) + hint, btns);
    };
    step();
    if (first) {
      S.met[f.id] = Date.now(); save(); placeMarks(performance.now() / 1000);
      K.rpg && K.rpg.addXP(15, f.n); K.emit("talefolk", { id: f.id });
      if (K.achieve && K.achieve.count) try { K.achieve.count("talefolk", 1); } catch (e) {}
    }
  }

  const trail = id => TR.find(t => t.id === id);
  const cur = () => { const t = S.act && trail(S.act); if (!t) return null; const k = S.step[t.id] || 0; return k < t.pts.length ? { t, k, s: t.pts[k] } : { t, k, s: null }; };

  function show(head, body, btns) {
    const c = card(); if (!c) return;
    c.innerHTML = `<h2>${esc(head)}</h2><div class="fact" style="white-space:pre-line">${body}</div><div class="row"></div>`;
    const row = c.querySelector(".row");
    for (const [t, fn] of (btns || [[L("계속", "Continue"), null]])) { const b = document.createElement("button"); b.textContent = t; b.onclick = () => { if (fn) fn(); else K.closeCard(); }; row.append(b); }
    c.hidden = false;
  }

  function start(id) {
    const t = trail(id); if (!t) return;
    S.act = id; if (S.done[id]) S.step[id] = 0; save();
    const c = cur();
    show(`${t.icon || "📜"} ${t.n}`, esc(t.intro || "") + (c && c.s ? `\n\n${esc(L("첫 장소", "First stop"))}: <b>${esc(c.s.n || "")}</b>` : ""), [[L("출발", "Let's go"), null]]);
    K.emit("talestart", { id });
  }
  function arrive(c) {
    const { t, k, s } = c; busy = true;
    S.step[t.id] = k + 1; save();
    K.rpg && K.rpg.addXP(10, s.n || t.n);
    const nx = t.pts[k + 1], last = !nx;
    const go = () => { busy = false; if (last) finish(t); else K.closeCard(); };
    show(`${t.icon || "📜"} ${s.n || t.n}  (${k + 1}/${t.pts.length})`, esc(s.t || "") + (nx ? `\n\n${esc(L("다음", "Next"))}: <b>${esc(nx.n || "")}</b>` : ""), [[last ? L("마무리", "Wrap up") : L("다음 장소로", "Onward"), go]]);
  }
  function finish(t) {
    busy = true;
    const end = bonus => {
      const again = !!S.done[t.id];
      busy = false; S.done[t.id] = 1; S.act = null; save(); placeMarks(performance.now() / 1000);
      // 다시 걷기는 XP 절반, 업적은 처음 걸은 길만 센다
      const xp = again ? Math.round(((t.xp || 60) + bonus) / 2) : (t.xp || 60) + bonus;
      K.rpg && K.rpg.addXP(xp, t.n);
      K.emit("tale", { id: t.id });
      if (!again && K.achieve && K.achieve.count) try { K.achieve.count("tale", 1); } catch (e) {}
      const fk = FK.find(f => f.trail === t.id && S.met[f.id] && !S.heard[f.id]);
      show(`🏅 ${t.n}`, esc(L(`이야기 길을 다 걸었어요. +${xp} XP`, `You walked the whole trail. +${xp} XP`)) + `\n\n${esc(L("이야기 도장", "Story stamps"))}: ${Object.keys(S.done).filter(id => trail(id)).length}/${TR.length}` + (fk ? `\n\n🗣️ ${esc(L(`${fk.n}에게 돌아가면 뒷얘기를 들려준대요.`, `Go back to ${fk.n} for the rest of the story.`))}` : ""), [[L("이야기 목록", "All trails"), open], [L("닫기", "Close"), null]]);
    };
    const qz = t.quiz;
    if (!qz || !qz.q || !Array.isArray(qz.o)) return end(0);
    const c = card(); if (!c) return end(0);
    c.innerHTML = `<h2>❓ ${esc(L("마지막 질문", "One last question"))}</h2><div class="fact">${esc(qz.q)}</div><div class="row" style="flex-direction:column;align-items:stretch"></div>`;
    const row = c.querySelector(".row");
    qz.o.forEach((o, i) => {
      const b = document.createElement("button"); b.textContent = o;
      b.onclick = () => {
        const ok = i === qz.a;
        K.toast(ok ? L("정답! +30 XP", "Correct! +30 XP") : L(`아쉬워요. 정답은 "${qz.o[qz.a]}"`, `Not quite. The answer is "${qz.o[qz.a]}"`), ok);
        end(ok ? 30 : 0);
      };
      row.append(b);
    });
    c.hidden = false;
  }
  function pick(f) {
    S.found[f.id] = Date.now(); save(); placeGems(performance.now() / 1000);
    const n = Object.keys(S.found).filter(id => FD.some(x => x.id === id)).length;
    K.rpg && K.rpg.addXP(12, f.n);
    K.emit("talefind", { id: f.id });
    if (K.achieve && K.achieve.count) try { K.achieve.count("talefind", 1); } catch (e) {}
    const all = n >= FD.length;
    if (all) K.rpg && K.rpg.addXP(100, L("학교 명물 다 찾기", "All campus finds"));
    const c = card();
    const msg = `${f.icon || "💎"} ${esc(f.d || "")}\n\n${esc(L("명물 도감", "Campus finds"))}: ${n}/${FD.length}` + (all ? `\n${esc(L("다 모았어요! +100 XP", "Collection complete! +100 XP"))}` : "");
    if (c && c.hidden) show(f.n, msg); else K.toast(`${f.icon || "💎"} ${f.n}  ${n}/${FD.length}`, true);
  }

  function open() {
    const c = card(); if (!c || !DATA) return;
    const nd = Object.keys(S.done).filter(id => trail(id)).length, nf = FD.filter(f => S.found[f.id]).length;
    let h = `<h2>📜 ${esc(L("우리 학교 이야기", "Our campus stories"))}</h2>`;
    h += `<div class="fact">${esc(L("전설과 전통이 깃든 곳을 이어 걷는 이야기 길이에요. 길을 고르면 다음 장소에 보라색 빛기둥이 서요.", "Story trails that link places full of legends and traditions. Pick one and a purple beam marks the next stop."))}</div>`;
    h += `<div style="font-weight:600;margin:8px 0 4px">${esc(L("이야기 길", "Story trails"))} ${nd}/${TR.length}</div><div class="tl-list" style="display:flex;flex-direction:column;gap:6px"></div>`;
    if (FD.length) {
      h += `<div style="font-weight:600;margin:10px 0 4px">${esc(L("학교 명물 도감", "Campus finds"))} ${nf}/${FD.length}</div><div style="display:flex;flex-wrap:wrap;gap:6px">`;
      for (const f of FD) h += S.found[f.id] ? `<span title="${esc(f.d || "")}" style="padding:3px 8px;border-radius:10px;background:rgba(180,140,255,.18)">${esc((f.icon || "💎") + " " + f.n)}</span>` : `<span style="padding:3px 8px;border-radius:10px;background:rgba(127,127,127,.15);opacity:.8">❔ ${esc(f.h || (f.near ? L(`${f.near} 근처`, `Near ${f.near}`) : L("반짝이는 걸 찾아보세요", "Look for a sparkle")))}</span>`;
      h += `</div>`;
      if (nf < FD.length) h += `<div class="row" style="margin-top:6px"><button type="button" id="tl-hint">🧭 ${esc(L("가장 가까운 명물 방향", "Nearest find"))}</button></div>`;
    }
    if (FK.length) {
      const nm = FK.filter(f => S.met[f.id]).length;
      h += `<div style="font-weight:600;margin:10px 0 4px">${esc(L("만난 이야기 사람", "Story folks met"))} ${nm}/${FK.length}</div><div style="display:flex;flex-wrap:wrap;gap:6px">`;
      for (const f of FK) h += S.met[f.id] ? `<span style="padding:3px 8px;border-radius:10px;background:rgba(255,213,74,.18)">${esc((f.icon || "🙂") + " " + f.n)}</span>` : `<span style="padding:3px 8px;border-radius:10px;background:rgba(127,127,127,.15);opacity:.7">❔ ${esc(L("머리 위 노란 점을 찾아보세요", "Look for a yellow dot overhead"))}</span>`;
      h += `</div>`;
    }
    h += `<div class="row"><button id="tl-close">${esc(L("닫기", "Close"))}</button></div>`;
    c.innerHTML = h;
    const list = c.querySelector(".tl-list");
    for (const t of TR) {
      const k = Math.min(S.step[t.id] || 0, t.pts.length), on = S.act === t.id, dn = S.done[t.id];
      const b = document.createElement("button"); b.type = "button"; b.style.textAlign = "left";
      b.innerHTML = `${esc(t.icon || "📜")} <b>${esc(t.n)}</b> <span style="opacity:.75">${dn ? "✓ " + esc(L("다 걸음", "Done")) : on ? esc(L(`걷는 중 ${k}/${t.pts.length}`, `On it ${k}/${t.pts.length}`)) : esc(L(`장소 ${t.pts.length}곳`, `${t.pts.length} stops`))}</span>`;
      b.onclick = () => start(t.id);
      list.append(b);
    }
    c.querySelector("#tl-close").onclick = K.closeCard;
    const hb = c.querySelector("#tl-hint");
    if (hb) hb.onclick = () => {
      const P = K.player && K.player.pos; if (!P) return;
      let b = null, bd = 1e9; for (const f of FD) if (!S.found[f.id]) { const d = Math.hypot(f.c[0] - P.x, f.c[1] - P.z); if (d < bd) { bd = d; b = f; } }
      if (!b) return;
      const m = Math.round(bd / 10) * 10;
      hb.textContent = "🧭 " + L(`${dirTo(b.c[0] - P.x, b.c[1] - P.z)}쪽 ${m}m` + (b.near ? `, ${b.near} 근처` : ""), `${m} m ${dirTo(b.c[0] - P.x, b.c[1] - P.z)}` + (b.near ? `, near ${b.near}` : ""));
    };
    c.hidden = false;
  }

  function hook() {
    if (K.fun && K.fun.add) K.fun.add({ id: "tales", icon: "📜", cat: "out", t: L("우리 학교 이야기", "Campus stories"), d: L("전설과 전통 따라 걷기, 학교 명물 찾기", "Walk legends and traditions, collect campus finds"),
      badge: () => { const n = TR.filter(t => S.done[t.id]).length; return S.act ? L("걷는 중", "On a trail") : n >= TR.length ? "✓" : `${n}/${TR.length}`; }, fn: open });
    (K.helpLines = K.helpLines || []).push(L("🎮 놀거리의 📜 우리 학교 이야기: 학교 전설과 전통을 따라 걷는 길, 반짝이는 학교 명물 찾기.", "📜 Campus stories in 🎮: trails through school legends and traditions, plus sparkling campus finds."));
    K.tales = { get data() { return DATA; }, state: S, open, start, places: () => ({ trails: TR.map(t => ({ id: t.id, n: t.pts.length, all: (t.steps || []).length })), finds: FD.map(f => ({ id: f.id, c: f.c })), folks: FK.map(f => ({ id: f.id, c: f.c })) }) };
    K.onFrame(() => {
      const P = K.player; if (!P || !P.pos) return;
      const now = performance.now() / 1000;
      if ((tick++ % 3) === 0 && gems && gemList.length) placeGems(now);
      if (tick % 6 === 0 && folkMesh.length) placeMarks(now);
      const c = cur();
      if (beam) {
        if (c && c.s) { const p = c.s.p; beam.visible = true; beam.position.set(p.x, gy(p.x, p.z) + 30, p.z); beam.material.opacity = .22 + Math.sin(now * 3) * .06; }
        else beam.visible = false;
      }
      // Walking discoveries must not interrupt entering, riding or leaving a vehicle.
      // Keep the trail marker and minimap active, but defer proximity interactions.
      if (tick % 8 === 0 && !K.vehicles?.active && !K.vehicles?.transition) {
        const cd = card();
        if (busy && cd && cd.hidden) busy = false; // × 로 카드를 닫아도 멈추지 않게
        if (c && c.s && !busy && cd && cd.hidden) {
          const p = c.s.p, d = p.B && K.distToBuilding ? Math.min(K.distToBuilding(p.B, P.pos.x, P.pos.z), Math.hypot(P.pos.x - p.x, P.pos.z - p.z)) : Math.hypot(P.pos.x - p.x, P.pos.z - p.z);
          if (d < p.r) arrive(c);
        } else if (c && !c.s && !busy && cd && cd.hidden) finish(c.t);
        for (const f of gemList) {
          const d = Math.hypot(P.pos.x - f.c[0], P.pos.z - f.c[1]);
          if (d < 2.6) { pick(f); break; }
          if (d < 25 && !near[f.id] && cd && cd.hidden) { near[f.id] = 1; K.toast(L(`✨ 가까이에서 무언가 반짝여요 (${dirTo(f.c[0] - P.pos.x, f.c[1] - P.pos.z)}쪽)`, `✨ Something sparkles nearby (to the ${dirTo(f.c[0] - P.pos.x, f.c[1] - P.pos.z)})`)); }
        }
        // 이야기 사람: 가까이(3m) 오면 말을 건다. 한 번 얘기한 사람은 10m 멀어졌다 오면 다시
        if (lastFolk && Math.hypot(P.pos.x - lastFolk.c[0], P.pos.z - lastFolk.c[1]) > 10) lastFolk = null;
        if (!busy && !lastFolk && cd && cd.hidden && !(K.vehicles && K.vehicles.active)) for (const f of FK) if (Math.hypot(P.pos.x - f.c[0], P.pos.z - f.c[1]) < 3) { lastFolk = f; talkFolk(f); break; }
      }
      // 미니맵에 다음 장소(보라 별)
      const cv = document.getElementById("mini");
      if (!c || !c.s || !cv || !P.cam) return;
      const g = cv.getContext("2d"), W = cv.width, k = W / 2 / 240;
      let dx = (c.s.p.x - P.pos.x) * k, dz = (c.s.p.z - P.pos.z) * k; const m = Math.hypot(dx, dz), lim = W / 2 - 10;
      if (m > lim) { dx *= lim / m; dz *= lim / m; }
      g.save(); g.translate(W / 2, W / 2); g.rotate(P.cam.yaw);
      g.fillStyle = "#b48cff"; g.strokeStyle = "#4b2a8a"; g.lineWidth = 1.5;
      g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, rr = i % 2 ? 3 : 7; g.lineTo(dx + Math.cos(a) * rr, dz + Math.sin(a) * rr); } g.closePath(); g.fill(); g.stroke();
      g.restore();
    });
  }

  K.onBuilt(() => setTimeout(load, 1200));
})();
