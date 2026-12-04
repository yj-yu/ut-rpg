/* campus-timecapsule.js: 캠퍼스 타임캡슐. 아무 데서나 미래의 나에게 쪽지(80자)를 써서 그 자리에 묻는다. 7일 뒤(실제 날짜)부터 그 자리에 가서 E로 열 수 있다.
   묻은 자리에는 작은 은빛 캡슐이 땅 위로 살짝 보인다(캡슐 하나 InstancedMesh, 최대 5개, 그리기 호출 1번, 80m 밖 숨김).
   열면 쪽지를 다시 보여 주고 지난 날수만큼 XP(최대 150), 코인 2개. 쪽지는 이 기기에만 저장되고 아무 데도 보내지 않는다.
   저장 "<학교id>.capsule" {list:[{x,z,t,msg}], opened} . API: K.capsule {open(), bury(msg), dig(i), state, DAYS} . 이벤트 K.emit("capsule", {days}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".capsule", DAYS = 7, MAX = 5, DAY = 864e5;
  let st = { list: [], opened: 0 }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let mesh = null, tick = 0;
  function sync() {
    if (!mesh) return; const M = new K.T.Matrix4(), Q = new K.T.Quaternion().setFromEuler(new K.T.Euler(.5, 0, .3));
    st.list.forEach((c, i) => { M.compose(new K.T.Vector3(c.x, K.hAt(c.x, c.z) + .12, c.z), Q, new K.T.Vector3(1, 1, 1)); mesh.setMatrixAt(i, M); });
    mesh.count = st.list.length; mesh.instanceMatrix.needsUpdate = true; mesh.computeBoundingSphere && mesh.computeBoundingSphere();
  }
  const nearest = () => { const P = K.player.pos; let b = -1, bd = 3; st.list.forEach((c, i) => { const d = Math.hypot(P.x - c.x, P.z - c.z); if (d < bd) { bd = d; b = i; } }); return b; };
  const ready = c => Date.now() - c.t >= DAYS * DAY;
  function bury(msg) {
    msg = String(msg || "").trim().slice(0, 80); if (!msg) return false;
    if (st.list.length >= MAX) { K.toast(L(`⏳ 캡슐은 ${MAX}개까지 묻을 수 있다. 먼저 하나를 열자.`, `⏳ You can bury up to ${MAX} capsules. Open one first.`)); return false; }
    if (K.inside || (K.vehicles && K.vehicles.active)) { K.toast(L("⏳ 밖에서, 차에서 내려 묻자.", "⏳ Bury it outside, on foot.")); return false; }
    const P = K.player.pos; st.list.push({ x: +P.x.toFixed(1), z: +P.z.toFixed(1), t: Date.now(), msg }); save(); sync();
    K.toast(L(`⏳ 타임캡슐을 묻었다. ${DAYS}일 뒤에 여기서 열 수 있다.`, `⏳ Capsule buried. Come back here in ${DAYS} days to open it.`), true);
    K.audio?.tune?.([[392, 0, .1], [330, 120, .2]]); return true;
  }
  function dig(i) {
    const c = st.list[i]; if (!c) return null;
    if (!ready(c)) { const left = Math.ceil((c.t + DAYS * DAY - Date.now()) / DAY); K.toast(L(`⏳ 아직 ${left}일 남았다.`, `⏳ ${left} more day${left > 1 ? "s" : ""} to go.`)); return null; }
    const days = Math.floor((Date.now() - c.t) / DAY), xp = Math.min(150, 40 + days * 5);
    st.list.splice(i, 1); st.opened++; save(); sync(); K.rpg.addXP(xp, L("타임캡슐", "Time capsule")); K.gacha?.give(2);
    const card = document.getElementById("card");
    if (card) { card.innerHTML = `<h2>⏳ ${L(`${days}일 전의 나에게서`, `From you, ${days} days ago`)}</h2><div class="fact tc-msg"></div><p>${L(`+${xp} XP, 코인 2개`, `+${xp} XP, 2 coins`)}</p><div class="row"><button type="button" id="c-close">${L("닫기", "Close")}</button></div>`; card.querySelector(".tc-msg").textContent = c.msg; card.querySelector("#c-close").onclick = () => K.closeCard(); card.hidden = false; }
    K.emit("capsule", { days }); return c;
  }
  function open() {
    const card = document.getElementById("card"); if (!card) return;
    const i = nearest(); if (i >= 0 && ready(st.list[i])) { dig(i); return; }
    const P = K.player.pos, rows = st.list.map(c => { const d = Math.round(Math.hypot(P.x - c.x, P.z - c.z)), left = Math.ceil((c.t + DAYS * DAY - Date.now()) / DAY); return `<li>${new Date(c.t).toLocaleDateString(I18N.lang === "en" ? "en" : "ko")}, ${left > 0 ? L(`${left}일 남음`, `${left} days left`) : L("열 수 있음", "Ready")}, ${L(`여기서 ${d}m`, `${d} m away`)}</li>`; }).join("");
    card.innerHTML = `<h2>⏳ ${L("캠퍼스 타임캡슐", "Campus time capsule")}</h2><div class="fact">${L(`지금 서 있는 자리에 미래의 나에게 쪽지를 묻는다. ${DAYS}일 뒤부터 여기 와서 열 수 있다. 쪽지는 이 기기에만 남는다.`, `Bury a note to future you right where you stand. You can dig it up here after ${DAYS} days. The note stays on this device only.`)}</div><textarea id="tc-in" maxlength="80" rows="3" style="width:100%;box-sizing:border-box;border-radius:8px;padding:8px;font:inherit"></textarea><ul class="tc-list" style="font-size:12.5px;opacity:.85;padding-left:18px;margin:6px 0">${rows}</ul><div class="row"></div>`;
    const ta = card.querySelector("#tc-in"); ta.placeholder = L("예: 이번 학기 끝나면 꼭 바다 보러 가기", "e.g. Go see the sea when this semester ends");
    ta.addEventListener("keydown", e => e.stopPropagation());
    const row = card.querySelector(".row");
    const b = document.createElement("button"); b.type = "button"; b.textContent = L("여기에 묻기", "Bury here"); b.onclick = () => { if (bury(ta.value)) K.closeCard(); }; row.append(b);
    const c = document.createElement("button"); c.type = "button"; c.id = "c-close"; c.textContent = L("닫기", "Close"); c.onclick = () => K.closeCard(); row.append(c);
    card.hidden = false;
  }
  K.onBuilt(() => {
    const T = K.T; mesh = new T.InstancedMesh(new T.CapsuleGeometry(.12, .3, 4, 8), new T.MeshStandardMaterial({ color: "#c9d2dc", metalness: .8, roughness: .3 }), MAX); mesh.count = 0; mesh.name = "time-capsules"; K.scene.add(mesh); sync();
    if (K.fun) K.fun.add({ id: "capsule", icon: "⏳", t: ["타임캡슐", "Time capsule"], d: [`미래의 나에게 쪽지, ${DAYS}일 뒤 그 자리에서 열기`, `A note to future you, open it there in ${DAYS} days`], cat: "grow", fn: open, badge: () => { const n = st.list.filter(ready).length; return n ? L(`${n}개 열림`, `${n} ready`) : ""; } });
    (K.helpLines = K.helpLines || []).push(L("⏳ 타임캡슐: 🎮 놀거리에서 쪽지를 묻고, 일주일 뒤 그 자리에서 E로 연다.", "⏳ Time capsule: bury a note from 🎮 Play, then press E on the spot a week later."));
  });
  K.on("act", () => { const i = nearest(); if (i >= 0 && !(K.vehicles && K.vehicles.active)) open(); });
  K.onFrame(dt => { if (!mesh || !st.list.length || (tick += dt) < .5) return; tick = 0; const P = K.player.pos; mesh.visible = st.list.some(c => Math.hypot(P.x - c.x, P.z - c.z) < 80); });
  K.capsule = { open, bury, dig, get state() { return st; }, DAYS };
})();
