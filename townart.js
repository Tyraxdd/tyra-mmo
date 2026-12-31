// The town's buildings, props and townsfolk.
'use strict';

function buildTown(kit) {
  const { THREE, scene, add, ball, cyl, cone, box, flat, house, stall, makeHero } = kit;
  const group = (x, z, facing = 0) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = facing;
    scene.add(g);
    return g;
  };
  const faceCentre = (x, z) => Math.atan2(-x, -z);
  // A flat coloured patch or road on the ground.
  const patch = (x, z, radius, color, y = 0.025) => {
    const m = add(scene, new THREE.CircleGeometry(radius, 36), color, x, y, z);
    m.rotation.x = -Math.PI / 2;
    m.castShadow = false;
    return m;
  };
  const road = (x1, z1, x2, z2, width = 3.6) => {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const m = add(scene, box(width, 0.06, len), 0xc29a66, (x1 + x2) / 2, 0.02, (z1 + z2) / 2);
    m.rotation.y = Math.atan2(x2 - x1, z2 - z1);
    m.castShadow = false;
    patch(x2, z2, width / 2, 0xc29a66, 0.051);
  };
  const gable = (g, w, h, d, color, y) => {
    const roof = add(g, cyl(1, 1, w, 3), color, 0, y, 0, 0.02);
    roof.rotation.z = Math.PI / 2;
    roof.scale.set(h / 1.5, 1, d / 1.73);
  };
  const banner = (x, z, color) => {
    add(scene, cyl(0.09, 0.12, 4.2, 8), 0x4a3b58, x, 2.1, z, 0.2);
    add(scene, box(1.1, 1.9, 0.08), color, x + 0.62, 3.1, z, 0.06);
    add(scene, ball(0.17), 0xffd35a, x, 4.3, z, 0.15);
  };

  // ---- roads and the fountain square ----
  patch(0, 0, 11, 0xd9d0bd, 0.03);
  road(0, 0, 0, -47, 5);
  for (const [x, z] of [[24, 1], [-22, -15], [21, -16], [-28, 6], [-20, 26], [20, 26], [0, 30]]) road(0, 0, x, z);

  add(scene, cyl(5.2, 5.6, 0.9, 32), 0xd9d0bd, 0, 0.45, 0, 0.015);
  add(scene, cyl(4.6, 4.6, 0.14, 32), flat(0x78e0ee), 0, 0.93, 0);
  add(scene, cyl(1.1, 1.6, 1.8, 14), 0xd9d0bd, 0, 1.7, 0, 0.04);
  add(scene, cyl(2.2, 1.5, 0.5, 20), 0xd9d0bd, 0, 2.75, 0, 0.03);
  add(scene, cyl(1.9, 1.9, 0.1, 20), flat(0x78e0ee), 0, 3.02, 0);
  const crystal = add(scene, new THREE.OctahedronGeometry(1.2), flat(0x9ff4ff), 0, 5, 0, 0.06);
  crystal.scale.y = 1.7;
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2 + Math.PI / 8;
    add(scene, ball(0.18), flat(0xbff6ff), Math.cos(a) * 3.3, 1.5, Math.sin(a) * 3.3);
  }

  // ---- buildings ----
  const builders = {
    house: b => house(b.x, b.z, b.roof),
    church(b) {
      patch(b.x + 2, b.z + 6, 10, 0xe8e0cc);
      const g = group(b.x, b.z, 0.5);
      add(g, box(8, 5, 9), 0xf4efe2, 0, 2.5, 0, 0.015);
      gable(g, 9.4, 3, 9, 0x6b7fc4, 6);
      g.children[g.children.length - 1].rotation.set(0, Math.PI / 2, Math.PI / 2);
      add(g, box(3, 9, 3), 0xf4efe2, -2.5, 4.5, 4, 0.025);
      add(g, cone(2.4, 4, 4), 0x6b7fc4, -2.5, 11, 4, 0.03).rotation.y = Math.PI / 4;
      add(g, box(0.25, 1.6, 0.25), 0xffd35a, -2.5, 13.6, 4, 0.2);
      add(g, box(1, 0.25, 0.25), 0xffd35a, -2.5, 13.9, 4, 0.2);
      add(g, box(1.8, 2.8, 0.2), 0x8a5a3c, 1.4, 1.4, 4.55, 0.05);
      add(g, cyl(0.9, 0.9, 0.2, 20), flat(0xffb84d), 1.4, 3.9, 4.55, 0.1).rotation.x = Math.PI / 2;
      for (const x of [-2.5]) add(g, box(0.9, 2, 0.2), flat(0x8fd8f5), x, 4, 5.55, 0.1);
      for (let i = 0; i < 4; i++) add(scene, box(3, 0.5, 0.7), 0x8a5a3c, b.x + 7, 0.4, b.z + 6 + i * 1.6, 0.05);
    },
    chapel(b) {                       // paladin hall
      patch(b.x - 3, b.z + 7, 10, 0xdfe6f2);
      const g = group(b.x, b.z, -0.5);
      add(g, box(9, 4.5, 7), 0xe4ddd0, 0, 2.25, 0, 0.015);
      for (const x of [-4.5, 4.5]) for (const z of [-3.5, 3.5]) {
        add(g, cyl(0.9, 1, 6.5, 10), 0xd9d0bd, x, 3.25, z, 0.04);
        add(g, cone(1.3, 1.8, 10), 0x4a7bd0, x, 7.4, z, 0.04);
      }
      gable(g, 9, 2.4, 7, 0x4a7bd0, 5.3);
      add(g, box(2.4, 3, 0.2), 0x8a5a3c, 0, 1.5, 3.55, 0.05);
      add(g, cyl(0.8, 0.8, 0.2, 20), 0xffd35a, 0, 4, 3.6, 0.1).rotation.x = Math.PI / 2;
      banner(b.x - 8, b.z + 9, 0x4a7bd0);
      banner(b.x - 1, b.z + 11, 0x4a7bd0);
    },
    tower(b) {                        // wizard
      patch(b.x + 6, b.z + 3, 7, 0xbda9e0);
      const g = group(b.x, b.z);
      add(g, cyl(3, 3.6, 9, 14), 0xd8cfe8, 0, 4.5, 0, 0.02);
      add(g, cyl(3.8, 3.8, 0.6, 14), 0x8a5a3c, 0, 9, 0, 0.03);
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
      gable(g, 7.8, 2, 6, 0x5a4652, 4.3);
      add(g, box(1.4, 4, 1.4), 0x6e625c, 2.4, 6, -2, 0.05);
      add(g, box(2.4, 1.8, 0.4), 0x2c2430, -1.4, 1, 1.6, 0.04);
      add(g, box(1.8, 1.1, 0.2), flat(0xff8a2a), -1.4, 0.8, 1.85);
      // anvil, barrel and weapon rack out front
      add(scene, box(0.6, 0.7, 0.6), 0x4a3b42, b.x - 5, 0.35, b.z + 2, 0.08);
      add(scene, box(1.5, 0.4, 0.7), 0x6a707c, b.x - 5, 0.9, b.z + 2, 0.08);
      add(scene, cyl(0.6, 0.6, 1.2, 12), 0x9a6a40, b.x - 4, 0.6, b.z - 3.4, 0.06);
      for (const dz of [-1.2, 0, 1.2]) add(scene, box(0.12, 2, 0.3), 0xc6d0da, b.x - 3.7, 1.2, b.z + 6 + dz * 0.6, 0.12);
    },
    shack(b) {
      const g = group(b.x, b.z, faceCentre(b.x, b.z));
      add(g, box(4.6, 2.6, 3.6), 0x6d5a52, 0, 1.3, 0, 0.025);
      add(g, box(5.4, 0.35, 4.6), 0x3f3448, 0, 2.95, 0, 0.03).rotation.x = 0.16;
      add(g, box(1.1, 1.7, 0.2), 0x2c2430, -0.8, 0.85, 1.85, 0.06);
      add(g, box(0.9, 0.7, 0.2), flat(0xffb13d), 1.3, 1.6, 1.85, 0.1);
    },
    crypt(b) {                        // warlock
      patch(b.x - 5, b.z - 2, 11, 0x5c4a78);
      const g = group(b.x, b.z, faceCentre(b.x, b.z));
      add(g, box(6, 3.4, 4.5), 0x4b4060, 0, 1.7, 0, 0.025);
      add(g, cone(4.4, 3.4, 4), 0x2e2442, 0, 5.1, 0, 0.03).rotation.y = Math.PI / 4;
      add(g, box(1.8, 2.4, 0.2), 0x1c1428, 0, 1.2, 2.3, 0.06);
      for (const x of [-2, 2]) add(g, ball(0.28), flat(0x8dff6a), x, 2.4, 2.4, 0.15);
    },
  };
  for (const b of BUILDINGS) builders[b.type](b);

  // ---- corner props ----
  // rogue corner: dim cobbles, a sewer mouth, crates and barrels
  patch(-23, 29, 13, 0x6c6470, 0.028);
  const sewer = group(-33, 33, Math.PI * 0.75);
  add(sewer, new THREE.TorusGeometry(1.7, 0.45, 8, 20), 0x7d776f, 0, 0.8, 0, 0.04);
  add(sewer, new THREE.CircleGeometry(1.5, 20), flat(0x161018), 0, 0.8, 0);
  for (const x of [-0.8, 0, 0.8]) add(sewer, cyl(0.08, 0.08, 2.6, 6), 0x3a3542, x, 0.8, 0.1);
  patch(-30.5, 30.5, 2.6, 0x5f9a6a, 0.035);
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
  stall(11, 14, 0xe05a6a);
  stall(-6, 20, 0x4a9ad8);
  for (const [x, z] of [[-9, -9], [9, -9], [-9, 9], [9, 9], [-4, -20], [4, -20], [-4, -34], [4, -34], [18, 5], [-20, 4]]) {
    add(scene, cyl(0.09, 0.14, 2.4, 8), 0x4a3b58, x, 1.2, z, 0.2);
    add(scene, ball(0.27), flat(0xffe08a), x, 2.6, z, 0.15);
    add(scene, cone(0.36, 0.3, 8), 0x4a3b58, x, 2.95, z);
  }

  // ---- townsfolk ----
  const npcs = NPCS.map(n => {
    const g = makeHero(n.kind);
    g.position.set(n.x, 0, n.z);
    g.rotation.y = 0;            // facing the camera
    g.traverse(o => { o.userData.npcId = n.id; });
    return g;
  });

  return { crystal, npcs };
}
