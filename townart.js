// The town's buildings, props and townsfolk.
'use strict';

function buildTown(kit) {
  const { THREE, scene, add, ball, cyl, cone, box, flat, kit3d, painted, house, stall, makeHero, animateHero, trees, glow, cobble, water, plant, mixed, softPatches, rand, size } = kit;
  const moving = [];             // things that animate: each is a function of time
  const group = (x, z, facing = 0) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = facing;
    scene.add(g);
    return g;
  };
  const faceCentre = (x, z) => Math.atan2(-x, -z);
  // A flat coloured patch or road on the ground.
  let laid = 0;   // no two patches share a height, or they flicker
  const patch = (x, z, radius, color, y = 0.012) => {
    const m = add(scene, new THREE.CircleGeometry(radius, 36), color, x, y + (laid++ % 12) * 0.0012, z);
    m.rotation.x = -Math.PI / 2;
    m.castShadow = false;
    return m;
  };
  // Lays the cobbles by position in the world, so joining pieces line up.
  const paved = (geo, x, y, z, turn = 0) => {
    geo.rotateX(-Math.PI / 2).rotateY(turn).translate(x, y, z);
    const pos = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / 3.2, pos.getZ(i) / 3.2);
    const m = add(scene, geo, cobble);
    m.castShadow = false;
    return m;
  };
  const road = (x1, z1, x2, z2, width = 3.6) => {
    const len = Math.hypot(x2 - x1, z2 - z1), turn = Math.atan2(x2 - x1, z2 - z1);
    paved(new THREE.PlaneGeometry(width, len), (x1 + x2) / 2, 0.066, (z1 + z2) / 2, turn);
    paved(new THREE.CircleGeometry(width / 2, 24), x2, 0.067, z2);
    // a darker kerb gives the road an edge
    const kerb = add(scene, box(width + 0.55, 0.035, len), 0x8f7458, (x1 + x2) / 2, 0.036, (z1 + z2) / 2);
    kerb.rotation.y = turn;
    kerb.castShadow = false;
    const end = add(scene, new THREE.CircleGeometry(width / 2 + 0.27, 36), 0x8f7458, x2, 0.052, z2);
    end.rotation.x = -Math.PI / 2;
    end.castShadow = false;
  };
  const gable = (g, w, h, d, color, y) => pitchedRoof(kit3d, g, w, d, y - h * 0.4, y + h * 0.75, color);
  const banner = (x, z, color) => {
    add(scene, cyl(0.09, 0.12, 4.2, 8), 0x4a3b58, x, 2.1, z, 0.2);
    add(scene, box(1.1, 1.9, 0.08), color, x + 0.62, 3.1, z, 0.06);
    add(scene, ball(0.17), 0xffd35a, x, 4.3, z, 0.15);
  };

  // Where grass may grow: white everywhere, painted out under streets, squares and houses.
  const MASK = 1024, mask = document.createElement('canvas');
  mask.width = mask.height = MASK;
  const ink = mask.getContext('2d');
  ink.fillStyle = '#fff'; ink.fillRect(0, 0, MASK, MASK);
  const px = v => (v + size) / (size * 2) * MASK, span = v => v / (size * 2) * MASK;
  ink.fillStyle = ink.strokeStyle = '#000'; ink.lineCap = ink.lineJoin = 'round';
  const bare = (x, z, r) => { ink.beginPath(); ink.arc(px(x), px(z), span(r), 0, 7); ink.fill(); };
  const open = (x, z) => ink.getImageData(px(x), px(z), 1, 1).data[0] > 128;

  // A flat shape on the ground from a ring of points.
  const blobShape = (cx, cz, radius, wobble, seed) => Array.from({ length: 44 }, (_, i) => {
    const a = i / 44 * Math.PI * 2;
    const r = radius * (1 + wobble * (Math.sin(a * 2 + seed) * 0.6 + Math.sin(a * 3 + seed * 2.3) * 0.4 + Math.sin(a * 7 + seed) * 0.12));
    return [cx + Math.cos(a) * r, cz + Math.sin(a) * r];
  });
  const flatShape = points => new THREE.ShapeGeometry(new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z))));
  const square = (cx, cz, radius, seed, wobble = 0.16) => {
    const rim = add(scene, flatShape(blobShape(cx, cz, radius + 0.5, wobble, seed)).rotateX(-Math.PI / 2), 0x8f7458, 0, 0.052 + (laid++ % 8) * 0.0008, 0);
    rim.castShadow = false;
    const points = blobShape(cx, cz, radius, wobble, seed);
    const geo = flatShape(points).rotateX(-Math.PI / 2);
    const pos = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / 3.2, pos.getZ(i) / 3.2);
    const m = add(scene, geo, cobble, 0, 0.07 + (laid++ % 8) * 0.0008, 0);
    m.castShadow = false;
    ink.beginPath(); points.forEach(([x, z], i) => i ? ink.lineTo(px(x), px(z)) : ink.moveTo(px(x), px(z))); ink.fill();
  };
  // A winding street through the points given, a little uneven along its edges.
  const ribbon = (curve, width, y, color, jitter) => {
    const n = Math.max(8, Math.ceil(curve.getLength() / 1.2)), pos = [], uv = [], index = [];
    for (let i = 0; i <= n; i++) {
      const p = curve.getPointAt(i / n), t = curve.getTangentAt(i / n), w = width / 2 * (1 + jitter * Math.sin(i * 0.9) + jitter * 0.7 * Math.sin(i * 2.3));
      for (const side of [-1, 1]) {
        const x = p.x - t.z * w * side, z = p.z + t.x * w * side;
        pos.push(x, y, z); uv.push(x / 3.2, z / 3.2);
      }
      if (i) { const a = i * 2 - 2; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(index);
    geo.computeVertexNormals();
    const m = add(scene, geo, color);
    m.castShadow = false;
    return m;
  };
  const street = (points, width = 3.6, closed = false) => {
    const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)), closed);
    const lift = (laid++ % 10) * 0.0006;
    ribbon(curve, width + 0.7, 0.04 + lift, 0x8f7458, 0.07);
    ribbon(curve, width, 0.058 + lift, cobble, 0.07);
    ink.lineWidth = span(width + 1.2); ink.beginPath();
    curve.getSpacedPoints(80).forEach((p, i) => i ? ink.lineTo(px(p.x), px(p.z)) : ink.moveTo(px(p.x), px(p.z))); ink.stroke();
    return curve;
  };

  function yard(x, z, radius, color) {
    softPatches([{ x, z, s: radius }], color, 0.75, 0.024 + (laid++ % 6) * 0.0005);
    bare(x, z, radius * 0.45);
  }

  const STREETS = {
    north: [[0, 0], [1.5, -14], [-2.5, -30], [2, -48], [-1.5, -68], [0, -94]],
    south: [[0, 5], [-3, 20], [1.5, 34], [-3.5, 52], [2, 72], [4, 96]],
    forge: [[3, 0], [12, 3.5], [24, 1]], church: [[-3, -3], [-12, -8], [-22, -15]], chapel: [[1, -9], [10, -17], [21, -16]],
    tower: [[-5, 1], [-17, 8], [-28, 6]], rogue: [[-3, 5], [-10, 18], [-20, 26]], warlock: [[5, 4], [12, 16], [20, 26]],
    east: [[49, 8], [66, 19], [86, 24]], west: [[-48, 9], [-66, 25], [-84, 30]],
    northEast: [[36, -34], [55, -39], [62, -54], [60, -76]], northWest: [[-36, -33], [-50, -51], [-57, -68]],
    hamletWest: [[2, 72], [-16, 79], [-40, 83]], hamletEast: [[2, 72], [22, 80], [46, 77]],
  };
  for (const [name, points] of Object.entries(STREETS)) street(points, name === 'north' || name === 'south' ? 5 : 3.4);
  // the road round the town wanders instead of running in a circle
  const loopRadius = a => 48 + 3 * Math.sin(a * 2 + 1) + 2 * Math.sin(a * 3);
  const loop = Array.from({ length: 24 }, (_, i) => { const a = i / 24 * Math.PI * 2; return [Math.cos(a) * loopRadius(a), Math.sin(a) * loopRadius(a)]; });
  street(loop, 3.2, true);
  square(1.2, 1.6, 11.5, 1.4);
  square(-9, 50, 7.5, 4.1);      // the market
  square(2, 73, 6, 2.2);
  square(66, 19, 5, 0.7);
  square(-66, 25, 5, 5.3);

  // ---- the spring: a lopsided rock basin with water pouring off the stones ----
  const pool = add(scene, new THREE.CircleGeometry(4.9, 40), water, 0, 0.55, 0);
  pool.rotation.x = -Math.PI / 2; pool.castShadow = false;
  const wash = add(scene, new THREE.CircleGeometry(4.9, 40), new THREE.MeshBasicMaterial({ color: 0x3fb8d8, transparent: true, opacity: 0.35, depthWrite: false }), 0, 0.565, 0);
  wash.rotation.x = -Math.PI / 2; wash.castShadow = false;
  add(scene, cyl(4.9, 5.1, 0.5, 40), 0x6a6f78, 0, 0.27, 0);
  const rocks = ['Rock_Medium_1', 'Rock_Medium_2', 'Rock_Medium_3'];
  mixed(rocks, Array.from({ length: 22 }, (_, i) => {
    const a = i / 22 * Math.PI * 2 + rand(-0.1, 0.1), s = rand(0.75, 1.3) * (a > 3.2 && a < 5 ? 1.35 : 1);
    return { x: Math.cos(a) * 5.1, y: -0.15, z: Math.sin(a) * 5.1, s, r: rand(0, 6) };
  }), { wide: 1.9 });
  // the stack of stones the water comes from, off to one side
  mixed(rocks, [{ x: -1.7, y: 0.2, z: -1.4, sx: 1.5, sy: 2.2, r: 1 }, { x: -2.5, y: 0.2, z: -0.4, sx: 0.9, sy: 1.1, r: 4 },
    { x: -0.5, y: 0.2, z: -2.2, sx: 0.8, sy: 1.3, r: 2.5 }, { x: 2.6, y: 0.2, z: 1.7, sx: 0.55, sy: 0.6, r: 5 }], { wide: 2.4 });
  plant('Fern_1', [{ x: -2.9, y: 0.7, z: -1.7, s: 0.8 }, { x: -0.4, y: 0.7, z: -3.1, s: 0.6 }, { x: 4.3, y: 0.5, z: 2.6, s: 0.7 }, { x: -4.6, y: 0.4, z: 1.8, s: 0.9 }], { wide: 1.7 });
  plant('Flower_4_Single', [{ x: -1.2, y: 0.9, z: -0.2, s: 1 }, { x: -3.3, y: 0.7, z: 0.5, s: 0.8 }, { x: 3.1, y: 0.6, z: 3.8, s: 0.9 }], { tall: 0.7 });
  const crystal = add(scene, new THREE.OctahedronGeometry(0.85), flat(0x9ff4ff), -1.7, 5, -1.4, 0.06);
  crystal.scale.y = 1.7;
  glow(crystal, 0x6fd8ff, 5, 0, 0, 0, 0.4);
  moving.push(springWater(THREE, scene, rand, { x: -1.7, z: -1.4, top: 3.1, surface: 0.6 }));
  bare(0, 0, 6.2);
  // ---- buildings ----
  const builders = {
    house: b => house(b.x, b.z, b.roof, b.facing || 0, b.size || 1),
    church(b) {
      yard(b.x + 2, b.z + 6, 10, 0xe8e0cc);
      const g = group(b.x, b.z, 0.5);
      add(g, box(8, 5, 9), 0xf4efe2, 0, 2.5, 0, 0.015);
      gable(g, 9.6, 3, 9, 0x6b7fc4, 6).rotation.y = Math.PI / 2;
      footing(kit3d, g, 8, 9);
      for (const side of [-1, 1]) for (const z of [-2.6, 0, 2.6]) windowAt(kit3d, g, side * 4.03, 2.8, z, side * Math.PI / 2, 0xffd98a, null);
      for (const y of [5.6, 7.2]) add(g, box(3.25, 0.22, 3.25), 0xd9d0bd, -2.5, y, 4, 0.02);      add(g, box(3, 9, 3), 0xf4efe2, -2.5, 4.5, 4, 0.025);
      add(g, cone(2.4, 4, 4), 0x6b7fc4, -2.5, 11, 4, 0.03).rotation.y = Math.PI / 4;
      add(g, box(0.25, 1.6, 0.25), 0xffd35a, -2.5, 13.6, 4, 0.2);
      add(g, box(1, 0.25, 0.25), 0xffd35a, -2.5, 13.9, 4, 0.2);
      // an arched oak door under a stone hood, and a rose window above it
      const oak = painted(0x8a5a3c, 'wood'), stone = painted(0xd9d0bd, 'stone');
      add(g, box(1.8, 2.2, 0.2), oak, 1.4, 1.1, 4.55);
      add(g, new THREE.CylinderGeometry(0.9, 0.9, 0.2, 24, 1, false, Math.PI / 2, Math.PI), oak, 1.4, 2.2, 4.55).rotation.x = Math.PI / 2;
      add(g, new THREE.TorusGeometry(1.02, 0.17, 8, 24, Math.PI), stone, 1.4, 2.2, 4.62);
      for (const dx of [-1.02, 1.02]) add(g, box(0.3, 2.2, 0.3), stone, 1.4 + dx, 1.1, 4.6);
      const rose = (x, y, z, r) => {
        add(g, new THREE.CircleGeometry(r, 24), flat(0xffd27a), x, y, z);
        for (let i = 0; i < 6; i++) add(g, new THREE.CircleGeometry(r * 0.27, 12), flat([0xff8a7a, 0x8fd8f5, 0xc7a2ff][i % 3]), x + Math.cos(i * 1.047) * r * 0.6, y + Math.sin(i * 1.047) * r * 0.6, z + 0.01);
        for (let i = 0; i < 6; i++) add(g, box(0.07, r, 0.07), stone, x - Math.sin(i * 1.047 + 0.52) * r / 2, y + Math.cos(i * 1.047 + 0.52) * r / 2, z + 0.03).rotation.z = i * 1.047 + 0.52;
        add(g, new THREE.TorusGeometry(r, 0.14, 8, 28), stone, x, y, z + 0.03);
      };
      rose(1.4, 4.4, 4.56, 0.8);
      // a tall arched window in the bell tower
      add(g, box(0.8, 1.6, 0.08), flat(0x8fd8f5), -2.5, 3.8, 5.52);
      add(g, new THREE.CircleGeometry(0.4, 16, 0, Math.PI), flat(0x8fd8f5), -2.5, 4.6, 5.57);
      add(g, new THREE.TorusGeometry(0.47, 0.1, 8, 20, Math.PI), stone, -2.5, 4.6, 5.56);
      for (const dx of [-0.47, 0, 0.47]) add(g, box(dx ? 0.14 : 0.06, 1.6, 0.1), stone, -2.5 + dx, 3.8, 5.57);
      add(g, box(1.15, 0.18, 0.28), stone, -2.5, 2.95, 5.6);
      // flower beds along the path to the door
      for (let i = 0; i < 14; i++) {
        const x = 1.4 + (i % 2 ? 1.6 : -1.6), z = 5.2 + Math.floor(i / 2) * 0.55;
        add(g, ball(0.24, 8, 6), 0x5a9e46, x, 0.16, z);
        add(g, ball(0.11, 8, 6), [0xff8fb8, 0xffe066, 0xffffff, 0xc59aff][i % 4], x, 0.38, z);
      }
    },
    chapel(b) {                       // paladin hall
      yard(b.x - 3, b.z + 7, 10, 0xdfe6f2);
      const g = group(b.x, b.z, -0.5);
      add(g, box(9, 4.5, 7), 0xe4ddd0, 0, 2.25, 0, 0.015);
      for (const x of [-4.5, 4.5]) for (const z of [-3.5, 3.5]) {
        add(g, cyl(0.9, 1, 6.5, 10), 0xd9d0bd, x, 3.25, z, 0.04);
        add(g, cone(1.3, 1.8, 10), 0x4a7bd0, x, 7.4, z, 0.04);
      }
      gable(g, 9, 2.4, 7, 0x4a7bd0, 5.3);
      footing(kit3d, g, 9, 7);
      for (const x of [-2.6, 2.6]) { windowAt(kit3d, g, x, 2.6, 3.52, 0, 0xffd98a, null); windowAt(kit3d, g, x, 2.6, -3.52, Math.PI, 0xffd98a, null); }
      for (const x of [-4.5, 4.5]) for (const z of [-3.5, 3.5]) for (const y of [2.2, 5.4]) add(g, cyl(1.08, 1.08, 0.22, 10), 0xb8ada0, x, y, z, 0.02);      add(g, box(2.4, 3, 0.2), 0x8a5a3c, 0, 1.5, 3.55, 0.05);
      add(g, cyl(0.8, 0.8, 0.2, 20), 0xffd35a, 0, 4, 3.6, 0.1).rotation.x = Math.PI / 2;
      banner(b.x - 8, b.z + 9, 0x4a7bd0);
      banner(b.x - 1, b.z + 11, 0x4a7bd0);
    },
    tower(b) {                        // wizard
      yard(b.x + 6, b.z + 3, 7, 0xbda9e0);
      const g = group(b.x, b.z);
      add(g, cyl(3, 3.6, 9, 14), 0xd8cfe8, 0, 4.5, 0, 0.02);
      for (const y of [0.35, 2.4, 5, 7.6]) add(g, cyl(3.66 - y * 0.068, 3.68 - y * 0.068, 0.24, 14), 0xb4a6d4, 0, y, 0);
      for (let i = 0; i < 5; i++) { const a = 1.4 + i * 1.05, y = 2 + i * 1.35, r = 3.55 - y * 0.065; windowAt(kit3d, g, Math.sin(a) * r, y, Math.cos(a) * r, a, 0xffe08a, null); }      add(g, cyl(3.8, 3.8, 0.6, 14), 0x8a5a3c, 0, 9, 0, 0.03);
      add(g, cone(4.2, 5, 14), 0x6b4bb5, 0, 11.8, 0, 0.025);
      add(g, ball(0.5), flat(0xffd35a), 0, 14.6, 0, 0.15);
      for (const y of [3.5, 6.5]) add(g, box(0.3, 1.4, 1), flat(0xffe08a), 3.1, y, 0, 0.1);
      for (const [x, z, h] of [[5, 5, 3.4], [7, -1, 2.6], [4, -5, 4]]) {
        add(scene, new THREE.OctahedronGeometry(0.6), flat(0xc7a2ff), b.x + x, h, b.z + z, 0.1).scale.y = 1.6;
      }
    },
    forge(b) {
      const g = group(b.x, b.z, -Math.PI / 2);
      add(g, box(7, 3.6, 5), 0x8d8078, 0, 1.8, -1, 0.02);
      for (const x of [-3.45, 3.45]) for (const z of [-3.45, 1.45]) add(g, box(0.28, 3.6, 0.28), 0x5a4038, x, 1.8, z, 0.04);
      for (const side of [-1, 1]) windowAt(kit3d, g, side * 3.53, 2, -1, side * Math.PI / 2, 0xffb13d);
      for (const y of [4.6, 5.8, 7]) add(g, box(1.5, 0.14, 1.5), 0x554a46, 2.4, y, -2);      gable(g, 7.8, 2, 6, 0x5a4652, 4.3);
      add(g, box(1.4, 4, 1.4), 0x6e625c, 2.4, 6, -2, 0.05);
      add(g, box(2.4, 1.8, 0.4), 0x2c2430, -1.4, 1, 1.6, 0.04);
      add(g, box(1.8, 1.1, 0.2), flat(0xff8a2a), -1.4, 0.8, 1.85);
      glow(g, 0xff6a10, 4, -1.4, 0.9, 2.3);
      // anvil, barrel and weapon rack out front
      add(scene, box(0.6, 0.7, 0.6), 0x4a3b42, b.x - 5, 0.35, b.z + 2, 0.08);
      add(scene, box(1.5, 0.4, 0.7), 0x6a707c, b.x - 5, 0.9, b.z + 2, 0.08);
      add(scene, cyl(0.6, 0.6, 1.2, 12), 0x9a6a40, b.x - 4, 0.6, b.z - 3.4, 0.06);
      for (const dz of [-1.2, 0, 1.2]) add(scene, box(0.12, 2, 0.3), 0xc6d0da, b.x - 3.7, 1.2, b.z + 6 + dz * 0.6, 0.12);
    },
    shack(b) {
      const g = group(b.x, b.z, faceCentre(b.x, b.z));
      add(g, box(4.6, 2.6, 3.6), 0x6d5a52, 0, 1.3, 0, 0.025);
      for (let x = -2; x <= 2; x += 0.5) add(g, box(0.05, 2.5, 3.66), 0x4f403a, x, 1.3, 0);
      footing(kit3d, g, 4.6, 3.6, 0x6c6470);      add(g, box(5.4, 0.35, 4.6), 0x3f3448, 0, 2.95, 0, 0.03).rotation.x = 0.16;
      add(g, box(1.1, 1.7, 0.2), 0x2c2430, -0.8, 0.85, 1.85, 0.06);
      add(g, box(0.9, 0.7, 0.2), flat(0xffb13d), 1.3, 1.6, 1.85, 0.1);
    },
    crypt(b) {                        // warlock
      yard(b.x - 5, b.z - 2, 11, 0x5c4a78);
      const g = group(b.x, b.z, faceCentre(b.x, b.z));
      add(g, box(6, 3.4, 4.5), 0x4b4060, 0, 1.7, 0, 0.025);
      footing(kit3d, g, 6, 4.5, 0x5a5070);
      for (const x of [-2.9, -1.2, 1.2, 2.9]) { add(g, cyl(0.24, 0.28, 3.2, 8), 0x8a80a0, x, 1.6, 2.4, 0.06); add(g, box(0.62, 0.18, 0.62), 0x2e2442, x, 3.3, 2.4, 0.06); }      add(g, cone(4.4, 3.4, 4), 0x2e2442, 0, 5.1, 0, 0.03).rotation.y = Math.PI / 4;
      add(g, box(1.8, 2.4, 0.2), 0x1c1428, 0, 1.2, 2.3, 0.06);
      for (const x of [-2, 2]) add(g, ball(0.28), flat(0x8dff6a), x, 2.4, 2.4, 0.15);
    },
  };
  builders.windmill = b => {
    const g = group(b.x, b.z, faceCentre(b.x, b.z));
    add(g, cyl(2.4, 3.6, 9, 12), 0xefe6d2, 0, 4.5, 0, 0.02);
    for (const y of [0.4, 3.2, 6.2]) add(g, cyl(3.7 - y * 0.135, 3.72 - y * 0.135, 0.26, 12), 0xb8926a, 0, y, 0);
    for (const [a, y] of [[1.7, 3.8], [4.5, 5.4], [3.14, 2.6]]) { const r = 3.55 - y * 0.133; windowAt(kit3d, g, Math.sin(a) * r, y, Math.cos(a) * r, a, 0xbfe8ff, null); }    add(g, cone(3.2, 3, 12), 0xc0503c, 0, 10.5, 0, 0.03);
    add(g, box(1.4, 2.2, 0.2), 0x8a5a3c, 0, 1.1, 3.4, 0.06);
    const sails = new THREE.Group();
    sails.position.set(0, 8.3, 3.2);
    g.add(sails);
    for (let i = 0; i < 4; i++) {
      const arm = new THREE.Group();
      arm.rotation.z = i * Math.PI / 2;
      sails.add(arm);
      add(arm, box(0.18, 5.4, 0.12), 0x7a5238, 0, 2.7, 0, 0.15);
      add(arm, box(1.1, 3.8, 0.06), 0xfaf4e4, 0.65, 3.3, 0, 0.05);
    }
    moving.push(time => { sails.rotation.z = time * 0.6; });
  };
  builders.pond = b => {
    patch(b.x, b.z, b.r + 0.9, 0xd9d0bd, 0.04);
    const pool = add(scene, new THREE.CircleGeometry(b.r, 36), water, b.x, 0.06, b.z);
    pool.rotation.x = -Math.PI / 2;
    pool.castShadow = false;
    for (const [dx, dz] of [[-3, -2], [2.5, 1], [-1, 4], [4, -3]]) {
      patch(b.x + dx, b.z + dz, 0.8, 0x4f9443, 0.08);
      add(scene, ball(0.22), 0xf590b8, b.x + dx, 0.25, b.z + dz, 0.15);
    }
    for (let i = 0; i < 2; i++) {      // ducks
      const duck = new THREE.Group();
      scene.add(duck);
      add(duck, ball(0.55), 0xfaf6ea, 0, 0.45, 0, 0.06).scale.set(0.8, 0.7, 1.15);
      add(duck, ball(0.3), 0xfaf6ea, 0, 0.95, 0.45, 0.1);
      add(duck, cone(0.13, 0.35, 8), 0xf0a040, 0, 0.92, 0.82, 0.1).rotation.x = Math.PI / 2;
      moving.push(time => {
        const a = time * 0.25 + i * 2.6, r = 4 - i;
        duck.position.set(b.x + Math.cos(a) * r, Math.sin(time * 3 + i) * 0.05, b.z + Math.sin(a) * r);
        duck.rotation.y = -a;
      });
    }
  };
  for (const b of BUILDINGS) {
    const first = scene.children.length;
    builders[b.type](b);
    scene.children.slice(first).forEach(o => dressBuilding(kit3d, o));
    bare(b.x, b.z, b.r * 0.95 + 0.4);
  }

  // ---- corner props ----
  // rogue corner: dim cobbles, a sewer mouth, crates and barrels
  yard(-23, 29, 13, 0x6c6470, 0.028);
  const sewer = group(-33, 33, Math.PI * 0.75);
  add(sewer, new THREE.TorusGeometry(1.7, 0.45, 8, 20), 0x7d776f, 0, 0.8, 0, 0.04);
  add(sewer, new THREE.CircleGeometry(1.5, 20), flat(0x161018), 0, 0.8, 0);
  for (const x of [-0.8, 0, 0.8]) add(sewer, cyl(0.08, 0.08, 2.6, 6), 0x3a3542, x, 0.8, 0.1);
  yard(-30.5, 30.5, 2.6, 0x5f9a6a, 0.035);
  for (const [x, z, s] of [[-25, 33, 1.3], [-24, 34.4, 0.9], [-15, 27, 1], [-26, 20, 1.1]]) {
    add(scene, box(s, s, s), 0xa4784c, x, s / 2, z, 0.08).rotation.y = x;
  }
  for (const [x, z] of [[-14, 30], [-27, 31]]) add(scene, cyl(0.55, 0.55, 1.2, 12), 0x7a5238, x, 0.6, z, 0.07);
  // warlock corner: ritual circle, candles and a dead tree
  const ring = add(scene, new THREE.TorusGeometry(3.2, 0.12, 6, 40), flat(0xb45cff), 19, 0.08, 29);
  ring.rotation.x = Math.PI / 2;
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2;
    add(scene, cyl(0.14, 0.16, 0.7, 8), 0xf0e6d0, 19 + Math.cos(a) * 3.2, 0.35, 29 + Math.sin(a) * 3.2, 0.15);
    add(scene, cone(0.13, 0.35, 8), flat(0x8dff6a), 19 + Math.cos(a) * 3.2, 0.9, 29 + Math.sin(a) * 3.2);
    glow(scene, 0x60ff40, 1.4, 19 + Math.cos(a) * 3.2, 0.95, 29 + Math.sin(a) * 3.2);
  }
  add(scene, cyl(0.25, 0.5, 3.6, 7), 0x4a3448, 16, 1.8, 36, 0.08);
  for (const [dx, dy, tilt] of [[-0.8, 3.2, 0.9], [0.9, 3.8, -0.8], [0.1, 4.3, 0.2]]) {
    add(scene, cyl(0.07, 0.17, 2, 6), 0x4a3448, 16 + dx, dy, 36, 0.15).rotation.z = tilt;
  }

  // ---- stash chest, market and lamps ----
  const chest = group(-12.8, 10.5, Math.PI / 2);
  add(chest, box(2.2, 1.1, 1.4), 0xa8743c, 0, 0.55, 0, 0.05);
  add(chest, cyl(0.7, 0.7, 2.2, 12, 1), 0x8a5a2c, 0, 1.1, 0, 0.05).rotation.z = Math.PI / 2;
  for (const x of [-0.8, 0.8]) add(chest, box(0.18, 1.9, 1.5), 0xffd35a, x, 0.85, 0, 0.04);
  stall(12.5, 12, 0xe05a6a);
  stall(-8, 19, 0x4a9ad8);
  const iron = 0x3c3448;
  const lantern = (x, y, z, color = 0xffd27a) => {
    const body = new THREE.Mesh(ball(0.2, 10, 8), flat(color));
    body.position.set(x, y, z);
    body.scale.y = 1.25;
    scene.add(body);
    for (const dy of [-0.25, 0.25]) add(scene, cyl(0.09, 0.09, 0.07, 8), iron, x, y + dy, z);
    return body;
  };
  for (const [x, z] of [[-10, -7], [8, -10], [-7, 11], [11, 7], [-3.5, -22], [5, -27], [-6, -40], [5.5, -55], [-5, -74], [18, 7], [-20, 3], [1, 28], [-7, 44], [6, 62], [-14, 55], [62, 15], [-62, 20], [-24, 78], [30, 76], [52, -44], [-48, -46]]) {
    // an iron post that curls over, with the lamp hanging from the crook
    const post = new THREE.CatmullRomCurve3([[0, 0], [0, 1.6], [0.02, 2.7], [0.2, 3.15], [0.52, 3.12], [0.62, 2.88]].map(([dx, y]) => new THREE.Vector3(x + dx, y, z)));
    add(scene, new THREE.TubeGeometry(post, 24, 0.07, 8), iron);
    add(scene, cyl(0.16, 0.24, 0.4, 10), painted(0x9b8f86, 'stone'), x, 0.2, z);
    add(scene, cone(0.3, 0.22, 10), iron, x + 0.62, 2.83, z);
    lantern(x + 0.62, 2.52, z);
    glow(scene, 0xffb84a, 2.4, x + 0.62, 2.52, z, 0.5);
  }
  // ---- townsfolk ----
  const npcs = NPCS.filter(n => !n.area).map(n => {
    const g = makeHero(n.kind);
    g.position.set(n.x, 0, n.z);
    g.rotation.y = 0;            // facing the camera
    g.traverse(o => { o.userData.npcId = n.id; });
    moving.push(time => animateHero(g, time, false, false));      // they breathe and shift their weight
    return g;
  });

  // ---- the outer district ----
  for (const [x, z, r] of [[-42, -46, 9], [42, -46, 10], [-30, 52, 8], [30, 52, 8], [62, 2, 5], [13, -46, 6], [-14, -46, 6], [-55, 45, 8], [58, 48, 9], [20, -70, 8], [-22, -72, 9]]) {
    for (let i = 0; i < r * 5; i++) {
      const a = i * 2.4, d = (i * 37 % 100) / 100 * (r - 0.8), fx = x + Math.cos(a) * d, fz = z + Math.sin(a) * d;
      if (open(fx, fz)) add(scene, ball(0.14, 8, 6), [0xffe066, 0xff8fb8, 0xffffff, 0xc59aff][i % 4], fx, 0.2, fz);
    }
  }
  trees([[-46, -50], [-38, -56], [-31, -58], [-35, 58], [-25, 60], [36, 57], [25, 58], [-12, -50], [14, -50], [63, 6], [-43, -62],
    [-55, 47], [58, 50], [20, -72], [-22, -74], [44, 34], [-44, 27], [78, 2], [-76, 4], [40, 68], [-48, 66], [34, -76], [-34, -78]]
    .map(([x, z], i) => ({ x, z, blossom: i % 2 === 0 })));
  // the farm
  const fence = (x1, z1, x2, z2) => {
    const len = Math.hypot(x2 - x1, z2 - z1), n = Math.round(len / 1.6);
    for (let i = 0; i <= n; i++) add(scene, box(0.22, 0.9, 0.22), 0x9a6a40, x1 + (x2 - x1) * i / n, 0.45, z1 + (z2 - z1) * i / n, 0.1);
    add(scene, box(0.1, 0.12, len), 0xb4824f, (x1 + x2) / 2, 0.65, (z1 + z2) / 2).rotation.y = Math.atan2(x2 - x1, z2 - z1);
  };
  fence(36, -52, 48, -52); fence(36, -40, 48, -40); fence(36, -52, 36, -40); fence(48, -52, 48, -40); bare(42, -46, 7.5);
  for (let x = 38; x <= 46; x += 2) for (let z = -50; z <= -46; z += 2) add(scene, cone(0.3, 0.8, 7), 0x6fae46, x, 0.4, z, 0.1);
  for (let i = 0; i < 4; i++) {       // chickens
    const hen = new THREE.Group();
    scene.add(hen);
    add(hen, ball(0.34), 0xfaf6ea, 0, 0.4, 0, 0.1).scale.set(0.9, 0.9, 1.1);
    add(hen, ball(0.2), 0xfaf6ea, 0, 0.75, 0.25, 0.15);
    add(hen, ball(0.09), 0xe0483c, 0, 0.96, 0.25, 0.2);
    add(hen, cone(0.07, 0.2, 6), 0xf0a040, 0, 0.73, 0.48, 0.2).rotation.x = Math.PI / 2;
    moving.push(time => {
      const t = time * 0.5 + i * 1.7;
      hen.position.set(39 + i * 2 + Math.sin(t) * 1.4, Math.max(0, Math.sin(time * 9 + i)) * 0.07, -43 + Math.cos(t * 0.7 + i) * 1.6);
      hen.rotation.y = Math.atan2(Math.cos(t) * 1.4, -Math.sin(t * 0.7 + i) * 1.1);
    });
  }

  // the market, a well and benches
  stall(-15, 51, 0x6ab04c); stall(-4, 48, 0xf0a040); stall(-13, 44, 0x9a6fc4); stall(-6, 56, 0xe05a6a); stall(7, 69, 0x4a9ad8); stall(61, 24, 0xf0a040);
  add(scene, cyl(1.4, 1.5, 1.1, 14), 0xb9b2a8, 16, 0.55, 45, 0.05);
  add(scene, cyl(1.15, 1.15, 0.1, 14), flat(0x3a8ac0), 16, 1.12, 45);
  for (const dx of [-1.2, 1.2]) add(scene, box(0.18, 2.4, 0.18), 0x7a5238, 16 + dx, 1.9, 45, 0.1);
  add(scene, cone(1.9, 1, 4), 0xc0503c, 16, 3.5, 45, 0.08).rotation.y = Math.PI / 4;
  bare(16, 45, 2.2);
  for (const [x, z, turn] of [[-6, 14, 0.4], [14, -7, -0.9], [-40, -41, 0.7], [32, 47, -0.5], [-56, -14, 1.4], [8, 78, 2.6], [-3, 44, -1.2], [70, 22, 3.4]]) {
    const bench = group(x, z, turn), wood = painted(0xb4824f, 'wood');
    for (const dz of [-0.24, 0, 0.24]) add(bench, box(2.2, 0.09, 0.2), wood, 0, 0.56, dz);
    for (const [y, dz] of [[0.86, -0.36], [1.12, -0.42]]) add(bench, box(2.2, 0.2, 0.08), wood, 0, y, dz).rotation.x = -0.18;
    for (const dx of [-1.05, 1.05]) {
      add(bench, new THREE.TorusGeometry(0.28, 0.06, 8, 16, Math.PI), iron, dx, 0.55, 0).rotation.y = Math.PI / 2;
      for (const dz of [-0.28, 0.28]) add(bench, cyl(0.05, 0.08, 0.56, 8), iron, dx, 0.28, dz);
      add(bench, cyl(0.05, 0.05, 0.75, 8), iron, dx, 0.93, -0.36).rotation.x = -0.18;
    }
  }  // the clutter of a lived-in place: crates and barrels, carts, hay, wood piles and washing
  for (const b of BUILDINGS.filter(b => b.type === 'house')) {
    const turn = (b.facing || 0) + (rand(0, 1) < 0.5 ? 1 : -1) * rand(1.5, 2.1), at = b.r + 0.8;
    const x = b.x + Math.sin(turn) * at, z = b.z + Math.cos(turn) * at;
    if (!open(x, z)) continue;
    const kind = Math.floor(rand(0, 4));
    if (kind === 0) for (let i = 0; i < 3; i++) add(scene, cyl(0.38, 0.38, 0.85, 10), 0x8a5c38, x + i * 0.7 - 0.7, 0.42, z + rand(-0.3, 0.3), 0.08);
    else if (kind === 1) for (const [dx, dy, s] of [[0, 0.4, 0.8], [0.85, 0.3, 0.6], [0.1, 1.05, 0.5]]) add(scene, box(s, s, s), 0xa4784c, x + dx, dy, z, 0.08).rotation.y = rand(0, 1.5);
    else if (kind === 2) for (let i = 0; i < 9; i++) add(scene, cyl(0.17, 0.17, 1.4, 7), 0x8a5a38, x + (i % 5) * 0.36 + (i > 4 ? 0.18 : 0) - 0.8, 0.18 + (i > 4 ? 0.3 : 0), z, 0.1).rotation.x = Math.PI / 2;
    else {
      for (const dx of [-1.4, 1.4]) add(scene, cyl(0.07, 0.09, 2, 6), 0x6a4a30, x + dx, 1, z, 0.1);
      add(scene, box(2.8, 0.03, 0.03), 0x3a2c28, x, 1.9, z);
      for (let i = 0; i < 4; i++) {
        const cloth = add(scene, box(0.45, rand(0.5, 0.8), 0.04), [0xf4efe2, 0xe05a6a, 0x4a9ad8, 0xffd35a][i], x - 0.9 + i * 0.6, 1.55, z, 0.05);
        moving.push(time => { cloth.rotation.x = Math.sin(time * 1.7 + i + x) * 0.18; });
      }
    }
  }
  for (const [x, z, turn] of [[-20, 53, 0.6], [9, 44, -0.8], [55, 10, 2.1], [-52, 31, -2.4], [12, -36, 1.9]]) {
    const cart = group(x, z, turn);
    add(cart, box(1.5, 0.5, 2.3), 0x9a6a40, 0, 0.8, 0, 0.06);
    for (const side of [-0.85, 0.85]) add(cart, cyl(0.55, 0.55, 0.14, 14), 0x5a4038, side, 0.55, 0.3, 0.08).rotation.z = Math.PI / 2;
    add(cart, box(0.1, 0.1, 1.4), 0x7a5238, 0.4, 0.65, 1.8, 0.1);
    for (let i = 0; i < 6; i++) add(cart, ball(0.24, 8, 6), [0xf0a040, 0xe0483c, 0x8cc952][i % 3], (i % 2) * 0.6 - 0.3, 1.2, (i % 3) * 0.6 - 0.6, 0.1);
    bare(x, z, 1.8);
  }
  // lantern garlands over the main road: a sagging vine with paper lamps
  for (const z of [-14, -31, -47, 36]) {
    for (const x of [-5, 5]) {
      add(scene, cyl(0.11, 0.17, 4.5, 8), painted(0x8a5c3c, 'wood'), x, 2.25, z);
      add(scene, cyl(0.28, 0.34, 0.35, 10), painted(0x9b8f86, 'stone'), x, 0.17, z);
      add(scene, ball(0.17, 10, 8), 0xe8c060, x, 4.62, z);
      for (let i = 0; i < 14; i++) {      // ivy climbing the post, flowers at its foot
        const a = i * 1.35 + z;
        add(scene, ball(0.12 - i * 0.004, 7, 5), i % 3 ? 0x4f8a42 : 0x6aa84c, x + Math.cos(a) * 0.17, 0.35 + i * 0.25, z + Math.sin(a) * 0.17);
        if (i < 6) add(scene, ball(0.09, 7, 5), [0xff8fb8, 0xffe066, 0xffffff][i % 3], x + Math.cos(i * 1.05) * 0.42, 0.18, z + Math.sin(i * 1.05) * 0.42);
      }
    }
    const vine = new THREE.CatmullRomCurve3([[-5, 4.4], [-2.5, 3.85], [0, 3.65], [2.5, 3.85], [5, 4.4]].map(([x, y]) => new THREE.Vector3(x, y, z)));
    add(scene, new THREE.TubeGeometry(vine, 40, 0.03, 6), 0x4a6a34);
    for (let i = 1; i < 30; i++) {
      const p = vine.getPoint(i / 30);
      const leaf = add(scene, ball(0.1, 6, 4), i % 2 ? 0x4f8a42 : 0x78b050, p.x, p.y - 0.04, p.z + Math.sin(i * 2.7) * 0.07);
      leaf.scale.set(1, 0.45, 0.65);
      leaf.rotation.z = Math.sin(i * 1.9);
    }
    for (let i = 1; i < 6; i++) {
      const p = vine.getPoint(i / 6), color = [0xff9a6a, 0xffd27a, 0xff7f9a, 0xffd27a, 0x9fe0c0][i - 1];
      add(scene, cyl(0.012, 0.012, 0.22, 4), iron, p.x, p.y - 0.11, p.z);
      const lamp = lantern(p.x, p.y - 0.48, p.z, color);
      glow(scene, color, 1.3, p.x, p.y - 0.48, p.z, 0.4);
      moving.push(time => { lamp.rotation.z = Math.sin(time * 1.6 + i + z) * 0.12; });
    }
  }  const puffMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.3, depthWrite: false });
  for (const b of BUILDINGS.filter((b, i) => b.type === 'house' && i % 2 === 0).concat(BUILDINGS.filter(b => b.type === 'forge'))) {
    for (let i = 0; i < 3; i++) {
      const puff = new THREE.Mesh(ball(0.5, 8, 6), puffMaterial);
      scene.add(puff);
      moving.push(time => {
        const k = (time * 0.25 + i / 3) % 1;
        const s = b.size || 1, c = Math.cos(b.facing || 0), n = Math.sin(b.facing || 0);
        puff.position.set(b.x + (1.6 * c - 0.8 * n) * s + k * 1.4, 5.5 * s + k * 3.5, b.z + (-0.8 * c - 1.6 * n) * s);
        puff.scale.setScalar(0.5 + k);
      });
    }
  }

  // birds overhead and butterflies over the lawns
  for (let i = 0; i < 5; i++) {
    const bird = new THREE.Group();
    scene.add(bird);
    add(bird, ball(0.22, 8, 6), 0x4a3b58, 0, 0, 0).scale.z = 1.8;
    const wings = [-1, 1].map(s => add(bird, box(0.8, 0.05, 0.3), 0x4a3b58, s * 0.45, 0, 0));
    moving.push(time => {
      const a = time * 0.18 + i * 1.3, r = 24 + i * 12;
      bird.position.set(Math.cos(a) * r, 11 + Math.sin(time + i) * 1.5, Math.sin(a) * r);
      bird.rotation.y = -a;
      wings.forEach((w, n) => { w.rotation.z = (n ? -1 : 1) * Math.sin(time * 8 + i) * 0.5; });
    });
  }
  for (const [i, [x, z]] of [[-42, -46], [42, -46], [-30, 52], [30, 52], [13, -46], [-14, -46], [62, 2], [-6, 6], [9, -8], [-55, 45], [58, 48], [20, -70], [-22, -72]].entries()) {
    const fly = add(scene, box(0.4, 0.04, 0.24), flat([0xffe066, 0xff8fb8, 0x9fd4ff][i % 3]), x, 1, z);
    moving.push(time => {
      fly.position.set(x + Math.sin(time * 0.8 + i) * 4, 1.2 + Math.sin(time * 3 + i) * 0.4, z + Math.cos(time * 1.1 + i) * 3);
      fly.scale.x = 0.3 + Math.abs(Math.sin(time * 14 + i));
    });
  }

  // ---- townsfolk out and about ----
  // Only those near enough to be seen are drawn and moved.
  const seen = (person, focus) => person.visible = !focus || Math.hypot(person.position.x - focus.x, person.position.z - focus.z) < 60;
  const ringPath = (radius, points = 16) => Array.from({ length: points }, (_, i) =>
    [Math.cos(i / points * Math.PI * 2) * radius, Math.sin(i / points * Math.PI * 2) * radius]);
  const walk = (path, speed, offset, classId, worn, scale = 1) => {
    const person = makeHero(classId, worn, randomLook());
    person.scale.multiplyScalar(scale);
    const legs = path.map((from, i) => {
      const to = path[(i + 1) % path.length];
      return { from, to, length: Math.hypot(to[0] - from[0], to[1] - from[1]) };
    });
    const total = legs.reduce((sum, l) => sum + l.length, 0);
    moving.push((time, focus) => {
      let d = (time * speed + offset * total) % total;
      const leg = legs.find(l => (d -= l.length) < 0) || legs[0];
      const k = 1 + d / leg.length;
      person.position.set(leg.from[0] + (leg.to[0] - leg.from[0]) * k, 0, leg.from[1] + (leg.to[1] - leg.from[1]) * k);
      const face = Math.atan2(leg.to[0] - leg.from[0], leg.to[1] - leg.from[1]), now = person.rotation.y;
      person.rotation.y = now + Math.atan2(Math.sin(face - now), Math.cos(face - now)) * 0.12;      // rounds its corners
      if (seen(person, focus)) animateHero(person, time, true, false);
    });
  };
  const clothes = body => ({ chest: body, pants: body, boots: 'leather' });
  // up one side of a street and back down the other
  const along = (name, gap = 1.3) => {
    const curve = new THREE.CatmullRomCurve3(STREETS[name].map(([x, z]) => new THREE.Vector3(x, 0, z)));
    const points = curve.getSpacedPoints(Math.ceil(curve.getLength() / 5)).filter(p => Math.hypot(p.x, p.z) > 9.5);   // nobody wades through the spring
    const side = s => points.map((p, i) => { const t = curve.getTangentAt(i / Math.max(1, points.length - 1)); return [p.x - t.z * gap * s, p.z + t.x * gap * s]; });
    return [...side(1), ...side(-1).reverse()];
  };
  walk(ringPath(9.6), 1.8, 0.1, 'wizard', clothes('cloth'));
  walk(ringPath(9.6).reverse(), 1.5, 0.6, 'priest', clothes('cloth'));
  walk(loop, 2.2, 0, 'paladin', clothes('cloth'));
  walk(loop, 2, 0.3, 'enchanter', clothes('cloth'));
  walk([...loop].reverse(), 2.1, 0.55, 'warrior', clothes('cloth'));
  walk([...loop].reverse(), 1.7, 0.8, 'rogue', clothes('leather'));
  walk(along('north'), 2, 0, 'warlock', clothes('cloth'));
  walk(along('north'), 1.6, 0.5, 'rogue', clothes('leather'));
  walk(along('south'), 1.5, 0.2, 'priest', clothes('cloth'));
  walk(along('south'), 1.9, 0.7, 'paladin', { ...clothes('plate'), helmet: 'plate', shoulders: 'plate' });
  walk(along('east'), 1.4, 0.1, 'hunter', clothes('leather'));
  walk(along('west'), 1.5, 0.4, 'enchanter', clothes('cloth'));
  walk(along('hamletWest'), 1.3, 0.3, 'wizard', clothes('cloth'));
  walk(along('hamletEast'), 1.6, 0.8, 'warrior', clothes('leather'));
  walk(along('northEast'), 1.5, 0.6, 'priest', clothes('cloth'));
  // children chasing each other round the square and the market
  const chase = (cx, cz, r) => ringPath(r, 10).map(([x, z], i) => [cx + x * (1 + 0.3 * Math.sin(i * 2)), cz + z]);
  for (let i = 0; i < 2; i++) walk(chase(-9, 50, 5), 3.4, i * 0.12, ['wizard', 'rogue'][i], clothes('cloth'), 0.62);
  for (let i = 0; i < 2; i++) walk(chase(2, 73, 4), 3.1, i * 0.15, ['priest', 'hunter'][i], clothes('cloth'), 0.62);
  // neighbours stopped for a chat
  for (const [i, [x, z]] of [[-12, 47], [62, 17], [-63, 28], [5, 74], [9, -30]].entries()) {
    for (const [n, dx] of [-0.75, 0.75].entries()) {
      const person = makeHero(['warrior', 'priest', 'wizard', 'hunter', 'rogue'][(i + n * 2) % 5], clothes(n ? 'cloth' : 'leather'), randomLook());
      person.position.set(x + dx, 0, z);
      person.rotation.y = n ? -Math.PI / 2 : Math.PI / 2;
      moving.push((time, focus) => { if (seen(person, focus)) animateHero(person, time + n * 1.7, false, false); });
    }
  }

  // ---- the green: the same undergrowth as out in the wilds ----
  const within = (x, z, edge) => outside(tiles[0], x, z) < edge;
  const drifts = (count, per, spread, make, edge = -2) => {
    const out = [];
    for (let i = 0; i < count; i++) {
      const x = rand(-size, size), z = rand(-size, size);
      for (let n = 0; n < per; n++) {
        const ax = x + rand(-spread, spread), az = z + rand(-spread, spread);
        if (within(ax, az, edge) && open(ax, az)) out.push(make(ax, az));
      }
    }
    return out;
  };
  // and more of it against the walls of the houses
  const beds = BUILDINGS.filter(b => b.type === 'house').flatMap(b => Array.from({ length: 9 }, () => {
    const a = rand(0, 6.3), d = b.r + rand(0.5, 1.6);
    return { x: b.x + Math.sin(a) * d, z: b.z + Math.cos(a) * d };
  })).filter(p => open(p.x, p.z));
  const leafy = { wide: 2, shadow: false, thin: true };
  plant('Fern_1', drifts(90, 4, 2.2, (x, z) => ({ x, z, s: rand(0.5, 1.1), r: rand(0, 6) })), leafy);
  plant('Plant_1_Big', drifts(60, 3, 1.8, (x, z) => ({ x, z, s: rand(0.6, 1.1), r: rand(0, 6) })), { tall: 0.7, shadow: false, thin: true });
  for (const [i, name] of ['Flower_3_Single', 'Flower_4_Single'].entries()) {
    plant(name, [...drifts(70, 5, 1.6, (x, z) => ({ x, z, s: rand(0.7, 1.2), r: rand(0, 6) })), ...beds.filter((_, n) => n % 3 === i).map(p => ({ ...p, s: 0.8 }))], { tall: 0.75, shadow: false, thin: true });
  }
  const shrubs = [...drifts(150, 2, 2, (x, z) => ({ x, z, s: rand(0.6, 1.1) })), ...beds.filter((_, n) => n % 3 === 2).map(p => ({ ...p, s: 0.6 }))];
  plant('Bush_Common', shrubs.filter((_, i) => i % 4), { wide: 1.8, thin: true, tint: { crown: 0x4f8c3a } });
  plant('Bush_Common_Flowers', shrubs.filter((_, i) => !(i % 4)), { wide: 1.8, thin: true, tint: { crown: 0x4f8c3a } });
  mixed(rocks, drifts(45, 2, 1.5, (x, z) => ({ x, y: -0.1, z, s: rand(0.3, 0.9), r: rand(0, 6) })), { wide: 1.4 });
  // the great old trees stand round the rim
  const great = [];
  for (let i = 0; i < 900 && great.length < 85; i++) {
    const x = rand(-size, size), z = rand(-size, size);
    if (within(x, z, -2) && !within(x, z, -17) && open(x, z) && !(Math.abs(x) < 9 && z < 0) && !great.some(t => Math.hypot(t.x - x, t.z - z) < 7)) {
      great.push({ x, z, sx: rand(0.8, 1.4), sy: rand(1, 1.4), r: rand(0, 6) });
    }
  }
  for (const [i, name] of ['TwistedTree_1', 'TwistedTree_2'].entries()) {
    plant(name, great.filter((_, n) => n % 2 === i), { tall: 10.5, tint: { crown: [0x347442, 0x4e9246][i] }, near: true });
  }
  softPatches(great.map(t => ({ x: t.x, z: t.z, s: 4 * t.sx })), 0x0c1a18, 0.4, 0.03);
  const patches = n => Array.from({ length: n }, () => ({ x: rand(-size, size), z: rand(-size, size), s: rand(3, 10), stretch: rand(0.5, 1.2), r: rand(0, 6) }))
    .filter(p => within(p.x, p.z, -4));
  softPatches(patches(190), 0x1f4d3a, 0.3, 0.012);
  softPatches(patches(190), 0xe8f08a, 0.2, 0.018);
  // ---- the town's teleport crystal ----
  for (const k of CRYSTALS.filter(k => k.area === 'town')) buildCrystal(kit, k, moving);

  return { crystal, npcs, mask, update: (time, focus) => moving.forEach(move => move(time, focus)) };
}

// The stone of a teleport crystal, painted on the graphics card: cut faces that each catch the light their own way,
// slow veins of light moving inside, and a bright rim.
const crystalPaint = (THREE, time) => new THREE.ShaderMaterial({
  uniforms: { time, deep: { value: new THREE.Color(0x3a1d8f) }, body: { value: new THREE.Color(0x8a54e8) }, lit: { value: new THREE.Color(0x8fe9ff) } },
  vertexShader: `varying vec3 vAt; varying vec3 vNormal; varying vec3 vEye;
    void main() { vAt = position; vec4 seen = modelViewMatrix * vec4(position, 1.0); vEye = -seen.xyz;
      vNormal = normalMatrix * normal; gl_Position = projectionMatrix * seen; }`,
  fragmentShader: `uniform float time; uniform vec3 deep; uniform vec3 body; uniform vec3 lit;
    varying vec3 vAt; varying vec3 vNormal; varying vec3 vEye;
    float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
    float noise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
        mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z); }
    void main() {
      vec3 n = normalize(vNormal), eye = normalize(vEye);
      float face = clamp(dot(n, normalize(vec3(-0.4, 0.75, 0.55))), 0.0, 1.0);
      float rim = pow(1.0 - clamp(abs(dot(n, eye)), 0.0, 1.0), 2.5);
      vec3 inside = vAt * 2.3 - eye * 0.5;
      float cloud = noise(inside + vec3(0.0, -time * 0.35, 0.0));
      float vein = pow(1.0 - abs(noise(inside * 1.7 + cloud * 1.6 + vec3(time * 0.12, -time * 0.5, 0.0)) * 2.0 - 1.0), 7.0);
      vec3 color = mix(deep, body, smoothstep(0.05, 0.95, face * 0.75 + cloud * 0.4));
      color = mix(color, lit, clamp(vein * 0.75 + smoothstep(0.55, 1.0, face) * 0.45, 0.0, 1.0));
      color += lit * rim * 0.75 + vec3(pow(face, 14.0)) * 0.55;
      gl_FragColor = vec4(color, 1.0);
      #include <colorspace_fragment>
    }`,
});
// A six-sided stone with two points, every face flat.
function cutStone(THREE, width, above, below) {
  const points = [[0, -below], [width * 0.72, -below * 0.45], [width, 0], [width * 0.82, above * 0.45], [0, above]];
  const geo = new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), 6).toNonIndexed();
  geo.computeVertexNormals();
  return geo;
}

// Every area has one. `moving` collects the functions that animate it.
function buildCrystal({ THREE, scene, add, cyl, flat, glow }, k, moving) {
  const clock = { value: 0 }, paint = crystalPaint(THREE, clock);
  // a stone dais in two steps, with runes that glow round it
  add(scene, cyl(1.55, 1.75, 0.28, 10), 0xa9a294, k.x, 0.14, k.z);
  add(scene, cyl(1.15, 1.35, 0.3, 10), 0xc9c0ac, k.x, 0.42, k.z);
  const runes = new THREE.Group();
  runes.position.set(k.x, 0.3, k.z);
  scene.add(runes);
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * Math.PI * 2;
    const mark = add(runes, new THREE.BoxGeometry(0.07, 0.03, 0.24), flat(i % 2 ? 0x9ff0ff : 0xd9a8ff), Math.sin(a) * 1.38, 0.01, Math.cos(a) * 1.38);
    mark.rotation.y = a + (i % 3 - 1) * 0.5;
  }
  // little stones growing from the dais
  for (const [angle, out, size, lean] of [[0.4, 0.9, 1, 0.34], [2.3, 0.95, 0.75, 0.42], [3.6, 0.85, 1.15, 0.28], [5.2, 0.92, 0.65, 0.5]]) {
    const small = add(scene, cutStone(THREE, 0.17 * size, 0.7 * size, 0.2), paint, k.x + Math.sin(angle) * out, 0.62, k.z + Math.cos(angle) * out);
    small.rotation.set(Math.cos(angle) * lean, angle, -Math.sin(angle) * lean);
  }
  const gem = add(scene, cutStone(THREE, 0.62, 1.35, 1.05), paint, k.x, 2.4, k.z);
  glow(gem, 0x9a6cff, 3.4, 0, 0.1, 0, 0.32);
  const shards = [0, 1, 2].map(() => add(scene, cutStone(THREE, 0.11, 0.3, 0.24), paint, k.x, 2.2, k.z));
  const ring = add(scene, new THREE.TorusGeometry(1.15, 0.025, 6, 48), flat(0xcdb4ff), k.x, 0.8, k.z);
  ring.rotation.x = Math.PI / 2;
  moving.push(time => {
    clock.value = time;
    gem.rotation.y = time * 0.5;
    gem.position.y = 2.4 + Math.sin(time * 1.6) * 0.16;
    shards.forEach((s, i) => {
      const a = time * 0.9 + i * Math.PI * 2 / 3;
      s.position.set(k.x + Math.sin(a) * 1.05, 2.15 + Math.sin(time * 2 + i * 2) * 0.22, k.z + Math.cos(a) * 1.05);
      s.rotation.set(0.25, a * 2, 0.2);
    });
    ring.position.y = 0.75 + (Math.sin(time * 1.2) + 1) * 0.3;
    runes.rotation.y = -time * 0.15;
  });
}

// Water that really falls: drops arcing off the stones, splashes where they land, mist and spreading rings.
// Every drop's whole flight is worked out on the graphics card from where it started.
function springWater(THREE, scene, rand, { x, z, top, surface }) {
  const GRAVITY = 7;
  const start = [], speed = [], timing = [], look = [];
  const drop = (p, v, life, size, alpha, weight = 1) => {
    start.push(...p); speed.push(...v); timing.push(rand(0, 1), life, weight); look.push(size, alpha);
  };
  const rings = [];
  // [direction, height it leaves at, how hard, how many]
  for (const [angle, height, push, count] of [[0.7, top, 1.9, 340], [2.1, top * 0.72, 1.3, 220], [-0.5, top * 0.55, 1.5, 200], [3.9, top * 0.85, 1.1, 160]]) {
    const fromX = x + Math.cos(angle) * 0.7, fromZ = z + Math.sin(angle) * 0.7, up = 0.9;
    const life = (up + Math.sqrt(up * up + 2 * GRAVITY * (height - surface))) / GRAVITY;
    const landX = fromX + Math.cos(angle) * push * life, landZ = fromZ + Math.sin(angle) * push * life;
    for (let i = 0; i < count; i++) {
      drop([fromX + rand(-0.12, 0.12), height + rand(-0.08, 0.08), fromZ + rand(-0.12, 0.12)],
        [Math.cos(angle) * push + rand(-0.14, 0.14), up + rand(-0.18, 0.18), Math.sin(angle) * push + rand(-0.14, 0.14)], life, rand(0.08, 0.17), 0.85);
    }
    for (let i = 0; i < count / 3; i++) {                       // the splash
      const a = rand(0, 6.3), out = rand(0.4, 1.5), jump = rand(0.8, 2.1);
      drop([landX, surface, landZ], [Math.cos(a) * out, jump, Math.sin(a) * out], 2 * jump / GRAVITY, rand(0.04, 0.1), 0.9);
    }
    for (let i = 0; i < 14; i++) {                              // and the mist over it
      drop([landX + rand(-0.4, 0.4), surface + 0.1, landZ + rand(-0.4, 0.4)], [rand(-0.15, 0.15), rand(0.15, 0.4), rand(-0.15, 0.15)], rand(1.4, 2.4), rand(0.6, 1.1), 0.12, 0);
    }
    rings.push([landX, landZ]);
  }
  for (let i = 0; i < 180; i++) {                               // a spout thrown up from the top stone
    const a = rand(0, 6.3), out = rand(0, 0.45), jump = rand(2.6, 3.3);
    drop([x, top + 0.2, z], [Math.cos(a) * out, jump, Math.sin(a) * out], 2 * jump / GRAVITY, rand(0.06, 0.13), 0.75);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(start, 3));
  geo.setAttribute('speed', new THREE.Float32BufferAttribute(speed, 3));
  geo.setAttribute('timing', new THREE.Float32BufferAttribute(timing, 3));
  geo.setAttribute('look', new THREE.Float32BufferAttribute(look, 2));
  const uniforms = { time: { value: 0 }, scale: { value: 800 } };
  const drops = new THREE.Points(geo, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `uniform float time; uniform float scale; attribute vec3 speed; attribute vec3 timing; attribute vec2 look; varying float vAlpha;
      void main() {
        float age = fract(timing.x + time / timing.y), t = age * timing.y;
        vec3 p = position + speed * t;
        p.y -= 0.5 * ${GRAVITY.toFixed(1)} * timing.z * t * t;
        vAlpha = look.y * smoothstep(0.0, 0.08, age) * (1.0 - smoothstep(0.75, 1.0, age));
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = look.x * (1.0 + (1.0 - timing.z) * age) * scale / -mv.z;
      }`,
    fragmentShader: `varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        if (d > 1.0) discard;
        vec3 color = mix(vec3(0.95, 1.0, 1.0), vec3(0.45, 0.78, 0.95), d);
        gl_FragColor = vec4(color, vAlpha * (1.0 - d * d));
        #include <colorspace_fragment>
      }`,
  }));
  drops.frustumCulled = false;
  drops.raycast = () => {};
  const buffer = new THREE.Vector2();
  drops.onBeforeRender = (renderer, _, camera) => {
    renderer.getDrawingBufferSize(buffer);
    uniforms.scale.value = buffer.y * camera.projectionMatrix.elements[5] * 0.5;
  };
  scene.add(drops);
  const circles = rings.flatMap(([rx, rz], n) => [0, 1, 2].map(i => {
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 28), new THREE.MeshBasicMaterial({ color: 0xe8fbff, transparent: true, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(rx, surface - 0.02, rz);
    scene.add(ring);
    return { ring, offset: i / 3 + n * 0.17 };
  }));
  return time => {
    uniforms.time.value = time;
    for (const { ring, offset } of circles) {
      const k = (time * 0.8 + offset) % 1;
      ring.scale.setScalar(0.15 + k * 1.1);
      ring.material.opacity = 0.55 * (1 - k);
    }
  };
}