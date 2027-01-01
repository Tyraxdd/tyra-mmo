// Draws the parts of the town that never move as a few large pieces instead of thousands of small ones.
// The town is tried at a few moments: anything that has moved by then is left as it is.
'use strict';

// `tinted` is a material that takes its colour from each corner: parts of one flat colour can all share it.
function mergeStill(THREE, scene, roots, moveTo, keep = [], tinted = null) {
  const meshes = [];
  const walk = o => {
    if (!o.visible || keep.includes(o) || o.userData.npcId !== undefined) return;
    let living = false;                 // a person: everything they hold goes with them
    o.traverse(child => { if (child.isSkinnedMesh) living = true; });
    if (living) return;
    const m = o.material;
    if (o.isMesh && !o.isInstancedMesh && m && !Array.isArray(m) && !m.transparent && !o.renderOrder
      && Object.keys(o.geometry.attributes).every(name => ['position', 'normal', 'uv', 'color'].includes(name))) meshes.push(o);
    o.children.forEach(walk);
  };
  roots.forEach(walk);

  scene.updateMatrixWorld(true);
  const first = meshes.map(o => o.matrixWorld.clone());
  const moved = new Set();
  for (const time of [0.37, 1.91, 5.3, 13.7]) {
    moveTo(time);
    scene.updateMatrixWorld(true);
    meshes.forEach((o, i) => {
      let shown = true;
      for (let p = o; p; p = p.parent) shown &&= p.visible;
      if (!shown || !o.matrixWorld.equals(first[i])) moved.add(o);
    });
  }

  const flat = m => tinted && m.isMeshToonMaterial && !m.map && !m.emissiveMap && !m.vertexColors && m.side === tinted.side
    && !m.emissive.getHex() && String(m.onBeforeCompile) === String(tinted.onBeforeCompile);
  // a part that carries others (a shutter and its slats) goes in too, unless something on it moves
  meshes.forEach(o => o.traverse(child => { if (child !== o && (moved.has(child) || child.userData.npcId !== undefined || keep.includes(child))) moved.add(o); }));

  // one piece for each material in each part of town, so what is behind you is still not drawn
  const batches = new Map(), at = new THREE.Vector3();
  for (const o of meshes) {
    if (moved.has(o)) continue;
    at.setFromMatrixPosition(o.matrixWorld);
    if (!at.lengthSq()) { o.geometry.computeBoundingSphere(); at.copy(o.geometry.boundingSphere.center).applyMatrix4(o.matrixWorld); }
    const key = `${flat(o.material) ? 'flat' : o.material.uuid}/${o.castShadow}${o.receiveShadow}/${Math.floor(at.x / 48)},${Math.floor(at.z / 48)}`;
    if (!batches.has(key)) batches.set(key, []);
    batches.get(key).push(o);
  }
  const made = [];
  for (const parts of batches.values()) {
    if (parts.length < 2) continue;
    const one = flat(parts[0].material), material = one ? tinted : parts[0].material;
    const sizes = { position: 3, normal: 3, uv: 2, ...(material.vertexColors ? { color: 3 } : {}) };
    const data = Object.fromEntries(Object.keys(sizes).map(name => [name, []]));
    const v = new THREE.Vector3(), normalMatrix = new THREE.Matrix3();
    for (const o of parts) {
      const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry;
      const count = geo.attributes.position.count, flipped = o.matrixWorld.determinant() < 0;
      normalMatrix.getNormalMatrix(o.matrixWorld);
      if (!geo.attributes.normal) geo.computeVertexNormals();
      for (let i = 0; i < count; i++) {
        // a mirrored part has its triangles turned back the right way round
        const k = flipped ? i - i % 3 + [0, 2, 1][i % 3] : i;
        v.fromBufferAttribute(geo.attributes.position, k).applyMatrix4(o.matrixWorld);
        data.position.push(v.x, v.y, v.z);
        v.fromBufferAttribute(geo.attributes.normal, k).applyMatrix3(normalMatrix).normalize();
        data.normal.push(v.x, v.y, v.z);
        const uv = geo.attributes.uv;
        data.uv.push(uv ? uv.getX(k) : 0, uv ? uv.getY(k) : 0);
        if (data.color) {
          const c = geo.attributes.color;
          const own = one ? o.material.color : null;
          if (own) data.color.push(own.r, own.g, own.b);
          else data.color.push(c ? c.getX(k) : 1, c ? c.getY(k) : 1, c ? c.getZ(k) : 1);
        }
      }
    }
    const merged = new THREE.BufferGeometry();
    for (const [name, size] of Object.entries(sizes)) merged.setAttribute(name, new THREE.Float32BufferAttribute(data[name], size));
    const mesh = new THREE.Mesh(merged, material);
    mesh.castShadow = parts[0].castShadow;
    mesh.receiveShadow = parts[0].receiveShadow;
    mesh.raycast = () => {};
    scene.add(mesh);
    made.push(mesh);
    for (const o of parts) {
      while (o.children.length) o.parent.attach(o.children[0]);      // what it carried stays where it was
      o.removeFromParent();
    }
  }
  return made;
}
