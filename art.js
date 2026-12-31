// The look of the game: toon shading, outlines, painted textures, characters and scenery.
// Everything is original and built in code. Real 3D models can later replace these functions one by one.
'use strict';

function createArt(THREE, scene) {
  // ---- materials ----
  const ramp = new THREE.DataTexture(new Uint8Array([120, 175, 232, 255]), 4, 1, THREE.RedFormat);
  ramp.minFilter = ramp.magFilter = THREE.NearestFilter;
  ramp.needsUpdate = true;

  const cache = new Map();
  const toon = color => {
    if (!cache.has(color)) cache.set(color, new THREE.MeshToonMaterial({ color, gradientMap: ramp }));
    return cache.get(color);
  };
  const ink = new THREE.MeshBasicMaterial({ color: 0x3b2438, side: THREE.BackSide });

  function add(parent, geo, color, x = 0, y = 0, z = 0, line = 0) {
    const m = new THREE.Mesh(geo, typeof color === 'number' ? toon(color) : color);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    if (line) {
      const edge = new THREE.Mesh(geo, ink);
      edge.scale.setScalar(1 + line);
      m.add(edge);
    }
    return m;
  }
  const ball = (r, w = 20, h = 14) => new THREE.SphereGeometry(r, w, h);
  const cap = (r, theta) => new THREE.SphereGeometry(r, 20, 12, 0, Math.PI * 2, 0, theta);
  const cyl = (a, b, h, n = 14) => new THREE.CylinderGeometry(a, b, h, n);
  const cone = (r, h, n = 12) => new THREE.ConeGeometry(r, h, n);
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

  let seed = 11;
  const rand = (a, b) => a + (seed = (seed * 16807) % 2147483647) / 2147483647 * (b - a);
  const choose = list => list[Math.floor(rand(0, list.length - 0.001))];

  // ---- painted textures ----
  function canvasTexture(size, paint) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    paint(c.getContext('2d'), size);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }
  // Draws a shape together with its wrapped copies, so the texture tiles without seams.
  const wrapped = (size, x, y, draw) => {
    for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) draw(x + dx, y + dy);
  };
  function blotches(g, size, count, colors, min, max, alpha) {
    for (let i = 0; i < count; i++) {
      const x = rand(0, size), y = rand(0, size), r = rand(min, max), color = choose(colors);
      wrapped(size, x, y, (px, py) => {
        const grad = g.createRadialGradient(px, py, 0, px, py, r);
        grad.addColorStop(0, color + alpha);
        grad.addColorStop(1, color + '00');
        g.fillStyle = grad;
        g.fillRect(px - r, py - r, r * 2, r * 2);
      });
    }
  }
  const grassTexture = () => canvasTexture(512, (g, s) => {
    g.fillStyle = '#7fb84a'; g.fillRect(0, 0, s, s);
    blotches(g, s, 90, ['#a9d65a', '#5f9e45', '#c4d865', '#4f8c48'], 30, 90, 'b0');
    g.lineWidth = 2; g.lineCap = 'round';
    for (let i = 0; i < 1400; i++) {
      const x = rand(0, s), y = rand(0, s), h = rand(5, 11);
      g.strokeStyle = choose(['#b8e066', '#5c9a3e', '#96cc52']);
      wrapped(s, x, y, (px, py) => { g.beginPath(); g.moveTo(px, py); g.quadraticCurveTo(px + 1, py - h / 2, px + rand(-3, 3), py - h); g.stroke(); });
    }
  });
  const plazaTexture = () => canvasTexture(512, (g, s) => {
    g.fillStyle = '#a8917a'; g.fillRect(0, 0, s, s);
    const n = 8, cell = s / n;
    for (let row = 0; row < n; row++) {
      for (let col = 0; col < n; col++) {
        const x = col * cell + (row % 2) * cell / 2, y = row * cell;
        const fill = choose(['#cdb89a', '#c2ac90', '#d6c3a4', '#baa488']);
        wrapped(s, x, y, (px, py) => {
          g.fillStyle = fill;
          g.beginPath(); g.roundRect(px + 3, py + 3, cell - 6, cell - 6, 14); g.fill();
          g.fillStyle = '#fff3d430';
          g.beginPath(); g.roundRect(px + 8, py + 7, cell - 20, 8, 4); g.fill();
        });
      }
    }
    blotches(g, s, 30, ['#a98a60', '#fff0c8'], 40, 110, '55');
  });
  const pathTexture = () => canvasTexture(256, (g, s) => {
    g.fillStyle = '#c29a66'; g.fillRect(0, 0, s, s);
    blotches(g, s, 60, ['#b8915c', '#ecd3a0'], 10, 40, 'aa');
    for (let i = 0; i < 90; i++) {
      g.fillStyle = choose(['#a98a66', '#f1dfb6', '#bfa07a']);
      g.beginPath(); g.ellipse(rand(0, s), rand(0, s), rand(2, 7), rand(2, 5), rand(0, 3), 0, 7); g.fill();
    }
    // soft, ragged left and right edges
    g.globalCompositeOperation = 'destination-out';
    for (let y = 0; y < s; y += 6) {
      for (const x of [0, s]) {
        const grad = g.createRadialGradient(x, y, 0, x, y, rand(22, 48));
        grad.addColorStop(0, '#000f'); grad.addColorStop(0.6, '#000c'); grad.addColorStop(1, '#0000');
        g.fillStyle = grad; g.fillRect(x - 50, y - 50, 100, 100);
      }
    }
  });

  // ---- faces ----
  function faceTexture(iris, cute) {
    return canvasTexture(256, g => {
      const eye = x => {
        const y = cute ? 118 : 112, rx = cute ? 24 : 30, ry = cute ? 32 : 42;
        g.fillStyle = '#2c1a2e';
        g.beginPath(); g.ellipse(x, y, rx + 4, ry + 4, 0, 0, 7); g.fill();
        if (!cute) {
          g.fillStyle = '#fff';
          g.beginPath(); g.ellipse(x, y + 4, rx - 1, ry - 4, 0, 0, 7); g.fill();
          const grad = g.createLinearGradient(x, y - 20, x, y + 36);
          grad.addColorStop(0, '#2c1a2e'); grad.addColorStop(0.55, iris); grad.addColorStop(1, '#ffffffcc');
          g.fillStyle = grad;
          g.beginPath(); g.ellipse(x, y + 7, rx - 7, ry - 9, 0, 0, 7); g.fill();
        }
        g.fillStyle = '#fff';
        g.beginPath(); g.ellipse(x - rx / 3, y - ry / 3, rx / 3, ry / 4, 0, 0, 7); g.fill();
        g.beginPath(); g.arc(x + rx / 3, y + ry / 3, rx / 7, 0, 7); g.fill();
      };
      eye(76); eye(180);
      g.fillStyle = '#ff7a9a77';
      for (const x of [42, 214]) { g.beginPath(); g.ellipse(x, 170, 22, 12, 0, 0, 7); g.fill(); }
      g.strokeStyle = '#5a2740'; g.lineWidth = 7; g.lineCap = 'round';
      g.beginPath(); g.arc(128, cute ? 150 : 172, 17, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke();
    });
  }
  // A curved patch on the front of a sphere that carries the face.
  function addFace(parent, radius, texture, width, top, height, y = 0) {
    const geo = new THREE.SphereGeometry(radius * 1.015, 20, 14, Math.PI / 2 - width / 2, width, top, height);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false }));
    m.position.y = y;
    parent.add(m);
    return m;
  }

  // ---- characters ----
  const LOOKS = {
    hunter:      { hair: 0x8a4a2a, iris: '#4a8a3a', main: 0x4a6a32, trim: 0xc9a24a, boots: 0x4a3424 },
    paladin:     { hair: 0xf2c14e, iris: '#3f7fe0', main: 0x4a7bd0, trim: 0xf3efe2, boots: 0x5a4a5e },
    wizard:      { hair: 0xf0704a, iris: '#c0459a', main: 0x6b4bb5, trim: 0xffd35a, boots: 0x4a3358 },
    priest:      { hair: 0x8fd6c4, iris: '#2f9e76', main: 0xfdf2d8, trim: 0xe8b23c, boots: 0x9a6a48 },
    enchanter:   { hair: 0x4a3a30, iris: '#2f8a80', main: 0x3fa89a, trim: 0xf0c060, boots: 0x6a4a38 },
    healer:      { hair: 0xf6d6e8, iris: '#d0548a', main: 0xffffff, trim: 0xf08aa8, boots: 0xb07a68 },
    smith:       { hair: 0x8a4a30, iris: '#7a5a30', main: 0x8a6a55, trim: 0x5a4038, boots: 0x3a2c28 },
    keeper:      { hair: 0xd8d8e0, iris: '#4a7a9a', main: 0x4f8a6a, trim: 0xffd35a, boots: 0x4a3a30 },
    warrior:     { hair: 0xc8503c, iris: '#a04030', main: 0xa84a3c, trim: 0xd8c8a8, boots: 0x4a3030 },
    rogue:       { hair: 0x2e2a40, iris: '#6ab04c', main: 0x3f4a52, trim: 0x8a9a70, boots: 0x22202c },
    warlock:     { hair: 0xe8e0f8, iris: '#8dff6a', main: 0x3a2455, trim: 0x8dff6a, boots: 0x24183a },
  };
  const heroFaces = {};
  // Colours for each armor weight. Cloth uses the class's own colours.
  const gearColors = (type, look) => ({
    cloth: { main: look.main, trim: look.trim },
    leather: { main: 0x8a5a36, trim: 0xd0a066 },
    mail: { main: 0x8e9bae, trim: 0x55627a },
    plate: { main: 0xdfe6ee, trim: 0xffc93c },
  })[type];
  const LINEN = 0xece4d4, SHORTS = 0x8b8fa6;

  // Puts whatever the player is wearing onto the plain base figure.
  function dress(classId, look, worn, { g, legs, arms, head }) {
    const piece = (slot, build) => { if (worn[slot]) build(gearColors(worn[slot], look), worn[slot]); };
    piece('pants', ({ main, trim }, type) => legs.forEach(leg => {
      add(leg, cyl(0.14, 0.15, 0.42), main, 0, -0.17, 0, 0.1);
      if (type === 'plate') add(leg, ball(0.11), trim, 0, -0.18, 0.11, 0.15);
      if (type === 'mail') add(leg, cyl(0.155, 0.155, 0.06), trim, 0, -0.28, 0);
    }));
    piece('boots', ({ main, trim }, type) => legs.forEach(leg => {
      const color = type === 'cloth' ? look.boots : main;
      add(leg, ball(0.19), color, 0, -0.42, 0.06, 0.12).scale.set(1, 0.8, 1.35);
      add(leg, cyl(0.14, 0.15, type === 'cloth' ? 0.1 : 0.22), color, 0, type === 'cloth' ? -0.36 : -0.3, 0, 0.1);
      if (type !== 'cloth') add(leg, cyl(0.16, 0.16, 0.05), trim, 0, -0.2, 0);
    }));
    piece('chest', ({ main, trim }, type) => {
      if (type === 'cloth') {
        add(g, cyl(0.25, 0.5, 0.82), main, 0, 0.76, 0, 0.07);
        add(g, cyl(0.47, 0.49, 0.09), trim, 0, 0.4, 0);
        add(g, box(0.1, 0.6, 0.05), trim, 0, 0.8, 0.39);
        for (const arm of arms) add(arm, cyl(0.1, 0.19, 0.4), main, 0, -0.17, 0, 0.12);
      } else {
        add(g, cyl(0.28, 0.38, 0.52), main, 0, 0.92, 0, 0.07);
        for (const arm of arms) add(arm, cyl(0.11, 0.12, type === 'leather' ? 0.2 : 0.38), main, 0, type === 'leather' ? -0.08 : -0.16, 0, 0.12);
        if (type === 'leather') for (const side of [-1, 1]) add(g, box(0.07, 0.6, 0.05), trim, 0, 0.93, 0.34).rotation.z = side * 0.55;
        if (type === 'mail') for (const [y, r] of [[0.74, 0.37], [0.86, 0.35], [0.98, 0.33], [1.1, 0.31]]) add(g, cyl(r, r, 0.035), trim, 0, y, 0);
        if (type === 'plate') {
          add(g, ball(0.29), main, 0, 0.98, 0.1, 0.07).scale.set(1.05, 0.9, 0.8);
          add(g, new THREE.OctahedronGeometry(0.1), trim, 0, 1.0, 0.35, 0.2);
          add(g, cyl(0.385, 0.4, 0.07), trim, 0, 0.68, 0);
        }
      }
    });
    piece('belt', ({ main, trim }, type) => {
      const radius = worn.chest === 'cloth' ? 0.42 : 0.41;
      add(g, cyl(radius - 0.02, radius, 0.1), type === 'cloth' ? trim : type === 'plate' ? main : 0x5a3a28, 0, 0.66, 0, 0.08);
      add(g, box(0.16, 0.13, 0.06), trim, 0, 0.66, radius, 0.15);
    });
    piece('gloves', ({ main, trim }, type) => arms.forEach(arm => {
      add(arm, ball(0.13), type === 'cloth' ? trim : main, 0, -0.42, 0, 0.14);
      add(arm, cyl(0.14, 0.11, 0.13), main, 0, -0.33, 0, 0.12);
    }));
    piece('shoulders', ({ main, trim }, type) => [-1, 1].forEach(side => {
      const size = { cloth: 0.17, leather: 0.19, mail: 0.21, plate: 0.25 }[type];
      add(g, ball(size), main, side * 0.37, 1.15, 0, 0.1).scale.y = 0.75;
      add(g, cyl(size * 0.95, size * 0.95, 0.04), trim, side * 0.37, 1.1, 0);
      if (type === 'plate') add(g, cone(0.08, 0.22, 8), trim, side * 0.5, 1.33, 0, 0.15).rotation.z = -side * 0.6;
    }));
    if (worn.cloak) {
      add(g, cone(0.55, 0.95, 16), look.main, 0, 0.72, -0.2, 0.06).rotation.x = 0.22;
      add(g, ball(0.08), look.trim, 0, 1.18, 0.26, 0.15);
    }
    piece('helmet', ({ main, trim }, type) => {
      if (type === 'cloth' && classId === 'wizard') {
        add(head, cyl(0.76, 0.76, 0.07, 24), main, 0, 0.46, -0.16, 0.05).rotation.x = -0.42;
        add(head, cyl(0.22, 0.46, 0.5), main, 0, 0.72, -0.28, 0.07).rotation.x = -0.45;
        add(head, cone(0.23, 0.55), main, 0, 1.02, -0.6, 0.1).rotation.x = -1.05;
        add(head, cyl(0.42, 0.48, 0.12), trim, 0, 0.57, -0.21).rotation.x = -0.42;
      } else if (type === 'cloth') {
        add(head, cap(0.69, 1.95), main, 0, 0.04, -0.07, 0.045).rotation.x = -0.65;
      } else {
        add(head, cap(0.67, type === 'mail' ? 1.35 : 1.0), main, 0, 0.08, -0.04, 0.045).rotation.x = type === 'mail' ? -0.4 : -0.25;
        if (type === 'leather') add(head, cyl(0.68, 0.68, 0.05, 24), trim, 0, 0.36, -0.08, 0.05).rotation.x = -0.25;
        if (type === 'mail') for (const side of [-1, 1]) add(head, ball(0.2), main, side * 0.54, -0.2, 0, 0.08).scale.set(0.6, 1.6, 1);
        if (type === 'plate') {
          add(head, ball(0.16), 0xe85a5a, 0, 0.78, -0.16, 0.1).scale.set(0.8, 1.3, 1.8);
          for (const side of [-1, 1]) add(head, cone(0.1, 0.4, 8), trim, side * 0.6, 0.4, 0, 0.1).rotation.z = -side * 0.8;
        }
      }
    });

    const right = arms[1];
    if (worn.weapon === 'Staff') {
      add(right, cyl(0.05, 0.06, 1.7), 0x8a5a38, 0.08, -0.05, 0.14, 0.3);
      add(right, new THREE.OctahedronGeometry(0.18), flat({ wizard: 0xffb13d, priest: 0x9ff4ff }[classId] || 0x7dffc8), 0.08, 0.9, 0.14, 0.15);
    } else if (worn.weapon === 'Sword') {
      add(right, box(0.13, 0.9, 0.05), 0xe8f0fa, 0.06, -0.05, 0.3, 0.15).rotation.x = 0.9;
      add(right, box(0.34, 0.07, 0.1), 0xffc93c, 0.06, -0.35, 0.02, 0.2).rotation.x = 0.9;
    } else if (worn.weapon === 'Axe') {
      add(right, cyl(0.06, 0.06, 1.5, 8), 0x8a5a38, 0.1, -0.05, 0.14, 0.25);
      add(right, box(0.55, 0.45, 0.1), 0xc6d0da, 0.28, 0.55, 0.14, 0.1);
    } else if (worn.weapon === 'Daggers') {
      for (const arm of arms) add(arm, box(0.09, 0.55, 0.05), 0xdfe6ee, 0, -0.45, 0.3, 0.2).rotation.x = 1.2;
    } else if (worn.weapon === 'Twin Swords') {
      for (const arm of arms) add(arm, box(0.12, 0.95, 0.05), 0xdfe6ee, 0, -0.45, 0.45, 0.15).rotation.x = 1.3;
    } else if (worn.weapon === 'Greatsword') {
      add(right, box(0.24, 1.55, 0.07), 0xdfe6ee, 0.08, 0.28, 0.34, 0.12).rotation.x = 0.7;
      add(right, box(0.56, 0.1, 0.14), 0xc9a24a, 0.08, -0.28, -0.14, 0.2).rotation.x = 0.7;
    } else if (worn.weapon === 'Bow') {
      add(right, new THREE.TorusGeometry(0.62, 0.045, 8, 24, Math.PI), 0x8a5a38, 0.12, -0.2, 0.2, 0.2).rotation.set(0, Math.PI / 2, -Math.PI / 2);
      add(right, cyl(0.008, 0.008, 1.24, 4), 0xf4f0e0, 0.12, -0.2, 0.2, 0);
    } else if (worn.weapon === 'Orb') {
      add(right, ball(0.2), flat(0x8dff6a), 0.08, -0.4, 0.3, 0.15);
    }
  }

  // Townspeople come fully dressed. Pass `worn` for a player, who starts in undershirt and shorts.
  function makeHero(classId, worn, body) {
    if (worn) body ||= defaultLook();
    const female = body?.sex === 'female';
    const look = LOOKS[classId], skin = 0xffd9b8, g = new THREE.Group();
    const limb = (x, y) => { const p = new THREE.Group(); p.position.set(x, y, 0); g.add(p); return p; };

    const legs = [-0.18, 0.18].map(x => {
      const leg = limb(x, 0.55);
      add(leg, cyl(0.11, 0.13, 0.4), worn ? skin : 0x3d3450, 0, -0.2, 0, 0.12);
      add(leg, ball(worn ? 0.14 : 0.17), worn ? skin : look.boots, 0, -0.42, 0.05, 0.12).scale.set(1, 0.75, 1.3);
      if (worn) add(leg, cyl(0.135, 0.14, 0.22), SHORTS, 0, -0.06, 0, 0.08);
      return leg;
    });
    if (worn) {
      add(g, cyl(female ? 0.2 : 0.25, female ? 0.3 : 0.29, 0.52), LINEN, 0, 0.92, 0, 0.07);
      add(g, cyl(0.31, 0.33, 0.24), SHORTS, 0, 0.6, 0, 0.07);
    } else {
      add(g, cyl(0.24, 0.45, 0.66), look.main, 0, 0.82, 0, 0.07);
      add(g, cyl(0.36, 0.38, 0.1), look.trim, 0, 0.68, 0);
    }
    const arms = [-1, 1].map(side => {
      const arm = limb(side * (worn && female ? 0.31 : 0.34), 1.05);
      arm.rotation.z = side * 0.35;
      add(arm, cyl(0.09, worn ? 0.09 : 0.14, 0.4), worn ? skin : look.main, 0, -0.16, 0, 0.12);
      add(arm, ball(0.11), skin, 0, -0.42, 0, 0.14);
      return arm;
    });

    const head = limb(0, 1.68);
    add(head, ball(0.58, 28, 20), skin, 0, 0, 0, 0.045);
    if (worn) {
      const iris = EYE_COLORS[body.eyeColor], key = `${iris}/${body.eyes}/${body.mouth}/${body.extras}`;
      heroFaces[key] ||= canvasTexture(256, c => paintFace(c, iris, body.eyes, body.mouth, body.extras || []));
      addFace(head, 0.58, heroFaces[key], 1.9, 1.0, 1.35);
      buildHair({ add, ball, cyl, cone, cap, THREE }, head, body, !!worn.helmet);
      buildAccessories({ add, ball, cone, THREE }, head, body);
    } else {
      addFace(head, 0.58, heroFaces[look.iris] ||= faceTexture(look.iris), 1.9, 1.0, 1.35);
      // hair: a cap tipped back to leave the face open, plus fringe and side locks
      const hair = add(head, cap(0.63, 1.85), look.hair, 0, 0.03, -0.02, 0.045);
      hair.rotation.x = -0.62;
      for (const [x, tilt] of [[-0.3, 0.5], [-0.08, 0.15], [0.17, -0.2], [0.36, -0.55]]) {
        const lock = add(head, cone(0.14, 0.34, 8), look.hair, x, 0.36, 0.45 - Math.abs(x) * 0.2);
        lock.rotation.set(Math.PI - 0.35, 0, tilt);
      }
      for (const side of [-1, 1]) add(head, ball(0.17), look.hair, side * 0.52, -0.12, 0.05, 0.08).scale.set(0.7, 1.7, 1);
    }

    const right = arms[1];
    if (worn) {
      dress(classId, look, worn, { g, legs, arms, head });
    } else if (classId === 'paladin') {
      add(head, cap(0.67, 1.0), 0xc3ced9, 0, 0.08, -0.04, 0.045).rotation.x = -0.25;
      add(head, ball(0.16), 0xe85a5a, 0, 0.78, -0.16, 0.1).scale.set(0.8, 1.3, 1.8);
      const shield = add(arms[0], cyl(0.45, 0.45, 0.12, 20), look.main, -0.12, -0.34, 0.14, 0.09);
      shield.rotation.set(Math.PI / 2, 0, 0);
      add(shield, ball(0.14), look.trim, 0, 0.08, 0);
      add(right, box(0.13, 0.9, 0.05), 0xe8f0fa, 0.06, -0.05, 0.3, 0.15).rotation.x = 0.9;
      add(right, box(0.34, 0.07, 0.1), look.trim, 0.06, -0.35, 0.02, 0.2).rotation.x = 0.9;
      for (const side of [-1, 1]) add(g, ball(0.2), 0xc3ced9, side * 0.36, 1.14, 0, 0.1);
    } else if (classId === 'wizard') {
      add(head, cyl(0.76, 0.76, 0.07, 24), look.main, 0, 0.46, -0.16, 0.05).rotation.x = -0.42;
      add(head, cyl(0.22, 0.46, 0.5), look.main, 0, 0.72, -0.28, 0.07).rotation.x = -0.45;
      add(head, cone(0.23, 0.55), look.main, 0, 1.02, -0.6, 0.1).rotation.x = -1.05;
      add(head, cyl(0.42, 0.48, 0.12), look.trim, 0, 0.57, -0.21).rotation.x = -0.42;
      add(g, cone(0.55, 0.95, 16), 0x4b3288, 0, 0.72, -0.2, 0.06).rotation.x = 0.22;
      add(right, cyl(0.045, 0.055, 1.5), 0x8a5a38, 0.08, -0.1, 0.12, 0.3);
      add(right, ball(0.17), new THREE.MeshBasicMaterial({ color: 0xffb13d }), 0.08, 0.74, 0.12, 0.12);
    } else if (classId === 'enchanter') {
      add(head, new THREE.TorusGeometry(0.6, 0.09, 8, 24), look.trim, 0, 0.3, 0, 0.1).rotation.x = Math.PI / 2;
      add(right, cyl(0.07, 0.07, 2.1, 8), 0x8a5a38, 0.1, -0.05, 0.16, 0.25);
      for (const y of [1.0, -1.1]) add(right, ball(0.14), look.trim, 0.1, y, 0.16, 0.15);
    } else if (classId === 'smith') {
      add(g, box(0.5, 0.6, 0.1), 0x5a4038, 0, 0.68, 0.36, 0.06);
      add(right, cyl(0.06, 0.06, 0.8, 8), 0x8a5a38, 0.08, -0.3, 0.22, 0.2).rotation.x = 1.1;
      add(right, box(0.45, 0.28, 0.28), 0x7a828e, 0.08, -0.12, 0.58, 0.12);
    } else if (classId === 'keeper') {
      add(head, cyl(0.5, 0.55, 0.22), look.main, 0, 0.55, -0.05, 0.06);
      add(arms[0], box(0.4, 0.5, 0.3), 0xa8743c, -0.1, -0.5, 0.15, 0.08);
    } else if (classId === 'warrior') {
      add(head, cap(0.66, 1.0), 0x8a909c, 0, 0.08, -0.04, 0.045).rotation.x = -0.25;
      for (const side of [-1, 1]) add(head, cone(0.13, 0.55, 8), 0xf4e3b5, side * 0.62, 0.45, 0, 0.1).rotation.z = -side * 0.8;
      add(right, cyl(0.06, 0.06, 1.5, 8), 0x8a5a38, 0.1, -0.05, 0.14, 0.25);
      add(right, box(0.55, 0.45, 0.1), 0xc6d0da, 0.28, 0.55, 0.14, 0.1);
    } else if (classId === 'hunter') {
      add(head, cap(0.68, 1.5), look.main, 0, 0.06, -0.06, 0.045).rotation.x = -0.45;
      add(head, cone(0.07, 0.6, 6), 0xe85a5a, 0.42, 0.62, -0.1, 0.1).rotation.z = -0.5;
      add(g, cyl(0.14, 0.14, 0.7, 8), 0x6a4a2a, -0.18, 1.1, -0.34, 0.1).rotation.z = 0.5;
      add(right, new THREE.TorusGeometry(0.62, 0.045, 8, 24, Math.PI), 0x8a5a38, 0.12, -0.2, 0.2, 0.2).rotation.set(0, Math.PI / 2, -Math.PI / 2);
    } else if (classId === 'rogue') {
      const hood = add(head, cap(0.7, 2.0), look.main, 0, 0.04, -0.06, 0.045);
      hood.rotation.x = -0.6;
      for (const arm of arms) add(arm, box(0.09, 0.55, 0.05), 0xdfe6ee, 0, -0.45, 0.3, 0.2).rotation.x = 1.2;
    } else if (classId === 'warlock') {
      for (const side of [-1, 1]) add(head, cone(0.14, 0.6, 8), 0x3a2435, side * 0.34, 0.66, 0, 0.1).rotation.z = -side * 0.45;
      add(g, cone(0.55, 0.95, 16), 0x2a1842, 0, 0.72, -0.2, 0.06).rotation.x = 0.22;
      add(right, ball(0.2), new THREE.MeshBasicMaterial({ color: 0x8dff6a }), 0.08, -0.4, 0.3, 0.15);
    } else {
      add(head, new THREE.TorusGeometry(0.34, 0.05, 8, 24), new THREE.MeshBasicMaterial({ color: 0xffe58a }), 0, 0.88, -0.05).rotation.x = Math.PI / 2;
      for (const side of [-1, 1]) add(head, ball(0.24), look.hair, side * 0.44, -0.32, -0.22, 0.08).scale.y = 1.8;
      add(g, cone(0.55, 0.9, 16), look.trim, 0, 0.72, -0.2, 0.06).rotation.x = 0.22;
      add(right, cyl(0.045, 0.055, 1.5), 0xc99c58, 0.08, -0.1, 0.12, 0.3);
      add(right, new THREE.OctahedronGeometry(0.2), new THREE.MeshBasicMaterial({ color: 0x9ff4ff }), 0.08, 0.78, 0.12, 0.15);
    }
    g.scale.setScalar(1.25);
    g.userData = { legs, arms, head };
    scene.add(g);
    return g;
  }
  function animateHero(hero, time, moving, casting) {
    const { legs, arms, head } = hero.userData;
    const swing = moving ? Math.sin(time * 12) : 0;
    legs.forEach((leg, i) => { leg.rotation.x = swing * (i ? -0.8 : 0.8); });
    arms.forEach((arm, i) => { arm.rotation.x = casting ? -1.3 + Math.sin(time * 18 + i) * 0.12 : swing * (i ? 0.5 : -0.5); });
    head.position.y = 1.68 + (moving ? Math.abs(swing) * 0.04 : Math.sin(time * 2.5) * 0.02);
  }

  // Warlock minions.
  function makePet(type) {
    const g = new THREE.Group(), demon = type === 'demon';
    const skin = demon ? 0x6a3a9a : 0xd8502a, size = demon ? 1 : 0.6;
    add(g, ball(0.5), skin, 0, 0.65, 0, 0.06).scale.set(1, 1.15, 0.9);
    add(g, ball(0.36), skin, 0, 1.4, 0.05, 0.06);
    for (const side of [-1, 1]) {
      add(g, cone(0.1, 0.45, 8), 0xf4e3b5, side * 0.3, 1.75, 0, 0.1).rotation.z = -side * 0.5;
      add(g, ball(0.06), flat(0xffe58a), side * 0.13, 1.45, 0.37, 0);
      add(g, ball(demon ? 0.24 : 0.16), skin, side * 0.55, 0.65, 0.1, 0.08);
      add(g, cyl(0.12, 0.14, 0.35), skin, side * 0.22, 0.18, 0, 0.1);
    }
    g.scale.setScalar(size * 1.25);
    scene.add(g);
    return g;
  }

  // ---- monsters ----
  const slimeFace = faceTexture('#000', true);
  function makeMonster(m) {
    const g = new THREE.Group(), body = new THREE.Group();
    g.add(body);
    const color = m.def.color;
    const jelly = add(body, ball(0.75, 28, 20), color, 0, 0.55, 0, 0.055);
    jelly.scale.set(1.05, 0.82, 1.05);
    addFace(jelly, 0.75, slimeFace, 1.7, 0.6, 1.4);
    const shine = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75 });
    add(body, ball(0.13), shine, -0.3, 1.02, 0.34).scale.set(1.3, 0.6, 0.9);
    add(body, ball(0.055), shine, -0.08, 1.14, 0.2);
    if (m.type === 'jelly') {          // a little sprout
      add(body, cyl(0.035, 0.045, 0.3), 0x4d8c3a, 0, 1.25, 0);
      for (const side of [-1, 1]) add(body, ball(0.17), 0x9ede52, side * 0.17, 1.42, 0, 0.1).scale.set(1.2, 0.4, 0.7);
    } else if (m.type === 'tide') {    // a droplet tip
      add(body, cone(0.28, 0.5), color, 0, 1.3, 0, 0.09);
    } else {                           // a flickering tuft
      for (const [x, h] of [[-0.2, 0.4], [0, 0.65], [0.22, 0.45]]) add(body, cone(0.15, h, 8), 0xffc445, x, 1.12 + h / 2, 0, 0.1).rotation.z = -x;
    }
    g.scale.setScalar(m.def.size);
    g.userData.body = body;
    g.traverse(o => { o.userData.monsterId = m.id; });
    scene.add(g);
    return g;
  }
  function animateMonster(view, time, angry) {
    const wave = Math.sin(time * (angry ? 9 : 4) + view.userData.body.id);
    const hop = Math.max(0, wave);
    const squash = wave < 0 ? -wave * 0.14 : -hop * 0.07;
    view.userData.body.position.y = hop * 0.3;
    view.userData.body.scale.set(1 + squash, 1 - squash, 1 + squash);
  }

  // ---- scenery ----
  const sceneryLists = [];   // instanced scenery that lower graphics settings thin out
  function instanced(geo, color, places, { shadow = true, thin = false } = {}) {
    const mesh = new THREE.InstancedMesh(geo, toon(color), places.length);
    const o = new THREE.Object3D();
    places.forEach((p, i) => {
      o.position.set(p.x, p.y, p.z);
      o.scale.set(p.sx ?? p.s ?? 1, p.sy ?? p.s ?? 1, p.sx ?? p.s ?? 1);
      o.rotation.set(0, p.r || 0, 0);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
    });
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    scene.add(mesh);
    if (thin) sceneryLists.push({ mesh, total: places.length });
    return mesh;
  }

  function trees(spots) {
    const trunks = [], crowns = new Map();
    for (const { x, z, blossom } of spots) {
      const s = rand(0.85, 1.35);
      trunks.push({ x, y: 1.1 * s, z, s });
      const colors = blossom ? [0xf59ac0, 0xffb9d5, 0xe77fab] : [0x4f9443, 0x6fb34a, 0x8cc952];
      for (const [dx, dy, dz, size, shade] of [[0, 2.6, 0, 1.5, 0], [-1, 2.9, 0.4, 1.05, 1], [1, 3.0, 0.2, 1.1, 1], [0.1, 3.9, 0.1, 1.05, 2]]) {
        const color = colors[shade];
        if (!crowns.has(color)) crowns.set(color, []);
        crowns.get(color).push({ x: x + dx * s, y: dy * s, z: z + dz * s, s: size * s, r: rand(0, 6) });
      }
    }
    instanced(cyl(0.22, 0.42, 2.2, 8), 0x8a5a3c, trunks);
    for (const [color, places] of crowns) instanced(new THREE.IcosahedronGeometry(1, 2), color, places);
  }

  function house(x, z, roof) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    scene.add(g);
    add(g, box(5.4, 0.5, 4.4), 0x9b8f86, 0, 0.25, 0, 0.02);
    add(g, box(5, 2.6, 4), 0xfbeed2, 0, 1.75, 0, 0.02);
    for (const dx of [-2.45, -0.85, 0.85, 2.45]) add(g, box(0.18, 2.6, 0.12), 0x8a5a3c, dx, 1.75, 2.04);
    add(g, box(5.1, 0.18, 0.14), 0x8a5a3c, 0, 3, 2.05);
    // gabled roof from a three-sided prism
    const gable = add(g, cyl(2.55, 2.55, 6, 3), roof, 0, 3.75, 0, 0.025);
    gable.rotation.set(0, 0, Math.PI / 2);
    gable.scale.set(0.62, 1, 1.12);
    add(g, box(6.2, 0.22, 0.28), 0xfbeed2, 0, 5.35, 0, 0.05);
    add(g, box(0.6, 1.3, 0.6), 0xb06a52, 1.6, 4.9, -0.8, 0.06);
    add(g, box(1.2, 1.8, 0.16), 0x9a5b38, 0, 1.4, 2.08, 0.05);
    add(g, ball(0.08), 0xffd35a, 0.35, 1.35, 2.2);
    for (const dx of [-1.65, 1.65]) {
      add(g, box(0.95, 0.95, 0.12), 0x8fd8f5, dx, 1.95, 2.07, 0.09);
      add(g, box(0.08, 0.95, 0.16), 0xfbeed2, dx, 1.95, 2.08);
      add(g, box(0.95, 0.08, 0.16), 0xfbeed2, dx, 1.95, 2.08);
      add(g, box(1.1, 0.25, 0.3), 0x8a5a3c, dx, 1.33, 2.15);
      for (const fx of [-0.3, 0, 0.3]) add(g, ball(0.14), choose([0xff7fa8, 0xffd35a, 0xffffff]), dx + fx, 1.55, 2.2);
    }
  }

  function stall(x, z, color) {
    for (const dx of [-1.3, 1.3]) for (const dz of [-0.7, 0.7]) add(scene, cyl(0.08, 0.08, 2.2, 8), 0x8a5a3c, x + dx, 1.1, z + dz);
    add(scene, box(2.6, 0.8, 1.4), 0xb9804f, x, 0.45, z, 0.03);
    for (let i = 0; i < 6; i++) add(scene, box(0.52, 0.14, 2), i % 2 ? 0xfff4dc : color, x - 1.3 + i * 0.52, 2.35, z).rotation.x = 0.22;
    for (let i = 0; i < 7; i++) add(scene, ball(0.17), choose([0xff6a55, 0xffc445, 0x8cc952]), x - 0.95 + i * 0.32, 1.0, z + rand(-0.3, 0.3), 0.1);
  }

  let crystal = null, npcs = [], townLife = () => {};
  const flat = color => new THREE.MeshBasicMaterial({ color });
  function gate(x, z) {
    for (const dx of [-4, 4]) {
      add(scene, cyl(1, 1.2, 4.6, 8), 0xd9d0bd, x + dx, 2.3, z, 0.04);
      add(scene, cone(1.5, 2, 8), 0xe06a55, x + dx, 5.5, z, 0.05);
      add(scene, ball(0.25), 0xffd35a, x + dx, 6.65, z, 0.1);
    }
    // a shimmering arch marks the way to the next area
    add(scene, new THREE.TorusGeometry(3, 0.22, 8, 32, Math.PI), flat(0x9ff4ff), x, 1.8, z, 0.2);
  }

  function buildWorld() {
    const textures = { town: plazaTexture(), meadow: grassTexture() };
    for (const t of tiles) {
      const grassy = t.id === 'town' || t.biome === 0;
      const map = textures[t.id] || textures.meadow;
      map.wrapS = map.wrapT = THREE.RepeatWrapping;
      const repeat = Math.round(t.size / (t.id === 'town' ? 6 : 10));
      map.repeat.set(repeat, repeat);
      const top = grassy ? new THREE.MeshToonMaterial({ map, gradientMap: ramp }) : toon(t.ground);
      const side = toon(0x8a6a48);
      const slab = new THREE.Mesh(new THREE.CylinderGeometry(t.size, t.size, 2, 6), [side, top, side]);
      slab.position.set(t.x, -1, t.z);
      slab.rotation.y = Math.PI / 6;
      slab.receiveShadow = true;
      scene.add(slab);
      // ground beyond the edge, so the area never floats in the sky
      const around = add(scene, new THREE.CircleGeometry(t.size * 2, 40), t.around || 0x5f9a44, t.x, -0.4, t.z);
      around.rotation.x = -Math.PI / 2;
      around.castShadow = false;
    }

    // a winding road through each wild zone
    const wild = tiles.filter(t => t.id !== 'town');
    const bendIn = (t, z) => Math.sin((z - t.z - t.apothem) / 12) * 3;
    const road = pathTexture();
    road.wrapS = road.wrapT = THREE.RepeatWrapping;
    for (const t of wild) {
      const roadGeo = new THREE.PlaneGeometry(5, t.apothem * 2 - 4, 1, 220);
      roadGeo.rotateX(-Math.PI / 2);
      const pos = roadGeo.attributes.position, uv = roadGeo.attributes.uv;
      for (let i = 0; i < pos.count; i++) {
        const z = pos.getZ(i) + t.z;
        pos.setX(i, pos.getX(i) + bendIn(t, z));
        pos.setZ(i, z);
        uv.setY(i, z / 5);
      }
      const roadMesh = new THREE.Mesh(roadGeo, new THREE.MeshToonMaterial({ map: road, transparent: true, gradientMap: ramp, depthWrite: false }));
      roadMesh.position.y = 0.03;
      roadMesh.receiveShadow = true;
      scene.add(roadMesh);
    }
    const spots = [];
    for (const t of tiles) {
      const k = corners(t);
      k.forEach((a, i) => {
        const b = k[(i + 1) % 6];
        const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
        const count = Math.round(t.size / 3.8);
        for (let n = 0; n < count; n++) {
          const f = (n + 0.5) / count, out = n % 2 ? 0.06 : 0.02;
          const x = a.x + (b.x - a.x) * f + (mx - t.x) * out, z = a.z + (b.z - a.z) * f + (mz - t.z) * out;
          if (EXITS.some(e => e.from === t.id && Math.hypot(x - e.x, z - e.z) < 9)) continue;
          spots.push({ x, z, blossom: t.id === 'town' ? n % 3 === 0 : n % 7 === 0 });
        }
      });
    }
    trees(spots);
    for (const zone of wild) trees(FOREST_TREES.filter(s => Math.abs(s.z - zone.z) <= zone.apothem).map((s, i) => ({ ...s, blossom: zone.biome === 0 && i % 9 === 0 })));
    for (const e of EXITS) gate(e.x, e.z);

    ({ crystal, npcs, update: townLife } = buildTown({ THREE, scene, add, ball, cyl, cone, box, flat, house, stall, makeHero, animateHero, trees }));

    // tufts, flowers, bushes and rocks, one batch per zone so far-off ones are not drawn
    for (const zone of wild) {
      const tufts = [], bushes = [], rocks = [], flowers = [[], [], []];
      for (let i = 0; i < 4000; i++) {
        const x = zone.x + rand(-zone.size, zone.size), z = zone.z + rand(-zone.apothem, zone.apothem);
        if (outside(zone, x, z) > -1 || Math.abs(x - bendIn(zone, z)) < 3.2) continue;
        if (i % 41 === 0) rocks.push({ x, y: 0.2, z, sx: rand(0.4, 0.9), sy: rand(0.3, 0.6), r: rand(0, 6) });
        else if (i % 29 === 0) bushes.push({ x, y: 0.3, z, sx: rand(0.6, 1.1), sy: rand(0.45, 0.8) });
        else if (i % 7 === 0) flowers[i % 3].push({ x, y: 0.22, z, sx: rand(0.11, 0.17), sy: 0.08 });
        else tufts.push({ x, y: 0.2, z, sx: rand(0.7, 1.3), sy: rand(0.7, 1.4), r: rand(0, 6) });
      }
      const [tuft, bush, bloom] = [[0x8fcb4c, 0x5a9e46, 0xffe066], [0xc8dcea, 0xf4fbff, 0x9fd8ff], [0xc9b04a, 0x9a8a38, 0xff9a4a]][zone.biome];
      instanced(cone(0.16, 0.45, 5), tuft, tufts, { shadow: false, thin: true });
      flowers.forEach((list, i) => instanced(ball(1, 8, 6), [bloom, 0xff8fb8, 0xffffff][i], list, { shadow: false, thin: true }));
      instanced(new THREE.IcosahedronGeometry(1, 1), bush, bushes, { thin: true });
      instanced(new THREE.DodecahedronGeometry(1), 0xb9b2a8, rocks, { thin: true });
    }
  }
  // A burst of light and sparkles for levelling up.
  function levelUp(follow, addEffect) {
    const glow = new THREE.MeshBasicMaterial({ color: 0xffe58a, transparent: true, opacity: 0.6,
      side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    const g = new THREE.Group();
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.3, 5, 24, 1, true), glow);
    pillar.position.y = 2.5;
    g.add(pillar);
    const stars = Array.from({ length: 14 }, (_, i) => {
      const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.16), glow);
      s.userData.a = i / 14 * Math.PI * 2;
      g.add(s);
      return s;
    });
    scene.add(g);
    addEffect(1.6, k => {
      g.position.set(follow.x, 0, follow.z);
      glow.opacity = 0.7 * (1 - k);
      pillar.scale.set(1 + k, 1, 1 + k);
      for (const s of stars) {
        const a = s.userData.a + k * 4;
        s.position.set(Math.cos(a) * (1 + k * 1.5), 0.5 + k * 4 + Math.sin(s.userData.a * 3) * 0.5, Math.sin(a) * (1 + k * 1.5));
      }
    }, () => {
      scene.remove(g);
      g.children.forEach(c => c.geometry.dispose());
      glow.dispose();
    });
  }

  return {
    buildWorld, npcViews: () => npcs, makePet, makeHero, animateHero, makeMonster, animateMonster, levelUp,
    setDetail(fraction) { for (const { mesh, total } of sceneryLists) mesh.count = Math.round(total * fraction); },
    animateWorld(time) {
      if (!crystal) return;
      townLife(time);
      crystal.rotation.y = time * 0.8;
      crystal.position.y = 5 + Math.sin(time * 1.6) * 0.25;
    },
  };
}
