// Three places to remember in every hunting ground. Where they are and what is solid: no graphics,
// so the server can use it too. What they look like is in landmarkart.js.
// Each is [kind, name, x, z from the zone's middle, radius kept clear, solid circles [x, z, r]].
'use strict';

const LANDMARK_PLAN = [
  [['jellyspring', 'The Dewfall Spring', -38, 45, 11, [[0, 0, 3]]], ['fallengiant', 'The Sleeping Oak', 44, -8, 11, [[-6, 0, 1.6], [6, 0, 1.6]]], ['cart', "The Peddler's Spill", -52, -40, 7, [[0, 0, 2]]]],
  [['wishtree', 'The Wishing Tree', 40, 40, 11, [[0, 0, 2.4]]], ['footbridge', 'Murmur Bridge', -44, 0, 11, []], ['chimes', 'The Chime Walk', 50, -48, 9, []]],
  [['mossheart', 'The Mossheart', -42, 30, 11, [[0, 0, 2.8]]], ['stonegiant', 'The Slumbering Giant', 46, -20, 12, [[0, 0, 4], [-7, 3, 2.2]]], ['fairyring', 'The Moot Ring', -56, -46, 8, []]],
  [['rootarch', 'The Elder Arch', 38, 30, 11, [[-6, 0, 1.8], [6, 0, 1.8]]], ['lookout', "Hunter's Lookout", -46, -12, 8, [[0, 0, 2.6]]], ['stagshrine', 'Shrine of the Stag', 48, -52, 8, [[0, 0, 2]]]],
  [['waterfall', 'Fernfall', -50, 24, 14, [[-6, -4, 4], [0, -5, 4], [6, -4, 4]]], ['wolfden', 'The Den', 46, -30, 10, [[-4, -2.4, 3], [4, -2.4, 3], [0, -2, 2]]], ['hollowlog', 'The Hollow Log', 40, 48, 9, []]],
  [['silvertree', 'The Silver Elder', 44, 14, 12, [[0, 0, 2.6]]], ['moonwell', 'The Moon Well', -40, 46, 8, [[0, 0, 3]]], ['lanternstones', 'The Lantern Stones', -50, -34, 10, []]],
  [['bramblegate', 'The Bramble Maw', -40, 16, 10, [[-6, 0, 2], [6, 0, 2]]], ['thorntower', 'The Strangled Tower', 48, 36, 9, [[0, 0, 3.4]]], ['palisade', "Snik's Watchpost", 42, -46, 10, [[-3, -2, 2], [3, -2, 2]]]],
  [['frostgate', 'The Frost Gate', 44, 26, 13, [[-7, 0, 2.8], [7, 0, 2.8], [-3.8, 0, 1.4], [3.8, 0, 1.4]]], ['caravan', 'The Stranded Caravan', -42, -8, 10, [[-4, 0, 1.8], [3, 2, 1.8]]], ['cairns', "Pilgrims' Cairns", -54, 40, 8, [[0, 0, 1.4]]]],
  [['igloos', 'Drifthome', -44, 36, 12, [[-5, -2, 2.6], [4, -4, 2.2], [3, 5, 1.8]]], ['greatsnowman', 'Old Carrot Nose', 42, -14, 8, [[0, 0, 3]]], ['frozenwell', 'The Stopped Well', 52, 42, 7, [[0, 0, 2]]]],
  [['iceelder', 'The Caught Tree', 40, 34, 11, [[0, 0, 3.4]]], ['cabin', "The Woodcutter's Cabin", -46, 10, 10, [[0, 0, 3.6]]], ['greataxe', "The Giant's Hatchet", -40, -52, 8, [[0, 0, 2.4]]]],
  [['icelake', 'Icebell Water', -48, 10, 22, [[5, -3, 2.4]]], ['bellarch', 'The First Bell', 40, 40, 8, [[-4.3, 0, 1], [4.3, 0, 1]]], ['pier', "The Fisher's Pier", 46, -36, 10, []]],
  [['howlrock', 'The Howling Rock', -46, 22, 12, [[0, 0, 6]]], ['bonecircle', 'The Gnawing Ground', 44, -8, 9, []], ['banners', 'The Wind Flags', 48, 46, 8, []]],
  [['leviathan', 'The Great Ribs', 44, 14, 16, [[0, -11, 3]]], ['expedition', 'The Last Camp', -42, 40, 10, [[-3, -1, 2.2]]], ['beacon', 'The Cold Beacon', -52, -38, 8, [[0, 0, 2.6]]]],
  [['glacier', 'The Glacier Wall', 52, 6, 16, [[-6, -2, 4], [1, -3, 4], [8, -1, 4]]], ['fallenbell', 'The Fallen Bell', -48, 30, 9, [[0, 0, 3.4]]], ['knights', 'The Frozen Watch', -46, -36, 9, [[0, -3, 2], [0, -8, 3]]]],
  [['windmill', 'The Goblin Mill', 44, 30, 11, [[0, 0, 3.6]]], ['pumpkins', 'The Pumpkin Patch', -42, 14, 11, []], ['market', 'The Swap Stalls', 46, -36, 10, [[-5, 0, 2.2], [5, 0, 2.2], [0, -5.4, 2.4]]]],
  [['forge', 'The Great Furnace', -44, 20, 11, [[0, 0, 4]]], ['drums', 'The War Drums', 42, -6, 9, [[-3, 0, 1.8], [3, 0, 1.8]]], ['scorched', 'The Burnt Elder', 46, 46, 9, [[0, 0, 2.4]]]],
  [['longhouse', "The Warchief's Hall", -46, -20, 14, [[-4, 0, 4], [4, 0, 4]]], ['skulltotem', 'The Skull Pole', 40, 30, 8, [[0, 0, 2]]], ['catapult', 'The Siege Yard', 48, -38, 10, [[0, 0, 2.6]]]],
];

// The later lands use shapes that are already built, under names of their own.
const SLOTS_FOR_MARKS = [[[44, 26], [-46, 4], [40, -44]], [[-44, 34], [46, -6], [-42, -46]]];
for (const [n, zone] of LANDS.entries()) {
  LANDMARK_PLAN.push(zone.marks.map(([kind, name], i) => {
    const built = LANDMARK_PLAN.flat().find(l => l[0] === kind), [x, z] = SLOTS_FOR_MARKS[n % 2][i];
    return [kind, name, x, z, built[4], built[5]];
  }));
}

// Zone n (0 = the first) lies at z = -400 * (n + 1).
const LANDMARKS = LANDMARK_PLAN.flatMap((list, n) => list.map(([kind, name, x, dz, r, solid]) =>
  ({ kind, name, x, z: -400 * (n + 1) + dz, r, solid: solid.map(([sx, sz, sr]) => ({ x: x + sx, z: -400 * (n + 1) + dz + sz, r: sr })) })));
const nearLandmark = (x, z, spare = 0) => LANDMARKS.some(l => Math.hypot(l.x - x, l.z - z) < l.r + spare);
