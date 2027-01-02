// All tunable game content. Edit numbers here and refresh the page.
'use strict';

const MOB_RATE = { hp: 1.8, dmg: 1.55, marked: 1.19 };   // hp: on every monster's health except dungeon bosses' (tuning.json can change it live). dmg: on blows in the open world; marked: on champions' and elites' warned attacks
const MAX_LEVEL = 250;
// The share of an ordinary hit that armor takes off. Past 50 it takes more armor for the same, or nothing would hurt.
const armorCut = (armor, level) => armor / (armor + 40 + Math.max(0, level - 50) * 0.8);
const BAG_SIZE = 36;
// The loot pets that fit the pet slot.
const COMPANIONS = { slime: { name: 'Little Slime', about: 'Hops after you and gathers your loot.' }, wisp: { name: 'Loot wisp', about: 'A glimmer that gathers your loot.' } };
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
// A spell's level is its trained rank plus what your gear adds. One sub-talent from level 2, two from 4, three from 6.
const gearRanksOf = (c, id) => Object.values(c.equip).reduce((sum, item) => sum + (item.skill?.id === id ? item.skill.n : 0), 0);
const spellRank = (c, id) => c.ranks[id] ? c.ranks[id] + gearRanksOf(c, id) : 0;
const subSlots = rank => Math.min(3, Math.floor(rank / 2));

// Levels 1 to 5 are meant to take a new player about 6 minutes.
// XP needed for each level from 1 to 49, tuned so levels take an evenly rising time:
// quick up to 5, then about 2.4 to 2.7 minutes each.
const XP_TABLE = [160, 290, 420, 545, 675, 850, 955, 1075, 1095, 1190, 1435, 1590, 1735, 1900, 1920, 2165, 2380, 2515, 2630, 2710, 2925,
  3070, 3245, 3275, 3420, 3610, 3750, 3960, 4165, 4185, 4340, 4580, 4840, 4945, 5065, 5260, 5360, 5480, 5675, 5785, 5910, 5930, 6120,
  6380, 6400, 6575, 6825, 6845, 7025];
// Past 50 creatures give more for each level, so the levels ask for more as well.
for (let level = 50; level < MAX_LEVEL; level++) XP_TABLE.push(8000 + 785 * (level - 50));   // about two hours of hunting for each fifty levels past 50
// From level 30 the area spells are in and hunting goes far faster, so those levels ask for 40% more (2027-01-01).
const SLOW_FROM = 30, SLOW_BY = 1.4;
const XP_RATE = 0.85;     // share of all experience earned that you get
const IGNITE_SECS = 10;   // every burn the wizard starts runs this long; a new one adds to what is left
const FAR_GAP = 20;       // monsters this many levels above or below you are poor experience (see reward in sim.js)
// The last fifty levels are a long road: each asks for a quarter more again.
const LATE_FROM = 200, LATE_BY = 1.25;
const xpToNext = level => Math.round(XP_TABLE[Math.min(level, XP_TABLE.length) - 1] * (level >= SLOW_FROM ? SLOW_BY : 1) * (level >= LATE_FROM ? LATE_BY : 1));

// kind: damage | aoe | heal | groupheal | taunt | shield
// Area attacks unlock at levels 24-30: the early game is about killing one monster at a time.
function skill(id, name, kind, level, cd, range, base, perRank, desc, subs, extra = {}) {
  return { id, name, kind, level, cd, range, base, perRank, desc, subs, radius: 0, ...extra };
}
const sub = (id, name, desc, mods) => ({ id, name, desc, mods });

const CLASSES = {
  paladin: {
    name: 'Paladin', about: "A holy defender in heavy plate who keeps enemies on themselves and off their friends.", gear: 'plate', weapon: 'Sword', role: 'Tank', color: 0x4a7bd0, hp: 170, hpPerLevel: 22, power: 10, armor: 8,
    threat: 3, tank: 2,
    skills: [
      skill('strike', 'Shield Strike', 'damage', 1, 0,2.8, 1.1, 0.21, 'A heavy blow.', [
        sub('leech', 'Vigor', 'Heals you for 40% of the damage.', { leech: 0.4 }),
        sub('crush', 'Crush', '+50% damage.', { mult: 1.5 })]),
      skill('taunt', 'Taunt', 'taunt', 2, 0, 0, 0, 0, 'Forces nearby monsters to attack you. Higher rank, bigger radius.', [
        sub('wide', 'Battle Roar', 'Much larger radius.', { radiusAdd: 4 }),
        sub('guard', 'Braced', 'Also gives you a shield, but Taunt gets an 8s cooldown.', { selfShield: 30, cdAdd: 8 })], { radius: 6 }),
      skill('whirl', 'Whirlwind', 'aoe', 24, 7, 0, 2, 0.4, 'Hits everything around you.', [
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
      skill('missiles', 'Arcane Missiles', 'damage', 1, 0, 11, 2.4, 0.44, 'Channeled: 5 missiles over the cast. Every third missile gives an Arcane Charge (3 at most, lost after 15s). You walk at 60% speed while channelling. Each missile costs 5% of your mana.', [
        sub('swift', 'Rapid Fire', 'Cast time 25% shorter.', { castMult: 0.75 }),
        sub('hot', 'Empowered', '+35% damage.', { mult: 1.35 })], { channel: 5, walk: 0.6, sparks: 1, costPct: 25 }),
      skill('bolt', 'Fireball', 'damage', 1, 0, 11, 1.5, 0.3, 'Throws a ball of fire.', [
        sub('swift', 'Quick Flame', 'Cast time 25% shorter.', { castMult: 0.75 }),
        sub('hot', 'White Heat', '+40% damage.', { mult: 1.4 })]),
      skill('fireblast', 'Fire Blast', 'damage', 5, 8, 11, 1.8, 0.35, 'An instant burst of flame. Usable on the move.', [
        sub('quick', 'Flashpoint', 'Cooldown 35% shorter.', { cdMult: 0.65 }),
        sub('exec', 'Cinder', 'Double damage below 35% health.', { execute: 2 })]),
      skill('barrage', 'Arcane Barrage', 'damage', 5, 0, 12, 3.75, 0.7, 'Instant. Needs all 3 Arcane Charges and spends them, giving back 15% of your mana.', [
        sub('quick', 'Rapid', 'Cooldown 35% shorter.', { cdMult: 0.65 }),
        sub('hot', 'Dense', '+40% damage.', { mult: 1.4 })], { needs: 3, spends: true }),
      skill('barrier', 'Ice Barrier', 'shield', 10, 20, 0, 45, 22, 'A shell of ice that absorbs damage for 8s.', [
        sub('quick', 'Cold Focus', 'Cooldown 30% shorter.', { cdMult: 0.7 }),
        sub('bulk', 'Thick Ice', '+50% shield strength.', { mult: 1.5 })]),
      skill('pyro', 'Pyroblast', 'damage', 15, 12, 12, 5.5, 1, 'A slow, enormous fireball.', [
        sub('swift', 'Kindled', 'Cast time 25% shorter.', { castMult: 0.75 }),
        sub('hot', 'Inferno', '+30% damage.', { mult: 1.3 })]),
      skill('frostwave', 'Frost Wave', 'aoe', 20, 8, 0, 1.7, 0.34, 'A burst of cold around you that slows.', [
        sub('wide', 'Wide Wave', 'Larger radius.', { radiusAdd: 2 }),
        sub('quick', 'Quick Chill', 'Cooldown 30% shorter.', { cdMult: 0.7 })], { radius: 4.5, slow: 4 }),
      skill('icelance', 'Ice Lance', 'damage', 20, 5, 11, 1.2, 0.24, 'Instant. Triple damage to slowed or frozen targets.', [
        sub('quick', 'Volley', 'Cooldown 40% shorter.', { cdMult: 0.6 }),
        sub('hot', 'Sharp Point', '+40% damage.', { mult: 1.4 })], { shatter: 3 }),
      skill('blink', 'Blink', 'blink', 20, 15, 0, 18, 0, 'Jump far forward, past monsters.', [
        sub('quick', 'Flicker', 'Cooldown 40% shorter.', { cdMult: 0.6 }),
        sub('guard', 'Phase Shield', 'Also gives a shield.', { selfShield: 60 })]),
      skill('blizzard', 'Blizzard', 'aoe', 25, 0, 12, 1.6, 0.3, 'Ice storm on your target that slows everything in it.', [
        sub('wide', 'Wide Storm', 'Larger radius.', { radiusAdd: 2 }),
        sub('hot', 'Bitter Cold', '+35% damage.', { mult: 1.35 })], { radius: 5, atTarget: true, slow: 4 }),
      skill('nova', 'Flame Nova', 'aoe', 30, 8, 0, 1.25, 0.25, 'A ring of fire around you.', [
        sub('wide', 'Wildfire', 'Larger radius.', { radiusAdd: 2.5 }),
        sub('quick', 'Kindling', 'Cooldown 35% shorter.', { cdMult: 0.65 })], { radius: 4.5 }),
      skill('explosion', 'Arcane Explosion', 'aoe', 35, 4, 0, 0.9, 0.18, 'An instant blast all around you. Gives an Arcane Charge if it hits anything.', [
        sub('wide', 'Shockwave', 'Larger radius.', { radiusAdd: 2 }),
        sub('quick', 'Pulse', 'Cooldown 40% shorter.', { cdMult: 0.6 })], { radius: 5, chargeHits: 1 }),
      skill('frostnova', 'Frost Nova', 'aoe', 40, 20, 0, 0.5, 0.1, 'Freezes monsters around you in place for 4s.', [
        sub('wide', 'Permafrost', 'Larger radius.', { radiusAdd: 2.5 }),
        sub('quick', 'Cold Snap', 'Cooldown 35% shorter.', { cdMult: 0.65 })], { radius: 5.5, freeze: 4 }),
      skill('firestorm', 'Firestorm', 'aoe', 45, 14, 12, 2.6, 0.45, 'Fire rains on your target and all around it.', [
        sub('wide', 'Conflagration', 'Larger radius.', { radiusAdd: 2 }),
        sub('hot', 'Searing', '+35% damage.', { mult: 1.35 })], { radius: 5.5, atTarget: true }),
      skill('surge', 'Arcane Surge', 'damage', 50, 45, 12, 10, 1.8, 'Your strongest single blow. Fills your Arcane Charges.', [
        sub('quick', 'Recharge', 'Cooldown 30% shorter.', { cdMult: 0.7 }),
        sub('exec', 'Annihilate', 'Double damage below 35% health.', { execute: 2 })], { fills: true }),
      // unlocked by talents
      skill('orb', 'Frozen Orb', 'aoe', 25, 18, 12, 2, 0.35, 'An orb of ice flies out, stops at the first enemy and fires ice chunks that slow.', [
        sub('wide', 'Great Orb', 'Larger radius.', { radiusAdd: 2 }),
        sub('quick', 'Spinning', 'Cooldown 30% shorter.', { cdMult: 0.7 })], { radius: 5, atTarget: true, slow: 4, orb: { time: 4, every: 0.5, share: 0.18 } }),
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
      skill('mend', 'Mend', 'heal', 2, 0, 0, 1.8, 0.4, 'Heals whoever in your group is hurt most.', [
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
    threat: 2, tank: 1,
    skills: [
      skill('cleave', 'Cleave', 'damage', 1, 0, 2.8, 1.25, 0.23, 'A swing of the axe.', [
        sub('leech', 'Second Wind', 'Heals you for 30% of the damage.', { leech: 0.3 }),
        sub('hot', 'Heavy Swing', '+45% damage.', { mult: 1.45 })]),
    ],
  },
  rogue: {
    name: 'Rogue', about: "A quick blade who strikes fast and close with a dagger in each hand.", gear: 'leather', weapon: 'Daggers', role: 'DPS', color: 0x3f4a52, hp: 110, hpPerLevel: 14, power: 15, armor: 3,
    threat: 1,
    skills: [
      skill('stab', 'Quick Stab', 'damage', 1, 0, 2.8, 1.2, 0.23, 'A fast strike with both daggers.', [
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
      skill('staff', 'Staff Strike', 'damage', 1, 0, 2.8, 1.1, 0.22, 'A sweep of the staff that mends you a little.', [
        sub('leech', 'Flowing Chi', 'Heals you for more of the damage.', { leech: 0.6 }),
        sub('hot', 'Iron Staff', '+45% damage.', { mult: 1.45 })], { leech: 0.25 }),
    ],
  },
};
// The jellies set how tough each step is; mobs.js builds the other creatures on them.
// speed: walking home. chase: running after you (they speed up further if you get far ahead).
const MONSTERS = {
  jelly: { name: 'Dew Jelly',   hp: 45, dmg: 6,  xp: 14, speed: 2.4, chase: 5.2, aggro: 0, color: 0x47d9bd, size: 0.8 },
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

// (mobs.js adds the rest of the creatures; the zones are filled from there.)
// Each area is its own hex-shaped map, loaded separately. x/z is where it sits internally
// (far apart, so they never touch); mapQ/mapR is its place on the travel map.
const TILES = [
  { id: 'town', name: 'Tyra Town', x: 0, z: 0, size: 120, mapQ: 0, mapR: 0, ground: 0xc2ac90, levels: null },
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
const JUMP_TIME = 0.9;   // seconds in the air (0.6 until 2027-01-02: too short to clear things with)
const JUMP_CLEAR = 0.07;   // at take-off and landing your feet are still in reach of a `low` attack

const SPREAD = 0.1;   // hits and heals vary this much either way, on top of the weapon's range
// What a kill at this level is worth in coins. Prices are multiplied by the same, so coins from low ground go a short way.
const coinsFor = level => 1 + Math.floor(level / 10);
const TRAIN_TOTAL = 800;   // coins to buy every spell rank your class has
const SIT_REGEN = 0.02;   // share of health and mana that sitting gives back each second
const LOOK_TIME = 0.5;   // seconds you stay turned to what you cast at
const MELEE = 4;   // melee reach
const POISON_STACKS = 10, POISON_SHARE = 0.5;     // doses on one enemy, and how hard each one bites
const OUTER_FROM = 50, OUTER_XP = 0.85;   // kills out in the zones from this level up teach less
const BOUNCES = 5, BOUNCE_KEEPS = 0.75;   // how far a bouncing spell goes, and what each hop keeps
const RESET_WINDOW = 15;   // seconds after a hit in which that enemy dying still resets the spell
// The fighters' area spells reach a little further with every rank.
const SHADOW_AFTER = 4;     // seconds after stealth in which spells that need the dark still work
const MELEE_CLASSES = ['paladin', 'warrior', 'rogue', 'enchanter'], AOE_GROWTH = 0.04;
// How hard each class hits, tuned so they all level at about the same pace; paladin, priest and enchanter a little slower.
const MIGHT = { wizard: 1.55, hunter: 1.3, warlock: 1.28, rogue: 0.9, warrior: 0.74, paladin: 0.86, priest: 1.0, enchanter: 0.5 };
// The great spells of each class: a stance and a heavier look of their own. The name is the stance (people.js).
const BIG_SPELLS = {
  shot: 'snipe', killshot: 'snipe', piercer: 'snipe', starfall: 'skyshot',
  pyro: 'overhead', meteor: 'overhead', firestorm: 'overhead', surge: 'thrust',
  soulfire: 'overhead', chaos: 'thrust', voidbolt: 'thrust', conflagrate: 'thrust',
  sunspear: 'overhead', greatheal: 'rise', pillar: 'rise', hymn: 'rise',
  champion: 'slam', verdict: 'slam', slam: 'slam', sunburst: 'slam',
  execute: 'slam', rampage: 'slam', quake: 'slam', leapquake: 'slam',
  deathmark: 'pounce', gut: 'pounce', shadowstrike: 'pounce', flurry: 'spin', nightfall: 'spin',
  ascend: 'slam', spiritstrike: 'pounce', tempest: 'spin', skyfall: 'rise',
};
// Arrows loosed from a full draw fly this much faster than other shots.
const BLEED_TICKS = 3;     // a bleed bites once a second, this many times
// Nothing flies in these (a burst, a beam, a curse on the spot): the damage lands the moment they are cast.
const STRIKES_AT_ONCE = new Set(['fireblast', 'blast', 'conflagrate', 'holyfire', 'wither', 'surge', 'lance', 'sunspear', 'voidbolt']);
const HARD_SHOTS = { shot: 2.2, killshot: 2.2, piercer: 2.2, knife: 0.75 };     // a knife is slower, so you can follow it
const RANGED_RANGE = 20;   // how far everything that is shot, thrown or cast at something reaches
// Auto attack: fighters and the hunter keep hitting their target on their own once the fight is on. Bare hands do next
// to nothing; the rest comes from the weapon's damage alone, so it grows with your weapon and stays well behind spells.
// `every` = seconds between blows (a slower weapon hits harder, so all come out about even).
const AUTO = {
  paladin: { every: 2.2, range: 2.8 }, warrior: { every: 2.6, range: 2.8 }, rogue: { every: 1.4, range: 2.8 },
  enchanter: { every: 2, range: 2.8 }, hunter: { every: 2, range: RANGED_RANGE },
};
const AUTO_BARE = 1.125, AUTO_WEAPON = 2.25;   // damage a second: with bare hands, and for each point of weapon damage
// Talent points: two every three levels (66 at level 100). That fills one tree of 44 to its last talent and
// half of another.
// From here the open world hits harder: monsters outside dungeons have this much more health and damage.
// Monsters up to LEASH_LEVEL out in the zones give up when dragged LEASH metres from their spot: they cannot be hurt
// while they run home, and are whole again.
const LEASH_LEVEL = 20, LEASH = 40;
// From this far through, a cast can no longer be broken by moving (or dodging): it finishes. The cast bar marks it.
const CAST_SAFE = 0.93;
// While a spell is being cast you can still walk, at this share of your speed. CAST_GRACE is how long the server still
// allows full speed after a cast begins, since your own game hears of it a moment later.
const CAST_WALK = 0.3, CAST_GRACE = 0.5;
const STEEP_FROM = 100, STEEP = 1.7;
const talentPoints = level => Math.floor(level * 2 / 3);
const TALENT_PLAN = 2;   // raise this to hand every character their talent points back once
// Each level gives attribute points to spend yourself. Gear carries less of them than it used to, so a geared
// character is about as strong as before.
const ATTRS = ['strength', 'agility', 'intellect', 'stamina', 'luck'];
const ATTR_PER_LEVEL = 1;
const GEAR_ATTR = 0.6;
const GEAR_TRIM = 0.75;     // every number on gear, a quarter lower: kept to one decimal so small ones still differ
const tenth = n => Math.round(n * 10) / 10;
const ATTR_WORTH = 0.85;   // what an attribute point gives, as a share of what it once did
const STAT_POWER = 0.35 * ATTR_WORTH * 1.2;  // damage or healing from one point of strength, agility or intellect
const LUCK_WORTH = ATTR_WORTH * 0.9;  // the same share for luck's critical chance and damage
const STAMINA_HP = 3 * ATTR_WORTH;    // health from one point of stamina
const DODGE_DISTANCE = 5;   // metres covered by one dodge
const DODGE_SAFE = 0.4;     // seconds you cannot be hit
const DODGE_RECHARGE = 6;   // seconds to get one stamina charge back
const CHASE_PACE = 0.8;    // how fast monsters give chase, against the speeds in MONSTERS
const GCD = 0.5; // global cooldown in seconds, started by every spell press
// The wizard's Arcane Charges: missiles build them, the barrage spends them.
const CHARGE_MAX = 3, CHARGE_LAST = 15, CHARGE_SPARKS = 3, CHARGE_MANA = 5;     // sparks (missiles) to a charge; % mana back per charge spent
// Seconds to cast. Spells not listed are instant. Lowered by cast speed.
const CAST_TIME = { bolt: 1, frostbolt: 1.2, smite: 1, mend: 1.5, shadow: 1.2, missiles: 2, pyro: 3.5, blizzard: 2, firestorm: 2.5, surge: 3, imp: 2, demon: 3, reaver: 3 };

// Mana: every spell costs some, and it only comes back through regeneration.
const manaMax = level => 100 + (level - 1) * 6;
const manaRegen = level => 5 + (level - 1) * 0.3;   // per second
const REST_AFTER = 4, REST_MANA = 3;               // seconds out of a fight before mana starts to flow back this many times faster
const MANA_COST = {
  strike: 9, taunt: 10, whirl: 30, wall: 25,
  bolt: 12, frostbolt: 14, lance: 30, nova: 35, meteor: 45,
  cleave: 9, stab: 9, shadow: 13, staff: 10,
  frostwave: 24, orb: 45, barrage: 0, fireblast: 20, barrier: 30, pyro: 45, icelance: 14, blink: 15, blizzard: 50, explosion: 30,
  frostnova: 30, firestorm: 55, surge: 70,
  smite: 11, mend: 22, bloom: 35, aegis: 25,
};

const RARITIES = [
  { id: 'common', chance: 0.8, mult: 1 },
  { id: 'rare', chance: 0.15, mult: 1.6 },
  { id: 'epic', chance: 0.045, mult: 2.4 },
  { id: 'legendary', chance: 0.005, mult: 3.4 },
];
// Stats are small per piece because there are 16 places to wear gear.
// `main` becomes strength, agility or intellect, whichever the item is made for.
const ITEM_BASES = {
  weapon:    { names: ['Blade', 'Staff', 'Mace'], stats: { damage: 2, main: 1 } },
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
const UPGRADE_MAX = 5;
const DROP_CHANCE = 0.11;      // per kill; kept low so good gear is worth trading
const ARMOR_SLOTS = Object.keys(ARMOR_TYPES.cloth.names);

// What gear is called. Below NAMED_LEVEL it has a plain name (a finer rarity says so); from there on weapons, off-hands
// and armour carry the name of the finer set that arrives with them (the look changes at the same level, people.js).
const NAMED_LEVEL = 30;
const PLAIN_GRADES = { common: '', rare: 'Fine', epic: 'Superior', legendary: 'Masterwork' };
// weapons and off-hands are made for one class; armour goes by its weight, since anyone who can wear it may
const CLASS_SETS = { paladin: 'Dawnwarden', wizard: 'Starweaver', priest: 'Lightsworn', warrior: 'Ironblood', rogue: 'Nightstalker', warlock: 'Voidbound', enchanter: 'Jadewind', hunter: 'Wildwood' };
const WEIGHT_SETS = { cloth: 'Moonweave', leather: 'Wildstalker', mail: 'Stormlink', plate: 'Wardforged' };
const CLOAK_SET = "Wayfarer's";
const PREFIXES = {
  common: ['Worn', 'Plain', 'Sturdy'], rare: ['Gleaming', 'Runed', 'Keen'], epic: ['Starfall', 'Elder', 'Sunforged'], legendary: ['Mythic', 'Ancient', 'Heavenly'],
};
const BONUS_STATS = { main: 1, stamina: 1, luck: 1, armor: 1, haste: 1, speed: 1 };
// Every hunting ground has its own set of gear: its name on it, a lean towards one stat,
// and jewellery that adds a rank to particular spells. To get a zone's piece you farm that zone.
const ZONE_LEANS = ['stamina', 'luck', 'haste', 'speed', 'armor', 'main'];
const JEWELLERY = ['necklace', 'ring', 'earring'];     // the only places "+1 to a spell" can turn up
const SPELL_PLUS_CHANCE = { common: 0.3, rare: 1, epic: 1, legendary: 1 };
// Dungeon creatures drop nothing; each boss drops one of its own pieces, which look the part.
// Everything a dungeon boss drops is legendary: it all has a look of its own.
// `{weapon}` and `{offhand}` become the looter's kinds. A `personal` boss drops for every player in the group, each made for
// their class, and only they can see or pick up their own. An `always` piece drops on every kill, on top of one of the others.
const BOSS_LOOT = {
  charger: { rarity: 'legendary', skin: 'brood', personal: true, items: [
    { slot: 'offhand', name: "Broodguard's Honeycomb {offhand}", always: true },
    { slot: 'shoulders', name: "Broodguard's Pincers" },
    { slot: 'chest', name: "Broodguard's Carapace" },
  ] },
  queen: { rarity: 'legendary', skin: 'queen', personal: true, items: [
    { slot: 'weapon', name: "The Queen's Royal {weapon}", always: true },
    { slot: 'helmet', name: 'Crown of the Hive Queen' },
    { slot: 'cloak', name: "The Queen's Wings" },
  ] },
  keeper: { rarity: 'legendary', skin: 'frost', personal: true, items: [
    { slot: 'weapon', name: "Frostkeeper's Lantern {weapon}", always: true },
    { slot: 'cloak', name: "Frostkeeper's Pelt Cloak" },
    { slot: 'gloves', name: "Frostkeeper's Mitts" },
  ] },
  warden: { rarity: 'legendary', skin: 'frost', personal: true, items: [
    { slot: 'offhand', name: "The Warden's Frostbound {offhand}", always: true },
    { slot: 'shoulders', name: "The Warden's Chain Pauldrons" },
    { slot: 'chest', name: "The Warden's Shackled Mail" },
    { slot: 'belt', name: "The Warden's Chainbelt" },
  ] },
  smith: { rarity: 'legendary', skin: 'forge', personal: true, items: [
    { slot: 'weapon', name: "Brakk's Forgebound {weapon}", always: true },
    { slot: 'gloves', name: "Brakk's Hammer Mitts" },
    { slot: 'belt', name: "Brakk's Tool Belt" },
  ] },
  furnace: { rarity: 'legendary', skin: 'forge', personal: true, items: [
    { slot: 'offhand', name: 'Heartfire {offhand}', always: true },
    { slot: 'chest', name: 'Furnaceplate Vest' },
    { slot: 'shoulders', name: 'Furnaceplate Pauldrons' },
  ] },
  magnate: { rarity: 'legendary', skin: 'forge', personal: true, items: [
    { slot: 'weapon', name: "The Magnate's Gilded {weapon}", always: true },
    { slot: 'helmet', name: "The Magnate's Top Plate" },
    { slot: 'ring', name: "The Magnate's Signet" },
  ] },
  choir: { rarity: 'legendary', skin: 'crown', personal: true, items: [
    { slot: 'weapon', name: "Choirmother's {weapon}", always: true },
    { slot: 'cloak', name: "Choirmother's Veil" },
    { slot: 'necklace', name: "Choirmother's Chime" },
  ] },
  confessor: { rarity: 'legendary', skin: 'crown', personal: true, items: [
    { slot: 'offhand', name: "The Confessor's {offhand}", always: true },
    { slot: 'shoulders', name: "The Confessor's Mantle" },
    { slot: 'belt', name: "The Confessor's Cord" },
  ] },
  saint: { rarity: 'legendary', skin: 'crown', personal: true, items: [
    { slot: 'weapon', name: "The Hollow Saint's {weapon}", always: true },
    { slot: 'helmet', name: 'Halo of the Hollow Saint' },
    { slot: 'chest', name: 'Vestment of the Hollow Saint' },
  ] },
  wraith: { rarity: 'legendary', skin: 'bell', personal: true, items: [
    { slot: 'weapon', name: "The Bellringer's {weapon}", always: true },
    { slot: 'helmet', name: 'Crown of the Silent Bell' },
    { slot: 'necklace', name: "The Wraith's Chime" },
  ] },
  maw: { rarity: 'legendary', skin: 'abyss', personal: true, items: [
    { slot: 'weapon', name: "Voidmaw's {weapon}", always: true },
    { slot: 'chest', name: "Voidmaw's Hide" },
    { slot: 'belt', name: "Voidmaw's Girdle" },
  ] },
  seer: { rarity: 'legendary', skin: 'abyss', personal: true, items: [
    { slot: 'offhand', name: "Ilvane's {offhand}", always: true },
    { slot: 'helmet', name: "Ilvane's Star Circlet" },
    { slot: 'necklace', name: 'The Orrery Pendant' },
  ] },
  tyrant: { rarity: 'legendary', skin: 'abyss', personal: true, items: [
    { slot: 'weapon', name: "The Null Tyrant's {weapon}", always: true },
    { slot: 'shoulders', name: "The Tyrant's Mantle" },
    { slot: 'ring', name: 'Ring of the Sunken Throne' },
  ] },
  scarab: { rarity: 'legendary', skin: 'sun', personal: true, items: [
    { slot: 'offhand', name: 'Scarab-shell {offhand}', always: true },
    { slot: 'chest', name: "Khepra's Carapace" },
    { slot: 'gloves', name: "Khepra's Claws" },
  ] },
  vizier: { rarity: 'legendary', skin: 'sun', personal: true, items: [
    { slot: 'weapon', name: "The Vizier's {weapon}", always: true },
    { slot: 'cloak', name: "The Vizier's Drape" },
    { slot: 'earring', name: 'Eye of Ammun' },
  ] },
  pharaoh: { rarity: 'legendary', skin: 'sun', personal: true, items: [
    { slot: 'weapon', name: "The Sun King's {weapon}", always: true },
    { slot: 'helmet', name: 'Nemes of the Sun King' },
    { slot: 'necklace', name: 'Collar of the Sun King' },
  ] },
};
