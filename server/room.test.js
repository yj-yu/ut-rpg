import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { once, on, EventEmitter } from "node:events";
import { WebSocket } from "ws";
import { Room } from "./room.js";

function scene() {
  const room = new Room();
  let now = 1000;
  function enter(name, token) {
    const messages = [];
    const member = room.join(packet => messages.push(packet), name, token, now);
    return {
      member, messages,
      send: packet => room.message(member, packet, now),
      pose: (x, z, yaw = 0, extra = {}) => room.message(member, { t:"pose", x, y:20, z, yaw, ...extra }, now),
      latest: type => messages.findLast(m => m.t === type),
      leave: () => room.leave(member, now)
    };
  }
  return {room, enter, tick(ms) { now += ms; room.tick(now); }};
}
const frame = () => ({people:[[0,0,0,0,100,0,0,0,0,0,0,0,0,0,0,""]], birds:[], cars:[], pond:[0,"",0,0,0,0]});

test("host snapshots and player poses can cross the old west edge into Gung-dong", () => {
  const s=scene(), host=s.enter("host"), guest=s.enter("guest");
  const update=frame();update.people[0][0]=-1730;update.people[0][2]=1090;
  host.send({t:"world",world:update});
  assert.equal(s.room.world.people[0][0],-1730);
  guest.pose(-1730,1090);assert.equal(guest.member.pose.x,-1730);
});

test("a punch requires a live, nearby defender in front and one swing per impact", () => {
  const s = scene(), a = s.enter("하나"), b = s.enter("둘"), target = b.member.id;
  const swing = () => a.send({t:"swing"}), punch = () => a.send({t:"punch", to:target});
  a.pose(0, 0); b.pose(0, 3); punch(); swing(); punch();
  assert.equal(b.member.hp, 100);
  s.tick(500); b.pose(0,-1); swing(); punch();
  assert.equal(b.member.hp, 100);
  s.tick(500); b.pose(0,1); swing(); punch(); punch(); swing(); punch();
  assert.equal(b.member.hp, 78);
  assert.equal(b.latest("hit").hp, 78);
  // A defender who stands still for several seconds can still be hit.
  s.tick(3500); a.pose(0,0); swing(); punch();
  assert.equal(b.member.hp, 56);
  b.send({t:"hurt", amount:12});
  s.tick(500); swing(); punch();
  s.tick(500); swing(); punch();
  assert.equal(b.member.hp, 0);
  b.send({t:"respawn"}); s.tick(2599);
  assert.equal(b.member.hp, 0);
  s.tick(1); assert.equal(b.member.hp, 100);
  assert.equal(b.latest("health").hp, 100);
});

test("a vehicle has one driver during boarding, release carries the last pose even on disconnect", () => {
  const s = scene(), a = s.enter("host"), b = s.enter("driver");
  const claim = {t:"claim",vehicleId:"car-2"};
  b.send(claim); a.send(claim);
  assert.equal(a.latest("claim").ok, false);
  b.pose(0,0); assert.equal(s.room.claims.get("car-2"), b.member.id);
  b.pose(1,2,1,{vehicle:"sedan",vehicleId:"car-2",vehicleHp:285});
  a.send({t:"hurtCar", to:b.member.id, amount:5});
  assert.deepEqual(b.latest("carHit"),{t:"carHit", amount:5, vehicleId:"car-2"});
  b.send({t:"release", vehicleId:"car-2",pose:{x:7,y:20,z:8,yaw:1,vehicleHp:280}});
  assert.equal(a.latest("released").pose.vehicleHp, 280);
  assert.equal(a.latest("released").pose.z, 8);
  b.send(claim); b.pose(8,9,.4,{vehicle:"sedan",vehicleId:"car-2",vehicleHp:270});
  b.leave(); assert.equal(s.room.claims.size,0);
  assert.equal(a.latest("released").pose.vehicleHp,270);
  a.send(claim); assert.ok(a.latest("claim").ok);
});

test("fleet poses keep model identity, flight and roof state, and a taxi rider leaves traffic authority with the host", () => {
  const s=scene(), host=s.enter("host"), guest=s.enter("guest");
  const row=[2,20,3,0,300,0,0,"traffic",0,0,0,0,0,0,0];
  host.send({t:"world",world:{...frame(),cars:[row]}});
  for (const id of [...Object.keys(globalThis.FleetSpecs),"shuttle"]) {
    guest.pose(2,3,0,{vehicle:id}); assert.equal(guest.member.pose.vehicle,id);
  }
  guest.send({t:"claim",vehicleId:"car-0"});
  guest.pose(2,3,0,{vehicle:"roadster",vehicleId:"car-0",vehicleHp:270,alt:12,thrust:.8,boost:true,pitch:.2,roll:.1});
  assert.equal(guest.member.pose.alt,12); assert.equal(guest.member.pose.boost,true);
  guest.leave();
  assert.equal(s.room.world.cars[0][1],20.035); assert.equal(s.room.world.cars[0][14],12);
  const rider=s.enter("passenger");
  rider.pose(2,3,0,{vehicle:"cybercab",rideId:"car-0"});
  assert.equal(rider.member.pose.rideId,"car-0"); assert.equal(s.room.claims.size,0);
  const second=s.enter("second"), third=s.enter("third");
  second.pose(2,3,0,{vehicle:"cybercab",rideId:"car-0"});
  third.pose(2,3,0,{vehicle:"cybercab",rideId:"car-0"});
  assert.equal(second.member.pose.rideId,"car-0"); assert.equal(third.latest("rideFull").rideId,"car-0");
  rider.pose(90,90,0,{vehicle:"cybercab",rideId:"car-0"}); assert.equal(rider.member.pose.rideId,undefined);
  rider.send({t:"claim",vehicleId:"car-0"});
  rider.pose(2,3,0,{vehicle:"sl63",vehicleId:"car-0",roofOpen:true});
  rider.send({t:"release",vehicleId:"car-0",pose:{x:2,y:20,z:3,yaw:0,speed:8,coasting:true,roofOpen:true}});
  assert.equal(s.room.world.cars[0][14],1);
  assert.deepEqual(s.room.world.cars[0].slice(6,9),[8,"coasting",0]);
});

test("shared campus frames survive authority migration; untrusted peers cannot replace them or assign damage", () => {
  const s = scene(), a = s.enter("host"), b = s.enter("peer");
  a.pose(0,0); b.pose(0,1);
  const snapshot = frame(); a.send({t:"world",world:snapshot});
  assert.deepEqual(b.latest("world").world, snapshot);
  b.send({t:"world",world:{...snapshot,cars:[] ,pond:[1,"",0,0,0,0]}});
  b.send({t:"hurtPeer",to:a.member.id,amount:100});
  assert.equal(a.member.hp,100);
  assert.equal(s.room.world.pond[0],0);
  s.tick(100);
  a.send({t:"world",world:{...snapshot,people:[[null]]}});
  assert.deepEqual(s.room.world,snapshot);
  const invalidStep=frame();invalidStep.people[0][6]=2; a.send({t:"world",world:invalidStep});
  assert.deepEqual(s.room.world,snapshot, "an invalid patrol waypoint cannot reach the next host");
  const action = {kind:"punch",group:"people",i:0};
  b.send({t:"swing"}); b.send({t:"action",action}); b.send({t:"action",action});
  assert.equal(a.messages.filter(m=>m.t==="action").length,1);
  assert.deepEqual(a.latest("action"),{t:"action",from:b.member.id,action});
  const contact={t:"contact",to:b.member.id,group:"people",i:0,hp:38,kind:"punch"};
  b.send({...contact,to:a.member.id}); a.send({...contact,i:-1}); a.send({...contact,kind:"road",kmh:999});
  assert.equal(b.latest("contact"),undefined);
  a.send(contact);assert.deepEqual(b.latest("contact"),{t:"contact",group:"people",i:0,hp:38,kind:"punch"});
  const c = s.enter("late join"); assert.deepEqual(c.latest("welcome").world,snapshot);
  a.leave();
  assert.equal(b.latest("state").host,b.member.id);
  assert.deepEqual(b.latest("world").world,snapshot);
  assert.equal(b.messages.at(-2).t,"world");
  b.send({t:"hurtPeer",to:c.member.id,amount:9});
  assert.equal(c.member.hp,91);
  const token=c.member.token, id=c.member.id; c.leave();
  const back=s.enter("돌아옴",token);
  assert.equal(back.member.id,id); assert.equal(back.latest("welcome").hp,91);
  back.leave(); s.tick(31_000);
  assert.notEqual(s.enter("새 접속",token).member.id,id);
});

test("a new host inherits the expanded flocks and their separate chase targets", () => {
  const s = scene(), host = s.enter("host"), guest = s.enter("guest");
  const birds = Array.from({length:158}, (_, i) => [i,20,0,0,84,0,"patrol",0,0,0,0,0,0,0]);
  const birdAlerts = [[1,17,host.member.id],[17,12,guest.member.id]];
  const world = {...frame(), birds, birdAlerts};
  host.send({t:"world",world});
  assert.deepEqual(guest.latest("world").world,world);
  s.tick(125);
  host.send({t:"world",world:{...world,birdAlerts:[birdAlerts[0],birdAlerts[0]]}});
  assert.deepEqual(s.room.world.birdAlerts,birdAlerts);
  host.leave();
  assert.equal(s.room.host,guest.member.id);
  assert.deepEqual(guest.latest("world").world,world);
});

test("a driver's crash report reaches the host only for local cars, and the host can push the actual driver", () => {
  const s=scene(), host=s.enter("host"), driver=s.enter("driver"), other=s.enter("other");
  const row = x => [x,20,0,0,300,0,0,"parked",0,0,0,0,0,0];
  host.send({t:"world",world:{...frame(), cars:[row(0),row(3),row(70)]}});
  s.tick(100);
  const wrongStop={...frame(),cars:[row(0),row(3),row(70)]};
  wrongStop.cars[0][10]=11;host.send({t:"world",world:wrongStop});
  assert.equal(s.room.world.cars[0][10],0);
  wrongStop.cars[0][10]=0;wrongStop.cars[0][7]="unknown";host.send({t:"world",world:wrongStop});
  assert.equal(s.room.world.cars[0][7],"parked");
  driver.send({t:"claim",vehicleId:"car-0"});
  driver.pose(0,0,Math.PI/2,{vehicle:"sedan",vehicleId:"car-0",vehicleHp:300});
  const report = (i,other,speed) => driver.send({t:"action",action:{kind:"crash",i,other,speed}});
  report(1,0,10); report(0,2,10); report(0,1,200);
  assert.equal(host.latest("action"),undefined);
  report(0,1,10); report(0,1,10);
  assert.equal(host.messages.filter(m=>m.t==="action").length,1);
  const m={t:"carImpact", to:driver.member.id, vehicleId:"car-0",impact:{vx:4,vy:.3,vz:0,spin:.2}};
  other.send(m); host.send({...m,vehicleId:"car-1"});
  assert.equal(driver.latest("carImpact"),undefined);
  host.send(m);
  assert.deepEqual(driver.latest("carImpact").impact,m.impact);
});

test("a background host hands its last frame to a visible guest without stealing authority on return", () => {
  const s = scene(), a = s.enter("first"), b = s.enter("second");
  a.send({t:"world", world:frame()});
  a.send({t:"visible", value:false}); b.send({t:"visible", value:false});
  s.tick(1100); assert.equal(s.room.host, a.member.id);
  b.send({t:"visible",value:true}); s.tick(100);
  assert.equal(s.room.host, b.member.id);
  assert.equal(b.messages.at(-2).t, "world");
  a.send({t:"visible", value:true}); s.tick(1200);
  assert.equal(s.room.host, b.member.id);
});

// Periodic state broadcasts may arrive before the claim reply.
async function sendClaim(socket, vehicleId, signal) {
  const packets = on(socket, "message", { signal, close:["close"] });
  try {
    socket.send(JSON.stringify({t:"claim",vehicleId}));
    for await (const [raw] of packets) {
      const packet = JSON.parse(raw);
      if (packet.t === "claim") return packet;
    }
    throw new Error("Socket closed before claim acknowledgement");
  } finally { await packets.return(); }
}

test("claim acknowledgement survives interleaved state packets", {timeout:2000}, async t => {
  const state={t:"state",players:[]}, expected={t:"claim",vehicleId:"car-0",ok:true,owner:"a"};
  const fixture = messages => {
    const socket=new EventEmitter();
    socket.send=raw=>{
      assert.deepEqual(JSON.parse(raw),{t:"claim",vehicleId:"car-0"});
      queueMicrotask(()=>{for(const p of messages)socket.emit("message",Buffer.from(JSON.stringify(p)));});
    };
    return socket;
  };
  for(const messages of [[expected],[state,expected],[state,state,expected],[state,{...expected,ok:false}],[state,{...expected,vehicleId:"car-1"}]]) {
    const socket=fixture(messages);
    assert.deepEqual(await sendClaim(socket,"car-0",t.signal),messages.at(-1));
    assert.equal(socket.listenerCount("message"),0);
    assert.equal(socket.listenerCount("close"),0);
  }
  const closed=fixture([state]), pending=sendClaim(closed,"car-0",t.signal);
  closed.emit("close");
  await assert.rejects(pending,/Socket closed/);
  assert.equal(closed.listenerCount("message"),0);
  const canceled=fixture([state]), controller=new AbortController();
  const aborted=sendClaim(canceled,"car-0",controller.signal);
  controller.abort();
  await assert.rejects(aborted,{name:"AbortError"});
  assert.equal(canceled.listenerCount("message"),0);
});

test("the HTTP game and WebSocket share a port; separate rooms cannot see each other", {timeout:12000}, async t => {
  const node = spawn(process.execPath, [fileURLToPath(new URL("index.js", import.meta.url))], {
    env:{...process.env,PORT:"0",HOST:"127.0.0.1"},stdio:["ignore","pipe","inherit"]
  });
  const sockets = [];
  t.after(() => { for (const ws of sockets) ws.terminate(); node.kill(); });
  const [line] = await once(node.stdout,"data");
  const port = Number(/port (\d+)/.exec(String(line))[1]);
  const base = `http://127.0.0.1:${port}`;
  for (const path of ["/","/three.min.js","/config.js","/content/vehicles/distance.json","/fleet-models.js","/campus.json"]) {
    const res=await fetch(base+path,{method:"HEAD"}); assert.equal(res.status,200,path);
  }
  // The bundled HTTP server must serve the same skeletal assets as Pages.
  const manifestResponse=await fetch(base+"/avatar-assets/manifest.json");
  assert.equal(manifestResponse.status,200);
  assert.match(manifestResponse.headers.get("content-type"),/^application\/json/);
  const manifest=await manifestResponse.json();
  const assets=[...Object.values(manifest.bodies).map(b=>b.anims),...manifest.parts.map(p=>p.file)];
  for (const asset of assets) {
    const res=await fetch(base+"/avatar-assets/"+asset,{method:"HEAD"});
    assert.equal(res.status,200,asset);
    assert.equal(res.headers.get("content-type"),"model/gltf-binary",asset);
    assert.ok(Number(res.headers.get("content-length"))>12,asset);
  }
  const glb=await fetch(base+"/avatar-assets/"+assets[0]);
  assert.equal(glb.status,200);
  assert.equal(Buffer.from(await glb.arrayBuffer()).subarray(0,4).toString(),"glTF");
  for(const denied of ["/avatar-assets/manifest.json.bak","/avatar-assets/parts/missing.glb","/avatar-assets/parts/%2e%2e%2f%2e%2e%2fserver/index.js","/avatar-assets/parts/private.js","/server/index.js"])
    assert.equal((await fetch(base+denied)).status,404,denied);
  assert.equal((await fetch(base+"/server/index.js")).status,404);
  assert.ok(Object.hasOwn(await (await fetch(base+"/lan-address")).json(), "host"));
  const open = async room => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws?room=${room}`);
    sockets.push(ws);
    const [msg] = await once(ws,"message");
    return {ws, ...JSON.parse(msg)};
  };
  const a=await open("physics"), b=await open("library");
  assert.equal(a.host,a.id); assert.equal(b.host,b.id); assert.notEqual(a.id,b.id);
  const c=await open("PHYSICS"); assert.equal(c.host,a.id);
  // Reconnect while the old socket is still alive. Its later close must not evict the replacement.
  const retired = once(a.ws,"close");
  const resume = new WebSocket(`ws://127.0.0.1:${port}/ws?room=physics&resume=${a.token}`);
  sockets.push(resume);
  const [packet] = await once(resume,"message"), welcome=JSON.parse(packet);
  assert.equal(welcome.id,a.id); assert.notEqual(welcome.token,a.token);
  assert.equal((await retired)[0],4003);
  const ack=await sendClaim(resume,"car-0",t.signal);
  assert.deepEqual(ack,{t:"claim",vehicleId:"car-0",ok:true,owner:a.id});
  const full=scene();
  for (let i=0;i<16;i++) assert.ok(full.enter("guest").member);
  assert.equal(full.enter("extra").member,null);
});

test("감정표현과 모이자 표시는 같은 방에만, 속도 제한", () => {
  const s=scene(), a=s.enter("가"), b=s.enter("나");
  a.send({t:"social",kind:"emote",e:2});
  assert.deepEqual(b.latest("social"), {t:"social",kind:"emote",id:a.member.id,e:2});
  assert.equal(a.latest("social"), undefined);
  b.messages.length=0; a.send({t:"social",kind:"emote",e:3}); assert.equal(b.latest("social"), undefined);
  a.send({t:"social",kind:"ping",x:12.345,z:-5}); // 모이자는 감정표현 제한과 따로
  s.tick(800); a.send({t:"social",kind:"emote",e:99}); assert.equal(b.latest("social").kind, "ping"); assert.deepEqual(b.latest("social"), {t:"social",kind:"ping",id:a.member.id,name:"가",x:12.3,z:-5});
  b.messages.length=0; a.send({t:"social",kind:"ping",x:1,z:1}); assert.equal(b.latest("social"), undefined);
});

test("꾸미기 소품 id는 걸러서 state에 실린다", () => {
  const s=scene(), a=s.enter("가"), b=s.enter("나");
  a.pose(1,1); a.send({t:"look",look:["cap","<b>","glasses","scarf","extra"]});
  const me=b.latest("state").players.find(p=>p.id===a.member.id);
  assert.deepEqual(me.look,["cap","glasses","scarf"]); assert.equal(me.home,"");
  s.tick(600); a.send({t:"look",look:[],home:"pnu-rpg"}); assert.equal(b.latest("state").players.find(p=>p.id===a.member.id).home,"pnu-rpg");
  s.tick(600); a.send({t:"look",look:[],home:"<x>"}); assert.equal(b.latest("state").players.find(p=>p.id===a.member.id).home,"pnu-rpg");
});

test("단체 사진 세기는 같은 방에, 15초에 한 번", () => {
  const s=scene(), a=s.enter("가"), b=s.enter("나");
  a.send({t:"social",kind:"photo",x:3,z:4}); assert.equal(b.latest("social").kind,"photo");
  b.messages.length=0; s.tick(5000); a.send({t:"social",kind:"photo",x:3,z:4}); assert.equal(b.latest("social"),undefined);
  s.tick(11000); a.send({t:"social",kind:"photo",x:3,z:4}); assert.equal(b.latest("social").kind,"photo");
});

test("하이파이브는 받는 사람에게만", () => {
  const s=scene(), a=s.enter("가"), b=s.enter("나"), c=s.enter("다");
  a.send({t:"social",kind:"five",to:b.member.id});
  assert.deepEqual(b.latest("social"),{t:"social",kind:"five",id:a.member.id,name:"가"});
  assert.equal(c.latest("social"),undefined);
  s.tick(800); a.send({t:"social",kind:"five",to:"nobody"}); a.send({t:"social",kind:"five",to:a.member.id});
  assert.equal(c.latest("social"),undefined);
});

test("술래잡기: 시작한 사람이 술래, 가까이서만 잡고, 바로 되잡기 못 하고, 술래가 나가면 넘긴다", () => {
  const s=scene(), a=s.enter("가"), b=s.enter("나"), c=s.enter("다");
  a.send({t:"social",kind:"tagStart"}); assert.equal(b.latest("social"),undefined); // 자리가 없으면 못 시작
  a.pose(0,0); b.pose(2,0); c.pose(30,0);
  a.send({t:"social",kind:"tagStart"});
  assert.deepEqual(b.latest("social"),{t:"social",kind:"tag",start:true,it:a.member.id,name:"가",left:90000});
  s.tick(100); b.send({t:"social",kind:"tagHit",to:c.member.id}); assert.equal(c.latest("social").it,a.member.id); // 술래가 아니면 못 잡음
  a.send({t:"social",kind:"tagHit",to:c.member.id}); assert.equal(c.latest("social").it,a.member.id); // 멀면 못 잡음
  a.send({t:"social",kind:"tagHit",to:b.member.id}); assert.equal(c.latest("social").it,b.member.id);
  s.tick(800); b.send({t:"social",kind:"tagHit",to:a.member.id}); assert.equal(c.latest("social").it,b.member.id); // 3초 안 되잡기 막힘
  s.tick(2500); b.send({t:"social",kind:"tagHit",to:a.member.id}); assert.equal(c.latest("social").it,a.member.id);
  const late=s.enter("라"); assert.equal(late.latest("social").it,a.member.id); // 늦게 온 사람도 지금 술래를 안다
  a.leave(); assert.ok([b.member.id,c.member.id].includes(c.latest("social").it));
  s.tick(90000); b.send({t:"social",kind:"tagHit",to:c.member.id}); // 끝난 뒤에는 무시
  s.tick(1000); c.pose(2,0); c.send({t:"social",kind:"tagStart"}); assert.equal(b.latest("social").start,true);
});

test("깃발 경주: 둘 이상일 때 부르고, 깃발 8m 안에서만 도착, 순서대로, 늦게 온 사람도 안다", () => {
  const s=scene(), a=s.enter("가"), b=s.enter("나"), c=s.enter("다");
  a.pose(0,0); b.pose(2,0); c.pose(4,0);
  a.send({t:"social",kind:"dash",x:100,z:50,label:"  중앙<도서관>  "});
  assert.deepEqual(b.latest("social"),{t:"social",kind:"dash",id:a.member.id,name:"가",x:100,z:50,label:"중앙도서관",left:120000});
  s.tick(1000); b.send({t:"social",kind:"dash",x:0,z:0}); assert.equal(c.latest("social").label,"중앙도서관"); // 진행 중에는 새로 못 부름
  b.send({t:"social",kind:"dashDone"}); assert.equal(c.latest("social").kind,"dash"); // 멀면 도착 아님
  b.pose(95,50); b.send({t:"social",kind:"dashDone"}); assert.deepEqual([c.latest("social").kind,c.latest("social").n,c.latest("social").ms],["dashRank",1,1000]);
  b.send({t:"social",kind:"dashDone"}); a.pose(101,51); a.send({t:"social",kind:"dashDone"});
  assert.deepEqual(c.messages.filter(m=>m.t==="social"&&m.kind==="dashRank").map(m=>m.n),[1,2]);
  const late=s.enter("라"); assert.equal(late.latest("social").late,true);
  s.tick(120000); c.pose(100,50); c.send({t:"social",kind:"dashDone"}); assert.equal(b.messages.filter(m=>m.t==="social"&&m.kind==="dashRank").length,2);
});

test("풍선 모으기: 4개 이상, 150m 안만, 5m 안에서만 터짐, 다 터지면 누가 몇 개", () => {
  const s=scene(), a=s.enter("가"), b=s.enter("나");
  a.pose(0,0); b.pose(2,0);
  a.send({t:"social",kind:"balloons",pts:[[10,0],[20,0],[30,0]]}); assert.equal(b.latest("social"),undefined); // 3개면 안 됨
  a.send({t:"social",kind:"balloons",pts:[[10,0],[20,0],[30,0],[400,0],[0,400]]}); assert.equal(b.latest("social"),undefined); // 먼 것 빼면 3개
  a.send({t:"social",kind:"balloons",pts:[[10,0],[20,0],[30,0],[0,40],"x"]});
  const st=b.latest("social"); assert.deepEqual([st.kind,st.start,st.pts.length,st.popped],["balloons",true,4,[0,0,0,0]]);
  b.send({t:"social",kind:"pop",i:0}); assert.equal(b.latest("social").start,true); // 멀면 안 터짐
  b.pose(9,1); b.send({t:"social",kind:"pop",i:0}); assert.deepEqual(a.latest("social").popped,[1,0,0,0]);
  const late=s.enter("다"); assert.deepEqual([late.latest("social").late,late.latest("social").popped],[true,[1,0,0,0]]);
  b.pose(20,0); b.send({t:"social",kind:"pop",i:1}); a.pose(30,0); a.send({t:"social",kind:"pop",i:2}); a.pose(0,39); a.send({t:"social",kind:"pop",i:3});
  const end=b.latest("social"); assert.equal(end.done,true); assert.deepEqual(end.by,{"가":2,"나":2});
  s.tick(1000); b.send({t:"social",kind:"balloons",pts:[[10,0],[20,0],[30,0],[0,40]]}); assert.equal(a.latest("social").start,true); // 끝나면 다시 부를 수 있다
});

test("같은 방 친구 신청: 한 사람에게만, 코드 모양 확인, 8초에 한 번", () => {
  const s=scene(), a=s.enter("가"), b=s.enter("나"), c=s.enter("다");
  a.send({t:"social",kind:"friendAsk",to:b.member.id,pid:"BAD!"}); assert.equal(b.latest("social"),undefined);
  a.send({t:"social",kind:"friendAsk",to:b.member.id,pid:"aaaa0001"});
  assert.deepEqual(b.latest("social"),{t:"social",kind:"friendAsk",id:a.member.id,name:"가",pid:"aaaa0001"}); assert.equal(c.latest("social"),undefined);
  a.send({t:"social",kind:"friendAsk",to:c.member.id,pid:"aaaa0001"}); assert.equal(c.latest("social"),undefined); // 8초 안
  b.send({t:"social",kind:"friendOk",to:a.member.id,pid:"bbbb0002"}); assert.equal(a.latest("social").pid,"bbbb0002");
  s.tick(8000); a.send({t:"social",kind:"friendAsk",to:c.member.id,pid:"aaaa0001"}); assert.equal(c.latest("social").kind,"friendAsk");
});

test("보물 숨기기: 자리는 서버만, 거리 단계만 알려 주고 3m 안이면 찾음", () => {
  const s=scene(), a=s.enter("가"), b=s.enter("나");
  a.pose(50,50); b.pose(0,0);
  a.send({t:"social",kind:"hideStart"});
  const st=b.latest("social"); assert.deepEqual([st.kind,st.start,st.name,st.x],["hide",true,"가",undefined]);
  a.send({t:"social",kind:"sniff"}); assert.equal(a.messages.some(m=>m.kind==="sniff"),false); // 숨긴 사람은 못 찾음
  b.send({t:"social",kind:"sniff"}); assert.equal(b.latest("social").lvl,1);
  b.send({t:"social",kind:"sniff"}); assert.equal(b.messages.filter(m=>m.kind==="sniff").length,1); // 0.8초에 한 번
  s.tick(900); b.pose(45,50); b.send({t:"social",kind:"sniff"}); assert.equal(b.latest("social").lvl,4);
  const late=s.enter("다"); assert.equal(late.latest("social").late,true);
  s.tick(900); b.pose(51,51); b.send({t:"social",kind:"sniff"});
  const f=a.latest("social"); assert.deepEqual([f.found,f.name,f.byName],[true,"나","가"]);
});

test("together OX quiz judges where people stand and hides the answer until the end", () => {
  const s = scene(), a = s.enter("출제"), b = s.enter("오"), c = s.enter("엑스"), d = s.enter("밖");
  a.pose(0, 0); b.pose(-7, 1); c.pose(7, 0); d.pose(0, 30);
  const q = { t: "문장", en: "Line" };
  a.send({ t: "social", kind: "oxStart", q, real: q, ok: true });
  const st = b.messages.findLast(m => m.kind === "ox");
  assert.ok(st.start); assert.equal(st.ok, undefined); assert.equal(st.real, undefined);
  a.send({ t: "social", kind: "oxStart", q, real: q, ok: false });
  s.tick(14000); assert.ok(!b.messages.findLast(m => m.kind === "ox").done);
  s.tick(1500);
  const done = d.messages.findLast(m => m.kind === "ox");
  assert.ok(done.done); assert.equal(done.ok, true);
  assert.deepEqual(done.right, ["오"]); assert.deepEqual(done.wrong, ["엑스"]);
  assert.equal(s.room.ox, null);
  a.send({ t: "social", kind: "oxStart", q, real: q, ok: true }); assert.equal(s.room.ox, null); // 45초 간격
});

test("rock paper scissors keeps the first hand secret and tells only the two players", () => {
  const s = scene(), a = s.enter("가"), b = s.enter("나"), c = s.enter("다");
  a.send({ t: "social", kind: "rps", to: b.member.id, c: 0 });
  const ask = b.messages.findLast(m => m.kind === "rps");
  assert.ok(ask.ask); assert.equal(ask.c, undefined);
  b.send({ t: "social", kind: "rps", to: a.member.id, c: 1 });
  const done = a.messages.findLast(m => m.kind === "rps");
  assert.ok(done.done); assert.equal(done.a.c, 0); assert.equal(done.b.c, 1);
  assert.ok(b.messages.findLast(m => m.kind === "rps").done);
  assert.ok(!c.messages.some(m => m.kind === "rps"));
  a.send({ t: "social", kind: "rps", to: b.member.id, c: 2 }); // 3초 간격
  assert.equal(a.member.rps, null);
});

test("word chain links last letters, allows initial sound rule, and ends after 20 quiet seconds", async () => {
  const { wcHeads } = await import("./room.js");
  assert.ok(wcHeads("기량").has("양")); assert.ok(wcHeads("나라").has("나")); assert.ok(wcHeads("기녀").has("여"));
  const s = scene(), a = s.enter("가"), b = s.enter("나"); a.pose(0, 0); b.pose(5, 0);
  a.send({ t: "social", kind: "wcStart", w: "캠퍼스" });
  assert.equal(b.messages.findLast(m => m.kind === "wc").w, "캠퍼스");
  b.send({ t: "social", kind: "wcSay", w: "사과" }); assert.equal(b.messages.findLast(m => m.kind === "wcNo").why, "head");
  s.tick(900); b.send({ t: "social", kind: "wcSay", w: "스님" }); assert.equal(a.messages.findLast(m => m.kind === "wc").n, 1);
  s.tick(900); a.send({ t: "social", kind: "wcSay", w: "님비" }); s.tick(900); b.send({ t: "social", kind: "wcSay", w: "스님" });
  assert.equal(b.messages.findLast(m => m.kind === "wcNo").why, "used");
  assert.equal(a.messages.findLast(m => m.kind === "wc").left, 19000); // 두 번째부터 0.5초씩 짧아진다
  s.tick(18000); assert.ok(!a.messages.findLast(m => m.kind === "wc").done);
  s.tick(1500); const d = a.messages.findLast(m => m.kind === "wc");
  assert.ok(d.done); assert.equal(d.n, 2); assert.deepEqual(d.by, { 나: 1, 가: 1 });
});

test("where-to-go poll counts one vote per person and picks the top place", () => {
  const s = scene(), a = s.enter("가"), b = s.enter("나"), c = s.enter("다"); a.pose(0, 0); b.pose(3, 0); c.pose(6, 0);
  const opts = [{ n: "도서관", en: "Library", x: 10, z: 10 }, { n: "학생회관", en: "Student Center", x: -20, z: 5 }];
  a.send({ t: "social", kind: "pollStart", opts });
  assert.ok(b.messages.findLast(m => m.kind === "poll").start);
  b.send({ t: "social", kind: "vote", i: 0 }); c.send({ t: "social", kind: "vote", i: 1 });
  s.tick(600); b.send({ t: "social", kind: "vote", i: 1 }); // 표를 바꾼다
  assert.deepEqual(a.messages.findLast(m => m.kind === "poll").counts, [0, 2]);
  s.tick(20000);
  const d = c.messages.findLast(m => m.kind === "poll");
  assert.ok(d.done); assert.equal(d.win, 1); assert.equal(s.room.poll, null);
});

test("catch ball chains catches within the window and drops on a miss", () => {
  const s = scene(), a = s.enter("가"), b = s.enter("나"), c = s.enter("다"); a.pose(0, 0); b.pose(10, 0); c.pose(60, 0);
  a.send({ t: "social", kind: "throw", to: c.member.id }); assert.equal(s.room.ball, undefined); // 너무 멀다
  a.send({ t: "social", kind: "throw", to: b.member.id });
  assert.ok(b.messages.findLast(m => m.kind === "ball").throw);
  b.send({ t: "social", kind: "catch" }); assert.equal(s.room.ball.combo, 0); // 너무 일찍
  s.tick(1000); b.send({ t: "social", kind: "catch" }); assert.equal(a.messages.findLast(m => m.kind === "ball").combo, 1); assert.equal(a.messages.findLast(m => m.kind === "ball").score, 3); // 10m는 1+2점
  b.send({ t: "social", kind: "throw", to: a.member.id }); s.tick(2700);
  const d = c.messages.findLast(m => m.kind === "ball");
  assert.ok(d.drop); assert.equal(d.combo, 1); assert.equal(d.name, "가"); assert.equal(s.room.ball, null);
});

test("golden bell OX series keeps the circles, knocks out wrong answers and ends after five", () => {
  const s = scene(), a = s.enter("출제"), b = s.enter("비"), c = s.enter("씨"); a.pose(0, 0); b.pose(-7, 0); c.pose(7, 0);
  const q = { t: "문장", en: "Line" }, ask = ok => a.send({ t: "social", kind: "oxStart", q, real: q, ok, series: true });
  ask(true); assert.equal(c.messages.findLast(m => m.kind === "ox").round, 1);
  s.tick(15100); let d = c.messages.findLast(m => m.kind === "ox");
  assert.deepEqual(d.alive, ["비"]); assert.ok(!d.final);
  a.pose(50, 50); s.tick(3000); ask(false); // 출제자가 움직여도 동그라미는 처음 자리
  assert.equal(c.messages.findLast(m => m.kind === "ox").x, 0);
  c.pose(-7, 0); s.tick(15100); d = c.messages.findLast(m => m.kind === "ox");
  assert.deepEqual([d.alive, d.revive, !!d.final], [["비"], true, false]); // 비만 살아 있었는데 틀림 → 패자 부활
  for (let r = 3; r <= 5; r++) { s.tick(3000); ask(true); s.tick(15100); }
  d = c.messages.findLast(m => m.kind === "ox"); assert.deepEqual([d.round, d.alive, !!d.final], [5, ["비"], true]); assert.equal(s.room.oxSet, null);
  ask(true); assert.equal(s.room.ox, null); // 끝난 뒤 바로 또 열 수 없다(45초)
});

test("hide treasure gives a direction hint only in the last minute", () => {
  const s = scene(), a = s.enter("숨김"), b = s.enter("찾기"); a.pose(0, 0); b.pose(0, 50);
  a.send({ t: "social", kind: "hideStart" }); a.pose(100, 100);
  b.send({ t: "social", kind: "sniff" }); assert.equal(b.messages.findLast(m => m.kind === "sniff").dir, undefined);
  s.tick(61000); b.send({ t: "social", kind: "sniff" });
  const m = b.messages.findLast(m => m.kind === "sniff"); assert.ok(Math.abs(Math.abs(m.dir) - Math.PI) < .02); // 보물은 남쪽(-z)
});

test("풍선 단계: 다 터뜨리면 띄운 사람만 10초 안에 다음 단계, 3단계에서 끝", () => {
  const s=scene(), a=s.enter("가"), b=s.enter("나"); a.pose(0,0); b.pose(0,0);
  const P=[[10,0],[20,0],[30,0],[40,0]], popAll=()=>P.forEach((q,i)=>{ b.pose(q[0],q[1]); b.send({t:"social",kind:"pop",i}); });
  a.send({t:"social",kind:"balloons",pts:P}); assert.equal(b.latest("social").wave,1);
  popAll(); let e=b.latest("social"); assert.deepEqual([e.done,e.more],[true,true]);
  b.pose(0,0); b.send({t:"social",kind:"balloons",pts:P,wave:true}); assert.equal(a.latest("social").done,true); // 남은 못 부름
  a.send({t:"social",kind:"balloons",pts:P,wave:true}); assert.deepEqual([b.latest("social").start,b.latest("social").wave],[true,2]);
  popAll(); a.send({t:"social",kind:"balloons",pts:P,wave:true}); assert.equal(b.latest("social").wave,3);
  popAll(); e=b.latest("social"); assert.deepEqual([e.done,!!e.more,e.by["나"]],[true,false,12]);
});
