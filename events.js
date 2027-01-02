// Things that happen to a whole hunting ground: a horde marching in, or a world boss showing up.
// Rules only, no graphics.
'use strict';

const EVENT_TIMES = { first: [150, 240], next: [420, 600], stays: 240 };
const HORDE_SIZE = 18;
// The first grounds are for levelling in peace: no hordes or world bosses march into them.
const PEACEFUL_ZONES = 5;
const peaceful = zone => ZONE_NAMES.indexOf(TILES.find(t => t.id === zone)?.name) < PEACEFUL_ZONES;
// A world boss takes every blow in full, however few are fighting it: a long, hard fight alone, quicker in a party.
const BOSS_TOUGH = 16;     // its health, in ordinary champions
// One world boss for each ground: its name, the creature it is an enormous one of, and its third move.
const WORLD_BOSSES = [
  ['The Mountain Jelly', 'dewjelly', 'ring'], ['Old Man Twig', 'twigling', 'cone'], ['Mossback', 'stag', 'charge'],
  ['The Elder Sapling', 'sapling', 'lines'], ['Grandmother Cap', 'capshaman', 'ring'], ['Moonjaw', 'silverfang', 'charge'],
  ['The Boar King', 'thornboar', 'charge'], ['The White Hunger', 'frostwolf', 'cone'], ['The Storm Wisp', 'icewisp', 'lines'],
  ['The Winter Root', 'rimetreant', 'ring'], ['Emperor Waddle', 'penguin', 'charge'], ['Mother of Drifts', 'yeticub', 'cone'],
  ['The Blizzard Beast', 'yeti', 'cone'], ['The Walking Glacier', 'golem', 'lines'], ['The Great Razorback', 'plainsboar', 'charge'],
  ['Gobbo the Enormous', 'goblinbrute', 'ring'], ['The Iron Colossus', 'wargolem', 'lines'],
];
for (const zone of LANDS) {
  const [name, which, third] = zone.boss;
  WORLD_BOSSES.push([name, zone.mobs[which][0], third]);
}
const THIRD_MOVE = {
  ring: move('ring', 'Shockwave', { inner: 5, r: 14 }), cone: move('cone', 'Great Sweep', { r: 12, half: 0.8 }),
  charge: move('charge', 'Stampede', { width: 4.5 }), lines: move('lines', 'Upheaval', { width: 2.6 }),
};

ZONE_NAMES.forEach((name, n) => {
  const tile = TILES.find(t => t.name === name), hi = Math.min(MAX_LEVEL, WORLD[n].hi), lo = WORLD[n].lo;
  const level = Math.round((lo + hi) / 2), [boss, type, third] = WORLD_BOSSES[n];
  CHAMPION_MOVES[boss] = [move('slam', 'Earthshaker', { r: 8 }), move('drops', 'Sky Fall', { count: 6, r: 3 }), THIRD_MOVE[third]];
  // they wait out of sight until their day comes
  for (let i = 0; i < HORDE_SIZE; i++) SPAWNS.push([ZONE_MOBS[n][i % 3], level, 0, tile.z, { event: 'horde', zone: tile.id, deadT: Infinity }]);
  SPAWNS.push([type, hi, 0, tile.z, { event: 'boss', zone: tile.id, champion: boss, tough: BOSS_TOUGH, deadT: Infinity }]);
});

const between2 = ([lo, hi]) => lo + Math.random() * (hi - lo);

// Open ground inside the zone, a short walk from `near`.
function eventSite(zone, near) {
  for (let i = 0; i < 60; i++) {
    const a = Math.random() * Math.PI * 2, x = near.x + Math.cos(a) * 30, z = near.z + Math.sin(a) * 30;
    if (tileAt(x, z)?.id === zone && tileAt(x + 10, z)?.id === zone && tileAt(x - 10, z)?.id === zone && !nearLandmark(x, z, 6)) return { x, z };
  }
  return { x: near.x, z: near.z };
}

// Brings an event's creatures into the world. Returns what is now going on.
function startEvent(monsters, zone, near, kind = Math.random() < 0.5 ? 'horde' : 'boss') {
  const site = eventSite(zone, near), crew = monsters.filter(m => m.event === kind && m.zone === zone);
  crew.forEach((m, i) => {
    const r = kind === 'horde' ? 2 + Math.sqrt(i) * 1.6 : 0, a = i * 2.4;
    const at = clampToWorld(site.x + Math.cos(a) * r, site.z + Math.sin(a) * r);
    Object.assign(m, { ...at, homeX: at.x, homeZ: at.z, deadT: 0, hp: m.fullHp, maxHp: m.fullHp, angry: false, fight: null, dash: null, shell: 0, pack: kind === 'horde' ? 'horde-' + zone : undefined });
    m.threat?.clear();
  });
  const boss = kind === 'boss' ? crew[0]?.champion : null;
  return { kind, zone, x: site.x, z: site.z, left: EVENT_TIMES.stays, heroes: new Set(), title: boss || 'A horde', boss };
}
