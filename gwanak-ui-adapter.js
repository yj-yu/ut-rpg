/* 관악 RPG식 화면(아래 행동 줄, 학생 수첩 메뉴, 캠퍼스 지도). KAIST RPG 판을 학교 공용으로 옮겼다(학교 이름은 school.js). */
(function(){
"use strict";
const K=window.KRPG,L=(a,b)=>I18N.L(a,b),$=id=>document.getElementById(id);
K.onBuilt(()=>{
 const hud=$("hud"),overview=$("overview"),mini=$("mini"),oldMenu=$("menu");
 if(!hud||!overview||!mini)return;
 // Right-side minimap, in-game clock and speed controls.
 const miniPanel=document.createElement("section");miniPanel.id="gk-mini-panel";miniPanel.className="gk-panel";
 const head=document.createElement("div");head.className="gk-mini-head";
 const mapTitle=document.createElement("strong");mapTitle.textContent=L("캠퍼스","Campus");
 const expand=document.createElement("button");expand.type="button";expand.textContent=L("지도 크게","Map");expand.setAttribute("aria-label",L("큰 지도 열기","Open large map"));
 head.append(mapTitle,expand);
 const mapWrap=document.createElement("div");mapWrap.className="gk-mini-wrap";mapWrap.append(mini);
 miniPanel.append(head,mapWrap);
 const time=$("gk-time");if(time)miniPanel.append(time);
 hud.append(miniPanel);
 if(oldMenu)oldMenu.hidden=true;
 // Book-style menu with only features that exist in this game.
 const menu=document.createElement("dialog");menu.id="gm-menu";menu.className="gm-ov";menu.setAttribute("role","dialog");menu.setAttribute("aria-modal","true");menu.setAttribute("aria-label",L("게임 메뉴","Game menu"));
 const tabs=[["char","🎓",L("캐릭터","Character")],["quests","📜",L("퀘스트","Quests")],["campus","🗺️",L("캠퍼스","Campus")],["online","🌐",L("함께하기","Online")],["settings","⚙️",L("설정","Settings")]];
 menu.innerHTML='<div class="book"><nav class="gm-tabs" role="tablist" aria-label="'+L("게임 메뉴","Game menu")+'"></nav><section class="gm-page" role="tabpanel"><header class="gm-head"><h2 id="gk-menu-title"></h2><span class="sub" id="gk-menu-sub"></span><span class="sp"></span><button type="button" class="gm-x" id="gk-menu-close" aria-label="'+L("닫기","Close")+'">✕</button></header><div class="gm-body" id="gk-menu-body"></div></section></div>';
 const tabHost=menu.querySelector(".gm-tabs");for(const [id,icon,label] of tabs){const b=document.createElement("button");b.type="button";b.role="tab";b.dataset.tab=id;b.id="gk-tab-"+id;b.innerHTML='<span aria-hidden="true">'+icon+'</span><span>'+label+'</span>';b.addEventListener("click",()=>showTab(id));tabHost.append(b);}
 document.body.append(menu);
 let currentTab="char",resumeSpeed=K.clock?.speed||1,overlayPaused=false;
 const body=$("gk-menu-body");
 function button(label,fn,primary=false){const b=document.createElement("button");b.type="button";b.textContent=label;if(primary)b.classList.add("pri");b.addEventListener("click",fn);return b;}
 function section(title,detail){const box=document.createElement("section");box.className="gm-sec";const h=document.createElement("h3");h.textContent=title;box.append(h);if(detail){const p=document.createElement("p");p.textContent=detail;box.append(p);}body.append(box);return box;}
 function showTab(id){
  currentTab=tabs.some(t=>t[0]===id)?id:"char";body.replaceChildren();
  tabHost.querySelectorAll("button").forEach(b=>b.setAttribute("aria-selected",String(b.dataset.tab===currentTab)));
  $("gk-menu-title").textContent=tabs.find(t=>t[0]===currentTab)[2];$("gk-menu-sub").textContent="";
  const R=K.rpg,S=R.state,lv=R.level(),quests=R.quests||[];
  if(currentTab==="char"){
   const card=section(L("캠퍼스 탐험가","Campus explorer"),R.titleOf(lv));
   const stats=document.createElement("dl");stats.className="gm-kv";
   for(const [a,b] of [[L("레벨","Level"),"Lv. "+lv],[L("경험치","Experience"),S.xp+" XP"],[L("발견한 건물","Buildings found"),Object.keys(S.seen).length+"/"+(R.total||K.buildings.length)],[L("게임 날짜","Game date"),K.clock?.date||""],[L("게임 시각","Game time"),K.clock?.label||""]]){const dt=document.createElement("dt"),dd=document.createElement("dd");dt.textContent=a;dd.textContent=b;stats.append(dt,dd);}
   card.append(stats);
   const progress=document.createElement("div");progress.className="gm-xp";const fill=document.createElement("i");const lo=R.need(lv),hi=R.need(lv+1);fill.style.width=Math.round((S.xp-lo)/(hi-lo)*100)+"%";progress.append(fill);card.append(progress);
   body.append(button(L("캠퍼스 지도 열기","Open campus map"),openMap,true));
   if(K.avatar?.open)body.append(button(L("👕 외모 바꾸기","👕 Change look"),()=>{closeMenu();K.avatar.open();}));
  }else if(currentTab==="quests"){
   const event=K.campusEvents?.current();
   if(event){
    const ev=section(L("캠퍼스 이벤트 (창작)","Campus event (fictional)"),event.title+" / "+event.hours);
    const p=document.createElement("p");p.textContent=event.location+" — "+event.hint+" / "+event.xp+" XP";ev.append(p);
    const status=document.createElement("p");status.textContent=event.claimed?L("오늘 보상 수령 완료","Reward collected today"):event.active?L("건물 옆에서 E로 방문하면 완료","Visit the building with E to complete"):L("시작 예정","Upcoming");ev.append(status);
    ev.append(button(L("목적지 지도","Destination map"),()=>{openMap();if(map.open){selected=event.building;initView();view.x=selected.c[0];view.z=selected.c[1];$("gk-map-status").textContent=event.location;drawMap();}}));
   }
   const berry=K.strawberryParty?.status();
   if(berry){
    const sec=section(L("🍓 딸기파티 (창작)","🍓 Strawberry Party (fictional)"),berry.done?L("배달 완료! 120 XP","Delivery complete! 120 XP"):berry.active?(berry.step+1)+"/4 "+berry.title:L("캠퍼스에 딸기를 배달해 보세요.","Deliver strawberries around campus."));
    if(!berry.done&&!berry.active)sec.append(button(L("배달 시작","Start delivery"),()=>K.strawberryParty.start(),true));
    else{
     sec.append(button(L("목적지 지도","Destination map"),()=>focusDestination(berry.building,berry.point,berry.title)));
     if(berry.done||berry.step===3){
      const action=button(berry.done?L("딸기왕 도전 (60 XP)","Berry champion (60 XP)"):L("피크닉 열기","Start picnic"),()=>{if(berry.done){closeMenu();K.strawberryParty.openContest();}else K.strawberryParty.advance();},true);
      action.disabled=!berry.near;sec.append(action);
      if(!berry.near){const p=document.createElement("p");p.textContent=L("잔디밭에 도착한 뒤 다시 열어 주세요.","Return to this menu when you reach the lawn.");sec.append(p);}
      if(berry.champion){const p=document.createElement("p");p.textContent=L("✓ 딸기왕 보상 수령 완료","✓ Champion reward collected");sec.append(p);}
     }else{const p=document.createElement("p");p.textContent=L("건물 옆에서 E로 방문하세요.","Visit the building with E.");sec.append(p);}
    }
   }
   const research=K.nupzukiResearch?.status();
   if(research){
    const sec=section(L("🧪 넙죽이 공동연구 (창작)","🧪 Nupzuki research (fictional)"),research.claimed?L("오늘 보고서 제출 완료","Today's report submitted"):research.active?research.partner+" / "+research.step+"/2":L("동료 넙죽이와 두 연구 장소의 관측 기록을 모아 보세요.","Collect observations at two sites with a Nupzuki companion."));
    if(!research.claimed&&!research.active){
     const start=button(L("공동연구 시작","Start research"),()=>K.nupzukiResearch.start(),true);start.disabled=!research.hasPartner;sec.append(start);
     if(!research.hasPartner)sec.append(button(L("넙죽이 동료 고르기","Choose companion"),()=>{closeMenu();K.nupzuki?.open();}));
    }else if(research.active){
     const p=document.createElement("p");p.textContent=research.location+(research.partnerReady?"":L(" / 처음 동료와 다시 동행하세요."," / Reinvite your original companion."));sec.append(p);
     sec.append(button(L("목적지 지도","Destination map"),()=>focusDestination(research.building,research.point,research.location)));
     if(research.step===2){
      const question=document.createElement("p");question.textContent=L("재현 가능한 연구를 위해 어떤 기록을 남겨야 할까요?","What should you keep to make research reproducible?");sec.append(question);
      research.choices.forEach((label,i)=>{const b=button(label,()=>K.nupzukiResearch.answer(i));b.disabled=!research.canReport;sec.append(b);});
     }else{const p=document.createElement("p");p.textContent=L("건물 옆에서 E로 방문해 관측을 기록하세요.","Visit with E to record your observation.");sec.append(p);}
    }
   }
   const list=section(L("탐험 퀘스트","Exploration quests"),L("건물과 캠퍼스를 돌아다니며 경험치를 모아 보세요.","Explore buildings and collect experience."));
   for(const q of quests){const n=R.progress(q),done=!!S.done[q.id],row=document.createElement("article");row.className="gm-q"+(done?" done":"");const title=document.createElement("b"),desc=document.createElement("small"),bar=document.createElement("div"),fill=document.createElement("i");title.textContent=(done?"✓ ":"")+q.t;desc.textContent=n+"/"+q.goal+"  /  "+q.xp+" XP";bar.className="pg";fill.style.width=Math.min(100,n/q.goal*100)+"%";bar.append(fill);row.append(title,desc,bar);list.append(row);}
  }else if(currentTab==="campus"){
   const count=Object.keys(S.seen).length;
   section(L(window.SCHOOL.short[0]+" 캠퍼스",window.SCHOOL.short[1]+" campus"),L("실제 캠퍼스 건물과 학생 문화를 바탕으로 만든 오픈월드입니다.","An open world inspired by the real campus and student culture."));
   body.append(button(L("큰 캠퍼스 지도","Open campus map"),openMap,true));
   if(K.nupzuki){const st=K.nupzuki.status();body.append(button(L("넙죽이 도감","Neopjuki collection")+" "+st.collected+"/"+st.total,()=>{closeMenu();K.nupzuki.open();}));}
   body.append(button(L("로어 수첩 열기 (L)","Open lore journal (L)"),()=>{closeMenu();dispatchEvent(new KeyboardEvent("keydown",{code:"KeyL",key:"l",bubbles:true}));}));
   const p=document.createElement("p");p.className="gm-note";p.textContent=L("발견한 건물 "+count+"곳. 새로운 장소를 방문하면 경험치를 얻습니다.","Buildings discovered: "+count+". Visit new places to earn XP.");body.append(p);
  }else if(currentTab==="online"){
   section(L("친구와 같은 캠퍼스에서","Meet friends on campus"),L("광장 방에 들어가면 이 캠퍼스에 온 사람들을 바로 만나요. 친구끼리만 놀려면 새 방을 만들어 초대 링크를 보내세요.","Join the plaza to meet everyone on this campus right away. For just your friends, make a new room and send the invite link."));
   if(!K.net?.online&&K.play)body.append(button(L("👥 광장에 들어가기","👥 Join the plaza"),()=>{closeMenu();K.play.joinPlaza();},true));
   body.append(button(L("멀티플레이 창 열기","Open multiplayer"),()=>{closeMenu();$("b-multi")?.click();},!(!K.net?.online&&K.play)));
   const status=document.createElement("p");status.className="gm-note";status.textContent=K.net?.online?L("온라인 연결됨","Connected"):L("현재 오프라인 플레이 중","Currently playing offline");body.append(status);
  }else{
   section(L("게임 설정","Game settings"),L("게임 시계는 현실 시계와 독립적으로 흐릅니다.","The game clock runs independently of real-world time."));
   if(window.Panels){body.append(button(L("UI 배치 편집 (F2)","Edit UI layout (F2)"),()=>{closeMenu();Panels.edit(true);}),button(L("UI 배치 초기화","Reset UI layout"),()=>Panels.resetAll()),button(L("목표 패널 열기","Show goals"),()=>{Panels.get("tracker")?.open();closeMenu();}));}
   body.append(button(L("언어 전환","Switch language"),()=>{$("b-lang")?.click();}));
   body.append(button(L("조작 도움말","Controls and help"),()=>{closeMenu();$("b-help")?.click();}));
   for(const b of oldMenu.querySelectorAll("button:not(#b-multi):not(#b-help):not(#b-lang)"))body.append(button(b.getAttribute("aria-label")||b.title||b.textContent,()=>{closeMenu();b.click();}));
  }
 }
 function pauseOverlay(){if(overlayPaused)return;const current=K.clock?.speed;resumeSpeed=Number.isFinite(current)?current:1;K.clock?.pause();overlayPaused=true;}
 function resumeOverlay(){if(!overlayPaused)return;K.clock?.setSpeed(resumeSpeed);overlayPaused=false;}
 function openMenu(tab="char"){if(!menu.open&&document.querySelector("dialog[open]"))return;K.player?.clearInput?.();K.closeCard?.();pauseOverlay();if(!menu.open)menu.showModal();showTab(tab);document.body.classList.add("gk-menu-open");$("gk-menu-close").focus();}
 function closeMenu(){if(menu.open)menu.close();document.body.classList.remove("gk-menu-open");if(!map.open)resumeOverlay();}
 menu.addEventListener("close",()=>{if(!menu.open&&!map.open){document.body.classList.remove("gk-menu-open");resumeOverlay();}});
 $("gk-menu-close").addEventListener("click",closeMenu);menu.addEventListener("click",e=>{if(e.target===menu)closeMenu();});
 // Large map based on the same public campus.json geometry used by the 3D world.
 const map=document.createElement("dialog");map.id="kaist-map";map.setAttribute("aria-label",L(window.SCHOOL.short[0]+" 캠퍼스 지도",window.SCHOOL.short[1]+" campus map"));
 map.innerHTML='<div class="map-head"><strong>'+L(window.SCHOOL.short[0]+" 캠퍼스 안내도",window.SCHOOL.short[1]+" campus map")+'</strong><input id="gk-map-search" type="search" placeholder="'+L("건물 이름 또는 번호 검색","Search building name or number")+'"><button type="button" id="gk-map-close">✕</button></div><div class="map-results" id="gk-map-results"></div><canvas id="gk-map-canvas"></canvas><p class="gm-note" id="gk-map-status">'+L("지도를 드래그해 이동하고 휠로 확대하세요.","Drag to pan, scroll to zoom.")+'</p>';
 document.body.append(map);const cv=$("gk-map-canvas"),ctx=cv.getContext("2d"),results=$("gk-map-results"),search=$("gk-map-search");
 let view=null,drag=null,selected=null,selectedPoint=null;
 function initView(){const b=K.bounds;view={x:(b[0]+b[2])/2,z:(b[1]+b[3])/2,s:Math.min(cv.clientWidth/(b[2]-b[0]),cv.clientHeight/(b[3]-b[1]))*.92};}
 function drawMap(){
  if(!map.open)return;const rect=cv.getBoundingClientRect(),dpr=Math.min(2,devicePixelRatio||1),w=Math.max(1,rect.width),h=Math.max(1,rect.height);cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.fillStyle="#e3e7da";ctx.fillRect(0,0,w,h);if(!view)initView();
  const X=x=>(x-view.x)*view.s+w/2,Z=z=>(z-view.z)*view.s+h/2;
  const path=pts=>{ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(X(p[0]),Z(p[1])):ctx.moveTo(X(p[0]),Z(p[1])));};
  const area={water:"#a9cde0",pond:"#a9cde0",grass:"#cfe0b6",park:"#c9dbb0",forest:"#bccca6",wood:"#bccca6",garden:"#cfe0b6",parking:"#d6d3cc"};
  for(const a of K.D.a||[]){if(!area[a.t]||!a.p?.length)continue;ctx.fillStyle=area[a.t];path(a.p);ctx.closePath();ctx.fill();}
  const widths={primary:10,secondary:8,tertiary:6,residential:5,service:4,footway:2.2,pedestrian:3,cycleway:2,path:2};
  for(const r of K.D.r||[]){if(!r.p?.length||r.tu)continue;ctx.strokeStyle=["footway","pedestrian","path","cycleway"].includes(r.t)?"#f7f3e9":"#c8c3b7";ctx.lineWidth=Math.max(.8,(widths[r.t]||2)*view.s);ctx.lineCap="round";path(r.p);ctx.stroke();}
  for(const b of K.D.b||[]){if(!b.p?.length)continue;ctx.fillStyle="#c9bfae";ctx.strokeStyle="#918778";ctx.lineWidth=.65;path(b.p);ctx.closePath();ctx.fill();ctx.stroke();}
  const p=K.player.pos;ctx.fillStyle="#df655f";ctx.strokeStyle="#fff";ctx.lineWidth=2;ctx.beginPath();ctx.arc(X(p.x),Z(p.z),6,0,Math.PI*2);ctx.fill();ctx.stroke();
  if(selected?.p?.length){ctx.strokeStyle="#f0b33a";ctx.lineWidth=3;path(selected.p);ctx.closePath();ctx.stroke();}
  if(selectedPoint){ctx.fillStyle="#f34d75";ctx.strokeStyle="#fff";ctx.lineWidth=2;ctx.beginPath();ctx.arc(X(selectedPoint[0]),Z(selectedPoint[1]),8,0,Math.PI*2);ctx.fill();ctx.stroke();}
 }
 function openMap(){if(!map.open){if(document.querySelector("dialog[open]:not(#gm-menu)"))return;K.player?.clearInput?.();K.closeCard?.();closeMenu();pauseOverlay();map.showModal();view=null;search.value="";results.replaceChildren();}requestAnimationFrame(drawMap);}
 function focusDestination(B,c,label){openMap();if(!map.open||!c)return;selected=B||null;selectedPoint=B?null:c;initView();view.x=c[0];view.z=c[1];$("gk-map-status").textContent=label;drawMap();}
 $("gk-map-close").addEventListener("click",()=>map.close());map.addEventListener("close",()=>{if(map.open)return;selected=null;selectedPoint=null;drag=null;if(!menu.open)resumeOverlay();});
 expand.addEventListener("click",openMap);mini.addEventListener("click",openMap);
 cv.addEventListener("pointerdown",e=>{if(!view)return;drag={id:e.pointerId,x:e.clientX,z:e.clientY,cx:view.x,cz:view.z};cv.setPointerCapture(e.pointerId);});
 cv.addEventListener("pointermove",e=>{if(!drag||drag.id!==e.pointerId)return;const r=cv.getBoundingClientRect();view.x=drag.cx-(e.clientX-drag.x)/view.s;view.z=drag.cz-(e.clientY-drag.z)/view.s;drawMap();});
 cv.addEventListener("pointerup",()=>{drag=null;});cv.addEventListener("pointercancel",()=>{drag=null;});
 cv.addEventListener("wheel",e=>{e.preventDefault();const f=e.deltaY>0?.86:1.16;view.s=Math.max(.04,Math.min(8,view.s*f));drawMap();},{passive:false});
 search.addEventListener("input",()=>{const q=search.value.trim().toLowerCase();results.replaceChildren();if(!q)return;for(const b of K.buildings.filter(B=>[B.b.n,B.b.en,B.b.d].some(v=>String(v||"").toLowerCase().includes(q))).slice(0,12)){const btn=document.createElement("button");btn.type="button";btn.textContent=(b.b.d?b.b.d+" ":"")+((I18N.lang==="en"&&b.b.en)||b.b.n||b.b.en||"");btn.addEventListener("click",()=>{selected=b;selectedPoint=null;if(!view)initView();view.x=b.c[0];view.z=b.c[1];$("gk-map-status").textContent=btn.textContent;drawMap();});results.append(btn);}});
 // Action dock, keeping legacy buttons in DOM for other modules.
 const dock=document.createElement("nav");dock.id="hx-bar";dock.setAttribute("aria-label",L("게임 행동 메뉴","Game actions"));
 const items=[["menu","☰",L("메뉴","Menu"),()=>openMenu("char")],["map","🗺️",L("지도","Map"),openMap],["quest","📜",L("퀘스트","Quests"),()=>openMenu("quests")],["nupzuki","🟦",L("넙죽이","Neopjuki"),()=>K.nupzuki?.open()],["online","🌐",L("함께","Online"),()=>{$("b-multi")?.click();}],["more","⋯",L("더보기","More"),()=>openMenu("settings")]];
 // 이 학교에 없는 기능(넙죽이)은 단추를 빼고, 역할 바꾸기 단추를 더한다
 if($("b-role"))items.splice(3,0,["role","🎭",L("역할","Role"),()=>$("b-role").click()]);
 for(const [id,icon,label,fn] of items.filter(([id])=>id==="nupzuki"?!!K.nupzuki:true)){const b=document.createElement("button");b.type="button";b.id="hx-"+id;b.innerHTML='<span class="i" aria-hidden="true">'+icon+'</span><span>'+label+'</span>';b.addEventListener("click",fn);dock.append(b);}
 hud.append(dock);
 // Gwanak panel module is shared; only KAIST-specific handles and quest data are adapted.
 const panelHead=document.createElement("div");panelHead.className="gk-status-head";panelHead.textContent=window.SCHOOL.short[1]+" Online";$("stat").prepend(panelHead);
 const tracker=document.createElement("section");tracker.id="qn-tracker";tracker.className="panel";const qhead=document.createElement("div");qhead.className="qh";const qtitle=document.createElement("b");qtitle.textContent=L("🎯 목표","🎯 Goals");qhead.append(qtitle);tracker.append(qhead);const list=document.createElement("div");tracker.append(list);hud.append(tracker);
 function refreshGoals(){
  list.replaceChildren();const R=K.rpg,event=K.campusEvents?.current(),berry=K.strawberryParty?.status(),research=K.nupzukiResearch?.status(),qs=(R.quests||[]).filter(q=>!R.state.done[q.id]).slice(0,Math.max(0,3-(event?1:0)-(berry?.active?1:0)-(research?.active?1:0)));
  if(event){
   const row=document.createElement("div");row.className="qr on";row.style.setProperty("--qc","var(--teal)");
   const ic=document.createElement("span");ic.className="ic";ic.textContent="🎉";
   const tx=document.createElement("div");tx.className="tx";
   const t=document.createElement("div");t.className="t";t.textContent=event.title;
   const m=document.createElement("div");m.className="m";m.textContent=event.claimed?L("✓ 완료","✓ Complete"):event.location+" / "+event.hours;
   tx.append(t,m);const go=button("▶",()=>openMenu("quests"));go.className="go";go.title=L("이벤트 보기","View event");row.append(ic,tx,go);list.append(row);
  }
  if(berry?.active){
   const row=document.createElement("div");row.className="qr on";row.style.setProperty("--qc","#f34d75");
   const ic=document.createElement("span");ic.className="ic";ic.textContent="🍓";
   const tx=document.createElement("div");tx.className="tx";const t=document.createElement("div");t.className="t";t.textContent=L("딸기파티","Strawberry Party")+" "+(berry.step+1)+"/4";
   const m=document.createElement("div");m.className="m";m.textContent=berry.title;tx.append(t,m);const go=button("▶",()=>openMenu("quests"));go.className="go";go.title=L("딸기파티 보기","View strawberry party");row.append(ic,tx,go);list.append(row);
  }
  if(research?.active){
   const row=document.createElement("div");row.className="qr on";row.style.setProperty("--qc","#89bdf2");
   const ic=document.createElement("span");ic.className="ic";ic.textContent="🧪";
   const tx=document.createElement("div");tx.className="tx";const t=document.createElement("div");t.className="t";t.textContent=L("넙죽이 공동연구","Nupzuki research")+" "+research.step+"/2";
   const m=document.createElement("div");m.className="m";m.textContent=research.step===2?L("보고서 제출","Submit report"):research.location;tx.append(t,m);
   const go=button("▶",()=>openMenu("quests"));go.className="go";go.title=L("공동연구 보기","View research");row.append(ic,tx,go);list.append(row);
  }
  for(const [i,q] of qs.entries()){
   const row=document.createElement("div");row.className="qr"+(i===0?" on":"");
   const ic=document.createElement("span");ic.className="ic";ic.textContent="📖";
   const tx=document.createElement("div");tx.className="tx";const t=document.createElement("div");t.className="t";t.textContent=q.t;
   const m=document.createElement("div");m.className="m";m.textContent=R.progress(q)+"/"+q.goal+" / "+q.xp+" XP";tx.append(t,m);
   const go=button("▶",()=>openMenu("quests"));go.className="go";go.title=L("퀘스트 열기","Open quests");row.append(ic,tx,go);list.append(row);
  }
  if(!list.childElementCount){const p=document.createElement("div");p.className="qempty";p.textContent=L("탐험 목표 완료","Exploration goals complete");list.append(p);}
 }
 refreshGoals();K.on("xp",refreshGoals);K.on("quest",refreshGoals);K.on("campusevent",()=>{refreshGoals();if(menu.open&&currentTab==="quests")showTab("quests");});
 K.on("strawberry",()=>{refreshGoals();if(menu.open&&currentTab==="quests")showTab("quests");});
 K.on("nupzukiResearch",()=>{refreshGoals();if(menu.open&&currentTab==="quests")showTab("quests");});
 const original=$("quest");if(original)original.hidden=true;
 if(window.Panels){
  Panels.make($("stat"),{id:"status",title:L("상태판","Status"),icon:"📊",handle:panelHead,min:true,close:false});
  Panels.make(miniPanel,{id:"mini",title:L("미니맵","Minimap"),icon:"🗺️",handle:head,min:true,close:false});
  Panels.make(tracker,{id:"tracker",title:L("목표","Goals"),icon:"🎯",handle:qhead,min:true,close:true,defMin:{desk:false,phone:true}});
 }
 const grip=document.createElement("span");grip.className="pn-grip";grip.textContent="⠿";dock.prepend(grip);
 if(window.Panels)Panels.make(dock,{id:"bar",title:L("행동 버튼","Actions"),icon:"⌨️",handle:grip,min:false,close:false});
 const syncTracker=()=>{
  const r=miniPanel.getBoundingClientRect();
  if(hud.hidden)return;
  const column=Math.min(innerWidth-24,innerWidth<=760?170:262);
  const defaultTop=r.right>innerWidth-column-18&&r.width>0?Math.max(10,Math.round(r.bottom)+8):10;
  document.documentElement.style.setProperty("--gk-map-bottom",defaultTop+"px");
 };
 addEventListener("resize",syncTracker);
 if(window.ResizeObserver)new ResizeObserver(syncTracker).observe(miniPanel);window.Panels?.on("change",syncTracker);syncTracker();

 // Legacy controls remain available through the Gwanak-style "more" page.
 function toggleMap(){if(map.open)map.close();else openMap();}
 addEventListener("keydown",e=>{
  if(e.repeat||e.target.matches?.("input,textarea,select,[contenteditable=true]"))return;
  const activeDialog=document.querySelector("dialog[open]");if(activeDialog)return;
  if(hud.hidden||!$("card").hidden)return;
  
  if(e.code==="Tab"){e.preventDefault();e.stopImmediatePropagation();if(!menu.open)openMenu("char");else closeMenu();}
  else if(e.code==="KeyM"){e.preventDefault();e.stopImmediatePropagation();if(map.open)map.close();else openMap();}
  else if(e.code==="KeyQ"){e.preventDefault();e.stopImmediatePropagation();openMenu("quests");}
  else if(e.code==="Escape"){if(menu.open)closeMenu();else if(map.open)map.close();}
 },true);
 K.gwanakUI={openMenu,closeMenu,openMap,closeMap:()=>map.close(),refresh:()=>showTab(currentTab)};
 K.on("xp",()=>{if(menu.open&&currentTab==="char")showTab("char");});
 K.on("quest",()=>{if(menu.open&&currentTab==="quests")showTab("quests");});
});
})();
