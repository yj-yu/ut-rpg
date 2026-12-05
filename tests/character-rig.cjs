// Evaluate the actual rig factory against pinned Three.js without booting a map.
const fs=require("node:fs"),vm=require("node:vm"),assert=require("node:assert/strict"),path=require("node:path");
const root=process.argv[2]||path.join(__dirname,".."),T=require(path.join(root,"three.min.js"));
const src=fs.readFileSync(path.join(root,"player.js"),"utf8"),end=src.indexOf("    // 시작 자리와 바라보는 쪽은");
assert(end>0);const K={T,scene:new T.Scene(),camera:new T.PerspectiveCamera(),bounds:[-100,-100,100,100],onBuilt(fn){fn()}};
vm.runInNewContext(src.slice(0,end)+"  });\n})();",{window:{KRPG:K},performance:{now:()=>0}});
const m=K.makeStudent(),r=m.userData;assert.equal(r.rigVersion,2);
const anchor=new T.Vector3(0,.75,0),v=new T.Vector3(),q=new T.Vector3();
let worst=0,ground=0,spread=0,poses=0;
function inspect(){
 m.updateMatrixWorld(true);
 const pelvis=r.pelvis.getWorldPosition(v);
 for(const [i,l] of [r.legL,r.legR].entries()){
  const pivot=r.hips[i].getWorldPosition(q);
  assert(pivot.distanceTo(pelvis)<.12,"hip detached from pelvis");
  const thigh=r.hips[i].children.find(x=>x.isMesh);
  const knee=r.knees[i];const shin=knee.children.find(x=>x.isMesh);
  const a=thigh.localToWorld(new T.Vector3(0,-.175,0));
  const b=shin.localToWorld(new T.Vector3(0,.175,0));
  worst=Math.max(worst,a.distanceTo(b));assert(a.distanceTo(b)<1e-5,"knee connection separated");
 }
 const waist=r.torso.localToWorld(anchor.clone());assert(waist.distanceTo(pelvis)<1e-5,"torso waist drifted");
 for(const a of r.ankles){const pos=a.getWorldPosition(new T.Vector3());assert(Number.isFinite(pos.y));}
 poses++;
}
for(const run of [false,true])for(const amount of [0,.25,.5,1])for(let i=0;i<120;i++){K.humanGait(m,i*Math.PI/60,run,false,amount);inspect();for(const a of r.ankles){const y=a.getWorldPosition(new T.Vector3()).y;ground=Math.min(ground,y);}}
K.humanGait(m,1,true,true,1);inspect();
for(let i=0;i<=12;i++){K.humanSeatPose(m,i/10,.05);inspect();}
K.resetHumanPose(m);inspect();assert.equal(r.legL.position.y,.75);assert.equal(r.body.scale.y,1.18);assert(ground>-.03,"ankle below floor "+ground);
assert.equal(poses,975,"unexpected pose coverage");
console.log(JSON.stringify({rig:2,poses,maxKneeGap:worst,minAnkleHeight:ground,meshCount:(()=>{let n=0;m.traverse(x=>{if(x.isMesh)n++});return n})()}));


const skin=r.trousers;assert(skin?.isSkinnedMesh);
const sg=skin.geometry,index=sg.index.array,pos=sg.attributes.position,em=new Map();
for(let i=0;i<index.length;i+=3)for(let j=0;j<3;j++){const a=index[i+j],b=index[i+(j+1)%3],k=a<b?a+","+b:b+","+a;em.set(k,(em.get(k)||0)+1);}
assert([...em.values()].every(n=>n===2),"open trouser seam");
const rr=Array.from({length:pos.count},(_,i)=>new T.Vector3().fromBufferAttribute(pos,i)),vv=rr.map(()=>new T.Vector3()),ee=[...em.keys()].map(k=>k.split(",").map(Number)),ll=ee.map(([a,b])=>rr[a].distanceTo(rr[b]));let stretch=0,skinPoses=0;
function inspectSkin(){m.updateMatrixWorld(true);skin.skeleton.update();for(let i=0;i<vv.length;i++){vv[i].copy(rr[i]);skin.applyBoneTransform(i,vv[i]);assert(Number.isFinite(vv[i].lengthSq()));}for(let j=0;j<ee.length;j++){const [a,b]=ee[j],len=vv[a].distanceTo(vv[b]);assert(len<.25,"edge too long");if(ll[j]>.007)stretch=Math.max(stretch,len/ll[j]);}assert(stretch<3.5,"excess stretch "+stretch);skinPoses++;}
for(const run of [false,true])for(const amount of [0,.25,.5,1])for(let i=0;i<120;i++){K.humanGait(m,i*Math.PI/60,run,false,amount);inspectSkin();}
K.humanGait(m,1,true,true,1);inspectSkin();for(let i=0;i<=12;i++){K.humanSeatPose(m,i/10,.05);inspectSkin();}K.resetHumanPose(m);inspectSkin();
assert.equal(skinPoses,975);assert(!K.makeStudent("#ffffff",{instanced:true}).userData.trousers);assert.equal(K.makeStudent().userData.trousers.geometry,skin.geometry);
console.log(JSON.stringify({skinPoses,vertices:pos.count,triangles:index.length/3,nonManifoldEdges:0,stretch}));
