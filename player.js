/* player.js: 내 캐릭터, 걷기/달리기, 건물 충돌, 3인칭 카메라, 키보드/마우스/터치 입력.
   API: KRPG.player {pos, yaw, speed, setLook(obj3d)} . 캐릭터 모양은 KRPG.player.setLook 으로 바꿀 수 있다. */
(function () {
  "use strict";
  const K = window.KRPG;
  K.onBuilt(function () {
    const T = K.T, scene = K.scene, camera = K.camera, hAt = K.walkHeightAt;
    const [X0, Z0, X1, Z1] = K.bounds;

    // Original procedural character meshes: elliptical cross sections with sculpted profiles.
    // All geometry is generated locally, with no downloaded assets.
    function sculpt(rings, segments=24, colorize=null) {
      const positions=[],colors=[],indices=[];
      for(let j=0;j<rings.length;j++){
        const [y,rx,rz,cz=0]=rings[j];
        for(let i=0;i<=segments;i++){
          const a=2*Math.PI*i/segments, x=rx*Math.sin(a),z=cz+rz*Math.cos(a);
          positions.push(x,y,z);
          if(colorize){const rgb=colorize(x,y,z,a,j);colors.push(...rgb);}
        }
      }
      for(let j=0;j<rings.length-1;j++)for(let i=0;i<segments;i++){
        const a=j*(segments+1)+i,b=a+segments+1;
        indices.push(a,a+1,b,a+1,b+1,b);
      }
      const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(positions,3));
      if(colors.length)g.setAttribute("color",new T.Float32BufferAttribute(colors,3));
      g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere();return g;
    }
    const cloth=(x,y,z,a,j)=>{const k=.94+.035*Math.sin(a*5+j*1.8)+.025*Math.cos(a*11-j);return [k,k,k];};
    const shapes = {
      body: sculpt([[-.32,.01,.01],[-.30,.175,.115],[-.22,.18,.125],[-.10,.175,.125],[.03,.19,.135],[.18,.222,.15],[.31,.239,.137],[.39,.20,.11],[.43,.09,.075],[.45,.001,.001]],28,cloth),
      head: sculpt([[-.17,.001,.001,.025],[-.145,.065,.075,.025],[-.105,.098,.096,.015],[-.045,.119,.116,.004],[.025,.124,.122,-.005],[.095,.119,.112,-.013],[.145,.09,.088,-.014],[.174,.001,.001,-.015]],32),
      hair: sculpt([[-.075,.108,.105,-.025],[-.035,.126,.125,-.014],[.04,.132,.131,-.009],[.105,.123,.115,-.013],[.153,.087,.085,-.02],[.18,.001,.001,-.022]],32),
      pelvis: sculpt([[-.13,.10,.082],[-.10,.188,.109],[-.04,.213,.126],[.045,.207,.13],[.10,.175,.115],[.13,.095,.075]],20,cloth),
      legSegment: sculpt([[-.245,.001,.001],[-.225,.051,.058],[-.175,.077,.080],[-.105,.081,.084],[0,.085,.092],[.10,.093,.101],[.175,.093,.099],[.225,.058,.065],[.245,.001,.001]],20,cloth),
      sleeve: sculpt([[-.235,.001,.001],[-.21,.071,.075],[-.12,.076,.082],[.02,.085,.088],[.12,.094,.092],[.19,.079,.079],[.23,.001,.001]],20,cloth),
      cuff: sculpt([[-.205,.001,.001],[-.18,.053,.055],[-.11,.059,.063],[.015,.07,.07],[.12,.071,.071],[.17,.001,.001]],20,cloth),
      bag: sculpt([[-.23,.001,.001],[-.215,.145,.075],[-.16,.176,.095],[.12,.176,.10],[.20,.145,.082],[.235,.001,.001]],24,cloth),
      shoe: sculpt([[-.058,.001,.001,.04],[-.052,.082,.145,.035],[-.015,.084,.15,.035],[.025,.078,.132,.021],[.065,.062,.085,-.01],[.082,.001,.001,-.02]],20),
      hand: sculpt([[-.085,.001,.001],[-.07,.043,.029,.01],[-.035,.051,.035,.005],[.03,.046,.035],[.07,.037,.032],[.085,.001,.001]],16),
      detail: new T.SphereGeometry(1,12,8)
    };
    for(const g of Object.values(shapes)){if(!g.getAttribute("color")){const col=new Float32Array(g.getAttribute("position").count*3).fill(1);g.setAttribute("color",new T.BufferAttribute(col,3));}}
    const hp=shapes.hair.getAttribute("position");
    for(let i=0;i<hp.count;i++){const z=hp.getZ(i),y=hp.getY(i);if(z>.025&&y<.045)hp.setY(i,y+(.045-y)*Math.min(1,(z-.025)/.075));}
    hp.needsUpdate=true;shapes.hair.computeVertexNormals();shapes.hair.computeBoundingSphere();
    const fabrics = new Map();
    function fabric(color) {
      if (!fabrics.has(color)) fabrics.set(color, new T.MeshStandardMaterial({ color, roughness: .85, vertexColors:true }));
      return fabrics.get(color);
    }
    function part(shape, color) {
      return new T.Mesh(shapes[shape], fabric(color));
    }
    // Closed, shared trouser surface, bound to the existing rig. No external model.
    function trouserGeometry(){
      const N=24,H=12,p=[],col=[],idx=[],si=[],sw=[],weights=[];
      const add=(x,y,z,w)=>{const id=p.length/3;p.push(x,y,z);const k=.96+.022*Math.sin(x*36+z*29+y*19);col.push(k,k,k);weights.push(w);for(let i=0;i<4;i++){si.push(w[i]?.[0]||0);sw.push(w[i]?.[1]||0);}return id;};
      const blend=(a,b,t)=>{const w=new Map();for(const [id,v] of a)w.set(id,v*(1-t));for(const [id,v] of b)w.set(id,(w.get(id)||0)+v*t);return [...w].filter(x=>x[1]>1e-8);};
      const ring=(cx,y,rx,rz,w)=>Array.from({length:N},(_,i)=>{const a=i*2*Math.PI/N;return add(cx+rx*Math.sin(a),y,rz*Math.cos(a),typeof w==="function"?w(a):w);});
      const join=(top,bottom)=>{for(let i=0;i<N;i++){const j=(i+1)%N;idx.push(top[i],bottom[i],top[j],top[j],bottom[i],bottom[j]);}};
      const root=[[0,1]],waist=ring(0,.875,.169,.111,root),hip=ring(0,.81,.213,.133,root);
      const split=ring(0,.725,.218,.127,a=>{const u=Math.abs(Math.sin(a));return [[0,1-.30*u],[Math.sin(a)>=0?3:1,.30*u]];});
      const seam=[split[0]];for(let j=1;j<H;j++){const a=j*Math.PI/H;seam.push(add(0,.725-.08*Math.sin(a),.127*Math.cos(a),[[0,.72],[1,.14],[3,.14]]));}seam.push(split[H]);
      const cap=add(0,.875,0,root);for(let i=0;i<N;i++)idx.push(cap,waist[i],waist[(i+1)%N]);join(waist,hip);join(hip,split);
      for(const side of [-1,1]){
        const upper=side<0?1:3,lower=upper+1,cx=side*.115;
        const start=Array.from({length:N},(_,i)=>side<0?(i<=H?seam[i]:split[i]):(i<=H?split[i]:seam[N-i]));
        const top=ring(cx,.565,.094,.098,[[0,.22],[upper,.78]]);
        const mid=start.map((id,i)=>{const j=top[i];return add((p[3*id]+p[3*j])*.5,(p[3*id+1]+p[3*j+1])*.5,(p[3*id+2]+p[3*j+2])*.5,blend(weights[id],weights[j],.5));});
        join(start,mid);join(mid,top);let prev=top;
        for(const [y,rx,rz,w] of [[.515,.09,.096,0],[.465,.084,.09,.08],[.425,.084,.092,.31],[.385,.083,.091,.63],[.34,.078,.086,.91],[.275,.076,.085,1],[.19,.069,.074,1],[.105,.059,.065,1],[.039,.055,.060,1]]){
          const next=ring(cx,y,rx,rz,[[upper,1-w],[lower,w]]);join(prev,next);prev=next;
        }
        const end=add(cx,.039,0,[[lower,1]]);for(let i=0;i<N;i++)idx.push(end,prev[(i+1)%N],prev[i]);
      }
      const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(p,3));g.setAttribute("color",new T.Float32BufferAttribute(col,3));g.setAttribute("skinIndex",new T.Uint16BufferAttribute(si,4));g.setAttribute("skinWeight",new T.Float32BufferAttribute(sw,4));g.setIndex(idx);g.computeVertexNormals();g.computeBoundingSphere();return g;
    }
    const sharedTrousers=trouserGeometry();
    function connectTrousers(g){
      const r=g.userData,root=new T.Bone();root.name="trouser-root";r.figure.add(root);const bones=[root];
      for(let i=0;i<2;i++){const a=new T.Bone(),b=new T.Bone();a.name="trouser-thigh-"+i;b.name="trouser-shin-"+i;r.hips[i].add(a);r.knees[i].add(b);bones.push(a,b);r.hips[i].children.find(x=>x.isMesh).visible=false;r.knees[i].children.find(x=>x.isMesh).visible=false;}
      r.pelvis.visible=false;const mesh=new T.SkinnedMesh(sharedTrousers,fabric("#2b3240"));mesh.name="connected-trousers";mesh.frustumCulled=false;r.figure.add(mesh);g.updateMatrixWorld(true);mesh.bind(new T.Skeleton(bones));r.trousers=mesh;r.trouserBones=bones;
    }
    function makeStudent(jacket = "#1a5fb4", options = {}) {
      const g = new T.Group();
      const body = part("body", jacket); body.position.y = 1.0; body.scale.set(1, 1.18, 1);
      const head = part("head", "#f1c9a5"); head.position.y = 1.65; head.scale.set(1,1,1);
      const hair = part("hair", "#1d1d22"); hair.position.y = 1.69; hair.scale.set(1,1,1);
      const legL = new T.Group(); legL.name="left-hip-pivot"; legL.position.set(-.115, .75, 0);
      const hip = new T.Group(); hip.name = "hip"; hip.position.y = 0;
      const thigh = part("legSegment", "#2b3240"); thigh.position.y = -.175;
      const knee = new T.Group(); knee.name = "knee"; knee.position.y = -.35;
      const shin=thigh.clone(); shin.scale.set(.86,1,.86); knee.add(shin);
      const ankle=new T.Group();ankle.name="ankle";ankle.position.y=-.35;
      const shoe=part("shoe","#26292e");shoe.position.set(0,0,.035);ankle.add(shoe);knee.add(ankle);
      hip.add(thigh, knee); legL.add(hip);
      const legR = legL.clone(); legR.name="right-hip-pivot";legR.position.x = .115;
      const bag = part("bag", "#e8e3d5"); bag.position.set(0, 1.08, -.23);
      const armL = new T.Group();
      armL.position.set(-.245, 1.39, 0); armL.rotation.order = "YXZ";
      const sleeve = part("sleeve", jacket); sleeve.position.y = -.19;
      const elbow = new T.Group(); elbow.name = "elbow"; elbow.position.y = -.38;
      const cuff = part("cuff", jacket); cuff.position.y = -.14;
      const hand = part("hand", "#f1c9a5"); hand.name = "fist"; hand.position.y = -.36;
      elbow.add(cuff, hand); armL.add(sleeve, elbow);
      const armR = armL.clone(); armR.position.x = -armL.position.x;
      // 미터 단위 지도에서 발바닥이 y=0이고 머리카락 끝까지 1.75m인 기본 학생.
      g.scale.setScalar(1.75 / (hair.position.y + .18));
      const torso = new T.Group();
      const neck = new T.Mesh(new T.CylinderGeometry(.065,.075,.16,8),fabric("#f1c9a5")); neck.position.y=1.50;neck.geometry.setAttribute("color",new T.BufferAttribute(new Float32Array(neck.geometry.getAttribute("position").count*3).fill(1),3));
      torso.add(body, neck, head, hair, bag, armL, armR);
      function detail(parent,color,x,y,z,sx,sy,sz){
        const mesh=part("detail",color);mesh.position.set(x,y,z);mesh.scale.set(sx,sy,sz);parent.add(mesh);return mesh;
      }
      // Face: eyes, brows, nose bridge, mouth, ears and jaw silhouette.
      for(const side of [-1,1]){
        detail(torso,"#e2b592",side*.12,1.65,-.002,.025,.047,.022);
        detail(torso,"#eee6db",side*.048,1.666,.108,.026,.011,.009);
        detail(torso,"#302923",side*.048,1.666,.116,.011,.010,.005);
        detail(torso,"#292329",side*.048,1.692,.109,.031,.007,.007);
      }
      detail(torso,"#e6b895",0,1.63,.124,.023,.035,.025);
      detail(torso,"#99645c",0,1.586,.105,.033,.007,.006);
      // Jacket zipper, collar, belt and bag straps remain readable from chase camera.
      detail(torso,"#c4cbd0",0,1.10,.145,.008,.245,.009);
      for(const side of [-1,1]){
        const strap=detail(torso,"#353b40",side*.155,1.13,.116,.026,.265,.018);
        strap.rotation.z=-side*.07;
        detail(torso,"#25384d",side*.115,.94,.128,.050,.014,.009);
      }
      detail(torso,"#252c34",0,.755,.015,.177,.052,.118);
      detail(torso,"#d4d8d9",-.10,1.28,.139,.035,.023,.010);
      const pelvis=part("pelvis","#2b3240");pelvis.name="pelvis";pelvis.position.y=.75;
      const figure = new T.Group(); figure.add(pelvis,torso, legL, legR); g.add(figure);
      g.userData = { legL, legR, body, bag, armL, armR, torso, figure,
        hips: [hip, legR.getObjectByName("hip")], knees: [knee, legR.getObjectByName("knee")], ankles:[ankle,legR.getObjectByName("ankle")], pelvis, rigVersion:2, legRestY:.75, hipRestY:0, legLink:.35,
        elbowL: elbow, elbowR: armR.getObjectByName("elbow") };
      if(!options.instanced)connectTrousers(g);
      g.traverse(o => { if (o.isMesh) o.castShadow = true; });
      return g;
    }
    K.makeStudent = makeStudent;
    // All poses use the pelvis at .75m, never a pivot below the hip.
    // Preserve the public rig names consumed by vehicles, combat and network peers.
    K.resetHumanPose = mesh => {
      const r=mesh.userData;if(r?.rigVersion!==2)return false;
      r.figure.position.set(0,0,0);r.torso.position.set(0,0,0);r.torso.rotation.set(0,0,0);
      r.body.position.y=1;r.body.scale.y=1.18;
      for(const [i,leg] of [r.legL,r.legR].entries()){
        leg.position.set(i?.115:-.115,r.legRestY,0);leg.rotation.set(0,0,0);
        r.hips[i].position.set(0,0,0);r.hips[i].rotation.set(0,0,0);
        r.knees[i].rotation.set(0,0,0);r.ankles[i].rotation.set(0,0,0);
      }
      return true;
    };
    // Pivot the torso at the waist while retaining the original absolute mesh coordinates.
    function leanAtWaist(r,pitch,twist=0){
      r.torso.rotation.set(pitch,twist,0,"YXZ");
      r.torso.position.set(0,.75*(1-Math.cos(pitch)),-.75*Math.sin(pitch));
      r.torso.position.x=r.torso.position.z*Math.sin(twist);
      r.torso.position.z*=Math.cos(twist);
    }
    K.humanSeatPose=(mesh,knee,stride=0)=>{
      if(!K.resetHumanPose(mesh))return false;
      const r=mesh.userData,t=Math.max(0,Math.min(1,knee/1.2));
      r.figure.position.y=-.36*t;
      r.legL.rotation.x=-1.05*t+stride;r.legR.rotation.x=-1.05*t-stride;
      for(let i=0;i<2;i++){r.knees[i].rotation.x=1.35*t;r.ankles[i].rotation.x=-(i?r.legR:r.legL).rotation.x-r.knees[i].rotation.x;}
      leanAtWaist(r,.10*t);return true;
    };
    // Two-link leg IK, with alternating stance/swing phases and ankle counterrotation.
    // The root remains at the simulation position; the existing fast traversal speeds
    // are unchanged. This reduces float/sliding but is not world-space foot locking.
    K.humanGait = (mesh, phase, run, air, amount) => {
      if(!K.resetHumanPose(mesh))return;
      const r=mesh.userData,m=Math.max(0,Math.min(1,amount)),s=Math.sin(phase);
      const L=r.legLink,reach=2*L-.002,stride=(run?.28:.19)*m;
      const lower=(run?.073:.041)*m;
      r.figure.position.y=-lower+ .012*m*(1-Math.abs(Math.cos(phase)));
      leanAtWaist(r,(run?.14:.035)*m,.045*s*m);
      for(let i=0;i<2;i++){
        const cycle=((phase/(Math.PI*2)+i*.5)%1+1)%1;
        const stance=cycle<.58,u=stance?cycle/.58:(cycle-.58)/.42;
        const t=stance?u:u*u*(3-2*u);
        const z=stride*(stance?1-2*t:-1+2*t);
        const lift=stance?0:Math.sin(Math.PI*u)*(run?.155:.09)*m;
        const down=Math.max(.12,.75+r.figure.position.y-.058-lift);
        const d=Math.min(reach,Math.hypot(z,down));
        const thigh=-Math.atan2(z,down)-Math.acos(Math.max(-1,Math.min(1,d/(2*L))));
        const knee=2*Math.acos(Math.max(-1,Math.min(1,d/(2*L))));
        const leg=i?r.legR:r.legL;leg.rotation.x=thigh;
        r.knees[i].rotation.x=knee;
        r.ankles[i].rotation.x=-thigh-knee+(stance?0:.12*Math.sin(Math.PI*u)*m);
      }
      // Arms counter-swing with the legs, relaxed at idle.
      r.armL.rotation.x=.58*s*m*(run?1.1:.72);r.armR.rotation.x=-r.armL.rotation.x;
      r.elbowL.rotation.x=r.elbowR.rotation.x=-(run?.85:.22)*m;
      r.armL.rotation.z=.04;r.armR.rotation.z=-.04;
      if(air){r.figure.position.y=0;r.legL.rotation.x=-.48;r.legR.rotation.x=-.22;r.knees[0].rotation.x=.84;r.knees[1].rotation.x=.55;
        r.ankles[0].rotation.x=-.36;r.ankles[1].rotation.x=-.33;leanAtWaist(r,.10);r.armL.rotation.x=-.40;r.armR.rotation.x=-.28;r.elbowL.rotation.x=r.elbowR.rotation.x=-.65;}
    };
    K.setStudentJacket = (mesh, color) => {
      const previous = mesh.userData.body?.material;
      if (!previous) return null;
      const next = color.isMaterial ? color : fabric(color);
      mesh.traverse(part => { if (part.material === previous) part.material = next; });
      return previous;
    };

    // 시작 자리와 바라보는 쪽은 school.js(SCHOOL.start, SCHOOL.yaw). 좌표는 tools/site.json origin 기준 미터
    const START_YAW = window.SCHOOL.yaw, SAVE = window.SCHOOL.id + ".pos";
    const P = K.player = { pos: new T.Vector3(window.SCHOOL.start[0], 0, window.SCHOOL.start[1]), yaw: START_YAW, speed: 0, run: false, mesh: null, cam: { yaw: START_YAW + Math.PI, pitch: .3, dist: 14 } };
    P.setLook = obj => { if (P.mesh) scene.remove(P.mesh); P.mesh = obj; scene.add(obj); };
    P.setLook(makeStudent());
    function openWater(x, z) {
      if (K.waterAt(x, z) == null) return false;
      const path = K.roadAt(x, z);
      return !(path?.bridge || path?.waterCrossing);
    }
    const strandedIsland = (x, z) => {
      const island = K.waterIslandAt(x, z);
      if (!island || K.accessibleWaterIslands.has(island)) return false;
      const path = K.roadAt(x, z);
      return !(path?.bridge || path?.waterCrossing);
    };
    const blocked = (x, z, allowWater = false) => x < X0 + 2 || x > X1 - 2 || z < Z0 + 2 || z > Z1 - 2 ||
      !!K.buildingAt(x, z, true) || (!allowWater && openWater(x, z));
    P.blocked = blocked;
    function findLanding(x0, z0, obstruction = blocked) {
      if (!obstruction(x0, z0) && !strandedIsland(x0, z0)) return [x0, z0];
      let landing;
      for (let radius = 2; radius <= 250 && !landing; radius += 2) {
        for (let i = 0; i < 32; i++) {
          const angle = i * Math.PI / 16;
          const x = x0 + radius * Math.cos(angle), z = z0 + radius * Math.sin(angle);
          if (!obstruction(x, z) && !strandedIsland(x, z)) { landing = [x, z]; break; }
        }
      }
      return landing;
    }
    const spawn = findLanding(P.pos.x, P.pos.z) || [P.pos.x, P.pos.z];
    let checkSpawn = true;
    let jumpHeight = 0, jumpVelocity = 0;
    const resetJump = () => { jumpHeight = 0; jumpVelocity = 0; };
    Object.defineProperty(P, "jumping", { get: () => jumpHeight > 0 || jumpVelocity > 0 });
    P.respawn = () => {
      resetJump();
      P.pos.set(spawn[0], hAt(...spawn), spawn[1]);
      P.yaw = START_YAW; P.cam.yaw = START_YAW + Math.PI; P.speed = 0;
      checkSpawn = true;
    };
    P.respawn();
    try {
      const area=new URLSearchParams(location.search).get("area");
      const s = (area && Object.hasOwn(K.D.districtStarts||{},area) && K.D.districtStarts[area])
        || JSON.parse(localStorage.getItem(SAVE));
      if (s && s.x > X0 && s.x < X1 && s.z > Z0 && s.z < Z1) {
        const [x, z] = findLanding(s.x, s.z) || spawn;
        P.pos.set(x, hAt(x, z), z);
        P.yaw = Number.isFinite(s.yaw) ? s.yaw : START_YAW; P.cam.yaw = P.yaw + Math.PI;
      }
    } catch (e) {}

    /* 입력 */
    const keys = {};
    // Retain direction changes between rendered frames, including a complete tap.
    let footInput = { x: 0, z: 0, run: false };
    const changes = [];
    function readInput() {
      return {
        x: (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + sv.x,
        z: (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0) + sv.y,
        run: !!(keys.ShiftLeft || keys.ShiftRight || Math.hypot(sv.x, sv.y) > .95)
      };
    }
    function recordInput(time) {
      const input = readInput(), last = changes[changes.length - 1] || footInput;
      if (last.x !== input.x || last.z !== input.z || last.run !== input.run) changes.push({ ...input, time });
    }
    const card = document.getElementById("card");
    const fleetKeys = {Space:"lift", ControlLeft:"boost", ControlRight:"boost", KeyR:"roof"};
    function punch() { if (card.hidden && !document.querySelector("dialog[open]")) K.combat.punch(); }
    function interact() {
      if(P.jumping || document.querySelector("dialog[open]")) return;
      if(K.waterbirds?.possessed){ if(card.hidden) K.waterbirds.beginSiege(); else K.emit("close"); }
      else if(card.hidden && !K.combat.down && !K.combat.recovering &&
        (K.vehicles?.starterNearby?.() || (K.vehicles?.active && K.vehicles.active.type!=="shuttle")) &&
        K.vehicles.interact()) return;
      else K.emit("act");
    }
    addEventListener("keydown", e => {
      if (e.target.matches?.("input, textarea, select, [contenteditable=true]") || document.querySelector("dialog[open]")) return;
      if (e.code === "Escape") return K.emit("close");
      if (e.code === "Space" && card.hidden && K.vehicles.active) e.preventDefault();
      else if (e.code === "Space" && card.hidden && !document.querySelector("dialog[open]")) {
        e.preventDefault();
        if (!e.repeat && !P.jumping && !K.vehicles.transition && !K.combat.down && !K.combat.recovering && !K.waterbirds?.possessed) jumpVelocity = 5.2;
        return;
      }
      else if ((e.code === "Enter" || e.code === "Space") && e.target.closest?.("button, a")) return;
      keys[e.code] = true;
      if (e.repeat) return;
      if (card.hidden && K.vehicles.active && fleetKeys[e.code]) K.vehicles.setSpecial(fleetKeys[e.code],true);
      recordInput(e.timeStamp);
      if (e.code === "KeyE" || e.code === "Enter") interact();
      if (e.code === "KeyF") punch();
    });
    addEventListener("keyup", e => {
      keys[e.code] = false;
      const control = fleetKeys[e.code];
      if (control && !(control === "boost" && (keys.ControlLeft || keys.ControlRight))) K.vehicles.setSpecial(control,false);
      recordInput(e.timeStamp);
    });
    const cv = K.renderer.domElement; let drag = null, freeLook = 0;
    cv.addEventListener("pointerdown", e => {
      if (e.pointerType === "touch" || e.button !== 0) return;
      drag = { x: e.clientX, y: e.clientY, distance: 0, id: e.pointerId };
      cv.setPointerCapture(e.pointerId);
    });
    cv.addEventListener("pointermove", e => {
      if (drag?.id !== e.pointerId) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag.distance += Math.hypot(dx, dy); drag.x = e.clientX; drag.y = e.clientY;
      P.cam.yaw -= dx * .005; P.cam.pitch = Math.max(.05, Math.min(1.35, P.cam.pitch + dy * .004));
      if (drag.distance > 5) freeLook = 2;
    });
    cv.addEventListener("pointerup", e => {
      if (drag?.id !== e.pointerId) return;
      if (drag.distance <= 5) punch();
      drag = null;
    });
    cv.addEventListener("lostpointercapture", () => { drag = null; });
    cv.addEventListener("wheel", e => { P.cam.dist = Math.max(4, Math.min(120, P.cam.dist * (e.deltaY > 0 ? 1.1 : .9))); }, { passive: true });
    // 터치: 왼쪽 막대로 걷기, 화면 오른쪽 끌기로 시점, 두 손가락 벌리기로 확대
    const stick = document.getElementById("stick"), knob = stick.firstElementChild; let sv = { x: 0, y: 0 }, sid = null;
    const touchy = matchMedia("(pointer:coarse)").matches || K.mobile;
    const strike = document.getElementById("b-punch");
    let touchBrake = false;
    if (touchy) { stick.hidden = false; document.getElementById("b-act").hidden = false; strike.hidden = false; }
    strike.addEventListener("pointerdown", e => {
      if (K.vehicles.active) { touchBrake = true; strike.setPointerCapture(e.pointerId); }
    });
    strike.addEventListener("lostpointercapture", () => { touchBrake = false; });
    strike.addEventListener("click", punch);
    for (const button of document.querySelectorAll("[data-fleet]")) {
      const control = button.dataset.fleet;
      if (control === "roof") {
        button.addEventListener("click", () => K.vehicles.setSpecial(control,true));
      } else {
        button.addEventListener("pointerdown", e => {
          button.setPointerCapture(e.pointerId); K.vehicles.setSpecial(control,true);
        });
        button.addEventListener("lostpointercapture", () => K.vehicles.setSpecial(control,false));
      }
    }
    document.getElementById("b-act").addEventListener("click", interact);
    stick.addEventListener("pointerdown", e => { if (sid !== null) return; sid = e.pointerId; stick.setPointerCapture(sid); mv(e); });
    stick.addEventListener("pointermove", e => { if (e.pointerId === sid) mv(e); });
    function resetStick() { sid = null; sv = { x: 0, y: 0 }; knob.style.transform = ""; }
    function releaseStick(e) {
      if (e.pointerId !== sid) return;
      resetStick(); recordInput(e.timeStamp);
    }
    for (const event of ["pointerup", "pointercancel", "lostpointercapture"]) stick.addEventListener(event, releaseStick);
    function mv(e) { const r = stick.getBoundingClientRect(); let x = (e.clientX - r.left - r.width / 2) / (r.width / 2), y = (e.clientY - r.top - r.height / 2) / (r.height / 2); const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } sv = { x, y }; recordInput(e.timeStamp); knob.style.transform = `translate(${x * 40}px,${y * 40}px)`; }
    const tp = new Map(); let pinch = 0;
    cv.addEventListener("touchstart", e => { for (const t of e.changedTouches) tp.set(t.identifier, { x: t.clientX, y: t.clientY }); if (tp.size === 2) { const [a, b] = [...tp.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); } }, { passive: true });
    cv.addEventListener("touchmove", e => {
      if (tp.size === 2) { for (const t of e.changedTouches) tp.set(t.identifier, { x: t.clientX, y: t.clientY }); const [a, b] = [...tp.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) P.cam.dist = Math.max(4, Math.min(120, P.cam.dist * pinch / d)); pinch = d; return; }
      freeLook = 2;
      for (const t of e.changedTouches) { const o = tp.get(t.identifier); if (!o) continue; P.cam.yaw -= (t.clientX - o.x) * .006; P.cam.pitch = Math.max(.05, Math.min(1.35, P.cam.pitch + (t.clientY - o.y) * .004)); tp.set(t.identifier, { x: t.clientX, y: t.clientY }); }
    }, { passive: true });
    function endTouch(e) { for (const t of e.changedTouches) tp.delete(t.identifier); pinch = 0; }
    cv.addEventListener("touchend", endTouch, { passive: true });
    cv.addEventListener("touchcancel", endTouch, { passive: true });
    function clearInput() {
      for (const code of Object.keys(keys)) delete keys[code];
      K.vehicles?.setSpecial("lift",false); K.vehicles?.setSpecial("boost",false);
      resetStick(); touchBrake = false; tp.clear(); pinch = 0; drag = null;
      changes.length = 0; footInput = readInput();
    }
    P.clearInput=clearInput;
    addEventListener("blur", clearInput);
    document.addEventListener("visibilitychange", () => { if (document.hidden) clearInput(); });

    /* 이동 + 충돌(건물 바닥 다각형 안으로 못 들어감, 축별로 미끄러지기) */
    let walkT = 0, gaitAmount = 0, saveT = 0, doorView = 0, doorDistance = 5, camSmooth = null;
    // 나무 잎과 랜드마크(정문, 탑)가 카메라를 가리면 앞으로 당긴다. 나무는 6m 칸 격자로, 랜드마크는 광선으로 4프레임마다 본다
    let occT = 0, occD = Infinity, treeGrid = null;
    const occRay = new T.Raycaster(), occO = new T.Vector3(), occV = new T.Vector3();
    function occlusion(fx, fy, fz, yaw, pitch, dist) {
      const ch = Math.cos(pitch), dx = Math.sin(yaw) * ch, dz = Math.cos(yaw) * ch, dy = Math.sin(pitch);
      let best = Infinity;
      if (K.trees?.points?.length) {
        if (!treeGrid) {
          treeGrid = new Map();
          for (const t of K.trees.points) { const k = Math.floor(t[0] / 6) + "," + Math.floor(t[1] / 6); if (!treeGrid.has(k)) treeGrid.set(k, []); treeGrid.get(k).push([t[0], K.hAt(t[0], t[1]) + 4 * t[2], t[1], 2.4 * 1.2 * t[2] + .5]); }
        }
        for (let d = 1.5; d < dist && d < best; d += 1) {
          const x = fx + dx * d, y = fy + dy * d, z = fz + dz * d, gx = Math.floor(x / 6), gz = Math.floor(z / 6);
          for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const t of treeGrid.get((gx + i) + "," + (gz + j)) || []) if ((x - t[0]) ** 2 + (y - t[1]) ** 2 * .6 + (z - t[2]) ** 2 < t[3] * t[3]) best = Math.min(best, d);
        }
      }
      const L = K.campusLandmarks;
      const near = (L?.list || []).filter(m => Math.hypot(m.x - fx, m.z - fz) < dist + m.r + 10);
      if (L?.mesh && near.length) {  // 가까운 랜드마크가 있을 때만. 가운데와 양옆(카메라 화면 폭) 세 줄
        const objs = [L.mesh]; for (const m of near) if (m.model) objs.push(m.model);
        const sx = Math.cos(yaw) * 1.4, sz = -Math.sin(yaw) * 1.4;
        for (const k of [0, 1, -1]) {
          occRay.set(occO.set(fx + sx * k * .3, fy, fz + sz * k * .3), occV.set(dx + sx * k / dist, dy, dz + sz * k / dist).normalize()); occRay.far = dist;
          const hit = occRay.intersectObjects(objs, true)[0]; if (hit) best = Math.min(best, hit.distance);
        }
      }
      return best === Infinity ? Infinity : Math.max(1.8, best - 1);
    }
    const footBlocked = (x, z) => blocked(x, z, !!K.waterbirds?.possessed) || K.vehicles.occupiedAt(x, z);
    function walk(input, seconds) {
      const length = Math.hypot(input.x, input.z);
      if (length <= .05 || seconds <= 0) return;
      const c = Math.cos(P.cam.yaw), s = Math.sin(P.cam.yaw);
      const dx = (input.x * c + input.z * s) / Math.max(1, length);
      const dz = (-input.x * s + input.z * c) / Math.max(1, length);
      // Walking stays just below a charging duck (7.6 m/s).
      const speed = (K.waterbirds?.possessed ? (openWater(P.pos.x,P.pos.z) ? 3.5 : input.run ? 7 : 4) : input.run ? 14 : 7.5) * (K.speedMul || 1);
      const oldX = P.pos.x, oldZ = P.pos.z;
      const nx = oldX + dx * speed * seconds, nz = oldZ + dz * speed * seconds;
      if (!footBlocked(nx, nz)) { P.pos.x = nx; P.pos.z = nz; }
      else if (nx !== oldX && !footBlocked(nx, oldZ)) P.pos.x = nx;
      else if (nz !== oldZ && !footBlocked(oldX, nz)) P.pos.z = nz;
      const angle = Math.atan2(dx, dz) - P.yaw;
      P.yaw += Math.atan2(Math.sin(angle), Math.cos(angle)) * Math.min(1, seconds * 12);
      const distance = Math.hypot(P.pos.x - oldX, P.pos.z - oldZ);
      P.speed = distance / seconds; walkT += Math.min(distance * 1.6, seconds * (input.run ? 11.4 : 8.4));
    }
    function walkFrame(dt, end, wallDt) {
      if (wallDt <= 0) return;
      // A long stall caps simulation time. Keep each input's share of the interval.
      const secondsPerMs = dt / (wallDt * 1000);
      let from = end - wallDt * 1000, used = 0;
      for (const change of changes) {
        if (change.time > end) break;
        const until = Math.max(from, change.time);
        walk(footInput, (until - from) * secondsPerMs);
        from = until; footInput = change; used++;
      }
      if (used) changes.splice(0, used);
      walk(footInput, (end - from) * secondsPerMs);
    }
    K.onFrame((dt, end = performance.now(), wallDt = dt) => {
      if (checkSpawn) {
        checkSpawn = false;
        if (K.vehicles.occupiedAt(P.pos.x, P.pos.z)) {
          const [x, z] = findLanding(P.pos.x, P.pos.z, footBlocked) || spawn;
          P.pos.set(x, hAt(x, z), z);
        }
      }
      const input = readInput();
      P.run = input.run;
      const entry = K.vehicles.transition;
      const vehicle = K.vehicles.active, driving = !!vehicle;
      freeLook = Math.max(0, freeLook - dt);
      K.vehicles.update(dt);
      if (entry || driving || K.combat.down || K.combat.recovering || K.waterbirds?.possessed) resetJump();
      if (entry || driving || K.combat.down || K.combat.recovering) {
        changes.length = 0; footInput = input;
      }
      if (entry) {
        walkT = 0;
      } else if (driving) {
        const clamp = v => Math.max(-1, Math.min(1, v));
        K.vehicles.drive(dt, clamp(input.x), clamp(-input.z), (keys.Space && vehicle.modelId !== "roadster") || touchBrake);
        if (!freeLook && !drag && Math.abs(P.speed) > 1) {
          const delta = P.yaw + Math.PI - P.cam.yaw;
          P.cam.yaw += Math.atan2(Math.sin(delta), Math.cos(delta)) * Math.min(1, dt * 3);
        }
      } else {
        P.speed = 0;
        // 학교 파일이 탈것(K.boat 등)을 붙이면 걷기 대신 그것을 움직인다(해양대 배)
        if (K.boat?.active) { changes.length=0;footInput=input; K.boat.drive(dt, input); } else if (!K.combat.down && !K.combat.recovering) walkFrame(dt, end, wallDt);
        gaitAmount += ((P.speed>.1?1:0)-gaitAmount)*(1-Math.exp(-dt*12));
      }
      if (!entry) {
        if (!driving) {
          if (P.jumping) {
            jumpHeight += jumpVelocity * dt - 0.5 * 12.5 * dt * dt;
            jumpVelocity -= 12.5 * dt;
            if (jumpHeight <= 0 && jumpVelocity <= 0) resetJump();
          }
          P.pos.y = K.boat?.active ? K.boat.y() : K.waterbirds?.possessed && openWater(P.pos.x,P.pos.z) ? K.waterAt(P.pos.x,P.pos.z) : hAt(P.pos.x, P.pos.z) + jumpHeight;
        }
        const m = P.mesh;
        m.visible = !K.vehicles.active && !K.waterbirds?.possessed; m.position.copy(P.pos); m.rotation.y = P.yaw;
        P.gaitPhase=walkT;P.gaitAmount=gaitAmount;
      }
      // Frame the open doorway and both characters, then ease back to the chase camera.
      const cp = P.cam, subject = entry?.vehicle || vehicle;
      doorView += ((entry ? 1 : 0) - doorView) * Math.min(1, dt * 4);
      if (entry && !drag && !tp.size && !freeLook) {
        const delta = subject.yaw + entry.side * 1.0 - cp.yaw;
        cp.yaw += Math.atan2(Math.sin(delta), Math.cos(delta)) * Math.min(1, dt * 5);
      }
      const blend = doorView;
      const wide = driving ? Math.max(cp.dist, vehicle.spec.length + 4) : cp.dist;
      if (entry) doorDistance = subject.spec.width + (entry.exiting ? 6.8 : 3.2);
      const dist = wide + (doorDistance - wide) * blend;
      const pitch = cp.pitch + (.24 - cp.pitch) * blend;
      const focusX = P.pos.x + ((subject?.x ?? P.pos.x) - P.pos.x) * .35 * blend;
      const focusZ = P.pos.z + ((subject?.z ?? P.pos.z) - P.pos.z) * .35 * blend;
      const focusY = P.pos.y + (driving ? vehicle.spec.height * .8 : K.waterbirds?.possessed ? .65 : 1.5) - .48 * blend;
      // 카메라와 캐릭터 사이에 건물이 끼면 카메라를 앞으로 당긴다(벽 속에서 시작하거나 건물 안이 보이지 않게)
      let camDist = dist;
      if (!entry && K.buildingAt) {
        const ch = Math.cos(pitch), sp = Math.sin(pitch);
        for (let d = 2; d < dist; d += 1.5) {
          const B = K.buildingAt(focusX + Math.sin(cp.yaw) * ch * d, focusZ + Math.cos(cp.yaw) * ch * d);
          if (B && focusY + sp * d < B.top + .5 && !B.b?.thin) { camDist = Math.max(2.2, d - 1.2); break; }
        }
      }
      if (entry || driving) occD = Infinity; else if ((occT++ & 3) === 0) occD = occlusion(focusX, focusY, focusZ, cp.yaw, pitch, dist);
      camDist = Math.min(camDist, occD);
      camSmooth = camSmooth == null ? camDist : camDist < camSmooth ? camDist : camSmooth + (camDist - camSmooth) * Math.min(1, dt * 3);
      const hd = Math.cos(pitch) * camSmooth;
      const cx = focusX + Math.sin(cp.yaw) * hd, cz = focusZ + Math.cos(cp.yaw) * hd;
      let cyy = focusY + .1 + Math.sin(pitch) * camSmooth;
      cyy = Math.max(cyy, hAt(cx, cz) + 1.2);
      camera.position.set(cx, cyy, cz); camera.lookAt(focusX, focusY, focusZ);
      K.followShadow(P.pos.x, P.pos.z);
      if (!entry && !K.combat.down && !K.waterbirds?.possessed && !K.boat?.active && (saveT += dt) > 3) { saveT = 0; try { localStorage.setItem(SAVE, JSON.stringify({ x: +P.pos.x.toFixed(1), z: +P.pos.z.toFixed(1), yaw: +P.yaw.toFixed(2) })); } catch (e) {} }
    });
  });

  /* 아주 작은 이벤트 버스 */
  const L = {};
  K.on = (n, f) => (L[n] = L[n] || []).push(f);
  K.emit = (n, a) => (L[n] || []).forEach(f => { try { f(a); } catch (e) { console.error(e); } });
})();
