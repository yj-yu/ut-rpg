// node tests/multiplayer-recovery.test.cjs
// Recovery cases adapted from KAIST tests/multiplayer-invite.test.cjs at 09b1a4aa04a557a05d09ecafbd0f88065d086a6f.
const fs = require("node:fs"), assert = require("node:assert/strict");
const source = fs.readFileSync(require("node:path").join(__dirname,"..","multiplayer-menu.js"),"utf8");
async function run(source, assert) {
  const setup = (realShare = false, defaultServer = "wss://example.test/ws") => {
    const nodes = new Map(), listeners = [], timers = [];
    class El {
      constructor() { this.children=[]; this.handlers={}; this.value=""; this.classList={toggle(){}}; }
      append(...els){this.children.push(...els);}
      after(){} setAttribute(){} insertBefore(el){if(el.className==="mp-quick")this.quick=el;if(el.className==="mp-code")this.code=el;} closest(){return new El();}
      addEventListener(k,fn){this.handlers[k]=fn;}
      focus(){this.focused=true;} select(){this.selected=true;} click(){return this.onclick?.();}
    }
    const $ = id => { if(!nodes.has(id)) nodes.set(id,new El()); return nodes.get(id); };
    let status={state:"offline",room:"",count:0}, copies=[], invalid=false, rejectJoin=false;
    const clipboard=[];
    const navigator={clipboard:{writeText:url=>new Promise((resolve,reject)=>clipboard.push({url,resolve,reject}))}};
    const emit=(state,room="",endpoint="wss://example.test/ws",reason="",name="")=>{status={state,room,endpoint,count:1,reason,name};for(const fn of listeners)fn(status);};
    const K={on:(event,fn)=>listeners.push(fn),play:{newRoom:()=>"f-abcde",roomLabel:r=>r},
      net:{status:()=>status,cleanName:n=>n||"학생",join:({room,name,endpoint})=>{emit("offline");if(rejectJoin){emit("error","","","invalid");return false;}emit("connecting",room,endpoint,"",[...name.trim()].slice(0,20).join("")||"학생");return true;},leave:()=>emit("offline")}};
    const doc={getElementById:$,createElement:()=>new El(),querySelector:()=>null};
    const win={KRPG:{onBuilt:fn=>fn(K)},SCHOOL:{id:"kyungpook"},UNIV_SERVER:defaultServer};
    $("room-form").requestSubmit=()=>{if(invalid){$("room-form").handlers.invalid?.({target:$("mp-room")});return;} $("room-form").onsubmit({preventDefault(){}});};
    const query=class {get(){return null;}has(){return false;}};
    new Function("window","document","I18N","location","localStorage","URLSearchParams","setTimeout","navigator","URL",source)(win,doc,{L:a=>a},{hostname:"example.github.io",search:"",href:"https://example.github.io/kyungpook-rpg/"},{getItem:()=>"",setItem(){}},query,fn=>timers.push(fn),navigator,typeof URL === "undefined" ? class {} : URL);
    if(!realShare) $("mp-share").onclick=()=>copies.push(status.room);
    return {$,emit,copies,timers,clipboard,invalid:v=>{invalid=v;},rejectJoin:v=>{rejectJoin=v;},form:$("room-form")};
  };
  let n=0; const check=(condition,msg)=>{assert(condition,msg);n++;};
  const quick=s=>s.form.quick.children;
  const flush=s=>{for(const fn of s.timers.splice(0))fn();};
  let s;
  // Both details ancestors must be open before native validation or focus.
  s=setup(false,"");
  check(s.form.code.open && s.$("mp-network").open,"missing default server is visible on first open");
  s.form.code.open=false;s.$("mp-network").open=false;quick(s)[0].click();
  check(s.form.code.open && s.$("mp-network").open && s.$("mp-server").focused,"quick plaza join reveals and focuses missing server");
  s=setup();s.form.code.open=false;s.$("mp-network").open=false;s.form.handlers.invalid?.({target:s.$("mp-server")});
  check(s.form.code.open && s.$("mp-network").open,"invalid server expands both ancestors");
  s=setup();s.form.code.open=false;s.form.handlers.invalid?.({target:s.$("mp-room")});
  check(s.form.code.open,"invalid room expands its ancestor");
  s=setup();s.form.code.open=false;s.form.handlers.invalid?.({target:s.$("mp-name")});
  check(!s.form.code.open,"unrelated validation does not expand advanced settings");
  // Native URL validation accepts ws:// on HTTPS, but the network layer rejects it.
  s=setup();s.$("mp-server").value="ws://example.test/ws";s.rejectJoin(true);quick(s)[0].click();
  check(s.form.code.open && s.$("mp-network").open,"network-layer invalid endpoint reveals recovery controls");
  check(!s.$("mp-server").disabled && !s.$("mp-room").disabled,"rejected join restores editable fields");
  s=setup();quick(s)[0].click();s.emit("error","plaza","wss://example.test/ws","full");
  check(s.form.code.open && !s.form.code.hidden && !s.$("mp-room").disabled,"full plaza reveals editable room code");
  check(!s.$("mp-network").open,"full room need not expand server configuration");
  s=setup();quick(s)[0].click();s.emit("error","plaza","wss://example.test/ws","connection");
  check(s.form.code.open && s.$("mp-network").open,"failed connection reveals editable network settings");
  check(!s.$("mp-server").focused && !s.$("mp-room").focused,"async errors must not steal input focus");
  s=setup();quick(s)[0].click();s.emit("online","plaza");
  check(!s.form.code.open && s.form.code.hidden,"successful connection keeps the settings collapsed");
  // A direct join (e.g. a friend invitation) bypasses the menu form.
  s=setup();s.$("mp-room").value="old";s.$("mp-server").value="wss://old.test/ws";
  s.emit("connecting","friend-room","wss://friend.test/ws");
  s.emit("error","friend-room","wss://friend.test/ws","connection");
  check(s.$("mp-room").value==="friend-room","recovery displays the actual attempted room");
  check(s.$("mp-server").value==="wss://friend.test/ws","recovery displays the actual attempted server");
  check(s.form.code.open && s.$("mp-network").open,"direct join failure exposes the attempted settings");
  s.$("mp-room").value="edited";s.$("mp-server").value="wss://edited.test/ws";
  s.emit("error","friend-room","wss://friend.test/ws","connection");
  check(s.$("mp-room").value==="edited" && s.$("mp-server").value==="wss://edited.test/ws","error refresh preserves recovery edits");
  s=setup();s.$("mp-room").value="invalid draft";s.$("mp-server").value="ws://invalid.test/ws";
  s.emit("error","","","invalid");
  check(s.$("mp-room").value==="invalid draft" && s.$("mp-server").value==="ws://invalid.test/ws","invalid join preserves the draft for correction");
  s=setup(false,"");quick(s)[1].click();s.$("mp-server").value="wss://example.test/ws";s.$("mp-room").value="other";s.form.requestSubmit();s.emit("online","other");flush(s);
  check(!s.copies.length,"missing server must not leak share intent");
  s=setup();s.invalid(true);quick(s)[1].click();s.invalid(false);s.$("mp-room").value="other";s.form.requestSubmit();s.emit("online","other");flush(s);
  check(!s.copies.length,"invalid friend form must not copy a later room");
  s=setup();quick(s)[1].click();s.emit("online","f-abcde");flush(s);
  check(s.copies.join()==="f-abcde","successful friend room still copies once");
  // The shared menu has no online rename editor: keep its disabled input
  // consistent with the accepted name without changing recovery drafts.
  s=setup();s.$("mp-name").value="이전 이름";
  s.emit("connecting","friend-room","wss://friend.test/ws","","새 닉네임");
  check(s.$("mp-name").value==="새 닉네임" && s.$("mp-name").disabled,"direct join displays accepted nickname");
  s.emit("error","friend-room","wss://friend.test/ws","connection","새 닉네임");
  check(s.$("mp-name").value==="새 닉네임" && !s.$("mp-name").disabled,"failed join retains accepted nickname for retry");
  s.$("mp-name").value="수정 중";s.emit("error","","","invalid");
  check(s.$("mp-name").value==="수정 중","invalid join preserves nickname draft");
  s=setup();s.$("mp-name").value="old";s.emit("online","friend-room","wss://friend.test/ws","","friend");
  check(s.$("mp-name").value==="friend" && s.$("mp-name").disabled,"late online refresh displays accepted nickname");
  s.emit("retrying","friend-room","wss://friend.test/ws","connection","friend");
  check(s.$("mp-name").value==="friend" && s.$("mp-name").disabled,"reconnect displays accepted nickname");
  s=setup();s.$("mp-name").value="123456789012345678901234";quick(s)[0].click();
  check(s.$("mp-name").value==="12345678901234567890","form shows server protocol's 20-character normalized name");
  return n;
}
run(source,assert).then(n=>console.log(n+" multiplayer recovery checks passed")).catch(error=>{console.error(error);process.exitCode=1;});
