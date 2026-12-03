// Authored in metres, ground at y=0, nose towards +Z. One vertex-colour mesh per moving assembly.
// Station values below describe the silhouette from tail to nose in half-lengths.
(function(){
"use strict";
const T=window.THREE, specs=window.FleetSpecs;
const trim=0x20252b, glass=0x405e70, windowEdge=0x212e39, chrome=0xb7c4c9, lamp=0xe8faff, red=0xdd323c;
const profiles={
  // finish, belt height, rear window base, rear roof edge, crown, front roof edge, windshield base,
  // front/rear axle position, tyre radius, width at roof and bonnet tip height.
  avante:[0x445eac,.67,-.76,-.43,-.09,.21,.62,.62,-.59,.343,.755,.52],
  tucson:[0xb9afa1,.69,-.91,-.71,-.25,.29,.65,.64,-.62,.377,.80,.62],
  grandeur:[0x583638,.63,-.80,-.47,-.09,.18,.56,.63,-.58,.355,.79,.56],
  ray:[0x97b5aa,.57,-.96,-.88,-.20,.42,.74,.67,-.62,.276,.90,.49],
  sorento:[0x637078,.67,-.96,-.78,-.19,.22,.55,.63,-.61,.39,.83,.62],
  sonata:[0xb0bbc4,.655,-.83,-.43,-.14,.17,.59,.60,-.57,.35,.77,.50],
  bongo:[0xe1e4e2,.60,.22,.25,.47,.70,.93,.63,-.58,.325,.85,.51]
};
const white=0xe5e9ec;
const clamp=v=>Math.max(0,Math.min(1,v));
const colorCache=new Map();
function rgb(n){if(!colorCache.has(n))colorCache.set(n,new T.Color(n));return colorCache.get(n);}
const laminatedGlass=new T.MeshPhongMaterial({vertexColors:true,specular:0x7896a7,shininess:76,transparent:true,opacity:.73,depthWrite:false,side:T.DoubleSide});
const surface=new T.MeshStandardMaterial({vertexColors:true,metalness:.17,roughness:.43,side:T.DoubleSide});
const cache=new Map(),localRigs=new WeakMap();
function shape(){return {p:[],c:[]};}
function tri(s,col,a,b,c){
  s.p.push(...a,...b,...c);const v=rgb(col);
  for(let i=0;i<3;i++)s.c.push(v.r,v.g,v.b);
}
function quad(s,col,a,b,c,d){tri(s,col,a,b,c);tri(s,col,a,c,d);}
function box(s,col,x,y,z,w,h,d){
  const p=[];for(const i of [-1,1])for(const j of [-1,1])for(const k of [-1,1])p.push([x+i*w/2,y+j*h/2,z+k*d/2]);
  for(const [a,b,c,d] of [[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]])quad(s,col,p[a],p[b],p[c],p[d]);
}
// Connect cross sections. Each ring is horizontal (x,y) at one longitudinal station.
function loft(s,col,rings,cap=true){
  for(let i=1;i<rings.length;i++){
    const a=rings[i-1],b=rings[i];
    for(let k=0;k<a.length;k++){const j=(k+1)%a.length;quad(s,col,a[k],b[k],b[j],a[j]);}
  }
  if(cap)for(const [i,reverse] of [[0,true],[rings.length-1,false]]){
    const r=rings[i];for(let k=1;k<r.length-1;k++)tri(s,col,r[0],r[reverse?k+1:k],r[reverse?k:k+1]);
  }
}
function beam(s,col,a,b,w){
  const u=new T.Vector3(...a),v=new T.Vector3(...b),axis=v.clone().sub(u).normalize();
  const n=new T.Vector3().crossVectors(axis,Math.abs(axis.y)>.92?new T.Vector3(1,0,0):new T.Vector3(0,1,0)).normalize().multiplyScalar(w/2);
  const m=new T.Vector3().crossVectors(axis,n);
  const ring=p=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>p.clone().addScaledVector(n,i).addScaledVector(m,j).toArray());
  loft(s,col,[ring(u),ring(v)]);
}
function geometry(s){
  const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(s.p,3));g.setAttribute("color",new T.Float32BufferAttribute(s.c,3));g.computeVertexNormals();g.computeBoundingSphere();return g;
}
function part(g,name,s,pivot=[0,0,0]){
  if(!s.p.length)return null;
  const geom=geometry(s);geom.translate(-pivot[0],-pivot[1],-pivot[2]);
  const mesh=new T.Mesh(geom,surface);mesh.position.fromArray(pivot);mesh.name=name;mesh.castShadow=true;mesh.receiveShadow=true;g.add(mesh);return mesh;
}
function wheelPart(root,rim,pivot){
  const [x,,z]=pivot;
  const mesh=part(root,"wheel-"+(z>0?"front":"rear")+"-"+Math.sign(x),rim,pivot);
  mesh.rotation.order="YXZ";
  mesh.userData.frontWheel=z>0;
  return mesh;
}
// A recessed rim and separate tread shoulder preserve the tyre profile without individual lug meshes.
function wheel(s,x,y,z,r,thick,side,style){
  const n=style==="roadster"?20:style==="cybertruck"?10:style==="grandeur"?18:16,rx=x+side*(thick/2+.002), ring=(xx,rr,i)=>[xx,y+rr*Math.sin(i*Math.PI*2/n),z+rr*Math.cos(i*Math.PI*2/n)];
  for(let i=0;i<n;i++){
    const j=i+1,inner=x-side*thick/2,mid=rx-side*.025;
    quad(s,0x202328,ring(inner,r*.96,i),ring(inner,r*.96,j),ring(mid,r,j),ring(mid,r,i));
    quad(s,0x303238,ring(mid,r,i),ring(mid,r,j),ring(rx,r*.91,j),ring(rx,r*.91,i));
    quad(s,0x25282d,ring(rx,r*.91,i),ring(rx,r*.91,j),ring(rx,r*.66,j),ring(rx,r*.66,i));
    quad(s,0xb6bec3,ring(rx+side*.002,r*.675,i),ring(rx+side*.002,r*.675,j),ring(rx+side*.002,r*.63,j),ring(rx+side*.002,r*.63,i));
    const disk=style==="cybercab"?0xb99a65:style==="cybertruck"?0x30363b:style==="modely"?0x343b41:0x40484e;
    tri(s,disk,[rx,y,z],ring(rx,r*.63,i),ring(rx,r*.63,j));
    if(style==="ioniq5police")continue; // The cut aero spokes are part of its dedicated wheel face.
    if(style==="roadster"){
      if(i%4===0){
        const face=rx+side*.013;
        quad(s,0xb3b7bc,ring(face,r*.16,i),ring(face,r*.80,i+.1),ring(face,r*.75,i+.98),ring(face,r*.23,i+.74));
        quad(s,0x505962,ring(face,r*.23,i+.74),ring(face,r*.75,i+.98),ring(face,r*.57,i+1.29),ring(face,r*.19,i+1.05));
      }
      continue;
    }
    if(style==="grandeur"||style==="sonata"||style==="ray"){
      const split=style==="ray"?2:1;
      if(i%split===0){
        quad(s,0xa6b1ba,ring(rx+side*.005,r*.21,i),ring(rx+side*.005,r*.61,i+.43),ring(rx+side*.005,r*.58,i+1.01),ring(rx+side*.005,r*.22,i+.41));
      }
      continue;
    }
    if(style!=="cybercab"&&i%2===0){
      quad(s,style==="roadster"?0x777e83:style==="cybertruck"?0x454b51:0x9da6ac,ring(rx+side*.003,r*.18,i),ring(rx+side*.003,r*.61,i-.15),ring(rx+side*.003,r*.62,i+(style==="modely"?1.65:.82)),ring(rx+side*.003,r*.17,i+.47));
    }
  }
}
function cushion(s,x,y,z,w=.40){
  box(s,0x35373a,x,y,z,w,.105,.40);box(s,0x424347,x,y+.21,z-.16,w,.37,.10);
  box(s,0x383a3e,x,y+.45,z-.16,w*.62,.14,.095);
}
function human(s,x,y,z,i,bike){
  const shirt=[0x506c82,0xa36b5a,0x7c8070,0x5c6477][i%4];
  box(s,shirt,x,y+.23,z,.34,.4,.22);
  box(s,0xd0a282,x,y+.52,z+.014,.21,.23,.19);
  box(s,bike?0x394551:0x423a36,x,y+.64,z,.23,bike?.14:.074,.21);
  for(const d of [-1,1]){
    beam(s,shirt,[x+d*.16,y+.34,z],[x+d*.21,y+.20,z+.14],.10);
    beam(s,0xcc9c7b,[x+d*.21,y+.20,z+.14],[x+d*.19,y+.24,z+.28],.074);
    beam(s,0x394455,[x+d*.12,y+.04,z],[x+d*.13,y+.02,z+.26],.13);
    beam(s,0x394455,[x+d*.13,y+.02,z+.26],[x+d*.14,y-.26,z+.27],.11);
  }
}
function seatOrder(id,n,i){
  if(id==="pcx")return [0,i?-.32:.13];
  if(i===0||i===1)return [i?-1:1,0];
  if(id==="bongo")return [0,0];
  if(n===6)return [i%2?-1:1,Math.floor(i/2)];
  return [i===4?0:i===2?1:-1,1];
}
function seatList(id,spec,H,W,L){
  const n=spec.seats;
  return Array.from({length:n},(_,i)=>{
    const [side,row]=seatOrder(id,n,i);
    if(id==="roadster")return [side*W*.46,.29,-.005*L];
    if(id==="pcx")return [0,i?.83:.77,row];
    const front=id==="bongo"?.52:id==="sl63"?-.09:.135;
    const floor=id==="bongo"?.67:id==="sl63"?.29:H*.32;
    return [side*W*(id==="bongo"?.60:.48),floor,L*(front-(n===6?.35:.42)*row)];
  });
}
function shell(id,g,finish,spec){
  const [base,belt,tail,back,crown,front,hood,frontAxle,rearAxle,R,roofWidth,tip]=profiles[id];
  const L=spec.length/2,W=spec.width/2,H=id==="bongo"?2.0:spec.height,B=H*belt;
  const col=finish??base,s=shape(),windscreen=shape(),slots=seatList(id,spec,H,W,L);
  g.userData.wheelContact={front:frontAxle*L,rear:rearAxle*L,track:2*(W-.091)};
  const rear=id==="bongo"?-L:tail*L;
  g.userData.panels={bottom:R*.64,belt:B,half:W*.96,roofW:W*roofWidth,rear,front:hood*L,
    rearTop:id==="bongo"?rear:back*L,frontTop:front*L,roofY:spec.height};
  const style={truck:id==="bongo",boxy:["ray","sorento","tucson"].includes(id)};
  const rocker=Math.max(.18,R*.64),frontDoor=hood-.025,rearDoor=id==="bongo"?tail+.025:Math.max(tail+.12,-.62);
  const split=id==="ray"?-.12:id==="sorento"?-.04:-.035;
  const twoDoor=style.truck;
  // y/width at the waist and roof are sampled by fixed body and moving door panels.
  const rearCrown=H*.964,frontCrown=H*.977;
  const stations=[[tail,B,.947],[back,rearCrown,roofWidth],[crown,H,roofWidth+.014],[front,frontCrown,roofWidth],[hood,B,.947]];
  function cap(z){
    let i=1;while(i<stations.length-1&&stations[i][0]<z)i++;
    const a=stations[i-1],b=stations[i],f=clamp((z-a[0])/(b[0]-a[0]));
    let y=a[1]+(b[1]-a[1])*f;
    const topSection=i>1&&i<4;
    const arch=topSection?.012:style.boxy?.012:.045;
    y+=H*arch*Math.sin(f*Math.PI);
    return [y,width(z)*(a[2]+(b[2]-a[2])*f)];
  }
  const canopyCuts=[tail,back,crown,front,hood];
  for(let i=1;i<stations.length;i++)canopyCuts.push((stations[i-1][0]+stations[i][0])/2);
  canopyCuts.sort((a,b)=>a-b);
  for(let j=1;j<canopyCuts.length;j++){
    const a=canopyCuts[j-1],b=canopyCuts[j],i=stations.findIndex(p=>p[0]>=b),wind=i===1||i===4;
    const target=i===4?windscreen:s;
    const paint=wind?glass:id==="ray"?0xc2c9bf:col;
    // Production windscreens wrap forward through the centre. The upper edge turns
    // into the roof header while the lower edge meets a curved, black cowl.
    const fractions=[-1,-.82,-.48,0,.48,.82,1];
    const row=z=>{
      const [h,w]=cap(z),sag=style.boxy?.052:.073;
      const f=i===4?(z-front)/(hood-front):i===1?(back-z)/(back-tail):0;
      const bow=wind?(i===4?1:-1)*(.024+.115*f):0;
      return fractions.map(x=>[x*w,h-sag*x*x,z*L+bow*(1-x*x)]);
    };
    const r=row(a),t=row(b);
    for(let k=0;k<r.length-1;k++){
      quad(target,paint,r[k],r[k+1],t[k+1],t[k]);
      if(wind){
        const colors=target.c;
        for(let vertex=0;vertex<6;vertex++){
          const z=[a,a,b,a,b,b][vertex],f=(z-stations[i-1][0])/(stations[i][0]-stations[i-1][0]);
          const x=fractions[k+[0,1,1,0,1,0][vertex]];
          const brightness=1.10-(i===4?.31:.20)*f-.25*x*x+.11*x;
          for(let c=0;c<3;c++)colors[colors.length-18+vertex*3+c]*=brightness;
        }
      }
    }
    if(i===4&&b===hood){
      for(let k=0;k<t.length-1;k++){
        const lower=p=>[p[0],p[1]-.036,p[2]+.019];
        quad(s,windowEdge,t[k],t[k+1],lower(t[k+1]),lower(t[k]));
      }
    }
    for(const side of [-1,1]){
      const p=r[side<0?0:r.length-1],q=t[side<0?0:t.length-1];
      beam(i===4?s:target,wind?col:windowEdge,p,q,wind?.05:.032);
    }
  }
  function longitudinal(z,x=1){
    const f=Math.max(0,(Math.abs(z)-.83)/.17);
    return z*L-Math.sign(z)*(.095+(style.boxy?0:.065))*f*Math.abs(x)**3;
  }
  function width(z){
    const t=Math.max(0,(Math.abs(z)-.78)/.22);
    return W*(1-t*(style.boxy?.065:style.truck?.045:.107));
  }
  function top(z){if(z>hood)return B+(H*tip-B)*((z-hood)/(1-hood))**1.35;
    if(z<tail)return B+(B*(.89)-B)*((tail-z)/(tail+1));return B;}
  function low(z){
    for(const axle of [rearAxle,frontAxle]){
      const dx=Math.abs(z-axle)*L,rad=R+.048;if(dx<rad)return Math.max(rocker,R+Math.sqrt(rad*rad-dx*dx));
    }return rocker;
  }
  const cuts=[-1,tail,rearDoor,split,frontDoor,hood,1,-.90,-.78,.78,.90,...canopyCuts];
  for(const axle of [frontAxle,rearAxle])for(let i=0;i<=8;i++)
    cuts.push(axle+Math.cos(Math.PI*i/8)*(R+.05)/L);
  const zz=[...new Set(cuts.filter(z=>z>=-1&&z<=1))].sort((a,b)=>a-b);
  const doorData=[];
  for(const side of [1,-1]){
    const doors=(twoDoor?[[rearDoor,frontDoor]]:[[split,frontDoor],[rearDoor,split]]).map(([a,b],k)=>{
      const idx=k*2+(side<0?1:0),d={a,b,idx,side,panel:shape(),pivot:[side*width(b)*.98,B-.12,b*L]};
      doorData.push(d);return d;
    });
    for(let j=1;j<zz.length;j++){
      const a=zz[j-1],b=zz[j],mid=(a+b)/2,d=doors.find(d=>mid>d.a&&mid<d.b);
      const panel=d?d.panel:s;
      const coords=z=>{
        const w=width(z),h=top(z),bottom=Math.min(h-.07,low(z)),x=side*w;
        const p=longitudinal(z),sculpt=id==="avante"||id==="tucson";
        const crease=sculpt?Math.cos((z+.17)*6)*.18:0;
        const flare=.026*Math.max(...[rearAxle,frontAxle].map(a=>Math.exp(-((z-a)**2)/.030)));
        return [[x*(.913+flare),bottom,p],[x*.944+side*flare,bottom+(h-bottom)*(.40+crease),p],[x*(.965+flare),bottom+(h-bottom)*.66,p],[x*(.99+flare),h-.11,p],[x*.947,h,p]];
      };
      const v=coords(a),u=coords(b);
      if(style.truck&&mid<tail)continue;
      for(let k=0;k<v.length-1;k++){
        quad(panel,col,v[k],v[k+1],u[k+1],u[k]);
        const light=[.68,.83,1.02,1.12][k];
        for(let c=panel.c.length-18;c<panel.c.length;c++)panel.c[c]*=light;
      }
      if(mid>tail&&mid<hood){
        const glassSide=(z,f)=>{const [h,w]=cap(z),sag=style.boxy?.047:.07;return [side*(W*.947*(1-f)+w*f),B*(1-f)+(Math.max(B+.013,h-sag))*f,z*L];};
        const pillar=mid<back-.10&&style.boxy||id==="ray"&&mid<-.71||id==="bongo"&&mid<.265;
        quad(panel,pillar?col:glass,glassSide(a,.03),glassSide(a,.96),glassSide(b,.96),glassSide(b,.03));
        for(let k=0;k<6;k++){
          const f=[.56,1,1,.56,1,.56][k];
          for(let c=0;c<3;c++)panel.c[panel.c.length-18+k*3+c]*=f;
        }
        const pa=glassSide(a,.95),pb=glassSide(b,.95),qa=glassSide(a,.82),qb=glassSide(b,.82);
        for(const v of [pa,pb,qa,qb])v[0]+=side*.002;
        if(!pillar)quad(panel,0x49616e,pa,pb,qb,qa);
        const loA=glassSide(a,.02),loB=glassSide(b,.02),bot=p=>[p[0]+side*.007,p[1]-.024,p[2]];
        quad(panel,id==="tucson"?chrome:windowEdge,loA,loB,bot(loB),bot(loA));
        if(mid<back+.115&&mid>back-.04&&["grandeur","sorento","tucson"].includes(id))
          quad(panel,id==="tucson"?chrome:col,glassSide(a,.015),glassSide(a,.968),glassSide(b,.968),glassSide(b,.015));
      }
      if(!d||mid<tail||mid>hood)continue;
      if(!twoDoor&&Math.abs(a-split)<.0001){
        const [h,w]=cap(a);beam(panel,windowEdge,[side*W*.95,B,a*L],[side*w,h-.026,a*L],.079);
      }
    }
    for(const d of doors){
      const z=d.a+.17*(d.b-d.a),w=width(z);
      box(d.panel,chrome,side*(w+.012),B-.140,z*L,.036,.031,.16);
      // Narrow shut lines remain with the door when it opens.
      for(const edge of [d.a,d.b]){
        const w=width(edge),hi=top(edge),lo=Math.min(hi-.07,low(edge)),p=edge*L;
        const pts=[[side*w*.951,hi,p],[side*(w*1.022),hi-.11,p],[side*(w*1.003),lo+(hi-lo)*.66,p],[side*(w*.973),lo+(hi-lo)*.40,p],[side*w*.949,lo,p]];
        for(let k=1;k<pts.length;k++){
          const a=pts[k-1],b=pts[k],off=v=>[v[0],v[1],v[2]+.012];
          quad(d.panel,0x42484c,a,b,off(b),off(a));
        }
      }
    }
    if(id==="ray"&&side<0)beam(s,trim,[side*W, B-.084,rearDoor*L],[side*W,B-.084,tail*L+.04],.025);
    if(!["bongo","ray"].includes(id)){
      const z=id==="grandeur"?-.52:id==="tucson"?-.61:back+.04,q=cap(z),to=[side*q[1],q[0]-.058,z*L],from=[side*width(z-.07)*.948,B+.018,(z-.07)*L];
      beam(s,id==="tucson"?chrome:windowEdge,from,to,id==="grandeur"?.065:.052);
    }
    if(id!=="bongo"){
      for(const d of doors){
        // A different stamped character line on each door, following the actual panel when opened.
        const pts=[];
        for(let i=0;i<5;i++){
          const z=d.a+(d.b-d.a)*i/4,y=top(z),v=low(z),x=side*width(z);
          const frac=id==="avante"?.56+.23*(1-Math.abs(z+.08)*1.7):id==="sorento"||id==="tucson"?.52:.72;
          pts.push([x*.991,v+(y-v)*frac,z*L]);
        }
        for(let i=1;i<pts.length;i++){
          const a=pts[i-1],b=pts[i],low=p=>[p[0]-side*.019,p[1]-.038,p[2]];
          quad(d.panel,col,a,b,low(b),low(a));
          for(let k=d.panel.c.length-18;k<d.panel.c.length;k++)d.panel.c[k]*=.79;
        }
      }
    }
    const mirror=doors[0].panel;
    beam(mirror,trim,[side*W*.96,B+.015,frontDoor*L-.035],[side*(W+.045),B+.07,frontDoor*L-.044],.043);
    const mx=side*(W+.089),mz=frontDoor*L-.065;
    loft(mirror,col,[-.094,.009,.088].map((off,i)=>{const w=i===1?.098:.073,h=i===1?.056:.033;return [[mx-w,B+.089-h,mz+off],[mx-w,B+.089+h,mz+off],[mx+w,B+.089+h,mz+off],[mx+w,B+.089-h,mz+off]];}));
    const archColor=style.boxy?trim:col;
    for(const axle of [rearAxle,frontAxle]){
      for(let i=0;i<8;i++){
        const point=t=>[side*(W+.008),R+(R+.062)*Math.sin(t),axle*L+(R+.062)*Math.cos(t)];
        beam(s,archColor,point(i*Math.PI/8),point((i+1)*Math.PI/8),style.boxy?.066:.040);
      }
      const rim=shape(),pivot=[side*(W-.091),R,axle*L];
      wheel(rim,...pivot,R,.20,side,id);wheelPart(g,rim,pivot);
    }
    if(style.truck)box(s,trim,side*W*.95,rocker+.05,.46*L,.086,.07,.66);
    else box(s,trim,side*W*.94,rocker,0,.065,.066,Math.max(.4,(frontAxle-rearAxle)*L-2*R));
  }
  for(const d of doorData){
    const mesh=part(g,"door-"+d.idx,d.panel,d.pivot);
    mesh.userData.side=d.side;
    mesh.userData.mode=id==="ray"&&d.idx===3?"slide":"swing";
  }
  // Closed bonnet and boot sections stop at the cabin; an open door reveals the cabin floor.
  for(let i=1;i<zz.length;i++){
    const a=zz[i-1],b=zz[i],mid=(a+b)/2;
    if(mid>tail&&mid<hood||style.truck&&mid<tail)continue;
    const cross=z=>{const w=width(z),h=top(z);
      const camber=Math.min(1,(1-Math.abs(z))/.16),fall=.027;
      return [[-w*.947,h,longitudinal(z)],[-w*.69,h+.035*camber,longitudinal(z,.69)],[0,h+(.039+fall)*camber,longitudinal(z,0)],[w*.69,h+.035*camber,longitudinal(z,.69)],[w*.947,h,longitudinal(z)]];};
    const r=cross(a),t=cross(b);for(let k=0;k<r.length-1;k++)quad(s,col,r[k],r[k+1],t[k+1],t[k]);
  }
  for(const end of [-1,1]){
    if(style.truck&&end<0)continue;
    const w=width(end),h=top(end),sections=[-1,-.69,0,.69,1];
    const row=(x,y,scale,dz)=>[x*w*scale,y,longitudinal(end,x)+end*dz];
    for(let i=1;i<sections.length;i++){
      const a=sections[i-1],b=sections[i],rows=[[rocker,.913,0],[rocker+(h-rocker)*.4,.944,0],[rocker+(h-rocker)*.66,.965,.001],[h-.11,.990,.002],[h,.947,0]];
      for(let k=1;k<rows.length;k++)quad(s,k===1?trim:col,row(a,...rows[k-1]),row(b,...rows[k-1]),row(b,...rows[k]),row(a,...rows[k]));
    }
  }
  box(s,trim,0,rocker+.035,(frontDoor+rearDoor)*L/2,W*1.80,.07,(frontDoor-rearDoor+.12)*L);
  box(s,trim,0,B-.165,(hood-.105)*L,W*1.61,.125,.27);
  const panel=part(g,"windscreen",windscreen);panel.material=laminatedGlass;
  for(const side of [-1,1]){
    const [y,w]=cap(hood);
    beam(s,trim,[side*w*.86,y+.011,(hood-.013)*L],[side*w*.21,y+.026,(hood-.045)*L],.020);
  }
  slots.forEach(([x,y,z])=>cushion(s,x,y,z,spec.id==="bongo"?.34:W*.43));
  const [x,y,z]=slots[0];const radius=.148;
  for(let i=0;i<9;i++){
    const p=a=>[x+radius*Math.cos(a),y+.36+radius*Math.sin(a),z+.35+Math.sin(a)*.032];
    beam(s,trim,p(i*2*Math.PI/9),p((i+1)*2*Math.PI/9),.026);
  }
  if(style.boxy&&id!=="ray")for(const side of [-1,1]){
    const x=side*W*.69,ends=[back+.063,crown,front-.075];
    for(let i=1;i<ends.length;i++){
      const a=ends[i-1],b=ends[i],roof=z=>cap(z)[0]-.026;
      const atop=[x,roof(a)+.031,a*L],btop=[x,roof(b)+.031,b*L];
      const foot=(p,dir)=>[p[0],p[1]-.037,p[2]+dir*.055];
      beam(s,chrome,atop,btop,.034);
      if(i===1)beam(s,trim,foot(atop,-1),atop,.040);
      if(i===ends.length-1)beam(s,trim,foot(btop,1),btop,.040);
    }
  }
  if(style.boxy){
    // A pressed lip follows the top of the tailgate, with curved corners flush against the roof.
    const colors=id==="ray"?col:rgb(col).clone().multiplyScalar(.78).getHex();
    const xEnd=cap(back)[1]*.99,sag=.044,z=back*L;
    for(let i=0;i<6;i++){
      const a=-1+i/3,b=a+1/3;
      const p=(x,t)=>[x*xEnd,cap(back)[0]-.003-sag*x*x-.023*t,z+.029-(1-.37*x*x)*.094*t];
      quad(s,colors,p(a,0),p(b,0),p(b,1),p(a,1));
    }
  }
  koreanFascia(id,s,W,L,top(1),top(-1),col);
  for(const side of [-1,1]){
    // Lamp lenses turn the corner onto the fender. The side surface bows out over the tyre.
    const tailZ=-.90;
    const tailFace=(z,y)=>[side*width(z)*.992,top(z)+y,longitudinal(z)];
    quad(s,0x932635,tailFace(-.99,-.08),tailFace(-.99,-.16),tailFace(tailZ,-.118),tailFace(tailZ+.015,-.056));
    if(!style.truck){
      const va=[side*W*.57,top(.94)+.048,.94*L],vb=[side*W*.69,top(hood)+.046,hood*L];
      beam(s,col,va,vb,.021);
    }
  }
  if(id==="bongo"){
    cargo(s,W,L,H);
    box(s,0x31383e,0,.51,-L*.32,W*1.2,.19,L*1.28);
    for(const side of [-1,1]){
      box(s,trim,side*W*.86,.60,-L*.60,.22,.10,.83);
      box(s,0x7d8284,side*W*.77,.46,-.38,.22,.29,.54);
    }
  }
  if(id==="sonata"){box(s,0xf6df92,0,H+.072,-.04,.42,.135,.18);box(s,trim,0,H+.02,-.04,.46,.04,.21);}
  part(g,"body",s);return slots;
}
const koreanCars=new Set(["avante","tucson","grandeur","sorento","ray","sonata","bongo"]);
// Each fascia is drawn in its own orthographic front elevation, then formed around the
// convex bumper. Thin lenses, radiator openings, intake vanes and the plated rims all
// have separate depths. This preserves the identity at oblique angles with a single material.
function koreanFascia(id,s,W,L,h,t,paint){
  const dark=0x161a1f, graphite=0x373d43, smoke=0x53616d, sil=0x9fadb6, ice=0xe5f4fd;
  const square=["ray","tucson","sorento"].includes(id);
  let back=false,depth=.043;
  const point=(x,y)=>{
    const sign=back?-1:1,top=back?t:h;
    const bow=(square?.095:.16)*Math.min(1,Math.abs(x)/(.947*(square?.935:id==="bongo"?.955:.893)))**3;
    return [x*W,y*top,sign*(L-bow+depth)];
  };
  function polygon(c,points){
    const v=points.map(([x,y])=>point(x,y));for(let i=1;i<v.length-1;i++)tri(s,c,v[0],v[i],v[i+1]);
  }
  // Ruled strips follow the bumper curve even when almost two metres wide.
  function band(c,x0,x1,bot,top,z=0){
    const previous=depth;depth+=z;
    const steps=Math.max(1,Math.ceil(Math.abs(x1-x0)/.115));
    for(let i=0;i<steps;i++){
      const a=x0+(x1-x0)*i/steps,b=x0+(x1-x0)*(i+1)/steps;
      const val=(v,x)=>typeof v==="function"?v(x):v;
      polygon(c,[[a,val(bot,a)],[b,val(bot,b)],[b,val(top,b)],[a,val(top,a)]]);
    }
    depth=previous;
  }
  function trace(c,points,thick,z=0){
    depth+=z;
    for(let i=1;i<points.length;i++){
      const [ax,ay]=points[i-1],[bx,by]=points[i],n=Math.max(1,Math.ceil(Math.abs(ax-bx)/.14));
      const dx=(bx-ax)*W,dy=(by-ay)*(back?t:h),len=Math.hypot(dx,dy)||1;
      const nx=-dy/len*thick*.5/W,ny=dx/len*thick*.5/(back?t:h);
      for(let j=0;j<n;j++){
        const x=ax+(bx-ax)*j/n,y=ay+(by-ay)*j/n,xx=ax+(bx-ax)*(j+1)/n,yy=ay+(by-ay)*(j+1)/n;
        quad(s,c,point(x-nx,y-ny),point(xx-nx,yy-ny),point(xx+nx,yy+ny),point(x+nx,y+ny));
      }
    }
    depth-=z;
  }
  function mirrored(fn){for(const side of [-1,1])fn(side);}
  function flank(k,c,points,z=0){depth+=z;polygon(c,points.map(([x,y])=>[k*x,y]));depth-=z;}
  function lamps(k,points,width=.026){
    trace(0x7b95a6,points.map(([x,y])=>[k*x,y]),width*1.6,.063);
    trace(ice,points.map(([x,y])=>[k*x,y]),width,.069);
  }
  function plate(y,taxi=false){
    const v=point(0,y),z=v[2]+(back?-.04:.04);
    box(s,trim,0,v[1],z,.385,.095,.018);
    box(s,taxi?0xf3ce6b:0xe0e4df,0,v[1],z+(back?-.012:.012),.36,.079,.014);
    for(let i=0;i<7;i++)box(s,0x34414a,(i-3)*.036,v[1],z+(back?-.022:.022),i===2?.026:.014,.035,.005);
  }
  function grille(w,low,high,pattern){
    const shrink=x=>(Math.max(0,Math.abs(x)/w-.80)/.20)**2;
    band(dark,-w,w,x=>low+.048*shrink(x),x=>high-.044*shrink(x),.007);
    depth+=.023;
    if(pattern==="mesh"){
      const dx=.095,dy=.056;
      for(let j=0;j<Math.floor((high-low-.06)/dy);j++){
        const y=low+.035+dy*j;
        for(let i=0;i<Math.floor(2*w/dx)-1;i++){
          const x=-w+.065+i*dx+(j%2)*dx*.46;
          if(y<low+.035+.045*shrink(x)||y>high-.035-.045*shrink(x))continue;
          polygon(j%2?0x87919a:0x6b7680,[[x,y+dy*.44],[x+dx*.45,y],[x+dx*.87,y+dy*.44],[x+dx*.44,y+dy*.22]]);
        }
      }
    }else if(pattern==="vanes"){
      for(let j=1;j<=3;j++)band(graphite,-w*.92,w*.92,low+(high-low)*j/4,low+(high-low)*j/4+.014);
    }
    depth-=.023;
  }
  if(id==="avante"){
    // Upper brow and dark corner pods read independently of the trapezoid below.
    band(0x253044,-.79,.79,.845,.881,.013);
    grille(.77,.30,.752,"vanes");
    mirrored(k=>{
      flank(k,graphite,[[.58,.75],[.79,.88],[.87,.73],[.83,.43],[.69,.44],[.57,.62]],.038);
      flank(k,0x141c29,[[.61,.728],[.79,.832],[.82,.77],[.79,.53],[.67,.54]],.042);
      lamps(k,[[.43,.866],[.705,.868],[.863,.952]],.024);
      lamps(k,[[.67,.708],[.752,.729]],.023);
      flank(k,paint,[[.56,.30],[.83,.31],[.84,.49],[.69,.49]],.042);
    });
    plate(.55);
  }else if(id==="grandeur"){
    // GN7's wide oval diamond intake, low bright lip and uninterrupted horizon lamp.
    const limit=x=>Math.max(0,(Math.abs(x)-.69)/.15)**2;
    band(sil,-.85,.85,x=>.26+.115*limit(x),x=>.751-.122*limit(x),.008);
    depth+=.018;grille(.828,.284,.73,"mesh");depth-=.018;
    band(dark,-.86,.86,x=>.852+.035*limit(x),x=>.896+.035*limit(x),.017);
    trace(ice,[[-.86,.912],[-.61,.866],[0,.858],[.61,.866],[.86,.912]],.021,.038);
    plate(.51);
  }else if(id==="sonata"){
    trace(windowEdge,[[-.91,.97],[-.71,.91],[0,.873],[.71,.91],[.91,.97]],.037,.023);
    trace(ice,[[-.91,.97],[-.71,.91],[0,.873],[.71,.91],[.91,.97]],.018,.043);
    grille(.77,.29,.79,"vanes");
    mirrored(k=>{
      flank(k,0x293038,[[.55,.78],[.78,.841],[.88,.77],[.86,.52],[.74,.48]],.042);
      for(let n=0;n<3;n++)flank(k,smoke,[[.631+n*.047,.727],[.65+n*.046,.758],[.68+n*.046,.743],[.652+n*.046,.704]],.054);
      trace(sil,[[k*.57,.78],[k*.73,.45],[k*.835,.329]],.039,.063);
      flank(k,paint,[[.62,.314],[.85,.30],[.88,.35],[.72,.438]],.055);
    });plate(.57,true);
  }else if(id==="tucson"){
    // Long body-colour plinth above the skid plate, DRLs turning vertically at the corners.
    band(0x453f38,-.85,.85,.844,.875,.015);
    band(0x605f58,-.81,.81,.740,.760,.017);
    grille(.84,.56,.698,"plain");
    grille(.69,.267,.449,"vanes");
    mirrored(k=>{
      flank(k,trim,[[.59,.695],[.77,.90],[.86,.944],[.88,.79],[.814,.48],[.726,.48]],.034);
      lamps(k,[[.12,.863],[.63,.866],[.806,.899],[.74,.672]],.025);
      flank(k,sil,[[.49,.56],[.77,.56],[.84,.337],[.69,.352],[.61,.462]],.048);
      flank(k,0x38434c,[[.72,.595],[.82,.642],[.806,.49],[.72,.484]],.058);
    });plate(.59);
  }else if(id==="sorento"){
    grille(.73,.59,.894,"mesh");
    grille(.63,.27,.47,"vanes");
    mirrored(k=>{
      flank(k,0x191f26,[[.604,.907],[.844,.931],[.856,.538],[.797,.456],[.64,.516]],.040);
      for(let j=0;j<3;j++)flank(k,smoke,[[.681,.827-j*.095],[.755,.844-j*.095],[.755,.775-j*.095],[.683,.764-j*.095]],.056);
      lamps(k,[[.43,.887],[.799,.898],[.793,.555],[.757,.494]],.030);
      flank(k,sil,[[.44,.28],[.78,.288],[.81,.416],[.70,.405],[.655,.344],[.47,.339]],.045);
    });plate(.52);
  }else if(id==="ray"){
    // Rounded blank upper panel and two separate graphite, C-shaped lamp housings.
    const v=x=>Math.max(0,(Math.abs(x)-.46)/.18);
    band(0x373e40,-.67,.67,x=>.611+.038*v(x),x=>.898-.026*v(x),.015);
    band(paint,-.644,.644,x=>.631+.044*v(x),x=>.882-.039*v(x),.028);
    for(const y of [.686,.735,.782])band(0x7e8c87,-.48,.48,y,y+.011,.043);
    mirrored(k=>{
      flank(k,dark,[[.57,.895],[.759,.97],[.853,.912],[.855,.641],[.734,.571],[.572,.572],[.615,.712]],.038);
      flank(k,smoke,[[.642,.857],[.746,.914],[.795,.859],[.779,.727],[.654,.727]],.054);
      lamps(k,[[.605,.598],[.744,.622],[.808,.706],[.815,.849],[.763,.919]],.031);
      trace(chrome,[[k*.621,.665],[k*.749,.688]],.022,.061);
    });
    grille(.71,.28,.466,"mesh");plate(.535);
  }else{
    // Bongo's narrow cab face, tall wrapped lenses and full-width grey bumper.
    band(0x747a7c,-.88,.88,.29,.456,.02);
    grille(.49,.456,.61,"vanes");
    mirrored(k=>{
      flank(k,trim,[[.55,.91],[.72,.997],[.855,.908],[.826,.64],[.728,.55],[.587,.599]],.026);
      flank(k,chrome,[[.608,.883],[.728,.941],[.794,.864],[.762,.69],[.657,.636],[.59,.689]],.043);
      flank(k,ice,[[.618,.84],[.728,.915],[.76,.85],[.712,.723],[.627,.703]],.055);
      flank(k,0xe4a548,[[.603,.674],[.751,.73],[.73,.661],[.611,.633]],.059);
      lamps(k,[[.663,.371],[.788,.383]],.041);
    });plate(.47,true);
  }
  // Badges are strokes on the stamped face. Keep them inside the panel curvature.
  function badge(y){
    const x=.071;
    if(["ray","sorento","bongo"].includes(id)){
      for(const path of [
        [[-1,-.24],[-1,.30],[-.39,-.29],[-.39,.30]],
        [[-.32,-.28],[.22,.28],[.22,-.28],[.84,.29],[.84,-.29]]
      ])trace(sil,path.map(([a,b])=>[a*x,y+b*.046]),.010,.061);
    }else{
      const oval=[];for(let i=0;i<=14;i++)oval.push([x*Math.cos(i*Math.PI/7),y+.019*Math.sin(i*Math.PI/7)]);
      trace(sil,oval,.009,.061);
      for(const dx of [-.026,.025])trace(sil,[[dx-.015,y-.011],[dx+.015,y+.012]],.009,.061);
      trace(sil,[[-.026,y],[.026,y]],.008,.061);
    }
  }
  badge(id==="ray"?.78:id==="bongo"?.80:.962);
  back=true;depth=.038;
  if(id==="bongo")return;
  if(id==="ray"){
    mirrored(k=>{
      flank(k,0x292b31,[[.59,.99],[.81,.98],[.90,.90],[.89,.77],[.81,.60],[.60,.59]],.018);
      const hook=[[.61,.95],[.74,.95],[.781,.916],[.781,.669],[.744,.624],[.61,.624]];
      trace(red,hook.map(([x,y])=>[k*x,y]),.032,.047);
      for(const y of [.66,.826])flank(k,0xa82e35,[[.633,y],[.716,y],[.731,y+.081],[.638,y+.081]],.044);
      for(const y of [.757,.782])trace(sil,[[k*.603,y],[k*.81,y],[k*.856,y+.014]],.014,.052);
    });
  }else if(id==="sorento"){
    mirrored(k=>{
      flank(k,0x392c34,[[.56,.979],[.83,.968],[.858,.938],[.851,.61],[.76,.60],[.75,.872],[.686,.87],[.68,.591],[.59,.595]],.024);
      trace(red,[[k*.60,.945],[k*.676,.934],[k*.672,.619]],.032,.051);
      trace(red,[[k*.707,.944],[k*.81,.931],[k*.812,.626]],.034,.051);
    });
    band(0x3c4145,-.83,.83,.29,.37,.022);
    band(sil,-.72,.72,.295,.319,.035);
  }else if(id==="tucson"||id==="avante"){
    mirrored(k=>{
      const x=id==="avante"?.70:.74;
      flank(k,0x452d33,[[x-.11,.94],[x+.10,.92],[x+.105,.66],[x+.015,.583],[x-.06,.65]],.012);
      trace(red,[[k*(x-.07),.92],[k*(x+.066),.904],[k*(x+.059),.641]],.037,.04);
    });
  }else{
    trace(0x482c32,[[-.84,.89],[-.72,.84],[0,.817],[.72,.84],[.84,.89]],.063,.018);
    trace(red,[[-.84,.89],[-.72,.84],[0,.817],[.72,.84],[.84,.89]],.026,.043);
    if(id==="sonata")mirrored(k=>trace(red,[[k*.79,.868],[k*.79,.686]],.031,.04));
  }
  // The tailgate recess, low reflectors and badge should still read at a rear quarter angle.
  badge(id==="grandeur"||id==="sonata"?.739:.858);
  if(square)band(graphite,-.272,.272,.47,.641,.016);
  mirrored(k=>trace(0x9b3034,[[k*.66,.343],[k*.80,.350]],.020,.042));
  plate(.57,id==="sonata");
}
function cargo(s,W,L,H){
  const front=.19*L,rear=-.985*L,low=.83,top=2.54,z=(front+rear)/2,d=front-rear;
  box(s,0xe2e4e2,0,(low+top)/2,z,W*1.99,top-low,d);
  for(const side of [-1,1]){
    for(let i=0;i<3;i++)box(s,0xc7ad68,side*(W+.012),low+.080,rear+(i+.55)*d/3,.018,.04,.19);
    for(const y of [low+.04,top-.04])box(s,chrome,side*W,y,z,.038,.065,d);
    for(const p of [front-.04,rear+.04])box(s,chrome,side*W,(low+top)/2,p,.04,top-low,.074);
    for(let j=0;j<4;j++)box(s,0xc4cccd,side*(W+.005),(low+top)/2,rear+d*(j+1)/5,.016,top-low-.13,.023);
    box(s,chrome,side*.35,(low+top)/2,rear-.025,.032,top-low-.125,.045);
    box(s,trim,side*.36,1.30,rear-.051,.18,.040,.038);
    box(s,red,side*.64,.65,rear-.015,.18,.105,.05);
  }
  box(s,trim,0,(low+top)/2,rear-.01,.015,top-low,.018);
}
// R-01 uses the same chassis, scanner, aerial and riding pose as the Gwanak rover.
function rover(root){
  const body=shape(),skin=0xe9eef3;
  box(body,skin,0,.55,0,1.52,.48,2.65);box(body,0x29445a,0,.93,-.25,1.12,.42,1.0);
  box(body,0x5ec2b7,0,1.15,.47,.78,.22,.54);box(body,0x21384b,0,1.30,.55,.62,.12,.04);
  box(body,0x78efff,0,1.30,.58,.44,.06,.035);box(body,0x34404b,0,1.65,-.64,.05,.62,.05);
  function primitive(s,col,geo){
    const pos=geo.attributes.position,index=geo.index;
    for(let i=0;i<index.count;i+=3){
      const points=[0,1,2].map(j=>new T.Vector3().fromBufferAttribute(pos,index.getX(i+j)).toArray());
      tri(s,col,...points);
    }
    geo.dispose();
  }
  primitive(body,0xf2b956,new T.SphereGeometry(.09,8,6).translate(0,1.99,-.64));
  part(root,"body",body);
  for(const z of [-.91,.91])for(const x of [-.73,.73]){
    const rim=shape(),r=.36,w=.26,sign=Math.sign(x);
    primitive(rim,0x151515,new T.CylinderGeometry(r,r,w,12).rotateZ(Math.PI/2).translate(x,r,z));
    primitive(rim,0x9aa3aa,new T.CircleGeometry(r*.5,8).rotateY(sign*Math.PI/2).translate(x+sign*w*.53,r,z));
    wheelPart(root,rim,[x,r,z]);
  }
  const rider=shape(),y=.94,z=-.24;
  primitive(rider,0x3f6fb5,new T.BoxGeometry(.42,.6,.28).rotateX(-.25).translate(0,y+.35,z));
  for(const side of [-1,1]){
    box(rider,0x2b3036,side*.13,y,z+.22,.14,.16,.5);
    primitive(rider,0x3f6fb5,new T.BoxGeometry(.1,.1,.45).rotateX(.3).translate(side*.24,y+.45,z+.25));
  }
  box(rider,0xf1d2b3,0,y+.8,z+.05,.2,.1,.2);
  primitive(rider,0xe6edf4,new T.SphereGeometry(.19,8,6).translate(0,y+.95,z+.03));
  part(root,"occupant-0",rider).visible=false;
  root.userData.wheelContact={front:.91,rear:-.91,track:1.46};
  return [[0,.94,-.24],[.43,.81,-.22],[-.43,.81,-.22],[0,.78,-.90]];
}
function scooter(g,spec,finish){
  g.userData.wheelContact={front:.655,rear:-.66,track:0};
  const s=shape(),col=finish??0xe6e8e6;
  const pod=(paint,rows)=>{
    const sections=rows.map(([z,w,y,h])=>[[-w*.64,y,z],[-w,y+h*.44,z],[-w*.8,y+h*.85,z],[0,y+h,z],[w*.8,y+h*.85,z],[w,y+h*.44,z],[w*.64,y,z]]);
    loft(s,paint,sections);
  };
  for(const z of [-.66,.655]){
    const rim=shape();
    for(const side of [-1,1])wheel(rim,side*.036,.252,z,.252,.08,side,"pcx");
    wheelPart(g,rim,[0,.252,z]);
  }
  pod(col,[[-.89,.10,.47,.18],[-.64,.216,.40,.31],[-.23,.221,.30,.39],[.04,.17,.22,.21],[.38,.20,.23,.26],[.55,.185,.40,.43],[.69,.13,.58,.24]]);
  pod(trim,[[-.77,.12,.73,.07],[-.56,.184,.76,.092],[-.32,.193,.71,.096],[-.18,.171,.66,.10],[.07,.14,.67,.075]]);
  pod(col,[[.33,.22,.43,.54],[.52,.239,.49,.53],[.69,.18,.63,.32],[.75,.08,.68,.17]]);
  pod(glass,[[.42,.15,.96,.155],[.57,.17,.91,.084]]);
  for(const side of [-1,1]){
    const panel=(color,p)=>{const v=p.map(([x,y,z])=>[side*x,y,z]);for(let j=1;j<v.length-1;j++)tri(s,color,v[0],v[j],v[j+1]);};
    panel(col,[[.17,.80,.65],[.241,.78,.53],[.237,.59,.36],[.18,.41,.12],[.164,.56,.42]]);
    panel(trim,[[.183,.535,.39],[.168,.33,.26],[.169,.29,-.24],[.188,.37,-.28]]);
    beam(s,0x34383d,[side*.18,.342,.22],[side*.20,.35,-.24],.044);
    // PCX's pair of swept lamp buckets is proud of the front cowl, with a
    // dark rim around each reflector, a divided projector and a two-stroke DRL.
    const nose=(x,y,d=0)=>[x,y,.808-.148*(x/.23)**2+d];
    const lens=(color,coords,d)=>panel(color,coords.map(([x,y])=>nose(x,y,d)));
    const brow=[[.014,.803],[.055,.852],[.130,.891],[.222,.918],[.210,.853],[.148,.778],[.045,.748]];
    lens(0x202c36,brow,.002);
    lens(0x758a9b,[[.030,.803],[.073,.842],[.154,.865],[.198,.883],[.176,.829],[.122,.791],[.053,.769]],.012);
    lens(0x31404c,[[.071,.824],[.108,.838],[.148,.84],[.137,.804],[.086,.79]],.017);
    lens(0xc2d4df,[[.083,.818],[.108,.830],[.131,.827],[.121,.807],[.094,.799]],.020);
    const strip=(a,b,w,color)=>{
      const v=nose(a[0],a[1],.029),q=nose(b[0],b[1],.029);
      v[0]*=side;q[0]*=side;beam(s,color,v,q,w);
    };
    strip([.022,.807],[.070,.856],.019,lamp);
    strip([.070,.856],[.197,.897],.018,lamp);
    strip([.052,.759],[.127,.783],.011,0xafc9d9);
    beam(s,chrome,[side*.081,.26,.65],[side*.084,.74,.48],.048);
    beam(s,trim,[side*.075,.95,.44],[side*.31,1.02,.34],.04);
    beam(s,trim,[side*.24,1.0,.36],[side*.31,1.12,.44],.018);
    box(s,trim,side*.33,1.13,.45,.105,.054,.051);

    beam(s,red,[side*.016,.63,-.90],[side*.14,.64,-.83],.035);
  }
  beam(s,0x64686c,[-.121,.25,-.67],[-.123,.40,-.19],.156);
  beam(s,trim,[.147,.44,-.78],[.15,.31,-.38],.102);
  beam(s,chrome,[.156,.45,-.75],[.161,.366,-.52],.073);
  pod(0x34383e,[[-.87,.077,.30,.075],[-.39,.085,.25,.14],[-.25,.04,.29,.065]]);
  part(g,"body",s);return seatList("pcx",spec,spec.height,spec.width/2,spec.length/2);
}
// Smooth small changes of panel curvature while retaining the stamped creases. Shared
// vertices are grouped once per vehicle; frames and narrow lamp strips keep sharp normals.
function paintNormals(model){
  const a=new T.Vector3(),b=new T.Vector3(),sum=new T.Vector3(),threshold=Math.cos(Math.PI/5.6);
  for(const part of model.children){
    const g=part.geometry;if(!g?.attributes.normal||!g.attributes.color)continue;
    const pos=g.attributes.position,norm=g.attributes.normal,rgb=g.attributes.color,pool=new Map();
    for(let i=0;i<pos.count;i++){
      const hash=Math.round(pos.getX(i)*5000)+","+Math.round(pos.getY(i)*5000)+","+Math.round(pos.getZ(i)*5000);
      if(!pool.has(hash))pool.set(hash,[]);pool.get(hash).push(i);
    }
    const dst=new Float32Array(norm.array);
    for(const group of pool.values()){
      for(const i of group){
        a.fromBufferAttribute(norm,i);sum.copy(a);
        for(const j of group){
          if(j===i)continue;b.fromBufferAttribute(norm,j);
          if(a.dot(b)>threshold)sum.add(b);
        }
        sum.normalize().toArray(dst,3*i);
        // Soft sky and pavement reflection on broad painted panels, even for distant instancing.
        if(part.name==="body"||part.name.startsWith("door-")||part.name.startsWith("wheel-")){
          const slope=Math.abs(sum.y),reflect=.80+.29*Math.min(1,slope*2.2)+.075*Math.exp(-((slope-.12)**2)/.002);
          rgb.setXYZ(i,rgb.getX(i)*reflect,rgb.getY(i)*reflect,rgb.getZ(i)*(reflect+.018));
        }
      }
    }
    g.setAttribute("normal",new T.BufferAttribute(dst,3));
  }
}
const policeID="ioniq5police";
function template(id,finish){
  const spec=specs[id];if(!spec)throw new RangeError("Unknown campus vehicle "+id);
  const key=id+":"+(id===policeID?"default":finish??"default");let root=cache.get(key);if(root)return root;
  root=new T.Group();root.name=id;root.userData.fleetId=id;
  let slots;
  if(id==="rover")slots=rover(root);
  else if(id==="pcx")slots=scooter(root,spec,finish);
  else if(id===policeID)slots=FleetPoliceModel.build(root,spec,{shape,tri,quad,beam,box,part,wheel,wheelPart,cushion,seatList});
  else if(koreanCars.has(id))slots=shell(id,root,finish,spec);
  else slots=FleetDetails.build(id,root,spec,finish,{shape,tri,quad,beam,box,part,wheel,wheelPart,cushion,seatList});
  root.userData.seats=slots;
  if(id!=="rover"&&id!=="cybertruck")paintNormals(root);
  cache.set(key,root);return root;
}
function create(id,finish){
  const model=template(id,finish).clone(true);
  return model;
}
function rig(root){
  if(!root)return null;
  let record=localRigs.get(root);if(record)return record;
  const model=root.userData.fleetId?root:root.getObjectByProperty?.("name",root.userData.model);
  if(!model||!specs[model.userData.fleetId]||!model.userData.seats)return null;
  record=localRigs.get(model);
  if(!record){
    record={model,id:model.userData.fleetId,parts:new Map(model.children.map(o=>[o.name,o]))};
    localRigs.set(model,record);
  }
  localRigs.set(root,record);return record;
}
function doorIndex(id,index){
  if(id==="bongo"&&index===2)return 1;
  if(id==="sl63"||id==="roadster"||id==="cybercab")return index%2;
  if(id==="sorento"&&index>=4)return 2+index%2;
  return index>3?3:index;
}
// A dihedral hinge rotates about a fixed, tilted pin at the foot of the A-pillar.
const wingAxes={
  cybercab:[1,-1].map(side=>new T.Vector3(.71,-side*.58,side*.13).normalize()),
  roadster:[1,-1].map(side=>new T.Vector3(.91,-side*.46,side*.15).normalize())
};
function door(root,index,fraction){
  const r=rig(root);if(!r)return;const f=clamp(fraction);
  const p=r.parts.get("door-"+doorIndex(r.id,index));if(!p)return;
  const side=p.userData.side;
  if(p.userData.mode==="slide"){
    p.userData.rest??=p.position.toArray();p.position.x=p.userData.rest[0]+side*Math.min(1,f*5)*.077;
    p.position.z=p.userData.rest[2]-.83*f;
  }else if(p.userData.mode==="butterfly"){
    p.quaternion.setFromAxisAngle(wingAxes[r.id][side>0?0:1],f*(r.id==="cybercab"?1.30:1.36));
  }else p.rotation.y=-side*f*1.12;
}
function seat(root,index=0){
  const r=rig(root),p=r?.model.userData.seats[index];return p?new T.Vector3(...p):null;
}
function entry(root,index=0){
  const r=rig(root);if(!r)return null;
  const spec=specs[r.id],w=spec.width/2;
  if(r.id==="rover")return new T.Vector3((index%2?-1:1)*(w+.20),0,index>1?-.65:0);
  if(r.id==="pcx")return new T.Vector3(w+.21,0,index?-.30:.11);
  const p=r.parts.get("door-"+doorIndex(r.id,index));if(!p)return null;
  if(p.userData.mode==="butterfly")return new T.Vector3(p.userData.side*(w+.33),0,seat(root,index).z);
  const hinge=p.userData.rest||template(r.id).getObjectByName(p.name).position.toArray();
  return new T.Vector3(p.userData.side*(w+.24),0,hinge[2]-(r.id==="bongo"?.52:.61));
}
function roof(root,fraction){
  const r=rig(root),p=r?.parts.get("soft-top");if(!p)return;
  const f=clamp(fraction);p.userData.rest??=p.position.toArray();
  p.rotation.x=.42*Math.sin(f*Math.PI);p.scale.y=1-.97*f;p.scale.z=1-.90*f;
  p.position.z=p.userData.rest[2]-.16*f;p.position.y=p.userData.rest[1]-.12*f;p.visible=f<.996;
}
function thrust(root,liftPower,boost=false,dt){
  const r=rig(root),assembly=r?.parts.get("thrusters");if(!assembly)return;
  const now=performance.now(),elapsed=dt??Math.min(.10,(now-(r.thrusterTime??now-16))/1000);
  r.thrusterTime=now;
  FleetRoadster.fans(r.model,liftPower,elapsed);
  const target=liftPower>0?1:0;
  r.deploy=clamp((r.deploy||0)+Math.sign(target-(r.deploy||0))*Math.min(Math.abs(target-(r.deploy||0)),elapsed*3.4));
  assembly.visible=r.deploy>0;
  for(const bell of assembly.children){
    const side=bell.userData.side;
    bell.rotation.z=side*(-1.47+1.82*r.deploy);
    const jet=bell.children[0];jet.visible=liftPower>0&&r.deploy>.15;
    jet.scale.y=(.30+.85*liftPower)*r.deploy;
  }
  for(const bell of r.parts.get("boost-nozzles").children){
    const jet=bell.children[0];jet.visible=boost;jet.scale.y=1.75;
  }
}
const occupantModels=new Map();
function occupant(root,index,visible){
  const r=rig(root),p=seat(root,index);if(!r||!p)return;
  const key="occupant-"+index;let m=r.parts.get(key);
  if(!m&&visible){
    const typ=(r.id==="pcx"?"bike":"car")+":"+index%4;
    if(!occupantModels.has(typ)){
      const s=shape();human(s,0,0,0,index,r.id==="pcx");occupantModels.set(typ,geometry(s));
    }
    m=new T.Mesh(occupantModels.get(typ),surface);m.name=key;m.position.copy(p);m.castShadow=true;m.userData.pillion=true;
    r.model.add(m);r.parts.set(key,m);
  }
  if(m)m.visible=!!visible;
}
window.FleetModels={specs,create,door,roof,thrust,occupant,seat,entry};
})();
