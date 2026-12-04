/* campus-walktogether.js: 같이 걷기. 같은 방 사람과 8m 안에서 둘 다 걷고 있으면 함께 걸은 거리가 쌓인다(내 화면에서만 잰다, 서버 일 없음).
   30m에서 "나란히 걷는 중" 알림 한 번, 200m가 되면 10XP(하루 3번)와 채팅 창에 한 줄. 차를 타면 세지 않는다.
   저장 "<학교id>.walktogether" {day, n, m(모두 걸은 거리)} . API: K.walkTogether {with(id), total} */
window.KRPG.onBuilt(K => {
  "use strict";
  const L = (a, b) => I18N.L(a, b), S = window.SCHOOL || { id: "kaist" };
  const KEY = S.id + ".walktogether", today = () => new Date().toISOString().slice(0, 10), GOAL = 200;
  const load = () => { let o = {}; try { o = JSON.parse(localStorage.getItem(KEY) || "{}"); } catch (e) {} if (o.day !== today()) o = { day: today(), n: 0, m: o.m || 0 }; return o; };
  const save = o => { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} };
  const net = () => (K.net && K.net.online ? K.net : null);
  const W = new Map(); // id → {m, last:[x,z], said, k(다음 이정표 번호), places}
  // 200m 뒤에도 500m, 1km 이정표를 이어 가고, 함께 지나온 건물 이름을 모아 이정표마다 한 줄로 남긴다. 사람별 누적은 o.pairs {이름: m}.
  const MARKS = [GOAL, 500, 1000];
  const fmtM = m => m >= 1000 ? (m / 1000).toFixed(1) + "km" : Math.round(m) + "m";
  const bname = B => (I18N.lang === "en" && B.b.en) || B.b.n || "";
  function near(P) { let best = null, bd = 30; for (const B of K.buildings || []) { if (!B || !B.b || !B.b.n || !B.c) continue; const d = Math.hypot(B.c[0] - P.x, B.c[1] - P.z); if (d < bd) { bd = d; best = B; } } return best ? bname(best) : ""; }
  let mx = null, mz = null, acc = 0;
  K.onFrame(dt => {
    if ((acc += dt) < 1) return; const step = acc; acc = 0;
    const n = net(), P = K.player && K.player.pos; if (!n || !P) { mx = null; return; }
    const moved = mx === null ? 0 : Math.hypot(P.x - mx, P.z - mz); mx = P.x; mz = P.z;
    const walking = moved > .6 * step && moved < 9 * step && !(K.vehicles && K.vehicles.active);
    for (const id of W.keys()) if (!n.peers.has(id)) W.delete(id);
    let here = null;
    for (const [id, peer] of n.peers) {
      const q = peer && peer.position; if (!q) continue;
      let w = W.get(id); if (!w) W.set(id, w = { m: 0, last: [q.x, q.z], said: false, k: 0, places: [] });
      const pm = Math.hypot(q.x - w.last[0], q.z - w.last[1]); w.last = [q.x, q.z];
      if (!walking || w.k >= MARKS.length || pm < .6 * step || pm > 9 * step || Math.hypot(q.x - P.x, q.z - P.z) > 8) continue;
      w.m += moved;
      if (here === null) here = near(P);
      if (here && !w.places.includes(here)) { w.places.push(here); if (w.places.length > 8) w.places.shift(); }
      const name = String(peer.name || L("친구", "friend")).slice(0, 20);
      if (!w.said && w.m >= 30) { w.said = true; K.toast(L(`👣 ${name}님과 나란히 걷는 중`, `👣 Walking side by side with ${name}`)); }
      if (w.m >= MARKS[w.k]) {
        const mark = MARKS[w.k], gain = mark - (w.k ? MARKS[w.k - 1] : 0); w.k++;
        const o = load(); o.m += gain; o.pairs = o.pairs || {}; o.pairs[name] = (o.pairs[name] || 0) + gain;
        const keys = Object.keys(o.pairs); if (keys.length > 30) delete o.pairs[keys[0]];
        if (mark === GOAL && o.n < 3) { o.n++; K.rpg && K.rpg.addXP(10, L("같이 걷기", "Walked together")); }
        if (mark === 1000) K.rpg && K.rpg.addXP(5, L("같이 1km 산책", "A 1 km walk together"));
        save(o);
        const via = w.places.length ? L(` (${w.places.slice(-4).join(", ")} 지나옴)`, ` (past ${w.places.slice(-4).join(", ")})`) : "";
        const msg = L(`👣 ${name}님과 같이 ${fmtM(mark)}를 걸었어요${via}`, `👣 You walked ${fmtM(mark)} together with ${name}${via}`);
        K.toast(msg + (o.pairs[name] > mark ? L(`, 함께 걸은 길 모두 ${fmtM(o.pairs[name])}`, `. ${fmtM(o.pairs[name])} together in all`) : "")); K.chat?.sys?.(msg); K.audio?.tune?.([[523, 0, .08], [659, 90, .08], [784, 180, .2]]);
        w.places = w.places.slice(-1);
      }
    }
  });
  K.on("netStatus", st => { if (st && st.state !== "online") { W.clear(); mx = null; } });
  K.walkTogether = { with: id => (W.get(id) || { m: 0 }).m, places: id => (W.get(id) || { places: [] }).places.slice(), get total() { return load().m; }, get pairs() { return { ...(load().pairs || {}) }; } };
  (K.helpLines = K.helpLines || []).push(L("👣 같은 방 사람과 8m 안에서 같이 200m를 걸으면 같이 걷기 보너스. 500m, 1km까지 이어 걸으면 함께 지나온 건물이 남는다.", "👣 Walk 200 m within 8 m of someone in your room for a walking-together bonus. Keep going to 500 m and 1 km and the buildings you passed together are noted."));
});
