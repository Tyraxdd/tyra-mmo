// The creatures of the hunting grounds: what they are and which live where. Rules only, no pictures.
'use strict';

// Each creature takes its health, damage and experience from one of the plain jellies, so the pace of
// levelling stays the same whatever it looks like. `body` says what to draw.
// Traits: chill = hits slow you. mend = heals its friends. frenzy = attacks faster when nearly dead.
// ranged = always fights from a distance. melee = never does.
function mob(id, base, name, body, color, extra = {}) {
  MONSTERS[id] = { ...MONSTERS[base], name, body, color, ...extra };
}

// forest
mob('dewjelly', 'jelly', 'Dew Jelly', 'jelly', 0x47d9bd);
mob('sporeling', 'jelly', 'Sporeling', 'shroom', 0xe8705a, { size: 0.85 });
mob('tidejelly', 'tide', 'Tide Jelly', 'jelly', 0x5fb4e8);
mob('twigling', 'jelly', 'Twigling', 'treant', 0x8a6a3c, { size: 0.75, leaf: 0x8ccc48 });
mob('mossjelly', 'moss', 'Moss Jelly', 'jelly', 0x3f9e5a);
mob('brownshroom', 'tide', 'Mudcap', 'shroom', 0xa8743c);
mob('stag', 'moss', 'Stag Beetle', 'beetle', 0x3d6a58, { size: 1.05 });
mob('wolf', 'jelly', 'Timber Wolf', 'wolf', 0x8a7a68, { size: 0.95, melee: true, frenzy: true });
mob('sapling', 'tide', 'Grove Sapling', 'treant', 0x7a5a34, { size: 0.95, leaf: 0x5fa83c });
mob('hornbeetle', 'moss', 'Horn Beetle', 'beetle', 0x6a4a8a);
mob('fernwolf', 'tide', 'Fern Stalker', 'wolf', 0x5f8a4a, { size: 1, melee: true, frenzy: true });
mob('capshaman', 'moss', 'Toadstool Shaman', 'shroom', 0x9a5ac8, { mend: true });
mob('bloomjelly', 'bloom', 'Bloom Jelly', 'jelly', 0xf59ac0);
mob('silverfang', 'tide', 'Silverfang', 'wolf', 0xc8d0dc, { size: 1.05, melee: true, frenzy: true });
mob('rootling', 'moss', 'Rootling', 'treant', 0x6a5a48, { leaf: 0xb8d8a0 });
mob('glimmer', 'bloom', 'Glimmer Wisp', 'wisp', 0x9affd0, { ranged: true });
mob('thorntreant', 'moss', 'Thorn Treant', 'treant', 0x5a3a2a, { size: 1.3, leaf: 0xb8463c });
mob('thornboar', 'bloom', 'Thorn Boar', 'boar', 0x7a4a3a, { melee: true, frenzy: true });
mob('scout', 'ember', 'Goblin Scout', 'goblin', 0x8ab848, { size: 1, cloth: 0x8a5a2a, ranged: true });

// snowfields
mob('snowjelly', 'snow', 'Snow Jelly', 'jelly', 0xbfd8f0);
mob('snowimp', 'snow', 'Snow Imp', 'goblin', 0x9ac8e8, { size: 0.9, cloth: 0xf2f8ff });
mob('frostwolf', 'frost', 'Frost Wolf', 'wolf', 0xa8d0f0, { melee: true, frenzy: true, chill: true });
mob('icewisp', 'snow', 'Ice Wisp', 'wisp', 0x8ae8ff, { ranged: true, chill: true });
mob('rimetreant', 'frost', 'Rime Treant', 'treant', 0x7a8ab0, { size: 1.2, leaf: 0xe8f6ff, chill: true });
mob('frostcap', 'frost', 'Frostcap Mystic', 'shroom', 0x6ab8e8, { mend: true });
mob('penguin', 'snow', 'Raider Penguin', 'penguin', 0x34465e, { size: 1 });
mob('frostjelly', 'frost', 'Frost Jelly', 'jelly', 0x6fc8ff, { chill: true });
mob('warg', 'frost', 'White Warg', 'wolf', 0xeef4ff, { size: 1.25, melee: true, frenzy: true });
mob('yeticub', 'rime', 'Yeti Cub', 'yeti', 0xf4f8ff, { size: 1.05, melee: true });
mob('frostgoblin', 'frost', 'Frostbite Goblin', 'goblin', 0x78b8c8, { size: 1.05, cloth: 0x4a5a8a, chill: true });
mob('yeti', 'rime', 'Yeti', 'yeti', 0xd8e8fa, { size: 1.4, melee: true, chill: true });
mob('golem', 'rime', 'Glacier Golem', 'golem', 0x8ac8ee, { chill: true, melee: true });
mob('rimebeetle', 'frost', 'Rime Beetle', 'beetle', 0x6a9ad8, { chill: true });

// goblin plains
mob('grunt', 'clay', 'Goblin Grunt', 'goblin', 0x7fb23c, { cloth: 0x7a4a2c });
mob('slinger', 'copper', 'Goblin Slinger', 'goblin', 0x9ac04a, { cloth: 0x3a6a8a, ranged: true });
mob('plainsboar', 'brute', 'Razorback', 'boar', 0x9a6a44, { melee: true, frenzy: true });
mob('firecaller', 'copper', 'Goblin Firecaller', 'goblin', 0xa8b83c, { cloth: 0xc8442c, ranged: true });
mob('plainswarg', 'clay', 'Dust Warg', 'wolf', 0xc09a5a, { size: 1.2, melee: true, frenzy: true });
mob('shaman', 'copper', 'Goblin Shaman', 'goblin', 0x6a9a4a, { cloth: 0x6a3a8a, mend: true, ranged: true });
mob('goblinbrute', 'brute', 'Goblin Brute', 'goblin', 0x5f8a30, { size: 1.55, cloth: 0x4a3a30, frenzy: true, melee: true });
mob('wargolem', 'brute', 'War Golem', 'golem', 0xa89478, { melee: true });

// Three kinds for each zone, from its south edge to its north, and the champion that leads the last.
const ZONE_MOBS = [
  ['dewjelly', 'sporeling', 'tidejelly', 'Old Puddle'],
  ['sporeling', 'twigling', 'tidejelly', 'Ripplemaw'],
  ['twigling', 'brownshroom', 'stag', 'Antlerjaw'],
  ['wolf', 'sapling', 'hornbeetle', 'The Iron Horn'],
  ['fernwolf', 'brownshroom', 'capshaman', 'Mother Morel'],
  ['silverfang', 'rootling', 'glimmer', 'The Pale Light'],
  ['thorntreant', 'thornboar', 'scout', 'Snik the Trailblazer'],
  ['snowjelly', 'snowimp', 'frostwolf', 'Hoarfang'],
  ['snowimp', 'icewisp', 'frostwolf', 'Greyhowl'],
  ['penguin', 'rimetreant', 'frostcap', 'Elder Frostcap'],
  ['penguin', 'frostjelly', 'icewisp', 'The Bell Spirit'],
  ['warg', 'frostgoblin', 'yeticub', 'Little Thunder'],
  ['frostgoblin', 'icewisp', 'yeti', 'Old Whiteout'],
  ['rimebeetle', 'golem', 'yeti', 'The Glacier King'],
  ['grunt', 'slinger', 'plainsboar', 'Gorehide'],
  ['plainswarg', 'firecaller', 'goblinbrute', 'Chief Cinder'],
  ['grunt', 'shaman', 'wargolem', 'The Siege Breaker'],
];
const CHAMPION = { hp: 7, dmg: 1.35, xp: 6, size: 1.45, respawn: 150, bounty: 0.2 };
// A bigger creature at the head of a couple of packs in every ground, with attacks that have to be dodged.
// Veterans: one here and there in the packs, a bit tankier than the rest and with one warned blow of its own.
const KEEN = { hp: 1.7, dmg: 1.1, xp: 1.8, drop: 0.2, size: 1.15, every: 3 };
const ELITE = { hp: 3.5, dmg: 1.25, xp: 3.5, size: 1.35, respawn: 90, drop: 0.22, packs: 2 };
