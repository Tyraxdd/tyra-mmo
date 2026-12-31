// All tunable game content. Edit numbers here and refresh the page.
'use strict';

const MAX_LEVEL = 50;     // the finished game goes to 250; this is what is designed so far
const BAG_SIZE = 24;
// Item types that can drop, and the places you can wear them (some types have two).
const SLOTS = ['weapon', 'offhand', 'helmet', 'shoulders', 'chest', 'cloak', 'gloves', 'belt', 'pants', 'boots',
  'necklace', 'ring', 'earring', 'trinket'];
const DOUBLE_SLOTS = ['ring', 'earring', 'trinket'];
const EQUIP_SLOTS = SLOTS.flatMap(type => DOUBLE_SLOTS.includes(type)
  ? [{ id: type + '1', type }, { id: type + '2', type }] : [{ id: type, type }]);
const SLOT_ICONS = {
  offhand: '\u{1F6E1}\uFE0F',
  weapon: '\u{1F5E1}\uFE0F', helmet: '\u26D1\uFE0F', shoulders: '\u{1F9BA}', chest: '\u{1F455}', cloak: '\u{1F9E3}',
  gloves: '\u{1F9E4}', belt: '\u{1FAA2}', pants: '\u{1F456}', boots: '\u{1F97E}', necklace: '\u{1F4FF}',
  ring: '\u{1F48D}', earring: '\u{1F48E}', trinket: '\u{1F52E}',
};
const SKILL_MAX = 5;
const SUB_RANK = 3;   // skill rank needed to pick a sub-talent
const SUB_LEVEL = 5;  // character level needed to pick a sub-talent
// Levels 1 to 5 are meant to take a new player about 6 minutes.
const xpToNext = level => 150 + (level - 1) * 135;

// kind: damage | aoe | heal | groupheal | taunt | shield
// Area attacks unlock at levels 24-30: the early game is about killing one monster at a time.
function skill(id, name, kind, level, cd, range, base, perRank, desc, subs, extra = {}) {
  return { id, name, kind, level, cd, range, base, perRank, desc, subs, radius: 0, ...extra };
}
const sub = (id, name, desc, mods) => ({ id, name, desc, mods });

const CLASSES = {
  paladin: {
    name: 'Paladin', about: "A holy defender in heavy plate who keeps enemies on themselves and off their friends.", gear: 'plate', weapon: 'Sword', role: 'Tank', color: 0x4a7bd0, hp: 170, hpPerLevel: 22, power: 10, armor: 8,
    threat: 3,
    skills: [
      skill('strike', 'Shield Strike', 'damage', 1, 0,2.8, 1.6, 0.3, 'A heavy blow.', [
        sub('leech', 'Vigor', 'Heals you for 40% of the damage.', { leech: 0.4 }),
        sub('crush', 'Crush', '+50% damage.', { mult: 1.5 })]),
      skill('taunt', 'Taunt', 'taunt', 2, 8, 0, 0, 0, 'Pulls nearby monsters to you. Higher rank, bigger radius.', [
        sub('wide', 'Battle Roar', 'Much larger radius.', { radiusAdd: 4 }),
        sub('guard', 'Braced', 'Also gives you a shield.', { selfShield: 30 })], { radius: 6 }),
      skill('whirl', 'Whirlwind', 'aoe', 24, 7, 0, 0.9, 0.2, 'Hits everything around you.', [
        sub('wide', 'Long Reach', 'Larger radius.', { radiusAdd: 2 }),
        sub('leech', 'Bloodspin', 'Heals you for 25% of the damage.', { leech: 0.25 })], { radius: 4 }),
      skill('wall', 'Stone Wall', 'shield', 5, 18, 0, 40, 18, 'Absorbs damage for 8s.', [
        sub('quick', 'Ready Guard', 'Cooldown 30% shorter.', { cdMult: 0.7 }),
        sub('thorns', 'Spiked Stone', 'Attackers take damage while the wall holds.', { thorns: 0.8 })]),
    ],
  },
  wizard: {
    name: 'Wizard', about: "A scholar of fire, frost and raw magic who deals heavy damage from range.", gear: 'cloth', weapon: 'Staff', role: 'DPS', color: 0xd8552f, hp: 110, hpPerLevel: 16, power: 15, armor: 1,
    threat: 1,
    skills: [
      // Something new from the trainer every five levels. The order here is the order they are listed.
      skill('frostbolt', 'Frostbolt', 'damage', 1, 0, 11, 1.35, 0.27, 'A shard of ice that slows the target.', [
        sub('swift', 'Quick Ice', 'Cast time 25% shorter.', { castMult: 0.75 }),
        sub('hot', 'Deep Chill', '+40% damage.', { mult: 1.4 })], { slow: 3 }),
      skill('blast', 'Arcane Blast', 'damage', 1, 0, 11, 2.1, 0.4, 'A heavy, costly burst of raw magic.', [
        sub('swift', 'Swift Cast', 'Cast time 25% shorter.', { castMult: 0.75 }),
        sub('hot', 'Overcharge', '+40% damage.', { mult: 1.4 })]),
      skill('bolt', 'Fireball', 'damage', 1, 0, 11, 1.5, 0.3, 'Throws a ball of fire.', [
        sub('swift', 'Quick Flame', 'Cast time 25% shorter.', { castMult: 0.75 }),
        sub('hot', 'White Heat', '+40% damage.', { mult: 1.4 })]),
      skill('fireblast', 'Fire Blast', 'damage', 5, 8, 11, 1.8, 0.35, 'An instant burst of flame. Usable on the move.', [
        sub('quick', 'Flashpoint', 'Cooldown 35% shorter.', { cdMult: 0.65 }),
        sub('exec', 'Cinder', 'Double damage below 35% health.', { execute: 2 })]),
      skill('barrier', 'Ice Barrier', 'shield', 10, 20, 0, 45, 22, 'A shell of ice that absorbs damage for 8s.', [
        sub('quick', 'Cold Focus', 'Cooldown 30% shorter.', { cdMult: 0.7 }),
        sub('bulk', 'Thick Ice', '+50% shield strength.', { mult: 1.5 })]),
      skill('missiles', 'Arcane Missiles', 'damage', 10, 6, 11, 3, 0.55, 'A long channel of arcane bolts.', [
        sub('swift', 'Rapid Fire', 'Cast time 25% shorter.', { castMult: 0.75 }),
        sub('hot', 'Empowered', '+35% damage.', { mult: 1.35 })]),
      skill('pyro', 'Pyroblast', 'damage', 15, 12, 12, 5.5, 1, 'A slow, enormous fireball.', [
        sub('swift', 'Kindled', 'Cast time 25% shorter.', { castMult: 0.75 }),
        sub('hot', 'Inferno', '+30% damage.', { mult: 1.3 })]),
      skill('frostwave', 'Frost Wave', 'aoe', 20, 8, 0, 1.5, 0.3, 'A burst of cold around you that slows.', [
        sub('wide', 'Wide Wave', 'Larger radius.', { radiusAdd: 2 }),
        sub('quick', 'Quick Chill', 'Cooldown 30% shorter.', { cdMult: 0.7 })], { radius: 4.5, slow: 4 }),
      skill('icelance', 'Ice Lance', 'damage', 20, 5, 11, 1.2, 0.24, 'Instant. Triple damage to slowed or frozen targets.', [
        sub('quick', 'Volley', 'Cooldown 40% shorter.', { cdMult: 0.6 }),
        sub('hot', 'Sharp Point', '+40% damage.', { mult: 1.4 })], { shatter: 3 }),
      skill('blink', 'Blink', 'blink', 20, 15, 0, 9, 0, 'Jump forward, past monsters.', [
        sub('quick', 'Flicker', 'Cooldown 40% shorter.', { cdMult: 0.6 }),
        sub('guard', 'Phase Shield', 'Also gives a shield.', { selfShield: 60 })]),
      skill('blizzard', 'Blizzard', 'aoe', 25, 8, 12, 1.6, 0.3, 'Ice storm on your target that slows everything in it.', [
        sub('wide', 'Wide Storm', 'Larger radius.', { radiusAdd: 2 }),
        sub('hot', 'Bitter Cold', '+35% damage.', { mult: 1.35 })], { radius: 5, atTarget: true, slow: 4 }),
      skill('nova', 'Flame Nova', 'aoe', 30, 8, 0, 1.1, 0.22, 'A ring of fire around you.', [
        sub('wide', 'Wildfire', 'Larger radius.', { radiusAdd: 2.5 }),
        sub('quick', 'Kindling', 'Cooldown 35% shorter.', { cdMult: 0.65 })], { radius: 4.5 }),
      skill('explosion', 'Arcane Explosion', 'aoe', 35, 4, 0, 1, 0.2, 'An instant blast all around you.', [
        sub('wide', 'Shockwave', 'Larger radius.', { radiusAdd: 2 }),
        sub('quick', 'Pulse', 'Cooldown 40% shorter.', { cdMult: 0.6 })], { radius: 5 }),
      skill('frostnova', 'Frost Nova', 'aoe', 40, 20, 0, 0.5, 0.1, 'Freezes monsters around you in place for 4s.', [
        sub('wide', 'Permafrost', 'Larger radius.', { radiusAdd: 2.5 }),
        sub('quick', 'Cold Snap', 'Cooldown 35% shorter.', { cdMult: 0.65 })], { radius: 5.5, freeze: 4 }),
      skill('firestorm', 'Firestorm', 'aoe', 45, 14, 12, 2.6, 0.45, 'Fire rains on your target and all around it.', [
        sub('wide', 'Conflagration', 'Larger radius.', { radiusAdd: 2 }),
        sub('hot', 'Searing', '+35% damage.', { mult: 1.35 })], { radius: 5.5, atTarget: true }),
      skill('surge', 'Arcane Surge', 'damage', 50, 45, 12, 10, 1.8, 'Your strongest single blow.', [
        sub('quick', 'Recharge', 'Cooldown 30% shorter.', { cdMult: 0.7 }),
        sub('exec', 'Annihilate', 'Double damage below 35% health.', { execute: 2 })]),
      // unlocked by talents
      skill('orb', 'Frozen Orb', 'aoe', 25, 18, 12, 2, 0.35, 'A whirling orb of ice bursts over your target and slows.', [
        sub('wide', 'Great Orb', 'Larger radius.', { radiusAdd: 2 }),
        sub('quick', 'Spinning', 'Cooldown 30% shorter.', { cdMult: 0.7 })], { radius: 5, atTarget: true, slow: 4 }),
      skill('barrage', 'Arcane Barrage', 'damage', 10, 6, 12, 1.6, 0.3, 'An instant volley of arcane force.', [
        sub('quick', 'Rapid', 'Cooldown 35% shorter.', { cdMult: 0.65 }),
        sub('hot', 'Dense', '+40% damage.', { mult: 1.4 })]),
      skill('lance', 'Sun Lance', 'damage', 3, 9, 13, 2.8, 0.55, 'A very hard hit.', [
        sub('exec', 'Finisher', 'Double damage below 35% health.', { execute: 2 }),
        sub('quick', 'Swift Lance', 'Cooldown 30% shorter.', { cdMult: 0.7 })]),
      skill('meteor', 'Meteor', 'aoe', 30, 20, 12, 2.4, 0.45, 'Drops a meteor on your target.', [
        sub('wide', 'Big Rock', 'Larger radius.', { radiusAdd: 2 }),
        sub('hot', 'Molten Core', '+35% damage.', { mult: 1.35 })], { radius: 4, atTarget: true }),
    ],
  },
  priest: {
    name: 'Priest', about: "A servant of the light who keeps companions standing and smites from a distance.", gear: 'cloth', weapon: 'Staff', role: 'Support', color: 0xe8c14a, hp: 115, hpPerLevel: 15, power: 13, armor: 3,
    threat: 1,
    skills: [
      skill('smite', 'Smite', 'damage', 1, 0,10, 1.4, 0.28, 'Strikes a monster with light.', [
        sub('leech', 'Atonement', 'Heals you for 60% of the damage.', { leech: 0.6 }),
        sub('hot', 'Judgement', '+45% damage.', { mult: 1.45 })]),
      skill('mend', 'Mend', 'heal', 2, 0, 0, 1.8, 0.4, 'Heals you (allies once multiplayer arrives).', [
        sub('ward', 'Warding', 'Also gives a shield.', { selfShield: 20 }),
        sub('big', 'Deep Mend', '+40% healing.', { mult: 1.4 })]),
      skill('bloom', 'Bloom', 'aoe', 26, 10, 0, 0.8, 0.18, 'A burst that hurts monsters and heals you.', [
        sub('wide', 'Wide Bloom', 'Larger radius.', { radiusAdd: 3 }),
        sub('quick', 'Spring', 'Cooldown 35% shorter.', { cdMult: 0.65 })], { radius: 5, selfHeal: 1.2 }),
      skill('aegis', 'Aegis', 'shield', 5, 14, 0, 35, 16, 'Absorbs damage for 8s.', [
        sub('quick', 'Vigil', 'Cooldown 30% shorter.', { cdMult: 0.7 }),
        sub('bulk', 'Bulwark', '+50% shield strength.', { mult: 1.5 })]),
    ],
  },
  // Their other spells are in spells.js; talent trees come later.
  warrior: {
    name: 'Warrior', about: "A fearless fighter who wades into melee with a great axe.", gear: 'plate', weapon: 'Greatsword', role: 'Off-tank DPS', color: 0xa84a3c, hp: 140, hpPerLevel: 18, power: 14, armor: 5,
    threat: 1,
    skills: [
      skill('cleave', 'Cleave', 'damage', 1, 0, 2.8, 1.6, 0.3, 'A swing of the axe.', [
        sub('leech', 'Second Wind', 'Heals you for 30% of the damage.', { leech: 0.3 }),
        sub('hot', 'Heavy Swing', '+45% damage.', { mult: 1.45 })]),
    ],
  },
  rogue: {
    name: 'Rogue', about: "A quick blade who strikes fast and close with a dagger in each hand.", gear: 'leather', weapon: 'Daggers', role: 'DPS', color: 0x3f4a52, hp: 110, hpPerLevel: 14, power: 15, armor: 3,
    threat: 1,
    skills: [
      skill('stab', 'Quick Stab', 'damage', 1, 0, 2.8, 1.5, 0.3, 'A fast strike with both daggers.', [
        sub('exec', 'Finisher', 'Double damage below 35% health.', { execute: 2 }),
        sub('hot', 'Sharpened', '+40% damage.', { mult: 1.4 })]),
    ],
  },
  warlock: {
    name: 'Warlock', about: "A dealer in shadows who turns dark magic against enemies from afar.", gear: 'cloth', weapon: 'Orb', role: 'DPS', color: 0x5a3a82, hp: 105, hpPerLevel: 14, power: 15, armor: 2,
    threat: 1,
    skills: [
      skill('shadow', 'Shadow Bolt', 'damage', 1, 0, 11, 1.55, 0.3, 'Hurls a bolt of shadow.', [
        sub('leech', 'Siphon', 'Heals you for 40% of the damage.', { leech: 0.4 }),
        sub('hot', 'Dark Power', '+40% damage.', { mult: 1.4 })]),
    ],
  },
  enchanter: {
    name: 'Enchanter', about: "A staff fighter who supports allies from the thick of the fight.", gear: 'mail', weapon: 'Staff', role: 'Melee Support', color: 0x3fa89a, hp: 135, hpPerLevel: 17, power: 13, armor: 4,
    threat: 1,
    skills: [
      skill('staff', 'Staff Strike', 'damage', 1, 0, 2.8, 1.4, 0.28, 'A sweep of the staff that mends you a little.', [
        sub('leech', 'Flowing Chi', 'Heals you for more of the damage.', { leech: 0.6 }),
        sub('hot', 'Iron Staff', '+45% damage.', { mult: 1.45 })], { leech: 0.25 }),
    ],
  },
};
// All monsters are jellies for now; they differ in toughness, level, colour and size.
// speed: walking home. chase: running after you (they speed up further if you get far ahead).
const MONSTERS = {
  jelly: { name: 'Dew Jelly',   hp: 45, dmg: 6,  xp: 14, speed: 2.4, chase: 5.2, aggro: 0, color: 0x6fd07a, size: 0.8 },
  tide:  { name: 'Tide Jelly',  hp: 55, dmg: 8,  xp: 18, speed: 3.4, chase: 5.8, aggro: 6, color: 0x5fb4e8, size: 1.0 },
  ember: { name: 'Ember Jelly', hp: 75, dmg: 10, xp: 22, speed: 3.8, chase: 6.0, aggro: 7, color: 0xf0785a, size: 1.3 },
  moss:  { name: 'Moss Jelly',  hp: 65, dmg: 9,  xp: 21, speed: 3.2, chase: 5.6, aggro: 6, color: 0x3f9e5a, size: 1.1 },
  bloom: { name: 'Bloom Jelly', hp: 60, dmg: 11, xp: 23, speed: 3.8, chase: 6.0, aggro: 7, color: 0xf59ac0, size: 0.9 },
  bark:  { name: 'Bark Jelly',  hp: 95, dmg: 12, xp: 28, speed: 3.0, chase: 5.6, aggro: 7, color: 0xb08a5a, size: 1.4 },
  snow:  { name: 'Snow Jelly',  hp: 65, dmg: 9,  xp: 21, speed: 3.2, chase: 5.6, aggro: 6, color: 0xbfd8f0, size: 1.0 },
  frost: { name: 'Frost Jelly', hp: 70, dmg: 11, xp: 24, speed: 3.6, chase: 6.0, aggro: 7, color: 0x6fc8ff, size: 1.1 },
  rime:  { name: 'Rime Jelly',  hp: 95, dmg: 12, xp: 28, speed: 3.0, chase: 5.6, aggro: 7, color: 0x6a7ad0, size: 1.4 },
  clay:  { name: 'Clay Jelly',  hp: 75, dmg: 10, xp: 23, speed: 3.4, chase: 5.8, aggro: 7, color: 0xc08a50, size: 1.1 },
  copper:{ name: 'Copper Jelly', hp: 70, dmg: 12, xp: 25, speed: 3.8, chase: 6.0, aggro: 7, color: 0xe07a3a, size: 1.0 },
  brute: { name: 'Brute Jelly', hp: 105, dmg: 13, xp: 30, speed: 3.0, chase: 5.6, aggro: 8, color: 0x8a9a40, size: 1.5 },
};

// Each area is its own hex-shaped map, loaded separately. x/z is where it sits internally
// (far apart, so they never touch); mapQ/mapR is its place on the travel map.
const TILES = [
  { id: 'town', name: 'Tyra Town', x: 0, z: 0, size: 85, mapQ: 0, mapR: 0, ground: 0xc2ac90, levels: null },
];
const SPAWN_POINT = { x: 0, z: 11 };

// The whole world up to level 250, in zones of three levels. Each column of the travel map is
// one region, and the path snakes up one column and down the next. Only zones in TILES exist yet.
const WORLD_COLUMN = 7;
const BIOMES = [
  ['Forest', '#5f9a44'], ['Snowfields', '#cfe4f2'], ['Goblin Plains', '#c2a84e'], ['The Castle', '#8a8794'],
  ['Castle Depths', '#5c5468'], ['Desert', '#e0b66a'], ['Swamp', '#6a7a4a'], ['Crystal Caves', '#7fb8d0'],
  ['Volcanic Waste', '#b8503a'], ['Sky Isles', '#a8c8f0'], ['Shadowlands', '#4a3868'], ['The Abyss', '#2a1c38'],
];
const WORLD = Array.from({ length: 84 }, (_, n) => {
  const q = Math.floor(n / WORLD_COLUMN);
  const up = q % 2 ? WORLD_COLUMN - n % WORLD_COLUMN : n % WORLD_COLUMN + 1;
  return { q, r: -up - Math.floor(q / 2), lo: n ? 3 * n : 1, hi: n === 83 ? 250 : 3 * n + 3 };
});

// The playable zones, to level 50. The first keeps the id 'meadow'.
const ZONE_NAMES = ['Dewdrop Woods', 'Whisperleaf Forest', 'Mossheart Grove', 'Elderbough Trail', 'Fernfall Hollow', 'Silverroot Glade', 'Thornwild Edge',
  'Frostgate Pass', 'Snowdrift Vale', 'Rimewood', 'Icebell Lake', 'Howling Shelf', 'Whiteout Barrens', 'Glacier Foot',
  'Goblin Meadows', 'Tinderfield Steppe', 'Warcamp Rise'];
const BIOME_LOOK = [
  { ground: [0x86b552, 0x6ea248, 0x568c48], around: 0x5f9a44, types: ['jelly', 'jelly', 'tide', 'moss', 'bloom', 'ember', 'bark'] },
  { ground: [0xdcebf5, 0xcadff0, 0xb8d0e8], around: 0xc4d8ea, types: ['snow', 'snow', 'frost', 'frost', 'rime'] },
  { ground: [0xc9b45e, 0xbca452, 0xae9446], around: 0xa89244, types: ['clay', 'copper', 'brute'] },
];
const SPAWNS = [];        // [type, level, x, z]
const FOREST_TREES = [];  // { x, z }: solid for players

ZONE_NAMES.forEach((name, n) => {
  const world = WORLD[n], biome = world.q, look = BIOME_LOOK[biome];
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
  const clear = (x, dz) => Math.abs(x) > 9 && Math.hypot(x - 8, dz) > 18 && !(Math.abs(x) < 26 && Math.abs(dz) > apothem - 30);
  const first = Math.min(look.types.length - 3, (n % WORLD_COLUMN) / 2 | 0), types = look.types.slice(first, first + 3);
  const mine = [];
  const add = (x, dz, depth) => {
    const t = Math.min(0.999, Math.max(0, depth));
    mine.push([types[Math.floor(t * types.length)], lo + Math.floor(t * (hi - lo + 1)), x, tile.z + dz]);
  };
  let row = 0;
  for (let dz = apothem - 18; dz > -apothem + 12; dz -= 30, row++) {
    const half = halfWidth(dz), depth = (apothem - dz) / (2 * apothem);
    for (let x = -half + 10 + (row % 2) * 18; x < half - 6; x += 36) {
      const cx = x + rand() * 8 - 4, cz = dz + rand() * 8 - 4;
      if (clear(cx, cz)) {
        const size = rand() < 0.2 ? 5 : 4;
        for (let i = 0; i < size; i++) {
          const a = i / size * Math.PI * 2 + rand(), r = i ? 1.8 + rand() * 1.8 : 0;
          add(cx + Math.cos(a) * r, cz + Math.sin(a) * r, depth);
        }
      }
      const lx = cx + 18, lz = cz - 6;   // a loner between packs
      if (rand() < 0.6 && Math.abs(lx) < half && clear(lx, lz)) add(lx, lz, depth);
    }
  }
  SPAWNS.push(...mine);
  const trees = [], wanted = [130, 90, 45][biome];
  for (let i = 0; i < 900 && trees.length < wanted; i++) {
    const dz = (rand() * 2 - 1) * (apothem - 8), x = (rand() * 2 - 1) * halfWidth(dz);
    if (Math.abs(x) < 9 || Math.hypot(x - 8, dz) < 16) continue;
    if (mine.some(s => Math.hypot(s[2] - x, s[3] - tile.z - dz) < 6)) continue;
    if (trees.some(t => Math.hypot(t.x - x, t.z - tile.z - dz) < 4)) continue;
    trees.push({ x, z: tile.z + dz });
  }
  FOREST_TREES.push(...trees);
});
// A spell's higher ranks are sold by the trainer every this many levels.
const RANK_GAP = 5;
const ICONS = {
  strike: '🛡️', taunt: '📢', whirl: '🌀', wall: '🧱',
  bolt: '🔥', nova: '💥', lance: '☀️', meteor: '☄️',
  frostbolt: '❄️', blast: '🌌', fireblast: '🎇', barrier: '🧊', missiles: '🎆', pyro: '🌋', icelance: '🔱',
  frostwave: '🌊', orb: '🔵', barrage: '☄️', blink: '💨', blizzard: '🌨️', explosion: '💠', frostnova: '🥶', firestorm: '🌪️', surge: '🌠',
  cleave: '🪓', stab: '🗡️', shadow: '🟣', staff: '🥢',
  smite: '⚡', mend: '💚', bloom: '🌸', aegis: '✨',
};
const BAR_SLOTS = 8;
const PICKUP_RANGE = 2.8;

// Grouped players split a kill's XP, with a bonus so grouping stays worthwhile.
// Each member's share: alone 100%, two 60%, three 47%, four 40%, five 36%.
const GROUP_BONUS = 0.2;
const xpShare = members => (1 + GROUP_BONUS * (members - 1)) / members;

// Potions restore a share of maximum health or mana. Weak at first; the healer sells stronger ones.
// They have their own keys and cooldown, and do not use the global cooldown.
const POTIONS = {
  health: { name: 'Health Potion', key: 'q', icon: '❤️', restores: 'health' },
  mana: { name: 'Mana Potion', key: 'e', icon: '💧', restores: 'mana' },
};
const POTION_RANKS = [{ level: 1, pct: 0.15 }, { level: 20, pct: 0.2 }, { level: 35, pct: 0.25 }, { level: 50, pct: 0.3 }];
const POTION_CD = 30;

const GCD = 1;   // global cooldown in seconds, started by every spell press
// Seconds to cast. Spells not listed are instant. Lowered by cast speed.
const CAST_TIME = { bolt: 1, frostbolt: 1.2, blast: 1.8, smite: 1, mend: 1.5, shadow: 1.2, missiles: 2, pyro: 3.5, blizzard: 2, firestorm: 2.5, surge: 3 };

// Mana: every spell costs some, and it only comes back through regeneration.
const manaMax = level => 100 + (level - 1) * 6;
const manaRegen = level => 5 + (level - 1) * 0.3;   // per second
const MANA_COST = {
  strike: 9, taunt: 10, whirl: 30, wall: 25,
  bolt: 12, frostbolt: 14, blast: 24, lance: 30, nova: 35, meteor: 45,
  cleave: 9, stab: 9, shadow: 13, staff: 10,
  frostwave: 24, orb: 45, barrage: 18, fireblast: 20, barrier: 30, missiles: 30, pyro: 45, icelance: 14, blink: 15, blizzard: 50, explosion: 30,
  frostnova: 30, firestorm: 55, surge: 70,
  smite: 11, mend: 22, bloom: 35, aegis: 25,
};

const RARITIES = [
  { id: 'common', chance: 0.72, mult: 1 },
  { id: 'rare', chance: 0.23, mult: 1.6 },
  { id: 'epic', chance: 0.05, mult: 2.4 },
];
// Stats are small per piece because there are 16 places to wear gear.
// `main` becomes strength, agility or intellect, whichever the item is made for.
const ITEM_BASES = {
  weapon:    { names: ['Blade', 'Staff', 'Mace'], stats: { damage: 4, main: 1 } },
  offhand:   { names: ['Guard'], stats: { armor: 2, stamina: 1, main: 0.6 } },
  helmet:    { names: ['Cap', 'Hood', 'Helm'], stats: { stamina: 1, main: 0.6, armor: 1 } },
  shoulders: { names: ['Pauldrons', 'Mantle', 'Spaulders'], stats: { stamina: 0.8, main: 0.6, armor: 1 } },
  chest:     { names: ['Tunic', 'Robe', 'Mail'], stats: { stamina: 1.4, main: 0.8, armor: 2 } },
  cloak:     { names: ['Cloak', 'Cape', 'Shawl'], stats: { stamina: 0.6, haste: 1 } },
  gloves:    { names: ['Gloves', 'Mitts', 'Gauntlets'], stats: { main: 0.7, armor: 1 } },
  belt:      { names: ['Belt', 'Sash', 'Girdle'], stats: { stamina: 0.8, main: 0.4, armor: 1 } },
  pants:     { names: ['Pants', 'Leggings', 'Greaves'], stats: { stamina: 1.2, main: 0.7, armor: 1 } },
  boots:     { names: ['Boots', 'Sandals', 'Treads'], stats: { stamina: 0.6, armor: 1, speed: 2 } },
  necklace:  { names: ['Necklace', 'Pendant', 'Amulet'], stats: { main: 0.6, luck: 1 } },
  ring:      { names: ['Ring', 'Band', 'Loop'], stats: { luck: 1, haste: 1 } },
  earring:   { names: ['Earring', 'Stud', 'Hoop'], stats: { main: 0.6 } },
  trinket:   { names: ['Charm', 'Idol', 'Totem'], stats: { luck: 1, stamina: 0.6 } },
};// Armor comes in four weights. A class can wear its own weight and anything lighter.
// armor = how much of the slot's base armor this weight gives.
const ARMOR_TYPES = {
  cloth: { weight: 0, armor: 0.6, names: { helmet: 'Hood', shoulders: 'Mantle', chest: 'Robe', gloves: 'Mitts', belt: 'Sash', pants: 'Leggings', boots: 'Slippers' } },
  leather: { weight: 1, armor: 1, names: { helmet: 'Cap', shoulders: 'Shoulderpads', chest: 'Tunic', gloves: 'Gloves', belt: 'Belt', pants: 'Pants', boots: 'Boots' } },
  mail: { weight: 2, armor: 1.4, names: { helmet: 'Coif', shoulders: 'Spaulders', chest: 'Hauberk', gloves: 'Gauntlets', belt: 'Girdle', pants: 'Legguards', boots: 'Treads' } },
  plate: { weight: 3, armor: 1.8, names: { helmet: 'Helm', shoulders: 'Pauldrons', chest: 'Breastplate', gloves: 'Gauntlets', belt: 'Waistguard', pants: 'Greaves', boots: 'Sabatons' } },
};
const OWN_TYPE_CHANCE = 0.7;   // how often a drop is made for your own class
const DROP_CHANCE = 0.18;      // per kill; kept low so good gear is worth trading
const ARMOR_SLOTS = Object.keys(ARMOR_TYPES.cloth.names);

const PREFIXES = {
  common: ['Worn', 'Plain', 'Sturdy'], rare: ['Gleaming', 'Runed', 'Keen'], epic: ['Starfall', 'Elder', 'Sunforged'],
};
const BONUS_STATS = { main: 1, stamina: 1, luck: 1, armor: 1, haste: 1, speed: 1 };
