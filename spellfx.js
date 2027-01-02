// What spells look like when they fly, land and linger. Pictures only: the rules are in sim.js.
'use strict';

// Colours of each school of magic or style of fighting: main, light, dark.
const THEMES = {
  fire:   [0xff6a1a, 0xffe27a, 0xc02a0a], frost:  [0x6fd0ff, 0xf2fdff, 0x2a7ad0], arcane: [0xb45cff, 0xf0d0ff, 0x5a20b0],
  holy:   [0xffd34a, 0xfffbe0, 0xe09a10], shadow: [0x7a32c8, 0xd08cff, 0x1c0c30], fel:    [0x5ae03a, 0xd8ffb0, 0x1a5a10],
  blood:  [0xd8202a, 0xff7a6a, 0x6a0610], steel:  [0xcfd8e4, 0xffffff, 0x66707e], poison: [0x7ad82a, 0xe0ff8a, 0x2f6a10],
  nature: [0x8a9a3a, 0xe8d28a, 0x5a3a1a], jade:   [0x3fe0b0, 0xe0fff0, 0x0f7a60], rune:   [0x4ab8ff, 0xd0f4ff, 0x1a4a9a],
};

// Every spell: [theme, what flies or happens]. Falling spells also have their own drop in view.js.
const SPELL_FX = {
  // wizard
  frostbolt: ['frost', 'shard'], icelance: ['frost', 'icelance'], barrier: ['frost', 'shield'], frostwave: ['frost', 'wave'],
  blizzard: ['frost', 'fall'], frostnova: ['frost', 'spikes'], orb: ['frost', 'fall'],
  bolt: ['fire', 'fireball'], fireblast: ['fire', 'blast'], pyro: ['fire', 'pyroball'], lance: ['holy', 'spear'], nova: ['fire', 'wave'],
  meteor: ['fire', 'fall'], firestorm: ['fire', 'fall'],
  blast: ['arcane', 'blast'], missiles: ['arcane', 'missiles'], barrage: ['arcane', 'barrage'], blink: ['arcane', 'blink'],
  explosion: ['arcane', 'wave'], surge: ['arcane', 'beam'],
  // ranged monsters
  spit: ['nature', 'fireball'],
  // paladin
  strike: ['holy', 'slash'], hammer: ['holy', 'hammer'], taunt: ['holy', 'shout'], wall: ['nature', 'shield'], handsheal: ['holy', 'heal'],
  blessing: ['holy', 'buff'], consecrate: ['holy', 'zone'], whirl: ['holy', 'whirl'], verdict: ['holy', 'bigslash'], slam: ['holy', 'quake'],
  holylight: ['holy', 'heal'], guardian: ['holy', 'shield'], charge: ['holy', 'blink'], champion: ['holy', 'execute'],
  aegisguard: ['holy', 'buff'], sunburst: ['holy', 'wave'],
  // priest
  smite: ['holy', 'holybolt'], holyfire: ['holy', 'pillarhit'], mend: ['jade', 'heal'], aegis: ['holy', 'shield'], fortitude: ['holy', 'buff'],
  renew: ['jade', 'heal'], penance: ['holy', 'missiles'], holynova: ['holy', 'wave'], inspire: ['holy', 'buff'], bloom: ['jade', 'wave'],
  shackle: ['holy', 'fall'], greatheal: ['jade', 'heal'], sanctuary: ['holy', 'shield'], pillar: ['holy', 'fall'], hymn: ['holy', 'wave'],
  sunspear: ['holy', 'spear'],
  // warrior
  cleave: ['blood', 'slash'], throwaxe: ['blood', 'axe'], leap: ['blood', 'blink'], thirst: ['blood', 'bigslash'], shout: ['blood', 'shout'],
  cyclone: ['blood', 'whirl'], clap: ['nature', 'quake'], execute: ['blood', 'execute'], grit: ['steel', 'shield'],
  cripple: ['blood', 'bigslash'], quake: ['nature', 'quake'], rampage: ['blood', 'execute'], twinstrike: ['blood', 'twin'],
  leapquake: ['blood', 'whirl'], laststand: ['blood', 'buff'],
  // rogue
  stab: ['steel', 'twin'], knife: ['steel', 'knife'], vanish: ['shadow', 'smoke'], shadowstep: ['shadow', 'blink'], poisonblade: ['poison', 'twin'],
  fan: ['steel', 'knives'], refresh: ['shadow', 'buff'], gut: ['blood', 'bigslash'], cheapshot: ['nature', 'punch'], smoke: ['shadow', 'smoke'],
  evade: ['steel', 'shield'], deathmark: ['blood', 'execute'], shadowstrike: ['shadow', 'twin'], plague: ['poison', 'wave'],
  flurry: ['steel', 'whirl'], nightfall: ['shadow', 'wave'],
  // warlock
  shadow: ['shadow', 'shadowbolt'], imp: ['fire', 'summon'], wither: ['shadow', 'curse'], demon: ['shadow', 'summon'], reaver: ['fire', 'summon'], drain: ['shadow', 'drain'],
  darkrain: ['shadow', 'fall'], firerain: ['fire', 'fall'], demonskin: ['shadow', 'shield'], dread: ['shadow', 'dread'], voidstep: ['shadow', 'blink'],
  chaos: ['fel', 'chaos'], soulfire: ['fire', 'meteorbolt'], voidbolt: ['shadow', 'spear'], conflagrate: ['fire', 'blast'], felfury: ['fel', 'buff'],
  // enchanter
  staff: ['jade', 'slash'], chant: ['jade', 'heal'], wardrune: ['rune', 'shield'], mantra: ['rune', 'buff'], spiritflow: ['frost', 'buff'], wellspring: ['frost', 'buff'], glide: ['jade', 'blink'],
  sweep: ['jade', 'whirl'], burst: ['rune', 'fall'], seal: ['rune', 'runes'], spiritstrike: ['jade', 'bigslash'], swift: ['jade', 'buff'],
  tempest: ['jade', 'whirl'], ascend: ['jade', 'execute'], skyfall: ['jade', 'fall'], lotus: ['jade', 'zone'], runestorm: ['rune', 'zone'],
  // hunter
  shot: ['nature', 'arrow'], quickshot: ['steel', 'arrow'], snare: ['nature', 'trap'], tumble: ['nature', 'blink'], serpent: ['poison', 'arrow'],
  volley: ['nature', 'fall'], blasttrap: ['fire', 'trap'], frosttrap: ['frost', 'trap'], multishot: ['nature', 'fall'],
  camouflage: ['nature', 'smoke'], killshot: ['blood', 'bigarrow'], starfall: ['holy', 'bigarrow'], piercer: ['steel', 'bigarrow'],
  spiketrap: ['poison', 'trap'], thornburst: ['nature', 'fall'],
};

// Turns a plain shape into a glowing shell: clear where you look straight through it, bright at its edges.
function softRim(material) {
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'varying float vFace;\n' + shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vec3 facing = normal;
      #ifdef USE_INSTANCING
        facing = mat3(instanceMatrix) * facing;
      #endif
      vFace = abs(dot(normalize(normalMatrix * facing), normalize(-mvPosition.xyz)));`);
    shader.fragmentShader = 'varying float vFace;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', `
      float edge = 1.0 - vFace;
      diffuseColor.a *= 0.22 + 0.9 * edge * edge;
      outgoingLight += vec3(0.08) * edge * edge * edge;
      #include <opaque_fragment>`);
  };
  return material;
}
// A shaft of light: soft at its sides and thinning out towards the top.
function softBeam(material) {
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'varying float vFace; varying float vUp;\n' + shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vFace = abs(dot(normalize(normalMatrix * normal), normalize(-mvPosition.xyz)));
      vUp = position.y;`);
    shader.fragmentShader = 'varying float vFace; varying float vUp;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', `
      diffuseColor.a *= smoothstep(0.0, 0.85, vFace) * pow(clamp(1.0 - vUp, 0.0, 1.0), 1.4) * 1.5;
      #include <opaque_fragment>`);
  };
  return material;
}

// A pack weapon with its long side up, `length` long, turning about its middle. The arrow model lies flat, the rest stand.
function upright(THREE, model, length) {
  const turn = new THREE.Group(), holder = new THREE.Group(), copy = model.clone(true);
  turn.add(copy);
  let box = new THREE.Box3().setFromObject(turn);
  const size = box.getSize(new THREE.Vector3());
  if (size.z > size.y && size.z > size.x) turn.rotation.x = -Math.PI / 2;
  else if (size.x > size.y) turn.rotation.z = Math.PI / 2;
  box = new THREE.Box3().setFromObject(turn);
  const scale = length / Math.max(0.01, box.max.y - box.min.y);
  turn.scale.setScalar(scale);
  turn.position.copy(box.getCenter(new THREE.Vector3())).multiplyScalar(-scale);
  holder.add(turn);
  return holder;
}

// `limit` is for other players' effects: a crowd must not slow your game. Past `busy` moving pieces theirs are
// thinned out, past `full` new ones are left out, and with them switched off none are made.
function createSpellFx(THREE, scene, assets, limit) {
  const TAU = Math.PI * 2, rand = (a, b) => a + Math.random() * (b - a);

  // ---- textures ----
  function paint(draw) {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    draw(c.getContext('2d'));
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }
  const radial = stops => paint(g => {
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    stops.forEach(([at, color]) => grad.addColorStop(at, color));
    g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
  });
  const soft = radial([[0, '#ffff'], [0.35, '#fffa'], [1, '#fff0']]);
  const pic = assets.effects;      // Kenney's Particle Pack
  const splat = pic.dirt_02, edgeArc = pic.slash_02, swirl = pic.circle_02;
  const star = pic.star_06, shock = pic.smoke_10, scorch = pic.scorch_03;
  const petal = paint(g => {
    const fill = g.createLinearGradient(20, 100, 108, 28);
    fill.addColorStop(0, '#fff6'); fill.addColorStop(1, '#ffff');
    g.fillStyle = fill;
    g.beginPath(); g.moveTo(18, 104); g.bezierCurveTo(22, 40, 70, 22, 110, 22); g.bezierCurveTo(108, 74, 78, 108, 18, 104); g.fill();
  });
  // a blade's swipe: the pack's sweeping arc and its sharp one, laid on each other until solid
  const crescent = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    for (let i = 0; i < 4; i++) g.drawImage(pic.twirl_02.image, -12, -12, 280, 280);
    for (let i = 0; i < 2; i++) g.drawImage(pic.slash_02.image, -44, -40, 344, 344);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  // the circle drawn under someone casting, put together from the pack's rings and figures
  const runes = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    const stamp = (name, size, turn = 0, times = 1) => {
      g.save(); g.translate(128, 128); g.rotate(turn);
      for (let i = 0; i < times; i++) g.drawImage(pic[name].image, -size / 2, -size / 2, size, size);
      g.restore();
    };
    stamp('circle_02', 300); stamp('magic_02', 250, 0, 3); stamp('magic_02', 250, Math.PI / 7, 2);
    stamp('circle_02', 150); stamp('magic_03', 130, Math.PI / 4);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  // ---- each class has a mark of its own under its casting and great spells ----
  const drawn = paint => {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    g.translate(128, 128);
    g.strokeStyle = g.fillStyle = '#fff';
    g.lineCap = g.lineJoin = 'round';
    paint(g);
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    return map;
  };
  const round = (g, r, width, from = 0, to = Math.PI * 2) => { g.lineWidth = width; g.beginPath(); g.arc(0, 0, r, from, to); g.stroke(); };
  const spokes = (g, count, draw) => { for (let i = 0; i < count; i++) { g.save(); g.rotate(i / count * Math.PI * 2); draw(i); g.restore(); } };
  const leaf = (g, x, y, length, width) => { g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + width, y - length / 2, x, y - length); g.quadraticCurveTo(x - width, y - length / 2, x, y); g.fill(); };
  const SIGILS = {
    wizard: runes,
    // a sunburst round a cross
    paladin: drawn(g => {
      round(g, 118, 5); round(g, 70, 8);
      spokes(g, 16, i => { g.beginPath(); g.moveTo(-9, -74); g.lineTo(0, i % 2 ? -100 : -118); g.lineTo(9, -74); g.fill(); });
      g.fillRect(-7, -52, 14, 104); g.fillRect(-36, -22, 72, 14);
    }),
    // soft halos and a ring of petals
    priest: drawn(g => {
      round(g, 120, 3); round(g, 108, 2); round(g, 52, 4); round(g, 20, 9);
      spokes(g, 12, i => leaf(g, 0, -60, i % 2 ? 34 : 46, 20));
    }),
    // a pact: a star upside down inside a jagged ring
    warlock: drawn(g => {
      round(g, 100, 6);
      spokes(g, 22, () => { g.beginPath(); g.moveTo(-8, -103); g.lineTo(3, -124); g.lineTo(8, -103); g.fill(); });
      g.lineWidth = 6; g.beginPath();
      for (let i = 0; i <= 5; i++) { const a = Math.PI / 2 + i * Math.PI * 4 / 5; g.lineTo(Math.cos(a) * 96, Math.sin(a) * 96); }
      g.stroke(); round(g, 26, 4);
    }),
    // three brush strokes turning round each other, with leaves
    enchanter: drawn(g => {
      spokes(g, 3, () => { for (let i = 0; i < 26; i++) { const k = i / 26; round(g, 44 + k * 66, 17 * (1 - k) + 2, k * 2.1, k * 2.1 + 0.13); } leaf(g, 0, -92, 30, 16); });
      round(g, 20, 6, 0.4, 5.9);
    }),
    // the ground cracking under a fighter's feet
    warrior: drawn(g => {
      spokes(g, 9, i => { let x = 0, y = -26; for (let k = 1; k <= 4; k++) { const nx = ((i * 7 + k * 5) % 9 - 4) * 4, ny = -26 - k * (i % 2 ? 19 : 23); g.lineWidth = 11 - k * 2; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); x = nx; y = ny; } });
    }),
    rogue: null, hunter: null,     // they work without one
  };
  const CLASS_OF = {};
  for (const [classId, cls] of Object.entries(CLASSES)) for (const sk of cls.skills) CLASS_OF[sk.id] = classId;
  const sigilOf = id => CLASS_OF[id] ? SIGILS[CLASS_OF[id]] : runes;
  // torn puffs: smoke and mist, or licking flame when the colour is a fire colour
  const wisps = [pic.smoke_01, pic.smoke_04, pic.smoke_07, pic.smoke_08];
  const flames = [pic.fire_01, pic.fire_02, pic.flame_01, pic.scorch_03];
  const FIRE = new Set([0xff6a1a, 0xc02a0a, 0xd81c04, 0xe8420a, 0xff6a10, 0xffa72a]);
  const pick = color => (FIRE.has(color) ? flames : wisps)[Math.random() * 4 | 0];
  // ---- shapes and materials, shared ----
  const GEO = {
    dot: new THREE.IcosahedronGeometry(1, 0), ball: new THREE.SphereGeometry(1, 16, 12), shard: new THREE.OctahedronGeometry(1),
    drop: new THREE.TetrahedronGeometry(1), cone: new THREE.ConeGeometry(1, 1, 6).rotateX(Math.PI / 2), box: new THREE.BoxGeometry(1, 1, 1),
    spike: new THREE.ConeGeometry(1, 1, 5).translate(0, 0.5, 0), ring: new THREE.RingGeometry(0.82, 1, 48).rotateX(-Math.PI / 2),
    plane: new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), column: new THREE.CylinderGeometry(1, 1, 1, 20, 1, true).translate(0, 0.5, 0),
    dome: new THREE.SphereGeometry(1, 32, 20), torus: new THREE.TorusGeometry(1, 0.08, 8, 48),
    ember: new THREE.OctahedronGeometry(1, 0),
    // a six-sided crystal standing on the ground, and one pointed at both ends for flying
    crystal: new THREE.LatheGeometry([[0.5, 0], [1, 0.16], [0.82, 0.62], [0, 1]].map(([r, y]) => new THREE.Vector2(r, y)), 6).toNonIndexed(),
    gem: new THREE.LatheGeometry([[0, -1], [0.75, -0.45], [1, 0.1], [0, 1]].map(([r, y]) => new THREE.Vector2(r, y)), 6).toNonIndexed().rotateX(Math.PI / 2),
    rock: new THREE.DodecahedronGeometry(1, 0),
  };
  GEO.crystal.computeVertexNormals();
  GEO.gem.computeVertexNormals();
  const cache = new Map();
  const shared = (key, make) => { if (!cache.has(key)) cache.set(key, make()); return cache.get(key); };
  const solid = color => shared('s' + color, () => new THREE.MeshBasicMaterial({ color }));
  const stone = color => shared('r' + color, () => new THREE.MeshLambertMaterial({ color, flatShading: true }));
  const clear = (color, opacity, extra = {}) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, ...extra });
  // Bright colours are added as light, so they glow. Deep ones are painted on, or red and purple turn pale.
  const brightness = c => (0.3 * (c >> 16 & 255) + 0.59 * (c >> 8 & 255) + 0.11 * (c & 255)) / 255;
  const blend = c => brightness(c) > 0.5 ? THREE.AdditiveBlending : THREE.NormalBlending;
  const lit = (color, opacity, extra = {}) => clear(color, opacity, { blending: blend(color), ...extra });
  const spriteMat = color => shared('g' + color, () => new THREE.SpriteMaterial({ map: soft, color, transparent: true, depthWrite: false, blending: blend(color) }));
  const EARTH = [0x9a7a52, 0x8a6a48, 0x8a8a92, 0x9a7a4a, 0xc9a26a];   // stone and dirt stay solid
  function mesh(geo, material, parent = scene) {
    const m = new THREE.Mesh(geo, material);
    m.raycast = () => {};
    parent.add(m);
    return m;
  }
  function halo(color, size, parent = scene) {
    const s = new THREE.Sprite(spriteMat(color));
    s.scale.setScalar(size);
    s.raycast = () => {};
    parent.add(s);
    return s;
  }

  // One torn puff that swells, turns and fades. Deep colours are painted on, bright ones glow.
  function puff(x, y, z, color, size, life, { rise = 0.4, grow = 1.1, opacity = 0.8, delay = 0, tex, dx = 0, dz = 0, spin = 1.6 } = {}) {
    const material = own(new THREE.SpriteMaterial({ map: tex || pick(color), color, transparent: true, depthWrite: false,
      blending: blend(color), rotation: rand(0, TAU) }));
    const s = new THREE.Sprite(material), turn = rand(-spin, spin), start = material.rotation;
    s.raycast = () => {};
    s.position.set(x, y, z);
    scene.add(s);
    temp(s, life, k => {
      s.position.set(x + dx * k, y + rise * k, z + dz * k);
      s.scale.setScalar(size * (0.6 + grow * Math.sqrt(k)));
      material.rotation = start + turn * k;
      material.opacity = opacity * Math.min(1, k * 8) * (1 - k * k);
    }, delay);
  }
  // a glint that flares and dies
  const glint = (x, y, z, color, size, life = 0.24, delay = 0) =>
    puff(x, y, z, color, size, life, { rise: 0, grow: 0.5, opacity: 1, tex: star, spin: 0.8, delay });
  // the ground circle a great spell leaves behind it
  function circle(x, z, color, size, life = 0.9, id) {
    const map = sigilOf(id);
    if (!map) return;
    const m = mesh(GEO.plane, own(lit(color, 0.65, { map })));
    m.position.set(x, 0.12, z);
    const start = rand(0, TAU);
    temp(m, life, k => { m.scale.setScalar(size * Math.min(1, 0.55 + k * 2.5)); m.rotation.y = start + k * 1.1; m.material.opacity = 0.65 * Math.min(1, (1 - k) * 2); });
  }

  // ---- shapes from the free model packs ----
  const painted = new Map();
  // A weapon from the KayKit pack, standing blade or point up, `length` long.
  function weapon(name, length, parent) {
    const model = assets?.people.weapons[name];
    if (!model) return null;
    const copy = upright(THREE, model, length);
    copy.traverse(o => {
      if (!o.isMesh) return;
      const map = o.material.map;
      if (!painted.has(map)) painted.set(map, new THREE.MeshBasicMaterial({ map, color: 0xffffff }));
      o.material = painted.get(map);
      o.raycast = () => {};
    });
    const holder = new THREE.Group();
    holder.add(copy);
    parent.add(holder);
    return holder;
  }
  // A rock or plant from the nature pack, standing on the ground, `height` tall.
  function natural(name, height, tint, parent = scene) {
    const model = assets?.nature[name];
    if (!model) return null;
    const g = new THREE.Group();
    for (const part of model.parts) {
      const key = `${name}/${part.kind}/${tint}`;
      if (!painted.has(key)) painted.set(key, new THREE.MeshLambertMaterial({ map: part.map || null, color: tint, emissive: new THREE.Color(tint).multiplyScalar(0.4), emissiveMap: part.map || null, alphaTest: part.map ? 0.5 : 0, side: THREE.DoubleSide }));
      mesh(part.geo, painted.get(key), g);
    }
    g.userData.scale = height / model.height;
    g.scale.setScalar(g.userData.scale);
    parent.add(g);
    return g;
  }
  // stones and dirt erupting, as rocks from the pack
  function boulders(x, z, radius, count, height, life = 0.9) {
    for (let i = 0; i < count; i++) {
      const a = i / count * TAU + rand(-0.2, 0.2), r = radius * rand(0.35, 1);
      const rock = natural(`Rock_Medium_${1 + i % 3}`, height * rand(0.5, 1.1), 0xffe6c0);
      if (!rock) return;
      const size = rock.userData.scale;
      rock.position.set(x + Math.cos(a) * r, 0, z + Math.sin(a) * r);
      rock.rotation.set(Math.sin(a) * 0.3, rand(0, TAU), -Math.cos(a) * 0.3);
      temp(rock, life, k => {
        const up = Math.min(1, k * 7) * (k > 0.7 ? (1 - k) / 0.3 : 1);
        rock.scale.set(size * 0.55, size * up * 1.4, size * 0.55);
      }, r / radius * 0.08);
    }
  }

  // ---- everything that lives for a moment ----
  const live = [];
  let shake = 0;
  // run(k) gets 0..1 over `life` seconds, then the object (if any) is taken away
  function add(life, run, end, delay = 0) { live.push({ t: -delay, life, run, end }); }
  function temp(object, life, run, delay = 0) {
    object.visible = delay <= 0;
    add(life, k => { object.visible = true; run?.(k, object); }, () => {
      object.parent?.remove(object);
      if (object.material?.userData.own) object.material.dispose();
    }, delay);
    return object;
  }
  const own = material => { material.userData.own = true; return material; };
  const later = (delay, run) => add(0.001, () => {}, run, delay);
  const drop = (p, c) => { for (const m of c.parts) { scene.remove(m); m.material.dispose(); } charges.delete(p); };
  function update(dt) {
    turnFans(dt);
    // a caster who is gone takes their circle with them
    for (const [p, c] of charges) if ((c.idle += dt) > 0.25) drop(p, c);
    shake = Math.max(0, shake - dt * 1.6);
    for (let i = live.length - 1; i >= 0; i--) {
      const e = live[i];
      e.t += dt;
      if (e.t < 0) continue;
      e.run(Math.min(1, e.t / e.life));
      if (e.t >= e.life) { live.splice(i, 1); e.end?.(); }
    }
  }
  const jolt = amount => { shake = Math.min(0.7, Math.max(shake, amount)); };

  // bits thrown out with gravity: motes of light, except crystal splinters and clods of earth
  let amount = 1;        // the graphics setting: how many of the loose bits are thrown
  const room = () => amount * (!limit ? 1 : live.length < limit.busy ? 1 : live.length < limit.full ? 0.35 : 0);
  function burst(x, y, z, color, { count = 14, speed = 6, size = 0.14, life = 0.5, gravity = 16, up = 4, glow = false, geo = 'drop' } = {}) {
    const solidBit = EARTH.includes(color), crystal = !glow && geo === 'shard';
    count = Math.ceil(count * room());
    for (let i = 0; i < count; i++) {
      const a = rand(0, TAU), v = rand(0.3, 1) * speed, vy = rand(0.2, 1.2) * up, s = size * rand(0.6, 1.4);
      const mote = !solidBit && !crystal;
      const m = mote ? halo(color, s * 3.2) : mesh(GEO[solidBit ? 'rock' : 'gem'], solidBit ? stone(color) : shared('c' + color, () => softRim(lit(color, 0.95))));
      const spin = rand(-9, 9);
      temp(m, life * rand(0.8, 1.4), k => {
        const t = k * life, g = mote ? gravity * 0.6 : gravity;
        m.position.set(x + Math.cos(a) * v * t, Math.max(0.08, y + vy * t - g * t * t / 2), z + Math.sin(a) * v * t);
        if (mote) m.scale.setScalar(s * (glow ? 4 : 3) * (1 - k * k));
        else { m.scale.set(s, s * (crystal ? 2.2 : 1), s).multiplyScalar(1 - k * k); m.rotation.set(spin * t, spin * t * 0.7, 0); }
      });
    }
  }
  // leaves and petals that flutter up and drift down
  function petals(x, y, z, color, count, reach) {
    count = Math.ceil(count * room());
    for (let i = 0; i < count; i++) {
      const s = new THREE.Sprite(own(new THREE.SpriteMaterial({ map: petal, color, transparent: true, depthWrite: false })));
      s.raycast = () => {};
      scene.add(s);
      const a = rand(0, TAU), far = reach * rand(0.3, 1), rise = rand(0.6, 2), turn = rand(-5, 5), size = rand(0.16, 0.34);
      temp(s, rand(0.9, 1.5), k => {
        const out = 1 - (1 - k) * (1 - k);
        s.position.set(x + Math.cos(a + k * 2) * far * out, y + Math.sin(k * Math.PI * 0.8) * rise, z + Math.sin(a + k * 2) * far * out);
        s.material.rotation = turn * k;
        s.material.opacity = Math.min(1, (1 - k) * 2);
        s.scale.set(size, size * (0.5 + 0.5 * Math.abs(Math.cos(k * 9 + i))), 1);
      });
    }
  }
  // A streaming band of light that follows whatever is pushed into it.
  function ribbon(color, width, length = 16) {
    const geo = new THREE.BufferGeometry(), at = new Float32Array(length * 12), tone = new Float32Array(length * 16), index = [], trail = [];
    for (let i = 0; i < length - 1; i++) for (const strip of [0, 2]) { const a = i * 4 + strip; index.push(a, a + 1, a + 4, a + 1, a + 5, a + 4); }
    geo.setAttribute('position', new THREE.BufferAttribute(at, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(tone, 4));
    geo.setIndex(index);
    const material = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: blend(color) });
    const m = mesh(geo, material), c = new THREE.Color(color);
    m.frustumCulled = false;
    m.visible = false;
    function draw(fade) {
      if (!trail.length) return;
      m.visible = true;
      for (let i = 0; i < length; i++) {
        const n = Math.min(i, trail.length - 1), p = trail[n], q = trail[n + 1] || trail[n - 1] || p;
        const dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz) || 1, t = i / (length - 1);
        const w = width * (1 - t) * fade, sx = -dz / d * w, sz = dx / d * w;
        at.set([p.x - sx, p.y, p.z - sz, p.x + sx, p.y, p.z + sz, p.x, p.y - w, p.z, p.x, p.y + w, p.z], i * 12);
        const a = Math.pow(1 - t, 1.4) * fade * 0.85;
        for (let v = 0; v < 4; v++) tone.set([c.r, c.g, c.b, a], i * 16 + v * 4);
      }
      geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true;
    }
    return {
      draw,
      push(p) { trail.unshift(p.clone()); if (trail.length > length) trail.pop(); draw(1); },
      end() { scene.remove(m); geo.dispose(); material.dispose(); },
    };
  }
  // two ribbons winding up around someone
  function helix(at, colors, life, radius, height) {
    const v = new THREE.Vector3();
    colors.forEach((color, i) => {
      const band = ribbon(color, 0.13, 20);
      add(life, k => {
        const p = at(), a = i * Math.PI + k * 10, r = radius * (1 - k * 0.45);
        band.push(v.set(p.x + Math.cos(a) * r, 0.2 + k * height, p.z + Math.sin(a) * r));
        if (k > 0.65) band.draw((1 - k) / 0.35);
      }, () => band.end());
    });
  }
  // Gaining a level: a seal opens underfoot, light rises round you in two waves and bursts overhead.
  // It goes with you if you keep running. `who` is anything with an x and a z.
  function levelUp(who) {
    const gold = 0xffc94a, pale = 0xfff3c4, leaf = 0x6fe09a;
    const follow = (object, y = 0) => object.position.set(who.x, y, who.z);

    const seal = mesh(GEO.plane, own(lit(gold, 0.8, { map: runes })));
    temp(seal, 2.4, k => {
      follow(seal, 0.15);
      const open = Math.min(1, k * 5), spring = 1 + Math.sin(open * Math.PI) * 0.25;
      seal.scale.setScalar(2.5 * open * spring);
      seal.rotation.y = k * 2.6;
      seal.material.opacity = 0.8 * Math.min(1, (1 - k) * 2.2);
    });
    // a wide soft shaft and a bright narrow one inside it
    for (const [color, radius, height, opacity, life] of [[gold, 1.25, 6, 0.38, 1.7], [pale, 0.26, 9, 0.45, 1]]) {
      const shaft = mesh(GEO.column, own(softBeam(lit(color, opacity))));
      temp(shaft, life, k => {
        follow(shaft);
        const wide = radius * Math.min(1, k * 6) * (1 - k * k * 0.7);
        shaft.scale.set(wide, height * Math.min(1, 0.3 + k * 3), wide);
        shaft.material.opacity = opacity * (1 - k * k);
      });
    }
    // motes spiralling up
    for (let i = 0; i < 44; i++) {
      const mote = halo(i % 4 ? gold : leaf, 0.3), a = rand(0, TAU), r = rand(0.5, 1.5), top = rand(2.2, 4.6), size = rand(0.16, 0.42);
      temp(mote, rand(1, 1.7), k => {
        const round = a + k * 3.5, reach = r * (1 - k * 0.55), up = 1 - (1 - k) * (1 - k);
        mote.position.set(who.x + Math.cos(round) * reach, 0.1 + up * top, who.z + Math.sin(round) * reach);
        mote.scale.setScalar(size * Math.min(1, k * 6) * (1 - k * k));
      }, rand(0, 0.5));
    }
    helix(() => who, [gold, leaf], 1.25, 1.35, 3.2);
    later(0.35, () => helix(() => who, [pale, gold], 1.1, 0.95, 3.8));

    ring(who.x, who.z, gold, 0.4, 5, 0.65);
    flash(who.x, 0.4, who.z, gold, 2.2, 0.3);
    light(who.x, 1.5, who.z, gold, 10, 1.6);
    petals(who.x, 0.9, who.z, leaf, 18, 2.6);
    jolt(0.14);
    // the crown of it, once the light has climbed
    later(0.75, () => {
      flash(who.x, 3.3, who.z, pale, 3, 0.35);
      glint(who.x, 3.3, who.z, pale, 5, 0.6);
      burst(who.x, 3.2, who.z, gold, { count: 26, speed: 4.5, size: 0.12, life: 0.9, gravity: 9, up: 3.5, glow: true });
      petals(who.x, 2.8, who.z, gold, 16, 2.2);
      ring(who.x, who.z, leaf, 1, 3.4, 0.8);
    });
  }
  // Spells light up what is round them. A few lamps are shared, and only your own screen's effects use them.
  const lamps = scene.isScene ? [0, 1, 2].map(() => { const l = new THREE.PointLight(0xffffff, 0, 16, 1.6); scene.add(l); return l; }) : [];
  let lampTurn = 0;
  function light(x, y, z, color, power, life) {
    if (!lamps.length) return;
    const lamp = lamps[lampTurn % lamps.length], mine = lamp.userData.turn = ++lampTurn;
    lamp.color.set(color);
    lamp.position.set(x, y + 0.7, z);
    add(life, k => { if (lamp.userData.turn === mine) lamp.intensity = power * (1 - k) * (1 - k); }, () => { if (lamp.userData.turn === mine) lamp.intensity = 0; });
  }
  // a pool of coloured light on the ground under something bright
  function glow(x, z, color, size, life = 0.4, strength = 0.6) {
    const m = mesh(GEO.plane, own(clear(color, strength, { map: soft, blending: THREE.AdditiveBlending })));
    m.position.set(x, 0.16, z);
    temp(m, life, k => { m.scale.setScalar(size * (0.7 + 0.5 * k)); m.material.opacity = strength * (1 - k) * (1 - k); });
  }
  // thin streaks of light that shoot out and shrink
  function sparks(x, y, z, color, count, reach) {
    for (let i = 0; i < count; i++) {
      const a = rand(0, TAU), lift = rand(-0.1, 0.9), far = reach * rand(0.6, 1.3);
      const dir = new THREE.Vector3(Math.cos(a), lift, Math.sin(a)).normalize();
      const m = mesh(GEO.ember, shared('k' + color, () => lit(color, 0.95)));
      m.lookAt(dir);
      temp(m, rand(0.16, 0.3), k => {
        const d = far * (1 - (1 - k) * (1 - k));
        m.position.set(x + dir.x * d, Math.max(0.1, y + dir.y * d), z + dir.z * d);
        m.scale.set(0.06 * (1 - k), 0.06 * (1 - k), 0.55 * (1 - k));
      });
    }
  }
  function flash(x, y, z, color, size, life = 0.22) {
    if (size > 1.5) glow(x, z, color, size * 0.9, life * 2.2);
    if (size > 1.5) light(x, y, z, color, Math.min(14, size * 2.5), life * 2.6);
    const s = new THREE.Sprite(own(new THREE.SpriteMaterial({ map: soft, color, transparent: true, depthWrite: false, blending: blend(color) })));
    s.raycast = () => {};
    s.position.set(x, y, z);
    scene.add(s);
    temp(s, life, k => { s.scale.setScalar(size * (0.4 + 0.8 * Math.sqrt(k))); s.material.opacity = 1 - k; });
  }
  function ring(x, z, color, from, to, life = 0.4, delay = 0) {
    const m = mesh(GEO.plane, own(lit(color, 0.8, { map: swirl })));
    m.position.set(x, 0.14, z);
    const start = rand(0, TAU);
    temp(m, life, k => { const r = (from + (to - from) * Math.sqrt(k)) * 1.12; m.scale.set(r, 1, r); m.rotation.y = start + k * 2.2; m.material.opacity = 0.8 * (1 - k * k); }, delay);
  }
  // a mark left on the ground: scorch, frost or a splatter
  function stain(x, z, color, size, texture = splat, life = 2.5, opacity = 0.75) {
    const m = mesh(GEO.plane, own(clear(color, opacity, { map: texture })));
    m.position.set(x, 0.07 + Math.random() * 0.02, z);
    m.rotation.y = rand(0, TAU);
    temp(m, life, k => { m.scale.setScalar(size * Math.min(1, 0.5 + k * 8)); m.material.opacity = opacity * Math.min(1, (1 - k) * 3); });
  }
  function column(x, z, color, radius, height, life = 0.45, opacity = 0.7) {
    const m = mesh(GEO.column, own(softBeam(lit(color, opacity))));
    m.position.set(x, 0, z);
    temp(m, life, k => { const w = radius * Math.sin(Math.min(1, k * 1.5 + 0.15) * Math.PI / 1.2); m.scale.set(w, height, w); m.material.opacity = opacity * (1 - k * k); });
    for (let i = 0; i < Math.min(8, Math.round(radius * 6)); i++) {     // motes carried up it
      const s = halo(color, 0.3), a = rand(0, TAU), r = rand(0, radius);
      temp(s, life * rand(1, 1.8), k => { s.position.set(x + Math.cos(a) * r, 0.2 + k * height * 0.6, z + Math.sin(a) * r); s.scale.setScalar(0.3 * (1 - k)); });
    }
  }
  function spikes(x, z, color, light, radius, count, height, life = 0.9) {
    if (EARTH.includes(color) && assets) return boulders(x, z, radius, Math.ceil(count * 0.7), height, life);
    for (let i = 0; i < count; i++) {
      const a = i / count * TAU + rand(-0.2, 0.2), r = radius * rand(0.35, 1), tone = i % 3 ? color : light;
      const m = mesh(GEO.crystal, EARTH.includes(tone) ? stone(tone) : shared('p' + tone, () => softRim(clear(tone, 0.95))));
      const h = height * rand(0.6, 1.3);
      m.position.set(x + Math.cos(a) * r, 0, z + Math.sin(a) * r);
      m.rotation.set(Math.sin(a) * 0.35, rand(0, TAU), -Math.cos(a) * 0.35);
      temp(m, life, k => m.scale.set(0.28, h * Math.min(1, k * 7) * (k > 0.7 ? (1 - k) / 0.3 : 1), 0.28), r / radius * 0.08);
    }
  }
  // a blade's swipe: a crescent that whips round the target
  function slash(x, z, facing, color, size, tilt = 0, delay = 0, y = 1) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.order = 'YXZ';
    g.rotation.set(0, facing, tilt);
    scene.add(g);
    const blade = mesh(GEO.plane, lit(color, 1, { map: crescent }), g), edge = mesh(GEO.plane, lit(0xffffff, 0.75, { map: edgeArc }), g);
    light(x, y, z, color, 4, 0.3);
    g.visible = delay <= 0;
    add(0.24, k => {
      g.visible = true;
      for (const m of [blade, edge]) { m.rotation.y = 1.6 - k * 3.4; m.material.opacity = Math.min(1, (1 - k) * 2.2); }
      blade.scale.setScalar(size * (0.85 + 0.35 * k)); edge.scale.setScalar(size * (0.7 + 0.3 * k));
    }, () => { scene.remove(g); blade.material.dispose(); edge.material.dispose(); }, delay);
  }
  function beam(from, to, color, width, life = 0.3) {
    const a = new THREE.Vector3(from.x, from.y || 1.1, from.z), b = new THREE.Vector3(to.x, to.y || 1, to.z);
    const way = b.clone().sub(a), length = way.length() || 1;
    for (const [c, w, o] of [[color, width * 1.5, 0.5], [color, width * 0.75, 0.85], [0xffffff, width * 0.28, 0.95]]) {
      const geo = new THREE.CylinderGeometry(1, 0.25, 1, 14, 1, true).translate(0, 0.5, 0);
      const m = mesh(geo, own(softRim(lit(c, o))));
      if (c === 0xffffff || o > 0.7) m.material.onBeforeCompile = () => {};      // the inner layers stay solid light
      m.position.copy(a);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize());
      temp(m, life, k => { const s = w * 0.5 * (1 - k * k); m.scale.set(s, length, s); m.material.opacity = o * (1 - k); });
    }
    for (let i = 0; i < 12; i++) {           // light curling off it
      const at = a.clone().addScaledVector(way, (i + Math.random()) / 12);
      puff(at.x, at.y, at.z, color, width * rand(1.2, 2), life * rand(1.2, 2), { rise: rand(0.2, 0.8), opacity: 0.6 });
    }
    glint(a.x, a.y, a.z, color, width * 4, life);
  }
  // flies from one spot to another, leaving a trail; `build` fills a group that points along +z
  function fly(from, to, time, build, { trail, trailSize = 0.5, spin = 0, arc = 0, side = 0, every = 0.018 } = {}) {
    const g = new THREE.Group();
    scene.add(g);
    const inner = new THREE.Group();
    g.add(inner);
    const move = build(inner);
    let next = 0;
    const band = trail && ribbon(trail[0], trailSize * 0.26, 14), core = trail && ribbon(trail[1] ?? 0xffffff, trailSize * 0.09, 9);
    add(time, k => {
      // where it is going may be on the move
      const dx = to.x - from.x, dz = to.z - from.z, length = Math.hypot(dx, dz) || 1;
      g.rotation.y = Math.atan2(dx, dz);
      const bend = Math.sin(k * Math.PI);
      g.position.set(from.x + dx * k - dz / length * side * bend, (from.y || 1.1) * (1 - k) + (to.y || 1.1) * k + arc * bend, from.z + dz * k + dx / length * side * bend);
      if (spin) inner.rotation.z = k * time * spin;
      if (typeof move === 'function') move(k * time);       // some builders hand back a shape instead
      if (band) { band.push(g.position); core.push(g.position); }
      if (trail && k * time >= next) {
        next += every * 2.5;
        const at = g.position.clone().add(new THREE.Vector3(rand(-0.12, 0.12), rand(-0.12, 0.12), rand(-0.12, 0.12)));
        const tone = trail[Math.random() * trail.length | 0];
        puff(at.x, at.y, at.z, tone, trailSize * 0.9, rand(0.22, 0.4), { rise: 0.3, grow: 0.7, opacity: 0.75 });
        const mote = halo(trail[1] ?? 0xffffff, trailSize * 0.22), drift = { x: rand(-0.6, 0.6), y: rand(-0.2, 0.8), z: rand(-0.6, 0.6) };
        temp(mote, 0.42, q => { mote.position.set(at.x + drift.x * q, at.y + drift.y * q, at.z + drift.z * q); mote.scale.setScalar(trailSize * 0.24 * (1 - q)); });        glow(at.x, at.z, trail[0], trailSize * 1.5, 0.18, 0.22);
      }
    }, () => {
      scene.remove(g);
      g.traverse(o => { if (o.material?.userData.own) o.material.dispose(); });
      if (band) add(0.2, k => { band.draw(1 - k); core.draw(1 - k); }, () => { band.end(); core.end(); });
    });
  }
  const part = (g, geo, color, sx, sy, sz, x = 0, y = 0, z = 0) => {
    const m = mesh(GEO[geo], typeof color === 'number' ? solid(color) : color, g);
    m.scale.set(sx, sy, sz);
    m.position.set(x, y, z);
    return m;
  };

  // tongues of flame that leap up and gutter out
  function tongues(x, z, radius, count, size = 1) {
    count = Math.ceil(count * amount);
    for (let i = 0; i < count; i++) {
      const a = rand(0, TAU), r = Math.sqrt(Math.random()) * radius;
      puff(x + Math.cos(a) * r, 0.5 * size, z + Math.sin(a) * r, i % 3 ? 0xff6a10 : 0xffe27a, rand(0.9, 1.5) * size, rand(0.35, 0.7),
        { tex: i % 2 ? pic.flame_05 : pic.flame_06, rise: rand(0.6, 1.5), grow: 0.5, opacity: 0.95, spin: 0.25, delay: rand(0, 0.25) });
    }
  }
  // crackling forks of energy
  function forks(x, y, z, color, size, count = 3) {
    for (let i = 0; i < count; i++) puff(x + rand(-0.3, 0.3), y + rand(-0.3, 0.3), z + rand(-0.3, 0.3), color, size * rand(0.7, 1.2), rand(0.14, 0.26),
      { tex: i % 2 ? pic.spark_01 : pic.spark_02, rise: 0, grow: 0.3, opacity: 1, spin: 0.5, delay: i * 0.05 });
  }

  // ---- the projectiles ----
  // Layers of turning flame or mist round a bright heart. Returns what keeps them churning.
  function churn(g, layers) {
    const made = layers.map(([color, size, back, spin, opacity = 1, tex]) => {
      const s = new THREE.Sprite(own(new THREE.SpriteMaterial({ map: tex || pick(color), color, opacity, transparent: true, depthWrite: false,
        blending: blend(color), rotation: rand(0, TAU) })));
      s.raycast = () => {};
      s.position.z = -back;
      s.scale.setScalar(size);
      g.add(s);
      return { s, size, spin, start: s.material.rotation };
    });
    return t => made.forEach((m, i) => { m.s.material.rotation = m.start + t * m.spin; m.s.scale.setScalar(m.size * (1 + 0.12 * Math.sin(t * 31 + i * 2))); });
  }
  const fireball = size => g => churn(g, [
    [0xff6a14, size * 6.5, 0, 0, 0.5, soft],
    [0xd81c04, size * 6, size * 2, -9], [0xe8420a, size * 5.4, size * 1.2, 8], [0xff6a10, size * 4.8, size * 0.5, 12], [0xffa72a, size * 3.6, 0, -15],
    [0xffe27a, size * 2.4, -size * 0.4, 10], [0xfff6d0, size * 1.5, -size * 0.5, 0, 1, soft],
  ]);
  const iceShard = (length, width) => g => {
    const move = churn(g, [[0x4ab8ff, length * 2.2, 0, 0, 0.45, soft], [0x9fe4ff, length * 1.3, length * 0.5, 7, 0.55], [0xf2fdff, length * 0.8, -length * 0.5, 0, 0.8, star]]);
    const ice = shared('ice', () => softRim(clear(0x9fe4ff, 0.95)));
    part(g, 'gem', ice, width, width, length);
    part(g, 'gem', 0xffffff, width * 0.4, width * 0.4, length * 0.85);
    for (let i = 0; i < 4; i++) {
      const a = i / 4 * TAU + 0.6;
      const side = part(g, 'gem', ice, width * 0.42, width * 0.42, length * 0.5, Math.cos(a) * width * 1.15, Math.sin(a) * width * 1.15, -length * 0.38);
      side.rotation.set(Math.sin(a) * 0.25, -Math.cos(a) * 0.25, 0);
    }
    return move;
  };  const arrow = (head, size = 1) => g => {
    const real = weapon('arrow_bow', 1.5 * size, g);
    if (real) { real.rotation.x = Math.PI / 2; halo(head, 0.7 * size, g).position.z = 0.7 * size; return; }
    part(g, 'box', 0x9a6a3a, 0.07 * size, 0.07 * size, 1.3 * size);
    part(g, 'cone', head, 0.14 * size, 0.14 * size, 0.36 * size, 0, 0, 0.8 * size);
    for (const turn of [0, Math.PI / 2]) part(g, 'box', 0xf4f0e0, 0.3 * size, 0.02, 0.28 * size, 0, 0, -0.55 * size).rotation.z = turn;
  };

  // ---- what happens where a single-target spell arrives ----
  function impact(theme, to, big = 1) {
    const [main, light, dark] = THEMES[theme], { x, z } = to;
    flash(x, 0.9, z, main, 2.6 * big);
    glint(x, 1, z, light, 2.4 * big, 0.2);
    if (theme === 'arcane' || theme === 'rune') forks(x, 1, z, light, 2 * big);
    if (theme === 'fire') tongues(x, z, 0.5 * big, Math.round(5 * big));
    if (theme === 'steel' || theme === 'blood') puff(x, 1, z, light, 2 * big, 0.22, { tex: pic.scratch_01, rise: 0, grow: 0.3, opacity: 1, spin: 0.2 });
    const smoky = theme === 'shadow' || theme === 'fel' || theme === 'fire';
    for (let i = 0; i < Math.round(7 * big); i++) {      // the burst itself: torn flame, frost or dust
      const a = rand(0, TAU), reach = rand(0.3, 1.1) * big;
      puff(x, 0.9, z, [main, main, light, dark][i % 4], rand(0.8, 1.5) * big, rand(0.3, 0.55),
        { dx: Math.cos(a) * reach, dz: Math.sin(a) * reach, rise: rand(-0.1, 0.9) });
    }
    if (smoky) for (let i = 0; i < 4; i++) puff(x + rand(-0.4, 0.4), 1, z + rand(-0.4, 0.4), 0x2a2230, 1.1 * big, rand(0.7, 1.1), { rise: 1.6, opacity: 0.45, delay: 0.08 });
    const wave = mesh(GEO.plane, own(lit(light, 0.9, { map: shock })));
    wave.position.set(x, 0.15, z);
    temp(wave, 0.28, k => { wave.scale.setScalar((0.4 + 1.8 * Math.sqrt(k)) * big); wave.material.opacity = 1 - k; });    ring(x, z, main, 0.3, 1.7 * big, 0.3);
    ring(x, z, light, 0.2, 1.1 * big, 0.22, 0.05);
    sparks(x, 0.95, z, light, Math.round(9 * big), 1.6 * big);
    jolt(0.09 * big * big);
    for (let i = 0; i < Math.round(5 * big); i++) {      // wisps curling up out of the hit
      const s = halo(i % 2 ? main : light, 0.5), from = rand(0, TAU), reach = rand(0.4, 1) * big;
      temp(s, rand(0.5, 0.9), k => { s.position.set(x + Math.cos(from + k * 5) * reach * k, 0.8 + k * 1.8, z + Math.sin(from + k * 5) * reach * k); s.scale.setScalar(0.55 * (1 - k)); });
    }
    if (theme === 'nature' || theme === 'jade' || theme === 'poison') petals(x, 0.8, z, theme === 'nature' ? 0x9ac84a : main, Math.round(8 * big), 1.5 * big);
    if (theme === 'fire') {
      burst(x, 0.9, z, main, { count: 12 * big, speed: 5, glow: true, gravity: 5, up: 4, size: 0.16 });
      burst(x, 0.9, z, light, { count: 8 * big, speed: 7, size: 0.1 });
      stain(x, z, 0x2a0f05, 1.2 * big, scorch);
    } else if (theme === 'frost') {
      burst(x, 0.9, z, light, { count: 12 * big, speed: 6, size: 0.18, geo: 'shard' });
      burst(x, 0.9, z, main, { count: 8, speed: 3, glow: true, gravity: 3 });
      stain(x, z, 0xdff6ff, 1.1 * big, splat, 2, 0.6);
    } else if (theme === 'blood') {
      burst(x, 1, z, main, { count: 18 * big, speed: 6, size: 0.14, geo: 'dot', up: 5 });
      burst(x, 1, z, dark, { count: 10 * big, speed: 4, size: 0.2, geo: 'dot' });
      stain(x + rand(-0.6, 0.6), z + rand(-0.6, 0.6), 0x8a0812, 1 * big, splat, 4);
    } else if (theme === 'poison') {
      burst(x, 0.9, z, main, { count: 14 * big, speed: 4, size: 0.16, geo: 'ball' });
      stain(x, z, 0x4a9a10, 1 * big, splat, 3);
    } else if (theme === 'shadow' || theme === 'fel') {
      burst(x, 0.9, z, dark, { count: 14 * big, speed: 4, size: 0.24, geo: 'ball', gravity: -2, up: 2 });
      burst(x, 0.9, z, light, { count: 10 * big, speed: 6, glow: true, gravity: 2 });
      stain(x, z, dark, 1.1 * big, splat, 2.5);
    } else {
      burst(x, 0.9, z, light, { count: 12 * big, speed: 7, size: 0.1 });
      burst(x, 0.9, z, main, { count: 8 * big, speed: 3, glow: true, gravity: 3 });
    }
  }

  // where a spell leaves the caster: [how far in front, how high] for what they hold
  const MUZZLE = { staff: [1.35, 1.9], orb: [1.05, 1.5], bow: [0.95, 1.4], book: [0.85, 1.6] };
  const muzzle = p => {
    const [far, y] = MUZZLE[p.style] || [0.6, 1.1];
    return { x: p.x + Math.sin(p.face) * far, z: p.z + Math.cos(p.face) * far, y };
  };
  // ---- single-target spells ----
  // A spot that stays on whatever was aimed at, for as long as the spell is on its way.
  function homing(spot, aim, time) {
    const at = { x: spot.x, z: spot.z, y: spot.y };
    add(time, () => { if (!(aim.deadT > 0)) { at.x = aim.x; at.z = aim.z; } });
    return at;
  }
  // a great spell leaving: the air bursts off whoever let it go
  function unleash(theme, from, facing, by) {
    const [main, light] = THEMES[theme], at = by || from;
    flash(from.x, from.y || 1.4, from.z, light, 4, 0.25);
    ring(at.x, at.z, light, 0.3, 2.4, 0.35);
    ring(at.x, at.z, main, 0.3, 1.7, 0.45, 0.07);
    const m = mesh(GEO.torus, own(lit(light, 0.55)));
    m.position.set(from.x, from.y || 1.4, from.z);
    m.rotation.y = facing;
    temp(m, 0.3, k => { m.scale.setScalar(0.25 + 1 * Math.sqrt(k)); m.material.opacity = 0.55 * (1 - k); });
    for (let i = 0; i < 8; i++) {           // dust kicked back from the feet
      const a = facing + Math.PI + rand(-1.1, 1.1);
      puff(at.x, 0.3, at.z, 0xbfae8a, rand(0.7, 1.2), rand(0.4, 0.7), { dx: Math.sin(a) * rand(0.6, 1.8), dz: Math.cos(a) * rand(0.6, 1.8), rise: 0.3, opacity: 0.5 });
    }
    jolt(0.2);
  }
  // and arriving: a ring on the ground and a shaft of light that hang on after it
  function aftermath(theme, to, id) {
    const [main, light] = THEMES[theme];
    circle(to.x, to.z, main, 2, 1.2, id);
    column(to.x, to.z, light, 0.5, 5, 0.5, 0.4);
    ring(to.x, to.z, light, 0.4, 3, 0.45, 0.08);
    jolt(0.25);
  }
  // `hop`: sent on from one enemy to another (or back to you) by a sub-talent. It must be seen to travel.
  function bolt({ from, to, time, id, by, aim, hop, single }) {
    if (hop) by = null;      // it starts where it says, not at the caster's hand
    if (by?.style) from = muzzle(by);
    if (aim) to = homing(to, aim, Math.max(0.05, time || 0.18) + 0.7);
    let [theme, kind] = SPELL_FX[id] || ['fire', 'fireball'];
    if (time && id === 'poisonblade') kind = 'knife';     // thrown, not stabbed
    // blows, beams and bursts do not travel by themselves: a ball of their own colour makes the leap
    if (hop && ['slash', 'bigslash', 'twin', 'execute', 'punch', 'blast', 'beam', 'spear'].includes(kind)) kind = 'hopbolt';
    const [main, light, dark] = THEMES[theme];
    const facing = Math.atan2(to.x - from.x, to.z - from.z), t = time === 0 ? 0.05 : Math.max(0.05, time || 0.18);     // 0 is a melee blow: no wait
    const great = !!BIG_SPELLS[id];
    const land = (big = 1) => later(t, () => { impact(theme, to, great ? big * 1.35 : big); if (great) aftermath(theme, to, id); });
    if (great && !['slash', 'bigslash', 'twin', 'execute', 'punch'].includes(kind)) unleash(theme, from, facing, by);
    const hand = () => { flash(from.x, from.y || 1.1, from.z, main, 2.4, 0.22); puff(from.x, from.y || 1.1, from.z, light, 1.5, 0.18, { tex: pic.muzzle_02, rise: 0, grow: 0.5, opacity: 0.9, spin: 0.3 }); sparks(from.x, from.y || 1.1, from.z, light, 6, 0.9); };
    const shoot = (build, options, big) => { hand(); fly(from, to, t, build, hop ? { ...options, arc: (options.arc || 0) + 1.6 } : options); land(big); };
    const melee = (run) => { later(t * 0.6, run); };

    if (kind === 'hopbolt') shoot(g => churn(g, [[main, 1.7, 0, 0, 0.7, soft], [main, 1, 0.15, 12], [light, 1.1, -0.05, 7, 1, star]]), { trail: [main, light], trailSize: 0.9 }, 0.8);
    else if (kind === 'fireball') shoot(fireball(id ? 0.34 : 0.22), { trail: [main, light, dark], trailSize: 1.1, spin: 9 }, id ? 1.2 : 0.7);
    else if (kind === 'pyroball') shoot(fireball(1.05), { trail: [main, light, dark], trailSize: 3, spin: 7 }, 2);
    else if (kind === 'meteorbolt') { shoot(fireball(0.6), { trail: [main, dark, 0x7a32c8], trailSize: 2, spin: 8, arc: 2.5 }, 2.1); later(t, () => column(to.x, to.z, main, 1.4, 6)); }
    else if (kind === 'shard') shoot(iceShard(0.75, 0.2), { trail: [main, light], trailSize: 0.8, spin: 14 }, 1.15);
    else if (kind === 'icelance') shoot(iceShard(1.5, 0.15), { trail: [light, main], trailSize: 0.6 }, 1.1);
    else if (kind === 'shadowbolt') shoot(g => churn(g, [
      [main, 2.6, 0, 0, 0.6, soft], [dark, 1.7, 0.4, -8], [main, 1.5, 0.15, 11], [dark, 1.05, 0, -13], [light, 0.75, -0.1, 9], [0xffffff, 0.42, -0.2, 0, 0.9, star],
    ]), { trail: [main, dark, dark], trailSize: 1.2 }, 1.2);    else if (kind === 'chaos') shoot(g => {
      const move = churn(g, [[main, 4.2, 0, 0, 0.6, soft], [0x103010, 2.6, 0.3, -7], [main, 2.4, 0.1, 10], [light, 1.5, -0.1, -14],
        [light, 2.6, 0, 6, 0.8, runes], [0xffffff, 1.1, -0.3, 2, 0.9, star]]);
      for (let i = 0; i < 4; i++) part(g, 'gem', shared('chaos', () => softRim(lit(main, 0.95))), 0.12, 0.12, 0.34, Math.cos(i * 1.57) * 0.95, Math.sin(i * 1.57) * 0.95);
      return move;
    }, { trail: [main, dark, 0x7a32c8], trailSize: 1.8, spin: 11 }, 2);
    else if (kind === 'holybolt') shoot(g => churn(g, [
      [main, 2.8, 0, 0, 0.55, soft], [main, 1.5, 0.3, 8], [light, 2.2, 0, 3, 1, star], [light, 1.4, -0.05, -5, 0.9, star], [0xffffff, 0.6, -0.1, 0, 1, soft],
    ]), { trail: [main, light], trailSize: 0.8 }, 1);    else if (kind === 'spear') { hand(); later(t * 0.7, () => { beam(from, to, main, great ? 1.2 : 0.55); impact(theme, to, great ? 2.1 : 1.5); if (great) aftermath(theme, to, id); }); }
    else if (kind === 'beam') {            // the arcane finisher: a great beam
      flash(from.x, from.y || 1.1, from.z, main, 4, 0.3);
      later(t * 0.5, () => { beam(from, to, main, 2.4, 0.7); beam(from, to, light, 1, 0.7); impact(theme, to, 2.6); column(to.x, to.z, main, 1.6, 9, 0.7); aftermath(theme, to, id); });
    } else if (kind === 'blast') {         // strikes at once, no projectile
      hand();
      later(0, () => {
        impact(theme, to, 1.5);
        flash(to.x, 0.9, to.z, dark, 4.5, 0.4);
        stain(to.x, to.z, main, 1.8, soft, 0.8, 0.7);
        for (let i = 0; i < 3; i++) {
          const m = mesh(GEO.plane, own(lit(i ? main : dark, 0.75, { map: runes })));
          m.position.set(to.x, 0.9, to.z);
          m.rotation.set((i - 1) * 0.75, i, (i - 1) * 0.5);
          temp(m, 0.38, k => { m.scale.setScalar(2.2 * (1 - k) + 0.25); m.rotation.y = i + k * 7; m.material.opacity = 0.75 * (1 - k * k); }, i * 0.05);
        }        burst(to.x, 0.9, to.z, main, { count: 10, speed: 3, glow: true, gravity: -1, up: 2 });
      });
    } else if (kind === 'missiles' || kind === 'barrage') {
      const many = single ? 1 : kind === 'missiles' ? 6 : 3, gap = kind === 'missiles' ? 0.07 : 0.035;
      hand();
      for (let i = 0; i < many; i++) later(i * gap, () => {
        fly(from, to, t, g => churn(g, [[main, 1.3, 0, 0, 0.7, soft], [main, 0.8, 0.15, 12], [light, 0.75, -0.05, 6, 1, star]]),
          { trail: [main, dark], trailSize: 0.6, side: (single ? (Math.random() < 0.5 ? -1 : 1) : i % 2 ? -1 : 1) * rand(0.5, 1.8), arc: rand(-0.2, 0.9) });
        later(t, () => impact(theme, to, 0.65));
      });
    } else if (kind === 'arrow') shoot(arrow(main), { trail: [theme === 'poison' ? main : 0xbfae8a], trailSize: theme === 'poison' ? 0.7 : 0.3, every: 0.012 }, 0.8);
    else if (id === 'shot' || kind === 'bigarrow') {     // a full draw: a far bigger arrow that tears the air
      const colour = id === 'shot' ? 0xffd34a : main, size = id === 'shot' ? 2.1 : 2.4;
      shoot(g => {
        halo(colour, 3.4, g); halo(0xffffff, 1.2, g).position.z = size * 0.55;
        arrow(light, size)(g);
        return churn(g, [[colour, 2.4, 0.7, 9, 0.55], [light, 1.6, 1.5, -11, 0.4]]);
      }, { trail: [colour, light, main], trailSize: 1.5, every: 0.008 }, 1.8);
      for (let i = 1; i <= 4; i++) later(t * i / 5, () => {      // rings of air left behind it
        const k = i / 5, m = mesh(GEO.torus, own(lit(i % 2 ? light : colour, 0.6)));
        m.position.set(from.x + (to.x - from.x) * k, (from.y || 1.2) + (1 - (from.y || 1.2)) * k, from.z + (to.z - from.z) * k);
        m.rotation.y = facing;
        temp(m, 0.34, q => { m.scale.setScalar(0.2 + 0.8 * Math.sqrt(q)); m.material.opacity = 0.6 * (1 - q); });
      });
    }
    else if (kind === 'knife') {
      const size = hop && aim && !aim.def && !aim.past ? 1.4 : 1;     // on its way home to you it is bigger still
      // no flash at the hand and no blob over you: it starts a step out, and the glow is a rim round the steel
      const way = Math.atan2(to.x - from.x, to.z - from.z), out = { x: from.x + Math.sin(way) * 0.9, y: 1.3, z: from.z + Math.cos(way) * 0.9 };
      fly(hop ? from : out, to, t, g => {
      // big enough to follow: bright steel turning end over end
      halo(0xffb52e, 1.15 * size, g);
      const blade = weapon('dagger', 2.3 * size, g);
      return t => { blade.rotation.x = t * 19; };
    }, { trail: [0xffc94a, 0xffffff, 0xff8a2a], trailSize: 0.7 * size, every: 0.012, arc: aim?.past ? 0.1 : hop ? 1.6 : 0.25 });
      land(0.9);
    }
    else if (kind === 'axe') shoot(g => {
      const axe = weapon('axe_2handed', 1.7, g);
      return t => { axe.rotation.x = t * 20; };
    }, { trail: [main], trailSize: 0.55, arc: 0.6 }, 1.1);
    else if (kind === 'hammer') shoot(g => {
      halo(main, 2.2, g);
      part(g, 'box', 0x8a5a38, 0.12, 0.9, 0.12);
      part(g, 'box', 0xffd34a, 0.36, 0.34, 0.66, 0, 0.45, 0);
    }, { spin: 20, trail: [main, light], trailSize: 0.8, arc: 1 }, 1.3);
    else if (kind === 'curse') {           // dark wisps close on the victim
      hand();
      for (let i = 0; i < 7; i++) {
        const s = halo(i % 2 ? main : light, 1);
        temp(s, 0.6, k => {
          const a = i / 7 * TAU + k * 7, r = 1.8 * (1 - k);
          s.position.set(to.x + Math.cos(a) * r, 0.3 + k * 1.6, to.z + Math.sin(a) * r);
          s.scale.setScalar(1.1 * (1 - k * 0.5));
        });
      }
      stain(to.x, to.z, dark, 1.3, splat, 3);
      later(t, () => impact(theme, to, 0.8));
    } else if (kind === 'drain') {         // life streams back to the caster
      fly(from, to, t, g => churn(g, [[main, 1.8, 0, 0, 0.6, soft], [dark, 1.2, 0.2, -9], [light, 0.7, -0.1, 11]]), { trail: [main, dark], trailSize: 0.9 });
      later(t, () => {
        impact(theme, to, 1);
        for (let i = 0; i < 6; i++) later(i * 0.06, () => fly(to, from, 0.4, g => halo(i % 2 ? 0xd83a6a : light, 0.9, g), { side: rand(-1.6, 1.6), trail: [main], trailSize: 0.45 }));
      });
    } else if (kind === 'pillarhit') {
      hand();
      later(t * 0.5, () => { column(to.x, to.z, main, 0.9, 6); column(to.x, to.z, light, 0.4, 6); impact(theme, to, 1.2); });
    } else if (kind === 'slash') melee(() => { slash(to.x, to.z, facing, main, 1.7, rand(-0.35, 0.35)); impact(theme, to, 0.9); });
    else if (kind === 'bigslash') melee(() => {
      slash(to.x, to.z, facing, main, great ? 3.2 : 2.4, 0.5); slash(to.x, to.z, facing, light, great ? 2.2 : 1.6, 0.5, 0.05);
      impact(theme, to, great ? 1.8 : 1.4);
      if (great) aftermath(theme, to);
    });
    else if (kind === 'twin') melee(() => {
      slash(to.x, to.z, facing, main, 1.5, 0.75);
      slash(to.x, to.z, facing, theme === 'steel' ? light : main, 1.5, -0.75, 0.09);
      impact(theme, to, 0.9);
      if (theme === 'steel') burst(to.x, 1, to.z, THEMES.blood[0], { count: 7, speed: 4, geo: 'dot', size: 0.1 });
    });
    else if (kind === 'execute') melee(() => {
      slash(to.x, to.z, facing, main, 3, 1.35);
      later(0.1, () => { slash(to.x, to.z, facing, light, 3.4, -1.35); impact(theme, to, 2.4); column(to.x, to.z, main, 1.2, 7); spikes(to.x, to.z, main, dark, 2.3, 14, 1.5, 0.8); jolt(0.6); if (great) aftermath(theme, to, id); });
    });
    else if (kind === 'punch') melee(() => {
      impact(theme, to, 1);
      for (let i = 0; i < 4; i++) {        // seeing stars
        const s = mesh(GEO.shard, solid(0xffe04a));
        temp(s, 1.2, k => { const a = i * 1.57 + k * 9; s.position.set(to.x + Math.cos(a) * 0.7, 2, to.z + Math.sin(a) * 0.7); s.scale.setScalar(0.18 * (1 - k * k)); });
      }
    });
    else shoot(g => churn(g, [[main, 2, 0, 0, 0.6, soft], [main, 1.2, 0.2, 9], [light, 0.7, -0.05, -11]]), { trail: [main, light] });
  }

  // ---- area spells, at the moment they hit ----
  function land({ id, x, z, radius, faint }) {
    const [theme, kind] = SPELL_FX[id] || ['arcane', 'wave'];
    const [main, light, dark] = THEMES[theme];
    if (faint) {      // one step of a trail: low and quiet, so a line of them reads as a path
      ring(x, z, main, 0.2, radius, 0.35);
      for (let i = 0; i < 4; i++) puff(x + rand(-1, 1) * radius * 0.6, 0.25, z + rand(-1, 1) * radius * 0.6, i % 2 ? main : light, rand(0.6, 1), 0.55, { rise: 0.7, opacity: 0.7 });
      return;
    }
    const wave = () => {
      ring(x, z, light, 0.3, radius, 0.4);
      ring(x, z, main, 0.2, radius * 1.05, 0.55, 0.06);
      const dome = mesh(GEO.dome, own(softRim(clear(main, 0.45))));
      dome.position.set(x, 0, z);
      temp(dome, 0.45, k => { const r = radius * (0.2 + 0.8 * Math.sqrt(k)); dome.scale.set(r, r * 0.45, r); dome.material.opacity = 0.45 * (1 - k); });
      if (theme === 'jade' || theme === 'nature') petals(x, 0.5, z, theme === 'jade' ? 0x8ee8b0 : 0x9ac84a, 20, radius);
    };
    const sprays = (color, options) => {
      for (let i = 0; i < 10; i++) {
        const a = i / 10 * TAU;
        burst(x + Math.cos(a) * radius * 0.7, 0.4, z + Math.sin(a) * radius * 0.7, color, { count: 4, speed: 3, ...options });
      }
    };
    flash(x, 0.8, z, main, radius * 1.3, 0.25);
    jolt(0.22);
    if (BIG_SPELLS[id]) {
      jolt(0.35);
      circle(x, z, light, radius * 1.2, 1.4, id);
      for (let i = 1; i <= 3; i++) ring(x, z, i % 2 ? light : main, 0.4, radius * (1 + i * 0.13), 0.55, i * 0.09);
      sparks(x, 0.4, z, light, 26, radius * 0.8);
    }
    if (!['smoke', 'knives', 'quake', 'trap'].includes(kind)) {
      circle(x, z, main, radius * 1.02, 0.9, id);
      const heavy = theme === 'shadow' || theme === 'fel';
      for (let i = 0; i < 18; i++) {
        const a = i / 18 * TAU + rand(-0.15, 0.15), r = radius * rand(0.45, 0.95);
        puff(x + Math.cos(a) * r, 0.4, z + Math.sin(a) * r, heavy && i % 2 ? dark : i % 3 ? main : light, rand(0.9, 1.6), rand(0.5, 0.9),
          { rise: rand(0.5, 1.6), opacity: 0.6, delay: rand(0, 0.12) });
      }
    }
    if (kind === 'whirl') {
      for (let i = 0; i < 4; i++) slash(x, z, i * 1.6, i % 2 ? light : main, radius * 0.85, rand(-0.15, 0.15), i * 0.07);
      ring(x, z, main, 0.5, radius, 0.4);
      if (theme === 'blood') { burst(x, 1, z, main, { count: 30, speed: radius * 2, geo: 'dot', size: 0.16 }); for (let i = 0; i < 5; i++) stain(x + rand(-radius, radius) * 0.7, z + rand(-radius, radius) * 0.7, 0x8a0812, 0.9, splat, 3.5); }
      else burst(x, 1, z, light, { count: 24, speed: radius * 2, size: 0.12 });
    } else if (kind === 'quake') {
      jolt(0.5);
      ring(x, z, main, 0.3, radius, 0.5);
      spikes(x, z, 0x8a6a48, main, radius, 22, 1.1);
      burst(x, 0.3, z, 0x9a7a52, { count: 26, speed: radius * 1.5, size: 0.24, up: 7, gravity: 22 });
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; stain(x + Math.cos(a) * radius * 0.5, z + Math.sin(a) * radius * 0.5, 0x3a2410, radius * 0.28, splat, 2.5, 0.55); }
    } else if (kind === 'spikes') {
      wave();
      spikes(x, z, main, light, radius, 34, 1.7, 1.3);
      stain(x, z, 0xdff6ff, radius, soft, 2.5, 0.6);
    } else if (kind === 'shout' || kind === 'dread') {
      for (let i = 0; i < 3; i++) ring(x, z, i ? main : light, 0.5, radius, 0.5, i * 0.13);
      if (kind === 'dread') for (let i = 0; i < 12; i++) {
        const a = i / 12 * TAU, s = halo(i % 2 ? main : light, 1.3);
        temp(s, 0.7, k => { s.position.set(x + Math.cos(a) * radius * k, 0.5 + k * 1.8, z + Math.sin(a) * radius * k); s.scale.setScalar(1.6 * (1 - k)); });
      }
      else column(x, z, main, 1.1, 4);
    } else if (kind === 'smoke') {
      for (let i = 0; i < 26; i++) {
        const a = rand(0, TAU), r = Math.sqrt(Math.random()) * radius;
        puff(x + Math.cos(a) * r * 0.4, 0.4, z + Math.sin(a) * r * 0.4, i % 2 ? 0x6a5884 : 0x2c2438, 1.7, rand(0.9, 1.5),
          { dx: Math.cos(a) * r * 0.6, dz: Math.sin(a) * r * 0.6, rise: 1.3, grow: 1.4, opacity: 0.8 });
      }
    } else if (kind === 'knives') {
      for (let i = 0; i < 16; i++) {
        const a = i / 16 * TAU;
        fly({ x, z }, { x: x + Math.cos(a) * radius, z: z + Math.sin(a) * radius }, 0.25, g => { const d = weapon('dagger', 0.85, g); d.rotation.x = Math.PI / 2; }, { trail: [0xaab4c4], trailSize: 0.35, every: 0.02 });
      }
      ring(x, z, light, 0.4, radius, 0.35);
    } else if (kind === 'runes') {
      for (let i = 0; i < 3; i++) ring(x, z, i ? main : light, radius, radius * 0.4, 0.7, i * 0.1);
      for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; column(x + Math.cos(a) * radius * 0.85, z + Math.sin(a) * radius * 0.85, main, 0.18, 3, 0.8); }
    } else if (kind === 'trap') {
      jolt(0.35);
      wave();
      if (theme === 'fire') { burst(x, 0.5, z, main, { count: 30, speed: radius * 2, glow: true, up: 6, size: 0.2 }); burst(x, 0.5, z, light, { count: 20, speed: radius * 2, size: 0.14 }); stain(x, z, 0x2a0f05, radius * 0.8, splat, 3); }
      else if (theme === 'frost') spikes(x, z, main, light, radius, 26, 1.5, 1.2);
      else if (theme === 'poison') { spikes(x, z, 0x8a8a92, main, radius, 24, 1.1); sprays(main, { geo: 'ball' }); }
      else { for (let i = 0; i < 3; i++) ring(x, z, 0xc9a26a, radius, 0.4, 0.45, i * 0.08); spikes(x, z, 0x9a7a4a, 0xc9a26a, radius * 0.8, 12, 0.7); }
    } else if (kind === 'fall') {
      // the falling shapes are drawn in view.js; this is the hit underneath them
      ring(x, z, main, radius * 0.3, radius, 0.4);
      if (theme === 'fire') { jolt(id === 'meteor' ? 0.65 : 0.3); sprays(main, { glow: true, up: 5 }); stain(x, z, 0x2a0f05, radius * 1.2, scorch, 3.5); tongues(x, z, radius * 0.8, 14, 1.3); }
      else if (theme === 'frost') { sprays(light, { geo: 'shard' }); stain(x, z, 0xdff6ff, radius, soft, 2.5, 0.55); }
      else if (theme === 'holy') { column(x, z, main, radius * 0.7, 8); sprays(light, { glow: true, gravity: -3, up: 2 }); }
      else if (theme === 'shadow') { sprays(dark, { geo: 'ball', gravity: -3 }); stain(x, z, dark, radius, splat, 2.5); }
      else if (theme === 'nature') { sprays(0x9a7a52, {}); }
      else { wave(); sprays(light, { glow: true }); }
      if (id === 'skyfall') jolt(0.55);
    } else {                               // a wave out from the middle
      wave();
      if (theme === 'fire') { sprays(main, { glow: true, up: 4 }); sprays(light, {}); tongues(x, z, radius * 0.9, 26, 1.4); stain(x, z, 0x2a0f05, radius, scorch, 2.5, 0.6); }
      else if (theme === 'frost') { spikes(x, z, main, light, radius, 24, 1.1, 0.8); sprays(light, { geo: 'shard' }); }
      else if (theme === 'holy') { column(x, z, main, radius * 0.45, 7); sprays(light, { glow: true, gravity: -4, up: 2 }); }
      else if (theme === 'jade') { sprays(main, { glow: true, gravity: -2 }); burst(x, 0.5, z, 0xff9ad0, { count: 24, speed: radius * 1.4, size: 0.18, up: 3, gravity: 5 }); }
      else if (theme === 'poison') { sprays(main, { geo: 'ball' }); for (let i = 0; i < 6; i++) stain(x + rand(-radius, radius) * 0.7, z + rand(-radius, radius) * 0.7, 0x4a9a10, 1.1, splat, 3); }
      else { sprays(main, { glow: true, gravity: -2 }); burst(x, 1, z, light, { count: 24, speed: radius * 1.8, size: 0.14 }); }
    }
  }

  // ---- one tick of a spell that keeps hitting: much lighter than a single big blow ----
  // Blade Fan's knives wheel round whoever threw them and go where they go, for as long as the spell ticks.
  const fans = new Map();
  function fan(who, radius) {
    let ring = fans.get(who);
    if (!ring) {
      const group = new THREE.Group(), rings = [[8, 0.75, 9], [5, 0.4, -12]].map(([count, reach, speed]) => {
        const spin = new THREE.Group();
        for (let i = 0; i < count; i++) {
          const a = i / count * TAU, holder = new THREE.Group(), blade = weapon('dagger', 0.85, holder);
          if (blade) blade.rotation.x = Math.PI / 2;
          holder.position.set(Math.cos(a) * radius * reach, 0, Math.sin(a) * radius * reach);
          holder.rotation.y = -a;
          spin.add(holder);
        }
        group.add(spin);
        return { spin, speed, band: ribbon(0xaab4c4, 0.07, 10), far: radius * reach };
      });
      scene.add(group);
      fans.set(who, ring = { group, rings, age: 0 });
    }
    ring.left = 0.4;
  }
  function turnFans(dt) {
    for (const [who, ring] of fans) {
      ring.age += dt;
      if ((ring.left -= dt) <= 0 || who.deadT > 0) {
        scene.remove(ring.group);
        ring.group.traverse(o => { if (o.material?.userData.own) o.material.dispose(); });
        for (const r of ring.rings) r.band.end();
        fans.delete(who);
        continue;
      }
      ring.group.position.set(who.x, 1.1 + (who.y || 0), who.z);
      const out = Math.min(1, 0.35 + ring.age * 5);      // they burst out from the hand
      ring.group.scale.set(out, 1, out);
      for (const r of ring.rings) {
        r.spin.rotation.y -= r.speed * dt;
        const a = -r.spin.rotation.y;
        r.band.push(new THREE.Vector3(who.x + Math.cos(a) * r.far * out, ring.group.position.y, who.z + Math.sin(a) * r.far * out));
      }
    }
  }

  function tick({ id, x, z, radius, first, who }) {
    const [theme] = SPELL_FX[id] || ['arcane'];
    const [main, light, dark] = THEMES[theme];
    const spot = () => { const a = rand(0, TAU), r = Math.sqrt(Math.random()) * radius; return [x + Math.cos(a) * r, z + Math.sin(a) * r]; };
    jolt(0.07);
    if (id === 'cyclone' || id === 'sweep') {
      slash(x, z, rand(0, TAU), main, radius * 0.85, rand(-0.15, 0.15));
      slash(x, z, rand(0, TAU), light, radius * 0.6, rand(-0.15, 0.15), 0.08);
      for (let i = 0; i < 5; i++) { const [sx, sz] = spot(); burst(sx, 1, sz, theme === 'blood' ? main : light, { count: 3, speed: 4, geo: 'dot', size: 0.12 }); }
      if (theme === 'blood') { const [sx, sz] = spot(); stain(sx, sz, 0x8a0812, 0.9, splat, 3); }
    } else if (id === 'fan') {
      if (who) fan(who, radius);
    } else if (id === 'holynova' || id === 'consecrate') {
      ring(x, z, light, 0.3, radius, 0.3);
      if (first) flash(x, 0.8, z, main, radius * 1.6);
      for (let i = 0; i < 4; i++) { const [sx, sz] = spot(); column(sx, sz, main, 0.3, 3, 0.35); }
    } else {                  // where the falling things strike
      ring(x, z, main, radius * 0.4, radius, 0.25);
      for (let i = 0; i < 5; i++) {
        const [sx, sz] = spot();
        burst(sx, 0.3, sz, i % 2 ? main : light, { count: 4, speed: 3, size: 0.12, geo: theme === 'frost' ? 'shard' : 'drop', up: 3 });
        if (theme === 'fire') stain(sx, sz, 0x2a0f05, 0.8, soft, 1.5);
        if (theme === 'frost') stain(sx, sz, 0xdff6ff, 0.9, splat, 1.2, 0.5);
        if (theme === 'shadow') stain(sx, sz, dark, 0.9, splat, 1.2, 0.5);
      }
    }
  }

  // ---- spells on yourself, and movement ----
  const light_ = (x, z, color) => light(x, 1.4, z, color, 7, 0.8);
  function cast({ id, x, z, from, radius, follow }) {
    const [theme, kind] = SPELL_FX[id] || ['arcane', 'buff'];
    const [main, light, dark] = THEMES[theme];
    const at = () => follow || { x, z };
    if (kind === 'heal') {
      ring(x, z, main, 1.6, 0.4, 0.5);
      column(x, z, main, 0.9, 4, 0.7, 0.4);
      helix(at, [main, light], 0.9, 1.1, 3);
      petals(x, 0.4, z, theme === 'holy' ? 0xffe08a : 0x8ee89a, 14, 1.4);
      light_(x, z, main);
      if (BIG_SPELLS[id]) { circle(x, z, main, 2.4, 1.6, id); column(x, z, light, 1.5, 7, 0.9, 0.35); for (let i = 1; i <= 3; i++) ring(x, z, light, 0.4, 1.2 + i * 0.7, 0.6, i * 0.12); }
      for (let i = 0; i < 12; i++) {       // motes rising
        const s = halo(i % 2 ? main : light, 0.4), a = rand(0, TAU), r = rand(0.3, 1.1);
        temp(s, 0.9, k => { const p = at(); s.position.set(p.x + Math.cos(a) * r, 0.3 + k * 2.6, p.z + Math.sin(a) * r); s.scale.setScalar(0.5 * Math.sin(Math.PI * Math.min(0.95, k + 0.1))); }, i * 0.04);
      }
    } else if (kind === 'shield') {
      const dome = mesh(GEO.dome, own(softRim(clear(main, 0.65))));
      temp(dome, 0.9, k => {
        const p = at();
        dome.position.set(p.x, 1.1, p.z);
        dome.scale.setScalar(1.7 * Math.min(1, k * 6) * (1 + 0.06 * Math.sin(k * 20)));
        dome.material.opacity = 0.65 * (k < 0.6 ? 1 : (1 - k) / 0.4);
      });
      helix(at, [light, main], 0.8, 1.8, 2.4);
      ring(x, z, main, 0.4, 2.2, 0.45);
      burst(x, 1, z, light, { count: 10, speed: 4, glow: true, gravity: 2 });
      light_(x, z, main);
      jolt(0.15);
    } else if (kind === 'buff') {
      for (let i = 0; i < 3; i++) ring(x, z, i ? main : light, 2.2, 0.5, 0.5, i * 0.14);
      column(x, z, main, 1, 4.5, 0.7, 0.45);
      helix(at, [main, light], 1, 1.3, 3.4);
      light_(x, z, main);
      for (let i = 0; i < 18; i++) {
        const s = halo(i % 2 ? main : light, 0.6), a = i / 18 * TAU;
        temp(s, 0.9, k => { const p = at(); s.position.set(p.x + Math.cos(a + k * 6) * 1.1, 0.2 + k * 2.8, p.z + Math.sin(a + k * 6) * 1.1); s.scale.setScalar(0.8 * (1 - k)); }, i * 0.02);
      }
    } else if (kind === 'summon') {
      for (let i = 0; i < 3; i++) ring(x, z, i ? main : dark, 0.3, 2, 0.6, i * 0.15);
      column(x, z, main, 1.1, 5, 0.8, 0.55);
      burst(x, 0.4, z, main, { count: 26, speed: 4, glow: true, gravity: -4, up: 3 });
    } else if (kind === 'smoke') land({ id, x, z, radius: radius || 1.8 });
    else if (kind === 'blink') {
      for (const spot of [from, { x, z }]) {
        if (!spot) continue;
        flash(spot.x, 1, spot.z, main, 3.5, 0.3);
        ring(spot.x, spot.z, light, 0.3, 1.8, 0.35);
        burst(spot.x, 1, spot.z, theme === 'shadow' ? dark : main, { count: 14, speed: 4, glow: theme !== 'shadow', geo: 'ball', size: 0.18, gravity: 0, up: 1.5 });
      }
      if (from) {
        beam({ x: from.x, z: from.z, y: 0.9 }, { x, z, y: 0.9 }, theme === 'shadow' ? dark : main, 0.9, 0.35);
        for (let i = 1; i < 10; i++) {     // an after-image streak along the way
          const s = halo(i % 2 ? main : light, 1.4), k0 = i / 10;
          temp(s, 0.25 + k0 * 0.25, k => { s.position.set(from.x + (x - from.x) * k0, 1, from.z + (z - from.z) * k0); s.scale.setScalar(1.5 * (1 - k)); });
        }
      }
    } else if (kind === 'shout') land({ id, x, z, radius });
  }

  // ---- ground that keeps burning, healing or crackling ----
  function zone(z, time) {
    const [theme] = SPELL_FX[z.id] || ['arcane'];
    const [main, light] = THEMES[theme];
    if (z.trap || time < (z.nextSpark || 0)) return;
    z.nextSpark = time + 0.07;
    const a = rand(0, TAU), r = Math.sqrt(Math.random()) * z.r;
    const s = halo(Math.random() < 0.6 ? main : light, 0.8), x = z.x + Math.cos(a) * r, at = z.z + Math.sin(a) * r;
    if (theme === 'fire') tongues(x, at, 0.2, 1);
    if (theme === 'arcane' || theme === 'rune') forks(x, 0.5, at, light, 1, 1);
    temp(s, 0.8, k => { s.position.set(x, 0.2 + k * 1.8, at); s.scale.setScalar(0.9 * Math.sin(Math.PI * k)); });
  }

  // ---- a weapon landing ----
  const BLADES = { paladin: 'holy', warrior: 'steel', rogue: 'blood', enchanter: 'jade' };
  function swipe({ x, z, from, heavy, classId, turn }) {
    const [main, light] = THEMES[BLADES[classId] || 'steel'];
    const facing = Math.atan2(x - from.x, z - from.z), size = heavy ? 2.5 : 1.8, tilt = turn ? 0.5 : -0.5;
    // the arc follows the blade, between the fighter and what is being hit
    const ax = from.x + (x - from.x) * 0.55, az = from.z + (z - from.z) * 0.55;
    slash(ax, az, facing, main, size, tilt, 0.1, 1.15);
    slash(ax, az, facing, 0xffffff, size * 0.7, tilt, 0.12, 1.15);
    if (heavy) slash(ax, az, facing, light, size * 1.25, -tilt, 0.16, 0.9);
    later(0.16, () => {
      flash(x, 1, z, light, heavy ? 3 : 1.9, 0.16);
      sparks(x, 1, z, light, heavy ? 18 : 9, heavy ? 2.4 : 1.6);
      burst(x, 0.9, z, main, { count: heavy ? 10 : 5, speed: 6, size: 0.13, up: 4 });
      ring(x, z, light, 0.3, heavy ? 2.8 : 1.3, 0.28);
      if (heavy) { stain(x, z, 0x2a1a08, 1.3, splat, 1.6, 0.5); glow(x, z, main, 4, 0.5); }
      jolt(heavy ? 0.24 : 0.09);
    });
  }

  // what is drawn towards, or rises from, someone casting: each class its own
  function gathering(who, p, hx, hy, hz, main, light) {
    const a = rand(0, TAU), color = Math.random() < 0.6 ? main : light;
    if (who === 'hunter') {           // the wind, drawn along the arrow from behind, and a glint at its head
      const back = rand(1.4, 2.6), side = rand(-0.6, 0.6), y = hy + rand(-0.4, 0.5), fx = Math.sin(p.face), fz = Math.cos(p.face);
      const s = halo(0xe8fff0, 0.16);
      temp(s, 0.28, q => { const far = back * (1 - q) - 0.6 * q; s.position.set(hx - fx * far + fz * side * (1 - q), y + (hy - y) * q, hz - fz * far - fx * side * (1 - q)); s.scale.setScalar(0.22 * (1 - q)); });
      if (Math.random() < 0.12) glint(hx + fx * 0.5, hy, hz + fz * 0.5, 0xffffff, 0.8, 0.2);
    } else if (who === 'warlock') {   // dark smoke curling up from the ground
      puff(p.x + Math.cos(a) * rand(0.4, 1.3), 0.15, p.z + Math.sin(a) * rand(0.4, 1.3), Math.random() < 0.7 ? THEMES.shadow[2] : main, rand(0.5, 0.9), 0.7, { rise: 1.6, opacity: 0.7 });
    } else if (who === 'priest') {    // light settling from above, like down
      const s = halo(color, 0.3), r = rand(0.2, 1.2), from = rand(2.4, 3.4);
      temp(s, 0.8, q => { s.position.set(p.x + Math.cos(a + q) * r, from - q * 2, p.z + Math.sin(a + q) * r); s.scale.setScalar(0.32 * Math.sin(Math.PI * q)); });
    } else if (who === 'paladin') {   // short shafts of sunlight rising round the feet
      const s = halo(color, 0.3), r = rand(0.7, 1.5);
      temp(s, 0.45, q => { s.position.set(p.x + Math.cos(a) * r, 0.2 + q * 2.2, p.z + Math.sin(a) * r); s.scale.set(0.16 * (1 - q), 0.9 * (1 - q), 1); });
    } else if (who === 'enchanter') { // leaves on a whirlwind
      if (Math.random() < 0.35) petals(p.x, rand(0.3, 1.6), p.z, 0x8ee8b0, 2, 1.1);
      const s = halo(color, 0.22), r = rand(0.8, 1.4), y = rand(0.2, 1.8);
      temp(s, 0.6, q => { s.position.set(p.x + Math.cos(a + q * 5) * r, y + q * 0.6, p.z + Math.sin(a + q * 5) * r); s.scale.setScalar(0.28 * Math.sin(Math.PI * q)); });
    } else if (who === 'warrior') {   // grit jumping off the ground
      burst(p.x + Math.cos(a), 0.1, p.z + Math.sin(a), Math.random() < 0.7 ? 0x9a7a52 : main, { count: 2, speed: 1.6, size: 0.08, gravity: 12, up: 3 });
    } else if (who === 'rogue') {
      puff(p.x + Math.cos(a) * 0.7, 0.2, p.z + Math.sin(a) * 0.7, 0x2a2038, rand(0.6, 1), 0.5, { rise: 0.5, opacity: 0.6 });
    } else {                          // wizard: motes drawn in from all round
      const r = rand(1, 1.8), y = rand(0.2, 2.2), s = halo(color, 0.35);
      temp(s, 0.35, q => { s.position.set(hx + Math.cos(a) * r * (1 - q), y + (hy - y) * q, hz + Math.sin(a) * r * (1 - q)); s.scale.setScalar(0.45 * (1 - q * 0.6)); });
    }
  }

  // ---- while a spell is being cast ----
  const charges = new Map();   // the caster -> what is drawn around them
  // Call every frame for each player; the circle goes away when the cast ends.
  function charge(p, time) {
    let c = charges.get(p);
    if (!p.casting || p.deadT > 0) {
      if (c) drop(p, c);
      return;
    }
    const [theme] = SPELL_FX[p.casting.id] || ['arcane'];
    const [main, light] = THEMES[theme];
    if (c && c.spell !== p.casting.id) { drop(p, c); c = null; }
    if (!c) {
      const flat = (color, map) => mesh(GEO.plane, lit(color, 0.9, { map }));
      const orb = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, color: main, transparent: true, depthWrite: false, blending: blend(main) }));
      orb.raycast = () => {};
      scene.add(orb);
      const map = sigilOf(p.casting.id);
      c = { next: 0, idle: 0, parts: [flat(main, map || soft), flat(light, map || soft), flat(main, pic.light_01), orb] };
      c.map = map;
      c.spell = p.casting.id;
      charges.set(p, c);
    }
    c.idle = 0;
    const k = Math.min(1, p.casting.t / p.casting.total), [outer, inner, under, orb] = c.parts;
    const grow = Math.min(1, k * 5), pose = BIG_SPELLS[p.casting.id], wide = pose ? 1.5 : 1;
    outer.position.set(p.x, 0.17, p.z); outer.scale.setScalar(1.7 * wide * grow); outer.rotation.y = time * 1.6;
    inner.position.set(p.x, 0.18, p.z); inner.scale.setScalar((0.5 + 0.5 * k) * wide * grow); inner.rotation.y = -time * 2.8;
    under.position.set(p.x, 0.15, p.z); under.scale.setScalar(2.2 * wide); under.material.opacity = 0.15 + 0.35 * k;
    const who = CLASS_OF[p.casting.id];
    outer.visible = inner.visible = !!c.map;
    under.visible = who !== 'hunter' && who !== 'rogue' && who !== 'warrior';
    if (who === 'warrior') inner.visible = false;
    let { x: hx, z: hz, y: hy } = muzzle(p);
    // the gathering light sits where the stance holds it
    if (pose === 'overhead') { hx = p.x; hz = p.z; hy = 3.1; }
    else if (pose === 'thrust') { hx = p.x - Math.cos(p.face) * 0.5; hz = p.z + Math.sin(p.face) * 0.5; hy = 1.15; }
    else if (pose === 'snipe') { hx = p.x + Math.sin(p.face) * 0.9; hz = p.z + Math.cos(p.face) * 0.9; hy = 1.25; }
    orb.position.set(hx, hy, hz);
    orb.scale.setScalar((0.5 + 1.1 * k) * (pose === 'overhead' ? 1.7 : pose === 'snipe' ? 0.6 : wide) + Math.sin(time * 30) * 0.08);
    orb.visible = who !== 'warrior';
    if (who === 'hunter') orb.scale.multiplyScalar(0.35);
    if (pose && who !== 'hunter' && time >= (c.ring || 0)) {      // the ground answers, faster as it builds
      c.ring = time + 0.5 - 0.28 * k;
      ring(p.x, p.z, main, 2.6, 0.6, 0.45);
      burst(p.x, 0.2, p.z, light, { count: 3 + Math.round(5 * k), speed: 2, glow: true, gravity: -4, up: 2 });
    }
    if (time >= c.next) {        // motes drawn in from all round
      c.next = time + 0.045;
      gathering(who, p, hx, hy, hz, main, light);
    }
  }

  // nothing new is started for others once their share is used up
  const spare = make => !limit ? make : (...args) => { if (!limit.off?.() && live.length < limit.full) return make(...args); };
  return { bolt: spare(bolt), land: spare(land), tick: spare(tick), cast: spare(cast), zone, charge: spare(charge), swipe: spare(swipe), update, impact: spare(impact), halo, levelUp: spare(levelUp), thin: k => { amount = k; }, textures: { soft, splat, swirl, wisps, star, shock, pick }, shapes: GEO, get shake() { return shake; } };
}
