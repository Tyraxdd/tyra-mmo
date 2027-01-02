// Animated monster models (assets/monsters), repainted in each creature's own colours.
// The enemies are made for this game (dev/enemies.py): one rig a family with loose parts, painted vertex by vertex, and
// monsterlooks.js says what each creature wears. The warlock's demons are repainted pack models.
'use strict';

// For each enemy model: its size, how tall it then stands, how far it floats, and the ground its walk and run cover
// a second (as dev/enemies.py reports them), so the feet are moved at the pace the creature really goes.
const FOES = {
  Big_Orc: { k: 1.0, tall: 2.0, walk: 1.05, run: 2.964, ref: 1.93 },
  Blob_Orc: { k: 0.96, tall: 1.65, walk: 0.975, run: 2.806, ref: 1.67 },
  Big_Orc_Skull: { k: 0.96, tall: 2.05, walk: 0.793, run: 2.301, ref: 2.06 },
  Big_Tribal: { k: 1.02, tall: 2.1, walk: 0.877, run: 2.548, ref: 1.95 },
  Big_Yeti: { k: 0.98, tall: 2.1, walk: 0.686, run: 2.019, ref: 2.13 },
  Blob_Yeti: { k: 1.02, tall: 1.75, walk: 0.793, run: 2.349, ref: 1.68 },
  Tree01: { k: 1.08, tall: 2.3, walk: 0.766, run: 2.224, ref: 2.03 },
  Tree02: { k: 0.9, tall: 2.4, walk: 0.774, run: 2.189, ref: 2.6 },
  Blob_Mushnub: { k: 1.08, tall: 1.9, walk: 0.693, run: 2.105, ref: 1.4 },
  Blob_Mushnub_Evolved: { k: 1.08, tall: 2.1, walk: 0.866, run: 2.631, ref: 1.68 },
  Blob_Pigeon: { k: 0.94, tall: 1.6, walk: 0.677, run: 2.08, ref: 1.66 },
  Wolf: { k: 1.0, tall: 1.5, walk: 0.676, run: 3.456, ref: 1.43 },
  Boar: { k: 0.92, tall: 1.35, walk: 0.619, run: 3.255, ref: 1.43 },
  Beetle: { k: 0.9, tall: 1.15, walk: 0.685, run: 2.457, ref: 1.02 },
  Blob_PinkBlob: { k: 1.05, tall: 1.4, walk: 1.118, run: 3.036, ref: 1.15 },
  Flying_Ghost: { k: 0.95, tall: 1.75, lift: 0.1, floats: true, ref: 1.74 },
  Flying_Goleling: { k: 0.98, tall: 1.9, lift: 0.1, floats: true, ref: 1.78 },
  Flying_Goleling_Evolved: { k: 1.08, tall: 2.15, lift: 0.1, floats: true, ref: 1.82 },
  Drake: { k: 1.05, tall: 1.65, walk: 0.515, run: 2.19, ref: 1.53 },
  Crawler: { k: 1.1, tall: 1.2, walk: 0.706, run: 2.308, ref: 1.06 },
  Watcher: { k: 1.0, tall: 1.7, lift: 0.15, floats: true, ref: 1.46 },
  Flying_Armabee: { k: 1.0, tall: 1.45, lift: 0.15, floats: true, ref: 1.35 },
  Flying_Armabee_Evolved: { k: 1.1, tall: 1.6, lift: 0.15, floats: true, ref: 1.35 },
};

// Which model stands for a creature, and how tall it is before the creature's own size.
function monsterModel(def) {
  const stands = file => [file, FOES[file]?.tall ?? 2];
  const file = (typeof MONSTER_LOOKS !== 'undefined' && MONSTER_LOOKS[def.name]?.file) || def.model;
  if (file) return stands(file);
  switch (def.body || (def.bee ? 'bee' : 'jelly')) {
    case 'jelly': return stands('Blob_PinkBlob');
    case 'shroom': return stands(def.mend ? 'Blob_Mushnub_Evolved' : 'Blob_Mushnub');
    case 'goblin':
      if (def.mend) return stands('Big_Tribal');
      if (def.size > 1.3) return stands('Big_Orc_Skull');
      return stands(def.size < 0.95 ? 'Blob_Orc' : 'Big_Orc');
    case 'yeti': return stands(def.size < 1.2 ? 'Blob_Yeti' : 'Big_Yeti');
    case 'golem': return stands(def.name === 'War Golem' ? 'Flying_Goleling_Evolved' : 'Flying_Goleling');
    case 'wisp': return stands('Flying_Ghost');
    case 'drake': return stands('Drake');
    case 'crawler': return stands('Crawler');
    case 'watcher': return stands('Watcher');
    case 'penguin': return stands('Blob_Pigeon');
    case 'wolf': return stands('Wolf');
    case 'boar': return stands('Boar');
    case 'beetle': return stands('Beetle');
    case 'treant': return stands(def.size < 1 ? 'Tree01' : 'Tree02');
    case 'bee': return stands(def.boss || def.name === 'Soldier Bee' ? 'Flying_Armabee_Evolved' : 'Flying_Armabee');
    default: return null;
  }
}

const MONSTER_FILES = ['Blob_PinkBlob', 'Blob_Mushnub', 'Blob_Mushnub_Evolved', 'Blob_Pigeon', 'Blob_Orc', 'Blob_Yeti',
  'Big_Yeti', 'Big_Orc', 'Big_Orc_Skull', 'Big_Tribal',
  'Wolf', 'Boar', 'Beetle', 'Tree01', 'Tree02', 'Flying_Ghost', 'Flying_Goleling', 'Flying_Goleling_Evolved', 'Flying_Armabee', 'Flying_Armabee_Evolved',
  'Drake', 'Crawler', 'Watcher',
  'Flying_Demon', 'Big_Demon', 'Reaver_Demon'];     // the warlock's imp, demon and reaver

// Reads the model files once. Each vertex gets its colour from the shared palette picture, so it can be repainted.
async function loadMonsters(THREE, loader) {
  const models = {};
  await Promise.all(MONSTER_FILES.map(async file => {
    const gltf = await loader.loadAsync(`assets/monsters/${file}.gltf`);
    const scene = gltf.scene, bounds = new THREE.Box3();
    scene.updateMatrixWorld(true);
    if (FOES[file]) {              // an enemy: keep its loose parts by name, to be put together per creature
      const parts = {};
      scene.traverse(o => { if (o.isSkinnedMesh) parts[o.name.slice(2)] = o; });
      models[file] = { scene, clips: gltf.animations, parts };
      return;
    }
    scene.traverse(o => {
      if (!o.isMesh) return;
      if (!o.material.map && o.geometry.attributes.color) {          // painted by hand, vertex by vertex
        const paint = o.geometry.attributes.color, color = new THREE.Color();
        o.geometry.userData.swatches = Array.from({ length: paint.count }, (_, i) => color.fromBufferAttribute(paint, i).getHex());
      } else if (!o.material.map) {          // plain coloured parts are told apart by their material's name
        o.geometry.userData.part = { name: o.material.name, hex: o.material.color.getHex() };
        o.geometry.userData.swatches = Array(o.geometry.attributes.position.count).fill(o.material.color.getHex());
      } else {
      const image = o.material.map.image, canvas = document.createElement('canvas');
      canvas.width = image.width; canvas.height = image.height;
      const g = canvas.getContext('2d', { willReadFrequently: true });
      g.drawImage(image, 0, 0);
      const pixels = g.getImageData(0, 0, canvas.width, canvas.height).data;
      const uv = o.geometry.attributes.uv, swatches = [];
      const wrap = v => v - Math.floor(v);
      for (let i = 0; i < uv.count; i++) {
        const x = Math.min(canvas.width - 1, Math.floor(wrap(uv.getX(i)) * canvas.width));
        const y = Math.min(canvas.height - 1, Math.floor(wrap(uv.getY(i)) * canvas.height));
        const at = (y * canvas.width + x) * 4;
        swatches.push((pixels[at] << 16) | (pixels[at + 1] << 8) | pixels[at + 2]);
      }
      o.geometry.userData.swatches = swatches;
      }
      let box;
      if (o.isSkinnedMesh) { o.computeBoundingBox(); box = o.boundingBox.clone(); }
      else { o.geometry.computeBoundingBox(); box = o.geometry.boundingBox.clone(); }
      bounds.union(box.applyMatrix4(o.matrixWorld));
    });
    models[file] = { scene, clips: gltf.animations, height: bounds.max.y - bounds.min.y, floor: bounds.min.y };
  }));
  return models;
}

// One mesh out of the parts a creature wears, painted in its colours. Vertices marked for tinting (uv.x 1 or 2) store a
// shade of the colour; a pattern is painted over the first colour; uv.y below a half marks what shines by itself.
function dressFoe(THREE, parts, { main, second, pattern, tall }) {
  let count = 0, corners = 0;
  for (const part of parts) { count += part.geometry.attributes.position.count; corners += part.geometry.index.count; }
  const position = new Float32Array(count * 3), normal = new Float32Array(count * 3), color = new Float32Array(count * 3);
  const joint = new Uint16Array(count * 4), weight = new Float32Array(count * 4), shine = new Float32Array(count);
  const index = new Uint32Array(corners);
  const first = new THREE.Color(main), other = new THREE.Color(second), white = new THREE.Color(0xf4fbff), c = new THREE.Color();
  const smooth = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
  const speck = (x, y, z) => { const v = Math.sin(Math.floor(x * 6) * 12.9898 + Math.floor(y * 6) * 78.233 + Math.floor(z * 6) * 37.719) * 43758.5453; return v - Math.floor(v); };
  let at = 0, drawn = 0;
  const low = parts.some(part => part.name === 'p_b_flat');
  for (const part of parts) {
    // a flat jelly is lower than the others: what grows on it settles down onto it
    const sinks = low && part.name.startsWith('p_x_') && part.name !== 'p_x_drip';
    const { attributes: a, index: list } = part.geometry;
    for (let i = 0; i < a.position.count; i++, at++) {
      const x = a.position.getX(i), z = a.position.getZ(i);
      let y = a.position.getY(i);
      if (sinks) y -= 0.24 * smooth((y - 0.6) / 0.35);
      position.set([x, y, z], at * 3);
      normal.set([a.normal.getX(i), a.normal.getY(i), a.normal.getZ(i)], at * 3);
      joint.set([a.skinIndex.getX(i), a.skinIndex.getY(i), a.skinIndex.getZ(i), a.skinIndex.getW(i)], at * 4);
      weight.set([a.skinWeight.getX(i), a.skinWeight.getY(i), a.skinWeight.getZ(i), a.skinWeight.getW(i)], at * 4);
      shine[at] = a.uv.getY(i) < 0.5 ? 1 : 0;
      const tint = Math.round(a.uv.getX(i)), r = a.color.getX(i), g = a.color.getY(i), b = a.color.getZ(i);
      if (!tint) { color.set([r, g, b], at * 3); continue; }
      c.copy(tint === 1 ? first : other);
      if (tint === 1 && pattern) {
        const h = y / tall;
        if (pattern === 'back') c.multiplyScalar(1 - 0.55 * smooth((h - 0.5) / 0.3));
        else if (pattern === 'tips') c.lerp(white, 0.6 * smooth((h - 0.6) / 0.25));
        else if (pattern === 'fade') c.lerp(other, smooth((0.6 - h) / 0.45));
        else if (pattern === 'socks') c.multiplyScalar(0.4 + 0.6 * smooth((h - 0.2) / 0.2));
        else if (pattern === 'stripes') { if (Math.sin(z * 15 + y * 7 + Math.sin(x * 5) * 1.5) > 0.45) c.multiplyScalar(0.42); }
        else if (pattern === 'spots' && speck(x, y, z) > 0.74) c.lerp(other, 0.75);
      }
      color.set([c.r * r * 1.6, c.g * g * 1.6, c.b * b * 1.6], at * 3);
    }
    const base = at - a.position.count;
    for (let i = 0; i < list.count; i++) index[drawn++] = base + list.getX(i);
  }
  const geo = new THREE.BufferGeometry();
  for (const [name, data, size] of [['position', position, 3], ['normal', normal, 3], ['color', color, 3], ['skinIndex', joint, 4], ['skinWeight', weight, 4], ['shine', shine, 1]]) {
    geo.setAttribute(name, new THREE.BufferAttribute(data, size));
  }
  geo.setIndex(new THREE.BufferAttribute(index, 1));
  return geo;
}

// `toonMaterial`, `glow` and `blob` come from art.js.
function createCreatures(THREE, scene, assets, { toonMaterial, glow, blob }) {
  const solid = toonMaterial({ vertexColors: true });
  const spirit = toonMaterial({ vertexColors: true, emissive: 0x2a5a66, transparent: true, opacity: 0.88 });
  const painted = new Map();       // geometry per model part and colouring, shared by every monster of a kind
  // enemies: the toon light, plus a glow of their own wherever the model says so (eyes, embers, crystals)
  function foeMaterial(options) {
    const material = toonMaterial({ vertexColors: true, ...options }), base = material.onBeforeCompile;
    material.onBeforeCompile = (shader, renderer) => {
      base.call(material, shader, renderer);
      shader.vertexShader = 'attribute float shine;\nvarying float vShine;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vShine = shine;');
      shader.fragmentShader = 'varying float vShine;\n' + shader.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += vColor.rgb * vShine * 0.9;');
    };
    material.customProgramCacheKey = () => 'foe';
    return material;
  }
  const hide = foeMaterial({}), haunt = foeMaterial({ emissive: 0x10242c, transparent: true, opacity: 0.92 });

  // Repaints the main colour of a model as `main`, and the second as `second` if given. Eyes, teeth and shadows stay.
  function repaint(source, main, second) {
    const key = source.uuid + main + '/' + second;
    if (painted.has(key)) return painted.get(key);
    const swatches = source.userData.swatches, counts = new Map(), hsl = {};
    for (const hex of swatches) counts.set(hex, (counts.get(hex) || 0) + 1);
    const color = new THREE.Color(), read = hex => { color.setHex(hex).getHSL(hsl, THREE.SRGBColorSpace); return { ...hsl }; };
    const colorful = [...counts].filter(([hex]) => { const c = read(hex); return c.s > 0.2 && c.l > 0.12 && c.l < 0.85; }).sort((a, b) => b[1] - a[1]);
    const first = colorful[0] && read(colorful[0][0]);
    const near = (a, b) => Math.min(Math.abs(a.h - b.h), 1 - Math.abs(a.h - b.h)) < 0.055;
    const other = first && colorful.map(([hex]) => read(hex)).find(c => !near(c, first));
    const swaps = new Map(), part = source.userData.part;
    if (part && main !== undefined) {
      // the coat takes the creature's colour, the belly a paler one; nose and eyes stay
      const coat = new THREE.Color(main);
      if (part.name === 'Main_Light') coat.lerp(new THREE.Color(0xffffff), 0.45);
      swaps.set(part.hex, part.name.startsWith('Main') ? coat : new THREE.Color(part.hex));
    } else for (const hex of counts.keys()) {
      const c = read(hex);
      let to = null, from = null;
      if (main !== undefined && first && c.s > 0.2 && near(c, first)) [to, from] = [main, first];
      else if (second !== undefined && other && c.s > 0.2 && near(c, other)) [to, from] = [second, other];
      const out = new THREE.Color(hex);
      if (to !== null) {
        const t = {};
        new THREE.Color(to).getHSL(t, THREE.SRGBColorSpace);
        out.setHSL(t.h, t.s, Math.min(0.95, Math.max(0.05, t.l + (c.l - from.l))), THREE.SRGBColorSpace);
      }
      swaps.set(hex, out);
    }
    const colors = new Float32Array(swatches.length * 3);
    swatches.forEach((hex, i) => swaps.get(hex).toArray(colors, i * 3));
    const geo = source.clone();
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    painted.set(key, geo);
    return geo;
  }

  // Builds the figure for a creature into `body`. Returns its height, or 0 if there is no model for it.
  function build(g, body, def, who = {}) {
    const pick = monsterModel(def);
    if (!pick) return 0;
    const [file, height] = pick, model = assets.monsters[file];
    if (model.parts) return buildFoe(g, body, def, who, file, model);
    const figure = assets.cloneSkinned(model.scene), k = height / model.height;
    const flies = file.startsWith('Flying_'), ghost = file === 'Flying_Ghost';
    figure.traverse(o => {
      if (!o.isMesh) return;
      o.geometry = repaint(o.geometry, def.color, def.cloth);
      o.material = ghost ? spirit : solid;
      o.castShadow = true;
      o.receiveShadow = false;
      o.frustumCulled = false;       // the bones carry it away from where its shape started
      o.raycast = () => {};          // clicks land on the simple shape below
    });
    figure.scale.multiplyScalar(k);
    const lift = def.bee ? 0.55 : flies ? 0.35 : 0;
    figure.position.y = lift - model.floor * k;
    body.add(figure);
    const hitbox = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, height, 8), new THREE.MeshBasicMaterial({ visible: false }));
    hitbox.position.y = lift + height / 2;
    body.add(hitbox);
    if (ghost) glow(body, def.color, 2.6, 0, lift + height * 0.5, 0, 0.35);

    const mixer = new THREE.AnimationMixer(figure);
    const find = (...names) => { for (const re of names) { const clip = model.clips.find(c => re.test(c.name)); if (clip) return mixer.clipAction(clip); } return null; };
    const acts = {
      idle: find(/^Flying_Idle$/, /^Idle$/),
      move: find(/^Fast_Flying$/, /^Gallop$/, /^Run$/, /^Walk$/),
      attack: find(/^Bite_Front$/, /^Attack$/, /^Attack_1$/, /^Weapon$/, /^Punch$/, /^Headbutt$/),
      hit: find(/HitRe/),
      death: find(/^Death1?$/),
    };
    const gaits = [find(/^Walk$/), find(/^Run$/)];
    // small things to do while nobody is bothering it
    const habits = [/^Jump$/, /^Yes$/, /^No$/, /^Dance$/, /^Wave$/, /^Duck$/, /^Eating$/, /^Idle_2$/, /^Idle_2_HeadLow$/]
      .map(re => find(re)).filter(Boolean);
    acts.move ||= acts.idle;          // some fliers have nothing but their hovering
    acts.idle.play();
    mixer.update(Math.random() * 2);        // so a pack does not breathe in step
    g.userData.model = { mixer, acts, gaits, habits, habitAt: null, idling: false, pace: 1, now: acts.idle, busy: 0, at: null, was: null, stride: 0, attackT: 0, casts: 0 };
    blob(g, 1.1);
    return lift + height;
  }

  function buildFoe(g, body, def, who, file, model) {
    const foe = FOES[file], look = monsterLook(def, file, who.champion);
    const wear = ['base', ...look.parts];
    // a spitting jelly has a mouth to spit with, so it is told from the others in its pack
    if (who.ranged && file === 'Blob_PinkBlob' && !wear.includes('x_maw')) wear.push('x_maw');
    const figure = assets.cloneSkinned(model.scene), meshes = [];
    figure.traverse(o => { if (o.isSkinnedMesh) meshes.push(o); });
    const worn = meshes.filter(o => wear.includes(o.name.slice(2))), keep = worn[0];
    let main = def.color;
    const second = def.cloth ?? def.leaf ?? look.second ?? new THREE.Color(def.color).lerp(new THREE.Color(0xffffff), 0.5).getHex();
    if (look.plated) main = new THREE.Color(def.color).multiplyScalar(0.45).getHex();     // armour in its colour over a darker body
    const key = [file, worn.map(o => o.name).join(), main, second, look.pattern].join('/');
    if (!painted.has(key)) painted.set(key, dressFoe(THREE, worn.map(o => model.parts[o.name.slice(2)]), { main, second, pattern: look.pattern, tall: foe.ref }));
    keep.geometry = painted.get(key);
    keep.material = file === 'Flying_Ghost' ? haunt : hide;
    keep.castShadow = true;
    keep.receiveShadow = false;
    // Those out of view are not drawn. The bones move it about, so the ball it is tested by is a generous one,
    // wide enough for a lunge or a fall.
    keep.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, foe.ref / 2, 0), Math.max(foe.ref, 2) * 1.5);
    keep.raycast = () => {};
    for (const o of meshes) if (o !== keep) o.removeFromParent();
    const [wide, high, long] = look.shape || [1, 1, 1];
    figure.scale.set(foe.k * wide, foe.k * high, foe.k * long);
    const lift = foe.lift || 0, height = foe.tall * high;
    figure.position.y = lift;
    body.add(figure);
    const hitbox = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, height, 8), new THREE.MeshBasicMaterial({ visible: false }));
    hitbox.position.y = lift + height / 2;
    body.add(hitbox);
    if (file === 'Flying_Ghost') glow(body, def.color, 2.6, 0, lift + height * 0.6, 0, 0.35);
    // a crown sits on whatever is really on top there: heads, caps and horns stand at very different heights
    if (who.crown !== undefined) {
      const p = keep.geometry.attributes.position;
      let top = 0;
      for (let i = 0; i < p.count; i++) {
        if (Math.abs(p.getX(i)) * foe.k * wide < 0.24 && Math.abs(p.getZ(i) * foe.k * long - who.crown) < 0.24) top = Math.max(top, p.getY(i) * foe.k * high);
      }
      g.userData.crownY = lift + (top || height) - 0.07;
    }

    const mixer = new THREE.AnimationMixer(figure);
    const find = name => { const clip = THREE.AnimationClip.findByName(model.clips, name); return clip ? mixer.clipAction(clip) : null; };
    const acts = { idle: find('Idle'), walk: find('Walk'), run: find('Run'), attack: find('Attack'), hit: find('HitReact'), death: find('Death') };
    acts.idle.play();
    mixer.update(Math.random() * 2);
    g.userData.model = { foe: true, mixer, acts, habits: [find('Idle_2'), find('Idle_2_HeadLow')].filter(Boolean), habitAt: null, idling: false,
      pace: 1, now: acts.idle, busy: 0, at: null, was: null, speed: 0, moving: false, running: false, attackT: 0, casts: 0, wound: false, casting: false,
      floats: !!foe.floats, ground: foe.floats ? null : [foe.walk * foe.k * long, foe.run * foe.k * long] };
    blob(g, 1.1);
    return lift + height;
  }

  // Legs move at the pace the ground goes by, blows are drawn back before they land, and nothing skates.
  function animateFoe(view, time, angry, m) {
    const d = view.userData.model, { acts } = d;
    const dt = d.at === null ? 0 : Math.min(0.1, Math.max(0, time - d.at));
    d.at = time;
    const at = view.position, moved = d.was ? Math.hypot(at.x - d.was.x, at.z - d.was.z) : 0;
    d.was = { x: at.x, z: at.z };
    if (dt > 0) d.speed += (Math.min(12, moved / dt) - d.speed) * Math.min(1, dt * 10);
    d.moving = d.speed > (d.moving ? 0.25 : 0.6);
    d.busy = Math.max(0, d.busy - dt);

    const casts = m?.fight?.casts.filter(c => c.shape !== 'pool') || [], attackT = m?.attackT || 0;
    const swing = (from, speed, busy) => {
      once(d, acts.attack, speed);
      acts.attack.time = from;
      d.busy = busy;
    };
    const blow = m && attackT > d.attackT + 0.3;
    if (casts.length > d.casts) {                       // a warned move: drawn back slowly, for as long as the warning
      const total = Math.max(0.4, casts[casts.length - 1].total || 1);
      swing(0, Math.min(1, 0.34 / total), total + 0.4);
      d.casting = true;
    } else if (casts.length < d.casts) {                // ...and let fly as it lands
      swing(0.4, 1, 0.7);
      d.casting = false;
    } else if (blow) {                                  // an ordinary blow: if the arm is not just coming through, put it there
      if (d.now !== acts.attack || acts.attack.time < 0.3 || acts.attack.time > 0.6) swing(0.42, 1, 0.65);
    } else if (!d.casting && angry && !d.moving && !d.wound && attackT > 0 && attackT <= 0.45) {
      swing(0.45 - attackT, 1, 0.65 + attackT);         // starts early, so the strike falls with the damage
      d.wound = true;
    }
    if (blow) d.wound = false;
    d.casts = casts.length;
    d.attackT = attackT;

    const hurt = view.userData.hitAt !== d.hitAt;
    d.hitAt = view.userData.hitAt;
    const swinging = d.now === acts.attack && d.busy > 0;
    if (swinging && d.moving && !d.casting && (acts.attack.time > 0.62 || acts.attack.time < 0.35)) { d.busy = 0; d.wound = false; }
    const calm = !angry && !d.moving && !hurt && !casts.length;
    if (d.idling && (!calm || !d.busy)) { d.idling = false; d.busy = 0; }
    d.habitAt ??= time + Math.random() * 8;
    if (calm && !d.busy && time > d.habitAt && d.habits.length) {
      once(d, d.habits[Math.floor(Math.random() * d.habits.length)], d.pace);
      d.idling = true;
      d.habitAt = time + d.busy + 3 + Math.random() * 9;
    }
    if (hurt && !d.busy && !d.moving) once(d, acts.hit, 1.2);
    else if (!d.busy && !d.moving) change(d, acts.idle, 0.2);
    else if (!d.busy) {
      const scale = view.scale.x || 1;
      let next = acts.run, rate = 1;
      if (d.ground) {
        const [walk, run] = d.ground.map(v => v * scale), between = Math.sqrt(walk * run);
        d.running = d.speed > between * (d.running ? 0.88 : 1.12);
        next = d.running ? acts.run : acts.walk;
        rate = Math.max(0.5, Math.min(2.4, d.speed / (d.running ? run : walk)));
      } else {
        d.running = d.speed > (d.running ? 2.6 : 3.4);
        next = d.running ? acts.run : acts.walk;
      }
      if (d.now !== next) {
        const other = d.now === acts.walk || d.now === acts.run ? d.now.time / d.now.getClip().duration : null;
        change(d, next, 0.18);
        if (other !== null) next.time = other * next.getClip().duration;     // the same foot keeps leading
      }
      next.timeScale = rate;
    }
    d.mixer.update(dt * (m?.freezeT > 0 ? 0.15 : calm && !d.moving ? d.pace : 1));
  }

  function change(d, next, fade = 0.15) {
    if (d.now === next) return;
    next.reset().setEffectiveWeight(1).play();
    next.crossFadeFrom(d.now, fade, false);
    d.now = next;
  }
  function once(d, act, speed = 1) {
    if (!act) return;
    act.setLoop(THREE.LoopOnce);
    act.clampWhenFinished = true;
    act.timeScale = speed;
    if (d.now === act) act.reset().play();
    else change(d, act, 0.08);
    d.busy = act.getClip().duration / speed;
  }

  // Plays what the creature is doing. `m` is the monster itself.
  function animate(view, time, angry, m, minion) {
    const d = view.userData.model;
    if (d.foe) return animateFoe(view, time, angry, m);
    const dt = d.at === null ? 0 : Math.min(0.1, Math.max(0, time - d.at));
    d.at = time;
    const at = view.position, moved = d.was ? Math.hypot(at.x - d.was.x, at.z - d.was.z) : 0;
    d.was = { x: at.x, z: at.z };
    d.stride += ((moved > 0.005 ? 1 : 0) - d.stride) * 0.25;
    const casts = m?.fight?.casts.length || 0;
    const struck = !minion && m && (m.attackT > d.attackT + 0.3 || casts > d.casts || ((m.champion || m.elite) && casts < d.casts));   // a champion bites again as its blow lands
    d.attackT = m?.attackT || 0;
    d.casts = casts;
    const hurt = view.userData.hitAt !== d.hitAt;
    d.hitAt = view.userData.hitAt;
    d.busy = Math.max(0, d.busy - dt);
    const moving = d.moving ?? d.stride > 0.4;
    if (minion && d.acts.attack) swingFor(d, m, moving);
    const calm = !angry && (d.moving === undefined ? d.stride < 0.1 : !moving) && !struck && !hurt;
    if (d.idling && (!calm || !d.busy)) { d.idling = false; d.busy = 0; }      // drop it the moment something happens
    d.habitAt ??= time + Math.random() * 8;
    if (calm && !d.busy && time > d.habitAt && d.habits.length) {
      once(d, d.habits[Math.floor(Math.random() * d.habits.length)], d.pace);
      d.idling = true;
      d.habitAt = time + d.busy + 3 + Math.random() * 9;
    }
    if (struck) once(d, d.acts.attack, 1.4);
    else if (hurt && !d.busy) once(d, d.acts.hit, 1.6);
    else if (!d.busy) change(d, moving ? d.acts.move : d.acts.idle);
    d.mixer.update(dt * (m?.freezeT > 0 ? 0.15 : calm ? d.pace : 1));
    // a model with no attack of its own dips forward as it strikes
    if (!d.acts.attack) {
      d.lunge = struck ? 1 : Math.max(0, (d.lunge || 0) - dt * 3);
      const body = view.children[0];
      if (body) { body.rotation.x = Math.sin(d.lunge * Math.PI) * 0.45; body.position.z = Math.sin(d.lunge * Math.PI) * 0.5; }
    }
  }

  // A minion's attack starts before its blow, so the two land together: a slow draw back, then all at once.
  const WIND = 0.42;
  function swingFor(d, m, moving) {
    const hits = m.hits || 0, attack = d.acts.attack;
    d.hits ??= hits;
    const start = () => { once(d, attack, 1); d.busy = 0.95; d.wound = true; };
    if (m.fighting && !moving && !d.wound && m.attackT <= WIND && m.attackT > 0) start();
    if (hits > d.hits) {
      // the blow is now: if the arm is not just coming through (caught out, or wound up too early), put it there
      if (d.now !== attack || attack.time < 0.2 || attack.time > 0.55) { start(); attack.time = 0.32; }
      d.wound = false;
    }
    d.hits = hits;
    if (d.now === attack) attack.timeScale = attack.time < 0.27 ? 0.72 : attack.time < 0.5 ? 2.1 : 0.85;
  }

  function fall(view) {
    const d = view.userData.model;
    if (d) { d.busy = 0; once(d, d.acts.death, 1.3); }
  }
  function rise(view) {
    const d = view.userData.model;
    if (!d) return;
    d.mixer.stopAllAction();
    d.now = d.acts.idle;
    d.busy = 0;
    d.was = null;
    d.acts.idle.reset().play();
  }
  // Keeps a dying creature moving after the game has already counted it out.
  function dying(view, time) {
    const d = view.userData.model;
    d.mixer.update(Math.min(0.1, Math.max(0, time - d.at)));
    d.at = time;
  }

  return { build, animate, fall, rise, dying };
}
