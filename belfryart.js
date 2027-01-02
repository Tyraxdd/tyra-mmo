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
  function floor(look, motif, fit = 1) {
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
      if (!motif) return;
      circle(mid * fit - 14, 14, look.line); circle(mid * fit - 14, 5, look.inlay);
      circle(mid * fit * 0.55, 10, look.line); circle(mid * fit * 0.55, 4, look.inlay);
      g.save(); g.translate(mid, mid); g.scale(fit, fit);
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
  const HALLS = ['keeper', 'warden', 'wraith'].map(id => [id, BELL_ROOMS[id]]);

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
    const x = X + Math.cos(a) * 160 * far, z = -10 + Math.sin(a) * 200 * far;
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

  // ---- the halls, edges and bridges ----
  const paving = floor(COURT, null);
  paving.wrapS = paving.wrapT = THREE.RepeatWrapping;
  const g = { merlon: cyl(0.62, 0.74, 1.5, 7), cap: cyl(0.7, 0.66, 0.3, 7), spike: cone(1, 1, 5), icicle: new THREE.ConeGeometry(1, 1, 5).rotateX(Math.PI) };
  const shell = buildHallShell({ THREE, scene, add, cyl, cone, box, flat, toonMaterial, glow, rand, assets }, {
    halls: DUNGEON_HALLS.belfry, kinds: ['keeper', 'warden', 'wraith'], paving,
    maps: HALLS.map(([id, room]) => floor(id === 'keeper' ? COURT : id === 'warden' ? GAOL : VAULT, motifs[id], room.r / room.far)),
    look: { band: 0x58749a, rock: 0x2b3d5e, root: 0x1d2a46, trim: 0xc89a4e, glow: 0x9ff4ff, runner: 0x2c4a7a, pillar: 0xa9c8ea, paveTint: 0xc4d6ee },
    edges({ ribbon, along, put, back }) {       // a stone kerb under snow, with ice standing behind it
      ribbon(0x4a6388, -0.05, 0.95, -0.08, 0.66);
      ribbon(0xe8f4ff, -0.16, 1.06, 0.64, 0.86);
      along(4.2, 0.45, (x, z, n, turn) => { put(g.merlon, 0x5b77a0, x, 0.7, z, turn); put(g.cap, 0xf4faff, x, 1.58, z, turn); });
      along(2.2, 2.1, (x, z) => { if (back(x, z) && rand(0, 1) < 0.7) { const h = rand(3.5, 9), w = rand(0.8, 1.7); put(g.spike, 0x8fc6ee, x, h / 2 - 0.4, z, rand(0, 6), w, h, w); if (rand(0, 1) < 0.14) glow(scene, 0x6fd8ff, 4, x, h * 0.6, z, 0.35); } });
      along(1.1, 0.3, (x, z) => { const h = rand(1.2, 5), w = rand(0.22, 0.55); put(g.icicle, 0xbfe4ff, x, -1.4 - h / 2, z, 0, w, h, w); });
    },
    light: (x, z) => {
      add(scene, cyl(0.22, 0.32, 3.4, 6), 0x24344f, x, 1.7, z);
      add(scene, box(0.6, 0.75, 0.6), flat(0xffd27a), x, 3.7, z);
      add(scene, cone(0.62, 0.6, 4), 0x8a5f2a, x, 4.35, z);
      add(scene, cyl(0.7, 0.3, 1.6, 6), 0x223252, x, -0.5, z);
      glow(scene, 0xffb347, 3.6, x, 3.7, z, 0.5);
    },
    crown: (x, z) => { add(scene, cone(1.6, 2.6, 4), 0x8a5f2a, x, 9.6, z); glow(scene, 0x7fd4ff, 6, x, 11.4, z, 0.6); },
  });
  const { clear, pillar } = shell;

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
    const px = court.x + Math.cos(a) * (court.far + 5), pz = court.z + Math.sin(a) * (court.far + 5);
    if (clear(px, pz, 4)) pillar(px, pz, rand(1.7, 2.8), -1);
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
  const towers = [0.22, 0.78, 1.22, 1.78].map(k => {
    let r = gaol.far + 6;
    const at = () => ({ x: gaol.x + Math.cos(k * Math.PI) * r, z: gaol.z + Math.sin(k * Math.PI) * r });
    while (!clear(at().x, at().z, 6)) r += 3;
    return { ...at(), back: Math.sin(k * Math.PI) < 0 };
  });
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

  // ---- what moves: the burning lamp, the bell and the falling floor ----
  let last = 0;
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
    shell.update(dt, state.collapsed);
  };
}
