/* loading.js: 학교마다 다른 로딩 화면. 학교 색(SCHOOL.colors), 이름, 상징물(SCHOOL.mascot, mascot.js가 3D로 돌려 줌),
   학교 상식(content/facts.json)과 조작 꿀팁을 보여 준다. 바깥 자원 없음. API: window.KaistLoading {progress, fail, finish} */
(function(){
"use strict";
const box=document.getElementById("loading"), msg=document.getElementById("loadmsg"), fill=document.getElementById("loadbar");
if(!box||!msg||!fill)return;
/* 에셋 세기(2026-12-06): 같은 출처로 가는 fetch(GLTFLoader의 FileLoader 포함)와 THREE 기본 LoadingManager(그림 텍스처)가
   몇 개 시작했고 몇 개 끝났는지 센다. finish()는 세계를 로딩 화면 뒤에서 먼저 돌리고, 받는 것이 다 끝나 조용해지면 연다. */
const net={started:0,ended:0};
const same=u=>{try{return new URL(typeof u==="string"?u:u&&u.url||String(u),location.href).origin===location.origin;}catch(e){return false;}};
const f0=window.fetch;
if(typeof f0==="function")window.fetch=function(u,o){const mine=same(u);if(!mine)return f0.apply(this,arguments);net.started++;let p;try{p=f0.apply(this,arguments);}catch(e){net.ended++;throw e;}
 const done=()=>{net.ended++;};p.then(done,done);return p;};
const DM=window.THREE&&THREE.DefaultLoadingManager;
if(DM&&DM.itemStart&&DM.itemEnd){const s0=DM.itemStart.bind(DM),e0=DM.itemEnd.bind(DM),r0=DM.itemError?.bind(DM);
 DM.itemStart=u=>{net.started++;s0(u);};DM.itemEnd=u=>{net.ended++;e0(u);};if(r0)DM.itemError=u=>{r0(u);};}
const busy=()=>Math.max(0,net.started-net.ended);
const L=(ko,en)=>window.I18N?I18N.L(ko,en):ko;
const S=window.SCHOOL||{}, M=S.mascot||null, C=S.colors||{};
const pair=a=>Array.isArray(a)?L(a[0],a[1]||a[0]):String(a||"");
function hex(c,f){const m=/^#([0-9a-f]{6})$/i.exec(c||"");if(!m)return c;const n=parseInt(m[1],16);const ch=v=>Math.round(f<0?v*(1+f):v+(255-v)*f);return"#"+((1<<24)+(ch(n>>16)<<16)+(ch(n>>8&255)<<8)+ch(n&255)).toString(16).slice(1);}
const main=C.main||"#1f4e9c", acc=C.accent||"#7cc4ff";
const gags=[
["수강신청 서버에 마음속으로 응원 보내는 중...","Sending moral support to the course registration server..."],
["학식 메뉴판 해독 중... 오늘은 돈가스일까요?","Decoding the cafeteria menu... cutlet day, maybe?"],
["건물 번호 외우는 중... 지도는 거짓말하지 않습니다. 아마도.","Memorizing building numbers... the map never lies. Probably."],
["시간표 최적화 중... 공강은 어디로 갔을까요?","Optimizing the timetable... where did the free period go?"],
["도서관 자리 맡는 중... 가방이 먼저 도착했습니다.","Saving a library seat... the backpack got there first."],
["셔틀 시간표 확인 중... 방금 떠났습니다.","Checking the shuttle timetable... it just left."],
["축제 무대 조명 켜는 중...","Switching on the festival stage lights..."],
["과제 마감 시계 맞추는 중... 23시 59분.","Syncing the assignment deadline clock... 23:59."]
];
if(M&&M.name){const n=M.name;gags.push([n[0]+" 깨우는 중... 오늘 산책 코스를 고르고 있어요.","Waking up "+(n[1]||n[0])+"... picking today's walking route."],[n[0]+" 털 고르는 중... 사진 찍힐 준비 완료.","Grooming "+(n[1]||n[0])+"... ready for photos."]);}
const tips=[
["WASD 또는 방향키로 움직이고 Shift로 달릴 수 있어요.","Move with WASD or arrow keys; hold Shift to run."],
["건물 근처에서 E를 누르면 건물 정보를 볼 수 있어요.","Press E near a building to see its information."],
["새 건물을 발견하면 경험치를 얻어요.","Discover buildings to earn XP."],
["마우스 드래그로 시점을 돌리고 휠로 확대할 수 있어요.","Drag to orbit the camera and scroll to zoom."],
["멀티 메뉴에서 친구와 같은 방 코드를 넣으면 함께 놀 수 있어요.","Enter the same room code under Online to play with friends."],
["휴대폰에서는 화면의 조이스틱으로 움직여요.","Use the on-screen joystick on mobile."]
];
if(M&&M.name)tips.push(["캠퍼스 곳곳의 "+M.name[0]+"에게 다가가면 인사해요. 모두 만나면 보너스 경험치!","Walk up to the "+(M.name[1]||M.name[0])+" around campus to say hi. Meet them all for bonus XP!"]);
let facts=[];
fetch("content/facts.json").then(r=>r.ok?r.json():null).then(j=>{if(j&&j.facts)facts=j.facts.map(f=>window.I18N&&I18N.data?I18N.data(f).t:(I18N.lang==="en"&&f.en?f.en:f.t)).filter(Boolean);}).catch(()=>{});
const css=document.createElement("style");
css.textContent=`
#loading.kaist-splash{gap:12px;background:radial-gradient(ellipse at 50% 108%,${hex(main,.18)},${hex(main,-.35)} 52%,${hex(main,-.72)} 92%);overflow:hidden;text-align:center;padding:20px;box-sizing:border-box}
#loading .ks-bg{position:absolute;inset:0;pointer-events:none;opacity:.85}
#loading .ks-bg svg{position:absolute;bottom:0;left:0;width:100%;height:30%}
#loading .ks-star{position:absolute;width:2px;height:2px;border-radius:50%;background:#fff;animation:ks-twinkle 3s infinite alternate}
@keyframes ks-twinkle{to{opacity:.2}}
#loading>*:not(.ks-bg){position:relative;z-index:1}
#loading .lt{font-size:clamp(28px,6vw,46px);letter-spacing:.06em;text-shadow:0 2px 18px #0006}
.ks-sub{font-size:clamp(13px,2.6vw,16px);color:${hex(acc,.55)};letter-spacing:.04em;margin-top:-6px}
.ks-badge{position:relative;width:150px;height:150px;border-radius:50%;background:radial-gradient(circle at 50% 38%,${hex(main,.92)},${hex(main,.62)});box-shadow:0 0 0 5px ${acc},0 0 0 10px ${hex(main,-.2)},0 10px 40px #0007;overflow:hidden}
.ks-badge canvas{width:100%;height:100%;display:block}
.ks-badge .ks-emoji{position:absolute;inset:0;display:grid;place-items:center;font-size:64px}
.ks-mname{font-size:13px;color:#e9f1ff;background:${hex(main,-.5)}cc;border:1px solid ${acc}66;border-radius:99px;padding:4px 12px;margin-top:-4px}
.ks-mname b{color:${acc}}
.ks-gag{font-size:clamp(16px,3.3vw,22px);line-height:1.45;max-width:560px;min-height:2.9em;word-break:keep-all;margin:2px 0}
#loading.kaist-splash .bar{width:min(480px,85vw);height:12px;border-radius:99px;background:#ffffff24}
#loading.kaist-splash .bar i{background:linear-gradient(90deg,${hex(acc,-.1)},${hex(acc,.45)});border-radius:99px}
.ks-row{display:flex;justify-content:space-between;width:min(480px,85vw);font-size:13px;color:${hex(main,.75)}}
#loading.kaist-splash #loadmsg{display:none}
#loading.kaist-splash.ks-error #loadmsg{display:block;color:#ffb8b8;max-width:85vw;overflow-wrap:anywhere}
.ks-tip{position:absolute!important;bottom:calc(18px + env(safe-area-inset-bottom,0px));width:min(600px,88vw);box-sizing:border-box;padding:12px 16px;background:${hex(main,-.65)}cc;border:1px solid #ffffff1c;border-radius:12px;text-align:left;font-size:14px;line-height:1.5;color:#e2ecf8;word-break:keep-all}
.ks-tip b{color:${acc};margin-right:8px}
#loading.ks-out{opacity:0;transition:opacity .35s}
.ks-keys{display:flex;flex-wrap:wrap;justify-content:center;gap:6px 8px;width:min(560px,90vw);font-size:13px;color:#dbe7f6}
.ks-keys span{display:inline-flex;align-items:center;gap:6px;padding:4px 10px 4px 4px;border-radius:99px;background:${hex(main,-.55)}aa;border:1px solid #ffffff1a}
.ks-keys kbd{min-width:22px;padding:2px 7px;border-radius:7px;background:#ffffffe6;color:${hex(main,-.6)};font:700 12px/1.4 system-ui,sans-serif;box-shadow:0 2px 0 #0004}
#loading.ks-ask .ks-gag,#loading.ks-ask .ks-mname,#loading.ks-ask .ks-tip{display:none}
#loading.ks-ask .ks-badge{width:84px;height:84px}
#loading.ks-ask #campus-play{position:relative;inset:auto;z-index:1;display:block;padding:0;background:none;width:min(460px,92vw)}
#loading.ks-ask #campus-play .cp-card{box-shadow:0 10px 36px #0006}
#loading.ks-ask #campus-play h2{display:none}
#ks-role{width:min(460px,92vw);box-sizing:border-box;padding:18px 18px 12px;border-radius:18px;background:#172231;color:#eef2f7;border:1px solid #ffffff24;box-shadow:0 10px 36px #0006;text-align:center}
#ks-role p{margin:0 0 6px;color:#b9c6d6;font-size:15px}#ks-role small.ks-rs{display:block;margin-bottom:6px;color:#8fa0b5;font-size:12px}
#ks-role .rolebtn{background:#eef4fc!important;color:#1d2733!important;border:0;border-radius:11px;padding:9px 12px;cursor:pointer;font:inherit}#ks-role .rolebtn b{color:#1d2733}#ks-role .rolebtn small{color:#5b6b7d}#ks-role .rolebtn:hover{background:#fff!important}#ks-role .rolebtn:focus-visible{outline:2px solid ${acc}}
#ks-role .ks-later{margin-top:4px;background:none;border:0;color:#b9c6d6;font:inherit;font-size:13px;text-decoration:underline;cursor:pointer;padding:6px}
#loading.ks-ask.ks-ready .ks-row{color:${acc};font-weight:700}
.ks-skip{margin-top:4px;padding:8px 16px;border-radius:99px;border:1px solid ${acc};background:${hex(main,-.5)}cc;color:#fff;font:inherit;font-size:14px;cursor:pointer}
@media(max-height:620px){.ks-badge{width:96px;height:96px}.ks-tip{display:none}#loading.kaist-splash{gap:6px}#loading.ks-ask .ks-badge,#loading.ks-ask .ks-sub{display:none}}
@media(max-height:760px){#loading.ks-ask .ks-keys{display:none}}
@media(prefers-reduced-motion:reduce){.ks-star{animation:none}#loading.ks-out,#loading .bar i{transition:none}}
`;
document.head.appendChild(css);box.classList.add("kaist-splash");
const bg=document.createElement("div");bg.className="ks-bg";bg.setAttribute("aria-hidden","true");
for(let i=0;i<40;i++){const star=document.createElement("i");star.className="ks-star";star.style.cssText="left:"+Math.random()*100+"%;top:"+Math.random()*60+"%;animation-delay:"+Math.random()*3+"s";bg.appendChild(star);}
bg.insertAdjacentHTML("beforeend",'<svg viewBox="0 0 1000 240" preserveAspectRatio="none"><path fill="'+hex(main,-.45)+'" d="M0 125H95V90H170V140H250V65H320V125H405V90H490V155H560V45H610V155H690V85H780V140H865V105H940V135H1000V240H0Z"/><path fill="'+hex(main,-.68)+'" d="M0 180Q250 120 500 184T1000 175V240H0Z"/><path fill="'+acc+'" opacity=".25" d="M190 210Q500 145 810 210Q500 250 190 210Z"/></svg>');
box.prepend(bg);
const title=box.querySelector(".lt");
const sub=document.createElement("div");sub.className="ks-sub";sub.textContent=[pair(S.full),pair(S.campus)].filter(Boolean).join("  ");
if(title)title.after(sub);
const badge=document.createElement("div");badge.className="ks-badge";badge.setAttribute("aria-hidden","true");
const cv=document.createElement("canvas");badge.appendChild(cv);
box.insertBefore(badge,title);
let mname=null;
if(M&&M.name){mname=document.createElement("div");mname.className="ks-mname";const b=document.createElement("b");b.textContent=L("상징물","Mascot");mname.append(b,document.createTextNode(" "+pair(M.name)));sub.after(mname);}
const gag=document.createElement("p");gag.className="ks-gag";box.insertBefore(gag,msg);
const row=document.createElement("div");row.className="ks-row";const stage=document.createElement("span"),pct=document.createElement("span");row.append(stage,pct);box.appendChild(row);
const tip=document.createElement("div");tip.className="ks-tip";box.appendChild(tip);
/* 조작 한눈에(2026-12-06): 로딩이 길어진 만큼 기다리는 동안 키를 익히게 한다. 이걸 본 데스크톱 사용자에게는 들어간 뒤 긴 조작법 카드를 띄우지 않는다(ui.js, taught). */
const coarse=matchMedia("(pointer:coarse)").matches&&!matchMedia("(pointer:fine)").matches;
const keys=document.createElement("div");keys.className="ks-keys";keys.setAttribute("aria-label",L("조작법","Controls"));
for(const [k,t] of coarse?[["👆",L("왼쪽 아래를 밀어 걷기","Slide bottom left to walk")],["👋",L("화면 끌어 둘러보기","Drag to look around")],["E",L("차 타기, 말 걸기, 건물 보기","Drive, talk, building info")]]
 :[["WASD",L("걷기","Walk")],["Shift",L("달리기","Run")],["Space",L("점프","Jump")],["E",L("차 타기, 말 걸기, 건물 보기","Drive, talk, building info")],["F",L("주먹","Punch")],["T",L("채팅","Chat")]]){
 const sp=document.createElement("span"),kb=document.createElement("kbd");kb.textContent=k;sp.append(kb,document.createTextNode(t));keys.appendChild(sp);}
row.after(keys);const keysAt=performance.now();
const track=fill.parentElement;track.setAttribute("role","progressbar");track.setAttribute("aria-label",L("로딩 진행률","Loading progress"));track.setAttribute("aria-valuemin","0");track.setAttribute("aria-valuemax","100");
let gi=Math.floor(Math.random()*gags.length),ti=Math.floor(Math.random()*tips.length),n=0,shown=0,ended=false,closed=false,stopPreview=null;
const reduce=matchMedia("(prefers-reduced-motion: reduce)").matches;
function startPreview(){if(ended||stopPreview||!window.SchoolMascot||!M)return emoji();try{stopPreview=SchoolMascot.preview(cv);}catch(e){console.warn(e);}if(!stopPreview)emoji();}
function emoji(){if(badge.querySelector(".ks-emoji"))return;const e=document.createElement("div");e.className="ks-emoji";e.textContent=(M&&M.emoji)||"🎓";badge.appendChild(e);}
if(document.readyState==="loading")addEventListener("DOMContentLoaded",startPreview,{once:true});else setTimeout(startPreview,0);
function nextGag(){gag.textContent=L(...gags[gi]);gi=(gi+1)%gags.length;}
function nextTip(){const b=document.createElement("b");let t;
 if(n++%2&&(facts.length||(M&&M.about))){const pool=facts.slice();if(M&&M.about)pool.push(pair(M.about));b.textContent=L("알고 있나요?","Did you know?");t=pool[Math.floor(Math.random()*pool.length)];}
 else{b.textContent=L("꿀팁","TIP");t=L(...tips[ti]);ti=(ti+1)%tips.length;}
 tip.replaceChildren(b,document.createTextNode(t));}
function render(v,label){shown=Math.max(shown,Math.min(100,Math.round(v)));fill.style.width=shown+"%";pct.textContent=shown+"%";track.setAttribute("aria-valuenow",String(shown));if(label)stage.textContent=label;}
nextGag();nextTip();render(0,L("캠퍼스 지도 받는 중","Fetching campus map"));
const a=setInterval(nextGag,2600),b=setInterval(nextTip,6500);
function stop(){clearInterval(a);clearInterval(b);}
function stopAll(){stop();if(stopPreview){try{stopPreview();}catch(e){}stopPreview=null;}}
const welcome=pair(S.short)||L("캠퍼스","campus");
let asking=null,checkNow=null;const asks=[];
window.KaistLoading={
 /* 시작 고르기(campus-play.js) 같은 첫 선택을 로딩 화면 안에 넣는다. 고르기 전에는 다 받아도 닫지 않고, 고르면 release()로 바로 들어간다. */
 ask(el){if(closed||!el)return false;if(asks.length)el.style.display="none";asks.push(el);asking=asks[0];box.classList.add("ks-ask");keys.before(el);return true;},
 release(el){const i=el?asks.indexOf(el):0;if(i<0||!asks.length)return;asks.splice(i,1);asking=asks[0]||null;
  if(asking){asking.style.display="";asking.querySelector("button")?.focus({preventScroll:true});return;}
  box.classList.remove("ks-ask","ks-ready");if(checkNow)checkNow();},
 get asking(){return !!asking;},
 get taught(){return !coarse&&performance.now()-keysAt>3500;},
 progress(v,label){if(!ended)render(Math.min(99,v),label);},
 fail(){ended=true;stop();box.classList.add("ks-error");gag.textContent=L("캠퍼스를 불러오지 못했어요.","Could not load the campus.");stage.textContent=L("불러오기 실패","Loading failed");},
 /* finish(enter, begin): begin이 있으면 세계를 로딩 화면 뒤에서 먼저 돌려(begin) 캐릭터, 늦게 붙는 모듈, 가까운 모델을 받게 하고,
    다 받아지면 enter로 들어간다. 너무 오래 걸리면 '바로 시작' 단추가 나오고, 아주 오래 걸리면(MAX) 그냥 연다. */
 finish(cb,begin){if(ended)return;ended=true;
 let timer=0,poll=0,quiet=0,last=performance.now(),skip=null;const t0=last,K=window.KRPG||{},low=K.tier==="low",MAX=low?40000:30000,base0=net.ended;
 const block=e=>{if(e.target instanceof Element&&e.target!==document.body&&box.contains(e.target))return;e.stopImmediatePropagation();};
 function close(){if(closed)return;closed=true;clearTimeout(timer);clearInterval(poll);stop();removeEventListener("keydown",block,true);skip?.remove();
  render(100,L("입장!","Enter!"));gag.textContent=L(welcome+"에 온 걸 환영해요!","Welcome to "+welcome+"!");box.classList.add("ks-out");setTimeout(()=>{stopAll();cb();},reduce?0:350);}
 if(typeof begin!=="function"){render(99,L("거의 다 됐어요","Almost there"));timer=setTimeout(close,reduce?0:600);return;}
 try{begin();}catch(e){console.warn(e);return close();}
 addEventListener("keydown",block,true);
 const pending=()=>{const w=[];
  if(K.fxlazy&&!K.fxlazy.done)w.push("fx");if(K.funlazy&&!K.funlazy.done)w.push("fun");
  if(K.avatar&&K.avatar.status==="loading")w.push("avatar");if(busy())w.push("net");return w;};
 function tick(){const now=performance.now(),dt=now-last;last=now;const w=pending();quiet=w.length?0:quiet+dt;
  const all=Math.max(1,net.started-base0),got=Math.max(0,Math.min(all,net.ended-base0));
  const frac=w.length?Math.min(.95,got/(all+12),1-Math.exp(-(now-t0)/7000)):1; // 아직 시작 안 한 요청도 있으니 남은 몫을 조금 남겨 둔다
  render(70+29*frac,w.includes("avatar")?L("캐릭터 옷 입히는 중","Dressing your character"):w.length?L("건물, 사람, 소품 불러오는 중 ","Loading people and props ")+got+"/"+all:L("거의 다 됐어요","Almost there"));
  if(asking){skip?.remove();skip=null;if(!w.length){box.classList.add("ks-ready");render(99,L("준비 끝! 골라서 들어가요","Ready! Pick one to enter"));}return;}
  if(now-t0>6000&&!skip){skip=document.createElement("button");skip.type="button";skip.className="ks-skip";skip.textContent=L("기다리지 않고 바로 시작","Start now");skip.onclick=close;row.after(skip);}
  if(quiet>=800&&now-t0>=1200||now-t0>MAX)close();}
 checkNow=()=>{quiet=Math.max(quiet,800);tick();};
 poll=setInterval(tick,100);tick();
 }
};
})();
