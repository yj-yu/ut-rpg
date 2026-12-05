// Actual game boot and authored GLB locomotion/wardrobe smoke, not a joint-only test.
const assert=require("node:assert/strict");
module.exports=async({browser,base,out})=>{
 for(const mobile of [false,true]){
  const name=mobile?"mobile":"desktop";
  const page=await browser.newPage(mobile?{viewport:{width:390,height:844},hasTouch:true,isMobile:true}:{viewport:{width:1280,height:800}});
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  try{
   await page.addInitScript(()=>{localStorage.setItem("kaist.worldLetter.v1","1");if(!sessionStorage.getItem("avq")){sessionStorage.setItem("avq","1");localStorage.removeItem("etaverse.avatar.v1");}});
   await page.goto(base+"?gfx=low&server=off&weather=off", {waitUntil:"commit"});
   await page.waitForFunction(()=>window.__g?.avatar?.status==="ready"&&!document.getElementById("hud").hidden,null,{timeout:150000});
   const info=await page.evaluate(()=>{const k=__g,a=k.avatar,p=k.player;return {skinCount:a.skinCount,clip:a.clip,hidden:!p.mesh.userData.figure.visible,attached:a.model.parent.parent===p.mesh,profile:a.profile};});
   assert(info.skinCount>=4&&info.clip==="Idle"&&info.hidden&&info.attached,JSON.stringify(info));
   await page.evaluate(()=>{__g.closeCard?.();for(const d of document.querySelectorAll("dialog[open]"))d.close();document.activeElement?.blur();__g.player.cam.dist=5;});
   await page.waitForTimeout(700);
   await page.evaluate(()=>{__g.closeCard?.();document.activeElement?.blur();});
   if(mobile){
    const b=await page.locator("#stick").boundingBox();assert(b,"mobile joystick");
    const cdp=await page.context().newCDPSession(page);
    await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x:Math.round(b.x+b.width/2),y:Math.round(b.y+b.height*.17),id:1}]});
    try{await page.waitForFunction(()=>["Walk","Run"].includes(__g.avatar.clip),null,{timeout:30000});await page.screenshot({path:out+"/avatar-"+name+"-move.png"});}
    finally{await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});await cdp.detach();}
   }else{
    await page.keyboard.down("w");try{await page.waitForFunction(()=>__g.avatar.clip==="Walk",null,{timeout:30000});await page.screenshot({path:out+"/avatar-walk.png"});await page.keyboard.down("Shift");try{await page.waitForFunction(()=>__g.avatar.clip==="Run",null,{timeout:30000});await page.screenshot({path:out+"/avatar-run.png"});}finally{await page.keyboard.up("Shift");}}finally{await page.keyboard.up("w");}
   }
   await page.evaluate(()=>{__g.player.clearInput();__g.avatar.open();});
   await page.locator("#avatar-wardrobe").waitFor({state:"visible"});
   await page.screenshot({path:out+"/avatar-"+name+"-wardrobe.png"});
   // 여성 선택, 헤어 두 번 넘기기, 상의 색 고르기 후 저장
   await page.locator("#avatar-wardrobe").getByRole("button",{name:"여성",exact:true}).click();
   await page.waitForFunction(()=>__g.avatar.status==="ready"&&__g.avatar.profile?.body==="f",null,{timeout:90000});
   for(let i=0;i<2;i++){await page.locator("#avatar-wardrobe").getByRole("button",{name:"헤어 다음"}).click();await page.waitForFunction(()=>__g.avatar.status==="ready",null,{timeout:90000});}
   await page.locator("#avatar-wardrobe").getByRole("button",{name:"#2f7d5b"}).first().click();
   await page.waitForFunction(()=>__g.avatar.status==="ready",null,{timeout:90000});
   await page.waitForTimeout(500);
   await page.screenshot({path:out+"/avatar-"+name+"-preview.png"});
   await page.locator("#avatar-wardrobe").getByRole("button",{name:"이 모습으로",exact:true}).click();
   await page.waitForFunction(()=>!document.getElementById("avatar-wardrobe").open,null,{timeout:90000});
   const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem("etaverse.avatar.v1")));assert.equal(saved.body,"f");assert.equal(saved.colors.top,"#2f7d5b");assert(saved.head&&saved.head!=="f-casual-head",saved.head);
   // 다시 불러와도 그대로
   const codes=await page.evaluate(()=>__g.avatar.encode(__g.avatar.profile));const back=await page.evaluate(c=>__g.avatar.decode(c),codes);
   assert.equal(back.head,saved.head);assert.equal(back.colors.top.length,7);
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
   await page.screenshot({path:out+"/avatar-"+name+"-custom.png"});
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
