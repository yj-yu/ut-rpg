// First-generation IONIQ 5 patrol car. Dimensions and wheelbase in metres.
// Side and hood markings follow the Korean patrol livery; each door carries its own print.
(function(){
"use strict";
const T=window.THREE,white=0xedeeed,pearl=0xd9dfe1,blue=0x1759cd,yellow=0xffce32;
const black=0x20252b,glass=0x43576a,chrome=0xabb1b4,silver=0x8e9599,red=0xde333d;
let printMaterial;
function markings(){
  if(printMaterial)return printMaterial;
  const canvas=document.createElement("canvas");canvas.width=1024;canvas.height=512;
  const c=canvas.getContext("2d");
  function fill(color,points){
    c.fillStyle=color;c.beginPath();c.moveTo(...points[0]);for(const p of points.slice(1))c.lineTo(...p);c.closePath();c.fill();
  }
  c.save();c.translate(128,124);
  function shield(color,s){
    c.save();c.scale(s,s);c.fillStyle=color;c.beginPath();c.moveTo(0,-111);
    c.bezierCurveTo(44,-110,81,-99,107,-88);c.bezierCurveTo(100,15,77,78,0,116);
    c.bezierCurveTo(-77,78,-100,15,-107,-88);c.bezierCurveTo(-81,-99,-44,-110,0,-111);c.fill();c.restore();
  }
  shield("#edbc42",1);shield("#17337b",.968);
  // Golden eagle with splayed primary feathers above the red/blue Taegeuk roundel.
  for(const sign of [-1,1]){
    c.save();c.scale(sign,1);
    fill("#e7a632",[[0,-21],[19,-38],[53,-44],[92,-70],[80,-31],[57,-10],[28,-3],[17,17]]);
    for(let i=0;i<6;i++)fill(i%2?"#fdd76c":"#f6bc43",[[16+i*5,-27+i*2],[39+i*7,-46+i*3],[92-i*3,-76+i*10],[78-i*4,-44+i*8],[37,-7+i*2],[22,8]]);
    fill("#f0b943",[[0,1],[15,-3],[24,24],[10,37],[0,43]]);
    c.restore();
  }
  fill("#f7d467",[[-12,-23],[-10,-42],[0,-51],[12,-44],[22,-43],[24,-37],[9,-36],[11,-17]]);
  c.fillStyle="#edc047";c.beginPath();c.arc(0,-3,17,0,Math.PI*2);c.fill();
  c.fillStyle="#cd3d49";c.beginPath();c.arc(0,-3,12,0,Math.PI*2);c.fill();
  c.fillStyle="#295c99";c.beginPath();c.arc(0,-3,12,0,Math.PI);c.bezierCurveTo(-8,-13,-1,-12,1,-4);c.bezierCurveTo(4,3,9,1,12,-3);c.fill();
  c.fillStyle="#fff";c.textAlign="center";c.font="bold 19px Arial";c.fillText("POLICE",0,67);c.restore();
  c.fillStyle="#16347e";c.textAlign="center";c.font="900 77px Arial, sans-serif";c.fillText("POLICE",610,99);
  c.font='900 96px "Apple SD Gothic Neo","Malgun Gothic",sans-serif';c.fillText("경찰",610,226);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  printMaterial=new T.MeshStandardMaterial({map,roughness:.59,alphaTest:.16,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  return printMaterial;
}
function build(root,spec,{shape,tri,quad,beam,box,part,wheel,wheelPart,cushion,seatList}){
  const L=spec.length/2,W=spec.width/2,R=.371,body=shape(),windows=shape(),axles=[-1.50,1.50];
  const slots=seatList(spec.id,spec,spec.height,W,L),doors=[];
  root.userData.wheelContact={front:1.50,rear:-1.50,track:1.66};
  // z, outer mid-body width, shoulder height, glass/roof centre height and roof half-width.
  const sections=[
    [-L,.82,.968,.983,.69],[-2.16,.899,1.018,1.095,.77],[-1.85,.937,1.047,1.365,.746],
    [-1.52,.945,1.052,1.551,.737],[-1.22,.942,1.052,1.592,.733],[-.68,.936,1.048,1.604,.746],
    [-.08,.935,1.039,1.604,.750],[.40,.936,1.029,1.575,.744],[.66,.937,1.022,1.477,.727],
    [1.00,.941,1.008,1.252,.758],[1.28,.945,.993,1.047,.816],[1.62,.941,.950,1.006,.825],
    [1.98,.920,.900,.952,.803],[2.20,.891,.868,.903,.77],[L,.82,.833,.852,.74]
  ];
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function section(z){
    let i=1;while(i<sections.length-1&&z>sections[i][0])i++;
    const a=sections[i-1],b=sections[i],t=clamp((z-a[0])/(b[0]-a[0]),0,1);
    return [1,2,3,4].map(k=>a[k]+(b[k]-a[k])*t);
  }
  const bow=(z,x)=>Math.sign(z)*clamp((Math.abs(z)-1.85)/(.4675),0,1)**1.6*.10*Math.abs(x)**3;
  function side(z,y,dir,d=0){
    const [w,belt,roof,cap]=section(z),vertical=clamp((y-.27)/(belt-.27),0,1);
    const w0=w-.036*(1-vertical)-.013*Math.max(0,1-Math.abs(y-.60)*5);
    const f=clamp((y-belt)/Math.max(.075,roof-belt),0,1);
    return [dir*(w0+(cap-w0)*f+d),y,z-bow(z,1)];
  }
  function roofAt(z,f,raise=0){
    const [w,belt,roof,cap]=section(z);
    // Across the cabin end at the top of the movable door frame. A roof over the
    // sloped side glass would leave a white wall across an open door aperture.
    const cabin=Math.min(clamp((z+2.16)/.31,0,1),clamp((1.38-z)/.10,0,1));
    const x=f*(w+(cap-w)*cabin);
    const crown=roof-.035*f*f;
    const edgeHeight=roof-.047*Math.min(1,(roof-belt)/.10);
    const y=Math.abs(x)<=cap?crown:edgeHeight+(belt-edgeHeight)*clamp((Math.abs(x)-cap)/(w-cap),0,1);
    return [x,y+raise,z-bow(z,f)];
  }
  const closing=[[-1.24,-.12],[-.12,1.18]];
  const cuts=new Set([...sections.map(a=>a[0]),...closing.flat(),-2.01,-1.76,-1.62,-1.37,-.30,.25,.55,.79,1.08,1.39,1.75,1.91,-1.40,1.29]);
  for(const a of axles)for(let j=0;j<=10;j++)cuts.add(a+Math.cos(j*Math.PI/10)*.431);
  const xs=[...cuts].sort((a,b)=>a-b);
  const arch=z=>{
    for(const a of axles){const d=z-a;if(Math.abs(d)<.431)return Math.max(.258,R+Math.sqrt(Math.max(0,.431**2-d*d)));}
    return .258;
  };
  const sash=z=>section(z)[1]-.012;
  for(const dir of [1,-1]){
    const rear={s:shape(),i:dir===1?2:3,z:-.12,dir};
    const front={s:shape(),i:dir===1?0:1,z:1.18,dir};
    doors.push(front,rear);
    for(let k=1;k<xs.length;k++){
      const a=xs[k-1],b=xs[k],mid=(a+b)/2;
      const panel=mid>-.12&&mid<1.18?front.s:mid>-1.24&&mid<-.12?rear.s:body;
      const bottom=z=>arch(z),edge=z=>Math.min(sash(z),bottom(z)+.09);
      const crease=z=>clamp(.43+Math.max(0,1-Math.abs((z+.30)/1.61))*.259,edge(z),sash(z)-.085);
      const shapeSide=(buffer,col,lower,upper,out=0)=>quad(buffer,col,side(a,lower(a),dir,out),side(b,lower(b),dir,out),side(b,upper(b),dir,out),side(a,upper(a),dir,out));
      shapeSide(panel,black,bottom,edge);
      shapeSide(panel,mid<-.29?0xdfe4e5:0xd6dce0,edge,crease);
      shapeSide(panel,mid<-.29?0xe7ebeb:white,crease,sash);
      // Blue shoulder sweeps from the tail over the front wings, edged with gold.
      const stripe=z=>sash(z)-(.217+.034*(z/L));
      shapeSide(panel,yellow,z=>Math.max(edge(z),stripe(z)-.041),z=>Math.max(edge(z),stripe(z)),.004);
      shapeSide(panel,blue,z=>Math.max(edge(z),stripe(z)),sash,.005);
      if(mid>=-1.24&&mid<1.15&&bottom(mid)<.38){
        // The lower IONIQ moulding follows the oblique pressed door character line.
        for(let j=0;j<4;j++){
          const lo=z=>Math.min(crease(z)-.015,edge(z)+.016+j*.013);
          shapeSide(panel,0x707c83,lo,z=>lo(z)+.004,.005);
        }
      }
      const cap=z=>section(z)[2]-.040;
      if(mid>=-1.85&&mid<1.28){
        const wnd=z=>Math.max(sash(z),cap(z));
        shapeSide(panel,black,sash,wnd);
        const gLow=z=>Math.min(wnd(z),sash(z)+.030);
        const gHigh=z=>Math.max(gLow(z),wnd(z)-.041);
        const color=mid< -1.39?white:mid< -1.26?0x536778:mid>1.04?white:mid>-.18&&mid<-.075?white:glass;
        shapeSide(panel,color,gLow,gHigh,.007);
        shapeSide(panel,white,gHigh,wnd,.005);
      }else{
        shapeSide(panel,mid>=1.28?blue:white,sash,z=>Math.max(sash(z),cap(z)),.002);
      }
    }
    // Painted pillars and black rubber window reveals are included in the moving doors.
    for(const door of [front,rear]){
      const z=door.z,y=sash(z);
      beam(door.s,0x41494d,side(z-.004,.396,dir,.006),side(z-.004,y,dir,.006),.009);
      if(door===rear){
        const top=section(-.12)[2]-.047;
        quad(door.s,white,side(-.19,y,dir,.014),side(-.12,y,dir,.014),side(-.12,top,dir,.014),side(-.19,top,dir,.014));
      }
      const hz=door===front?.023:-1.02;
      quad(door.s,0x6d7c85,side(hz-.087,sash(hz)-.093,dir,.011),side(hz+.087,sash(hz)-.093,dir,.011),side(hz+.083,sash(hz)-.065,dir,.011),side(hz-.086,sash(hz)-.065,dir,.011));
    }
    const mirror=(x,y,z)=>[dir*x,y,z];
    beam(front.s,black,mirror(.900,1.035,.92),mirror(1.004,1.091,.94),.045);
    const tip=mirror(1.073,1.086,.923);
    box(front.s,pearl,tip[0],tip[1]+.024,tip[2],.161,.080,.166);
    box(front.s,black,tip[0],tip[1]-.026,tip[2],.158,.025,.164);
    // Tyres and diamond-cut five-spoke aero rims.
    for(const az of axles){
      const rim=shape();
      wheel(rim,dir*.83,R,az,R,.214,dir,"ioniq5police");
      const x=dir*.948,point=(rad,theta,depth=0)=>[x+dir*depth,R+rad*Math.sin(theta),az+rad*Math.cos(theta)];
      for(let j=0;j<5;j++){
        const a=j*2*Math.PI/5;
        const spoke=[[.055,-.19],[.129,-.29],[.257,-.14],[.254,.17],[.191,.33],[.132,.045]];
        const facets=spoke.map(([rad,t])=>point(rad,a+t,.010));
        for(let t=1;t+1<facets.length;t++)tri(rim,t===2?0x68747c:chrome,facets[0],facets[t],facets[t+1]);
        quad(rim,0xe0e4e5,point(.075,a-.18,.011),point(.249,a-.16,.011),point(.245,a-.088,.012),point(.102,a-.12,.012));
      }
      wheelPart(root,rim,[dir*.83,R,az]);
      for(let j=0;j<14;j++){
        const a=j*Math.PI/14,b=(j+1)*Math.PI/14,center=.371;
        const p=(ang,rad,d)=>side(az+rad*Math.cos(ang),center+rad*Math.sin(ang),dir,d);
        quad(body,0x343a40,p(a,.387,.015),p(b,.387,.015),p(b,.446,.015),p(a,.446,.015));
      }
    }
    // Bright blue and gold chevrons climb the hood, off the white centre panel.
    const fronts=xs.filter(z=>z>=1.28);
    for(let n=1;n<fronts.length;n++){
      const a=fronts[n-1],b=fronts[n];
      const inner=z=>.86-.245*clamp((z-1.28)/(L-1.28),0,1);
      const hoodPt=(z,f)=>roofAt(z,dir*f,.008);
      quad(body,blue,hoodPt(a,inner(a)),hoodPt(a,1),hoodPt(b,1),hoodPt(b,inner(b)));
      quad(body,yellow,hoodPt(a,inner(a)-.018),hoodPt(a,inner(a)),hoodPt(b,inner(b)),hoodPt(b,inner(b)-.018));
    }
  }
  // Windshield and rear screen are continuous cross-car glazing. Curved edges meet the A/C pillars.
  for(let i=1;i<xs.length;i++){
    const a=xs[i-1],b=xs[i],z=(a+b)/2;
    const screen=z>.40&&z<1.28||z< -1.52&&z> -2.16;
    for(const [lo,hi] of [[-1,-.955],[-.955,-.48],[-.48,0],[0,.48],[.48,.955],[.955,1]]){
      const gl=screen&&lo>=-.955&&hi<=.955;
      const col=gl?0x738d9c:white;
      quad(gl?windows:body,col,roofAt(a,lo),roofAt(b,lo),roofAt(b,hi),roofAt(a,hi));
    }
  }
  for(const z of [.41,1.28,-2.16,-1.52]){
    for(const f of [-.955,-.4775,0,.4775])beam(body,black,roofAt(z,f,.005),roofAt(z,f+.4775,.005),.018);
  }
  for(const dir of [-1,1]){
    for(const [a,b] of [[.40,.66],[.66,1],[1,1.28],[-2.16,-1.85],[-1.85,-1.52]]){
      beam(body,black,roofAt(a,dir*.955,.006),roofAt(b,dir*.955,.006),.018);
    }
  }
  // A shallow polygonal Hyundai oval sits at the nose of the clamshell bonnet.
  for(let j=0;j<12;j++){
    const crest=k=>roofAt(2.111+.033*Math.sin(k*Math.PI/6),.091*Math.cos(k*Math.PI/6),.012);
    beam(body,silver,crest(j),crest(j+1),.008);
  }
  for(const f of [-.029,.029])beam(body,silver,roofAt(2.093,f-.010,.014),roofAt(2.128,f+.012,.014),.008);
  beam(body,silver,roofAt(2.112,-.025,.014),roofAt(2.112,.026,.014),.008);
  // Black pixel mask, folded front bumper, and the pixel grid across the tailgate.
  for(const end of [1,-1]){
    const z=end*L;
    const face=(x,y,d=0)=>[x,y,z+end*(d-.101*(Math.abs(x)/.82)**3-.025*Math.max(0,.45-y))];
    const patch=(color,x0,x1,y0,y1,d=0)=>{
      const count=Math.max(1,Math.ceil((x1-x0)/.15));
      for(let k=1;k<=count;k++){
        const u=x0+(x1-x0)*(k-1)/count,v=x0+(x1-x0)*k/count;
        quad(body,color,face(u,y0,d),face(v,y0,d),face(v,y1,d),face(u,y1,d));
      }
    };
    const base=end>0?.282:.293,shoulder=end>0?.852:.983;
    patch(white,-.819,.819,base,shoulder);
    patch(black,-.82,.82,end>0?.686:.805,end>0?.837:.949,.013);
    for(const dir of [-1,1]){
      const partFace=(col,x0,x1,y0,y1,d)=>patch(col,Math.min(dir*x0,dir*x1),Math.max(dir*x0,dir*x1),y0,y1,d);
      if(end===1){
        for(const x of [.535,.659]){
          partFace(0x51585f,x,x+.105,.720,.816,.021);
          partFace(0xd9f3f7,x,x+.101,.771,.797,.033);
          partFace(0xb8c9d4,x,x+.023,.737,.797,.032);
        }
        partFace(black,.48,.79,.32,.468,.019);
        partFace(silver,.54,.73,.386,.418,.025);
      }else{
        for(let j=0;j<5;j++)for(let i=0;i<2;i++){
          const x=.507+j*.059,y=.853+i*.052;
          partFace(i?0xd5444b:0xa52b35,x,x+.046,y,y+.035,.034);
        }
      }
    }
    if(end>0){
      // The bumper's black outboard pockets continue into a bevelled silver skid plate.
      for(const dir of [-1,1]){
        const poly=(color,points,d)=>{const ps=points.map(([x,y])=>face(dir*x,y,d));
          for(let j=1;j<ps.length-1;j++)tri(body,color,ps[0],ps[j],ps[j+1]);};
        poly(black,[[.818,.302],[.818,.387],[.74,.49],[.415,.474],[.37,.437],[.485,.337],[.65,.300]],.027);
        poly(0xa9b4b8,[[.73,.438],[.714,.408],[.509,.406],[.478,.43]],.035);
        poly(0xbfc6c8,[[.76,.286],[.64,.353],[.47,.388],[.397,.439],[0,.421],[0,.370],[.43,.371],[.59,.300]],.045);
      }
    }else{
      patch(0x767d83,-.72,.72,.383,.414,.02);
      for(const dir of [-1,1])patch(0xa43339,dir<0?-.75:.58,dir<0?-.58:.75,.425,.448,.027);
    }
    patch(black,-.57,.57,base+.013,base+.07,.020);
    patch(silver,-.51,.51,base+.019,base+.066,.027);
    patch(0x31353b,-.202,.202,end>0?.404:.527,end>0?.497:.627,.018);
    patch(0xe7e6d9,-.179,.179,end>0?.416:.537,end>0?.487:.615,.030);
    for(let j=0;j<7;j++)patch(0x697074,-.113+j*.036,-.101+j*.036,end>0?.438:.555,end>0?.468:.589,.037);
  }
  box(body,black,0,.268,0,1.74,.056,4.43);
  box(body,black,0,.438,.0,1.67,.075,2.30);
  for(const [x,y,z] of slots)cushion(body,x,y,z,.42);
  box(body,0x393e44,0,.948,.973,1.60,.123,.25);
  for(let i=0;i<10;i++){
    const f=j=>[slots[0][0]+.143*Math.cos(j*Math.PI/5),.861+.132*Math.sin(j*Math.PI/5),.738];
    beam(body,black,f(i),f(i+1),.024);
  }
  for(const dir of [-1,1])beam(body,black,roofAt(1.265,dir*.08,.012),roofAt(1.226,dir*.67,.012),.016);
  const spoiler=(z,x,up)=>[x*.755,1.517+.054*(z+1.72)/.23+.020*(1-x*x)+up,z];
  for(const x of [-1,-.5,0,.5]){
    quad(body,white,spoiler(-1.72,x,0),spoiler(-1.49,x,0),spoiler(-1.49,x+.5,0),spoiler(-1.72,x+.5,0));
    quad(body,black,spoiler(-1.72,x,0),spoiler(-1.72,x,-.041),spoiler(-1.72,x+.5,-.041),spoiler(-1.72,x+.5,0));
  }
  // The reference uses a wing-shaped blue/red bar and a forward-facing white siren in the middle.
  for(const dir of [-1,1])box(body,black,dir*.43,1.637,.04,.095,.075,.19);
  box(body,black,0,1.682,.04,1.35,.040,.293);
  for(const dir of [-1,1]){
    const beacon=shape(),color=dir>0?0xdb3036:0x175cba,litColor=dir>0?0xff403e:0x2d8cff;
    const outline=[[.075,-.14],[.57,-.14],[.69,-.083],[.72,.018],[.683,.11],[.58,.15],[.075,.15]];
    const edge=(i,h,scale=1)=>[dir*outline[i][0]*scale,h,.04+outline[i][1]*scale];
    for(let i=0;i<outline.length;i++){
      const j=(i+1)%outline.length;
      quad(body,color,edge(i,1.701),edge(j,1.701),edge(j,1.769),edge(i,1.769));
      quad(body,dir>0?0xf35d5d:0x3586da,edge(i,1.769),edge(j,1.769),edge(j,1.797,.94),edge(i,1.797,.94));
      if(i>0&&i+1<outline.length)tri(body,dir>0?0xeb5c63:0x438dd1,edge(0,1.797,.94),edge(i,1.797,.94),edge(i+1,1.797,.94));
      const a=edge(i,1.719),b=edge(j,1.719),c=edge(j,1.755),d=edge(i,1.755);
      for(const p of [a,b,c,d]){p[0]*=1.004;p[2]=.04+(p[2]-.04)*1.015;}
      quad(beacon,litColor,a,b,c,d);
    }
    const flare=part(root,dir>0?"patrol-red":"patrol-blue",beacon);
    flare.material=new T.MeshBasicMaterial({color:litColor,side:T.DoubleSide,toneMapped:false});
    flare.visible=false;flare.castShadow=false;
  }
  const speaker=(j,rad,z)=>[rad*Math.cos(j*Math.PI/7),1.740+rad*Math.sin(j*Math.PI/7),z];
  for(let j=0;j<14;j++){
    quad(body,pearl,speaker(j,.070,-.06),speaker(j+1,.070,-.06),speaker(j+1,.097,.181),speaker(j,.097,.181));
    quad(body,white,speaker(j,.097,.181),speaker(j+1,.097,.181),speaker(j+1,.069,.191),speaker(j,.069,.191));
    quad(body,black,speaker(j,.069,.191),speaker(j+1,.069,.191),speaker(j+1,.033,.166),speaker(j,.033,.166));
    tri(body,chrome,speaker(j,.033,.166),speaker(j+1,.033,.166),[0,1.74,.191]);
  }
  const shell=part(root,"body",body),panes=part(root,"windscreen",windows);
  panes.material=new T.MeshPhysicalMaterial({color:0x51768b,roughness:.21,metalness:.09,transparent:true,opacity:.73,depthWrite:false,side:T.DoubleSide});
  function print(parent,patches){
    if(typeof document==="undefined")return; // Offline LOD baking uses only vertex-painted panels.
    const pos=[],uv=[];
    for(const [a,b,c,d,rect] of patches){
      const [x0,y0,x1,y1]=rect;
      for(const [p,u,v] of [[a,x0,y1],[b,x1,y1],[c,x1,y0],[a,x0,y1],[c,x1,y0],[d,x0,y0]]){
        pos.push(p[0]-parent.position.x,p[1]-parent.position.y,p[2]-parent.position.z);uv.push(u/1024,1-v/512);
      }
    }
    const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(pos,3));g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();
    const mesh=new T.Mesh(g,markings());mesh.name="patrol-print";parent.add(mesh);
  }
  const badge=[16,8,241,244],ko=[492,130,722,240],en=[457,32,763,112];
  for(const d of doors){
    const hinge=side(d.z,.82,d.dir),door=part(root,"door-"+d.i,d.s,hinge);door.userData.side=d.dir;
    const decal=(z,w,y,h,rect)=>{
      const a=z+d.dir*w/2,b=z-d.dir*w/2,point=(s,y)=>side(s,y,d.dir,.015);
      return [point(a,y-h/2),point(b,y-h/2),point(b,y+h/2),point(a,y+h/2),rect];
    };
    if(d.i<2)print(door,[decal(.821,.285,.692,.328,badge),decal(.223,.349,.661,.179,ko)]);
    else print(door,[decal(-.667,.613,.657,.166,en)]);
  }
  print(shell,[[roofAt(1.964,-.213,.013),roofAt(1.964,.213,.013),roofAt(1.51,.213,.013),roofAt(1.51,-.213,.013),badge]]);
  return slots;
}
window.FleetPoliceModel={build};
})();
