/* Fictional campus events, rotating with the independent game clock. */
(function(){
"use strict";
const K=window.KRPG,L=(a,b)=>I18N.L(a,b),KEY=window.SCHOOL.id+".campus-events.v1";
const slots=[
 {id:"coffee",start:8,end:12,kind:"food",xp:35,ko:"커피가 식기 전에",en:"Before the coffee gets cold",hintKo:"학생식당 아침 커피 줄에 서 보기",hintEn:"Join the morning coffee line at the cafeteria"},
 {id:"lab",start:12,end:18,kind:"lab",xp:50,ko:"사라진 연구 노트",en:"The missing lab notebook",hintKo:"연구 노트가 돌아온 실험실 방문하기",hintEn:"Visit the lab where the notebook turned up"},
 {id:"library",start:18,end:24,kind:"library",xp:45,ko:"밤샘 금지 협약",en:"No all-nighters pact",hintKo:"도서관에서 오늘의 마지막 공부 마치기",hintEn:"Finish today's final study session at the library"}
];
let state={day:-1,claimed:[]};
try{const s=JSON.parse(localStorage.getItem(KEY)||"null");if(s&&Number.isSafeInteger(s.day)&&s.day>=-1&&Array.isArray(s.claimed))state={day:s.day,claimed:s.claimed.filter(id=>slots.some(x=>x.id===id))};}catch(_){}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(state));}catch(_){}};
K.onBuilt(()=>{
 const targets=new Map();
 for(const slot of slots){
  targets.set(slot.id,K.buildings.filter(B=>B.b.in&&B.b.k===slot.kind&&(B.b.n||B.b.d)).sort((a,b)=>String(K.rpg.key(a)).localeCompare(String(K.rpg.key(b)))));
 }
 function describe(){
  const day=K.clock.day,h=K.clock.hour;
  if(!Number.isSafeInteger(day)||!Number.isFinite(h))return null;
  const active=slots.find(s=>h>=s.start&&h<s.end);
  const slot=active||slots[0],pool=targets.get(slot.id);
  if(!pool.length)return null;
  const B=pool[day%pool.length];
  const name=(I18N.lang==="en"&&B.b.en)||B.b.n||B.b.d;
  const claimed=day<state.day||(day===state.day&&state.claimed.includes(slot.id));
  return {id:slot.id,day,active:!!active,claimed,xp:slot.xp,title:L(slot.ko,slot.en),hint:L(slot.hintKo,slot.hintEn),building:B,location:[B.b.d,name].filter(Boolean).join(" "),hours:String(slot.start).padStart(2,"0")+":00–"+(slot.end===24?"24":String(slot.end).padStart(2,"0"))+":00"};
 }
 function visit({B}){
  const e=describe();if(!e||!e.active||e.claimed||K.rpg.key(B)!==K.rpg.key(e.building))return;
  if(e.day>state.day)state={day:e.day,claimed:[]};
  state.claimed.push(e.id);save();
  K.rpg.addXP(e.xp,e.title);
  K.toast?.(L("이벤트 완료: ","Event complete: ")+e.title+" +"+e.xp+" XP",true);
  K.emit("campusevent",describe());
 }
 K.on("visit",visit);
 let last="",elapsed=0;
 K.onFrame(dt=>{elapsed+=dt;if(elapsed<.5)return;elapsed=0;const e=describe(),key=e?[e.day,e.id,e.active,e.claimed].join(":"):"";if(key!==last){last=key;K.emit("campusevent",e);}});
 K.campusEvents={current:describe};
});
})();
