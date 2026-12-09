'use strict';
const assert=require('node:assert/strict');
// Exercise the actual shipped male/female GLB clips with Three's real mixer.
// Interact contains repeated quaternion samples, which must not accumulate seating bends.
async function checkSeatAnimation(source){
 const fs=require("node:fs"),path=require("node:path"),root=path.join(__dirname,".."),T=require(path.join(root,"three.min.js"));
 const priorWindow=global.window,priorProgress=global.ProgressEvent;
 global.window={THREE:T};global.ProgressEvent??=class{constructor(type,options){this.type=type;Object.assign(this,options);}};
 try{
  require(path.join(root,"avatar-gltf-loader.js"));
  const start=source.indexOf(" const qa=new T.Quaternion()"),end=source.indexOf(" // 앉음 정도.",start),tickLine=source.split("\n").find(line=>line.includes(" const tick=(inst,dt)=>"));
  assert(start>=0&&end>start&&tickLine,"seating and tick functions");
  const {sit,tick,bend}=new Function("T","reshape","hatHair","outerShell",source.slice(start,end)+"\n"+tickLine+"\nreturn {sit,tick,bend};")(T,()=>{},()=>{},()=>{});
  const names=["UpperLegL","LowerLegL","UpperLegR","LowerLegR"];let checks=0;
  for(const body of ["m","f"]){
   const bytes=fs.readFileSync(path.join(root,"avatar-assets","anims-"+body+".glb"));
   const base=await new Promise((resolve,reject)=>new T.GLTFLoader().parse(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),"",resolve,reject));
   for(const clip of ["Interact","Idle"]){
    const make=()=>{const model=base.scene.clone(true),wrapper=new T.Group(),bones={};wrapper.add(model);model.traverse(o=>bones[o.name]=o);const mixer=new T.AnimationMixer(model);mixer.clipAction(base.animations.find(c=>c.name===clip)).play();return {wrapper,bones,mixer};};
    const inst=make(),ref=make();
    const compare=label=>{for(const name of names){
     const q=inst.bones[name].quaternion.toArray(),r=ref.bones[name].quaternion.toArray();
     const d=Math.min(q.reduce((s,v,i)=>s+(v-r[i])**2,0),q.reduce((s,v,i)=>s+(v+r[i])**2,0));
     assert(d<1e-10,body+"/"+clip+" "+label+" "+name+" quaternion drift "+d);checks++;
    }};
    for(let i=0;i<150;i++){
     const dt=i%17===0?0:1/60,amount=i<120?1:i<135?.4:0;
     tick(inst,dt);ref.mixer.update(dt);compare("base "+i);
     sit(inst,amount);const saved=names.map(name=>ref.bones[name].quaternion.clone());
     if(amount>.01){ref.wrapper.updateMatrixWorld(true);for(const side of ["L","R"]){bend(ref.bones["UpperLeg"+side],-1.5*amount,ref);bend(ref.bones["LowerLeg"+side],1.55*amount,ref);}}
     compare("seat "+i);sit(inst,amount);compare("repeat "+i);
     names.forEach((name,j)=>ref.bones[name].quaternion.copy(saved[j]));
    }
   }
  }
  console.log("Actual GLB seating regression:",checks,"checks");
 }finally{
  if(priorWindow===undefined)delete global.window;else global.window=priorWindow;
  if(priorProgress===undefined)delete global.ProgressEvent;else global.ProgressEvent=priorProgress;
 }
}


module.exports=checkSeatAnimation;
if(require.main===module)checkSeatAnimation(require('node:fs').readFileSync(require('node:path').join(__dirname,'../campus-avatar.js'),'utf8')).catch(e=>{console.error(e);process.exitCode=1;});
