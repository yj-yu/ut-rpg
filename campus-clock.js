/* Gwanak-style simulated campus clock. Independent of device/server wall time.
   At x1 one game minute takes 10 real seconds, matching Gwanak solo mode. */
(function(){
"use strict";
const K=window.KRPG,L=(a,b)=>I18N.L(a,b),KEY=window.SCHOOL.id+".worldclock.v1";
const DAY=1440,START=8*60+20,START_DATE=[2026,2,2],SPEEDS=[0,.5,1,2,4,8];
let minute=START,speed=1,lastSpeed=1,dirty=0,elapsed=0;
try{const v=JSON.parse(localStorage.getItem(KEY)||"null");if(v&&Number.isFinite(v.minute)&&v.minute>=0&&v.minute<1e8)minute=v.minute;if(v&&SPEEDS.includes(v.speed))speed=v.speed;if(v&&SPEEDS.includes(v.lastSpeed)&&v.lastSpeed>0)lastSpeed=v.lastSpeed;}catch(_){}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const hour=()=>((minute%DAY)+DAY)%DAY/60;
// 해 뜨고 지는 시각: 실제 날짜의 태양 적위와 캠퍼스 위도로 셈한다(한국은 동경 135도 기준 시각이라 남중이 12시 반쯤).
// 동지 무렵 7시 45분쯤 떠서 17시 15분쯤 지고, 하지 무렵 5시 15분쯤 떠서 19시 45분쯤 진다
function sunTimes(){const lat=(K.D?.origin?.[1]??36)*Math.PI/180,doy=(Date.now()-Date.UTC(new Date().getUTCFullYear(),0,1))/864e5,dec=-.409*Math.cos(2*Math.PI*(doy+10)/365);
 const B=2*Math.PI*(doy-81)/364,eot=9.87*Math.sin(2*B)-7.53*Math.cos(B)-1.5*Math.sin(B); // 균시차(분)
 const lon=K.D?.origin?.[0]??127.5,noon=12+(135-lon)/15-eot/60,H0=Math.acos(clamp((-.01454-Math.sin(lat)*Math.sin(dec))/(Math.cos(lat)*Math.cos(dec)),-1,1))*12/Math.PI;return {rise:noon-H0,set:noon+H0,noon,dec,lat};}
const night=()=>{const s=sunTimes();return hour()>=s.set+1.1||hour()<s.rise-.6;};
function setSpeed(v){if(!Number.isFinite(v))return speed;const next=SPEEDS.reduce((best,x)=>Math.abs(x-v)<Math.abs(best-v)?x:best,1);if(next>0)lastSpeed=next;speed=next;save();return speed;}
function stepSpeed(dir){const i=SPEEDS.indexOf(speed);return setSpeed(SPEEDS[clamp(i+dir,0,SPEEDS.length-1)]);}
function dateLabel(){const d=new Date(START_DATE[0],START_DATE[1],START_DATE[2]+Math.floor(minute/DAY));return L((d.getMonth()+1)+"월 "+d.getDate()+"일 "+["일","월","화","수","목","금","토"][d.getDay()],["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][d.getMonth()]+" "+d.getDate()+" ("+["Sun","Mon","Tue","Wed","Thu","Fri","Sat"][d.getDay()]+")");}
function timeLabel(){const m=Math.floor(minute%DAY),h=Math.floor(m/60),mm=m%60;return String(h).padStart(2,"0")+":"+String(mm).padStart(2,"0");}
function save(){try{localStorage.setItem(KEY,JSON.stringify({minute,speed,lastSpeed}));}catch(_){}dirty=0;}
K.clock={
 get sun(){return sunTimes();},
 get isDay(){const s=sunTimes(),h=hour();return h>s.rise+.3&&h<s.set-.2;}, // 해가 충분히 떠 있는 낮(해 뜨고 지는 시각은 철마다 다르다)
 get minutes(){return minute;},get hour(){return hour();},get day(){return Math.floor(minute/DAY);},
 get speed(){return speed;},get night(){return night();},get date(){return dateLabel();},get label(){return timeLabel();},
 setSpeed,stepSpeed,pause(){setSpeed(0);},resume(){setSpeed(lastSpeed);},
 advance(n){if(Number.isFinite(n)&&n>=0)minute+=n;},
 setTime(h,m=0){if(Number.isFinite(h)&&Number.isFinite(m))minute=Math.floor(minute/DAY)*DAY+clamp(h,0,23)*60+clamp(m,0,59);},
 save
};
K.liveEnvironment={clock:()=>minute*60000,hour,get night(){return night();},get synced(){return false;},get weather(){return null;}};
K.onBuilt(()=>{
 const T=K.T,scene=K.scene,day=new T.Color("#b9d8ef"),dusk=new T.Color("#df9c78"),nightSky=new T.Color("#14213b"),sky=new T.Color(),cloudSky=new T.Color("#8f9cab"),hazeG=new T.Color("#a7a49a"),hazeY=new T.Color("#c4ab78");
 const sunDay=new T.Color("#fff1d8"),sunDusk=new T.Color("#f5a66b"),sunNight=new T.Color("#7789aa");
 const hemiSkyDay=new T.Color("#dbeaff"),hemiSkyDusk=new T.Color("#b6bce0"),hemiSkyNight=new T.Color("#4e689e");
 const hemiGndDay=new T.Color("#6b7a55"),hemiGndDusk=new T.Color("#594b3e"),hemiGndNight=new T.Color("#242632");
 const farDay=new T.Color("#a4b98c"),farDusk=new T.Color("#6e6958"),farNight=new T.Color("#131c2b");
 const ambient=scene.children.find(o=>o.isAmbientLight);
 let lastNight=null,lastLabel="";
 const panel=document.createElement("div");panel.id="gk-time";panel.className="gk-panel";
 const stamp=document.createElement("div");stamp.className="gk-time-stamp";
 const date=document.createElement("span"),clock=document.createElement("strong");date.className="gk-date";clock.className="gk-clock";stamp.append(date,clock);
 const controls=document.createElement("div");controls.className="gk-time-controls";
 const pause=document.createElement("button"),down=document.createElement("button"),rate=document.createElement("button"),up=document.createElement("button");
 for(const b of [pause,down,rate,up]){b.type="button";controls.appendChild(b);}
 pause.setAttribute("aria-label",L("일시정지 또는 재생","Pause or resume"));down.textContent="−";up.textContent="+";
 pause.onclick=()=>{setSpeed(speed===0?lastSpeed:0);renderControls();};
 down.onclick=()=>{stepSpeed(-1);renderControls();};up.onclick=()=>{stepSpeed(1);renderControls();};
 rate.onclick=()=>{setSpeed(1);renderControls();};
 panel.append(stamp,controls);document.getElementById("hud").append(panel);
 function renderControls(){pause.textContent=speed===0?"▶":"Ⅱ";rate.textContent="×"+speed;}
 renderControls();
 panel.style.cssText="position:absolute;right:12px;top:calc(200px + env(safe-area-inset-top));background:#172b40ee;color:white;border-radius:9px;padding:6px;pointer-events:auto;font:12px system-ui;z-index:2";
 const style=document.createElement("style");style.textContent="#gk-time{width:180px}#gk-time .gk-time-stamp{display:flex;justify-content:space-between;align-items:center;gap:4px}#gk-time .gk-clock{font-size:17px}#gk-time .gk-time-controls{display:flex;gap:4px;margin-top:4px}#gk-time button{flex:1;min-width:30px;min-height:30px;border:0;border-radius:5px;background:#e9eef4;color:#14213d;cursor:pointer}#hud:has(#gk-time) #menu{top:calc(280px + env(safe-area-inset-top))}@media(max-width:760px){#gk-time{width:120px;top:calc(140px + env(safe-area-inset-top))!important}#gk-time .gk-time-stamp{flex-wrap:wrap}#gk-time button{min-width:22px;padding:2px}#hud:has(#gk-time) #menu{top:calc(235px + env(safe-area-inset-top))}}";document.head.append(style);
 date.textContent=dateLabel();clock.textContent=timeLabel();
 K.onFrame((dt,now,wallDt)=>{
   const seconds=Math.min(1,Math.max(0,Number.isFinite(wallDt)?wallDt:dt));
   if(speed>0){minute+=seconds*speed/10;dirty+=seconds;}
   elapsed+=dt;
   if(dirty>=20)save();
   if(elapsed<.25)return;elapsed=0;
   const h=hour(),st=sunTimes(),dawn=clamp((h-(st.rise-.8))/1.6,0,1),duskFactor=clamp((st.set+1.1-h)/1.7,0,1),light=Math.min(dawn,duskFactor);
   const warm=Math.max(0,1-Math.abs(h-(st.rise+.8))/1.5,1-Math.abs(h-(st.set-.5))/1.8);
   sky.copy(nightSky).lerp(day,light).lerp(dusk,clamp(warm,0,1)*.72);
   const wx=K.weather||{},cl=wx.cloud||0;if(cl)sky.lerp(cloudSky,cl*.6*light);const hz=wx.haze||0;if(hz)sky.lerp(wx.yellow?hazeY:hazeG,hz*.7*(.35+.65*light)); // 미세먼지는 잿빛, 황사는 누렇게 // 실제 날씨(campus-weather.js)가 흐리면 회색 하늘
   scene.background.copy(sky);if(scene.fog?.color)scene.fog.color.copy(sky);
   // 해 길: 6시쯤 동쪽에서 떠 정오에 남쪽 하늘(위도 36도쯤), 18시쯤 서쪽으로. 너무 낮으면 그림자가 끝없이 길어져 7도쯤에서 멈춘다
   // 밤(19시 반~5시)에는 달빛이 비추는 쪽으로 바꾼다(campus-sky.js 의 달과 같은 길)
   if(K.sunDir){if(h>=st.set+.4||h<st.rise-.4){const md=K.moon?.dir;if(md&&md.y>.12)K.sunDir.copy(md);else{const a=(((h-st.set)%24+24)%24)/12*Math.PI;K.sunDir.set(Math.cos(a)*.85,Math.max(.12,Math.sin(a)*.8),.45).normalize();}}
    // 계절: 실제 날짜의 태양 적위(동지 -23.4도, 하지 +23.4도)와 캠퍼스 위도를 넣어 겨울 해는 낮고 남쪽으로, 여름 해는 높게
    else{const H=(clamp(h,st.rise-.4,st.set+.4)-st.noon)*Math.PI/12,lat=st.lat,dec=st.dec;
     const cd=Math.cos(dec);K.sunDir.set(-cd*Math.sin(H),Math.max(.12,Math.sin(lat)*Math.sin(dec)+Math.cos(lat)*cd*Math.cos(H)),Math.sin(lat)*cd*Math.cos(H)-Math.cos(lat)*Math.sin(dec)+.12).normalize();}}
   // 밤빛은 달의 위상(campus-sky.js의 K.moon)을 따른다. 그믐밤은 보름밤보다 어둡다
   const warmK=clamp(warm,0,1);
   K.sun.intensity=(.18+2.07*light)*(wx.light??1)*(1-(1-light)*.6*(1-(K.moon?.light??K.moon?.illum??1)));
   K.sun.color.copy(sunNight).lerp(sunDay,light).lerp(sunDusk,warmK*.65);
   // 밤에는 차분한 남색 하늘광·어두운 바닥 반사로 대비를 살리고, 노출을 약간 올려 창문·가로등 불빛이 또렷하게 드러나게 한다
   K.hemi.color.copy(hemiSkyNight).lerp(hemiSkyDay,light).lerp(hemiSkyDusk,warmK*.45);
   K.hemi.groundColor.copy(hemiGndNight).lerp(hemiGndDay,light).lerp(hemiGndDusk,warmK*.45);
   K.hemi.intensity=.42+.68*light;
   if(ambient)ambient.intensity=.08+.34*light;
   if(K.farGround?.material?.color){const wetK=1-.25*(wx.wet||0);K.farGround.material.color.copy(farNight).lerp(farDay,light).lerp(farDusk,warmK*.45).multiplyScalar(wetK*(.65+.35*(wx.light??1)));}
   K.renderer.toneMappingExposure=1.18-.14*light+.06*warmK;
   if(lastNight!==night()){lastNight=night();K.emit("worldtime",{minute,hour:h,night:lastNight,day:Math.floor(minute/DAY)});}
   const label=dateLabel()+"  "+timeLabel();if(label!==lastLabel){date.textContent=dateLabel();clock.textContent=timeLabel();lastLabel=label;}
   renderControls();
 });
 document.addEventListener("visibilitychange",()=>{if(document.hidden)save();});
 addEventListener("pagehide",save);
});
})();
