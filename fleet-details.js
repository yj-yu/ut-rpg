// Longitudinal body sections measured in metres vertically. From the tail to the nose,
// each section gives its width, shoulder height, centreline height and upper body width.
// The panels on either side of each door aperture use the same sections as the moving door.
(function(){
"use strict";
const models={
  modely:{paint:0xd7e0e6,axles:[-.62,.59],tire:.365,sill:.21,glass:[-.91,.54],doors:[-.63,-.08,.47],
    sections:[[-1,.80,.88,.98,.77],[-.91,.94,1.04,1.14,.82],[-.75,1,1.08,1.32,.80],[-.58,.99,1.09,1.46,.77],[-.36,.98,1.09,1.57,.75],[-.13,.97,1.07,1.625,.74],[.06,.97,1.04,1.59,.74],[.25,.98,1.01,1.43,.76],[.54,1,.94,1.015,.88],[.74,.97,.90,.96,.76],[.90,.90,.81,.85,.72],[1,.79,.71,.73,.70]]},
  cybertruck:{paint:0xa7adb2,axles:[-.63,.65],tire:.45,sill:.34,glass:[-.56,.72],doors:[-.52,-.045,.53],
    sections:[[-1,.92,1.16,1.18,.91],[-.93,1,1.22,1.24,.91],[-.58,1,1.27,1.44,.86],[-.19,1,1.30,1.67,.79],[.08,1,1.31,1.79,.77],[.72,1,1.19,1.20,.89],[.94,.99,1.105,1.112,.93],[1,.95,1.075,1.08,.94]]},
  // Flight-equipped second generation revealed in October 2026. The nose has a straight
  // leading edge, raised front fenders, an uninterrupted visor and a high, squared-off tail.
  roadster:{paint:0xe7e9e8,axles:[-.64,.61],tire:.355,sill:.13,glass:[-.68,.51],doors:[-.56,0,.42],
    sections:[[-1,.85,.77,.78,.72],[-.93,.97,.82,.82,.77],[-.74,1,.85,.88,.73],[-.55,.995,.84,.99,.70],[-.36,.97,.82,1.115,.66],[-.19,.95,.80,1.16,.65],[.025,.94,.79,1.14,.66],[.23,.96,.765,1.04,.71],[.51,1,.775,.82,.83],[.66,1,.79,.74,.73],[.81,.975,.685,.65,.75],[.94,.91,.555,.55,.76],[1,.795,.49,.49,.76]]},
  cybercab:{paint:0xc29b60,axles:[-.61,.61],tire:.34,sill:.19,glass:[-.73,.58],doors:[-.50,0,.45],
    sections:[[-1,.80,.75,.79,.76],[-.89,.95,.86,.91,.74],[-.70,.99,.98,1.025,.72],[-.48,.995,1,1.20,.73],[-.23,.99,.98,1.37,.73],[-.01,.98,.94,1.405,.72],[.16,.98,.90,1.33,.75],[.38,1,.84,1.08,.78],[.60,1,.77,.83,.84],[.78,.96,.71,.75,.80],[.94,.86,.65,.67,.76],[1,.77,.635,.64,.72]]},
  sl63:{paint:0xa5adb2,axles:[-.64,.59],tire:.348,sill:.145,glass:[-.65,.26],doors:[-.49,0,.26],
    sections:[[-1,.76,.71,.74,.69],[-.90,.94,.84,.86,.68],[-.72,1,.885,.89,.65],[-.59,.99,.87,1.01,.63],[-.44,.96,.85,1.205,.65],[-.23,.94,.82,1.35,.67],[-.07,.94,.80,1.36,.71],[.045,.95,.805,1.27,.73],[.26,.98,.82,.885,.81],[.46,1,.845,.86,.70],[.63,1,.83,.79,.73],[.81,.93,.74,.73,.75],[.94,.83,.66,.65,.73],[1,.72,.605,.62,.70]]}
};
const shadeCache=new Map();
function shade(color,k){
 const key=color+":"+k;if(shadeCache.has(key))return shadeCache.get(key);
 const c=new THREE.Color(color).multiplyScalar(k).getHex();shadeCache.set(key,c);return c;
}
const trim=0x21262a,shadow=0x14191d,rim=0xb4bcc1,glass=0x263c49,led=0xe5faff,red=0xb3222b;
function build(id,root,spec,finish,tools){
 const {shape,quad,tri,beam,box,part,wheel,wheelPart,cushion,seatList}=tools,p=models[id],L=spec.length/2,W=spec.width/2;
 const ct=id==="cybertruck",cab=id==="cybercab",sl=id==="sl63",sports=id==="roadster",ycar=id==="modely";
 root.userData.wheelContact={front:p.axles[1]*L,rear:p.axles[0]*L,track:2*(W-.063)};
 const crown=p.sections.filter(section=>section[3]>spec.height-.17);
 root.userData.panels={bottom:p.sill,belt:p.sections.find(section=>section[0]>=0)[2],half:W*.96,
   roofW:W*crown[0][4],rear:p.glass[0]*L,front:p.glass[1]*L,rearTop:crown[0][0]*L,
   frontTop:crown[crown.length-1][0]*L,roofY:spec.height};
 const angular=ct,body=shape(),top=shape(),screen=shape(),coat=finish??p.paint,R=p.tire;
 const limit=(x,l,h)=>Math.max(l,Math.min(h,x)),two=!(ct||ycar);
 const doors=[];
 for(const side of [1,-1]){
   const slots=two?[[p.doors[0],p.doors[2]]]:[[p.doors[1],p.doors[2]],[p.doors[0],p.doors[1]]];
   slots.forEach(([tail,nose],i)=>doors.push({side,tail,nose,index:i*2+(side===1?0:1),s:shape()}));
 }
 function station(z){
   let i=1;while(i<p.sections.length-1&&z>p.sections[i][0])i++;
   const a=p.sections[i-1],b=p.sections[i],t=limit((z-a[0])/(b[0]-a[0]),0,1);
   // Cubic Hermite tangents follow the drawn crown and flanks. Stainless panels stay planar.
   const prev=p.sections[Math.max(0,i-2)],next=p.sections[Math.min(p.sections.length-1,i+1)];
   return [1,2,3,4].map(k=>{
     if(angular)return a[k]+(b[k]-a[k])*t;
     const d=b[0]-a[0],ma=(b[k]-prev[k])*d/(b[0]-prev[0]),mb=(next[k]-a[k])*d/(next[0]-a[0]);
     return a[k]*(1-3*t*t+2*t*t*t)+b[k]*(3*t*t-2*t*t*t)+ma*t*(1-t)**2+mb*t*t*(t-1);
   });
 }
 function frontZ(z,x){
   const f=limit((Math.abs(z)-.74)/.26,0,1);
   return z*L-Math.sign(z)*f*f*(ct?.065:cab?.18:sports?.065:sl?.27:.24)*Math.abs(x)**2.7;
 }
 function lower(z){
   const gap=R+.03;
   for(const a of p.axles){const dz=(z-a)*L;if(Math.abs(dz)<gap)return R+Math.sqrt(Math.max(0,gap*gap-dz*dz));}
   return p.sill;
 }
 // Ring running from the rocker to the roof centre. Separate shoulder, fender crown,
 // window sill and glazing give each wheel arch and window a real cross section.
 function ring(z,side){
   const [width,belt,roof,roofW]=station(z),w=width*W,bottom=Math.min(belt-.026,lower(z));
   const fender=Math.max(...p.axles.map(a=>Math.exp(-((z-a)**2)/.024)));
   const hip=Math.min(1,Math.max(0,(roof-belt-.05)/.30)),wx=angular?.996:.965;
   const coords=[
     [.91*w,bottom],[w*(ct?.986:.944),bottom+(belt-bottom)*.35],
     [w*(ct?1:1.00+.009*fender),bottom+(belt-bottom)*.73],[w*wx,belt],
     [w*(ct?.95:.908),belt+.016+fender*(sports||sl?.050:.025)],
     [W*roofW+.036,(roof*.93+belt*.07)-(angular?.002:.017)*hip],
     [W*roofW*.76,roof-(angular?0:.016)*hip],[0,roof]
   ];
   return coords.map(([x,y])=>[side*x,y,frontZ(z,x/W)]);
 }
 function strip(s,col,side,a,b,k){
   if(side>0)quad(s,col,a[k],b[k],b[k+1],a[k+1]);else quad(s,col,b[k],a[k],a[k+1],b[k+1]);
 }
 const windshieldBase=p.glass[1],windshieldTop=sl?-.015:ct?.08:ycar?.12:sports?.09:.105;
 const backlightTop=sl?-.38:ct?-.38:ycar?-.48:sports?-.36:-.20;
 const cuts=[...p.sections.map(a=>a[0]),...p.glass,...p.doors,windshieldTop,backlightTop];
 if(!angular)for(let i=1;i<p.sections.length;i++)cuts.push((p.sections[i][0]+p.sections[i-1][0])/2);
 for(const a of p.axles)for(let j=0;j<=10;j++)cuts.push(a+(R+.031)/L*Math.cos(Math.PI*j/10));
 const zz=[...new Set(cuts.map(n=>+n.toFixed(5)))].sort((a,b)=>a-b);
 for(const side of [1,-1])for(let i=1;i<zz.length;i++){
   const az=zz[i-1],bz=zz[i],z=(az+bz)/2,a=ring(az,side),b=ring(bz,side);
   const d=doors.find(o=>o.side===side&&z>o.tail&&z<o.nose),panel=d?.s||body;
   for(let k=0;k<4;k++)strip(panel,shade(coat,(ct?[.64,.90,1.03,1.06]:[.53,.80,1.06,1.13])[k]),side,a,b,k);
   const cabin=z>p.glass[0]&&z<p.glass[1],inBed=ct&&z<-.40;
   if(cabin&&!inBed){
     const pillar=ct?z<-.355:sl?z<-.48:sports?z<-.52:z<p.glass[0]+.095;
     if(!sl||pillar){
       const sidePanel=sl?top:panel;
       strip(sidePanel,pillar?(sl?trim:coat):sports?0x836c56:0x426074,side,a,b,4);
       if(!pillar)for(let j=0;j<6;j++){
         const lowVertex=j===0||j===1||j===3;
         for(let c=0;c<3;c++)sidePanel.c[sidePanel.c.length-18+j*3+c]*=lowVertex?.37:1;
       }
     }
     const wind=z>windshieldTop;
     const skin=sl?(wind?screen:top):body;
     const rear=z<backlightTop;
     const pane=sports?(wind?0x624d40:rear?0x4f433e:0x534239):sl&&!wind?0x27292c:wind?0x495e6b:rear?0x324851:ct?0x9ca5ad:0x253844;
     for(let k=5;k<7;k++)strip(skin,shade(pane,k===5?.80:1.04),side,a,b,k);
   }else{
     for(let k=4;k<7;k++)strip(body,inBed?(k===4?coat:0x34393c):shade(coat,k===4?1.08:k===5?1.025:1.0),side,a,b,k);
   }
 }
 function stroke(s,c,points,w){for(let k=1;k<points.length;k++)beam(s,c,points[k-1],points[k],w);}
 // Windscreen surround, cowl and DLO trim are separate from the frameless opening doors.
 for(const side of [1,-1]){
   const rail=zz.filter(z=>z>=windshieldTop&&z<=windshieldBase).map(z=>ring(z,side)[5]);
   stroke(body,sl?rim:ct?0x899298:coat,rail,ct?.032:.047);
   const rv=zz.filter(z=>z>=p.glass[0]&&z<=backlightTop).map(z=>ring(z,side)[5]);
   if(!sl)stroke(body,ct?0x8a9498:coat,rv,ct?.028:.047);
   const rearSide=ring(p.glass[0]+(ct?.13:.08),side),b=ring(cab||sports?p.doors[0]:backlightTop,side);
   if(!sl)quad(body,ct?coat:shade(coat,.87),rearSide[4],rearSide[5],b[5],[b[4][0],b[4][1],b[4][2]-.19]);
 }
 const glassRow=(z,k)=>{const left=ring(z,-1),right=ring(z,1);return [left[k],left[6],left[7],right[6],right[k]];};
 stroke(body,trim,glassRow(windshieldBase,4),.032);
 stroke(body,0x263139,glassRow(windshieldTop,5),sl?.045:.026);
 if(!sl)stroke(body,trim,glassRow(backlightTop,5),.027);
 function onSkin(z,f,raise){
   const v=ring(z,Math.sign(f)||1),ax=Math.abs(f)*W;let i=4;
   while(i<6&&Math.abs(v[i+1][0])>ax)i++;
   const a=v[i],b=v[i+1],u=limit((Math.abs(a[0])-ax)/(Math.abs(a[0])-Math.abs(b[0])||1),0,1);
   return [f*W,a[1]+(b[1]-a[1])*u+raise,a[2]+(b[2]-a[2])*u];
 }
 for(const side of (ct?[1]:[-1,1])){
   const blade=ct?[[.71,.70],[.18,.45],[-.12,.33]]:[[side*.08,windshieldBase-.025],[side*.41,windshieldBase-.044],[side*.68,windshieldBase-.059]];
   stroke(body,0x1c2325,blade.map(([x,z])=>onSkin(z,x,.010)),ct?.025:.014);
 }
 if(sl){
   // The AMG has exposed swept projectors on the front fenders.
   for(const side of [-1,1]){
     const lens=(x,z,raise)=>onSkin(z,side*x,raise);
     const shape=sl?[[.48,.973],[.76,.924],[.86,.800],[.74,.851],[.52,.942]]:[[.47,.964],[.78,.902],[.89,.759],[.74,.840],[.53,.927]];
     const v=shape.map(([x,z])=>lens(x,z,.027));
     for(let i=1;i<v.length-1;i++)tri(body,0x192931,v[0],v[i],v[i+1]);
     stroke(body,led,[lens(.51,.954,.035),lens(.71,.901,.041),lens(.82,.831,.042)],sl?.018:.012);
     if(sl)stroke(body,0xaacddd,[lens(.59,.921,.039),lens(.68,.895,.038)],.021);
   }
 }
 if(sl||sports){
   // A hard longitudinal change of plane runs from the windshield corner to the Rocket nose.
   for(const side of [-1,1]){
     const edge=zz.filter(z=>z>=p.glass[1]&&z<=(sports?1:.95));
     const x=z=>sl?.53:.69+.14*(1-z)/(1-p.glass[1]);
     stroke(body,shade(coat,sports?.65:.68),edge.map(z=>onSkin(z,side*x(z),.007)),sports?.013:.012);
     stroke(body,shade(coat,1.18),edge.map(z=>onSkin(z,side*(x(z)+.016),.009)),.016);
   }
 }
 for(const q of doors){
   const side=q.side,hinge=ring(q.nose,side)[3];
   for(const z of [q.tail,q.nose]){
     const outline=ring(z,side).slice(0,5).map(([x,y,z])=>[x+side*.007,y,z]);
     stroke(q.s,shade(coat,.32),outline,.012);
   }
   const sill=ring(q.tail+.085,side)[3];
   if(!ct&&!cab&&!sports)box(q.s,sl?rim:trim,sill[0]+side*.020,sill[1]-.07,sill[2],.018,.021,sl?.13:.155);
   if(!sl){
     const points=zz.filter(z=>z>=q.tail&&z<=q.nose).map(z=>ring(z,side)[4]);
     stroke(q.s,trim,points,.019);
     if(!two&&q.index<2)stroke(q.s,trim,ring(q.tail,side).slice(4,6),.070);
   }
   if(q.index<2&&!cab&&!sports){
     const x=side*(W+.087),z=hinge[2]-.09,h=hinge[1]+.11;
     beam(q.s,trim,[hinge[0],hinge[1]+.015,z],[x,h,z],.044);
     const a=[x-side*.105,h+.044,z+.044],b=[x+side*.11,h+.025,z+.031],c=[x+side*.095,h-.034,z-.07],e=[x-side*.09,h-.043,z-.065];
     quad(q.s,shade(coat,1.04),a,b,c,e);quad(q.s,0x71838c,c,e,[e[0],e[1]+.05,e[2]-.01],[c[0],c[1]+.05,c[2]-.01]);
   }
   if(cab||sports){
     // The inner card, weather seal and armrest are visible from the pavement when the wing lifts.
     const lining=cab?0xcec8bd:0x34363b;
     const inset=(v,d)=>[v[0]-side*d,v[1],v[2]];
     const card=z=>{
       const r=ring(z,side);
       return [inset(r[0],.075),inset(r[1],.088),inset(r[2],.099),inset(r[4],.062)];
     };
     const stations=[q.tail,q.tail+.13,(q.nose+q.tail)/2,q.nose-.12,q.nose];
     for(let j=1;j<stations.length;j++){
       const a=card(stations[j-1]),b=card(stations[j]);
       for(let k=0;k<3;k++)strip(q.s,k===0?trim:lining,-side,a,b,k);
       quad(q.s,trim,ring(stations[j-1],side)[0],a[0],b[0],ring(stations[j],side)[0]);
     }
     for(const z of [q.tail,q.nose]){
       const r=ring(z,side),c=card(z);
       quad(q.s,trim,r[0],r[4],c[3],c[0]);
       beam(q.s,trim,r[4],r[5],.022);
     }
     const grip=card((q.nose+q.tail)/2)[2];
     box(q.s,cab?0xb4ac9c:0x56565a,grip[0]-side*.044,grip[1],grip[2],.085,.063,.36);
     beam(body,trim,ring(q.tail+.075,side)[0],ring(q.nose-.10,side)[0],.062);
   }
   const obj=part(root,"door-"+q.index,q.s,hinge);obj.userData.side=side;obj.userData.mode=cab||sports?"butterfly":"swing";
 }
 for(const side of [1,-1]){
   for(const a of p.axles){
     const rim=shape();
     wheel(rim,side*(W-.063),R,a*L,R,.143,side,id);
     if(cab){
       const x=side*(W+.015),disc=.85*R,cz=a*L;
       for(let k=0;k<18;k++){
         const point=(j,r,offset)=>[x+side*offset,R+r*Math.sin(j*Math.PI/9),cz+r*Math.cos(j*Math.PI/9)];
         quad(rim,shade(coat,.84),point(k,disc,0),point(k+1,disc,0),point(k+1,disc*.83,.015),point(k,disc*.83,.015));
         tri(rim,shade(coat,.92),point(k,disc*.83,.015),point(k+1,disc*.83,.015),[x+side*.027,R,cz]);
       }
     }
     wheelPart(root,rim,[side*(W-.063),R,a*L]);
     if(ct){
       const f=[[1.17,-.58],[1.17,.40],[.68,1.12],[-.68,1.12],[-1.17,.40],[-1.17,-.58]];
       for(let i=1;i<f.length;i++){
         const pt=([dz,h],k)=>[side*(W+.035),R+h*R*k,a*L+dz*R*k];
         quad(body,i===3?0x40464b:0x32383d,pt(f[i-1],1),pt(f[i],1),pt(f[i],1.24),pt(f[i-1],1.24));
       }
     }
     const n=ct?5:12,band=ct?.06:ycar?.04:.019;
     for(let j=0;j<n;j++){
       const pt=(t,r)=>[side*(W+.010),R+r*Math.sin(t),a*L+r*Math.cos(t)];
       const start=j*Math.PI/n,end=(j+1)*Math.PI/n;
       quad(body,ct||ycar?trim:shade(coat,1.08),pt(start,R+.037),pt(end,R+.037),pt(end,R+.037+band),pt(start,R+.037+band));
     }
   }
   const sillX=W*(ct?.95:.914);
   beam(body,ct?trim:sports?0x252b2f:shade(coat,.73),[side*sillX,p.sill+.038,p.axles[0]*L+R],[side*sillX,p.sill+.04,p.axles[1]*L-R],ct?.12:.052);
 }
 // The endcaps bow around the fenders. Lamp lenses and intakes use this same
 // depth function, including at the corners of the rounded sports-car bumper.
 for(const end of [1,-1]){
   const [width,height,crown]=station(end),w=width*W,h=Math.max(height,crown),base=p.sill+.025;
   const sections=[-1,-.91,-.71,-.45,0,.45,.71,.91,1],span=h-base;
   function face(x,y,offset=0){
     const f=limit((y-base)/span,0,1),taper=.91+.065*Math.sin(Math.PI*f*.87);
     return [x*w*taper,y,frontZ(end,x*width)+end*(offset-(ct?.005:.045)*(1-f)**2)];
   }
   for(let i=1;i<sections.length;i++){
     const a=sections[i-1],b=sections[i];
     for(const [lo,hi,tint] of [[0,.17,.57],[.17,.61,.88],[.61,1,1.02]]){
       const y0=base+span*lo,y1=base+span*hi;
       quad(body,shade(coat,tint),face(a,y0),face(b,y0),face(b,y1),face(a,y1));
     }
     const upper=x=>[x*w*.95,crown+(height-crown)*Math.abs(x),frontZ(end,x*width)];
     quad(body,coat,face(a,h),face(b,h),upper(b),upper(a));
   }
   function applique(color,polygon){
     const edges=(poly,cut,sign)=>{
       const next=[];
       for(let i=0;i<poly.length;i++){
         const a=poly[i],b=poly[(i+1)%poly.length],da=(a[0]-cut)*sign,db=(b[0]-cut)*sign;
         if(da>=0)next.push(a);
         if(da*db<0)next.push([cut,a[1]+(b[1]-a[1])*da/(da-db)]);
       }
       return next;
     };
     const min=Math.min(...polygon.map(v=>v[0])),max=Math.max(...polygon.map(v=>v[0]));
     for(let left=min;left<max;left+=.16){
       const points=edges(edges(polygon,left,1),left+.16,-1).map(([x,y])=>face(x,y,.024));
       for(let j=1;j<points.length-1;j++)tri(body,color,points[0],points[j],points[j+1]);
     }
   }
   function ribbon(color,points,width,offset=.029){
     for(let j=1;j<points.length;j++){
       const [x,y]=points[j-1],[u,v]=points[j];
       quad(body,color,face(x,y-width,offset),face(u,v-width,offset),face(u,v,offset),face(x,y,offset));
     }
   }
   if(end===-1){
     const plateY=sports?.596:base+(sl?.22:.17);
     applique(shadow,[[-.245,plateY-.05],[.245,plateY-.05],[.245,plateY+.055],[-.245,plateY+.055]]);
     applique(0xd1d5d2,[[-.224,plateY-.037],[.224,plateY-.037],[.224,plateY+.040],[-.224,plateY+.040]]);
   }
   if(end===1){
     const inlet=sl?.44:sports?.98:ycar?.70:ct?.91:.62;
     applique(shadow,[[-inlet,base+.044],[inlet,base+.044],[inlet*.83,base+(sl?.36:.14)],[-inlet*.83,base+(sl?.36:.14)]]);
     if(sports){
       // The daytime front is one white blade over a wide dark recess. Headlamps are concealed.
       applique(0x20272a,[[-.997,h-.024],[.997,h-.024],[.946,base+.062],[.79,base+.028],[-.79,base+.028],[-.946,base+.062]]);
       ribbon(0xdfe9eb,[[-.975,h-.016],[-.60,h-.019],[0,h-.020],[.60,h-.019],[.975,h-.016]],.012,.045);
       ribbon(0x566168,[[-.96,base+.054],[-.74,base+.050],[-.48,base+.034],[.48,base+.034],[.74,base+.050],[.96,base+.054]],.025,.056);
     }
     if(sl){
       for(let j=-7;j<=7;j++){
         const x=j*.050;beam(body,rim,face(x,base+.066,.041),face(x*.87,base+.321,.041),.013);
       }
       const cy=base+.199,rad=.099,ring=[];
       for(let j=0;j<=14;j++){const a=j*Math.PI/7;ring.push(face(rad*Math.cos(a)/w,cy+rad*Math.sin(a),.056));}
       stroke(body,rim,ring,.010);
       for(let k=0;k<3;k++){const a=Math.PI/2+k*2*Math.PI/3;beam(body,rim,face(0,cy,.058),face(rad*Math.cos(a)/w,cy+rad*Math.sin(a),.058),.013);}
     }
     for(const side of [-1,1]){
       const flip=ps=>ps.map(([x,y])=>[side*x,y]);
       if(sl){
         applique(trim,flip([[.51,h-.062],[.91,h-.005],[.98,h-.039],[.85,h-.113],[.58,h-.145]]));
         ribbon(led,flip([[.54,h-.067],[.76,h-.035],[.94,h-.021]]),.018,.044);
         applique(shadow,flip([[.56,base+.048],[.94,base+.062],[.91,base+.20],[.72,base+.16]]));
       }else if(ycar){
         applique(trim,flip([[.71,h-.12],[.98,h-.112],[.98,h-.194],[.80,h-.205]]));
         ribbon(led,flip([[.78,h-.145],[.93,h-.14]]),.018);
       }
     }
     if(!sl&&!sports)ribbon(led,[[-.98,h-.030],[-.81,h-.035],[0,h-.050],[.81,h-.035],[.98,h-.030]],ct?.028:.017);
   }else{
     if(sports){
       ribbon(0x241f22,[[-.985,h-.035],[-.77,h-.045],[.77,h-.045],[.985,h-.035]],.042,.033);
       ribbon(0xef323e,[[-.985,h-.035],[-.77,h-.040],[.77,h-.040],[.985,h-.035]],.016,.047);
     }else if(ct||ycar||cab){
       ribbon(shadow,[[-.98,h-.045],[-.72,h-.075],[0,h-.08],[.72,h-.075],[.98,h-.045]],ct?.07:.085);
       ribbon(red,[[-.98,h-.041],[-.72,h-.058],[0,h-.067],[.72,h-.058],[.98,h-.041]],.025,.042);
     }else for(const side of [-1,1]){
       ribbon(0x701a25,[[side*.98,h-.052],[side*.79,h-.080],[side*.35,h-.122]],sl?.059:.042);
       ribbon(0xe84143,[[side*.96,h-.054],[side*.77,h-.076],[side*.36,h-.118]],.017,.040);
     }
     if(sl)for(const side of [-1,1])for(const x of [.60,.79])applique(trim,[[side*(x-.07),base+.02],[side*(x+.07),base+.02],[side*(x+.078),base+.105],[side*(x-.056),base+.105]]);
     if(sports){
       applique(0x23292c,[[-.96,base+.14],[-.76,base+.27],[.76,base+.27],[.96,base+.14],[.90,base],[.70,base-.014],[-.70,base-.014],[-.90,base]]);
     }
   }
 }
 const slots=seatList(id,spec,spec.height,W,L);
 if(sports){
   for(const [x,y,z] of slots){
     box(body,0xd8d9d8,x,y,z,.46,.10,.45);
     box(body,0xd8d9d8,x,y+.21,z-.17,.41,.39,.11);
     box(body,0xbec1c3,x,y+.43,z-.18,.25,.13,.10);
   }
 }else slots.forEach(([x,y,z])=>cushion(body,x,y,z,W*.45));
 box(body,shadow,0,p.sill+.024,(p.doors[2]+p.doors[0])*L/2,W*1.78,.055,(p.doors[2]-p.doors[0])*L);
 if(!cab){
   const [cx,cy,cz]=slots[0],dash=ring(p.doors[2],1)[3];
   box(body,0x25282c,0,dash[1]-.11,dash[2]-.05,W*1.69,.13,.22);
   const pts=[];
   if(sports)for(const [x,y] of [[-.14,.07],[-.14,-.05],[-.085,-.10],[.085,-.10],[.14,-.05],[.14,.07]])pts.push([cx+x,cy+.34+y,cz+.35]);
   else for(let j=0;j<=12;j++){const a=j*Math.PI/6;pts.push([cx+.145*Math.cos(a),cy+.34+.136*Math.sin(a),cz+.35]);}
   stroke(body,trim,pts,.027);
 }
 if(ycar){
   const z=-.92,pts=[-.78,-.52,0,.52,.78].map(f=>onSkin(z,f,.015));
   stroke(body,sports?shade(coat,.82):trim,pts,.049);
 }
 if(ct)for(let i=0;i<9;i++){
   const z=-.94+i*.059,l=ring(z,-1)[6],r=ring(z,1)[6];l[1]+=.012;r[1]+=.012;beam(body,0x20252b,l,r,.013);
 }
 if(sl){
   const cover=(z,x)=>{const edge=ring(z,x<0?-1:1)[4];return [x*W*.91,edge[1]-.014+.021*(1-x*x),z*L];};
   for(let i=0;i<5;i++){
     const a=-.65+i*.073,b=a+.073;
     for(const j of [-1,-.5,0,.5])quad(body,coat,cover(a,j),cover(b,j),cover(b,j+.5),cover(a,j+.5));
   }
   for(const d of [-1,1])stroke(body,rim,[[d*.31,.92,-.64],[d*.31,1.035,-.64],[d*.48,1.045,-.64],[d*.53,.91,-.64]],.042);
   part(root,"soft-top",top,[0,.87,-.64*L]);
   const w=part(root,"windscreen",screen);
   w.material=new THREE.MeshPhysicalMaterial({color:0x96bcc7,metalness:.1,roughness:.12,transparent:true,opacity:.30,side:THREE.DoubleSide,depthWrite:false});
   for(const side of [-1,1]){
     const pts=zz.filter(z=>z>=-.015&&z<=p.glass[1]).map(z=>ring(z,side)[5]);
     stroke(body,rim,pts,.035);
   }
   beam(body,rim,ring(-.015,-1)[5],ring(-.015,1)[5],.035);
 }
 if(sports){
   // Six perimeter outlets unfold between the axles. Four rear ports fire independently for acceleration.
   const material=new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.60,depthWrite:false});
   function nozzle(rear=false){
     const shell=shape(),jet=shape(),sides=8;
     const vertex=(radius,y,k)=>[radius*Math.cos(k*2*Math.PI/sides),y,radius*Math.sin(k*2*Math.PI/sides)];
     const sections=[[.062,0],[.067,-.070],[.087,-.104],[.112,-.233],[.125,-.245],[.122,-.275],[.094,-.274],[.053,-.125]];
     for(let k=0;k<sides;k++){
       for(let band=1;band<sections.length;band++){
         const [a,ay]=sections[band-1],[b,by]=sections[band];
         const metal=[0,0x545c60,0x939c9e,0x54585a,rear?0xb69b72:0xb7babe,rear?0x896e4b:0x737a7d,rear?0xb69b72:0xa0a9aa,0x262e35][band];
         quad(shell,metal,vertex(a,ay,k),vertex(b,by,k),vertex(b,by,k+1),vertex(a,ay,k+1));
       }
       tri(shell,0x1b2226,vertex(.053,-.125,k),[0,-.13,0],vertex(.053,-.125,k+1));
       // Cold, expanding air leaves a pale plume with a denser core at the mouth.
       tri(jet,k%2?0xc3d5db:0xdae7e9,vertex(.089,0,k),vertex(.089,0,k+1),vertex(.14,-.46,k));
       tri(jet,0xe4eef1,vertex(.14,-.46,k),vertex(.14,-.46,k+1),vertex(.089,0,k+1));
       tri(jet,0xbac9cc,vertex(.14,-.46,k),vertex(.14,-.46,k+1),[0,-.83,0]);
       tri(jet,0xf4f7f5,vertex(.095,-.01,k),vertex(.095,-.01,k+1),[0,-.24,0]);
     }
     const spare=new THREE.Group(),bell=part(spare,"bell",shell),flame=part(spare,"jet",jet);
     flame.material=material;flame.castShadow=false;flame.receiveShadow=false;
     flame.position.y=-.274;flame.removeFromParent();bell.add(flame);return bell;
   }
   const bell=nozzle(),lift=new THREE.Group();lift.name="thrusters";root.add(lift);lift.visible=false;
   for(const side of [-1,1])for(const z of [-.43,-.01,.41]){
     const x=W*.79*side,at=z*L;
     box(body,shadow,x,.143,at,.32,.046,.31);
     beam(body,0x747b7e,[x-.11,.162,at],[x+.11,.162,at],.044);
     const pod=bell.clone();pod.position.set(x,.235,at);pod.userData.side=side;
     pod.rotation.z=-side*1.47;lift.add(pod);
   }
   const rearBell=nozzle(true),boosters=new THREE.Group();boosters.name="boost-nozzles";root.add(boosters);
   for(const side of [-1,1])for(const offset of [.135,.405]){
     const port=rearBell.clone();port.scale.setScalar(.77);port.rotation.x=Math.PI/2;
     port.position.set(W*offset*side,.425,-L+.12);boosters.add(port);
     port.getObjectByName("jet").visible=false;
   }
 }
 if(sports)FleetRoadster.addLiftFans(root,tools,{onSkin,W,L});
 part(root,"body",body);
 return slots;
}
window.FleetDetails={handles:id=>Object.hasOwn(models,id),build};
})();
