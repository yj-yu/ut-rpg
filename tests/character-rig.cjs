// Evaluate the actual rig factory against pinned Three.js without booting a map.
const fs=require("node:fs"),vm=require("node:vm"),assert=require("node:assert/strict"),path=require("node:path");
const root=process.argv[2]||path.join(__dirname,".."),T=require(path.join(root,"three.min.js"));
const src=fs.readFileSync(path.join(root,"player.js"),"utf8"),end=src.indexOf("    // 시작 자리와 바라보는 쪽은");
assert(end>0);const K={T,scene:new T.Scene(),camera:new T.PerspectiveCamera(),bounds:[-100,-100,100,100],onBuilt(fn){fn()}};
vm.runInNewContext(src.slice(0,end)+"  });\n})();",{window:{KRPG:K},performance:{now:()=>0}});
const m=K.makeStudent(),r=m.userData;assert.equal(r.rigVersion,2);
const anchor=new T.Vector3(0,.75,0),v=new T.Vector3(),q=new T.Vector3();
let worst=0,ground=0,spread=0;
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
}
for(const run of [false,true])for(const amount of [0,.25,.5,1])for(let i=0;i<120;i++){K.humanGait(m,i*Math.PI/60,run,false,amount);inspect();for(const a of r.ankles){const y=a.getWorldPosition(new T.Vector3()).y;ground=Math.min(ground,y);}}
K.humanGait(m,1,true,true,1);inspect();
for(let i=0;i<=12;i++){K.humanSeatPose(m,i/10,.05);inspect();}
K.resetHumanPose(m);inspect();assert.equal(r.legL.position.y,.75);assert.equal(r.body.scale.y,1.18);assert(ground>-.03,"ankle below floor "+ground);
console.log(JSON.stringify({rig:2,poses:974,maxKneeGap:worst,minAnkleHeight:ground,meshCount:(()=>{let n=0;m.traverse(x=>{if(x.isMesh)n++});return n})()}));
