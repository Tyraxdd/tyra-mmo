// All tunable game content. Edit numbers here and refresh the page.
'use strict';

const MAX_LEVEL = 10;
const BAG_SIZE = 24;
// Item types that can drop, and the places you can wear them (some types have two).
const SLOTS = ['weapon', 'helmet', 'shoulders', 'chest', 'cloak', 'gloves', 'belt', 'pants', 'boots',
  'necklace', 'ring', 'earring', 'trinket'];
const DOUBLE_SLOTS = ['ring', 'earring', 'trinket'];
const EQUIP_SLOTS = SLOTS.flatMap(type => DOUBLE_SLOTS.includes(type)
  ? [{ id: type + '1', type }, { id: type + '2', type }] : [{ id: type, type }]);
const SLOT_ICONS = {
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
    name: 'Wizard', about: "A scholar of fire, frost and raw magic who deals heavy damage from range.", gear: 'cloth', weapon: 'Staff', role: 'DPS', color: 0xd8552f, hp: 100, hpPerLevel: 13, power: 15, armor: 1,
    threat: 1,
    skills: [
      skill('bolt', 'Fire Bolt', 'damage', 1, 0,11, 1.5, 0.3, 'Throws a bolt of fire.', [
        sub('swift', 'Quick Flame', 'Cast time 25% shorter.', { castMult: 0.75 }),
        sub('hot', 'White Heat', '+40% damage.', { mult: 1.4 })]),
      skill('frostbolt', 'Frost Bolt', 'damage', 1, 0, 11, 1.35, 0.27, 'A shard of ice that slows the target. (Placeholder)', [
        sub('swift', 'Quick Ice', 'Cast time 25% shorter.', { castMult: 0.75 }),
        sub('hot', 'Deep Chill', '+40% damage.', { mult: 1.4 })], { slow: 3 }),
      skill('blast', 'Arcane Blast', 'damage', 1, 0, 11, 2.1, 0.4, 'A heavy burst of raw magic. (Placeholder)', [
        sub('swift', 'Swift Cast', 'Cast time 25% shorter.', { castMult: 0.75 }),
        sub('hot', 'Overcharge', '+40% damage.', { mult: 1.4 })]),
      skill('lance', 'Sun Lance', 'damage', 3, 9, 13, 2.8, 0.55, 'A very hard hit.', [
        sub('exec', 'Finisher', 'Double damage below 35% health.', { execute: 2 }),
        sub('quick', 'Swift Lance', 'Cooldown 30% shorter.', { cdMult: 0.7 })]),
      skill('nova', 'Flame Nova', 'aoe', 24, 8, 0, 1.1, 0.22, 'A ring of fire around you.', [
        sub('wide', 'Wildfire', 'Larger radius.', { radiusAdd: 2.5 }),
        sub('quick', 'Kindling', 'Cooldown 35% shorter.', { cdMult: 0.65 })], { radius: 4.5 }),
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
  // Placeholder classes: one spell each, talents and the rest of their spells come later.
  warrior: {
    name: 'Warrior', about: "A fearless fighter who wades into melee with a great axe.", gear: 'plate', weapon: 'Axe', role: 'DPS', color: 0xa84a3c, hp: 140, hpPerLevel: 18, power: 14, armor: 5,
    threat: 1,
    skills: [
      skill('cleave', 'Cleave', 'damage', 1, 0, 2.8, 1.6, 0.3, 'A swing of the axe. (Placeholder)', [
        sub('leech', 'Second Wind', 'Heals you for 30% of the damage.', { leech: 0.3 }),
        sub('hot', 'Heavy Swing', '+45% damage.', { mult: 1.45 })]),
    ],
  },
  rogue: {
    name: 'Rogue', about: "A quick blade who strikes fast and close with a dagger in each hand.", gear: 'leather', weapon: 'Daggers', role: 'DPS', color: 0x3f4a52, hp: 110, hpPerLevel: 14, power: 15, armor: 3,
    threat: 1,
    skills: [
      skill('stab', 'Quick Stab', 'damage', 1, 0, 2.8, 1.5, 0.3, 'A fast strike with both daggers. (Placeholder)', [
        sub('exec', 'Finisher', 'Double damage below 35% health.', { execute: 2 }),
        sub('hot', 'Sharpened', '+40% damage.', { mult: 1.4 })]),
    ],
  },
  warlock: {
    name: 'Warlock', about: "A dealer in shadows who turns dark magic against enemies from afar.", gear: 'cloth', weapon: 'Orb', role: 'DPS', color: 0x5a3a82, hp: 105, hpPerLevel: 14, power: 15, armor: 2,
    threat: 1,
    skills: [
      skill('shadow', 'Shadow Bolt', 'damage', 1, 0, 11, 1.55, 0.3, 'Hurls a bolt of shadow. (Placeholder)', [
        sub('leech', 'Siphon', 'Heals you for 40% of the damage.', { leech: 0.4 }),
        sub('hot', 'Dark Power', '+40% damage.', { mult: 1.4 })]),
    ],
  },
  enchanter: {
    name: 'Enchanter', about: "A staff fighter who supports allies from the thick of the fight.", gear: 'mail', weapon: 'Staff', role: 'Melee Support', color: 0x3fa89a, hp: 135, hpPerLevel: 17, power: 13, armor: 4,
    threat: 1,
    skills: [
      skill('staff', 'Staff Strike', 'damage', 1, 0, 2.8, 1.4, 0.28, 'A sweep of the staff that mends you a little. (Placeholder)', [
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
};

// Each area is its own hex-shaped map, loaded separately. x/z is where it sits internally
// (far apart, so they never touch); mapQ/mapR is its place on the travel map.
const TILES = [
  { id: 'town', name: 'Tyra Town', x: 0, z: 0, size: 55, mapQ: 0, mapR: 0, ground: 0xc2ac90, levels: null },
  { id: 'meadow', name: 'Dewdrop Meadow', x: 0, z: -400, size: 80, mapQ: 0, mapR: -1, ground: 0x86b552, levels: '1-5', loot: ['common'] },
];
const SPAWN_POINT = { x: 0, z: 11 };

// [type, level, x, z]. The meadow gets harder the farther north you go.
const SPAWNS = [];
for (const [type, level, count, z] of [
  ['jelly', 1, 9, -354], ['jelly', 1, 10, -364], ['jelly', 1, 10, -374], ['jelly', 2, 11, -384],
  ['tide', 2, 11, -395], ['tide', 3, 12, -406], ['tide', 3, 11, -417], ['ember', 4, 10, -428],
  ['ember', 4, 9, -439], ['ember', 5, 8, -450],
]) {
  const meadow = TILES[1];
  const half = meadow.size - Math.abs(z - meadow.z) / Math.sqrt(3) - 6;
  for (let i = 0; i < count; i++) {
    const x = -half + 2 * half * (i + 0.5) / count;
    SPAWNS.push([type, level, x + ((i * 37) % 7 - 3), z + ((i * 53) % 7 - 3)]);
  }
}

// A spell's higher ranks are sold by the trainer every this many levels.
const RANK_GAP = 2;
const ICONS = {
  strike: '🛡️', taunt: '📢', whirl: '🌀', wall: '🧱',
  bolt: '🔥', nova: '💥', lance: '☀️', meteor: '☄️',
  frostbolt: '❄️', blast: '🌌',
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
const POTION_RANKS = [{ level: 1, pct: 0.15 }, { level: 4, pct: 0.2 }, { level: 7, pct: 0.25 }, { level: 10, pct: 0.3 }];
const POTION_CD = 30;

const GCD = 1;   // global cooldown in seconds, started by every spell press
// Seconds to cast. Spells not listed are instant. Lowered by cast speed.
const CAST_TIME = { bolt: 1, frostbolt: 1.2, blast: 1.8, smite: 1, mend: 1.5, shadow: 1.2 };

// Mana: every spell costs some, and it only comes back through regeneration.
const manaMax = level => 100 + (level - 1) * 6;
const manaRegen = level => 5 + (level - 1) * 0.3;   // per second
const MANA_COST = {
  strike: 9, taunt: 10, whirl: 30, wall: 25,
  bolt: 12, frostbolt: 14, blast: 24, lance: 30, nova: 35, meteor: 45,
  cleave: 9, stab: 9, shadow: 13, staff: 10,
  smite: 11, mend: 22, bloom: 35, aegis: 25,
};

const RARITIES = [
  { id: 'common', chance: 0.72, mult: 1 },
  { id: 'rare', chance: 0.23, mult: 1.6 },
  { id: 'epic', chance: 0.05, mult: 2.4 },
];
// Stats are small per piece because there are 16 places to wear gear.
const ITEM_BASES = {
  weapon:    { names: ['Blade', 'Staff', 'Mace'], stats: { power: 4 } },
  helmet:    { names: ['Cap', 'Hood', 'Helm'], stats: { hp: 5, armor: 1 } },
  shoulders: { names: ['Pauldrons', 'Mantle', 'Spaulders'], stats: { hp: 4, armor: 1 } },
  chest:     { names: ['Tunic', 'Robe', 'Mail'], stats: { hp: 7, armor: 2 } },
  cloak:     { names: ['Cloak', 'Cape', 'Shawl'], stats: { hp: 3, haste: 1 } },
  gloves:    { names: ['Gloves', 'Mitts', 'Gauntlets'], stats: { power: 1, armor: 1 } },
  belt:      { names: ['Belt', 'Sash', 'Girdle'], stats: { hp: 4, armor: 1 } },
  pants:     { names: ['Pants', 'Leggings', 'Greaves'], stats: { hp: 6, armor: 1 } },
  boots:     { names: ['Boots', 'Sandals', 'Treads'], stats: { armor: 1, speed: 2 } },
  necklace:  { names: ['Necklace', 'Pendant', 'Amulet'], stats: { power: 1, hp: 3 } },
  ring:      { names: ['Ring', 'Band', 'Loop'], stats: { power: 1, haste: 1 } },
  earring:   { names: ['Earring', 'Stud', 'Hoop'], stats: { power: 1 } },
  trinket:   { names: ['Charm', 'Idol', 'Totem'], stats: { haste: 2 } },
};
// Armor comes in four weights. A class can wear its own weight and anything lighter.
// armor = how much of the slot's base armor this weight gives.
const ARMOR_TYPES = {
  cloth: { weight: 0, armor: 0.6, names: { helmet: 'Hood', shoulders: 'Mantle', chest: 'Robe', gloves: 'Mitts', belt: 'Sash', pants: 'Leggings', boots: 'Slippers' } },
  leather: { weight: 1, armor: 1, names: { helmet: 'Cap', shoulders: 'Shoulderpads', chest: 'Tunic', gloves: 'Gloves', belt: 'Belt', pants: 'Pants', boots: 'Boots' } },
  mail: { weight: 2, armor: 1.4, names: { helmet: 'Coif', shoulders: 'Spaulders', chest: 'Hauberk', gloves: 'Gauntlets', belt: 'Girdle', pants: 'Legguards', boots: 'Treads' } },
  plate: { weight: 3, armor: 1.8, names: { helmet: 'Helm', shoulders: 'Pauldrons', chest: 'Breastplate', gloves: 'Gauntlets', belt: 'Waistguard', pants: 'Greaves', boots: 'Sabatons' } },
};
const OWN_TYPE_CHANCE = 0.7;   // how often armor drops in your class's own weight
const ARMOR_SLOTS = Object.keys(ARMOR_TYPES.cloth.names);

const PREFIXES = {
  common: ['Worn', 'Plain', 'Sturdy'], rare: ['Gleaming', 'Runed', 'Keen'], epic: ['Starfall', 'Elder', 'Sunforged'],
};
const BONUS_STATS = { power: 1, hp: 4, armor: 1, haste: 1, speed: 1 };
