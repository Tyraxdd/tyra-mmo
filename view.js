// Camera, effects and input. Models and scenery live in art.js.
'use strict';

const SETTINGS_KEY = 'emberfall-settings-v1';
const QUALITY = {
  low:    { scale: 0.7, shadows: 0,    decor: 0,   fog: [65, 110] },
  medium: { scale: 1,   shadows: 1024, decor: 0.5, fog: [78, 135] },
  high:   { scale: 2,   shadows: 2048, decor: 1,   fog: [90, 170] },
};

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

(async function main() {
  let THREE;
  try {
    THREE = await import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js');
  } catch {
    $('picker').innerHTML = '<h1>Could not load the 3D library</h1><p>The first load needs an internet connection.</p>';
    return;
  }

  const settings = load(SETTINGS_KEY, { quality: 'medium' }, s => QUALITY[s.quality]);
  let sim = null, hero = null, wornKey = null, lastWorn = '{}';

  // Rebuild the player's figure whenever what they wear changes.
  function refreshHero(character = sim.character) {
    const { equip, classId } = character, worn = {};
    for (const slot of ARMOR_SLOTS) if (equip[slot]) worn[slot] = equip[slot].armorType;
    if (equip.weapon) worn.weapon = CLASSES[classId].weapon;
    if (worn.weapon && TREES[classId].some(t => t.nodes.some(n => n.fx?.dual && character.ranks[n.id]))) worn.weapon = 'Twin Swords';
    if (equip.cloak) worn.cloak = true;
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
  $('game').appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xbfe6e0);
  scene.fog = new THREE.Fog(0xbfe6e0, 48, 95);
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 300);
  scene.add(new THREE.HemisphereLight(0xfff6e4, 0x7d8a96, 1.55));
  const sun = new THREE.DirectionalLight(0xffe2ac, 1.45);
  Object.assign(sun.shadow.camera, { left: -58, right: 58, top: 58, bottom: -58, far: 130 });
  scene.add(sun, sun.target);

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
  const art = createArt(THREE, scene);
  art.buildWorld();

  // ---- graphics quality ----
  function applyQuality() {
    const q = QUALITY[settings.quality];
    renderer.setPixelRatio(q.scale >= 2 ? Math.min(devicePixelRatio, 2) : q.scale);
    renderer.setSize(innerWidth, innerHeight);
    renderer.shadowMap.enabled = q.shadows > 0;
    sun.castShadow = q.shadows > 0;
    if (q.shadows) {
      sun.shadow.mapSize.set(q.shadows, q.shadows);
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
    }
    scene.traverse(o => { for (const m of [o.material].flat()) if (m) m.needsUpdate = true; });
    art.setDetail(q.decor);
    scene.fog.near = q.fog[0];
    scene.fog.far = q.fog[1];
    store(SETTINGS_KEY, settings);
  }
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
  const RARITY_COLOR = { common: 0xe8e2d0, rare: 0x4fa8ff, epic: 0xc86bff };

  const addEffect = (life, update, remove) => effects.push({ t: 0, life, update, remove });
  function flatRing(x, z, inner, outer, color, opacity) {
    const r = new THREE.Mesh(new THREE.RingGeometry(inner, outer, 40),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false }));
    r.rotation.x = -Math.PI / 2;
    r.position.set(x, 0.12, z);
    scene.add(r);
    return r;
  }
  const dispose = o => { scene.remove(o); o.geometry.dispose(); o.material.dispose(); };

  const zoneViews = new Map();
  let petView = null, spinT = 0, ghost = false;
  function syncEffects(time, dt) {
    for (const zone of sim.zones) {
      if (zoneViews.has(zone)) continue;
      const disc = flatRing(zone.x, zone.z, zone.trap ? 0.5 : 0.05, zone.trap ? 1.1 : zone.r, zone.color, zone.trap ? 0.9 : 0.35);
      zoneViews.set(zone, disc);
    }
    for (const [zone, disc] of zoneViews) {
      if (!sim.zones.includes(zone)) { dispose(disc); zoneViews.delete(zone); continue; }
      if (!zone.trap) disc.material.opacity = 0.28 + 0.12 * Math.sin(time * 6);
    }
    const pet = sim.player.pet;
    if (petView && petView.userData.type !== pet?.type) { scene.remove(petView); petView = null; }
    if (pet) {
      if (!petView) { petView = art.makePet(pet.type); petView.userData.type = pet.type; }
      petView.position.set(pet.x, Math.abs(Math.sin(time * 5)) * 0.08, pet.z);
      petView.rotation.y = pet.face;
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

  function syncLoot(time) {
    const near = sim.nearestDrop();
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
        v = { model, glow, label: element('loot ' + d.item.rarity) };
        lootViews.set(d.id, v);
      }
      v.model.children[0].position.y = Math.sin(time * 3 + d.id) * 0.12 + 0.1;
      v.model.children[0].rotation.y = time * 1.5;
      const s = project(d.x, 1.1, d.z);
      v.label.style.display = s.visible && Math.hypot(d.x - sim.player.x, d.z - sim.player.z) < 42 ? '' : 'none';
      v.label.textContent = (d === near ? '[F] ' : '') + d.item.name;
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
  const dollArt = createArt(THREE, dollScene);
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

  const hud = createHud({
    portrait,
    getSim: () => sim,
    settings,
    onSettings: applyQuality,
    onChangeClass: () => showSelect(),
  });

  function handleEvent(ev) {
    if (ev.type === 'float') {
      const e = element('float');
      e.textContent = ev.text;
      e.style.color = ev.color;
      const jitter = Math.random() * 30 - 15;
      addEffect(1, k => {
        const s = project(ev.x, 2.4, ev.z);
        e.style.transform = `translate(${s.x + jitter}px, ${s.y - k * 45}px) translate(-50%,-50%)`;
        e.style.opacity = 1 - k * k;
      }, () => e.remove());
    } else if (ev.type === 'ring') {
      const r = flatRing(ev.x, ev.z, 0.78, 1, ev.color, 0.9);
      addEffect(0.5, k => { r.scale.setScalar(ev.radius * (0.3 + 0.7 * k)); r.material.opacity = 0.9 * (1 - k); },
        () => dispose(r));
    } else if (ev.type === 'spin') {
      spinT = 0.5;
    } else if (ev.type === 'bolt') {
      const b = new THREE.Mesh(ball(0.22, 0), new THREE.MeshBasicMaterial({ color: ev.color }));
      scene.add(b);
      addEffect(0.18, k => b.position.set(
        ev.from.x + (ev.to.x - ev.from.x) * k, 1.1, ev.from.z + (ev.to.z - ev.from.z) * k), () => dispose(b));
    } else if (ev.type === 'open') {
      hud.openNpc(ev.npc);
    } else if (ev.type === 'travel') {
      keys.clear();
      holding = false;
      hud.closeAll();
      hud.loading(ev.to);
      const travelling = sim;
      setTimeout(() => { if (sim === travelling) { sim.arrive(); hud.loaded(); } }, 1900);
    } else if (ev.type === 'msg') {
      hud.message(ev.text, ev.rarity);
    } else if (ev.type === 'banner') {
      art.levelUp(sim.player, addEffect);
      hud.banner(ev.text, ev.detail);
    } else if (ev.type === 'saved') {
      hud.refresh();
    }
  }

  // ---- input ----
  // Camera distance: 1 is the default, the mouse wheel moves it closer or farther.
  let zoom = 1;
  addEventListener('wheel', e => {
    if (sim && e.target === renderer.domElement) zoom = clamp(zoom * (e.deltaY > 0 ? 1.08 : 1 / 1.08), 0.65, 1.3);
  }, { passive: true });
  const keys = new Set();
  const ray = new THREE.Raycaster();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  let holding = false, mouse = { x: 0, y: 0 };

  function pointerRay() {
    ray.setFromCamera({ x: mouse.x / innerWidth * 2 - 1, y: -mouse.y / innerHeight * 2 + 1 }, camera);
  }
  function walkToPointer() {
    pointerRay();
    const hit = ray.ray.intersectPlane(groundPlane, new THREE.Vector3());
    if (hit) sim.moveTo(hit.x, hit.z);
  }
  renderer.domElement.addEventListener('pointerdown', e => {
    if (!sim || e.button !== 0) return;
    mouse = { x: e.clientX, y: e.clientY };
    pointerRay();
    const alive = views.filter((v, i) => v && v.visible && sim.monsters[i].deadT <= 0);
    const hit = ray.intersectObjects(alive, true)[0];
    const person = ray.intersectObjects(art.npcViews(), true)[0];
    const npc = person && NPCS.find(n => n.id === person.object.userData.npcId);
    if (hit) sim.setTarget(sim.monsters[hit.object.userData.monsterId]);
    else if (npc && dist(sim.player, npc) <= INTERACT_RANGE) sim.interact(npc);
    else { holding = true; walkToPointer(); }
  });
  addEventListener('pointermove', e => { mouse = { x: e.clientX, y: e.clientY }; });
  addEventListener('pointerup', () => { holding = false; });
  addEventListener('blur', () => { holding = false; keys.clear(); });
  addEventListener('keydown', e => {
    if (!sim || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    // One press, one cast: holding the key down does not repeat it.
    if (k >= '1' && k <= String(BAR_SLOTS)) { if (!e.repeat) sim.cast(+k - 1); }
    else if (k === 'f') { if (sim.nearestDrop()) sim.pickup(); else sim.interact(); }
    else if (k === 'q') sim.usePotion('health');
    else if (k === 'e') sim.usePotion('mana');
    else if (k === 't') hud.toggle('talents');
    else if (k === 'i' || k === 'b') hud.toggle('bag');
    else if (k === 'm') hud.toggle('map');
    else if (k === 'escape') {
      if (hud.openPanel()) hud.closeAll();
      else if (sim.player.target) sim.setTarget(null);
      else hud.toggle('settings');
    } else if (k === 'tab') { e.preventDefault(); sim.nextTarget(); }
    else keys.add(k);
  });
  addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));

  function direction() {
    const x = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
    const z = (keys.has('s') || keys.has('arrowdown') ? 1 : 0) - (keys.has('w') || keys.has('arrowup') ? 1 : 0);
    return x || z ? { x: x / Math.hypot(x, z), z: z / Math.hypot(x, z) } : null;
  }

  // ---- start / class select ----
  function clearViews() {
    for (const v of views) if (v) { scene.remove(v); v.userData.plate.remove(); }
    views.length = 0;
    for (const [id, v] of lootViews) removeLoot(id, v);
  }

  function monsterView(m) {
    const v = art.makeMonster(m);
    const plate = element('plate');
    plate.innerHTML = `<span>${m.def.name} <small>${m.level}</small></span><div><b></b></div>`;
    v.userData.plate = plate;
    return v;
  }

  function start(character) {
    sim = createSim(character);
    wornKey = null;
    refreshHero();
    clearViews();
    $('picker').hidden = true;
    $('hud').hidden = false;
    hud.start();
    hud.message('Welcome to Tyra MMO. The north gate leads to the meadow.');
  }

  // ---- character select: five slots, with the chosen character standing in town ----
  let chosen = 0, shown = null, draft = null;

  async function showSelect() {
    draft = null;
    sim = null;
    keys.clear();
    holding = false;
    clearViews();
    $('hud').hidden = true;
    $('loading').hidden = true;
    const slots = await Account.list();
    shown = slots[chosen];
    wornKey = null;
    if (hero) scene.remove(hero);
    hero = null;

    const el = $('picker');
    el.hidden = false;
    el.className = '';
    el.innerHTML = '<h1>Tyra MMO</h1><p class="note">Testing build: names and looks are remembered; levels and gear reset on refresh.</p>' +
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
      make('.actions', 'Quick create', 'remove', () => startCreator({ look: randomLook(),
        name: TEST_NAMES[Math.floor(Math.random() * TEST_NAMES.length)], step: 'class' }));
    }
    slots.forEach((character, i) => {
      const b = make('.slots', '', 'charslot' + (i === chosen ? ' chosen' : ''), () => { chosen = i; showSelect(); });
      if (character) {
        const cls = CLASSES[character.classId];
        b.innerHTML = `<span>${ICONS[cls.skills[0].id]}</span><b></b><small>${cls.name} · ${character.level}</small>`;
        b.querySelector('b').textContent = character.name;
        b.ondblclick = () => start(character);
      } else b.innerHTML = '<span>+</span><small>New character</small>';
    });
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
  let last = performance.now(), time = 0, prev = { x: 0, z: 0 };
  function frame(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    time += dt;
    requestAnimationFrame(frame);

    let focus = { x: 0, z: 2 };
    if (sim) {
      const p = sim.player;
      sim.setDir(direction());
      if (holding && p.deadT <= 0 && !p.target) walkToPointer();
      sim.update(dt);
      sim.events.splice(0).forEach(handleEvent);
      focus = p;

      const moving = Math.hypot(p.x - prev.x, p.z - prev.z) > 0.01;
      prev = { x: p.x, z: p.z };
      refreshHero();
      hero.position.set(p.x, moving ? Math.abs(Math.sin(time * 12)) * 0.12 : 0, p.z);
      hero.rotation.y = p.face;
      hero.rotation.z = p.deadT > 0 ? Math.PI / 2 : 0;
      art.animateHero(hero, time, moving, !!p.casting);
    }

    if (sim) {
      camera.position.set(focus.x, 28 * zoom, focus.z + 25 * zoom);
      camera.lookAt(focus.x, 0.8, focus.z - 0.8);
    } else {
      // character select: a close view of the chosen character in front of the fountain
      // while creating, move closer and leave room for the panel on the right
      if (draft) { camera.position.set(1.4, 3.3, 18.6); camera.lookAt(1.4, 1.7, 11); }
      else { camera.position.set(0, 4.4, 23); camera.lookAt(0, 1.1, 11); }
      if (shown) {
        refreshHero(shown);
        hero.position.set(0, 0, 11);
        hero.rotation.set(0, Math.sin(time * 0.6) * 0.35, 0);
        art.animateHero(hero, time, false, false);
      }
    }
    camera.updateMatrixWorld();
    sun.position.set(focus.x - 12, 24, focus.z + 10);
    sun.target.position.set(focus.x, 0, focus.z);

    targetRing.visible = !!(sim && sim.player.target);
    if (sim) {
      sim.monsters.forEach((m, i) => {
        const close = Math.abs(m.x - sim.player.x) < 80 && Math.abs(m.z - sim.player.z) < 80;
        if (!views[i]) {
          if (!close) return;
          views[i] = monsterView(m);
        }
        const v = views[i], plate = v.userData.plate;
        v.visible = close && m.deadT <= 0;
        if (!v.visible) { plate.style.display = 'none'; return; }
        v.position.set(m.x, 0, m.z);
        art.animateMonster(v, time, m.angry);
        v.rotation.y = m.face;
        const s = project(m.x, 2.2 * m.def.size + 0.2, m.z);
        const near = v.visible && s.visible && dist(sim.player, m) < 48;
        plate.style.display = near ? '' : 'none';
        if (near) {
          place(plate, s);
          plate.classList.toggle('angry', m.angry);
          plate.querySelector('b').style.width = 100 * m.hp / m.maxHp + '%';
        }
      });
      const t = sim.player.target;
      if (t) { targetRing.position.set(t.x, 0.1, t.z); targetRing.scale.setScalar(t.def.size); }
      syncLoot(time);
      syncEffects(time, dt);
      hud.update();
      if (hud.openPanel() === 'bag') drawPortrait(time);
    }

    for (let i = effects.length - 1; i >= 0; i--) {
      const fx = effects[i];
      fx.t += dt;
      if (fx.t >= fx.life) { fx.remove(); effects.splice(i, 1); }
      else fx.update(fx.t / fx.life);
    }
    art.animateWorld(time);
    renderer.render(scene, camera);
  }

  showSelect();
  requestAnimationFrame(frame);
})();
