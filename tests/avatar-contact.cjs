// Run with node tests/avatar-contact.cjs. Exercise the actual animation clips,
// including default body proportions and a rotated, scaled avatar parent.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

async function contact(root = path.resolve(__dirname, "..")) {
  const T = require(path.join(root, "three.min.js"));
  const source = fs.readFileSync(path.join(root, "campus-avatar.js"), "utf8");
  const line = key => source.split("\n").find(l => l.includes(" const " + key + "="));
  const start = source.indexOf(" function play("), end = source.indexOf(" function fit(", start);
  assert(start >= 0 && end > start);
  const code = ["V","PROP","reshape","tick","gaitRate"].map(line).join("\n") +
    "\n" + source.slice(start, end) + "\nreturn {bindLegRig,play,tick,gaitRate,PROP,reshape};";
  const {bindLegRig,play,tick,gaitRate,PROP,reshape} =
    new Function("T","qs","hatHair","outerShell",code)(T,new URLSearchParams(),()=>{},()=>{});
  const {window,ProgressEvent} = global;
  global.window = {THREE:T};
  global.ProgressEvent ??= class {};
  try {
    const loader = fs.existsSync(path.join(root, "avatar-gltf-loader.js")) ? "avatar-gltf-loader.js" : "gltf-loader.js";
    require(path.join(root,loader));
    let frames=0, worst=0;
    for (const body of ["m","f"]) {
      const bytes=fs.readFileSync(path.join(root,"avatar-assets","anims-"+body+".glb"));
      const glb=await new Promise((ok,fail)=>new T.GLTFLoader().parse(
        bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),"",ok,fail));
      for (const hz of [30,60,120]) {
        const dt=1/hz, model=glb.scene.clone(true), wrapper=new T.Group(), bones=new Map();
        wrapper.add(model);
        wrapper.position.set(742,12,-284);
        wrapper.rotation.y=1.17;
        wrapper.scale.set(.86,1.12,.86);
        model.traverse(o=>bones.set(o.name,o));
        const mixer=new T.AnimationMixer(model), actions={};
        for (const key of ["Idle","Walk","Run"])
          actions[key.toLowerCase()]=mixer.clipAction(glb.animations.find(c=>c.name===key));
        const a={model,body,mixer,wrapper,actions,clip:null,shape:[]};
        const foot=k=>bones.get("Foot"+k), pos=o=>o.getWorldPosition(new T.Vector3());
        const sockets=["L","R"].map(k=>bones.get("LowerLeg"+k).worldToLocal(pos(foot(k))));
        for (const [re,v] of PROP) for (const [name,b] of bones) if(re.test(name)) a.shape.push([b,v]);
        reshape(a);
        a.legRig=bindLegRig(bones);
        assert(a.legRig && !bindLegRig(new Map()),"only the expected rig accepts IK");
        a.groundY=12;
        a.groundProbe=()=>12;
        function sample(clip,speed) {
          const pace=speed ? gaitRate(a,clip,speed,.8,1.7) : 1;
          const old=a.clip, phase=key=>actions[key].time/actions[key].getClip().duration;
          play(a,clip,pace);
          if((old==="walk"&&clip==="run")||(old==="run"&&clip==="walk"))
            assert(Math.abs(phase(clip)-(phase(old)+(clip==="run"?.4:.6))%1)<1e-6,"same leading foot");
          tick(a,dt);
          for(const [j,k] of ["L","R"].entries()) {
            const gap=bones.get("LowerLeg"+k).localToWorld(sockets[j].clone()).distanceTo(pos(foot(k)));
            assert(gap<.0001,body+" "+clip+" "+hz+" Hz ankle gap "+gap);
            worst=Math.max(worst,gap);
          }
          frames++;
        }
        for(const [clip,v] of [["idle",0],["walk",7.5],["run",14],["walk",4],["idle",0]]) {
          const previous=a.appliedStride;
          sample(clip,v);
          if(clip==="idle"&&previous>1.4)assert(a.appliedStride>1.3,"stop should ease out");
          for(let j=1;j<hz;j++)sample(clip,v);
        }
        const left=pos(foot("L")),right=pos(foot("R"));
        a.groundProbe=x=>x>742?12.05:11.96;
        for(let j=0;j<hz;j++)sample("idle",0);
        for(const [k,ref] of [["L",left],["R",right]]) {
          const delta=pos(foot(k)).y-ref.y;
          assert(Math.abs(delta-(ref.x>742?.05:-.04))<.001,"independent ground contact");
        }
        a.groundProbe=()=>9;
        for(let j=0;j<hz;j++)sample("idle",0);
        assert(Math.abs(pos(foot("L")).y-left.y)<.001,"ignore unrelated floors");
        assert(Math.abs(pos(foot("R")).y-right.y)<.001,"ignore unrelated floors");
        a.groundProbe=null;
        for(let j=0;j<hz;j++){
          a.lift=j<hz*.4?.13:0;
          a.dip=j>hz*.4?.06:0;
          sample("idle",0);
        }
        assert.deepEqual(wrapper.position.toArray(),[742,12,-284],"visual overlays never move host");
      }
    }
    console.log("Avatar contact",frames,"frames, max ankle gap",worst.toFixed(6),"m");
  } finally {
    if(window===undefined) delete global.window; else global.window=window;
    if(ProgressEvent===undefined) delete global.ProgressEvent; else global.ProgressEvent=ProgressEvent;
  }
}
if(require.main===module) contact().catch(e=>{console.error(e);process.exitCode=1;});
module.exports=contact;
