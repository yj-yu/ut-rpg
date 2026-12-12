/* 캐릭터 꾸미기와 캐릭터 묶음(character kit).
   - 플레이어, 멀티 상대, 가까운 보행자, 경찰, 셔틀 승객을 같은 스켈레탈 캐릭터로 그린다.
   - 부품식: 체형(뼈대와 동작 파일 하나) + 헤어, 상의, 하의, 신발 부품 넷 + 부위별 색. 목록은 avatar-assets/manifest.json.
     새 옷 = 같은 뼈대 GLB에서 tools/avatar_pack.mjs로 부품을 뽑아 manifest에 더하면 끝(코드 수정 없음).
     학교 전용 부품이나 추천 조합은 SCHOOL.avatar = {parts:[...], presets:[...]} 또는 K.avatar.register.
   - 처음 들어온 사람은 꾸미기 창이 먼저 열리고, 고른 모습은 이 기기에 저장되어 다음에도 그대로다.
   - 기존 관절 리그(K.makeStudent)는 충돌, 차 타기, 주먹 판정용으로 그대로 두고 보이는 몸만 바꾼다.
   - 거리와 개수 예산 안에서만 입히고, 먼 보행자는 기존 인스턴스 군중 그대로(그리기 호출 예산).
   - 먼 사람, 인원 한도를 넘는 사람은 새 캐릭터를 한 자세로 구운 InstancedMesh로 그린다(예전 인형은 보이지 않는 뼈대로만 남음). 원본 Quaternius CC0, 로더는 three.js r160 GLTFLoader(MIT). */
(function(){
 "use strict";
 const K=window.KRPG, T=window.THREE, L=(ko,en)=>window.I18N?.L(ko,en)||ko;
 if(!K||!T?.GLTFLoader)return;
 const SCRIPT_URL=new URL(document.currentScript.src), ROOT=new URL("./avatar-assets/",SCRIPT_URL);
 const ASSET_VERSION=SCRIPT_URL.searchParams.get("v");
 // 같은 주소(github.io)를 쓰는 다른 세계와 저장을 나누려면 SCHOOL.avatar.key
 const KEY=window.SCHOOL?.avatar?.key||"etaverse.avatar.v1", INTRO=KEY==="etaverse.avatar.v1"?"etaverse.avatar.intro":KEY+".intro";
 const PARTS=["head","top","legs","feet"], COLORS=["hair","top","bottom","shoes","skin"];
 const colorOfPart={head:"hair",top:"top",legs:"bottom",feet:"shoes"};
 const names={head:["얼굴","Head"],top:["상의","Top"],legs:["하의","Bottoms"],feet:["신발","Shoes"],hair:["머리 색","Hair color"],bottom:["하의 색","Bottoms color"],shoes:["신발 색","Shoe color"],skin:["피부","Skin"],topc:["상의 색","Top color"]};
 const SWATCH={
  hair:["#1d1b1a","#3a2618","#4a3b33","#6b4426","#6a2d3a","#b18a53","#d9c27a","#8a8a8a","#b2443a","#5a6fb5"],
  top:["#f2f2f2","#2b2f36","#1a5fb4","#2f7d5b","#c0392b","#e9a23b","#8e5ab5","#d47fa6"],
  bottom:["#1f2430","#344b5e","#5d5a52","#7a6a55","#d8d2c4","#3c4a3a","#6b2d2d","#9aa7b8"],
  shoes:["#f2f2f2","#1d1d1d","#6b4426","#c0392b","#1a5fb4","#7a7a7a","#e9a23b","#2f7d5b"],
  skin:["#f6d7bd","#f1c9a5","#e0b48d","#cead87","#b98d66","#9c7150","#7a5238","#5b3a28"]
 };
 // 학교(세계)마다 다른 시대 옷차림: SCHOOL.avatar = {far(look)->{top,legs,feet} 먼 캐릭터 색, everyday, outfits, presets, replacePresets, start, swatch, crowd:{hats,back,outer,faces,hair,skin}, seed(raw,h,seed), lookFor(rig), material(mat,info), varsity}
 const AV=()=>window.SCHOOL?.avatar||{};
 const hash=s=>{let h=2166136261;for(const c of String(s)){h^=c.charCodeAt(0);h=Math.imul(h,16777619)>>>0;}return h;};
 const qs=new URLSearchParams(location.search);
 // 조금 더 귀엽게: 머리를 살짝 키우고 팔을 조금 굵게(뼈 크기만 바꿔 옷 부품과 동작은 그대로 맞는다).
 // 각진 면은 smooth()가 둥글게 비춘다. ?avatarprop=real 이면 원본 그대로.
 const V=(x,y,z)=>new T.Vector3(x,y??x,z??x);
 // FootL/R are independent targets. Scaling the thigh displaces the shin by 5–6 cm.
 const PROP=qs.get("avatarprop")==="real"?null:[[/^Head$/,V(1.28)],[/^UpperArm[LR]$/,V(1.12,1,1.12)]];
 const reshape=inst=>{for(const [b,v] of inst.shape)b.scale.copy(v);};
 // Body-specific stride lengths from KAIST, capped at game traversal speeds.
 const gaitRate=(inst,clip,v,lo,hi)=>{const f=inst?.body==="f",run=clip==="run",nat=run?(f?2.23:2.75):(f?.94:1.16),top=run?1.5:1.45,amp=1+(top-1)*Math.min(1,Math.max(0,(v-nat)/(nat*(run?3:2))));if(inst)inst.strideAmp=amp;return Math.min(hi,Math.max(lo,v/(nat*amp)));};
 const tick=(inst,dt)=>{restoreSeat(inst);restoreStride(inst);inst.mixer.update(dt);reshape(inst);stride(inst,dt);hatHair(inst);outerShell(inst);};

 /* ---------- 목록 ---------- */
 const bodies=new Map(),parts=new Map(),presets=new Map();let order=[],everyday=null,unlocks={};
 // 특별한 옷은 레벨로 열린다(manifest unlocks: 옷 이름 -> 레벨). 꾸미기 자체가 모으는 재미가 되게.
 const allOpen=new URLSearchParams(location.search).get("avatarall")==="1";
 const needOf=p=>unlocks[p?.outfit]||0, level=()=>K.rpg?.level?.()||1, locked=p=>!allOpen&&needOf(p)>level();
 let clipNames={idle:"Idle",walk:"Walk",run:"Run",interact:"Interact",death:"Death"};
 const url=f=>{
  const asset=new URL(f,ROOT);
  // Match the Pages script revision for bundled assets only; preserve custom URLs and explicit pins.
  if(ASSET_VERSION&&asset.protocol===ROOT.protocol&&asset.origin===ROOT.origin&&asset.pathname.startsWith(ROOT.pathname)&&!asset.searchParams.has("v"))asset.searchParams.set("v",ASSET_VERSION);
  return asset.href;
 };
 function register(def={}){
  for(const [id,b] of Object.entries(def.bodies||{}))bodies.set(id,{id,...b,url:url(b.anims)});
  for(const p of def.parts||[]){if(!p.id||!p.file||!PARTS.includes(p.slot))continue;if(!parts.has(p.id))order.push(p.id);parts.set(p.id,{...p,url:url(p.file)});}
  for(const p of def.presets||[])if(p.id)presets.set(p.id,p);
  return true;
 }
 const allowed=p=>!AV().outfits||AV().outfits.includes(p.outfit);
 const listFor=(body,slot)=>order.map(id=>parts.get(id)).filter(p=>p.body===body&&p.slot===slot&&allowed(p));
 function firstPreset(body){return [...presets.values()].find(p=>!body||p.body===body);}
 const LOCK_LEGS=new Set(["m-casualhoodie","m-beach","f-punk","f-adventurer","f-scifi","f-medieval","f-witch","f-soldier"]);
 function normalize(raw){
  raw=raw&&typeof raw==="object"?raw:{};
  let base=presets.get(raw.outfit)||presets.get(raw.preset)||null; // v1 저장값(outfit)도 받는다
  let body=bodies.has(raw.body)?raw.body:base?.body||firstPreset()?.body||[...bodies.keys()][0];
  if(!base||base.body!==body)base=firstPreset(body)||{};
  const out={version:2,body,preset:presets.has(raw.preset)?raw.preset:base.id||null,colors:{}};
  for(const s of PARTS){const want=parts.get(raw[s]),fallback=parts.get(base[s]);out[s]=want?.body===body&&want.slot===s?want.id:(fallback?.body===body&&fallback.slot===s?fallback.id:listFor(body,s)[0]?.id);}
  // 반바지, 치마처럼 정강이가 비는 하의는 같은 옷 신발이어야 다리가 끊기지 않는다(63조합 사진으로 확인)
  const lo=parts.get(out.legs)?.outfit;if(LOCK_LEGS.has(out.body+"-"+lo)&&parts.get(out.feet)?.outfit!==lo){const f=listFor(body,"feet").find(p=>p.outfit===lo);if(f)out.feet=f.id;}
  out.hair=typeof raw.hair==="string"&&HAIR_STYLES.some(h=>h[0]===raw.hair)&&HAIR_TARGETS.has(out.head)?raw.hair:null;
  out.varsity=raw.varsity===true;
  out.face=Number.isInteger(raw.face)&&raw.face>=0&&raw.face<FACES.length?raw.face:1;
  for(const [k,l] of [["brow",BROWS],["mouth",MOUTHS],["cheek",CHEEKS],["tie",TIES]])out[k]=Number.isInteger(raw[k])&&raw[k]>=0&&raw[k]<l.length?raw[k]:0;
  for(const k of COLORS){const x=raw.colors?.[k];if(typeof x==="string"&&/^#[0-9a-f]{6}$/i.test(x))out.colors[k]=x.toLowerCase();}
  return out;
 }
 function wardrobeParts(draft,slot){
  const list=listFor(draft.body,slot).filter(p=>!locked(p)||p.id===draft[slot]);
  const lo=parts.get(draft.legs)?.outfit;
  // A paired lower leg/shoe includes exposed skin geometry. Do not offer incompatible shoes.
  return slot==="feet"&&LOCK_LEGS.has(draft.body+"-"+lo)?list.filter(p=>p.id===draft.feet):list;
 }
 const sameParts=(a,b)=>a&&b&&a.body===b.body&&PARTS.every(s=>a[s]===b[s])&&(hairSwap(a)||null)===(hairSwap(b)||null);
 // 멀티 상대에게 보내는 짧은 값(서버 look 칸: [a-z0-9]{2,16}, 셋까지, 꾸미기 소품과 같이 쓴다):
 // 주 값 = a + 성별 + 부품 번호 넷(36진 두 자리) + 상의 색 + 머리 색(각 16진 세 자리, 없음 zzz) = 16자
 // 덧 값 = aw + 얼굴 번호 + 하의, 피부, 신발 색(자리가 남을 때만 보낸다)
 const c3=h=>h?h.slice(1).match(/../g).map(x=>(parseInt(x,16)>>4).toString(16)).join(""):"zzz";
 const c6=s=>s==="zzz"?undefined:"#"+[...s].map(c=>c+c).join("");
 const idx=id=>order.indexOf(id).toString(36).padStart(2,"0");
 const MAIN=/^a[a-z][0-9a-z]{8}(?:[0-9a-f]{3}|zzz){2}$/,EXTRA=/^aw[0-9a-z](?:[0-9a-f]{3}|zzz){3}[0-9a-z]{0,4}$/,HAIRC=/^ax[0-9a-z]{2,7}$/,isCode=x=>MAIN.test(x)||EXTRA.test(x)||HAIRC.test(x);
 // 꾸미기 소품(campus-style.js)도 덧 값 끝 네 자리에 싣는다: 모자, 얼굴, 목, 등 칸마다 K.style.items 번호+1(36진 한 자리, 0 없음)
 const SSL=["hat","face","neck","back","outer"],sItems=()=>K.style?.items||[],slotItems=sl=>sItems().filter(it=>it.slot===sl);
 // 자리마다 그 자리 소품 번호+1(36진수, 0은 없음). 새 소품은 그 자리 끝에 붙인다.
 // 덧 값에는 앞 네 자리(모자, 얼굴, 목, 등)만, 외투는 셋째 값(ax)에 싣는다(한 값 16자 제한)
 const styleChar=(ids,sl)=>{const i=slotItems(sl).findIndex(it=>ids.includes(it.id));return i<0||i>34?"0":(i+1).toString(36);};
 const styleCode=ids=>K.style?.items?SSL.slice(0,4).map(sl=>{const i=slotItems(sl).findIndex(it=>ids.includes(it.id));return i<0||i>34?"0":(i+1).toString(36);}).join("").replace(/0+$/,""):"";
 function styleOf(list){
  list=Array.isArray(list)?list:[];const b=list.find(x=>EXTRA.test(x));
  const x=list.find(v=>HAIRC.test(v)),o=x&&x.length>4?slotItems("outer")[parseInt(x[4],36)-1]?.id:null;
  if(b&&b.length>12)return [...b.slice(12)].map((c,j)=>slotItems(SSL[j])[parseInt(c,36)-1]?.id).concat(o||[]).filter(Boolean);
  if(o)return [o];
  return list.filter(id=>sItems().some(i=>i.id===id)); // 예전 판: 소품 id 그대로
 }
 function encode(p,ids=[]){if(!p||PARTS.some(s=>order.indexOf(p[s])<0))return [];const c=p.colors;
  return ["a"+p.body+PARTS.map(s=>idx(p[s])).join("")+c3(c.top)+c3(c.hair),"aw"+((p.face|0)+(p.varsity?16:0)).toString(36)+c3(c.bottom)+c3(c.skin)+c3(c.shoes)+styleCode(ids)].concat(axCode(p,ids));}
 // 셋째 값 = ax + 고른 머리 모양(zz 없음) + 외투, 눈썹, 입, 볼, 머리 묶음(36진 한 자리씩, 끝의 0은 지움)
 function axCode(p,ids){const ext=[styleChar(ids,"outer"),...[p.brow,p.mouth,p.cheek,p.tie].map(v=>((v|0)%36).toString(36))].join("").replace(/0+$/,"");return hairSwap(p)||ext?["ax"+(hairSwap(p)?idx(p.hair):"zz")+ext]:[];}
 function decode(list){
  const a=(list||[]).find(x=>MAIN.test(x)),b=(list||[]).find(x=>EXTRA.test(x));
  if(!a)return null;const raw={body:a[1],colors:{top:c6(a.slice(10,13)),hair:c6(a.slice(13,16))}};
  PARTS.forEach((s,i)=>{raw[s]=order[parseInt(a.slice(2+i*2,4+i*2),36)];});
  const hx=(list||[]).find(x=>HAIRC.test(x));if(hx&&hx.slice(2,4)!=="zz")raw.hair=order[parseInt(hx.slice(2,4),36)];
  if(hx)["brow","mouth","cheek","tie"].forEach((k,i)=>{raw[k]=parseInt(hx[5+i]||"0",36);});
  if(b){const f=parseInt(b[2],36);raw.face=f%16;raw.varsity=f>=16;["bottom","skin","shoes"].forEach((k,i)=>{raw.colors[k]=c6(b.slice(3+i*3,6+i*3));});}
  return normalize(raw);
 }
 // 걷는 사람들도 몇몇은 귀여운 소품을 쓴다(씨앗 값으로 고정)
 const CROWD_HATS=["cap","beanie","bucket","bear","bunny","beret","ribbon","flower","phones","sprout","straw","earmuffs"],CROWD_BACK=["backpack","tote","backpack"],CROWD_OUTER=["padding","padding","padding","coat","fleece","whitepad","cardigan","labcoat","pinkpad"];
 function crowdStyle(h){const out=[],r=k=>((h>>>k)^(h>>>(k+11)))&255,cw=AV().crowd||{},HATS=cw.hats||CROWD_HATS,BACK=cw.back||CROWD_BACK,OUTER=cw.outer||CROWD_OUTER;
  if(HATS.length&&r(2)<(cw.hatRate??110))out.push(HATS[r(5)%HATS.length]);if(BACK.length&&r(7)<(cw.backRate??120))out.push(BACK[r(9)%BACK.length]);if(r(13)<(cw.glassRate??40))out.push("glasses");if(OUTER.length&&r(17)<(cw.outerRate??90))out.push(OUTER[r(19)%OUTER.length]);
  return out.filter(id=>sItems().some(i=>i.id===id));}
 // 저장된 것 없는 사람(보행자, 경찰, 아직 꾸미지 않은 상대): 씨앗 값으로 평상복 조합과 색을 고른다
 // 한국 대학 캠퍼스라 머리는 검정, 짙은 갈색이 대부분
 const BLACK_HAIR="#1d1b1a",HAIR_MIX=[BLACK_HAIR,BLACK_HAIR,BLACK_HAIR,BLACK_HAIR,BLACK_HAIR,BLACK_HAIR,"#2b211c","#2b211c","#3a2618","#6b4426","#4a3b33"],krHair=n=>HAIR_MIX[(n>>>0)%HAIR_MIX.length];
 const CROWD_FACES=[1,1,2,2,4,9,10,11,11,12]; // 걷는 사람은 무난한 눈 위주
 function seeded(seed,top){
  const h=hash(seed),bl=[...bodies.keys()],body=bl[h%bl.length],raw={body,colors:{top:top||undefined}};
  PARTS.forEach((s,i)=>{let l=listFor(body,s);const e=l.filter(p=>!everyday||everyday.includes(p.outfit));if(e.length)l=e;
   let j=(h>>>(3+i*5))%l.length;if(l[j]?.outfit==="punk"&&((h>>>(8+i))&7))j=(j+1)%l.length; // 펑크는 여덟에 하나 꼴로만
   raw[s]=l[j]?.id;});
  if(HAIR_TARGETS.has(raw.head)&&((h>>>12)&3)){const hs=HAIR_STYLES.filter(x=>x[0][0]===body);raw.hair=hs[(h>>>14)%hs.length][0];}
  const cw=AV().crowd||{},FACES_C=cw.faces||CROWD_FACES;raw.face=FACES_C[(h>>>19)%FACES_C.length];
  const g=hash(seed+"/face");raw.mouth=[0,0,0,1,1,1,2,4,7,3][g%10];raw.brow=(g>>>4)%3?0:1+(g>>>6)%5;raw.cheek=[0,0,0,0,1,1,2,3][(g>>>9)%8];raw.tie=(g>>>12)%4?0:1+(g>>>14)%5;raw.colors.hair=cw.hair?cw.hair[(h>>>23)%cw.hair.length]:krHair(h>>>23);raw.colors.skin=cw.skin?cw.skin[(h>>>26)%cw.skin.length]:SWATCH.skin[1+(h>>>26)%5];
  raw.style=crowdStyle(h);AV().seed?.(raw,h,String(seed)); // 세계마다 시대 옷차림으로 고쳐 쓴다
  return {...normalize(raw),style:raw.style};
 }

 /* ---------- 불러오기, 조립 ---------- */
 const loader=new T.GLTFLoader(),files=new Map();
 const fetchGltf=u=>{if(!files.has(u))files.set(u,loader.loadAsync(u).catch(e=>{files.delete(u);throw e;}));return files.get(u);};
 const isSkin=n=>/^skin/i.test(n||""),isFace=n=>/^(eye|eyes|eyebrows|brown)$/i.test(n||"");
 // 부품의 대표 재질: 피부와 눈을 뺀 것 중 가장 넓은 것(색을 바꾸면 이 재질만 바뀌고 장식은 남는다)
 function mainMaterial(mesh){
  const g=mesh.geometry,mats=Array.isArray(mesh.material)?mesh.material:[mesh.material];let best=-1,size=-1;
  const groups=g.groups.length?g.groups:[{start:0,count:g.index?g.index.count:g.attributes.position.count,materialIndex:0}];
  for(const gr of groups){const m=mats[gr.materialIndex];if(!m||isSkin(m.name)||isFace(m.name))continue;if(gr.count>size){size=gr.count;best=gr.materialIndex;}}
  return best;
 }
 const paints=new Map();
 function paintFor(src,hex,dark){const key=src.uuid+"|"+(hex||"")+(dark?"d":"");let m=paints.get(key);
  if(!m){m=src.clone();if(hex&&m.color){m.color.set(hex);if(dark)m.color.multiplyScalar(.72);}paints.set(key,m);}return m;}
 const pool=new Map(),measured=new Map();
 const partsKey=p=>p.body+":"+PARTS.map(s=>p[s]).join(",")+"|"+(hairSwap(p)||"");
 // 둥글둥글하게: 원본은 각진 로우폴리라 같은 자리의 정점 법선을 평균 내 부드럽게 비춘다(불러올 때 한 번, 도형 공유)
 function smooth(g){
  if(g.userData.smooth||!g.attributes.normal)return;g.userData.smooth=true;
  const pos=g.attributes.position,nor=g.attributes.normal,sum=new Map(),key=i=>Math.round(pos.getX(i)*2e3)+","+Math.round(pos.getY(i)*2e3)+","+Math.round(pos.getZ(i)*2e3);
  const keys=new Array(pos.count);
  for(let i=0;i<pos.count;i++){const k=keys[i]=key(i);let a=sum.get(k);if(!a)sum.set(k,a=[0,0,0]);a[0]+=nor.getX(i);a[1]+=nor.getY(i);a[2]+=nor.getZ(i);}
  const out=new Float32Array(pos.count*3);
  for(let i=0;i<pos.count;i++){const a=sum.get(keys[i]),l=Math.hypot(a[0],a[1],a[2])||1;out[i*3]=a[0]/l;out[i*3+1]=a[1]/l;out[i*3+2]=a[2]/l;}
  g.setAttribute("normal",new T.BufferAttribute(out,3));
 }
 function setAvatarShadows(inst,enabled){
  for(const pc of inst.pieces)pc.mesh.castShadow=enabled;
  for(const shell of inst.shells||[])shell.castShadow=enabled;
 }
 async function make(profile){
  const key=partsKey(profile),spare=pool.get(key)?.pop();if(spare){setAvatarShadows(spare,K.tier!=="low");return spare;}
  const body=bodies.get(profile.body);
  const hairId=hairSwap(profile);
  const [base,hairGltf,...pg]=await Promise.all([fetchGltf(body.url),hairId?fetchGltf(parts.get(hairId).url):null,...PARTS.map(s=>fetchGltf(parts.get(profile[s]).url))]);
  if(!["idle","walk","run"].every(k=>base.animations.some(c=>c.name===clipNames[k])))throw Error("missing locomotion clips");
  const model=base.scene.clone(true),byName=new Map();model.traverse(o=>{if(o.name)byName.set(o.name,o);});
  const pieces=[];let skin=0,headId=null,spot=null;
  PARTS.forEach((slot,i)=>{
   pg[i].scene.traverse(src=>{
    if(!src.isSkinnedMesh)return;
    if(PROP)smooth(src.geometry);
    const mesh=new T.SkinnedMesh(src.geometry,src.material);mesh.name=src.name;
    mesh.position.copy(src.position);mesh.quaternion.copy(src.quaternion);mesh.scale.copy(src.scale);
    (byName.get(src.parent?.name)||model).add(mesh);
    const bones=src.skeleton.bones.map(b=>byName.get(b.name));
    if(bones.some(b=>!b))throw Error("bone mismatch in "+profile[slot]);
    mesh.bind(new T.Skeleton(bones,src.skeleton.boneInverses),src.bindMatrix);
    mesh.castShadow=K.tier!=="low";mesh.receiveShadow=false;mesh.frustumCulled=false;
    const src2=Array.isArray(src.material)?src.material:[src.material];
    pieces.push({mesh,src:src2,slot,main:mainMaterial(src)});skin++;
    if(slot==="head"){headId=profile.head;spot=spot||findEyes(profile.head,src);}
   });
  });
  if(!skin)throw Error("missing skin");
  if(spot)pg[PARTS.indexOf("head")].scene.traverse(src=>{if(src.isSkinnedMesh&&!isSkin(src.material?.name)&&!isFace(src.material?.name))tuck(src,spot);});
  if(spot&&!spot.surf)faceSurface(spot,pg[PARTS.indexOf("head")].scene);
  // 다른 옷의 머리 모양: 원래 머리카락 메시는 감추고, 고른 머리를 눈 자리에 맞춰 머리 뼈에 붙인다
  const headBone0=byName.get("Head");
  if(hairId&&spot&&headBone0){const hg=hairGeos(hairId,hairGltf.scene,profile.head,spot);
   if(hg.length){for(const pc of pieces)if(pc.slot==="head"&&pc.src.some(m=>isHairMat(m.name)))pc.mesh.visible=false;
    for(const {geo,mat} of hg){const mesh=new T.Mesh(geo,mat);mesh.name="avatar-hair";mesh.castShadow=K.tier!=="low";headBone0.add(mesh);pieces.push({mesh,src:[mat],slot:"head",main:0,swap:true});}}}
  const shape=[];if(PROP)for(const [re,v] of PROP){model.traverse(o=>{if(re.test(o.name)&&!o.isMesh)shape.push([o,v]);});}
  for(const [b,v] of shape)b.scale.copy(v);
  if(!measured.has(profile.body)){model.updateMatrixWorld(true);const box=new T.Box3().setFromObject(model,true);measured.set(profile.body,{height:box.max.y-box.min.y,minY:box.min.y});}
  const {height,minY}=measured.get(profile.body);
  if(!Number.isFinite(height)||height<.8||height>3)throw Error("invalid character bounds");
  const wrapper=new T.Group();wrapper.name="etaverse-avatar";wrapper.add(model);
  const mixer=new T.AnimationMixer(model),actions={};
  for(const [k,n] of Object.entries(clipNames)){const c=base.animations.find(x=>x.name===n);if(!c)continue;const a=mixer.clipAction(c);
   if(k==="death"){a.setLoop(T.LoopOnce,1);a.clampWhenFinished=true;}
   if(/^punch|^hit$|^wave$/.test(k)){a.setLoop(T.LoopOnce,1);}
   actions[k]=a;}
  // 옛 리그 좌표(머리 중심 y 1.65, 눈 (±.048, 1.666, .125), 앞 +z)를 새 머리 뼈 위에 맞춘 틀
  let headFrame=null;const headBone=byName.get("Head");
  if(spot&&headBone){headFrame=new T.Group();headFrame.name="avatar-head-frame";const k=spot.d/.096,mid=spot.l.clone().add(spot.r).multiplyScalar(.5);
   const q=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(spot.right,spot.up,spot.fwd));
   headFrame.quaternion.copy(q);headFrame.scale.setScalar(k);headFrame.position.copy(mid).sub(new T.Vector3(0,1.666,.125).multiplyScalar(k).applyQuaternion(q)).addScaledVector(spot.fwd,.12*spot.d);headBone.add(headFrame);} // 눈 재질은 살짝 들어가 있어 안경이 묻히지 않게 조금 앞으로
  // 과잠 가슴 로고 자리: 상의 정점을 가슴 뼈 좌표로 옮겨 가장 앞쪽 면
  let chestSpot=null;const chest=byName.get("Chest");const topSrc=pieces.filter(x=>x.slot==="top"&&!x.src.every(m=>isSkin(m.name))).sort((a,b)=>b.mesh.geometry.attributes.position.count-a.mesh.geometry.attributes.position.count)[0]?.mesh; // 재질별로 나뉜 메시 중 옷 본체
  if(chest&&topSrc&&spot){try{const sk=topSrc.skeleton,ci=sk.bones.findIndex(b=>b.name==="Chest");
   if(ci>=0){const m=new T.Matrix4().multiplyMatrices(sk.boneInverses[ci],topSrc.bindMatrix),pos=topSrc.geometry.attributes.position,v=new T.Vector3();
    // 머리 뼈 기준 방향을 가슴 뼈 기준으로(둘 다 바인드 자세)
    const hm=new T.Matrix4().multiplyMatrices(sk.boneInverses[sk.bones.findIndex(b=>b.name==="Head")],topSrc.bindMatrix),rel=new T.Matrix4().copy(m).multiply(hm.clone().invert());
    const fwd=spot.fwd.clone().transformDirection(rel),up=spot.up.clone().transformDirection(rel),right=spot.right.clone().transformDirection(rel);
    let best=null,bd=-1e9;for(let i=0;i<pos.count;i+=3){v.fromBufferAttribute(pos,i).applyMatrix4(m);const h=v.dot(up);if(Math.abs(h)>spot.d*.9)continue;const f=v.dot(fwd)-Math.abs(v.dot(right))*.6;if(f>bd){bd=f;best=v.clone();}}
    if(best)chestSpot={p:best,fwd,up,right,d:spot.d};}}catch(_){chestSpot=null;}}
  // 몸 소품(목도리, 백팩) 자리: 옛 리그 좌표(발 y 0, 키 1.75, 앞 +z)를 가슴 뼈 아래 틀로 옮긴다(숨쉬기, 걷기를 따라감)
  // 모자 틀: 머리 틀과 같되 머리 크기(헤어 부피)에 맞춰 키운다. 덮는 모자를 쓰면 모자 안 머리카락을 눌러 담는다(hatHair).
  let hatFrame=null,hatFit=null;
  if(headFrame){headFrame.updateMatrix();
   const bh=BUILTIN_HAT[profile.head];if(bh)for(const pc of pieces)if(pc.slot==="head"&&pc.src.some(m=>bh.test(m.name||"")))pc.builtinHat=true;
   const list=[];for(const pc of pieces){if(pc.slot!=="head"||pc.builtinHat||!pc.mesh.visible||pc.src.every(m=>isSkin(m.name)||isFace(m.name)))continue;
    list.push({geo:pc.mesh.geometry,m:pc.swap?new T.Matrix4():headSpace(pc.mesh)});}
   hatFit=fitHat(profile.head+"|"+(hairId||""),list,headFrame);hatFrame=new T.Group();hatFrame.name="avatar-hat-frame";
   hatFrame.matrix.copy(headFrame.matrix).multiply(new T.Matrix4().makeTranslation(0,HAT_Y,0)).multiply(new T.Matrix4().makeScale(hatFit.s,hatFit.s,hatFit.s)).multiply(new T.Matrix4().makeTranslation(0,-HAT_Y,0));
   hatFrame.matrix.decompose(hatFrame.position,hatFrame.quaternion,hatFrame.scale);headBone.add(hatFrame);}
  let bodyFrame=null,backFrame=null;
  if(chest){model.updateMatrixWorld(true);const s=height/1.75,M=new T.Matrix4().compose(new T.Vector3(0,minY,0),new T.Quaternion(),new T.Vector3(s,s,s));
   bodyFrame=new T.Group();bodyFrame.name="avatar-body-frame";M.multiply(new T.Matrix4().makeScale(1.2,1,1.45)).multiply(new T.Matrix4().makeTranslation(0,-.07,0)); // 새 몸은 옛 리그보다 두툼해서 목, 등 소품을 바깥으로
   new T.Matrix4().copy(chest.matrixWorld).invert().multiply(M).decompose(bodyFrame.position,bodyFrame.quaternion,bodyFrame.scale);chest.add(bodyFrame);
   backFrame=new T.Group();backFrame.name="avatar-back-frame";backFrame.position.z=backGap(pieces,M,profile.body+"|"+profile.top);bodyFrame.add(backFrame);}
  // three.js는 뼈 이름의 점을 지운다(UpperLeg.L -> UpperLegL)
  const legBones={};for(const n of ["UpperLegL","UpperLegR","LowerLegL","LowerLegR"])legBones[n]=byName.get(n);
  return {key,parts:{body:profile.body,head:profile.head,top:profile.top,legs:profile.legs,feet:profile.feet,hair:hairId},headId,spot,headFrame,hatFrame,hatFit,hatKey:"",bodyFrame,backFrame,props:null,propKey:"",chestSpot,chestBone:chest,faceKey:null,faceObj:null,badge:null,shape,body:profile.body,wrapper,model,mixer,actions,pieces,height,minY,skin,clip:null,look:"",bones:legBones,legRig:bindLegRig(byName)};
 }
 /* 얼굴: 원본 눈은 작고 모두 같아서, 머리 부품의 눈 자리를 찾아 우리가 만든 눈을 머리 뼈에 붙인다.
    눈 자리는 머리 메시의 눈 재질 정점에서 바로 구한다(머리 부품이 바뀌어도 맞음). 눈 메시는 공유 도형, 공유 재질. */
 const FACES=[["원래 눈","Original"],["또렷한 눈","Bright eyes"],["반짝 눈","Sparkly eyes"],["일자눈","Line eyes"],["웃는 눈","Smiling eyes"],["점 눈","Dot eyes"],["윙크","Wink"],["졸린 눈","Sleepy eyes"],
  ["고양이 눈","Cat eyes"],["강아지 눈","Puppy eyes"],["속눈썹","Lashes"],["까만 눈동자","Dark eyes"],["파란 눈동자","Blue eyes"],["초록 눈동자","Green eyes"],["놀란 눈","Surprised"]]; // 열여섯 개까지(멀리 보내는 값 한 자리)
 // 눈은 얼굴 면보다 늘 앞에 그려지게(깊이 당김): 멀리서나 비스듬히 봐도 얼굴에 묻히지 않는다. 층마다 조금씩 더 당긴다.
 const front=(m,n)=>Object.assign(m,{polygonOffset:true,polygonOffsetFactor:-n,polygonOffsetUnits:-n*4});
 const flat=(c,n)=>front(new T.MeshLambertMaterial({color:c}),n);
 const eyeInk=flat(0x231d1c,4),eyeWhite=flat(0xfbfaf6,4),pupil=flat(0x141214,6),eyeShine=flat(0xffffff,7),lashInk=flat(0x1f1a1a,7),hideMat=new T.MeshBasicMaterial({visible:false});
 const IRIS={brown:flat(0x6b4128,5),dark:flat(0x2b2220,5),blue:flat(0x3f7fc4,5),green:flat(0x3f8f62,5)};
 const blush=front(new T.MeshLambertMaterial({color:0xff8a8a,transparent:true,opacity:.42,depthWrite:false}),3);
 const G={ball:new T.SphereGeometry(1,16,12),half:new T.SphereGeometry(1,16,8,0,Math.PI*2,0,Math.PI/2),box:new T.BoxGeometry(1,1,1),arc:new T.TorusGeometry(1,.22,6,14,Math.PI),lash:new T.TorusGeometry(1,.13,5,16,Math.PI),disc:new T.CircleGeometry(1,20)};
 const isEyeMat=n=>/^(eye|eyes|brown)$/i.test(n||"");
 // 얼굴 더 꾸미기: 눈썹, 입, 볼(0은 원래 얼굴). 머리 묶음은 머리 색 덩어리를 모자 틀에 붙인다. 모두 셋째 값(ax) 뒤 자리에 싣는다.
 const BROWS=[["원래 눈썹","Original"],["일자 눈썹","Straight"],["둥근 눈썹","Arched"],["짙은 눈썹","Bold"],["처진 눈썹","Worried"],["올라간 눈썹","Determined"]];
 const MOUTHS=[["입 없음","No mouth"],["미소","Smile"],["고양이 입","Cat mouth"],["활짝 웃음","Big grin"],["오 입","Little o"],["메롱","Tongue out"],["뾰로통","Pout"],["일자 입","Flat"]];
 const CHEEKS=[["맨 볼","Plain"],["볼터치","Blush"],["주근깨","Freckles"],["점","Beauty mark"]];
 const TIES=[["안 묶음","Down"],["똥머리","Top bun"],["양쪽 똥머리","Space buns"],["포니테일","Ponytail"],["양갈래","Pigtails"],["낮은 똥머리","Low bun"]];
 const mouthInk=flat(0x4a2424,5),mouthIn=flat(0x7a2b33,5),tongueMat=flat(0xff8f9f,7),teethMat=flat(0xfbfaf6,6),freckleMat=flat(0xa86e52,5),browMats=new Map();
 const browMat=hex=>{if(!browMats.has(hex))browMats.set(hex,flat(new T.Color(hex).multiplyScalar(.8),6));return browMats.get(hex);};
 const semi=new T.CircleGeometry(1,16,Math.PI,Math.PI),lip=new T.TorusGeometry(1,.34,6,16,Math.PI);
 const eyeSpots=new Map(); // 머리 부품 id -> {l,r,fwd,right,up,d} (머리 뼈 기준)
 // 머리 모양 바꾸기: 머리 부품의 Hair 재질 메시를 다른 머리에 옮긴다. 원래 머리카락이 Hair 재질로 따로 있는 머리에만(감출 수 있어야).
 const isHairMat=n=>/hair/i.test(n||"");
 const HAIR_TARGETS=new Set(["m-casualhoodie-head","m-casual2-head","m-suit-head","m-beach-head","m-adventurer-head","m-king-head","f-casual-head","f-suit-head","f-adventurer-head","f-scifi-head","f-soldier-head","f-witch-head"]);
 const HAIR_STYLES=[ // [머리 부품, 한국어, 영어] 남녀 섞어 쓸 수 있다
  ["m-casualhoodie-head","짧은 곱슬","Short curls"],["m-casual2-head","보송 곱슬","Fluffy curls"],["m-suit-head","옆 가르마","Side part"],["m-beach-head","삐죽 머리","Spiky"],["m-adventurer-head","덥수룩 머리","Shaggy"],
  ["f-casual-head","단발","Bob"],["f-suit-head","옆 단발","Side bob"],["f-adventurer-head","묶은 머리","Tied back"],["f-soldier-head","긴 생머리","Long straight"],["f-scifi-head","넘긴 머리","Swept back"]];
 const hairSwap=p=>p&&p.hair&&p.hair!==p.head&&HAIR_TARGETS.has(p.head)&&HAIR_STYLES.some(h=>h[0]===p.hair)&&parts.has(p.hair)?p.hair:null;
 const hairCache=new Map();
 function hairGeos(srcId,scene,dstId,dst){
  const key=srcId+">"+dstId;if(hairCache.has(key))return hairCache.get(key);
  let ss=null;const list=[];
  scene.traverse(o=>{if(!o.isSkinnedMesh)return;if(!ss)ss=findEyes(srcId,o);if(isHairMat(o.material?.name))list.push(o);});
  const out=[];
  if(ss){
   const basis=s=>new T.Matrix4().makeBasis(s.right,s.up,s.fwd).scale(new T.Vector3(s.d,s.d,s.d)).setPosition(s.l.clone().add(s.r).multiplyScalar(.5));
   const M=basis(dst).multiply(basis(ss).invert()),v=new T.Vector3(),n=new T.Vector3(),nm=new T.Matrix3();
   for(const o of list){const g=o.geometry,m=new T.Matrix4().multiplyMatrices(M,headSpace(o)),pos=g.attributes.position,nor=g.attributes.normal;nm.getNormalMatrix(m);
    const P=new Float32Array(pos.count*3),N=new Float32Array(pos.count*3),keep=new Uint8Array(pos.count);
    for(let i=0;i<pos.count;i++){v.fromBufferAttribute(pos,i).applyMatrix4(m);P.set([v.x,v.y,v.z],i*3);if(nor){n.fromBufferAttribute(nor,i).applyMatrix3(nm).normalize();N.set([n.x,n.y,n.z],i*3);}
     // 수염은 빼고 머리카락만(눈보다 한참 아래이면서 얼굴 앞으로 튀어나온 곳)
     const mid=v.clone().sub(dst.l.clone().add(dst.r).multiplyScalar(.5));keep[i]=mid.dot(dst.up)<-.45*dst.d&&mid.dot(dst.fwd)>-.1*dst.d&&Math.abs(mid.dot(dst.right))<.95*dst.d?0:1;}
    const geo=new T.BufferGeometry();geo.setAttribute("position",new T.BufferAttribute(P,3));if(nor)geo.setAttribute("normal",new T.BufferAttribute(N,3));
    const ix=[];const src=g.index?g.index.array:null,cnt=src?src.length:pos.count;
    for(let t=0;t<cnt;t+=3){const a=src?src[t]:t,b=src?src[t+1]:t+1,c=src?src[t+2]:t+2;if(keep[a]&&keep[b]&&keep[c])ix.push(a,b,c);}
    if(!ix.length)continue;geo.setIndex(ix);if(!nor)geo.computeVertexNormals();if(PROP)smooth(geo);
    tuck({geometry:geo},dst,new T.Matrix4());out.push({geo,mat:o.material});}
  }
  hairCache.set(key,out);return out;
 }
 // 등 소품 자리: 옛 리그의 가방 앞면(z -.115)을 실제 상의 등판에 맞춘다(상의마다 한 번). 안 그러면 두툼한 틀 때문에 가방이 등에서 떠 보인다.
 const backGaps=new Map();
 function backGap(pieces,M,key){
  if(backGaps.has(key))return backGaps.get(key);const inv=M.clone().invert(),v=new T.Vector3();let back=9;
  for(const pc of pieces){const o=pc.mesh;if(pc.slot!=="top"||!o.isSkinnedMesh||!o.applyBoneTransform)continue;const p=o.geometry.attributes.position;
   for(let i=0;i<p.count;i+=2){v.fromBufferAttribute(p,i);o.applyBoneTransform(i,v);v.applyMatrix4(o.matrixWorld).applyMatrix4(inv);if(v.y>1.15&&v.y<1.42&&Math.abs(v.x)<.12)back=Math.min(back,v.z);}}
  const dz=back<9?Math.max(0,Math.min(.14,back+.115-.01)):0;backGaps.set(key,dz);return dz;
 }
 // 모자 맞추기(머리 부품마다 한 번). 좌표는 옛 리그 머리 틀(머리 가운데 y 1.65, 모자 띠 y 약 1.74, 반지름 .13).
 const HAT_Y=1.735,hatFits=new Map(),COVER_HATS=new Set(["cap","beanie","bucket","grad","santa","helmet","beret","frog","straw","dino"]);
 // 원래 모자가 달린 머리: 덮는 모자를 쓰면 원래 모자를 감춘다(겹치지 않게). 모자 맞추기 계산에서도 뺀다.
 const BUILTIN_HAT={"m-worker-head":/^worker_yellow$/i,"m-farmer-head":/^(beige|red)$/i,"m-king-head":/^gold$/i,"f-worker-head":/^worker_yellow$/i,"f-witch-head":/^(purple|gold)$/i};
 function fitHat(key,list,frame){
  if(hatFits.has(key))return hatFits.get(key);
  const inv=frame.matrix.clone().invert(),hair=list.map(h=>({geo:h.geo,m:new T.Matrix4().multiplyMatrices(inv,h.m)}));
  const v=new T.Vector3();let rb=0,top=1.75,rx=.11,bz=-.12; // rx, bz: 귀 높이 머리숱 옆 폭과 뒤통수(머리 묶음 자리)
  for(const h of hair){const pos=h.geo.attributes.position;for(let i=0;i<pos.count;i++){v.fromBufferAttribute(pos,i).applyMatrix4(h.m);if(v.y>1.66&&v.y<1.82)rb=Math.max(rb,Math.hypot(v.x,v.z+.01));top=Math.max(top,v.y);if(v.y>1.58&&v.y<1.75){rx=Math.max(rx,Math.abs(v.x));bz=Math.min(bz,v.z);}}}
  // 모자는 이마 높이(HAT_Y)를 기준으로 넓힌다: 모자 밑단은 이마에 그대로, 머리 부피만큼 둘레와 높이만 커진다
  const s=Math.min(1.6,Math.max(1.05,rb/.13)),dy=0,band=HAT_Y-.005,R=.13*s*.92,dome=HAT_Y+.12*s;
  // 띠 위 머리카락: 높이를 납작하게, 옆으로 삐친 것은 모자 반지름 안으로
  const squash=new Map(),w=new T.Vector3();
  for(const h of hair){const pos=h.geo.attributes.position,np=new T.Float32BufferAttribute(new Float32Array(pos.count*3),3),mi=h.m.clone().invert();for(let i=0;i<pos.count;i++)np.setXYZ(i,pos.getX(i),pos.getY(i),pos.getZ(i));let n=0;
   for(let i=0;i<pos.count;i++){v.fromBufferAttribute(pos,i).applyMatrix4(h.m);if(v.y<=band-.01)continue;
    w.copy(v);w.y=Math.min(dome-.02,band-.01+(v.y-band+.01)*.25);const r=Math.hypot(w.x,w.z);if(r>R){w.x*=R/r;w.z*=R/r;}w.applyMatrix4(mi);np.setXYZ(i,w.x,w.y,w.z);n++;}
   if(n){const g=h.geo.clone();g.setAttribute("position",np);squash.set(h.geo,g);}}
  const out={s,dy,squash,top,rx,bz};hatFits.set(key,out);return out;
 }
 // 외투: 상의 부품을 법선 방향으로 부풀린 껍질(같은 뼈에 묶어 움직임을 따라감). 손, 목, 머리 쪽 꼭짓점은 안으로 넣어 감춘다.
 const cmp=(a,i,c)=>c===0?a.getX(i):c===1?a.getY(i):c===2?a.getZ(i):a.getW(i);
 const shellGeos=new Map(),shellMats=new Map(),INNER=/hand|thumb|index|middle|ring|pinky|finger/i,NECK=/neck|head/i;
 function shellGeo(mesh,t){
  const g=mesh.geometry,k=g.uuid+"|"+t;if(shellGeos.has(k))return shellGeos.get(k);
  g.computeBoundingBox?.();const bb=g.boundingBox,H=Math.max(1e-3,bb.max.y-bb.min.y),u=t*H/.62;
  const pos=g.attributes.position,nor=g.attributes.normal,si=g.attributes.skinIndex,sw=g.attributes.skinWeight,np=new T.Float32BufferAttribute(new Float32Array(pos.count*3),3),bones=mesh.skeleton.bones;
  for(let i=0;i<pos.count;i++){let bi=0,bw=-1;for(let c=0;c<4;c++){const w=cmp(sw,i,c);if(w>bw){bw=w;bi=cmp(si,i,c);}}
   const bn=bones[bi]?.name||"",d=INNER.test(bn)?-u*.6:NECK.test(bn)?u*.4:u;np.setXYZ(i,pos.getX(i)+nor.getX(i)*d,pos.getY(i)+nor.getY(i)*d,pos.getZ(i)+nor.getZ(i)*d);}
  const out=g.clone();out.setAttribute("position",np);shellGeos.set(k,out);return out;
 }
 function outerShell(inst){
  const f=inst.bodyFrame;if(!f)return;const o=f.children.find(c=>c.userData?.outer),key=o?o.name:"";if(key===inst.outerKey)return;inst.outerKey=key;
  for(const m of inst.shells||[])m.removeFromParent();inst.shells=[];if(!o)return;
  const {c,t}=o.userData.outer;let mat=shellMats.get(c);if(!mat)shellMats.set(c,mat=new T.MeshStandardMaterial({color:c,roughness:.85}));
  for(const pc of inst.pieces){if(pc.slot!=="top"||!pc.mesh.geometry.attributes.normal||!pc.mesh.geometry.attributes.skinIndex)continue;
   const sh=new T.SkinnedMesh(shellGeo(pc.mesh,t),mat);sh.name="avatar-outer";sh.position.copy(pc.mesh.position);sh.quaternion.copy(pc.mesh.quaternion);sh.scale.copy(pc.mesh.scale);
   pc.mesh.parent.add(sh);sh.bind(pc.mesh.skeleton,pc.mesh.bindMatrix);sh.frustumCulled=false;sh.castShadow=pc.mesh.castShadow;inst.shells.push(sh);}
 }
 // 덮는 모자를 썼는지 보고 머리카락 모양을 바꾼다(바뀔 때만)
 function hatHair(inst){
  const f=inst.hatFrame;if(!f)return;const key=f.children.map(c=>c.name).join();if(key===inst.hatKey)return;inst.hatKey=key;
  const cover=f.children.some(c=>{const id=String(c.name).replace(/^style-/,"");return COVER_HATS.has(id)||!!K.style?.item?.(id)?.cover;});
  if(inst.tieObj)inst.tieObj.visible=!(cover&&inst.tieObj.userData.top); // 덮는 모자 안에 똥머리가 뚫고 나오지 않게
  for(const pc of inst.pieces){if(pc.slot!=="head")continue;if(pc.builtinHat){pc.mesh.visible=!cover;continue;}const orig=pc.orig||(pc.orig=pc.mesh.geometry),sq=inst.hatFit?.squash.get(orig);pc.mesh.geometry=cover&&sq?sq:orig;}
 }
 // 앞머리나 모자 챙이 눈을 덮으면 그린 눈이 가려 한쪽 눈만 보인다. 눈 자리 앞의 머리 꼭짓점을 얼굴 뒤로 넘긴다(부품마다 한 번).
 const tucked=new WeakSet();
 const headSpace=src=>{const hi=src.skeleton.bones.findIndex(b=>b.name==="Head");return hi<0?null:new T.Matrix4().multiplyMatrices(src.skeleton.boneInverses[hi],src.bindMatrix);};
 function tuck(src,spot,mm){
  const g=src.geometry;if(tucked.has(g))return;tucked.add(g);
  const m=mm||headSpace(src);if(!m)return;
  const inv=m.clone().invert(),pos=g.attributes.position,v=new T.Vector3(),q=new T.Vector3(),{d,right,up,fwd}=spot;
  let n=0;
  for(let i=0;i<pos.count;i++){
   v.fromBufferAttribute(pos,i).applyMatrix4(m);
   for(const e of [spot.l,spot.r]){q.copy(v).sub(e);const x=q.dot(right),y=q.dot(up),z=q.dot(fwd);
    if(Math.abs(x)<.34*d&&y>-.3*d&&y<.4*d&&z>-.25*d){v.addScaledVector(fwd,-.35*d-z);v.applyMatrix4(inv);pos.setXYZ(i,v.x,v.y,v.z);n++;break;}}
  }
  if(n)pos.needsUpdate=true;
 }
 // 얼굴 면 높이: 눈썹, 입, 볼을 얼굴 면 바로 앞에 붙이려고 피부 메시를 머리 뼈 좌표로 옮겨 두고 앞에서 광선을 쏜다(머리 부품마다 한 번, 값도 기억)
 const faceRay=new T.Raycaster(),faceSide=new T.MeshBasicMaterial({side:T.DoubleSide});
 function faceSurface(spot,scene){
  const list=[],v=new T.Vector3();
  scene.traverse(o=>{if(!o.isSkinnedMesh||!isSkin(o.material?.name))return;const m=headSpace(o);if(!m)return;const pos=o.geometry.attributes.position,a=new Float32Array(pos.count*3);
   for(let i=0;i<pos.count;i++){v.fromBufferAttribute(pos,i).applyMatrix4(m);a[i*3]=v.x;a[i*3+1]=v.y;a[i*3+2]=v.z;}
   const g=new T.BufferGeometry();g.setAttribute("position",new T.BufferAttribute(a,3));if(o.geometry.index)g.setIndex(Array.from({length:o.geometry.index.count},(_,k)=>o.geometry.index.getX(k)));list.push(new T.Mesh(g,faceSide));});
  spot.surf=list;spot.depths=new Map();
 }
 // (x, y)(두 눈 가운데 기준, d 단위)에서 얼굴 면이 얼마나 앞에 있나(d 단위). 못 찾으면 null
 function faceDepth(spot,x,y){
  if(!spot.surf?.length)return null;const k=x.toFixed(2)+","+y.toFixed(2);if(spot.depths.has(k))return spot.depths.get(k);
  const mid=spot.l.clone().add(spot.r).multiplyScalar(.5),o=mid.addScaledVector(spot.right,x*spot.d).addScaledVector(spot.up,y*spot.d).addScaledVector(spot.fwd,3*spot.d);
  faceRay.set(o,spot.fwd.clone().negate());const hit=faceRay.intersectObjects(spot.surf,false)[0],z=hit?3-hit.distance/spot.d:null;spot.depths.set(k,z);return z;
 }
 function findEyes(partId,src){
  if(eyeSpots.get(partId))return eyeSpots.get(partId);
  let out=null;
  try{
   const g=src.geometry,pos=g.attributes.position,mats=Array.isArray(src.material)?src.material:[src.material];
   const hi=src.skeleton.bones.findIndex(b=>b.name==="Head");
   // 재질마다 메시가 따로 나뉜 경우(GLTFLoader 기본)도 있다: 그때는 메시 전체가 눈
   const whole={start:0,count:g.index?g.index.count:pos.count,materialIndex:0};
   const grp=(g.groups.length?g.groups:[whole]).filter(gr=>isEyeMat(mats[gr.materialIndex]?.name)).sort((a,b)=>a.count-b.count)[0];
   if(hi>=0&&grp&&grp.count<=600){
    const m=new T.Matrix4().multiplyMatrices(src.skeleton.boneInverses[hi],src.bindMatrix),v=new T.Vector3(),L=[],R=[];
    for(let k=grp.start;k<grp.start+grp.count;k++){const i=g.index?g.index.getX(k):k;v.fromBufferAttribute(pos,i).applyMatrix4(m);(v.x>=0?L:R).push(v.clone());}
    const mean=a=>a.reduce((s,x)=>s.add(x),new T.Vector3()).multiplyScalar(1/a.length);
    if(L.length&&R.length){
     const l=mean(L),r=mean(R),right=r.clone().sub(l),d=right.length();right.normalize();
     const fwd=new T.Vector3(0,0,1).transformDirection(m);fwd.addScaledVector(right,-fwd.dot(right)).normalize();
     const up=new T.Vector3().crossVectors(fwd,right).normalize();if(up.y<0)up.negate();
     if(d>1e-4)out={l,r,right,fwd,up,d};
    }
   }
  }catch(_){out=null;}
  if(out)eyeSpots.set(partId,out);return out;
 }
 /* 눈 한 쪽: 흰자, 눈동자, 동공, 반짝임 둘(큰 것 위, 작은 것 아래), 윗속눈썹 선. 모두 납작한 원판을 얼굴 앞에 겹친다.
    크기는 두 눈 사이 거리 d의 비율이라 머리 부품이 달라도 맞는다. */
 const EYE={
  1:{w:.19,h:.225,iris:"brown",r:.145},2:{w:.21,h:.26,iris:"brown",r:.175,blush:1,shine:1.2},
  8:{w:.21,h:.17,iris:"brown",r:.135,tilt:.28,lash:1},9:{w:.2,h:.235,iris:"brown",r:.16,tilt:-.22},
  10:{w:.19,h:.225,iris:"brown",r:.145,lash:1,lower:1},11:{w:.19,h:.225,iris:"dark",r:.155},12:{w:.19,h:.225,iris:"blue",r:.145},
  13:{w:.19,h:.225,iris:"green",r:.145},14:{w:.22,h:.27,iris:"brown",r:.09,shine:.7}};
 function faceGroup(spot,face,x={}){
  const grp=new T.Group();grp.name="avatar-face";if(!spot||!(face||x.brow||x.mouth||x.cheek))return grp;
  const {d}=spot,basis=new T.Matrix4().makeBasis(spot.right,spot.up,spot.fwd),q=new T.Quaternion().setFromRotationMatrix(basis);
  // 눈마다 얼굴 곡면을 따라 바깥쪽으로 조금 돌려 붙인다(비스듬히 봐도 스티커처럼 떠 보이지 않게)
  let ax=spot.right,af=spot.fwd,qe=q,exact=false; // q는 왼손 좌표 basis라 길이가 1이 아니다. 눈은 지금 모양 그대로 두고, 눈썹, 볼, 입만 정규화(돌린 입이 납작해지지 않게)
  const put=(geo,mat,c,sx,sy,sz,ox=0,oy=0,oz=0,rz=0)=>{const o=new T.Mesh(geo,mat);o.scale.set(sx*d,sy*d,sz*d);
   o.position.copy(c).addScaledVector(ax,ox*d).addScaledVector(spot.up,oy*d).addScaledVector(af,(oz+.07)*d);o.renderOrder=2;
   o.quaternion.copy(qe);if(rz)o.quaternion.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),rz));if(exact)o.quaternion.normalize();grp.add(o);return o;};
  for(const [side,c] of [[-1,spot.l],[1,spot.r]]){
   const turn=new T.Quaternion().setFromAxisAngle(spot.up,side*.32);ax=spot.right.clone().applyQuaternion(turn);af=spot.fwd.clone().applyQuaternion(turn);qe=turn.clone().multiply(q);exact=false;
   const wink=face===6&&side>0,e=EYE[face]||(face===6&&!wink?EYE[1]:null);
   if(e){
    const t=(e.tilt||0)*-side,sh=e.shine||1; // 바깥 끝이 올라가면 고양이, 내려가면 강아지
    put(G.disc,eyeWhite,c,e.w,e.h,1,0,0,0,t);
    put(G.disc,IRIS[e.iris],c,e.r,e.r*1.12,1,0,-.012,.006);
    put(G.disc,pupil,c,e.r*.48,e.r*.54,1,0,-.012,.012);
    put(G.disc,eyeShine,c,e.r*.36*sh,e.r*.36*sh,1,e.r*.35,e.r*.38,.018);
    put(G.disc,eyeShine,c,e.r*.17*sh,e.r*.17*sh,1,-e.r*.35,-e.r*.42,.018);
    put(G.lash,lashInk,c,e.w*1.04,e.h*1.02,.4,0,0,.014,t);
    if(e.lash){put(G.box,lashInk,c,.08,.022,.01,side*e.w*.98,e.h*.62,.016,side*.55);put(G.box,lashInk,c,.06,.018,.01,side*e.w*.8,e.h*.88,.016,side*.9);}
    if(e.lower)put(G.box,lashInk,c,e.w*.9,.012,.01,0,-e.h*.98,.014);
    if(e.blush)put(G.disc,blush,c,.15,.08,1,side*.1,-.44,.02);
   }
   else if(face===3)put(G.box,eyeInk,c,.32,.045,.04);
   else if(face===4||wink){put(G.arc,eyeInk,c,.15,.15,.08,0,-.04,0);if(face===4)put(G.disc,blush,c,.15,.08,1,side*.1,-.42,.02);}
   else if(face===5){put(G.disc,eyeInk,c,.08,.095,1);put(G.disc,eyeShine,c,.028,.028,1,.025,.03,.008);}
   else if(face===7){put(G.half,eyeInk,c,.19,.13,.06,0,-.02,0,Math.PI);put(G.box,eyeInk,c,.42,.04,.04,0,-.02,.01);}
   // 눈썹(눈 위), 볼(눈 아래 바깥). o는 바깥쪽 부호
   exact=true;const o=side,bm=x.brow&&browMat(x.hair||"#2b211c"),ex=side*.5; // o: 바깥쪽 부호(right 축은 l에서 r로), ex: 두 눈 가운데 기준 이 눈의 x
   const dz=(qx,qy,base)=>{const f=faceDepth(spot,ex+qx,qy);return f==null?base:Math.max(base,f-.07+.025);};
   const bz=dz(o*.02,.37,.012),cz=dz(o*.1,-.44,.02);
   if(x.brow===1)put(G.box,bm,c,.32,.075,.03,o*.02,.37,bz);
   else if(x.brow===2)put(G.arc,bm,c,.18,.12,.1,o*.01,.3,bz);
   else if(x.brow===3)put(G.box,bm,c,.36,.12,.03,o*.02,.38,bz);
   else if(x.brow===4)put(G.box,bm,c,.32,.075,.03,o*.02,.37,bz,-o*.32);
   else if(x.brow===5)put(G.box,bm,c,.32,.08,.03,o*.02,.35,bz,o*.32);
   if(x.cheek===1&&!(e&&e.blush)&&face!==4)put(G.disc,blush,c,.15,.08,1,o*.1,-.44,cz);
   else if(x.cheek===2)for(const [a,b] of [[-.07,-.4],[0,-.45],[.07,-.4],[.03,-.5]])put(G.disc,freckleMat,c,.026,.026,1,o*(.06+a),b,cz);
   else if(x.cheek===3&&side>0)put(G.disc,eyeInk,c,.022,.022,1,o*.16,-.52,cz);
  }
  exact=true;
  if(x.mouth){ // 입: 두 눈 가운데 아래
   ax=spot.right;af=spot.fwd;qe=q;const mid=spot.l.clone().add(spot.r).multiplyScalar(.5),y=-.76,f=faceDepth(spot,0,y),z=f==null?-.04:f-.07+.03,m=x.mouth;
   if(m===1)put(lip,mouthInk,mid,.17,.12,.06,0,y,z,Math.PI);
   else if(m===2)for(const sx of [-1,1])put(lip,mouthInk,mid,.085,.075,.06,sx*.085,y,z,Math.PI);
   else if(m===3){put(semi,mouthIn,mid,.19,.16,1,0,y+.04,z);put(G.disc,tongueMat,mid,.1,.05,1,0,y-.06,z+.004);put(G.box,teethMat,mid,.32,.035,.01,0,y+.025,z+.006);}
   else if(m===4)put(G.disc,mouthIn,mid,.065,.08,1,0,y-.01,z);
   else if(m===5){put(lip,mouthInk,mid,.15,.1,.06,0,y,z,Math.PI);put(G.disc,tongueMat,mid,.06,.075,1,.045,y-.1,z+.004);}
   else if(m===6)put(lip,mouthInk,mid,.09,.07,.06,0,y-.04,z);
   else if(m===7)put(G.box,mouthInk,mid,.18,.035,.02,0,y,z);
  }
  return grp;
 }
 const tieMats=new Map(),tieBand=new T.MeshStandardMaterial({color:"#e0607e",roughness:.6});
 // 머리 묶음 자리는 머리 틀(옛 리그 좌표) 기준, 머리숱 꼭대기(top), 옆 폭(rx), 뒤통수(bz)에 맞춘다(모자 맞추기 때 잰 값). 덩어리 크기는 그대로.
 function tieGroup(kind,hex,fit){
  const g=new T.Group();g.name="avatar-tie";let m=tieMats.get(hex);if(!m)tieMats.set(hex,m=new T.MeshStandardMaterial({color:hex,roughness:.85}));
  const add=(geo,mat,x,y,z)=>{const o=new T.Mesh(geo,mat);o.position.set(x,y,z);o.castShadow=true;g.add(o);return o;};
  const ball=r=>new T.SphereGeometry(r,14,10),band=r=>new T.TorusGeometry(r,.009,6,14),top=Math.min(1.87,fit?.top||1.82),RX=Math.min(.16,fit?.rx||.12),BZ=Math.max(-.18,fit?.bz||-.13);
  if(kind===1){add(ball(.056),m,0,top+.02,-.035).scale.set(1,.88,1);add(band(.036),tieBand,0,top-.015,-.03).rotation.x=Math.PI/2;g.userData.top=1;}
  else if(kind===2){for(const x of [-1,1]){add(ball(.045),m,x*.075,top-.005,-.02);add(band(.03),tieBand,x*.068,top-.04,-.02).rotation.set(Math.PI/2,0,-x*.5);}g.userData.top=1;}
  else if(kind===3){add(ball(.022),tieBand,0,1.69,BZ-.003);const t=add(new T.CapsuleGeometry(.034,.15,4,10),m,0,1.6,BZ-.035);t.rotation.x=.3;add(ball(.028),m,0,1.505,BZ-.06);}
  else if(kind===4){for(const x of [-1,1]){add(ball(.019),tieBand,x*(RX+.004),1.625,-.045);const t=add(new T.CapsuleGeometry(.03,.11,4,10),m,x*(RX+.013),1.54,-.055);t.rotation.z=x*.12;}}
  else if(kind===5){add(ball(.052),m,0,1.62,BZ-.025).scale.set(1,.9,.85);add(band(.032),tieBand,0,1.64,BZ+.002);}
  return g;
 }
 const schoolColor=()=>window.SCHOOL?.colors?.main||"#1a3c78";
 let badgeTex=null;
 function badgeTexture(){
  if(badgeTex)return badgeTex;const c=document.createElement("canvas");c.width=c.height=128;const x=c.getContext("2d");
  const name=(window.SCHOOL?.short?.[1]||window.SCHOOL?.id||"U").toString().replace(/[^A-Za-z]/g,"").slice(0,5).toUpperCase()||"U";
  x.fillStyle="#f4f1e8";x.beginPath();x.arc(64,64,60,0,7);x.fill();x.lineWidth=8;x.strokeStyle=window.SCHOOL?.colors?.accent||"#c8a24a";x.stroke();
  x.fillStyle=schoolColor();x.font=`900 ${name.length>4?30:name.length>2?40:64}px system-ui,sans-serif`;x.textAlign="center";x.textBaseline="middle";x.fillText(name,64,68);
  badgeTex=new T.CanvasTexture(c);badgeTex.colorSpace=T.SRGBColorSpace;return badgeTex;
 }
 function varsityBadge(cs){
  const g=new T.Group();g.name="avatar-varsity";const d=cs.d;
  const q=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(cs.right.clone().normalize(),cs.up.clone().normalize(),cs.fwd.clone().normalize()));
  const patch=new T.Mesh(G.disc,new T.MeshLambertMaterial({map:badgeTexture(),transparent:true}));patch.scale.setScalar(.55*d);
  patch.position.copy(cs.p).addScaledVector(cs.right.clone().normalize(),-.55*d).addScaledVector(cs.up.clone().normalize(),.15*d).addScaledVector(cs.fwd.clone().normalize(),.03*d);patch.quaternion.copy(q);g.add(patch);
  return g;
 }
 // 머리 묶음, 눈썹 색: 고른 머리 색, 없으면 머리 부품의 원래 머리 재질 색
 function hairHexOf(inst,p){if(p.colors?.hair)return p.colors.hair;let best=null,n=-1;for(const pc of inst.pieces){if(pc.slot!=="head"||!pc.mesh.visible)continue;const s=pc.src.find(m=>isHairMat(m.name)&&m.color),c=pc.mesh.geometry.attributes.position.count;if(s&&c>n){n=c;best=s;}}return best?"#"+best.color.getHexString():"#2b211c";}
 // Tie meshes own their generated geometry; the varsity patch owns its material.
 // Their cached colors, shared disc geometry and badge texture belong to other avatars too.
 function dropOwnedAppearance(inst,key){
  const group=inst[key];if(!group)return;
  group.removeFromParent();
  for(const mesh of group.children){if(key==="tieObj")mesh.geometry?.dispose();else if(key==="badge")mesh.material?.dispose();}
  inst[key]=null;
 }
 function paint(inst,p){
  const fx={brow:p.brow|0,mouth:p.mouth|0,cheek:p.cheek|0,hair:p.brow?hairHexOf(inst,p):""},fk=(p.face|0)+"|"+(inst.headId||"")+"|"+[fx.brow,fx.mouth,fx.cheek,fx.hair].join();
  if(inst.faceKey!==fk){inst.faceKey=fk;inst.faceObj?.removeFromParent();inst.faceObj=null;
   const head=inst.pieces.find(x=>x.slot==="head"),bone=inst.model.getObjectByName("Head");
   if(head&&bone&&(p.face||fx.brow||fx.mouth||fx.cheek)){const spot=inst.spot;if(spot){inst.faceObj=faceGroup(spot,p.face|0,fx);bone.add(inst.faceObj);}}
   inst.look="";}
  const tk=(p.tie|0)+"|"+(p.tie?hairHexOf(inst,p):"")+"|"+(inst.headFrame?.uuid||"");
  if(inst.tieKey!==tk){inst.tieKey=tk;dropOwnedAppearance(inst,"tieObj");if(p.tie&&inst.headFrame){inst.tieObj=tieGroup(p.tie|0,hairHexOf(inst,p),inst.hatFit);inst.headFrame.add(inst.tieObj);}inst.hatKey="";}
  const key=JSON.stringify(p.colors)+"|"+(p.face|0)+"|"+(p.varsity?1:0)+"|"+(p.brow|0);if(inst.look===key)return;inst.look=key;
  // 과잠: 학교 색 상의 + 가슴 로고와 흰 테두리(가슴 뼈에 붙임)
  dropOwnedAppearance(inst,"badge");
  if(p.varsity&&inst.chestSpot&&inst.chestBone){inst.badge=varsityBadge(inst.chestSpot);inst.chestBone.add(inst.badge);}
  if(p.varsity&&!p.colors.top)p={...p,colors:{...p.colors,top:schoolColor()}};
  // 머리 부품은 이름에 Hair가 든 재질만 머리 색을 입힌다(모자, 왕관, 안전모까지 까맣게 칠하지 않게)
  const isHair=n=>/hair|moustache/i.test(n||""),hasHair=inst.pieces.some(pc=>pc.slot==="head"&&pc.src.some(s=>isHair(s.name)));
  for(const pc of inst.pieces){
   const hex=p.colors[colorOfPart[pc.slot]],skinHex=p.colors.skin,tint=(s,i)=>pc.slot==="head"?hasHair&&isHair(s.name):i===pc.main;
   const m=pc.src.map((s,i)=>isSkin(s.name)?paintFor(s,skinHex,/darker/i.test(s.name)):tint(s,i)?paintFor(s,hex):pc.slot==="head"&&p.face&&inst.spot&&isEyeMat(s.name)&&i!==pc.main?hideMat:pc.slot==="head"&&p.brow&&inst.spot&&/eyebrow/i.test(s.name)?hideMat:s);
   const mh=AV().material;if(mh){const part=parts.get(p[pc.slot]);for(let i=0;i<m.length;i++){const r=mh(m[i],{slot:pc.slot,outfit:part?.outfit,part:part?.id,src:pc.src[i],main:i===pc.main,skin:isSkin(pc.src[i]?.name),swap:!!pc.swap});if(r)m[i]=r;}}
   pc.mesh.material=m.length>1?m:m[0];
  }
 }
 // 캐릭터 하나에 소품 달기(보행자, 미리보기). 내 캐릭터는 campus-style.js가, 멀티 친구는 campus-social.js가 단다.
 function wearProps(inst,ids,shadow){
  ids=(ids||[]).filter(id=>K.style?.item?.(id));const key=ids.join();if(inst.propKey===key)return;
  for(const g of inst.props||[])g.removeFromParent();inst.props=[];inst.propKey=key;
  for(const id of ids){const it=K.style.item(id),at=it.slot==="back"?inst.backFrame||inst.bodyFrame:it.slot==="neck"||it.slot==="outer"?inst.bodyFrame:it.slot==="hat"?inst.hatFrame||inst.headFrame:inst.headFrame;if(!at)continue;
   const g=K.style.make(id);if(!shadow)g.traverse(o=>{o.castShadow=false;});at.add(g);inst.props.push(g);}
 }
 function release(inst){
  globalThis.KRPG?.avatarBake?.unbake(inst); // 구운 몸(campus-avatarbake.js)은 풀어서 돌려놓는다(옷장 미리보기가 같은 묶음을 다시 쓴다)
  restoreSeat(inst);restoreStride(inst);if(inst.strideState?.legs)for(const leg of inst.strideState.legs)leg.floor=0;inst.strideFrom=inst.appliedStride=1;inst.strideAmp=1;inst.groundProbe=null;inst.airT=undefined;inst.dip=inst.lift=inst.land=0;wearProps(inst,[]);inst.mixer.stopAllAction();inst.clip=null;inst.wrapper.removeFromParent();inst.wrapper.rotation.set(0,0,0);inst.wrapper.position.set(0,0,0); // 미리보기에서 돌린 각도가 남으면 다음에 입는 사람이 거꾸로 걷는다
  // Cap the entire idle pool, not just each outfit. Random crowd combinations can otherwise retain hundreds of rigs.
  let idleCount=0;for(const [key,entries] of pool){if(entries.length)idleCount+=entries.length;else pool.delete(key);}
  const list=pool.get(inst.key)||[];if(list.length<4&&idleCount<24){list.push(inst);pool.set(inst.key,list);}
  else{dropOwnedAppearance(inst,"tieObj");dropOwnedAppearance(inst,"badge");inst.mixer.uncacheRoot(inst.model);for(const p of inst.pieces)p.mesh.skeleton?.dispose();}
 }
 function play(inst,name,rate=1){
  if(!inst.actions[name])name="idle";
  const next=inst.actions[name];next.setEffectiveTimeScale(rate);
  if(inst.clip===name)return;
  const old=inst.actions[inst.clip];next.reset().setEffectiveWeight(1).play();
  // Match stride length to the same crossfade as the animation. A stop
  // should ease out the previous stride instead of teleporting the shoes.
  inst.strideFrom=old&&(name==="walk"||name==="run"||name==="idle")?inst.appliedStride||1:1;
  // Left heel contact is near phase .10 of Walk and .50 of Run. Keep
  // the same leading foot when toggling sprint, including the longer F clips.
  if(old&&((name==="run"&&inst.clip==="walk")||(name==="walk"&&inst.clip==="run"))){
   const phase=old.time/old.getClip().duration;
   next.time=((phase+(name==="run"?.4:.6))%1)*next.getClip().duration;
  }
  if(old&&old!==next)old.crossFadeTo(next,.16,false);
  inst.clip=name;
 }
 // 앉은 자세(차, 셔틀 좌석): 원본 묶음에 앉기 동작이 없어 허벅지와 무릎만 캐릭터 옆축으로 접는다
 const qa=new T.Quaternion(),qp=new T.Quaternion(),ax=new T.Vector3();
 function bend(bone,angle,inst){
  if(!bone||!angle)return;
  inst.wrapper.getWorldQuaternion(qa);ax.set(1,0,0).applyQuaternion(qa);
  bone.parent.getWorldQuaternion(qp);ax.applyQuaternion(qp.invert());
  bone.quaternion.premultiply(qa.setFromAxisAngle(ax.normalize(),angle));bone.updateMatrixWorld(true);
 }
 // The mixer may skip writing constant quaternion samples. Remove our previous
 // seating overlay before sampling another frame (or returning a rig to the pool).
 function restoreSeat(inst){
  const pose=inst.seatPose;if(!pose?.active)return;
  for(const [bone,q] of pose.bones)bone.quaternion.copy(q);
  for(const foot of pose.feet||[]){foot.f.position.copy(foot.pos);foot.f.quaternion.copy(foot.q);}
  pose.active=false;
 }
 function restoreStride(inst){
  const st=inst.strideState;if(!st?.active)return;
  for(const [o,v] of st.saved)(v.isQuaternion?o.quaternion:o.position).copy(v);
  st.active=false;
 }
 function sit(inst,s){
  restoreSeat(inst);
  if(s<=.01)return;inst.wrapper.updateMatrixWorld(true);
  const pose=inst.seatPose??={active:false,bones:["UpperLegL","LowerLegL","UpperLegR","LowerLegR"].map(name=>inst.bones[name]).filter(Boolean).map(bone=>[bone,new T.Quaternion()]),
   feet:inst.legRig?["L","R"].map(side=>{const {l,f}=inst.legRig[side];return {l,f,pos:new T.Vector3(),q:new T.Quaternion(),relative:new T.Matrix4(),local:new T.Matrix4(),scale:new T.Vector3()};}):[]};
  for(const [bone,q] of pose.bones)q.copy(bone.quaternion);
  // The authored foot bones are separate root targets, not children of the shins.
  // Preserve their sampled transform relative to the shin as the knees bend.
  for(const foot of pose.feet){const {l,f}=foot;foot.pos.copy(f.position);foot.q.copy(f.quaternion);foot.relative.copy(l.matrixWorld).invert().multiply(f.matrixWorld);}
  pose.active=true;
  for(const side of ["L","R"]){bend(inst.bones["UpperLeg"+side],-1.5*s,inst);bend(inst.bones["LowerLeg"+side],1.55*s,inst);}
  for(const foot of pose.feet){const {l,f}=foot;foot.local.copy(f.parent.matrixWorld).invert().multiply(l.matrixWorld).multiply(foot.relative);foot.local.decompose(f.position,f.quaternion,foot.scale);f.quaternion.normalize();f.updateMatrixWorld(true);}
 }
 // The Quaternius feet are animated directly under Root. Record the ankle
 // socket in bind space once, before any crossfade can distort its offset.
 function bindLegRig(byName){
  const hips=byName.get("UpperLegL")?.parent;
  if(!hips?.parent)return null;
  function side(k){
   const u=byName.get("UpperLeg"+k),l=byName.get("LowerLeg"+k),f=byName.get("Foot"+k);
   if(!u||!l||!f||l.parent!==u||u.parent!==hips||f.parent!==hips.parent)return null;
   const ankle=l.worldToLocal(f.getWorldPosition(new T.Vector3()));
   if(!(ankle.length()>.01&&l.position.length()>.01))return null;
   return {u,l,f,ankle};
  }
  const L=side("L"),R=side("R");
  return L&&R?{hips,L,R}:null;
 }
 // Solve in Root and Body space. This keeps the solution independent of
 // player yaw, world-coordinate precision and parent transforms.
 function aim(bone,from,to){
  if(from.lengthSq()<1e-12||to.lengthSq()<1e-12)return;
  bone.quaternion.premultiply(qa.setFromUnitVectors(from.normalize(),to.normalize())).normalize();
 }
 const legAxis=new T.Vector3(),pole=new T.Vector3(),knee=new T.Vector3(),tmpLeg=new T.Vector3();
 const invHip=new T.Quaternion(),invThigh=new T.Quaternion();
 function stride(inst,dt){
  const g=inst.legRig,amp=inst.strideAmp||1,lift=inst.lift||0,dip=inst.dip||0;
  inst.strideAmp=1;
  if(!g)return;
  const sample=inst.actions?.[inst.clip],mix=sample?.getEffectiveWeight?.()??1;
  const from=inst.strideFrom||1;
  const swing=inst.appliedStride=from+(amp-from)*mix;
  const ground=inst.groundProbe;
  if(!ground&&inst.strideState)for(const i of inst.strideState.legs)i.floor=0;
  if(swing<1.001&&lift<.001&&dip<.001&&mix>=.9999&&!ground)return;
  const h=g.hips;
  const st=inst.strideState??={active:false,
   saved:[[h,new T.Vector3()],...[g.L,g.R].flatMap(b=>[[b.u,new T.Quaternion()],[b.l,new T.Quaternion()],[b.f,new T.Vector3()]])],
   legs:[g.L,g.R].map(b=>({b,H:new T.Vector3(),F:new T.Vector3(),floor:0}))};
  for(const [o,v] of st.saved)v.copy(v.isQuaternion?o.quaternion:o.position);
  st.active=true;
  invHip.copy(h.quaternion).invert();
  // A high step or a bridge edge can belong to another floor. Only sample
  // small changes close to the current walking surface, for the player.
  const root=h.parent;
  let scale=1;
  if(ground){
   root.updateWorldMatrix(true,false);
   const e=root.matrixWorld.elements;
   scale=Math.max(.01,Math.hypot(e[4],e[5],e[6]));
  }
  let drop=0;
  for(const i of st.legs){
   const {b,H,F}=i;
   H.copy(b.u.position).applyQuaternion(h.quaternion).add(h.position);
   F.copy(b.f.position);
   F.z+=(F.z-h.position.z)*(swing-1);
   F.y+=lift;
   if(ground){
    const p=tmpLeg.copy(F).applyMatrix4(root.matrixWorld);
    const y=ground(p.x,p.z,inst.groundY);
    const delta=Number.isFinite(y)?y-inst.groundY:0;
    const contact=Math.max(0,Math.min(1,(.17-b.f.position.y)/.12));
    const target=Math.abs(delta)<=.26?delta*contact/scale:0;
    i.floor+=(target-i.floor)*(1-Math.exp(-32*dt));
    F.y+=i.floor;
   }
   // A caller can supply an uncalibrated rig for an existing custom outfit.
   if(!b.ankle)b.ankle=b.l.worldToLocal(b.f.getWorldPosition(new T.Vector3()));
   i.a=b.l.position.length();i.c=b.ankle.length();
   i.reach=.9999*(i.a+i.c);
   const x=F.x-H.x,z=F.z-H.z;
   drop=Math.max(drop,H.y-F.y-Math.sqrt(Math.max(0,i.reach*i.reach-x*x-z*z)));
  }
  drop=Math.min(drop,.085)+dip;
  h.position.y-=drop;
  for(const {b,H,F,a,c,reach} of st.legs){
   H.y-=drop;
   const D=legAxis.subVectors(F,H);
   const len=D.length(),d=Math.min(reach,Math.max(Math.abs(a-c)+1e-4,len));
   if(len<1e-8)D.set(0,-1,0);else D.multiplyScalar(1/len);
   F.copy(H).addScaledVector(D,d);
   D.applyQuaternion(invHip);
   // Preserve the sampled knee plane. Near a straight leg use the character's
   // forward axis projected onto the plane perpendicular to the hip-foot line.
   const upper=tmpLeg.copy(b.l.position).applyQuaternion(b.u.quaternion);
   pole.copy(upper).addScaledVector(D,-upper.dot(D));
   if(pole.lengthSq()<1e-7){
    pole.set(0,0,1).applyQuaternion(invHip);pole.addScaledVector(D,-pole.dot(D));
    if(pole.lengthSq()<1e-7)pole.set(0,1,0).cross(D);
   }
   const along=(a*a+d*d-c*c)/(2*d),out=Math.sqrt(Math.max(0,a*a-along*along));
   knee.copy(D).multiplyScalar(along).addScaledVector(pole.normalize(),out);
   pole.copy(D).multiplyScalar(d).sub(knee);
   aim(b.u,upper,knee);
   pole.applyQuaternion(invThigh.copy(b.u.quaternion).invert());
   aim(b.l,tmpLeg.copy(b.ankle).applyQuaternion(b.l.quaternion),pole);
   b.f.position.copy(F);
  }
 }
 // 앉음 정도. 옛 인형은 다리 높이로, 새 인형(rigVersion 2, 다리 기본 높이 .75)은 두 허벅지가 함께 앞으로 들렸는지로 본다(걸을 때는 한쪽씩이라 0).
 function seatAmount(rig){const u=rig.userData;if(u.rigVersion===2){const a=-(u.legL?.rotation.x||0),b=-(u.legR?.rotation.x||0);return Math.max(0,Math.min(1,(Math.min(a,b)-.5)/.55));}
  const y=u.legL?.position.y;return Number.isFinite(y)?Math.max(0,Math.min(1,(y-(u.legRestY??.36))/.70)):0;}
 function fit(inst,h){const s=h/inst.height;inst.wrapper.scale.setScalar(s);inst.wrapper.position.set(0,-inst.minY*s,0);}
 const shown=o=>{for(let p=o;p;p=p.parent){if(!p.visible)return false;if(p===K.scene)return true;}return false;};
 const rigs=new Set();
 function track(rig){if(rig?.userData?.figure&&rig.userData.legL)rigs.add(rig);return rig;}
 // 꾸미기 소품(campus-style.js: 모자, 안경, 목도리)은 userData.propAnchor || torso에 붙는다.
 // 새 캐릭터를 입으면 propAnchor를 그 머리 뼈의 "옛 몸통 좌표 틀"로 바꿔 소품이 새 머리에 맞게 따라간다.
 function setAnchor(rig,inst){if(!rig?.userData)return;rig.userData.propAnchor=inst?.headFrame||null;rig.userData.hatAnchor=inst?.hatFrame||null;rig.userData.bodyAnchor=inst?.bodyFrame||null;rig.userData.backAnchor=inst?.backFrame||null;}

 K.onBuilt(()=>{
  const P=K.player,cam=K.camera,low=K.tier==="low";
  // 보행자는 꽤 멀리까지 새 캐릭터로(가까이서 갑자기 바뀌지 않게). 그 밖은 drawFar()의 구운 캐릭터.
  const budget={peer:low?6:12,other:low?4:8,crowd:low?10:22},range={peer:140,other:90,crowd:low?60:100};
  let profile=null,status="loading",error="",pending=null,player=null,playerHost=null;
  const make0=K.makeStudent;if(typeof make0==="function")K.makeStudent=(...a)=>track(make0(...a));
  K.scene.traverse(o=>{if(o!==P.mesh)track(o);});

  /* 플레이어 */
  function attachPlayer(){
   const host=P.mesh;if(!player||host===playerHost&&player.wrapper.parent===host)return;
   if(playerHost?.userData?.figure){playerHost.userData.figure.visible=true;setAnchor(playerHost,null);}
   player.wrapper.removeFromParent();playerHost=null;
   if(!host?.userData?.figure||!host.userData.legL)return;
   host.add(player.wrapper);fit(player,1.75/Math.max(.001,host.scale.y));
   host.userData.figure.visible=false;playerHost=host;
   setAnchor(host,player);
  }
  let loads=0;
  async function wear(p){
   const id=++loads;status="loading";error="";
   try{
    const inst=sameParts(player?.parts,p)?player:await make(p);
    if(id!==loads){if(inst!==player)release(inst);return false;}
    paint(inst,p);
    if(inst!==player){play(inst,"idle");inst.mixer.update(0);const old=player;player=inst;playerHost=null;attachPlayer();if(old)release(old);}
    profile=p;status="ready";sendLook();return true;
   }catch(e){if(id===loads){status=player?"ready":"failed";error=String(e.message||e);console.warn("Avatar fallback:",error);}return false;}
  }
  function apply(raw){pending=wear(normalize(raw));return pending;}
  function persist(){
   try{localStorage.setItem(KEY,JSON.stringify(profile));}catch(_){return false;}
   // The saved profile is sufficient on reload; the intro marker is best effort.
   try{localStorage.setItem(INTRO,"1");}catch(_){}
   return true;
  }
  const playerClip=()=>K.combat?.down?"death":P.jumping?"run":K.vehicles?.transition?"interact":K.combat?.reacting?"interact":P.speed>.15&&!K.vehicles?.active?(P.run?"run":"walk"):"idle";

  /* 멀티: 내 모양을 look 칸에 실어 보낸다 */
  let wrapped=null,lastSent="";
  function wrapNet(){
   const n=K.net;if(!n?.look||wrapped===n)return;wrapped=n;const orig=n.look.bind(n);
   n.look=(list,home)=>{const rest=(Array.isArray(list)?list:[]).filter(x=>!isCode(x));if(!profile)return orig(rest.slice(0,3),home);return orig(encode(profile,K.style?.worn?.()||rest).slice(0,3),home);};
  }
  function sendLook(){wrapNet();const n=K.net;if(!n?.online||!profile)return;const code=encode(profile,K.style?.worn?.()||[]).join();if(code===lastSent)return;lastSent=code;n.look(K.style?.worn?.()||[],K.travel?.home?.());}
  K.on?.("netStatus",()=>{lastSent="";sendLook();});
  K.on?.("levelup",e=>{const opened=Object.entries(unlocks).filter(([,lv])=>lv===e?.level).map(([o])=>o);
   if(opened.length)K.toast?.(L("새 옷이 열렸어요! 내 생활 → 꾸미기에서 입어 보세요.","New outfits unlocked! Try them in My life → Wardrobe."));});

  /* 다른 사람들 */
  const dressed=new Map(),loading=new Set(),scratch=new T.Vector3();let wanted=new Set(),choose=0;
  const colorHex=rig=>{const c=rig?.userData?.body?.material?.color;return c?"#"+c.getHexString():undefined;};
  function lookOf(c){
   if(c.kind==="peer")return decode(c.obj.pose?.look)||seeded(c.obj.id,colorHex(c.host));
   if(c.kind==="crowd")return seeded("p"+c.obj.index,"#"+c.obj.color.getHexString());
   const own=AV().lookFor?.(c.host);if(own)return {...normalize(own),style:own.style||[]};
   return seeded(c.host.uuid,colorHex(c.host));
  }
  function candidates(){
   const out=[],cp=cam.position,peers=K.net?.peers;
   // Online rigs have their own budget and lifecycle, not the local NPC registry.
   if(peers)for(const peer of peers.values()){const m=peer.mesh;if(!m)continue;rigs.delete(m);if(!shown(m)||peer.pose?.vehicle)continue;m.getWorldPosition(scratch);out.push({kind:"peer",key:m,host:m,obj:peer,d:scratch.distanceTo(cp)});}
   for(const rig of rigs){
    if(rig===P.mesh||out.some(o=>o.host===rig))continue;
    if(!rig.parent){if(!dressed.has(rig))rigs.delete(rig);continue;}
    if(!shown(rig))continue;rig.getWorldPosition(scratch);out.push({kind:"other",key:rig,host:rig,obj:rig,d:scratch.distanceTo(cp)});
   }
   K.combat?.pedestrians?.forEach((person,i)=>{if(person.driver)return;person.index??=i;out.push({kind:"crowd",key:person,host:null,obj:person,d:person.position.distanceTo(cp)});});
   // 이미 입은 사람은 조금 더 멀어질 때까지 둔다(경계에서 깜빡이지 않게)
   return ["peer","other","crowd"].flatMap(k=>out.filter(o=>o.kind===k&&o.d<range[k]*(dressed.has(o.key)?1.15:1)).sort((a,b)=>(a.d*(dressed.has(a.key)?.85:1))-(b.d*(dressed.has(b.key)?.85:1))).slice(0,budget[k]));
  }
  // A candidate may disappear or enter a vehicle between scans, including during a GLB load.
  function validCandidate(c){
   if(c.kind==="crowd")return !c.obj.driver&&!!K.combat?.pedestrians?.includes(c.obj);
   if(c.kind==="peer")return K.net?.peers?.get(c.obj.id)===c.obj&&!c.obj.pose?.vehicle&&shown(c.host);
   return shown(c.host);
  }
  // A missing or temporarily unavailable GLB must not restart a crowd load every scan (400 ms).
  const dressRetry=new WeakMap();
  function dress(c){
   if(dressed.has(c.key)||loading.has(c.key)||(dressRetry.get(c.key)||0)>performance.now())return;
   let look=lookOf(c);loading.add(c.key);
   make(look).then(inst=>{
    loading.delete(c.key);dressRetry.delete(c.key);
    if(!wanted.has(c.key)||!validCandidate(c)){release(inst);return;}
    // Loading can finish between candidate scans, after a peer changes outfit or enters a vehicle.
    if(c.kind==="peer"){
     const latest=lookOf(c);
     if(!sameParts(look,latest)){release(inst);return;}
     look=latest; // Colors and facial details can use the skeleton that just finished loading.
    }
    paint(inst,look);play(inst,"idle");if(c.kind!=="peer")wearProps(inst,look.style,false);
    const rec={inst,kind:c.kind,obj:c.obj,host:c.host,last:new T.Vector3(),speed:0,first:true,lookKey:JSON.stringify(look)};
    if(c.host){c.host.add(inst.wrapper);fit(inst,1.75);c.host.userData.figure.visible=false;setAnchor(c.host,inst);}
    else{K.scene.add(inst.wrapper);c.obj.avatarDressed=true;}
    // 그림자는 내 캐릭터와 멀티 친구만(보행자까지 그리면 그림자 그리기 호출이 배로 는다)
    setAvatarShadows(inst,!low&&c.kind==="peer");
    dressed.set(c.key,rec);
   }).catch(e=>{loading.delete(c.key);dressRetry.set(c.key,performance.now()+10000);console.warn("Avatar crowd fallback:",e.message||e);});
  }
  function undress(key){
   const r=dressed.get(key);if(!r)return;dressed.delete(key);
   if(r.host?.userData?.figure){r.host.userData.figure.visible=!farReady;setAnchor(r.host,null);}
   if(r.kind==="crowd")r.obj.avatarDressed=false;
   if(r.neck?.active)r.neck.head.quaternion.copy(r.neck.base);
   release(r.inst);
  }
  // A departing mesh may still be parented to its detached group.
  K.on?.("netPeerRemoved",mesh=>{rigs.delete(mesh);wanted.delete(mesh);undress(mesh);});
  function animateRig(r,dt){
   const host=r.host;host.getWorldPosition(scratch);
   if(r.first){r.last.copy(scratch);r.first=false;}
   const v=Math.hypot(scratch.x-r.last.x,scratch.z-r.last.z)/Math.max(dt,1e-3);r.last.copy(scratch);
   r.speed+=(Math.min(v,20)-r.speed)*Math.min(1,dt*6);
   const seat=seatAmount(host);host.userData.figure.visible=false;
   let clip="idle",rate=1;
   if(r.kind==="peer"&&r.obj.hp<=0)clip="death";
   else if(seat>.2)clip="idle";
   else if(Math.abs(host.userData.armR?.rotation.x||0)>1.2)clip="punchR";
   else if(Math.abs(host.userData.armL?.rotation.x||0)>1.2)clip="punchL";
   else if(r.speed>4.2){clip="run";rate=gaitRate(r.inst,"run",r.speed,.85,1.65);}
   else if(r.speed>.35){clip="walk";rate=gaitRate(r.inst,"walk",r.speed,.7,1.9);}
   if(r.kind==="peer"){const look=lookOf(r),k=JSON.stringify(look);if(k!==r.lookKey){
    if(sameParts(look,r.inst.parts)){paint(r.inst,look);r.lookKey=k;}else{undress(host);return;}}}
   play(r.inst,clip,rate);tick(r.inst,dt);sit(r.inst,seat);
  }
  function animateCrowd(r,dt){
   const p=r.obj,w=r.inst.wrapper;
   // Undo the last additive pose even when the mixer skips a constant track.
   if(r.neck?.active){r.neck.head.quaternion.copy(r.neck.base);r.neck.active=false;}
   const s=1.75*(p.stature||1)/r.inst.height;w.scale.setScalar(s);w.position.copy(p.position);w.position.y-=r.inst.minY*s;
   const sp=Math.hypot(p.position.x-r.last.x,p.position.z-r.last.z)/Math.max(dt,1e-3);
   if(r.first){r.first=false;r.speed=0;}else r.speed+=(Math.min(sp,20)-r.speed)*Math.min(1,dt*6);
   r.last.copy(p.position);
   let clip="idle",rate=1;
   if(p.prone>0)clip="death";else if(p.impact)clip="hit";
   else if(p.jabbing||p.windup>0)clip="punchR";
   else if(r.speed>3.6){clip="run";rate=gaitRate(r.inst,"run",r.speed/(p.stature||1),.85,1.6);}
   else if(r.speed>.25){clip="walk";rate=gaitRate(r.inst,"walk",r.speed/(p.stature||1),.7,1.9);}
   const free=clip==="walk"||clip==="idle",dx=P.pos.x-p.position.x,dz=P.pos.z-p.position.z;
   const enabled=free&&!p.anger&&!p.pull&&!K.vehicles?.active&&!K.vehicles?.transition&&!K.combat?.down&&Math.abs(P.pos.y-p.position.y)<2.4;
   const known=!!p.talked;
   if(!free||p.anger)r.facing=p.yaw;
   w.rotation.set(0,pedestrianFacing(r,p.yaw,dt),0);
   pedestrianAttention(r,dt,enabled?dx:Infinity,dz,r.facing,p.index||0,known,p.chat>0||clip==="wave");
   play(r.inst,clip,rate);tick(r.inst,dt);
   if(free&&!p.anger)posePedestrianHead(r);
   else{r.gaze=r.nod=0;r.nodTime=null;}
  }
  // Adapted from yj-yu/koreaworld-rpg public/npc/npc.js. Notice someone once
  // per approach. Give a short nod at close range, then look back to the path.
  // The outer radius keeps someone hovering near the inner edge from retriggering.
  function pedestrianAttention(r,dt,dx,dz,yaw,seed,known,talking){
   const d2=dx*dx+dz*dz,reach=known?7:4.5+(seed%5)*.4;
   if(!(d2<81))r.noticed=false;
   let target=0;
   if(d2>.09&&d2<(talking?64:reach*reach)){
    const delta=Math.atan2(dx,dz)-yaw,a=Math.atan2(Math.sin(delta),Math.cos(delta));
    if(Math.abs(a)<1.75){
     if(!r.noticed){r.noticed=true;r.noticeTime=0;}
     if(r.noticeTime<1.25+(seed%7)*.14||talking){
      target=Math.max(-.86,Math.min(.86,a));
      if(d2<9&&r.nodTime==null&&(known||talking||seed%3===0))r.nodTime=0;
     }
    }
   }
   if(r.noticed)r.noticeTime+=dt;
   r.gaze=(r.gaze||0)+(target-(r.gaze||0))*(-Math.expm1(-dt*7));
   if(Math.abs(r.gaze)<.0005&&!target)r.gaze=0;
   if(r.nodTime!=null)r.nodTime+=dt;
   r.nod=r.nodTime!=null&&r.nodTime<.62 ? .14*Math.sin(Math.PI*r.nodTime/.62)**2 : 0;
   if(!r.noticed&&!r.nod)r.nodTime=null;
  }
  // Keep collision headings exact. Smooth only the model, along the shortest arc.
  function pedestrianFacing(r,yaw,dt){
   if(r.facing==null)r.facing=yaw;
   const a=yaw-r.facing;
   return r.facing+=Math.atan2(Math.sin(a),Math.cos(a))*(-Math.expm1(-dt*12));
  }
  function posePedestrianHead(r){
   if((!r.gaze&&!r.nod)||!r.inst.model)return;
   const head=r.neck?.head||r.inst.model.getObjectByName("Head");
   if(!head?.parent)return;
   const q=r.neck??={head,base:new T.Quaternion(),rel:new T.Quaternion(),delta:new T.Quaternion(),axis:new T.Vector3()};
   q.base.copy(head.quaternion);
   head.parent.getWorldQuaternion(q.rel);
   r.inst.wrapper.getWorldQuaternion(q.delta);
   q.rel.invert().multiply(q.delta);
   head.quaternion.premultiply(q.delta.setFromAxisAngle(q.axis.set(1,0,0).applyQuaternion(q.rel).normalize(),r.nod));
   head.quaternion.premultiply(q.delta.setFromAxisAngle(q.axis.set(0,1,0).applyQuaternion(q.rel).normalize(),r.gaze));
   q.active=true;
  }
   /* 먼 사람: 예전 관절 인형 대신 새 캐릭터를 한 자세로 구워 InstancedMesh 하나로 그린다(몸 하나에 서기, 앉기 두 개).
     가까운 사람은 위의 스켈레탈 캐릭터, 그 밖은 모두 이것. 상의, 하의, 신발, 피부, 머리 색은 사람마다 인스턴스 값으로. */
  const FAR_SLOT={top:1,legs:2,feet:3},farKinds=new Map(),farLook=new WeakMap(),farMat=new Map();let farBaking=null,farReady=false,farCap=0;
  const isHairName=n=>/hair|moustache/i.test(n||"");
  function farMaterial(){
   const m=new T.MeshLambertMaterial({vertexColors:true});
   m.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace("#include <common>","#include <common>\nattribute float slot;attribute vec3 iTop,iLegs,iFeet,iSkin,iHair;attribute vec2 iLeg;")
    .replace("#include <begin_vertex>","#include <begin_vertex>\nif(transformed.y<.86&&abs(transformed.x)<.2){float a=transformed.x>0.?iLeg.x:iLeg.y,c=cos(a),s=sin(a),y=transformed.y-.86;transformed.y=.86+c*y-s*transformed.z;transformed.z=s*y+c*transformed.z;}")
    .replace("#include <color_vertex>","#include <color_vertex>\nif(slot>.5)vColor=slot<1.5?iTop:slot<2.5?iLegs:slot<3.5?iFeet:slot<4.5?iSkin:iHair;");};
   m.customProgramCacheKey=()=>"etaverse-far-avatar";return m;
  }
  async function bakeFar(body,seated){
   const look=normalize({...(firstPreset(body)||{}),body,colors:{}}),inst=await make(look);
   play(inst,"idle");inst.mixer.update(.4);reshape(inst);fit(inst,1.75);if(seated)sit(inst,1);inst.wrapper.updateMatrixWorld(true);
   const P3=[],C3=[],S1=[],I=[],v=new T.Vector3(),base={};
   for(const pc of inst.pieces){
    const mesh=pc.mesh;if(!mesh.visible||pc.builtinHat)continue;
    const g=mesh.geometry,pos=g.attributes.position,start=P3.length/3,mats=pc.src;
    const vs=new Int8Array(pos.count).fill(-1); // 정점별 재질 번호(그룹에서)
    const groups=g.groups.length?g.groups:[{start:0,count:g.index?g.index.count:pos.count,materialIndex:0}];
    for(const gr of groups)for(let k=gr.start;k<gr.start+gr.count;k++){const i=g.index?g.index.getX(k):k;if(vs[i]<0)vs[i]=gr.materialIndex;}
    for(let i=0;i<pos.count;i++){
     v.fromBufferAttribute(pos,i);if(mesh.isSkinnedMesh)mesh.applyBoneTransform(i,v);v.applyMatrix4(mesh.matrixWorld);P3.push(v.x,v.y,v.z);
     const mi=Math.max(0,vs[i]),m=mats[mi]||mats[0],c=m?.color||{r:.5,g:.5,b:.5};
     const slot=isSkin(m?.name)?4:pc.slot==="head"?(isHairName(m?.name)?5:0):mi===pc.main?FAR_SLOT[pc.slot]||0:0;
     if(slot&&!base[slot])base[slot]=[c.r,c.g,c.b];
     C3.push(c.r,c.g,c.b);S1.push(slot);
    }
    if(g.index)for(const gr of groups)for(let k=gr.start;k<gr.start+gr.count;k++)I.push(start+g.index.getX(k));
    else for(let k=0;k<pos.count;k++)I.push(start+k);
   }
   release(inst);
   const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(P3,3));g.setAttribute("color",new T.Float32BufferAttribute(C3,3));g.setAttribute("slot",new T.Float32BufferAttribute(S1,1));
   g.setIndex(I);g.computeVertexNormals();
   const mesh=new T.InstancedMesh(g,farMat.get("m")||farMat.set("m",farMaterial()).get("m"),1);mesh.name="etaverse-far-avatar";mesh.frustumCulled=false;mesh.castShadow=false;mesh.count=0;
   const kind={mesh,base,n:0,cap:0,attrs:null};grow(kind,64);K.scene.add(kind.mesh);return kind;
  }
  function grow(kind,cap){
   if(kind.cap>=cap)return;cap=Math.max(cap,kind.cap*2);const old=kind.mesh;
   const m=new T.InstancedMesh(old.geometry,old.material,cap);m.name=old.name;m.frustumCulled=false;m.castShadow=false;m.count=0;m.instanceMatrix.setUsage(T.DynamicDrawUsage);
   kind.attrs={};for(const a of ["iTop","iLegs","iFeet","iSkin","iHair","iLeg"]){const n=a==="iLeg"?2:3,at=new T.InstancedBufferAttribute(new Float32Array(cap*n),n);at.setUsage(T.DynamicDrawUsage);old.geometry.setAttribute(a,at);kind.attrs[a]=at;}
   if(old.parent){old.parent.add(m);old.removeFromParent();old.dispose();}kind.mesh=m;kind.cap=cap;
  }
  function startFar(){
   if(farBaking)return;
   farBaking=Promise.all([...bodies.keys()].flatMap(b=>[false,true].map(s=>bakeFar(b,s).then(k=>farKinds.set(b+(s?"|sit":""),k)))))
    .then(()=>{farReady=true;},e=>{console.warn("Avatar far fallback:",e.message||e);farKinds.clear();});
  }
  const farPhase=new WeakMap(),tmpC=new T.Color(),mFar=new T.Matrix4(),qFar=new T.Quaternion(),sFar=new T.Vector3(),eFar=new T.Euler();
  const hex3=(h,d)=>h?(tmpC.set(h),[tmpC.r,tmpC.g,tmpC.b]):d||[.5,.5,.5];
  function farPut(look,seated,matrix,legL=0,legR=0){
   const kind=farKinds.get(look.body+(seated?"|sit":""))||farKinds.get(look.body);if(!kind)return false;
   if(kind.n>=kind.cap)grow(kind,kind.n+1);const i=kind.n++,c=look.colors||{},b=kind.base,f=AV().far?.(look)||{};
   kind.mesh.setMatrixAt(i,matrix);
   const put=(a,h,d)=>{const x=hex3(h,d);kind.attrs[a].setXYZ(i,x[0],x[1],x[2]);};
   put("iTop",f.top||c.top,b[1]);put("iLegs",f.legs||c.bottom,b[2]);put("iFeet",f.feet||c.shoes,b[3]);put("iSkin",c.skin,b[4]);put("iHair",c.hair||BLACK_HAIR,b[5]);kind.attrs.iLeg.setXY(i,seated?0:legL,seated?0:legR);
   return true;
  }
  function farLookOf(c){let l=farLook.get(c.key);if(!l||c.kind==="peer"){l=lookOf(c);farLook.set(c.key,l);}return l;}
  // 매 프레임: 가까이 입힌 사람을 뺀 나머지를 먼 캐릭터로
  /* 먼 사람 걸러내기(2026-12-05): 구운 캐릭터는 한 사람 6천 삼각형이라, 화면 밖이나 몇 픽셀로 줄어드는 거리(데스크톱 360m, 휴대폰 220m)는 그리지 않는다.
     경북대 데스크톱에서 200~940m 밖 67명이 42만 삼각형을 쓰고 있었다. 걸러낸 사람도 '그렸다'로 쳐서 옛 인형이나 군중 상자가 대신 나오지 않게 한다. */
  const farFr=new T.Frustum(),farPV=new T.Matrix4(),farSp=new T.Sphere(new T.Vector3(),1.2),FAR_MAX=K.tier==="low"?220:360;
  function farCull(pos){const c=K.camera;if(!c)return false;if(c.position.distanceToSquared(pos)>FAR_MAX*FAR_MAX)return true;farSp.center.copy(pos);farSp.center.y+=.9;return !farFr.intersectsSphere(farSp);}
  const farPos=new T.Vector3();
  function drawFar(){
   if(!farReady)return;
   for(const k of farKinds.values())k.n=0;
   if(K.camera){K.camera.updateMatrixWorld();farFr.setFromProjectionMatrix(farPV.multiplyMatrices(K.camera.projectionMatrix,K.camera.matrixWorldInverse));}
   const peers=K.net?.peers;
   if(peers)for(const peer of peers.values()){const m=peer.mesh;if(!m||dressed.has(m)||!shown(m)||!m.userData?.figure)continue;
    if(farCull(farPos.setFromMatrixPosition(m.matrixWorld))){m.userData.figure.visible=false;continue;}
    m.userData.figure.visible=!farPut(farLookOf({kind:"peer",key:m,host:m,obj:peer}),seatAmount(m)>.5,m.matrixWorld,m.userData.legL?.rotation.x||0,m.userData.legR?.rotation.x||0);}
   for(const rig of rigs){if(rig===P.mesh||dressed.has(rig)||!rig.parent||!shown(rig))continue;
    if(farCull(farPos.setFromMatrixPosition(rig.matrixWorld))){rig.userData.figure.visible=false;continue;}
    rig.userData.figure.visible=!farPut(farLookOf({kind:"other",key:rig,host:rig,obj:rig}),seatAmount(rig)>.5,rig.matrixWorld,rig.userData.legL?.rotation.x||0,rig.userData.legR?.rotation.x||0);}
   K.combat?.pedestrians?.forEach((p,i)=>{
    p.index??=i;p.avatarFar=false;if(dressed.has(p)||p.driver)return;
    if(farReady&&farKinds.size&&farCull(p.position)){p.avatarFar=true;return;}
    const s=1.75*(p.stature||1)/1.75;eFar.set(p.prone?-Math.PI/2*Math.min(1,p.prone/.35):0,p.yaw,0,"YXZ");
    mFar.compose(p.position,qFar.setFromEuler(eFar),sFar.set(s,s,s));const ph=farPhase.get(p),mv=ph!=null&&ph!==p.phase&&!p.prone;farPhase.set(p,p.phase);const sw=mv?Math.sin(p.phase||0)*.42:0;
    p.avatarFar=farPut(farLookOf({kind:"crowd",key:p,host:null,obj:p}),false,mFar,-sw,sw);});
   for(const k of farKinds.values()){k.mesh.count=k.n;if(k.n){k.mesh.instanceMatrix.needsUpdate=true;for(const a of Object.values(k.attrs))a.needsUpdate=true;}}
  }
  K.avatarCrowd=person=>!!(person.avatarDressed||person.avatarFar);

  K.avatar={
   get status(){return status},get error(){return error},get profile(){return structuredClone(profile)},
   get clip(){return player?.clip==null?null:clipNames[player.clip]},get model(){return player?.model||null},get mixer(){return player?.mixer||null},
   get skinCount(){return player?.skin||0},get pending(){return pending},
   get parts(){return order.map(id=>{const p=parts.get(id);return {id,body:p.body,slot:p.slot,label:p.label};})},
   get presets(){return [...presets.values()].map(p=>({id:p.id,body:p.body,label:p.label}))},
   get dressed(){return [...dressed.values()].map(r=>({kind:r.kind,parts:r.inst.key,clip:r.inst.clip}))},
   register,encode,decode,normalize,styleOf,
   apply:async raw=>{const ok=await apply(raw);if(ok)persist();return ok;},open:(first)=>open(first)
  };

  K.onFrame(dt=>{
   dt=Math.min(.1,Math.max(0,Number(dt)||0));
   if(!parts.size)return;
   wrapNet();
   if(player){
    if(P.mesh!==playerHost)attachPlayer();
    if(playerHost&&playerHost.visible){
     playerHost.userData.figure.visible=false;
     player.groundY=P.pos?.y;
     player.groundProbe=Number.isFinite(player.groundY)&&!P.jumping&&!K.vehicles?.active&&!K.vehicles?.transition&&!K.combat?.down&&!K.combat?.reacting&&!K.avatar?.perch&&!K.interiors?.active&&typeof K.walkHeightAt==="function"?K.walkHeightAt:null;
     const name=wavePending>0?"wave":playerClip(),speed=!P.jumping&&(name==="walk"||name==="run")?gaitRate(player,name,Math.abs(P.speed),.8,name==="run"?1.7:1.6):1;
     wavePending=Math.max(0,wavePending-dt);
     play(player,name,P.jumping?.75:speed);if(player.legRig){
      // Freeze the stride jump at the nearest open-legged pose. Body clips
      // have different lengths, and landing never changes the physics root.
      const airborne=P.jumping&&player.clip==="run",run=player.actions.run;
      if(airborne&&run){
       const cycle=run.getClip().duration;
       player.airT??=(run.time<cycle*.5?.25:.75)*cycle;
       run.time=player.airT;run.setEffectiveTimeScale(0);
      }else{
       if(player.airT!=null&&(player.clip==="idle"||player.clip==="walk"||player.clip==="run"))player.land=.22;
       player.airT=undefined;
      }
      if(K.vehicles?.active||K.vehicles?.transition||player.clip==="death"){player.land=player.lift=0;}
      player.land=Math.max(0,(player.land||0)-dt);
      player.dip=.065*Math.sin(Math.PI*player.land/.22);
      player.lift=airborne&&Math.abs(P.speed)<2?Math.min(.13,(player.lift||0)+dt*.85):0;
     }
     tick(player,dt);sit(player,seatAmount(playerHost));
    }
   }
   if((choose-=dt)<=0){choose=.4;
    const pick=candidates();wanted=new Set(pick.map(c=>c.key));
    for(const key of [...dressed.keys()])if(!wanted.has(key))undress(key);
    if(K.avatarBake){for(const r of dressed.values())K.avatarBake.check(r.inst);if(player)K.avatarBake.check(player);} // 캐릭터를 그리기 호출 몇 번으로 굽는다(campus-avatarbake.js)
    for(const c of pick)dress(c);
   }
   for(const [key,r] of dressed){
    if(!validCandidate(r)){undress(key);continue;}
    if(r.kind==="crowd")animateCrowd(r,dt);
    else animateRig(r,dt);
   }
   if(!farBaking&&status==="ready")startFar();
   drawFar();
   if(firstRun)firstRunTick(dt);
  });

  /* ---------- 꾸미기 창 ---------- */
  let wavePending=0;
  const css=document.createElement("style");css.textContent=`
#avatar-wardrobe{box-sizing:border-box;margin:0;inset:auto 16px 16px auto;position:fixed;width:min(380px,calc(100vw - 24px));max-height:calc(100dvh - 32px);overflow:auto;padding:16px 16px 12px;border:1px solid #8391a4;border-radius:14px;background:var(--panel,#f6f8fbf2);color:var(--ink,#243047);font:14px system-ui;box-shadow:0 10px 30px #0004;backdrop-filter:blur(10px)}
#avatar-wardrobe::backdrop{background:transparent}
#avatar-wardrobe h2{margin:0 0 4px;font-size:18px}#avatar-wardrobe p{margin:0 0 10px;opacity:.8}
#avatar-wardrobe #avatar-preview{display:block;width:100%;height:240px;margin:6px 0 2px;border-radius:12px;background:radial-gradient(circle at 50% 35%,#ffffff2e,#00000026);touch-action:none;cursor:grab}
#avatar-wardrobe .aw-hint{font-size:12px;text-align:center;margin:0 0 6px}
#avatar-wardrobe .aw-row{display:flex;align-items:center;gap:6px;margin:6px 0}#avatar-wardrobe .aw-row>b{flex:0 0 62px;font-weight:600}
#avatar-wardrobe .aw-step:disabled{opacity:.45;cursor:default}
#avatar-wardrobe .aw-step{flex:0 0 40px;height:40px;border:1px solid #8793a5;border-radius:8px;background:#e1e7ef;color:#202a39;font:inherit;font-size:16px}
#avatar-wardrobe .aw-name{flex:1;text-align:center;padding:9px 4px;border-radius:8px;background:#ffffff14;color:inherit;border:1px solid #8793a5;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#avatar-wardrobe .aw-chips{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 8px}
#avatar-wardrobe .aw-chip{min-height:36px;padding:6px 10px;border:1px solid #8793a5;border-radius:18px;background:#fff;color:#202a39;font:inherit}
#avatar-wardrobe .aw-props .aw-chip{min-width:40px;padding:4px 6px;font-size:18px}#avatar-wardrobe .aw-chip:disabled{opacity:.5}
#avatar-wardrobe .aw-chip[aria-pressed=true]{background:#1a5fb4;color:#fff;border-color:#1a5fb4}
#avatar-wardrobe .aw-sw{display:flex;flex-wrap:wrap;gap:4px;align-items:center;flex:1}
#avatar-wardrobe .aw-sw button{width:24px;height:24px;border-radius:50%;border:2px solid #fff;box-shadow:0 0 0 1px #8793a5;padding:0}
#avatar-wardrobe .aw-sw button[aria-pressed=true]{box-shadow:0 0 0 2px #1a5fb4}
#avatar-wardrobe .aw-sw input{width:26px;height:26px;padding:0;border:0;background:none}
#avatar-wardrobe .aw-bar{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;margin-top:10px;position:sticky;bottom:-12px;background:inherit;padding:8px 0 4px}
#avatar-wardrobe .aw-bar button{min-height:44px;padding:8px 13px;border:1px solid #8793a5;border-radius:8px;background:#e1e7ef;color:#202a39;font:inherit}
#avatar-wardrobe .aw-bar .aw-ok{background:#1a5fb4;color:#fff;border-color:#1a5fb4;font-weight:600}
@media (max-width:640px),(max-height:520px){#avatar-wardrobe{inset:auto 8px 8px 8px;width:auto;max-height:70dvh}#avatar-wardrobe #avatar-preview{height:170px}}`;
  document.head.append(css);
  const dialog=document.createElement("dialog");dialog.id="avatar-wardrobe";dialog.setAttribute("aria-labelledby","avatar-wardrobe-title");
  document.body.append(dialog);
  let draft=null,before=null,camBefore=null,styleBefore=null;
  // 소품 칸을 정해진 값으로(K.style.wear는 누를 때마다 쓰고 벗는다)
  function setStyle(slot,id){const st=K.style?.state;if(!st||(st[slot]||"")===id)return;if(id)K.style.wear(id);else if(st[slot])K.style.wear(st[slot]);stageShow(draft);}
  // A native dialog close event is deferred. Settle the previous session before reopening,
  // and ignore a queued close event while the next session is already open.
  function finishWardrobe(){
   if(dialog.open||!camBefore)return null;
   stageClose();P.clearInput?.();
   const restored=dialog.returnValue!=="ok"?before:null;
   P.cam.yaw=camBefore.yaw;P.cam.dist=camBefore.dist;camBefore=null;
   if(dialog.returnValue!=="ok"){if(restored)apply(restored);if(styleBefore)for(const sl of SSL)setStyle(sl,styleBefore[sl]||"");}
   before=null;styleBefore=null;return restored;
  }
  dialog.addEventListener("close",finishWardrobe);
  function el(tag,txt,parent){const e=document.createElement(tag);if(txt!=null)e.textContent=txt;parent?.append(e);return e;}
  /* 미리보기: 창 안의 작은 3D 무대. 고를 때마다 바로 바뀌고 천천히 돈다(끌어서 돌리기) */
  const stage={canvas:null,renderer:null,scene:null,camera:null,inst:null,raf:0,spin:0,drag:null,token:0,last:0};
  function stageOpen(){
   if(stage.renderer)return;
   const c=stage.canvas||(stage.canvas=document.createElement("canvas"));c.id="avatar-preview";c.setAttribute("role","img");c.setAttribute("aria-label",L("캐릭터 미리보기","Character preview"));
   try{stage.renderer=new T.WebGLRenderer({canvas:c,antialias:true,alpha:true});}catch(_){stage.renderer=null;return;}
   stage.renderer.setPixelRatio(Math.min(2,devicePixelRatio||1));stage.renderer.outputColorSpace=K.renderer?.outputColorSpace||stage.renderer.outputColorSpace;
   const sc=stage.scene=new T.Scene();sc.add(new T.HemisphereLight(0xffffff,0x667788,2.2));const sun=new T.DirectionalLight(0xffffff,2.2);sun.position.set(2,4,3);sc.add(sun);
   const floor=new T.Mesh(new T.CircleGeometry(.7,32),new T.MeshBasicMaterial({color:0x000000,transparent:true,opacity:.18}));floor.rotation.x=-Math.PI/2;sc.add(floor);
   stage.camera=new T.PerspectiveCamera(28,1,.1,20);stage.camera.position.set(0,1.1,4.9);stage.camera.lookAt(0,.9,0);
   // One pointer owns rotation until it ends or loses capture; other fingers cannot steal it.
   c.onpointerdown=e=>{
    if(stage.canvas!==c||stage.drag!==null||e.button!==0)return;
    stage.drag={id:e.pointerId,x:e.clientX};
    try{c.setPointerCapture?.(e.pointerId);}catch(_){stage.drag=null;}
   };
   c.onpointermove=e=>{
    if(stage.canvas!==c||stage.drag?.id!==e.pointerId)return;
    stage.spin+=(e.clientX-stage.drag.x)*.012;stage.drag.x=e.clientX;
   };
   c.onpointerup=c.onpointercancel=c.onlostpointercapture=e=>{
    if(stage.canvas===c&&stage.drag?.id===e.pointerId)stage.drag=null;
   };
   stage.last=performance.now();
   // Compare CSS dimensions, not rounded backing pixels (fractional DPR and height-only resize).
   let lastW=0,lastH=0;
   const loop=now=>{stage.raf=requestAnimationFrame(loop);const dt=Math.min(.1,(now-stage.last)/1000);stage.last=now;
    const w=c.clientWidth|0,h=c.clientHeight|0;if(!w||!h)return;
    if(w!==lastW||h!==lastH){stage.renderer.setSize(w,h,false);lastW=w;lastH=h;stage.camera.aspect=w/h;stage.camera.updateProjectionMatrix();}
    if(stage.drag==null&&qs.get("avatarspin")!=="0")stage.spin+=dt*.5;
    if(stage.inst){stage.inst.wrapper.rotation.y=stage.spin;tick(stage.inst,dt);}
    stage.renderer.render(stage.scene,stage.camera);};
   stage.raf=requestAnimationFrame(loop);
  }
  function stageShow(p){
   if(!stage.renderer)return;const id=++stage.token;
   const swap=inst=>{if(id!==stage.token){release(inst);return;}paint(inst,p);
    if(stage.inst&&stage.inst!==inst){stage.inst.wrapper.removeFromParent();release(stage.inst);}
    stage.inst=inst;wearProps(inst,K.style?.worn?.()||[],true);fit(inst,1.75);inst.wrapper.position.y=-inst.minY*inst.wrapper.scale.y;stage.scene.add(inst.wrapper);if(inst.clip!=="idle"){inst.clip=null;play(inst,"idle");}};
   if(stage.inst&&sameParts(stage.inst.parts,p)){paint(stage.inst,p);wearProps(stage.inst,K.style?.worn?.()||[],true);return;}
   make(p).then(swap).catch(e=>console.warn("Avatar preview:",e.message||e));
  }
  function stageClose(){
   cancelAnimationFrame(stage.raf);stage.token++;stage.drag=null;
   if(stage.inst){stage.inst.wrapper.removeFromParent();release(stage.inst);stage.inst=null;}
   if(stage.renderer){stage.renderer.dispose();stage.renderer.forceContextLoss?.();stage.renderer=null;}
   stage.canvas?.remove();stage.canvas=null; // 잃은 문맥은 되살릴 수 없으니 다음에 새 캔버스
  }
  function preview(){draft=normalize(draft);apply(draft);render();}
  function render(){
   // Rebuilding the wardrobe must not interrupt repeated keyboard activation of a step button.
   const active=document.activeElement,stepFocus=dialog.open&&dialog.contains(active)&&active.matches("button.aw-step")?active.getAttribute("aria-label"):null;
   dialog.replaceChildren();
   const heading=el("h2",L("내 캐릭터 꾸미기","Make your character"),dialog);heading.id="avatar-wardrobe-title";
   el("p",L("헤어, 옷, 신발과 색을 골라 보세요. 고른 모습은 이 기기에 저장되고 멀티 친구들에게도 보입니다.","Pick hair, clothes, shoes and colors. Your look is saved on this device and shown to friends in multiplayer."),dialog);
   if(stage.canvas)dialog.append(stage.canvas);stageShow(draft);
   el("p",L("미리보기를 끌어서 돌려 볼 수 있어요.","Drag the preview to turn it."),dialog).className="aw-hint";
   // 추천 조합
   const chips=el("div",null,dialog);chips.className="aw-chips";
   for(const pr of presets.values()){const shutP=PARTS.some(s=>locked(parts.get(pr[s])));const b=el("button",(shutP?"🔒 ":"")+L(...pr.label),chips);b.type="button";b.className="aw-chip";b.disabled=shutP;if(shutP)b.title=L(`레벨 ${Math.max(...PARTS.map(s=>needOf(parts.get(pr[s]))))}에 열려요`,`Unlocks at level ${Math.max(...PARTS.map(s=>needOf(parts.get(pr[s]))))}`);b.setAttribute("aria-pressed",String(draft.preset===pr.id&&PARTS.every(s=>draft[s]===pr[s])));
    b.onclick=()=>{draft=normalize({...pr,preset:pr.id,face:draft.face,brow:draft.brow,mouth:draft.mouth,cheek:draft.cheek,tie:draft.tie,colors:{...(pr.colors||{}),hair:draft.colors.hair||BLACK_HAIR}});if(pr.style&&K.style?.state)for(const sl of SSL)setStyle(sl,pr.style.find(id=>K.style.item(id)?.slot===sl)||"");preview();};}
   // 체형
   const brow=el("div",null,dialog);brow.className="aw-row";el("b",L("성별","Gender"),brow);const bchips=el("div",null,brow);bchips.className="aw-chips";bchips.style.margin="0";
   for(const [id,b] of bodies){const x=el("button",L(...(b.label||[id,id])),bchips);x.type="button";x.className="aw-chip";x.setAttribute("aria-pressed",String(draft.body===id));
    x.onclick=()=>{if(draft.body===id)return;draft=normalize({body:id,face:draft.face,colors:draft.colors});preview();};}
   // 부품 넷
   for(const slot of PARTS){
    const row=el("div",null,dialog);row.className="aw-row";el("b",L(...names[slot]),row);
    const list=wardrobeParts(draft,slot),i=Math.max(0,list.findIndex(p=>p.id===draft[slot]));
    const step=d=>{draft={...draft,preset:null,[slot]:list[(i+d+list.length)%list.length].id};preview();};
    const prev=el("button","◀",row);prev.type="button";prev.className="aw-step";prev.setAttribute("aria-label",L(names[slot][0]+" 이전",`Previous ${names[slot][1].toLowerCase()}`));prev.onclick=()=>step(-1);
    const nm=el("span",`${L(...(list[i]?.label||["",""]))} ${i+1}/${list.length}`,row);nm.className="aw-name";
    const next=el("button","▶",row);next.type="button";next.className="aw-step";next.setAttribute("aria-label",L(names[slot][0]+" 다음",`Next ${names[slot][1].toLowerCase()}`));next.onclick=()=>step(1);
    prev.disabled=next.disabled=list.length<2;
    if(slot==="feet"&&list.length===1&&LOCK_LEGS.has(draft.body+"-"+parts.get(draft.legs)?.outfit)){
     nm.title=L("이 하의는 전용 신발과 함께 착용합니다.","These bottoms use matching shoes.");
    }
   }
   if(HAIR_TARGETS.has(draft.head)){ // 머리 모양: 원래 머리 + 다른 옷 머리 열 가지(남녀 섞어)
    const opts=[null,...HAIR_STYLES.filter(h=>parts.has(h[0])&&h[0]!==draft.head).map(h=>h[0])],i=Math.max(0,opts.indexOf(draft.hair||null));
    const row=el("div",null,dialog);row.className="aw-row";el("b",L("헤어 스타일","Hairstyle"),row);
    const step=d=>{draft={...draft,hair:opts[(i+d+opts.length)%opts.length]};preview();};
    const prev=el("button","◀",row);prev.type="button";prev.className="aw-step";prev.setAttribute("aria-label",L("헤어 스타일 이전","Previous hairstyle"));prev.onclick=()=>step(-1);
    const h=HAIR_STYLES.find(x=>x[0]===opts[i]);el("span",`${h?L(h[1],h[2]):L("원래 머리","Original")} ${i+1}/${opts.length}`,row).className="aw-name";
    const next=el("button","▶",row);next.type="button";next.className="aw-step";next.setAttribute("aria-label",L("헤어 스타일 다음","Next hairstyle"));next.onclick=()=>step(1);
   }
   const cycle=(k,list,ko,en)=>{const row=el("div",null,dialog);row.className="aw-row";el("b",L(ko,en),row);
    const i=draft[k]|0,step=d=>{draft={...draft,[k]:(i+d+list.length)%list.length};preview();};
    const prev=el("button","◀",row);prev.type="button";prev.className="aw-step";prev.setAttribute("aria-label",L(ko+" 이전","Previous "+en.toLowerCase()));prev.onclick=()=>step(-1);
    el("span",`${L(...list[i])} ${i+1}/${list.length}`,row).className="aw-name";
    const next=el("button","▶",row);next.type="button";next.className="aw-step";next.setAttribute("aria-label",L(ko+" 다음","Next "+en.toLowerCase()));next.onclick=()=>step(1);};
   cycle("tie",TIES,"머리 묶음","Hair tie");
   { // 눈
    const row=el("div",null,dialog);row.className="aw-row";el("b",L("눈","Eyes"),row);
    const i=draft.face|0,step=d=>{draft={...draft,face:(i+d+FACES.length)%FACES.length};preview();};
    const prev=el("button","◀",row);prev.type="button";prev.className="aw-step";prev.setAttribute("aria-label",L("눈 이전","Previous eyes"));prev.onclick=()=>step(-1);
    el("span",`${L(...FACES[i])} ${i+1}/${FACES.length}`,row).className="aw-name";
    const next=el("button","▶",row);next.type="button";next.className="aw-step";next.setAttribute("aria-label",L("눈 다음","Next eyes"));next.onclick=()=>step(1);
   }
   cycle("brow",BROWS,"눈썹","Eyebrows");cycle("mouth",MOUTHS,"입","Mouth");cycle("cheek",CHEEKS,"볼","Cheeks");
   if(AV().varsity!==false){ // 과잠: 학교 색 상의 + 가슴 학교 이름 동그라미
    const row=el("div",null,dialog);row.className="aw-row";el("b",L("과잠","Varsity"),row);const ch=el("div",null,row);ch.className="aw-chips";ch.style.margin="0";
    for(const [on,ko,en] of [[false,"안 입기","Off"],[true,"학교 과잠","School jacket"]]){const b=el("button",L(ko,en),ch);b.type="button";b.className="aw-chip";b.setAttribute("aria-pressed",String(!!draft.varsity===on));
     b.onclick=()=>{draft={...draft,varsity:on};preview();};}
   }
   // 소품(campus-style.js): 칸마다 하나. 잠긴 것은 여는 법을 보여 준다
   if(K.style?.items){
    el("b",L("소품","Accessories"),dialog).style.cssText="display:block;margin:10px 0 2px";
    const SN={hat:["머리","Head"],face:["얼굴","Face"],neck:["목","Neck"],back:["등","Back"],outer:["외투","Outerwear"]};
    for(const sl of SSL){
     const list=sItems().filter(i=>i.slot===sl);if(!list.length)continue;
     const row=el("div",null,dialog);row.className="aw-row";row.style.alignItems="flex-start";el("b",L(...SN[sl]),row).style.paddingTop="6px";
     const ch=el("div",null,row);ch.className="aw-chips aw-props";ch.style.margin="0";
     const cur=K.style.state?.[sl]||"";
     const none=el("button","✖",ch);none.type="button";none.className="aw-chip";none.setAttribute("aria-label",L(SN[sl][0]+" 소품 빼기",`No ${SN[sl][1].toLowerCase()} accessory`));none.setAttribute("aria-pressed",String(!cur));none.onclick=()=>{setStyle(sl,"");render();};
     for(const it of list){let ok=false;try{ok=!!it.need();}catch(_){}
      const b=el("button",ok?it.icon:"🔒",ch);b.type="button";b.className="aw-chip";b.disabled=!ok;b.title=ok?L(...it.t):L(...it.t)+" ("+L(...it.hint)+")";
      b.setAttribute("aria-label",L(...it.t));b.setAttribute("aria-pressed",String(cur===it.id));b.onclick=()=>{setStyle(sl,cur===it.id?"":it.id);render();};}
    }
   }
   // 아직 잠긴 옷 안내
   const shut=[...new Set(order.map(id=>parts.get(id)).filter(p=>p.body===draft.body&&locked(p)).map(p=>p.outfit))];
   if(shut.length){const need=Math.min(...shut.map(o=>unlocks[o]));el("p",L(`🔒 특별한 옷 ${shut.length}벌은 레벨을 올리면 열려요(다음: 레벨 ${need}).`,`🔒 ${shut.length} special outfits unlock as you level up (next: level ${need}).`),dialog).style.margin="4px 0 8px";}
   // 색
   for(const k of COLORS){
    const row=el("div",null,dialog);row.className="aw-row";el("b",L(...(k==="top"?names.topc:names[k])),row);
    const sw=el("div",null,row);sw.className="aw-sw";
    const orig=el("button","",sw);orig.type="button";orig.title=L("원래 색","Original color");orig.setAttribute("aria-label",orig.title);orig.style.background="conic-gradient(#e33,#ec3,#3c6,#38e,#a3e,#e33)";orig.setAttribute("aria-pressed",String(!draft.colors[k]));
    orig.onclick=()=>{const c={...draft.colors};delete c[k];draft={...draft,colors:c};preview();};
    for(const hex of SWATCH[k]){const b=el("button","",sw);b.type="button";b.style.background=hex;b.setAttribute("aria-label",hex);b.setAttribute("aria-pressed",String(draft.colors[k]===hex));
     b.onclick=()=>{draft={...draft,colors:{...draft.colors,[k]:hex}};preview();};}
    const pick=el("input",null,sw);pick.type="color";pick.value=draft.colors[k]||"#888888";pick.setAttribute("aria-label",L("직접 고르기","Custom color"));
    pick.onchange=()=>{draft={...draft,colors:{...draft.colors,[k]:pick.value.toLowerCase()}};preview();};
   }
   const msg=el("p",status==="loading"?L("캐릭터 불러오는 중…","Loading character…"):status==="failed"?L("불러오지 못했습니다. 다른 부품을 골라 보세요.","Could not load. Try another part."):"",dialog);msg.setAttribute("role","status");msg.style.minHeight="1.2em";msg.style.margin="6px 0 0";
   pending?.then(done=>{if(dialog.open&&msg.isConnected)msg.textContent=!done?L("불러오지 못했습니다. 다른 부품을 골라 보세요.","Could not load. Try another part."):"";});
   const bar=el("div",null,dialog);bar.className="aw-bar";
   const btn=(text,fn,cls)=>{const b=el("button",text,bar);b.type="button";if(cls)b.className=cls;b.onclick=fn;return b;};
   btn(L("무작위","Random"),()=>{const bl=[...bodies.keys()],body=bl[Math.floor(Math.random()*bl.length)],raw={body,colors:{}};for(const s of PARTS){const l=listFor(body,s).filter(p=>!locked(p));raw[s]=l[Math.floor(Math.random()*l.length)]?.id;}raw.face=Math.floor(Math.random()*FACES.length);draft=normalize(raw);for(const k of COLORS)if(Math.random()<.6)draft.colors[k]=SWATCH[k][Math.floor(Math.random()*SWATCH[k].length)];draft.colors.hair=krHair(Math.random()*1e6);if(HAIR_TARGETS.has(draft.head)&&Math.random()<.7)draft.hair=HAIR_STYLES[Math.floor(Math.random()*HAIR_STYLES.length)][0];const rnd=n=>Math.floor(Math.random()*n);draft.brow=Math.random()<.5?0:rnd(BROWS.length);draft.mouth=rnd(MOUTHS.length);draft.cheek=Math.random()<.5?0:rnd(CHEEKS.length);draft.tie=Math.random()<.6?0:rnd(TIES.length);draft.preset=null;preview();});
   btn(L("취소","Cancel"),()=>dialog.close("cancel"));
   const ok=btn(L("이 모습으로","Use this look"),async()=>{ok.disabled=true;const done=await apply(draft);
    // close is dispatched later than the promise continuation; never save a cancelled or replaced wardrobe.
    if(!dialog.open||!ok.isConnected)return;
    ok.disabled=false;
    if(!done){msg.textContent=L("불러오지 못했습니다. 다른 부품을 골라 보세요.","Could not load. Try another part.");return;}
     if(!persist()){msg.textContent=L("외형을 저장하지 못했습니다. 저장 공간이나 브라우저 설정을 확인한 뒤 다시 시도하세요.","Could not save your look. Check browser storage or settings and try again.");return;}
     wavePending=1.6;dialog.close("ok");},"aw-ok");
   if(stepFocus){const next=[...dialog.querySelectorAll("button.aw-step:not(:disabled)")].find(b=>b.getAttribute("aria-label")===stepFocus);next?.focus({preventScroll:true});}
  }
  function open(first){
   if(dialog.open||document.querySelector("dialog[open]"))return;
   if(!initialWardrobeReady(first))return;
   P.clearInput?.();K.dock?.close?.();K.closeCard?.();
   const restored=finishWardrobe(),base=restored||profile||initialProfile;
   before=base?structuredClone(base):null;draft=normalize(base||{});styleBefore=K.style?.state?Object.fromEntries(SSL.map(sl=>[sl,K.style.state[sl]||""])):null;
   // 캐릭터 얼굴이 보이게 카메라를 앞으로 돌린다(닫으면 원래대로)
   camBefore={yaw:P.cam.yaw,dist:P.cam.dist};
   // 앞이 벽이면 돌리지 않는다(카메라가 건물 안에 들어가 캐릭터가 가려짐)
   const d=Math.max(4.2,Math.min(6,P.cam.dist)),clear=[.35,.65,1].every(f=>!P.blocked?.(P.pos.x+Math.sin(P.yaw)*d*f,P.pos.z+Math.cos(P.yaw)*d*f));
   if(clear){P.cam.yaw=P.yaw;P.cam.dist=d;}
   dialog.returnValue="";stageOpen();render();
   if(first)dialog.querySelector("h2").textContent=L("어서 오세요! 먼저 내 캐릭터를 만들어요","Welcome! First, make your character");
   dialog.showModal();
  }
  if(K.dock?.section)K.dock.section("me",L("캐릭터","Character"),(grid,mk)=>grid.append(mk("dk-avatar","👕",L("꾸미기","Wardrobe"),()=>open())));
  else {const b=document.createElement("button");b.id="dk-avatar";b.type="button";b.textContent=L("꾸미기","Wardrobe");b.onclick=()=>open();document.getElementById("menu")?.append(b);}

  // 처음 온 사람: 화면이 뜨고 안내 카드를 닫으면 꾸미기 창을 먼저 연다(자동 검사 브라우저는 ?avatarintro=1일 때만)
  let firstRun=false,waited=0;
  try{firstRun=!localStorage.getItem(INTRO)&&!localStorage.getItem(KEY)&&(!navigator.webdriver||qs.get("avatarintro")==="1");}catch(_){}
  function firstRunTick(dt){
   if(status!=="ready"||document.getElementById("loading")||document.getElementById("hud")?.hidden)return;
   if(!document.getElementById("card")?.hidden||document.querySelector("dialog[open]"))return;
   if((waited+=dt)<.8)return;
   firstRun=false;try{localStorage.setItem(INTRO,"1");}catch(_){}open(true);
  }

  // Like KAIST, retry the initial assets on an explicit wardrobe request.
  // Never start another request while the first is still pending.
  let initialProfile=null,initialModelRetry=false;
  function initialWardrobeReady(first){
   if(player&&parts.size)return true;
   if(!first){
    if(status==="failed"){
     // A permanently unavailable saved GLB must not lock the player out of alternate clothes.
     if(initialProfile&&initialModelRetry&&parts.size&&bodies.size)return true;
     if(initialProfile)initialModelRetry=true;
     loadInitialAvatar();
    }
    K.toast?.(L("캐릭터를 불러오는 중입니다. 완료 후 꾸미기를 다시 열어 주세요.","Loading character. Open Wardrobe again when it is ready."));
   }
   return false;
  }
  function loadInitialAvatar(){
   status="loading";error="";
   const school=window.SCHOOL?.avatar;
   pending=fetch(url("manifest.json")).then(r=>{if(!r.ok)throw Error("manifest "+r.status);return r.json();}).then(m=>{
    clipNames={...clipNames,...m.clips};everyday=school?.everyday||m.everyday||null;unlocks={...(m.unlocks||{}),...(school?.unlocks||{})};
    register(m);if(school?.replacePresets)presets.clear();if(school)register(school);
    for(const [k,v] of Object.entries(school?.swatch||{}))if(Array.isArray(v)&&SWATCH[k])SWATCH[k]=v;
    if(!parts.size||!bodies.size)throw Error("no character parts");
    let saved=null;try{saved=JSON.parse(localStorage.getItem(KEY));}catch(_){}
    const st=!saved&&school?.start&&presets.get(school.start),first=normalize(saved||(st?{...st,preset:st.id}:null));if(!saved){first.colors={...(st?.colors||{}),...first.colors};first.colors.hair=first.colors.hair||BLACK_HAIR;}
    initialProfile=first;return wear(first);
   }).catch(e=>{status="failed";error=String(e.message||e);console.warn("Avatar fallback:",error);return false;});
   return pending;
  }
  loadInitialAvatar();
 });
})();
