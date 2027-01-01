// Loads the ready-made models in assets/ before the world is built.
// The models are free CC0 packs; see assets/CREDITS.md.
'use strict';

const NATURE_MODELS = [
  'CommonTree_3', 'CommonTree_4', 'CommonTree_5', 'Pine_1', 'Pine_2', 'Pine_5', 'TwistedTree_1', 'TwistedTree_2', 'DeadTree_3',
  'Bush_Common', 'Bush_Common_Flowers', 'Fern_1', 'Plant_1_Big', 'Plant_7_Big', 'Flower_3_Single', 'Flower_4_Single',
  'Grass_Common_Short', 'Clover_1', 'Mushroom_Common', 'Rock_Medium_1', 'Rock_Medium_2', 'Rock_Medium_3',
  'Pebble_Round_1', 'Pebble_Round_3', 'Pebble_Round_5',
];

// Spell pictures from Kenney's Particle Pack (assets/effects): name, then how far each is turned to suit the game.
const EFFECT_PICTURES = {
  dirt_02: 0, dirt_03: 0, scorch_01: 0, scorch_03: 0, fire_01: 0, fire_02: 0, flame_01: 0, flame_05: 0, flame_06: 0,
  smoke_01: 0, smoke_04: 0, smoke_07: 0, smoke_08: 0, smoke_10: 0, slash_02: Math.PI, twirl_02: -Math.PI / 2,
  light_01: 0, magic_02: 0, magic_03: 0, magic_05: 0, circle_02: 0, star_06: 0, spark_01: 0, spark_02: 0,
  muzzle_02: 0, scratch_01: 0,
};
// Every picture is made pure white, its shading moved into how see-through it is, so a spell's colour stays bright.
async function loadEffects(THREE) {
  const loader = new THREE.ImageLoader(), out = {};
  await Promise.all(Object.entries(EFFECT_PICTURES).map(async ([name, turn]) => {
    const image = await loader.loadAsync(`assets/effects/${name}.png`);
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.translate(128, 128); g.rotate(turn); g.drawImage(image, -128, -128, 256, 256);
    const pixels = g.getImageData(0, 0, 256, 256), d = pixels.data;
    for (let i = 0; i < d.length; i += 4) {
      const light = Math.max(d[i], d[i + 1], d[i + 2]) / 255;
      d[i] = d[i + 1] = d[i + 2] = 255;
      d[i + 3] = Math.min(255, d[i + 3] * light * 1.15);
    }
    g.putImageData(pixels, 0, 0);
    out[name] = new THREE.CanvasTexture(c);
    out[name].colorSpace = THREE.SRGBColorSpace;
  }));
  return out;
}

// The pieces the zones' landmarks are built from (assets/props, KayKit).
const PROP_FILES = {
  halloween: ['arch.gltf', 'bone_A.gltf', 'bone_B.gltf', 'bone_C.gltf', 'candle_triple.gltf', 'crypt.gltf', 'lantern_hanging.gltf', 'lantern_standing.gltf', 'pillar.gltf', 'post_lantern.gltf', 'post_skull.gltf', 'pumpkin_orange.gltf', 'pumpkin_orange_jackolantern.gltf', 'pumpkin_orange_small.gltf', 'pumpkin_yellow.gltf', 'ribcage.gltf', 'shrine_candles.gltf', 'skull.gltf', 'skull_candle.gltf', 'tree_dead_large.gltf', 'tree_dead_medium.gltf'],
  medieval: ['barrel.gltf', 'building_barracks_red.gltf', 'building_blacksmith_red.gltf', 'building_lumbermill_blue.gltf', 'building_market_green.gltf', 'building_market_red.gltf', 'building_market_yellow.gltf', 'building_scaffolding.gltf', 'building_tower_A_blue.gltf', 'building_tower_base_blue.gltf', 'building_tower_B_green.gltf', 'building_tower_catapult_red.gltf', 'building_well_blue.gltf', 'building_windmill_red.gltf', 'crate_A_big.gltf', 'crate_B_small.gltf', 'crate_open.gltf', 'fence_wood_straight.gltf', 'ladder.gltf', 'mountain_A.gltf', 'mountain_B.gltf', 'resource_lumber.gltf', 'resource_stone.gltf', 'rock_single_A.gltf', 'rock_single_B.gltf', 'rock_single_C.gltf', 'sack.gltf', 'target.gltf', 'wall_straight_gate.gltf', 'waterlily_A.gltf', 'waterlily_B.gltf', 'waterplant_A.gltf', 'waterplant_B.gltf', 'weaponrack.gltf', 'wheelbarrow.gltf'],
  dungeon: ['banner_patternA_red.gltf.glb', 'banner_shield_blue.gltf.glb', 'barrel_large_decorated.gltf.glb', 'chest.glb', 'chest_gold.glb', 'keg_decorated.gltf.glb', 'rubble_half.gltf.glb', 'rubble_large.gltf.glb', 'sword_shield_broken.gltf.glb'],
};

// Each model becomes a list of parts, one per material, standing on the ground at the origin.
async function loadAssets(THREE, GLTFLoader, SkeletonUtils) {
  const loader = new GLTFLoader(), maps = new Map(), nature = {};
  await Promise.all(NATURE_MODELS.map(async name => {
    const gltf = await loader.loadAsync(`assets/nature/${name}.gltf`);
    gltf.scene.updateMatrixWorld(true);
    const parts = [], bounds = new THREE.Box3();
    gltf.scene.traverse(o => {
      if (!o.isMesh) return;
      const geo = o.geometry.clone().applyMatrix4(o.matrixWorld);
      for (const extra of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(extra)) geo.deleteAttribute(extra);
      geo.computeBoundingBox();
      bounds.union(geo.boundingBox);
      const kind = o.material.name, map = o.material.map;
      if (!maps.has(kind)) maps.set(kind, map);        // every model with this material shares one picture
      parts.push({ geo, kind, map: maps.get(kind) });
    });
    const size = bounds.getSize(new THREE.Vector3());
    nature[name] = { parts, height: size.y, width: Math.max(size.x, size.z) };
  }));
  // the stonework of the dungeon doors: each piece as it was made, standing on the ground
  const portal = {};
  await Promise.all(['wall_doorway', 'pillar_decorated'].map(async name => {
    const gltf = await loader.loadAsync(`assets/portal/${name}.glb`);
    portal[name] = gltf.scene.getObjectByName(name);
  }));
  // landmark pieces: each as it was made, with its size, so it can be asked for at any height or width
  const props = {};
  await Promise.all(Object.entries(PROP_FILES).flatMap(([folder, files]) => files.map(async file => {
    const gltf = await loader.loadAsync(`assets/props/${folder}/${file}`);
    const bounds = new THREE.Box3().setFromObject(gltf.scene), size = bounds.getSize(new THREE.Vector3());
    props[file.split('.')[0]] = { scene: gltf.scene, height: size.y, width: Math.max(size.x, size.z), floor: bounds.min.y, pack: folder };
  })));
  const [monsters, people, effects] = await Promise.all([loadMonsters(THREE, loader), loadPeople(THREE, loader), loadEffects(THREE)]);
  return { nature, props, portal, monsters, people, effects, cloneSkinned: SkeletonUtils.clone };
}
