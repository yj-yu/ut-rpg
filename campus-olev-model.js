// Campus shuttle bus (KAIST RPG의 OLEV 모델, 학교 표기는 school.js의 short, brand). Platform, tyre and entrance coordinates are
// shared by the OLEV job, vehicle contacts and linked inward-folding doors.
// Campus shuttle livery reference: KAIST PR Office, https://www.eurekalert.org/multimedia/548105
window.KRPG.makeOlevModel = function makeOlevModel(T, spec) {
  const group = new T.Group();
  const buffers = () => ({ parts:[], normals:[], colors:[], panes:[] });
  const body = buffers();
  let batch = body;
  const w = spec.width, l = spec.length, h = spec.height;
  const tire = "#25282b", trim = "#273237", ivory = "#eeeae0";
  const mat = new T.MeshStandardMaterial({ vertexColors:true, roughness:.72 });
  const glassMaterial = new T.MeshBasicMaterial({color:"#29434c",transparent:true,opacity:.48,depthWrite:false,side:T.DoubleSide});
  function solidGeometry(batch) {
    const geo = new T.BufferGeometry();
    geo.setAttribute("position",new T.Float32BufferAttribute(batch.parts,3));
    geo.setAttribute("normal",new T.Float32BufferAttribute(batch.normals,3));
    geo.setAttribute("color",new T.Float32BufferAttribute(batch.colors,3));
    return geo;
  }
  function finish(batch,parent,originX=0,originZ=0) {
    const geo = solidGeometry(batch).translate(-originX,0,-originZ);
    const shell = new T.Mesh(geo,mat);
    if (parent===group) shell.name="bodywork";
    shell.castShadow = true; shell.receiveShadow = true; parent.add(shell);
    const glass = new T.BufferGeometry();
    glass.setAttribute("position",new T.Float32BufferAttribute(batch.panes,3));
    glass.translate(-originX,0,-originZ);
    const panes=new T.Mesh(glass,glassMaterial);
    if (parent===group) panes.name="windows";
    parent.add(panes);
  }
  function append(geo,color) {
    const {parts,normals,colors} = batch;
    const pos = geo.getAttribute("position"), norm = geo.getAttribute("normal"), index = geo.index;
    const c = new T.Color(color);
    for (let i = 0; i < (index ? index.count : pos.count); i++) {
      const j = index ? index.getX(i) : i;
      parts.push(pos.getX(j),pos.getY(j),pos.getZ(j));
      normals.push(norm.getX(j),norm.getY(j),norm.getZ(j));
      colors.push(c.r,c.g,c.b);
    }
    geo.dispose();
  }
  function box(x,y,z,width,height,length,color) {
    append(new T.BoxGeometry(width,height,length).translate(x,y,z),color);
  }
  function pillar(a,b,size,color) {
    const start = new T.Vector3(...a), end = new T.Vector3(...b);
    const direction = end.clone().sub(start), mid = start.addScaledVector(direction,.5);
    const geo = new T.BoxGeometry(size,direction.length(),size);
    geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),direction.normalize()));
    append(geo.translate(mid.x,mid.y,mid.z),color);
  }
  function pane(a,b,c,d) { batch.panes.push(...a,...b,...c,...a,...c,...d); }
  const wheel=.47, belt=1.57, bottom=wheel*.78, half=w*.47, roofW=half;
  const rear=-l*.48, front=l*.48, rearTop=rear+.09, frontTop=front-.14;
  const roofHeight=.30, roofY=h-roofHeight, floorY=bottom+.16;
  const doorRear=3.14, doorFront=4.30, doorLength=doorFront-doorRear;
  group.userData.panels={bottom,belt,half,roofW,rear,front,rearTop,frontTop,roofY};
  function lowerPanel(x,width,z1,z2,color) {
    box(x,(floorY+belt)/2,(z1+z2)/2,width,belt-floorY,z2-z1,color);
  }
  function foldingEntrance(parent,panelX) {
    const span=doorLength/4, top=roofY-.045, low=.32, bottomRail=.63;
    for (const direction of [1,-1]) {
      const rearLeaf=direction===1, end=rearLeaf ? "rear" : "front";
      const jambZ=rearLeaf ? doorRear : doorFront;
      const jamb=new T.Group(), fold=new T.Group();
      jamb.name="door-"+end+"-jamb"; fold.name="door-"+end+"-fold";
      jamb.position.set(panelX-parent.position.x,0,jambZ-parent.position.z);
      jamb.userData.openYaw=direction*81*Math.PI/180;
      fold.position.z=direction*span;
      parent.add(jamb); jamb.add(fold);
      for (const [i,leaf] of [jamb,fold].entries()) {
        const z=jambZ+direction*i*span, next=z+direction*span, mid=(z+next)/2;
        batch=buffers();
        // Inset rails keep adjacent frames and the folded glass from intersecting.
        const edge=.0125, frame=.025, depth=.044, crossbar=1.33;
        box(panelX,(low+bottomRail)/2,mid,depth,bottomRail-low,span-.006,"#293943");
        box(panelX,top-.027,mid,depth,.054,span-.006,trim);
        for (const stile of [z+direction*edge,next-direction*edge])
          box(panelX,(low+top)/2,stile,depth,top-low,frame,trim);
        box(panelX,crossbar,mid,depth,.044,span-.012,trim);
        for (const [y0,y1] of [[bottomRail,crossbar-.022],[crossbar+.022,top-.054]]) {
          const z0=z+direction*frame, z1=next-direction*frame;
          pane([panelX,y0,z0],[panelX,y0,z1],[panelX,y1,z1],[panelX,y1,z0]);
        }
        if (i===1) box(panelX,(low+top)/2,next-direction*.008,.050,top-low,.012,"#141b21");
        finish(batch,leaf,panelX,z);
      }
      batch=body;
    }
    // Fixed jambs and the header are distinct from the linked glass panels.
    for (const z of [doorRear-.022,doorFront+.022]) {
      box(panelX,(low+roofY)/2,z,.075,roofY-low,.044,trim);
    }
    box(panelX,roofY-.018,(doorRear+doorFront)/2,.09,.05,doorLength+.085,trim);
    box(panelX+.30,1.47,doorRear-.055,.039,1.54,.039,"#dfb24b");
  }
  // Lowered entrance treads meet the aisle. Leave the adjacent front seat bay clear.
  const axleZ=[-l*.32,l*.24], archRadius=wheel+.075;
  let floorStart=-l/2;
  for (const z of axleZ) {
    const edge=z-archRadius;
    box(0,bottom+.08,(floorStart+edge)/2,w,.16,edge-floorStart,ivory);
    box(0,bottom+.08,z,w-.78,.16,archRadius*2,ivory);
    floorStart=z+archRadius;
  }
  for (const [a,b] of [[floorStart,doorRear],[doorFront,l/2]])
    box(0,bottom+.08,(a+b)/2,w,.16,b-a,ivory);
  const inset=.75, inner=-w/2+inset, mid=(doorRear+doorFront)/2;
  box(inset/2,bottom+.08,mid,w-inset,.16,doorLength,ivory);
  const tread=inset/2;
  for (const [i,y] of [.30,.42].entries()) {
    const edge=-w/2+i*tread;
    box(edge+tread/2,y-.035,mid,tread,.07,doorLength,"#525c61");
    box(edge+.022,y+.002,mid,.045,.008,doorLength-.044,"#e3bb54");
  }
  box(inner+.022,floorY+.002,mid,.045,.008,doorLength-.044,"#e3bb54");
  lowerPanel(0,w,-l/2,-l/2+.16,ivory);
  lowerPanel(0,w,l/2-.16,l/2,ivory);

  // The wheel wells are open to the pavement. The sill and fender follow
  // the actual axle positions used by the wheel animation and tyre contacts.
  function wheelTub(side,axle) {
    // The outer edge remains open. A curved steel liner and inner bulkhead
    // enclose each tyre so passengers see the cabin lining through the door.
    const outer=side*(w/2-.065),inner=side*(w/2-.39);
    const verts=[];
    for (let i=0;i<14;i++) {
      const arc=j=>{
        const theta=Math.PI*j/14;
        return [wheel+archRadius*Math.sin(theta),axle-archRadius*Math.cos(theta)];
      };
      const [ay,az]=arc(i), [by,bz]=arc(i+1);
      const a=[outer,ay,az], b=[inner,ay,az], c=[inner,by,bz], d=[outer,by,bz];
      const hub=[inner,wheel,axle];
      const faces=side<0 ? [a,d,c,a,c,b,hub,b,c] : [a,c,d,a,b,c,hub,c,b];
      verts.push(...faces.flat());
    }
    const housing=new T.BufferGeometry();
    housing.setAttribute("position",new T.Float32BufferAttribute(verts,3));
    housing.computeVertexNormals();append(housing,"#647079");
  }
  function skirt(side,start,end) {
    const radius=archRadius, panel=new T.Shape();
    panel.moveTo(bottom,start);
    for(const axle of axleZ) {
      if(axle-radius<start || axle+radius>end)continue;
      panel.lineTo(bottom,axle-radius);
      for(let i=0;i<=14;i++){
        const angle=Math.PI*i/14;
        panel.lineTo(wheel+radius*Math.sin(angle),axle-radius*Math.cos(angle));
      }
      panel.lineTo(bottom,axle+radius);
    }
    panel.lineTo(bottom,end);panel.lineTo(belt,end);panel.lineTo(belt,start);panel.closePath();
    const g=new T.ExtrudeGeometry(panel,{depth:.09,bevelEnabled:false});
    // Shape X,Y are bus height and fore/aft respectively, extrusion is across the vehicle.
    g.applyMatrix4(new T.Matrix4().set(0,0,1,side*(w/2-.045)-.045, 1,0,0,0, 0,1,0,0, 0,0,0,1));
    append(g,ivory);
  }
  box(0,belt-.18,front-.10,w*.88,.14,.27,trim);
  box(0,roofY+roofHeight/2,(frontTop+rearTop)/2,w-.06,roofHeight,frontTop-rearTop+.10,ivory);
  for(const side of [-1,1]) {
    const panelX=side*(w/2-.045);
    for (const z of axleZ) wheelTub(side,z);
    const spans=side===-1 ? [[-l/2,doorRear],[doorFront,l/2]] : [[-l/2,l/2]];
    const topZ=z=>rearTop+(frontTop-rearTop)*(z-rear)/(front-rear);
    for(const [start,end] of spans){
      skirt(side,start,end);
      const a=Math.max(start,rear), b=Math.min(end,front);
      if(b<=a) continue;
      // Dark gasket band with slim aluminium split lights below the roof.
      const x=side*half;
      pane([x,belt,a],[x,belt,b],[x,roofY,topZ(b)],[x,roofY,topZ(a)]);
      box(x,belt+.018,(a+b)/2,.08,.055,b-a,trim);
      box(x,roofY-.11,(topZ(a)+topZ(b))/2,.09,.22,topZ(b)-topZ(a),trim);
      box(x,roofY-.58,(a+b)/2,.035,.028,b-a,"#566267");
    }
    for(let i=0;i<=8;i++) {
      const z=rear+(front-rear)*i/8;
      if(side<0 && z>doorRear && z<doorFront)continue;
      pillar([side*half,belt,z],[side*roofW,roofY,topZ(z)],(i===0 || i===8) ? .12 : .085,trim);
    }
    if(side===-1){
      const hinge=new T.Group();hinge.name="boarding-door";hinge.position.set(-w/2,0,doorFront);
      group.add(hinge);foldingEntrance(hinge,panelX);
    }
    for(const z of [-3.7,-2.7,-1.7,-.7,.3,1.3,2.3]){
      box(side*w*.29,1.48,z,.60,.62,.16,"#52687d");
      box(side*w*.29,1.22,z+.16,.60,.13,.45,"#657c90");
    }
    box(side*w*.25,roofY-.16,0,.045,.045,7.3,"#c8af72");
    for(let i=0;i<6;i++)box(side*(w/2+.012),.55+i*.07,-3.99,.028,.029,.85,"#626865");
    for(const z of [-2.05,-.6,.86])box(side*(w/2+.002),.77,z,.012,.61,.012,"#aaa9a2");
    for(const z of [-3.6,-1.0,1.3,4.46])box(side*(w/2+.018),.67,z,.018,.038,.125,"#eaa14b");
    pillar([side*half,2.58,front-.27],[side*(half+.24),2.58,front-.05],.054,trim);
    box(side*(half+.24),2.43,front-.05,.16,.31,.13,trim);
    box(side*w*.36,.91,l/2+.018,w*.19,.15,.045,"#cad2d0");
    box(side*w*.34,.91,l/2+.045,w*.10,.087,.018,"#fff6d6");
    box(side*w*.43,.91,l/2+.045,.064,.083,.016,"#f7ad52");
    box(side*w*.39,.98,-l/2-.018,.20,.36,.04,trim);
    for(const [i,c] of ["#bb3733","#f6b155","#bb3733"].entries())
      box(side*w*.39,.878+i*.10,-l/2-.045,.17,.082,.017,c);
  }
  group.userData.doorSide=-1;group.userData.doorCenterZ=(doorFront+doorRear)/2;
  group.userData.handleZ=doorRear+.25;group.userData.doorLength=doorLength;
  for(const [z,top] of [[rear,rearTop],[front,frontTop]])
    pane([-half,belt,z],[half,belt,z],[roofW,roofY,top],[-roofW,roofY,top]);
  for(const side of [-1,1]) {
    pillar([side*.71,belt+.025,front+.004],[side*.22,belt+.24,front-.021],.028,trim);
    pillar([side*.43,belt+.14,front-.008],[side*.12,belt+.30,front-.027],.034,trim);
  }
  for(let i=0;i<3;i++)box(0,.95+.058*i,l/2+.012,.85,.024,.03,"#646d6a");
  for (const end of [-1,1]) box(0,bottom+.19,end*(l/2+.027),.47,.13,.035,"#e7e9e8");
  const driverX=w*.27, driverZ=front-.64, headY=2.22;
  box(driverX,headY-.40,driverZ-.21,.47,.45,.13,"#485059");
  box(driverX,headY-.70,driverZ+.02,.47,.12,.40,"#485059");
  box(driverX,headY-.11,driverZ-.23,.22,.16,.11,"#515b63");
  box(0,h+.11,-.8,1.50,.23,2.5,"#c3c7c8");
  for(let i=0;i<8;i++)box(0,h+.237,-1.60+i*.20,1.12,.025,.047,"#77817f");

  function label(text,width,height,ink,paper,font) {
    // Match canvas aspect to the physical plate, so Hangul remains square.
    const sign=document.createElement("canvas");
    sign.width=768;sign.height=Math.round(sign.width*height/width);
    const ctx=sign.getContext("2d");
    if(paper){ctx.fillStyle=paper;ctx.fillRect(0,0,sign.width,sign.height);}
    ctx.fillStyle=ink;ctx.textAlign="center";ctx.textBaseline="middle";
    let size=sign.height*.83;
    ctx.font=font+" "+size+"px sans-serif";
    size*=Math.min(1,sign.width*.98/ctx.measureText(text).width);
    ctx.font=font+" "+size+"px sans-serif";ctx.fillText(text,sign.width/2,sign.height*.53);
    const tex=new T.CanvasTexture(sign);tex.colorSpace=T.SRGBColorSpace;
    return new T.Mesh(new T.PlaneGeometry(width,height),new T.MeshBasicMaterial({map:tex,transparent:!paper,depthWrite:!!paper}));
  }
  const display=label(I18N.L(window.SCHOOL.short[0]+"  교내순환",window.SCHOOL.short[1].toUpperCase()+"  CAMPUS LOOP"),1.86,.23,"#ffc859","#1d2526","bold");
  display.name="olev-destination";display.position.set(0,roofY+.105,frontTop+.063);group.add(display);
  const brand=label((window.SCHOOL.brand||window.SCHOOL.short[1]).toUpperCase().slice(0,8),4.0,1.29,"#656a65",null,"900");
  const electric=label(I18N.L("교내 셔틀버스","CAMPUS SHUTTLE"),1.62,.24,"#254b74",null,"bold");
  const olev=label("SHUTTLE",.83,.20,"#648d38",null,"bold");
  for(const side of [-1,1]){
    for(const [plate,y,z] of [[brand,1.03,-.11],[electric,1.39,-3.75],[olev,1.17,-3.60]]){
      const decal=plate.clone();decal.rotation.y=side*Math.PI/2;
      decal.position.set(side*(w/2+.021),y,z);group.add(decal);
    }
  }
  finish(body,group);
  batch=buffers();
  append(new T.CylinderGeometry(wheel,wheel,.25,16).rotateZ(Math.PI/2),tire);
  append(new T.CylinderGeometry(wheel*.59,wheel*.59,.268,24).rotateZ(Math.PI/2),"#bcc2bc");
  for (let i=0;i<8;i++) {
    const a=i*Math.PI/4, y=wheel*.418*Math.cos(a), z=wheel*.418*Math.sin(a);
    const hole=new T.CylinderGeometry(wheel*.076,wheel*.076,.274,8);
    append(hole.rotateZ(Math.PI/2).translate(0,y,z),"#464c48");
  }
  append(new T.CylinderGeometry(wheel*.266,wheel*.266,.285,16).rotateZ(Math.PI/2),"#646b66");
  append(new T.CylinderGeometry(wheel*.151,wheel*.151,.299,14).rotateZ(Math.PI/2),"#abb1aa");
  const wheels=new T.InstancedMesh(solidGeometry(batch),mat,4);
  wheels.name="wheels"; wheels.castShadow=true; wheels.receiveShadow=true;
  wheels.boundingSphere=new T.Sphere(new T.Vector3(0,wheel,0),Math.hypot(w/2,l*.32)+wheel+.2);
  group.add(wheels); group.userData.wheelRadius=wheel;
  const driver = new T.Group();
  function driverPart(geo,color,x,y,z) {
    const mesh = new T.Mesh(geo,new T.MeshLambertMaterial({color}));
    mesh.position.set(x,y,z); driver.add(mesh);
  }
  group.userData.seat = { x:driverX, y:headY, z:driverZ };
  driverPart(new T.CapsuleGeometry(.225,.28,4,8),"#354d6a",driverX,headY-.39,driverZ);
  driverPart(new T.SphereGeometry(.197,10,7),"#f1c9a5",driverX,headY,driverZ);
  driverPart(new T.SphereGeometry(.208,10,6,0,Math.PI*2,0,Math.PI/2),"#1d1d22",driverX,headY+.025,driverZ);
  driver.name = "driver"; group.add(driver);
  return group;
};
