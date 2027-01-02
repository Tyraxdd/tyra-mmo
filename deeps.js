// The two later dungeons: the Ember Foundry (level 60, off the Ironworks Road) and the Hollow Cathedral (level 80,
// under Chapelyard Hill). Both are laid out like the Belfry, three round halls and broad bridges, and their bosses
// fight through belfry.js. No graphics, so the server can use it too.
'use strict';

const DEEP_ATTACKS = {
  smith: ['slam', 'line', 'quake', 'cone', 'cross', 'drops'],
  furnace: ['donut', 'pools', 'cross', 'lash', 'slam', 'pools'],
  magnate: ['brand', 'drops', 'line', 'stack', 'rings', 'cone'],
  choir: ['rings', 'stack', 'drops', 'cone', 'rings', 'donut'],
  confessor: ['lash', 'brand', 'quake', 'cross', 'donut', 'cone'],
  saint: ['cone', 'rings', 'drops', 'cross', 'stack', 'pools'],
};
// The three great attacks of each boss, at three quarters, half and a quarter of its health: [mechanic, what is shouted].
// `lanes`, `quarters` and `pulse` are only found down here.
const DEEP_GREAT = {
  smith: [['anvils', 'HAMMERFALL! Every circle needs someone standing in it.'],
    ['lanes', 'THE BELLOWS! Rows of floor go up in turn. Stand between them.'],
    ['tolls', 'ANVIL RING! Slip through the gap in each shockwave, or dodge through it.']],
  furnace: [['haven', 'BLAST FURNACE! Get to a cooling vent!'],
    ['avalanche', 'MOLTEN TIDE! Stand in the gap in each wall of fire.'],
    ['collapse', 'THE FLOOR IS MELTING! Get away from the edge.']],
  magnate: [['echoes', 'POWDER KEGS! Break them all before the fuses burn down.'],
    ['shackles', 'MAGNET CHAINS! Run apart until the chain snaps.'],
    ['gaze', 'THE CUTTING BEAM! Keep ahead of it.']],
  choir: [['tolls', 'THE HYMN! Slip through the gap in each verse, or dodge through it.'],
    ['echoes', 'THE CHOIR STANDS! Silence every voice before the last note.'],
    ['whiteout', 'THE CRESCENDO! Reach a circle of candlelight!']],
  confessor: [['tomb', 'CONFESSION! Break your friend out of the cage before it closes.'],
    ['quarters', 'JUDGEMENT! Quarters of the floor burn by turns. Step across.'],
    ['shackles', 'PENANCE CHAINS! Run apart until the chain snaps.']],
  saint: [['pulse', 'THE HOLLOW HEART! Out, then in, then out again.'],
    ['gaze', 'THE BROKEN HALO! Keep ahead of the sweeping light.'],
    ['collapse', 'THE NAVE IS FALLING! Get away from the edge.']],
};

// `wraps` are the creatures that a great attack calls in: [type, how many].
const DEEPS = [
  {
    id: 'foundry', name: 'The Ember Foundry', x: 9000, level: 60, door: 'Ironworks Road', biome: 2, mood: 7, ground: 0x3a2018, around: 0x140804, checks: 13,
    theme: { impact: 0xff8a20, lump: 0x5a3a30, safeBase: { color: 0xd8400f, hot: 0xffe0a0 }, ice: [0xff7a1a, 0xffd060], door: [0xff8a2a, 0x8a2a0a], pool: 'fire',
      shut: 'The furnace doors slam behind you!', brand: 'Slag brand! Carry it away from the others.', stack: 'A marked one! Stack on them!', silenced: 'The fuses go cold.',
      floor: { base: '#3a2c2a', stones: ['#4a3834', '#55403a', '#443230'], line: '#1c100e', inlay: '#ff8a2a', glow: '#ff5a10' }, wall: 0x5a4642, cap: 0xb8642a, fire: 0xff7a1a, deep: 0xff4a08 },
    rooms: [['smith', 'The Hammer Floor', 'forgehand'], ['furnace', 'The Furnace Pit', 'furnaceheart'], ['magnate', "The Magnate's Vault", 'magnate']],
    monsters: {
      forgehand: { name: 'Forgehand Brakk', boss: 'smith', body: 'golem', model: 'Big_Orc_Skull', hp: 11400, dmg: 33, harder: 1.5, xp: 900, speed: 3.2, chase: 5, aggro: 0, color: 0xa8502a, size: 3.1 },
      furnaceheart: { name: 'The Furnace Heart', boss: 'furnace', body: 'golem', model: 'Flying_Goleling_Evolved', hp: 13200, dmg: 33, harder: 1.5, xp: 1000, speed: 3, chase: 4.8, aggro: 0, color: 0xff6a18, size: 3.4 },
      magnate: { name: 'Magnate Ratchet', boss: 'magnate', body: 'goblin', model: 'Big_Tribal', hp: 9200, dmg: 21, xp: 1200, speed: 3.4, chase: 5, aggro: 0, color: 0xd8a830, size: 3 },
      slagcage: { name: 'Slag Cage', body: 'golem', still: true, hp: 1100, dmg: 0, xp: 20, speed: 0, chase: 0, aggro: 0, color: 0xff9a4a, size: 1.5 },
      powderkeg: { name: 'Powder Keg', body: 'jelly', still: true, hp: 1300, dmg: 0, xp: 40, speed: 0, chase: 0, aggro: 0, color: 0x8a3018, size: 1.4 },
      slagbrute: { name: 'Slag Brute', body: 'golem', model: 'Big_Orc_Skull', melee: true, hp: 1983, dmg: 20, xp: 160, speed: 3, chase: 5.4, aggro: 11, color: 0xc8581a, size: 1.6, moves: [
        { name: 'Hammer Slam', shape: 'circle', reach: 5, warn: 1.6, share: 0.35, r: 4.5 },
        { name: 'Slag Sweep', shape: 'cone', reach: 6, warn: 1.4, share: 0.3, r: 7, half: 0.9 }] },
      sparker: { name: 'Goblin Sparker', body: 'goblin', cloth: 0x2a2a30, ranged: true, hp: 1108, dmg: 15, xp: 120, speed: 3.4, chase: 5.6, aggro: 11, color: 0xffa83a, size: 1.2, moves: [
        { name: 'Spark Line', shape: 'line', reach: 12, warn: 1.3, share: 0.3, width: 2.4 }] },
    },
    wraps: { magnate: ['powderkeg', 3] },
    trash: ['slagbrute', 'sparker'],
    quest: 'magnate',
  },
  {
    id: 'cathedral', name: 'The Hollow Cathedral', x: 12000, level: 80, door: 'Chapelyard Hill', biome: 4, mood: 8, ground: 0x2a2040, around: 0x0a0614, checks: 15,
    theme: { impact: 0xc080ff, lump: 0x6a5a80, safeBase: { color: 0x6a2ac0, hot: 0xe8d0ff }, ice: [0x9a5aff, 0xe8d0ff], door: [0xb070ff, 0x3a1a6a], pool: 'spore',
      shut: 'The great doors swing shut behind you!', brand: 'Branded! Carry it away from the others.', stack: 'One is chosen. Stand with them!', silenced: 'The choir falls silent.',
      floor: { base: '#3c3450', stones: ['#4c4262', '#55496e', '#453b5a'], line: '#1c1630', inlay: '#e8c878', glow: '#9a5aff' }, wall: 0x6a607c, cap: 0xd8c080, fire: 0xffd27a, deep: 0x5a20a0 },
    rooms: [['choir', 'The Choir Loft', 'choirmother'], ['confessor', 'The Confessional', 'confessor'], ['saint', 'The Hollow Nave', 'hollowsaint']],
    monsters: {
      choirmother: { name: 'The Choirmother', boss: 'choir', body: 'wisp', hp: 11400, dmg: 30, harder: 1.5, xp: 1400, speed: 3.2, chase: 4.8, aggro: 0, color: 0xe8c8ff, size: 3.4 },
      confessor: { name: 'The Confessor', boss: 'confessor', body: 'golem', model: 'Big_Orc_Skull', hp: 9000, dmg: 22, xp: 1500, speed: 3, chase: 4.8, aggro: 0, color: 0x5a3a8a, size: 3.3 },
      hollowsaint: { name: 'The Hollow Saint', boss: 'saint', body: 'golem', model: 'Big_Yeti', hp: 15000, dmg: 33, harder: 1.5, xp: 1800, speed: 3.1, chase: 4.8, aggro: 0, color: 0xe8d890, size: 3.4 },
      hymnal: { name: 'Lost Voice', body: 'wisp', ranged: true, hp: 1300, dmg: 8, xp: 40, speed: 2.4, chase: 3, aggro: 0, color: 0xff9ae0, size: 1.6 },
      penance: { name: 'Penance Cage', body: 'golem', still: true, hp: 1100, dmg: 0, xp: 20, speed: 0, chase: 0, aggro: 0, color: 0xc8a8ff, size: 1.5 },
      templar: { name: 'Hollow Templar', body: 'golem', model: 'Big_Orc_Skull', melee: true, hp: 1983, dmg: 20, xp: 200, speed: 3, chase: 5.4, aggro: 11, color: 0x8a7ab0, size: 1.7, moves: [
        { name: 'Great Cleave', shape: 'cone', reach: 6, warn: 1.4, share: 0.32, r: 7, half: 1 },
        { name: 'Crusade', shape: 'line', reach: 11, warn: 1.3, share: 0.3, width: 2.6 }] },
      chorister: { name: 'Chorister', body: 'wisp', ranged: true, hp: 1108, dmg: 15, xp: 150, speed: 3.4, chase: 5.6, aggro: 11, color: 0xffc8f0, size: 1.4, moves: [
        { name: 'Wail', shape: 'donut', reach: 9, warn: 1.8, share: 0.3, r: 9, inner: 3.5 },
        { name: 'Shriek', shape: 'circle', reach: 5, warn: 1.5, share: 0.3, r: 4 }] },
    },
    wraps: { choir: ['hymnal', 3], confessor: ['penance', 1] },
    trash: ['templar', 'chorister'],
    quest: 'saint',
  },
];

{
  const walls = [...BELFRY_WALLS];       // the Belfry's own, copied across for each
  let door = 0;
  for (const d of DEEPS) {
    const tile = { id: d.id, name: d.name, x: d.x, z: 0, size: 170, levels: null, dungeon: true, halls: true, mood: d.mood, biome: d.biome, ground: d.ground, around: d.around };
    TILES.push(tile);
    for (const [x1, z1, x2, z2] of walls) BELFRY_WALLS.push([x1 - BELFRY.x + d.x, z1, x2 - BELFRY.x + d.x, z2]);
    Object.assign(MONSTERS, d.monsters);
    d.rooms.forEach(([kind, name, boss], n) => {
      const like = BELL_ROOMS[['keeper', 'warden', 'wraith'][n]];
      const room = { ...like, x: d.x, name, theme: d.theme, last: n === 2 };
      BELL_ROOMS[kind] = room;
      BOSS_ROOMS[kind] = room;
      FILLER[kind] = DEEP_ATTACKS[kind];
      BIG[kind] = DEEP_GREAT[kind];
      SPAWNS.push([boss, d.level, room.x, room.z - 8]);
      const wrap = d.wraps[kind];
      if (wrap) for (let i = 0; i < wrap[1]; i++) SPAWNS.push([wrap[0], d.level, room.x + i * 4 - 4, room.z, { summon: kind, deadT: Infinity }]);
    });
    // swarms on the bridges, on the way to each hall
    [[116, 0, 0], [101, 0, 1], [22, 1, 0], [-58, 2, 1]].forEach(([z, n, lead], i) => {
      const pack = { id: 600 + door * 10 + i, x: d.x, z, path: true, before: d.rooms[n][0], from: { x: d.x, z: z + 9 } };
      PACKS.push(pack);
      [[d.trash[lead], -3.5, 0], [d.trash[1 - lead], 3.5, -1], [d.trash[1], 0, -3]].forEach(([type, dx, dz]) =>
        SPAWNS.push([type, d.level, pack.x + dx, z + dz, { pack: pack.id }]));
    });
    CHECKPOINTS.push({ id: d.checks, x: d.x, z: 27 }, { id: d.checks + 1, x: d.x, z: -52 });
    const zone = TILES.find(t => t.name === d.door), at = { x: -22, z: zone.z + 8 };
    for (let i = FOREST_TREES.length - 1; i >= 0; i--) if (Math.hypot(FOREST_TREES[i].x - at.x, FOREST_TREES[i].z - at.z) < 9) FOREST_TREES.splice(i, 1);
    const start = { x: d.x, z: BELFRY_START.z };
    PORTALS.push(
      { id: d.id + '-in', area: zone.id, role: 'portal', name: d.name, title: 'Dungeon', ...at, to: d.id, at: start },
      { id: d.id + '-out', area: d.id, role: 'portal', name: 'Way out', title: zone.name, x: d.x, z: 138, to: zone.id, at: { x: at.x, z: at.z + 4 } },
    );
    DUNGEONS[d.id] = { id: d.id, name: d.name, level: d.level, start, halls: true, theme: d.theme, quest: d.quest,
      order: d.rooms.map(r => r[0]),
      gather: Object.fromEntries(d.rooms.map(([kind], n) => [kind, { x: d.x, z: [100, 26, -53][n] }])) };
    door++;
  }
}
