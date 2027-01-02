// People: players, bots and townsfolk. Bodies, clothes, movements and weapons are free CC0 models
// (assets/people and assets/weapons); hair, hats, helmets and jewellery are built in heads.js to fit each head.
'use strict';

const PEOPLE_PARTS = ['Peasant_Arms', 'Peasant_Body', 'Peasant_Feet', 'Peasant_Legs', 'Ranger_Acc_Pauldron', 'Ranger_Arms',
  'Ranger_Arms_Bracer', 'Ranger_Body', 'Ranger_Body_Belts', 'Ranger_Feet_Boots', 'Ranger_Feet_Kneepads', 'Ranger_Head_Hood', 'Ranger_Legs'];
// The finer armor, worn from HIGH_LEVEL gear on (the paid "Source" outfits of the same pack). One design and one
// painting per class, so the pieces always match. `cloth` and `metal` say which hues of the painting a player's own
// colour would replace (character.look.dye), so armor can be recoloured without new pictures.
const HIGH_LEVEL = 30;
const HIGH_PARTS = {
  Knight: ['Acc_Pauldrons_Round', 'Acc_Pauldrons_Spike', 'Acc_Scarf', 'Arms', 'Body_Armor', 'Body_Cloth', 'Feet_Armor', 'Head_Armet', 'Head_Horns', 'Legs_Armor'],
  Noble: ['Acc_Gorget', 'Acc_Pauldron', 'Arms', 'Body', 'Feet', 'Head_Crown', 'Legs'],
  Wizard: ['Arms', 'Body', 'Body_Belt', 'Feet', 'Legs'],
};
const knight = { set: 'Knight', arms: ['Arms'], legs: ['Legs_Armor'], feet: ['Feet_Armor'] };
const noble = { set: 'Noble', body: ['Body', 'Acc_Gorget'], arms: ['Arms'], legs: ['Legs'], feet: ['Feet'], head: 'Head_Crown', crown: true, shoulders: 'Acc_Pauldron' };
// the ranger set is the free one already in the game, in its own paintings
const ranger = { set: 'Ranger', body: ['Body', 'Body_Belts'], arms: ['Arms', 'Arms_Bracer'], legs: ['Legs'], feet: ['Feet_Boots', 'Feet_Kneepads'], head: 'Head_Hood', shoulders: 'Acc_Pauldron' };
const HIGH_ARMOR = {
  rogue: { ...ranger, paint: 'Ranger_2', match: [0x2e2a30, 0x4a3426], cape: [0x26232a, 0x5c5a66], dark: true },
  hunter: { ...ranger, paint: 'Ranger', match: [0x3f7a2c, 0x7a5230], cape: [0x356a28, 0xb08a44], cloth: [0.2, 0.45] },
  paladin: { ...knight, paint: 'Knight_2', match: [0xb07f2c, 0x2f4f8a], cape: [0x2f4f8a, 0xc79a3a], body: ['Body_Cloth'], head: 'Head_Horns', shoulders: 'Acc_Pauldrons_Spike', cloth: [0.52, 0.7], metal: [0.06, 0.17] },
  warrior: { ...knight, paint: 'Knight', match: [0xa9b0b6, 0x8a2a24], cape: [0x9c2f28, 0xb9bfc4], body: ['Body_Armor', 'Acc_Scarf'], head: 'Head_Armet', shoulders: 'Acc_Pauldrons_Round', cloth: [0.93, 0.03] },
  wizard: { ...noble, paint: 'Noble_2', match: [0x2c4a6e, 0x6b4a2e], cape: [0x2c4a6e, 0xd9c9a0], cloth: [0.52, 0.7], metal: [0.09, 0.16] },
  priest: { ...noble, paint: 'Noble_3', match: [0x3c6230, 0x6b4a2e], cape: [0x3c6230, 0xd9c9a0], cloth: [0.2, 0.45], metal: [0.09, 0.16] },
  warlock: { ...noble, paint: 'Noble', match: [0x7a2a2c, 0x4a2a22], cape: [0x7a2a2c, 0xc79a3a], cloth: [0.95, 0.03], metal: [0.09, 0.16] },
  enchanter: { set: 'Wizard', paint: 'Wizard_2', match: [0x552660, 0x9a7426], cape: [0x552660, 0xc79a3a], body: ['Body', 'Body_Belt'], arms: ['Arms'], legs: ['Legs'], feet: ['Feet'], hood: [0x5c2a66, 0x9a7426], cloth: [0.72, 0.93], metal: [0.08, 0.16] },
};
const PEOPLE_WEAPONS = ['sword_1handed', 'sword_2handed', 'dagger', 'axe_2handed', 'bow_withString', 'staff', 'wand',
  'shield_badge', 'shield_round', 'shield_square', 'spellbook_closed', 'spellbook_open', 'quiver', 'arrow_bow',
  'sword_B', 'sword_D', 'sword_E', 'axe_B', 'dagger_A', 'dagger_B', 'staff_A', 'staff_B', 'wand_A', 'shield_B', 'shield_C',
  'bow_A_withString', 'bow_B_withString', 'bow', 'bow_A', 'bow_B',
  // the Hive's own gear, made in Blender from the free weapons
  'bee_sword', 'bee_greatsword', 'bee_dagger', 'bee_staff', 'bee_bow', 'bee_orb', 'bee_shield', 'bee_buckler', 'bee_tome',
  'bee_grimoire', 'bee_pot', 'bee_charm', 'bee_quiver', 'bee_sheath',
  // the Belfry's frozen gear, made the same way
  'frost_sword', 'frost_greatsword', 'frost_dagger', 'frost_staff', 'frost_bow', 'frost_orb', 'frost_shield', 'frost_buckler', 'frost_tome',
  'frost_grimoire', 'frost_pot', 'frost_charm', 'frost_quiver', 'frost_sheath',
  'forge_sword', 'forge_greatsword', 'forge_dagger', 'forge_staff', 'forge_bow', 'forge_orb', 'forge_shield', 'forge_buckler', 'forge_tome', 'forge_grimoire', 'forge_pot', 'forge_charm', 'forge_quiver', 'forge_sheath',
  'crown_sword', 'crown_greatsword', 'crown_dagger', 'crown_staff', 'crown_bow', 'crown_orb', 'crown_shield', 'crown_buckler', 'crown_tome', 'crown_grimoire', 'crown_pot', 'crown_charm', 'crown_quiver', 'crown_sheath',
  // the Starless Vault's and the Sun King's
  'abyss_sword', 'abyss_greatsword', 'abyss_dagger', 'abyss_staff', 'abyss_bow', 'abyss_orb', 'abyss_shield', 'abyss_buckler', 'abyss_tome', 'abyss_grimoire', 'abyss_pot', 'abyss_charm', 'abyss_quiver', 'abyss_sheath',
  'sun_sword', 'sun_greatsword', 'sun_dagger', 'sun_staff', 'sun_bow', 'sun_orb', 'sun_shield', 'sun_buckler', 'sun_tome', 'sun_grimoire', 'sun_pot', 'sun_charm', 'sun_quiver', 'sun_sheath',
  // the six sets of level 150 and up, with their armor ornaments (endgear.py)
  ...['mire', 'prism', 'caldera', 'storm', 'eclipse', 'voidking'].flatMap(set => ['sword', 'greatsword', 'dagger', 'staff', 'bow', 'orb', 'shield', 'buckler',
    'tome', 'grimoire', 'pot', 'charm', 'quiver', 'sheath', 'helm', 'pauldron', 'back', 'belt', 'cuff', 'knee'].map(kind => `${set}_${kind}`))];
// The Queen's weapons and the Broodguard's off-hands have shapes of their own.
const BEE_WEAPONS = { Sword: 'bee_sword', 'Twin Swords': 'bee_sword', Greatsword: 'bee_greatsword', Daggers: 'bee_dagger', Staff: 'bee_staff', Bow: 'bee_bow', Orb: 'bee_orb' };
const BEE_OFFHANDS = { paladin: 'bee_shield', warrior: 'bee_buckler', wizard: 'bee_tome', warlock: 'bee_grimoire', priest: 'bee_pot', enchanter: 'bee_charm', hunter: 'bee_quiver', rogue: 'bee_sheath' };
// So do the Belfry's weapons and off-hands.
const reskin = (set, prefix) => Object.fromEntries(Object.entries(set).map(([kind, name]) => [kind, name.replace('bee_', prefix + '_')]));
const DUNGEON_WEAPONS = { queen: BEE_WEAPONS, frost: reskin(BEE_WEAPONS, 'frost'), bell: reskin(BEE_WEAPONS, 'frost'), forge: reskin(BEE_WEAPONS, 'forge'), crown: reskin(BEE_WEAPONS, 'crown'), abyss: reskin(BEE_WEAPONS, 'abyss'), sun: reskin(BEE_WEAPONS, 'sun'),
  ...Object.fromEntries(['mire', 'prism', 'caldera', 'storm', 'eclipse', 'voidking'].map(set => [set, reskin(BEE_WEAPONS, set)])) };
const DUNGEON_OFFHANDS = { brood: BEE_OFFHANDS, frost: reskin(BEE_OFFHANDS, 'frost'), forge: reskin(BEE_OFFHANDS, 'forge'), crown: reskin(BEE_OFFHANDS, 'crown'), abyss: reskin(BEE_OFFHANDS, 'abyss'), sun: reskin(BEE_OFFHANDS, 'sun'),
  ...Object.fromEntries(['mire', 'prism', 'caldera', 'storm', 'eclipse', 'voidking'].map(set => [set, reskin(BEE_OFFHANDS, set)])) };
// Each kind of weapon and off-hand comes in three looks; an item keeps its look, and its icon matches (gear.js).
const WEAPON_LOOKS = {
  sword: ['sword_1handed', 'sword_D', 'sword_B'],
  greatsword: ['sword_2handed', 'sword_E', 'axe_B'],
  daggers: ['dagger', 'dagger_A', 'dagger_B'],
  staff: ['staff_A', 'staff_B', 'staff'],
  bow: ['bow', 'bow_A', 'bow_B'],          // the string is drawn by the game
  paladin: ['shield_badge', 'shield_B', 'shield_C'],
  warrior: ['shield_round', 'shield_square', 'shield_C'],
};
const LOWER_BONES = /^(root|pelvis|thigh|calf|foot|ball)/;

async function loadPeople(THREE, loader) {
  const out = { base: {}, parts: {}, clips: {}, pictures: {}, weapons: {} };
  const model = name => loader.loadAsync(`assets/people/${name}.gltf`);
  const picture = async name => {
    const image = new Image();
    image.src = `assets/people/${name}.png`;
    await image.decode();
    out.pictures[name] = image;
  };
  await Promise.all([
    ...['Male', 'Female'].map(async sex => { out.base[sex] = (await model('Base_' + sex)).scene; }),
    ...['Male', 'Female'].flatMap(sex => [...PEOPLE_PARTS, ...Object.entries(HIGH_PARTS).flatMap(([set, parts]) => parts.map(p => `${set}_${p}`))].map(async part => {
      const scene = (await model(`${sex}_${part}`)).scene, meshes = [];
      scene.updateMatrixWorld(true);
      scene.traverse(o => { if (o.isSkinnedMesh) meshes.push(o); });
      out.parts[`${sex}_${part}`] = meshes;
    })),
    ...PEOPLE_WEAPONS.map(async name => { out.weapons[name] = (await loader.loadAsync(`assets/weapons/${name}.gltf`)).scene; }),
    ...['Skin_Male', 'Skin_Female', 'Hair_Male', 'Hair_Female', 'Eye', 'Peasant', 'Ranger', ...new Set(Object.values(HIGH_ARMOR).map(a => a.paint))].map(picture),
  ]);
  const animations = await model('Animations');
  for (const sex of ['Male', 'Female']) out.clips[sex] = retarget(THREE, animations.scene, out.base[sex], animations.animations);
  return out;
}

// The movements were recorded on a differently built mannequin. Copying its joint angles bends our bodies wrong
// (hunched backs, hanging heads), so each movement is worked out again: every bone turns as far from its own
// rest as the mannequin's did from its rest.
function retarget(THREE, source, target, clips) {
  // The recordings stand crouched and ready to fight. These say how much of that to keep, by body part.
  const CALM = {
    Idle_Loop: { legs: 0.3, back: 0.3, head: 0.25, fingers: 0.55 },
    Walk_Loop: { back: 0.35, head: 0.3, fingers: 0.6 },
    Jog_Fwd_Loop: { back: 0.75, head: 0.5 },
    Spell_Simple_Idle_Loop: { head: 0.5 },
  };
  const PART = [['legs', /^(thigh|calf|foot|ball)/], ['back', /^(pelvis|spine)/], ['head', /^(neck|Head)/], ['fingers', /^(index|middle|ring|pinky|thumb)/]];  source.updateMatrixWorld(true);
  target.updateMatrixWorld(true);
  const bones = [];
  target.traverse(o => { if (o.isBone) bones.push(o); });           // parents come before their children
  const world = o => o.getWorldQuaternion(new THREE.Quaternion());
  const place = o => o.getWorldPosition(new THREE.Vector3());
  const match = new Map(bones.map(b => [b.name, source.getObjectByName(b.name)]));
  const offset = new Map(bones.filter(b => match.get(b.name)).map(b => [b.name, world(match.get(b.name)).invert().multiply(world(b))]));
  const pelvis = bones.find(b => b.name === 'pelvis'), from = match.get('pelvis');
  const restFrom = place(from), restTo = place(pelvis), ratio = restTo.y / restFrom.y;
  const mixer = new THREE.AnimationMixer(source);
  const out = {};
  for (const clip of clips) {
    const action = mixer.clipAction(clip);
    action.setLoop(THREE.LoopOnce);
    action.clampWhenFinished = true;
    action.play();
    const steps = Math.max(2, Math.round(clip.duration * 30)), times = [];
    const turns = new Map(bones.map(b => [b.name, []])), moves = [], foot = [];
    for (let i = 0; i <= steps; i++) {
      const time = clip.duration * i / steps;
      times.push(time);
      mixer.setTime(time);
      source.updateMatrixWorld(true);
      const calm = CALM[clip.name] || {};
      const moved = place(from).sub(restFrom).multiplyScalar(ratio);
      if (calm.legs !== undefined) moved.multiplyScalar(calm.legs);       // straighter legs, so hardly any crouch
      moved.add(restTo);
      const local = pelvis.parent.worldToLocal(moved.clone());
      moves.push(local.x, local.y, local.z);
      const now = new Map(), at = new Map();
      for (const bone of bones) {
        const name = bone.name, above = bone.parent.name;
        const parent = now.get(above) || world(bone.parent);
        const mine = offset.has(name) ? world(match.get(name)).multiply(offset.get(name)) : parent.clone().multiply(bone.quaternion);
        const keep = calm[PART.find(([, names]) => names.test(name))?.[0]];
        if (keep !== undefined && offset.has(name)) {
          // fingers ease back towards their own hand; the rest towards how the body stands at rest
          const still = /^(index|middle|ring|pinky|thumb)/.test(name) ? parent.clone().multiply(bone.quaternion) : world(bone);
          mine.copy(still.slerp(mine, keep));
        }
        now.set(name, mine);
        const turn = parent.clone().invert().multiply(mine);
        turns.get(name).push(turn.x, turn.y, turn.z, turn.w);
        at.set(name, bone === pelvis ? moved : bone.position.clone().applyQuaternion(parent).add(at.get(above) || place(bone.parent)));
      }
      foot.push(at.get('foot_l').z);
    }
    mixer.stopAllAction();
    // split into legs and upper body, so you can swing or cast while running
    const half = lower => {
      const tracks = bones.filter(b => offset.has(b.name) && LOWER_BONES.test(b.name) === lower)
        .map(b => new THREE.QuaternionKeyframeTrack(`${b.name}.quaternion`, times, turns.get(b.name)));
      if (lower) tracks.push(new THREE.VectorKeyframeTrack('pelvis.position', times, moves));
      return new THREE.AnimationClip(`${clip.name}.${lower ? 'lower' : 'upper'}`, clip.duration, tracks);
    };
    const reach = Math.max(...foot) - Math.min(...foot);
    out[clip.name] = { lower: half(true), upper: half(false), duration: clip.duration,
      // how far one whole cycle carries you, and where in it the left foot is furthest forward
      stride: reach * (clip.name.startsWith('Jog') ? 2.6 : 2), lead: foot.indexOf(Math.max(...foot)) / steps };
  }
  return out;
}
// `kit` is what art.js lends: its materials, shapes and the hats and hair it builds itself.
function createPeople(THREE, scene, assets, kit) {
  const { toonMaterial, add, ball, cyl, cone, box, glow, blob, flat } = kit;
  const people = assets.people;
  const heads = createHeads(THREE, kit);
  const clothes = createClothes(THREE, kit);

  // ---- dyeing ----
  // Repaints a picture pixel by pixel. `sort` says which group a colour is in; each group gets its own new hue,
  // keeping the painted light and shade.
  const textures = new Map();
  // A picture is studied once (which group each dot belongs to and how light it is); each new set of colours is then quick.
  const studies = new Map();
  function study(name, sort, size) {
    if (studies.has(name + size)) return studies.get(name + size);
    const canvas = document.createElement('canvas'), image = people.pictures[name];
    canvas.width = canvas.height = Math.min(size, image.width);
    const g = canvas.getContext('2d', { willReadFrequently: true });
    g.drawImage(image, 0, 0, canvas.width, canvas.height);
    const data = g.getImageData(0, 0, canvas.width, canvas.height), px = data.data, count = px.length / 4;
    const light = new Float64Array(count), group = new Uint8Array(count), names = [], sum = [], many = [];
    for (let p = 0, i = 0; p < count; p++, i += 4) {
      const max = Math.max(px[i], px[i + 1], px[i + 2]), min = Math.min(px[i], px[i + 1], px[i + 2]), d = max - min, l = (max + min) / 510;
      let h = 0;
      if (d) h = (max === px[i] ? (px[i + 1] - px[i + 2]) / d + 6 : max === px[i + 1] ? (px[i + 2] - px[i]) / d + 2 : (px[i] - px[i + 1]) / d + 4) / 6 % 1;
      const s = d ? d / 255 / (1 - Math.abs(2 * l - 1) || 1) : 0;
      light[p] = l;
      const which = sort(h, s, l, p % canvas.width / canvas.width, Math.floor(p / canvas.width) / canvas.height);
      if (!which) continue;
      let n = names.indexOf(which);
      if (n < 0) { n = names.push(which) - 1; sum[n] = many[n] = 0; }
      group[p] = n + 1;
      sum[n] += l; many[n]++;
    }
    const made = { data, light, group, names, mean: sum.map((v, n) => v / many[n]) };
    studies.set(name + size, made);
    return made;
  }
  function dyed(name, key, sort, dyes, size = 512) {
    const id = name + key;
    if (textures.has(id)) return textures.get(id);
    const canvas = document.createElement('canvas'), image = people.pictures[name];
    canvas.width = canvas.height = Math.min(size, image.width);
    const g = canvas.getContext('2d');
    if (!Object.keys(dyes).length) g.drawImage(image, 0, 0, canvas.width, canvas.height);      // worn as painted
    else {
      const { data, light, group, names, mean } = study(name, sort, size);
      const out = g.createImageData(canvas.width, canvas.height), px = out.data;
      px.set(data.data);
      const color = new THREE.Color(), hsl = {};
      // for each group: the colour it turns into at every step of lightness
      const ramps = names.map(which => {
        if (dyes[which] === undefined) return null;
        color.setHex(dyes[which]).getHSL(hsl, THREE.SRGBColorSpace);
        return { h: hsl.h, s: hsl.s, l: hsl.l, steps: new Array(101) };
      });
      for (let p = 0, i = 0; p < group.length; p++, i += 4) {
        const to = group[p] && ramps[group[p] - 1];
        if (!to) continue;
        const step = Math.round(Math.min(0.97, Math.max(0.03, to.l + (light[p] - mean[group[p] - 1]) * (0.5 + to.l))) * 100);
        let rgb = to.steps[step];
        if (!rgb) {
          color.setHSL(to.h, to.s, step / 100, THREE.SRGBColorSpace).getRGB(color, THREE.SRGBColorSpace);
          rgb = to.steps[step] = [color.r * 255, color.g * 255, color.b * 255];
        }
        px[i] = rgb[0]; px[i + 1] = rgb[1]; px[i + 2] = rgb[2];
      }
      g.putImageData(out, 0, 0);
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.flipY = false;
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    textures.set(id, texture);
    return texture;
  }
  const materials = new Map();
  const material = (texture, extra = {}) => {
    const key = texture.uuid + JSON.stringify(extra);
    if (!materials.has(key)) materials.set(key, toonMaterial({ map: texture, ...extra }));
    return materials.get(key);
  };
  // The ranger set is green cloth and brown leather; the peasant set is pale linen and brown.
  const rangerDye = (main, leather) => material(dyed('Ranger', `${main}/${leather}`,
    (h, s, l) => h > 0.17 && h < 0.5 && s > 0.2 ? 'main' : (h < 0.13 || h > 0.95) && s > 0.2 ? 'leather' : null, { main, leather }), { side: THREE.DoubleSide });
  const peasantDye = (main, leather) => material(dyed('Peasant', `${main}/${leather}`,
    (h, s, l) => s < 0.28 && l > 0.3 ? 'main' : 'leather', { main, leather }), { side: THREE.DoubleSide });
  const skinMaterial = sex => {
    const texture = dyed('Skin_' + sex, '', () => null, {}, 1024);
    return material(texture, { color: 0xfff0ea, emissive: 0x24140f });     // a little lift, so faces read in shade
  };
  const hairMaterial = (sex, color) => material(dyed('Hair_' + sex, String(color), () => 'hair', { hair: color }), { side: THREE.DoubleSide });
  const eyeMaterial = iris => material(dyed('Eye', iris,
    (h, s, l, u, v) => l < 0.4 && s > 0.45 && Math.hypot(u - 0.5, v - 0.5) < 0.13 ? 'iris' : null, { iris: new THREE.Color(iris).getHex() }, 256));

  // ---- the body ----
  const REGIONS = [['head', /^(Head|neck)/], ['torso', /^(spine|clavicle)/], ['hips', /^pelvis/], ['upperarm', /^upperarm/],
    ['lowerarm', /^lowerarm/], ['hand', /^(hand|index|middle|ring|pinky|thumb)/], ['thigh', /^thigh/], ['calf', /^calf/], ['foot', /^(foot|ball)/]];
  const trimmed = new Map();
  // The skin under clothing is left out, so it never pokes through.
  function uncovered(mesh, covered) {
    const key = mesh.geometry.uuid + [...covered].sort().join();
    if (trimmed.has(key)) return trimmed.get(key);
    const geo = mesh.geometry, joints = geo.attributes.skinIndex, weights = geo.attributes.skinWeight, index = geo.index;
    const region = mesh.skeleton.bones.map(b => REGIONS.find(([, match]) => match.test(b.name))?.[0]);
    const hidden = i => {
      let best = 0;
      for (let k = 1; k < 4; k++) if (weights.getComponent(i, k) > weights.getComponent(i, best)) best = k;
      return covered.has(region[joints.getComponent(i, best)]);
    };
    const keep = [];
    for (let t = 0; t < index.count; t += 3) {
      const a = index.getX(t), b = index.getX(t + 1), c = index.getX(t + 2);
      if (!(hidden(a) && hidden(b) && hidden(c))) keep.push(a, b, c);
    }
    const cut = geo.clone();
    cut.setIndex(keep);
    trimmed.set(key, cut);
    return cut;
  }

  // The part of a piece of clothing below the height y of the resting body.
  const lower = new Map();
  function below(part, y) {
    const key = part.geometry.uuid + '/' + y.toFixed(3);
    if (lower.has(key)) return lower.get(key);
    const geo = part.geometry, at = geo.attributes.position, index = geo.index, p = new THREE.Vector3();
    const low = i => p.fromBufferAttribute(at, i).applyMatrix4(part.bindMatrix).y < y;
    const keep = [];
    for (let t = 0; t < index.count; t += 3) {
      const a = index.getX(t), b = index.getX(t + 1), c = index.getX(t + 2);
      if (low(a) || low(b) || low(c)) keep.push(a, b, c);
    }
    const made = geo.clone();
    made.setIndex(keep);
    lower.set(key, made);
    return made;
  }

  // The finer armor as painted, or with a player's own `{ cloth, metal }` colours.
  function highMaterial(high, dye = {}) {
    const within = (h, range) => range && (range[0] < range[1] ? h >= range[0] && h <= range[1] : h >= range[0] || h <= range[1]);
    const dyes = {};
    for (const which of ['cloth', 'metal']) if (dye[which] !== undefined && (high[which] || high.dark && which === 'cloth')) dyes[which] = dye[which];
    const texture = dyed(high.paint, `${dyes.cloth}/${dyes.metal}`,
      (h, s, l) => high.dark ? (l < 0.22 ? 'cloth' : null) : s < 0.25 ? null : within(h, high.cloth) ? 'cloth' : within(h, high.metal) ? 'metal' : null, dyes, 1024);
    return material(texture, { side: THREE.DoubleSide });
  }

  // Once any finer piece is on, the older pieces are painted to go with it, so a half-collected set never clashes.
  function toneOf(classId, worn, boss) {
    const high = HIGH_ARMOR[classId];
    if (!high || !Object.keys(worn.high || {}).some(slot => worn[slot] && !boss(slot))) return null;
    return { main: worn.dye?.cloth ?? high.match[0], trim: high.match[1] };
  }

  // What is worn: the pieces of clothing, what dyes them, and which skin they hide.
  function outfit(sex, worn, look, skinOf, classId) {
    const pieces = [], covered = new Set();
    const wear = (part, mat, ...hides) => { pieces.push({ name: `${sex}_${part}`, mat }); for (const h of hides) covered.add(h); };
    const shade = (hex, k) => new THREE.Color(hex).multiplyScalar(k).getHex();
    // One outfit, one set of colours: every piece takes them from the chest, so top and bottom always match.
    // Only the Hive bosses' pieces keep their own.
    const base = worn.chest || worn.pants || 'cloth';
    const dress = (slot, type) => {
      const hive = skinOf(slot);
      if (hive) return { main: kit.HIVE_COLORS[hive].main, leather: kit.HIVE_COLORS[hive].trim };
      const tone = toneOf(classId, worn, skinOf);
      if (tone) return { main: tone.main, leather: tone.trim };
      const colors = kit.gearColors(base, look);
      const main = base === 'leather' ? look.main : colors.main;
      const leather = { cloth: shade(look.main, 0.72), leather: 0x6a4228, mail: 0x4a566e, plate: 0x8a6a30 }[base];
      return { main, leather };
    };
    // which slots wear the finer armor (a Hive boss piece keeps its own look)
    const high = HIGH_ARMOR[classId], fine = slot => !!(high && worn[slot] && worn.high?.[slot] && !skinOf(slot));
    const fineMat = high && Object.keys(worn.high || {}).length ? highMaterial(high, worn.dye) : null;
    const wearHigh = (parts, ...hides) => { for (const part of parts) wear(`${high.set}_${part}`, fineMat, ...hides); };
    const trim = toneOf(classId, worn, skinOf)?.trim ?? look.trim;
    // chest
    if (fine('chest')) {
      wearHigh(high.body, 'torso');
      wearHigh(high.arms, 'upperarm', 'lowerarm');
    } else if (worn.chest) {
      const { main, leather } = dress('chest', worn.chest);
      if (worn.chest === 'cloth') {
        // the woman's bodice takes the robe's own colour, so it runs on into the skirt
        const detail = sex === 'Female' ? shade(main, 0.82) : trim;
        wear('Peasant_Body', peasantDye(main, detail), 'torso');
        wear('Peasant_Arms', peasantDye(main, trim), 'upperarm');
      } else {
        wear('Ranger_Body', rangerDye(main, leather), 'torso');
        wear('Ranger_Arms', rangerDye(main, leather), 'upperarm');
        wear('Ranger_Body_Belts', rangerDye(main, leather));
      }
    } else wear('Peasant_Body', peasantDye(0xe9e0cc, 0x9a8060), 'torso');       // a plain undershirt
    if (worn.belt && !fine('chest') && !(worn.chest && worn.chest !== 'cloth')) wear('Ranger_Body_Belts', rangerDye(toneOf(classId, worn, skinOf)?.main ?? look.main, 0x5a3a28));
    // legs and feet: the chest's colour, a little darker, with boots to match
    const pants = worn.pants ? dress('pants', worn.pants) : { main: 0x8b8fa6, leather: 0x6a6a80 };
    const under = shade(pants.main, 0.72);
    if (fine('pants')) wearHigh(high.legs, 'hips', 'thigh');
    else if (!worn.pants || worn.pants === 'cloth') wear('Peasant_Legs', peasantDye(under, shade(pants.main, 0.6)), 'hips', 'thigh');
    else wear('Ranger_Legs', rangerDye(under, pants.leather), 'hips', 'thigh');
    if (worn.pants === 'plate' && !fine('pants')) wear('Ranger_Feet_Kneepads', rangerDye(pants.main, pants.leather));
    if (fine('boots')) wearHigh(high.feet, 'foot', 'calf');
    else if (worn.boots) {
      const { main, leather } = dress('boots', worn.boots);
      if (worn.boots === 'cloth') wear('Peasant_Feet', peasantDye(shade(main, 0.75), shade(main, 0.6)), 'foot');
      else wear('Ranger_Feet_Boots', rangerDye(base === 'cloth' ? trim : main, shade(main, 0.75)), 'foot', 'calf');
    }
    if (worn.gloves && (!fine('chest') || skinOf('gloves'))) {       // the finer sleeves come with their own gauntlets; a boss pair still shows
      const { main, leather } = dress('gloves', worn.gloves);
      wear('Ranger_Arms_Bracer', rangerDye(main, worn.gloves === 'cloth' ? trim : leather), 'lowerarm');
    }
    if (fine('shoulders') && high.shoulders) wearHigh([high.shoulders]);
    else if (worn.shoulders) {
      const { main, leather } = dress('shoulders', worn.shoulders);
      wear('Ranger_Acc_Pauldron', rangerDye(main, worn.shoulders === 'plate' ? main : leather));
    }
    // cloth and leather helmets are hoods; the rest are built by the game
    const headgear = fine('helmet') && high.head ? (high.crown ? 'crown' : 'helm') : null;
    if (headgear) wearHigh([high.head]);
    const hood = !headgear && (worn.helmet === 'leather' || (worn.helmet === 'cloth' && look !== kit.LOOKS.wizard));
    if (hood && !skinOf('helmet')) {
      // a finer outfit without headgear of its own gets a hood in its own colours
      const { main, leather } = fine('helmet') && high.hood ? { main: worn.dye?.cloth ?? high.hood[0], leather: high.hood[1] } : dress('helmet', worn.helmet);
      wear('Ranger_Head_Hood', rangerDye(main, leather));
    }
    return { pieces, covered, hood, headgear, fineChest: fine('chest') };
  }

  // A group fixed to a bone, placed and sized by where it belongs on the resting body.
  function mount(bone, x, y, z, size) {
    const group = new THREE.Group();
    const local = new THREE.Matrix4().copy(bone.matrixWorld).invert()
      .multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(size, size, size)));
    local.decompose(group.position, group.quaternion, group.scale);
    bone.add(group);
    return group;
  }
  // Something held: turned so it points the way asked when the arm hangs at rest.
  function held(bones, side, turn, name, size = 0.72) {
    const hand = bones['hand_' + side], finger = bones['middle_01_' + side];
    const grip = new THREE.Group();
    const palm = finger.getWorldPosition(new THREE.Vector3()).lerp(hand.getWorldPosition(new THREE.Vector3()), 0.35);
    grip.position.copy(hand.worldToLocal(palm));
    grip.quaternion.copy(hand.getWorldQuaternion(new THREE.Quaternion())).invert().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)));
    hand.add(grip);
    if (name) grip.add(weaponModel(name, size));
    return grip;
  }
  const shiny = new Map();
  // `lit`: a boss's weapon, which takes its colour as light so the wood and steel don't turn muddy
  function weaponModel(name, size, tint, lit) {
    const copy = assets.people.weapons[name].clone(true);
    copy.scale.setScalar(size);
    copy.traverse(o => {
      if (!o.isMesh) return;
      const own = !o.material.map && o.material.color;          // no picture: the colours are in the model (the Hive's gear)
      const key = (o.material.map?.uuid || o.material.name) + '/' + tint + (lit ? '/lit' : '');
      if (!shiny.has(key)) shiny.set(key, toonMaterial(lit
        ? { map: o.material.map, color: new THREE.Color(tint).lerp(new THREE.Color(0xffffff), 0.15), emissive: new THREE.Color(tint).multiplyScalar(0.24) }
        : own ? { vertexColors: !!o.geometry.attributes.color, color: own.clone(), emissive: new THREE.Color(END_SETS[o.material.name.split('_')[0]]?.dim ?? (o.material.name.startsWith('ice') ? 0x0c1e30 : o.material.name.startsWith('crown') ? 0x180c2c : 0x241404)) } : { map: o.material.map, color: tint ?? 0xffffff }));
      o.material = shiny.get(key);
      o.geometry = o.geometry.clone();        // areas throw shapes away when you leave
      o.castShadow = true;
      o.raycast = () => {};
    });
    return copy;
  }

  // ---- holding things: the fingers close round the grip and the forearm lifts to carry it ----
  const FINGERS = ['index', 'middle', 'ring', 'pinky'];
  // How each hand lies while the body is at rest (arms out), kept in the hand's own terms.
  function handFrame(bones, side) {
    const bone = name => bones[`${name}_${side}`];
    const at = name => bone(name).getWorldPosition(new THREE.Vector3());
    const finger = at('middle_01').sub(at('hand')).normalize();          // from the wrist to the knuckles
    const across = at('index_01').sub(at('pinky_01')).normalize();       // along the knuckles, thumb side up
    const palm = new THREE.Vector3().crossVectors(finger, across).normalize();
    const flip = palm.y > 0 ? -1 : 1;                                    // palms face down at rest
    palm.multiplyScalar(flip);
    const into = (node, way) => way.clone().applyQuaternion(node.getWorldQuaternion(new THREE.Quaternion()).invert()).normalize();
    const curl = new THREE.Vector3().crossVectors(finger, palm).normalize();
    const joints = [];
    for (const name of FINGERS) for (let i = 1; i <= 3; i++) {
      const b = bone(`${name}_0${i}`);
      joints.push({ bone: b, rest: b.quaternion.clone(), axis: into(b, curl), turn: [1.15, 1.4, 1.0][i - 1] });
    }
    const thumbWay = at('thumb_02').sub(at('thumb_01')).normalize();
    const close = new THREE.Vector3().crossVectors(thumbWay, palm.clone().sub(across).normalize()).normalize();
    for (let i = 1; i <= 3; i++) {
      const b = bone(`thumb_0${i}`);
      joints.push({ bone: b, rest: b.quaternion.clone(), axis: into(b, close), turn: [0.25, 0.65, 0.65][i - 1] });
    }
    const hand = bone('hand'), middle = hand.worldToLocal(at('middle_01'));
    return { hand, joints, flip, finger: into(hand, finger), across: into(hand, across),
      grip: middle.multiplyScalar(0.82).addScaledVector(into(hand, palm), 0.032) };
  }
  // which hands are full, how tightly, and how far each forearm lifts
  function holding(classId, worn) {
    const w = worn.weapon, two = w === 'Daggers' || w === 'Twin Swords', out = {};
    const upright = w === 'Greatsword' && worn.weaponLook === 2;
    const lift = { Sword: 0.3, Greatsword: upright ? 1.15 : 0.35, Daggers: 0.35, 'Twin Swords': 0.35, Axe: 1.15, Staff: 1.15, Orb: 1.15 }[w];
    if (lift !== undefined) out.r = { lift: w === 'Staff' ? 0 : lift, close: w === 'Orb' ? 0.55 : 1 };
    if (w === 'Staff') out.l = { lift: 0, close: 1 };            // a staff takes both hands
    if (two) out.l = { lift, close: 1 };
    else if (w === 'Bow') out.l = { lift: 0.7, close: 1 };
    else if (worn.offhand && classId === 'paladin') out.l = { lift: 0.65, close: 1 };
    return out;
  }
  // Laid over whatever the body is doing. `loosen` lets the arm follow a spell being cast.
  function settle(pose, loosen = 0) {
    const turn = new THREE.Quaternion();
    for (const arm of pose.arms) {
      arm.made.copy(arm.bone.quaternion);
      arm.bone.quaternion.multiply(turn.setFromAxisAngle(arm.axis, -arm.lift * (1 - 0.7 * loosen)));
    }
    // hands that are not on a staff stay open
    for (const j of pose.joints) j.bone.quaternion.copy(j.rest).multiply(turn.setFromAxisAngle(j.axis, j.turn * (j.staff && !pose.holding ? 0.15 : j.close)));
  }
  // takes the lift off again, so the next frame of movement starts from what the movement itself made
  const unsettle = pose => { for (const arm of pose.arms) if (arm.made.lengthSq()) arm.bone.quaternion.copy(arm.made); };

  function arm(classId, worn, bones, skin, hands, offSkin) {
    const tint = skin === 'frost' || skin === 'bell' ? 0x9fd8ff : skin === 'crown' ? 0xd0a0ff : skin === 'abyss' ? 0x60d8ff : skin === 'sun' ? 0xffd860 : skin === 'forge' ? 0xffa050 : skin ? 0xffc040 : undefined, weapon = worn.weapon, look = worn.weaponLook || 0;
    const grips = {};
    // a handle lying across the palm: +y runs out past the thumb, +x towards the knuckles
    const take = (side, tip = 0) => {
      const f = hands[side], y = f.across.clone().normalize();
      const x = f.finger.clone().addScaledVector(y, -f.finger.dot(y)).normalize();
      const grip = new THREE.Group();
      grip.position.copy(f.grip);
      grip.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, new THREE.Vector3().crossVectors(x, y)));
      grip.rotateZ(tip);
      grip.userData.palm = f.flip;                   // which way along z the palm faces
      f.hand.add(grip);
      return grips[side] = grip;
    };
    // something that keeps its own way up however the hand lies (shields, hanging charms)
    const carry = (side, turn) => {
      const grip = held(bones, side, turn);
      grip.position.copy(hands[side].grip);
      return grips[side] = grip;
    };
    const bee = DUNGEON_WEAPONS[skin]?.[weapon] || null;       // a dungeon weapon's own shape
    const light = END_SETS[skin]?.light || { queen: 0xffc040, forge: 0xff8a20, crown: 0xc080ff, abyss: 0x40e0ff, sun: 0xffd040 }[skin] || 0x7fe0ff;
    const put = (grip, name, size, dye = tint) => { const m = bee && name === bee ? weaponModel(name, size) : weaponModel(name, size, dye, !!skin); grip.add(m); return m; };
    const pick = kind => bee || WEAPON_LOOKS[kind][look];
    if (weapon === 'Sword') put(take('r', -1.15), pick('sword'), look === 1 ? 0.6 : 0.64);
    else if (weapon === 'Greatsword') put(take('r', look === 2 ? 0 : -1.4), pick('greatsword'), look === 1 ? 0.46 : 0.6);
    else if (weapon === 'Twin Swords') for (const side of ['r', 'l']) put(take(side, -1.15), pick('sword'), 0.56);
    // daggers are held backwards: the blade leaves the fist on the little finger's side and lies back along the arm
    else if (weapon === 'Daggers') for (const side of ['r', 'l']) {
      const grip = take(side, Math.PI);     // square to the fist
      grip.rotateX((side === 'r' ? -0.1 : 0.15) * grip.userData.palm);     // evens out how the two arms hang at rest
      put(grip, pick('daggers'), 0.44);
    }
    else if (weapon === 'Axe') put(take('r'), 'axe_2handed', 0.62);
    else if (weapon === 'Staff') {
      const color = { wizard: 0xff9a2a, priest: 0x6fd8ff }[classId] || 0x40ffb0;
      const top = (bee ? 1.2 : [0.82, 0.88, 0.74][look] * 0.68 / 0.72);   // where this staff ends
      const piece = () => {
        const staff = new THREE.Group();
        put(staff, pick('staff'), 0.68);
        if (!bee) add(staff, ball(look === 0 ? 0.095 : 0.065), flat(color), 0, top, 0);    // the stone takes the class's colour
        glow(staff, bee ? light : color, 0.45, 0, bee ? top * 0.68 : top, 0, bee ? 0.4 : 0.6);
        return staff;
      };
      const inHand = piece(), slung = piece();
      take('r').add(inHand);
      // on the back: head over the right shoulder, clear of cloth and cape
      const box = new THREE.Box3().setFromObject(slung.children[0]);
      const chest = bones.spine_03.getWorldPosition(new THREE.Vector3());
      const spot = mount(bones.spine_03, chest.x, chest.y + 0.02, chest.z - (worn.cloak ? 0.27 : 0.2), 1);
      const lean = new THREE.Group();
      lean.rotation.z = 0.6;
      slung.position.y = -(box.min.y + box.max.y) / 2;
      lean.add(slung);
      spot.add(lean);
      inHand.visible = false;
      grips.staff = { inHand, slung: lean };    } else if (weapon === 'Bow') {
      const holder = new THREE.Group();
      const bow = bee ? weaponModel(bee, 0.62) : weaponModel(pick('bow'), 0.62, tint, !!skin);
      if (look || bee) bow.rotation.set(0, Math.PI / 2, Math.PI / 2);   // these two lie across: stood up, with the limbs curving the same way
      else bow.rotation.x = -Math.PI / 2;
      holder.add(bow);
      // where the two tips are, for the string to run between
      holder.updateMatrixWorld(true);
      const corners = [];
      bow.traverse(o => {
        if (!o.isMesh) return;
        const p = o.geometry.attributes.position;
        for (let i = 0; i < p.count; i++) corners.push(new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld));
      });
      const tip = way => {
        const most = Math.max(...corners.map(c => c.y * way));
        const end = corners.filter(c => c.y * way > most - 0.015);
        return end.reduce((sum, c) => sum.add(c), new THREE.Vector3()).divideScalar(end.length);
      };
      holder.userData = { top: tip(1), bottom: tip(-1) };
      take('l').add(holder);
      grips.bow = holder;    } else if (weapon === 'Orb' && bee) {
      const grip = take('r'), side = grip.userData.palm * 0.025, orb = put(grip, bee, 1);
      orb.position.set(0.012, 0.012, side);
      glow(grip, light, 0.26, 0.012, 0.012, side, 0.6);
    } else if (weapon === 'Orb') {
      const grip = take('r'), side = grip.userData.palm * 0.025;
      const color = [0x8dff6a, 0xc07aff, 0xff6a4a][look];
      add(grip, ball(0.052), flat(color), 0.012, 0.012, side);
      glow(grip, color, 0.3, 0.012, 0.012, side, 0.75);
    }
    if (worn.offhand && classId === 'paladin') {
      // the fist is behind the shield, round its strap
      const offLook = worn.offhandLook || 0;
      const grip = carry('l', [0, 1.1, 0]);
      const shield = DUNGEON_OFFHANDS[offSkin] ? grip.add(weaponModel(DUNGEON_OFFHANDS[offSkin].paladin, 0.52)).children.at(-1) : put(grip, WEAPON_LOOKS.paladin[offLook], offLook ? 0.46 : 0.55);
      shield.position.z = 0.055;
    }
    return grips;
  }

  // ---- off-hands worn on the belt ----
  // Lays a model flat: its thinnest side faces out from the hip and its longest runs down.
  function flatten(model) {
    const holder = new THREE.Group(), turned = new THREE.Group();
    turned.add(model);
    holder.add(turned);
    const measure = () => { holder.updateMatrixWorld(true); return new THREE.Box3().setFromObject(turned).getSize(new THREE.Vector3()); };
    let s = measure();
    if (s.x < s.y && s.x < s.z) turned.rotation.y = Math.PI / 2;
    else if (s.y < s.x && s.y < s.z) turned.rotation.x = Math.PI / 2;
    s = measure();
    if (s.x > s.y) turned.rotation.z = Math.PI / 2;
    measure();
    const box = new THREE.Box3().setFromObject(turned);
    turned.position.sub(box.getCenter(new THREE.Vector3()));
    turned.position.y -= (box.max.y - box.min.y) / 2;        // hangs from the top
    turned.position.z += (box.max.z - box.min.z) / 2;        // and rests against the body
    return holder;
  }
  function hang(classId, worn, bones, size, skirted) {
    const bee = DUNGEON_OFFHANDS[worn.end?.offhand || worn.skin?.offhand]?.[classId];
    if (!worn.offhand || classId === 'paladin') return;
    // two blades leave no room for one, except a dungeon's own, which rides at the hip
    if (!bee && (classId === 'rogue' || worn.weapon === 'Daggers' || worn.weapon === 'Twin Swords')) return;
    const { joint, reach } = size, y = joint.pelvis.y + 0.04, left = Math.sign(joint.thigh_l.x) || 1;
    const az = left * (classId === 'hunter' ? 1.9 : classId === 'rogue' ? 1.5 : 1.25);
    const out = reach(y - 0.08, az, joint.pelvis.z) + (skirted ? 0.045 : 0.018);
    const spot = mount(bones.pelvis, Math.sin(az) * out, y, joint.pelvis.z + Math.cos(az) * out, 1);
    const facing = new THREE.Group();
    facing.quaternion.copy(spot.quaternion).invert().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), az));
    spot.add(facing);
    add(facing, new THREE.BoxGeometry(0.035, 0.09, 0.015), 0x6a4228, 0, -0.01, 0.012);        // the strap
    const thing = (model, drop = 0.045) => { const f = flatten(model); f.position.y = -drop; facing.add(f); return f; };
    const look = worn.offhandLook || 0;
    if (bee) {
      const drop = classId === 'hunter' ? 0 : 0.045;
      const f = thing(weaponModel(bee, { wizard: 0.34, warlock: 0.34, warrior: 0.28, priest: 0.34, enchanter: 0.28, hunter: 0.42, rogue: 0.4 }[classId]), drop);
      if (classId === 'hunter') f.rotation.z = -left * 0.45;
    } else if (classId === 'wizard' || classId === 'warlock') thing(weaponModel('spellbook_closed', 0.3, classId === 'wizard' ? 0x8c9cff : 0xa080d0));
    else if (classId === 'warrior') thing(weaponModel(WEAPON_LOOKS.warrior[look], [0.27, 0.25, 0.21][look]));
    else if (classId === 'hunter') { thing(weaponModel('quiver', 0.42), 0).rotation.z = -left * 0.45; }
    else {
      const color = classId === 'priest' ? 0xffe58a : 0x40ffb0;
      add(facing, new THREE.TorusGeometry(0.026, 0.006, 8, 18), 0xffc93c, 0, -0.07, 0.025);
      add(facing, cyl(0.004, 0.004, 0.06, 6), 0xffc93c, 0, -0.115, 0.025);
      add(facing, new THREE.OctahedronGeometry(0.04), flat(color), 0, -0.17, 0.028);
      glow(facing, color, 0.18, 0, -0.17, 0.04, 0.6);
    }
  }

  // ---- arms placed by hand: two-handed staves and casting ----
  const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const worldTurn = o => o.getWorldQuaternion(new THREE.Quaternion());
  // turns `bone` so that what lay towards `from` now lies towards `to`
  function swingBone(bone, from, to) {
    const turn = new THREE.Quaternion().setFromUnitVectors(from.clone().normalize(), to.clone().normalize());
    bone.quaternion.copy(worldTurn(bone.parent).invert().multiply(turn.multiply(worldTurn(bone))));
    bone.updateMatrixWorld(true);
  }
  // Puts one hand at `grip` (world), thumb side towards `across`, fingers towards `finger`.
  function reachArm(d, side, grip, across, finger, weight, elbowWay) {
    if (weight < 0.01) return;
    const { upper, lower, f } = d.limbs[side], hand = f.hand;
    const was = [upper, lower, hand].map(b => [b, b.quaternion.clone()]);
    const frame = (x0, y0) => {
      const y = y0.clone().normalize(), x = x0.clone().addScaledVector(y, -x0.dot(y)).normalize();
      return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y)));
    };
    const turn = frame(finger, across).multiply(frame(f.finger, f.across).invert());
    const scale = hand.getWorldScale(new THREE.Vector3()).x;
    const wrist = grip.clone().sub(f.grip.clone().multiplyScalar(scale).applyQuaternion(turn));
    const S = upper.getWorldPosition(v3()), E = lower.getWorldPosition(v3()), H = hand.getWorldPosition(v3());
    const a = E.distanceTo(S), b = H.distanceTo(E), to = wrist.sub(S);
    const far = THREE.MathUtils.clamp(to.length(), Math.abs(a - b) + 0.01, a + b - 0.005);
    to.normalize();
    // the elbow hangs down and a little out
    const pole = (elbowWay ? elbowWay.clone() : v3(side === 'l' ? d.left : -d.left, -1.3, -0.35)).applyQuaternion(worldTurn(d.rig));
    pole.addScaledVector(to, -pole.dot(to)).normalize();
    const cos = THREE.MathUtils.clamp((a * a + far * far - b * b) / (2 * a * far), -1, 1);
    const elbow = S.clone().addScaledVector(to, a * cos).addScaledVector(pole, a * Math.sqrt(1 - cos * cos));
    swingBone(upper, E.sub(S), elbow.sub(S));
    const E2 = lower.getWorldPosition(v3()), H2 = hand.getWorldPosition(v3());
    swingBone(lower, H2.sub(E2), S.clone().addScaledVector(to, far).sub(E2));
    hand.quaternion.copy(worldTurn(hand.parent).invert().multiply(turn));
    for (const [bone, q] of was) { bone.quaternion.copy(q.clone().slerp(bone.quaternion, weight)); d.undo.push([bone, q]); }
    hand.updateMatrixWorld(true);
  }

  // ---- the stances of the great spells (BIG_SPELLS) ----
  // How long each one takes to let go and stand up again.
  const BIG_TIME = { snipe: 0.85, skyshot: 0.95, overhead: 0.75, thrust: 0.7, rise: 1.0, slam: 0.85, pounce: 0.75, spin: 0.7 };
  function turnBone(d, bone, axis, angle) {
    d.undo.push([bone, bone.quaternion.clone()]);
    const turned = new THREE.Quaternion().setFromAxisAngle(axis, angle).multiply(worldTurn(bone));
    bone.quaternion.copy(worldTurn(bone.parent).invert().multiply(turned));
    bone.updateMatrixWorld(true);
  }
  // Sinks the hips and sets each foot down where it is told: `steps` is how far [left, forward] of where it stood.
  function plantLegs(d, drop, steps, knees) {
    d.rig.updateMatrixWorld(true);
    const size = d.rig.getWorldScale(v3()).x, turn = worldTurn(d.rig);
    const dir = (side, up, fwd) => v3(side * d.left, up, fwd).applyQuaternion(turn);
    const feet = ['l', 'r'].map(s => ({ s, at: d.legs[s].foot.getWorldPosition(v3()), turn: worldTurn(d.legs[s].foot) }));
    const hips = d.pelvis.getWorldPosition(v3());
    hips.y -= drop * size;
    d.moved.push([d.pelvis, d.pelvis.position.clone()]);
    d.pelvis.position.copy(d.pelvis.parent.worldToLocal(hips));
    d.pelvis.updateMatrixWorld(true);
    for (const { s, at, turn: flatFoot } of feet) {
      const { upper, lower, foot } = d.legs[s], step = steps[s];
      const goal = at.add(dir(step[0], step[2] || 0, step[1]).multiplyScalar(size));      // a third number lifts the foot
      const S = upper.getWorldPosition(v3()), E = lower.getWorldPosition(v3()), H = foot.getWorldPosition(v3());
      const a = E.distanceTo(S), b = H.distanceTo(E), to = goal.sub(S);
      const far = THREE.MathUtils.clamp(to.length(), Math.abs(a - b) + 0.01, a + b - 0.002);
      to.normalize();
      const pole = dir(...knees[s]);
      pole.addScaledVector(to, -pole.dot(to)).normalize();
      const cos = THREE.MathUtils.clamp((a * a + far * far - b * b) / (2 * a * far), -1, 1);
      const knee = S.clone().addScaledVector(to, a * cos).addScaledVector(pole, a * Math.sqrt(1 - cos * cos));
      for (const bone of [upper, lower, foot]) d.undo.push([bone, bone.quaternion.clone()]);
      swingBone(upper, E.sub(S), knee.sub(S));
      const E2 = lower.getWorldPosition(v3()), H2 = foot.getWorldPosition(v3());
      swingBone(lower, H2.sub(E2), S.clone().addScaledVector(to, far).sub(E2));
      foot.quaternion.copy(worldTurn(foot.parent).invert().multiply(flatFoot));
      foot.updateMatrixWorld(true);
    }
  }
  // Sitting on the ground: hips down, knees up, hands resting on them. `w` is how far down you are.
  function poseSit(d, w) {
    d.rig.updateMatrixWorld(true);
    const size = d.rig.getWorldScale(v3()).x, floor = d.rig.getWorldPosition(v3()).y;
    const hips = (d.pelvis.getWorldPosition(v3()).y - floor) / size;
    plantLegs(d, (hips - 0.17) * w, { l: [0.07 * w, 0.4 * w], r: [-0.07 * w, 0.4 * w] }, { l: [0.25, 1, 0.5], r: [-0.25, 1, 0.5] });
    d.rig.updateMatrixWorld(true);
    const turn = worldTurn(d.rig), dir = (side, up, fwd) => v3(side * d.left, up, fwd).applyQuaternion(turn);
    for (const bone of d.spine) turnBone(d, bone, v3(1, 0, 0).applyQuaternion(turn), 0.1 * w / (d.spine.length || 1));
    d.rig.updateMatrixWorld(true);
    const centre = d.limbs.l.upper.getWorldPosition(v3()).add(d.limbs.r.upper.getWorldPosition(v3())).multiplyScalar(0.5);
    for (const [side, s] of [['l', 1], ['r', -1]]) reachArm(d, side, centre.clone().addScaledVector(dir(s * 0.2, -0.3, 0.33), size), dir(-s * 0.8, 0.3, 0.4), dir(0, -0.2, 1), w);
  }
  // In the air: one knee leading and the other leg trailing, arms out for balance, and a bend at the knees to land.
  // `k` is how far through the jump, `w` how much of the pose shows.
  function poseJump(d, k, w, arms) {
    const tuck = Math.sin(Math.PI * Math.min(1, k)) * w;
    plantLegs(d, 0.04 * tuck, { l: [0.03 * tuck, 0.2 * tuck, 0.36 * tuck], r: [-0.03 * tuck, -0.18 * tuck, 0.2 * tuck] },
      { l: [0.15, 0.2, 1], r: [-0.15, 0.2, 1] });
    d.rig.updateMatrixWorld(true);
    const size = d.rig.getWorldScale(v3()).x, turn = worldTurn(d.rig), dir = (side, up, fwd) => v3(side * d.left, up, fwd).applyQuaternion(turn);
    for (const bone of d.spine) turnBone(d, bone, v3(1, 0, 0).applyQuaternion(turn), 0.16 * tuck / (d.spine.length || 1));
    if (!arms) return;
    d.rig.updateMatrixWorld(true);
    const centre = d.limbs.l.upper.getWorldPosition(v3()).add(d.limbs.r.upper.getWorldPosition(v3())).multiplyScalar(0.5);
    const lift = -0.35 + 0.45 * Math.sin(Math.PI * Math.min(1, k * 1.2));      // they swing up with the leap and settle coming down
    for (const [side, s] of [['l', 1], ['r', -1]]) reachArm(d, side, centre.clone().addScaledVector(dir(s * 0.46, lift, 0.06), size), dir(s * 0.3, -0.5, -0.8), dir(s, 0, 0), tuck * 0.85);
  }
  // The knees giving as the feet come down.
  function poseLand(d, w) {
    plantLegs(d, 0.14 * w, { l: [0.04 * w, 0.06 * w], r: [-0.04 * w, -0.04 * w] }, { l: [0.2, 0.2, 1], r: [-0.2, 0.2, 1] });
  }
  // `w` is how far into the stance, `wind` how far along the cast, `since` the seconds since letting go (null while casting).
  function poseBig(d, time, pose, w, wind, since, cast = true) {
    // a leaping blow hangs at the top with the weapon raised before it comes down
    const go = since === null ? 0 : pose === 'slam' || pose === 'pounce' ? soft((since - 0.12) / 0.11) : pose === 'overhead' && !cast ? soft((since - 0.2) / 0.1) : soft(since / 0.09);      // an instant one is raised first
    const mix = (a, b, k) => a.map((n, i) => n + (b[i] - n) * k);
    const planted = w * (1 - d.walk);
    const landed = since === null ? 0 : soft((since - 0.15) / 0.1);
    d.aimUp = 0;

    // leaping, floating and spinning move the whole figure
    if (pose === 'slam' && since !== null) d.rig.position.y = Math.sin(Math.PI * Math.min(1, since / 0.24)) * 0.75;
    if (pose === 'pounce' && since !== null) d.rig.position.y = Math.sin(Math.PI * Math.min(1, since / 0.24)) * 0.4;
    if (pose === 'rise') d.rig.position.y = w * (0.32 + Math.sin(time * 3) * 0.04);
    if (pose === 'spin' && since !== null) d.rig.rotation.y = soft(since / 0.55) * Math.PI * 4 * -d.left;

    // legs
    const stance = {                // drop, left foot, right foot
      snipe: [0.37, [0.04, 0.3], [-0.06, -0.38]], skyshot: [0.17, [0.1, 0.22], [-0.1, -0.22]],
      overhead: [0.12 + go * 0.12, [0.09, 0.2], [-0.09, -0.18]], thrust: [0.24, [0.12, 0.28], [-0.14, -0.24]],
      slam: [0.36 * landed, [0.08, 0.34], [-0.1, -0.3]], pounce: [0.4 * landed, [0.06, 0.42], [-0.08, -0.34]],
      spin: [0.13, [0.14, 0.05], [-0.14, -0.05]],
    }[pose];
    if (stance && planted > 0.01) {
      const [drop, left, right] = stance, k = pose === 'slam' || pose === 'pounce' ? planted * landed : planted;
      plantLegs(d, drop * planted, { l: left.map(n => n * k), r: right.map(n => n * k) },
        { l: [0.15, 0, 1], r: pose === 'snipe' ? [-0.1, -1, 0.5] : [-0.15, 0, 1] });
    }

    // the back
    d.rig.updateMatrixWorld(true);
    const turn = worldTurn(d.rig);
    const across = v3(1, 0, 0).applyQuaternion(turn), upAxis = v3(0, 1, 0);
    const lean = {
      snipe: 0.06, skyshot: -0.34, overhead: -0.24 * (1 - go) + 0.42 * go, thrust: -0.06 + 0.3 * go, rise: -0.16,
      slam: -0.3 * (1 - go) + 0.62 * go, pounce: -0.15 * (1 - go) + 0.6 * go, spin: 0.14,
    }[pose] * w / (d.spine.length || 1);
    for (const bone of d.spine) turnBone(d, bone, across, lean);
    const bow = pose === 'snipe' || pose === 'skyshot';
    if (bow) {
      for (const bone of d.spine) turnBone(d, bone, upAxis, -0.55 * d.left * w);
      for (const bone of d.neck) turnBone(d, bone, upAxis, 0.55 * d.left * w);
    }

    // arms
    d.rig.updateMatrixWorld(true);
    const centre = d.limbs.l.upper.getWorldPosition(v3()).add(d.limbs.r.upper.getWorldPosition(v3())).multiplyScalar(0.5);
    const size = d.rig.getWorldScale(v3()).x;
    const dir = (side, up, fwd) => v3(side * d.left, up, fwd).applyQuaternion(turn);
    const at = (side, up, fwd) => centre.clone().add(dir(side, up, fwd).multiplyScalar(size));
    const grab = (side, pos, over, finger) => reachArm(d, side, at(...pos), dir(...over), dir(...finger), w);
    const shake = Math.sin(time * 34) * 0.008 * wind * (1 - go);

    if (bow) {
      // the whole draw of the cast: the further along, the further back the string
      const draw = since === null ? soft(Math.min(1, wind * 1.35)) : 1 - go;
      const pitch = pose === 'skyshot' ? 0.75 : 0;
      const tilt = ([side, up, fwd]) => [side, up * Math.cos(pitch) + fwd * Math.sin(pitch), fwd * Math.cos(pitch) - up * Math.sin(pitch)];
      const nock = tilt(mix([0, 0.07, 0.36], [-0.02, 0.1 + shake, 0.02], draw));
      grab('l', tilt([0.02, 0.09 + shake, 0.57]), [0, 1, 0], tilt([-0.75, 0, 0.65]));
      reachArm(d, 'r', at(...mix(nock, tilt([-0.24, 0.1, -0.14]), go)), dir(0, 1, 0), dir(...tilt([1, 0, 0.35])), w, v3(-d.left, 0.12, -0.75));
      d.nock = at(...nock);
      d.drawing = since === null ? w : 0;
      d.aimUp = pitch * w;
    } else if (pose === 'overhead') {
      const spread = 0.13 + wind * 0.08;
      for (const [side, s] of [['r', -1], ['l', 1]]) {
        grab(side, mix([s * spread, 0.5 + shake, 0.04], [s * 0.1, 0.02, 0.56], go), [-s, 0.1, -0.3 + go * 0.3], mix([s * -0.35, 1, 0.1], [0, 0.2, 1], go));
      }
    } else if (pose === 'thrust') {
      grab('r', mix([-0.25, -0.27 + shake, 0.06], [-0.09, -0.06, 0.58], go), [-0.3, 1, 0], mix([0.5, -0.1, 1], [0.1, 0.3, 1], go));
      grab('l', mix([-0.08, -0.18 - shake, 0.24], [0.09, -0.06, 0.58], go), [0.3, 1, 0], mix([-1, -0.4, 0.2], [-0.1, 0.3, 1], go));
    } else if (pose === 'rise') {
      for (const [side, s] of [['r', -1], ['l', 1]]) {
        grab(side, mix([s * 0.4, 0.14 + Math.sin(time * 5) * 0.02, 0.22], [s * 0.26, 0.48, 0.16], since === null ? wind : 1), [s, 0.1, 0.2], [s * 0.35, 0.8, 0.5]);
      }
    } else if (pose === 'spin') {
      grab('r', [-0.56, -0.06, 0.1], [-0.2, 0, 1], [-1, 0, 0]);
      grab('l', [0.56, -0.06, 0.1], [0.2, 0, 1], [1, 0, 0]);
    } else if (d.weapon === 'Daggers' || d.weapon === 'Twin Swords') {
      // both blades drawn far back, then crossed through
      grab('r', mix([-0.44, 0.46, 0.02], [0.14, -0.3, 0.46], go), [0.4, 0.5, -0.7 + go * 1.2], [1, -0.2, 0.3]);
      grab('l', mix([0.44, 0.46, 0.02], [-0.14, -0.22, 0.46], go), [-0.4, 0.5, -0.7 + go * 1.2], [-1, -0.2, 0.3]);
    } else {
      // high over the head with the weapon, then all the way down
      grab('r', mix([-0.12, 0.62, 0.1], [-0.07, -0.36, 0.46], go), mix([0, 1, -0.3], [0, -0.45, 1], go), [1, 0, 0]);
      if (d.shield) grab('l', [0.2, -0.14, 0.28], [0, 1, 0], [-0.7, 0, 0.7]);
      else grab('l', mix([0.06, 0.57, 0.09], [0.05, -0.34, 0.45], go), mix([0, 1, -0.3], [0, -0.45, 1], go), [-1, 0, 0]);
    }
  }

  // The throwing arm: drawn back behind the ear, whipped forward, then carried down across the body, with the
  // chest turning behind it. k runs from 0 to 1.
  function poseThrow(d, k) {
    const soft = x => { const y = Math.max(0, Math.min(1, x)); return y * y * (3 - 2 * y); };
    // [when, hand from between the shoulders (side, up, forward), the way the fingers point, chest turn]
    const KEYS = [[0, [-0.3, -0.35, 0.1], [0, -0.3, 1], 0], [0.2, [-0.34, 0.3, -0.28], [0, 1, -0.4], -0.55],
      [0.42, [-0.16, 0.14, 0.6], [0, 0.1, 1], 0.4], [0.68, [0.12, -0.3, 0.36], [0.4, -0.8, 0.5], 0.5], [1, [-0.28, -0.4, 0.1], [0, -0.6, 1], 0]];
    const i = Math.max(1, KEYS.findIndex(key => key[0] >= k)), a = KEYS[i - 1], b = KEYS[i], t = soft((k - a[0]) / (b[0] - a[0]));
    const mix = n => a[n].map((v, j) => v + (b[n][j] - v) * t), weight = soft(k / 0.1) * soft((1 - k) / 0.28);
    d.rig.updateMatrixWorld(true);
    const twist = (a[3] + (b[3] - a[3]) * t) * weight * d.left / (d.spine.length || 1);
    for (const bone of d.spine) {
      d.undo.push([bone, bone.quaternion.clone()]);
      const turned = new THREE.Quaternion().setFromAxisAngle(v3(0, 1, 0), twist).multiply(worldTurn(bone));
      bone.quaternion.copy(worldTurn(bone.parent).invert().multiply(turned));
      bone.updateMatrixWorld(true);
    }
    const turn = worldTurn(d.rig), size = d.rig.getWorldScale(v3()).x, dir = ([side, up, fwd]) => v3(side * d.left, up, fwd).applyQuaternion(turn);
    const centre = d.limbs.l.upper.getWorldPosition(v3()).add(d.limbs.r.upper.getWorldPosition(v3())).multiplyScalar(0.5);
    reachArm(d, 'r', centre.addScaledVector(dir(mix(1)), size), dir([-0.2, 0, 1]), dir(mix(2)), weight, v3(-d.left * 1.3, -0.3, -0.4));
  }

  function stringBow(d, casting) {
    const { holder, string, arrow } = d.bow, act = d.drawing || 0;
    const turn = worldTurn(d.rig);
    holder.quaternion.copy(d.bow.rest);
    d.rig.updateMatrixWorld(true);
    if (d.cast > 0.01) {
      // upright, string towards the archer, whatever the hand is doing
      const { top, bottom } = holder.userData, side = top.clone().add(bottom).multiplyScalar(0.5).setY(0).normalize();
      const frame = (x, y) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y)));
      const upright = frame(v3(0, 0, -1).applyQuaternion(turn), v3(0, 1, 0)).multiply(frame(side, v3(0, 1, 0)).invert());
      if (d.aimUp) upright.premultiply(new THREE.Quaternion().setFromAxisAngle(v3(1, 0, 0).applyQuaternion(turn), -d.aimUp));
      holder.quaternion.slerp(worldTurn(holder.parent).invert().multiply(upright), d.cast);
      d.rig.updateMatrixWorld(true);
    }
    const end = p => d.rig.worldToLocal(holder.localToWorld(p.clone()));
    const top = end(holder.userData.top), bottom = end(holder.userData.bottom);
    const middle = top.clone().add(bottom).multiplyScalar(0.5);
    const nock = act > 0.01 && d.nock ? middle.clone().lerp(d.rig.worldToLocal(d.nock.clone()), Math.min(1, act * 1.15)) : middle;
    [top, bottom].forEach((tip, i) => {
      const line = string[i], way = tip.clone().sub(nock);
      line.position.copy(nock).addScaledVector(way, 0.5);
      line.scale.set(1, way.length(), 1);
      line.quaternion.setFromUnitVectors(v3(0, 1, 0), way.normalize());
    });
    arrow.visible = casting && act > 0.4;
    if (!arrow.visible) return;
    const rest = d.rig.worldToLocal(holder.getWorldPosition(v3()));
    if (!d.aimUp) rest.y = nock.y;
    const way = rest.sub(nock), reach = way.length() + 0.1;
    way.normalize();
    arrow.scale.setScalar(reach / d.bow.length);
    arrow.quaternion.setFromUnitVectors(v3(0, 0, 1), way);
    arrow.position.copy(nock).addScaledVector(way, -d.bow.tail * reach / d.bow.length);
  }

  // Where the hands go this frame. Positions are (to the character's left, up, forward) from between the shoulders.
  function poseArms(d, time, casting) {
    const staff = d.inHand, cast = d.cast;
    // letting go: the hands snap out, hang there a moment, then drift back
    const shot = d.one && d.one.act === d.acts.loose ? Math.min(1, d.one.time / d.one.length) : null;
    const release = shot === null ? 0 : (1 - Math.pow(1 - Math.min(1, shot / 0.24), 3)) * (1 - soft((shot - 0.42) / 0.58));
    const melee = d.one && d.one.act !== d.acts.loose;
    const act = Math.max(cast, shot === null ? 0 : soft(shot / 0.12) * (1 - soft((shot - 0.6) / 0.4)));
    const wind = cast * soft(d.held / 1.1) * (1 - release);       // gathering, the longer the cast runs
    // the blows throw the free hand up by the face, and its dagger with it: that hand guards low instead
    if (melee && d.weapon === 'Daggers' && d.blend[0] + d.blend[1] > 0.01) {
      d.rig.updateMatrixWorld(true);
      const turn = worldTurn(d.rig), size = d.rig.getWorldScale(v3()).x, dir = (side, up, fwd) => v3(side * d.left, up, fwd).applyQuaternion(turn);
      const centre = d.limbs.l.upper.getWorldPosition(v3()).add(d.limbs.r.upper.getWorldPosition(v3())).multiplyScalar(0.5);
      reachArm(d, 'l', centre.addScaledVector(dir(0.27, -0.27, 0.22), size), dir(-0.15, 1, 0.2), dir(-0.2, 0, 1), Math.min(1, d.blend[0] + d.blend[1]));
    }
    if (melee || (!staff && act < 0.02)) return;
    d.rig.updateMatrixWorld(true);
    if (d.weapon === 'Bow') {
      // an archer stands side-on: the chest turns and the head stays on the mark
      const twist = (bone, angle) => {
        d.undo.push([bone, bone.quaternion.clone()]);
        const turned = new THREE.Quaternion().setFromAxisAngle(v3(0, 1, 0), angle).multiply(worldTurn(bone));
        bone.quaternion.copy(worldTurn(bone.parent).invert().multiply(turned));
        bone.updateMatrixWorld(true);
      };
      for (const bone of d.spine) twist(bone, -0.55 * d.left * act);
      for (const bone of d.neck) twist(bone, 0.55 * d.left * act);
    }
    else if (act > 0.01) {
      // the body goes with it: drawn back while gathering, thrown forward on letting go
      const lean = (release * 0.26 - wind * 0.11) / (d.spine.length || 1);
      const across = v3(1, 0, 0).applyQuaternion(worldTurn(d.rig));
      for (const bone of d.spine) {
        d.undo.push([bone, bone.quaternion.clone()]);
        const turned = new THREE.Quaternion().setFromAxisAngle(across, lean).multiply(worldTurn(bone));
        bone.quaternion.copy(worldTurn(bone.parent).invert().multiply(turned));
        bone.updateMatrixWorld(true);
      }
    }
    const centre = d.limbs.l.upper.getWorldPosition(v3()).add(d.limbs.r.upper.getWorldPosition(v3())).multiplyScalar(0.5);
    const turn = worldTurn(d.rig), size = d.rig.getWorldScale(v3()).x;
    const dir = (side, up, fwd) => v3(side * d.left, up, fwd).applyQuaternion(turn);
    const at = (side, up, fwd) => centre.clone().add(dir(side, up, fwd).multiplyScalar(size));
    const mix = (a, b, k) => a.map((n, i) => n + (b[i] - n) * k);
    const beat = Math.sin(time * 6), slow = time * 4.5;
    const grab = (side, pos, across, finger, weight) => reachArm(d, side, at(...pos), dir(...across), dir(...finger), weight);

    if (staff) {
      // carried across the body; raised upright before the face while casting; thrust out on release
      let low = mix([-0.17, -0.36 + d.walk * Math.sin(d.step * Math.PI * 4) * 0.015, 0.2], [-0.18 + Math.cos(slow) * 0.02, -0.27 + Math.sin(slow) * 0.02, 0.36], cast);
      let along = mix([0.72, 0.7, 0.12], [-0.12 + Math.cos(slow) * 0.07, 1, 0.12 + Math.sin(slow) * 0.07], cast);
      low = mix(low, [-0.14, -0.2, 0.46], release);
      along = mix(along, [0.05, 0.45, 0.9], release);
      const n = Math.hypot(...along), high = low.map((v, i) => v + along[i] / n * 0.27);
      grab('r', low, along, [1, -0.15, 0.35], 1);
      grab('l', high, along, [-1, -0.1, 0.25], 1);
    } else if (d.weapon === 'Bow') {
      // bow arm straight out, the drawing hand back to the chin with its elbow high
      const draw = Math.min(1, d.held / 0.6) * (1 - release);
      const nock = mix([0, 0.07, 0.36], [-0.02, 0.1, 0.07], draw);
      grab('l', [0.02, 0.09, 0.57], [0, 1, 0], [-0.75, 0, 0.65], act);
      reachArm(d, 'r', at(...mix(nock, [-0.16, 0.09, -0.05], release)), dir(0, 1, 0), dir(1, 0, 0.35), act, v3(-d.left, 0.12, -0.75));
      d.nock = at(...nock);
      d.drawing = act * (release > 0 ? 0 : 1);    } else if (d.weapon === 'Daggers' || d.weapon === 'Twin Swords') {
      const push = release * 0.18;
      grab('r', [-0.06, -0.02 + beat * 0.015, 0.34 + push], [0.6, 0.6, -0.3], [0.5, 0.2, 1], act);
      grab('l', [0.06, 0.04 - beat * 0.015, 0.3 + push], [-0.6, 0.6, -0.3], [-0.5, 0.2, 1], act);
    } else if (d.weapon === 'Sword' || d.weapon === 'Greatsword' || d.weapon === 'Axe') {
      // weapon held aloft, the other hand calling the power down
      grab('r', mix([-0.24, 0.3 + beat * 0.012, 0.14], [-0.1, -0.02, 0.48], release), [0, 0, -1], [0, 1, 0.1], act);
      if (d.weapon !== 'Sword') grab('l', [0.1, -0.08 + beat * 0.02, 0.38], [0.2, 1, 0], [-0.2, 0.3, 1], act);
      else if (d.shield) {
        // braced in front, its face to the foe
        grab('l', [0.14, -0.16, 0.32], [0, 1, 0], [-0.7, 0, 0.7], act);
        const braced = worldTurn(d.shield.parent).invert().multiply(turn.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.15 * d.left, 0))));
        d.shield.quaternion.copy(d.shieldRest).slerp(braced, act);
      }
    } else if (d.classId === 'priest') {
      // palms turned up and open, then both lifted to the sky
      const sway = Math.sin(time * 2.6) * 0.025;
      for (const [side, s] of [['r', -1], ['l', 1]]) {
        grab(side, mix([s * 0.33, -0.08 + sway, 0.25], [s * 0.24, 0.34, 0.2], release), [s, 0.1, 0.2], mix([s * 0.25, 0.25, 1], [s * 0.2, 1, 0.2], release), act);
      }
    } else if (d.classId === 'enchanter') {
      // one hand draws a circle in the air while the other steadies it
      grab('r', mix([-0.12 + Math.cos(slow) * 0.13, 0.02 + Math.sin(slow) * 0.13, 0.4], [-0.04, 0.04, 0.55], release), [1, 0, 0], [0.1, 1, 0.35], act);
      grab('l', [0.24, -0.16 + beat * 0.015, 0.24], [1, 0.25, 0], [-0.25, 0.1, 1], act);
    } else {
      // an orb or bare hands: gathering it between the palms, then throwing it
      const turnX = Math.cos(slow) * 0.04, turnY = Math.sin(slow) * 0.04;
      grab('r', mix([-0.11 - wind * 0.07 + turnX, -0.14 + wind * 0.08 + turnY, 0.33 - wind * 0.09], [-0.07, 0.03, 0.56], release), [-1, 0.25, 0], [0.25, 0.1, 1], act);
      grab('l', mix([0.11 + wind * 0.07 - turnX, -0.14 + wind * 0.08 - turnY, 0.33 - wind * 0.09], [0.2, -0.22, 0.2], release), [1, 0.25, 0], [-0.25, 0.1, 1], act);
    }
  }
  // ---- the gear of level 150 and up: ornaments of its set on head, shoulders, back, waist, arms and knees ----
  function ornaments(classId, worn, bones, size, head) {
    const end = worn.end;
    if (!end) return;
    const at = name => bones[name].getWorldPosition(new THREE.Vector3());
    const place = (bone, set, kind, p) => {
      const model = weaponModel(`${set}_${kind}`, 1);
      mount(bones[bone], p.x, p.y, p.z, 1).add(model);
      return model;
    };
    if (end.helmet && worn.helmet) {
      const c = head.center;
      place('Head', end.helmet, 'helm', v3(c.x, c.y + head.radius(0, 90) + 0.015, c.z));
    }
    for (const side of ['l', 'r']) {
      const shoulder = at('upperarm_' + side), out = Math.sign(shoulder.x) || 1;
      if (end.shoulders) place('clavicle_' + side, end.shoulders, 'pauldron', v3(shoulder.x + out * 0.015, shoulder.y + 0.045, shoulder.z)).scale.x = out;
      if (end.gloves) {
        const elbow = at('lowerarm_' + side), hand = at('hand_' + side);
        const cuff = place('lowerarm_' + side, end.gloves, 'cuff', elbow.clone().lerp(hand, 0.62));
        // its length along the arm, its points outwards once the arm hangs
        const y = elbow.sub(hand).normalize(), z = v3(0, -1, 0).addScaledVector(y, y.y).normalize();
        cuff.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(y, z), y, z));
      }
      const legs = end.boots || end.pants;
      if (legs && !['wizard', 'priest', 'warlock'].includes(classId)) {      // a robe hides the knees
        const knee = at('calf_' + side);
        place('calf_' + side, legs, 'knee', v3(knee.x, knee.y, knee.z + 0.065));
      }
    }
    const back = end.cloak || end.chest;
    if (back) {
      const chest = at('spine_03');
      place('spine_03', back, 'back', v3(chest.x, chest.y + 0.06, chest.z - (worn.cloak ? 0.24 : 0.17)));
    }
    if (end.belt) {
      const { pelvis } = size.joint, y = pelvis.y + 0.05;
      place('pelvis', end.belt, 'belt', v3(pelvis.x, y, pelvis.z + size.reach(y, 0, pelvis.z) + 0.025));
    }
  }

  // ---- building a person ----
  function build(classId, worn, body, extraLook) {
    const look = kit.LOOKS[classId] || kit.LOOKS.paladin;
    const sex = body.sex === 'female' ? 'Female' : 'Male';
    // the sets of level 150 and up are finer armor in their set's colours, not a boss's plain skin
    const set = worn.end?.chest;
    if (set && !worn.dye) worn = { ...worn, dye: END_SETS[set] };
    const skinOf = slot => worn.end?.[slot] ? null : worn.skin?.[slot];
    const g = new THREE.Group(), rig = new THREE.Group();
    g.add(rig);
    const figure = assets.cloneSkinned(people.base[sex]);
    rig.add(figure);
    figure.updateMatrixWorld(true);
    const bones = {}, meshes = [];
    figure.traverse(o => { if (o.isBone) bones[o.name] = o; if (o.isSkinnedMesh) meshes.push(o); });

    const { pieces, covered, hood, headgear, fineChest } = outfit(sex, worn, look, skinOf, classId);
    // a crown sits on your own hair; anything else on the head hides it
    const headCovered = worn.helmet && headgear !== 'crown';
    const hands = { l: handFrame(bones, 'l'), r: handFrame(bones, 'r') };
    const ownHair = (sex === 'Male' && body.hairStyle === 'Side Part') || (sex === 'Female' && body.hairStyle === 'Long');
    const hairColor = body.hairColor;
    let bodyMesh;
    for (const mesh of meshes) {
      const name = mesh.material.name;
      if (name.startsWith('MI_Human')) { bodyMesh = mesh; mesh.geometry = uncovered(mesh, covered); mesh.material = skinMaterial(sex); }
      else if (name === 'MI_Eyes') mesh.material = eyeMaterial(body.iris);
      else if (/Hair_/.test(mesh.name) && (!ownHair || headCovered)) { mesh.visible = false; continue; }
      else mesh.material = hairMaterial(sex, hairColor);
    }
    // under a robe the hips and thighs are left out altogether, so no leg can ever push through the cloth
    const robed = worn.chest === 'cloth' && classId !== 'smith' && !fineChest;
    const cut = robed ? clothes.measure(sex, people.parts, bodyMesh).joint.pelvis.y - 0.34 : null;
    // clothes hang on the same bones as the body
    for (const { name, mat } of pieces) for (const part of people.parts[name]) {
      const geometry = robed && /_Legs(_Armor)?$/.test(name) ? below(part, cut) : part.geometry;
      const mesh = new THREE.SkinnedMesh(geometry, mat);
      mesh.position.copy(part.position); mesh.quaternion.copy(part.quaternion); mesh.scale.copy(part.scale);
      bodyMesh.parent.add(mesh);
      mesh.bind(new THREE.Skeleton(part.skeleton.bones.map(b => bones[b.name]), part.skeleton.boneInverses), part.bindMatrix);
    }
    figure.traverse(o => {
      if (!o.isSkinnedMesh) return;
      o.castShadow = o.receiveShadow = true;
      o.frustumCulled = false;
      o.raycast = () => {};
    });
    figure.updateMatrixWorld(true);

    // hair, hats and jewellery are built around the measured head, in the body's own resting space
    const helmet = worn.helmet && !hood && !headgear;
    const skinColors = skinOf('helmet') && kit.HIVE_COLORS[skinOf('helmet')];
    heads.dress(mount(bones.Head, 0, 0, 0, 1), heads.shape(sex, people.base[sex]), {
      style: body.hairStyle, color: new THREE.Color(hairColor).getHex(), extras: headgear === 'helm' ? [] : body.extras || [], ownHair: ownHair && !headCovered, hood: hood || headgear === 'helm',
      gear: helmet ? { type: worn.helmet, classId, ...(skinColors || toneOf(classId, worn, skinOf) || kit.gearColors(worn.chest || worn.helmet, look)) } : null,
      crowned: !!skinOf('helmet'),
    });    const chest = mount(bones.spine_03, 0, sex === 'Female' ? 1.22 : 1.28, 0, 0.55);
    const torso = new THREE.Group();
    torso.position.y = -0.95;          // so the old chest height, 0.95, lands on the chest
    chest.add(torso);
    kit.outerwear({ torso, worn });

    // robes, armor and capes, cut to this body
    const size = clothes.measure(sex, people.parts, bodyMesh);
    const colorsOf = (slot, type) => skinOf(slot) ? kit.HIVE_COLORS[skinOf(slot)] : toneOf(classId, worn, skinOf) || kit.gearColors(worn.chest || type, look);
    if (robed) {
      clothes.skirt(figure, bodyMesh, size, { length: 0.44, flare: 0.014, ...colorsOf('chest', 'cloth') });
    }
    if (!fineChest && (worn.chest === 'mail' || worn.chest === 'plate')) {
      clothes.skirt(figure, bodyMesh, size, { length: 0.29, flare: 0.032, open: 0.3, ...colorsOf('chest', worn.chest) });
    }
    if (!fineChest && worn.chest === 'plate') clothes.armor(bodyMesh.parent, sex, people.parts, bones, size, colorsOf('chest', 'plate'));
    let cape = null;
    if (worn.cloak && skinOf('cloak') !== 'queen') {
      const own = kit.HIVE_COLORS[skinOf('cloak')];
      // over the finer armor the cloak takes that outfit's colours
      const high = toneOf(classId, worn, skinOf) && HIGH_ARMOR[classId];
      cape = clothes.cape(figure, mount(bones.spine_03, 0, 0, 0, 1), size, { main: own?.main ?? (high ? worn.dye?.cloth ?? high.cape[0] : look.main), trim: own?.trim ?? (high ? (worn.end?.cloak ? worn.dye?.metal : null) ?? high.cape[1] : look.trim) });
    }
    if (worn.end) ornaments(classId, worn, bones, size, heads.shape(sex, people.base[sex]));

    // the stance everything else is measured from
    const mixer = new THREE.AnimationMixer(figure);
    const clips = people.clips[sex];
    const action = (name, half) => {
      const a = mixer.clipAction(clips[name][half], figure);
      a.play();
      a.setEffectiveWeight(0);
      return a;
    };    const acts = {
      stand: action('Idle_Loop', 'lower'), walk: action('Walk_Loop', 'lower'), run: action('Jog_Fwd_Loop', 'lower'),
      idle: action('Idle_Loop', 'upper'), stroll: action('Walk_Loop', 'upper'), jog: action('Jog_Fwd_Loop', 'upper'),
      cast: action(worn.weapon === 'Bow' ? 'Pistol_Aim_Neutral' : 'Spell_Simple_Idle_Loop', 'upper'),
      loose: action('Spell_Simple_Shoot', 'upper'), slash: action('Sword_Attack', 'upper'), jab: action('Punch_Cross', 'upper'),
    };
    for (const name of ['loose', 'slash', 'jab', 'walk', 'run', 'stroll', 'jog']) acts[name].timeScale = 0;      // played by hand
    acts.stand.setEffectiveWeight(1); acts.idle.setEffectiveWeight(1);
    mixer.update(0);
    g.updateMatrixWorld(true);

    const pose = { arms: [], joints: [] };
    for (const [side, { lift, close }] of Object.entries(holding(classId, worn))) {
      const bone = bones['lowerarm_' + side];
      const axis = new THREE.Vector3(1, 0, 0).applyQuaternion(bone.getWorldQuaternion(new THREE.Quaternion()).invert());
      pose.arms.push({ bone, axis, lift, made: new THREE.Quaternion(0, 0, 0, 0) });
      for (const joint of hands[side].joints) pose.joints.push({ ...joint, close, staff: worn.weapon === 'Staff' });
    }
    settle(pose);
    g.updateMatrixWorld(true);
    const grips = worn.weapon || worn.offhand ? arm(classId, worn, bones, worn.end?.weapon || skinOf('weapon'), hands, worn.end?.offhand || skinOf('offhand')) : {};
    hang(classId, worn, bones, size, worn.chest === 'cloth' || worn.chest === 'mail' || worn.chest === 'plate');
    bones.Head.scale.setScalar(1.22);      // a touch more storybook

    // what the arm placing needs to know
    const spine = ['spine_02', 'spine_03'].map(n => bones[n]), neck = ['neck_01', 'Head'].map(n => bones[n]);
    const legs = Object.fromEntries(['l', 'r'].map(s => [s, { upper: bones['thigh_' + s], lower: bones['calf_' + s], foot: bones['foot_' + s] }]));
    const limbs = Object.fromEntries(['l', 'r'].map(s => [s, { upper: bones['upperarm_' + s], lower: bones['lowerarm_' + s], f: hands[s] }]));
    const leftSide = Math.sign(rig.worldToLocal(bones.upperarm_l.getWorldPosition(new THREE.Vector3())).x) || 1;

    const hitbox = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 2, 8), new THREE.MeshBasicMaterial({ visible: false }));
    hitbox.position.y = 1;
    rig.add(hitbox);
    g.scale.setScalar(1.22);
    const data = g.userData = { mixer, pose, acts, rig, cape, clips, limbs, spine, neck, left: leftSide, classId, weapon: worn.weapon, staff: grips.staff, inHand: false, undo: [], moved: [], legs, pelvis: bones.pelvis, held: 0, at: null, last: null, speed: 0, step: Math.random(), walk: 0, cast: 0, one: null, sex };

    if (classId === 'paladin' && grips.l) { data.shield = grips.l; data.shieldRest = grips.l.quaternion.clone(); }
    const style = worn.weapon && { wizard: 'staff', enchanter: 'staff', priest: 'book', hunter: 'bow', warlock: 'orb' }[classId];
    if (style) {
      data.style = style;
      data.grip = grips.r || grips.l;
      if (style === 'bow' && grips.bow) {
        const string = [0, 1].map(() => {
          const line = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 1, 5), flat(0xf4ead0));
          line.raycast = () => {};
          rig.add(line);
          return line;
        });
        const arrow = weaponModel('arrow_bow', 1), box = new THREE.Box3().setFromObject(arrow);
        arrow.visible = false;
        rig.add(arrow);
        data.bow = { holder: grips.bow, rest: grips.bow.quaternion.clone(), string, arrow, tail: box.min.z, length: box.max.z - box.min.z };
      }      if (style === 'book') {
        const book = weaponModel('spellbook_open', 0.3);
        glow(book, 0xffe27a, 0.6, 0, 0.2, 0, 0.5);
        book.position.set(0.24 * leftSide, 1.1, 0.46);
        book.rotation.x = -0.7;
        book.visible = false;
        rig.add(book);
        data.book = book;
      }
    }
    // light gathering at the casting hand
    if (worn.weapon) {
      const color = { wizard: 0xff9a2a, priest: 0xffe58a, enchanter: 0x40ffb0, warlock: 0x8dff6a, paladin: 0xffe58a, warrior: 0xff6a4a, rogue: 0xb08aff, hunter: 0xa8e06a }[classId] || 0x9fd8ff;
      data.charge = glow(rig, color, 0.1, 0, 0, 0, 0.8);
      data.charge.visible = false;
    }
    scene.add(g);
    blob(g, 0.6);
    return g;
  }

  // ---- moving ----
  const eased = (from, to, rate, dt) => from + (to - from) * (1 - Math.exp(-rate * dt));
  const SWING = 0.55, LOOSE = 0.56, THROW = 0.55;
  const soft = k => { const x = Math.max(0, Math.min(1, k)); return x * x * (3 - 2 * x); };
  // `who` is the player being drawn, when there is one: their swings and shots are counted there.
  function animate(hero, time, moving, casting, who) {
    const d = hero.userData;
    const dt = d.at === null ? 0 : Math.max(0, Math.min(0.05, time - d.at));
    if (d.shield) d.shield.quaternion.copy(d.shieldRest);
    for (let i = d.undo.length - 1; i >= 0; i--) d.undo[i][0].quaternion.copy(d.undo[i][1]);
    d.undo.length = 0;
    for (let i = d.moved.length - 1; i >= 0; i--) d.moved[i][0].position.copy(d.moved[i][1]);
    d.moved.length = 0;
    d.rig.position.y = 0; d.rig.rotation.y = 0; d.aimUp = 0;
    unsettle(d.pose);
    if (d.at === null) d.mixer.update(Math.random() * 2);
    const passed = d.at === null ? 0 : time - d.at;
    d.at = time;
    // nobody walks on air: the feet stop as they leave the ground, however far the jump carries
    const air = who?.jump > 0;
    if (air) moving = false;
    // how fast the figure is really crossing the ground sets walk or run, and the pace of the feet
    const here = hero.position;
    let speed = 0;
    if (moving) {
      speed = d.last && passed > 0 ? Math.hypot(here.x - d.last.x, here.z - d.last.z) / passed : 0;
      if (speed < 0.3 || speed > 25) speed = d.speed || 5;        // standing still on screen, or a jump
    }
    d.last = { x: here.x, z: here.z };
    d.speed = eased(d.speed, speed, 10, dt);
    d.walk = eased(d.walk, moving ? 1 : 0, air ? 30 : 8, dt);
    d.cast = eased(d.cast, casting ? 1 : 0, 10, dt);
    if (d.style && who) who.style = d.style;               // the spell effects start from there
    if (who && who.swings !== d.swings) {
      if (d.swings !== undefined) d.one = { act: d.acts.slash, time: 0, length: who.swingHeavy ? SWING * 1.05 : SWING * 0.85, from: 0.3, to: 0.8 };
      if (d.one && who.swings % 2 && !who.swingHeavy) d.one = { act: d.acts.jab, time: 0, length: SWING * 0.7, from: 0.28, to: 0.9 };
      d.swings = who.swings;
    }
    if (d.style && who && who.shots !== d.shots) {
      if (d.shots !== undefined) d.one = { act: d.acts.loose, time: 0, length: LOOSE, from: 0, to: 1 };
      d.shots = who.shots;
    }
    // a knife thrown overarm
    if (who && who.throws !== d.throws) {
      if (d.throws !== undefined || who.throws === 1) { d.throwing = 0; d.one = null; }
      d.throws = who.throws;
    }
    // a great spell going off takes the place of the ordinary swing or throw
    const held = casting && who?.casting ? BIG_SPELLS[who.casting.id] : null;
    if (who && who.spells !== d.spells) {
      const pose = d.spells !== undefined && BIG_SPELLS[who.spell];
      if (pose) { d.big = { pose, time: 0, cast: pose === d.stance && d.brace > 0.5 }; d.one = null; }
      else if (d.spells !== undefined) d.big = null;
      d.spells = who.spells;
    }
    // chaining casts: the letting go is seen for a moment, then the next one starts from the same stance
    if (casting && d.big && d.big.time > 0.28) { if (d.big.pose === held) d.brace = 1; d.big = null; }
    if (d.big) { d.big.time += dt; if (d.big.time >= BIG_TIME[d.big.pose]) d.big = null; }
    if (held) { d.stance = held; d.wind = Math.min(1, who.casting.t / who.casting.total); }
    d.brace = eased(d.brace || 0, held ? 1 : 0, 9, dt);
    let one = 0;
    const blows = [d.acts.slash, d.acts.jab, d.acts.loose];
    if (d.one) {
      d.one.time += dt;
      const k = d.one.time / d.one.length;
      if (k >= 1) d.one = null;
      else {
        one = soft(k * 6) * soft((1 - k) * 3.5);
        d.one.act.time = d.one.act.getClip().duration * (d.one.from + (d.one.to - d.one.from) * k);
      }
    }
    // a blow that is cut short by the next one fades out under it
    d.blend ||= [0, 0, 0];
    blows.forEach((a, i) => {
      d.blend[i] = eased(d.blend[i], d.one?.act === a ? one : 0, 30, dt);
      a.setEffectiveWeight(d.blend[i]);
    });
    one = Math.min(1, d.blend[0] + d.blend[1] + d.blend[2]);
    const rest = 1 - one, cast = d.cast * rest, free = rest - cast;
    const slow = d.clips.Walk_Loop, fast = d.clips.Jog_Fwd_Loop, body = d.speed / hero.scale.x;
    const running = THREE.MathUtils.smoothstep(body, 1.9, 3.2);
    const stride = THREE.MathUtils.lerp(slow.stride, fast.stride, running);
    d.step = (d.step + dt * THREE.MathUtils.clamp(body / stride, 0.5, 2.1)) % 1;
    for (const [name, clip] of [['walk', slow], ['stroll', slow], ['run', fast], ['jog', fast]]) {
      d.acts[name].time = (d.step + clip.lead) % 1 * clip.duration;
    }
    d.acts.stand.setEffectiveWeight(1 - d.walk);
    d.acts.walk.setEffectiveWeight(d.walk * (1 - running));
    d.acts.run.setEffectiveWeight(d.walk * running);
    d.acts.idle.setEffectiveWeight(free * (1 - d.walk));
    d.acts.stroll.setEffectiveWeight(free * d.walk * (1 - running));
    d.acts.jog.setEffectiveWeight(free * d.walk * running);
    d.acts.cast.setEffectiveWeight(cast);    d.mixer.update(dt);
    // casters keep the staff on their back unless they have drawn it; spells are worked with bare hands
    if (d.staff) {
      const swinging = !!d.one && d.one.act !== d.acts.loose;
      d.inHand = swinging || d.big?.pose === 'slam' || d.big?.pose === 'pounce' || !!who?.drawn && d.cast < 0.3 && !(d.one && d.one.act === d.acts.loose);
      d.staff.inHand.visible = d.inHand;
      d.staff.slung.visible = !d.inHand;
    }
    d.pose.holding = d.inHand;
    settle(d.pose, d.cast);    d.held = casting ? d.held + dt : 0;
    d.drawing = 0;
    d.sit = eased(d.sit || 0, who?.sitting && !moving ? 1 : 0, 9, dt);
    if (d.sit > 0.01) poseSit(d, d.sit);
    else if (d.big) {
      const { pose, time: since, cast: wasCast } = d.big, k = since / BIG_TIME[pose];
      // one that was cast is in its stance already; an instant one drops straight into it
      poseBig(d, time, pose, (wasCast ? 1 : soft(since / 0.08)) * (1 - soft((k - 0.6) / 0.4)), 1, since, wasCast);
    } else if (d.brace > 0.01 && d.stance) poseBig(d, time, d.stance, d.brace, d.wind, null);
    else poseArms(d, time, casting);
    if (air) { d.leapt = 1 - who.jump / JUMP_TIME; poseJump(d, d.leapt, 1, !casting && !d.one && !d.big); d.landed = 0; }
    else if (d.leapt !== undefined) {       // just down
      d.landed = (d.landed || 0) + dt;
      if (d.landed < 0.22) poseLand(d, Math.sin(Math.PI * d.landed / 0.22));
      else d.leapt = undefined;
    }
    if (d.throwing !== undefined) {
      d.throwing += dt / THROW;
      if (d.throwing >= 1) d.throwing = undefined; else poseThrow(d, d.throwing);
    }
    if (d.charge) {
      d.charge.visible = d.cast > 0.05;
      if (d.charge.visible) {
        d.rig.updateMatrixWorld(true);
        const hand = d.limbs[d.weapon === 'Bow' ? 'l' : 'r'];
        const spot = h => h.f.hand.getWorldPosition(new THREE.Vector3());
        const at = spot(hand);
        if (d.staff && d.classId !== 'enchanter') at.lerp(spot(d.limbs.l), 0.5);
        at.y += 0.08 * hero.scale.x;
        if (d.staff) at.addScaledVector(new THREE.Vector3(0, 0, 1).applyQuaternion(worldTurn(d.rig)), 0.1 * hero.scale.x);     // out in front of the chest
        d.charge.position.copy(d.rig.worldToLocal(at));        d.charge.scale.setScalar(d.cast * (d.staff ? 0.5 : 1) * (0.45 + Math.sin(time * 12) * 0.07 + Math.min(1, d.held) * 0.25));
      }
    }
    if (d.cape) clothes.flutter(d.cape, time, d.walk);
    if (d.bow) stringBow(d, !!casting);

    if (d.book) {
      d.book.visible = d.cast > 0.2;
      d.book.position.y = 1.1 + Math.sin(time * 6) * 0.03;
      d.book.scale.setScalar(0.34 * Math.min(1, d.cast * 1.3));
    }
  }

  return { build, animate };
}
