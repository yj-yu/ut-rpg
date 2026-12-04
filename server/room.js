import "./fleet-specs.js";
const randomUUID = () => crypto.randomUUID();

const capacity = 16, resumeWindow = 30_000;
const carId = s => typeof s === "string" && /^car-(?:0|[1-9]\d?)$/.test(s) && Number(s.slice(4)) < 96;
const types = new Set([...Object.keys(globalThis.FleetSpecs), "shuttle", "sedan", "compact", "suv", "patrol", "taxi"]);
const between = (v, a, b) => Number.isFinite(v) && v >= a && v <= b;
const record = v => v !== null && typeof v === "object" && !Array.isArray(v);

// 학교마다 지도 크기가 달라 넉넉한 범위로 둔다(campus.json bounds는 대개 ±3km 안)
function onMap(x,z,margin=0) {
  return between(x,-6000-margin,6000+margin) && between(z,-6000-margin,6000+margin);
}

function transform(m) {
  if (!onMap(m.x,m.z) || !between(m.y, -200, 1000)
      || !Number.isFinite(m.yaw) || !between(m.speed ?? 0, -100, 100)) return null;
  return { x: m.x, y: m.y, z: m.z, yaw: Math.atan2(Math.sin(m.yaw), Math.cos(m.yaw)), speed: m.speed ?? 0 };
}

function vehicleHp(n) {
  return Number.isInteger(n) && n >= 0 && n <= 600 ? n : null;
}

// Packed rows match the client simulation's fixed actor lists. Reject a partial
// frame as a whole so a promoted host never starts with mismatched actor indices.
const groups = { people: [160, 16, 15], birds: [192, 14, 6], cars: [96, 14, 7] };
const birdModes = new Set(["patrol","chase","rest","return"]);
const carModes = new Set(["parked","traffic","skidding","rejoining","boarding","player","coasting","wreck","patrol"]);
const flag = v => v === 0 || v === 1;
function actorValues(group, r) {
  if (!onMap(r[0],r[2],10) || !between(r[1],-200,1000)
      || !between(r[4],0,group === "cars" ? 600 : 100)) return false;
  switch (group) {
  case "people":
    return flag(r[6]) && between(r[7],0,30) && between(r[8],0,1) && between(r[9],-1,1)
      && between(r[10],0,30) && between(r[11],0,2) && between(r[12],0,30) && between(r[13],0,2) && between(r[14],-4,4);
  case "birds":
    // Route stations can start before zero and the rest timer can cross zero on wake-up.
    return birdModes.has(r[6]) && flag(r[7]) && flag(r[8]) && between(r[9],-2,2) && between(r[10],0,2)
      && between(r[11],0,1) && between(r[12],0,1) && between(r[13],-1,30);
  case "cars":
    // Optional model-specific pose: Roadster height in metres or the SL roof switch.
    return (r.length===14 || between(r[14],0,42)) && between(r[6],-100,100) && carModes.has(r[7]) && flag(r[8]) && between(r[9],0,1)
      && Number.isInteger(r[10]) && between(r[10],0,10) && between(r[11],0,60);
  }
}
function worldFrame(frame) {
  if (!record(frame) || !Array.isArray(frame.pond) || frame.pond.length !== 6) return null;
  const simple = v => Number.isFinite(v) && Math.abs(v) <= 1e8;
  const label = v => typeof v === "string" && v.length <= 48;
  for (const [key, [cap, size, tag]] of Object.entries(groups)) {
    const rows = frame[key];
    if (!Array.isArray(rows) || rows.length > cap) return null;
    for (const row of rows) {
      if (!Array.isArray(row) || (row.length !== size && !(key==="cars" && row.length===15)) || !row.every((v, i) => i === tag ? label(v) : simple(v))
          || !actorValues(key,row)) return null;
    }
  }
  if (!frame.pond.every((v, i) => i === 1 ? label(v) : simple(v))
      || !between(frame.pond[0],0,30) || !between(frame.pond[2],0,100) || !between(frame.pond[3],0,100)
      || !flag(frame.pond[4]) || !flag(frame.pond[5])) return null;
  const world = { people: frame.people, birds: frame.birds, cars: frame.cars, pond: frame.pond };
  if (frame.birdAlerts !== undefined) {
    if (!Array.isArray(frame.birdAlerts) || frame.birdAlerts.length > 32) return null;
    const districts = new Set();
    for (const alert of frame.birdAlerts) {
      if (!Array.isArray(alert) || alert.length !== 3) return null;
      const [district, remaining, player] = alert;
      if (!Number.isInteger(district) || !between(district,1,32) || districts.has(district)
          || !between(remaining,0,18) || !label(player)) return null;
      districts.add(district);
    }
    world.birdAlerts = frame.birdAlerts;
  }
  return world;
}

function canStrike(a, b, now) {
  if (!a?.pose || !b?.pose || !a.hp || !b.hp || a.pose.vehicle || b.pose.vehicle) return false;
  // An idle defender can stay at the same position without sending poses.
  if (now - a.poseTime > 2500) return false;
  const dx = b.pose.x - a.pose.x, dz = b.pose.z - a.pose.z, distance = Math.hypot(dx, dz);
  const towards = dx * Math.sin(a.pose.yaw) + dz * Math.cos(a.pose.yaw);
  return distance <= 1.85 && Math.abs(a.pose.y - b.pose.y) <= 1.7 && (distance <= .15 || towards >= .38 * distance);
}

// Only the elected host advances the shared campus simulation. The room owns
// membership, vehicle reservations and human-vs-human hits across host changes.
// 끝말잇기: 앞 낱말 끝 글자로 시작하면 이어진다. 한글은 두음법칙(ㄹ→ㄴ,ㅇ / ㄴ→ㅇ)도 받는다. 영어는 끝 알파벳.
const WC_Y = new Set([2, 3, 6, 7, 12, 17, 20]);
export function wcHeads(word) {
  const ch = word[word.length - 1], c = ch.charCodeAt(0) - 0xac00, out = new Set([ch]);
  if (c < 0 || c > 11171) return out;
  const cho = Math.floor(c / 588), jung = Math.floor(c % 588 / 28), jong = c % 28, mk = k => String.fromCharCode(0xac00 + (k * 21 + jung) * 28 + jong);
  if (cho === 5) out.add(mk(WC_Y.has(jung) ? 11 : 2));
  if (cho === 2 && WC_Y.has(jung)) out.add(mk(11));
  return out;
}
export function wcWord(w) { w = typeof w === "string" ? w.trim().toLowerCase() : ""; return /^[가-힣]{2,8}$/.test(w) || /^[a-z]{3,14}$/.test(w) ? w : ""; }

export class Room {
  constructor() {
    this.peers = new Map();
    this.tokens = new Map();
    this.host = null;
    this.world = null;
    this.claims = new Map();
  }
  tagOn(now) { return !!this.tag && now < this.tag.until; }
  dashOn(now) { return !!this.dash && now < this.dash.until; }
  ballDrop(why) {
    const b = this.ball; this.ball = null;
    const t = this.peers.get(b.to);
    this.broadcast({ t: "social", kind: "ball", drop: true, by: b.to, name: t ? t.name : "", combo: b.combo, score: b.score, why, ids: [...b.ids].slice(0, 30) });
  }
  pollEnd() {
    const o = this.poll; this.poll = null;
    const counts = o.opts.map((_, i) => [...o.votes.values()].filter(v => v === i).length), top = Math.max(...counts);
    const tied = counts.map((c, i) => c === top ? i : -1).filter(i => i >= 0), win = tied[Math.floor(Math.random() * tied.length)];
    this.broadcast({ t: "social", kind: "poll", done: true, counts, win, opts: o.opts, name: o.name });
  }
  wcEnd() {
    const w = this.wc; this.wc = null;
    this.broadcast({ t: "social", kind: "wc", done: true, n: w.n, by: w.by, last: w.last, ids: [...w.ids].slice(0, 30) });
  }
  oxOn(now) { return !!this.ox && now < this.ox.until; }
  oxMsg(now, extra = {}) { const o = this.ox; return { t: "social", kind: "ox", by: o.by, name: o.name, q: o.q, x: o.x, z: o.z, left: Math.max(0, o.until - now), ...extra }; }
  oxJudge(now) {
    // 다 같이 OX: 끝나는 순간 각자 선 자리로 가른다. O 동그라미(출제자 왼쪽 7m)와 X 동그라미(오른쪽 7m), 반지름 5m. 출제자는 빠진다.
    const o = this.ox; this.ox = null; const right = [], wrong = [], ids = [];
    for (const p of this.peers.values()) {
      if (p.id === o.by || !p.pose || p.pose.vehicle) continue;
      const inO = Math.hypot(p.pose.x - (o.x - 7), p.pose.z - o.z) <= 5, inX = Math.hypot(p.pose.x - (o.x + 7), p.pose.z - o.z) <= 5;
      if (!inO && !inX) continue;
      if (inO === o.ok) { right.push(p.name); ids.push(p.id); } else wrong.push(p.name);
    }
    const extra = {}, set = this.oxSet;
    if (set && o.set) {
      // 골든벨: 첫 문제를 맞힌 사람이 살아남고, 그 뒤로 한 번이라도 틀리거나 동그라미 밖이면 탈락. 다섯 문제 또는 모두 탈락하면 끝.
      set.round++;
      // 패자 부활: 2문제부터 살아 있던 사람이 모두 틀리면 아무도 탈락하지 않는다(그 판만, 마지막 문제는 빼고).
      const keep = set.round === 1 ? ids : ids.filter(id => set.alive.has(id));
      const revive = set.round > 1 && set.round < set.of && !keep.length && set.alive.size > 0;
      if (!revive) set.alive = new Set(keep); else extra.revive = true;
      for (const id of ids) { const q = this.peers.get(id); if (q) set.names.set(id, q.name); }
      const final = set.round >= set.of || !set.alive.size;
      Object.assign(extra, { series: true, round: set.round, of: set.of, alive: [...set.alive].map(id => set.names.get(id) || "?").slice(0, 20), aliveIds: [...set.alive].slice(0, 30), final });
      if (final) this.oxSet = null; else set.wait = now + 20000;
    }
    this.broadcast({ t: "social", kind: "ox", done: true, ok: o.ok, real: o.real, by: o.by, right: right.slice(0, 20), wrong: wrong.slice(0, 20), ids, left: 0, ...extra });
  }
  treasureOn(now) { return !!this.treasure && now < this.treasure.until; }
  balloonOn(now) { return !!this.balloon && now < this.balloon.until && this.balloon.popped.some(x => !x); }
  balloonMsg(now, extra = {}) { const b = this.balloon; return { t: "social", kind: "balloons", pts: b.pts, popped: b.popped.map(x => x ? 1 : 0), left: Math.max(0, b.until - now), wave: b.wave || 1, waves: 3, ...extra }; }
  broadcast(message, except = null) {
    for (const p of this.peers.values()) if (p !== except) p.send(message);
  }
  players() {
    return [...this.peers.values()].filter(p => p.pose).map(p => ({ ...p.pose, id: p.id, name: p.name, hp: p.hp, look: p.look || [], home: p.home || "" }));
  }
  state() {
    return { t: "state", players: this.players(), host: this.host, claims: Object.fromEntries(this.claims) };
  }
  join(send, name, resume, now, supersede) {
    this.prune(now);
    let p = this.tokens.get(resume);
    if (this.peers.size >= capacity && !p?.send) return null;
    if (p?.send) {
      // TCP can leave an old mobile socket half-open after the browser reconnects.
      // Transfer its identity before the next heartbeat can expel the new connection.
      p.supersede?.(); this.release(p); p.pose = null;
      this.tokens.delete(p.token); p.token = randomUUID(); this.tokens.set(p.token,p);
    }
    if (!p) {
      p = { id: randomUUID(), token: randomUUID(), hp: 100, pose: null, poseTime: 0, nextSwing: 0 };
      this.tokens.set(p.token, p);
    }
    p.name = Array.from((name || "").replace(/[\p{C}]/gu, "").trim()).slice(0, 20).join("") || "학생";
    p.send = send; p.supersede = supersede;
    p.swingUntil = 0;
    p.lastWorldTime = -Infinity;
    p.claim = null;
    p.crashes = new Map();
    p.hiddenSince = null;
    this.peers.set(p.id, p);
    this.host ??= p.id;
    send({ ...this.state(), t: "welcome", id: p.id, token: p.token, hp: p.hp, world: this.world });
    if (this.tagOn(now)) { const it = this.peers.get(this.tag.it); send({ t: "social", kind: "tag", it: this.tag.it, name: it ? it.name : "", left: this.tag.until - now }); }
    if (this.dashOn(now)) send({ t: "social", kind: "dash", id: "", name: "", x: this.dash.x, z: this.dash.z, label: this.dash.label, left: this.dash.until - now, late: true });
    if (this.balloonOn(now)) send(this.balloonMsg(now, { late: true }));
    if (this.oxOn(now)) send(this.oxMsg(now, { late: true }));
    if (this.poll && now < this.poll.until) { const o = this.poll; send({ t: "social", kind: "poll", late: true, opts: o.opts, name: o.name, counts: o.opts.map((_, i) => [...o.votes.values()].filter(v => v === i).length), left: o.until - now }); }
    if (this.wc && now < this.wc.until) send({ t: "social", kind: "wc", late: true, w: this.wc.last, n: this.wc.n, left: this.wc.until - now });
    if (this.treasureOn(now)) { const h = this.peers.get(this.treasure.by); send({ t: "social", kind: "hide", by: this.treasure.by, name: h ? h.name : "", left: this.treasure.until - now, late: true }); }
    this.broadcast(this.state(), p);
    return p;
  }
  leave(p, now) {
    if (!this.peers.delete(p.id)) return;
    // Finalize the departing driver's car in the cached world before handing
    // it to a successor (including a later arrival in an otherwise empty room).
    this.release(p);
    if (this.host === p.id) {
      const next = this.peers.values().next().value;
      this.host = next?.id ?? null;
      if (next && this.world) next.send({ t: "world", world: this.world });
    }
    p.send = null; p.supersede = null;
    p.pose = null;
    p.until = now + resumeWindow;
    if (this.tagOn(now) && this.tag.it === p.id) { // 술래가 나가면 남은 사람 가운데 한 명에게
      const rest = [...this.peers.values()].filter(o => o.pose);
      if (rest.length < 2) this.tag = null;
      else { const q = rest[Math.floor(Math.random() * rest.length)]; this.tag.it = q.id; this.broadcast({ t: "social", kind: "tag", it: q.id, name: q.name, left: this.tag.until - now }); }
      if (!this.tag) this.broadcast({ t: "social", kind: "tag", it: null, left: 0 });
    }
    this.broadcast(this.state());
  }
  prune(now) {
    for (const [token, p] of this.tokens) if (!p.send && p.until <= now) this.tokens.delete(token);
  }
  tick(now) {
    this.prune(now);
    if (this.ox && now >= this.ox.until) this.oxJudge(now);
    if (this.oxSet && !this.ox && now >= this.oxSet.wait) { const set = this.oxSet; this.oxSet = null; this.broadcast({ t: "social", kind: "ox", seriesEnd: true, round: set.round, of: set.of, alive: [...(set.alive || [])].map(id => set.names.get(id) || "?").slice(0, 20) }); }
    if (this.wc && now >= this.wc.until) this.wcEnd();
    if (this.poll && now >= this.poll.until) this.pollEnd();
    if (this.ball && this.ball.to && now >= this.ball.at + 2600) this.ballDrop("miss");
    if (this.ball && !this.ball.to && now >= this.ball.at + 30000) this.ballDrop("idle");
    for (const p of this.peers.values()) {
      if (p.respawnRequested && now >= p.respawnAt) {
        p.hp = 100; p.respawnRequested = false; p.pose = null;
        this.broadcast({ t: "health", id: p.id, hp: p.hp });
      }
    }
    const current = this.peers.get(this.host);
    if (current?.hiddenSince != null && now - current.hiddenSince >= 1000) {
      const next = [...this.peers.values()].find(p => p.hiddenSince === null);
      if (next) {
        if (this.world) next.send({ t: "world", world: this.world });
        this.host = next.id;
      }
    }
    if (this.peers.size > 1) this.broadcast(this.state());
  }
  release(p, final) {
    const id = p.claim;
    if (!id) return;
    this.claims.delete(id);
    p.claim = null;
    const last = final || p.lastCar;
    const row = this.world?.cars[Number(id.slice(4))];
    if (row && (last || row[7] === "boarding" || row[7] === "player")) {
      if (last) {
        // World rows include the small visual offset. Preserve airborne height for host handover.
        row[0] = last.x; row[1] = last.y + .035; row[2] = last.z; row[3] = last.yaw;
        if (last.alt!==undefined) row[14]=last.alt;
        if (last.roofOpen!==undefined) row[14]=Number(last.roofOpen);
        if (last.vehicleHp != null) row[4] = last.vehicleHp;
      }
      const coasting=row[4]>0 && last?.coasting && Math.abs(last.speed)>.01;
      row[6] = coasting ? last.speed : 0;
      row[7] = coasting ? "coasting" : row[4] ? "parked" : "wreck";
      row[8] = row[9] = 0;
    }
    if (last) this.peers.get(this.host)?.send({ t: "released", id: p.id, vehicleId: id, pose: last });
    p.lastCar = null;
    if (p.pose) Object.assign(p.pose, { vehicle: null, vehicleId: null, vehicleHp: null });
    this.broadcast({ t: "claims", claims: Object.fromEntries(this.claims) });
  }
  damage(p, amount, now, attacker = null) {
    if (!p || !p.hp || !Number.isInteger(amount) || amount < 1 || amount > 100) return;
    p.hp = Math.max(0, p.hp - amount);
    if (!p.hp) {
      p.respawnAt = now + 2600; p.respawnRequested = false; p.swingUntil = 0;
      this.release(p);
    }
    if (attacker) this.broadcast({ t: "hit", from: attacker.id, to: p.id, hp: p.hp });
    else this.broadcast({ t: "health", id: p.id, hp: p.hp });
  }
  message(p, m, now) {
    if (!record(m)) return;
    switch (m.t) {
    case "visible":
      if (m.value === true) p.hiddenSince = null;
      else if (m.value === false) p.hiddenSince ??= now;
      break;
    case "pose": {
      const pose = transform(m);
      if (!pose) return;
      const kind = types.has(m.vehicle) ? m.vehicle : null;
      if (kind && m.vehicleId != null && m.vehicleId !== p.claim) return;
      Object.assign(pose, { vehicle: kind, vehicleId: kind ? m.vehicleId ?? null : null, vehicleHp: kind ? vehicleHp(m.vehicleHp) : null });
      if (kind && between(m.pitch,-Math.PI,Math.PI) && between(m.roll,-Math.PI,Math.PI)) {
        pose.pitch=m.pitch; pose.roll=m.roll;
      }
      if (kind==="roadster") {
        pose.alt=between(m.alt,0,42) ? m.alt : 0;
        pose.thrust=between(m.thrust,0,1) ? m.thrust : 0;
        pose.boost=m.boost===true;
      }
      if (kind==="sl63") pose.roofOpen=m.roofOpen===true;
      if (kind==="cybercab" && !p.claim && carId(m.rideId)) {
        const cab=this.world?.cars[Number(m.rideId.slice(4))];
        if (cab && Math.hypot(pose.x-cab[0],pose.z-cab[2])<16) {
          const others=[...this.peers.values()].filter(peer=>peer!==p && peer.pose?.rideId===m.rideId);
          if (others.length<2) pose.rideId=m.rideId;
          else p.send({t:"rideFull",rideId:m.rideId});
        }
      }
      p.pose = pose; p.poseTime = now;
      if (pose.vehicleId) p.lastCar = { ...pose };
      break;
    }
    case "look": // 꾸미기 소품 id(모자, 얼굴, 목 최대 3개). 0.5초에 한 번
      if (!Array.isArray(m.look) || now < (p.nextLook || 0)) return;
      p.nextLook = now + 500;
      p.look = m.look.filter(v => typeof v === "string" && /^[a-z0-9]{2,16}$/.test(v)).slice(0, 3);
      if (typeof m.home === "string" && /^[a-z0-9-]{2,24}$/.test(m.home)) p.home = m.home; // 여권의 첫 학교(손님 맞이용)
      this.broadcast(this.state());
      break;
    case "social": {
      // 감정표현(emote, 0~15번)과 모이자 표시(ping, 자리). 같은 방 사람들에게만, 0.7초에 한 번, 모이자는 8초에 한 번(막 들어와 자리가 아직 없어도 된다).
      if (m.kind === "emote" && Number.isInteger(m.e) && m.e >= 0 && m.e < 16 && now >= (p.nextSocial || 0)) {
        p.nextSocial = now + 700; this.broadcast({ t: "social", kind: "emote", id: p.id, e: m.e }, p);
      } else if (m.kind === "five" && typeof m.to === "string" && this.peers.has(m.to) && m.to !== p.id && now >= (p.nextSocial || 0)) { // 하이파이브 청하기
        p.nextSocial = now + 700; this.peers.get(m.to).send({ t: "social", kind: "five", id: p.id, name: p.name });
      } else if ((m.kind === "friendAsk" || m.kind === "friendOk") && typeof m.to === "string" && this.peers.has(m.to) && m.to !== p.id && /^[a-z0-9]{6,24}$/.test(m.pid || "") && now >= (p.nextFriend || 0)) {
        // 같은 방 친구 신청: 상대 한 명에게만 내 친구 코드(여권 id)를 건넨다. 받는 쪽이 좋다고 하면 friendOk로 자기 코드를 돌려준다.
        p.nextFriend = now + (m.kind === "friendAsk" ? 8000 : 500);
        this.peers.get(m.to).send({ t: "social", kind: m.kind, id: p.id, name: p.name, pid: m.pid });
      } else if (m.kind === "photo" && onMap(m.x, m.z) && now >= (p.nextPhoto || 0)) { // 단체 사진 3초 세기, 15초에 한 번
        p.nextPhoto = now + 15000;
        this.broadcast({ t: "social", kind: "photo", id: p.id, name: p.name, x: Math.round(m.x * 10) / 10, z: Math.round(m.z * 10) / 10 }, p);
      } else if (m.kind === "tagStart" && p.pose && !p.pose.vehicle && !this.tagOn(now) && now >= (p.nextTag || 0) && this.players().length >= 2) {
        // 술래잡기: 시작한 사람이 술래, 90초. 술래가 2.8m 안의 걸어 다니는 사람을 잡으면 술래가 바뀐다(방금 술래였던 사람은 3초 동안 못 잡는다).
        p.nextTag = now + 30000; this.tag = { it: p.id, until: now + 90000, back: null, backUntil: 0 };
        this.broadcast({ t: "social", kind: "tag", start: true, it: p.id, name: p.name, left: 90000 });
      } else if (m.kind === "tagHit" && this.tagOn(now) && this.tag.it === p.id && typeof m.to === "string" && this.peers.has(m.to) && m.to !== p.id && now >= (p.nextSocial || 0)) {
        const q = this.peers.get(m.to);
        if (!p.pose || !q.pose || p.pose.vehicle || q.pose.vehicle || (this.tag.back === q.id && now < this.tag.backUntil)) return;
        if (Math.hypot(p.pose.x - q.pose.x, p.pose.z - q.pose.z) > 2.8) return;
        p.nextSocial = now + 700; Object.assign(this.tag, { it: q.id, back: p.id, backUntil: now + 3000 });
        this.broadcast({ t: "social", kind: "tag", it: q.id, name: q.name, from: p.id, fromName: p.name, left: this.tag.until - now });
      } else if (m.kind === "dash" && p.pose && onMap(m.x, m.z) && !this.dashOn(now) && now >= (p.nextDash || 0) && this.players().length >= 2) {
        // 깃발 경주: 부른 사람이 고른 건물 앞(x, z)까지 먼저 가기. 2분. 도착은 서버가 자리(pose)로 확인한다.
        p.nextDash = now + 30000;
        const label = Array.from(String(m.label || "").replace(/[\p{C}<>]/gu, "").trim()).slice(0, 30).join("");
        this.dash = { x: Math.round(m.x * 10) / 10, z: Math.round(m.z * 10) / 10, label, until: now + 120000, at: now, done: [] };
        this.broadcast({ t: "social", kind: "dash", id: p.id, name: p.name, x: this.dash.x, z: this.dash.z, label, left: 120000 });
      } else if (m.kind === "dashDone" && this.dashOn(now) && p.pose && !this.dash.done.includes(p.id)) {
        if (Math.hypot(p.pose.x - this.dash.x, p.pose.z - this.dash.z) > 8) return;
        this.dash.done.push(p.id);
        this.broadcast({ t: "social", kind: "dashRank", id: p.id, name: p.name, n: this.dash.done.length, ms: now - (this.dash.at || now), left: this.dash.until - now });
      } else if (m.kind === "balloons" && p.pose && Array.isArray(m.pts) && !this.balloonOn(now)
        && (m.wave && this.balloonNext ? this.balloonNext.by === p.id && now < this.balloonNext.wait : now >= (p.nextBalloon || 0))) {
        // 풍선 모으기(협동): 부른 사람 둘레 150m 안에 풍선 4~8개, 3분 안에 방 사람 모두가 힘을 합쳐 다 터뜨리기.
        // 다 터뜨리면 같은 3분 안에서 다음 단계(모두 3단계): 부른 사람이 10초 안에 새 풍선을 띄운다(wave).
        const pts = m.pts.slice(0, 8).filter(q => Array.isArray(q) && onMap(q[0], q[1]) && Math.hypot(q[0] - p.pose.x, q[1] - p.pose.z) < 150).map(q => [Math.round(q[0] * 10) / 10, Math.round(q[1] * 10) / 10]);
        if (pts.length < 4) return;
        const nx = m.wave ? this.balloonNext : null; this.balloonNext = null;
        if (!nx) p.nextBalloon = now + 60000;
        this.balloon = { pts, popped: pts.map(() => null), until: nx ? nx.until : now + 180000, wave: nx ? nx.wave : 1, by: p.id, tally: nx ? nx.tally : {} };
        this.broadcast(this.balloonMsg(now, { start: true, id: p.id, name: p.name }));
      } else if (m.kind === "pop" && this.balloon && now < this.balloon.until && p.pose && Number.isInteger(m.i) && this.balloon.pts[m.i] && !this.balloon.popped[m.i]) {
        const q = this.balloon.pts[m.i]; if (Math.hypot(p.pose.x - q[0], p.pose.z - q[1]) > 5) return;
        this.balloon.popped[m.i] = p.id;
        const all = this.balloon.popped.every(x => x);
        const b = this.balloon, by = b.tally || (b.tally = {}); by[p.name] = (by[p.name] || 0) + 1;
        const more = all && (b.wave || 1) < 3 && b.until - now > 20000;
        this.broadcast(this.balloonMsg(now, { pop: m.i, id: p.id, name: p.name, done: all, more: all ? more : undefined, by: all ? by : undefined }));
        if (all) { this.balloon = null; if (more) this.balloonNext = { by: b.by, wave: (b.wave || 1) + 1, until: b.until, tally: by, wait: now + 10000 }; }
      } else if (m.kind === "rps" && typeof m.to === "string" && this.peers.has(m.to) && m.to !== p.id && Number.isInteger(m.c) && m.c >= 0 && m.c <= 2) {
        // 가위바위보: 먼저 낸 사람의 손은 서버만 안다. 상대가 20초 안에 내면 둘에게만 결과.
        const t = this.peers.get(m.to);
        if (t.rps && t.rps.to === p.id && now < t.rps.until) {
          const done = { t: "social", kind: "rps", done: true, a: { id: t.id, name: t.name, c: t.rps.c }, b: { id: p.id, name: p.name, c: m.c } };
          t.rps = null; p.rps = null; t.send(done); p.send(done);
        } else if (now >= (p.nextRps || 0)) {
          p.nextRps = now + 3000; p.rps = { to: t.id, c: m.c, until: now + 20000 };
          t.send({ t: "social", kind: "rps", ask: true, id: p.id, name: p.name });
        }
      } else if (m.kind === "throw" && typeof m.to === "string" && m.to !== p.id && this.peers.has(m.to) && p.pose && !p.pose.vehicle && now >= (p.nextThrow || 0)
        && (!this.ball || (!this.ball.to && this.ball.holder === p.id))) {
        // 캐치볼: 공을 가진 사람(처음엔 아무나)이 20m 안 사람에게 던지고, 받는 사람이 날아온 뒤(0.9~2.6초) 잡으면 이어진다. 놓치면 끝.
        const t = this.peers.get(m.to);
        if (!t.pose || t.pose.vehicle || Math.hypot(t.pose.x - p.pose.x, t.pose.z - p.pose.z) > 20) return;
        p.nextThrow = now + 1000;
        const b = this.ball || { combo: 0, score: 0, ids: new Set() }; b.ids.add(p.id);
        Object.assign(b, { holder: null, from: p.id, to: t.id, at: now, d: Math.hypot(t.pose.x - p.pose.x, t.pose.z - p.pose.z) }); this.ball = b;
        this.broadcast({ t: "social", kind: "ball", throw: true, from: p.id, fromName: p.name, to: t.id, toName: t.name, fx: p.pose.x, fz: p.pose.z, tx: t.pose.x, tz: t.pose.z, combo: b.combo });
      } else if (m.kind === "catch" && this.ball && this.ball.to === p.id) {
        const b = this.ball, dt = now - b.at;
        if (dt < 900) return; // 아직 날아오는 중
        b.combo++; b.score += 1 + Math.floor(b.d / 5); b.ids.add(p.id); b.holder = p.id; b.to = null; b.at = now; // 멀리 던진 공일수록 점수가 크다(5m마다 1점 더)
        this.broadcast({ t: "social", kind: "ball", caught: true, by: p.id, name: p.name, combo: b.combo, score: b.score, d: Math.round(b.d) });
      } else if (m.kind === "pollStart" && !this.poll && now >= (p.nextPoll || 0) && this.players().length >= 2 && Array.isArray(m.opts) && m.opts.length >= 2 && m.opts.length <= 4
        && m.opts.every(o => o && typeof o.n === "string" && o.n.length && o.n.length <= 40 && typeof o.en === "string" && o.en.length <= 60 && onMap(o.x, o.z))) {
        // 어디로 갈까 투표: 20초 동안 한 사람 한 표(바꿀 수 있다). 끝나면 가장 많은 곳(같으면 제비뽑기)을 모두에게.
        p.nextPoll = now + 60000;
        const opts = m.opts.map(o => ({ n: o.n, en: o.en || o.n, x: Math.round(o.x * 10) / 10, z: Math.round(o.z * 10) / 10 }));
        this.poll = { opts, name: p.name, votes: new Map(), until: now + 20000 };
        this.broadcast({ t: "social", kind: "poll", start: true, id: p.id, name: p.name, opts, counts: opts.map(() => 0), left: 20000 });
      } else if (m.kind === "vote" && this.poll && now < this.poll.until && Number.isInteger(m.i) && m.i >= 0 && m.i < this.poll.opts.length && now >= (p.nextVote || 0)) {
        p.nextVote = now + 500; const o = this.poll; o.votes.set(p.id, m.i);
        this.broadcast({ t: "social", kind: "poll", counts: o.opts.map((_, i) => [...o.votes.values()].filter(v => v === i).length), left: o.until - now });
      } else if (m.kind === "wcStart" && !this.wc && now >= (p.nextWc || 0) && this.players().length >= 2 && wcWord(m.w)) {
        // 끝말잇기: 누구나 이어 말한다(차례 없음). 20초 동안 아무도 못 이으면 끝. 순위 없이 몇 개 이었는지만.
        p.nextWc = now + 60000;
        const w = wcWord(m.w);
        this.wc = { last: w, used: new Set([w]), n: 0, by: {}, ids: new Set(), until: now + 20000 };
        this.broadcast({ t: "social", kind: "wc", start: true, w, id: p.id, name: p.name, n: 0, left: 20000 });
      } else if (m.kind === "wcSay" && this.wc && now < this.wc.until && now >= (p.nextSay || 0)) {
        p.nextSay = now + 800;
        const w = wcWord(m.w), why = !w ? "bad" : this.wc.used.has(w) ? "used" : !wcHeads(this.wc.last).has(w[0]) ? "head" : "";
        if (why) { p.send({ t: "social", kind: "wcNo", w: typeof m.w === "string" ? m.w.slice(0, 14) : "", why }); return; }
        const c = this.wc; c.used.add(w); c.last = w; c.n++; c.by[p.name] = (c.by[p.name] || 0) + 1; c.ids.add(p.id);
        const span = Math.max(10000, 20000 - c.n * 500); c.until = now + span; // 길어질수록 1개에 0.5초씩 빨라진다(10초까지)
        if (c.used.size > 300) return this.wcEnd();
        this.broadcast({ t: "social", kind: "wc", w, id: p.id, name: p.name, n: c.n, left: span });
      } else if (m.kind === "oxStart" && p.pose && !p.pose.vehicle && onMap(p.pose.x, p.pose.z) && !this.ox && this.players().length >= 2
        && (this.oxSet ? this.oxSet.by === p.id && m.series : now >= (p.nextOx || 0))
        && typeof m.ok === "boolean" && m.q && m.real && [m.q.t, m.q.en, m.real.t, m.real.en].every(v => typeof v === "string" && v.length > 0 && v.length <= 300)) {
        // 다 같이 OX 퀴즈: 출제자 둘레에 O, X 동그라미. 15초 뒤 선 자리로 채점. 답은 끝날 때만 보낸다.
        // series면 골든벨(다섯 문제): 동그라미 자리는 첫 문제 자리 그대로, 다음 문제는 출제자만 20초 안에 낸다(45초 간격 없이).
        p.nextOx = now + 45000;
        if (m.series && !this.oxSet) this.oxSet = { by: p.id, x: p.pose.x, z: p.pose.z, round: 0, of: 5, alive: null, names: new Map(), wait: now + 20000 };
        const set = m.series ? this.oxSet : null;
        this.ox = { by: p.id, name: p.name, x: set ? set.x : p.pose.x, z: set ? set.z : p.pose.z, ok: m.ok, q: { t: m.q.t, en: m.q.en }, real: { t: m.real.t, en: m.real.en }, until: now + 15000, set: !!set };
        this.broadcast(this.oxMsg(now, { start: true, ...(set ? { series: true, round: set.round + 1, of: set.of, alive: set.alive ? [...set.alive].map(id => set.names.get(id) || "?").slice(0, 20) : null, aliveIds: set.alive ? [...set.alive].slice(0, 30) : null } : {}) }));
      } else if (m.kind === "hideStart" && p.pose && !p.pose.vehicle && onMap(p.pose.x, p.pose.z) && !this.treasureOn(now) && now >= (p.nextTreasure || 0) && this.players().length >= 2) {
        // 보물 숨기기: 숨긴 사람이 지금 선 자리. 자리는 서버만 알고, 찾는 사람에게는 거리 단계(뜨거움, 따뜻함...)만 알려 준다. 2분.
        p.nextTreasure = now + 60000;
        this.treasure = { x: p.pose.x, z: p.pose.z, by: p.id, until: now + 120000 };
        this.broadcast({ t: "social", kind: "hide", start: true, by: p.id, name: p.name, left: 120000 });
      } else if (m.kind === "sniff" && this.treasureOn(now) && p.pose && p.id !== this.treasure.by && now >= (p.nextSniff || 0)) {
        p.nextSniff = now + 800;
        const d = Math.hypot(p.pose.x - this.treasure.x, p.pose.z - this.treasure.z);
        if (d <= 3) {
          const h = this.peers.get(this.treasure.by); this.treasure = null;
          this.broadcast({ t: "social", kind: "hide", found: true, id: p.id, name: p.name, by: h ? h.id : "", byName: h ? h.name : "", left: 0 });
        } else {
          // 1분이 지나면(남은 1분) 방향 힌트: 찾는 사람에서 보물 쪽 각도(라디안, atan2(dx, dz)). 자리는 여전히 안 준다.
          const hint = this.treasure.until - now <= 60000 ? Math.round(Math.atan2(this.treasure.x - p.pose.x, this.treasure.z - p.pose.z) * 100) / 100 : undefined;
          p.send({ t: "social", kind: "sniff", lvl: d < 12 ? 4 : d < 30 ? 3 : d < 60 ? 2 : d < 120 ? 1 : 0, dir: hint });
        }
      } else if (m.kind === "ping" && onMap(m.x, m.z) && now >= (p.nextPing || 0)) {
        p.nextPing = now + 8000;
        this.broadcast({ t: "social", kind: "ping", id: p.id, name: p.name, x: Math.round(m.x * 10) / 10, z: Math.round(m.z * 10) / 10 }, p);
      }
      break;
    }
    case "swing":
      if (!p.pose || !p.hp || p.pose.vehicle || now < p.nextSwing) return;
      p.nextSwing = now + 430; p.swingUntil = now + 650;
      this.broadcast({ t: "swing", id: p.id }, p);
      break;
    case "punch": {
      if (!p.swingUntil || now > p.swingUntil) return;
      p.swingUntil = 0;
      const target = this.peers.get(m.to);
      if (target !== p && canStrike(p, target, now)) this.damage(target, 22, now, p);
      break;
    }
    case "hurt":
      this.damage(p, m.amount, now);
      break;
    case "hurtPeer":
      if (p.id === this.host) this.damage(this.peers.get(m.to), m.amount, now);
      break;
    case "hurtCar": {
      const driver = this.peers.get(m.to);
      if (p.id === this.host && driver?.claim && Number.isInteger(m.amount) && between(m.amount, 1, 600))
        driver.send({ t: "carHit", amount: m.amount, vehicleId: driver.claim });
      break;
    }
    case "carImpact": {
      const driver = this.peers.get(m.to), kick = m.impact;
      if (p.id !== this.host || !carId(m.vehicleId) || driver?.claim !== m.vehicleId || !record(kick)) return;
      const {vx, vz, vy, spin} = kick;
      if ([vx,vz,vy].every(n => between(n,-100,100)) && between(spin,-60,60))
        driver.send({t:"carImpact", vehicleId:m.vehicleId, impact:{vx,vz,vy,spin}});
      break;
    }
    case "respawn":
      if (!p.hp) p.respawnRequested = true;
      break;
    case "claim": {
      if (!carId(m.vehicleId)) return;
      const owner = this.claims.get(m.vehicleId);
      const exists = !this.world || Number(m.vehicleId.slice(4)) < this.world.cars.length;
      const ok = exists && !!p.hp && (!p.claim || p.claim === m.vehicleId) && (!owner || owner === p.id);
      if (ok) { this.claims.set(m.vehicleId, p.id); p.claim = m.vehicleId; }
      p.send({ t: "claim", vehicleId: m.vehicleId, ok, owner: this.claims.get(m.vehicleId) ?? null });
      if (ok && !owner) this.broadcast({ t: "claims", claims: Object.fromEntries(this.claims) });
      break;
    }
    case "release":
      if (m.vehicleId === p.claim) {
        const final = record(m.pose) && transform(m.pose);
        if (final) {
          final.coasting=m.pose.coasting===true;
          final.vehicleHp = vehicleHp(m.pose.vehicleHp) ?? p.lastCar?.vehicleHp ?? null;
          if (p.lastCar?.vehicle==="roadster") final.alt=between(m.pose.alt,0,42) ? m.pose.alt : 0;
          if (p.lastCar?.vehicle==="sl63") final.roofOpen=m.pose.roofOpen===true;
        }
        this.release(p, final);
      }
      break;
    case "world": {
      if (p.id !== this.host || now - p.lastWorldTime < 55) return;
      const world = worldFrame(m.world);
      if (!world || this.world && Object.keys(groups).some(key => world[key].length !== this.world[key].length)) return;
      p.lastWorldTime = now;
      this.world = world;
      this.broadcast({ t: "world", world }, p);
      break;
    }
    case "action": {
      if (p.id === this.host || !p.hp || !record(m.action)) return;
      const { kind, group, i } = m.action;
      if (kind === "crash") {
        const {other, speed} = m.action;
        if (!Number.isInteger(i) || !Number.isInteger(other) || i === other || p.claim !== "car-" + i
            || p.pose?.vehicleId !== p.claim || !between(speed,-55,55)) return;
        const target = this.world?.cars[other];
        if (!target || !this.world.cars[i]) return;
        const driver = this.peers.get(this.claims.get("car-" + other));
        const x = driver?.lastCar?.x ?? target[0], z = driver?.lastCar?.z ?? target[2];
        if (Math.hypot(p.pose.x-x,p.pose.z-z) > 18 || now-(p.crashes.get(other) ?? -Infinity) < 350) return;
        p.crashes.set(other,now);
        this.peers.get(this.host)?.send({t:"action", from:p.id, action:{kind,i,other,speed}});
        break;
      }
      if (p.pose?.vehicle || !p.swingUntil || now > p.swingUntil) return;
      if (kind !== "punch" || typeof group !== "string" || !Object.hasOwn(groups, group) || !Number.isInteger(i)
          || i < 0 || i >= (this.world?.[group]?.length ?? 0)) return;
      p.swingUntil = 0;
      this.peers.get(this.host)?.send({ t: "action", from: p.id, action: { kind, group, i } });
      break;
    }
    case "contact": {
      if (p.id !== this.host || p.id === m.to || typeof m.group !== "string" || !Object.hasOwn(groups,m.group)) return;
      const {group,i,hp,kind,kmh} = m;
      if (!Number.isInteger(i) || i < 0 || i >= (this.world?.[group]?.length ?? 0)
          || !Number.isInteger(hp) || !between(hp,0,group === "cars" ? 600 : 100)) return;
      const notice = {t:"contact", group,i,hp,kind};
      if (kind === "road" && group === "people" && between(kmh,0,360)) notice.kmh = kmh;
      else if (kind !== "punch") return;
      this.peers.get(m.to)?.send(notice);
      break;
    }
    case "win":
    case "yield":
      if (p.id === this.host && p.id !== m.to) this.peers.get(m.to)?.send({ t: m.t });
      break;
    }
  }
}
