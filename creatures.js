// Animated monster models (assets/monsters), repainted in each creature's own colours.
// Creatures the packs have nothing for (boars, beetles) are still built in art.js.
'use strict';

// Which model stands for a creature, and how tall it is before the creature's own size.
function monsterModel(def) {
  if (def.model) return [def.model, 2];
  switch (def.body || (def.bee ? 'bee' : 'jelly')) {
    case 'jelly': return ['Blob_PinkBlob', 1.5];
    case 'shroom': return def.mend ? ['Blob_Mushnub_Evolved', 2] : ['Blob_Mushnub', 1.85];
    case 'goblin':
      if (def.mend) return ['Big_Tribal', 2.1];
      if (def.size > 1.3) return ['Big_Orc_Skull', 1.9];
      return def.size < 0.95 ? ['Blob_Orc', 1.6] : ['Big_Orc', 2];
    case 'yeti': return def.size < 1.2 ? ['Blob_Yeti', 1.75] : ['Big_Yeti', 2];
    case 'golem': return def.name === 'War Golem' ? ['Flying_Goleling_Evolved', 2] : ['Flying_Goleling', 1.8];
    case 'wisp': return ['Flying_Ghost', 1.45];
    case 'penguin': return ['Blob_Pigeon', 1.55];
    case 'wolf': return ['Wolf', 1.6];
    case 'treant': return [def.size < 1 ? 'Tree01' : 'Tree02', 2.3];
    case 'bee': return def.boss || def.name === 'Soldier Bee' ? ['Flying_Armabee_Evolved', 1.5] : ['Flying_Armabee', 1.35];
    default: return null;
  }
}

const MONSTER_FILES = ['Blob_PinkBlob', 'Blob_Mushnub', 'Blob_Mushnub_Evolved', 'Blob_Pigeon', 'Blob_Orc', 'Blob_Yeti',
  'Big_Yeti', 'Big_Orc', 'Big_Orc_Skull', 'Big_Tribal',
  'Wolf', 'Flying_Ghost', 'Flying_Goleling', 'Flying_Goleling_Evolved', 'Flying_Armabee', 'Flying_Armabee_Evolved',
  'Flying_Demon', 'Big_Demon', 'Reaver_Demon'];     // the warlock's imp, demon and reaver

// Reads the model files once. Each vertex gets its colour from the shared palette picture, so it can be repainted.
async function loadMonsters(THREE, loader) {
  const models = {};
  await Promise.all(MONSTER_FILES.map(async file => {
    const gltf = await loader.loadAsync(`assets/monsters/${file}.gltf`);
    const scene = gltf.scene, bounds = new THREE.Box3();
    scene.updateMatrixWorld(true);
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
  await loadTrees(THREE, loader, models);
  return models;
}

// The two tree creatures come as FBX, each with one painted picture.
async function loadTrees(THREE, loader, models) {
  const { FBXLoader } = await import('three/addons/loaders/FBXLoader.js');
  await Promise.all(['Tree01', 'Tree02'].map(async file => {
    // whatever picture the file asks for by name, it gets the one that ships with it
    const manager = new THREE.LoadingManager();
    manager.setURLModifier(url => /\.(png|jpe?g|tga|tif)$/i.test(url) ? `assets/monsters/${file}.png` : url);
    const [scene, picture] = await Promise.all([
      new FBXLoader(manager).loadAsync(`assets/monsters/${file}.fbx`),
      new THREE.ImageLoader().loadAsync(`assets/monsters/${file}.png`),
    ]);
    const bounds = new THREE.Box3();
    scene.updateMatrixWorld(true);
    scene.traverse(o => {
      if (!o.isMesh) return;
      o.computeBoundingBox?.();
      if (!o.boundingBox) o.geometry.computeBoundingBox();
      bounds.union((o.boundingBox || o.geometry.boundingBox).clone().applyMatrix4(o.matrixWorld));
    });
    const clips = scene.animations.map(c => Object.assign(c.clone(), { name: c.name.split('|').pop() }));
    models[file] = { scene, clips, picture, height: bounds.max.y - bounds.min.y, floor: bounds.min.y };
  }));
}

// `toonMaterial`, `glow` and `blob` come from art.js.
function createCreatures(THREE, scene, assets, { toonMaterial, glow, blob }) {
  const solid = toonMaterial({ vertexColors: true });
  const spirit = toonMaterial({ vertexColors: true, emissive: 0x2a5a66, transparent: true, opacity: 0.88 });
  const painted = new Map();       // geometry per model part and colouring, shared by every monster of a kind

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

  // The tree creatures' picture, with the bark and the moss in this creature's colours.
  function bark(file, def) {
    const key = `${file}/${def.color}/${def.leaf}`;
    if (painted.has(key)) return painted.get(key);
    const picture = assets.monsters[file].picture, canvas = document.createElement('canvas');
    canvas.width = picture.width; canvas.height = picture.height;
    const g = canvas.getContext('2d', { willReadFrequently: true });
    g.drawImage(picture, 0, 0);
    const data = g.getImageData(0, 0, canvas.width, canvas.height), px = data.data;
    const rgb = hex => [hex >> 16 & 255, hex >> 8 & 255, hex & 255];
    const wood = rgb(def.color), moss = rgb(def.leaf ?? 0x6aa84c);
    for (let i = 0; i < px.length; i += 4) {
      const [r, gr, b] = [px[i], px[i + 1], px[i + 2]], light = (r + gr + b) / 3;
      const mossy = gr > r * 0.95 && gr > b * 1.2;
      const to = mossy ? moss : wood, mix = mossy ? 0.85 : 0.6, shade = light / (mossy ? 90 : 120);
      for (let k = 0; k < 3; k++) px[i + k] = Math.min(255, px[i + k] * (1 - mix) + to[k] * shade * mix);
    }
    g.putImageData(data, 0, 0);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    const material = toonMaterial({ map });
    painted.set(key, material);
    return material;
  }

  // Builds the figure for a creature into `body`. Returns its height, or 0 if there is no model for it.
  function build(g, body, def) {
    const pick = monsterModel(def);
    if (!pick) return 0;
    const [file, height] = pick, model = assets.monsters[file];
    const figure = assets.cloneSkinned(model.scene), k = height / model.height;
    const flies = file.startsWith('Flying_'), ghost = file === 'Flying_Ghost';
    // bees keep their stripes; yetis stay white with their own colour on the face and hands
    // mushrooms wear their colour on the cap, which is the model's second colour
    const capped = file.includes('Mushnub');
    const main = capped || file.includes('Yeti') ? undefined : def.color;
    const second = capped || file.includes('Yeti') ? def.color : def.cloth;
    figure.traverse(o => {
      if (!o.isMesh) return;
      if (model.picture) o.material = bark(file, def);
      else {
        o.geometry = repaint(o.geometry, main, second);
        o.material = ghost ? spirit : solid;
      }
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
