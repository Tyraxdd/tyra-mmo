// Town layout and travel between areas. North is negative z, east (right on screen) is positive x.
'use strict';

const FOUNTAIN = { x: 0, z: 0, r: 5.5 };
const INTERACT_RANGE = 4;

// role: heal | forge | stash | trainer. cls = class a trainer teaches; a trainer for a class
// that doesn't exist yet just says so.
const NPCS = [
  { id: 'guide', kind: 'enchanter', name: 'Pip', title: 'Town Guide', role: 'guide', x: 3.2, z: 12 },
  { id: 'healer', kind: 'healer', name: 'Sister Wren', title: 'Healer', role: 'heal', x: 6.5, z: 4.5 },
  { id: 'smith', kind: 'smith', name: 'Bram', title: 'Blacksmith', role: 'forge', x: 24, z: -1 },
  { id: 'stash', kind: 'keeper', name: 'Odo', title: 'Stash Keeper', role: 'stash', x: -11, z: 10 },
  { id: 't-priest', kind: 'priest', name: 'Father Aldric', title: 'Priest Trainer', role: 'trainer', cls: 'priest', x: -23, z: -17 },
  { id: 't-enchanter', kind: 'enchanter', name: 'Brother Ash', title: 'Enchanter Trainer', role: 'trainer', cls: 'enchanter', x: -17, z: -15 },
  { id: 't-paladin', kind: 'paladin', name: 'Dame Isolde', title: 'Paladin Trainer', role: 'trainer', cls: 'paladin', x: 22, z: -18 },
  { id: 't-wizard', kind: 'wizard', name: 'Magister Pell', title: 'Wizard Trainer', role: 'trainer', cls: 'wizard', x: -28, z: 5 },
  { id: 't-warrior', kind: 'warrior', name: 'Korga', title: 'Warrior Trainer', role: 'trainer', cls: 'warrior', x: 29, z: 9 },
  { id: 't-rogue', kind: 'rogue', name: 'Nix', title: 'Rogue Trainer', role: 'trainer', cls: 'rogue', x: -20, z: 27 },
  { id: 't-warlock', kind: 'warlock', name: 'Vesper', title: 'Warlock Trainer', role: 'trainer', cls: 'warlock', x: 21, z: 27 },
  { id: 't-hunter', kind: 'hunter', name: 'Fenn', title: 'Hunter Trainer', role: 'trainer', cls: 'hunter', x: 9, z: 26 },
];

// Buildings. r is how close you can walk to the centre.
const BUILDINGS = [
  { type: 'church', x: -27, z: -26, r: 7.5 },
  { type: 'chapel', x: 27, z: -27, r: 6.5 },      // paladin hall
  { type: 'tower', x: -36, z: 2, r: 4.5 },        // wizard
  { type: 'forge', x: 31, z: -5, r: 5 },
  { type: 'house', x: -13, z: -24, r: 3.6, roof: 0xe06a55 },
  { type: 'house', x: 13, z: -24, r: 3.6, roof: 0x4f9fd0 },
  { type: 'house', x: 41, z: -1, r: 3.6, roof: 0xf0a040 },
  { type: 'house', x: -37, z: -12, r: 3.6, roof: 0x4fae8a },
  { type: 'house', x: -9, z: 33, r: 3.6, roof: 0x9a6fc4 },
  { type: 'house', x: 9, z: 33, r: 3.6, roof: 0xf0a040 },
  { type: 'shack', x: -30, z: 24, r: 3.6 },       // rogue corner
  { type: 'shack', x: -33, z: 14, r: 3.6 },
  { type: 'crypt', x: 29, z: 30, r: 4.5 },        // warlock corner
];

// The outer district.
BUILDINGS.push(
  ...[[-52, -30, 0x4fae8a], [-24, -58, 0xe06a55], [24, -58, 0xf0a040], [52, -30, 0x9a6fc4], [57, -1, 0x4f9fd0],
    [-60, 2, 0xf0a040], [-45, 41, 0x4f9fd0], [45, 43, 0xe06a55], [-18, 62, 0x9a6fc4], [18, 62, 0x4fae8a]]
    .map(([x, z, roof]) => ({ type: 'house', x, z, r: 3.6, roof })),
  { type: 'windmill', x: 58, z: -13, r: 4.5 },
  { type: 'pond', x: -65, z: -9, r: 8 },
);
// Villages round the edges, each house turned towards its own street: [x, z, roof, street x, street z, size]
BUILDINGS.push(
  ...[
    [69, 10, 0xe06a55, 66, 18, 1], [76, 30, 0x4fae8a, 74, 21, 1.15], [88, 16, 0x9a6fc4, 84, 24, 0.9], [62, 31, 0xf0a040, 66, 19, 0.95],
    [-70, 15, 0x4f9fd0, -68, 24, 1.05], [-63, 35, 0xe06a55, -66, 25, 0.9], [-83, 21, 0x4fae8a, -80, 29, 1], [-80, 41, 0xf0a040, -82, 30, 1.15],
    [68, -50, 0x4f9fd0, 61, -52, 1], [52, -70, 0xe06a55, 60, -69, 1.1], [70, -68, 0x9a6fc4, 61, -66, 0.9],
    [-60, -54, 0xf0a040, -52, -58, 1], [-49, -70, 0x4f9fd0, -55, -63, 0.95], [-68, -67, 0xe06a55, -58, -66, 1.15],
    [-13, 73, 0x9a6fc4, -10, 78, 0.95], [-27, 73, 0xf0a040, -26, 82, 1.1], [-38, 91, 0x4fae8a, -34, 82, 1], [-17, 90, 0x4f9fd0, -20, 80, 1.15],
    [15, 71, 0x4fae8a, 14, 78, 1], [31, 70, 0xe06a55, 30, 80, 1.15], [27, 91, 0xf0a040, 28, 80, 0.95], [48, 85, 0x9a6fc4, 42, 78, 1.05],
    [-71, -31, 0x4fae8a, -50, -20, 1], [74, -27, 0xf0a040, 55, -38, 1],
  ].map(([x, z, roof, sx, sz, size]) => ({ type: 'house', x, z, roof, size, r: 3.6 * size, facing: Math.atan2(sx - x, sz - z) })),
);

// Teleport crystals: touch one (F) to attune, then click its area on the map to travel there.
const CRYSTALS = [
  { id: 'town', area: 'town', role: 'crystal', name: 'Town Crystal', title: 'Teleport', x: 11, z: -4 },
];

const STASH_SIZE = 48;

// Walking out through an exit loads the other area. You arrive well clear of the gate you came by.
const EXITS = [
  { from: 'town', x: 0, z: -92, r: 3.5, to: 'meadow', at: { x: 0, z: -308 } },
];

// Every zone has a crystal, and a gate to the zone before and after it.
TILES.slice(1).forEach((zone, i, zones) => {
  CRYSTALS.push({ id: zone.id, area: zone.id, role: 'crystal', name: `${zone.name} Crystal`, title: 'Teleport', x: 8, z: zone.z });
  const back = i ? { to: zones[i - 1].id, at: { x: 0, z: zones[i - 1].z - 92 } } : { to: 'town', at: { x: 0, z: -74 } };
  EXITS.push({ from: zone.id, x: 0, z: zone.z + 115, r: 3.5, ...back });
  const next = zones[i + 1];
  if (next) EXITS.push({ from: zone.id, x: 0, z: zone.z - 115, r: 3.5, to: next.id, at: { x: 0, z: next.z + 92 } });
});