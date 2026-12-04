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
  const W = new Map(); // id → {m, last:[x,z], said, done}
  let mx = null, mz = null, acc = 0;
  K.onFrame(dt => {
    if ((acc += dt) < 1) return; const step = acc; acc = 0;
    const n = net(), P = K.player && K.player.pos; if (!n || !P) { mx = null; return; }
    const moved = mx === null ? 0 : Math.hypot(P.x - mx, P.z - mz); mx = P.x; mz = P.z;
    const walking = moved > .6 * step && moved < 9 * step && !(K.vehicles && K.vehicles.active);
    for (const id of W.keys()) if (!n.peers.has(id)) W.delete(id);
    for (const [id, peer] of n.peers) {
      const q = peer && peer.position; if (!q) continue;
      let w = W.get(id); if (!w) W.set(id, w = { m: 0, last: [q.x, q.z], said: false, done: false });
      const pm = Math.hypot(q.x - w.last[0], q.z - w.last[1]); w.last = [q.x, q.z];
      if (!walking || w.done || pm < .6 * step || pm > 9 * step || Math.hypot(q.x - P.x, q.z - P.z) > 8) continue;
      w.m += moved;
      const name = String(peer.name || L("친구", "friend")).slice(0, 20);
      if (!w.said && w.m >= 30) { w.said = true; K.toast(L(`👣 ${name}님과 나란히 걷는 중`, `👣 Walking side by side with ${name}`)); }
      if (w.m >= GOAL) {
        w.done = true; const o = load(); o.m += GOAL;
        if (o.n < 3) { o.n++; K.rpg && K.rpg.addXP(10, L("같이 걷기", "Walked together")); }
        save(o);
        const msg = L(`👣 ${name}님과 같이 ${GOAL}m를 걸었어요`, `👣 You walked ${GOAL} m together with ${name}`);
        K.toast(msg); K.chat?.sys?.(msg); K.audio?.tune?.([[523, 0, .08], [659, 90, .08], [784, 180, .2]]);
      }
    }
  });
  K.on("netStatus", st => { if (st && st.state !== "online") { W.clear(); mx = null; } });
  K.walkTogether = { with: id => (W.get(id) || { m: 0 }).m, get total() { return load().m; } };
  (K.helpLines = K.helpLines || []).push(L("👣 같은 방 사람과 8m 안에서 같이 200m를 걸으면 같이 걷기 보너스.", "👣 Walk 200 m within 8 m of someone in your room for a walking-together bonus."));
});
