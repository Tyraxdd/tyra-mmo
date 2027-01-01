// The gear the game makes itself: robe skirts, armor plates and capes. Each is measured against the body and
// weighted to its bones, so it bends with every step, swing and cast.
'use strict';

function createClothes(THREE, { toonMaterial }) {
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const ease = v => { const k = clamp(v); return k * k * (3 - 2 * k); };
  let material = null;
  const cloth = () => material ||= toonMaterial({ vertexColors: true, side: THREE.DoubleSide });

  function dressed(geo, skeleton, bind, parent) {
    const mesh = new THREE.SkinnedMesh(geo, cloth());
    parent.add(mesh);
    mesh.bind(skeleton, bind);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.raycast = () => {};
    return mesh;
  }
  // rows of { p, color, bones: [[bone number, weight], ...] }, joined into a surface
  function surface(rows) {
    const pos = [], color = [], joints = [], weights = [], index = [], width = rows[0].length;
    for (const row of rows) for (const v of row) {
      pos.push(v.p.x, v.p.y, v.p.z);
      color.push(v.color.r, v.color.g, v.color.b);
      const total = v.bones.reduce((sum, [, w]) => sum + w, 0);
      for (let i = 0; i < 4; i++) {
        joints.push(v.bones[i]?.[0] ?? 0);
        weights.push((v.bones[i]?.[1] ?? 0) / total);
      }
    }
    for (let r = 0; r < rows.length - 1; r++) for (let c = 0; c < width - 1; c++) {
      const a = r * width + c, b = a + width;
      index.push(a, b, a + 1, a + 1, b, b + 1);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(joints, 4));
    geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4));
    geo.setIndex(index);
    geo.computeVertexNormals();
    return geo;
  }

  // ---- measuring the body ----
  const sizes = {};
  function measure(sex, parts, bodyMesh) {
    if (sizes[sex]) return sizes[sex];
    const points = [];
    for (const name of ['Peasant_Body', 'Peasant_Legs', 'Ranger_Body', 'Ranger_Legs', 'Ranger_Body_Belts']) {
      for (const part of parts[`${sex}_${name}`]) {
        const at = part.geometry.attributes.position;
        for (let i = 0; i < at.count; i++) points.push(new THREE.Vector3().fromBufferAttribute(at, i).applyMatrix4(part.bindMatrix));
      }
    }
    const joint = {};
    bodyMesh.skeleton.bones.forEach((b, i) => {
      joint[b.name] = new THREE.Vector3().setFromMatrixPosition(bodyMesh.skeleton.boneInverses[i].clone().invert());
    });
    // how far the clothed body reaches at height `y`, in the direction `az` (0 = forward)
    const reach = (y, az, middle) => {
      const sx = Math.sin(az), cz = Math.cos(az);
      let far = 0;
      for (const p of points) {
        if (Math.abs(p.y - y) > 0.06 || Math.abs(p.x) > 0.3) continue;
        const dx = p.x, dz = p.z - middle, r = Math.hypot(dx, dz);
        if (r > far && (dx * sx + dz * cz) / r > 0.9) far = r;
      }
      return far;
    };
    const back = y => points.reduce((z, p) => Math.abs(p.y - y) < 0.07 && Math.abs(p.x) < 0.22 ? Math.min(z, p.z) : z, 0);
    const slim = [];
    const waistline = joint.pelvis.y + 0.04;        // above this only the top counts, so the sash hugs it
    for (const name of ['Peasant_Body', 'Peasant_Legs']) {
      for (const part of parts[`${sex}_${name}`]) {
        const at = part.geometry.attributes.position;
        for (let i = 0; i < at.count; i++) {
          const p = new THREE.Vector3().fromBufferAttribute(at, i).applyMatrix4(part.bindMatrix);
          if (name === 'Peasant_Body' || p.y < waistline) slim.push(p);
        }
      }
    }
    // the cloth outfit's half width and its depth in front and behind, at a height
    const girth = (y, middle) => {
      let wide = 0.08, front = 0.06, behind = 0.06;
      for (const p of slim) {
        if (Math.abs(p.y - y) > 0.022 || Math.abs(p.x) > 0.24) continue;
        wide = Math.max(wide, Math.abs(p.x));
        front = Math.max(front, p.z - middle);
        behind = Math.max(behind, middle - p.z);
      }
      return [wide, front, behind];
    };    return sizes[sex] = { joint, reach, back, girth, rings: new Map() };
  }

  // ---- a skirt: the lower half of a robe, or the short fauld under armor ----
  // It starts flush with the waist, inside the top it belongs to, and falls in one smooth line to the hem.
  const COLS = 48, ROWS = 16;
  function shapeOf(size, waist, length, flare) {
    const key = `${waist}/${length}/${flare}`;
    if (size.rings.has(key)) return size.rings.get(key);
    const { girth, joint } = size, middle = joint.pelvis.z;
    const raw = Array.from({ length: ROWS + 1 }, (_, r) => girth(waist - length * r / ROWS, middle));
    const widest = raw.reduce((m, g) => g.map((v, i) => Math.max(v, m[i])), [0, 0, 0]);
    // [half width, depth in front, depth behind]: a straight line from the waist out, let out where the hips need it
    const sizes = raw.map((g, r) => g.map((v, i) => Math.max(raw[0][i] + (widest[i] + 0.008 + flare - raw[0][i]) * r / ROWS, v + (r ? 0.008 : 0))));
    for (let pass = 0; pass < 5; pass++) {
      for (let r = 1; r < ROWS; r++) sizes[r] = sizes[r].map((v, i) => Math.max((sizes[r - 1][i] + 2 * v + sizes[r + 1][i]) / 4, raw[r][i] + 0.006));
    }
    const rings = sizes.map(([wide, front, back]) => Array.from({ length: COLS }, (_, c) => {
      const az = c / COLS * Math.PI * 2, deep = Math.cos(az) > 0 ? front : back, n = 2.35;
      return (Math.abs(Math.sin(az) / (wide + 0.004)) ** n + Math.abs(Math.cos(az) / (deep + 0.004)) ** n) ** (-1 / n);
    }));
    size.rings.set(key, rings);
    return rings;
  }  function skirt(figure, bodyMesh, size, { length, flare, main, trim, sash, open = 0, top = 0.12 }) {
    const { joint } = size, bones = bodyMesh.skeleton.bones;
    const id = name => bones.findIndex(b => b.name === name);
    const waist = joint.pelvis.y + top, middle = joint.pelvis.z;
    const left = Math.sign(joint.thigh_l.x) || 1, knee = joint.calf_l.y;
    const rings = shapeOf(size, waist, length, flare);
    const base = new THREE.Color(main), edge = new THREE.Color(trim);
    // a point of the skirt: `t` of the way down, `az` round the body, `out` proud of the cloth
    const vertex = (t, az, out, color) => {
      const at = (az / (Math.PI * 2) * COLS + COLS) % COLS, i = Math.floor(at), f = at - i;
      const row = clamp(t) * ROWS, r = Math.min(ROWS - 1, Math.floor(row)), g = row - r;
      const ring = k => rings[k][i % COLS] * (1 - f) + rings[k][(i + 1) % COLS] * f;
      const radius = ring(r) * (1 - g) + ring(r + 1) * g + out + Math.sin(az * 9) * 0.005 * t * t;
      const p = new THREE.Vector3(Math.sin(az) * radius, waist - length * t, middle + Math.cos(az) * radius);
      const back = (1 - ease(t * 5)) * 0.6;                 // the top bends with the waist
      const leg = ease((t - 0.1) * 1.25) * 0.68, side = clamp(0.5 + p.x * left / 0.34);
      const low = ease((knee + 0.02 - p.y) / 0.3) * 0.2;
      return { p, color, bones: [
        [id('spine_01'), back * (1 - leg)],
        [id('pelvis'), (1 - back) * (1 - leg) + 0.001],
        [id(side > 0.5 ? 'thigh_l' : 'thigh_r'), leg * Math.max(side, 1 - side) * (1 - low)],
        [id(side > 0.5 ? 'thigh_r' : 'thigh_l'), leg * Math.min(side, 1 - side) * (1 - low)],
        [id(side > 0.5 ? 'calf_l' : 'calf_r'), leg * low],
      ].sort((a, b) => b[1] - a[1]).slice(0, 4) };
    };
    const span = c => open + (Math.PI * 2 - open * 2) * c / COLS;
    const cloth = Array.from({ length: ROWS + 1 }, (_, r) => Array.from({ length: COLS + 1 }, (_, c) => {
      const color = base.clone().multiplyScalar(0.94 + 0.09 * Math.max(0, Math.sin(span(c) * 9)) - 0.05 * r / ROWS);
      // the hem, and a band down the front
      const front = Math.min(span(c), Math.PI * 2 - span(c));
      if (r >= ROWS - 1 || (open ? c === 0 || c === COLS : front < 0.09)) color.copy(edge);
      return vertex(r / ROWS, span(c), 0, color);
    }));
    dressed(surface(cloth), bodyMesh.skeleton, bodyMesh.bindMatrix.clone().identity(), figure);
    // the sash that covers the join
    const band = new THREE.Color(sash ?? 0x6a4228), high = 0.05 / length;
    const belt = [[-0.01, 0.001], [0, 0.007], [high, 0.008], [high + 0.012, 0.001]].map(([t, out]) =>
      Array.from({ length: COLS + 1 }, (_, c) => {
        const az = c / COLS * Math.PI * 2, v = vertex(Math.max(0, t), az, out, band);
        v.p.y = waist + 0.012 - length * t;
        return v;
      }));
    dressed(surface(belt), bodyMesh.skeleton, bodyMesh.bindMatrix.clone().identity(), figure);
  }
  // ---- armor plates: a smooth second skin lifted off part of a piece of clothing ----
  function plate(parent, part, bones, { region, keep, lift, main, trim, edge }) {
    const geo = part.geometry, count = geo.attributes.position.count, names = part.skeleton.bones.map(b => b.name);
    const pos = Array.from({ length: count }, (_, i) => new THREE.Vector3().fromBufferAttribute(geo.attributes.position, i));
    const rest = pos.map(p => p.clone().applyMatrix4(part.bindMatrix));
    const joints = geo.attributes.skinIndex, weights = geo.attributes.skinWeight;
    const inside = rest.map((p, i) => {
      let best = 0;
      for (let k = 1; k < 4; k++) if (weights.getComponent(i, k) > weights.getComponent(i, best)) best = k;
      return region.test(names[joints.getComponent(i, best)]) && keep(p);
    });
    const index = [];
    for (let t = 0; t < geo.index.count; t += 3) {
      const a = geo.index.getX(t), b = geo.index.getX(t + 1), c = geo.index.getX(t + 2);
      if (inside[a] && inside[b] && inside[c]) index.push(a, b, c);
    }
    if (!index.length) return;
    // corners in the same place move together, so the plate has no cracks
    const key = p => `${Math.round(p.x * 2000)},${Math.round(p.y * 2000)},${Math.round(p.z * 2000)}`;
    const group = pos.map(key), normal = new Map(), near = new Map();
    const n = geo.attributes.normal;
    for (let i = 0; i < count; i++) {
      if (!normal.has(group[i])) { normal.set(group[i], new THREE.Vector3()); near.set(group[i], new Set()); }
      normal.get(group[i]).add(new THREE.Vector3().fromBufferAttribute(n, i));
    }
    const where = new Map(group.map((k, i) => [k, pos[i].clone()]));
    for (let t = 0; t < index.length; t += 3) for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) {
      if (a !== b) near.get(group[index[t + a]]).add(group[index[t + b]]);
    }
    for (let pass = 0; pass < 3; pass++) {            // straps and creases are smoothed away
      const next = new Map();
      for (const [k, set] of near) {
        if (!set.size) continue;
        const sum = new THREE.Vector3();
        for (const other of set) sum.add(where.get(other));
        next.set(k, where.get(k).clone().lerp(sum.divideScalar(set.size), 0.5));
      }
      for (const [k, p] of next) where.set(k, p);
    }
    const scale = part.bindMatrix.getMaxScaleOnAxis();
    const out = [], color = [], base = new THREE.Color(main), line = new THREE.Color(trim);
    for (let i = 0; i < count; i++) {
      const p = where.get(group[i]).clone().addScaledVector(normal.get(group[i]).clone().normalize(), lift / scale);
      out.push(p.x, p.y, p.z);
      const c = edge(rest[i]) ? line : base;
      color.push(c.r, c.g, c.b);
    }
    const made = new THREE.BufferGeometry();
    made.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
    made.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
    made.setAttribute('skinIndex', joints.clone());
    made.setAttribute('skinWeight', weights.clone());
    made.setIndex(index);
    made.computeVertexNormals();
    const mesh = dressed(made, new THREE.Skeleton(names.map(name => bones[name]), part.skeleton.boneInverses), part.bindMatrix, parent);
    mesh.position.copy(part.position); mesh.quaternion.copy(part.quaternion); mesh.scale.copy(part.scale);
  }

  // A breastplate, forearm guards and greaves.
  function armor(parent, sex, parts, bones, size, { main, trim }) {
    const { joint } = size;
    const waist = joint.pelvis.y + 0.14, neck = joint.neck_01.y - 0.035;
    for (const part of parts[`${sex}_Ranger_Body`]) {
      plate(parent, part, bones, { region: /^(spine|clavicle)/, keep: p => p.y > waist && p.y < neck, lift: 0.017, main, trim,
        edge: p => p.y < waist + 0.05 || p.y > neck - 0.045 || (Math.abs(p.x) < 0.014 && p.z > 0) });
    }
    const elbow = Math.abs(joint.lowerarm_l.x);
    for (const part of parts[`${sex}_Ranger_Arms`]) {
      plate(parent, part, bones, { region: /^lowerarm/, keep: p => Math.abs(p.x) > elbow + 0.03 || p.y < joint.lowerarm_l.y - 0.03, lift: 0.014, main, trim,
        edge: () => false });
    }
    const knee = joint.calf_l.y, ankle = joint.foot_l.y;
    for (const part of parts[`${sex}_Ranger_Legs`]) {
      plate(parent, part, bones, { region: /^calf/, keep: p => p.y < knee - 0.03 && p.y > ankle + 0.1, lift: 0.024, main, trim,
        edge: p => p.y > knee - 0.08 });
    }
  }

  // ---- a cape with its own little spine, so it lifts and flutters ----
  function cape(figure, holder, size, { main, trim, length = 0.98 }) {
    const { joint, back } = size;
    const top = joint.neck_01.y - 0.055, COLS = 16, ROWS = 20, LINKS = 4, step = length / LINKS;
    const chain = [];
    let z = back(top) - 0.022;
    for (let i = 0; i < LINKS; i++) {
      const bone = new THREE.Bone();
      bone.position.set(0, i ? -step : top, i ? 0 : z);
      (i ? chain[i - 1] : holder).add(bone);
      chain.push(bone);
    }
    const base = new THREE.Color(main), edge = new THREE.Color(trim), rows = [];
    for (let r = 0; r <= ROWS; r++) {
      const t = r / ROWS, y = top - length * t, row = [];
      z = Math.min(z, back(y) - 0.028 - 0.05 * t);          // hangs from the shoulders, clear of the back
      const half = 0.17 + 0.14 * Math.min(1, t * 1.6);
      for (let c = 0; c <= COLS; c++) {
        const u = c / COLS * 2 - 1;
        const wrap = 0.085 * u * u * (1 - ease(t * 2.4));   // the corners come round onto the shoulders
        const fold = Math.sin(u * 8.5) * 0.028 * ease(t * 1.4);
        const p = new THREE.Vector3(u * half, y - 0.035 * u * u * (1 - t), z + wrap + fold);
        const color = base.clone().multiplyScalar(0.92 + 0.14 * Math.max(0, Math.sin(u * 8.5)) * t);
          if (r >= ROWS - 1 || c === 0 || c === COLS) color.copy(edge);
        const at = clamp(t * LINKS - 0.5, 0, LINKS - 1), i = Math.floor(at), f = at - i;
        row.push({ p, color, bones: [[i, 1 - f], [Math.min(LINKS - 1, i + 1), f]] });
      }
      rows.push(row);
    }
    figure.updateMatrixWorld(true);
    const mesh = new THREE.SkinnedMesh(surface(rows), cloth());
    figure.add(mesh);
    mesh.updateMatrixWorld(true);
    mesh.bind(new THREE.Skeleton(chain));
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    mesh.raycast = () => {};
    return chain;
  }
  // Called every frame: `walk` is 0 standing and 1 running.
  function flutter(chain, time, walk) {
    chain.forEach((bone, i) => {
      bone.rotation.x = walk * (i ? 0.05 : 0.09) + Math.sin(time * (2 + walk * 7) - i * 1.1) * (0.012 + walk * 0.065) * (i ? 1 : 0.35);
      bone.rotation.z = Math.sin(time * (1.3 + walk * 4) - i) * 0.02 * (i ? 1 : 0);
    });
  }

  return { measure, skirt, armor, cape, flutter };
}
