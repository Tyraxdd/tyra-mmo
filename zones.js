// The hunting grounds themselves, filled with the creatures from mobs.js.
'use strict';

// The playable zones, to level 50. The first keeps the id 'meadow'.
const ZONE_NAMES = ['Dewdrop Woods', 'Whisperleaf Forest', 'Mossheart Grove', 'Elderbough Trail', 'Fernfall Hollow', 'Silverroot Glade', 'Thornwild Edge',
  'Frostgate Pass', 'Snowdrift Vale', 'Rimewood', 'Icebell Lake', 'Howling Shelf', 'Whiteout Barrens', 'Glacier Foot',
  'Goblin Meadows', 'Tinderfield Steppe', 'Warcamp Rise', ...LANDS.map(l => l.name)];
const BIOME_LOOK = [
  { ground: [0x86b552, 0x6ea248, 0x568c48], around: 0x5f9a44 },
  { ground: [0xdcebf5, 0xcadff0, 0xb8d0e8], around: 0xc4d8ea },
  { ground: [0xc9b45e, 0xbca452, 0xae9446], around: 0xa89244 },
  { ground: [0x8a8a96, 0x7e7e8a, 0x727280], around: 0x5c5c68 },     // the Castle
  { ground: [0x5c5470, 0x524a66, 0x48405c], around: 0x2e2840 },     // the Castle Depths
  { ground: [0xe8c47a, 0xdcb46a, 0xd0a45c], around: 0xc89c58 },     // the Desert
  { ground: [0x6c7a44, 0x606e3c, 0x546234], around: 0x3e4a2c },     // the Swamp
  { ground: [0x7a90c0, 0x6c80b0, 0x5e70a0], around: 0x384468 },     // the Crystal Caves
  { ground: [0x6a4440, 0x5c3a38, 0x503232], around: 0x2a1614 },     // the Volcanic Waste
  { ground: [0xa8c890, 0x9cc0a0, 0x90b4ac], around: 0x8cc0e8 },     // the Sky Isles
  { ground: [0x4c4460, 0x423a56, 0x38304c], around: 0x18121f },     // the Shadowlands
  { ground: [0x4a2a34, 0x40222e, 0x361c28], around: 0x0e050a },     // the Abyss
];
const SPAWNS = [];        // [type, level, x, z, extra]
const RANGED_REACH = 9;   // how far ranged monsters attack from
let packs = 0;
const BIG_PACKS_FROM = 25;
const FOREST_TREES = [];  // { x, z }: solid for players

ZONE_NAMES.forEach((name, n) => {
  // the later lands say for themselves what country they are; the first three regions follow the map's columns
  const world = WORLD[n], biome = LANDS.find(l => l.name === name)?.biome ?? world.q, look = BIOME_LOOK[biome];
  const lo = world.lo, hi = Math.min(MAX_LEVEL, world.hi);
  const tile = { id: n ? 'zone' + (n + 1) : 'meadow', name, x: 0, z: -400 * (n + 1), size: 140, mapQ: world.q, mapR: world.r,
    ground: look.ground[n % 3], around: look.around, biome, levels: `${lo}-${hi}`, loot: lo < 20 ? ['common'] : ['common', 'rare'] };
  TILES.push(tile);

  // Monsters stand in packs of about four, with loners between them.
  // Levels rise from the south edge of a zone to the north.
  const apothem = tile.size * Math.sqrt(3) / 2;
  let seed = tile.size + Math.abs(tile.z);
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const halfWidth = dz => tile.size - Math.abs(dz) / Math.sqrt(3) - 8;
  const clear = (x, dz) => !nearLandmark(x, tile.z + dz, 3) && Math.abs(x) > 9 && Math.hypot(x - 8, dz) > 18 && !(Math.abs(x) < 26 && Math.abs(dz) > apothem - 30);
  const types = ZONE_MOBS[n].slice(0, 3);
  const mine = [];
  const grouped = [];       // the packs, each as its own list
  const add = (x, dz, depth) => {
    const t = Math.min(0.999, Math.max(0, depth));
    mine.push([types[Math.floor(t * types.length)], lo + Math.floor(t * (hi - lo + 1)), x, tile.z + dz]);
  };
  let row = 0;
  for (let dz = apothem - 18; dz > -apothem + 12; dz -= 23, row++) {
    const half = halfWidth(dz), depth = (apothem - dz) / (2 * apothem);
    for (let x = -half + 10 + (row % 2) * 14; x < half - 6; x += 28) {
      const cx = x + rand() * 8 - 4, cz = dz + rand() * 8 - 4;
      if (clear(cx, cz)) {
        // from level 25 the area spells are in, so the packs are big enough to be worth them
        const level = lo + Math.floor(Math.min(0.999, Math.max(0, depth)) * (hi - lo + 1)), big = level >= BIG_PACKS_FROM;
        // ...and in the hard country 10 to 15 strong, every one of them led by an elite
        const horde = level >= STEEP_FROM;
        const size = horde ? 10 + Math.floor(rand() * 6) : (rand() < 0.2 ? 5 : 4) + (big ? 3 : 0);
        for (let i = 0; i < size; i++) {
          const a = i / size * Math.PI * 2 + rand(), r = i ? 1.4 + rand() * (horde ? 3.8 : big ? 1.9 : 1.2) : 0;
          add(cx + Math.cos(a) * r, cz + Math.sin(a) * r, depth);
        }
        // every third pack brings two that fight from range
        if (packs++ % 3 === 1) for (const spawn of mine.slice(big ? -3 : -2)) spawn.push({ ranged: true });
        grouped.push(Object.assign(mine.slice(-size), { horde }));
      }
      const lx = cx + 14, lz = cz - 5;   // a loner between packs
      if (rand() < 0.6 && Math.abs(lx) < half && clear(lx, lz)) add(lx, lz, depth);
    }
  }
  for (const spawn of mine) {
    const def = MONSTERS[spawn[0]];
    if (def.ranged) spawn[4] = { ranged: true };
    else if (def.melee) spawn.length = 4;
  }
  // a couple of packs, spread from south to north, are led by an elite and fight as one
  const led = grouped.filter(crew => crew.horde);
  const lesser = grouped.filter(crew => !crew.horde);
  if (!led.length) for (let k = 0; k < ELITE.packs && lesser.length; k++) led.push(lesser[Math.floor(lesser.length * (k + 0.6) / (ELITE.packs + 0.2))]);
  led.forEach((crew, k) => {
    const pack = 'elite-' + tile.id + '-' + k;
    crew.forEach((s, i) => { s[4] = { ...s[4], pack, ...(i ? {} : { elite: k + 1, ranged: false }) }; });
    // the big packs keep their veterans too
    if (crew.horde && k % KEEN.every === 1) crew[1][4] = { ...crew[1][4], keen: true };
  });
  // every few of the other packs has a veteran in it (not in the very first woods)
  if (n) grouped.filter(crew => !crew[0][4]?.pack).forEach((crew, i) => { if (i % KEEN.every === 1) crew[0][4] = { ...crew[0][4], keen: true }; });
  // which of these stand together, for moving your target along a pack (not `pack`: that one fights as one)
  grouped.forEach((crew, i) => crew.forEach(s => { s[4] = { ...s[4], crew: tile.id + '-' + i }; }));
  // one of the last kind, well into the north, is the zone's champion
  const leaders = mine.filter(s => s[0] === types[2] && !s[4]?.pack && !s[4]?.keen), chosen = leaders[(leaders.length / 2) | 0];
  if (chosen) chosen[4] = { ...chosen[4], champion: ZONE_MOBS[n][3] };
  SPAWNS.push(...mine);
  const trees = [], wanted = [130, 90, 45, 40, 28, 18, 60, 22, 24, 55, 50, 20][biome];
  for (let i = 0; i < 900 && trees.length < wanted; i++) {
    const dz = (rand() * 2 - 1) * (apothem - 8), x = (rand() * 2 - 1) * halfWidth(dz);
    if (Math.abs(x) < 9 || Math.hypot(x - 8, dz) < 16 || nearLandmark(x, tile.z + dz, 2)) continue;
    if (mine.some(s => Math.hypot(s[2] - x, s[3] - tile.z - dz) < 6)) continue;
    if (trees.some(t => Math.hypot(t.x - x, t.z - tile.z - dz) < 4)) continue;
    trees.push({ x, z: tile.z + dz });
  }
  FOREST_TREES.push(...trees);
});
