/* campus-raceghost.js: 달리기 유령. 🏁 캠퍼스 달리기(campus-race.js)에서 내 최고 기록 때의 길을 0.2초마다 적어 두었다가,
   같은 날 같은 방식(걷기, 차)으로 다시 달리면 그 길을 따라 반투명한 '최고 기록의 나'가 함께 달린다.
   유령은 캡슐 하나(반투명, 그림자 없음, 그리기 호출 1번). 위에 차이(앞섬, 뒤짐 초)를 작게 보여 준다. campus-race.js는 고치지 않고 K.race.active와 "race" 이벤트만 본다.
   저장 "<학교id>.raceghost" {"날짜:방식": [[x, z], ...]} (오늘 것만 남김) . API: K.raceghost {mesh, has(mode), state} . */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".raceghost", DT = .2;
  const today = () => new Date().toDateString();
  let st = {}; try { st = JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) {}
  const save = () => { try { const d = today(), o = {}; for (const k in st) if (k.startsWith(d)) o[k] = st[k]; st = o; localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let ghost = null, tag = null, rec = null, acc = 0, cur = null;
  const keyOf = m => today() + ":" + m;
  K.onBuilt(() => {
    const T = K.T; ghost = new T.Mesh(new T.CapsuleGeometry(.32, 1.0, 4, 10), new T.MeshBasicMaterial({ color: "#9fe3ff", transparent: true, opacity: .35, depthWrite: false })); ghost.visible = false; ghost.name = "race-ghost"; K.scene.add(ghost);
    tag = document.createElement("div"); tag.id = "raceghost-tag"; tag.hidden = true; document.body.append(tag);
    const css = document.createElement("style"); css.textContent = "#raceghost-tag{position:fixed;left:50%;top:104px;transform:translateX(-50%);z-index:8;padding:4px 10px;border-radius:999px;background:rgba(18,26,38,.8);color:#9fe3ff;font:600 13px/1.2 ui-monospace,Menlo,monospace;pointer-events:none}#raceghost-tag[hidden]{display:none}@media (max-width:700px){#raceghost-tag{top:88px}}";
    document.head.append(css);
  });
  K.on("race", e => { if (rec && e && e.best && rec.mode === e.mode && rec.pts.length > 2) { st[keyOf(e.mode)] = rec.pts; save(); K.toast(L("👻 이 기록이 유령이 되어 다음 판에 같이 달린다", "👻 This run becomes your ghost for the next try")); } rec = null; });
  K.onFrame(dt => {
    if (!ghost) return; const run = K.race && K.race.active;
    if (!run || run.armed || !run.mode) { if (ghost.visible) { ghost.visible = false; tag.hidden = true; } if (!run) rec = null; cur = null; return; }
    const P = K.player.pos;
    if (!rec || rec.mode !== run.mode || run.t < rec.t0) { rec = { mode: run.mode, pts: [[+P.x.toFixed(1), +P.z.toFixed(1)]], t0: run.t }; acc = 0; cur = st[keyOf(run.mode)] || null; }
    acc += dt; if (acc >= DT && rec.pts.length < 1500) { acc -= DT; rec.pts.push([+P.x.toFixed(1), +P.z.toFixed(1)]); }
    if (!cur) return;
    const f = run.t / DT, i = Math.min(cur.length - 1, Math.floor(f)), j = Math.min(cur.length - 1, i + 1), u = f - Math.floor(f);
    const gx = cur[i][0] + (cur[j][0] - cur[i][0]) * u, gz = cur[i][1] + (cur[j][1] - cur[i][1]) * u;
    ghost.position.set(gx, K.hAt(gx, gz) + .85, gz); ghost.visible = true;
    // 앞섬/뒤짐: 유령 길에서 지금 내 자리와 가장 가까운 점의 시각과 비교(앞뒤 40점만 본다)
    let bi = 0, bd = 1e9; const lo = Math.max(0, Math.floor(f) - 40), hi = Math.min(cur.length - 1, Math.floor(f) + 40);
    for (let k = lo; k <= hi; k++) { const d = (cur[k][0] - P.x) ** 2 + (cur[k][1] - P.z) ** 2; if (d < bd) { bd = d; bi = k; } }
    const diff = run.t - bi * DT; tag.hidden = false; tag.textContent = diff <= 0 ? L(`👻 최고보다 ${(-diff).toFixed(1)}초 앞섬`, `👻 ${(-diff).toFixed(1)}s ahead of your best`) : L(`👻 최고보다 ${diff.toFixed(1)}초 뒤짐`, `👻 ${diff.toFixed(1)}s behind your best`);
  });
  K.raceghost = { has: m => !!st[keyOf(m || "foot")], get mesh() { return ghost; }, get state() { return st; }, get rec() { return rec; } };
})();
