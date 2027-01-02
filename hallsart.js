// The stonework of the dungeons with halls: floors, what holds them up, their edges and the bridges between,
// from the shapes in halls.js. Each dungeon builds its edges its own way. Pictures only.
//
// Nothing here may share a plane with anything else, or the two flicker: halls lie at 0, landings at -0.05,
// bridges at -0.1 and -0.14, and edges are one mitred ribbon rather than overlapping blocks.
'use strict';

const HALL_FALL_CORE = 23;        // the floor that never falls (COLLAPSE.edge in belfry.js)
const HALL_WEDGES = 18;

function buildHallShell({ THREE, scene, add, cyl, cone, box, flat, toonMaterial, glow, rand, assets }, opts) {
  const TAU = Math.PI * 2, { halls, kinds, maps, paving, look } = opts, X = halls.X;
  const rooms = halls.rooms;
  const shine = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
  const clear = (x, z, margin = 0) => !nearFloor(halls, x, z, margin);

  // a mesh from loose triangles
  function shape(points, material, parent = scene, uvs) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    if (uvs) geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, material);
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  const solid = color => toonMaterial({ color, side: THREE.DoubleSide });

  // ---- which halls can lose their outer floor, and the pieces that drop ----
  const rubble = [];
  const pieces = rooms.map((room, n) => {
    if (!BIG[kinds[n]].some(b => [].concat(b)[0] === 'collapse')) return null;
    return Array.from({ length: HALL_WEDGES }, (_, i) => {
      const a = (i + 0.5) * TAU / HALL_WEDGES, group = new THREE.Group();
      group.position.set(room.x + Math.cos(a) * 27, 0, room.z + Math.sin(a) * 27);
      scene.add(group);
      rubble.push({ piece: group, kind: kinds[n], delay: rand(0, 1.2), tilt: rand(-0.5, 0.5) });
      return group;
    });
  });
  // what a spot belongs to: a falling piece (with its own origin), or the solid world
  const homeOf = (x, z) => {
    for (let n = 0; n < rooms.length; n++) {
      const room = rooms[n], d = Math.hypot(x - room.x, z - room.z);
      if (!pieces[n] || d < HALL_FALL_CORE || d > room.far + 2.5) continue;
      const a = (Math.atan2(z - room.z, x - room.x) + TAU) % TAU;
      return pieces[n][Math.min(HALL_WEDGES - 1, Math.floor(a / TAU * HALL_WEDGES))];
    }
    return scene;
  };
  const local = (parent, x, y, z) => parent === scene ? [x, y, z] : [x - parent.position.x, y, z - parent.position.z];
  // small things repeated many times: gathered by what they are and what they stand on, then drawn in one go
  const many = new Map(), dummy = new THREE.Object3D(), mats = new Map();
  const put = (geometry, material, x, y, z, turn = 0, sx = 1, sy = sx, sz = sx) => {
    if (typeof material === 'number') { if (!mats.has(material)) mats.set(material, toonMaterial({ color: material })); material = mats.get(material); }
    const parent = homeOf(x, z), key = parent.uuid + geometry.uuid + material.uuid;
    if (!many.has(key)) many.set(key, { parent, geometry, material, list: [] });
    dummy.position.set(...local(parent, x, y, z)); dummy.rotation.set(0, turn, 0); dummy.scale.set(sx, sy, sz); dummy.updateMatrix();
    many.get(key).list.push(dummy.matrix.clone());
  };
  const flush = () => {
    for (const { parent, geometry, material, list } of many.values()) {
      const mesh = new THREE.InstancedMesh(geometry, material, list.length);
      list.forEach((m, i) => mesh.setMatrixAt(i, m));
      mesh.receiveShadow = mesh.castShadow = true;
      mesh.frustumCulled = false;
      parent.add(mesh);
    }
    many.clear();
  };

  // ---- the halls ----
  // the corners of a hall's outline, as angles round its middle
  function anglesOf(room) {
    const list = [];
    for (let i = 0; i < 144; i++) list.push(i * TAU / 144);
    for (let i = 0; i <= HALL_WEDGES; i++) list.push(i * TAU / HALL_WEDGES);
    for (const poly of room.polys) for (const p of poly) list.push((Math.atan2(p.z - room.z, p.x - room.x) + TAU) % TAU);
    for (const a of room.polys) for (const b of room.polys) if (a !== b) a.forEach((p, i) => b.forEach((q, j) => {
      const t = meets(p, a[(i + 1) % a.length], q, b[(j + 1) % b.length]);
      if (t === null) return;
      const s = a[(i + 1) % a.length], x = p.x + (s.x - p.x) * t, z = p.z + (s.z - p.z) * t;
      list.push((Math.atan2(z - room.z, x - room.x) + TAU) % TAU);
    }));
    return list.sort((a, b) => a - b).filter((a, i, all) => !i || a - all[i - 1] > 1e-4);
  }

  rooms.forEach((room, n) => {
    const map = maps[n], top = toonMaterial({ map, side: THREE.DoubleSide }), angles = anglesOf(room);
    const rim = angles.map(a => { const d = reachOf(room, a); return { a, d, x: room.x + Math.cos(a) * d, z: room.z + Math.sin(a) * d }; });
    const uv = (x, z) => [(x - room.x) / room.far / 2 + 0.5, 0.5 - (z - room.z) / room.far / 2];
    const at = (a, d) => ({ x: room.x + Math.cos(a) * d, z: room.z + Math.sin(a) * d });
    // floors are made of many slices: gather them by parent, so each piece is one mesh
    const batch = new Map();
    const collect = (parent, material, withUv, points, uvs) => {
      const key = parent.uuid + material.uuid;
      if (!batch.has(key)) batch.set(key, { parent, material, points: [], uvs: withUv ? [] : null });
      const b = batch.get(key); b.points.push(...points); if (withUv) b.uvs.push(...uvs);
    };
    const tri = (parent, material, corners, withUv) => {
      const points = [], uvs = [];
      for (const [x, y, z] of corners) { points.push(...local(parent, x, y, z)); uvs.push(...uv(x, z)); }
      collect(parent, material, withUv, points, uvs);
    };
    const quad = (parent, material, a, b, c, d, withUv) => { tri(parent, material, [a, c, b], withUv); tri(parent, material, [a, d, c], withUv); };
    const trim = toonMaterial({ color: look.trim, side: THREE.DoubleSide });
    const skirt = solid(look.band), rock = solid(look.rock), root = solid(look.root);
    rim.forEach((p, i) => {
      const q = rim[(i + 1) % rim.length];
      const mid = ((p.a + (i + 1 < rim.length ? q.a : q.a + TAU)) / 2) % TAU;
      const falling = pieces[n]?.[Math.min(HALL_WEDGES - 1, Math.floor(mid / TAU * HALL_WEDGES))];
      const core = s => falling ? HALL_FALL_CORE : s.d;
      const ring = (parent, inner, outer, y, material, withUv) => {
        const a = at(p.a, inner(p)), b = at(p.a, outer(p)), c = at(q.a, outer(q)), d = at(q.a, inner(q));
        quad(parent, material, [a.x, y, a.z], [b.x, y, b.z], [c.x, y, c.z], [d.x, y, d.z], withUv);
      };
      ring(scene, () => 0, core, 0, top, true);
      if (falling) ring(falling, () => HALL_FALL_CORE, s => s.d, 0, top, true);
      // an inlaid band that follows the hall's own outline
      ring(falling || scene, s => s.d - 2.1, s => s.d - 1.6, 0.025, trim);
      // sides going down: under the rim, then rock tapering away below the part that stays
      const wall = (parent, material, from, to, y0, y1) => {
        const a = at(p.a, from(p)), b = at(q.a, from(q)), c = at(q.a, to(q)), d = at(p.a, to(p));
        quad(parent, material, [a.x, y0, a.z], [b.x, y0, b.z], [c.x, y1, c.z], [d.x, y1, d.z]);
      };
      if (falling) {
        wall(falling, skirt, s => s.d, s => s.d, -0.02, -1.4);
        wall(falling, rock, s => s.d, s => s.d * 0.9, -1.4, -5);
      }
      wall(scene, skirt, core, core, -0.02, -1.4);
      wall(scene, rock, core, s => core(s) * 0.62, -1.4, -16);
      wall(scene, root, s => core(s) * 0.62, () => 0.6, -16, -40);
    });
    for (const b of batch.values()) shape(b.points, b.material, b.parent, b.uvs || undefined);
    if (pieces[n]) {        // the crack that shows where it will break
      const seam = new THREE.Mesh(new THREE.RingGeometry(HALL_FALL_CORE - 0.25, HALL_FALL_CORE + 0.1, 96), shine(look.glow, 0.5));
      seam.rotation.x = -Math.PI / 2; seam.position.set(room.x, 0.05, room.z); scene.add(seam);
    }
  });

  // ---- the bridges and their landings ----
  const inRooms = (x, z) => rooms.some(room => inHall(room, { x, z }));
  const stone = toonMaterial({ map: paving, color: look.paveTint || 0xffffff, side: THREE.DoubleSide });
  const slab = (points, y, material) => {          // a flat outline, textured by where it lies
    const pts = [], uvs = [];
    for (let i = 1; i + 1 < points.length; i++) for (const p of [points[0], points[i + 1], points[i]]) { pts.push(p.x, y, p.z); uvs.push(p.x / 22, p.z / 22); }
    return shape(pts, material, scene, uvs);
  };
  const runner = toonMaterial({ color: look.runner, side: THREE.DoubleSide });
  halls.segments.forEach((s, i) => {
    const nx = -s.dz, nz = s.dx, half = halls.half;
    const point = (t, side) => ({ x: s.a.x + s.dx * t + nx * side, z: s.a.z + s.dz * t + nz * side });
    // the stretch that is not already some hall's floor (a little of it runs under the hall's edge)
    const open = side => {
      let from = null, to = 0;
      for (let t = 0; t <= s.length + 1e-6; t += 0.25) { const p = point(t, side); if (!inRooms(p.x, p.z)) { from ??= t; to = t; } }
      return from === null ? null : [from, to];
    };
    const spans = [-half + 0.1, 0, half - 0.1].map(open).filter(Boolean);
    if (!spans.length) return;
    const from = Math.max(0, Math.min(...spans.map(x => x[0])) - 0.5), to = Math.min(s.length, Math.max(...spans.map(x => x[1])) + 0.5);
    const y = i % 2 ? -0.14 : -0.1;
    slab([point(from, -half), point(to, -half), point(to, half), point(from, half)], y, stone);
    const turn = Math.atan2(s.dx, s.dz), length = to - from, mid = point((from + to) / 2, 0);
    const under = add(scene, box(half * 2 - 0.3, 2.2, length - 0.2), look.rock, mid.x, y - 1.2 - (i % 2) * 0.03, mid.z);
    under.rotation.y = turn; under.castShadow = false;
    for (let t = from + 4; t < to - 2; t += 11) { const p = point(t, 0); add(scene, cyl(half * 0.34, half * 0.12, 20, 8), look.root, p.x, -12.4, p.z).castShadow = false; }
    // a carpet down the middle, and the lights beside it, only out in the open
    const inside = spans.length ? spans[Math.min(1, spans.length - 1)] : [from, to];
    const first = Math.max(inside[0], from) + (i ? halls.half * 0.6 : 0), last = Math.min(inside[1], to) - (i + 1 < halls.segments.length ? halls.half * 0.6 : 0);
    if (last - first > 2) {
      slab([point(first, -2.6), point(last, -2.6), point(last, 2.6), point(first, 2.6)], y + 0.02, runner);
      for (const side of [-2.9, 2.9]) slab([point(first, side - 0.14), point(last, side - 0.14), point(last, side + 0.14), point(first, side + 0.14)], y + 0.035, toonMaterial({ color: look.trim, side: THREE.DoubleSide }));
    }
    for (let t = from + 3; t < to - 2; t += 12) for (const side of [-1, 1]) {
      const p = point(t, side * (half + 1.7));
      if (clear(p.x, p.z, 1.2)) opts.light?.(p.x, p.z);
    }
  });
  for (const pad of halls.pads) {
    const poly = halls.padPolys[halls.pads.indexOf(pad)];
    slab(poly, -0.05, stone);
    const ring = add(scene, new THREE.RingGeometry(pad.r - 3.4, pad.r - 2.8, 8, 1), look.trim, pad.x, -0.025, pad.z);
    ring.rotation.set(-Math.PI / 2, 0, Math.PI / 8); ring.castShadow = false;
    add(scene, cyl(pad.r - 0.15, pad.r * 0.35, 22, 8), look.rock, pad.x, -11.3, pad.z).rotation.y = Math.PI / 8;
  }

  // ---- the edges ----
  // the walls in short lengths, joined end to end into lines
  const short = [];
  for (const [x1, z1, x2, z2] of halls.walls) {
    const length = Math.hypot(x2 - x1, z2 - z1), count = Math.max(1, Math.ceil(length / 1.6));
    for (let i = 0; i < count; i++) {
      const a = i / count, b = (i + 1) / count;
      short.push({ a: { x: x1 + (x2 - x1) * a, z: z1 + (z2 - z1) * a }, b: { x: x1 + (x2 - x1) * b, z: z1 + (z2 - z1) * b } });
    }
  }
  const close = (p, q) => Math.abs(p.x - q.x) < 0.12 && Math.abs(p.z - q.z) < 0.12;
  for (const s of short) s.next = short.find(t => t !== s && close(s.b, t.a));
  for (const s of short) if (s.next) s.next.prev = s;
  const outward = s => { const l = Math.hypot(s.b.x - s.a.x, s.b.z - s.a.z) || 1; return { x: (s.b.z - s.a.z) / l, z: -(s.b.x - s.a.x) / l }; };
  // the way out at the corner two lengths share, stretched so the ribbon keeps its width round it
  const corner = (s, other) => {
    const a = outward(s), b = other ? outward(other) : a, x = a.x + b.x, z = a.z + b.z, l = Math.hypot(x, z) || 1;
    const k = 1 / Math.max(0.45, (a.x * x + a.z * z) / l);
    return { x: x / l * k, z: z / l * k };
  };
  // a run of wall from `inner` to `outer` beyond the edge, between two heights
  const ribbonMats = new Map();
  function ribbon(color, inner, outer, y0, y1, keep = () => true) {
    const material = ribbonMats.get(color) || solid(color);
    ribbonMats.set(color, material);
    const groups = new Map();
    for (const s of short) {
      if (!keep(s)) continue;
      const m = corner(s, s.prev), n = corner(s, s.next), parent = homeOf((s.a.x + s.b.x) / 2, (s.a.z + s.b.z) / 2);
      const p = (end, off, out, y) => local(parent, end.x + off.x * out, y, end.z + off.z * out);
      const ai = p(s.a, m, inner, y0), ao = p(s.a, m, outer, y0), bi = p(s.b, n, inner, y0), bo = p(s.b, n, outer, y0);
      const Ai = p(s.a, m, inner, y1), Ao = p(s.a, m, outer, y1), Bi = p(s.b, n, inner, y1), Bo = p(s.b, n, outer, y1);
      if (!groups.has(parent)) groups.set(parent, []);
      const out = groups.get(parent), q = (a, b, c, d) => out.push(...a, ...b, ...c, ...a, ...c, ...d);
      q(ai, bi, Bi, Ai); q(Ai, Bi, Bo, Ao); q(bo, ao, Ao, Bo);
      if (y0 > 0.2) q(ai, ao, bo, bi);
      if (!s.prev || !keep(s.prev)) q(ao, ai, Ai, Ao);
      if (!s.next || !keep(s.next)) q(bi, bo, Bo, Bi);
    }
    for (const [parent, points] of groups) shape(points, material, parent).castShadow = y1 > 0.5;
  }
  // spots every `step` along the edges
  function along(step, out, use) {
    let run = 0;
    for (const s of short) {
      run += Math.hypot(s.b.x - s.a.x, s.b.z - s.a.z);
      if (run < step) continue;
      run = 0;
      const n = outward(s), x = s.b.x + n.x * out, z = s.b.z + n.z * out;
      if (clear(x, z, out * 0.5)) use(x, z, n, Math.atan2(n.x, n.z));
    }
  }
  // the far side of a hall, where something tall hides nothing
  const back = (x, z) => rooms.some(room => z < room.z - room.r * 0.35 && Math.hypot(x - room.x, z - room.z) < room.far + 4);
  opts.edges({ ribbon, along, put, back });
  flush();

  // ---- great pillars either side of every doorway ----
  const pillar = (x, z, scale, y = 0, tint = look.pillar) => {
    const model = assets.portal.pillar_decorated.clone();
    model.material = toonMaterial({ map: model.material.map, color: tint });
    model.position.set(x, y, z); model.scale.setScalar(scale);
    model.castShadow = model.receiveShadow = true;
    scene.add(model);
  };
  for (const room of rooms) for (const door of [room.doorIn, room.doorOut]) {
    if (!door) continue;
    const [x1, z1, x2, z2] = door.line, l = Math.hypot(x2 - x1, z2 - z1), ux = (x2 - x1) / l, uz = (z2 - z1) / l;
    for (const [x, z, side] of [[x1, z1, -1], [x2, z2, 1]]) {
      const px = x + ux * side * 2.6, pz = z + uz * side * 2.6;
      if (!clear(px, pz, 1.4)) continue;
      pillar(px, pz, 2.1);
      opts.crown?.(px, pz);
    }
  }

  // ---- the revival points ----
  for (const mark of CHECKPOINTS.filter(k => Math.round(k.x / 3000) * 3000 === X)) {
    const ring = add(scene, new THREE.TorusGeometry(2.4, 0.18, 8, 6), flat(look.glow), mark.x, 0.15, mark.z);
    ring.rotation.x = Math.PI / 2;
    glow(scene, look.glow, 5, mark.x, 1.2, mark.z, 0.4);
  }

  // ---- the outer floors dropping away ----
  const fallen = {};
  return {
    clear, pillar, shine,
    update(dt, collapsed = {}) {
      for (const r of rubble) {
        fallen[r.kind] = collapsed[r.kind] ? (fallen[r.kind] || 0) : 0;
      }
      for (const kind in fallen) if (collapsed[kind]) fallen[kind] += dt;
      for (const r of rubble) {
        const t = Math.max(0, (fallen[r.kind] || 0) - r.delay);
        r.piece.position.y = -9 * t * t;
        r.piece.rotation.x = r.tilt * t * 0.25;
        r.piece.visible = r.piece.position.y > -60;
      }
    },
  };
}
