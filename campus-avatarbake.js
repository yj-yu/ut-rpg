/* campus-avatarbake.js: 내 캐릭터, 보행자, 다른 사람 캐릭터를 그리기 호출 몇 번으로 굽는다.
   부품식 캐릭터(campus-avatar.js)는 얼굴, 상의, 하의, 신발 부품이 재질마다 따로 그려져 한 사람에 22~38번 그린다.
   휴대폰 군중 예산(10명 남짓)이면 사람만 300번이 넘는다. 그래서 다 입힌 뒤 무늬 없는 단색 재질 부분을
   꼭짓점 색 하나로 합친 SkinnedMesh 하나로 굽고(뼈는 원래 것을 그대로 써서 동작은 같다), 무늬나 투명이 있는 재질만 따로 남긴다.
   원래 부품은 layers로 감추기만 해서(visible은 손대지 않음) 모자, 외투, 색이 바뀌면 다음 점검 때 다시 굽는다.
   옷장 미리보기는 굽지 않는다(묶음을 돌려받을 때 release가 풀어 준다). ?bake=off 로 끈다.
   API: K.avatarBake {check(inst), unbake(inst), stats} (campus-avatar.js가 부른다) */
(function () {
  "use strict";
  const K = window.KRPG, T = window.THREE;
  if (!K || !T) return;
  if (new URLSearchParams(location.search).get("bake") === "off") return;
  const HIDE = 30; // 이 층은 카메라가 그리지 않는다
  const flatMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .85, metalness: 0 });
  flatMat.name = "avatar-baked";
  const flatDouble = flatMat.clone(); flatDouble.side = T.DoubleSide; // glTF 부품은 양면 재질이 많다
  const stats = { baked: 0, failed: 0, skipped: 0 };
  const m4 = new T.Matrix4(), n3 = new T.Matrix3(), v = new T.Vector3(), c = new T.Color();

  const plain = m => m && m.visible !== false && !m.map && !m.alphaMap && !m.transparent && (m.opacity ?? 1) >= 1 && m.side !== T.BackSide &&
    (m.isMeshStandardMaterial || m.isMeshLambertMaterial || m.isMeshPhongMaterial) && !(m.emissive && m.emissive.getHex() && (m.emissiveIntensity ?? 1) > 0);
  const near = (a, b) => { for (let i = 0; i < 16; i++) if (Math.abs(a.elements[i] - b.elements[i]) > 1e-4) return false; return true; };

  function meshes(inst) {
    const out = [];
    for (const pc of inst.pieces || []) if (pc.mesh?.isSkinnedMesh) out.push(pc.mesh);
    for (const sh of inst.shells || []) if (sh?.isSkinnedMesh) out.push(sh);
    return out;
  }
  function sig(list) {
    return list.map(m => {
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      return (m.visible && m.parent ? 1 : 0) + m.geometry.uuid + mats.map(x => x.uuid + (x.color ? x.color.getHex() : "")).join("");
    }).join("|");
  }
  function hideAll(inst, on) {
    for (const m of inst.bakeHidden || []) { if (on) m.layers.set(HIDE); else m.layers.set(0); }
  }
  function unbake(inst) {
    if (!inst || !inst.baked) { if (inst) inst.bakeSig = ""; return; }
    hideAll(inst, false);
    inst.baked.removeFromParent(); inst.baked.geometry.dispose(); inst.baked.skeleton?.dispose();
    inst.baked = null; inst.bakeHidden = null; inst.bakeSig = "";
  }

  function build(inst, list) {
    // 1) 뼈 합치기: 같은 뼈라도 부품마다 bind 자세(bone inverse)가 다를 수 있어 (뼈, inverse) 쌍마다 한 칸씩 둔다.
    const bones = [], inv = [], slot = new Map(); // mesh -> 부품 뼈 번호 → 합친 번호
    for (const m of list) {
      const sk = m.skeleton; if (!sk) return null;
      slot.set(m, sk.bones.map((b, i) => {
        for (let j = 0; j < bones.length; j++) if (bones[j] === b && near(inv[j], sk.boneInverses[i])) return j;
        bones.push(b); inv.push(sk.boneInverses[i]); return bones.length - 1;
      }));
    }
    // 2) 꼭짓점 모으기: 묶음별(단색 하나 + 남길 재질마다) 인덱스
    const pos = [], nor = [], col = [], si = [], sw = [], uv = [], buckets = new Map(); // material -> index list
    let anyUv = false;
    for (const m of list) {
      if (!m.visible || !m.parent) continue;
      const g = m.geometry, P = g.attributes.position, N = g.attributes.normal, SI = g.attributes.skinIndex, SW = g.attributes.skinWeight;
      if (!P || !N || !SI || !SW) return null;
      if (g.attributes.uv) anyUv = true;
    }
    const used = [];
    for (const m of list) {
      if (!m.visible || !m.parent) continue;
      const g = m.geometry, P = g.attributes.position, N = g.attributes.normal, SI = g.attributes.skinIndex, SW = g.attributes.skinWeight, UV = g.attributes.uv, VC = g.attributes.color;
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      const groups = g.groups.length ? g.groups : [{ start: 0, count: g.index ? g.index.count : P.count, materialIndex: 0 }];
      const base = pos.length / 3, map = slot.get(m);
      m4.copy(m.bindMatrix); n3.getNormalMatrix(m4);
      for (let i = 0; i < P.count; i++) {
        v.fromBufferAttribute(P, i).applyMatrix4(m4); pos.push(v.x, v.y, v.z);
        v.fromBufferAttribute(N, i).applyMatrix3(n3).normalize(); nor.push(v.x, v.y, v.z);
        si.push(map[SI.getX(i)] || 0, map[SI.getY(i)] || 0, map[SI.getZ(i)] || 0, map[SI.getW(i)] || 0); sw.push(SW.getX(i), SW.getY(i), SW.getZ(i), SW.getW(i));
        if (anyUv) { if (UV) uv.push(UV.getX(i), UV.getY(i)); else uv.push(0, 0); }
        col.push(1, 1, 1);
      }
      for (const gr of groups) {
        const mat = mats[gr.materialIndex ?? 0]; if (!mat || mat.visible === false) continue;
        const flat = plain(mat), key = flat ? (mat.side === T.DoubleSide ? flatDouble : flatMat) : mat;
        if (!buckets.has(key)) buckets.set(key, []);
        const out = buckets.get(key), end = Math.min(gr.start + gr.count, g.index ? g.index.count : P.count);
        for (let j = gr.start; j < end; j++) {
          const vi = g.index ? g.index.getX(j) : j; out.push(base + vi);
          if (flat) {
            c.copy(mat.color);
            if (mat.vertexColors && VC) { c.r *= VC.getX(vi); c.g *= VC.getY(vi); c.b *= VC.getZ(vi); }
            const o = 3 * (base + vi); col[o] = c.r; col[o + 1] = c.g; col[o + 2] = c.b;
          }
        }
      }
      used.push(m);
    }
    if (!used.length) return null;
    stats.bones = bones.length;
    // 3) 한 geometry에 묶음 순서대로 그룹
    const geo = new T.BufferGeometry(), index = [], mats = [];
    for (const [mat, list2] of buckets) { geo.addGroup(index.length, list2.length, mats.length); mats.push(mat); for (const x of list2) index.push(x); }
    geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute("normal", new T.Float32BufferAttribute(nor, 3));
    geo.setAttribute("color", new T.Float32BufferAttribute(col, 3));
    if (anyUv) geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    geo.setAttribute("skinIndex", new T.Uint16BufferAttribute(si, 4));
    geo.setAttribute("skinWeight", new T.Float32BufferAttribute(sw, 4));
    geo.setIndex(pos.length / 3 > 65535 ? new T.Uint32BufferAttribute(index, 1) : new T.Uint16BufferAttribute(index, 1));
    const mesh = new T.SkinnedMesh(geo, mats.length > 1 ? mats : mats[0]);
    mesh.name = "avatar-baked"; mesh.frustumCulled = false; mesh.castShadow = used.some(m => m.castShadow); mesh.receiveShadow = false;
    inst.model.add(mesh);
    mesh.bind(new T.Skeleton(bones, inv), new T.Matrix4());
    return { mesh, used };
  }

  function check(inst) {
    if (!inst || !inst.model) return;
    const list = meshes(inst); if (!list.length) return;
    const s = sig(list);
    if (s === inst.bakeSig) return;
    unbake(inst); inst.bakeSig = s;
    let r = null;
    try { r = build(inst, list); } catch (e) { stats.failed++; stats.why = String(e.message || e); return; }
    if (!r) { stats.skipped++; return; }
    inst.baked = r.mesh; inst.bakeHidden = list; hideAll(inst, true); stats.baked++;
  }
  K.avatarBake = { check, unbake, stats };
})();
