// The look of the game: toon shading, outlines, painted textures, characters and scenery.
// Everything is original and built in code. Real 3D models can later replace these functions one by one.
'use strict';

function createArt(THREE, scene, assets) {
  // ---- materials ----
  const ramp = new THREE.DataTexture(new Uint8Array([58, 66, 80, 100, 124, 150, 175, 197, 215, 230, 241, 249, 253, 255, 255, 255]), 16, 1, THREE.RedFormat);
  ramp.minFilter = ramp.magFilter = THREE.LinearFilter;
  ramp.needsUpdate = true;

  const cache = new Map();
  const wind = { value: 0 }, clouds = { value: 1 };
  const NOISE = `float softNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    vec4 h = fract(sin(vec4(dot(i, vec2(127.1, 311.7)), dot(i + vec2(1, 0), vec2(127.1, 311.7)), dot(i + vec2(0, 1), vec2(127.1, 311.7)), dot(i + vec2(1, 1), vec2(127.1, 311.7)))) * 43758.5453);
    return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }
  float cloudShade(vec2 at, float time, float strength) {
    float n = softNoise(at * 0.045 + time * vec2(0.06, 0.035)) * 0.7 + softNoise(at * 0.11 + time * vec2(0.1, 0.05)) * 0.3;
    return 1.0 - 0.24 * strength * smoothstep(0.42, 0.68, n); }`;  // Toon material with a thin warm light along the edges, which lifts shapes off the background.
  const toonMaterial = options => {
    const material = new THREE.MeshToonMaterial({ gradientMap: ramp, ...options });
    material.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, { cloudTime: wind, cloudAmount: clouds });
      shader.vertexShader = 'varying vec3 vSpot;\n' + shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
        vec4 spot = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          spot = instanceMatrix * spot;
        #endif
        vSpot = (modelMatrix * spot).xyz;`);
      shader.fragmentShader = 'varying vec3 vSpot; uniform float cloudTime; uniform float cloudAmount;\n' + NOISE + '\n' + shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>',
        `outgoingLight *= cloudShade(vSpot.xz, cloudTime, cloudAmount);
        float rim = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);
        outgoingLight += (diffuseColor.rgb * 0.5 + 0.12) * vec3(1.0, 0.93, 0.82) * rim * 0.9;
        #include <opaque_fragment>`);
    };
    return material;
  };
  const toon = color => {
    if (!cache.has(color)) cache.set(color, toonMaterial({ color }));
    return cache.get(color);
  };
  const ink = new THREE.MeshBasicMaterial({ color: 0x3b2438, side: THREE.BackSide, visible: false });   // no drawn outlines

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
  const surfaces = {}, coats = new Map();
  const painted = (color, kind, both = false) => {
    const key = `${color}/${kind}/${both}`;
    if (!coats.has(key)) {
      if (!surfaces[kind]) {
        const map = surfaces[kind] = new THREE.CanvasTexture(paintedSurface(kind));
        map.wrapS = map.wrapT = THREE.RepeatWrapping;
        map.colorSpace = THREE.SRGBColorSpace;
        map.anisotropy = 8;
      }
      coats.set(key, toonMaterial({ color, map: surfaces[kind], side: both ? THREE.DoubleSide : THREE.FrontSide }));
    }
    return coats.get(key);
  };
  const kit3d = { THREE, add, ball, cyl, cone, box, flat: color => flat(color), painted };   // for details.js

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
    t.anisotropy = 16;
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

  const snowTexture = () => canvasTexture(512, (g, s) => {
    g.fillStyle = '#dfeaf5'; g.fillRect(0, 0, s, s);
    blotches(g, s, 80, ['#ffffff', '#b7cdea', '#f6fbff', '#c6d9f0'], 30, 100, 'b0');
    g.lineWidth = 3; g.lineCap = 'round';
    for (let i = 0; i < 260; i++) {      // wind ripples
      const x = rand(0, s), y = rand(0, s), w = rand(14, 40);
      g.strokeStyle = choose(['#ffffffcc', '#a9c2e666']);
      wrapped(s, x, y, (px, py) => { g.beginPath(); g.moveTo(px, py); g.quadraticCurveTo(px + w / 2, py - 6, px + w, py); g.stroke(); });
    }
    for (let i = 0; i < 500; i++) {      // glints
      g.fillStyle = '#ffffff';
      g.fillRect(rand(0, s), rand(0, s), 2, 2);
    }
  });
  const autumnTexture = () => canvasTexture(512, (g, s) => {
    g.fillStyle = '#b9a44a'; g.fillRect(0, 0, s, s);
    blotches(g, s, 90, ['#e0c25a', '#8f8236', '#d49a3e', '#9aa044'], 30, 90, 'b0');
    g.lineWidth = 2; g.lineCap = 'round';
    for (let i = 0; i < 1500; i++) {
      const x = rand(0, s), y = rand(0, s), h = rand(6, 13);
      g.strokeStyle = choose(['#f0d878', '#8a7a2e', '#cfae48']);
      wrapped(s, x, y, (px, py) => { g.beginPath(); g.moveTo(px, py); g.quadraticCurveTo(px + 2, py - h / 2, px + rand(-4, 4), py - h); g.stroke(); });
    }
  });
  const cobbleTexture = () => canvasTexture(256, (g, s) => {
    g.fillStyle = '#8d7358'; g.fillRect(0, 0, s, s);
    const n = 6, cell = s / n;
    for (let row = 0; row < n; row++) {
      for (let col = 0; col < n; col++) {
        const x = col * cell + (row % 2) * cell / 2, y = row * cell, fill = choose(['#c9a574', '#bd9868', '#d5b383', '#b49064']);
        const w = cell - rand(4, 9), h = cell - rand(4, 9);
        wrapped(s, x, y, (px, py) => {
          g.fillStyle = fill; g.beginPath(); g.roundRect(px + 2, py + 2, w, h, 13); g.fill();
          g.fillStyle = '#fff0cc55'; g.beginPath(); g.roundRect(px + 7, py + 5, w - 14, 6, 3); g.fill();
        });
      }
    }
  });
  const waterTexture = () => canvasTexture(256, (g, s) => {
    g.fillStyle = '#4cc4e4'; g.fillRect(0, 0, s, s);
    blotches(g, s, 30, ['#8ff0f4', '#2f9ed0'], 20, 60, 'cc');
    g.lineWidth = 3; g.lineCap = 'round'; g.strokeStyle = '#ffffffaa';
    for (let i = 0; i < 40; i++) {
      const x = rand(0, s), y = rand(0, s), r = rand(8, 20), from = rand(0, 5);
      wrapped(s, x, y, (px, py) => { g.beginPath(); g.arc(px, py, r, from, from + 1.6); g.stroke(); });
    }
  });
  const tiled = texture => { texture.wrapS = texture.wrapT = THREE.RepeatWrapping; return texture; };
  const cobble = toonMaterial({ map: tiled(cobbleTexture()) });
  const water = new THREE.MeshBasicMaterial({ map: tiled(waterTexture()) });
  water.onBeforeCompile = shader => {
    shader.uniforms.waterTime = wind;
    shader.vertexShader = 'varying vec3 vPool;\n' + shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vPool = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = 'varying vec3 vPool; uniform float waterTime;\n' + shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      vec2 w = vPool.xz;
      float ripple = sin(w.x * 2.1 + waterTime * 1.7) + sin(w.y * 2.7 - waterTime * 1.3) + sin((w.x + w.y) * 1.6 + waterTime * 2.2);
      diffuseColor.rgb *= 0.92 + 0.07 * ripple;
      diffuseColor.rgb += pow(max(0.0, sin(w.x * 5.3 + waterTime * 2.0) * sin(w.y * 4.7 - waterTime * 2.4)), 14.0) * 0.8;`);
  };
  // ---- depth ----
  // A soft round patch, used for the shade under things and for colour variation on the ground.
  const softTexture = canvasTexture(128, g => {
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, '#ffff'); grad.addColorStop(0.55, '#fffc'); grad.addColorStop(1, '#fff0');
    g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
  });
  const flatPlane = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  const softMaterial = (color, opacity) => new THREE.MeshBasicMaterial({ map: softTexture, color, opacity, transparent: true, depthWrite: false });
  const shadeMaterial = softMaterial(0x14182e, 0.42);
  // contact shade: keeps characters and props sitting on the ground instead of floating over it
  function blob(parent, radius, y = 0.05) {
    const m = new THREE.Mesh(flatPlane, shadeMaterial);
    m.scale.setScalar(radius);
    m.position.y = y;
    m.userData.shade = true;
    parent.add(m);
    return m;
  }
  function softPatches(places, color, opacity, y) {
    const mesh = new THREE.InstancedMesh(flatPlane, softMaterial(color, opacity), places.length);
    const o = new THREE.Object3D();
    places.forEach((p, i) => {
      o.position.set(p.x, y, p.z);
      o.scale.set(p.s, 1, p.s * (p.stretch || 1));
      o.rotation.set(0, p.r || 0, 0);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
    });
    scene.add(mesh);
    return mesh;
  }
  // A soft halo of light round anything that shines.
  const glowMaterials = new Map();
  function glow(parent, color, size, x = 0, y = 0, z = 0, opacity = 0.55) {
    opacity *= 0.6;       // glow is for picking things out, not for everything
    const key = `${color}/${opacity}`;
    if (!glowMaterials.has(key)) glowMaterials.set(key, new THREE.SpriteMaterial({ map: softTexture, color, opacity, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    const sprite = new THREE.Sprite(glowMaterials.get(key));
    sprite.scale.setScalar(size);
    sprite.position.set(x, y, z);
    sprite.raycast = () => {};        // never gets in the way of clicking
    parent.add(sprite);
    return sprite;
  }

  // ---- drifting specks: pollen, snow and falling leaves round the player ----
  const SPECKS = 100, AREA = 46, HEIGHT = 12;
  const AIR = {    // colours, size, fall speed, sideways drift
    town:  { colors: [0xfff3c0, 0xffffff], size: 0.16, fall: 0.15, drift: 0.5 },
    0:     { colors: [0xfff59a, 0xffffff, 0xffb9d5], size: 0.2, fall: 0.35, drift: 0.8 },
    1:     { colors: [0xffffff, 0xeaf6ff], size: 0.24, fall: 1.5, drift: 0.7 },
    2:     { colors: [0xffa63a, 0xf0d050, 0xe0702c], size: 0.3, fall: 0.9, drift: 1.6 },
    3:     { colors: [0xd8d0e8, 0x9a90b0], size: 0.18, fall: 0.25, drift: 1.2 },     // dust over the Castle
    4:     { colors: [0x9a6aff, 0x4ad8c0], size: 0.22, fall: -0.2, drift: 0.5 },     // motes rising in the Depths
    5:     { colors: [0xf0d090, 0xe0b868], size: 0.14, fall: 0.5, drift: 3.2 },      // blowing sand
    6:     { colors: [0xc0e070, 0x8ab060], size: 0.2, fall: -0.1, drift: 0.4 },      // midges over the Swamp
    7:     { colors: [0x80d0ff, 0xff90f0, 0xffffff], size: 0.24, fall: -0.25, drift: 0.3 },
    8:     { colors: [0xff7a1a, 0xffc040, 0x8a7068], size: 0.2, fall: -0.8, drift: 0.8 },    // embers rising
    9:     { colors: [0xffffff, 0xd0f0ff], size: 0.3, fall: 0.1, drift: 3.6 },                // wisps of cloud
    10:    { colors: [0xa060ff, 0x605070], size: 0.24, fall: -0.15, drift: 0.4 },
    11:    { colors: [0xff4050, 0x80102a, 0xffd0d0], size: 0.22, fall: -0.45, drift: 0.2 },
  };
  const speckGeo = new THREE.BufferGeometry(), seeds = [];
  speckGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SPECKS * 3), 3));
  speckGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(SPECKS * 3), 3));
  for (let i = 0; i < SPECKS; i++) seeds.push([rand(0, AREA), rand(0, HEIGHT), rand(0, AREA), rand(0, 6.3), rand(0.7, 1.3)]);
  const specks = new THREE.Points(speckGeo, new THREE.PointsMaterial({ map: softTexture, size: 0.2, vertexColors: true, transparent: true, depthWrite: false }));
  specks.frustumCulled = false;
  specks.raycast = () => {};
  scene.add(specks);
  let air = null;
  function drift(time, focus) {
    const zone = tiles.find(t => outside(t, focus.x, focus.z) <= 0);
    const next = AIR[zone?.id === 'town' ? 'town' : zone?.biome ?? 0] || AIR[0];
    if (next !== air) {
      air = next;
      specks.material.size = air.size;
      const color = new THREE.Color();
      for (let i = 0; i < SPECKS; i++) color.set(air.colors[i % air.colors.length]).toArray(speckGeo.attributes.color.array, i * 3);
      speckGeo.attributes.color.needsUpdate = true;
    }
    const pos = speckGeo.attributes.position.array, wrap = (v, size) => ((v % size) + size) % size;
    seeds.forEach(([x, y, z, phase, pace], i) => {
      // fixed in the world and repeating, so walking moves past them
      pos[i * 3] = focus.x - AREA / 2 + wrap(x + Math.sin(time * 0.7 + phase) * air.drift + time * air.drift * 0.4 - focus.x, AREA);
      pos[i * 3 + 1] = wrap(y - time * air.fall * pace, HEIGHT) + 0.3;
      pos[i * 3 + 2] = focus.z - AREA / 2 + wrap(z + Math.cos(time * 0.5 + phase) * air.drift - focus.z, AREA);
    });
    speckGeo.attributes.position.needsUpdate = true;
  }

  // A copy of a shape that is darker towards the bottom, for leaves, bushes, grass and rocks.
  function shaded(geo) {
    const g = geo.clone();
    g.computeBoundingBox();
    const { min, max } = g.boundingBox, pos = g.attributes.position, colors = [];
    for (let i = 0; i < pos.count; i++) {
      const up = (pos.getY(i) - min.y) / (max.y - min.y || 1), light = 0.56 + 0.56 * up;
      colors.push(light * 0.98, light, light * (1.1 - 0.12 * up));
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    return g;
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
  // Colours for each armor weight. Cloth uses the class's own colours.
  const gearColors = (type, look) => ({
    cloth: { main: look.main, trim: look.trim },
    leather: { main: 0x8a5a36, trim: 0xd0a066 },
    mail: { main: 0x8e9bae, trim: 0x55627a },
    plate: { main: 0xdfe6ee, trim: 0xffc93c },
  })[type];
  // dungeon boss pieces keep colours of their own
  const HIVE_COLORS = { brood: { main: 0xe8900f, trim: 0x2a1c14 }, queen: { main: 0xffc51f, trim: 0x3a2410 },
    frost: { main: 0x6faee0, trim: 0x8a5f2a }, bell: { main: 0xe4f2ff, trim: 0xc8913e },
    forge: { main: 0xb45c2c, trim: 0x2a2326 }, crown: { main: 0x5a3a9a, trim: 0xe8c25a },
  abyss: { main: 0x1c2a5a, trim: 0x40e0ff }, sun: { main: 0x1c48b8, trim: 0xffc83a } };
  // Two pairs of clear wings on the back instead of a cloak.
  function royalWings(body) {
    const clear = new THREE.MeshBasicMaterial({ color: 0xd8f4ff, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false });
    for (const side of [-1, 1]) for (const [y, length, tilt] of [[1.22, 0.62, 0.55], [0.92, 0.45, -0.35]]) {
      const wing = add(body, new THREE.CircleGeometry(1, 20), clear, side * length * 0.8, y + Math.sin(tilt) * length * 0.7, -0.42);
      wing.scale.set(length, length * 0.38, 1);
      wing.rotation.z = side * tilt;
      wing.castShadow = false;
      add(body, cyl(0.018, 0.018, length * 1.6, 5), 0xffc51f, side * length * 0.75, y + Math.sin(tilt) * length * 0.65, -0.41, 0).rotation.z = side * (tilt - Math.PI / 2);
    }
    add(body, ball(0.11), flat(0xffd34a), 0, 1.1, -0.36, 0.15);
  }
  // ---- people (people.js) ----
  // The one stiff thing on a back that the game builds itself (robes, armor and capes are clothes.js).
  function outerwear({ torso, worn }) {
    if (worn.cloak && worn.skin?.cloak === 'queen') royalWings(torso);
  }
  let people = null;
  const folk = () => people ||= createPeople(THREE, scene, assets, { toonMaterial, add, ball, cyl, cone, box, glow, blob, flat,
    LOOKS, HIVE_COLORS, gearColors, outerwear });
  // Townspeople come fully dressed. Pass `worn` for a player, who starts in plain clothes.
  function makeHero(classId, worn, body) {
    const look = LOOKS[classId];
    if (worn) body = { ...defaultLook(), ...body };
    else {
      const female = ['priest', 'healer', 'enchanter', 'hunter'].includes(classId);
      const sex = body?.sex || (female ? 'female' : 'male');
      body = { sex, hair: body?.hair ?? (sex === 'female' ? 2 : 0), hairColor: body?.hairColor, eyeColor: body?.eyeColor, extras: body?.extras || [] };
      const armored = { paladin: 'plate', warrior: 'plate', hunter: 'leather', rogue: 'leather', smith: 'leather' }[classId];
      worn = { chest: armored || 'cloth', pants: armored || 'cloth', boots: 'leather', belt: 'leather' };
      if (armored === 'plate') Object.assign(worn, { shoulders: 'plate', gloves: 'plate' });
      if (classId === 'wizard') worn.helmet = 'cloth';
      const weapon = { paladin: 'Sword', warrior: 'Axe', wizard: 'Staff', enchanter: 'Staff', priest: 'Staff', hunter: 'Bow', smith: 'Axe' }[classId];
      if (weapon) worn.weapon = weapon;
    }
    const hairColor = body.hairColor === undefined ? look.hair : HAIR_COLORS[body.hairColor];
    const iris = body.eyeColor === undefined ? look.iris : EYE_COLORS[body.eyeColor];
    // `hair` stays the creator's number; the colour and style are looked up here
    const styled = { ...body, hairStyle: HAIR_STYLES[body.sex][body.hair], hairColor, iris };
    return folk().build(classId, worn, { ...styled, hairColorIndex: body.hairColor }, null);
  }
  const animateHero = (hero, time, moving, casting, who) => folk().animate(hero, time, moving, casting, who);
  // How far to move towards a goal this frame: quick at first, gentle at the end.
  const eased = (from, to, rate, dt) => from + (to - from) * (1 - Math.exp(-rate * dt));
  // Turns a figure towards `face` over a few frames instead of snapping there.
  function turn(figure, face) {
    const s = figure.userData, now = performance.now() / 1000;
    const dt = Math.min(0.05, now - (s.turnedAt ?? now));
    s.turnedAt = now;
    if (s.face === undefined) s.face = face;
    const off = Math.atan2(Math.sin(face - s.face), Math.cos(face - s.face));
    s.face += off * (1 - Math.exp(-16 * dt));
    return s.face;
  }
  // Warlock minions: an imp that casts and a demon that holds the line. Their bodies were made in Blender, painted as they
  // are, on the skeletons of two models from the monster pack.
  function makePet(type) {
    const g = new THREE.Group(), body = new THREE.Group();
    const [model, size, light, halo] = { imp: ['Flying_Demon', 0.55, 0xff7a2a, 1.6], demon: ['Big_Demon', 1.3, 0x9a4aff, 2.6], reaver: ['Reaver_Demon', 1.25, 0xff5a1a, 2.2] }[type];
    g.add(body);
    creatures ||= createCreatures(THREE, scene, assets, { toonMaterial, glow, blob });
    const height = creatures.build(g, body, { model });
    glow(body, light, halo, 0, height * 0.55, 0, 0.3);   // in the body, so it flies with it
    g.scale.setScalar(size);
    scene.add(g);
    return g;
  }
  // `pet` is the minion in the rules. The demon walks or runs to match its pace; the imp flies, tipping forward as it goes.
  // The big demons' tails are swung here, on top of whatever the body is doing: a slow curl standing, quicker on the
  // move, and a lash with each blow.
  function swayTail(view, time, me) {
    if (!me.tail) {
      me.tail = [];
      view.traverse(o => { if (o.isBone && /^Tail\d/.test(o.name)) me.tail.push({ bone: o, rest: o.quaternion.clone() }); });
    }
    if (!me.tail.length) return;
    const dt = Math.max(0, Math.min(0.1, time - (me.tailAt ?? time)));
    me.tailAt = time;
    // the beat is counted up rather than taken from the clock, so a change of pace never makes the tail jump
    me.beat = (me.beat || 0) + dt * (me.model.moving ? 7 : 2);
    const wide = (me.model.moving ? 0.2 : 0.16) + (me.punch || 0) * 0.3;
    me.wide = (me.wide ?? wide) + (wide - (me.wide ?? wide)) * Math.min(1, dt * 8);
    const turn = new THREE.Quaternion(), axis = new THREE.Vector3();
    me.tail.forEach(({ bone, rest }, i) => {
      bone.quaternion.copy(rest);
      bone.parent.updateWorldMatrix(true, false);
      bone.parent.getWorldQuaternion(turn).invert();
      axis.set(0, 1, 0).applyQuaternion(turn);
      bone.quaternion.premultiply(turn.setFromAxisAngle(axis, Math.sin(me.beat - i * 0.8) * me.wide * (0.6 + i * 0.25)));
    });
  }
  function animatePet(view, time, pet) {
    const me = view.userData, d = me.model, body = view.children[0], at = view.position;
    const dt = Math.min(0.1, Math.max(0, time - (me.at ?? time)));
    const speed = me.was && dt > 0 ? Math.min(12, Math.hypot(at.x - me.was.x, at.z - me.was.z) / dt) : 0;
    me.was = { x: at.x, z: at.z };
    me.at = time;
    me.speed = (me.speed || 0) + (speed - (me.speed || 0)) * Math.min(1, dt * 8);
    const flies = pet?.type === 'imp';
    // two thresholds each, so it never flickers between standing, walking and running
    d.moving = me.speed > (d.moving ? 0.4 : 0.9);
    me.running = me.speed > (me.running ? 2.8 : 3.8);
    // a swing throws the whole weight forward and down as it lands
    if (!flies) {
      if ((pet?.hits || 0) > (me.hits ?? (pet?.hits || 0))) me.punch = 1;
      me.hits = pet?.hits || 0;
      me.punch = Math.max(0, (me.punch || 0) - dt * 3.5);
      const slam = Math.sin(me.punch * Math.PI);
      body.position.z = slam * 0.4;
      body.scale.set(1 + slam * 0.05, 1 - slam * 0.08, 1 + slam * 0.05);
    }
    if (flies) {
      body.position.y = 0.95 + Math.sin(time * 2.6) * 0.14 + Math.sin(time * 6.1) * 0.03;
      d.acts.idle.timeScale = 1 + Math.min(1.1, me.speed * 0.17);     // wings beat harder on the move
    } else {
      const [walk, run] = d.gaits, gait = me.running ? run : walk;
      if (gait) {
        gait.timeScale = Math.max(0.7, Math.min(1.6, me.speed / (gait === walk ? 2.2 : 5)));
        d.acts.move = gait;
      }
    }
    view.rotation.order = 'YXZ';
    view.rotation.x += (Math.min(flies ? 0.32 : 0.1, me.speed * (flies ? 0.05 : 0.014)) - view.rotation.x) * Math.min(1, dt * 7);
    creatures.animate(view, time, !!pet?.fighting, pet, true);
    swayTail(view, time, me);
  }

  // ---- creatures ----
  // Each builder fills `body`, returns how high its head is, and lists any legs that walk.
  const shade = (color, by) => new THREE.Color(color).multiplyScalar(by).getHex();
  const eyes = (body, y, z, gap, r = 0.09, color = 0x1d1420) => {
    for (const side of [-1, 1]) {
      add(body, ball(r, 12, 10), typeof color === 'number' ? flat(color) : color, side * gap, y, z);
      add(body, ball(r * 0.35, 8, 6), flat(0xffffff), side * gap - r * 0.25, y + r * 0.35, z + r * 0.8);
    }
  };
  // a leg that swings from the hip
  const limb = (body, legs, x, y, z, length, thick, color) => {
    const hip = new THREE.Group();
    hip.position.set(x, y, z);
    body.add(hip);
    add(hip, cyl(thick, thick * 0.85, length, 8), color, 0, -length / 2, 0, 0.1);
    add(hip, ball(thick * 1.15, 10, 8), shade(color, 0.75), 0, -length, 0.05, 0.1).scale.set(1, 0.7, 1.25);
    legs.push(hip);
    return hip;
  };
  // A smooth rounded body part: a ball `radii` big, pushed about by `shape` and coloured point by point by `tone`.
  // Both are given points of the ball of size one, so they read the same whatever the part's size.
  let hideMaterial = null;
  const sculpt = (parent, radii, at, shape, tone) => {
    const geo = new THREE.SphereGeometry(1, 24, 18), pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3), p = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i);
      tone(p).toArray(colors, i * 3);
      shape?.(p);
      pos.setXYZ(i, p.x * radii[0], p.y * radii[1], p.z * radii[2]);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    return add(parent, geo, hideMaterial ||= toonMaterial({ vertexColors: true }), ...at);
  };
  // A curved, narrowing rod through `points`: horns, tusks, legs and tails.
  const taper = (parent, points, from, to, color) => {
    const curve = new THREE.CatmullRomCurve3(points.map(q => new THREE.Vector3(...q)));
    const geo = new THREE.TubeGeometry(curve, 10, 1, 7), pos = geo.attributes.position, p = new THREE.Vector3();
    for (let i = 0; i <= 16; i++) {
      const middle = curve.getPointAt(i / 16), r = from + (to - from) * i / 16;
      for (let j = 0; j <= 10; j++) {
        const k = i * 8 + j;
        p.fromBufferAttribute(pos, k).sub(middle).multiplyScalar(r).add(middle);
        pos.setXYZ(k, p.x, p.y, p.z);
      }
    }
    for (const [t, r] of [[0, from], [1, to]]) add(parent, ball(r, 7, 5), color, ...curve.getPointAt(t).toArray());
    return add(parent, geo, color);
  };
  const CREATURES = {
    beetle(body, def, legs) {
      const shell = new THREE.Color(def.color), dark = shade(def.color, 0.4), bone = 0xf2e2bc;
      // two wing cases, glossy along the top and dark at the rim
      for (const side of [-1, 1]) {
        sculpt(body, [0.43, 0.5, 0.82], [side * 0.28, 0.6, -0.22], p => {
          if (p.y < -0.25) p.y = -0.25 + (p.y + 0.25) * 0.25;
          p.x *= 1 - 0.25 * Math.max(0, -p.z);
        }, p => {
          const c = shell.clone().multiplyScalar(0.55 + 0.6 * Math.max(0, p.y));
          const sheen = Math.max(0, 1 - Math.hypot(p.x * side + 0.15, p.y - 0.85, p.z - 0.15) * 2.2);
          return c.lerp(new THREE.Color(0xffffff), sheen * 0.6);
        });
      }
      sculpt(body, [0.5, 0.34, 0.34], [0, 0.66, 0.5], null, p => shell.clone().multiplyScalar(0.4 + 0.35 * Math.max(0, p.y)));
      sculpt(body, [0.3, 0.27, 0.3], [0, 0.55, 0.85], null, p => new THREE.Color(dark).multiplyScalar(0.8 + 0.5 * Math.max(0, p.y)));
      eyes(body, 0.62, 1.08, 0.18, 0.085, 0xffe27a);
      taper(body, [[0, 0.75, 0.98], [0, 1.02, 1.2], [0, 1.3, 1.2], [0, 1.46, 1.04]], 0.11, 0.015, bone);
      for (const side of [-1, 1]) {
        taper(body, [[side * 0.14, 0.46, 1.06], [side * 0.3, 0.42, 1.28], [side * 0.14, 0.4, 1.46]], 0.065, 0.012, bone);
        taper(body, [[side * 0.14, 0.75, 1.02], [side * 0.34, 0.98, 1.16], [side * 0.52, 0.96, 1.26]], 0.022, 0.014, dark);
        add(body, ball(0.045, 10, 8), dark, side * 0.52, 0.96, 1.26);
        for (const z of [-0.6, -0.08, 0.44]) {
          const leg = new THREE.Group();
          leg.position.set(side * 0.44, 0.5, z);
          body.add(leg);
          legs.push(leg);
          taper(leg, [[0, 0, 0], [side * 0.26, 0.1, 0.04], [side * 0.42, -0.06, 0.07]], 0.085, 0.055, dark);
          taper(leg, [[side * 0.42, -0.06, 0.07], [side * 0.54, -0.3, 0.1], [side * 0.62, -0.48, 0.16]], 0.055, 0.02, dark);
        }
      }
      return 1.25;
    },
    boar(body, def, legs) {
      const coat = new THREE.Color(def.color), dark = shade(def.color, 0.5), pale = shade(def.color, 1.4);
      const hide = p => coat.clone().multiplyScalar(0.82 + 0.26 * Math.max(0, p.y))
        .lerp(new THREE.Color(pale), Math.max(0, -p.y - 0.35) * 0.9);
      // one heavy body, high at the shoulders and narrow at the hips
      sculpt(body, [0.54, 0.52, 0.84], [0, 0.82, -0.14], p => {
        const front = (p.z + 1) / 2;
        p.x *= 0.78 + 0.3 * front;
        p.y *= 0.82 + 0.28 * front;
        if (p.y > 0) p.y *= 1 + 0.16 * Math.exp(-((p.z - 0.35) ** 2) * 6);
      }, hide);
      sculpt(body, [0.42, 0.42, 0.52], [0, 0.82, 0.68], p => {
        const snout = Math.max(0, p.z);
        p.x *= 1 - 0.42 * snout;
        p.y = p.y * (1 - 0.38 * snout) - 0.2 * snout * snout;
      }, hide);
      sculpt(body, [0.22, 0.18, 0.1], [0, 0.68, 1.17], null, p => new THREE.Color(0xd9927c).multiplyScalar(0.85 + 0.2 * Math.max(0, p.y)));
      for (const side of [-1, 1]) {
        add(body, ball(0.038, 10, 8), 0x3a1c18, side * 0.08, 0.68, 1.26).scale.set(0.8, 1.3, 0.6);
        taper(body, [[side * 0.17, 0.58, 1.04], [side * 0.33, 0.58, 1.18], [side * 0.34, 0.76, 1.22], [side * 0.29, 0.9, 1.18]], 0.065, 0.008, 0xfff1d0);
        add(body, ball(0.07, 12, 10), 0x24141a, side * 0.25, 0.95, 1.0);
        add(body, ball(0.026, 8, 6), flat(0xff6a3a), side * 0.275, 0.965, 1.055);
        taper(body, [[side * 0.13, 1.06, 0.99], [side * 0.3, 1.04, 0.96]], 0.045, 0.03, dark);     // a heavy brow
        const ear = add(body, cone(0.15, 0.36, 12), def.color, side * 0.3, 1.22, 0.62);
        ear.rotation.set(-0.35, 0, -side * 0.5);
        ear.scale.z = 0.45;
        add(ear, cone(0.09, 0.24, 10), 0xd9927c, 0, -0.02, 0.075).scale.z = 0.4;
        for (const z of [-0.6, 0.34]) {
          const leg = new THREE.Group();
          leg.position.set(side * 0.31, 0.62, z);
          body.add(leg);
          legs.push(leg);
          taper(leg, [[0, 0.06, 0], [0, -0.22, z > 0 ? 0.03 : -0.08], [0, -0.48, 0.01]], z > 0 ? 0.18 : 0.17, 0.085, def.color);
          add(leg, cyl(0.09, 0.115, 0.13, 10), 0x2e2026, 0, -0.545, 0.02);
        }
      }
      // a crest of bristles over the shoulders and down the back
      for (let i = 0; i < 22; i++) {
        const z = 0.72 - i * 0.07, y = z > 0.4 ? 1.2 : 1.3 + 0.12 * Math.exp(-((z - 0.18) ** 2) * 5) - Math.max(0, -z - 0.2) * 0.2;
        const long = 0.3 - Math.abs(z - 0.2) * 0.14;
        add(body, cone(0.055, long, 6), dark, Math.sin(i * 2.4) * 0.05, y, z).rotation.set(-0.7, 0, Math.sin(i * 1.7) * 0.25);
      }
      taper(body, [[0, 0.92, -0.9], [0, 1.02, -1.08], [0.06, 0.92, -1.14], [0.02, 0.84, -1.08]], 0.045, 0.02, def.color);
      add(body, ball(0.07, 8, 6), dark, 0.02, 0.83, -1.08).scale.y = 1.5;
      return 1.5;
    },    wisp(body, def) {
      const glowing = new THREE.MeshBasicMaterial({ color: def.color });
      add(body, new THREE.OctahedronGeometry(0.42), glowing, 0, 1.15, 0, 0.08).scale.y = 1.35;
      glow(body, def.color, 2.4, 0, 1.15, 0, 0.55);
      eyes(body, 1.22, 0.34, 0.13, 0.08);
      for (let i = 0; i < 4; i++) {
        const a = i / 4 * Math.PI * 2;
        add(body, new THREE.OctahedronGeometry(0.13), glowing, Math.cos(a) * 0.75, 0.85 + (i % 2) * 0.55, Math.sin(a) * 0.75, 0.15);
      }
      return 1.85;
    },

  };
  // ---- monsters ----
  let creatures = null;
  // Champions and queens wear a small crown.
  const crown = (body, y, z = 0) => {
    add(body, cyl(0.24, 0.19, 0.14, 14), 0xffd23f, 0, y + 0.08, z, 0.1);
    for (let i = 0; i < 5; i++) add(body, cone(0.06, 0.22, 6), 0xffd23f, Math.cos(i * 1.257) * 0.2, y + 0.24, z + Math.sin(i * 1.257) * 0.2, 0.12);
  };
  // A creature made of dozens of little shapes costs the graphics card one call for each, and a pack of them brought
  // the frame rate down. So the still shapes are welded into one (per moving part, coloured point by point), and every
  // creature of the same look shares the result.
  const templates = new Map();
  let welded = null, weldedFlat = null;
  function weld(part, skip = []) {
    part.updateMatrixWorld(true);
    const inverse = new THREE.Matrix4().copy(part.matrixWorld).invert(), groups = new Map(), done = [];
    const walk = o => {
      if (skip.includes(o)) return;
      if (o.isMesh && o.material.visible !== false && !o.material.transparent && !o.material.map) done.push(o);
      o.children.forEach(walk);
    };
    walk(part);
    for (const mesh of done) {
      const flatOne = !!mesh.material.isMeshBasicMaterial;
      if (!groups.has(flatOne)) groups.set(flatOne, { position: [], normal: [], color: [] });
      const into = groups.get(flatOne), geo = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
      geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse, mesh.matrixWorld));
      const position = geo.attributes.position, normal = geo.attributes.normal, own = mesh.material.vertexColors && geo.attributes.color, c = mesh.material.color;
      for (let i = 0; i < position.count; i++) {
        into.position.push(position.getX(i), position.getY(i), position.getZ(i));
        into.normal.push(normal.getX(i), normal.getY(i), normal.getZ(i));
        into.color.push(c.r * (own ? own.getX(i) : 1), c.g * (own ? own.getY(i) : 1), c.b * (own ? own.getZ(i) : 1));
      }
    }
    for (const mesh of done) {      // anything hung on a welded shape stays with the part
      for (const child of [...mesh.children]) if (!done.includes(child)) part.attach(child);
    }
    for (const mesh of done) mesh.removeFromParent();
    for (const [flatOne, data] of groups) {
      const geo = new THREE.BufferGeometry();
      for (const name of ['position', 'normal', 'color']) geo.setAttribute(name, new THREE.Float32BufferAttribute(data[name], 3));
      const material = flatOne ? (weldedFlat ||= new THREE.MeshBasicMaterial({ vertexColors: true })) : (welded ||= toonMaterial({ vertexColors: true }));
      const mesh = new THREE.Mesh(geo, material);
      mesh.receiveShadow = true;
      mesh.castShadow = !flatOne;
      part.add(mesh);
    }
  }
  // The body and legs of one of the creatures built here, into `body`. Returns the height of its head.
  function shaped(body, m, legs) {
    const key = [m.def.body, m.def.color, !!m.champion].join('/');
    let made = templates.get(key);
    if (!made) {
      made = { body: new THREE.Group(), legs: [] };
      made.top = CREATURES[m.def.body](made.body, m.def, made.legs);
      if (m.champion) crown(made.body, made.top, 0.1);
      made.legs.forEach((leg, i) => { weld(leg); leg.userData.leg = i; for (const o of leg.children) o.castShadow = false; });
      weld(made.body, made.legs);
      templates.set(key, made);
    }
    for (const child of made.body.children) {
      const copy = child.clone();
      body.add(copy);
      if (copy.userData.leg !== undefined) legs[copy.userData.leg] = copy;
    }
    return made.top;
  }
  function makeMonster(m) {
    const g = new THREE.Group(), body = new THREE.Group();
    g.add(body);
    const color = m.def.color, size = m.def.size * (m.champion ? CHAMPION.size : m.elite ? ELITE.size : 1);
    creatures ||= createCreatures(THREE, scene, assets, { toonMaterial, glow, blob });
    // no two alike: one of four shades of its colour, and (bosses and champions apart) its own size
    const plain = !m.def.boss && !m.champion && !m.elite, n = (m.id * 7 + 3) % 11;
    const shade = hex => hex === undefined || !plain ? hex : new THREE.Color(hex).offsetHSL([-0.07, 0, 0.025, 0.065][n % 4], 0, [-0.1, 0, 0.09, -0.04][n % 4]).getHex();
    const crownZ = m.champion || m.def.boss === 'queen' ? { wolf: 0.75, boar: 0.75, beetle: 0.65, drake: 0.86, crawler: 0.48 }[m.def.body] || 0 : undefined;
    const height = creatures.build(g, body, { ...m.def, color: shade(m.def.color) }, { champion: m.champion, ranged: m.ranged, crown: crownZ });
    if (height) {
      if (crownZ !== undefined) crown(body, g.userData.crownY ?? height - 0.05, crownZ);   // over the head
      if (m.def.boss === 'keeper') {        // the lantern he is named for, hanging from his fist
        const lamp = new THREE.Group(), hand = body.getObjectByName('handL');
        body.updateMatrixWorld(true);
        if (hand) hand.getWorldPosition(lamp.position); else lamp.position.set(1.05, height * 0.55, 0.5);
        lamp.position.y -= 0.42;
        lamp.position.z += 0.08;
        lamp.scale.setScalar(0.7);
        add(lamp, box(0.26, 0.36, 0.26), flat(0xffd27a), 0, 0, 0);
        add(lamp, cone(0.25, 0.2, 4), 0x8a5f2a, 0, 0.27, 0);
        add(lamp, box(0.3, 0.06, 0.3), 0x8a5f2a, 0, -0.21, 0);
        add(lamp, cyl(0.02, 0.02, 0.3, 5), 0x3a2c22, 0, 0.5, 0);
        glow(lamp, 0xffb347, 1.8, 0, 0, 0, 0.85);
        body.add(lamp);
        if (hand) { lamp.updateMatrixWorld(true); hand.attach(lamp); }
      }
      // the warden's chains are part of his model
      if (m.def.boss === 'warden') glow(body, 0x6fd8ff, 2.4, 0, height * 0.55, 0, 0.3);
      g.scale.setScalar(size * (plain ? 0.84 + n * 0.032 : 1));
      g.userData.body = body;
      if (plain && g.userData.model) g.userData.model.pace = 0.8 + (m.id * 13 % 9) * 0.05;
      if (m.rare) makeRare(g, m.rare, height);
      if (m.event === 'boss') g.scale.multiplyScalar(1.75);     // a world boss towers over everything
      g.traverse(o => { o.userData.monsterId = m.id; });
      scene.add(g);
      return g;
    }
    const legs = [];
    let top;
    // a rare one is recoloured piece by piece, so it is built on its own
    if (m.rare) {
      top = CREATURES[m.def.body](body, m.def, legs);
      if (m.champion) crown(body, top, 0.1);
    } else top = shaped(body, m, legs);
    g.scale.setScalar(size);
    Object.assign(g.userData, { body, legs });
    blob(g, 1.15);
    if (m.rare) makeRare(g, m.rare, top);
    if (m.event === 'boss') g.scale.multiplyScalar(1.75);
    g.traverse(o => { o.userData.monsterId = m.id; });
    scene.add(g);
    return g;
  }
  // A creature that has curled up sits low; a golden one glints.
  function posture(view, m, time) {
    const body = view.userData.body;
    if (!body) return;
    const low = m.shell > 0 && !m.champion ? 0.68 : 1;
    view.userData.low = (view.userData.low ?? 1) + (low - (view.userData.low ?? 1)) * 0.25;
    view.scale.y = view.scale.x * view.userData.low;
    if (view.userData.shine) view.userData.shine.material.opacity = 0.45 + Math.sin(time * 5) * 0.25;
  }
  // Golden ones are gilded and lit; giants are simply enormous. A pack leader wears the colour of its trait.
  const RARE_LOOK = { golden: [0xffc82e, 0.85, 0x4a3200, 0xffd34a, 1.18], raging: [0xff3018, 0.8, 0x801000, 0xff5030, 1.4],
    mending: [0x5fe07a, 0.55, 0x0c3a12, 0x7dff8a, 1.4], stoneskin: [0x8a8078, 0.9, 0x4a4844, 0xcfd8e6, 1.45], bursting: [0xc050ff, 0.75, 0x52128a, 0xd07aff, 1.4] };
  function makeRare(g, rare, height) {
    if (rare === 'giant') return g.scale.multiplyScalar(1.65);
    const [tint, mix, ember, halo, grown] = RARE_LOOK[rare] || RARE_LOOK.golden;
    g.scale.multiplyScalar(grown);
    const gold = new THREE.Color(tint);
    g.traverse(o => {
      if (!o.isMesh || !o.material?.color) return;
      const from = o.material;
      o.material = from.clone();
      // a copy does not take the drawing rules along: without them the eyes and embers of a rare one go dark
      o.material.onBeforeCompile = from.onBeforeCompile;
      o.material.customProgramCacheKey = from.customProgramCacheKey;
      o.material.color.lerp(gold, mix);
      if (o.material.emissive) o.material.emissive.setHex(ember);
    });
    g.userData.shine = glow(g, halo, Math.max(2, height * 2), 0, height * 0.6, 0, 0.6);
  }
  // Champions and the Hive's big bees throw their whole body into a warned attack: they rear back and tremble while
  // it winds up, then leap (round blows) or lunge (sweeps and charges) as it lands.
  function strikePose(view, time, m) {
    const data = view.userData, body = data.body;
    if (!body || !(m.champion || m.elite || m.type === 'soldierbee' || m.def?.moves)) return;      // a portrait has no monster behind it
    const casts = m.fight?.casts.filter(c => c.shape !== 'pool') || [];
    const next = casts.reduce((a, c) => (!a || c.total - c.t < a.total - a.t ? c : a), null);
    if (casts.length < (data.winding || 0)) { data.hitTime = time; data.hitShape = data.windShape; }
    data.winding = casts.length;
    if (next) data.windShape = next.shape;
    const since = data.hitTime === undefined ? 1 : (time - data.hitTime) / 0.45;
    let up = 0, forward = 0, lean = 0, squash = 0, shake = 0;
    if (since < 1) {
      const arc = Math.sin(since * Math.PI);
      if (data.hitShape === 'line' || data.hitShape === 'cone') { forward = arc * 0.9; lean = arc * 0.55; }
      else { up = since < 0.6 ? Math.sin(since / 0.6 * Math.PI) * 1.1 : 0; squash = since > 0.6 ? Math.sin((since - 0.6) / 0.4 * Math.PI) * 0.28 : 0; }
    } else if (next) {
      const k = Math.min(1, next.t / next.total);
      lean = -0.42 * k; squash = 0.14 * k; forward = -0.25 * k; shake = Math.sin(time * 45) * 0.05 * k;
    } else if (!data.posed) return;
    data.posed = since < 1 || !!next;
    body.position.set(shake, up, forward);
    body.rotation.x = lean;
    body.scale.set(1 + squash * 0.6, 1 - squash, 1 + squash * 0.6);
  }
  function animateMonster(view, time, angry, m) {
    if (view.userData.model) { creatures.animate(view, time, angry, m); strikePose(view, time, m); return; }
    const data = view.userData;     // creatures on legs stride while they move
    const at = view.position, moved = data.was ? Math.hypot(at.x - data.was.x, at.z - data.was.z) : 0;
    data.was = { x: at.x, z: at.z };
    data.stride = eased(data.stride || 0, moved > 0.005 ? 1 : 0, 10, 0.016);
    const step = time * 11 + data.body.id;
    data.legs.forEach((leg, i) => { leg.rotation.x = Math.sin(step + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI : 0)) * 0.7 * data.stride; });
    const struck = data.hitAt === undefined ? 0 : Math.max(0, 1 - (time - data.hitAt) / 0.22) * data.hitSize;
    data.body.position.y = Math.abs(Math.sin(step)) * 0.07 * data.stride;
    data.body.rotation.x = -struck * 0.22 + (angry ? 0.08 : 0);
    data.body.scale.set(1 + struck * 0.1, 1 - struck * 0.08 + Math.sin(time * 2.4 + data.body.id) * 0.015, 1 + struck * 0.1);
    strikePose(view, time, m);
  }
  // A block of wax comb: what walls are built from, and what falls from the ceiling.
  function makeComb(r, height = 2.2) {
    const g = new THREE.Group();
    add(g, cyl(r, r * 1.06, height, 6), 0xd9982c, 0, height / 2, 0, 0.04);
    add(g, cyl(r * 0.72, r * 0.72, 0.12, 6), 0xffc94a, 0, height + 0.05, 0);
    add(g, cyl(r * 0.45, r * 0.45, 0.14, 6), 0x8a5512, 0, height + 0.06, 0);
    scene.add(g);
    return g;
  }

  // ---- the hive ----
  const combTexture = () => canvasTexture(256, (g, s) => {
    g.fillStyle = '#a96d17'; g.fillRect(0, 0, s, s);
    const w = s / 4, h = s / 4;
    for (let row = -1; row <= 4; row++) for (let col = -1; col <= 4; col++) {
      const x = col * w + (row & 1) * w / 2 + w / 2, y = row * h + h / 2;
      g.fillStyle = ['#e3a834', '#d89c2c', '#ebb440'][((row + col * 2) % 3 + 3) % 3];
      g.beginPath();
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + Math.PI / 6; g.lineTo(x + Math.cos(a) * w * 0.53, y + Math.sin(a) * w * 0.53); }
      g.fill();
    }
  });
  // Many lumps of comb at once: places are { x, z, r, h }.
  function combs(places) {
    const part = (radius, taper, height, color, y, outline) => instanced(cyl(radius, radius * taper, 1, 6), color,
      places.map(c => ({ x: c.x, y: y(c), z: c.z, sx: c.r, sy: height(c) })), { outline });
    part(1, 1.06, c => c.h, 0xd9982c, c => c.h / 2, 0.04);
    part(0.72, 1, () => 0.12, 0xffc94a, c => c.h + 0.05);
    part(0.45, 1, () => 0.14, 0x8a5512, c => c.h + 0.06);
  }
  const floorTexture = () => canvasTexture(1024, (g, s) => {
    const cols = 10, rows = 12, w = s / cols, h = s / rows, r = w / Math.sqrt(3);
    const hexAt = (x, y, k) => {
      g.beginPath();
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + Math.PI / 6; g.lineTo(x + Math.cos(a) * r * k, y + Math.sin(a) * r * k * 1.02); }
      g.closePath();
    };
    g.fillStyle = '#6b420f'; g.fillRect(0, 0, s, s);
    for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
      const x = col * w + (row & 1) * w / 2 + w / 4, y = row * h + h / 2;
      const kind = rand(0, 1), wax = choose(['#b98326', '#ad781f', '#c18d2e', '#a5701c']);
      wrapped(s, x, y, (px, py) => {
        hexAt(px, py, 0.95); g.fillStyle = '#d9a945'; g.fill();           // the lit rim of the cell
        hexAt(px, py + 4, 0.86); g.fillStyle = wax; g.fill();
        if (kind < 0.09) {                                                // brimming with honey
          const grad = g.createRadialGradient(px - r * 0.2, py - r * 0.2, 2, px, py, r * 0.8);
          grad.addColorStop(0, '#ffd45a'); grad.addColorStop(1, '#c9770c');
          hexAt(px, py + 2, 0.76); g.fillStyle = grad; g.fill();
          g.fillStyle = '#fff2c0aa'; g.beginPath(); g.ellipse(px - r * 0.25, py - r * 0.25, r * 0.2, r * 0.09, -0.6, 0, 7); g.fill();
        } else if (kind < 0.18) {                                         // capped over
          hexAt(px, py + 1, 0.8); g.fillStyle = '#d2a750'; g.fill();
          for (let i = 0; i < 9; i++) { g.fillStyle = choose(['#e3bd68', '#bd9040']); g.beginPath(); g.arc(px + rand(-r, r) * 0.45, py + rand(-r, r) * 0.45, rand(3, 8), 0, 7); g.fill(); }
        } else {                                                          // hollow, shadowed at the top
          const grad = g.createLinearGradient(px, py - r, px, py + r);
          grad.addColorStop(0, '#5a370c99'); grad.addColorStop(0.55, '#5a370c10'); grad.addColorStop(1, '#ffd87a40');
          hexAt(px, py + 4, 0.72); g.fillStyle = grad; g.fill();
        }
      });
    }
    blotches(g, s, 40, ['#4a2a06', '#e0a83a', '#8a5512'], 60, 190, '40');
  });
  function buildHive(t) {
    // broad stains and pools of light so the floor never looks stamped out
    const scatter = (count, small, big) => Array.from({ length: count }, () => ({ x: t.x + rand(-t.size, t.size), z: t.z + rand(-t.apothem, t.apothem), s: rand(small, big), stretch: rand(0.55, 1.1), r: rand(0, 6) }))
      .filter(p => outside(t, p.x, p.z) < -3);
    softPatches(scatter(150, 3, 11), 0x2a1602, 0.38, 0.012);
    softPatches(scatter(70, 3, 9), 0xffd870, 0.2, 0.018);
    // drips and crumbs of wax underfoot
    const bits = (count, small, big, y) => Array.from({ length: count }, () => { const s = rand(small, big); return { x: t.x + rand(-t.size, t.size), y, z: t.z + rand(-t.apothem, t.apothem), sx: s, sy: s * 0.35, r: rand(0, 6) }; })
      .filter(p => outside(t, p.x, p.z) < -2);
    instanced(new THREE.SphereGeometry(1, 10, 6), 0xf0a81e, bits(420, 0.1, 0.45, 0.02), { shadow: false, thin: true });
    instanced(new THREE.DodecahedronGeometry(1), 0xd8b060, bits(380, 0.08, 0.24, 0.05), { shadow: false, thin: true });
    const places = [];
    for (const [x1, z1, x2, z2] of WALLS) {
      const length = Math.hypot(x2 - x1, z2 - z1), count = Math.ceil(length / 1.9);
      for (let i = 0; i <= count; i++) places.push({ x: x1 + (x2 - x1) * i / count, z: z1 + (z2 - z1) * i / count, r: 1.2, h: rand(0.8, 1.2) });
    }
    // tall comb all round the edge, kept low on the near side so it never hides you
    const k = corners(t, 0.985);
    k.forEach((a, i) => {
      const b = k[(i + 1) % 6], count = Math.round(t.size / 3.2);
      for (let n = 0; n < count; n++) {
        const f = (n + 0.5) / count, x = a.x + (b.x - a.x) * f, z = a.z + (b.z - a.z) * f, near = z > t.z + 40;
        places.push({ x, z, r: 1.9, h: near ? rand(0.6, 1.4) : rand(3, 6) });
      }
    });
    combs(places);
    const honey = new THREE.MeshBasicMaterial({ color: 0xffb21e, transparent: true, opacity: 0.85 });
    const lamp = (x, z) => {
      add(scene, cyl(0.12, 0.18, 2.4, 6), 0x5a3812, x, 1.2, z, 0.2);
      add(scene, cyl(0.45, 0.45, 0.7, 6), flat(0xffe27a), x, 2.7, z, 0.1);
      glow(scene, 0xffb52e, 3.4, x, 2.7, z, 0.55);
    };
    // dead ends hold a puddle of honey or a lamp
    CELLS.filter(c => !roomOf(c) && nextTo(c).filter(n => MAZE.open.has(edgeKey(c, n))).length === 1).forEach((c, i) => {
      if (i % 2) return lamp(c.x - 6, c.z - 6);
      const r = 1.6 + (i % 3) * 0.5, x = c.x + 5, z = c.z - 4;
      const pool = add(scene, new THREE.CircleGeometry(r, 24), honey, x, 0.05, z);
      pool.rotation.x = -Math.PI / 2; pool.castShadow = false;
      glow(scene, 0xffa820, r * 2.6, x, 0.8, z, 0.35);
    });
    // lamps either side of the ways into the boss rooms
    for (const [a, b] of ROOM_DOORS) {
      const x = cellAt(...a).x, z = (cellAt(...a).z + cellAt(...b).z) / 2;
      for (const side of [-7, 7]) lamp(x + side, z + 2.5);
    }
    for (const boss of Object.values(BOSS_ROOMS).filter(r => Math.abs(r.x - HIVE.x) < 500)) {      // the Hive's own
      for (const [inner, outer, color] of [[12.4, 13, 0x8a5512], [6, 6.4, 0xfff0a8]]) {
        const ring = add(scene, new THREE.RingGeometry(inner, outer, 6), flat(color), boss.x, 0.04, boss.z);
        ring.rotation.x = -Math.PI / 2; ring.castShadow = false;
      }
    }
    for (const mark of CHECKPOINTS) {
      const ring = add(scene, new THREE.TorusGeometry(2.2, 0.16, 8, 6), flat(0x9ff4ff), mark.x, 0.15, mark.z);
      ring.rotation.x = Math.PI / 2;
      glow(scene, 0x6fd8ff, 4.5, mark.x, 1.2, mark.z, 0.4);
    }
  }
  // The doorway into a dungeon, and the way back out.
  // A dungeon door: an old stone doorway between two carved pillars, with the way through turning slowly inside it.
  const portalPaint = new THREE.ShaderMaterial({
    transparent: true, side: THREE.DoubleSide, depthWrite: false,
    uniforms: { time: { value: 0 } },
    vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform float time; varying vec2 at;
      void main() {
        vec2 p = vec2((at.x - 0.5) * 2.0, (at.y - 0.5) * 2.6);
        float far = length(p * vec2(1.0, 0.8)), turn = atan(p.y, p.x);
        float arms = sin(turn * 3.0 + far * 7.0 - time * 2.2) * 0.5 + 0.5;
        float fine = sin(turn * 7.0 - far * 12.0 + time * 1.4) * 0.5 + 0.5;
        vec3 colour = mix(vec3(0.24, 0.07, 0.02), vec3(1.0, 0.62, 0.08), arms * 0.75 + fine * 0.25);
        colour += vec3(1.0, 0.9, 0.55) * pow(max(0.0, 1.0 - far), 2.0);
        colour += vec3(1.0, 0.75, 0.25) * smoothstep(0.75, 1.1, far) * 0.6;
        float edge = smoothstep(0.0, 0.06, at.x) * smoothstep(1.0, 0.94, at.x) * smoothstep(1.0, 0.95, at.y);
        gl_FragColor = vec4(colour, 0.94 * edge);
      }`,
  });
  let frostPaint = null;
  const gates = [];   // each portal's pieces, so one between the camera and you can be taken out of the way
  function portal(k) {
    const parts = [], add = o => { scene.add(o); parts.push(o); };
    gates.push({ k, parts });
    const SIZE = 1.25, cold = k.to === 'belfry' || k.area === 'belfry';
    const deep = DUNGEONS[k.to]?.theme || DUNGEONS[k.area]?.theme;
    if (cold && !frostPaint) {
      frostPaint = portalPaint.clone();
      frostPaint.fragmentShader = portalPaint.fragmentShader.replace('vec3(0.24, 0.07, 0.02), vec3(1.0, 0.62, 0.08)', 'vec3(0.02, 0.07, 0.24), vec3(0.2, 0.68, 1.0)')
        .replace('vec3(1.0, 0.9, 0.55)', 'vec3(0.85, 0.97, 1.0)').replace('vec3(1.0, 0.75, 0.25)', 'vec3(0.45, 0.85, 1.0)');
    }
    if (deep && !deep.paint) {
      const rgb = hex => `vec3(${[16, 8, 0].map(at => ((hex >> at & 255) / 255).toFixed(2)).join(', ')})`;
      deep.paint = portalPaint.clone();
      deep.paint.fragmentShader = portalPaint.fragmentShader.replace('vec3(0.24, 0.07, 0.02), vec3(1.0, 0.62, 0.08)', `${rgb(deep.door[1])}, ${rgb(deep.door[0])}`);
    }
    const paint = deep ? deep.paint : cold ? frostPaint : portalPaint;
    const stone = (name, x) => {
      const model = assets.portal[name].clone();
      for (const child of [...model.children]) model.remove(child);     // the wooden door is left out
      model.material = toonMaterial({ map: model.material.map });
      model.position.set(k.x + x * SIZE, 0, k.z);
      model.rotation.set(0, 0, 0);
      model.scale.setScalar(SIZE);
      model.castShadow = model.receiveShadow = true;
      add(model);
    };
    stone('wall_doorway', 0);
    stone('pillar_decorated', -2.6);
    stone('pillar_decorated', 2.6);
    const way = new THREE.Mesh(new THREE.PlaneGeometry(2 * SIZE, 2.8 * SIZE), paint);
    way.position.set(k.x, 1.4 * SIZE, k.z);
    way.onBeforeRender = () => { paint.uniforms.time.value = performance.now() / 1000; };
    add(way);
    gates[gates.length - 1].light = glow(scene, deep ? deep.impact : cold ? 0x6fd8ff : 0xffb52e, 5, k.x, 1.8, k.z + 0.8, 0.35);
  }
  // ---- scenery ----
  const sceneryLists = [];   // instanced scenery that lower graphics settings thin out
  function instanced(geo, color, places, { shadow = true, thin = false, depth = false, outline = 0 } = {}) {
    const material = depth ? toonMaterial({ color, vertexColors: true }) : toon(color);
    const mesh = new THREE.InstancedMesh(depth ? shaded(geo) : geo, material, places.length);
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
    if (outline) {   // an inked edge round the whole batch
      const edge = new THREE.InstancedMesh(geo.clone().scale(1 + outline, 1 + outline, 1 + outline), ink, places.length);
      edge.instanceMatrix = mesh.instanceMatrix;
      scene.add(edge);
    }
    return mesh;
  }

  // ---- ready-made plants and rocks (assets/nature), drawn many at a time ----
  const modelMats = new Map(), placer = new THREE.Object3D();
  // Leaf cards stir in the wind and are lit alike from both sides.
  function modelMaterial(part, color) {
    const key = part.kind + color.getHexString(THREE.LinearSRGBColorSpace) + color.r.toFixed(2);
    if (modelMats.has(key)) return modelMats.get(key);
    const leaves = /^(Leaves|Flowers|Grass)/.test(part.kind);
    const material = toonMaterial({ map: part.map, color, alphaTest: part.kind.startsWith('Leaves') ? 0.5 : 0,
      side: leaves ? THREE.DoubleSide : THREE.FrontSide });
    if (leaves) {
      const lit = material.onBeforeCompile;
      material.onBeforeCompile = shader => {
        lit(shader);
        shader.uniforms.wind = wind;
        shader.vertexShader = 'uniform float wind;\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
          float bend = sin(wind * 1.7 + instanceMatrix[3].x * 0.4 + instanceMatrix[3].z * 0.3 + position.y * 0.8) * max(position.y, 0.0) * 0.016;
          transformed.x += bend; transformed.z += bend * 0.6;`);
        shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
          #ifdef DOUBLE_SIDED
            normal *= faceDirection;
          #endif`).replace('rim * 0.9', 'rim * 0.15');
      };
      material.customProgramCacheKey = () => 'leaves';
    }
    modelMats.set(key, material);
    return material;
  }
  // `tall` or `wide` is the size in the world of a place with s = 1. Tints go by what a part is:
  // crown (tree leaves), plant (green leaf pictures), bark, or solid (rocks, grass, flowers).
  function plant(name, places, { tall, wide, tint = {}, shadow = true, thin = false, near = false } = {}) {
    if (!places.length) return;
    const model = assets.nature[name], fit = tall ? tall / model.height : wide / model.width;
    for (const part of model.parts) {
      const role = part.kind.startsWith('Leaves_') ? 'crown' : part.kind === 'Leaves' ? 'plant' : part.kind.startsWith('Bark') ? 'bark' : 'solid';
      const mesh = new THREE.InstancedMesh(part.geo.clone(), modelMaterial(part, new THREE.Color(tint[role] ?? 0xffffff)), places.length);
      places.forEach((p, i) => {
        placer.position.set(p.x, p.y ?? 0, p.z);
        placer.scale.set((p.sx ?? p.s ?? 1) * fit, (p.sy ?? p.s ?? 1) * fit, (p.sx ?? p.s ?? 1) * fit);
        placer.rotation.set(0, p.r ?? p.x * 7 + p.z * 3, 0);
        placer.updateMatrix();
        mesh.setMatrixAt(i, placer.matrix);
      });
      mesh.castShadow = shadow;
      mesh.receiveShadow = role === 'bark' || role === 'solid';
      scene.add(mesh);
      if (thin) sceneryLists.push({ mesh, total: places.length });
      if (near) thinNearCamera(mesh, false);
    }
  }
  // Splits places between several models, so neighbours are not all alike.
  const mixed = (names, places, options) => names.forEach((name, n) => plant(name, places.filter((_, i) => i % names.length === n), options));

  function trees(spots) {
    const shade = [], kinds = new Map();
    for (const { x, z, blossom, biome } of spots) {
      const s = rand(0.85, 1.3), tone = Math.floor(rand(0, 2.99));
      const color = blossom ? [0xf08ab8, 0xffb4d2, 0xe676a8][tone]
        : [[0x5a9a3a, 0x47863e, 0x79a836], [0x7fa9b0, 0xb4d4da, 0xe8f6ff], [0xcc7426, 0xdc9c30, 0xac4a22], [0x55604a, 0x6a4a52, 0x4a5860], [0x4a3a68, 0x2f4a5a, 0x5a3a52],
          [0x8a9a3a, 0x7a8a2a, 0xa8a040], [0x4a5a30, 0x3a4a28, 0x5a6a38], [0x5a6ac0, 0x7a5ab0, 0x4a8ac0],
          [0x3a2420, 0x52281c, 0x2c2022], [0x6ac06a, 0x90d0b0, 0xf0b0d0], [0x2c2444, 0x382a50, 0x1e2a38], [0x4a1420, 0x2a1018, 0x5a2030]][biome || 0][tone];
      const names = biome === 1 ? ['Pine_1', 'Pine_2', 'Pine_5'] : ['CommonTree_3', 'CommonTree_4', 'CommonTree_5'];
      const name = names[Math.floor(rand(0, 2.99))], key = name + color;
      if (!kinds.has(key)) kinds.set(key, { name, color, places: [] });
      kinds.get(key).places.push({ x, z, s, r: rand(0, 6) });
      shade.push({ x, z, s: 2.4 * s });
    }
    softPatches(shade, 0x14182e, 0.4, 0.04);
    for (const { name, color, places } of kinds.values()) plant(name, places, { tall: 6.6, tint: { crown: color }, near: true });
  }

  function house(x, z, roof, facing = 0, size = 1) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = facing;
    g.scale.setScalar(size);
    scene.add(g);
    blob(g, 4.6).scale.z = 3.8;
    add(g, box(5.4, 0.5, 4.4), 0x9b8f86, 0, 0.25, 0, 0.02);
    add(g, box(5, 2.6, 4), choose([0xfbeed2, 0xf6e2c4, 0xf0ead8, 0xf3dfcf]), 0, 1.75, 0, 0.02);
    // the timber frame: posts, rails and slanting braces
    for (const dx of [-2.45, -0.85, 0.85, 2.45]) add(g, box(0.18, 2.6, 0.12), 0x8a5a3c, dx, 1.75, 2.04);
    add(g, box(5.1, 0.2, 0.16), 0x8a5a3c, 0, 3, 2.05);
    for (const s of [-1, 1]) add(g, box(0.13, 1.05, 0.08), 0x8a5a3c, s * 1.65, 0.93, 2.04).rotation.z = s * 0.95;
    add(g, box(0.62, 1.7, 0.62), 0x9b8f86, 1.6, 4.7, -0.8, 0.06);
    // an arched plank door
    add(g, box(1.2, 1.6, 0.16), 0x9a5b38, 0, 1.25, 2.08, 0.05);
    add(g, new THREE.CylinderGeometry(0.6, 0.6, 0.16, 20, 1, false, Math.PI / 2, Math.PI), 0x9a5b38, 0, 2.05, 2.08).rotation.x = Math.PI / 2;
    add(g, new THREE.TorusGeometry(0.66, 0.1, 8, 20, Math.PI), 0x6a442c, 0, 2.05, 2.14);
    add(g, ball(0.08), 0xffd35a, 0.35, 1.35, 2.2);
    const shutters = choose([0x6a8a5a, 0x4a7a90, 0xa8584a, 0x7a6a9a]);
    for (const dx of [-1.65, 1.65]) {
      windowAt(kit3d, g, dx, 1.95, 2.04, 0, 0xffe6a8, shutters);
      add(g, box(1, 0.24, 0.32), 0x8a5a3c, dx, 1.22, 2.2);
      for (const fx of [-0.34, -0.12, 0.12, 0.34]) {
        add(g, ball(0.13, 8, 6), 0x5a9e46, dx + fx, 1.38, 2.2);
        add(g, ball(0.085, 8, 6), choose([0xff7fa8, 0xffd35a, 0xffffff, 0xc59aff]), dx + fx + rand(-0.08, 0.08), 1.48, 2.28);
      }
    }
    detailHouse(kit3d, g, roof);
    dressBuilding(kit3d, g);
  }
  function stall(x, z, color) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    scene.add(g);
    const wood = painted(0x9a6a44, 'wood');
    for (const dx of [-1.3, 1.3]) for (const dz of [-0.7, 0.7]) add(g, cyl(0.07, 0.1, dz < 0 ? 2.6 : 2.15, 8), wood, dx, dz < 0 ? 1.3 : 1.08, dz);
    add(g, box(2.6, 0.75, 1.3), painted(0xb9804f, 'wood'), 0, 0.42, 0);
    add(g, box(2.8, 0.1, 1.5), wood, 0, 0.84, 0);
    // a striped cloth roof that sags between its poles, with a scalloped edge
    const cloths = [color, 0xfff0d2].map(c => toonMaterial({ color: c, side: THREE.DoubleSide }));
    for (let i = 0; i < 8; i++) {
      const geo = new THREE.PlaneGeometry(0.38, 1.9, 1, 8), pos = geo.attributes.position;
      for (let k = 0; k < pos.count; k++) {
        const t = 0.5 - pos.getY(k) / 1.9;                   // back to front
        pos.setXYZ(k, pos.getX(k), 2.62 - 0.45 * t - 0.14 * Math.sin(Math.PI * t), -0.9 + 1.9 * t);
      }
      geo.computeVertexNormals();
      add(g, geo, cloths[i % 2], -1.33 + i * 0.38, 0, 0);
      add(g, new THREE.CircleGeometry(0.19, 10, Math.PI, Math.PI), cloths[i % 2], -1.33 + i * 0.38, 2.17, 1);
    }
    for (let c = 0; c < 3; c++) {                            // baskets of produce
      const bx = -0.85 + c * 0.85, fruit = [0xff6a55, 0xffc445, 0x8cc952][(c + Math.floor(rand(0, 3))) % 3];
      add(g, cyl(0.36, 0.27, 0.24, 12), wood, bx, 1, 0.1);
      for (let i = 0; i < 7; i++) add(g, ball(0.12, 8, 6), fruit, bx + Math.cos(i * 2.4) * 0.19 * (i > 0), 1.13 + (i === 0) * 0.09, 0.1 + Math.sin(i * 2.4) * 0.19 * (i > 0));
    }
  }
  let crystal = null, npcs = [], townLife = () => {};
  const flat = color => new THREE.MeshBasicMaterial({ color });
  function gate(x, z) {
    const first = scene.children.length;
    for (const dx of [-4, 4]) {
      add(scene, cyl(1, 1.2, 4.6, 8), 0xd9d0bd, x + dx, 2.3, z, 0.04);
      add(scene, cone(1.5, 2, 8), 0xe06a55, x + dx, 5.5, z, 0.05);
      add(scene, ball(0.25), 0xffd35a, x + dx, 6.65, z, 0.1);
    }
    // a shimmering arch marks the way to the next area
    add(scene, new THREE.TorusGeometry(3, 0.22, 8, 32, Math.PI), flat(0x9ff4ff), x, 1.8, z, 0.2);
    glow(scene, 0x6fd8ff, 9, x, 3, z, 0.35);
    scene.children.slice(first).forEach(o => dressBuilding(kit3d, o));
    for (const dx of [-4, 4]) glow(scene, 0xffc860, 1.8, x + dx, 6.65, z);
  }

  // Only the area you are in exists on screen. Leaving it throws its scenery away and builds the next.
  let belfry = null, bellState = {};
  let loaded = null, built = [], textures = null, detail = 1, plainTint = null;
  function loadArea(id) {
    if (id === loaded) return;
    for (const o of built) {
      scene.remove(o);
      o.traverse(child => { if (child.geometry && !child.isSprite) child.geometry.dispose(); });
    }
    sceneryLists.length = 0;
    crystal = null; npcs = []; townLife = () => {};
    loaded = id;
    seed = 11 + tiles.findIndex(t => t.id === id) * 977;     // an area looks the same every visit
    const before = new Set(scene.children);
    buildArea(tiles.find(t => t.id === id));
    built = scene.children.filter(o => !before.has(o));
    thinScenery();
  }
  function thinScenery() {
    for (const { mesh, total } of sceneryLists) mesh.count = Math.round(total * detail);
  }

  // ---- the minimap's picture: the area as it really is, seen from straight above ----
  let picture = null;
  function snapshot(renderer) {
    const t = tiles.find(t => t.id === loaded);
    const css = renderer.getSize(new THREE.Vector2()), side = Math.floor(Math.min(css.x, css.y, 1024));
    if (!t || side < 64) return;
    const half = t.size * 1.05, eye = new THREE.OrthographicCamera(-half, half, half, -half, 1, 600);
    eye.position.set(t.x, 300, t.z);
    eye.up.set(0, 0, -1);
    eye.lookAt(t.x, 0, t.z);
    // only the scenery and the lights: nobody who moves, and no haze
    const keep = new Set(built), hidden = scene.children.filter(o => o.visible && !o.isLight && (!keep.has(o) || o.isSprite));
    for (const o of hidden) o.visible = false;
    const { fog } = scene, near = fog?.near, far = fog?.far, shade = clouds.value;
    if (fog) { fog.near = 1e5; fog.far = 2e5; }
    clouds.value = 0;
    renderer.setViewport(0, 0, side, side);
    renderer.render(scene, eye);
    const canvas = document.createElement('canvas'), dots = side * renderer.getPixelRatio();
    canvas.width = canvas.height = 1024;
    canvas.getContext('2d').drawImage(renderer.domElement, 0, renderer.domElement.height - dots, dots, dots, 0, 0, 1024, 1024);
    renderer.setViewport(0, 0, css.x, css.y);
    for (const o of hidden) o.visible = true;
    if (fog) { fog.near = near; fog.far = far; }
    clouds.value = shade;
    picture = { image: canvas, id: loaded, x: t.x, z: t.z, half };
  }

  // ---- what makes each hunting ground its own place ----
  // ground = a wash over the biome's texture, pieces = its landmarks, life = what flits about
  const PLACES = [
    { ground: 0xffffff, pieces: 'mushrooms', life: 'butterfly', colors: [0xff8fb8, 0xffe066] },
    { ground: 0xd9f2c8, pieces: 'logs', life: 'butterfly', colors: [0xffffff, 0x9fd8ff] },
    { ground: 0xc4e4cf, pieces: 'stones', life: 'firefly', colors: [0xb8ff7a] },
    { ground: 0xe6e6c0, pieces: 'ruins', life: 'butterfly', colors: [0xffb44a, 0xfff0a0] },
    { ground: 0xd2f0b8, pieces: 'pools', life: 'firefly', colors: [0x7affd0] },
    { ground: 0xd8ecec, pieces: 'crystals', life: 'firefly', colors: [0xcfe8ff] },
    { ground: 0xd8cfc0, pieces: 'thorns', life: 'firefly', colors: [0xd08aff] },
    { ground: 0xffffff, pieces: 'gate', life: null },
    { ground: 0xf2f8ff, pieces: 'snowmen', life: null },
    { ground: 0xd8e8f4, pieces: 'crystals', life: 'firefly', colors: [0x8fd8ff] },
    { ground: 0xcfe4ff, pieces: 'pools', life: null },
    { ground: 0xe0e4f0, pieces: 'stones', life: null },
    { ground: 0xfdf6f0, pieces: 'bones', life: null },
    { ground: 0xc6dcf8, pieces: 'spires', life: 'firefly', colors: [0xbfeaff] },
    { ground: 0xfff0d0, pieces: 'tents', life: 'butterfly', colors: [0xffe066] },
    { ground: 0xffdcb0, pieces: 'fires', life: 'firefly', colors: [0xff9a3a] },
    { ground: 0xf0c8a8, pieces: 'camp', life: 'firefly', colors: [0xff7a2a] },
    ...LANDS.map(l => l.place),
  ];
  const placeOf = t => PLACES[ZONE_NAMES.indexOf(t.name)] || null;
  // a fresh copy of a prop model, painted like the rest of the world
  const propPaint = new Map();
  function prop(name) {
    const { scene: source, height, width, floor, pack } = assets.props[name], model = source.clone();
    model.traverse(o => {
      if (!o.isMesh) return;
      if (!propPaint.has(pack)) propPaint.set(pack, toonMaterial({ map: o.material.map }));
      o.material = propPaint.get(pack);
      o.castShadow = o.receiveShadow = true;
      o.raycast = () => {};
    });
    return { model, height, width, floor };
  }
  function landmarks(zone, bendIn) {
    const place = placeOf(zone);
    if (!place) return;
    const spots = [];
    for (let i = 0; i < 1500 && spots.length < 12; i++) {
      const x = zone.x + rand(-zone.size, zone.size), z = zone.z + rand(-zone.apothem, zone.apothem);
      if (outside(zone, x, z) > -7 || Math.abs(x - bendIn(zone, z)) < 7 || nearLandmark(x, z, 5)) continue;
      if (CRYSTALS.some(k => Math.hypot(k.x - x, k.z - z) < 8) || spots.some(s => Math.hypot(s.x - x, s.z - z) < 15)) continue;
      spots.push({ x, z });
    }
    const flat0 = (geo, color, x, z, y) => { const m = add(scene, geo, flat(color), x, y, z); m.rotation.x = -Math.PI / 2; m.castShadow = false; return m; };
    const fire = (x, z) => {
      for (let i = 0; i < 6; i++) { const a = i * 1.05; add(scene, new THREE.DodecahedronGeometry(0.22), 0x8a8078, x + Math.cos(a) * 0.7, 0.15, z + Math.sin(a) * 0.7, 0.12); }
      add(scene, cone(0.4, 0.9, 7), flat(0xff8a2a), x, 0.55, z); add(scene, cone(0.2, 0.6, 7), flat(0xffe27a), x, 0.5, z + 0.12);
      glow(scene, 0xff8a2a, 4, x, 0.9, z, 0.45);
    };
    const tent = (x, z, color) => {
      add(scene, cone(1.7, 2.1, 6), color, x, 1.05, z, 0.06);
      add(scene, cone(0.55, 1.1, 4), 0x2a1a14, x, 0.55, z + 1.25);
      add(scene, cyl(0.05, 0.05, 0.9, 5), 0x8a5a38, x, 2.45, z, 0.2);
    };
    const snags = [], caps = [];
    const kinds = {
      mushrooms: (x, z) => {
        for (let i = 0; i < 4; i++) {
          const ax = x + rand(-2, 2), az = z + rand(-2, 2), s = i ? rand(0.35, 0.7) : 1.3;
          caps.push({ x: ax, z: az, s });
        }
      },      logs: (x, z) => {
        const log = add(scene, cyl(0.55, 0.6, 4, 10), 0x8a5a38, x, 0.5, z, 0.06);
        log.rotation.z = Math.PI / 2; log.rotation.y = rand(0, 3);
        add(scene, cyl(0.6, 0.75, 0.8, 10), 0x7a4a2c, x + 2.6, 0.4, z + 1.8, 0.08);
        add(scene, cyl(0.5, 0.5, 0.06, 10), 0xe0b878, x + 2.6, 0.82, z + 1.8);
        for (let i = 0; i < 6; i++) add(scene, ball(0.3, 8, 6), 0x6ab04a, x + rand(-2, 2), 0.2, z + rand(-1.5, 1.5)).scale.set(1.4, 0.6, 1.4);
      },
      stones: (x, z) => {
        for (let i = 0; i < 5; i++) {
          const a = i / 5 * Math.PI * 2, h = rand(1, 2.4);
          add(scene, box(0.8, h, 0.5), 0x9a96a8, x + Math.cos(a) * 2.6, h / 2, z + Math.sin(a) * 2.6, 0.07).rotation.set(rand(-0.15, 0.15), -a, rand(-0.15, 0.15));
        }
        flat0(new THREE.RingGeometry(0.9, 1.1, 24), 0x9ff4d0, x, z, 0.05);
      },
      ruins: (x, z) => {
        for (let i = 0; i < 4; i++) {
          const ax = x + (i % 2 ? 2 : -2), az = z + (i < 2 ? -1.6 : 1.6), h = rand(0.8, 2.8);
          add(scene, cyl(0.4, 0.45, h, 8), 0xd8cfb8, ax, h / 2, az, 0.08);
          add(scene, box(1.1, 0.25, 1.1), 0xc4b89c, ax, 0.12, az, 0.06);
        }
        add(scene, box(2.6, 0.4, 0.6), 0xd8cfb8, x, 0.22, z + 0.2, 0.06).rotation.y = 0.5;
      },
      pools: (x, z) => {
        flat0(new THREE.CircleGeometry(3.1, 24), zone.biome === 1 ? 0xd8f0ff : 0x8a7a5a, x, z, 0.035);
        flat0(new THREE.CircleGeometry(2.6, 24), zone.biome === 1 ? 0x9fd8f8 : 0x4ab8d8, x, z, 0.045);
        flat0(new THREE.CircleGeometry(1.1, 16), 0xd8f8ff, x - 0.6, z - 0.5, 0.05);
        for (let i = 0; i < 9; i++) {
          const a = rand(0, 6.3);
          add(scene, cone(0.1, rand(0.7, 1.4), 5), zone.biome === 1 ? 0xbfe0f4 : 0x5a9e46, x + Math.cos(a) * 3, 0.5, z + Math.sin(a) * 3);
        }
      },
      crystals: (x, z) => {
        const color = place.colors?.[0] || 0x9fd8ff;
        for (let i = 0; i < 6; i++) {
          const h = i ? rand(0.7, 1.6) : 3, ax = x + (i ? rand(-1.6, 1.6) : 0), az = z + (i ? rand(-1.6, 1.6) : 0);
          const shard = add(scene, new THREE.OctahedronGeometry(0.45), color, ax, h * 0.45, az, 0.1);
          shard.scale.set(1, h, 1); shard.rotation.set(rand(-0.25, 0.25), rand(0, 3), rand(-0.25, 0.25));
        }
        glow(scene, color, 5, x, 1.4, z, 0.35);
      },
      thorns: (x, z) => {
        for (let i = 0; i < 11; i++) {
          const h = rand(1, 2.6), spike = add(scene, cone(0.22, h, 5), i % 3 ? 0x5a3a5a : 0x7a2a4a, x + rand(-2.2, 2.2), h * 0.42, z + rand(-2.2, 2.2), 0.1);
          spike.rotation.set(rand(-0.5, 0.5), 0, rand(-0.5, 0.5));
        }
      },
      gate: (x, z) => {
        for (const side of [-2.2, 2.2]) {
          add(scene, box(1, 3.2, 1), 0xb8c4d8, x + side, 1.6, z, 0.05);
          add(scene, cone(0.8, 0.7, 4), 0xf4fbff, x + side, 3.5, z).rotation.y = Math.PI / 4;
          add(scene, box(0.7, 1.4, 0.08), 0x4a7ad0, x + side, 2.1, z + 0.56);
        }
        glow(scene, 0x8fd8ff, 4, x, 2, z, 0.25);
      },
      snowmen: (x, z) => {
        add(scene, ball(0.8, 12, 10), 0xffffff, x, 0.7, z, 0.06);
        add(scene, ball(0.55, 12, 10), 0xffffff, x, 1.75, z, 0.07);
        add(scene, cone(0.1, 0.45, 6), 0xf08a2a, x, 1.75, z + 0.65).rotation.x = Math.PI / 2;
        for (const side of [-0.2, 0.2]) add(scene, ball(0.07, 6, 5), 0x1a1420, x + side, 1.92, z + 0.5);
        add(scene, cyl(0.38, 0.38, 0.45, 10), 0x3a2a4a, x, 2.4, z, 0.1);
        for (let i = 0; i < 5; i++) add(scene, ball(rand(0.6, 1.2), 10, 8), 0xeaf4ff, x + rand(-3, 3), 0.1, z + rand(-3, 3)).scale.set(1.5, 0.5, 1.5);
      },
      bones: (x, z) => {
        for (let i = 0; i < 4; i++) {
          const rib = add(scene, new THREE.TorusGeometry(1.5 - i * 0.2, 0.14, 6, 14, Math.PI), 0xf0e8d8, x, 0, z + i * 0.9, 0.1);
          rib.rotation.z = rand(-0.12, 0.12);
        }
        add(scene, ball(0.7, 10, 8), 0xf0e8d8, x, 0.5, z - 1.4, 0.08);
        for (const side of [-0.25, 0.25]) add(scene, ball(0.16, 8, 6), 0x3a2a30, x + side, 0.6, z - 0.75);
      },
      spires: (x, z) => {
        for (let i = 0; i < 5; i++) {
          const h = i ? rand(1.2, 2.6) : 4.5, ax = x + (i ? rand(-2.4, 2.4) : 0), az = z + (i ? rand(-2.4, 2.4) : 0);
          add(scene, cone(h * 0.28, h, 6), i % 2 ? 0xbfe4ff : 0x8fc4f0, ax, h / 2, az, 0.07);
        }
        glow(scene, 0x9fd8ff, 5, x, 2, z, 0.3);
      },
      tents: (x, z) => {
        tent(x, z, 0xb06a3a);
        add(scene, box(0.9, 0.7, 0.9), 0xa07040, x + 2.4, 0.35, z + 0.8, 0.1);
        for (let i = 0; i < 3; i++) add(scene, ball(0.3, 8, 6), 0xf0c040, x + 2.2 + i * 0.25, 0.85, z + 0.8);
      },
      fires: (x, z) => {
        fire(x, z);
        for (let i = 0; i < 3; i++) snags.push({ x: x + rand(-3.5, 3.5), z: z + rand(-3.5, 3.5), s: rand(0.5, 1) });
      },      camp: (x, z) => {
        tent(x - 2, z, 0x9a3a32); tent(x + 2.4, z - 1.2, 0x7a2a2a);
        fire(x + 0.2, z + 2.2);
        add(scene, cyl(0.07, 0.07, 3.6, 6), 0x6a4a30, x + 0.4, 1.8, z - 2, 0.2);
        add(scene, box(1.3, 0.85, 0.06), 0xc8402f, x + 1.08, 3.1, z - 2, 0.06);
        for (let i = 0; i < 6; i++) add(scene, cone(0.18, 1.3, 5), 0x8a6038, x - 4 + i * 0.45, 0.6, z + 2.8, 0.12);
      },
    };
    for (const s of spots) kinds[place.pieces](s.x, s.z);
    plant('Mushroom_Common', caps, { tall: 1.7 });
    plant('DeadTree_3', snags, { tall: 4 });
    const parts = { THREE, scene, add, cyl, cone, box, flat, glow, plant, mixed, water, rand, prop };
    for (const mark of LANDMARKS) if (Math.abs(mark.z - zone.z) < zone.apothem) mergeStill(THREE, scene, [buildLandmark(parts, mark)], () => {}, [], plainTint ||= toonMaterial({ vertexColors: true }));
  }
  // Butterflies by day, fireflies in the darker places. They keep to the player, like the specks.
  function wildlife(zone) {
    const place = placeOf(zone);
    if (!place?.life) return () => {};
    const fly = place.life === 'butterfly';
    const critters = Array.from({ length: fly ? 14 : 34 }, (_, i) => {
      const color = place.colors[i % place.colors.length];
      const home = { x: zone.x + rand(-40, 40), z: zone.z + rand(-zone.apothem + 8, zone.apothem - 8), phase: rand(0, 6.3), pace: rand(0.7, 1.4) };
      if (!fly) return { ...home, mesh: glow(scene, color, 0.55, home.x, 1, home.z, 0.9) };
      const mesh = new THREE.Group();
      const wings = [-1, 1].map(side => {
        const hinge = new THREE.Group(), wing = new THREE.Mesh(new THREE.CircleGeometry(0.22, 7), flat(color));
        wing.material.side = THREE.DoubleSide;
        wing.position.x = side * 0.2; wing.rotation.x = -Math.PI / 2;
        hinge.add(wing); mesh.add(hinge);
        return hinge;
      });
      scene.add(mesh);
      return { ...home, mesh, wings };
    });
    return time => {
      for (const c of critters) {
        const t = time * c.pace + c.phase;
        c.mesh.position.set(c.x + Math.sin(t * 0.5) * 5 + Math.sin(t * 1.3) * 1.5, (fly ? 1.4 : 1.1) + Math.sin(t * 2.1) * 0.5, c.z + Math.cos(t * 0.4) * 5);
        if (fly) {
          c.mesh.rotation.y = Math.atan2(Math.cos(t * 0.5), -Math.sin(t * 0.4));
          const flap = Math.sin(time * 14 + c.phase) * 1.1;
          c.wings[0].rotation.z = -flap; c.wings[1].rotation.z = flap;
        } else c.mesh.scale.setScalar(0.3 + 0.35 * Math.max(0, Math.sin(t * 2.6)));
      }
    };
  }
  function buildArea(area) {
    textures ||= { hive: floorTexture(), meadow: grassTexture(), biomes: [null, snowTexture(), autumnTexture()], road: pathTexture() };
    const biomeTextures = [textures.meadow, textures.biomes[1], textures.biomes[2], textures.meadow, textures.meadow, textures.biomes[2], textures.meadow, textures.meadow, textures.meadow, textures.meadow, textures.meadow, textures.meadow];
    for (const t of area.id === 'belfry' || area.halls ? [] : [area]) {
      const map = textures[t.id] || biomeTextures[t.biome] || textures.meadow;
      map.wrapS = map.wrapT = THREE.RepeatWrapping;
      const repeat = Math.round(t.size / (t.id === 'hive' ? 14 : 10));
      map.repeat.set(repeat, repeat);
      const top = toonMaterial({ map, color: new THREE.Color(placeOf(t)?.ground || 0xffffff).multiply(new THREE.Color(t.biome === 1 ? 0xb2c0d2 : t.dungeon ? 0xffffff : 0xa6bfb0)) });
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
    const wild = area.id === 'town' || area.dungeon ? [] : [area];
    const bendIn = (t, z) => Math.sin((z - t.z - t.apothem) / 12) * 3;
    const road = textures.road;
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
      const roadMesh = new THREE.Mesh(roadGeo, toonMaterial({ map: road, transparent: true, depthWrite: false }));
      roadMesh.position.y = 0.03;
      roadMesh.receiveShadow = true;
      scene.add(roadMesh);
    }
    const spots = [];
    for (const t of area.dungeon ? [] : [area]) {
      const k = corners(t);
      k.forEach((a, i) => {
        const b = k[(i + 1) % 6];
        const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
        const count = Math.round(t.size / 3.8);
        for (let n = 0; n < count; n++) {
          const f = (n + 0.5) / count, out = n % 2 ? 0.06 : 0.02;
          const x = a.x + (b.x - a.x) * f + (mx - t.x) * out, z = a.z + (b.z - a.z) * f + (mz - t.z) * out;
          if (EXITS.some(e => e.from === t.id && Math.hypot(x - e.x, z - e.z) < 9)) continue;
          spots.push({ x, z, biome: t.biome, blossom: t.id === 'town' ? n % 3 === 0 : !t.biome && n % 7 === 0 });
        }
      });
    }
    trees(spots);
    for (const zone of wild) forest(zone, bendIn);
    for (const zone of wild) trees(FOREST_TREES.filter(s => Math.abs(s.z - zone.z) <= zone.apothem).map((s, i) => ({ ...s, biome: zone.biome, blossom: zone.biome === 0 && i % 9 === 0 })));
    for (const e of EXITS.filter(e => e.from === area.id)) gate(e.x, e.z);
    for (const k of PORTALS.filter(k => k.area === area.id)) portal(k);
    belfry = null;
    if (area.id === 'hive') buildHive(area);
    else if (area.id === 'belfry') belfry = buildBelfry({ THREE, scene, add, cyl, cone, box, flat, toonMaterial, glow, instanced, softPatches, canvasTexture, rand, choose, assets });
    else if (area.halls) belfry = buildDeep({ THREE, scene, add, cyl, cone, box, flat, toonMaterial, glow, instanced, softPatches, canvasTexture, rand, choose, assets }, DUNGEONS[area.id]);

    const kit = { THREE, scene, add, ball, cyl, cone, box, flat, kit3d, painted, house, stall, makeHero, animateHero, trees, glow, cobble, water,
      plant, mixed, softPatches, rand, size: area.size };
    if (area.id === 'town') {
      let mask;
      const start = new Set(scene.children);
      ({ crystal, npcs, mask, update: townLife } = buildTown(kit));
      const u = meadowGrass.material.uniforms;
      u.mask.value?.dispose();
      u.mask.value = new THREE.CanvasTexture(mask);
      u.mask.value.flipY = false;
      mergeStill(THREE, scene, scene.children.filter(o => !start.has(o)), time => townLife(time), [crystal], plainTint ||= toonMaterial({ vertexColors: true }));
    }
    else {
      const moving = [];
      for (const k of CRYSTALS.filter(k => k.area === area.id)) buildCrystal(kit, k, moving);
      for (const zone of wild) { landmarks(zone, bendIn); moving.push(wildlife(zone)); }
      // the people who wait by the dungeon doors
      npcs = NPCS.filter(n => wild.some(zone => zone.id === n.area)).map(n => {
        const g = makeHero(n.kind);
        g.position.set(n.x, 0, n.z);
        g.traverse(o => { o.userData.npcId = n.id; });
        scene.add(g);
        moving.push(time => animateHero(g, time, false, false));
        return g;
      });
      townLife = time => moving.forEach(move => move(time));
    }

    // tufts, flowers, bushes and rocks, one batch per zone so far-off ones are not drawn
    for (const zone of wild) {
      const tufts = [], bushes = [], rocks = [], flowers = [[], [], []];
      for (let i = 0; i < 6500; i++) {
        const x = zone.x + rand(-zone.size, zone.size), z = zone.z + rand(-zone.apothem, zone.apothem);
        if (outside(zone, x, z) > -1 || Math.abs(x - bendIn(zone, z)) < 3.2 || nearLandmark(x, z, -4)) continue;
        if (i % 41 === 0) rocks.push({ x, y: 0.2, z, sx: rand(0.4, 0.9), sy: rand(0.3, 0.6), r: rand(0, 6) });
        else if (i % 29 === 0) bushes.push({ x, y: 0.3, z, sx: rand(0.6, 1.1), sy: rand(0.45, 0.8) });
        else if (i % 7 === 0) flowers[i % 3].push({ x, y: 0.22, z, sx: rand(0.15, 0.25), sy: 0.11 });
        else tufts.push({ x, y: 0.2, z, sx: rand(0.7, 1.3), sy: rand(0.7, 1.4), r: rand(0, 6) });
      }
      // broad light and dark patches break up the repeating ground
      const patches = () => Array.from({ length: 170 }, () => ({ x: zone.x + rand(-zone.size, zone.size), z: zone.z + rand(-zone.apothem, zone.apothem),
        s: rand(3, 10), stretch: rand(0.5, 1.2), r: rand(0, 6) })).filter(p => outside(zone, p.x, p.z) < -4);
      const [dark, light] = [[0x1f4d3a, 0xe8f08a], [0x6a8ac0, 0xffffff], [0x7a5a20, 0xffe9a0], [0x2a3038, 0xa8a8c0], [0x1c1430, 0x8a70b8],
        [0x9a6a20, 0xfff0b0], [0x1a2410, 0x90a050], [0x18205a, 0x90b0ff],
        [0x180806, 0xff7a30], [0x4a7a9a, 0xffffff], [0x100818, 0x7a4ab0], [0x0a0206, 0xa02038]][zone.biome];
      softPatches(patches(), dark, 0.3, 0.012);
      softPatches(patches(), light, 0.22, 0.018);
      // thinned out along with their bushes and rocks on lower graphics settings
      for (const [list, y] of [[bushes, 0.022], [rocks, 0.024]]) {
        sceneryLists.push({ mesh: softPatches(list.map(b => ({ x: b.x, z: b.z, s: b.sx * 1.6 })), 0x14182e, 0.35, y), total: list.length });
      }
      const snowy = zone.biome === 1, dry = zone.biome === 2 || zone.biome === 5, loose = { shadow: false, thin: true };
      const blades = tufts.filter((_, i) => i % (snowy ? 9 : 3) === 0).map(p => ({ x: p.x, z: p.z, r: p.r, sx: p.sx, sy: p.sy }));
      plant('Grass_Common_Short', blades, { ...loose, tall: 0.5, tint: { solid: [0xffffff, 0xcfe4ff, 0xe8b860, 0x8a8a98, 0x6a5a90, 0xe8c070, 0x8a9a50, 0x7a90d0, 0x7a4a3a, 0xd0f8d0, 0x58487a, 0x6a2a38][zone.biome] } });
      if (!snowy) {
        const small = (list, s, every = 2) => list.filter((_, i) => i % every === 0).map(p => ({ x: p.x, z: p.z, s }));
        plant('Clover_1', small(flowers[0], 1, 7), { ...loose, wide: 0.7, tint: { plant: dry ? 0xe8b860 : 0xffffff } });
        plant('Flower_4_Single', small(flowers[1], 1), { ...loose, tall: 0.5 });
        plant('Mushroom_Common', small(flowers[2].filter((_, i) => i % 4 === 0), 1), { ...loose, tall: 0.45 });
      }
      const crown = [0x4f8c3a, 0xd4e8f2, 0xb87c2a, 0x55604a, 0x4a3a68, 0x9a9440, 0x4a5a30, 0x5a6ac0, 0x4a2a22, 0x6ac080, 0x342a50, 0x4a1a24][zone.biome];
      const shrubs = bushes.map(b => ({ x: b.x, z: b.z, s: b.sx }));
      plant('Bush_Common', shrubs.filter((_, i) => i % 4), { wide: 1.9, thin: true, tint: { crown } });
      plant('Bush_Common_Flowers', shrubs.filter((_, i) => !(i % 4)), { wide: 1.9, thin: true, tint: { crown } });
      mixed(['Pebble_Round_1', 'Pebble_Round_3', 'Pebble_Round_5'], rocks.map(b => ({ x: b.x, z: b.z, s: b.sx, r: b.r })),
        { wide: 1.5, thin: true, tint: { solid: snowy ? 0xe4eeff : 0xffffff } });
    }
  }  // Leaves between the camera and you dissolve into a fine speckle, so they never block the view.
  function thinNearCamera(mesh, dapple) {
    const material = mesh.material.clone(), before = mesh.material.onBeforeCompile;
    material.onBeforeCompile = shader => {
      before?.(shader);
      shader.vertexShader = 'varying float vNear;\n' + shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n        vNear = -mvPosition.z;');
      shader.fragmentShader = 'varying float vNear;\n' + shader.fragmentShader.replace('void main() {', `void main() {
        if (smoothstep(9.0, 11.0, vNear) < fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(0.0671, 0.0058))))) discard;`);
    };
    if (dapple) {
      const first = material.onBeforeCompile;
      material.onBeforeCompile = shader => {
        first(shader);
        shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
          float leaf = softNoise(vSpot.xz * 3.4 + vSpot.y * 2.3), spray = softNoise(vSpot.zx * 8.0 - vSpot.y * 6.0);
          diffuseColor.rgb *= 0.72 + 0.34 * leaf + 0.22 * spray + 0.09 * clamp(vSpot.y - 2.0, 0.0, 2.0);`);
      };
    }
    const was = mesh.material.customProgramCacheKey();
    material.customProgramCacheKey = () => 'near-' + dapple + material.type + material.side + was;
    mesh.material = material;
  }
  function forest(zone, bendIn) {
    if ([1, 4, 5, 7, 8, 10, 11].includes(zone.biome)) return;
    const free = (x, z) => outside(zone, x, z) < -2 && !nearLandmark(x, z, 2) && Math.abs(x - bendIn(zone, z)) > 4.2 && !CRYSTALS.some(k => Math.hypot(k.x - x, k.z - z) < 5);
    const spots = forestPlaces(zone, rand, free), dry = zone.biome === 2;
    // big things stand round the edges: nothing stops you walking, so the fighting ground stays clear of them
    spots.trunks = spots.trunks.filter(s => outside(zone, s.x, s.z) > -13);
    for (const s of spots.boulders) if (outside(zone, s.x, s.z) < -13) { s.sx *= 0.4; s.sy *= 0.4; }
    const leaf = { plant: dry ? 0xf0c060 : 0xffffff }, bloom = { plant: leaf.plant, solid: dry ? 0xffb070 : 0xffffff };
    plant('Fern_1', spots.ferns, { wide: 2.1, tint: leaf, shadow: false, thin: true });
    plant('Plant_1_Big', spots.broad.filter((_, i) => i % 7), { tall: 0.8, tint: leaf, shadow: false, thin: true });
    plant('Plant_7_Big', spots.broad.filter((_, i) => !(i % 7)), { wide: 0.9, tint: leaf, shadow: false, thin: true });
    spots.flowers.forEach((list, i) => plant(i % 2 ? 'Flower_4_Single' : 'Flower_3_Single',
      list.filter((_, n) => n % 2 === 0), { tall: 0.8, tint: bloom, shadow: false, thin: true }));
    mixed(['Rock_Medium_1', 'Rock_Medium_2', 'Rock_Medium_3'], spots.boulders.map(s => ({ ...s, y: -0.12, sy: s.sy * 0.9 })), { wide: 1.5 });
    const great = spots.trunks.map(t => ({ x: t.x, z: t.z, sx: t.sx, sy: t.sy, r: t.r }));
    for (const [i, name] of ['TwistedTree_1', 'TwistedTree_2'].entries()) {
      plant(name, great.filter((_, n) => n % 2 === i), { tall: 10.5, tint: { crown: dry ? [0xc8782a, 0x9e9a30][i] : [0x347442, 0x4e9246][i] }, near: true });
    }
    softPatches(great.map(t => ({ x: t.x, z: t.z, s: 4 * t.sx })), 0x0c1a18, 0.45, 0.035);
  }
  // Thick grass is only grown round where you are looking: the same clumps wrap round as you move,
  // and stay off the road and inside the zone.
  const BLADES = 16000, REACH = 32;
  const meadowGrass = (() => {
    const clump = [], tips = [];
    for (let i = 0; i < 6; i++) {
      const a = i * 2.4, r = 0.05 + (i % 3) * 0.07, x = Math.cos(a) * r, z = Math.sin(a) * r, h = 0.2 + (i % 4) * 0.06;
      const wx = Math.cos(a + 1.57) * 0.035, wz = Math.sin(a + 1.57) * 0.035;
      clump.push(x - wx, 0, z - wz, x + wx, 0, z + wz, x * 2.1, h, z * 2.1);
      tips.push(0, 0, 1);
    }
    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(clump, 3));
    geo.setAttribute('tip', new THREE.Float32BufferAttribute(tips, 1));
    const spots = new Float32Array(BLADES * 4);
    let s = 7;
    const next = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < BLADES; i++) spots.set([next() * REACH * 2, next() * REACH * 2, next() * 6.3, 0.7 + next() * 0.75], i * 4);
    geo.setAttribute('spot', new THREE.InstancedBufferAttribute(spots, 4));
    const material = new THREE.ShaderMaterial({
      fog: true, side: THREE.DoubleSide,
      uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), root: { value: new THREE.Color() }, end: { value: new THREE.Color() },
        middle: { value: new THREE.Vector2() }, zone: { value: new THREE.Vector4() }, time: { value: 0 },
        mask: { value: null }, masked: { value: 0 } },
      vertexShader: `attribute float tip; attribute vec4 spot; uniform vec2 middle; uniform vec4 zone; uniform float time; uniform sampler2D mask; uniform float masked;
        varying float vTip; varying vec2 vAt;
        #include <fog_pars_vertex>
        ${NOISE}
        void main() {
          vec2 at = mod(spot.xy - middle, ${(REACH * 2).toFixed(1)}) - ${REACH.toFixed(1)} + middle;
          float size = spot.w * (0.35 + smoothstep(0.25, 0.8, softNoise(at * 0.17))) * (1.0 - smoothstep(${(REACH * 0.65).toFixed(1)}, ${REACH.toFixed(1)}, distance(at, middle)));
          float dz = abs(at.y - zone.y), road = zone.x + sin((at.y - zone.y - zone.w) / 12.0) * 3.0;
          if (dz > zone.w - 2.0 || abs(at.x - zone.x) > zone.z - dz / 1.732 - 2.0 || (masked < 0.5 && abs(at.x - road) < 3.1)) size = 0.0;
          if (masked > 0.5) { size *= 0.8; if (texture2D(mask, (at - zone.xy) / (zone.z * 2.0) + 0.5).r < 0.5) size = 0.0; }
          float c = cos(spot.z), s = sin(spot.z);
          vec3 p = vec3(position.x * c - position.z * s, position.y, position.x * s + position.z * c) * size;
          p.x += sin(time * 2.1 + at.x * 0.45 + at.y * 0.3) * 0.13 * tip * size;
          p.z += cos(time * 1.6 + at.x * 0.3) * 0.07 * tip * size;
          p.xz += at;
          vTip = tip; vAt = at;
          vec4 mvPosition = viewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: `uniform vec3 root; uniform vec3 end; uniform float time; varying float vTip; varying vec2 vAt;
        #include <fog_pars_fragment>
        ${NOISE}
        void main() {
          float patchy = softNoise(vAt * 0.16);
          vec3 color = mix(root, end * (0.82 + 0.34 * patchy), vTip) * cloudShade(vAt, time, 1.0);
          gl_FragColor = vec4(color, 1.0);
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
    });
    const mesh = new THREE.Mesh(geo, material);
    mesh.frustumCulled = false;
    mesh.visible = false;
    scene.add(mesh);
    return mesh;
  })();
  function growGrass(x, z, time) {
    const t = tiles.find(t => t.id === loaded);
    // none indoors or in the snow; in town it keeps off the streets and floors
    meadowGrass.visible = !!t && !t.dungeon && (t.biome === 0 || t.biome === 2 || t.biome === 6 || t.biome === 9) && detail > 0;
    clouds.value = t?.dungeon ? 0 : 1;
    if (!meadowGrass.visible) return;
    const u = meadowGrass.material.uniforms, dry = t.biome === 2, bog = t.biome === 6;
    u.root.value.setHex(dry ? 0x6a5a22 : bog ? 0x2a3a18 : 0x2a5a22);
    u.end.value.setHex(dry ? 0xc8ae54 : bog ? 0x7a8a3a : 0x70ac42);
    u.middle.value.set(x, z);
    u.zone.value.set(t.x, t.z, t.size, t.apothem);
    u.masked.value = t.id === 'town' ? 1 : 0;
    u.time.value = time;
    meadowGrass.geometry.instanceCount = Math.round(BLADES * Math.min(1, 0.25 + detail * 0.75));
  }
  return {
    snapshot, picture: () => picture?.id === loaded ? picture : null,
    loadArea, makeComb, plant, area: () => loaded, npcViews: () => npcs, makePet, animatePet, makeHero, animateHero, turn, makeMonster, animateMonster, posture,
    fallMonster: v => creatures?.fall(v), riseMonster: v => creatures?.rise(v), dyingMonster: (v, time) => creatures.dying(v, time),
    setDetail(fraction) {
      detail = fraction;
      thinScenery();
      speckGeo.setDrawRange(0, Math.round(SPECKS * fraction));
    },
    growGrass,
    setBelfry(state) { bellState = state; },
    // A doorway that really stands between the camera and you thins out; otherwise it is always there.
    seeThrough(eye, p) {
      for (const gate of gates) {
        const { k, parts } = gate, t = (k.z - eye.z) / (p.z - eye.z);
        // where the line of sight passes the doorway's wall: across it, and below the top of the stones
        const between = t > 0 && t < 1 && Math.abs(eye.x + (p.x - eye.x) * t - k.x) < 4.2 && eye.y + (1.5 - eye.y) * t < 5.2;
        if (between === !!gate.thin) continue;
        gate.thin = between;
        for (const o of parts) {
          if (!o.material.map) { o.visible = !between && !gate.shut; continue; }     // the swirl inside is shared by other doors
          Object.assign(o.material, { transparent: between, opacity: between ? 0.25 : 1, depthWrite: !between, needsUpdate: true });
        }
      }
    },
    // The ways home stay hidden until the last boss is dead.
    exits(monsters) {
      for (const gate of gates) {
        if (!gate.k.exit) continue;
        const shut = !portalOpen(gate.k, monsters);
        if (shut === gate.shut) continue;
        gate.shut = shut;
        gate.thin = false;
        for (const o of gate.parts) o.visible = !shut;
        if (gate.light) gate.light.visible = !shut;
      }
    },
    animateWorld(time, focus) {
      if (!loaded) return;
      if (focus) drift(time, focus);
      water.map.offset.set(time * 0.03 % 1, Math.sin(time * 0.4) * 0.05);
      townLife(time, focus);
      belfry?.(time, bellState, focus);
      wind.value = time;
      if (!crystal) return;
      crystal.rotation.y = time * 0.8;
      crystal.position.y = 5 + Math.sin(time * 1.6) * 0.25;
    },
  };
}
