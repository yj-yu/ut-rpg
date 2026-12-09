// Actual game boot and authored GLB locomotion/wardrobe smoke, not a joint-only test.
const assert=require("node:assert/strict");
async function checkPeerRigLifecycle(source,netSource){
 const a=source.indexOf("  function candidates(){"),b=source.indexOf("  function animateRig(",a);
 const n=netSource.indexOf("    function removePeer("),m=netSource.indexOf("    function updateCabSeats(",n);
 if(a<0||b<0||n<0||m<0)throw Error("peer lifecycle functions not found");
 const run=new Function("assert",`return (async()=>{
  const rigs=new Set(),dressed=new Map(),loading=new Set(),peers=new Map(),wanted=new Set(),handlers={},releases=[];
  let resolveMake,rejectMake,now=0,attempts=0;
  const performance={now:()=>now};
  const make=()=>new Promise((resolve,reject)=>{attempts++;resolveMake=resolve;rejectMake=reject;}),paint=(inst,look)=>{inst.painted=look;},play=()=>{},wearProps=()=>{},fit=()=>{},setAnchor=()=>{},setAvatarShadows=()=>{};
  const release=inst=>releases.push(inst),lookOf=c=>c.obj.pose?.look||{style:[]},sameParts=(a,b)=>a.head===b.head,low=false,farReady=false;
  const T={Vector3:class{distanceTo(){return 1;}}},scratch=new T.Vector3(),cam={position:{}},P={mesh:{}};
  const scene={visible:true,remove(g){g.parent=null;},add(){}},K={scene,net:{peers},combat:{pedestrians:[]},on(n,f){handlers[n]=f;},emit(n,x){handlers[n]?.(x);}};
  const shown=o=>{for(let p=o;p;p=p.parent){if(!p.visible)return false;if(p===scene)return true;}return false;};
  const budget={peer:6,other:4,crowd:10},range={peer:140,other:90,crowd:60},clearProxy=()=>{};
  const add=id=>{const group={parent:scene,visible:true},mesh={parent:group,visible:true,userData:{figure:{visible:true}},getWorldPosition(){},add(){}};
   const peer={id,mesh,group,pose:{},unregister(){},label:{material:{map:{dispose(){}},dispose(){}}}};
   rigs.add(mesh);peers.set(id,peer);return peer;};
  `+source.slice(a,b)+netSource.slice(n,m)+`
  // A remote user seated in a vehicle can still have a visible mesh for one frame.
  const car=add("car");car.pose.vehicle="sedan";assert.equal(candidates().length,0,"vehicle peer must not be treated as a local NPC");
  assert.equal(rigs.has(car.mesh),false,"peer should not occupy the NPC registry");
  removePeer(car);assert.equal(peers.size,0);
  // Depart before the first candidate scan (the mesh is still parented to the detached group).
  const quick=add("quick");removePeer(quick);assert.equal(quick.mesh.parent,quick.group);assert.equal(rigs.has(quick.mesh),false,"departed peer must not leak into the rig registry");
  // Depart while an outfit is still loading. Its result must be released, never attached.
  const pending=add("pending"),c=candidates()[0];assert.equal(c.kind,"peer");wanted.add(c.key);dress(c);assert.equal(loading.has(c.key),true);
  removePeer(pending);assert.equal(wanted.has(c.key),false);const late={};resolveMake(late);await Promise.resolve();await Promise.resolve();
  assert.equal(dressed.has(c.key),false);assert.equal(loading.has(c.key),false);assert.equal(releases.includes(late),true);
  // A live dressed peer is returned immediately when it leaves, not on the next scan.
  const live=add("live"),l=candidates()[0];wanted.add(l.key);dress(l);const inst={wrapper:{}};resolveMake(inst);await Promise.resolve();await Promise.resolve();
  assert.equal(dressed.has(l.key),true);assert.equal(l.host.userData.figure.visible,false);removePeer(live);
  assert.equal(dressed.has(l.key),false);assert.equal(l.host.userData.figure.visible,true);assert.equal(releases.includes(inst),true);assert.equal(wanted.size,0);
  // A peer may enter a vehicle or change clothes before the next 400 ms candidate scan.
  const rider=add("rider"),rc=candidates()[0];wanted.add(rc.key);dress(rc);
  rider.pose.vehicle="sedan";const riding={wrapper:{}};resolveMake(riding);await Promise.resolve();await Promise.resolve();
  assert.equal(dressed.has(rc.key),false,"a completed load must not dress a seated peer");
  assert.equal(releases.includes(riding),true);assert.equal(loading.has(rc.key),false);removePeer(rider);
  const change=add("change");change.pose.look={head:"old",color:"blue"};
  const cc=candidates()[0];wanted.add(cc.key);dress(cc);change.pose.look={head:"new",color:"red"};
  const stale={wrapper:{}};resolveMake(stale);await Promise.resolve();await Promise.resolve();
  assert.equal(dressed.has(cc.key),false,"a superseded outfit must not flash on screen");
  assert.equal(releases.includes(stale),true);assert.equal(cc.host.userData.figure.visible,true);assert.equal(loading.has(cc.key),false);
  dress(cc);change.pose.look={head:"new",color:"green"};const current={wrapper:{}};resolveMake(current);await Promise.resolve();await Promise.resolve();
  assert.equal(dressed.has(cc.key),true,"same parts should reuse the completed skeleton");
  assert.equal(current.painted.color,"green","latest colors must be applied");
  assert.equal(dressed.get(cc.key).lookKey,JSON.stringify(change.pose.look));removePeer(change);
  assert.equal(rigs.size,0);assert.equal(peers.size,0);assert.equal(loading.size,0);
  // A failed GLB must leave the classic rig visible and allow a later retry,
  // not request the same broken outfit on every 400 ms candidate scan.
  const failed=add("failed"),fc=candidates()[0];wanted.add(fc.key);
  const before=attempts;dress(fc);rejectMake(Error("fixture unavailable"));
  await Promise.resolve();await Promise.resolve();await Promise.resolve();
  assert.equal(loading.has(fc.key),false);assert.equal(dressed.has(fc.key),false);
  assert.equal(fc.host.userData.figure.visible,true);
  for(let i=0;i<24;i++){now+=400;dress(fc);}
  assert.equal(attempts,before+1,"failed outfit must back off across candidate scans");
  now=10000;dress(fc);assert.equal(attempts,before+2,"retry after cooldown");
  const recovered={wrapper:{}};resolveMake(recovered);await Promise.resolve();await Promise.resolve();
  assert.equal(dressed.has(fc.key),true);assert.equal(fc.host.userData.figure.visible,false);
  removePeer(failed);assert.equal(releases.includes(recovered),true);
  assert.equal(loading.size,0);assert.equal(dressed.size,0);assert.equal(peers.size,0);
  // A pedestrian entering a car or disappearing during loading must not briefly render twice.
  const person={position:{distanceTo(){return 1;}},driver:false};
  K.combat.pedestrians.push(person);const pc=candidates()[0];wanted.add(pc.key);dress(pc);
  person.driver=true;const driverRig={wrapper:{}};resolveMake(driverRig);await Promise.resolve();await Promise.resolve();
  assert.equal(dressed.has(person),false,"do not attach a pedestrian after it starts driving");
  assert.equal(!!person.avatarDressed,false);assert.equal(releases.includes(driverRig),true);assert.equal(loading.has(person),false);
  person.driver=false;dress(pc);K.combat.pedestrians.splice(0);const goneRig={wrapper:{}};resolveMake(goneRig);await Promise.resolve();await Promise.resolve();
  assert.equal(dressed.has(person),false,"do not attach a removed pedestrian");assert.equal(releases.includes(goneRig),true);
  K.combat.pedestrians.push(person);dress(pc);const activeRig={wrapper:{}};resolveMake(activeRig);await Promise.resolve();await Promise.resolve();
  assert.equal(dressed.has(person),true);assert.equal(person.avatarDressed,true);
  assert.equal(validCandidate(dressed.get(person)),true);person.driver=true;
  assert.equal(validCandidate(dressed.get(person)),false,"active driver must be undressed before animation");
  undress(person);assert.equal(person.avatarDressed,false);assert.equal(releases.includes(activeRig),true);wanted.delete(person);K.combat.pedestrians.splice(0);
  // A visible remote proxy should not keep a dressed on-foot rig after vehicle entry.
  const seated=add("seated"),sc=candidates()[0];wanted.add(sc.key);dress(sc);const seatedRig={wrapper:{}};resolveMake(seatedRig);await Promise.resolve();await Promise.resolve();
  assert.equal(validCandidate(dressed.get(sc.key)),true);seated.pose.vehicle="sedan";assert.equal(validCandidate(dressed.get(sc.key)),false);
  undress(sc.key);assert.equal(sc.host.userData.figure.visible,true);assert.equal(releases.includes(seatedRig),true);removePeer(seated);
  const hidden=add("hidden"),hc=candidates()[0];rigs.add(hidden.mesh);peers.delete(hidden.id);hc.kind="other";hc.obj=hidden.mesh;
  wanted.add(hc.key);dress(hc);hidden.mesh.visible=false;const hiddenRig={wrapper:{}};resolveMake(hiddenRig);await Promise.resolve();await Promise.resolve();
  assert.equal(dressed.has(hc.key),false,"do not attach a hidden local NPC");assert.equal(releases.includes(hiddenRig),true);assert.equal(loading.has(hc.key),false);

 })();`);
 await run(assert);
}

async function checkWardrobeSave(source){
 const pStart=source.indexOf("function persist(){"),pEnd=source.indexOf("const playerClip",pStart);
 const start=source.indexOf("async()=>{ok.disabled=true;const done=await apply(draft);"),end=source.indexOf(',"aw-ok");',start);
 if(pStart<0||pEnd<0||start<0||end<0)throw Error("wardrobe save not found");
 const run=new Function("assert",`return (async()=>{
  const KEY="profile",INTRO="intro",profile={head:"new"},draft=profile,L=(ko,en)=>en;
  let fail="",saved="old",marker="",wavePending=0,done=true;
  const localStorage={setItem(k,v){if(k===fail)throw Error("quota");if(k===KEY)saved=v;else marker=v;}};
  const apply=async()=>done,dialog={open:true,returnValue:"",close(v){this.open=false;this.returnValue=v;}},ok={disabled:false,isConnected:true},msg={textContent:""};
  `+source.slice(pStart,pEnd)+"\nconst confirm="+source.slice(start,end)+`;
  fail=KEY;await confirm();assert.equal(dialog.open,true,"failed profile write must leave wardrobe open");assert.equal(saved,"old");assert.equal(wavePending,0);assert.equal(ok.disabled,false);assert.match(msg.textContent,/Could not save/);
  fail=INTRO;await confirm();assert.equal(dialog.open,false,"optional marker failure must not misreport a successful save");assert.equal(saved,JSON.stringify(profile));assert.equal(dialog.returnValue,"ok");assert.equal(wavePending,1.6);assert.equal(marker,"");
  dialog.open=true;wavePending=0;done=false;fail="";await confirm();assert.equal(dialog.open,true);assert.equal(wavePending,0);assert.match(msg.textContent,/Could not load/);
 })();`);
 await run(assert);
}

function checkAvatarRelease(source){
 const start=source.indexOf(" function release(inst){"),end=source.indexOf("\n function play(",start);
 if(start<0||end<0)throw Error("avatar release not found");
 const helper=source.slice(source.indexOf(" function dropOwnedAppearance("),source.indexOf(" function paint("));
 const restore=source.slice(source.indexOf(" function restoreSeat("),source.indexOf(" function sit("));
 const pool=new Map(),release=new Function("pool","wearProps",helper+restore+source.slice(start,end)+"\nreturn release;")(pool,()=>{});
 let disposed=0,uncached=0;
 const make=(key,withHair)=>({key,clip:"walk",model:{},mixer:{stopAllAction(){},uncacheRoot(){uncached++;}},wrapper:{removeFromParent(){},rotation:{set(){}},position:{set(){}}},pieces:[{mesh:{skeleton:{dispose(){disposed++;}}}},...(withHair?[{mesh:{isMesh:true}}]:[]),{mesh:{skeleton:{dispose(){disposed++;}}}}]});
 for(let i=0;i<4;i++)release(make("hair",true));
 assert.equal(pool.get("hair").length,4);assert.equal(disposed,0);
 release(make("hair",true)); // a swapped hairstyle is a plain Mesh, without a skeleton
 assert.equal(pool.get("hair").length,4);assert.equal(disposed,2);assert.equal(uncached,1);
 for(let i=0;i<5;i++)release(make("plain",false));
 assert.equal(pool.get("plain").length,4);assert.equal(disposed,4);assert.equal(uncached,2);
 // A long walk or repeated outfit changes create many distinct keys.
 // Four per key alone did not cap retained skeletons and mixers.
 for(let i=0;i<80;i++)release(make("outfit-"+i,true));
 assert.equal([...pool.values()].reduce((n,l)=>n+l.length,0),24,"total idle rig budget");
 assert.equal(pool.size,18,"only accepted outfit keys should be retained");
 assert.equal(disposed,132);assert.equal(uncached,66);
 // Empty buckets left by a pool hit must not grow without bound.
 pool.get("hair").splice(0);release(make("new-look",true));
 assert(!pool.has("hair"));assert.equal(pool.get("new-look").length,1);
 assert.equal([...pool.values()].reduce((n,l)=>n+l.length,0),21);

}

function checkOwnedAppearance(source){
 const paintStart=source.indexOf(" function paint(inst,p){"),helperStart=source.indexOf(" function dropOwnedAppearance("),end=source.indexOf("\n // 캐릭터 하나에 소품",paintStart);
 if(paintStart<0||end<0)throw Error("avatar paint not found");
 let tieDisposed=0,badgeDisposed=0,sharedDisposed=0,detached=0;
 const shared={dispose(){sharedDisposed++;}};
 const group=children=>({children,removeFromParent(){detached++;}});
 const tieGroup=()=>group([1,2,3].map(()=>({geometry:{dispose(){tieDisposed++;}},material:shared})));
 const varsityBadge=()=>group([{geometry:shared,material:{map:shared,dispose(){badgeDisposed++;}}}]);
 const code=source.slice(helperStart<0?paintStart:helperStart,end);
 const paint=new Function("hairHexOf","tieGroup","varsityBadge","schoolColor",code+"\nreturn paint;")(()=>"#111111",tieGroup,varsityBadge,()=>"#123456");
 const inst={pieces:[],headFrame:{uuid:"head",add(){}},chestSpot:{},chestBone:{add(){}},model:{getObjectByName(){return null;}}};
 const p={colors:{top:"#112233"},tie:1,varsity:true,face:0};
 paint(inst,p);assert.equal(tieDisposed,0);assert.equal(badgeDisposed,0);
 paint(inst,p);assert.equal(detached,0,"unchanged appearance must retain its attachments");
 paint(inst,{...p,tie:2,colors:{top:"#223344"}});assert.equal(tieDisposed,3,"old hairstyle geometry must be released");assert.equal(badgeDisposed,1,"old patch material must be released");
 paint(inst,{...p,tie:0,varsity:false});assert.equal(tieDisposed,6);assert.equal(badgeDisposed,2);assert.equal(inst.tieObj,null);assert.equal(inst.badge,null);assert.equal(sharedDisposed,0,"shared geometry/material/texture must survive");
 for(let i=0;i<40;i++){paint(inst,{...p,tie:1,varsity:true});paint(inst,{...p,tie:0,varsity:false});}
 assert.equal(tieDisposed,126);assert.equal(badgeDisposed,42);assert.equal(sharedDisposed,0);
 const releaseStart=source.indexOf(" function release(inst){"),releaseEnd=source.indexOf("\n function play(",releaseStart);
 const pool=new Map([["same",[{}, {}, {}, {}]]]);
 const restore=source.slice(source.indexOf(" function restoreSeat("),source.indexOf(" function sit("));
 const release=new Function("pool","wearProps",source.slice(helperStart,paintStart)+restore+source.slice(releaseStart,releaseEnd)+"\nreturn release;")(pool,()=>{});
 const spare={...inst,key:"spare",tieObj:tieGroup(),badge:varsityBadge(),mixer:{stopAllAction(){},uncacheRoot(){}},wrapper:{removeFromParent(){},rotation:{set(){}},position:{set(){}}}};
 release(spare);assert.equal(tieDisposed,126,"pooled attachment remains owned by pooled rig");assert.equal(badgeDisposed,42);
 const rejected={...spare,key:"same",tieObj:tieGroup(),badge:varsityBadge()};
 release(rejected);assert.equal(tieDisposed,129);assert.equal(badgeDisposed,43);assert.equal(rejected.tieObj,null);assert.equal(rejected.badge,null);assert.equal(sharedDisposed,0);
}
const avatarSource=require("node:fs").readFileSync(require("node:path").join(__dirname,"../campus-avatar.js"),"utf8");
checkAvatarRelease(avatarSource);
checkOwnedAppearance(avatarSource);
async function checkPooledShadows(source){
 const a=source.indexOf(" function setAvatarShadows("),b=source.indexOf(" async function make(profile){"),end=source.indexOf("\n  const body=bodies.get(profile.body);",b);
 // Run the actual pool-hit path, without any GLB loading or a mock implementation of the fix.
 if(b<0||end<0)throw Error("avatar pool path not found");
 let checks=0;
 for(const tier of ["low","mid","high"])for(const previous of [false,true])for(const shell of [false,true]){
  const inst={pieces:[{mesh:{castShadow:previous}},{mesh:{castShadow:previous}}],shells:shell?[{castShadow:previous}]:[]};
  const pool=new Map([["same",[inst]]]),K={tier};
  const make=new Function("pool","partsKey","K",source.slice(a<0?b:a,end)+"\n }\nreturn make;")(pool,()=>"same",K);
  const reused=await make({});assert.equal(reused,inst);checks++;
  for(const mesh of [...inst.pieces.map(pc=>pc.mesh),...inst.shells]){assert.equal(mesh.castShadow,tier!=="low","reused avatar inherited old owner's shadow setting");checks++;}
  assert.equal(pool.get("same").length,0);checks++;
 }
 // Verify the role budget also covers already-created outer clothing.
 const helperEnd=source.indexOf("\n async function make(",a);
 const setShadows=new Function(source.slice(a,helperEnd)+"\nreturn setAvatarShadows;")();
 const inst={pieces:[{mesh:{castShadow:true}}],shells:[{castShadow:true}]};
 for(const enabled of [false,true,false]){setShadows(inst,enabled);assert.equal(inst.pieces[0].mesh.castShadow,enabled);assert.equal(inst.shells[0].castShadow,enabled);checks+=2;}
 return checks;
}

async function checkInitialAssetRecovery({browser,base,out}){
 for(const mobile of [false,true]){
  const name=mobile?"mobile":"desktop",page=await browser.newPage(mobile?{viewport:{width:390,height:844},hasTouch:true,isMobile:true}:{viewport:{width:1280,height:800}});
  const saved={body:"m",head:"m-casualhoodie-head",top:"m-casualhoodie-top",legs:"m-casualhoodie-legs",feet:"m-casualhoodie-feet",colors:{hair:"#123456",top:"#2f7d5b"}};
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  let blockManifest=!mobile,blockHead=true,manifests=0,failedHeads=0;
  const site=new URL(base);
  await page.route(u=>u.origin===site.origin&&u.pathname.startsWith(site.pathname+"avatar-assets/"),async route=>{
   const path=new URL(route.request().url()).pathname;
   if(path.endsWith("/manifest.json")){manifests++;if(blockManifest)return route.fulfill({status:503,body:"QA manifest unavailable"});}
   if(path.endsWith("/m-casualhoodie-head.glb")&&blockHead){failedHeads++;return route.fulfill({status:503,body:"QA GLB unavailable"});}
   await route.continue();
  });
  const failed=()=>page.waitForFunction(()=>window.__g?.avatar?.status==="failed"&&!document.getElementById("hud").hidden,null,{timeout:150000});
  const ready=()=>page.waitForFunction(()=>window.__g?.avatar?.status==="ready",null,{timeout:150000});
  const fallback=async()=>assert(await page.evaluate(()=>!__g.avatar.model&&__g.player.mesh.userData.figure.visible),"classic fallback should remain visible");
  const retry=async()=>{
   const prev=manifests;
   assert(await page.evaluate(()=>{const a=__g.avatar;a.open();const p=a.pending;a.open();return a.status==="loading"&&a.pending===p&&!document.getElementById("avatar-wardrobe").open;}),"manual retry must not duplicate pending work");
   await page.waitForFunction(()=>__g.avatar.status!=="loading",null,{timeout:150000});
   assert.equal(manifests,prev+1,"one manifest per manual retry");
  };
  try{
   await page.addInitScript(p=>{localStorage.setItem("kaist.worldLetter.v1","1");localStorage.setItem("etaverse.avatar.v1",JSON.stringify(p));},saved);
   await page.goto(base+"?gfx=low&server=off&weather=off",{waitUntil:"commit"});
   await failed();await fallback();
   await page.evaluate(()=>{__g.closeCard?.();for(const d of document.querySelectorAll("dialog[open]"))d.close();document.activeElement?.blur();});
   assert.equal(manifests,1);
   await page.screenshot({path:out+"/avatar-"+name+"-fallback.png",timeout:90000});
   if(!mobile){
    blockManifest=false;await retry();await failed();await fallback();
    assert(failedHeads>0,"actual GLB failure was injected");
    blockHead=false;await retry();await ready();
    const p=await page.evaluate(()=>__g.avatar.profile);
    assert.equal(p.head,saved.head);assert.equal(p.colors.top,saved.colors.top);
   }else{
    assert(failedHeads>0,"actual saved GLB failed");
    await retry();await failed();await fallback();
    const prev=manifests;
    await page.evaluate(()=>__g.avatar.open());
    const wardrobe=page.locator("#avatar-wardrobe");await wardrobe.waitFor({state:"visible"});
    assert.equal(manifests,prev,"permanent failure must allow alternate outfit without another manifest retry");
    await wardrobe.getByRole("button",{name:"캐주얼 A",exact:true}).click();await ready();
    await wardrobe.getByRole("button",{name:"이 모습으로",exact:true}).click();
    await page.waitForFunction(()=>!document.getElementById("avatar-wardrobe").open,null,{timeout:90000});
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem("etaverse.avatar.v1")).head),"m-casual2-head");
   }
   assert(await page.evaluate(()=>__g.avatar.skinCount>=4&&__g.avatar.model?.parent?.parent===__g.player.mesh&&!__g.player.mesh.userData.figure.visible),"recovered skeleton must attach and hide classic figure");
   if(!mobile)assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem("etaverse.avatar.v1"))),saved,"retry must not rewrite saved appearance");
   assert.deepEqual(errors,[]);
   console.log(name,"initial avatar recovery assertions passed; capture pending",JSON.stringify({manifests,failedHeads}));
   await page.screenshot({path:out+"/avatar-"+name+"-recovered.png",timeout:90000});
   console.log(name,"initial avatar recovery PASS",JSON.stringify({manifests,failedHeads}));
  }catch(e){await page.screenshot({path:out+"/avatar-"+name+"-recovery-failure.png"}).catch(()=>{});throw e;}finally{await page.close();}
 }
}

async function captureAvatarSample(page,path){
 const started=Date.now();
 console.log("avatar sample capture pending",path);
 await page.screenshot({path,timeout:90000});
 console.log("avatar sample captured",path,Date.now()-started+"ms");
}

module.exports=async({browser,base,out})=>{
 await checkInitialAssetRecovery({browser,base,out});
 await require('./avatar-seat.cjs')(avatarSource);
 await checkPeerRigLifecycle(avatarSource,require("node:fs").readFileSync(require("node:path").join(__dirname,"../net.js"),"utf8"));
 await checkWardrobeSave(avatarSource);
 await checkPooledShadows(require("node:fs").readFileSync(require("node:path").join(__dirname,"../campus-avatar.js"),"utf8"));
 for(const mobile of [false,true]){
  const name=mobile?"mobile":"desktop";
  const page=await browser.newPage(mobile?{viewport:{width:390,height:844},hasTouch:true,isMobile:true}:{viewport:{width:1280,height:800},deviceScaleFactor:1.25});
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  const assetRequests=[],site=new URL(base),stamp="qa-avatar-cache";
  page.on("request",request=>{
   const u=new URL(request.url());
   if(u.origin===site.origin&&u.pathname.startsWith(site.pathname+"avatar-assets/")&&/\.(json|glb)$/.test(u.pathname))assetRequests.push(u);
  });
  // Match the Pages HTML stamp on this local served fixture, without altering production HTML.
  await page.route(u=>u.origin===site.origin&&u.pathname===site.pathname,async route=>{
   const response=await route.fetch(),html=await response.text(),tag='<script src="campus-avatar.js"></script>';
   assert(html.includes(tag),"avatar script tag missing from served HTML");
   await route.fulfill({response,body:html.replace(tag,'<script src="campus-avatar.js?v='+stamp+'"></script>')});
  });
  try{
   await page.addInitScript(()=>{localStorage.setItem("kaist.worldLetter.v1","1");if(!sessionStorage.getItem("avq")){sessionStorage.setItem("avq","1");localStorage.removeItem("etaverse.avatar.v1");}});
   await page.goto(base+"?gfx=low&server=off&weather=off", {waitUntil:"commit"});
   await page.waitForFunction(()=>window.__g?.avatar?.status==="ready"&&!document.getElementById("hud").hidden,null,{timeout:150000});
   const info=await page.evaluate(()=>{const k=__g,a=k.avatar,p=k.player;return {skinCount:a.skinCount,clip:a.clip,hidden:!p.mesh.userData.figure.visible,attached:a.model.parent.parent===p.mesh,profile:a.profile};});
   assert(info.skinCount>=4&&info.clip==="Idle"&&info.hidden&&info.attached,JSON.stringify(info));
   assert(assetRequests.some(u=>u.pathname.endsWith("/manifest.json")),"manifest request missing");
   assert(assetRequests.some(u=>u.pathname.endsWith(".glb")),"GLB request missing");
   assert(assetRequests.every(u=>u.searchParams.get("v")===stamp),"unstamped initial avatar request: "+assetRequests.map(u=>u.href).join(", "));
   console.log(name,"versioned avatar requests",assetRequests.length);
   await page.evaluate(()=>{__g.closeCard?.();for(const d of document.querySelectorAll("dialog[open]"))d.close();document.activeElement?.blur();__g.player.cam.dist=5;});
   await page.waitForTimeout(700);
   await page.evaluate(()=>{__g.closeCard?.();document.activeElement?.blur();});
   if(mobile){
    const b=await page.locator("#stick").boundingBox();assert(b,"mobile joystick");
    const cdp=await page.context().newCDPSession(page);
    await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x:Math.round(b.x+b.width/2),y:Math.round(b.y+b.height*.17),id:1}]});
    try{await page.waitForFunction(()=>["Walk","Run"].includes(__g.avatar.clip),null,{timeout:30000});await captureAvatarSample(page,out+"/avatar-"+name+"-move.png");}
    finally{await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});await cdp.detach();}
   }else{
    await page.keyboard.down("w");try{await page.waitForFunction(()=>__g.avatar.clip==="Walk",null,{timeout:30000});await captureAvatarSample(page,out+"/avatar-walk.png");await page.keyboard.down("Shift");try{await page.waitForFunction(()=>__g.avatar.clip==="Run",null,{timeout:30000});await captureAvatarSample(page,out+"/avatar-run.png");}finally{await page.keyboard.up("Shift");}}finally{await page.keyboard.up("w");}
   }
   await page.evaluate(()=>{__g.player.clearInput();__g.avatar.open();});
   await page.locator("#avatar-wardrobe").waitFor({state:"visible"});
   // Closing immediately after confirming must not persist an abandoned draft.
   // Force the close/promise ordering in one browser task, rather than relying on timing.
   if(!mobile){
    const initial=await page.evaluate(()=>{window.__avatarRecolorModel=__g.avatar.model;window.__avatarRecolorMixer=__g.avatar.mixer;return {profile:__g.avatar.profile,stored:localStorage.getItem("etaverse.avatar.v1")};});
    await page.locator("#avatar-wardrobe").getByRole("button",{name:"#2f7d5b"}).first().click();
    await page.waitForFunction(()=>__g.avatar.status==="ready"&&__g.avatar.profile.colors.top==="#2f7d5b");
    assert(await page.evaluate(()=>__g.avatar.model===window.__avatarRecolorModel&&__g.avatar.mixer===window.__avatarRecolorMixer),"recolor must retain the live skeleton and mixer");
    await page.evaluate(()=>{const d=document.getElementById("avatar-wardrobe");d.querySelector(".aw-ok").click();d.close("cancel");});
    await page.waitForFunction(p=>!document.getElementById("avatar-wardrobe").open&&__g.avatar.status==="ready"&&JSON.stringify(__g.avatar.profile)===JSON.stringify(p),initial.profile);
    assert.equal(await page.evaluate(()=>localStorage.getItem("etaverse.avatar.v1")),initial.stored,"cancelled confirmation must not overwrite the saved look");
    assert(await page.evaluate(()=>{const same=__g.avatar.model===window.__avatarRecolorModel&&__g.avatar.mixer===window.__avatarRecolorMixer;delete window.__avatarRecolorModel;delete window.__avatarRecolorMixer;return same;}),"color-only cancel must retain the live skeleton and mixer");
    await page.evaluate(()=>__g.avatar.open());
    await page.locator("#avatar-wardrobe").waitFor({state:"visible"});
    // Native close is deferred: immediately reopening must use the pre-cancel look,
    // not the abandoned draft or the previous session's camera/accessory snapshot.
    await page.locator("#avatar-wardrobe").getByRole("button",{name:"#2f7d5b"}).first().click();
    await page.waitForFunction(()=>__g.avatar.status==="ready"&&__g.avatar.profile.colors.top==="#2f7d5b");
    await page.evaluate(()=>{document.getElementById("avatar-wardrobe").close("cancel");__g.avatar.open();});
    await page.waitForFunction(p=>document.getElementById("avatar-wardrobe").open&&__g.avatar.status==="ready"&&JSON.stringify(__g.avatar.profile)===JSON.stringify(p),initial.profile);
    assert.equal(await page.locator("#avatar-wardrobe").getByRole("button",{name:"#2f7d5b"}).first().getAttribute("aria-pressed"),"false","reopened draft must not inherit the cancelled color");
    assert.equal(await page.evaluate(()=>localStorage.getItem("etaverse.avatar.v1")),initial.stored);
   }
   // Repeated native keyboard activation must retain the same step control after render().
   if(!mobile){
    const next=page.locator("#avatar-wardrobe").getByRole("button",{name:"눈썹 다음",exact:true});
    const prev=page.locator("#avatar-wardrobe").getByRole("button",{name:"눈썹 이전",exact:true});
    const initial=await page.evaluate(()=>__g.avatar.profile.brow);
    await next.focus();await page.keyboard.press("Enter");
    assert(await next.evaluate(el=>el===document.activeElement),"Enter must retain eyebrow step focus");
    await page.waitForFunction(v=>__g.avatar.profile.brow!==v,initial);
    const once=await page.evaluate(()=>__g.avatar.profile.brow);
    await page.keyboard.press("Space");
    assert(await next.evaluate(el=>el===document.activeElement),"Space must retain eyebrow step focus");
    await page.waitForFunction(v=>__g.avatar.profile.brow!==v,once);
    await prev.focus();await page.keyboard.press("Enter");await page.keyboard.press("Space");
    assert(await prev.evaluate(el=>el===document.activeElement),"reverse step must retain focus");
    await page.waitForFunction(v=>__g.avatar.profile.brow===v,initial);
   }
   // Paired bottoms/shoes must agree in the UI, preview and live profile.
   const wardrobe=page.locator("#avatar-wardrobe");
   const feetNext=wardrobe.getByRole("button",{name:"신발 다음",exact:true});
   const feetPrev=wardrobe.getByRole("button",{name:"신발 이전",exact:true});
   const feetLabel=wardrobe.locator(".aw-row").filter({has:page.getByRole("button",{name:"신발 다음",exact:true})}).locator(".aw-name"); // has는 바깥 줄 안에서 찾으므로 page에서 만든 로케이터를 넘긴다
   assert(await feetNext.isDisabled()&&await feetPrev.isDisabled(),"hoodie requires matching shoes");
   assert.equal(await feetLabel.textContent(),"후드티 1/1");
   await wardrobe.getByRole("button",{name:"캐주얼 A",exact:true}).click();
   await page.waitForFunction(()=>__g.avatar.status==="ready"&&__g.avatar.profile.legs==="m-casual2-legs");
   assert(await feetNext.isEnabled(),"other bottoms allow shoe selection");
   await wardrobe.getByRole("button",{name:"하의 이전",exact:true}).click();
   await page.waitForFunction(()=>__g.avatar.status==="ready"&&__g.avatar.profile.legs==="m-casualhoodie-legs");
   assert.equal(await page.evaluate(()=>__g.avatar.profile.feet),"m-casualhoodie-feet");
   assert.equal(await feetLabel.textContent(),"후드티 1/1","preview labels must reflect automatically repaired shoes");
   assert(await feetNext.isDisabled()&&await feetPrev.isDisabled());
   // Real wardrobe canvas: an extra finger must not take ownership or release the first drag.
   const captureOrder=await wardrobe.locator("#avatar-preview").evaluate(c=>{
    const captured=[],original=c.setPointerCapture;
    c.setPointerCapture=id=>captured.push(id);
    const send=(type,id,x)=>c.dispatchEvent(new PointerEvent(type,{pointerId:id,pointerType:"touch",clientX:x,button:0,bubbles:true}));
    try{
     send("pointerdown",11,10);send("pointerdown",22,100);
     send("pointermove",22,200);send("pointercancel",22,200);
     send("pointerdown",33,300); // first finger still owns the preview
     send("lostpointercapture",11,10);
     send("pointerdown",44,40);send("pointerup",44,40);
     return captured;
    }finally{c.setPointerCapture=original;}
   });
   assert.deepEqual(captureOrder,[11,44],"wardrobe rotation belongs to one pointer until capture ends");
   // The renderer must not reset its backing buffer every frame at fractional DPR.
   // A CSS height-only change must update both buffer and projection.
   if(!mobile){
    const canvas=page.locator("#avatar-preview");
    await canvas.waitFor({state:"visible"});
    const original=await canvas.evaluate(c=>({height:c.style.height,w:c.clientWidth,h:c.clientHeight}));
    const correct=()=>{const c=document.getElementById("avatar-preview"),dpr=Math.min(2,devicePixelRatio||1);return !!c&&c.clientWidth>0&&c.clientHeight>0&&c.width===Math.floor(c.clientWidth*dpr)&&c.height===Math.floor(c.clientHeight*dpr);};
    await page.waitForFunction(correct,null,{timeout:30000});
    const mutations=await canvas.evaluate(c=>new Promise(resolve=>{
     let count=0,frames=0;const ob=new MutationObserver(rs=>{count+=rs.length;});
     ob.observe(c,{attributes:true,attributeFilter:["width","height"]});
     const tick=()=>{if(++frames<8)requestAnimationFrame(tick);else{count+=ob.takeRecords().length;ob.disconnect();resolve(count);}};requestAnimationFrame(tick);
    }));
    assert.equal(mutations,0,"unchanged preview must not resize the drawing buffer");
    await canvas.evaluate(c=>{c.style.height=(c.clientHeight-70)+"px";});
    assert.equal(await canvas.evaluate(c=>c.clientWidth),original.w,"height-only resize");
    await page.waitForFunction(correct,null,{timeout:30000});
    await captureAvatarSample(page,out+"/avatar-preview-resize.png");
    await canvas.evaluate((c,h)=>{c.style.height=h;},original.height);
    await page.waitForFunction(correct,null,{timeout:30000});
   }
   await captureAvatarSample(page,out+"/avatar-"+name+"-wardrobe.png");
   // 여성 선택, 헤어 두 번 넘기기, 상의 색 고르기 후 저장
   await page.locator("#avatar-wardrobe").getByRole("button",{name:"여성",exact:true}).click();
   await page.waitForFunction(()=>__g.avatar.status==="ready"&&__g.avatar.profile?.body==="f",null,{timeout:90000});
   for(let i=0;i<2;i++){await page.locator("#avatar-wardrobe").getByRole("button",{name:"얼굴 다음"}).click();await page.waitForFunction(()=>__g.avatar.status==="ready",null,{timeout:90000});}
   // 헤어 스타일(다른 옷 머리 모양)도 한 번 넘겨 본다: 이 얼굴이 머리를 바꿀 수 있을 때만 줄이 있다
   const hairBtn=page.locator("#avatar-wardrobe").getByRole("button",{name:"헤어 스타일 다음"});
   const canHair=await hairBtn.count();if(canHair){await hairBtn.click();await page.waitForFunction(()=>__g.avatar.status==="ready"&&!!__g.avatar.profile.hair,null,{timeout:90000});}
   await page.locator("#avatar-wardrobe").getByRole("button",{name:"#2f7d5b"}).first().click();
   await page.waitForFunction(()=>__g.avatar.status==="ready",null,{timeout:90000});
   await page.waitForTimeout(500);
   await captureAvatarSample(page,out+"/avatar-"+name+"-preview.png");
   if(!mobile){
    const prior=await page.evaluate(()=>localStorage.getItem("etaverse.avatar.v1"));
    await page.evaluate(()=>{
     window.__avatarStorageSet=Storage.prototype.setItem;
     Storage.prototype.setItem=function(k,v){if(k==="etaverse.avatar.v1")throw new DOMException("Storage quota","QuotaExceededError");return window.__avatarStorageSet.call(this,k,v);};
    });
    try{
     await wardrobe.getByRole("button",{name:"이 모습으로",exact:true}).click();
     await page.waitForFunction(()=>document.querySelector("#avatar-wardrobe [role=status]")?.textContent.includes("외형을 저장하지 못했습니다"));
     assert(await wardrobe.isVisible(),"save failure must not close the wardrobe");
     assert(await wardrobe.getByRole("button",{name:"이 모습으로",exact:true}).isEnabled(),"save can be retried");
     assert.equal(await page.evaluate(()=>localStorage.getItem("etaverse.avatar.v1")),prior);
    }finally{await page.evaluate(()=>{Storage.prototype.setItem=window.__avatarStorageSet;delete window.__avatarStorageSet;});}
   }
   await page.locator("#avatar-wardrobe").getByRole("button",{name:"이 모습으로",exact:true}).click();
   await page.waitForFunction(()=>!document.getElementById("avatar-wardrobe").open,null,{timeout:90000});
   const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem("etaverse.avatar.v1")));assert.equal(saved.body,"f");assert.equal(saved.colors.top,"#2f7d5b");assert(saved.head&&saved.head!=="f-casual-head",saved.head);
   // 다시 불러와도 그대로
   const codes=await page.evaluate(()=>__g.avatar.encode(__g.avatar.profile));const back=await page.evaluate(c=>__g.avatar.decode(c),codes);
   assert.equal(back.head,saved.head);if(canHair){assert(saved.hair,"hairstyle saved");assert.equal(back.hair,saved.hair,"hairstyle survives multiplayer code");}
   for(const c of codes)assert(/^[a-z0-9]{2,16}$/.test(c),"look code fits the server: "+c);assert.equal(back.colors.top.length,7);
   // 눈썹, 입, 볼, 머리 묶음도 멀티 값으로 오간다(외투 없이도 자리 유지)
   const face2=await page.evaluate(()=>{const A=__g.avatar,p={...A.profile,brow:4,mouth:7,cheek:2,tie:5},c=A.encode(p,[]),b=A.decode(c);return {c,b:[b.brow,b.mouth,b.cheek,b.tie]};});
   assert.deepEqual(face2.b,[4,7,2,5],"face extras survive: "+face2.c);for(const c of face2.c)assert(/^[a-z0-9]{2,16}$/.test(c),c);
   // A corrupt saved/remote look may contain valid IDs in the wrong slots.
   const mismatch=await page.evaluate(async()=>{
    const avatar=__g.avatar,p=avatar.profile;
    const manifest=await fetch("avatar-assets/manifest.json").then(r=>r.json());
    const base=manifest.presets.find(x=>x.body===p.body);
    const bad={...p,head:p.top,top:p.head};
    const repaired=avatar.decode(avatar.encode(bad));
    return {repaired,base,p};
   });
   assert.equal(mismatch.repaired.head,mismatch.base.head,"wrong-slot head must recover");
   assert.equal(mismatch.repaired.top,mismatch.base.top,"wrong-slot top must recover");
   assert.equal(mismatch.repaired.legs,mismatch.p.legs);
   assert.equal(mismatch.repaired.feet,mismatch.p.feet);
   assert.equal(mismatch.repaired.body,mismatch.p.body);
   assert.equal(mismatch.repaired.face,mismatch.p.face);
   assert.equal(mismatch.repaired.colors.top,back.colors.top);
   const crowd=await page.evaluate(()=>__g.avatar.dressed);console.log(name,"dressed others",JSON.stringify(crowd));
   const near=await page.evaluate(()=>__g.combat.pedestrians.filter(p=>!p.driver&&p.position.distanceTo(__g.camera.position)<20).length);
   if(near)assert(crowd.length>0,"nearby people use the new characters");
   await captureAvatarSample(page,out+"/avatar-"+name+"-custom.png");
   assert.deepEqual(errors,[]);
   console.log(name,JSON.stringify(info),"wardrobe persisted");
   await page.reload({waitUntil:"commit"});await page.waitForFunction(()=>window.__g?.avatar?.status==="ready",null,{timeout:150000});
   const again=await page.evaluate(()=>__g.avatar.profile);assert.equal(again.body,"f");assert.equal(again.colors.top,"#2f7d5b");
   assert.equal(again.head,saved.head);
   if(!mobile){
    await page.evaluate(p=>localStorage.setItem("etaverse.avatar.v1",JSON.stringify({...p,head:p.top,top:p.head})),saved);
    await page.reload({waitUntil:"commit"});await page.waitForFunction(()=>window.__g?.avatar?.status==="ready",null,{timeout:150000});
    const recovered=await page.evaluate(()=>__g.avatar.profile);
    assert.equal(recovered.head,mismatch.base.head);
    assert.equal(recovered.top,mismatch.base.top);
    assert.equal(recovered.legs,saved.legs);
    assert.equal(recovered.feet,saved.feet);
    assert.equal(recovered.colors.top,saved.colors.top);
   }
  }catch(e){await page.screenshot({path:out+"/avatar-"+name+"-failure.png"}).catch(()=>{});throw e;}finally{await page.close();}
 }
};
