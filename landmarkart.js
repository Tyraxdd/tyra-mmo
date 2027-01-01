// What the places in landmarks.js look like. Each builder works round its own middle (0, 0);
// +z faces south, the way you arrive.
'use strict';

function buildLandmark({ THREE, scene, add, cyl, cone, box, flat, glow, plant, mixed, water, rand, prop }, mark) {
  const g = new THREE.Group();
  g.position.set(mark.x, 0, mark.z);
  scene.add(g);

  // a model from the prop packs, stood on the ground at (x, z) and sized by how tall or wide it should be
  const put = (name, x, z, { tall, wide, y = 0, ry = 0, rx = 0, rz = 0 } = {}) => {
    const { model, height, width, floor } = prop(name), k = tall ? tall / height : wide / width, holder = new THREE.Group();
    model.position.y = -floor;
    holder.add(model);
    holder.scale.setScalar(k);
    holder.position.set(x, y, z);
    holder.rotation.set(rx, ry, rz);
    g.add(holder);
    return holder;
  };

  // ---- shapes ----
  const B = (w, h, d, color, x, y, z, ry = 0, rz = 0, rx = 0) => { const m = add(g, box(w, h, d), color, x, y, z); m.rotation.set(rx, ry, rz); return m; };
  const C = (top, bottom, h, color, x, y, z, n = 10, rz = 0, rx = 0) => { const m = add(g, cyl(top, bottom, h, n), color, x, y, z); m.rotation.set(rx, 0, rz); return m; };
  const K = (r, h, color, x, y, z, n = 8, rz = 0, rx = 0) => { const m = add(g, cone(r, h, n), color, x, y, z); m.rotation.set(rx, 0, rz); return m; };
  const S = (r, color, x, y, z, sx = 1, sy = 1, sz = 1) => { const m = add(g, new THREE.SphereGeometry(r, 16, 12), color, x, y, z); m.scale.set(sx, sy, sz); return m; };
  const rock = (r, color, x, y, z, sy = 1) => { const m = add(g, new THREE.DodecahedronGeometry(r), color, x, y, z); m.scale.y = sy; m.rotation.set(rand(-0.3, 0.3), rand(0, 6), rand(-0.3, 0.3)); return m; };
  const shard = (r, color, x, y, z, sy, tilt = 0.2) => { const m = add(g, new THREE.OctahedronGeometry(r), color, x, y, z); m.scale.y = sy; m.rotation.set(rand(-tilt, tilt), rand(0, 3), rand(-tilt, tilt)); return m; };
  const disc = (r, material, x, z, y = 0.06, sx = 1, sz = 1) => {
    const m = add(g, new THREE.CircleGeometry(r, 36), material, x, y, z);
    m.rotation.x = -Math.PI / 2; m.scale.set(sx, sz, 1); m.castShadow = false;
    return m;
  };
  // a pole or limb from one point to another
  const limb = (a, b, r1, r2, color, n = 8) => {
    const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b), way = to.clone().sub(from);
    const m = add(g, cyl(r2, r1, way.length(), n), color);
    m.position.copy(from).addScaledVector(way, 0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize());
    return m;
  };
  const chain = (points, r1, r2, color) => points.slice(1).forEach((p, i) => {
    const t = i / (points.length - 1), u = (i + 1) / (points.length - 1);
    limb(points[i], p, r1 + (r2 - r1) * t, r1 + (r2 - r1) * u, color);
    S(r1 + (r2 - r1) * u, color, ...p);
  });
  const around = (n, radius, make, from = 0) => { for (let i = 0; i < n; i++) { const a = from + i / n * Math.PI * 2; make(Math.cos(a) * radius, Math.sin(a) * radius, a, i); } };
  // models from the nature pack are placed in world terms
  const grow = (name, places, options) => plant(name, places.map(([x, z, s = 1]) => ({ x: mark.x + x, z: mark.z + z, s, r: rand(0, 6) })), options);
  const stones = (places, tint) => mixed(['Rock_Medium_1', 'Rock_Medium_2', 'Rock_Medium_3'],
    places.map(([x, z, s = 1]) => ({ x: mark.x + x, z: mark.z + z, sx: s, sy: s, r: rand(0, 6) })), { wide: 2.4, tint: { solid: tint ?? 0xffffff } });
  const tent = (x, z, h, cloth = 0xb86a3a) => {
    K(h * 0.75, h, cloth, x, h / 2, z, 6); K(h * 0.26, h * 0.55, 0x2a1a14, x, h * 0.27, z + h * 0.56, 4); C(0.06, 0.06, h * 0.4, DARKWOOD, x, h * 1.12, z, 5);
  };
  const fire = (x, z, s = 1) => {
    around(7, 0.8 * s, (a, b) => rock(0.25 * s, 0x6a625c, x + a, 0.15, z + b));
    K(0.45 * s, 1.2 * s, flat(0xff8a2a), x, 0.7 * s, z); K(0.22 * s, 0.8 * s, flat(0xffe27a), x, 0.6 * s, z + 0.15);
    glow(g, 0xff8a2a, 4 * s, x, 1.2 * s, z, 0.7);
  };
  const pole = (x, z, h, color = 0x6a4a30, r = 0.12) => C(r, r * 1.2, h, color, x, h / 2, z, 7);
  const flag = (x, z, h, color, w = 1.6) => { pole(x, z, h); B(w, 0.9, 0.06, color, x + w / 2 + 0.1, h - 0.55, z); };

  const WOOD = 0x8a5a38, DARKWOOD = 0x5c3c28, PALE = 0xe0b878, STONE = 0x9a96a0, DARKSTONE = 0x6e6a78, MOSS = 0x5f9a44,
    SNOW = 0xeef6ff, ICE = 0xa8dcf8, DEEPICE = 0x6fb4e4, BONE = 0xece2cc, ROPE = 0xc8ae78, RED = 0xb8402f, IRON = 0x4a4652;
  const pond = (r, x, z, sx = 1, sz = 1) => {
    disc(r + 0.7, flat(0x8a7a5a), x, z, 0.04, sx, sz);
    disc(r, water, x, z, 0.09, sx, sz);
  };

  const kinds = {
    // ---- Dewdrop Woods ----
    jellyspring() {
      for (const [x, z] of [[-4, -1], [2.6, 3.2], [4, -2]]) put('waterlily_B', x, z, { wide: 1.5, y: 0.12 }); for (const [x, z] of [[-6, -3], [6.4, 2.4]]) put('waterplant_A', x, z, { tall: 2 });
      pond(6, 0, 0, 1.15, 0.9);
      around(14, 7, (x, z, a, i) => rock(0.55 + (i % 3) * 0.25, STONE, x * 1.1, 0.25, z * 0.85, 0.8));
      // one great drop of dew held up on a bent leaf
      chain([[0, 0, -1], [0.3, 2.6, -1.2], [0.2, 4.4, -0.4], [0, 4.6, 0.8]], 0.5, 0.2, 0x4f8c3a);
      S(2.2, 0x66b04a, 0, 4.3, 1.4, 1, 0.14, 1.2);
      S(1.25, new THREE.MeshBasicMaterial({ color: 0xbff6ff, transparent: true, opacity: 0.75 }), 0, 5.4, 1.5, 1, 1.15, 1);
      glow(g, 0x9ff0ff, 5, 0, 5.4, 1.5, 0.7);
      for (const [x, z] of [[-3, 2], [3.4, 1], [1, -3]]) { disc(0.9, flat(0x5fae4a), x, z, 0.12); S(0.22, 0xff9ac0, x + 0.3, 0.3, z); }
      grow('Fern_1', [[-8, 2], [8, -1], [4, 6], [-5, -5]], { wide: 2.6 });
    },
    fallengiant() {
      // an oak too big to have been felled by anyone
      limb([-7, 1.2, 0], [7, 2.4, 0], 2, 1.5, WOOD, 14);
      C(1.5, 1.5, 0.15, PALE, 7.05, 2.4, 0, 14, Math.PI / 2 - 0.085);
      for (const [a, b] of [[[-7, 1.2, 0], [-9.5, 0, 2.6]], [[-7, 1.4, 0], [-10, 0.2, -2.2]], [[-7, 1.6, 0], [-9, 3.6, 0.6]], [[3, 3, 0], [4.5, 6, -1.4]], [[0, 2.6, 0], [-0.6, 5, 1.6]]]) limb(a, b, 0.7, 0.2, DARKWOOD);
      for (let i = 0; i < 14; i++) S(rand(0.5, 1.1), MOSS, rand(-6, 6), 3.2 + rand(-0.1, 0.4), rand(-0.6, 0.6), 1.3, 0.35, 1);
      grow('Mushroom_Common', [[-4, 2.4, 1], [-3, 2.8, 0.7], [2, 2.3, 1.2], [4, -2.4, 0.8], [5, -2.8, 0.6]], { tall: 1.6 });
      grow('Fern_1', [[-8, -3], [8, 3], [0, 3.5]], { wide: 2.4 });
    },
    cart() {
      put('wheelbarrow', 0, 0, { wide: 4.6, ry: 0.5, rz: 0.35 });
      put('crate_open', -3, -1.4, { tall: 1.6, ry: 0.4 }); put('crate_A_big', -3.8, 0.4, { tall: 1.2, ry: 1 });
      put('barrel', 2.6, -2, { tall: 1.9, rz: Math.PI / 2, y: 0.75, ry: 0.7 }); put('barrel', 3.8, -0.6, { tall: 1.8 });
      for (const [x, z, r] of [[1.8, 2.2, 0], [3, 1.4, 1], [2.9, 2.9, 2.4]]) put('sack', x, z, { wide: 1.3, ry: r });
      put('chest_gold', -1.4, 2.6, { tall: 1.2, ry: -0.5 }); put('resource_lumber', -3.4, 2.8, { wide: 2.2, ry: 1.2 });
      for (const [x, z, c] of [[1, 3.4, 0x7ad0c0], [4.4, 0.8, 0xf08ab8], [4, 2.4, 0xffd35a]]) { C(0.24, 0.34, 0.6, c, x, 0.3, z, 10); C(0.14, 0.14, 0.16, PALE, x, 0.66, z, 8); }
    },

    // ---- Whisperleaf Forest ----
    wishtree() {
      put('shrine_candles', 2.8, 3.4, { tall: 2.2, ry: -0.6 }); for (const [x, z] of [[-4.6, 2], [4.8, 1]]) put('lantern_hanging', x, z, { tall: 1.6, y: 5.6 });
      chain([[0, 0, 0], [0.4, 3, 0.2], [-0.2, 6, -0.2], [0.2, 8.5, 0]], 1.9, 1, WOOD);
      const tips = [[-6, 8.4, 2], [6.2, 8, 1], [1, 10.5, -5], [-4, 10, -3], [4, 11, 3], [0, 12, 0]];
      for (const tip of tips) { limb([0, 6.6, 0], tip, 0.55, 0.2, WOOD); S(2.6, 0x7fc86a, tip[0], tip[1] + 0.9, tip[2], 1.2, 0.6, 1.2); }
      for (let i = 0; i < 30; i++) {
        const t = tips[i % 5], x = t[0] * rand(0.4, 1), z = t[2] * rand(0.4, 1), y = rand(4.4, 6.6);
        B(0.05, t[1] - y, 0.05, ROPE, x, (t[1] + y) / 2, z);
        B(0.25, 0.8, 0.04, [0xff8fb8, 0xffe066, 0x9fd8ff, 0xffffff, 0xc8a0ff][i % 5], x, y - 0.35, z, rand(0, 3));
      }
      around(8, 4, (x, z) => { rock(0.4, STONE, x, 0.2, z); glow(g, 0xffd88a, 1.2, x, 0.7, z, 0.6); });
      for (const x of [-1.5, 1.5]) limb([x * 0.5, 1.4, 0], [x * 2.2, 0, 1.6], 0.55, 0.2, WOOD);
    },
    footbridge() {
      put('lantern_standing', -5.8, 2, { tall: 1.7 }); put('lantern_standing', 5.8, -2, { tall: 1.7 }); for (const z of [5.6, -6.4]) put('waterlily_A', 0.4, z, { wide: 1.4, y: 0.12 });
      // a stream with a humped bridge over it
      for (let i = -5; i <= 5; i++) disc(2.4, water, Math.sin(i * 0.9) * 1.2, i * 1.9, 0.07 + (i & 1) * 0.004);
      for (let i = -7; i <= 7; i++) B(0.7, 0.18, 2.6, i % 2 ? WOOD : PALE, i * 0.72, 1.35 - (i * i) * 0.024, 0, 0, -i * 0.065);
      for (const z of [-1.25, 1.25]) {
        for (const i of [-7, -3.5, 0, 3.5, 7]) C(0.1, 0.12, 1.1, DARKWOOD, i * 0.72, 1.9 - (i * i) * 0.024, z, 6);
        chain([-7, -3.5, 0, 3.5, 7].map(i => [i * 0.72, 2.45 - (i * i) * 0.024, z]), 0.08, 0.08, DARKWOOD);
      }
      stones([[-3.4, 5, 0.7], [3.6, -5, 0.8], [-3, -8, 0.5], [3, 8, 0.6]]);
      grow('Plant_7_Big', [[-4, 7], [4, -7], [4, 5], [-4, -5]], { wide: 2 });
    },
    chimes() {
      for (const x of [-4, 4]) put('post_lantern', x, 7.6, { tall: 4, ry: x < 0 ? Math.PI / 2 : -Math.PI / 2 });
      for (let i = 0; i < 3; i++) {
        const z = -6 + i * 6;
        pole(-2.6, z, 4.4, DARKWOOD, 0.2); pole(2.6, z, 4.4, DARKWOOD, 0.2);
        B(6.4, 0.35, 0.45, RED, 0, 4.5, z); B(7.2, 0.2, 0.7, DARKWOOD, 0, 4.85, z);
        for (let k = -2; k <= 2; k++) { const h = 0.7 + ((k + i + 4) % 3) * 0.3; B(0.03, 0.6, 0.03, ROPE, k * 0.9, 4, z); C(0.13, 0.13, h, [0xd8c878, 0xa8d8c8, 0xd8a878][i], k * 0.9, 3.7 - h / 2, z, 8); }
      }
      grow('Flower_4_Single', [[-4, -6], [4, -3], [-4, 2], [4, 6], [-4, 7]], { tall: 1.2 });
    },

    // ---- Mossheart Grove ----
    mossheart() {
      put('shrine_candles', -2.4, 4.6, { tall: 1.8 }); put('candle_triple', 2.4, 4.4, { tall: 1.2 });
      C(3.4, 4.2, 1, DARKSTONE, 0, 0.5, 0, 9);
      const beat = flat(0x9fffb0);
      for (const side of [-1, 1]) { rock(2.1, 0x7a8a6a, side * 1.3, 4.6, 0, 1.15); S(0.9, MOSS, side * 1.8, 6.4, 0.2, 1.3, 0.5, 1.1); }
      const low = add(g, cone(2.9, 3.6, 7), 0x6e7c60, 0, 2.7, 0); low.rotation.x = Math.PI;
      for (const [x, y, r] of [[0, 3.6, 0.35], [-0.6, 4.4, 1.9], [0.6, 4.4, -1.9], [0, 2.4, -0.2]]) B(0.22, 2, 0.15, beat, x * 0.6, y, 1.9, 0, r);
      glow(g, 0x7affa0, 9, 0, 4.4, 1, 0.65);
      around(6, 7, (x, z, a, i) => { const h = 2 + (i % 2); B(1, h, 0.6, DARKSTONE, x, h / 2, z, -a, rand(-0.15, 0.15)); S(0.6, MOSS, x, h, z, 1, 0.5, 1); });
      for (const a of [0.4, 2.2, 4, 5.5]) chain([[Math.cos(a) * 3, 0.9, Math.sin(a) * 3], [Math.cos(a) * 5, 0.5, Math.sin(a + 0.2) * 5], [Math.cos(a + 0.3) * 8, 0, Math.sin(a + 0.3) * 8]], 0.4, 0.15, DARKWOOD);
    },
    stonegiant() {
      put('rubble_half', 4, 5.4, { wide: 3, ry: 0.8 });
      // a head, a shoulder and one hand are all that show
      rock(4.2, STONE, 0, 2.2, 0, 0.9); S(3, MOSS, -0.4, 5.4, -0.4, 1.1, 0.4, 1.1);
      B(5.2, 0.8, 1.2, DARKSTONE, 0, 3.6, 3.2, 0, 0.05);
      for (const x of [-1.5, 1.5]) B(1.5, 0.22, 0.3, 0x3a3844, x, 2.7, 3.85);
      rock(1, STONE, 0, 1.9, 4, 1.4);
      B(2.6, 0.35, 0.4, 0x4a4854, 0, 0.75, 3.7);
      rock(2.2, STONE, -7, 0.4, 3, 0.7);
      for (let i = 0; i < 4; i++) chain([[-7.8 + i * 0.9, 1.4, 4], [-8 + i, 2, 5.6], [-8.2 + i * 1.05, 0.2, 6.8]], 0.5, 0.35, STONE);
      rock(3, STONE, 6.5, 0.6, -1, 0.7); S(2, MOSS, 6.5, 2.6, -1, 1.2, 0.35, 1);
      grow('Fern_1', [[4, 5], [-3, 6], [9, 2], [-10, -1]], { wide: 2.6 });
      grow('Bush_Common', [[0, -0.5, 0.6]], { tall: 7.5 });
    },
    fairyring() {
      around(5, 2, (x, z) => put('candle_triple', x, z, { tall: 0.7 }), 0.6);
      const ring = [];
      around(13, 5.4, (x, z, a, i) => ring.push([x, z, i % 3 ? 1 : 1.7]));
      grow('Mushroom_Common', ring, { tall: 1.8 });
      disc(4.4, flat(0x3f7a58), 0, 0, 0.03);
      for (const r of [1.2, 2.6]) { const m = add(g, new THREE.RingGeometry(r, r + 0.14, 40), flat(0xbfffd0), 0, 0.08, 0); m.rotation.x = -Math.PI / 2; }
      for (let i = 0; i < 12; i++) glow(g, 0xbfff9a, 0.7, rand(-4, 4), rand(0.6, 2.6), rand(-4, 4), 0.9);
      C(0.8, 1, 0.7, WOOD, 0, 0.35, 0, 12); C(0.82, 0.82, 0.06, PALE, 0, 0.72, 0, 12);
    },

    // ---- Elderbough Trail ----
    rootarch() {
      put('lantern_hanging', -2.6, 0.4, { tall: 1.5, y: 5 }); put('lantern_hanging', 3, 0.2, { tall: 1.3, y: 4.8 });
      chain([[-6, 0, 0], [-5.4, 4, 0.3], [-3, 7.4, 0], [0, 8.4, -0.3], [3, 7.2, 0], [5.4, 4, -0.3], [6, 0, 0]], 1.5, 1.5, WOOD);
      chain([[-7.4, 0, 1.6], [-4.4, 3.4, 0.4], [-1, 8, 0.4]], 0.7, 0.4, DARKWOOD);
      chain([[7, 0, -2], [4.8, 4.6, -0.6], [1.6, 8.4, 0]], 0.7, 0.4, DARKWOOD);
      for (const [x, y] of [[-3.4, 8.6], [0, 9.8], [3.6, 8.4], [-1.6, 9.4]]) S(1.8, 0x5a9a3a, x, y, 0, 1.2, 0.55, 1);
      for (let i = -4; i <= 4; i += 2) { const drop = rand(1.4, 3); B(0.08, drop, 0.08, MOSS, i, 7.8 - drop / 2 - Math.abs(i) * 0.2, 0.5); }
      glow(g, 0xffd88a, 3, 0, 5.8, 0, 0.6); B(0.05, 1.4, 0.05, ROPE, 0, 7.3, 0); B(0.5, 0.65, 0.5, flat(0xffe2a0), 0, 6.3, 0);
    },
    lookout() {
      put('building_tower_B_green', 0, -0.5, { tall: 12.5 });
      flag(3.6, 1.4, 6, 0x7a9a3a);
      put('weaponrack', -3.8, 2, { tall: 2, ry: 0.5 }); put('target', 5.2, 3.4, { tall: 2.4, ry: -0.6 }); put('ladder', 2.6, 2.4, { tall: 3.4, rx: -0.3 });
      put('crate_A_big', -3.4, 3.6, { tall: 1.2 }); put('crate_B_small', -2.4, 4.2, { tall: 0.8, ry: 0.7 });
      fire(1.5, 4.8, 0.6);
    },
    stagshrine() {
      put('shrine_candles', -2.6, 3.4, { tall: 1.9, ry: 0.4 }); put('shrine_candles', 2.8, 3.2, { tall: 1.9, ry: -0.4 });
      C(3, 3.4, 0.5, STONE, 0, 0.25, 0, 8); C(2, 2.3, 0.7, DARKSTONE, 0, 0.8, 0, 8);
      for (const x of [-0.6, 0.6]) for (const z of [-0.9, 0.7]) limb([x, 1.1, z], [x, 3, z], 0.16, 0.22, STONE);
      S(1, STONE, 0, 3.3, -0.1, 0.9, 0.85, 1.5);
      limb([0, 3.5, 0.9], [0, 5, 1.6], 0.45, 0.3, STONE);
      S(0.5, STONE, 0, 5.2, 1.9, 0.8, 0.8, 1.25);
      for (const side of [-1, 1]) {
        chain([[side * 0.25, 5.5, 1.6], [side * 1.3, 6.5, 1.2], [side * 1.8, 7.8, 1.4]], 0.17, 0.07, BONE);
        limb([side * 0.9, 6.15, 1.35], [side * 0.9, 7.3, 2], 0.1, 0.04, BONE); limb([side * 1.5, 7, 1.25], [side * 2.5, 7.5, 0.8], 0.09, 0.04, BONE);
        glow(g, 0xffe8a0, 0.6, side * 0.22, 5.35, 2.35, 1);
        pole(side * 3, 2.2, 1.6, STONE, 0.3); fire(side * 3, 2.2, 0.35);
        C(0.35, 0.3, 0.3, DARKSTONE, side * 3, 1.75, 2.2); glow(g, 0xffb84a, 2.2, side * 3, 2.2, 2.2, 0.8);
      }
    },

    // ---- Fernfall Hollow ----
    waterfall() {
      put('mountain_B', -6.5, -5, { tall: 9, ry: 0.4 }); put('mountain_A', 6.5, -5, { tall: 8, ry: -0.7 }); put('mountain_A', 0, -7.5, { tall: 10.5 });
      put('mountain_B', -11, -2, { tall: 4, ry: 2 }); put('mountain_B', 11, -2, { tall: 3.4, ry: -2 });
      const fall = B(3.2, 8.4, 0.25, water, 0, 4, -2.4, 0, 0, -0.1); fall.castShadow = false;
      for (const x of [-1.2, -0.3, 0.7, 1.3]) B(0.14, 8.2, 0.06, flat(0xeaffff), x, 3.9, -2.05, 0, 0, -0.1);
      pond(5, 0, 2.6, 1.3, 0.85);
      for (let i = 0; i < 14; i++) S(rand(0.35, 0.8), flat(0xf4ffff), rand(-2.4, 2.4), 0.25, rand(-1.2, 0.4), 1, 0.6, 1);
      glow(g, 0xdffcff, 7, 0, 1.4, -0.8, 0.55);
      for (const [x, z] of [[-3, 3.4], [2.6, 4], [3.8, 2]]) put('waterlily_A', x, z, { wide: 1.4, y: 0.12 });
      for (const [x, z] of [[-6, 2], [6, 3], [-4.6, 5.4], [5, 5.4]]) put('waterplant_B', x, z, { tall: 2.2 });
      grow('Fern_1', [[-8, 4], [8, 2], [5, 8], [-4, 8]], { wide: 3.2 });
    },
    wolfden() {
      put('mountain_B', -5.2, -3.6, { tall: 6.5, ry: 1 }); put('mountain_A', 5.2, -3.6, { tall: 6, ry: -1 }); put('mountain_A', 0, -7, { tall: 9 });
      disc(2.4, flat(0x120c10), 0, 0, 0.05);
      const mouth = add(g, new THREE.CircleGeometry(2.3, 20, 0, Math.PI), flat(0x140e12), 0, 0.05, -0.2); mouth.scale.y = 1.25;
      for (const [x, y, r] of [[-2.9, 0.9, 1.4], [2.9, 0.9, 1.4], [-1.9, 3, 1.3], [1.9, 3, 1.3], [0, 3.8, 1.4]]) rock(r, 0x8a8a92, x, y, -0.7);
      for (const x of [-0.5, 0.5]) glow(g, 0xffd040, 0.5, x, 1.4, 0.05, 1);
      put('skull', 3, 2, { tall: 1, ry: -0.5 }); put('ribcage', -3.6, 2.6, { tall: 1.4, ry: 1, rz: 1.3, y: 0.5 });
      for (let i = 0; i < 14; i++) put(['bone_A', 'bone_B', 'bone_C'][i % 3], rand(-4.5, 4.5), rand(0.8, 5.5), { wide: rand(0.8, 1.4), ry: rand(0, 6), y: 0.05 });
      put('tree_dead_medium', 7, -1, { tall: 6 });
    },
    hollowlog() {
      const bark = new THREE.MeshToonMaterial({ color: WOOD, side: THREE.DoubleSide });
      const shell = add(g, new THREE.CylinderGeometry(2.6, 2.9, 10, 16, 1, true, -Math.PI / 2 - 0.25, Math.PI + 0.5), bark, 0, 0.3, 0);
      shell.rotation.set(-Math.PI / 2, 0, 0);
      for (const z of [-5, 5]) { const rim = add(g, new THREE.TorusGeometry(2.75, 0.3, 8, 20, Math.PI), PALE, 0, 0.3, z); rim.rotation.y = 0; }
      for (let i = 0; i < 9; i++) S(rand(0.6, 1), MOSS, rand(-1, 1), 2.95, rand(-4.4, 4.4), 1.3, 0.3, 1.2);
      grow('Mushroom_Common', [[-3.4, 3], [-3.6, 2, 0.6], [3.4, -2, 1.3], [3.2, -3.4, 0.7]], { tall: 1.5 });
      grow('Fern_1', [[-4, -4], [4, 4]], { wide: 3 });
    },

    // ---- Silverroot Glade ----
    silvertree() {
      const silver = 0xdfe6f2;
      chain([[0, 0, 0], [-0.4, 3.4, 0], [0.5, 6.6, 0.2], [0, 9, 0]], 1.8, 0.8, silver);
      around(7, 6.6, (x, z, a, i) => {
        const tip = [x, 8 + (i % 3) * 1.4, z];
        chain([[0, 6.4, 0], [x * 0.55, tip[1] + 0.6, z * 0.55], tip], 0.45, 0.15, silver);
        S(1.7, new THREE.MeshBasicMaterial({ color: 0xbfe8ff, transparent: true, opacity: 0.5 }), x, tip[1], z, 1.2, 0.6, 1.2);
        B(0.04, 2.4, 0.04, silver, x, tip[1] - 1.6, z); S(0.34, flat(0xeaffff), x, tip[1] - 3, z); glow(g, 0x9fe8ff, 2.2, x, tip[1] - 3, z, 0.85);
        chain([[x * 0.18, 0.8, z * 0.18], [x * 0.6, 0.35, z * 0.7], [x * 1.4, 0, z * 1.4]], 0.55, 0.12, silver);
      }, 0.3);
      S(2.4, 0xcfeeff, 0, 11, 0, 1.3, 0.6, 1.3); glow(g, 0xbfe8ff, 12, 0, 9, 0, 0.4);
    },
    moonwell() {
      for (const x of [-4.6, 4.6]) put('pillar', x, -2, { tall: 4 });
      C(3.2, 3.4, 1.1, 0xc8d0e0, 0, 0.55, 0, 12);
      disc(2.75, new THREE.MeshBasicMaterial({ color: 0x8fd0ff }), 0, 0, 1.13);
      disc(1.2, flat(0xeaf8ff), 0.5, -0.3, 1.16);
      const moon = add(g, new THREE.TorusGeometry(3.4, 0.3, 8, 40, Math.PI * 1.45), 0xe8ecf8, 0, 4.4, -1.2); moon.rotation.z = Math.PI * 0.78;
      glow(g, 0xbfe0ff, 6, 0, 2, 0, 0.7);
      around(6, 5, (x, z) => { C(0.3, 0.38, 0.6, 0xc8d0e0, x, 0.3, z); S(0.2, flat(0xeaffff), x, 0.8, z); });
    },
    lanternstones() {
      around(4, 4, (x, z) => put('candle_triple', x, z, { tall: 0.9 }), 0.8);
      around(8, 7, (x, z, a, i) => {
        const h = 3 + (i % 3) * 0.9;
        B(1.1, h, 0.8, 0x8a94a8, x, h / 2, z, -a, rand(-0.08, 0.08));
        B(0.5, 0.7, 0.9, flat(0xa8f0ff), x, h * 0.65, z, -a);
        glow(g, 0x8fe8ff, 2.4, x, h * 0.65, z, 0.7);
      });
      C(1.6, 1.9, 0.4, 0x8a94a8, 0, 0.2, 0, 8); shard(0.9, flat(0xbff4ff), 0, 2.4, 0, 1.8); glow(g, 0x9fe8ff, 5, 0, 2.4, 0, 0.6);
    },

    // ---- Thornwild Edge ----
    bramblegate() {
      put('tree_dead_large', -9.6, -1, { tall: 7 }); put('tree_dead_medium', 9.8, 0.6, { tall: 5.6 });
      const vine = 0x4a2c4a;
      for (const [off, lift] of [[0, 0], [0.9, -0.8], [-0.8, 0.7]]) chain([[-7, 0, off], [-6.2, 4 + lift, -off], [-3, 7 + lift, off], [0, 6.4 + lift, -off], [3, 7.4 + lift, off], [6.2, 4 + lift, -off], [7, 0, off]], 0.75, 0.75, vine);
      for (let i = 0; i < 90; i++) {
        const a = rand(0, Math.PI), x = -Math.cos(a) * 6.6 + rand(-0.6, 0.6), y = Math.sin(a) * 7 + rand(-0.6, 0.6);
        K(0.42, rand(1.6, 2.8), i % 3 ? 0x8a4a62 : 0xe08a7a, x, Math.max(0.5, y), rand(-1.1, 1.1), 5, rand(-1.8, 1.8), rand(-1.8, 1.8));
      }
      for (const x of [-6.6, 6.6]) { S(1.2, vine, x, 0.6, 0, 1.6, 0.8, 1.6); glow(g, 0xd06aff, 2.5, x, 2, 1, 0.6); }
    },
    thorntower() {
      put('building_tower_base_blue', 0, 0, { tall: 12.5 });
      const path = Array.from({ length: 22 }, (_, i) => { const a = i * 0.75, r = 3.7 - i * 0.045; return [Math.cos(a) * r, i * 0.4, Math.sin(a) * r]; });
      chain(path, 0.5, 0.18, 0x4a2c4a);
      path.forEach(([x, y, z], i) => { if (i % 2) K(0.34, 1.6, 0x8a4a62, x * 1.18, y, z * 1.18, 5, rand(-1.6, 1.6), rand(-1.6, 1.6)); });
      put('rubble_large', 5.4, 2.4, { wide: 4.4, ry: 0.6 }); put('rubble_half', -4.8, 3.4, { wide: 3, ry: 2 });
      put('tree_dead_large', -6, -2, { tall: 7 });
      for (const y of [4.2]) glow(g, 0xff9a3a, 2, 0, y, 3.6, 0.7);
    },
    palisade() {
      for (let i = -3; i <= 3; i++) if (i !== 0) put('fence_wood_straight', i * 3.1, -4 + Math.abs(i) * 0.5, { wide: 3.3, ry: Math.PI / 2 - i * 0.12 });
      put('building_scaffolding', -4, -2, { tall: 5.5, ry: 0.3 });
      tent(4, -1.6, 3.4);
      flag(-7.5, -2, 6, 0x7a9a3a); flag(7.5, -2, 6, 0x7a9a3a);
      put('weaponrack', 0.6, -2.6, { tall: 2.1 }); put('target', -6.4, 2.6, { tall: 2.4, ry: 0.7 });
      fire(1.4, 2.2, 0.8);
      put('crate_A_big', -3.4, 2, { tall: 1.3, ry: 0.4 }); put('barrel', -2.2, 3, { tall: 1.5 }); put('post_skull', 6, 3, { tall: 4 });
    },

    // ---- Frostgate Pass ----
    frostgate() {
      for (const side of [-1, 1]) {
        put('building_tower_A_blue', side * 7.2, 0, { tall: 14 });
        put('banner_shield_blue', side * 7.2, 3.2, { tall: 3.4, y: 3.4 });
        S(2.6, SNOW, side * 8.8, 0.2, 2.4, 1.5, 0.45, 1.2);
      }
      put('wall_straight_gate', 0, 0, { wide: 10.4 });
      for (let i = 0; i < 18; i++) K(0.2, rand(0.5, 1.4), ICE, rand(-4.6, 4.6), rand(3.4, 4.4), rand(0.6, 1.4), 6, Math.PI);
      glow(g, 0x8fd8ff, 6, 0, 4, 2, 0.45);
    },
    caravan() {
      put('crate_A_big', 1.4, -3, { tall: 1.4, ry: 0.4 }); put('barrel', -0.6, 3.6, { tall: 1.5 }); put('chest_gold', -5.4, -3, { tall: 1.1, ry: 0.7 }); put('sack', 6.2, 3.4, { wide: 1.4 });
      for (const [x, z, turn, lean] of [[-4, 0, 0.5, 0.28], [3, 2, -0.4, 0]]) {
        B(3.6, 1, 2, WOOD, x, 1, z, turn, lean);
        for (const side of [-1.1, 1.1]) limb([x - 2.4, 0.25, z + side - turn], [x + 2.4, 0.25, z + side + turn], 0.12, 0.12, DARKWOOD);
        const hood = add(g, new THREE.CylinderGeometry(1.2, 1.2, 2.8, 12, 1, true, -Math.PI / 2, Math.PI), new THREE.MeshToonMaterial({ color: lean ? 0x9a3a32 : 0xd8c8a0, side: THREE.DoubleSide }), x, 1.5, z);
        hood.rotation.set(-Math.PI / 2, 0, Math.PI / 2 - turn);
        S(1.3, SNOW, x + 0.4, 2.7, z, 1.2, 0.25, 0.8);
      }
      for (const [x, z, s] of [[0, -3, 1.1], [1.2, -3.4, 0.8], [-1, 4, 0.9]]) B(s, s, s, PALE, x, s / 2, z, x);
      for (const [x, z] of [[5.6, -1], [6.2, 0.2]]) { C(0.55, 0.55, 1.2, WOOD, x, 0.6, z, 12); C(0.58, 0.58, 0.12, IRON, x, 0.9, z, 12); }
      flag(-6.8, 2.4, 4.6, 0xd8a040);
      for (let i = 0; i < 6; i++) S(rand(0.8, 1.6), SNOW, rand(-6, 6), 0.05, rand(-4, 5), 1.6, 0.35, 1.2);
    },
    cairns() {
      put('resource_stone', -2.6, 3.4, { wide: 2.2, ry: 0.5 });
      const pile = (x, z, s) => { let y = 0; for (let i = 0; i < 5; i++) { const r = (1.3 - i * 0.22) * s; y += r * 0.55; rock(r, i % 2 ? STONE : DARKSTONE, x, y, z, 0.6); y += r * 0.4; } S(0.35 * s, SNOW, x, y + 0.1, z, 1.4, 0.5, 1.4); return y; };
      const top = pile(0, 0, 1.5);
      for (const [x, z, s] of [[-4.4, 2, 0.8], [4, 3, 0.7], [2.6, -4, 0.9]]) pile(x, z, s);
      pole(0, 0, top + 2.4, DARKWOOD, 0.08);
      ['#d8403a', '#f0c040', '#4a8ad0', '#5aaa60'].forEach((c, i) => { limb([0, top + 2.3 - i * 0.05, 0], [(i < 2 ? -1 : 1) * 4.2, 2.2, (i % 2 ? 2 : -2)], 0.025, 0.025, ROPE, 4); for (let k = 1; k < 5; k++) B(0.5, 0.45, 0.04, new THREE.Color(c).getHex(), (i < 2 ? -1 : 1) * 4.2 * k / 5, top + 2.3 - (top + 0.1) * k / 5 - 0.25, (i % 2 ? 2 : -2) * k / 5, 0.6); });
    },

    // ---- Snowdrift Vale ----
    igloos() {
      put('barrel', -8, -1.6, { tall: 1.5 }); put('resource_lumber', 1.4, -0.6, { wide: 1.8, ry: 0.9 }); put('crate_open', 7.4, -1, { tall: 1.1 });
      for (const [x, z, r] of [[-5, -2, 3], [4, -4, 2.5], [3, 5, 2]]) {
        const dome = add(g, new THREE.SphereGeometry(r, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), SNOW, x, 0, z);
        for (const t of [0.3, 0.62]) { const band = add(g, new THREE.TorusGeometry(r * Math.cos(t * 1.3), 0.07, 6, 30), 0xb8d4ec, x, r * Math.sin(t * 1.3), z); band.rotation.x = Math.PI / 2; }
        const door = add(g, new THREE.CylinderGeometry(r * 0.42, r * 0.42, 1.2, 12, 1, false, -Math.PI / 2, Math.PI), SNOW, x, 0, z + r); door.rotation.x = -Math.PI / 2;
        const hole = add(g, new THREE.CircleGeometry(r * 0.32, 14, 0, Math.PI), flat(0x2a2438), x, 0.02, z + r + 0.62);
        dome.receiveShadow = true; hole.castShadow = false;
      }
      fire(-0.5, 1.5, 0.8);
      for (const x of [-9, -7.6]) pole(x, 3, 2.6, WOOD);
      B(1.8, 0.08, 0.08, ROPE, -8.3, 2.4, 3);
      for (const x of [-8.7, -8.2, -7.8]) K(0.18, 0.7, 0x8ab0d8, x, 2, 3, 6, Math.PI);
    },
    greatsnowman() {
      S(3.2, SNOW, 0, 2.6, 0); S(2.3, SNOW, 0, 6.6, 0); S(1.6, SNOW, 0, 9.6, 0);
      K(0.38, 2.4, 0xf08a2a, 0, 9.5, 2.4, 8, 0, Math.PI / 2);
      for (const x of [-0.55, 0.55]) S(0.24, 0x1a1420, x, 10.1, 1.4);
      for (let i = -2; i <= 2; i++) S(0.17, 0x1a1420, i * 0.32, 8.9 + Math.abs(i) * 0.12, 1.45);
      C(1.9, 1.9, 0.25, 0x3a2a4a, 0, 10.9, 0, 16); C(1.15, 1.15, 1.6, 0x3a2a4a, 0, 11.8, 0, 16); C(1.18, 1.18, 0.35, RED, 0, 11.3, 0, 16);
      const scarf = add(g, new THREE.TorusGeometry(1.55, 0.35, 8, 24), RED, 0, 8.45, 0); scarf.rotation.x = Math.PI / 2;
      B(0.7, 2.4, 0.2, RED, 1.1, 7.3, 1.9, 0, 0.12, -0.25);
      for (const y of [5.9, 6.7, 7.5]) S(0.26, IRON, 0, y, 2.25 - Math.abs(y - 6.7) * 0.2);
      for (const side of [-1, 1]) { chain([[side * 2, 7, 0], [side * 4, 8, 0.4], [side * 5.4, 9.2, 0.2]], 0.22, 0.12, DARKWOOD); limb([side * 4, 8, 0.4], [side * 5.2, 7.8, 1], 0.1, 0.06, DARKWOOD); }
    },
    frozenwell() {
      put('building_well_blue', 0, 0, { tall: 6.4 });
      shard(0.7, flat(0xcfefff), 2.4, 1, 1, 2, 0.15); shard(0.5, ICE, -2.5, 0.7, 1.4, 1.8, 0.4); shard(0.4, ICE, -2, 0.5, -1.8, 1.6, 0.4);
      for (let i = 0; i < 12; i++) { const a = rand(0, 6.3); K(0.14, rand(0.4, 0.9), ICE, Math.cos(a) * 2.1, 3.3, Math.sin(a) * 2.1, 5, Math.PI); }
      put('lantern_standing', 3.2, 2.4, { tall: 1.4 }); glow(g, 0x9fe8ff, 5, 0, 2.4, 0, 0.4);
    },

    // ---- Rimewood ----
    iceelder() {
      chain([[0, 0, 0], [0.4, 3, 0], [-0.3, 5.6, 0.2]], 1.4, 0.7, DARKWOOD);
      for (const tip of [[-3.4, 7.6, 0.6], [3, 8.2, -0.6], [0.4, 9.4, 0.8], [-1.6, 8.8, -1.4]]) limb([0, 5, 0], tip, 0.35, 0.1, DARKWOOD);
      const glass = new THREE.MeshToonMaterial({ color: 0xa8e4ff, transparent: true, opacity: 0.42, depthWrite: false });
      const block = add(g, new THREE.IcosahedronGeometry(5.4, 0), glass, 0, 5.2, 0); block.scale.set(0.95, 1.2, 0.95);
      around(9, 4.6, (x, z, a, i) => shard(0.8 + (i % 3) * 0.3, i % 2 ? ICE : DEEPICE, x, 1, z, 2.2, 0.5));
      glow(g, 0x9fe8ff, 10, 0, 6, 0, 0.35);
    },
    cabin() {
      put('building_lumbermill_blue', 0, 0, { tall: 8.5 });
      put('resource_lumber', -5, 2.6, { wide: 3, ry: 0.4 }); put('resource_lumber', -5.4, -0.6, { wide: 2.6, ry: 1.6 });
      C(0.6, 0.7, 0.8, WOOD, 4.8, 0.4, 2.8, 10); C(0.6, 0.6, 0.05, PALE, 4.8, 0.82, 2.8, 10);
      put('lantern_standing', 2.6, 4.6, { tall: 1.5 }); glow(g, 0xffb050, 3, 2.6, 1.2, 4.6, 0.7);
      for (let i = 0; i < 6; i++) S(rand(0.8, 1.5), SNOW, rand(-6, 6), 0.05, rand(2, 6), 1.6, 0.3, 1.2);
    },
    greataxe() {
      put('resource_lumber', -4.4, -2, { wide: 2.8, ry: 0.8 });
      C(2.6, 3.2, 2.2, WOOD, 0, 1.1, 0, 12); C(2.55, 2.55, 0.12, PALE, 0, 2.24, 0, 12);
      for (const r of [0.8, 1.6]) { const ring = add(g, new THREE.TorusGeometry(r, 0.06, 5, 30), WOOD, 0, 2.32, 0); ring.rotation.x = Math.PI / 2; }
      around(5, 3.4, (x, z) => limb([x * 0.7, 0.8, z * 0.7], [x * 1.5, 0, z * 1.5], 0.6, 0.2, WOOD));
      limb([0.2, 2.6, 0], [5.4, 9.4, 0], 0.34, 0.4, DARKWOOD, 9);
      B(3.4, 1.9, 0.35, 0xa8b4c4, -0.2, 2.9, 0, 0, -0.65); B(0.6, 2.5, 0.42, 0xdfe8f4, -1.55, 3.9, 0, 0, -0.65);
      S(1.2, SNOW, 5.4, 9.9, 0, 0.6, 0.3, 0.6);
      stones([[-4, 3, 0.6], [4, -3, 0.5]], 0xe4eeff);
    },

    // ---- Icebell Lake ----
    icelake() {
      disc(19, flat(0xe8f4ff), 0, 0, 0.035, 1.05, 0.8); disc(17.4, flat(0x86c4ee), 0, 0, 0.07, 1.05, 0.8); disc(10, flat(0x6aaee0), -2, 1, 0.08, 1.2, 0.7);
      for (let i = 0; i < 16; i++) B(rand(2, 7), 0.02, 0.1, flat(0xd8f0ff), rand(-13, 13), 0.1, rand(-10, 10), rand(0, 3));
      for (const [x, z] of [[-9, 4], [-5, -7], [10, 7]]) { disc(0.9, flat(0x1a3a66), x, z, 0.12); const rim = add(g, new THREE.TorusGeometry(0.95, 0.18, 6, 18), SNOW, x, 0.12, z); rim.rotation.x = Math.PI / 2; }
      // a boat the winter caught
      for (const side of [-1, 1]) B(5, 1, 0.25, WOOD, 5, 0.7, -3 + side * 0.95, side * 0.12, 0.1, -side * 0.25);
      B(4.6, 0.25, 1.8, DARKWOOD, 5, 0.4, -3, 0, 0.1); K(1, 1.8, WOOD, 7.9, 0.9, -3, 4, -Math.PI / 2 + 0.15);
      pole(4.6, -3, 5, DARKWOOD); const sail = B(0.1, 2.8, 1.9, 0xd8c8a0, 4.65, 3.4, -2.2, -0.2); sail.rotation.z = 0.06;
      around(12, 18.5, (x, z, a, i) => { if (i % 3) shard(0.6 + (i % 2) * 0.5, ICE, x * 1.05, 0.4, z * 0.8, 1.6, 0.4); });
    },
    bellarch() {
      put('arch', 0, 0, { wide: 10 });
      C(0.6, 1.5, 2.1, 0xc8913e, 0, 5, 0, 16); S(0.62, 0xc8913e, 0, 6, 0); C(1.65, 1.65, 0.22, 0xe0b058, 0, 3.9, 0, 16); S(0.36, IRON, 0, 3.6, 0);
      B(0.22, 2.4, 0.22, IRON, 0, 7.4, 0); glow(g, 0xffe0a0, 5, 0, 4.8, 0, 0.45);
      disc(3.4, flat(0xbcd4ec), 0, 0, 0.05);
      for (const x of [-6, 6]) { put('post_lantern', x, 2.4, { tall: 4.4, ry: x < 0 ? Math.PI / 2 : -Math.PI / 2 }); }
      put('candle_triple', -2, 2.6, { tall: 1 }); put('candle_triple', 2.2, 2.2, { tall: 0.8 });
    },
    pier() {
      put('barrel', -2.6, 6.4, { tall: 1.6 }); put('crate_B_small', 2.4, 6.8, { tall: 1, ry: 0.5 });
      disc(8, flat(0x86c4ee), 0, -2, 0.05, 1.1, 0.9);
      for (let i = 0; i < 13; i++) B(2.6, 0.2, 0.75, i % 2 ? WOOD : PALE, 0, 0.9, 6 - i * 0.82, rand(-0.04, 0.04));
      for (let z = 5.6; z > -5; z -= 2.6) for (const x of [-1.3, 1.3]) C(0.18, 0.18, 1.6, DARKWOOD, x, 0.8, z, 7);
      C(0.14, 0.14, 2.4, DARKWOOD, 1.3, 2, -4, 6); B(0.4, 0.5, 0.4, flat(0xffd27a), 1.3, 3.4, -4); glow(g, 0xffb347, 3, 1.3, 3.4, -4, 0.8);
      limb([-1, 1, -4], [-2.6, 2.8, -6], 0.06, 0.03, WOOD); B(0.02, 2.4, 0.02, ROPE, -2.6, 1.6, -6);
      disc(0.6, flat(0x1a3a66), -2.6, -6, 0.1);
      C(0.45, 0.4, 0.7, WOOD, -0.8, 1.35, -3, 10); for (const x of [-0.9, -0.65]) K(0.12, 0.6, 0x8ab0d8, x, 1.9, -3, 5, 0.4);
    },

    // ---- Howling Shelf ----
    howlrock() {
      put('tree_dead_medium', -7, 2, { tall: 6 }); for (let i = 0; i < 6; i++) put('bone_A', rand(-4, 7), rand(5, 8), { wide: 1.2, ry: rand(0, 6), y: 0.05 });
      for (const [x, y, z, r] of [[0, 1.6, 0, 5.6], [-1, 5.4, -1, 3.8], [0.4, 8.4, -0.6, 2.8], [1.4, 10.6, 0.6, 2]]) rock(r, y > 6 ? 0x8a8ea0 : 0x767a8c, x, y, z, 0.8);
      B(5.4, 0.7, 2.6, 0x8a8ea0, 2.6, 11.4, 2, -0.55, 0.14);
      S(1.6, SNOW, -1.6, 8.4, -1, 1.4, 0.3, 1.2); S(1.4, SNOW, 3.4, 11.9, 2.4, 1.2, 0.25, 0.9);
      // the shape of a wolf, head back
      const coat = 0x42465a, at = [4, 12.6, 3];
      S(0.8, coat, at[0] - 0.4, at[1] + 0.4, at[2] - 0.2, 1.5, 0.85, 0.8);
      for (const dx of [-1.2, 0.4]) limb([at[0] + dx, at[1], at[2]], [at[0] + dx, at[1] - 0.9, at[2]], 0.2, 0.18, coat);
      limb([at[0] + 0.4, at[1] + 0.6, at[2]], [at[0] + 1, at[1] + 2, at[2]], 0.48, 0.34, coat);
      limb([at[0] + 1, at[1] + 2, at[2]], [at[0] + 1.6, at[1] + 2.9, at[2]], 0.34, 0.12, coat);
      for (const z of [-0.2, 0.2]) K(0.14, 0.6, coat, at[0] + 0.7, at[1] + 2.5, at[2] + z, 5, 0.9);
      limb([at[0] - 1.4, at[1] + 0.4, at[2]], [at[0] - 2.6, at[1] - 0.4, at[2]], 0.3, 0.08, coat);
      glow(g, 0xcfd8ff, 8, at[0], at[1] + 1.4, at[2], 0.35);
    },
    bonecircle() {
      disc(6.5, flat(0xb8c4d8), 0, 0, 0.04);
      around(9, 6, (x, z, a, i) => chain([[x, 0, z], [x * 1.08, 2 + (i % 2), z * 1.08], [x * 0.84, 3.4 + (i % 2), z * 0.84]], 0.34, 0.08, BONE));
      put('ribcage', 0, -0.6, { tall: 3 }); put('skull', 0, 2.2, { tall: 1.5 });
      for (let i = 0; i < 20; i++) put(['bone_A', 'bone_B', 'bone_C'][i % 3], rand(-5, 5), rand(-5, 5), { wide: rand(0.9, 1.8), ry: rand(0, 6), y: 0.05 });
      put('skull_candle', -3.4, 2.4, { tall: 1.2, ry: 0.6 }); glow(g, 0xffb050, 1.6, -3.4, 1.6, 2.4, 0.8);
    },
    banners() {
      put('banner_patternA_red', -6.6, 2, { tall: 4.6, y: 0.4, ry: 0.4 }); put('banner_shield_blue', 6.6, -2, { tall: 4.6, y: 0.4, ry: -0.4 });
      for (const [x, z] of [[-6.6, 1.8], [6.6, -2.2]]) pole(x, z, 5, DARKWOOD, 0.16);
      const colours = [RED, 0x3a6ab8, 0xd8a040, 0x5a4a8a, 0x3a8a6a];
      for (let i = 0; i < 9; i++) {
        const x = (i % 3 - 1) * 4 + rand(-1, 1), z = (Math.floor(i / 3) - 1) * 4 + rand(-1, 1), h = 4.5 + (i % 4) * 0.9;
        pole(x, z, h, DARKWOOD, 0.13);
        for (let k = 0; k < 3; k++) B(0.75, 1.4 - k * 0.28, 0.07, colours[i % 5], x + 0.5 + k * 0.7, h - 0.8 + Math.sin(i + k) * 0.18, z, 0, -0.12 * k);
        K(0.2, 0.5, 0xd8b848, x, h + 0.25, z, 6);
      }
    },

    // ---- Whiteout Barrens ----
    leviathan() {
      put('skull', 5.6, 8, { tall: 1.8, ry: -0.5, rz: 0.3 });
      // something that swam here when it was still sea
      chain([[0, 1, 12], [0, 2.4, 7], [0, 3.6, 2], [0, 3.8, -3], [0, 2.6, -8]], 0.35, 0.9, BONE);
      [[7, 3.4], [3.5, 5], [0, 5.8], [-3.5, 5.2], [-7, 3.8]].forEach(([z, w], i) => {
        const y = 2.4 + (i > 0 && i < 4 ? 1.3 : 0);
        for (const side of [-1, 1]) chain([[0, y, z], [side * w * 0.7, y + w * 0.75, z], [side * w, y * 0.7, z], [side * w * 0.9, 0, z + 0.3]], 0.42, 0.14, BONE);
      });
      S(2.8, BONE, 0, 2, -11, 1, 0.8, 1.35); B(3.2, 0.8, 4, BONE, 0, 1.2, -13.6, 0, 0, 0.14);
      for (const side of [-1, 1]) { S(0.6, 0x2a2430, side * 1.7, 2.7, -12.4); chain([[side * 1.6, 3.6, -10.4], [side * 3, 5.6, -10], [side * 3.2, 7, -11.6]], 0.6, 0.08, BONE); }
      for (let i = -3; i <= 3; i++) K(0.22, 1, BONE, i * 0.45, 0.6, -15.2, 5, Math.PI);
      for (let i = 0; i < 10; i++) S(rand(1, 2.2), SNOW, rand(-7, 7), 0, rand(-10, 10), 1.6, 0.35, 1.3);
    },
    expedition() {
      tent(-3.4, -1.4, 4); tent(3.8, -2.4, 2.6);
      fire(0.4, 1.8, 0.7);
      put('crate_A_big', 2.8, 1.2, { tall: 1.2, ry: 0.5 }); put('crate_open', 4, 2, { tall: 1.1, ry: 1.4 }); put('barrel', -5.4, 1.8, { tall: 1.6 });
      put('wheelbarrow', 1.6, -4.4, { wide: 3, ry: 0.9, rz: 1.4, y: 0.6 }); put('sack', -1.6, 3.6, { wide: 1.2 }); put('chest', -4, 3.2, { tall: 1, ry: 0.7 });
      flag(0, -4, 6, 0x3a6ab8);
      for (let i = 0; i < 6; i++) S(rand(0.8, 1.6), SNOW, rand(-6, 6), 0.05, rand(-5, 5), 1.6, 0.3, 1.2);
    },
    beacon() {
      put('building_tower_A_blue', 0, 0, { tall: 11 });
      shard(1, flat(0x9ff0ff), 0, 12.6, 0, 1.9, 0.05); glow(g, 0x8fe8ff, 11, 0, 12.6, 0, 0.75);
      const beam = C(0.25, 0.55, 12, new THREE.MeshBasicMaterial({ color: 0x9feaff, transparent: true, opacity: 0.25, depthWrite: false }), 0, 19, 0, 10); beam.castShadow = false;
      around(5, 4.6, (x, z, a, i) => { put(['rock_single_A', 'rock_single_B', 'rock_single_C'][i % 3], x, z, { wide: 1.8, ry: a }); S(0.5, SNOW, x, 0.7, z, 1.3, 0.35, 1.3); });
    },

    // ---- Glacier Foot ----
    glacier() {
      for (let i = -3; i <= 3; i++) {
        const h = 10 - Math.abs(i) * 1.6 + rand(-0.8, 1.2), x = i * 3.6, z = -2 - (i & 1) * 1.4;
        const slab = add(g, cyl(1.9, 2.8, h, 5), i & 1 ? DEEPICE : ICE, x, h / 2, z); slab.rotation.set(rand(-0.06, 0.06), rand(0, 3), rand(-0.08, 0.08));
        K(2, 1.6, SNOW, x, h + 0.7, z, 5);
      }
      for (let i = 0; i < 18; i++) shard(rand(0.4, 1.1), i % 2 ? ICE : 0xd8f4ff, rand(-12, 12), 0.5, rand(0.4, 3.4), 1.8, 0.6);
      for (const x of [-6, 1, 7]) glow(g, 0x7fd0ff, 8, x, 3, 1, 0.3);
    },
    fallenbell() {
      put('rubble_large', 5.2, -3.4, { wide: 4, ry: 2.2 });
      // it came down from somewhere, and broke
      const shell = new THREE.MeshToonMaterial({ color: 0xc8913e, side: THREE.DoubleSide });
      const bell = add(g, new THREE.LatheGeometry([[4, 0], [3.4, 0.5], [2.9, 2.6], [2.4, 4.6], [1.4, 5.8], [0, 6.1]].map(([r, y]) => new THREE.Vector2(r, y)), 20, 0.5, Math.PI * 1.75), shell, 0, 0.4, 0);
      bell.rotation.z = 0.5;
      for (const y of [0.9, 2.8]) { const band = add(g, new THREE.TorusGeometry(3.4 - y * 0.2, 0.16, 6, 30, Math.PI * 1.75), 0xe8bc64, -y * 0.5, 0.4 + y * 0.9, 0); band.rotation.set(Math.PI / 2, 0.5, -0.5, 'YXZ'); }
      for (const [x, z, t] of [[4.8, 2, 0.4], [5.6, -1.6, -0.7], [3.4, 4, 1.2]]) B(1.6, 0.3, 1.1, 0xc8913e, x, 0.35, z, t, t * 0.4);
      S(0.8, IRON, 2.8, 0.8, 1.4); limb([2.8, 0.8, 1.4], [0.6, 1.8, 0], 0.22, 0.22, IRON);
      glow(g, 0xbfe8ff, 7, 0, 3, 2, 0.35);
      for (let i = 0; i < 7; i++) S(rand(0.8, 1.5), SNOW, rand(-5, 2), 0.1, rand(-4, 4), 1.5, 0.4, 1.2);
    },
    knights() {
      put('crypt', 0, -8, { wide: 7 }); put('sword_shield_broken', 2.4, 3.4, { tall: 1.8, ry: -0.5 }); for (const x of [-7, 7]) put('post_lantern', x, -2, { tall: 4.2, ry: x < 0 ? Math.PI / 2 : -Math.PI / 2 });
      const steel = 0x7a94b4;
      C(2.4, 2.8, 0.6, DARKSTONE, 0, 0.3, -3, 8);
      const knight = (x, z, s, y = 0) => {
        for (const side of [-0.3, 0.3]) C(0.2 * s, 0.24 * s, 1.3 * s, steel, x + side * s, y + 0.65 * s, z, 7);
        C(0.62 * s, 0.4 * s, 1.5 * s, steel, x, y + 2 * s, z, 8); S(0.42 * s, steel, x, y + 3.1 * s, z); K(0.22 * s, 0.6 * s, 0x4a6a94, x, y + 3.65 * s, z, 6);
        for (const side of [-0.75, 0.75]) S(0.34 * s, steel, x + side * s, y + 2.6 * s, z);
        B(0.14 * s, 2.6 * s, 0.08 * s, 0xdfe8f4, x, y + 1.4 * s, z + 0.75 * s); B(0.7 * s, 0.14 * s, 0.14 * s, IRON, x, y + 2.5 * s, z + 0.75 * s);
      };
      knight(0, -3, 1.7, 0.6);
      for (const x of [-4.6, 4.6]) for (const z of [0, 4]) knight(x, z, 1);
      for (let i = 0; i < 10; i++) shard(rand(0.4, 0.8), ICE, rand(-6, 6), 0.3, rand(-5, 6), 1.5, 0.5);
    },

    // ---- Goblin Meadows ----
    windmill() {
      put('building_windmill_red', 0, 0, { tall: 13 });
      for (const [x, z, r] of [[4.6, 2.4, 0], [5.6, 3.6, 1.2], [4.2, 4.2, 2.6]]) put('sack', x, z, { wide: 1.5, ry: r });
      put('wheelbarrow', -5, 3.4, { wide: 3, ry: -0.6 }); put('crate_A_big', -4.6, 1, { tall: 1.3 });
      for (const [x, z] of [[6.6, 0], [7.4, 1.4], [6, -1.6]]) { S(0.85, 0xd8c078, x, 0.65, z, 1, 0.8, 1); }
    },
    pumpkins() {
      disc(9, flat(0x8a6a3a), 0, 0, 0.04, 1.15, 0.85);
      for (let row = -3; row <= 3; row += 1.5) B(17, 0.12, 0.4, 0x6a4a28, 0, 0.06, row * 1.8);
      const kind = ['pumpkin_orange', 'pumpkin_orange_small', 'pumpkin_yellow', 'pumpkin_orange'];
      for (let i = 0; i < 24; i++) put(kind[i % 4], rand(-8, 8), Math.round(rand(-2, 2)) * 2.7 + 1.2, { wide: rand(1, 2.1), ry: rand(-0.6, 0.6) });
      C(0.16, 0.18, 3.8, DARKWOOD, 0, 1.9, -1.5, 7); B(3, 0.2, 0.2, DARKWOOD, 0, 3, -1.5); B(1.4, 1.5, 0.6, 0x7a5aa0, 0, 2.4, -1.5);
      put('pumpkin_orange_jackolantern', 0, -1.5, { wide: 1.5, y: 3.2 }); K(0.95, 1.1, 0x4a3a2a, 0, 5, -1.5, 10);
      glow(g, 0xffc040, 2, 0, 3.8, -0.8, 0.7);
      for (let i = -3; i <= 3; i++) { put('fence_wood_straight', i * 3, -8, { wide: 3, ry: Math.PI / 2 }); if (i) put('fence_wood_straight', i * 3, 8, { wide: 3, ry: Math.PI / 2 }); }
      put('wheelbarrow', 9.6, 4, { wide: 3, ry: -1.2 }); put('post_lantern', -10, 5, { tall: 4, ry: Math.PI / 2 });
    },
    market() {
      put('building_market_red', -5, 0, { wide: 6, ry: 0.45 }); put('building_market_green', 5, 0, { wide: 6, ry: -0.45 }); put('building_market_yellow', 0, -5.4, { wide: 6 });
      fire(0, 1.6, 0.7);
      put('barrel_large_decorated', -2.6, -2.6, { tall: 2.2 }); put('keg_decorated', 2.8, -2.4, { tall: 1.6, ry: -0.5 });
      put('crate_A_big', -8.4, 2.4, { tall: 1.3 }); put('sack', -7.4, 3.4, { wide: 1.3 }); put('chest_gold', 7.6, 2.8, { tall: 1.2, ry: -0.6 });
      C(0.12, 0.14, 4.6, DARKWOOD, -8.6, 2.3, 4, 7); C(0.12, 0.14, 4.6, DARKWOOD, 8.6, 2.3, 4, 7); B(17.2, 0.05, 0.05, ROPE, 0, 4.5, 4);
      for (let i = -8; i <= 8; i += 1.6) K(0.35, 0.7, [RED, 0xf0c040, 0x7ab84a][Math.abs(Math.round(i)) % 3], i, 4.1, 4, 3, Math.PI);
    },

    // ---- Tinderfield Steppe ----
    forge() {
      put('building_blacksmith_red', 0, 0, { wide: 11 });
      C(1.1, 1.5, 8, IRON, -3.6, 4, -3.4, 10); C(1.35, 1.35, 0.4, 0x2a2830, -3.6, 8.1, -3.4, 10);
      glow(g, 0xff7a1a, 7, 0, 1.6, 4.6, 0.75); glow(g, 0xff9a3a, 4, -3.6, 9, -3.4, 0.8);
      for (let i = 0; i < 5; i++) S(0.7 + i * 0.32, [0x5a5058, 0x6a6068, 0x7a707a, 0x8a828a, 0x9a949a][i], -3.6 + i * 0.9, 9.4 + i * 1.4, -3.4 - i * 0.3);
      put('weaponrack', 6.4, 2, { tall: 2.4, ry: -0.6 }); put('barrel', 6.6, 4.4, { tall: 1.7 }); put('resource_stone', -6.6, 2.6, { wide: 2.4 }); put('resource_lumber', -6, 5, { wide: 2.6, ry: 0.7 });
      for (let i = 0; i < 10; i++) rock(rand(0.3, 0.55), 0x2a2428, 4 + rand(-1, 1), rand(0.2, 0.7), 5.4 + rand(-0.8, 0.8));
    },
    drums() {
      tent(0, -8.4, 4);
      for (const [x, z, r] of [[-3, 0, 2], [3, 0, 2], [0, -3.6, 2.8]]) {
        C(r, r * 0.82, r * 1.4, 0x9a3a2a, x, r * 0.75 + 0.5, z, 16);
        C(r * 1.04, r * 1.04, 0.16, PALE, x, r * 1.46 + 0.5, z, 16);
        for (const y of [0.55, r * 1.38 + 0.5]) C(r * 1.07, r * 1.07, 0.22, IRON, x, y, z, 16);
        around(8, r * 0.98, (a, b, t, i) => limb([x + a, r * 1.4 + 0.5, z + b], [x + Math.cos(t + 0.4) * r * 0.86, 0.7, z + Math.sin(t + 0.4) * r * 0.86], 0.05, 0.05, ROPE, 5));
      }
      for (const x of [-1.6, 1.4]) { limb([x, 4, 1], [x + 1.4, 4.9, 1.8], 0.12, 0.12, DARKWOOD); S(0.32, BONE, x + 1.4, 4.9, 1.8); }
      for (const x of [-6.4, 6.4]) { flag(x, -2, 6, 0xc8502f, 1.4); fire(x, 2.6, 0.6); }
    },
    scorched() {
      const char = 0x2e2428;
      chain([[0, 0, 0], [0.5, 3.6, 0], [-0.4, 6.4, 0.3], [0.2, 9, 0]], 2, 0.6, char);
      for (const [from, mid, tip] of [[[0, 5, 0], [-3.4, 7, 0.4], [-5, 10, 0]], [[0, 6.4, 0], [3, 8.4, -0.6], [5.6, 8.6, -0.4]], [[0, 7.4, 0], [1, 10, 1.4], [0.4, 12, 2]]]) chain([from, mid, tip], 0.6, 0.08, char);
      around(5, 2, (x, z) => limb([x * 0.5, 1.2, z * 0.5], [x * 2.4, 0, z * 2.4], 0.7, 0.14, char));
      for (const [y, w] of [[1.8, 1.5], [3.4, 0.8], [5.2, 0.6]]) B(0.22, w, 0.2, flat(0xff7a20), 0.4, y, 1.85 - y * 0.16, 0, 0.3);
      glow(g, 0xff7a20, 6, 0, 2.6, 1.6, 0.6);
      disc(7, flat(0x6a5040), 0, 0, 0.03);
      for (let i = 0; i < 16; i++) glow(g, 0xffb040, 0.5, rand(-5, 5), rand(0.4, 7), rand(-4, 4), 0.95);
    },

    // ---- Warcamp Rise ----
    longhouse() {
      put('building_barracks_red', 0, -1, { wide: 13 });
      for (const x of [-7.6, 7.6]) { flag(x, 4.6, 7, RED); fire(x * 0.5, 7, 0.8); put('post_skull', x * 1.05, 7.6, { tall: 4.2, ry: x < 0 ? Math.PI / 2 : -Math.PI / 2 }); }
      put('weaponrack', -8.6, 1, { tall: 2.6, ry: 0.9 }); put('target', 8.8, 1.4, { tall: 2.8, ry: -0.9 });
      put('barrel_large_decorated', 8.4, -3, { tall: 2.4 }); put('crate_A_big', -8.4, -3, { tall: 1.6 }); put('chest_gold', 2.6, 6, { tall: 1.2, ry: -0.3 });
    },
    skulltotem() {
      C(2.6, 3, 0.5, DARKSTONE, 0, 0.25, 0, 9);
      C(0.45, 0.55, 9, DARKWOOD, 0, 4.5, 0, 7);
      [[1.4, 2.3], [3.7, 2], [5.7, 1.7], [7.6, 2.6]].forEach(([y, h]) => {
        put('skull', 0, 0.35, { tall: h, y });
        glow(g, 0xff4a30, h * 0.5, 0, y + h * 0.5, 0.4 + h * 0.5, 0.75);
      });
      for (const side of [-1, 1]) { chain([[side, 9, 0], [side * 2.8, 9.8, 0], [side * 3.2, 11.4, 0]], 0.4, 0.06, BONE); B(0.9, 2.6, 0.08, RED, side * 2, 7.4, 0); limb([0, 8, 0], [side * 2.6, 8.8, 0], 0.14, 0.12, DARKWOOD); }
      around(6, 3.8, (x, z, a, i) => put(i % 2 ? 'skull_candle' : 'post_skull', x, z, i % 2 ? { tall: 0.9, ry: Math.PI / 2 - a } : { tall: 2.8, ry: -a }));
    },
    catapult() {
      put('building_tower_catapult_red', 0, 0, { tall: 10 });
      put('resource_stone', 5.6, 2.6, { wide: 3 }); put('rock_single_C', 6.6, 0.4, { wide: 1.8 }); put('rock_single_A', 4.8, 4.4, { wide: 1.5 });
      put('crate_A_big', -5, 2.4, { tall: 1.4, ry: 0.5 }); put('barrel', -5.8, 0.6, { tall: 1.7 }); put('resource_lumber', -4.6, 4.4, { wide: 2.8, ry: 0.5 });
      flag(-6, -3, 6.5, RED);
    },
  };
  kinds[mark.kind]?.();
  return g;
}
