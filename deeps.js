// The later dungeons: the Ember Foundry (level 60, off the Ironworks Road), the Hollow Cathedral (level 80, under
// Chapelyard Hill), the Starless Vault (level 100, off the Hollow Throne) and the Tomb of the Sun King (level 120,
// in the Tomb of Sands). Both are laid out like the Belfry, three round halls and broad bridges, and their bosses
// fight through belfry.js. No graphics, so the server can use it too.
'use strict';

const DEEP_ATTACKS = {
  smith: ['slam', 'line', 'quake', 'cone', 'cross', 'drops'],
  furnace: ['donut', 'pools', 'cross', 'lash', 'slam', 'pools'],
  magnate: ['brand', 'drops', 'line', 'stack', 'rings', 'cone'],
  choir: ['rings', 'stack', 'drops', 'cone', 'rings', 'donut'],
  confessor: ['lash', 'brand', 'quake', 'cross', 'donut', 'cone'],
  saint: ['cone', 'rings', 'drops', 'cross', 'stack', 'pools'],
  // the last two dungeons turn over faster, with more floor waves to jump
  maw: ['slam', 'quake', 'cone', 'donut', 'line', 'quake', 'pools'],
  seer: ['rings', 'brand', 'drops', 'quake', 'stack', 'cross', 'cone'],
  tyrant: ['cross', 'quake', 'lash', 'donut', 'brand', 'rings', 'stack'],
  scarab: ['line', 'quake', 'cone', 'pools', 'slam', 'lash', 'drops'],
  vizier: ['brand', 'rings', 'quake', 'stack', 'drops', 'donut', 'cross'],
  pharaoh: ['cone', 'quake', 'rings', 'cross', 'stack', 'brand', 'donut'],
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
  maw: [['pulse', 'THE MAW OPENS! Out, then in, then out again.'],
    ['avalanche', 'THE VOID RUSHES IN! Stand in the gap in each wave.'],
    ['collapse', 'THE VAULT IS BREAKING! Get away from the edge.']],
  seer: [['echoes', 'FALSE STARS! Put out every one before they fall.'],
    ['quarters', 'THE SKY TURNS! Quarters of the floor burn by turns. Step across.'],
    ['whiteout', 'THE LAST LIGHT! Reach a circle of starlight!']],
  tyrant: [['shackles', 'GRAVITY CHAINS! Run apart until the chain snaps.'],
    ['anvils', 'FALLING CROWNS! Every circle needs someone standing in it.'],
    ['gaze', 'THE UNBLINKING EYE! Keep ahead of it.']],
  scarab: [['lanes', 'THE SWARM! Rows of sand erupt in turn. Stand between them.'],
    ['tomb', 'WRAPPED! Break your friend out before the sand closes.'],
    ['tolls', 'SANDSHOCK! Slip through the gap in each ring, or dodge through it.']],
  vizier: [['echoes', 'CANOPIC JARS! Break them all before they open.'],
    ['shackles', 'SERPENT BONDS! Run apart until the chain snaps.'],
    ['quarters', 'THE FOUR WINDS! Quarters of the floor burn by turns.']],
  pharaoh: [['haven', 'THE SUN DESCENDS! Get into the shade!'],
    ['gaze', 'THE EYE OF RA! Keep ahead of the beam.'],
    ['pulse', 'THE SUN BEATS! Out, then in, then out again.']],
};

for (const d of END_DEEPS) {
  Object.assign(DEEP_ATTACKS, d.fillers);
  Object.assign(DEEP_GREAT, d.great);
}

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
  {
    id: 'vault', name: 'The Starless Vault', x: 15000, level: 100, door: 'Hollow Throne', biome: 4, mood: 9, ground: 0x14182e, around: 0x03040c, checks: 17,
    theme: { style: 'abyss', impact: 0x40e0ff, lump: 0x2a3860, safeBase: { color: 0x1080b0, hot: 0xd0fbff }, ice: [0x40d0ff, 0xd0fbff], door: [0x40e0ff, 0x0a3a5a], pool: 'frost',
      shut: 'The vault seals behind you!', brand: 'Void-marked! Carry it away from the others.', stack: 'A star falls on one of you. Stand together!', silenced: 'The false stars gutter out.',
      floor: { base: '#141a30', stones: ['#1c2442', '#222c50', '#182038'], line: '#060912', inlay: '#5ae8ff', glow: '#2ab0ff' }, wall: 0x2c3660, cap: 0x5ac8e8, fire: 0x60e8ff, deep: 0x102a70 },
    rooms: [['maw', 'The Hungering Deep', 'voidmaw'], ['seer', 'The Orrery', 'starseer'], ['tyrant', 'The Sunken Throne', 'nulltyrant']],
    monsters: {
      voidmaw: { name: 'The Voidmaw', boss: 'maw', body: 'golem', model: 'Big_Yeti', hp: 16500, dmg: 34, harder: 1.5, xp: 2600, speed: 3.2, chase: 5, aggro: 0, color: 0x1a3a6a, size: 3.5 },
      starseer: { name: 'Seer Ilvane', boss: 'seer', body: 'wisp', hp: 13500, dmg: 28, harder: 1.5, xp: 2800, speed: 3.4, chase: 4.8, aggro: 0, color: 0x80f0ff, size: 3.4 },
      nulltyrant: { name: 'The Null Tyrant', boss: 'tyrant', body: 'golem', model: 'Big_Orc_Skull', hp: 19000, dmg: 35, harder: 1.5, xp: 3400, speed: 3.1, chase: 4.8, aggro: 0, color: 0x28406a, size: 3.7 },
      falsestar: { name: 'False Star', body: 'wisp', ranged: true, hp: 1300, dmg: 8, xp: 60, speed: 2.4, chase: 3, aggro: 0, color: 0x9af8ff, size: 1.6 },
      voidwalker: { name: 'Void Walker', body: 'golem', model: 'Big_Orc_Skull', melee: true, hp: 2100, dmg: 21, xp: 260, speed: 3, chase: 5.4, aggro: 11, color: 0x24346a, size: 1.7, moves: [
        { name: 'Rift Slam', shape: 'circle', reach: 5, warn: 1.5, share: 0.36, r: 5 },
        { name: 'Undertow', shape: 'circle', reach: 6, warn: 1.5, share: 0.32, r: 7, low: true },
        { name: 'Null Lance', shape: 'line', reach: 12, warn: 1.2, share: 0.32, width: 2.6 }] },
      stargazer: { name: 'Stargazer', body: 'wisp', ranged: true, hp: 1200, dmg: 16, xp: 200, speed: 3.4, chase: 5.6, aggro: 11, color: 0x60d8ff, size: 1.4, moves: [
        { name: 'Collapsing Star', shape: 'donut', reach: 9, warn: 1.7, share: 0.34, r: 9, inner: 3.5 },
        { name: 'Starfall', shape: 'circle', reach: 5, warn: 1.4, share: 0.32, r: 4 }] },
    },
    wraps: { seer: ['falsestar', 4] },
    trash: ['voidwalker', 'stargazer'],
    quest: 'tyrant',
  },
  {
    id: 'suntomb', name: 'The Tomb of the Sun King', x: 18000, level: 120, door: 'Tomb of Sands', biome: 5, mood: 10, ground: 0x6a4a1c, around: 0x1e1204, checks: 19,
    theme: { style: 'tomb', impact: 0xffd040, lump: 0x9a7a40, safeBase: { color: 0x108a8a, hot: 0xc8fff0 }, ice: [0xffc020, 0xfff0a0], door: [0xffd040, 0x7a4a0a], pool: 'fire',
      shut: 'The great stone slides shut behind you!', brand: 'The sun marks you! Carry it away from the others.', stack: 'One is chosen. Stand with them!', silenced: 'The jars crumble to dust.',
      floor: { base: '#8a6a34', stones: ['#a8864a', '#b49254', '#987840'], line: '#3a2a0c', inlay: '#ffe070', glow: '#20d0c0' }, wall: 0xb89458, cap: 0xffd860, fire: 0xffb830, deep: 0x8a5a10 },
    rooms: [['scarab', 'The Scarab Pit', 'khepra'], ['vizier', 'The Hall of Jars', 'vizier'], ['pharaoh', 'The Sun Chamber', 'sunking']],
    monsters: {
      khepra: { name: 'Khepra the Devourer', boss: 'scarab', body: 'beetle', hp: 17500, dmg: 35, harder: 1.5, xp: 3600, speed: 3.4, chase: 5, aggro: 0, color: 0x1a8a7a, size: 3.9 },
      vizier: { name: 'Vizier Ammun', boss: 'vizier', body: 'goblin', model: 'Big_Tribal', hp: 14500, dmg: 29, harder: 1.5, xp: 3800, speed: 3.4, chase: 5, aggro: 0, color: 0x2a6ac8, size: 3.2 },
      sunking: { name: 'Akhet, the Sun King', boss: 'pharaoh', body: 'golem', model: 'Big_Orc_Skull', hp: 21000, dmg: 36, harder: 1.5, xp: 4600, speed: 3.1, chase: 4.8, aggro: 0, color: 0xf0b830, size: 3.8 },
      sandtomb: { name: 'Sand Coffin', body: 'golem', still: true, hp: 1100, dmg: 0, xp: 20, speed: 0, chase: 0, aggro: 0, color: 0xe8c070, size: 1.5 },
      canopic: { name: 'Canopic Jar', body: 'jelly', still: true, hp: 1300, dmg: 0, xp: 40, speed: 0, chase: 0, aggro: 0, color: 0x30b8a8, size: 1.4 },
      anubite: { name: 'Jackal Guard', body: 'golem', model: 'Big_Orc_Skull', melee: true, hp: 2100, dmg: 21, xp: 340, speed: 3, chase: 5.4, aggro: 11, color: 0x2a2430, size: 1.75, moves: [
        { name: 'Khopesh Sweep', shape: 'cone', reach: 6, warn: 1.3, share: 0.34, r: 7, half: 1 },
        { name: 'Sand Wave', shape: 'circle', reach: 6, warn: 1.5, share: 0.32, r: 7, low: true },
        { name: 'Charge of the Jackal', shape: 'line', reach: 12, warn: 1.2, share: 0.32, width: 2.6 }] },
      sunpriest: { name: 'Sun Priest', body: 'goblin', cloth: 0xe8e0c8, ranged: true, hp: 1200, dmg: 16, xp: 260, speed: 3.4, chase: 5.6, aggro: 11, color: 0xc88a40, size: 1.35, moves: [
        { name: 'Sun Flare', shape: 'donut', reach: 9, warn: 1.7, share: 0.34, r: 9, inner: 3.5 },
        { name: 'Scorch', shape: 'circle', reach: 5, warn: 1.4, share: 0.32, r: 4 }] },
    },
    wraps: { scarab: ['sandtomb', 1], vizier: ['canopic', 4] },
    trash: ['anubite', 'sunpriest'],
    quest: 'pharaoh',
  },
  ...END_DEEPS,
];

{
  let door = 0;
  for (const d of DEEPS) {
    const tile = { id: d.id, name: d.name, x: d.x, z: 0, size: 170, levels: null, dungeon: true, halls: true, mood: d.mood, biome: d.biome, ground: d.ground, around: d.around };
    TILES.push(tile);
    const halls = DUNGEON_HALLS[d.id] = makeHalls(d.x, HALL_PLANS[d.id]);
    BELFRY_WALLS.push(...halls.walls);
    Object.assign(MONSTERS, d.monsters);
    d.rooms.forEach(([kind, name, boss], n) => {
      const room = Object.assign(halls.rooms[n], { name, theme: d.theme, last: n === 2 });
      BELL_ROOMS[kind] = room;
      BOSS_ROOMS[kind] = room;
      FILLER[kind] = DEEP_ATTACKS[kind];
      BIG[kind] = DEEP_GREAT[kind];
      SPAWNS.push([boss, d.level, room.x, room.z - 8]);
      const wrap = d.wraps[kind];
      if (wrap) for (let i = 0; i < wrap[1]; i++) SPAWNS.push([wrap[0], d.level, room.x + i * 4 - 4, room.z, { summon: kind, deadT: Infinity }]);
    });
    // swarms on the bridges, on the way to each hall
    [[0, 0.3, 0], [0, 0.72, 1], [1, 0.5, 0], [2, 0.5, 1]].forEach(([n, share, lead], i) => {
      const road = halls.approaches[n], spot = road.spot(share);
      const pack = { id: 600 + door * 10 + i, x: spot.x, z: spot.z, path: true, before: d.rooms[n][0], from: road.spot(Math.max(0, share - 9 / road.length)) };
      PACKS.push(pack);
      [[d.trash[lead], -3.5, 0], [d.trash[1 - lead], 3.5, -1], [d.trash[1], 0, -3]].forEach(([type, dx, dz]) =>
        SPAWNS.push([type, d.level, pack.x + dx, pack.z + dz, { pack: pack.id }]));
    });
    [1, 2].forEach(n => { const road = halls.approaches[n]; CHECKPOINTS.push({ id: d.checks + n - 1, ...road.spot(5 / road.length) }); });
    const zone = TILES.find(t => t.name === d.door), at = { x: -22, z: zone.z + 8 };
    for (let i = FOREST_TREES.length - 1; i >= 0; i--) if (Math.hypot(FOREST_TREES[i].x - at.x, FOREST_TREES[i].z - at.z) < 9) FOREST_TREES.splice(i, 1);
    const start = halls.start;
    PORTALS.push(
      { id: d.id + '-in', area: zone.id, role: 'portal', name: d.name, title: 'Dungeon', ...at, to: d.id, at: start },
      { id: d.id + '-out', area: d.id, role: 'portal', name: 'Way out', title: zone.name, x: d.x, z: 138, to: zone.id, at: { x: at.x, z: at.z + 4 } },
    );
    DUNGEONS[d.id] = { id: d.id, name: d.name, level: d.level, start, halls: true, theme: d.theme, quest: d.quest,
      order: d.rooms.map(r => r[0]),
      gather: Object.fromEntries(d.rooms.map(([kind], n) => [kind, halls.rooms[n].gather])) };
    door++;
  }
}

// ---- the way home ----
// When a dungeon's last boss is dead two doorways open where it stood: the left one back to the door you came in
// by, the right one to town. Going through either leaves your bot group behind.
for (const dungeon of Object.values(DUNGEONS)) {
  const last = dungeon.order[dungeon.order.length - 1];
  const spawn = SPAWNS.find(([type]) => MONSTERS[type].boss === last), out = PORTALS.find(k => k.area === dungeon.id && !DUNGEONS[k.to]);
  if (!spawn || !out) continue;
  const [, , x, z] = spawn, shared = { area: dungeon.id, role: 'portal', exit: last, z };
  PORTALS.push(
    { ...shared, id: dungeon.id + '-home', name: 'Back to the entrance', title: out.title, x: x - 5, to: out.to, at: out.at },
    { ...shared, id: dungeon.id + '-town', name: 'To town', title: 'Town', x: x + 5, to: 'town', at: SPAWN_POINT },
  );
}
// Each dungeon's quest is given and handed in by someone who waits beside its door.
for (const [id, kind, name, title] of [['hive', 'hunter', 'Tamsin', 'Beekeeper'], ['belfry', 'priest', 'Orla', 'Bell Sexton'],
  ['foundry', 'smith', 'Dell', 'Old Foreman'], ['cathedral', 'healer', 'Sister Maud', 'Last of the Choir'],
  ['vault', 'wizard', 'Quill', 'Star Reader'], ['suntomb', 'rogue', 'Ama', 'Tomb Digger'], ...END_DEEPS.map(d => [d.id, ...d.keeper])]) {
  const door = PORTALS.find(k => k.id === id + '-in');
  const keeper = { id: 'keeper-' + id, kind, name, title, role: 'quest', area: door.area, x: door.x - Math.sign(door.x) * 6, z: door.z + 2 };
  NPCS.push(keeper);
  // nothing ordinary lives close enough to jump on someone who stops to talk
  for (let i = SPAWNS.length - 1; i >= 0; i--) {
    const [type, , x, z] = SPAWNS[i];
    if (!MONSTERS[type].boss && !MONSTERS[type].champion && Math.hypot(x - keeper.x, z - keeper.z) < 11) SPAWNS.splice(i, 1);
  }
}
const portalOpen = (k, monsters) => !k.exit || !monsters.some(m => m.def.boss === k.exit && m.deadT <= 0);
