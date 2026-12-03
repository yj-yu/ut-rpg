// Rocket demonstration car: the active rear wing and ground-effect air system
// are separate assemblies from the ten cold-gas outlets that propel the car.
(function(){
"use strict";
const rigs=new WeakMap();
function addLiftFans(root,{shape,tri,quad,beam,part},{onSkin,W,L}){
  const wing=shape(),stands=shape(),duct=shape(),seal=shape(),rotor=shape();
  const underside=0x272b2d,shell=0xe3e5e3,lip=0x9fa6a7;
  const y=onSkin(-.95,0,.023)[1],z=-.925*L;
  // Narrow black underside, long painted leading edge, tapered drooping end plates.
  const sections=[[-.94,-.086,.095,.005],[-.79,-.125,.142,.010],[0,-.131,.154,.018],
                  [.79,-.125,.142,.010],[.94,-.086,.095,.005]];
  function profile([f,back,front,rise]){
    const x=f*W;
    return [[x,rise+.021,front],[x,rise+.024,-.027],[x,rise+.008,back],[x,rise-.008,back],[x,rise-.010,front-.017]];
  }
  for(let i=1;i<sections.length;i++){
    const a=profile(sections[i-1]),b=profile(sections[i]);
    for(let k=0;k<5;k++)quad(wing,[shell,shell,lip,underside,lip][k],a[k],b[k],b[(k+1)%5],a[(k+1)%5]);
  }
  for(const side of [-1,1]){
    const x=side*W*.94,tip=side*W*1.015;
    const p=[[x,.026,.103],[x,.013,-.098],[tip,-.135,-.168],[tip,-.162,.045]];
    quad(wing,shell,...p);
    const q=p.map(a=>[a[0]-side*.013,a[1],a[2]]);
    quad(wing,underside,...q);
    for(let i=0;i<4;i++)quad(wing,lip,p[i],q[i],q[(i+1)%4],p[(i+1)%4]);
    // A pair of inclined links per side remains attached to both pivots at full extension.
    beam(stands,0x303638,[side*.43,-.010,.14],[side*.43,.275,-.031],.028);
    beam(stands,0x53595b,[side*.43,-.010,-.104],[side*.43,.278,.040],.025);
  }
  const blade=part(root,"rocket-wing",wing);blade.position.set(0,y,z);
  const links=part(root,"rocket-wing-links",stands);links.position.set(0,y-.01,z);links.visible=false;

  // Four separate exhaust cells below the four round boost outlets, as seen in the rear view.
  const rear=-L-.021,spacing=.285*W,cy=.256,r=.091;
  const corners=[[-.60,.165],[-.58,.357],[.58,.357],[.60,.165],[.55,.141],[-.55,.141]];
  const aperture=corners.map(([x,h])=>[W*x,h,rear]);
  for(let i=1;i<aperture.length-1;i++)tri(duct,0x15191a,aperture[0],aperture[i],aperture[i+1]);
  for(let j=0;j<4;j++){
    const cx=(j-1.5)*spacing,phase=Math.PI*2/12;
    const ring=(i,rad,depth)=>[cx+Math.sin(i*phase)*rad,cy+Math.cos(i*phase)*rad,rear-depth];
    for(let i=0;i<12;i++)quad(duct,0x343a3c,ring(i,r+.009,.003),ring(i+1,r+.009,.003),ring(i+1,r,.004),ring(i,r,.004));
    if(j>0)beam(duct,0x434748,[cx-spacing/2,.158,rear-.008],[cx-spacing/2,.342,rear-.008],.013);
  }
  part(root,"rocket-ground-duct",duct);
  const radial=(radius,a,depth)=>[Math.sin(a)*radius,Math.cos(a)*radius,depth];
  for(let k=0;k<7;k++){
    const a=k*2*Math.PI/7;
    quad(rotor,0x454c4e,radial(.017,a,0),radial(.085,a+.09,.001),radial(.080,a+.53,.002),radial(.024,a+.33,.001));
    tri(rotor,0x6c7474,[0,0,-.004],radial(.022,a,0),radial(.022,a+2*Math.PI/7,0));
  }
  const fans=new THREE.Group();fans.name="rocket-ground-fans";root.add(fans);
  const fan=part(fans,"impeller",rotor);
  for(let j=0;j<4;j++){
    const item=j===0?fan:fan.clone();item.position.set((j-1.5)*spacing,cy,rear-.008);
    if(j)fans.add(item);
  }
  // A deployable perimeter seal contains the low-pressure underfloor plenum.
  for(const side of [-1,1]){
    const line=[[-.89,.53],[-.62,.62],[-.43,.73],[.39,.73],[.62,.58],[.82,.55]];
    for(let i=1;i<line.length;i++){
      const [az,ax]=line[i-1],[bz,bx]=line[i];
      quad(seal,underside,[side*ax*W,0,az*L],[side*bx*W,0,bz*L],[side*(bx-.014)*W,-.102,bz*L],[side*(ax-.014)*W,-.102,az*L]);
    }
  }
  const skirt=part(root,"rocket-ground-seal",seal);skirt.position.y=.144;skirt.visible=false;
}
function fans(root,liftPower,dt=1/60){
  let rig=rigs.get(root);
  if(!rig){
    const wing=root.getObjectByName("rocket-wing");if(!wing)return;
    rig={wing,links:root.getObjectByName("rocket-wing-links"),rotors:root.getObjectByName("rocket-ground-fans"),
      seal:root.getObjectByName("rocket-ground-seal"),y:wing.position.y,z:wing.position.z,t:0,angle:0};
    rigs.set(root,rig);
  }
  const change=Math.max(0,Math.min(dt,.10)),target=liftPower>0?1:0;
  if(!target&&!rig.t)return;
  rig.t+=Math.sign(target-rig.t)*Math.min(Math.abs(target-rig.t),change*2.75);
  const f=rig.t*rig.t*(3-2*rig.t);
  rig.wing.position.y=rig.y+.27*f;rig.wing.position.z=rig.z-.034*f;rig.wing.rotation.x=-.085*f;
  rig.links.visible=rig.seal.visible=f>.012;
  rig.links.scale.y=Math.max(.015,f);rig.seal.scale.y=f;
  rig.angle=(rig.angle+change*36*f)%(Math.PI*2);
  rig.rotors.children.forEach((item,i)=>{item.rotation.z=(i%2?1:-1)*rig.angle;});
}
window.FleetRoadster={addLiftFans,fans};
})();
