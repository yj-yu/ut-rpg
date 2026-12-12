'use strict';
// Run the shipped crowd renderer against both shipped skeletons. In particular,
// idle animation tracks may skip repeated transforms on consecutive frames.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),T=require(path.join(root,'three.min.js'));
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const src=read('campus-avatar.js'),start=src.indexOf('  function animateCrowd(');
const end=src.indexOf('\n  }',src.indexOf('  function posePedestrianHead(',start));
assert.ok(start>0&&end>start);
const K={vehicles:{},combat:{}},P={pos:new T.Vector3(1,0,2)};
const {animateCrowd,pedestrianFacing}=new Function('K','P','T','play','tick',
 src.match(/^ const gaitRate=.*$/m)[0]+'\n'+src.slice(start,end+4)+'\nreturn {animateCrowd,pedestrianFacing};')(
 K,P,T,(inst,clip,rate)=>Object.assign(inst,{clip,rate}),(inst,dt)=>inst.mixer.update(dt));
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' vs '+b);
const wrap={facing:Math.PI-.02};
near(pedestrianFacing(wrap,-Math.PI+.02,0),Math.PI-.02);
assert.ok(pedestrianFacing(wrap,-Math.PI+.02,.05)>Math.PI-.02,'turn 2 degrees, not 358');

async function test(){
 global.window={THREE:T};global.ProgressEvent??=class{};
 require(path.join(root,'avatar-gltf-loader.js'));
 for(const body of ['m','f']){
  const bytes=fs.readFileSync(path.join(root,'avatar-assets','anims-'+body+'.glb'));
  const glb=await new Promise((resolve,reject)=>new T.GLTFLoader().parse(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'',resolve,reject));
  const make=()=>{
   const model=glb.scene.clone(true),wrapper=new T.Group(),mixer=new T.AnimationMixer(model);
   wrapper.add(model);mixer.clipAction(glb.animations.find(c=>c.name==='Idle')).play();
   const inst={wrapper,mixer,model,height:1.75,minY:0,body};
   return {inst,obj:{index:0,position:new T.Vector3(),yaw:0},speed:0,first:true,last:new T.Vector3()};
  };
  for(const fps of [30,60,120]){
   const r=make(),ref=make(),head=r.inst.model.getObjectByName('Head'),base=ref.inst.model.getObjectByName('Head');
   const frame=(count=1)=>{while(count--){animateCrowd(r,1/fps);ref.inst.mixer.update(1/fps);}};
   const same=q=>q.toArray().forEach((v,i)=>near(v,head.quaternion.toArray()[i]));
   const clean=()=>same(base.quaternion);
   P.pos.set(1,0,-2);frame(fps);clean();assert.ok(!r.nod&&!r.gaze,'no backwards glance');
   P.pos.set(1,5,2);frame(fps);clean();assert.ok(!r.noticed,'other floor');
   K.vehicles.active={};P.pos.y=0;frame(fps);clean();assert.ok(!r.noticed,'in vehicle');
   K.vehicles.active=null;frame(.3*fps);
   near(r.gaze,Math.atan2(1,2)*(1-Math.exp(-7*.3)));assert.ok(r.nod>.13,'one nod');
   assert.ok(Math.abs(head.quaternion.dot(base.quaternion))<.999,'real head turns');
   const q=head.quaternion.clone();
   for(let i=0;i<60;i++)animateCrowd(r,0);
   same(q);
   frame(4*fps);clean();assert.ok(!r.nod&&!r.gaze,'returns to neutral');
   P.pos.set(7,0,2);frame();P.pos.x=1;frame(.3*fps);clean();
   P.pos.x=10;frame();P.pos.x=1;frame(.3*fps);assert.ok(r.nod>.13,'new encounter');
   r.obj.prone=1;frame();clean();assert.equal(r.inst.clip,'death');
   r.obj.prone=0;r.obj.anger=1;frame();clean();
   r.obj.anger=0;r.obj.position.x+=.15;frame();assert.equal(r.inst.clip,'walk');
   assert.ok(Number.isFinite(r.inst.rate));near(r.inst.wrapper.position.x,r.obj.position.x);
  }
 }
 console.log('NPC gaze, nod, wrap, interruption and GLB pose recovery passed at 30/60/120 Hz');
}
test().catch(e=>{console.error(e);process.exitCode=1;});

// Verify the conversation hold on the engines that use the talk event.
const combat=read('combat.js'),event=combat.indexOf('    K.on?.("talk",');
if(event>=0){
 const end=combat.indexOf('    K.combat =',event);
 let onTalk,replica=false,steps=0;
 const person={hp:60,rest:0,route:[[0,0],[3,0]],next:1,anger:0,windup:0,flinch:0,position:new T.Vector3()};
 const engine={on:(name,handler)=>{assert.equal(name,'talk');onTalk=handler;},
  ambient:{replica:()=>replica,followPeer:()=>null}};
 const player={pos:new T.Vector3(1,0,1)};
 const update=new Function('K','P','pedestrians','walkTo','unavailable',
  'const dodge=()=>false,renderPerson=()=>{};\n'+combat.slice(event,end)+'\nreturn updatePerson;')(
  engine,player,[person],()=>{steps++;return true;},()=>engine.riding);
 onTalk({person});update(person,0,.05);near(person.yaw,Math.PI/4);assert.equal(steps,0);
 player.pos.x=-1;update(person,0,.05);near(person.yaw,-Math.PI/4);
 for(let i=0;i<82;i++)update(person,0,.05);
 assert.ok(steps>0&&person.chat===0&&person.next===1,'resumes route');
 onTalk({person});player.pos.x=7;update(person,0,.05);assert.equal(person.chat,0);
 player.pos.x=1;onTalk({person});engine.riding=true;update(person,0,.05);assert.equal(person.chat,0);
 engine.riding=false;onTalk({person});replica=true;update(person,0,.05);assert.equal(person.chat,0);
 onTalk({person});assert.equal(person.chat,0,'no stale timer after authority handoff');
 console.log('Conversation faces player, cancels cleanly and preserves route');
}
