// Camera, effects and input. Models and scenery live in art.js.
'use strict';

const SETTINGS_KEY = 'emberfall-settings-v1';
// A preset sets all of these; Options > Graphics can then change any one of them (`settings.gfx`, except `fog`).
const QUALITY = {
  low:    { scale: 0.7, shadows: 0,    decor: 0,    fog: [65, 110], view: 0.75, bloom: false, creatureShadows: true, effects: 0.5 },
  medium: { scale: 1.4, shadows: 2048, decor: 0.75, fog: [78, 135], view: 1,    bloom: true,  creatureShadows: true, effects: 1 },
  high:   { scale: 2,   shadows: 4096, decor: 1,    fog: [90, 170], view: 1,    bloom: true,  creatureShadows: true, effects: 1 },
};
const graphics = settings => ({ ...QUALITY[settings.quality], ...settings.gfx });

function load(key, fallback, valid) {
  try {
    const s = JSON.parse(localStorage.getItem(key));
    if (s && valid(s)) return s;
  } catch { /* corrupt or unavailable storage: start fresh */ }
  return fallback;
}
const store = (key, value) => {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage blocked */ }
};

// The graphics card builds a shader for each kind of material, and drops it when the last such material is thrown
// away: a spell effect then stalled the game while it was built again on the next cast. One of each kind is kept.
function keepShaders(THREE) {
  const kept = new Set(), drop = THREE.Material.prototype.dispose;
  THREE.Material.prototype.dispose = function () {
    const m = this, kind = [m.type, m.blending, m.side, m.transparent, m.depthWrite, m.fog, m.toneMapped, m.vertexColors, m.flatShading, m.alphaTest > 0,
      !!m.map, !!m.alphaMap, !!m.emissiveMap, !!m.gradientMap, m.vertexShader, m.fragmentShader, JSON.stringify(m.defines), m.customProgramCacheKey()].join('|');
    if (kept.has(kind)) drop.call(this);
    else kept.add(kind);
  };
}

(async function main() {
  let THREE, assets;
  try {
    THREE = await import('three');
    keepShaders(THREE);
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
    const SkeletonUtils = await import('three/addons/utils/SkeletonUtils.js');
    assets = await loadAssets(THREE, GLTFLoader, SkeletonUtils);
  } catch (error) {
    console.error(error);
    $('picker').innerHTML = '<h1>Could not load the 3D library</h1><p>The first load needs an internet connection.</p>';
    return;
  }

  const settings = load(SETTINGS_KEY, { quality: 'medium' }, s => QUALITY[s.quality]);
  KEYS.use(settings, () => store(SETTINGS_KEY, settings));
  let sim = null, hero = null, wornKey = null, lastWorn = '{}';

  // Rebuild the player's figure whenever what they wear changes.
  function wornBy(character) {
    const { equip, classId } = character, worn = {};
    for (const slot of ARMOR_SLOTS) if (equip[slot]) worn[slot] = equip[slot].armorType;
    // higher gear is finer armor; `dye` is where a player's own colours will come from
    for (const slot of [...ARMOR_SLOTS, 'cloak']) if (equip[slot]?.level >= HIGH_LEVEL) (worn.high ||= {})[slot] = true;
    if (character.look?.dye) worn.dye = character.look.dye;
    if (equip.weapon) { worn.weapon = CLASSES[classId].weapon; worn.weaponLook = lookOf(equip.weapon); }
    if (worn.weapon && TREES[classId].some(t => t.nodes.some(n => n.fx?.dual && character.ranks[n.id]))) worn.weapon = 'Twin Swords';
    if (equip.cloak) worn.cloak = true;
    if (equip.offhand) { worn.offhand = true; worn.offhandLook = lookOf(equip.offhand); }
    for (const [slot, item] of Object.entries(equip)) if (endSet(item)) (worn.end ||= {})[slot] = endSet(item);
    // dungeon boss pieces have looks of their own
    for (const [slot, item] of Object.entries(equip)) if (item.skin) (worn.skin ||= {})[slot] = item.skin;
    return worn;
  }
  function refreshHero(character = sim.character) {
    const { classId } = character, worn = wornBy(character);
    const key = classId + JSON.stringify(worn) + JSON.stringify(character.look);
    if (key === wornKey) return;
    wornKey = key;
    lastWorn = JSON.stringify(worn);
    if (hero) scene.remove(hero);
    hero = art.makeHero(classId, worn, character.look);
  }

  // ---- scene ----
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // The sun's shadows draw nearly everything a second time: 60 times a second is as many as the eye can tell, so a
  // faster screen gets its extra frames without paying for them.
  renderer.shadowMap.autoUpdate = false;
  let shadowsDrawn = -1;
  $('game').appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xbfe6e0);
  scene.fog = new THREE.Fog(0xbfe6e0, 48, 95);
  const camera = new THREE.PerspectiveCamera(38, 1, 0.5, 600);
  scene.add(new THREE.HemisphereLight(0xc4e4e8, 0x33483a, 1.15));  // cool shade, warm sun
  const sun = new THREE.DirectionalLight(0xffe0a8, 2.5);
  Object.assign(sun.shadow.camera, { left: -58, right: 58, top: 58, bottom: -58, far: 130 });
  scene.add(sun, sun.target);

  const SUN_FROM = new THREE.Vector3(-16, 18, 8);
  const sunRight = new THREE.Vector3(0, 1, 0).cross(SUN_FROM).normalize();
  const sunUp = SUN_FROM.clone().normalize().cross(sunRight);
  function placeSun(focus) {
    const texel = 116 / sun.shadow.mapSize.x;
    const at = new THREE.Vector3(focus.x, 0, focus.z);
    for (const axis of [sunRight, sunUp]) { const d = at.dot(axis); at.addScaledVector(axis, Math.round(d / texel) * texel - d); }
    sun.target.position.copy(at);
    sun.position.copy(at).add(SUN_FROM);
  }

  function resize() {
    renderer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize);
  resize();

  const mats = new Map();
  const mat = color => {
    if (!mats.has(color)) mats.set(color, new THREE.MeshLambertMaterial({ color, flatShading: true }));
    return mats.get(color);
  };
  function mesh(geo, color, x = 0, y = 0, z = 0, parent = scene) {
    const m = new THREE.Mesh(geo, mat(color));
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const ball = (r, detail = 1) => new THREE.IcosahedronGeometry(r, detail);
  const cyl = (a, b, h, n = 8) => new THREE.CylinderGeometry(a, b, h, n);
  const cone = (r, h, n = 6) => new THREE.ConeGeometry(r, h, n);

  // ---- look ----
  const art = createArt(THREE, scene, assets);
  art.loadArea('town');
  LOADING_PAINTER = createLoadingPainter(THREE, assets);
  const spellFx = createSpellFx(THREE, scene, assets);
  const telegraphs = createTelegraphs(THREE, scene);
  const glow = createBloom(THREE, renderer);
  const rig = createRig(THREE, renderer.domElement);
  const sky = createSky(THREE, scene);
  const behind = () => !!sim && !watch.on && settings.camera !== 'top';

  // ---- other players' spells live on a layer of their own, so they can be faded ----
  const others = new THREE.Group();
  scene.add(others);
  const otherFx = createSpellFx(THREE, others, assets, { busy: 90, full: 220, off: () => !others.visible });
  let stage = scene;                     // where the effect being built right now goes
  const staged = (on, run) => { const was = stage; stage = on; try { return run(); } finally { stage = was; } };
  const faded = who => !watch.on && who !== sim;
  function fadeOthers() {
    const strength = settings.others ?? 0.4;
    others.visible = strength > 0;
    others.traverse(o => {
      if (!o.material || o.userData.fades) return;
      o.userData.fades = true;
      o.onBeforeRender = (renderer, s, c, geometry, material) => {
        const k = settings.others ?? 0.4, dial = material.uniforms?.strength;
        if (dial) { material.userData.was = dial.value; dial.value *= k; material.uniformsNeedUpdate = true; return; }
        if (!material.transparent) { material.transparent = true; material.needsUpdate = true; }
        material.userData.was = material.opacity;
        material.opacity *= k;
      };
      o.onAfterRender = (renderer, s, c, geometry, material) => {
        if (material.uniforms?.strength) material.uniforms.strength.value = material.userData.was;
        else material.opacity = material.userData.was;
      };
    });
  }
  // ---- graphics quality ----
  let gfx, applied = '';      // what the screen is drawn with now
  function applyQuality() {
    store(SETTINGS_KEY, settings);
    fpsTag.hidden = settings.fpsShown === false;
    gfx = graphics(settings);
    // every changed setting comes through here (a volume slider too): the costly part only when the picture changes
    const key = JSON.stringify(gfx);
    if (key === applied) return;
    applied = key;
    renderer.setPixelRatio(gfx.scale >= 2 ? Math.min(Math.max(devicePixelRatio, 1.75), 2) : gfx.scale);
    renderer.setSize(innerWidth, innerHeight);
    renderer.shadowMap.enabled = gfx.shadows > 0;
    sun.castShadow = gfx.shadows > 0;
    if (gfx.shadows) {
      sun.shadow.mapSize.set(gfx.shadows, gfx.shadows);
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
    }
    scene.traverse(o => { for (const m of [o.material].flat()) if (m) m.needsUpdate = true; });
    art.setDetail(gfx.decor);
    spellFx.thin(gfx.effects);
    otherFx.thin(gfx.effects);
  }
  // frames drawn each second, small in the corner
  const fpsTag = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'fps' }));
  applyQuality();

  // ---- nameplates, loot, floating text, effects ----
  const layer = $('labels');
  const project = (x, y, z) => {
    const v = new THREE.Vector3(x, y, z).project(camera);
    return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight, visible: v.z < 1 };
  };
  function element(className) {
    const e = document.createElement('div');
    e.className = className;
    layer.appendChild(e);
    return e;
  }
  const place = (e, s) => { e.style.transform = `translate(${s.x}px, ${s.y}px) translate(-50%,-100%)`; };

  const views = [];              // one per monster
  const lootViews = new Map();   // drop id -> { model, label }
  const effects = [];
  const RARITY_COLOR = { common: 0xb4b4b4, rare: 0x4fa8ff, epic: 0xc86bff, legendary: 0xff9a2e };

  // an effect stays on the layer it was started on, whatever it builds later
  const addEffect = (life, update, remove) => {
    const on = stage;
    effects.push({ t: 0, life, update: k => staged(on, () => update(k)), remove: () => staged(on, () => remove?.()) });
  };
  function flatRing(x, z, inner, outer, color, opacity) {
    const r = new THREE.Mesh(new THREE.RingGeometry(inner, outer, 40),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false }));
    // the ring is painted light rather than a flat band
    r.geometry.dispose();
    r.geometry = new THREE.CircleGeometry(outer * 1.12, 48);
    r.material.map = spellFx.textures.swirl;
    r.material.blending = THREE.AdditiveBlending;
    r.rotation.x = -Math.PI / 2;
    r.position.set(x, 0.12, z);
    stage.add(r);
    return r;
  }
  // (every sprite shares one flat shape, which must be left alone)
  const dispose = o => { o.removeFromParent(); if (!o.isSprite) o.geometry.dispose(); o.material.dispose(); };
  // a painted puff of flame or mist, or a glint, that a spell can move about
  function wisp(color, size, map, opacity = 1) {
    const tone = {};
    new THREE.Color(color).getHSL(tone, THREE.SRGBColorSpace);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: map || spellFx.textures.pick(color), color, opacity,
      transparent: true, depthWrite: false, rotation: Math.random() * 6.3, blending: tone.l > 0.5 ? THREE.AdditiveBlending : THREE.NormalBlending }));
    s.scale.setScalar(size);
    s.userData.size = size;
    s.raycast = () => {};
    stage.add(s);
    return s;
  }
  // a ball of fire, as a few layers of flame; `place` moves them together and keeps them turning
  function blaze(size) {
    const layers = [[0xd81c04, 2.6], [0xff6a10, 2.1], [0xffa72a, 1.6], [0xffe27a, 1]].map(([color, k]) => wisp(color, size * k));
    layers.push(wisp(0xff6a14, size * 3, spellFx.textures.soft, 0.5));
    return { layers, place(x, y, z, t) { layers.forEach((s, i) => { s.position.set(x, y, z); s.material.rotation = t * (i % 2 ? 9 : -12) + i; }); } };
  }

  // models from the free packs, used by falling spells; their shapes are shared, so only the group is removed
  function model(parts, height, base) {
    const g = new THREE.Group();
    for (const o of parts) g.add(o);
    const box = new THREE.Box3().setFromObject(g);
    g.scale.setScalar(height / Math.max(0.01, box.max.y - box.min.y));
    const holder = new THREE.Group();
    g.position.y = -(base ? box.min.y : (box.min.y + box.max.y) / 2) * g.scale.y;
    holder.add(g);
    stage.add(holder);
    return holder;
  }
  const packWeapon = (name, length) => {
    const copy = upright(THREE, assets.people.weapons[name], length);
    copy.traverse(o => { if (o.isMesh) { o.material = new THREE.MeshBasicMaterial({ map: o.material.map }); o.raycast = () => {}; } });
    stage.add(copy);
    return copy;
  };
  const packPlant = (name, height, tint) => model(assets.nature[name].parts.map(part => {
    const m = new THREE.Mesh(part.geo, new THREE.MeshLambertMaterial({ map: part.map || null, color: tint, emissive: new THREE.Color(tint).multiplyScalar(0.4), emissiveMap: part.map || null, alphaTest: part.map ? 0.5 : 0, side: THREE.DoubleSide }));
    m.raycast = () => {};
    return m;
  }), height, true);
  // takes a pack model away again
  const drop = (time, g, update) => addEffect(time, update, () => { g.removeFromParent(); g.traverse(o => o.material?.dispose()); });

  // Every falling spell has its own shape and movement. at = { x, z, radius, time, from, color }
  function piece(geometry, color, opacity = 1) {
    const m = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity,
      side: THREE.DoubleSide, depthWrite: opacity === 1 }));
    // see-through shapes become glowing shells, and vivid ones shed light around themselves
    const tone = {};
    new THREE.Color(color).getHSL(tone, THREE.SRGBColorSpace);
    if (opacity < 1) {
      softRim(m.material);
      if (tone.l > 0.5) m.material.blending = THREE.AdditiveBlending;
    } else if (tone.s > 0.6 && tone.l > 0.45) {
      geometry.computeBoundingSphere();
      spellFx.halo(color, geometry.boundingSphere.radius * 3.2, m);
    }
    stage.add(m);
    return m;
  }
  const animate = (time, meshes, update) => addEffect(time, update, () => meshes.forEach(dispose));
  const after = (time, run) => addEffect(time, () => {}, run);
  const spots = (at, count) => Array.from({ length: count }, () => {
    const angle = Math.random() * Math.PI * 2, far = Math.sqrt(Math.random()) * at.radius;
    return { x: at.x + Math.cos(angle) * far, z: at.z + Math.sin(angle) * far, angle, delay: Math.random() * 0.4 };
  });
  // progress of one piece that starts `delay` of the way through, or -1 while it waits
  const own = (k, delay) => k < delay ? -1 : (k - delay) / (1 - delay);
  // bits thrown outwards from where something lands
  function scatter(x, z, color, count, reach, size = 0.25) {
    const bits = Array.from({ length: count }, (_, i) => piece(new THREE.TetrahedronGeometry(size), color));
    animate(0.45, bits, k => bits.forEach((m, i) => {
      const angle = i / count * Math.PI * 2;
      m.position.set(x + Math.cos(angle) * reach * k, 0.3 + Math.sin(k * Math.PI) * 1.6, z + Math.sin(angle) * reach * k);
      m.rotation.set(k * 9, i, k * 7);
      m.scale.setScalar(1 - k * 0.7);
    }));
  }

  // the shadow of something on its way down: small and faint up high, sharp and dark just before it lands
  function shadowUnder(x, z, size, time) {
    const dark = ground(new THREE.CircleGeometry(1.3, 28), 0x120a16, 0, 0.17);
    dark.material.map = spellFx.textures.soft;
    dark.position.x = x; dark.position.z = z;
    animate(time, [dark], k => { dark.scale.setScalar(size * (0.25 + 0.75 * k * k)); dark.material.opacity = 0.12 + 0.45 * k * k; });
  }
  // and the landing itself: a flash, a ring of dust racing out, rubble thrown up and a cracked scorch left behind
  function thud(x, z, color, size, debris = color) {
    const flash = piece(new THREE.SphereGeometry(1, 16, 10), 0xfff3d0, 0.9);
    flash.position.set(x, 0.3, z);
    animate(0.16, [flash], k => { flash.scale.set(size * (0.5 + k), size * (0.3 + 0.5 * k), size * (0.5 + k)); flash.material.opacity = 0.9 * (1 - k); });
    const wave = flatRing(x, z, 0.82, 1, color, 0.95), dust = flatRing(x, z, 0.45, 1, 0xd8c8b0, 0.5);
    animate(0.45, [wave, dust], k => {
      const out = 1 - (1 - k) * (1 - k);
      wave.scale.setScalar(size * (0.4 + 1.5 * out)); wave.material.opacity = 0.95 * (1 - k);
      dust.scale.setScalar(size * (0.3 + 1.2 * out)); dust.material.opacity = 0.5 * (1 - k);
    });
    const count = Math.min(14, Math.round(5 + size * 4));
    const rubble = Array.from({ length: count }, () => piece(new THREE.DodecahedronGeometry(0.1 + Math.random() * 0.12 * Math.min(2, size)), debris));
    const flight = rubble.map((_, i) => ({ a: i / count * Math.PI * 2 + Math.random(), far: size * (0.8 + Math.random()), up: 1.2 + Math.random() * 2.2 }));
    animate(0.6, rubble, k => rubble.forEach((m, i) => {
      const f = flight[i];
      m.position.set(x + Math.cos(f.a) * f.far * k, 0.15 + Math.sin(Math.PI * k) * f.up, z + Math.sin(f.a) * f.far * k);
      m.rotation.set(k * 11, i, k * 8);
      m.scale.setScalar(1 - k * k * 0.8);
    }));
    const scorch = ground(new THREE.CircleGeometry(size * 1.1, 32), 0x1d0f08, 0.55, 0.13);
    scorch.material.map = spellFx.textures.splat;
    scorch.position.x = x; scorch.position.z = z;
    animate(2.2, [scorch], k => { scorch.material.opacity = 0.55 * Math.min(1, (1 - k) * 2); });
  }

  const SPELL_LOOKS = {    // a huge burning rock with a tail, coming in at a slant, then an explosion
    meteor(at) {
      const rock = piece(new THREE.DodecahedronGeometry(1, 1), 0x4a2016), fire = blaze(1.5);
      const trail = Array.from({ length: 14 }, (_, i) => wisp([0xffa72a, 0xff6a10, 0xd81c04, 0x3a2a30][Math.min(3, i / 3.5 | 0)], 2.6 - i * 0.07));
      animate(at.time, [rock, ...fire.layers, ...trail], k => {
        const left = 1 - k * k;
        const spot = back => [at.x - 6 * (left + back), 0.6 + 12 * (left + back), at.z - 3 * (left + back)];
        rock.position.set(...spot(0)); rock.rotation.set(k * 5, k * 3, 0);
        fire.place(...spot(0.015), k * at.time);
        trail.forEach((m, i) => {
          const [x, y, z] = spot(0.05 + i * 0.035);
          m.position.set(x + Math.sin(i * 7 + k * 20) * 0.25, y + Math.cos(i * 5 + k * 17) * 0.2, z);
          m.material.rotation = i + k * (i % 2 ? 6 : -6);
          m.material.opacity = 0.9 * (1 - i / 16);
        });
      });
      const cracks = piece(new THREE.DodecahedronGeometry(1.03, 0), 0xffb13a);
      cracks.material.wireframe = true;
      animate(at.time, [cracks], () => { cracks.position.copy(rock.position); cracks.rotation.copy(rock.rotation); });
      shadowUnder(at.x, at.z, at.radius * 0.9, at.time);
      after(at.time, () => {
        thud(at.x, at.z, 0xff7a20, at.radius * 0.8, 0x5a2a1a);
        const flames = Array.from({ length: 16 }, (_, i) => wisp([0xffe27a, 0xffa72a, 0xff6a10, 0xd81c04][i % 4], 2));
        animate(0.55, flames, k => flames.forEach((m, i) => {
          const a = i * 2.4, far = at.radius * (0.25 + (i % 5) * 0.17) * Math.sqrt(k);
          m.position.set(at.x + Math.cos(a) * far, 0.8 + k * (1 + i % 3), at.z + Math.sin(a) * far);
          m.scale.setScalar(2 + k * 2.2); m.material.rotation = a + k * 3; m.material.opacity = 1 - k * k;
        }));
        scatter(at.x, at.z, 0x5a2a1a, 10, at.radius + 1, 0.35);
      });
    },
    // snowflakes drifting and swirling down
    blizzard(at) {
      if (at.lingering) {       // one wave of icicles, all landing with its damage
        for (const s of spots(at, 9)) {
          const ice = piece(spellFx.shapes.gem.clone(), Math.random() < 0.5 ? 0xe8faff : 0x8fd8ff, 0.95);
          ice.rotation.x = Math.PI / 2;
          ice.scale.set(0.24, 0.24, 0.8);
          const mist = wisp(0x6fc8f8, 1.5, null, 0.6), spark = wisp(0xf2fdff, 0.9, spellFx.textures.star);
          animate(at.time, [ice, mist, spark], k => {
            ice.position.set(s.x - 2 * (1 - k), 9 * (1 - k * k) + 0.6, s.z);
            mist.position.set(ice.position.x - 0.15, ice.position.y + 0.8, s.z);
            spark.position.set(ice.position.x, ice.position.y - 0.6, s.z);
          });
          shadowUnder(s.x, s.z, 0.6, at.time);
          after(at.time, () => thud(s.x, s.z, 0x9fe4ff, 0.7, 0xdff6ff));
        }
        return;
      }
      const flakes = spots(at, 30).map((s, i) => ({ ...s, m: i % 3 ? wisp(0xdff6ff, 0.55, spellFx.textures.star) : wisp(0x9fd8f8, 1.4, null, 0.55) }));
      animate(at.time + 0.5, flakes.map(f => f.m), k => flakes.forEach(f => {
        const t = own(k, f.delay);
        f.m.visible = t >= 0;
        f.m.position.set(f.x + Math.cos(f.angle + k * 7) * 0.8, 6 * (1 - t) + 0.3, f.z + Math.sin(f.angle + k * 7) * 0.8);
        f.m.material.rotation = f.angle + k * 5;
      }));
    },
    // a whirlwind of flame that closes on the target
    firestorm(at) {
      const flames = Array.from({ length: 34 }, (_, i) => wisp([0xd81c04, 0xff6a10, 0xffa72a, 0xffe27a][i % 4], 1.5));
      animate(at.time + 0.5, flames, k => flames.forEach((m, i) => {
        const height = i / flames.length, angle = i * 0.9 + k * 14, reach = at.radius * (1.1 - 0.7 * k) * (0.35 + height);
        m.position.set(at.x + Math.cos(angle) * reach, 0.6 + height * 4.5 * Math.min(1, k * 2), at.z + Math.sin(angle) * reach);
        m.scale.setScalar(1.1 + height * 1.5); m.material.rotation = angle * (i % 2 ? 1.5 : -1.5);
        m.material.opacity = k < 0.8 ? 0.95 : (1 - k) * 4.7;
      }));
    },
    // burning embers streaking straight down, each leaving a scorch
    firerain(at) {
      for (const s of spots(at, at.lingering ? 4 : 8)) {
        // a fireball with its flames trailing upwards
        const fire = blaze(0.55), tail = [0xffa72a, 0xff6a10, 0xd81c04].map((color, i) => wisp(color, 0.9 - i * 0.18, null, 0.85 - i * 0.2));
        shadowUnder(s.x, s.z, 0.65, at.time);
        animate(at.time, [...fire.layers, ...tail], k => {
          const y = 9 * (1 - k) + 0.4;
          fire.place(s.x, y, s.z, k * at.time);
          tail.forEach((m, i) => m.position.set(s.x, y + 0.65 * (i + 1), s.z));
        });
        after(at.time, () => thud(s.x, s.z, 0xff7a20, 0.8, 0x4a2418));
      }
    },
    // arrows falling at a slant and sticking in the ground
    volley(at) {
      for (const s of spots(at, at.lingering ? 7 : 14)) {
        const arrow = packWeapon('arrow_bow', 1.6);
        arrow.rotation.z = Math.PI - 0.35;           // point down, slanting
        drop(at.time + 0.4, arrow, k => {
          const left = Math.max(0, 1 - k * (at.time + 0.4) / at.time);
          arrow.position.set(s.x - 3 * left, 8 * left + 0.6, s.z);
        });
      }
    },
    // arrows flying in flat from all around and meeting on the target
    multishot(at) {
      Array.from({ length: 12 }, (_, i) => {
        const arrow = packWeapon('arrow_bow', 1.6), angle = i / 12 * Math.PI * 2;
        arrow.rotation.set(0, -angle, Math.PI / 2);
        drop(at.time, arrow, k => {
          const reach = at.radius * 2 * (1 - k * k);
          arrow.position.set(at.x + Math.cos(angle) * reach, 1, at.z + Math.sin(angle) * reach);
        });
      });
    },
    // shadow bubbles welling up out of the ground
    darkrain(at) {
      for (const s of spots(at, at.lingering ? 6 : 14)) {
        const smoke = wisp(0x2a1640, 1.4), glow = wisp(Math.random() < 0.5 ? 0x9a4aff : 0x7a32c8, 1);
        animate(at.time + 0.4, [smoke, glow], k => {
          const t = own(k, s.delay);
          smoke.visible = glow.visible = t >= 0;
          for (const [m, size] of [[smoke, 1.5], [glow, 1]]) {
            m.position.set(s.x, 0.3 + t * 1.8, s.z); m.scale.setScalar(size * (0.5 + t * 1.3));
            m.material.rotation = s.angle + t * 4; m.material.opacity = 1 - t * t;
          }
        });
      }
    },
    // a column of light slams down
    pillar(at) {
      const beam = piece(new THREE.CylinderGeometry(1, 1, 14, 24, 1, true), 0xffe27a, 0.4), core = piece(new THREE.CylinderGeometry(1, 1, 14, 12, 1, true), 0xffffff, 0.6);
      animate(at.time, [beam, core], k => {
        const wide = at.radius * (at.lingering ? 0.3 : 0.6) * Math.sin(Math.min(1, k * 1.4) * Math.PI / 2);
        beam.position.set(at.x, 7, at.z); core.position.copy(beam.position);
        beam.scale.set(wide, 1, wide); core.scale.set(wide * 0.35, 1, wide * 0.35);
        beam.material.opacity = 0.4 * (1 - k * k * 0.7);
      });
    },
    // thorns stabbing up from below
    thornburst(at) {
      for (const s of spots(at, at.lingering ? 7 : 16)) {
        const thorn = packPlant(Math.random() < 0.5 ? 'Plant_1_Big' : 'Fern_1', 0.8, Math.random() < 0.5 ? 0x8ab04a : 0xc0d060);
        thorn.rotation.set((Math.random() - 0.5) * 0.5, Math.random() * 6.3, (Math.random() - 0.5) * 0.5);
        drop(at.time + 0.4, thorn, k => {
          const up = Math.sin(Math.min(1, k * 1.3) * Math.PI);
          thorn.position.set(s.x, 0, s.z); thorn.scale.set(1, Math.max(0.01, up), 1);
        });
      }
    },
    // a giant staff drops and strikes the ground
    skyfall(at) {
      const staff = packWeapon('staff', 8), shine = wisp(0x4fe0c8, 4, spellFx.textures.star);
      drop(at.time + 0.8, staff, k => {
        const left = Math.max(0, 1 - Math.pow(k * (at.time + 0.8) / at.time, 3));
        staff.position.set(at.x, 4 + 10 * left, at.z); staff.rotation.y = left * 10;
      });
      animate(at.time + 0.8, [shine], () => { shine.position.set(at.x, staff.position.y + 3.4, at.z); });
      shadowUnder(at.x, at.z, at.radius * 0.6, at.time);
      after(at.time, () => { scatter(at.x, at.z, 0x4fe0c8, 14, at.radius, 0.3); thud(at.x, at.z, 0x4fe0c8, at.radius * 0.7, 0xc99c58); });
    },
    // golden hoops drop and tighten around the area
    shackle(at) {
      const hoops = [0, 1, 2].map(() => piece(new THREE.TorusGeometry(1, 0.05, 8, 40), 0xffd86b));
      animate(at.time + 0.6, hoops, k => hoops.forEach((m, i) => {
        const t = Math.min(1, k * 1.7 - i * 0.15);
        m.visible = t >= 0;
        m.position.set(at.x, 0.3 + i * 0.6 + 6 * (1 - t), at.z); m.rotation.x = Math.PI / 2;
        m.scale.setScalar(at.radius * (1 - 0.45 * t));
      }));
    },
    // a turning rune draws itself in, then pops
    burst(at) {
      const rings = [6, 3, 4].map((sides, i) => piece(new THREE.RingGeometry(0.86 - i * 0.2, 1 - i * 0.2, sides), [0x4fe0c8, 0xbff8ee, 0x6fb8e8][i], 0.9));
      animate(at.time, rings, k => rings.forEach((m, i) => {
        m.position.set(at.x, 0.3 + i * 0.5 * k, at.z); m.rotation.set(-Math.PI / 2, 0, k * (i % 2 ? -6 : 6));
        m.scale.setScalar(at.radius * (1.3 - 0.8 * k));
      }));
      after(at.time, () => scatter(at.x, at.z, 0xbff8ee, 12, at.radius, 0.3));
    },
  };
  // anything without its own look: a ball of the class colour
  function plainDrop(at) {
    const ball = piece(new THREE.IcosahedronGeometry(0.6, 1), at.color);
    animate(at.time, [ball], k => ball.position.set(at.x, 0.3 + 10 * (1 - k * k), at.z));
    shadowUnder(at.x, at.z, 0.9, at.time);
    after(at.time, () => thud(at.x, at.z, at.color, 1.1));
  }

  // Frozen orbs: a turning ball of ice with blades circling it.
  const orbViews = new Map();
  // Ground spells, orbs and minions of everyone being drawn: just you, or the whole watched party.
  const casters = () => (watch.on ? watch.sims() : [sim, ...(group?.bots.map(b => b.sim) || [])]);
  function syncOrbs(time) {
    const orbs = casters().flatMap(s => s.orbs);
    for (const orb of orbs) {
      let parts = orbViews.get(orb);
      if (!parts) {
        parts = [piece(new THREE.SphereGeometry(0.5, 16, 12), 0xe8fbff), wisp(0x6fd0f5, 2.8, null, 0.8),
          ...Array.from({ length: 6 }, () => piece(spellFx.shapes.gem.clone(), 0xbfeaff, 0.9))];
        orbViews.set(orb, parts);
      }
      const [core, shell, ...blades] = parts;
      core.position.set(orb.x, 1.4, orb.z); shell.position.copy(core.position); shell.material.rotation = time * 5;
      blades.forEach((m, i) => {
        const angle = time * 9 + i * Math.PI / 3;
        m.position.set(orb.x + Math.cos(angle) * 1.25, 1.4, orb.z + Math.sin(angle) * 1.25);
        m.scale.set(0.14, 0.14, 0.42); m.rotation.y = -angle;
      });
    }
    for (const [orb, parts] of orbViews) {
      if (orbs.includes(orb)) continue;
      parts.forEach(dispose); orbViews.delete(orb);
      scatter(orb.x, orb.z, 0xbfeaff, 18, 3, 0.35);   // it shatters
    }
  }
  // One volley: a chunk at each enemy in reach, and a few more flung around.
  function chunks(ev) {
    const loose = Array.from({ length: 5 }, () => {
      const angle = Math.random() * Math.PI * 2;
      return { x: ev.x + Math.cos(angle) * ev.radius, z: ev.z + Math.sin(angle) * ev.radius };
    });
    for (const to of [...ev.targets, ...loose]) {
      const ice = piece(new THREE.ConeGeometry(0.18, 0.8, 4), 0xcff2ff);
      ice.rotation.set(0, -Math.atan2(to.z - ev.z, to.x - ev.x), -Math.PI / 2);
      animate(0.25, [ice], k => ice.position.set(ev.x + (to.x - ev.x) * k, 1.4 - 0.8 * k, ev.z + (to.z - ev.z) * k));
    }
  }

  // ---- boss warnings ----
  const warnViews = new Map();   // a wind-up, pool or fallen comb -> its meshes
  function ground(geo, color, opacity, y) {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide }));
    m.rotation.x = -Math.PI / 2;
    m.position.y = y;
    stage.add(m);
    return m;
  }
  // Honey thrown over everywhere one of the Queen's circles lands.
  function splashHoney(c) {
    const reach = c.shape === 'rings' || c.shape === 'donut' ? Math.min(c.r, 14) : c.r;
    const from = c.shape === 'donut' ? c.inner : 0, count = c.shape === 'drop' ? 14 : 70;
    const blobs = [], marks = [], goals = [];
    for (let tries = 0; goals.length < count && tries < count * 4; tries++) {
      const a = Math.random() * Math.PI * 2, d = from + Math.sqrt(Math.random()) * (reach - from);
      // the rings leave their gaps dry
      if (c.shape === 'rings' && Array.from({ length: c.gaps }, (_, i) => c.turn + i * Math.PI * 2 / c.gaps)
        .some(g => Math.abs(((a - g) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI) < c.gap / 2 + 0.08)) continue;
      goals.push({ x: c.x + Math.cos(a) * d, z: c.z + Math.sin(a) * d, height: 1.5 + Math.random() * 2.5, size: 0.6 + Math.random() * 0.8 });
    }
    for (const g of goals) {
      const blob = piece(new THREE.SphereGeometry(0.28 * g.size, 8, 6), 0xffb312);
      blobs.push(blob);
      const mark = piece(new THREE.CircleGeometry(0.75 * g.size, 12), 0xffa200, 0.01);
      mark.rotation.x = -Math.PI / 2;
      mark.position.set(g.x, 0.19, g.z);
      marks.push(mark);
    }
    // blobs fly out in the first part, then leave splats that fade
    animate(1.6, [...blobs, ...marks], k => goals.forEach((g, i) => {
      const fly = Math.min(1, k / 0.35), blob = blobs[i];
      blob.visible = fly < 1;
      blob.position.set(c.x + (g.x - c.x) * fly, 1.2 * (1 - fly) + Math.sin(fly * Math.PI) * g.height, c.z + (g.z - c.z) * fly);
      marks[i].material.opacity = fly < 1 ? 0.01 : 0.85 * (1 - (k - 0.35) / 0.65);
    }));
  }
  const DANGER = { color: 0xff2f1f, hot: 0xffd98a }, HONEYED = { color: 0xf09a00, hot: 0xfff2a8 };
  const SHARE = { color: 0x0f9fe8, hot: 0xeaffff }, CARRIED = { color: 0xa832d8, hot: 0xffd2ff };
  const FROST = { color: 0x3f8fe0, hot: 0xe8faff }, LIGHT = { color: 0xffa51f, hot: 0xfff4c0 };
  const basic = (color, opacity = 1, glowing = false) => new THREE.MeshBasicMaterial({ color, transparent: opacity < 1 || glowing, opacity, depthWrite: opacity >= 1 && !glowing,
    blending: glowing ? THREE.AdditiveBlending : THREE.NormalBlending, side: THREE.DoubleSide });
  const solid = (geo, material, x = 0, y = 0, z = 0, parent = stage) => {
    const m = new THREE.Mesh(geo, material);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  // The warnings of the last six dungeons: what hunts you, the colours, the walking shelter, orbs, the eye and stillness.
  const HUES_SEEN = [{ color: 0xff3a3a, hot: 0xffb0a0 }, { color: 0x2a80ff, hot: 0xb0d8ff }, { color: 0xffc820, hot: 0xfff4b0 }];
  const ENDS_QUIETLY = ['hunt', 'hue', 'mark', 'walk', 'still', 'orb'];
  function endWarning(c) {
    const disc = (r, tint, height) => telegraphs.make({ shape: 'circle', x: c.x, z: c.z, r, ...tint, height });
    const group = () => { const g = new THREE.Group(); stage.add(g); g.position.set(c.x, 0, c.z); return g; };
    if (c.shape === 'hunt') {
      const g = group();
      solid(new THREE.IcosahedronGeometry(0.9, 0), basic(c.theme?.impact || 0xff5030, 0.9, true), 0, 1.5, 0, g);
      solid(new THREE.TorusGeometry(1.5, 0.12, 6, 28), basic(0xffffff, 0.8, true), 0, 1.5, 0, g);
      return [disc(c.r, DANGER, 0.15), g];
    }
    if (c.shape === 'hue') {
      const g = group(), tint = HUES_SEEN[c.hue];
      solid(new THREE.CylinderGeometry(c.r, c.r, 3.4, 40, 1, true), basic(tint.color, 0.2, true), 0, 1.7, 0, g);
      return [disc(c.r, tint, 0.15), g];
    }
    if (c.shape === 'mark') {
      const g = group(), tint = HUES_SEEN[c.hue];
      solid(new THREE.OctahedronGeometry(0.42), basic(tint.color), 0, 3.3, 0, g);
      return [disc(c.r, tint, 0.18), g];
    }
    if (c.shape === 'walk') {
      const g = group();
      solid(new THREE.CylinderGeometry(c.r, c.r, 2.6, 48, 1, true), basic(0xbff8ff, 0.22, true), 0, 1.3, 0, g);
      return [disc(c.r, LIGHT, 0.17), g];
    }
    if (c.shape === 'orb') {
      const g = group();
      solid(new THREE.SphereGeometry(0.75, 18, 12), basic(c.theme?.impact || 0xfff070, 0.95, true), 0, 1.4, 0, g);
      solid(new THREE.SphereGeometry(1.15, 18, 12), basic(0xffffff, 0.18, true), 0, 1.4, 0, g);
      return [disc(c.r, SHARE, 0.15), g];
    }
    if (c.shape === 'avert') {
      const eye = new THREE.Group();
      stage.add(eye);
      solid(new THREE.SphereGeometry(2.2, 28, 18), basic(0xf4eefc), 0, 0, 0, eye);
      // the iris and pupil on all sides of it, so that it looks at everyone
      for (let i = 0; i < 6; i++) {
        const way = new THREE.Vector3(Math.cos(i * Math.PI / 3), 0, Math.sin(i * Math.PI / 3));
        const iris = solid(new THREE.SphereGeometry(0.9, 14, 10), basic(c.theme?.impact || 0xc040ff), way.x * 1.55, 0, way.z * 1.55, eye);
        solid(new THREE.SphereGeometry(0.4, 10, 8), basic(0x120418), way.x * 0.75, 0, way.z * 0.75, iris);
      }
      eye.position.set(c.x, 7.5, c.z);
      return [disc(c.r, DANGER, 0.14), eye];
    }
    if (c.shape === 'still') return [telegraphs.make({ shape: 'circle', x: c.x, z: c.z, r: c.r, color: 0xc8d0e8, hot: 0xffffff, height: 0.13 })];
    return null;
  }
  function moveEndWarning(c, parts, k) {
    if (['hunt', 'walk', 'orb', 'mark'].includes(c.shape)) {
      parts[0].userData.tele.move(c.x, c.z);
      parts[1].position.set(c.x, 0, c.z);
      parts[1].rotation.y = c.t * 3;
    } else if (c.shape === 'avert') {
      // the lid comes up: shut to wide open as the moment arrives
      parts[1].scale.set(1, Math.max(0.04, Math.min(1, k * k * 1.6)), 1);
      parts[1].rotation.y = c.t * 0.6;
    }
  }
  // The Frozen Belfry's own warnings: safe rings, walls of ice, the sweeping light, chains, the tomb and the anvils.
  function bellWarning(c) {
    if (c.shape === 'knell') return [];
    const late = endWarning(c);
    if (late) return late;
    if (c.shape === 'haven') return [telegraphs.make({ shape: 'circle', x: c.x, z: c.z, r: c.r, ...(c.theme?.safeBase || FROST), height: 0.13 }),
      ...c.safe.map(s => telegraphs.make({ shape: 'circle', x: s.x, z: s.z, r: s.r, ...LIGHT, height: 0.17 }))];
    if (c.shape === 'crack') return [telegraphs.make({ shape: 'donut', x: c.x, z: c.z, r: c.r, inner: c.inner, ...DANGER })];
    if (c.shape === 'cone') return [telegraphs.make({ shape: 'cone', x: c.x, z: c.z, r: c.r, angle: c.angle, gap: c.half, ...DANGER })];
    if (c.shape === 'wall') {
      const sides = [[c.x - c.half, c.gapX - c.gap / 2 - (c.x - c.half)], [c.gapX + c.gap / 2, c.x + c.half - (c.gapX + c.gap / 2)]];
      const strips = sides.map(([x, length]) => telegraphs.make({ shape: 'line', x, z: c.z, angle: 0, length, width: 2.6, ...(c.theme?.safeBase || FROST), height: 0.16 }));
      const ice = new THREE.Group();
      stage.add(ice);
      for (const [x, length] of sides) {
        for (let d = 0.8; d < length; d += 1.5) {
          const h = 2 + Math.random() * 2.2;
          const spike = solid(new THREE.ConeGeometry(1, h, 5), basic((c.theme?.ice || [0x8fd0f5, 0xe8f8ff])[Math.random() < 0.3 ? 1 : 0], 0.85), x + d - c.x, h / 2 * 0.5, Math.random() - 0.5, ice);
          spike.rotation.x = (c.way || 1) * 1.1;      // they lean the way the wall is coming
        }
      }
      ice.position.set(c.x, 0, c.z);
      return [...strips, ice];
    }
    if (c.shape === 'beam') {
      const strips = [0, 1].map(() => telegraphs.make({ shape: 'line', x: c.x, z: c.z, angle: c.angle, length: c.length, width: c.width, ...LIGHT, height: 0.18 }));
      const rays = new THREE.Group();
      stage.add(rays);
      solid(new THREE.BoxGeometry(c.length * 2, 0.5, 0.5), basic(0xffd27a, 0.75, true), 0, 2.2, 0, rays);
      solid(new THREE.BoxGeometry(c.length * 2, 2.6, c.width * 0.8), basic(0xff9a2a, 0.14, true), 0, 1.6, 0, rays);
      rays.position.set(c.x, 0, c.z);
      return [...strips, rays];
    }
    if (c.shape === 'chain') {
      const links = new THREE.Group();
      stage.add(links);
      for (let i = 0; i < 22; i++) solid(new THREE.TorusGeometry(0.34, 0.1, 6, 10), basic(0xcfe6ff), 0, 1, 0, links);
      return [links];
    }
    if (c.shape === 'tomb') return [solid(new THREE.DodecahedronGeometry(1.7), basic(c.theme?.impact || 0xbfeaff, 0.5), c.on.p.x, 1.4, c.on.p.z)];
    if (c.shape === 'soak') {
      const anvil = new THREE.Group();
      stage.add(anvil);
      const iron = basic(0x3a4c6a), rime = basic(0xbfe4ff);
      solid(new THREE.BoxGeometry(3.4, 1.1, 1.6), iron, 0, 1.9, 0, anvil);
      solid(new THREE.ConeGeometry(0.7, 1.8, 8), iron, 2.4, 1.9, 0, anvil).rotation.z = -Math.PI / 2;
      solid(new THREE.BoxGeometry(1.2, 1, 1), iron, 0, 0.9, 0, anvil);
      solid(new THREE.BoxGeometry(2.4, 0.5, 1.9), iron, 0, 0.25, 0, anvil);
      solid(new THREE.BoxGeometry(3.4, 0.14, 1.6), rime, 0, 2.5, 0, anvil);
      anvil.position.set(c.x, 16, c.z);
      return [telegraphs.make({ shape: 'circle', x: c.x, z: c.z, r: c.r, ...SHARE }), anvil];
    }
    return null;
  }
  // Online the fight is heard from in uneven bursts, so what moves is drawn from its pace instead: a steady line
  // through where it was over the last moments, followed every frame. Offline it is news every frame, and this
  // changes nothing. `pace` is its speed a second where that is known.
  const glides = new WeakMap();
  function glide(o, key, pace) {
    let all = glides.get(o);
    if (!all) glides.set(o, all = {});
    const now = performance.now() / 1000, value = o[key], seen = all[key] ||= [[now, value]], last = seen[seen.length - 1];
    if (value !== last[1]) {
      seen.push([now, value]);
      while (seen.length > 2 && now - seen[0][0] > 0.8) seen.shift();
    }
    const [from, to] = [seen[0], seen[seen.length - 1]];
    const rate = pace ?? (to[0] > from[0] ? (to[1] - from[1]) / (to[0] - from[0]) : 0);
    const start = seen.reduce((sum, [at, v]) => sum + v - rate * at, 0) / seen.length;
    return start + rate * Math.min(now, to[0] + 0.15);
  }
  // Keeps the Belfry's moving warnings where the fight says they are.
  function moveBellWarning(c, parts, k) {
    if (c.shape === 'wall') {
      parts[0].userData.tele.move(parts[0].position.x, c.z); parts[1].userData.tele.move(parts[1].position.x, c.z);
      parts[2].position.z = c.z;
    } else if (c.shape === 'beam') {
      parts[0].userData.tele.aim(c.angle); parts[1].userData.tele.aim(c.angle + Math.PI);
      parts[2].rotation.y = -c.angle;
      parts[2].visible = c.t > c.warn;
    } else if (c.shape === 'chain') {
      const a = c.a.p, b = c.b.p, far = Math.hypot(b.x - a.x, b.z - a.z), yaw = Math.atan2(b.x - a.x, b.z - a.z);
      parts[0].children.forEach((link, i, all) => {
        const t = (i + 0.5) / all.length;
        link.position.set(a.x + (b.x - a.x) * t, 1.2 - Math.sin(t * Math.PI) * Math.max(0, 1 - far / c.apart) * 0.8, a.z + (b.z - a.z) * t);
        link.rotation.set(i % 2 ? Math.PI / 2 : 0, yaw + Math.PI / 2, 0, 'YXZ');
        link.material.color.setHex(far > c.apart * 0.75 ? 0xfff2a8 : 0xcfe6ff);
      });
    } else if (c.shape === 'tomb') parts[0].position.set(c.on.p.x, 1.4, c.on.p.z);
    else if (c.shape === 'soak') parts[1].position.y = 16 * (1 - k * k * k);
    else moveEndWarning(c, parts, k);
  }
  const POOL_TINT = { spore: { color: 0x8a5ac8, hot: 0xd8b0ff }, frost: { color: 0x4fa8e8, hot: 0xe0f6ff }, fire: { color: 0xff5a1f, hot: 0xffd27a } };
  const LOW = { color: 0x22c4ff, hot: 0xe4fbff };
  function makeWarning(c, frost) {
    if (c.shape === 'doom') {    // the blast fills the room: the whole floor turns red, with a brighter rim
      const wide = c.wide || 54, deep = c.deep || 36;
      const floor = ground(new THREE.PlaneGeometry(wide, deep), 0xff1408, 0, 0.1);
      const rim = ground(new THREE.RingGeometry(Math.SQRT1_2 * 0.96, Math.SQRT1_2, 4, 1, Math.PI / 4), 0xff3020, 0, 0.11);
      rim.scale.set(wide, deep, 1);
      for (const m of [floor, rim]) { m.position.x = c.x; m.position.z = c.z; m.renderOrder = 1; }
      return [floor, rim];
    }
    const bell = bellWarning(c);
    if (bell) return bell;
    // pale blue on the floor means: jump over it
    const tint = c.low ? LOW : c.shape === 'pool' ? (frost ? FROST : HONEYED) : c.shape === 'stack' ? SHARE : c.shape === 'bomb' ? CARRIED : DANGER;
    const shape = { rings: 'wedges', stings: 'stings', line: 'line', donut: 'donut' }[c.shape] || 'circle';
    const main = telegraphs.make({ ...c, ...tint, shape });
    if (c.shape === 'stack') {
      // four arrows pointing in at whoever is marked
      const outline = new THREE.Shape();
      [[0, 0], [1.1, 1], [0.45, 1], [0.45, 2.1], [-0.45, 2.1], [-0.45, 1], [-1.1, 1]].forEach(([x, y], i) => (i ? outline.lineTo(x, y) : outline.moveTo(x, y)));
      const arrows = Array.from({ length: 4 }, (_, i) => {
        const a = ground(new THREE.ShapeGeometry(outline), 0x25c4ff, 0.95, 0.3);
        a.userData.turn = i * Math.PI / 2;
        a.rotation.z = -Math.PI / 2 - a.userData.turn;     // the tip faces the middle
        a.renderOrder = 2;
        return a;
      });
      return [main, ...arrows];
    }
    if (c.shape === 'fall' || c.shape === 'drop') {   // the lump of comb on its way down
      const lump = c.theme ? solid(new THREE.DodecahedronGeometry(c.r * 0.42), basic(c.theme.lump)) : frost ? solid(new THREE.ConeGeometry(c.r * 0.4, c.r * 1.5, 6), basic(0xbfeaff, 0.9)) : art.makeComb(c.r * 0.55, 1.1);
      if (frost) lump.rotation.x = Math.PI;
      lump.position.set(c.x, 12, c.z);
      const dark = ground(new THREE.CircleGeometry(1, 28), 0x120a16, 0, 0.17);
      dark.position.x = c.x; dark.position.z = c.z;
      return [main, lump, dark];
    }
    return [main];
  }
  // The moment a warned attack lands. Every kind of warning ends in something: the shape flashes, whatever it warned
  // of bursts up all over the ground it covered, and it is heard.
  function covered(c, count) {
    if (c.shape === 'line' || c.shape === 'stings') return telegraphs.inside(c, count);
    const out = [], TAU = Math.PI * 2, gapOf = (a, b) => Math.abs(((a - b) % TAU + TAU * 1.5) % TAU - Math.PI);
    const at = c.on ? c.on.p : c;
    for (let tries = 0; out.length < count && tries < count * 10; tries++) {
      if (c.shape === 'doom' && c.wide) { out.push({ x: c.x + (Math.random() - 0.5) * c.wide, z: c.z + (Math.random() - 0.5) * c.deep }); continue; }
      if (c.shape === 'wall') {
        const x = c.x + (Math.random() - 0.5) * c.half * 2;
        if (Math.abs(x - c.gapX) > c.gap / 2) out.push({ x, z: c.z + (Math.random() - 0.5) * 2.5 });
        continue;
      }
      let a = Math.random() * TAU;
      if (c.shape === 'cone') a = c.angle + (Math.random() - 0.5) * 2 * c.half;
      if (c.shape === 'beam') {
        a = c.angle + (Math.random() < 0.5 ? 0 : Math.PI);
        const d = Math.random() * c.length;
        out.push({ x: c.x + Math.cos(a) * d, z: c.z + Math.sin(a) * d });
        continue;
      }
      const lo = c.inner || 0, hi = c.r || 3, d = Math.sqrt(lo * lo + Math.random() * Math.max(0, hi * hi - lo * lo));
      if (c.shape === 'rings' && Array.from({ length: c.gaps }, (_, i) => c.turn + i * TAU / c.gaps).some(g => gapOf(a, g) < c.gap / 2)) continue;
      const spot = { x: at.x + Math.cos(a) * d, z: at.z + Math.sin(a) * d };
      if (c.safe?.some(s => Math.hypot(spot.x - s.x, spot.z - s.z) < s.r)) continue;
      out.push(spot);
    }
    return out;
  }
  function impact(c, tint) {
    const at = c.on ? c.on.p : c, reach = Math.min(c.r || c.length || 6, 26);
    const wide = c.shape === 'doom' || c.shape === 'wall' || c.shape === 'haven' || c.shape === 'crack' || c.shape === 'knell';
    const count = wide ? 48 : Math.round(Math.max(12, Math.min(40, reach * 3)));
    const places = covered(c.shape === 'knell' ? { ...c, r: 22 } : c, count);
    if (!places.length) return;
    // spikes of it come up out of the ground
    const shards = places.map(() => piece(new THREE.ConeGeometry(0.18, 1.3, 5), Math.random() < 0.35 ? 0xfff0b0 : tint));
    const rise = places.map(() => 0.8 + Math.random() * 1.1);
    animate(0.5, shards, k => shards.forEach((m, i) => {
      const up = Math.sin(Math.min(1, k * 1.25) * Math.PI);
      m.position.set(places[i].x, up * rise[i] - 0.3, places[i].z);
      m.scale.set(1 - k * 0.6, 0.2 + up * rise[i], 1 - k * 0.6);
    }));
    // and pillars of light over part of it
    const lit = places.filter((_, i) => i % 3 === 0).slice(0, 12);
    const pillars = lit.map(s => solid(new THREE.CylinderGeometry(0.28, 0.7, 4.5, 10, 1, true), basic(tint, 0.6, true), s.x, 2.25, s.z));
    animate(0.42, pillars, k => pillars.forEach(m => { m.scale.set(1 - k * 0.7, 0.3 + k, 1 - k * 0.7); m.material.opacity = 0.6 * (1 - k); }));
    // a wave runs out from the middle of anything round; a line is lit from end to end
    if (c.shape === 'line') {
      const streak = solid(new THREE.BoxGeometry(c.length, 0.18, c.width), basic(tint, 0.75, true), c.x + Math.cos(c.angle) * c.length / 2, 0.35, c.z + Math.sin(c.angle) * c.length / 2);
      streak.rotation.y = -c.angle;
      animate(0.35, [streak], k => { streak.material.opacity = 0.75 * (1 - k); streak.scale.set(1, 1 + k * 4, 1 - k * 0.5); });
    } else if (c.shape !== 'wall' && c.shape !== 'beam' && c.shape !== 'chain') {
      const size = Math.max(2.5, Math.min(reach, 22)), ring = ground(new THREE.RingGeometry(0.86, 1, 56), tint, 0.9, 0.3);
      ring.position.x = at.x; ring.position.z = at.z;
      animate(0.45, [ring], k => { const out = 1 - (1 - k) * (1 - k), d = c.inner ? c.inner + (size - c.inner) * out : size * out; ring.scale.setScalar(Math.max(0.1, d)); ring.material.opacity = 0.9 * (1 - k); });
      if (reach < 9) thud(at.x, at.z, tint, Math.min(3.5, reach * 0.65), 0x6a5a4a);
    }
    const far = Math.hypot(at.x - sim.player.x, at.z - sim.player.z), loud = Math.max(0, 1 - far / 45);
    if (loud > 0.05) sound.play(c.shape === 'knell' ? 'toll' : c.shape === 'stack' || c.shape === 'bomb' ? 'crack' : wide ? 'rumble' : 'thud', loud);
  }
  function land(cast, mesh) {
    const frost = cast.frost, tint = cast.tint || (frost ? 0x9fdcff : cast.shape === 'bomb' ? 0xd068ff : cast.shape === 'stack' ? 0x6fe0ff : cast.honey || cast.shape === 'pool' ? 0xffb312 : 0xff7a2a);
    if (mesh) addEffect(0.5, k => mesh.userData.tele.fade(k), () => dispose(mesh));
    // these have no blow of their own to show: their floor simply fades
    if (ENDS_QUIETLY.includes(cast.shape)) return;
    if (cast.shape === 'fall' || cast.shape === 'drop') thud(cast.x, cast.z, tint, Math.min(4, cast.r * 0.8), cast.theme?.lump || (frost ? 0xbfeaff : 0xe8a020));
    impact(cast, tint);
  }
  // The Queen's shockwave: a glowing wall with a burning band under it and a fading one behind.
  function drawShock(s, show) {
    const [wall, edge, band, wake] = show(s, () => {
      const glow = (geo, color, opacity) => {
        const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false,
          side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
        scene.add(m);
        return m;
      };
      const parts = [glow(new THREE.CylinderGeometry(1, 1, 2.6, 96, 1, true), 0xff5a1f, 0.55),
        ground(new THREE.BufferGeometry(), 0xfff2c0, 0.95, 0.24), ground(new THREE.BufferGeometry(), 0xff3b14, 0.75, 0.22),
        ground(new THREE.BufferGeometry(), 0xff9a1f, 0.3, 0.2)];
      parts[0].position.set(s.x, 1.3, s.z);
      for (const m of parts.slice(1)) { m.position.x = s.x; m.position.z = s.z; }
      return parts;
    });
    const d = Math.max(0.5, glide(s, 'd'));
    wall.scale.set(d, 1, d);
    for (const [mesh, inner, outer] of [[edge, d - 0.45, d], [band, d - 1.8, d - 0.45], [wake, d - 6, d - 1.8]]) {
      mesh.geometry.dispose();
      mesh.geometry = new THREE.RingGeometry(Math.max(0.01, inner), Math.max(0.02, outer), 96);
    }
  }
  // The bell's rings: a wall of cold light rolling out, with one way through.
  function drawToll(s, show) {
    const [wall, edge] = show(s, () => {
      const from = Math.PI / 2 - s.gapAt + s.gap / 2;
      // a wave to jump is knee high and bright; one with a way through stands taller
      const a = solid(new THREE.CylinderGeometry(1, 1, s.low ? 0.7 : 1.7, 96, 1, true, from, Math.PI * 2 - s.gap), basic(s.low ? 0x22c4ff : 0x4f7fe0, s.low ? 0.65 : 0.4), s.x, s.low ? 0.4 : 0.9, s.z, scene);
      const b = solid(new THREE.BufferGeometry(), basic(0xbfe0ff, 0.85), s.x, 0.24, s.z, scene);
      b.rotation.x = -Math.PI / 2;
      return [a, b];
    });
    const d = Math.max(0.8, glide(s, 'd'));
    wall.scale.set(d, 1, d);
    edge.geometry.dispose();
    edge.geometry = new THREE.RingGeometry(d - 0.7, d, 96, 1, -s.gapAt + s.gap / 2, Math.PI * 2 - s.gap);
  }
  // Doors of ice across the Belfry's halls.
  const iceDoors = new Map();
  function drawIceDoors(gates, colors = [0x74bdee, 0xdff4ff]) {
    const wanted = new Map(gates.map(g => [g.join(), g]));
    for (const [key, group] of iceDoors) if (!wanted.has(key)) { scene.remove(group); iceDoors.delete(key); }
    for (const [key, [x1, z, x2, z2]] of wanted) {
      if (iceDoors.has(key)) continue;
      const group = new THREE.Group();
      scene.add(group);
      iceDoors.set(key, group);
      // doors stand whichever way their bridge runs
      const length = Math.hypot(x2 - x1, z2 - z);
      for (let d = 0.7; d < length; d += 1.4) {
        const h = 1.6 + Math.random() * 1.4, x = x1 + (x2 - x1) * d / length, dz = z + (z2 - z) * d / length;
        solid(new THREE.ConeGeometry(1.1, h, 5), basic(colors[Math.random() < 0.3 ? 1 : 0], 0.8), x, h / 2, dz, group);
      }
    }
  }
  const doors = [];
  function drawDoors() {
    const shut = sealedBy(sim.monsters), sealed = art.area() === 'hive' ? shut.hive : 0;
    const here = art.area(), hall = here === 'belfry' ? BELFRY.x : DUNGEONS[here]?.halls ? DUNGEONS[here].start.x : null;
    drawIceDoors(hall === null ? [] : shut.gates.filter(g => Math.abs(g[0] - hall) < 300), DUNGEONS[here]?.theme?.door);
    if (hall !== null) {
      const fights = {};
      for (const m of sim.monsters) if (m.area === here && m.fight && m.deadT <= 0) fights[m.def.boss] = m.fight;
      art.setBelfry({ lamp: fights.keeper ? (fights.keeper.casts.some(c => c.shape === 'haven') ? -1 : fights.keeper.lamp) : undefined,
        tolling: !!(fights.wraith?.tolls.length || fights.wraith?.casts.some(c => c.shape === 'knell')),
        // which halls have lost their outer floor
        collapsed: Object.fromEntries(DUNGEONS[here].order.map(k => [k, !!fights[k] && fights[k].edge < BELL_ROOMS[k].far])) });
    }
    [GATE, ENTRY_GATE].forEach(([x1, z1, x2], i) => {
      if (i >= sealed) { if (doors[i]) { doors[i].forEach(g => scene.remove(g)); doors[i] = null; } return; }
      doors[i] ||= Array.from({ length: 10 }, (_, n) => {
        const lump = art.makeComb(1.2, 2);
        lump.position.set(x1 + (x2 - x1) * n / 9, 0, z1);
        return lump;
      });
    });
  }
  function syncWarnings() {
    drawDoors();
    const seen = new Set();
    const show = (key, make) => {
      seen.add(key);
      let parts = warnViews.get(key);
      if (!parts) warnViews.set(key, parts = make());
      return parts;
    };
    for (const m of sim.monsters) {
      const f = m.fight;
      if (!f || m.area !== art.area()) continue;
      for (const c of f.casts) {
        c.theme = DUNGEONS[m.area]?.theme;
        if (c.theme) c.tint = c.theme.impact;
        c.frost = !c.theme && (m.area === 'belfry' || !!m.def.chill);
        const parts = show(c, () => makeWarning(c, c.frost)), now = glide(c, 't', 1), k = Math.max(0, Math.min(1, now / c.total));
        const at = Object.create(c);      // the same cast, with what moves smoothed out
        at.t = now;
        if (c.shape === 'wall') at.z = glide(c, 'z', c.way * c.speed);
        if (c.shape === 'hunt' || c.shape === 'walk' || c.shape === 'orb') { at.x = glide(c, 'x'); at.z = glide(c, 'z'); }
        if (c.shape === 'beam') at.angle = glide(c, 'angle');
        if (!parts.length) continue;
        if (c.shape === 'doom') {   // throbs faster and deeper as the blast nears
          const beat = 0.5 + 0.5 * Math.sin(c.t * (4 + 8 * k));
          parts[0].material.opacity = Math.min(1, c.t * 3) * (0.34 + 0.14 * k + 0.14 * beat);
          parts[1].material.opacity = 0.55 + 0.4 * beat;
          continue;
        }
        moveBellWarning(at, parts, k);
        const tele = parts[0].userData.tele;
        if (!tele) continue;
        if (c.shape === 'haven') for (const p of parts.slice(1)) p.userData.tele.set(k, time);
        tele.set(c.shape === 'bomb' || c.shape === 'stack' ? k : Math.min(0.995, k), time);
        if (c.shape === 'bomb' || c.shape === 'stack') tele.move(c.x, c.z);
        if (c.shape === 'stack') {
          const reach = c.r + 0.3 + Math.abs(Math.sin(c.t * 5)) * 0.9;
          for (const p of parts.slice(1)) p.position.set(c.x + Math.cos(p.userData.turn) * reach, 0.3, c.z + Math.sin(p.userData.turn) * reach);
        }
        if (c.shape === 'fall' || c.shape === 'drop') {
          parts[1].position.y = 12 * (1 - k * k); parts[1].rotation.y = k * 4;
          parts[2].scale.setScalar(c.r * (0.2 + 0.6 * k * k)); parts[2].material.opacity = 0.15 + 0.45 * k * k;
        }
      }
      if (f.shield) {   // a bubble while the helpers hold her up
        const [bubble] = show(f, () => {
          const mesh = new THREE.Mesh(new THREE.SphereGeometry(4, 24, 16), new THREE.MeshBasicMaterial({ color: 0x9fe4ff, transparent: true, opacity: 0.28, depthWrite: false }));
          scene.add(mesh);
          return [mesh];
        });
        bubble.position.set(m.x, 1.8, m.z);
      }
      if (f.shock) drawShock(f.shock, show);
      for (const s of f.tolls || []) drawToll(s, show);
      for (const s of f.stings) {
        const [dart] = show(s, () => {
          const mesh = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.7, 10), new THREE.MeshBasicMaterial({ color: 0x3a2418 }));
          mesh.rotation.set(0, -s.angle, -Math.PI / 2, 'YXZ');
          scene.add(mesh);
          return [mesh];
        });
        const out = s.loose ? 0 : glide(s, 'd');
        dart.position.set(s.x + Math.cos(s.angle) * out, 1.1, s.z + Math.sin(s.angle) * out);
        dart.rotation.y = -s.angle;
      }
      for (const pool of f.pools) show(pool, () => [telegraphs.make({ shape: 'puddle', x: pool.x, z: pool.z, r: pool.r, ...(POOL_TINT[pool.tint] || (m.area === 'belfry' ? FROST : HONEYED)), height: 0.12 })])[0].userData.tele.set(0, time);
      for (const rock of f.rocks) show(rock, () => { const g = art.makeComb(rock.r, 2.4); g.position.set(rock.x, 0, rock.z); return [g]; });
    }
    for (const h of sim.hazards) show(h, () => [telegraphs.make({ shape: 'puddle', x: h.x, z: h.z, r: h.r, ...POOL_TINT.spore, strength: 0.6, height: 0.12 })])[0].userData.tele.set(0, time);
    for (const [key, parts] of warnViews) {
      if (seen.has(key)) continue;
      // an attack that ran its course lands; one that was called off just vanishes
      // (online the last news of a wind-up can be a moment short of its end, so a little slack is given)
      const done = !!key.shape && !!key.total && key.t >= key.total - 0.3, landed = done && !!parts[0]?.userData.tele;
      if (done) land(key, landed ? parts[0] : null);
      if (key.honey && done) splashHoney(key);
      for (const p of parts.slice(landed ? 1 : 0)) {
        scene.remove(p);
        p.traverse(o => o.geometry?.dispose());
        if (p.userData.tele) p.material.dispose();
      }
      warnViews.delete(key);
    }
  }

  let rushing = null;
  const zoneViews = new Map();  let petView = null, twinView = null, spinT = 0, ghost = false;
  function syncEffects(time, dt) {
    syncOrbs(time);
    const zones = casters().flatMap(s => s.zones);
    for (const s of casters()) for (const zone of s.zones) {
      if (zoneViews.has(zone)) continue;
      staged(faded(s) ? others : scene, () => {
        const disc = zone.trap ? flatRing(zone.x, zone.z, 0.5, 1.1, zone.color, 0.9)
          : telegraphs.make({ shape: 'circle', x: zone.x, z: zone.z, r: zone.r, color: zone.color, hot: 0xffffff, strength: 0.6, height: 0.13 });
        stage.add(disc);
        zoneViews.set(zone, disc);
      });
    }
    // ground that moves with its caster is drawn where they are drawn, not where the rules last put it
    const owners = new Map(casters().flatMap(s => s.zones.map(zone => [zone, s.player])));
    for (const [zone, disc] of zoneViews) {
      if (!zones.includes(zone)) { dispose(disc); zoneViews.delete(zone); continue; }
      const at = zone.follow ? owners.get(zone) : zone;
      if (!zone.trap) { disc.userData.tele.set(0, time); disc.userData.tele.move(at.x, at.z); }
      else { disc.position.x = zone.x; disc.position.z = zone.z; }
    }
    const pet = sim.player.pet;
    if (petView && petView.userData.type !== pet?.type) { scene.remove(petView); petView = null; }
    if (pet) {
      if (!petView) { petView = art.makePet(pet.type); petView.userData.type = pet.type; }
      walkPet(petView, pet, sim.player);
      art.animatePet(petView, time, pet);
    }
    // the second imp, a little smaller, keeps to the other side of you
    const twin = pet && sim.player.twin;
    if (twinView && !twin) { scene.remove(twinView); twinView = null; }
    if (twin) {
      if (!twinView) { twinView = art.makePet(twin.type); twinView.scale.multiplyScalar(0.85); }
      walkPet(twinView, twin, { x: sim.player.x + 1.9, z: sim.player.z + 0.8 });
      art.animatePet(twinView, time + 0.4, twin);
    }
    if (!hero) return;
    if (spinT > 0) { spinT = Math.max(0, spinT - dt); hero.rotation.y += spinT / 0.5 * Math.PI * 4; }
    const hidden = sim.player.stealth > 0;
    if (hidden === ghost && hero.userData.ghost === hidden) return;
    ghost = hero.userData.ghost = hidden;
    hero.traverse(o => {
      if (!o.isMesh) return;
      o.userData.solid ||= o.material;
      const faded = m => Object.assign(m.clone(), { transparent: true, opacity: 0.3 });
      o.material = !hidden ? o.userData.solid : Array.isArray(o.userData.solid) ? o.userData.solid.map(faded) : faded(o.userData.solid);
    });
  }

  // Epic and legendary finds stand in a pillar of light, seen across the field. It stays a few seconds even when
  // your pet has already snatched the piece up, so you always see that something fell.
  const BEAMS = { epic: { tall: 7, wide: 0.42, strong: 0.85 }, legendary: { tall: 12, wide: 0.7, strong: 1 } };
  const BEAM_STAYS = 4;      // seconds, at least
  function beamFor(rarity) {
    const kind = BEAMS[rarity];
    if (!kind) return null;
    const group = new THREE.Group(), parts = [];
    for (const [width, strength, white] of [[kind.wide, 0.55, 0], [kind.wide * 0.28, 1, 0.6]]) {
      const material = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        uniforms: { colour: { value: new THREE.Color(RARITY_COLOR[rarity]).lerp(new THREE.Color(0xffffff), white) }, strength: { value: strength * kind.strong }, time: { value: 0 } },
        vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: 'uniform vec3 colour; uniform float strength, time; varying vec2 at; void main() { float up = pow(1.0 - at.y, 1.4), run = 0.8 + 0.2 * sin(at.y * 26.0 - time * 5.0); gl_FragColor = vec4(colour, up * run * strength); }',
      });
      const geometry = new THREE.CylinderGeometry(width * 0.6, width, kind.tall, 16, 1, true).translate(0, kind.tall / 2, 0);
      const part = new THREE.Mesh(geometry, material);
      group.add(part);
      parts.push({ part, strength: strength * kind.strong });
    }
    const halo = flatRing(0, 0, kind.wide * 1.6, kind.wide * 2.3, RARITY_COLOR[rarity], 0.7);
    halo.position.set(0, 0.08, 0);
    group.add(halo);
    return { group, parts, halo, age: 0, at: null };
  }
  function shine(beam, time, fade) {
    for (const { part, strength } of beam.parts) { part.material.uniforms.time.value = time; part.material.uniforms.strength.value = strength * fade; }
    beam.halo.scale.setScalar(1 + Math.sin(time * 4) * 0.12);
    beam.halo.material.opacity = 0.7 * fade;
  }
  function dropBeam(beam) {
    scene.remove(beam.group);
    for (const { part } of beam.parts) { part.geometry.dispose(); part.material.dispose(); }
    dispose(beam.halo);
  }
  const fading = new Set();      // beams whose piece has already been taken

  function syncLoot(time) {
    const step = Math.min(0.1, Math.max(0, time - (syncLoot.at ?? time)));
    syncLoot.at = time;
    for (const beam of fading) {
      beam.age += step;
      shine(beam, time, Math.min(1, (BEAM_STAYS - beam.age) / 1));
      if (beam.age >= BEAM_STAYS || Math.hypot(beam.group.position.x - sim.player.x, beam.group.position.z - sim.player.z) > 60) { dropBeam(beam); fading.delete(beam); }
    }
    const near = watch.on ? null : sim.nearestDrop(), from = watch.on ? watch.focus : sim.player;
    const live = new Set();
    for (const d of sim.drops) {
      live.add(d.id);
      let v = lootViews.get(d.id);
      if (!v) {
        const model = new THREE.Group();
        mesh(ball(0.35, 0), RARITY_COLOR[d.item.rarity], 0, 0, 0, model);
        const glow = flatRing(0, 0, 0.45, 0.62, RARITY_COLOR[d.item.rarity], 0.8);
        model.add(glow);
        glow.position.set(0, -0.3, 0);
        model.position.set(d.x, 0.45, d.z);
        scene.add(model);
        v = { model, glow, label: element('loot ' + d.item.rarity), beam: beamFor(d.item.rarity) };
        if (v.beam) { v.beam.group.position.set(d.x, 0, d.z); scene.add(v.beam.group); }
        lootViews.set(d.id, v);
      }
      v.model.children[0].position.y = Math.sin(time * 3 + d.id) * 0.12 + 0.1;
      v.model.children[0].rotation.y = time * 1.5;
      if (v.beam) { v.beam.age += step; shine(v.beam, time, 1); }
      const s = project(d.x, 1.1, d.z);
      v.label.style.display = s.visible && Math.hypot(d.x - from.x, d.z - from.z) < 42 ? '' : 'none';
      v.label.textContent = (d === near ? `[${KEYS.label('f')}] ` : '') + d.item.name;
      v.label.classList.toggle('near', d === near);
      place(v.label, s);
    }
    for (const [id, v] of lootViews) {
      if (!live.has(id)) removeLoot(id, v);
    }
  }
  function removeLoot(id, v) {
    scene.remove(v.model);
    dispose(v.glow);
    v.model.children[0]?.geometry.dispose();
    v.label.remove();
    if (v.beam) { if (v.beam.age < BEAM_STAYS) fading.add(v.beam); else dropBeam(v.beam); }
    lootViews.delete(id);
  }

  // A second small view that shows your character inside the equipment screen.
  const portrait = document.createElement('canvas');
  const dollRenderer = new THREE.WebGLRenderer({ canvas: portrait, antialias: true, alpha: true });
  dollRenderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  dollRenderer.setSize(200, 360, false);
  const dollScene = new THREE.Scene();
  dollScene.add(new THREE.HemisphereLight(0xfff6e4, 0x7d8a96, 1.7));
  const dollLight = new THREE.DirectionalLight(0xffe2ac, 1.4);
  dollLight.position.set(3, 6, 6);
  dollScene.add(dollLight);
  const dollArt = createArt(THREE, dollScene, assets);
  const dollCamera = new THREE.PerspectiveCamera(30, 200 / 360, 0.1, 50);
  dollCamera.position.set(0, 2.4, 9);
  dollCamera.lookAt(0, 1.6, 0);
  let doll = null, dollKey = null;
  function drawPortrait(time) {
    if (wornKey !== dollKey) {
      dollKey = wornKey;
      if (doll) dollScene.remove(doll);
      doll = dollArt.makeHero(sim.character.classId, JSON.parse(lastWorn), sim.character.look);
    }
    doll.rotation.y = Math.sin(time * 0.8) * 0.5;
    dollArt.animateHero(doll, time, false, false);
    dollRenderer.render(dollScene, dollCamera);
  }

  // A creature's likeness for the bestiary: the same model as in the world, photographed once.
  const shots = new Map(), studio = new THREE.Scene();
  let studioRenderer = null;
  studio.add(new THREE.HemisphereLight(0xfff2dc, 0x40584a, 1.8));
  const studioSun = new THREE.DirectionalLight(0xffe2ac, 1.8);
  studioSun.position.set(3, 6, 6);
  studio.add(studioSun);
  const studioCamera = new THREE.PerspectiveCamera(30, 1, 0.1, 200);
  function shot(page) {
    if (shots.has(page.id)) return shots.get(page.id);
    studioRenderer ||= new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    studioRenderer.setSize(256, 256);
    const def = MONSTERS[page.type], model = dollArt.makeMonster({ id: 6, type: page.type, def, champion: page.champion, ranged: def.ranged });
    studio.add(model);
    model.rotation.y = 0.5;
    dollArt.animateMonster(model, 0.4, false, {});
    model.updateMatrixWorld(true);
    const box = new THREE.Box3();
    model.traverse(o => { if (o.isMesh && o.visible) { if (o.isSkinnedMesh) { o.computeBoundingBox(); box.union(o.boundingBox.clone().applyMatrix4(o.matrixWorld)); } else box.expandByObject(o); } });
    const size = box.getSize(new THREE.Vector3()), middle = box.getCenter(new THREE.Vector3());
    const far = Math.max(size.x, size.y, size.z * 0.8) * 2.05;
    studioCamera.position.set(middle.x, middle.y + far * 0.22, middle.z + far);
    studioCamera.lookAt(middle);
    studioRenderer.render(studio, studioCamera);
    studio.remove(model);
    shots.set(page.id, studioRenderer.domElement.toDataURL());
    return shots.get(page.id);
  }

  const hud = createHud({
    party: () => sim && (mirror ? mirror.party() : localParty()),
    portrait,
    shot,
    picture: () => art.picture(),
    getSim: () => sim,
    settings,
    onSettings: () => { applyQuality(); sound.level(); },
    onChangeClass: () => showSelect(),
  });

  const sound = createSound(settings);

  function handleEvent(ev, ally) {
    if (ally && watch.on && watch.handle(ev, ally)) return;
    sound.event(ev, sim.player, !!ally && !watch.on);
    const dim = !!ally && !watch.on;
    // you only see your own numbers; what others give you lands on your own spot and still shows
    if (dim && ev.type === 'float' && !(ev.x === sim.player.x && ev.z === sim.player.z)) return;
    staged(dim ? others : scene, () => react(ev, ally, dim ? otherFx : spellFx));
  }
  const floating = new Set();     // where the pop-ups of a fight are now, on the screen
  // places to try, in widths across and pixels up
  const FLOAT_SPOTS = [[0, 0], [0, -26], [1, -10], [-1, -10], [0, -52], [1, -38], [-1, -38], [1.9, 0], [-1.9, 0], [0, -78], [1.9, -30], [-1.9, -30]];
  function react(ev, ally, fx) {    if (ev.type === 'float') {
      const e = element('float');
      e.textContent = ev.text;
      e.style.color = ev.color;
      // each takes a free place beside or above those already showing, and keeps it as they all rise
      const wide = String(ev.text).length * 11 + 14, from = project(ev.x, 2.4, ev.z);
      const free = ([dx, dy]) => [...floating].every(o => Math.abs(o.x - from.x - dx * wide) >= (o.wide + wide) / 2 || Math.abs(o.y - from.y - dy) >= 24);
      const [dx, dy] = FLOAT_SPOTS.find(free) || [Math.random() * 3 - 1.5, -Math.random() * 80];
      const at = { x: from.x + dx * wide, y: from.y + dy, wide };
      floating.add(at);
      addEffect(1, k => {
        const s = project(ev.x, 2.4, ev.z);
        at.x = s.x + dx * wide; at.y = s.y + dy - k * 45;
        e.style.transform = `translate(${at.x}px, ${at.y}px) translate(-50%,-50%)`;
        e.style.opacity = 1 - k * k;
      }, () => { floating.delete(at); e.remove(); });
    } else if (ev.type === 'ring') {
      const r = flatRing(ev.x, ev.z, 0.78, 1, ev.color, 0.9);
      addEffect(0.5, k => { r.scale.setScalar(ev.radius * (0.3 + 0.7 * k)); r.material.opacity = 0.9 * (1 - k); },
        () => dispose(r));
    } else if (ev.type === 'spin') {
      if (!ally) spinT = 0.5;
    } else if (ev.type === 'swing') {
      fx.swipe(ev);
    } else if (ev.type === 'bolt') {
      fx.bolt(ev);
    } else if (ev.type === 'petblow') {
      const reaver = ev.pet === 'reaver';
      spellFx.swipe({ x: ev.x, z: ev.z, from: ev.from, heavy: reaver, classId: 'warrior', turn: false });
      spellFx.impact(reaver ? 'fire' : 'shadow', { x: ev.x, z: ev.z }, ev.big ? 1.8 : reaver ? 0.8 : 0.55);
      const far = Math.hypot(ev.x - sim.player.x, ev.z - sim.player.z);
      if (far < 30) sound.play(ev.big ? 'rumble' : 'thud', (1 - far / 30) * (reaver ? 0.9 : 0.6));
    } else if (ev.type === 'land') {
      fx.land(ev);
    } else if (ev.type === 'cast') {
      fx.cast(ev);
      if (ev.hop && !ally) rushing = { from: ev.from, start: time, height: ev.hop };
    } else if (ev.type === 'hit') {
      const view = views[sim.monsters.findIndex(m => m.id === ev.id)];
      if (view) { view.userData.hitAt = time; view.userData.hitSize = ev.crit ? 1.7 : 1; }
    } else if (ev.type === 'fall') {
      // a ring on the ground shows where it will hit
      const mark = telegraphs.make({ shape: 'circle', x: ev.x, z: ev.z, r: ev.radius, color: ev.color, hot: 0xffffff, strength: 0.75 });
      stage.add(mark);
      const drop = { ...ev, from: ev.from || { x: (ally?.bot.sim || sim).player.x, z: (ally?.bot.sim || sim).player.z } };
      const placed = { x: mark.position.x, z: mark.position.z };
      addEffect(ev.time, k => {
        mark.userData.tele.set(k, time);
        if (!ev.aim || ev.aim.deadT > 0) return;        // what it is aimed at has moved: so does the blow
        drop.x = ev.aim.x; drop.z = ev.aim.z;
        mark.position.x = placed.x + drop.x - ev.x; mark.position.z = placed.z + drop.z - ev.z;
      }, () => addEffect(0.4, k => mark.userData.tele.fade(k), () => dispose(mark)));
      (SPELL_LOOKS[ev.id] || plainDrop)(drop);
    } else if (ev.type === 'wave') {
      // one tick of a ground spell: whatever falls, lands as the damage does
      if (ev.time) SPELL_LOOKS[ev.id]?.({ ...ev, lingering: true });
      const who = (ally?.bot.sim || sim).player;
      after(ev.time, () => fx.tick({ ...ev, who }));
    } else if (ev.type === 'chunks') {
      chunks(ev);
    } else if (ev.type === 'open') {
      hud.openNpc(ev.npc, ev.talk);
    } else if (ev.type === 'travel') {
      keys.clear();
      hud.closeAll();
      hud.loading(ev.to);
      const travelling = sim;
      const landed = () => {
        if (sim !== travelling) return;
        if (sim.online && sim.player.travel) return void setTimeout(landed, 100);      // the server has not moved you yet
        sim.arrive(); rig.yaw = sim.player.face; showArea(sim.area()); regroup(); prepare();
        requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(hud.loaded)));
      };
      setTimeout(landed, 1900);
    } else if (ev.type === 'summons') {
      if (!ally) hud.summons(ev);
    } else if (ev.type === 'steep') {
      if (!ally) hud.steep(ev.late);
    } else if (ev.type === 'unparty') {
      // through a way home: the bots stay behind (online, the server sees to it)
      wantsBots = false;
      if (group && !mirror) for (const bot of [...group.bots]) group.remove(bot);
    } else if (ev.type === 'queue') {
      wantsBots = ev.bots;
    } else if (ev.type === 'msg') {
      hud.message(ev.text, ev.rarity);
    } else if (ev.type === 'banner') {
      if (!ev.quest) spellFx.levelUp(sim.player);
      hud.banner(ev.text, ev.detail, !ev.quest);
    } else if (ev.type === 'saved') {
      hud.refresh();
      keepSoon();
    }
  }

  // Hunting is saved a moment after it happens, and again as the page closes.
  let keeping = 0;
  const keepSoon = () => { keeping ||= setTimeout(() => { keeping = 0; Account.keep(); }, 2000); };
  addEventListener('beforeunload', () => Account.keep());

  // ---- weight in the way people move: leaning into a run, banking into turns, dust underfoot ----
  const puffGeo = new THREE.IcosahedronGeometry(1, 1);
  function puff(x, z, size) {
    const m = new THREE.Mesh(puffGeo, new THREE.MeshBasicMaterial({ color: 0xf2ead8, transparent: true, opacity: 0.5, depthWrite: false }));
    scene.add(m);
    const dx = (Math.random() - 0.5) * 0.6, dz = (Math.random() - 0.5) * 0.6;
    addEffect(0.45, k => {
      m.position.set(x + dx * k, 0.08 + k * 0.35, z + dz * k);
      m.scale.setScalar(size * (0.5 + k));
      m.material.opacity = 0.5 * (1 - k);
    }, () => { scene.remove(m); m.material.dispose(); });
  }
  // how high off the ground a jumping figure is
  const hop = p => { const k = 1 - (p.jump || 0) / JUMP_TIME; return p.jump > 0 ? 4 * k * (1 - k) * 1.7 : 0; };
  function weigh(figure, p, moving, dt) {
    const w = figure.userData.weight ||= { lean: 0, bank: 0, face: figure.rotation.y, dust: 0, dashing: false };
    const ease = 1 - Math.exp(-10 * dt), dead = p.deadT > 0, turned = Math.atan2(Math.sin(figure.rotation.y - w.face), Math.cos(figure.rotation.y - w.face));
    w.face = figure.rotation.y;
    w.lean += ((p.dash ? 0.65 : moving ? 0.15 : 0) - w.lean) * ease;
    w.bank += ((moving ? clamp(-turned / Math.max(dt, 0.001) * 0.035, -0.22, 0.22) : 0) - w.bank) * ease;
    figure.rotation.order = 'YXZ';          // lean and bank are the figure's own, whichever way it faces
    figure.rotation.x = dead ? 0 : w.lean;
    figure.rotation.z = dead ? Math.PI / 2 : w.bank;
    // the shade on the ground stays flat however the figure leans, or its square edges show
    w.shade ??= figure.children.find(o => o.userData.shade);
    w.shade?.quaternion.copy(figure.quaternion).invert();
    if (w.shade) w.shade.position.y = (w.shadeAt ??= w.shade.position.y) - figure.position.y / figure.scale.y;     // it stays on the ground under a jump
    if (p.dash && !w.dashing) for (let i = 0; i < 5; i++) puff(p.x, p.z, 0.28);
    w.dashing = !!p.dash;
    if (moving && !dead && (w.dust -= dt) <= 0) { w.dust = 0.2; puff(p.x - Math.sin(p.face) * 0.35, p.z - Math.cos(p.face) * 0.35, 0.09); }
  }

  // ---- your group ----
  // Bots that joined through the dungeon queue. They leave when you leave the dungeon.
  let group = null, book = null, wantsBots = false, world = null;
  const allyViews = new Map();
  let mirror = null;      // your copy of a server's world, when playing online
  // the party screen, when the party lives in this game
  function localParty() {
    if (!group || !book) return null;
    const full = group.bots.length + book.pending.length >= PARTY_SIZE - 1;
    return {
      myId: Account.id(),
      members: group.bots.map(b => ({ name: b.name, classId: b.classId, note: b.queued ? 'from the dungeon queue' : 'bot', kick: () => book.kick(b.name) })),
      pending: book.pending.map(p => p.who.name),
      online: ADVENTURERS.filter(a => !group.bots.some(b => b.name === a.name) && !book.pending.some(p => p.who === a))
        .map(a => ({ name: a.name, classId: a.classId, note: `${a.id} · bot`, invite: () => book.invite(a.id) })),
      full, invite: who => book.invite(who), invitation: null, leave: null, frames: group.bots,
    };
  }
  // After every journey: the party comes along, and a dungeon queue fills its empty places.
  let dungeonNow = null;
  function regroup() {
    if (!group || mirror) return;
    const dungeon = DUNGEONS[sim.area()] || null;
    if (dungeon !== dungeonNow) {
      // those the queue found go their own way; friends gear up again for where you are now
      const staying = group.bots.filter(b => !b.queued);
      for (const bot of [...group.bots]) group.remove(bot);
      group.setDungeon(dungeonNow = dungeon);
      for (const bot of staying) group.add(bot.classId, bot.name);
    }
    if (dungeon && wantsBots) {
      wantsBots = false;
      group.fill();
      if (group.bots.length) hud.message(`Your group: ${group.bots.map(b => `${b.name} the ${CLASSES[b.classId].name}`).join(', ')}.`);
    }
    group.regroupAt();
  }
  function disband() {
    group?.leave();
    group = null; book = null; dungeonNow = null; mirror = null;
    dropAllyViews(() => true);
  }
  function dropAllyViews(gone) {
    for (const [bot, v] of allyViews) {
      if (!gone(bot)) continue;
      scene.remove(v.model); v.plate.remove();
      allyViews.delete(bot);
    }
  }
  function updateGroup(dt) {
    if (!group) return;
    book?.update(dt);
    group.update(dt);
    for (const bot of group.bots) {
      for (const ev of bot.sim.events.splice(0)) if (!['msg', 'saved', 'open', 'travel', 'banner', 'queue', 'unparty', 'steep', 'summons'].includes(ev.type)) handleEvent(ev, { bot });
    }
  }
  function drawGroup() {
    const there = new Set(group?.bots);
    dropAllyViews(bot => !there.has(bot));
    for (const bot of group?.bots || []) {
      const p = bot.sim.player;
      let v = allyViews.get(bot);
      // new gear, new figure
      const wears = bot.classId + JSON.stringify(Object.values(bot.sim.character.equip).map(i => i.id + ':' + i.name));
      if (v && v.wears !== wears) { scene.remove(v.model); v.plate.remove(); v = null; }
      if (!v) {
        v = { model: art.makeHero(bot.classId, wornBy(bot.sim.character), bot.sim.character.look), plate: element('plate ally'), x: p.x, z: p.z, wears };
        v.plate.innerHTML = '<span></span><div><b style="background:#5ad06a"></b></div>';
        v.plate.firstChild.textContent = bot.name;
        v.plate.firstChild.style.color = bot.mate === false ? '#fff' : '#9fe8ff';
        allyViews.set(bot, v);
      }
      const moving = Math.hypot(p.x - v.x, p.z - v.z) > 0.01;
      v.x = p.x; v.z = p.z;
      v.model.position.set(p.x, hop(p), p.z);
      v.model.rotation.y = art.turn(v.model, p.face);
      weigh(v.model, p, moving, frameTime);
      art.animateHero(v.model, time, moving, !!p.casting, p);
      const s = project(p.x, 2.5, p.z);
      v.plate.style.display = s.visible ? '' : 'none';
      place(v.plate, s);
      v.plate.querySelector('b').style.width = 100 * Math.max(0, p.hp) / bot.sim.stats().maxHp + '%';
    }
  }

  // ---- name plates over townsfolk: who gives quests, and which trainer is yours ----
  const townPlates = NPCS.map(npc => {
    const plate = element('plate npc');
    plate.style.display = 'none';
    return { npc, plate, text: null };
  });
  // The two ways home after a dungeon's last boss say which is which.
  const exitPlates = PORTALS.filter(k => k.exit).map(k => {
    const plate = element('plate exit');
    plate.innerHTML = `<span>${k.name}<small>${k.to === 'town' ? 'Tyra Town' : k.title}</small></span>`;
    plate.style.display = 'none';
    return { k, plate };
  });
  function drawExitPlates() {
    for (const { k, plate } of exitPlates) {
      const open = !!sim && !watch.on && sim.area() === k.area && portalOpen(k, sim.monsters);
      const s = open && project(k.x, 4.1, k.z);
      plate.style.display = s && s.visible ? '' : 'none';
      if (s && s.visible) place(plate, s);
    }
  }
  let trainerRing = null;
  function drawTownPlates() {
    drawExitPlates();
    const inTown = sim && !watch.on && sim.area() === 'town', mine = sim && myTrainer(sim.character.classId);
    if (inTown && !trainerRing) { trainerRing = flatRing(0, 0, 0.82, 1, 0xffd34a, 0.85); trainerRing.scale.setScalar(1.6); }
    if (trainerRing) {
      trainerRing.visible = !!inTown;
      if (inTown) { trainerRing.position.x = mine.x; trainerRing.position.z = mine.z; trainerRing.scale.setScalar(1.6 + Math.sin(time * 3) * 0.12); }
    }
    for (const entry of townPlates) {
      const { npc, plate } = entry;
      const here = !!sim && !watch.on && sim.area() === (npc.area || 'town');
      const mark = here ? sim.log.mark(npc.id) : null, own = npc === mine;
      const text = !here ? '' : (mark ? `<em>${mark}</em>` : '') + (own ? `<span class="own">\u2605 ${npc.name}<small>Your trainer</small></span>`
        : `<span>${npc.name}<small>${npc.title}</small></span>`);
      if (text !== entry.text) plate.innerHTML = entry.text = text;
      const s = here && project(npc.x, 2.7, npc.z);
      const near = here && (mark || own || dist(sim.player, npc) < 14);
      plate.style.display = s && s.visible && near ? '' : 'none';
      if (s && s.visible && near) place(plate, s);
    }
  }
  // ---- testing tools ----
  // dev/watch.js (only loaded on your own computer, never part of the live game) can take over the screen.
  const watch = window.createWatch?.({
    THREE, scene, art, spellFx, element, place, project, addEffect, wornBy, handleEvent, dispose,
    time: () => time,
    enter(lead) {
      clearViews();
      if (hero) scene.remove(hero);
      hero = null; wornKey = null; shown = null; draft = null; sim = lead;
      $('picker').hidden = true;
      $('hud').hidden = true;
    },
    leave() {
      for (const [, disc] of zoneViews) dispose(disc);
      for (const [, parts] of orbViews) parts.forEach(dispose);
      zoneViews.clear(); orbViews.clear();
    },
    exit: () => showSelect(),
  }) || { on: false, stop() {} };
  // ---- input ----
  // Camera distance: 1 is the default, the mouse wheel moves it closer or farther.
  let zoom = 1;
  addEventListener('wheel', e => {
    if (behind() && e.target === renderer.domElement) return rig.zoom(e.deltaY);
    if (sim && e.target === renderer.domElement) zoom = clamp(zoom * (e.deltaY > 0 ? 1.08 : 1 / 1.08), watch.on ? 0.45 : 0.65, 1.3);
  }, { passive: true });
  const keys = new Set();
  const ray = new THREE.Raycaster();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  let mouse = { x: 0, y: 0 };

  function pointerRay() {
    ray.setFromCamera({ x: mouse.x / innerWidth * 2 - 1, y: -mouse.y / innerHeight * 2 + 1 }, camera);
  }
  // Mouse look: behind your character the mouse is locked to the game, and you aim with a crosshair in place of the
  // cursor. An open window, the chat or a held Alt gives the cursor back.
  const aim = () => ({ x: innerWidth / 2, y: innerHeight * 0.38 });
  const crosshair = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'aim', hidden: true }));
  const lockHint = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'lockhint', hidden: true, textContent: 'Click to look around with the mouse. Hold Alt for the cursor.' }));
  let freed = false, wasFree = false;
  const wantsMouse = () => behind() && !freed && $('picker').hidden && !hud.openPanel() && !$('lost') && !document.activeElement?.matches?.('input, textarea, select');
  function syncMouse() {
    const wanted = wantsMouse();
    rig.want(wanted);
    crosshair.hidden = !rig.locked();
    lockHint.hidden = !wanted || rig.locked();
  }
  addEventListener('keydown', e => { if (e.key === 'Alt' && behind()) { e.preventDefault(); freed = true; } });
  addEventListener('keyup', e => { if (e.key === 'Alt' && behind()) { e.preventDefault(); freed = false; } });
  addEventListener('blur', () => { freed = false; });
  renderer.domElement.addEventListener('pointerdown', e => {
    if (e.button > 2) return;
    wasFree = !rig.locked();
    if (wasFree && wantsMouse()) rig.lock();
  });
  // The monster under the crosshair, or failing that the nearest one close to it.
  function nearAim(alive, at = aim()) {
    const v = new THREE.Vector3();
    let best = null, reach = 70;
    for (const view of alive) {
      view.getWorldPosition(v).y += 0.8;
      v.project(camera);
      const off = Math.hypot((v.x + 1) / 2 * innerWidth - at.x, (1 - v.y) / 2 * innerHeight - at.y);
      if (v.z < 1 && off < reach) { best = view; reach = off; }
    }
    return best;
  }
  // Clicking picks a monster or talks to someone close by. Moving is on the keyboard only.
  // With the cursor free, a press that turns into a drag moves the camera instead.
  renderer.domElement.addEventListener('pointerup', e => {
    if (!sim || watch.on || e.button > (behind() ? 2 : 0)) return;
    const locked = rig.locked(), grabbing = locked && wasFree;     // this click took hold of the mouse
    if (locked ? rig.combo || e.button !== 0 : rig.dragged) return;
    mouse = locked && !grabbing ? aim() : { x: e.clientX, y: e.clientY };
    if (aiming !== null && !grabbing) {
      const slot = aiming, aimed = sim.skillInfo(sim.character.bar[slot]).sk, spot = e.button === 0 && aimSpot(aimed.aimed ? aimed.base : aimed.range);
      stopAiming();
      if (spot) sim.cast(slot, true, spot.x, spot.z);
      return;
    }
    pointerRay();
    const alive = views.filter((v, i) => v && v?.visible && sim.monsters[i].deadT <= 0);
    const hit = ray.intersectObjects(alive, true).find(h => h.object.userData.monsterId !== undefined);
    const person = ray.intersectObjects(art.npcViews(), true)[0];
    const npc = person && NPCS.find(n => n.id === person.object.userData.npcId);
    // a near miss counts, with the crosshair or the cursor
    const found = hit ? hit.object : npc ? null : nearAim(alive, mouse);
    if (found) return sim.setTarget(sim.monsters[found.userData.monsterId]);
    if (grabbing) return;      // otherwise that click only takes the mouse
    if (npc && dist(sim.player, npc) <= INTERACT_RANGE) sim.interact(npc);
    else { hunted = null; sim.setTarget(null); }
  });
  // ---- aiming area spells, top down ----
  // The spell's circle follows the mouse; a click casts it there. Esc, a right click or the same key puts it away.
  let aiming = null;        // the hotbar slot being aimed
  const aimPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const ringOf = (inner, opacity) => {
    const mesh = new THREE.Mesh(new THREE.RingGeometry(inner, 1, 64), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity, depthWrite: false, depthTest: false, side: THREE.DoubleSide }));
    mesh.rotation.x = -Math.PI / 2;
    mesh.renderOrder = 5;
    mesh.visible = false;
    scene.add(mesh);
    return mesh;
  };
  const aimRing = ringOf(0.93, 0.95), aimFill = ringOf(0, 0.2), reachRing = ringOf(0.992, 0.35);
  function stopAiming() { aiming = null; }
  // where the mouse points on the ground, brought back within the spell's reach
  function aimSpot(range) {
    pointerRay();
    const at = ray.ray.intersectPlane(aimPlane, new THREE.Vector3());
    if (!at) return null;
    const p = sim.player, far = Math.hypot(at.x - p.x, at.z - p.z), k = far > range ? range / far : 1;
    return { x: p.x + (at.x - p.x) * k, z: p.z + (at.z - p.z) * k };
  }
  // Where a movement skill goes when it follows the mouse: the spot under the cursor from above, and from behind
  // straight out along the camera.
  function pointedAt() {
    if (behind()) {
      const way = camera.getWorldDirection(new THREE.Vector3()), long = Math.hypot(way.x, way.z);
      return long > 0.01 ? { x: sim.player.x + way.x / long * 100, z: sim.player.z + way.z / long * 100 } : null;
    }
    pointerRay();
    return ray.ray.intersectPlane(aimPlane, new THREE.Vector3());
  }
  function slotPressed(slot) {
    const id = sim.character.bar[slot];
    if (!id) return;
    const info = sim.skillInfo(id);
    chase = null;
    // a leap goes to the spot aimed at: under the crosshair from behind, a clicked circle from above
    if (info.sk.aimed && behind()) {
      stopAiming();
      mouse = rig.locked() ? aim() : mouse;
      const spot = aimSpot(info.sk.base) || pointedAt();
      return sim.cast(slot, true, spot?.x, spot?.z);
    }
    if (info.sk.aimed && info.rank) { aiming = aiming === slot ? null : slot; return; }
    if (settings.mouseMoves && info.sk.kind === 'blink') {
      stopAiming();
      const spot = pointedAt();
      return sim.cast(slot, true, spot?.x, spot?.z);
    }
    if (behind() || !info.sk.atTarget || !info.rank) {
      stopAiming();
      const far = settings.approach && sim.farFrom(slot);
      if (far) { chase = { slot, m: far, at: null, stuck: 0 }; return; }
      return sim.cast(slot, true);
    }
    aiming = aiming === slot ? null : slot;
  }
  pressSlot = slot => slotPressed(slot);
  // ---- running into range (an option) ----
  // You run at your target until the spell reaches, then it is cast. Any step of your own calls it off.
  let chase = null;
  function approach(own, dt) {
    const p = sim.player, { slot, m } = chase, id = sim.character.bar[slot];
    if (own || !id || !settings.approach || p.target !== m || m.deadT > 0 || p.deadT > 0 || p.travel || p.rooted > 0 || p.casting) { chase = null; return own; }
    if (sim.inReach(m, sim.skillInfo(id).sk.range)) {
      if (p.gcd > 0) return null;          // stand and wait out the last spell
      chase = null;
      sim.setDir(null);
      sim.cast(slot, true);
      return null;
    }
    // something in the way: give up rather than run on the spot
    const moved = chase.at ? Math.hypot(p.x - chase.at.x, p.z - chase.at.z) : 1;
    chase.stuck = moved < sim.runSpeed() * dt * 0.3 ? chase.stuck + dt : 0;
    chase.at = { x: p.x, z: p.z };
    if (chase.stuck > 0.6) { chase = null; return null; }
    p.face = Math.atan2(m.x - p.x, m.z - p.z);
    return { x: Math.sin(p.face), z: Math.cos(p.face) };
  }
  // ---- on to the next of the pack (an option) ----
  // Your target dies: the nearest one still standing in its group is picked for you.
  let hunted = null, huntedPack, lost = 0;
  const packOf = m => m.lead ?? (sim.monsters.some(o => o.lead === m.id) ? m.id : m.pack ?? m.crew);
  function nextOfPack(dt) {
    const p = sim.player, m = p.target;
    if (p.deadT > 0 || p.travel) { hunted = null; return; }
    if (m && !(m.deadT > 0)) {
      if (m !== hunted) { hunted = m; huntedPack = packOf(m); }
      lost = 0; return;
    }
    if (!hunted) return;
    // online the target can drop a moment before the death is drawn here, so wait for it
    if (!(hunted.deadT > 0)) { if ((lost += dt) > 1.5) hunted = null; return; }
    const dead = hunted, far = o => Math.hypot(o.x - p.x, o.z - p.z);
    hunted = null;
    if (!settings.packTarget || huntedPack === undefined) return;
    const next = sim.monsters.filter(o => o !== dead && !(o.deadT > 0) && !o.returning && far(o) < RANGED_RANGE + 10 && packOf(o) === huntedPack && sim.sees(o))
      .sort((a, b) => far(a) - far(b))[0];
    if (next) sim.setTarget(next);
  }
  function syncAim() {
    const id = aiming !== null && sim ? sim.character.bar[aiming] : null;
    if (aiming !== null && (!id || behind() || watch.on || sim.player.deadT > 0 || sim.player.travel || hud.openPanel())) stopAiming();
    const info = aiming === null ? null : sim.skillInfo(id), far = info && (info.sk.aimed ? info.sk.base : info.sk.range), spot = info && aimSpot(far);
    for (const mesh of [aimRing, aimFill, reachRing]) mesh.visible = !!spot;
    renderer.domElement.style.cursor = spot ? 'crosshair' : '';
    if (!spot) return;
    const color = CLASSES[sim.character.classId].color;
    for (const mesh of [aimRing, aimFill, reachRing]) mesh.material.color.setHex(color).lerp(new THREE.Color(0xffffff), 0.45);
    for (const mesh of [aimRing, aimFill]) { mesh.position.set(spot.x, 0.12, spot.z); mesh.scale.setScalar(info.sk.aimed ? info.sk.hitRadius : info.radius); }
    reachRing.position.set(sim.player.x, 0.1, sim.player.z);
    reachRing.scale.setScalar(far);
  }
  addEventListener('pointermove', e => { if (!behind()) mouse = { x: e.clientX, y: e.clientY }; });
  renderer.domElement.addEventListener('contextmenu', e => { if (aiming !== null) { e.preventDefault(); stopAiming(); } });

  addEventListener('blur', () => keys.clear());
  addEventListener('keydown', e => {
    if (!sim || e.ctrlKey || e.metaKey || e.altKey) return;
    const pressed = e.key.toLowerCase();
    if (watch.on) return watch.key(pressed);
    if (pressed === 'tab') e.preventDefault();
    const k = KEYS.read(pressed);     // what a re-bound key stands for
    if (k === null) return;
    // One press, one cast: holding the key down does not repeat it.
    if (k >= '1' && k <= String(BAR_SLOTS)) { if (!e.repeat) slotPressed(+k - 1); }
    else if (k === 'f') { if (sim.nearestDrop()) sim.pickup(); else sim.interact(); }
    else if (k === 'q') sim.usePotion('health');
    else if (k === 'x') { if (!e.repeat) sim.sit(); }
    else if (k === 'z') { if (!e.repeat) sim.player.drawn = !sim.player.drawn; }     // draw or put away the staff
    else if (k === ' ') {
      e.preventDefault();   // or a focused button would be pressed
      document.activeElement?.blur();
      if (!e.repeat) sim.jump();
    }
    // with the bag open, Shift is for comparing items
    else if (k === 'shift') { if (!e.repeat && !['bag', 'stash', 'trade'].includes(hud.openPanel())) { sim.setDir(direction()); sim.dodge(); } }
    else if (k === 'e') sim.usePotion('mana');
    else if (k === 't') hud.toggle('talents');
    else if (k === 'n') hud.toggle('spells');
    else if (k === 'i' || k === 'b') hud.toggle('bag');
    else if (k === 'm') hud.toggle('map');
    else if (k === 'l') hud.toggle('quests');
    else if (k === 'j') hud.toggle('bestiary');
    else if (k === 'k') hud.toggleMeter();
    else if (k === 'p') hud.toggle('party');
    else if (k === 'escape') {
      if (aiming !== null) stopAiming();
      else if (hud.openPanel()) hud.closeAll();
      else if (sim.player.target) { hunted = null; sim.setTarget(null); }
      else if (!e.repeat && !sim.player.travel && $('loading').hidden) hud.toggle('gamemenu');      // never on the way between zones
    } else if (k === 'tab') { e.preventDefault(); sim.nextTarget(); }
    else keys.add(k);
  });
  addEventListener('keyup', e => keys.delete(KEYS.read(e.key.toLowerCase())));

  function direction(dt = 0) {
    if (behind()) return rig.steer(keys, dt);
    const x = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
    const z = (keys.has('s') || keys.has('arrowdown') ? 1 : 0) - (keys.has('w') || keys.has('arrowup') ? 1 : 0);
    return x || z ? { x: x / Math.hypot(x, z), z: z / Math.hypot(x, z) } : null;
  }

  // ---- start / class select ----
  // Your screen holds one area: its scenery and its monsters.
  function showArea(id) {
    if (art.area() === id) return;
    art.loadArea(id);
    views.forEach((v, i) => {
      if (!v) return;
      scene.remove(v); v.userData.plate.remove();
      delete views[i];
    });
  }
  function clearViews() {
    for (const player of [...lootPets.keys()]) dropLootPet(player);
    myTitle?.remove(); myTitle = null;
    for (const v of views) if (v) { scene.remove(v); v.userData.plate.remove(); }
    views.length = 0;
    for (const [id, v] of lootViews) removeLoot(id, v);
  }

  // Everyone's loot pet at their heels, and the title over your head.
  const lootPets = new Map();    // player -> the model following them
  let myTitle = null;
  function dropLootPet(player) {
    const pet = lootPets.get(player);
    if (!pet) return;
    pet.removeFromParent();
    lootPets.delete(player);
  }
  function makeLootPet(kind) {
    const look = kind === 'wisp' ? { type: 'glimmer', def: { ...MONSTERS.glimmer, size: 0.5, color: 0xffd766 }, ranged: true }
      : { type: 'dewjelly', def: { ...MONSTERS.dewjelly, size: 0.42, color: 0x7fe07a } };
    const model = art.makeMonster({ id: 6, ...look });
    model.traverse(o => { o.raycast = () => {}; });
    model.userData.kind = kind;
    return model;
  }
  // Your summoned pet. Beside you it is walked by your own screen, after where you are drawn; in a fight it glides from
  // one word of the rules to the next, so online it never moves in jerks.
  // The minion as it is drawn: one spring carries it both behind you and into a fight, so it never jumps from one to
  // the other, and the steps the server sends are smoothed over.
  function walkPet(view, pet, owner) {
    const me = view.userData, now = performance.now() / 1000, dt = Math.min(0.1, now - (me.last ?? now));
    me.last = now;
    if (me.x === undefined || Math.hypot(owner.x - me.x, owner.z - me.z) > 30) {
      Object.assign(me, { x: pet.x, z: pet.z, vx: 0, vz: 0, face: pet.face });
    }
    let toX = pet.x, toZ = pet.z, ease = 0.14;
    if (!pet.fighting) {
      const dx = me.x - owner.x, dz = me.z - owner.z, far = Math.hypot(dx, dz);
      // it sets off when you are a few steps away and comes right up before it stops, so it never stutters after you
      me.following = far > 2.6 || me.following && far > 2;
      ease = 0.28;
      toX = me.following ? owner.x + dx / far * 1.9 : me.x;
      toZ = me.following ? owner.z + dz / far * 1.9 : me.z;
    }
    // a critically damped spring: it gathers speed, and slows as it arrives
    const w = 2 / ease, k = w * dt, decay = 1 / (1 + k + 0.48 * k * k + 0.235 * k * k * k);
    for (const [at, vel, to] of [['x', 'vx', toX], ['z', 'vz', toZ]]) {
      const off = me[at] - to, push = (me[vel] + w * off) * dt;
      me[vel] = (me[vel] - w * push) * decay;
      me[at] = to + (off + push) * decay;
    }
    const speed = Math.hypot(me.vx, me.vz);
    const want = speed > 1 ? Math.atan2(me.vx, me.vz) : pet.fighting ? pet.face : me.face;
    me.face += Math.atan2(Math.sin(want - me.face), Math.cos(want - me.face)) * Math.min(1, dt * 10);
    view.position.set(me.x, 0, me.z);
    view.rotation.y = me.face;
  }
  // Your pet is moved by your own screen, after where you are drawn, so it keeps up smoothly online too. Only when
  // it is off fetching something does it go where the rules say it is.
  function followPet(pet, owner, at, time) {
    const me = pet.userData, now = performance.now() / 1000, dt = Math.min(0.1, now - (me.last ?? now));
    me.last = now;
    const goal = at.fetch ? at : { x: owner.x - 1.4, z: owner.z - 1 };
    if (me.x === undefined || Math.hypot(owner.x - me.x, owner.z - me.z) > 30) Object.assign(me, { x: goal.x, z: goal.z, hop: 0, face: 0 });
    const dx = goal.x - me.x, dz = goal.z - me.z, far = Math.hypot(dx, dz), moving = far > 0.15;
    if (moving) {
      const step = Math.min(far, (at.fetch ? 14 : Math.max(3.5, far * 3.5)) * dt);
      me.x += dx / far * step; me.z += dz / far * step;
      const turn = Math.atan2(dx, dz) - me.face;
      me.face += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 12);
    }
    // one hop after another while it travels, and the last one is finished before it sits still
    if (moving || me.hop > 0) {
      const next = me.hop + dt * 2.6;
      me.hop = !moving && Math.floor(next) > Math.floor(me.hop) ? 0 : next % 1;
    }
    const up = Math.sin(me.hop * Math.PI), wisp = at.kind === 'wisp';
    pet.position.set(me.x, wisp ? 0.5 + Math.sin(time * 3) * 0.12 : up * 0.55, me.z);
    pet.rotation.y = me.face;
    art.animateMonster(pet, time, moving, {});
    if (!wisp) {       // stretched in the air, squashed as it lands
      me.size ??= pet.scale.x;
      const squash = moving || me.hop > 0 ? (up - 0.5) * 0.3 : 0;
      pet.scale.set(me.size * (1 - squash * 0.6), me.size * (1 + squash), me.size * (1 - squash * 0.6));
    }
  }
  function syncFollowers(time) {
    const p = sim.player, owners = watch.on ? [] : [p, ...(group?.bots || []).map(b => b.sim.player)];
    for (const player of lootPets.keys()) if (!owners.includes(player) || !player.loot) dropLootPet(player);
    for (const player of owners) {
      const at = player.loot;
      if (!at) continue;
      if (lootPets.get(player)?.userData.kind !== at.kind) dropLootPet(player);
      let pet = lootPets.get(player);
      if (!pet) {
        pet = makeLootPet(at.kind);
        (player === p ? scene : others).add(pet);
        lootPets.set(player, pet);
      }
      followPet(pet, player, at, time);
    }
    const name = watch.on ? '' : titleName(sim.character);
    if (name && !myTitle) { myTitle = element('plate'); myTitle.classList.add('mine'); }
    if (!myTitle) return;
    // top down your bars sit there, so the title moves up
    const s = project(p.x, settings.camera === 'top' ? 3.9 : 2.9, p.z);
    myTitle.style.display = name && s.visible && p.deadT <= 0 ? '' : 'none';
    if (!name) return;
    if (myTitle.dataset.title !== name) {
      myTitle.dataset.title = name;
      myTitle.innerHTML = '<span></span><em></em>';
      myTitle.firstChild.textContent = sim.character.name || '';
      myTitle.lastChild.textContent = name;
    }
    place(myTitle, s);
  }

  // Your health, mana and stamina just over your head, where your eyes are: always top down, and from behind if asked.
  let selfBars = null;
  function drawSelfBars() {
    const show = !watch.on && (settings.camera === 'top' || settings.overhead) && sim.player.deadT <= 0 && $('picker').hidden;
    if (!selfBars) {
      if (!show) return;
      selfBars = element('selfbars');
      selfBars.innerHTML = '<div class="hp"><b></b><u></u></div><div class="mana"><b></b></div><div class="stamina"></div>';
    }
    selfBars.style.display = show ? '' : 'none';
    if (!show) return;
    const p = sim.player, s = sim.stats(), [hp, mana, stamina] = selfBars.children, most = sim.maxDodges();
    hp.firstChild.style.width = 100 * Math.max(0, p.hp) / s.maxHp + '%';
    hp.lastChild.style.width = Math.min(100, 100 * (p.shield || 0) / s.maxHp) + '%';
    hp.classList.toggle('low', p.hp < s.maxHp * 0.3);
    mana.firstChild.style.width = 100 * p.mana / manaMax(sim.character.level) + '%';
    while (stamina.children.length < most) stamina.appendChild(document.createElement('i')).appendChild(document.createElement('b'));
    while (stamina.children.length > most) stamina.lastChild.remove();
    [...stamina.children].forEach((pip, i) => {
      pip.classList.toggle('full', i < p.dodges);
      pip.firstChild.style.width = i < p.dodges ? '100%' : i === p.dodges ? 100 * p.dodgeT / DODGE_RECHARGE + '%' : '0';
    });
    place(selfBars, project(p.x, 2.55, p.z));
  }

  // The hunter's mark: a reticle turning over the marked one's head and a ring at its feet. Everyone sees it, since
  // it is where to shoot. It closes in as it lands.
  let markParts = null;
  function showMark(v, m, height, time) {
    let mark = v.userData.mark;
    if (!(m.markT > 0)) { if (mark) mark.group.visible = false; return; }
    if (!mark) {
      markParts ||= (() => {
        const paint = opacity => new THREE.MeshBasicMaterial({ color: 0xff4fa8, transparent: true, opacity, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
        return { ring: new THREE.RingGeometry(0.24, 0.31, 32), tick: new THREE.PlaneGeometry(0.06, 0.22), dot: new THREE.CircleGeometry(0.055, 16),
          foot: new THREE.RingGeometry(0.82, 0.96, 40, 1), bright: paint(0.95), soft: paint(0.55) };
      })();
      const group = new THREE.Group(), reticle = new THREE.Group(), spin = new THREE.Group(), foot = new THREE.Group();
      const mesh = (parent, geo, material) => { const o = new THREE.Mesh(geo, material); o.renderOrder = 20; o.raycast = () => {}; parent.add(o); return o; };
      mesh(spin, markParts.ring, markParts.bright);
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2, tick = mesh(spin, markParts.tick, markParts.bright);
        tick.position.set(Math.cos(a) * 0.36, Math.sin(a) * 0.36, 0);
        tick.rotation.z = a - Math.PI / 2;
      }
      mesh(reticle, markParts.dot, markParts.bright);
      reticle.add(spin);
      const ring = mesh(foot, markParts.foot, markParts.soft);
      ring.rotation.x = -Math.PI / 2;
      foot.position.y = 0.09;
      group.add(reticle, foot);
      v.add(group);
      mark = v.userData.mark = { group, reticle, spin, foot };
    }
    if (!mark.group.visible || mark.since === undefined) mark.since = time;
    mark.group.visible = true;
    const landing = 1 + 1.6 * Math.max(0, 1 - (time - mark.since) / 0.25), pulse = 1 + Math.sin(time * 6) * 0.07;
    mark.reticle.position.y = height + 1.35 + Math.sin(time * 3) * 0.05;
    mark.reticle.quaternion.copy(v.quaternion).invert().multiply(camera.quaternion);      // always faces you
    mark.reticle.scale.setScalar(landing * pulse);
    mark.spin.rotation.z = time * 1.8;
    mark.foot.scale.setScalar(m.def.size * (m.champion ? CHAMPION.size : m.elite ? ELITE.size : 1) * landing);
  }

  function monsterView(m) {
    const v = art.makeMonster(m);
    v.userData.rare = m.rare || null;
    const plate = element('plate');
    plate.classList.add('monster');
    if (m.champion || m.elite) plate.classList.add('champion');
    if (m.rare) plate.classList.add(m.rare);
    plate.innerHTML = `<i class="debuffs"></i><span><small>${m.level}</small>${m.champion || (m.elite ? 'Elite ' : m.keen ? 'Veteran ' : m.rare ? RARES[m.rare].label + ' ' : '') + (m.ranged ? m.def.name.replace('Jelly', 'Spitter') : m.def.name)}</span><div><b></b></div>${m.def.boss || m.champion ? '<div hidden style="margin-top:3px"><b style="background:#ffd23f"></b></div>' : ''}`;
    v.userData.plate = plate;
    return v;
  }

  // Behind the loading screen: the creatures waiting nearby are made and the graphics card is made ready,
  // so nothing stalls once you can see.
  function prepare() {
    sim.monsters.forEach((m, i) => {
      if (views[i] || m.deadT === Infinity || m.area !== art.area() || Math.abs(m.x - sim.player.x) > 70 || Math.abs(m.z - sim.player.z) > 70) return;
      views[i] = monsterView(m);
      views[i].position.set(m.x, 0, m.z);
      views[i].userData.plate.style.display = 'none';
    });
    warmSpells();
  }
  // The first time the graphics card meets an effect it stops to build it, which showed as a drop the first time
  // you used a spell. So each of your spells is thrown once, far out of sight, and everything is built ahead.
  function warmSpells() {
    const from = { x: -9000, z: 0 }, to = { x: -9000, z: 6 };
    for (const id of sim.character.bar) if (id && !BIG_SPELLS[id]) spellFx.bolt({ from, to, time: 0.3, id });
    spellFx.impact('steel', to);
    renderer.compile(scene, camera);
  }

  let joining = false;
  async function start(character) {
    if (joining) return;
    disband();
    wantsBots = false;
    if (ONLINE) {
      joining = true;
      const joined = await Account.play(chosen);
      joining = false;
      ({ sim, group } = mirror = joined);
    } else {
      world = { members: [], drops: [], nextDropId: 1 };
      sim = createSim(character, world, 'party');
      group = createDungeonParty(sim, world, 'party', null, null, true);
      book = createPartyBook(group, text => hud.message(text));
    }
    wornKey = null;
    refreshHero();
    rig.yaw = sim.player.face; rig.pitch = 0.4;
    clearViews();
    $('picker').hidden = true;
    $('hud').hidden = false;
    hud.start();
    warmSpells();
    if (!ONLINE) hud.message('Welcome to Tyra MMO. The north gate leads to the meadow.');
  }

  // ---- character select: five slots, with the chosen character standing in town ----
  let chosen = 0, shown = null, draft = null;

  async function showSelect() {
    watch.stop();
    disband();
    draft = null;
    sim = null;
    keys.clear();
    clearViews();
    $('hud').hidden = true;
    $('loading').hidden = true;
    if (ONLINE) await Account.leave();
    const slots = await Account.list();
    shown = slots[chosen];
    wornKey = null;
    if (hero) scene.remove(hero);
    hero = null;

    const el = $('picker');
    el.hidden = false;
    el.className = '';
    el.innerHTML = `<h1>Tyra MMO</h1><p class="note">${ONLINE ? 'Online. Your characters are saved on the server.' : 'Testing build: names, looks and bestiaries are remembered; levels and gear reset on refresh.'}</p>` +
      '<div class="choose"></div><div class="actions"></div><div class="slots"></div>';
    const make = (parent, text, className, onClick) => {
      const b = document.createElement('button');
      b.textContent = text;
      b.className = className;
      b.onclick = onClick;
      el.querySelector(parent).appendChild(b);
      return b;
    };

    if (shown) {
      el.querySelector('.choose').innerHTML = '<h2></h2>';
      el.querySelector('.choose h2').textContent = shown.name;
      make('.actions', 'Enter world', 'enter', () => start(shown));
      let sure = false;
      const remove = make('.actions', 'Delete', 'remove', async () => {
        if (!sure) { sure = true; remove.textContent = 'Click again to delete'; return; }
        await Account.remove(chosen);
        showSelect();
      });
    } else {
      make('.actions', 'Create character', 'enter', () => startCreator({ look: defaultLook(), name: '', step: 'look' }));
      // testing shortcut: a random look and name, straight to the class
      if (!ONLINE) make('.actions', 'Quick create', 'remove', () => startCreator({ look: randomLook(),
        name: testName(), step: 'class' }));
    }
    if (watch.start) {
      make('.actions', 'Watch a bot party', 'remove', () => watch.start());
      make('.actions', 'Watch a Hive run', 'remove', () => watch.start('hive'));
      make('.actions', 'Watch a Belfry run', 'remove', () => watch.start('belfry'));
      make('.actions', 'Watch a bot level to 20', 'remove', () => watch.start('level:wizard:20'));
    }
    slots.forEach((character, i) => {
      const b = make('.slots', '', 'charslot' + (i === chosen ? ' chosen' : ''), () => { chosen = i; showSelect(); });
      if (character) {
        const cls = CLASSES[character.classId];
        b.innerHTML = `<span>${classIcon(character.classId)}</span><b></b><small>${cls.name} · ${character.level}</small>`;
        b.querySelector('b').textContent = character.name;
        b.ondblclick = () => start(character);
      } else b.innerHTML = '<span>+</span><small>New character</small>';
    });
  }

  // a testing name nobody has yet
  function testName() {
    const free = TEST_NAMES.filter(n => !Account.nameProblem(n));
    return free[Math.floor(Math.random() * free.length)] || 'Tester ' + 'abcdefghij'[Math.floor(Math.random() * 10)];
  }

  function startCreator(details) {
    draft = { classId: null, ...details };
    const el = $('picker');
    el.className = 'creating';
    const preview = () => { shown = { classId: 'wizard', equip: {}, look: { ...draft.look } }; };
    preview();
    showCreator(el, draft, {
      onChange: preview,
      onCancel: showSelect,
      onCreate: async () => { await Account.create(chosen, draft); showSelect(); },
    });
  }
  const targetRing = flatRing(0, 0, 0.85, 1, 0xffd34d, 0.95);

  // ---- loop ----
  let last = performance.now(), time = 0, prev = { x: 0, z: 0 }, frameTime = 0.016;
  const eye = { x: 0, z: 0 };            // where the camera is looking: it follows you with a little give
  let frames = 0, fpsSince = performance.now(), due = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    // under a frame limit, the screen's extra refreshes are let pass
    if (settings.fpsLimit) {
      const step = 1000 / settings.fpsLimit;
      if (now < due - 1) return;
      due = Math.max(due, now - step) + step;
    }
    // never negative: after a long build the first frame is stamped earlier than the clock, and time ran backwards
    const dt = Math.max(0, Math.min((now - last) / 1000, 0.05));
    last = now;
    time += dt;
    frameTime = dt;
    syncMouse();

    let focus = { x: 0, z: 2 };
    if (watch.on) {
      watch.frame(dt);
      focus = watch.focus;
    } else if (sim) {
      const p = sim.player;
      let dir = direction(dt);
      nextOfPack(dt);
      if (chase) dir = approach(dir, dt);
      sim.setDir(dir);
      // turning on the spot turns you with the camera
      if (behind() && !dir && rig.turning && !p.casting && !(p.lookT > 0) && p.deadT <= 0) p.face = rig.yaw;
      sim.update(dt);
      sim.events.splice(0).forEach(ev => handleEvent(ev));
      updateGroup(dt);
      focus = p;

      const moving = Math.hypot(p.x - prev.x, p.z - prev.z) > 0.01;
      prev = { x: p.x, z: p.z };
      refreshHero();
      hero.position.set(p.x, hop(p), p.z);
      // gap closers: draw the run or jump from where it began
      if (rushing) {
        const k = (time - rushing.start) / (rushing.height > 1 ? 0.45 : 0.22);      // a high leap takes longer than a dash
        if (k >= 1) rushing = null;
        else hero.position.set(rushing.from.x + (p.x - rushing.from.x) * k, Math.sin(k * Math.PI) * rushing.height, rushing.from.z + (p.z - rushing.from.z) * k);
      }
      // walking backwards, you keep facing the way you were looking
      hero.rotation.y = art.turn(hero, behind() && rig.backing && moving && !p.casting && !(p.lookT > 0) ? p.face + Math.PI : p.face);
      hero.scale.y = hero.userData.height ??= hero.scale.y;
      if (p.dash) hero.scale.y *= 0.6;   // tucked in while dodging
      weigh(hero, p, moving, dt);
      art.animateHero(hero, time, moving, !!p.casting, p);
    }

    if (sim) {
      if (Math.hypot(focus.x - eye.x, focus.z - eye.z) > 12) Object.assign(eye, { x: focus.x, z: focus.z });   // arrived somewhere else
      const follow = 1 - Math.exp(-9 * dt);
      eye.x += (focus.x - eye.x) * follow; eye.z += (focus.z - eye.z) * follow;
      if (behind()) rig.place(camera, eye, dt, sim.area() === 'hive' ? 0.72 : 0);
      else {
        camera.position.set(eye.x, 28 * zoom, eye.z + 25 * zoom);
        camera.lookAt(eye.x, 0.8, eye.z - 0.8);
      }
      art.seeThrough(camera.position, sim.player);
      // big hits rattle the view
      drawTownPlates();
      const rattle = settings.shake === false ? 0 : spellFx.shake;
      if (rattle) { camera.position.x += (Math.random() - 0.5) * rattle; camera.position.y += (Math.random() - 0.5) * rattle; }
    } else {
      // character select: a close view of the chosen character in front of the fountain
      // while creating, move closer and leave room for the panel on the right
      if (draft) { camera.position.set(1.4, 3.3, 18.6); camera.lookAt(1.4, 1.7, 11); }
      else { camera.position.set(0, 4.4, 23); camera.lookAt(0, 1.1, 11); }
      if (shown) {
        refreshHero(shown);
        hero.position.set(0, 0, 11);
        hero.rotation.set(0, Math.sin(time * 0.6) * 0.35, 0);
        hero.userData.weight = null;
        art.animateHero(hero, time, false, false);
      }
    }
    showArea(watch.on ? watch.zone : sim ? sim.area() : 'town');
    if (sim && !art.picture()) art.snapshot(renderer);     // the minimap's view of this area, taken once
    if (sim && !watch.on) sound.frame(sim, dt, TILES.find(t => t.id === sim.area()) || {});
    else sound.place('birds');
    // a shorter view brings the haze in behind you and stops drawing what it hides
    const third = behind(), lens = third ? 55 : 38, reach = gfx.fog[1] * gfx.view;
    const far = third && gfx.view < 1 ? Math.ceil(reach * 1.15) + 5 : 600;
    if (camera.fov !== lens || camera.far !== far) { camera.fov = lens; camera.far = far; camera.updateProjectionMatrix(); }
    if (third) {
      const haze = sky.show(camera, TILES.find(t => t.id === art.area()) || {}, time);
      scene.fog.color.setHex(haze); scene.background.setHex(haze);
      scene.fog.near = reach * 0.14; scene.fog.far = reach * 1.15;
    } else {
      sky.hide();
      scene.fog.color.setHex(0xbfe6e0); scene.background.setHex(0xbfe6e0);
      [scene.fog.near, scene.fog.far] = gfx.fog;
    }
    camera.updateMatrixWorld();
    // shadows are kept for the ground you are looking at
    placeSun(third ? { x: focus.x + Math.sin(rig.yaw) * 22, z: focus.z + Math.cos(rig.yaw) * 22 } : focus);

    targetRing.visible = !!(sim && !watch.on && sim.player.target);
    if (sim) {
      let toMake = 3;       // new creatures a frame: a whole pack at once would stutter
      const labels = [];
      sim.monsters.forEach((m, i) => {
        // ordinary creatures appear a little nearer than the great ones, which matters where packs are thick
        const reach = m.def.boss || m.champion || m.event ? 70 : 52;
        const close = m.area === art.area() && Math.abs(m.x - focus.x) < reach && Math.abs(m.z - focus.z) < reach;
        // it came back as something rarer (or stopped being it): made anew
        if (views[i] && m.deadT <= 0 && views[i].userData.rare !== (m.rare || null)) { scene.remove(views[i]); views[i].userData.plate.remove(); delete views[i]; }
        if (!views[i]) {
          if (!close || !toMake || m.deadT === Infinity) return;
          toMake--;
          views[i] = monsterView(m);
        }
        const v = views[i], plate = v.userData.plate;
        // a fallen creature stays long enough to be seen going down
        const down = m.deadT > 0;
        if (down !== !!v.userData.down) {
          v.userData.down = down;
          v.userData.gone = down && v.visible && v.userData.model ? time + 0.9 : 0;
          if (down) art.fallMonster(v); else art.riseMonster(v);
        }
        v.visible = close && (!down || time < v.userData.gone);
        if (!v.visible || down) plate.style.display = 'none';
        if (down && v.userData.mark) v.userData.mark.group.visible = false;
        if (!v.visible) return;
        if (down) { art.dyingMonster(v, time); return; }
        v.position.set(m.x, 0, m.z);
        // only those near you throw shadows: each shadow is the creature drawn a second time
        const distant = !gfx.creatureShadows || (!m.def.boss && !m.champion && Math.hypot(m.x - focus.x, m.z - focus.z) > 22);
        if (v.userData.distant !== distant) {
          v.userData.distant = distant;
          v.traverse(o => { if (o.isMesh) o.castShadow = (o.userData.casts ??= o.castShadow) && !distant; });
        }
        art.animateMonster(v, time, m.angry, m);
        art.posture(v, m, time);
        v.rotation.y = art.turn(v, m.face);
        const height = 2.2 * m.def.size * (m.champion ? CHAMPION.size : m.elite ? ELITE.size : 1) * (m.event === 'boss' ? 1.75 : 1);
        showMark(v, m, height, time);
        const s = project(m.x, height + 0.2, m.z);
        const near = v.visible && s.visible && dist(focus, m) < (third ? 30 : 48);
        plate.style.display = near ? '' : 'none';
        if (near) {
          place(plate, s);
          plate.classList.toggle('angry', m.angry);
          const picked = m === sim.player.target;
          plate.classList.toggle('targeted', picked);
          plate.classList.toggle('full', !m.angry && !picked && !m.def.boss && m.hp >= m.maxHp);
          labels.push({ plate, x: s.x, y: s.y, rank: (picked ? 0 : m.def.boss || m.champion ? 1 : m.angry ? 2 : 3) * 1000 + dist(focus, m) });
          plate.querySelector('b').style.width = 100 * m.hp / m.maxHp + '%';
          showDebuffs(plate.firstElementChild, m);
          if (m.def.boss || m.champion) {      // what it is winding up, filling to the moment it lands
            const bar = plate.lastElementChild, cast = m.fight?.casts.find(c => !['pool', 'fall', 'drop'].includes(c.shape));
            bar.hidden = !cast;
            if (cast) bar.firstElementChild.style.width = 100 * Math.min(1, cast.t / cast.total) + '%';
          }
        }
      });
      // where labels would pile up, the ones behind step back
      const clear = [];
      for (const a of labels.sort((a, b) => a.rank - b.rank)) {
        const covered = clear.some(b => Math.abs(a.x - b.x) < 66 && Math.abs(a.y - b.y) < 20);
        a.plate.classList.toggle('behind', covered);
        if (!covered) clear.push(a);
      }
      const t = watch.on ? null : sim.player.target;
      if (t) { targetRing.position.set(t.x, 0.1, t.z); targetRing.scale.setScalar(t.def.size); }
      syncLoot(time);
      drawSelfBars();
      syncAim();
      syncFollowers(time);
      syncEffects(time, dt);
      syncWarnings();
      drawGroup();
      if (watch.on) watch.labels();
      else {
        hud.update();
        if (hud.openPanel() === 'bag') drawPortrait(time);
      }
    }

    spellFx.update(dt);
    otherFx.update(dt);
    if (sim) for (const s of casters()) {
      const fx = faded(s) ? otherFx : spellFx;
      for (const zone of s.zones) fx.zone(zone, time);
      fx.charge(s.player, time);
    }
    for (let i = effects.length - 1; i >= 0; i--) {
      const fx = effects[i];
      fx.t += dt;
      if (fx.t >= fx.life) { fx.remove(); effects.splice(i, 1); }
      else fx.update(fx.t / fx.life);
    }
    art.animateWorld(time, sim?.player);
    if (sim) art.exits(sim.monsters);
    // grass is thickest a little ahead of you, where you are looking
    art.growGrass(focus.x + (behind() ? Math.sin(rig.yaw) * 14 : 0), focus.z + (behind() ? Math.cos(rig.yaw) * 14 : 0), time);
    const bots = (watch.on ? watch.bots() : group?.mates || group?.bots || []).map(b => ({ name: b.name, classId: b.classId, player: b.sim.player }));
    const you = !watch.on && sim && $('picker').hidden ? [{ name: sim.character.name || 'You', classId: sim.character.classId, player: sim.player }] : [];
    hud.meter(watch.on || you.length ? [...you, ...bots] : []);
    fadeOthers();
    if (performance.now() - shadowsDrawn > 15) { renderer.shadowMap.needsUpdate = true; shadowsDrawn = performance.now(); }
    renderer.render(scene, camera);
    if (gfx.bloom) glow();
    frames++;
    const span = performance.now() - fpsSince;
    if (span >= 500) { fpsTag.textContent = Math.round(frames * 1000 / span) + ' fps'; frames = 0; fpsSince = performance.now(); }
  }

  // playing on your own, hotfixed spell numbers come with the files; online the server sends them
  if (!new URLSearchParams(location.search).has('online')) fetch('tuning.json', { cache: 'no-store' }).then(r => r.json()).then(applyTuning).catch(() => {});
  showSelect().then(() => { const asked = new URLSearchParams(location.search); if (asked.has('watch')) watch.start?.(asked.get('watch')); });
  requestAnimationFrame(frame);
})();
