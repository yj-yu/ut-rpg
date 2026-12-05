/* Adapted from KAIST tests/rpg-save-recovery.test.cjs: atomic reward markers and XP. */
"use strict";
async function run(source, assert) {
  let n=0, a;
  const check=(v,m)=>{assert(v,m);n++;};
  const SAVE="sample.rpg.v1",B={b:{d:"E9",n:"Library",in:true,k:"library"},i:0};
  const SCHOOL={id:"sample",titles:[[1,"새내기","Freshman"]],quests:[{id:"lib",t:["도서관","Library"],kind:"library",goal:1,xp:50}]};
  async function boot(raw) {
    let written=null; const hooks=[], events=[], writes=[], eventWrites=[];
    const K={buildings:[B],onBuilt(fn){hooks.push(fn);},emit(type,v){events.push([type,v]);eventWrites.push({type,v,save:written});}};
    const storage={getItem(key){assert(key===SAVE,"school save key");return raw;},setItem(key,val){assert(key===SAVE,"school save key");written=JSON.parse(val);writes.push(written);}};
    const facts={facts:[{t:"first"}],kind:{library:[{t:"library"}],other:[{t:"other"}]}};
    new Function("window","I18N","localStorage","fetch",source)({KRPG:K,SCHOOL},{L:a=>a,data:a=>a},storage,()=>Promise.resolve({json:()=>Promise.resolve(facts)}));
    for(const hook of hooks)hook();
    for(let i=0;i<8;i++)await Promise.resolve();
    return {R:K.rpg,events,writes,eventWrites,written:()=>written};
  }
  // Every persisted snapshot must contain both the reward marker and its XP.
  a=await boot(null);
  check(a.R.visit(B).first,"first library visit");
  check(a.R.state.xp===100 && a.R.state.done.first===1 && a.R.state.done.lib===1,"normal discovery and quest reward totals");
  check(a.events.map(e=>e[0]).join(",")==="xp,visit,quest,xp,quest,xp,levelup","notification order unchanged");
  check(a.writes.length===4,"one write per reward plus the fact record");
  for(const snap of a.writes){
    const expected=(snap.seen.E9?20:0)+(snap.done.first?30:0)+(snap.done.lib?50:0);
    check(snap.xp===expected,"saved marker and XP must be consistent at every write");
    const restored=await boot(JSON.stringify(snap));
    const prev=restored.R.state.xp;
    restored.R.visit(B);
    check(restored.R.state.xp===100 && restored.R.state.done.first===1 && restored.R.state.done.lib===1,"resume any interrupted snapshot by revisiting");
    check(restored.R.state.xp>=prev,"no reward lost on resume");
    check(!restored.R.visit(B).first && restored.R.state.xp===100,"repeated visit does not duplicate awards");
  }
  for(const event of a.eventWrites.filter(e=>e.type==="quest")){
    const snap=event.save, q=event.v;
    check(snap.done[q.id]===1,"quest event follows persisted marker");
    check(snap.xp===(q.id==="first"?50:100),"quest event follows persisted XP");
  }
  a=await boot('{"xp":123,"seen":{"E9":1},"done":{"first":1,"campus-arcade:v1":{"day":2}},"facts":[0],"future":{"keep":true}}');
  check(!a.R.visit(B).first && a.R.state.xp===173,"legacy completed quest not awarded again; eligible unfinished quest recovered");
  check(a.written().done["campus-arcade:v1"].day===2 && a.written().future.keep,"extension ledgers preserved during recovery");
  check(!a.R.visit(B).first && a.R.state.xp===173,"legacy recovery idempotent");
  return n;
}
if(typeof require==="function"){
  const fs=require("node:fs"),assert=require("node:assert/strict");
  run(fs.readFileSync(require("node:path").join(__dirname,"..","rpg.js"),"utf8"),assert).then(n=>console.log(n+" RPG reward recovery checks passed"),e=>{console.error(e);process.exitCode=1;});
}
