// Connect the metre-scale Gwanak assemblies to KAIST's traffic and boarding poses.
(function () {
  "use strict";
  const K = window.KRPG, T = window.THREE;
  const live = new WeakMap(), distant = new Map();
  const distanceMaterial = new T.MeshStandardMaterial({
    vertexColors:true, metalness:.17, roughness:.43, side:T.DoubleSide
  });
  // Keep full-detail models usable when an offline session lacks the optional LOD asset.
  const source = document.currentScript?.src || document.baseURI;
  let baked;
  // 먼 차 실루엣(130KB gzip)은 첫 화면에 필요 없다: 세계가 서고 잠시 쉰 뒤에 받는다(그 전엔 가까운 모델 그대로).
  const loadBaked = () => fetch(new URL("content/vehicles/distance.json", source))
    .then(response => response.ok ? response.json() : null)
    .then(data => { baked = data; }).catch(() => {});
  const idle = window.requestIdleCallback || (fn => setTimeout(fn, 1));
  if (K.onBuilt) K.onBuilt(() => setTimeout(() => idle(loadBaked, { timeout: 4000 }), 1500)); else loadBaked();

  function bytes(encoded) {
    return Uint8Array.from(atob(encoded), char => char.charCodeAt(0));
  }
  function distanceGeometry(id) {
    if (distant.has(id)) return distant.get(id);
    const record = baked?.[id];
    if (!record) return null;
    const data = bytes(record.vertices), faces = bytes(record.indices);
    const vertices = new DataView(data.buffer), indices = new DataView(faces.buffer);
    const count = data.length / 12, position = new Float32Array(count*3);
    const normal = new Int8Array(count*3), color = new Uint8Array(count*3);
    for (let i = 0; i < count; i++) {
      for (let axis = 0; axis < 3; axis++) {
        position[i*3+axis] = vertices.getInt16(i*12+axis*2,true)/4096;
        normal[i*3+axis] = vertices.getInt8(i*12+6+axis);
        color[i*3+axis] = data[i*12+9+axis];
      }
    }
    const triangles = new Uint16Array(faces.length/2);
    for (let i = 0; i < triangles.length; i++) triangles[i] = indices.getUint16(i*2,true);
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position",new T.BufferAttribute(position,3));
    geometry.setAttribute("normal",new T.BufferAttribute(normal,3,true));
    geometry.setAttribute("color",new T.BufferAttribute(color,3,true));
    geometry.setIndex(new T.BufferAttribute(triangles,1));
    geometry.computeBoundingSphere();
    distant.set(id,geometry);
    return geometry;
  }

  K.createFleetModel = function (id) {
    const model = FleetModels.create(id), spec = FleetSpecs[id], root = new T.Group();
    root.userData.model = id;
    root.rotation.order = "YXZ";
    root.add(model);
    if (id==="ioniq5police") {
      // The lightbar housing is baked into both bodies; the flashing lenses
      // must remain visible across the near / distant body switch.
      for (const name of ["patrol-red","patrol-blue"]) root.add(model.getObjectByName(name));
    }
    const body = model.getObjectByName("body"), glass = model.getObjectByName("windscreen");
    body.name = "bodywork";
    if (glass) glass.name = "windows";
    const wheels = model.children.filter(child => child.userData.frontWheel !== undefined)
      .sort((a,b) => a.position.z-b.position.z || a.position.x-b.position.x);
    const {front,rear,track} = model.userData.wheelContact;
    const radius = wheels[0].position.y, w = spec.width, l = spec.length, h = spec.height;
    const sideDoor = model.getObjectByName("door-0"), marker = new T.Object3D();
    const entry = FleetModels.entry(root,0), seat = FleetModels.seat(root,0);
    marker.name = "boarding-door";
    if (sideDoor) marker.position.copy(sideDoor.position);
    else marker.position.set(w/2,0,entry.z);
    root.add(marker);
    let doorLength = 0;
    if (sideDoor) {
      sideDoor.geometry.computeBoundingBox();
      doorLength = Math.max(.1,-sideDoor.geometry.boundingBox.min.z);
    }
    Object.assign(root.userData,{
      frontAxle:front, rearAxle:rear, track, wheelRadius:radius,
      doorSide:sideDoor?.userData.side || 1, handleZ:entry.z, doorLength,
      seat:{x:seat.x,y:seat.y+(id==="rover"?1.14:id==="pcx"?.71:.677),z:seat.z},
      panels:model.userData.panels || {bottom:radius*.64,belt:h*.56,half:w*.48,
        roofW:w*.39,rear:-l*.43,front:l*.31,rearTop:-l*.31,frontTop:l*.11,roofY:h}
    });

    FleetModels.occupant(root,0,true);
    const occupant = model.getObjectByName("occupant-0"), driver = new T.Group();
    driver.name = "driver";
    driver.add(occupant);
    // Riders remain visible in the distant silhouettes of unenclosed vehicles.
    (id==="pcx" || id==="rover" ? root : model).add(driver);
    live.set(root,{id,model,marker,sideDoor,wheels});
    return root;
  };
  K.poseFleetDoors = function (root,fraction,seat=0) {
    const record = live.get(root);
    if (!record) return;
    FleetModels.door(root,seat,fraction);
    if (seat===0 && record.sideDoor) record.marker.quaternion.copy(record.sideDoor.quaternion);
  };
  K.getFleetWheels = root => live.get(root)?.wheels;
  K.poseFleetWheels = function (root,roll,steer) {
    const record = live.get(root);
    if (!record || !record.model.visible) return;
    for (const wheel of record.wheels) {
      wheel.rotation.x = roll;
      wheel.rotation.y = wheel.userData.frontWheel ? steer : 0;
    }
  };
  K.updateFleetLOD = function (root,distance,forceNear) {
    const record = live.get(root);
    if (!record) return;
    const showFine = forceNear || distance < (record.model.visible ? 54 : 45);
    if (!showFine && !record.low) {
      const geometry = distanceGeometry(record.id);
      if (!geometry) return;
      record.low = new T.Mesh(geometry,distanceMaterial);
      record.low.name = "distant-body";
      record.low.castShadow = record.low.receiveShadow = true;
      root.add(record.low);
    }
    record.model.visible = !!showFine;
    if (record.low) record.low.visible = !showFine;
  };
  // Geometry and textures belong to the fleet templates. Actor-owned damage is
  // restored by vehicles.js before a patrol is removed.
  K.disposeFleetModel = root => live.delete(root);
})();
