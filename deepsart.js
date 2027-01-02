// How the Ember Foundry and the Hollow Cathedral look: the Belfry's three round halls and bridges, one hung over a
// lake of molten iron among chimneys and great wheels, the other over a violet void among spires and coloured glass.
// The Starless Vault hangs in a night sky among crystal shards, the Sun King's tomb over a sea of sand.
// Pictures only; deeps.js and belfry.js decide what is solid.
'use strict';

function buildDeep({ THREE, scene, add, cyl, cone, box, flat, toonMaterial, glow, instanced, softPatches, canvasTexture, rand, choose, assets }, dungeon) {
  const TAU = Math.PI * 2, X = dungeon.start.x, look = dungeon.theme.floor, theme = dungeon.theme, forge = dungeon.id === 'foundry';
  const rooms = dungeon.order.map(id => BELL_ROOMS[id]);
  const style = theme.style || dungeon.id, abyss = style === 'abyss', tomb = style === 'tomb';
  // the colours of everything built of stone where there is no iron
  const C = {
    cathedral: { below: 0x0c0618, cliffA: 0x342a50, cliffB: 0x4a3e68, cap: 0xc8a860, pillar: 0xb4a4d8, rock: 0x322850, root: 0x221a3a, runner: 0x6a1a3a, pylon: 0x282040, lights: ['#9a5aff30', '#5ab0ff28', '#ff8ac828', '#ffd27a28'] },
    abyss: { below: 0x02030a, cliffA: 0x121a38, cliffB: 0x1c2a52, cap: 0x4ad0f0, pillar: 0x7aa8d8, rock: 0x161e3c, root: 0x0c1226, runner: 0x0e3a6a, pylon: 0x101834, lights: ['#40e0ff30', '#2a6aff28', '#a060ff24', '#ffffff18'] },
    tomb: { below: 0x5a3a10, cliffA: 0x8a6a34, cliffB: 0xa88448, cap: 0xffd860, pillar: 0xe8c078, rock: 0x7a5a2a, root: 0x4a3414, runner: 0x0e6a68, pylon: 0x6a4e22, lights: ['#ffd04030', '#20d0c024', '#ff902a24', '#ffffff1c'] },
  }[style] || {};
  const shine = (color, opacity, side = THREE.DoubleSide) =>
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side, blending: THREE.AdditiveBlending });
  const flatOn = (mesh, y) => { mesh.rotation.x = -Math.PI / 2; mesh.position.y = y; mesh.castShadow = false; return mesh; };

  // ---- painted floors ----
  function floor(motif) {
    return canvasTexture(1024, (g, s) => {
      const mid = s / 2;
      g.fillStyle = look.base; g.fillRect(0, 0, s, s);
      if (forge) {             // riveted iron plates
        for (let y = 0; y < s; y += 96) for (let x = (y / 96) % 2 ? -64 : 0; x < s; x += 128) {
          g.fillStyle = choose(look.stones); g.fillRect(x + 2, y + 2, 124, 92);
          g.strokeStyle = look.line; g.lineWidth = 4; g.strokeRect(x + 2, y + 2, 124, 92);
          g.fillStyle = '#9a7a6a';
          for (const [dx, dy] of [[12, 12], [116, 12], [12, 84], [116, 84]]) { g.beginPath(); g.arc(x + dx, y + dy, 4, 0, TAU); g.fill(); }
        }
        g.strokeStyle = look.glow + 'b0'; g.lineWidth = 2.5;          // heat showing through the seams
        for (let i = 0; i < 46; i++) {
          let x = rand(0, s), y = rand(0, s), a = rand(0, TAU);
          g.beginPath(); g.moveTo(x, y);
          for (let n = 0; n < 6; n++) { a += rand(-0.8, 0.8); x += Math.cos(a) * rand(8, 22); y += Math.sin(a) * rand(8, 22); g.lineTo(x, y); }
          g.stroke();
        }
      } else {                 // a chequered marble floor, set on the slant
        g.save(); g.translate(mid, mid); g.rotate(Math.PI / 4);
        for (let i = -12; i < 12; i++) for (let j = -12; j < 12; j++) {
          g.fillStyle = (i + j) % 2 ? choose(look.stones) : look.base; g.fillRect(i * 62, j * 62, 62, 62);
          g.strokeStyle = look.line; g.lineWidth = 2; g.strokeRect(i * 62, j * 62, 62, 62);
        }
        g.restore();
        for (let i = 0; i < 120; i++) {       // coloured light from the windows
          const x = rand(0, s), y = rand(0, s), r = rand(14, 60), light = g.createRadialGradient(x, y, 0, x, y, r);
          light.addColorStop(0, choose(C.lights)); light.addColorStop(1, '#00000000');
          g.fillStyle = light; g.fillRect(x - r, y - r, r * 2, r * 2);
        }
      }
      const circle = (r, width, color) => { g.beginPath(); g.arc(mid, mid, r, 0, TAU); g.lineWidth = width; g.strokeStyle = color; g.stroke(); };
      circle(mid - 14, 14, look.line); circle(mid - 14, 5, look.inlay);
      circle(mid * 0.55, 10, look.line); circle(mid * 0.55, 4, look.inlay);
      g.save(); g.translate(mid, mid); motif(g, mid); g.restore();
    });
  }
  const cog = (g, r, teeth) => {
    g.beginPath();
    for (let i = 0; i < teeth * 4; i++) { const a = i / (teeth * 4) * TAU, k = i % 4 < 2 ? r : r * 0.84; g.lineTo(Math.cos(a) * k, Math.sin(a) * k); }
    g.closePath(); g.stroke();
  };
  const star = (g, x, y, points, out, inn) => { g.beginPath(); for (let i = 0; i < points * 2; i++) { const a = i / (points * 2) * TAU - Math.PI / 2, k = i % 2 ? inn : out; g.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); } g.closePath(); };
  const ownMotifs = abyss ? [
    (g, mid) => {             // a whirlpool of light drawing inward
      g.strokeStyle = look.inlay; g.lineWidth = 6;
      for (let i = 0; i < 7; i++) { g.rotate(TAU / 7); g.beginPath(); for (let t = 0; t <= 1; t += 0.05) { const r = mid * (0.06 + t * 0.44), a = t * 2.4; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.stroke(); }
      g.fillStyle = '#000000d0'; g.beginPath(); g.arc(0, 0, mid * 0.1, 0, TAU); g.fill(); g.stroke();
    },
    (g, mid) => {             // a chart of the sky
      g.strokeStyle = look.inlay + 'b0'; g.fillStyle = '#ffffff'; g.lineWidth = 2;
      for (const r of [0.18, 0.3, 0.42]) { g.beginPath(); g.arc(0, 0, mid * r, 0, TAU); g.stroke(); }
      let x = mid * 0.4, y = 0;
      for (let i = 1; i <= 14; i++) { const a = i * 2.4, r = mid * (0.12 + (i * 5 % 7) * 0.05), nx = Math.cos(a) * r, ny = Math.sin(a) * r; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); star(g, nx, ny, 4, 14, 4); g.fill(); x = nx; y = ny; }
    },
    (g, mid) => {             // a crown broken apart
      g.strokeStyle = look.inlay; g.lineWidth = 9;
      for (let i = 0; i < 3; i++) { g.rotate(TAU / 3); g.beginPath(); g.moveTo(-mid * 0.16, -mid * 0.2); g.lineTo(-mid * 0.18, -mid * 0.44); g.lineTo(-mid * 0.07, -mid * 0.32); g.lineTo(0, -mid * 0.5); g.lineTo(mid * 0.07, -mid * 0.32); g.lineTo(mid * 0.18, -mid * 0.44); g.lineTo(mid * 0.16, -mid * 0.2); g.closePath(); g.stroke(); }
      star(g, 0, 0, 8, mid * 0.16, mid * 0.06); g.stroke();
    },
  ] : tomb ? [
    (g, mid) => {             // a scarab with its wings spread
      g.fillStyle = '#128a80'; g.strokeStyle = look.inlay; g.lineWidth = 7;
      for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(s * mid * 0.08, 0); g.quadraticCurveTo(s * mid * 0.28, -mid * (0.06 + i * 0.05), s * mid * (0.5 - i * 0.03), -mid * (0.02 + i * 0.07)); g.stroke(); }
      g.beginPath(); g.ellipse(0, mid * 0.04, mid * 0.11, mid * 0.17, 0, 0, TAU); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(0, -mid * 0.12); g.lineTo(0, mid * 0.2); g.stroke();
      g.beginPath(); g.arc(0, -mid * 0.22, mid * 0.07, 0, TAU); g.stroke();
    },
    (g, mid) => {             // a great eye
      g.strokeStyle = look.inlay; g.lineWidth = 11;
      g.beginPath(); g.moveTo(-mid * 0.42, 0); g.quadraticCurveTo(0, -mid * 0.3, mid * 0.42, 0); g.quadraticCurveTo(0, mid * 0.22, -mid * 0.42, 0); g.stroke();
      g.fillStyle = '#128a80'; g.beginPath(); g.arc(0, -mid * 0.02, mid * 0.12, 0, TAU); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(-mid * 0.05, mid * 0.13); g.lineTo(-mid * 0.1, mid * 0.36); g.moveTo(mid * 0.1, mid * 0.12); g.quadraticCurveTo(mid * 0.22, mid * 0.4, mid * 0.4, mid * 0.28); g.stroke();
    },
    (g, mid) => {             // the sun and its rays
      g.fillStyle = look.inlay; for (let i = 0; i < 24; i++) { g.rotate(TAU / 24); g.beginPath(); g.moveTo(-9, mid * 0.2); g.lineTo(0, mid * (i % 2 ? 0.38 : 0.52)); g.lineTo(9, mid * 0.2); g.fill(); }
      g.beginPath(); g.arc(0, 0, mid * 0.18, 0, TAU); g.fill(); g.fillStyle = '#c86a10'; g.beginPath(); g.arc(0, 0, mid * 0.12, 0, TAU); g.fill();
    },
  ] : null;
  const motifs = ownMotifs || (forge ? [
    (g, mid) => { g.strokeStyle = look.inlay; g.lineWidth = 8; cog(g, mid * 0.42, 14); cog(g, mid * 0.2, 8); },
    (g, mid) => {
      g.strokeStyle = look.inlay; g.lineWidth = 7;
      for (let i = 0; i < 12; i++) { g.rotate(TAU / 12); g.beginPath(); g.moveTo(mid * 0.08, 0); g.quadraticCurveTo(mid * 0.25, mid * 0.12, mid * 0.46, 0); g.stroke(); }
      g.fillStyle = look.glow + '90'; g.beginPath(); g.arc(0, 0, mid * 0.09, 0, TAU); g.fill();
    },
    (g, mid) => {             // a great coin
      g.strokeStyle = '#ffd060'; g.lineWidth = 12; g.beginPath(); g.arc(0, 0, mid * 0.36, 0, TAU); g.stroke();
      g.lineWidth = 6; g.beginPath(); g.arc(0, 0, mid * 0.28, 0, TAU); g.stroke();
      g.strokeRect(-mid * 0.09, -mid * 0.09, mid * 0.18, mid * 0.18);
    },
  ] : [
    (g, mid) => {             // notes running round a stave
      g.strokeStyle = look.inlay; g.fillStyle = look.inlay; g.lineWidth = 3;
      for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(0, 0, mid * (0.24 + i * 0.035), 0, TAU); g.stroke(); }
      for (let i = 0; i < 18; i++) { g.rotate(TAU / 18); const y = mid * (0.24 + (i * 7 % 5) * 0.035); g.beginPath(); g.ellipse(0, y, 12, 8, -0.4, 0, TAU); g.fill(); g.fillRect(9, y - 44, 4, 44); }
    },
    (g, mid) => {             // a pair of keys crossed
      g.strokeStyle = look.inlay; g.lineWidth = 14;
      for (const side of [-1, 1]) {
        g.save(); g.rotate(side * Math.PI / 4);
        g.beginPath(); g.moveTo(0, -mid * 0.3); g.lineTo(0, mid * 0.3); g.moveTo(0, mid * 0.26); g.lineTo(side * 40, mid * 0.26); g.moveTo(0, mid * 0.2); g.lineTo(side * 30, mid * 0.2); g.stroke();
        g.beginPath(); g.arc(0, -mid * 0.36, mid * 0.07, 0, TAU); g.stroke();
        g.restore();
      }
    },
    (g, mid) => {             // a rose window laid in the floor
      for (let i = 0; i < 12; i++) {
        g.rotate(TAU / 12);
        g.fillStyle = ['#7a3ad0', '#2a6ac0', '#b03a80'][i % 3] + 'c0'; g.strokeStyle = look.inlay; g.lineWidth = 5;
        g.beginPath(); g.moveTo(0, mid * 0.08); g.quadraticCurveTo(mid * 0.16, mid * 0.28, 0, mid * 0.5); g.quadraticCurveTo(-mid * 0.16, mid * 0.28, 0, mid * 0.08); g.fill(); g.stroke();
      }
    },
  ]);
  function disc(inner, outer, whole, map, x, z, y) {
    const geo = new THREE.RingGeometry(inner, outer, 96, 8), at = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < at.count; i++) uv.setXY(i, at.getX(i) / whole / 2 + 0.5, at.getY(i) / whole / 2 + 0.5);
    const mesh = new THREE.Mesh(geo, toonMaterial({ map }));
    flatOn(mesh, y); mesh.position.x = x; mesh.position.z = z; mesh.receiveShadow = true;
    return mesh;
  }

  // ---- far below ----
  const below = add(scene, new THREE.CircleGeometry(520, 48), flat(forge ? 0x2a0a02 : C.below), X, -46, 0);
  below.rotation.x = -Math.PI / 2; below.castShadow = false;
  const mist = (count, small, big) => Array.from({ length: count }, () => ({ x: X + rand(-170, 170), z: rand(-220, 190), s: rand(small, big), stretch: rand(0.5, 1), r: rand(0, 6) }));
  softPatches(mist(90, 20, 55), theme.deep, forge ? 0.55 : 0.3, -34);
  softPatches(mist(60, 12, 38), theme.impact, forge ? 0.2 : 0.14, -22);
  mist(40, 6, 20).forEach(p => glow(scene, theme.fire, p.s * 1.6, p.x, -40, p.z, forge ? 0.35 : 0.16));

  // rocks (or spires) all round, taller further off
  const cliffs = [], caps = [];
  for (let i = 0; i < 150; i++) {
    const a = i / 150 * TAU + rand(-0.03, 0.03), far = rand(1, 1.45);
    const x = X + Math.cos(a) * 105 * far, z = -10 + Math.sin(a) * 185 * far;
    const h = rand(34, 62) * (z > 120 ? 0.55 : 1) * far, r = forge ? rand(8, 18) : rand(3, 8);
    cliffs.push({ x, y: -46 + h / 2, z, sx: r, sy: h, r: rand(0, 6) });
    caps.push({ x, y: -46 + h * (forge ? 0.5 : 0.94), z, sx: forge ? r * 0.56 : r * 0.3, sy: forge ? 1.4 : h * 0.2, r: cliffs[i].r });
  }
  instanced(forge ? cyl(0.55, 1, 1, 7) : cone(1, 1, 4), forge ? 0x2a1c1a : C.cliffA, cliffs.filter((_, i) => i % 2), { shadow: false });
  instanced(forge ? cyl(0.45, 1, 1, 6) : cyl(0.55, 0.8, 1, 8), forge ? 0x3a2622 : C.cliffB, cliffs.filter((_, i) => !(i % 2)), { shadow: false });
  instanced(forge ? cyl(1, 1, 1, 7) : cone(1, 1, 8), forge ? 0x8a2a0a : C.cap, caps, { shadow: false });

  const pillar = (x, z, scale, y = 0) => {
    const model = assets.portal.pillar_decorated.clone();
    model.material = toonMaterial({ map: model.material.map, color: forge ? 0xb87a62 : C.pillar });
    model.position.set(x, y, z); model.scale.setScalar(scale);
    model.castShadow = model.receiveShadow = true;
    scene.add(model);
  };

  // ---- the halls ----
  const rubble = [], lastRoom = rooms[2];
  rooms.forEach((room, n) => {
    const map = floor(motifs[n]);
    const whole = room.r + 1.6, falls = n === 2, core = falls ? 23 : whole;
    scene.add(disc(0.01, core, whole, map, room.x, room.z, 0));
    const rock = add(scene, cyl(core, core * 0.45, 24, 36), forge ? 0x35221e : C.rock, room.x, -12.06, room.z);
    rock.castShadow = false;
    add(scene, cyl(core * 0.45, 1, 18, 18), forge ? 0x241614 : C.root, room.x, -33, room.z).castShadow = false;
    add(scene, cyl(core + 0.15, core + 0.15, 1.1, 72), theme.cap, room.x, -0.62, room.z).castShadow = false;
    if (falls) {
      // the outer floor, in eighteen wedges that drop one after another
      for (let i = 0; i < 18; i++) {
        const piece = new THREE.Group(); piece.position.set(room.x, 0, room.z); scene.add(piece);
        const from = i * TAU / 18;
        const geo = new THREE.RingGeometry(core, whole, 6, 2, from, TAU / 18), at = geo.attributes.position, uv = geo.attributes.uv;
        for (let k = 0; k < at.count; k++) uv.setXY(k, at.getX(k) / whole / 2 + 0.5, at.getY(k) / whole / 2 + 0.5);
        const top = new THREE.Mesh(geo, toonMaterial({ map })); flatOn(top, 0); top.receiveShadow = true; piece.add(top);
        add(piece, new THREE.CylinderGeometry(whole, whole * 0.86, 5, 6, 1, true, Math.PI / 2 + from, TAU / 18),
          toonMaterial({ color: theme.wall, side: THREE.DoubleSide }), 0, -2.55, 0).castShadow = false;
        rubble.push({ piece, delay: rand(0, 1.2), tilt: rand(-0.5, 0.5) });
      }
      const seam = new THREE.Mesh(new THREE.RingGeometry(core - 0.25, core + 0.1, 96), shine(theme.impact, 0.55));
      flatOn(seam, 0.05); seam.position.set(room.x, 0.05, room.z); scene.add(seam);
    }
  });

  // along every edge you cannot pass: low on the side the camera looks over, tall on the far side
  const blocks = [], tops = [], tall = [], points = [];
  for (const [x1, z1, x2, z2] of BELFRY_WALLS.filter(w => Math.abs(w[0] - X) < 100)) {
    const length = Math.hypot(x2 - x1, z2 - z1), count = Math.ceil(length / 1.8);
    const mx = (x1 + x2) / 2, mz = (z1 + z2) / 2;
    const room = rooms.find(r => Math.abs(Math.hypot(mx - r.x, mz - r.z) - r.r) < 1.5);
    const back = room && mz < room.z - 10;
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count, x = x1 + (x2 - x1) * t, z = z1 + (z2 - z1) * t;
      const out = room ? { x: (x - room.x) / room.r, z: (z - room.z) / room.r } : { x: Math.sign(x - X), z: 0 };
      const px = x + out.x * 0.9, pz = z + out.z * 0.9;
      if (back && rand(0, 1) < 0.4) {
        const h = rand(3.5, 8);
        tall.push({ x: px + out.x * 0.6, y: h / 2 - 0.4, z: pz + out.z * 0.6, sx: rand(0.6, 1.1), sy: h, r: forge ? rand(0, 6) : Math.PI / 4 });
        points.push({ x: px + out.x * 0.6, y: h + 0.3, z: pz + out.z * 0.6, sx: 0.9, sy: forge ? 0.7 : 2.2, r: tall[tall.length - 1].r });
      } else {
        const h = rand(0.8, 1.2), w = rand(0.8, 1);
        blocks.push({ x: px, y: h / 2 - 0.1, z: pz, sx: w, sy: h, r: Math.atan2(out.x, out.z) });
        tops.push({ x: px, y: h - 0.04, z: pz, sx: w * 1.1, sy: 0.18, r: Math.atan2(out.x, out.z) });
      }
    }
  }
  instanced(forge ? cyl(0.9, 1.1, 1, 8) : cyl(0.8, 1, 1, 4), theme.wall, tall);
  instanced(forge ? cyl(1.2, 1.2, 1, 8) : cone(1, 1, 4), forge ? 0x6a3a20 : theme.cap, points, { shadow: false });
  instanced(box(1.7, 1, 1.4), theme.wall, blocks);
  instanced(box(1.8, 1, 1.5), theme.cap, tops, { shadow: false });
  tall.filter((_, i) => i % 5 === 0).forEach(s => glow(scene, theme.fire, 3.6, s.x, s.sy + 1, s.z, 0.4));

  // ---- the bridges ----
  const paving = floor(() => {});
  paving.wrapS = paving.wrapT = THREE.RepeatWrapping;
  for (const [a, b] of BRIDGES) {
    const south = Math.max(a, b), north = Math.min(a, b), length = south - north, mid = (south + north) / 2;
    const top = new THREE.Mesh(new THREE.PlaneGeometry(DOOR_HALF * 2 + 1.6, length + 3), toonMaterial({ map: paving }));
    flatOn(top, -0.04); top.position.set(X, -0.04, mid); top.receiveShadow = true; scene.add(top);
    const runner = new THREE.Mesh(new THREE.PlaneGeometry(6, length + 3), toonMaterial({ color: forge ? 0x5a2a18 : C.runner, transparent: true, opacity: 0.8 }));
    flatOn(runner, 0.0); runner.position.set(X, 0.0, mid); scene.add(runner);
    for (const side of [-1, 1]) add(scene, box(0.25, 0.08, length + 3), theme.cap, X + side * 3.2, 0.02, mid);
    add(scene, box(DOOR_HALF * 2, 2.4, length), theme.wall, X, -1.3, mid).castShadow = false;
    for (let z = north + 5; z < south - 3; z += 12) add(scene, cyl(3.5, 1.2, 20, 8), forge ? 0x2a1a18 : C.pylon, X, -12, z).castShadow = false;
    for (let z = north + 3; z < south; z += 11) {
      for (const side of [-1, 1]) {       // braziers over the iron, candelabra over the marble
        const x = X + side * (DOOR_HALF + 1);
        add(scene, cyl(0.22, 0.32, 3.4, 6), 0x241c26, x, 1.7, z);
        if (forge) {
          add(scene, cyl(0.7, 0.4, 0.6, 8), 0x3a2a24, x, 3.7, z);
          add(scene, cone(0.45, 1.1, 5), flat(0xffa030), x, 4.5, z);
        } else {
          add(scene, box(1.5, 0.14, 0.14), theme.cap, x, 3.4, z);
          for (const k of [-0.65, 0, 0.65]) { add(scene, cyl(0.09, 0.09, 0.6, 6), 0xf0e8d8, x + k, 3.75 + (k ? 0 : 0.3), z); add(scene, cone(0.09, 0.28, 5), flat(0xffd27a), x + k, 4.2 + (k ? 0 : 0.3), z); }
        }
        glow(scene, theme.fire, 3.6, x, 4.3, z, 0.5);
      }
    }
  }

  // great pillars at every doorway
  rooms.forEach((room, n) => {
    for (const side of [1, -1]) {
      if (n === 2 && side < 0) continue;
      for (const x of [-DOOR_HALF - 2.4, DOOR_HALF + 2.4]) {
        pillar(X + x, doorZ(room, side), 2.1);
        add(scene, cone(1.6, forge ? 1.6 : 3.4, 4), theme.cap, X + x, forge ? 9.2 : 10, doorZ(room, side));
        glow(scene, theme.fire, 6, X + x, forge ? 10.6 : 12.2, doorZ(room, side), 0.6);
      }
    }
  });

  // ---- what is particular to each ----
  const turning = [], floating = [], flicker = [];
  const group = (x, y, z, yaw = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = yaw; scene.add(g); return g; };
  if (forge) {
    const wheel = (x, y, z, r, speed, yaw = 0) => {
      const g = group(x, y, z, yaw), spin = new THREE.Group(); g.add(spin);
      add(spin, new THREE.TorusGeometry(r, r * 0.1, 6, 28), 0x8a5a2a, 0, 0, 0);
      for (let i = 0; i < 16; i++) { const a = i * TAU / 16, t = add(spin, box(r * 0.2, r * 0.18, r * 0.16), 0x8a5a2a, Math.cos(a) * r * 1.14, Math.sin(a) * r * 1.14, 0); t.rotation.z = a; }
      for (let i = 0; i < 3; i++) add(spin, box(r * 2, r * 0.13, r * 0.1), 0x6a4020, 0, 0, 0).rotation.z = i * Math.PI / 3;
      add(spin, cyl(r * 0.2, r * 0.2, r * 0.3, 10), 0x3a2a24, 0, 0, 0).rotation.x = Math.PI / 2;
      turning.push({ spin, speed });
    };
    rooms.forEach((room, n) => {
      for (const side of [-1, 1]) {
        wheel(room.x + side * (room.r + 9), 5, room.z - 8, 8 - n, side * 0.25, side * -0.7);
        wheel(room.x + side * (room.r + 6), -2, room.z + 4, 4, -side * 0.5, side * -1);
        // a chimney with its fire showing
        const x = room.x + side * (room.r + 13), z = room.z - 26;
        add(scene, cyl(3, 4.4, 64, 10), 0x5a2e22, x, -4, z);
        for (const y of [8, 18, 27]) add(scene, cyl(3.6, 3.6, 1, 10), 0x2a1c1a, x, y, z);
        add(scene, cyl(2.4, 2.4, 0.4, 10), flat(0xffa030), x, 28.3, z);
        flicker.push(glow(scene, 0xff6a10, 18, x, 31, z, 0.7));
      }
      // ladles of molten iron hung behind the hall
      for (const k of [-0.45, 0.45]) {
        const x = room.x + Math.sin(k) * (room.r + 8), z = room.z - Math.cos(k) * (room.r + 8);
        add(scene, cyl(0.18, 0.18, 24, 6), 0x2a2224, x, 17, z);
        add(scene, cyl(2.6, 1.9, 3.2, 12), 0x3a2a26, x, 5, z);
        add(scene, cyl(2.4, 2.4, 0.3, 12), flat(0xffb040), x, 6.7, z);
        flicker.push(glow(scene, 0xff8a20, 9, x, 7.4, z, 0.65));
        add(scene, cyl(0.25, 0.5, 40, 6), flat(0xff7a10), x, -17, z).castShadow = false;
      }
    });
    wheel(X, 14, lastRoom.z - lastRoom.r - 16, 15, 0.08);
  } else if (abyss) {
    const crystal = (x, y, z, s, color) => {
      const c = group(x, y, z, rand(0, 6));
      add(c, new THREE.OctahedronGeometry(1), flat(color), 0, 0, 0).scale.set(s * 0.45, s * 1.5, s * 0.45);
      const shell = add(c, new THREE.OctahedronGeometry(1), shine(color, 0.3), 0, 0, 0); shell.scale.set(s * 0.7, s * 2, s * 0.7); shell.castShadow = false;
      glow(c, color, s * 4, 0, 0, 0, 0.35);
      floating.push({ g: c, y, phase: rand(0, 6) });
    };
    // stars, far below and all about
    for (let i = 0; i < 260; i++) glow(scene, choose([0xffffff, 0x80e8ff, 0xb090ff]), rand(0.6, 2.4), X + rand(-180, 180), rand(-42, -8), rand(-230, 190), 0.8);
    rooms.forEach((room, n) => {
      for (let i = -4; i <= 4; i++) {
        if (Math.abs(i) < 1 && n < 2) continue;
        const a = Math.PI * 1.5 + i * 0.25, r = room.r + rand(7, 13);
        crystal(room.x + Math.cos(a) * r, rand(3, 11), room.z + Math.sin(a) * r, rand(1.2, 3), [0x40d0ff, 0x5a7aff, 0x9a6aff][(i + 4 + n) % 3]);
      }
      for (let i = 0; i < 18; i++) { const a = rand(0, TAU), r = room.r + rand(4, 14); crystal(room.x + Math.cos(a) * r, rand(-14, 0), room.z + Math.sin(a) * r, rand(0.5, 1.3), 0x60e8ff); }
    });
    // the orrery: great rings turning about a dead sun, behind the last hall and beside the second
    const orrery = (x, y, z, size) => {
      add(scene, new THREE.SphereGeometry(size * 0.28, 24, 16), flat(0x05060c), x, y, z).castShadow = false;
      glow(scene, 0x40c0ff, size * 1.6, x, y, z, 0.45);
      [1, 0.75, 0.52].forEach((k, i) => {
        const g = group(x, y, z, i * 1.1), spin = new THREE.Group(); g.add(spin); g.rotation.x = 0.5 - i * 0.45;
        add(spin, new THREE.TorusGeometry(size * k, size * 0.018, 6, 64), C.cap, 0, 0, 0).castShadow = false;
        add(spin, new THREE.SphereGeometry(size * 0.06, 12, 8), flat([0xffffff, 0x80f0ff, 0xc090ff][i]), size * k, 0, 0);
        turning.push({ spin, speed: 0.12 * (i + 1) * (i % 2 ? -1 : 1) });
      });
    };
    orrery(X, 16, lastRoom.z - lastRoom.r - 18, 17);
    for (const side of [-1, 1]) orrery(rooms[1].x + side * (rooms[1].r + 16), 6, rooms[1].z - 6, 8);
  } else if (tomb) {
    const gold = 0xffd860, stone = 0xc8a464;
    const obelisk = (x, z, h) => {
      add(scene, box(4, 2, 4), 0x9a7a42, x, -1, z);
      add(scene, cyl(0.9, 1.5, h, 4), stone, x, h / 2, z).rotation.y = Math.PI / 4;
      add(scene, cone(1.3, 2.4, 4), gold, x, h + 1.2, z).rotation.y = Math.PI / 4;
      for (let y = 3; y < h - 2; y += 2.4) add(scene, box(1.2, 0.3, 2.4 - y / h), 0x128a80, x, y, z);
      flicker.push(glow(scene, 0xffc840, 7, x, h + 2.4, z, 0.6));
    };
    rooms.forEach((room, n) => {
      for (const side of [-1, 1]) {
        obelisk(room.x + side * (room.r + 7), room.z - 10, 15 + n * 2);
        obelisk(room.x + side * (room.r + 5), room.z + 12, 9);
        // sand pouring off into the dark
        const x = room.x + side * (room.r + 12), z = room.z - 24;
        add(scene, box(6, 3, 5), stone, x, 9, z);
        const fall = add(scene, cyl(1, 2.2, 46, 10), shine(0xe8b040, 0.4), x, -15, z + 2); fall.castShadow = false;
        flicker.push(glow(scene, 0xe8a030, 8, x, 8, z + 3, 0.4));
      }
      for (let i = 0; i < 14; i++) {      // lamps of oil beyond the walls
        const a = rand(0, TAU), r = room.r + rand(3, 8), c = group(room.x + Math.cos(a) * r, rand(2, 7), room.z + Math.sin(a) * r);
        add(c, cyl(0.35, 0.2, 0.3, 8), gold, 0, 0, 0);
        add(c, cone(0.16, 0.6, 5), flat(0xffa030), 0, 0.45, 0);
        glow(c, 0xffb040, 2.4, 0, 0.5, 0, 0.6);
        floating.push({ g: c, y: c.position.y, phase: rand(0, 6) });
      }
    });
    // pyramids on the far sand
    for (const [x, z, s] of [[-75, -150, 34], [40, -185, 48], [95, -90, 26], [-100, -40, 30]]) {
      add(scene, cone(s, s * 1.15, 4), 0xa88444, X + x, -46 + s * 0.57, z).rotation.y = Math.PI / 4;
      add(scene, cone(s * 0.18, s * 0.2, 4), gold, X + x, -46 + s * 1.06, z).rotation.y = Math.PI / 4;
    }
    // the sun itself, set in the dark behind the king
    const sun = group(lastRoom.x, 20, lastRoom.z - lastRoom.r - 14), spin = new THREE.Group(); sun.add(spin);
    add(sun, new THREE.CircleGeometry(6, 48), shine(0xffd860, 0.85), 0, 0, 0).castShadow = false;
    for (let i = 0; i < 24; i++) {
      const long = i % 2 ? 4 : 7, a = i * TAU / 24;
      const ray = add(spin, cone(0.9, long, 4), gold, Math.cos(a) * (8 + long / 2), Math.sin(a) * (8 + long / 2), 0); ray.rotation.z = a - Math.PI / 2; ray.castShadow = false;
    }
    for (const r of [6.4, 7.8]) add(sun, new THREE.TorusGeometry(r, 0.4, 8, 64), gold, 0, 0, 0.2).castShadow = false;
    glow(sun, 0xffc040, 42, 0, 0, 1, 0.5);
    turning.push({ spin, speed: 0.07 });
  } else {
    const arch = (x, y, z, yaw, w, h, glass) => {
      const g = group(x, y, z, yaw);
      for (const s of [-1, 1]) { add(g, box(1.4, h + 6, 1.6), theme.wall, s * w / 2, h / 2, 0); add(g, cone(1.1, 3.4, 4), theme.cap, s * w / 2, h + 5, 0); }
      const pane = add(g, new THREE.PlaneGeometry(w - 1.2, h), shine(glass, 0.55), 0, h / 2 + 3, 0);
      pane.castShadow = false;
      // a pointed head: two leaning stones
      for (const s of [-1, 1]) add(g, box(w * 0.68, 0.9, 1.2), theme.wall, s * w / 4, h + 3.4 + w * 0.2, 0).rotation.z = -s * 0.7;
      add(g, box(0.25, h, 0.3), theme.wall, 0, h / 2 + 3, 0.1);
      for (let i = 1; i < 4; i++) add(g, box(w - 1.2, 0.2, 0.3), theme.wall, 0, 3 + i * h / 4, 0.1);
      glow(g, glass, 10, 0, h / 2 + 3, 1, 0.3);
    };
    rooms.forEach((room, n) => {
      for (let i = -3; i <= 3; i++) {
        if (Math.abs(i) < 1 && n < 2) continue;       // the bridge leaves through here
        const a = Math.PI * 1.5 + i * 0.27, r = room.r + 9;
        arch(room.x + Math.cos(a) * r, -4, room.z + Math.sin(a) * r, -a - Math.PI / 2, 5.6, 15 - Math.abs(i) * 1.4, [0x7a4aff, 0x3a8aff, 0xd04a9a][(i + 3 + n) % 3]);
      }
      for (let i = 0; i < 26; i++) {      // candles hanging in the air beyond the walls
        const a = rand(0, TAU), r = room.r + rand(3, 10), c = group(room.x + Math.cos(a) * r, rand(2, 9), room.z + Math.sin(a) * r);
        add(c, cyl(0.1, 0.1, 0.7, 6), 0xf0e8d8, 0, 0, 0);
        add(c, cone(0.1, 0.32, 5), flat(0xffd27a), 0, 0.52, 0);
        glow(c, 0xffb860, 1.8, 0, 0.55, 0, 0.6);
        floating.push({ g: c, y: c.position.y, phase: rand(0, 6) });
      }
    });
    // organ pipes behind the choir
    const loft = rooms[0];
    for (const side of [-1, 1]) for (let i = 0; i < 8; i++) {
      const x = loft.x + side * (DOOR_HALF + 5 + i * 1.7), z = loft.z - Math.sqrt(Math.max(0, (loft.r + 5) ** 2 - (DOOR_HALF + 5 + i * 1.7) ** 2)), h = 16 - i * 1.4;
      add(scene, cyl(0.65, 0.65, h, 10), 0xc8a860, x, h / 2 - 1, z);
      add(scene, box(0.7, 0.9, 0.3), 0x1a1228, x, 2.4, z + 0.6);
    }
    // the rose window over the nave
    const rose = group(lastRoom.x, 20, lastRoom.z - lastRoom.r - 12);
    for (let i = 0; i < 12; i++) {
      const petal = add(rose, new THREE.CircleGeometry(2.6, 16), shine([0x7a4aff, 0x3a8aff, 0xd04a9a][i % 3], 0.65), Math.cos(i * TAU / 12) * 7, Math.sin(i * TAU / 12) * 7, 0);
      petal.castShadow = false;
      add(rose, box(9, 0.35, 0.5), theme.wall, Math.cos(i * TAU / 12) * 5.2, Math.sin(i * TAU / 12) * 5.2, 0.1).rotation.z = i * TAU / 12;
    }
    for (const r of [4, 10.2]) add(rose, new THREE.TorusGeometry(r, 0.55, 8, 48), theme.cap, 0, 0, 0.2);
    add(rose, new THREE.CircleGeometry(3.4, 24), shine(0xffe8b0, 0.7), 0, 0, 0);
    glow(rose, 0x9a6aff, 30, 0, 0, 1, 0.4);
  }

  for (const mark of CHECKPOINTS.filter(k => k.x === X)) {
    const ring = add(scene, new THREE.TorusGeometry(2.4, 0.18, 8, 6), flat(theme.impact), mark.x, 0.15, mark.z);
    ring.rotation.x = Math.PI / 2;
    glow(scene, theme.fire, 5, mark.x, 1.2, mark.z, 0.4);
  }

  // ---- what moves: wheels or candles, and the falling floor ----
  let fallen = 0, last = 0;
  return function update(time, state = {}) {
    const dt = Math.min(0.1, Math.max(0, time - last)); last = time;
    for (const w of turning) w.spin.rotation.z = time * w.speed;
    for (const f of floating) f.g.position.y = f.y + Math.sin(time * 0.8 + f.phase) * 0.35;
    flicker.forEach((f, i) => f?.scale && f.scale.setScalar((f.userData.size ||= f.scale.x) * (1 + Math.sin(time * 7 + i * 2.3) * 0.07)));
    fallen = state.collapsed ? fallen + dt : 0;
    for (const r of rubble) {
      const t = Math.max(0, fallen - r.delay);
      r.piece.position.y = -9 * t * t;
      r.piece.rotation.x = r.tilt * t * 0.25;
      r.piece.visible = r.piece.position.y > -60;
    }
  };
}
