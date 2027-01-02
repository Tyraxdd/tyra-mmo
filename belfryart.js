// How the Frozen Belfry looks: three great round halls of old stone over a glacier's chasm, joined by broad bridges,
// with ice cliffs and a drowned tower round them. Pictures only; belfry.js decides what is solid.
'use strict';

function buildBelfry({ THREE, scene, add, cyl, cone, box, flat, toonMaterial, glow, instanced, softPatches, canvasTexture, rand, choose, assets }) {
  const TAU = Math.PI * 2, X = BELFRY.x;
  const shine = (color, opacity, side = THREE.DoubleSide) =>
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side, blending: THREE.AdditiveBlending });
  const flatOn = (mesh, y) => { mesh.rotation.x = -Math.PI / 2; mesh.position.y = y; mesh.castShadow = false; return mesh; };

  // ---- painted floors ----
  const COURT = { base: '#8fa8c4', stones: ['#a9c0da', '#98b0cc', '#b6cde4'], line: '#5d7492', inlay: '#e0a24a' };
  const GAOL = { base: '#4a5c78', stones: ['#5d7090', '#526584', '#67799a'], line: '#2c3850', inlay: '#7fd4ff' };
  const VAULT = { base: '#6c6a94', stones: ['#7f7cab', '#74719f', '#8a88b8'], line: '#3c3960', inlay: '#e8c878' };
  function floor(look, motif) {
    return canvasTexture(1024, (g, s) => {
      const mid = s / 2;
      g.fillStyle = look.base; g.fillRect(0, 0, s, s);
      // rings of cut stone
      for (let ring = 12; ring > 0; ring--) {
        const outer = mid * ring / 12, count = 6 + ring * 4, turn = rand(0, 1);
        for (let i = 0; i < count; i++) {
          const a = (i + turn) * TAU / count, b = a + TAU / count;
          g.beginPath(); g.arc(mid, mid, outer, a, b); g.arc(mid, mid, mid * (ring - 1) / 12, b, a, true); g.closePath();
          g.fillStyle = choose(look.stones); g.fill();
          g.strokeStyle = look.line; g.lineWidth = 3; g.stroke();
        }
      }
      // frost and snow lying in patches
      for (let i = 0; i < 260; i++) {
        const x = rand(0, s), y = rand(0, s), r = rand(12, 70), white = g.createRadialGradient(x, y, 0, x, y, r);
        white.addColorStop(0, '#f2f9ff55'); white.addColorStop(1, '#f2f9ff00');
        g.fillStyle = white; g.fillRect(x - r, y - r, r * 2, r * 2);
      }
      // cracks in the ice
      g.strokeStyle = '#dff2ff70'; g.lineWidth = 1.5;
      for (let i = 0; i < 70; i++) {
        let x = rand(0, s), y = rand(0, s), a = rand(0, TAU);
        g.beginPath(); g.moveTo(x, y);
        for (let n = 0; n < 7; n++) { a += rand(-0.7, 0.7); x += Math.cos(a) * rand(8, 24); y += Math.sin(a) * rand(8, 24); g.lineTo(x, y); }
        g.stroke();
      }
      const circle = (r, width, color) => { g.beginPath(); g.arc(mid, mid, r, 0, TAU); g.lineWidth = width; g.strokeStyle = color; g.stroke(); };
      circle(mid - 14, 14, look.line); circle(mid - 14, 5, look.inlay);
      circle(mid * 0.55, 10, look.line); circle(mid * 0.55, 4, look.inlay);
      g.save(); g.translate(mid, mid);
      motif(g, mid, look);
      g.restore();
    });
  }
  const motifs = {
    keeper(g, mid, look) {       // a sun of lantern light
      g.fillStyle = look.inlay + 'cc';
      for (let i = 0; i < 16; i++) {
        g.rotate(TAU / 16);
        g.beginPath(); g.moveTo(-14, mid * 0.13); g.lineTo(0, mid * (i % 2 ? 0.3 : 0.46)); g.lineTo(14, mid * 0.13); g.fill();
      }
      g.beginPath(); g.arc(0, 0, mid * 0.1, 0, TAU); g.fill();
    },
    warden(g, mid, look) {       // chains running to a great lock
      g.strokeStyle = '#1e2638'; g.lineWidth = 9;
      for (let i = 0; i < 8; i++) {
        g.rotate(TAU / 8);
        for (let y = mid * 0.14, n = 0; y < mid * 0.9; y += 30, n++) { g.beginPath(); g.ellipse(0, y, n % 2 ? 7 : 15, 22, 0, 0, TAU); g.stroke(); }
      }
      g.lineWidth = 12; g.strokeStyle = look.inlay;
      g.beginPath(); for (let i = 0; i <= 8; i++) g.lineTo(Math.cos(i * TAU / 8) * mid * 0.15, Math.sin(i * TAU / 8) * mid * 0.15); g.stroke();
    },
    wraith(g, mid, look) {       // the ringing of a bell, and twelve hours
      g.strokeStyle = look.inlay;
      for (let i = 1; i < 6; i++) { g.lineWidth = 7 - i; g.beginPath(); g.arc(0, 0, mid * 0.07 * i, 0, TAU); g.stroke(); }
      for (let i = 0; i < 12; i++) {
        g.rotate(TAU / 12);
        g.lineWidth = 5; g.beginPath(); g.moveTo(0, mid * 0.4); g.lineTo(0, mid * 0.5); g.stroke();
        g.fillStyle = look.inlay; g.beginPath(); g.moveTo(0, mid * 0.66); g.lineTo(13, mid * 0.72); g.lineTo(0, mid * 0.86); g.lineTo(-13, mid * 0.72); g.fill();
      }
    },
  };
  // a flat ring of floor that shares one picture across its whole hall
  function disc(inner, outer, whole, map, x, z, y) {
    const geo = new THREE.RingGeometry(inner, outer, 96, 8), at = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < at.count; i++) uv.setXY(i, at.getX(i) / whole / 2 + 0.5, at.getY(i) / whole / 2 + 0.5);
    const mesh = new THREE.Mesh(geo, toonMaterial({ map }));
    flatOn(mesh, y); mesh.position.x = x; mesh.position.z = z; mesh.receiveShadow = true;
    return mesh;
  }

  // the Belfry's own halls and walls: the later dungeons add theirs to the same lists
  const HALLS = ['keeper', 'warden', 'wraith'].map(id => [id, BELL_ROOMS[id]]);
  const WALLS = BELFRY_WALLS.filter(([x]) => Math.abs(x - X) < 500);

  // ---- the chasm ----
  const abyss = add(scene, new THREE.CircleGeometry(520, 48), flat(0x081326), X, -46, 0);
  abyss.rotation.x = -Math.PI / 2; abyss.castShadow = false;
  const mist = (count, small, big) => Array.from({ length: count }, () => ({ x: X + rand(-170, 170), z: rand(-220, 190), s: rand(small, big), stretch: rand(0.5, 1), r: rand(0, 6) }));
  softPatches(mist(90, 20, 55), 0x3d78b0, 0.32, -34);
  softPatches(mist(60, 12, 38), 0x9fd0f0, 0.16, -20);
  const rivers = mist(26, 6, 20);
  rivers.forEach(p => glow(scene, 0x2f9fd8, p.s * 1.6, p.x, -40, p.z, 0.22));

  // ice cliffs all round, taller further off
  const cliffs = [], caps = [];
  for (let i = 0; i < 150; i++) {
    const a = i / 150 * TAU + rand(-0.03, 0.03), far = rand(1, 1.45);
    const x = X + Math.cos(a) * 105 * far, z = -10 + Math.sin(a) * 185 * far;
    const h = rand(34, 62) * (z > 120 ? 0.55 : 1) * far, r = rand(8, 18);
    cliffs.push({ x, y: -46 + h / 2, z, sx: r, sy: h, r: rand(0, 6) });
    caps.push({ x, y: -46 + h * 0.86, z, sx: r * 0.3, sy: h * 0.29, r: cliffs[i].r });
  }
  instanced(cone(1, 1, 6), 0x2d5684, cliffs.filter((_, i) => i % 2), { shadow: false });
  instanced(cone(1, 1, 5), 0x3f709f, cliffs.filter((_, i) => !(i % 2)), { shadow: false });
  instanced(cone(1, 1, 6), 0xcfe6fa, caps, { shadow: false });

  // the drowned tower, far to the north
  const tower = new THREE.Group(); tower.position.set(X + 6, -46, -205); scene.add(tower);
  [[26, 44, 22], [20, 34, 61], [15, 26, 91]].forEach(([r, h, y]) => {
    add(tower, cyl(r * 0.9, r, h, 8), 0x2a3f62, 0, y, 0);
    add(tower, cyl(r * 1.06, r * 1.06, 2.4, 8), 0x49658c, 0, y + h / 2, 0);
    for (let i = -2; i <= 2; i++) {
      const a = i * 0.34, w = add(tower, box(2.4, 7, 0.4), flat(0xffd27a), Math.sin(a) * r * 0.95, y + 3, Math.cos(a) * r * 0.95);
      w.rotation.y = a;
      glow(tower, 0xffb347, 9, Math.sin(a) * r, y + 3, Math.cos(a) * r, 0.4);
    }
  });
  add(tower, cone(17, 34, 8), 0x1d3050, 0, 121, 0);
  add(tower, cone(6, 13, 8), 0xdcefff, 0, 134, 0);

  // ribbons of northern light
  const auroraTime = { value: 0 };
  const aurora = (y, z, width, color, phase) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, 46, 80, 1), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
      uniforms: { time: auroraTime, tint: { value: new THREE.Color(color) }, phase: { value: phase } },
      vertexShader: 'uniform float time; uniform float phase; varying vec2 vUv; void main() { vUv = uv; vec3 p = position; p.z += sin(uv.x * 14.0 + time * 0.3 + phase) * 16.0; p.y += sin(uv.x * 6.0 + time * 0.17 + phase) * 9.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }',
      fragmentShader: 'uniform float time; uniform vec3 tint; varying vec2 vUv; void main() { float folds = 0.6 + 0.4 * sin(vUv.x * 120.0 + sin(vUv.x * 23.0 + time * 0.4) * 5.0); float a = smoothstep(0.0, 0.18, vUv.y) * pow(1.0 - vUv.y, 1.6) * smoothstep(0.0, 0.15, vUv.x) * smoothstep(1.0, 0.85, vUv.x); gl_FragColor = vec4(tint, a * folds * 0.85); }',
    }));
    mesh.position.set(X, y, z); mesh.frustumCulled = false; scene.add(mesh);
  };
  aurora(74, -250, 330, 0x3fe0b0, 0);
  aurora(96, -265, 280, 0x6f8cff, 2);

  // ---- icicles, rim stones and spikes ----
  const icicles = [], spikes = [], blocks = [], snowcaps = [];
  const hang = (x, z, y) => { const h = rand(1.5, 6); icicles.push({ x, y: y - h / 2, z, sx: rand(0.3, 0.8), sy: h }); };

  // ---- the halls ----
  const pillar = (x, z, scale, y = 0, tint = 0xa9c8ea) => {
    const model = assets.portal.pillar_decorated.clone();
    model.material = toonMaterial({ map: model.material.map, color: tint });
    model.position.set(x, y, z); model.scale.setScalar(scale);
    model.castShadow = model.receiveShadow = true;
    scene.add(model);
  };
  const rubble = [];      // the part of the Bell Vault that can fall
  for (const [id, room] of HALLS) {
    const map = floor(id === 'keeper' ? COURT : id === 'warden' ? GAOL : VAULT, motifs[id]);
    const whole = room.r + 1.6, falls = id === 'wraith', core = falls ? 23 : whole;
    scene.add(disc(0.01, core, whole, map, room.x, room.z, 0));
    const rock = add(scene, cyl(core, core * 0.45, 24, 36), 0x2b3d5e, room.x, -12.06, room.z);
    rock.castShadow = false;
    add(scene, cyl(core * 0.45, 1, 18, 18), 0x1d2a46, room.x, -33, room.z).castShadow = false;
    const band = add(scene, cyl(core + 0.15, core + 0.15, 1.1, 72), falls ? 0x46456e : 0x58749a, room.x, -0.62, room.z);
    band.castShadow = false;
    for (let i = 0; i < 90; i++) { const a = rand(0, TAU); hang(room.x + Math.cos(a) * core, room.z + Math.sin(a) * core, -1); }
    if (falls) {
      // the outer floor, in eighteen wedges that drop one after another
      for (let i = 0; i < 18; i++) {
        const piece = new THREE.Group(); piece.position.set(room.x, 0, room.z); scene.add(piece);
        const from = i * TAU / 18;
        const geo = new THREE.RingGeometry(core, whole, 6, 2, from, TAU / 18), at = geo.attributes.position, uv = geo.attributes.uv;
        for (let n = 0; n < at.count; n++) uv.setXY(n, at.getX(n) / whole / 2 + 0.5, at.getY(n) / whole / 2 + 0.5);
        const top = new THREE.Mesh(geo, toonMaterial({ map })); flatOn(top, 0); top.receiveShadow = true; piece.add(top);
        add(piece, new THREE.CylinderGeometry(whole, whole * 0.86, 5, 6, 1, true, Math.PI / 2 + from, TAU / 18),
          toonMaterial({ color: 0x35395c, side: THREE.DoubleSide }), 0, -2.55, 0).castShadow = false;
        rubble.push({ piece, delay: rand(0, 1.2), tilt: rand(-0.5, 0.5) });
      }
      const seam = new THREE.Mesh(new THREE.RingGeometry(core - 0.25, core + 0.1, 96), shine(0x9fb4ff, 0.55));
      flatOn(seam, 0.05); seam.position.set(room.x, 0.05, room.z); scene.add(seam);
    }
  }

  // along every edge you cannot pass: low on the side the camera looks over, tall on the far side
  for (const [x1, z1, x2, z2] of WALLS) {
    const length = Math.hypot(x2 - x1, z2 - z1), count = Math.ceil(length / 1.8);
    const mx = (x1 + x2) / 2, mz = (z1 + z2) / 2;
    const room = HALLS.map(h => h[1]).find(r => Math.abs(Math.hypot(mx - r.x, mz - r.z) - r.r) < 1.5);
    const back = room && mz < room.z - 10;
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count, x = x1 + (x2 - x1) * t, z = z1 + (z2 - z1) * t;
      // a step outward, so nothing stands on the floor you walk
      const out = room ? { x: (x - room.x) / room.r, z: (z - room.z) / room.r } : { x: Math.sign(x - X), z: 0 };
      const px = x + out.x * 0.9, pz = z + out.z * 0.9;
      if (back && rand(0, 1) < 0.55) {
        const h = rand(3.5, 9);
        spikes.push({ x: px + out.x * 0.6, y: h / 2 - 0.4, z: pz + out.z * 0.6, sx: rand(0.8, 1.7), sy: h, r: rand(0, 6) });
      } else {
        const h = rand(0.7, 1.3), w = rand(0.75, 1);
        blocks.push({ x: px, y: h / 2 - 0.1, z: pz, sx: w, sy: h, r: rand(0, 6) });
        snowcaps.push({ x: px, y: h - 0.08, z: pz, sx: w * 0.92, sy: 0.22, r: blocks[blocks.length - 1].r });
      }
    }
  }

  // ---- the bridges ----
  const paving = floor(COURT, () => {});
  paving.wrapS = paving.wrapT = THREE.RepeatWrapping;
  paving.repeat.set(1, 1);
  for (const [a, b] of BRIDGES) {
    const south = Math.max(a, b), north = Math.min(a, b), length = south - north, mid = (south + north) / 2;
    const top = new THREE.Mesh(new THREE.PlaneGeometry(DOOR_HALF * 2 + 1.6, length + 3), toonMaterial({ map: paving, color: 0xc4d6ee }));
    flatOn(top, -0.04); top.position.set(X, -0.04, mid); top.receiveShadow = true; scene.add(top);
    const runner = new THREE.Mesh(new THREE.PlaneGeometry(6, length + 3), toonMaterial({ color: 0x2c4a7a, transparent: true, opacity: 0.75 }));
    flatOn(runner, 0.0); runner.position.set(X, 0.0, mid); scene.add(runner);
    for (const side of [-1, 1]) add(scene, box(0.25, 0.08, length + 3), 0xc89a4e, X + side * 3.2, 0.02, mid);
    add(scene, box(DOOR_HALF * 2, 2.4, length), 0x2b3d5e, X, -1.3, mid).castShadow = false;
    for (let z = north + 5; z < south - 3; z += 12) add(scene, cyl(3.5, 1.2, 20, 8), 0x223252, X, -12, z).castShadow = false;
    for (let i = 0; i < length * 1.6; i++) hang(X + choose([-1, 1]) * DOOR_HALF, rand(north, south), -1.4);
    for (let z = north + 3; z < south; z += 11) {
      for (const side of [-1, 1]) {
        const x = X + side * (DOOR_HALF + 1);
        add(scene, cyl(0.22, 0.32, 3.4, 6), 0x24344f, x, 1.7, z);
        add(scene, box(0.6, 0.75, 0.6), flat(0xffd27a), x, 3.7, z);
        add(scene, cone(0.62, 0.6, 4), 0x8a5f2a, x, 4.35, z);
        glow(scene, 0xffb347, 3.6, x, 3.7, z, 0.5);
      }
    }
  }

  // great pillars at every doorway
  for (const [, room] of HALLS) {
    for (const side of [1, -1]) {
      if (room === BELL_ROOMS.wraith && side < 0) continue;
      for (const x of [-DOOR_HALF - 2.4, DOOR_HALF + 2.4]) {
        pillar(X + x, doorZ(room, side), 2.1);
        add(scene, cone(1.6, 2.6, 4), 0x8a5f2a, X + x, 9.6, doorZ(room, side));
        glow(scene, 0x7fd4ff, 6, X + x, 11.4, doorZ(room, side), 0.6);
      }
    }
  }

  // ---- Lantern Court: three great lamps, one of them burning ----
  const lamps = LAMPS.map(l => {
    add(scene, cyl(1.5, 1.9, 0.5, 8), 0x33425f, l.x, 0.2, l.z);
    add(scene, cyl(0.28, 0.42, 6, 8), 0x24304a, l.x, 3.2, l.z);
    const flame = add(scene, new THREE.OctahedronGeometry(0.85), flat(0x35527a), l.x, 7.1, l.z);
    flame.castShadow = false;
    for (let i = 0; i < 4; i++) add(scene, cyl(0.08, 0.08, 2.2, 5), 0x8a5f2a, l.x + Math.cos(i * TAU / 4) * 1, 7.1, l.z + Math.sin(i * TAU / 4) * 1);
    add(scene, cone(1.5, 1.3, 4), 0x8a5f2a, l.x, 8.8, l.z);
    add(scene, cyl(1.15, 0.7, 0.35, 8), 0x8a5f2a, l.x, 5.9, l.z);
    const lit = new THREE.Group(); lit.position.set(l.x, 0, l.z); scene.add(lit);
    glow(lit, 0xffb347, 10, 0, 7.1, 0, 0.75);
    glow(lit, 0xffd27a, 4, 0, 7.1, 0, 0.9);
    const warm = new THREE.Mesh(new THREE.CircleGeometry(COLD.radius, 56), shine(0xff9a2a, 0.16)); flatOn(warm, 0.09); lit.add(warm);
    const rim = new THREE.Mesh(new THREE.RingGeometry(COLD.radius - 0.3, COLD.radius, 72), shine(0xffc45a, 0.8)); flatOn(rim, 0.1); lit.add(rim);
    lit.visible = false;
    return { flame, lit };
  });
  const court = BELL_ROOMS.keeper;
  for (let i = 0; i < 7; i++) {       // tall broken pillars at the back of the court
    const a = Math.PI * (1.13 + i * 0.123);
    if (Math.abs(Math.cos(a)) * court.r < DOOR_HALF + 4) continue;
    pillar(court.x + Math.cos(a) * (court.r + 5), court.z + Math.sin(a) * (court.r + 5), rand(1.7, 2.8), -1);
  }

  // ---- Chain Gaol: four gate towers, hung with chains ----
  const gaol = BELL_ROOMS.warden, links = [];
  const chain = (from, to, sag, size) => {
    const n = Math.ceil(from.distanceTo(to) / (size * 1.5));
    for (let i = 0; i <= n; i++) {
      const t = i / n, p = from.clone().lerp(to, t);
      p.y -= Math.sin(t * Math.PI) * sag;
      links.push({ p, turn: i % 2, yaw: Math.atan2(to.x - from.x, to.z - from.z), size });
    }
  };
  const towers = [0.22, 0.78, 1.22, 1.78].map(k => ({ x: gaol.x + Math.cos(k * Math.PI) * (gaol.r + 7), z: gaol.z + Math.sin(k * Math.PI) * (gaol.r + 7), back: Math.sin(k * Math.PI) < 0 }));
  for (const t of towers) {
    const h = t.back ? 20 : 9;
    add(scene, cyl(3, 3.8, h + 24, 8), 0x2f4366, t.x, h / 2 - 12, t.z);
    add(scene, cyl(3.7, 3.7, 1.2, 8), 0x51719c, t.x, h + 0.5, t.z);
    add(scene, cone(3.4, 5, 8), 0x223252, t.x, h + 3.6, t.z);
    glow(scene, 0x7fd4ff, 5, t.x, h - 2, t.z + 3.4, 0.7);
    chain(new THREE.Vector3(t.x, h - 1, t.z), new THREE.Vector3(gaol.x + (t.x - gaol.x) * 1.7, -30, gaol.z + (t.z - gaol.z) * 1.5), 5, 1);
  }
  const back = towers.filter(t => t.back);
  chain(new THREE.Vector3(back[0].x, 19, back[0].z), new THREE.Vector3(back[1].x, 19, back[1].z), 6, 1.2);
  for (const side of [-1, 1]) {
    const pair = towers.filter(t => Math.sign(t.x - gaol.x) === side);
    chain(new THREE.Vector3(pair[0].x, 9, pair[0].z), new THREE.Vector3(pair[1].x, 9, pair[1].z), 5, 1);
  }
  const linkMesh = new THREE.InstancedMesh(new THREE.TorusGeometry(0.8, 0.22, 6, 12), toonMaterial({ color: 0x6d85a8 }), links.length);
  const o = new THREE.Object3D();
  links.forEach((l, i) => {
    o.position.copy(l.p); o.scale.setScalar(l.size);
    o.rotation.set(l.turn ? Math.PI / 2 : 0, l.yaw + Math.PI / 2, 0, 'YXZ');
    o.updateMatrix(); linkMesh.setMatrixAt(i, o.matrix);
  });
  linkMesh.frustumCulled = false;
  scene.add(linkMesh);

  // ---- Bell Vault: the great bell, its frame and the tall windows ----
  const vault = BELL_ROOMS.wraith;
  const bell = new THREE.Group(); bell.position.set(vault.x, 26, vault.z); scene.add(bell);
  const profile = [[9.6, -14], [9, -13.2], [7.4, -11], [6.3, -7], [5.6, -3], [4, -1], [0.01, -0.4]].map(([x, y]) => new THREE.Vector2(x, y));
  add(bell, new THREE.LatheGeometry(profile, 40), toonMaterial({ color: 0xb98a45, side: THREE.DoubleSide }), 0, 0, 0);
  for (const [r, y] of [[9.4, -13.6], [6.7, -8.4], [5.7, -3.6]]) { const ring = add(bell, new THREE.TorusGeometry(r, 0.3, 8, 48), 0xe8c06a, 0, y, 0); ring.rotation.x = Math.PI / 2; }
  add(bell, cyl(0.7, 0.7, 10, 8), 0x3a2c22, 0, -9, 0);
  add(bell, new THREE.SphereGeometry(1.9, 16, 12), 0x8a6a34, 0, -14.4, 0);
  glow(bell, 0x9fd8ff, 22, 0, -9, 0, 0.45);
  const bellParts = [];
  bell.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.onBeforeCompile = () => {}; o.material.transparent = true; o.castShadow = false; bellParts.push(o.material); } });
  for (const side of [-1, 1]) {
    const x = vault.x + side * (vault.r + 5);
    add(scene, cyl(2.2, 3.2, 62, 8), 0x2d2f55, x, 5, vault.z);
    add(scene, cone(3.6, 7, 8), 0x8a5f2a, x, 39, vault.z);
    glow(scene, 0x9a8cff, 12, x, 44, vault.z, 0.6);
  }
  add(scene, box((vault.r + 5) * 2, 1.8, 2), 0x4a3728, vault.x, 34, vault.z);
  add(scene, box(2.4, 2.4, 2.6), 0x8a5f2a, vault.x, 34, vault.z);
  for (let i = -3; i <= 3; i++) {     // arched windows of blue light round the far side
    const a = Math.PI * 1.5 + i * 0.26, r = vault.r + 9;
    const x = vault.x + Math.cos(a) * r, z = vault.z + Math.sin(a) * r, h = 17 - Math.abs(i) * 1.5;
    const window = new THREE.Group(); window.position.set(x, -4, z); window.rotation.y = -a - Math.PI / 2; scene.add(window);
    for (const s of [-1, 1]) add(window, box(1.4, h + 6, 1.6), 0x34365e, s * 2.8, h / 2, 0);
    const pane = add(window, new THREE.PlaneGeometry(4.4, h), shine(i % 2 ? 0x6f7cff : 0x5fd0ff, 0.5), 0, h / 2 + 3, 0);
    pane.castShadow = false;
    const arch = add(window, new THREE.TorusGeometry(2.8, 0.7, 6, 16, Math.PI), 0x34365e, 0, h + 3, 0);
    arch.castShadow = false;
    add(window, box(0.3, h, 0.3), 0x34365e, 0, h / 2 + 3, 0.1);
    glow(window, 0x6f8cff, 9, 0, h / 2 + 3, 1, 0.3);
  }

  instanced(new THREE.ConeGeometry(1, 1, 5).rotateX(Math.PI), 0xbfe4ff, icicles, { shadow: false });
  instanced(cone(1, 1, 5), 0x8fc6ee, spikes);
  instanced(cyl(1, 1.15, 1, 6), 0x4a6388, blocks);
  instanced(cyl(1, 1, 1, 6), 0xe8f4ff, snowcaps, { shadow: false });
  // crystals glowing here and there along the edges
  spikes.filter((_, i) => i % 7 === 0).forEach(s => glow(scene, 0x6fd8ff, 4, s.x, s.sy * 0.6, s.z, 0.35));

  for (const mark of CHECKPOINTS.filter(k => k.x === X)) {
    const ring = add(scene, new THREE.TorusGeometry(2.4, 0.18, 8, 6), flat(0x9ff4ff), mark.x, 0.15, mark.z);
    ring.rotation.x = Math.PI / 2;
    glow(scene, 0x6fd8ff, 5, mark.x, 1.2, mark.z, 0.4);
  }

  // ---- what moves: the burning lamp, the bell and the falling floor ----
  let fallen = 0, last = 0;
  return function update(time, state = {}, focus) {
    const dt = Math.min(0.1, Math.max(0, time - last)); last = time;
    // the bell turns ghostly once you are under it, so it never hides the fight
    const under = focus && Math.hypot(focus.x - vault.x, focus.z - vault.z) < 30;
    for (const m of bellParts) m.opacity += ((under ? 0.22 : 1) - m.opacity) * Math.min(1, dt * 3);
    auroraTime.value = time;
    lamps.forEach((l, i) => {
      const on = state.lamp === undefined ? true : state.lamp === i;
      l.lit.visible = on;
      l.flame.material = flat(on ? 0xffe09a : 0x35527a);
      l.flame.rotation.y = time * (on ? 1.6 : 0.2);
    });
    const ringing = state.tolling ? 0.22 : 0.035;
    bell.rotation.z = Math.sin(time * (state.tolling ? 2.6 : 0.7)) * ringing;
    fallen = state.collapsed ? fallen + dt : 0;
    for (const r of rubble) {
      const t = Math.max(0, fallen - r.delay);
      r.piece.position.y = -9 * t * t;
      r.piece.rotation.x = r.tilt * t * 0.25;
      r.piece.visible = r.piece.position.y > -60;
    }
  };
}
