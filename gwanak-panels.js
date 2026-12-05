/* 화면 패널 공통 도우미 (ui-panels.js) — window.Panels
   HUD 패널을 끌어서 옮기고(데스크톱: 머리 부분 잡기, 휴대폰: 길게 눌러 이동), 최소화(아이콘, 제목 칩), 펼치기, 닫기를 붙인다.
   - 화면 가장자리, 다른 패널 가장자리에 붙고(스냅), 화면 밖으로 나가지 않는다. 창 크기가 바뀌면 비율(fx,fy)로 다시 맞춘다.
   - 끄는 동안은 transform만 바꾼다(레이아웃 없음). 놓을 때 한 번 left/top으로 확정. pointer 이벤트 하나로 마우스, 터치 공통.
   - 사용자가 옮기기 전에는 위치를 건드리지 않는다(각 모듈의 CSS 기본 배치 그대로). 초기화하면 CSS 기본으로 돌아간다.
   - 저장: localStorage "kaist.panels.v1" = {lock, desk:{id:{fx,fy,min,closed}}, phone:{...}} (기기 종류별 따로), RPGSave.register("uipanels")
   - 편집 모드(body.pn-edit, F2 또는 설정, 더보기의 'UI 배치 편집'): 모든 패널에 테두리, 손잡이, 어디를 잡아도 옮겨진다.

   사용법 (다른 모듈):
     const h = Panels.make(el, {
       id:"wild",            // 저장 키(필수, 바꾸지 말 것)
       title:"도감", icon:"🌿", // 최소화 칩, 더보기 '패널' 목록에 보일 이름
       handle: el.querySelector(".head"),   // 잡는 곳(없으면 머리줄 .pn-head 를 새로 만든다). 문자열 선택자도 됨
       defMin:{desk:false,phone:true}, // 처음엔 접어 둠(사용자가 바꾸면 그 상태를 저장)
       min:true, close:true, // 최소화, 닫기 버튼(기본 true). onMin(on), onClose() 콜백, onOpen()
       important:true        // 옮긴 위치를 !important 로(다른 CSS가 위치를 !important로 잡을 때). 기본 true
     });
     h.minimize(true|false) / h.close() / h.open() / h.reset()
     Panels.get(id), Panels.list(), Panels.edit(on?), Panels.lock(on?), Panels.resetAll(), Panels.device()
     Panels.on("change", fn)  // 패널 상태가 바뀌면(옮김, 접힘, 닫힘)
   CSS 훅: .pn(패널), .pn-min(최소화), .pn-closed(닫힘), .pn-moved(사용자가 옮김), .pn-dragging, body.pn-edit, body.pn-lock */
(()=>{
if(window.Panels)return;
const KEY=window.SCHOOL.id+".panels.v1";
const mq=matchMedia("(max-width:760px),(max-height:500px) and (pointer:coarse)");
const device=()=>mq.matches?"phone":"desk";
let data={lock:false,desk:{},phone:{}};
try{const o=JSON.parse(localStorage.getItem(KEY)||"null");if(o&&typeof o==="object")data=Object.assign(data,o);}catch(_){}
if(!data.desk)data.desk={};if(!data.phone)data.phone={};
let saveT=0;const save=()=>{clearTimeout(saveT);saveT=setTimeout(()=>{try{localStorage.setItem(KEY,JSON.stringify(data));}catch(_){}},200);};
const st=id=>{const d=data[device()];return d[id]||(d[id]={});};
const P=new Map();const subs=[];const emit=()=>{for(const f of subs)try{f();}catch(_){}};
const snd=n=>{try{window.__audio&&__audio.play(n);}catch(_){}};
const M=8,SNAP=14;
const L=(k,e)=>window.I18N&&I18N.lang==="en"?e:k;
/* 끄는 동안(그리고 배치 편집 중) 게임 입력 막기: 눌린 이동 키를 풀고, 키 입력은 F2/Esc 말고 게임에 안 넘긴다. keyup은 통과(키가 눌린 채 남지 않게) */
const releaseKeys=()=>{try{window.KRPG?.player?.clearInput?.();}catch(_){}};
addEventListener("keydown",e=>{const b=document.body;if(!b||!(b.classList.contains("pn-drag-any")||b.classList.contains("pn-edit")))return;if(e.key==="F2"||e.key==="Escape")return;const t=e.target;if(t&&/INPUT|TEXTAREA|SELECT/.test(t.tagName))return;e.stopImmediatePropagation();e.preventDefault();},true);
/* 기본 접힘: o.defMin = true | {desk:bool, phone:bool}. 사용자가 접거나 편 적이 없을 때만 쓴다 */
const defOf=(v)=>v&&typeof v==="object"?!!v[device()]:!!v;

function css(){if(document.getElementById("pn-css"))return;const s=document.createElement("style");s.id="pn-css";s.textContent=`
.pn-ctl{display:inline-flex;gap:3px;align-items:center;margin-left:auto;flex:none}
.pn-ctl button{min-width:26px;min-height:26px;padding:0 5px;font-size:13px;line-height:1;display:inline-grid;place-items:center;background:#ffffff10;border:1px solid #ffffff26;border-radius:7px;color:var(--ink,#f3ecd9);cursor:pointer}
.pn-ctl button:hover{background:#ffffff24}
.pn-chipl{display:none;font:600 12.5px var(--body,system-ui);white-space:nowrap;cursor:pointer;padding:0 4px}
.pn-head{display:flex;align-items:center;gap:6px;cursor:grab;user-select:none;-webkit-user-select:none;touch-action:none;min-height:28px}
.pn-head .pn-t{font-family:var(--display,system-ui);font-size:15px;color:var(--amber,#f0b33a);white-space:nowrap}
.pn-grab{cursor:grab;touch-action:none;user-select:none;-webkit-user-select:none}
.pn-grip{opacity:.45;font-size:12px;letter-spacing:-2px;cursor:grab}
.pn.pn-dragging{transition:none!important;will-change:transform;box-shadow:0 14px 40px #000a!important;outline:2px solid var(--amber,#f0b33a)!important;z-index:70!important;cursor:grabbing}
.pn.pn-closed{display:none!important}
.pn.pn-min>:not(.pn-keep){display:none!important}
.pn.pn-min .pn-keep>:not(.pn-ctl){display:none!important}
.pn.pn-min{width:auto!important;min-width:0!important;height:auto!important;min-height:0!important;max-height:none!important;padding:4px 6px!important;border-radius:999px!important;overflow:visible!important}
.pn.pn-min .pn-keep{padding:0!important;margin:0!important;border:0!important;background:none!important}
.pn.pn-min .pn-chipl{display:inline-block}
.pn.pn-min .pn-ctl{margin-left:0}
body.pn-edit .pn{outline:2px dashed #f0b33aaa!important;outline-offset:2px;cursor:move}
body.pn-edit .pn::after{content:"⠿ 끌어서 옮기기";position:absolute;left:50%;top:-11px;transform:translateX(-50%);font:600 10.5px var(--body,system-ui);background:#f0b33a;color:#1b2733;border-radius:999px;padding:1px 8px;pointer-events:none;white-space:nowrap;z-index:2}
html[lang=en] body.pn-edit .pn::after{content:"⠿ Drag to move"}
body.pn-edit .pn *{pointer-events:none}
body.pn-edit .pn .pn-ctl,body.pn-edit .pn .pn-ctl *{pointer-events:auto}
body.pn-lock .pn-grip{display:none}
#pn-editbar{position:fixed;left:50%;top:calc(50% - 40px);transform:translate(-50%,-50%);z-index:80;display:flex;gap:8px;align-items:center;flex-wrap:wrap;justify-content:center;background:#17222cf2;border:1px solid var(--amber,#f0b33a);border-radius:14px;padding:10px 14px;color:var(--ink,#f3ecd9);font:13.5px var(--body,system-ui);box-shadow:0 10px 40px #000a;max-width:calc(100vw - 24px)}
#pn-editbar button{min-height:40px;padding:0 14px;font-size:14px}
`;document.head.appendChild(s);}

function vw(){return document.documentElement.clientWidth||innerWidth;}
function vh(){return document.documentElement.clientHeight||innerHeight;}
const zf=el=>{const z=parseFloat(getComputedStyle(el).zoom);return z>0?z:1;};// UI 크기(zoom)가 걸린 패널은 위치 값도 그만큼 나눈다
const setPos=(p,x,y)=>{const el=p.el,imp=p.o.important===false?"":"important";const z=zf(el);x/=z;y/=z;
  el.style.setProperty("left",Math.round(x)+"px",imp);el.style.setProperty("top",Math.round(y)+"px",imp);
  el.style.setProperty("right","auto",imp);el.style.setProperty("bottom","auto",imp);el.style.setProperty("transform","none",imp);el.style.setProperty("margin","0",imp);
  el.classList.add("pn-moved");};
const clearPos=el=>{for(const k of ["left","top","right","bottom","transform","margin"])el.style.removeProperty(k);el.classList.remove("pn-moved");};

function applyOne(p){const s=st(p.id),el=p.el;
  const mn=s.min!=null?!!s.min:defOf(p.o.defMin);el.classList.toggle("pn-min",mn);el.classList.toggle("pn-closed",!!s.closed);
  if(p.minB)p.minB.textContent=mn?"▢":"—",p.minB.title=mn?L("펼치기","Expand"):L("최소화","Minimize");
  if(s.fx!=null&&s.fy!=null){const r=el.getBoundingClientRect();if(!r.width&&!r.height){clearPos(el);el.classList.add("pn-moved");return;}
    const x=s.fx*Math.max(0,vw()-r.width),y=s.fy*Math.max(0,vh()-r.height);setPos(p,clamp(x,0,vw()-r.width),clamp(y,0,vh()-r.height));}
  else if(el.classList.contains("pn-moved"))clearPos(el);}
const clamp=(v,a,b)=>Math.max(a,Math.min(Math.max(a,b),v));
function applyAll(){for(const p of P.values())applyOne(p);}

function snapXY(p,x,y,w,h){const W=vw(),H=vh();
  if(Math.abs(x-M)<SNAP||x<M)x=M;if(Math.abs(x+w-(W-M))<SNAP||x+w>W-M)x=W-M-w;
  if(Math.abs(y-M)<SNAP||y<M)y=M;if(Math.abs(y+h-(H-M))<SNAP||y+h>H-M)y=H-M-h;
  for(const q of P.values()){if(q===p)continue;const e=q.el;if(e.classList.contains("pn-closed"))continue;const r=e.getBoundingClientRect();if(!r.width)continue;
    const ovY=y<r.bottom+SNAP&&y+h>r.top-SNAP,ovX=x<r.right+SNAP&&x+w>r.left-SNAP;
    if(ovY){if(Math.abs(x-(r.right+6))<SNAP)x=r.right+6;else if(Math.abs(x+w-(r.left-6))<SNAP)x=r.left-6-w;else if(Math.abs(x-r.left)<SNAP)x=r.left;}
    if(ovX){if(Math.abs(y-(r.bottom+6))<SNAP)y=r.bottom+6;else if(Math.abs(y+h-(r.top-6))<SNAP)y=r.top-6-h;else if(Math.abs(y-r.top)<SNAP)y=r.top;}}
  return [clamp(x,0,W-w),clamp(y,0,H-h)];}

/* 끌기: 손잡이(또는 편집 모드면 패널 전체)에서 시작. 마우스는 5px 움직이면, 터치는 0.42초 길게 누르면 시작 */
function wire(p,target,isHandle){
  target.addEventListener("pointerdown",e=>{
    if(e.button>0)return;const edit=document.body.classList.contains("pn-edit");
    if(!edit&&(!isHandle||data.lock))return;
    if(!edit&&e.target.closest&&e.target.closest(".pn-ctl,input,select,textarea,a")&&!p.o.dragButtons)return;
    if(!edit&&e.target.closest&&e.target.closest("button")&&e.target.closest("button")!==target&&!p.o.dragButtons)return;
    const el=p.el;const sx=e.clientX,sy=e.clientY;let dragging=false,lp=0,dx=0,dy=0,r0=null,raf=0,baseTransform="";const touch=e.pointerType!=="mouse";
    const begin=()=>{if(dragging)return;dragging=true;r0=el.getBoundingClientRect();baseTransform=getComputedStyle(el).transform;el.classList.add("pn-dragging");document.body.classList.add("pn-drag-any");releaseKeys();try{target.setPointerCapture(e.pointerId);}catch(_){}
      if(touch&&navigator.vibrate)try{navigator.vibrate(12);}catch(_){}};
    if(touch&&!edit)lp=setTimeout(begin,420);
    if(edit){e.preventDefault();}
    const z0=zf(el);const paint=()=>{raf=0;el.style.setProperty("transform",`translate(${dx/z0}px,${dy/z0}px)`+(baseTransform==="none"?"":" "+baseTransform),"important");};
    const move=ev=>{if(ev.pointerId!==e.pointerId)return;const mx=ev.clientX-sx,my=ev.clientY-sy;
      if(!dragging){if(Math.abs(mx)+Math.abs(my)>(touch?10:5)){if(touch&&!edit){clearTimeout(lp);end(ev,true);return;}begin();}else return;}
      ev.preventDefault();ev.stopPropagation();// 게임(카메라 돌리기 등)에 안 넘김, 화면 밖으로 못 나가게
      dx=clamp(mx,-r0.left,vw()-r0.right);dy=clamp(my,-r0.top,vh()-r0.bottom);if(!raf)raf=requestAnimationFrame(paint);};
    const end=(ev,cancel)=>{clearTimeout(lp);removeEventListener("pointermove",move,true);removeEventListener("pointerup",up,true);removeEventListener("pointercancel",cc,true);
      if(raf)cancelAnimationFrame(raf);if(!dragging)return;el.classList.remove("pn-dragging");document.body.classList.remove("pn-drag-any");
      el.style.removeProperty("transform");if(cancel){applyOne(p);return;}
      // 클릭으로 이어지지 않게(끌고 놓은 자리의 버튼이 눌리지 않게)
      const kill=k=>{k.stopPropagation();k.preventDefault();};el.addEventListener("click",kill,{capture:true,once:true});setTimeout(()=>el.removeEventListener("click",kill,true),60);
      const w=r0.width,h=r0.height;let [x,y]=snapXY(p,r0.left+dx,r0.top+dy,w,h);setPos(p,x,y);
      const s=st(p.id);s.fx=vw()>w?x/(vw()-w):0;s.fy=vh()>h?y/(vh()-h):0;save();snd("click");emit();};
    const up=ev=>{if(ev.pointerId===e.pointerId)end(ev,false);};const cc=ev=>{if(ev.pointerId===e.pointerId)end(ev,true);};
    addEventListener("pointermove",move,{capture:true,passive:false});addEventListener("pointerup",up,true);addEventListener("pointercancel",cc,true);
    if(touch)target.addEventListener("contextmenu",k=>k.preventDefault(),{once:true});
  });}

function make(el,o){if(!el||!o||!o.id)return null;css();if(P.has(o.id)){const q=P.get(o.id);if(q.el===el)return q.api;}
  o=Object.assign({min:true,close:true,important:true},o);el.classList.add("pn");el.dataset.pn=o.id;
  if(getComputedStyle(el).position==="static")el.style.position="relative";
  let handle=typeof o.handle==="string"?el.querySelector(o.handle):o.handle;
  if(!handle){handle=document.createElement("div");handle.className="pn-head";handle.innerHTML=`<span class="pn-grip" aria-hidden="true">⠿</span><span class="pn-t">${o.icon?o.icon+" ":""}${String(o.title||"").replace(/[<>&]/g,"")}</span>`;el.prepend(handle);}
  else handle.classList.add("pn-grab");
  // 최소화 상태에서도 보일 직계 자식(손잡이를 품은 것)
  let keep=handle;while(keep.parentElement&&keep.parentElement!==el)keep=keep.parentElement;if(keep!==el)keep.classList.add("pn-keep");
  const p={id:o.id,el,o,handle};
  if(o.min||o.close){const ctl=document.createElement("span");ctl.className="pn-ctl";
    const chip=document.createElement("span");chip.className="pn-chipl";chip.textContent=(o.icon?o.icon+" ":"")+(o.title||"");chip.title=L("펼치기","Expand");chip.onclick=e=>{e.stopPropagation();api.minimize(false);};ctl.appendChild(chip);
    if(o.min){const b=document.createElement("button");b.type="button";b.className="pn-minb";b.setAttribute("aria-label",L((o.title||"패널")+" 최소화/펼치기","Minimize or expand "+(o.title||"panel")));b.onclick=e=>{e.stopPropagation();api.minimize(!el.classList.contains("pn-min"));};ctl.appendChild(b);p.minB=b;}
    if(o.close){const b=document.createElement("button");b.type="button";b.className="pn-xb";b.textContent="✕";b.title=L("닫기 (더보기 › 패널에서 다시 열기)","Close (reopen from More › Panels)");b.setAttribute("aria-label",L((o.title||"패널")+" 닫기","Close "+(o.title||"panel")));b.onclick=e=>{e.stopPropagation();api.close();};ctl.appendChild(b);}
    (o.ctlInto?(typeof o.ctlInto==="string"?el.querySelector(o.ctlInto):o.ctlInto):handle).appendChild(ctl);p.ctl=ctl;}
  // 더블클릭(데스크톱)으로 접고 펴기
  if(o.min)handle.addEventListener("dblclick",e=>{if(e.target.closest("button,input"))return;api.minimize(!el.classList.contains("pn-min"));});
  wire(p,handle,true);if(handle!==el)wire(p,el,false);
  const api={el,id:o.id,
    minimize(on){const s=st(o.id);s.min=!!on;save();applyOne(p);o.onMin&&o.onMin(!!on);snd(on?"close":"open");emit();},
    close(){if(o.onClose&&o.onClose()===false)return;if(o.onClose&&o.keepOnClose)return;const s=st(o.id);s.closed=true;save();applyOne(p);snd("close");emit();},
    open(){const s=st(o.id);s.closed=false;s.min=false;save();applyOne(p);o.onOpen&&o.onOpen();emit();},
    reset(){const s=data[device()];delete s[o.id];save();clearPos(el);el.classList.remove("pn-closed");applyOne(p);emit();},
    get state(){return Object.assign({},st(o.id));}};
  p.api=api;P.set(o.id,p);
  // 크기가 0일 때(숨김) 저장 위치를 못 맞췄으면 보일 때 다시
  if(window.ResizeObserver)new ResizeObserver(()=>{const s=st(o.id);if(s.fx!=null&&!el.classList.contains("pn-dragging")){const r=el.getBoundingClientRect();if(r.width&&(r.right>vw()+1||r.bottom>vh()+1||!el.style.left))applyOne(p);}}).observe(el);
  applyOne(p);emit();return api;}

let rT=0,lastDev=device();
addEventListener("resize",()=>{clearTimeout(rT);rT=setTimeout(()=>{if(device()!==lastDev){lastDev=device();for(const p of P.values()){clearPos(p.el);}}applyAll();},150);});

/* 편집 모드 */
let bar=null;
function edit(on){if(on===undefined)on=!document.body.classList.contains("pn-edit");css();document.body.classList.toggle("pn-edit",!!on);
  if(on){if(data.lock){data.lock=false;save();document.body.classList.remove("pn-lock");}
    if(!bar){bar=document.createElement("div");bar.id="pn-editbar";bar.setAttribute("role","dialog");bar.setAttribute("aria-label",L("UI 배치 편집","Edit UI layout"));
      bar.innerHTML=`<b>✥ ${L("UI 배치 편집","Edit UI layout")}</b><span style="color:var(--muted,#a7b3bd)">${L("패널을 끌어서 옮기세요. 가장자리에 붙어요.","Drag panels to move them. They snap to edges.")}</span><button type="button" data-a="reset">${L("배치 초기화","Reset layout")}</button><button type="button" class="pri" data-a="done">${L("완료 (F2)","Done (F2)")}</button>`;
      bar.querySelector('[data-a="reset"]').onclick=()=>resetAll();bar.querySelector('[data-a="done"]').onclick=()=>edit(false);
      // 편집바 자체도 끌 수 있게(가운데를 가리면 옮긴다)
      document.body.appendChild(bar);}
    bar.hidden=false;}
  else if(bar)bar.hidden=true;emit();}
function lock(on){if(on===undefined)on=!data.lock;data.lock=!!on;save();document.body.classList.toggle("pn-lock",!!on);emit();}
function resetAll(){data[device()]={};save();for(const p of P.values()){clearPos(p.el);p.el.classList.remove("pn-closed");applyOne(p);}snd("open");emit();}
addEventListener("keydown",e=>{const t=e.target;if(t&&/INPUT|TEXTAREA|SELECT/.test(t.tagName))return;
  if(e.key==="F2"){e.preventDefault();edit();}else if(e.key==="Escape"&&document.body.classList.contains("pn-edit")){edit(false);e.stopImmediatePropagation();}},true);
const onReady=()=>{document.body.classList.toggle("pn-lock",!!data.lock);};
if(document.body)onReady();else addEventListener("DOMContentLoaded",onReady);
// 진행 저장에도(다른 기기에서 불러오면 같은 배치)

// 학교 RPG는 localStorage for panel layouts; the upstream RPGSave polling timer is not installed.

/* ───────── 모든 팝업·대화창 드래그 이동 + 확실한 닫기(✕ / 바깥 클릭 / Esc) ───────── */
const OV_SEL=".ui-ov,.gm-ov,.cl-ov,#wl-dex,#net-lobby,#dr-ov,#br-ov,#fh-ov,#cmp-ov,#acOv,#mgOv,#pkOv,#snpcRx,#sg-ov";
const WIN_SEL=".ui-ov>.ui-sheet,#gm-menu .book,#gm-pause .box,.cl-ov .cl-box,#card,#side,#wl-dex .wl-book,#net-lobby .pane,#dr-ov .box,#br-ov .box,#fh-ov .box,#cmp-ov .box,#acOv .acBox,#mgOv .box,#pkOv .box,#snpcRx .box,#sg-ov>div";
const CLOSE_SEL=/*i18n-skip*/".ui-x,.gm-x,.cl-x,#hx-cardx,.pn-xb,.pn-winx,[data-close],[data-x],.x,[aria-label*='닫기'],[aria-label*='Close']";
const HEAD_SEL=".ui-head,.gm-head,.cl-head,.hd,.head,.top,.who,.sh,h2,h3";
function winCss(){if(document.getElementById("pn-wincss"))return;const s=document.createElement("style");s.id="pn-wincss";s.textContent=`
.pn-win-head{cursor:grab;user-select:none;-webkit-user-select:none}
.pn-win-drag{transition:none!important;will-change:transform;outline:1.5px solid #f0b33a88!important;cursor:grabbing!important}
.pn-winx{position:absolute;top:8px;right:8px;z-index:20;min-width:32px;min-height:32px;padding:0;border-radius:8px;background:#17222cd9;border:1px solid #ffffff30;color:var(--ink,#f3ecd9);font-size:15px;line-height:1;display:grid;place-items:center;cursor:pointer}
.pn-winx:hover{background:#f0b33a33;border-color:#f0b33a}
#loading{z-index:90!important}.ui-ov{z-index:35}
@media (min-width:761px){html body #card{z-index:18!important;max-height:calc(100vh - 118px)!important;overflow:auto!important}}
`;document.head.appendChild(s);}
function hideOv(ov){if(!ov)return;if(ov.classList.contains("open")||ov.classList.contains("on")||ov.classList.contains("show"))ov.classList.remove("open","on","show");if(!ov.hidden&&getComputedStyle(ov).display!=="none")ov.hidden=true;}
function closeWin(sh){if(!sh)return false;
  if(sh.id==="card"){try{window.__g&&__g.closeCard?__g.closeCard():(sh.hidden=true);}catch(_){sh.hidden=true;}return true;}
  if(sh.id==="side"){const t=document.getElementById("sideToggle");if(t&&!sh.hidden){t.click();if(!sh.hidden)sh.hidden=true;return true;}sh.hidden=true;return true;}
  const ov=sh.closest(OV_SEL);
  const xSel=/*i18n-skip*/".ui-x,.gm-x,.cl-x,#hx-cardx,[data-close],[data-x],.x,[aria-label*='닫기'],[aria-label*='Close']";
  const x=(sh.querySelector&&[...sh.querySelectorAll(xSel)].find(b=>b!==sh&&!b.classList.contains("pn-winx")))||(ov&&[...ov.querySelectorAll(xSel)].find(b=>b!==sh&&!b.classList.contains("pn-winx")));
  if(x){x.click();if(ov&&!ov.hidden&&getComputedStyle(ov).display!=="none")hideOv(ov);return true;}
  if(ov&&ov.id==="gm-pause"){try{window.GameMenu&&GameMenu.resume&&GameMenu.resume();}catch(_){ov.hidden=true;}return true;}
  if(ov){hideOv(ov);return true;}
  sh.hidden=true;return true;}
function ensureWinX(sh){if(!sh||sh.hidden)return;const cs=getComputedStyle(sh);if(cs.display==="none"||cs.visibility==="hidden")return;
  if(sh.querySelector(CLOSE_SEL))return;
  if(cs.position==="static")sh.style.position="relative";
  const b=document.createElement("button");b.type="button";b.className="pn-winx";b.textContent="✕";b.title=L("창 닫기 (Esc)","Close window (Esc)");b.setAttribute("aria-label",L("창 닫기","Close window"));
  b.onclick=e=>{e.stopPropagation();closeWin(sh);};sh.appendChild(b);}
// 팝업 창 머리 드래그로 이동 (데스크톱)
document.addEventListener("pointerdown",e=>{
  if(e.button>0||device()==="phone")return;
  const sh=e.target&&e.target.closest&&e.target.closest(WIN_SEL);if(!sh)return;
  if(e.target.closest("button,input,textarea,select,a,label,canvas,.ui-mf"))return;
  const r=sh.getBoundingClientRect();const hd=e.target.closest(HEAD_SEL);
  if(!hd&&e.clientY-r.top>46)return;
  winCss();const sx=e.clientX,sy=e.clientY;
  const ox=parseFloat(sh.dataset.pnDx||"0")||0,oy=parseFloat(sh.dataset.pnDy||"0")||0;
  let dragging=false,dx=0,dy=0,raf=0;
  const z0=zf(sh);
  const paint=()=>{raf=0;sh.style.setProperty("translate",`${(ox+dx)/z0}px ${(oy+dy)/z0}px`);};
  const mv=ev=>{if(ev.pointerId!==e.pointerId)return;const mx=ev.clientX-sx,my=ev.clientY-sy;
    if(!dragging){if(Math.abs(mx)+Math.abs(my)<5)return;dragging=true;sh.classList.add("pn-win-drag");document.body.classList.add("pn-drag-any");releaseKeys();}
    ev.preventDefault();ev.stopPropagation();
    dx=clamp(mx,-r.right+120,vw()-r.left-120);dy=clamp(my,-r.top+8,vh()-r.top-56);
    if(!raf)raf=requestAnimationFrame(paint);};
  const up=ev=>{if(ev.pointerId!==e.pointerId)return;removeEventListener("pointermove",mv,true);removeEventListener("pointerup",up,true);removeEventListener("pointercancel",up,true);
    if(raf)cancelAnimationFrame(raf);if(!dragging)return;
    sh.classList.remove("pn-win-drag");document.body.classList.remove("pn-drag-any");
    sh.dataset.pnDx=String(ox+dx);sh.dataset.pnDy=String(oy+dy);
    const kill=k=>{k.stopPropagation();k.preventDefault();};sh.addEventListener("click",kill,{capture:true,once:true});setTimeout(()=>sh.removeEventListener("click",kill,true),60);};
  addEventListener("pointermove",mv,{capture:true,passive:false});addEventListener("pointerup",up,true);addEventListener("pointercancel",up,true);
},true);
// 바깥 어두운 배경 클릭 시 창 닫기
document.addEventListener("click",e=>{
  const t=e.target;if(!t||!t.matches||!t.matches(OV_SEL))return;
  if(t.id==="gm-title"||t.id==="loading")return;
  const sh=t.querySelector(WIN_SEL);closeWin(sh||t);
});
// Esc 키로 최상위 열린 창 닫기
addEventListener("keydown",e=>{
  if(e.key!=="Escape"||document.body.classList.contains("pn-edit"))return;
  const t=e.target;if(t&&/INPUT|TEXTAREA|SELECT/.test(t.tagName)&&t.value)return;
  const open=[...document.querySelectorAll(WIN_SEL)].filter(el=>{
    if(el.hidden)return false;const ov=el.closest(OV_SEL);if(ov&&(ov.hidden||ov.id==="gm-title"||ov.id==="loading"))return false;
    const cs=getComputedStyle(el);return cs.display!=="none"&&cs.visibility!=="hidden"&&el.getBoundingClientRect().width>0;});
  if(!open.length)return;
  const top=open[open.length-1];
  if(closeWin(top)){e.stopImmediatePropagation();e.preventDefault();}
});
// 닫기 버튼 누락된 팝업 창 보강 (숨긴 창은 스타일 재계산 없이 즉시 건너뛰어 프레임 저하 방지)
function scanWins(){winCss();
  document.querySelectorAll(WIN_SEL).forEach(sh=>{
    const ov=sh.closest(OV_SEL);
    const hid=sh.hidden||(ov&&ov.hidden);
    if(hid){if(sh.dataset.pnDx){sh.dataset.pnDx="";sh.dataset.pnDy="";sh.style.removeProperty("translate");}return;}
    if(ov&&getComputedStyle(ov).display==="none"){if(sh.dataset.pnDx){sh.dataset.pnDx="";sh.dataset.pnDy="";sh.style.removeProperty("translate");}return;}
    const hd=sh.querySelector(HEAD_SEL);if(hd&&!hd.classList.contains("pn-win-head"))hd.classList.add("pn-win-head");
    ensureWinX(sh);});}
setInterval(()=>{try{if(!document.hidden)scanWins();}catch(_){}},1800);
setTimeout(()=>{try{scanWins();}catch(_){}},1200);

window.Panels={make,get:id=>P.has(id)?P.get(id).api:null,list:()=>[...P.values()].map(p=>({id:p.id,title:p.o.title,icon:p.o.icon,closed:p.el.classList.contains("pn-closed"),min:p.el.classList.contains("pn-min"),moved:p.el.classList.contains("pn-moved"),canClose:!!p.o.close})),
  edit,lock,resetAll,device,closeWin,on:(ev,fn)=>{if(ev==="change")subs.push(fn);},get locked(){return !!data.lock},get editing(){return document.body.classList.contains("pn-edit")},_data:()=>data};
})();
