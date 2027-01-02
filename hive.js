// The Hive: the first dungeon. Its layout and boss fights. No graphics, so the server can use it too.
'use strict';

const HIVE = { id: 'hive', name: 'The Hive', x: 3000, z: 0, size: 100, levels: null, dungeon: true, biome: 0, ground: 0xd99a2b, around: 0x3a2410 };
TILES.push(HIVE);
const HIVE_LEVEL = 25, HIVE_PLAYERS = 4;
// Bots are helpers, not carries: in the first dungeon they hit, heal and hold out for this much of what a player would.
const BOT_SOFT = { power: 0.65, healing: 0.65, health: 0.8 };
// In every dungeon bots get this much on top (the Hive's figures above included).
const BOT_BOOST = 1.15;
// ...and take this much of their player's health, power, healing and armor with them.
const BOT_SHARE = 0.6;

// ---- the maze ----
// Square cells laid over the hexagon. Rows run north (0) to south (8), columns west (0) to east (8).
const CELL = 18;
const cellAt = (r, c) => ({ r, c, x: HIVE.x + (c - 4) * CELL, z: (r - 4) * CELL });
const CELLS = [];
for (let r = 0; r <= 8; r++) for (let c = 0; c <= 8; c++) {
  const at = cellAt(r, c);
  if (Math.abs(at.x - HIVE.x) + CELL / 2 <= HIVE.size - (Math.abs(at.z) + CELL / 2) / Math.sqrt(3) - 2) CELLS.push(at);
}
const cellKey = (r, c) => r * 9 + c;
const cellMap = new Map(CELLS.map(k => [cellKey(k.r, k.c), k]));
const edgeKey = (a, b) => Math.min(cellKey(a.r, a.c), cellKey(b.r, b.c)) * 100 + Math.max(cellKey(a.r, a.c), cellKey(b.r, b.c));
const nextTo = k => [[-1, 0], [1, 0], [0, -1], [0, 1]].map(([dr, dc]) => k.c + dc >= 0 && k.c + dc <= 8 && cellMap.get(cellKey(k.r + dr, k.c + dc))).filter(Boolean);

// The boss rooms are three cells wide and two deep, with no walls inside.
const roomOf = k => k.c < 3 || k.c > 5 ? null : k.r <= 1 ? 'queen' : k.r === 4 || k.r === 5 ? 'charger' : null;
// The only ways in and out of the rooms. All that lies north is reached through Broodguard's room.
const ROOM_DOORS = [[[6, 4], [5, 4]], [[4, 4], [3, 4]], [[2, 4], [1, 4]]];
const ENTRY = cellAt(8, 4), SOUTH_DOOR = cellAt(6, 4), NORTH_DOOR = cellAt(3, 4), QUEEN_DOOR = cellAt(2, 4);

// The fewest cells from a to b through the passages given.
function cellPath(open, a, b) {
  const from = new Map([[cellKey(a.r, a.c), null]]), queue = [a];
  while (queue.length) {
    const k = queue.shift();
    if (k.r === b.r && k.c === b.c) {
      const path = [];
      for (let at = k; at; at = from.get(cellKey(at.r, at.c))) path.unshift(at);
      return path;
    }
    for (const n of nextTo(k)) if (!from.has(cellKey(n.r, n.c)) && open.has(edgeKey(k, n))) { from.set(cellKey(n.r, n.c), k); queue.push(n); }
  }
  return [a];
}
// One maze from a seed: winding passages, then some walls knocked through so there is more than one way.
function carve(seed) {
  seed = (seed * 2654435761) % 2147483647;      // spread small seeds apart
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const open = new Set(), seen = new Set();
  const sameHalf = (a, b) => !roomOf(a) && !roomOf(b) && (a.r >= 4) === (b.r >= 4);
  for (const start of [ENTRY, NORTH_DOOR]) {
    const stack = [cellMap.get(cellKey(start.r, start.c))];
    seen.add(cellKey(start.r, start.c));
    while (stack.length) {
      const k = stack[stack.length - 1], fresh = nextTo(k).filter(n => sameHalf(k, n) && !seen.has(cellKey(n.r, n.c)));
      if (!fresh.length) { stack.pop(); continue; }
      const n = fresh[(rand() * fresh.length) | 0];
      open.add(edgeKey(k, n)); seen.add(cellKey(n.r, n.c)); stack.push(n);
    }
  }
  for (const k of CELLS) for (const n of nextTo(k)) {
    if (cellKey(n.r, n.c) <= cellKey(k.r, k.c)) continue;
    if (roomOf(k) && roomOf(k) === roomOf(n)) open.add(edgeKey(k, n));
    else if (sameHalf(k, n) && !open.has(edgeKey(k, n)) && rand() < 0.12) open.add(edgeKey(k, n));
  }
  for (const [a, b] of ROOM_DOORS) open.add(edgeKey(cellAt(...a), cellAt(...b)));
  return { open, south: cellPath(open, ENTRY, SOUTH_DOOR), north: cellPath(open, NORTH_DOOR, QUEEN_DOOR) };
}
// Always the same maze: the first one whose two routes to the bosses are long enough.
const MAZE = (() => {
  let best = null;
  for (let seed = 7; seed < 1500; seed += 3) {
    const maze = carve(seed);
    maze.off = Math.abs(maze.south.length - 15) + Math.abs(maze.north.length - 12);
    if (!best || maze.off < best.off) best = maze;
  }
  return best;
})();

const HIVE_START = { x: ENTRY.x, z: ENTRY.z };
// Honeycomb walls as straight pieces [x1, z1, x2, z2]: every cell side with no passage through it.
const WALL_R = 1.1;
const WALLS = [];
for (const k of CELLS) {
  for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
    const n = k.c + dc >= 0 && k.c + dc <= 8 && cellMap.get(cellKey(k.r + dr, k.c + dc));
    if (n && (MAZE.open.has(edgeKey(k, n)) || cellKey(n.r, n.c) < cellKey(k.r, k.c))) continue;
    const x = k.x + dc * CELL / 2, z = k.z + dr * CELL / 2, h = CELL / 2;
    WALLS.push(dr ? [x - h, z, x + h, z] : [x, z - h, x, z + h]);
  }
}
// The way on north is sealed while Broodguard lives, and the way in shuts behind you once the fight is on.
const GATE = [HIVE.x - CELL / 2, -CELL / 2, HIVE.x + CELL / 2, -CELL / 2];
const ENTRY_GATE = [HIVE.x - CELL / 2, CELL * 1.5, HIVE.x + CELL / 2, CELL * 1.5];
// 0: both ways open. 1: north sealed. 2: both sealed.
// This is asked for every step anything takes, so it looks only at the bosses, found once among thousands of monsters.
const BOSSES = new WeakMap();
function bossesOf(monsters) {
  let found = BOSSES.get(monsters);
  if (!found || found.of !== monsters.length) BOSSES.set(monsters, found = { of: monsters.length, list: monsters.filter(m => m.def.boss) });
  return found.list;
}
const sealedBy = monsters => {
  const bosses = bossesOf(monsters), boss = bosses.find(m => m.def.boss === 'charger');
  return { hive: !boss || boss.deadT > 0 ? 0 : boss.fight?.shut ? 2 : 1, gates: belfryGates(bosses) };
};
// the walls that never move, and whichever doors are shut just now
let fixed = null;
const fixedWalls = () => fixed ||= [...WALLS, ...BELFRY_WALLS];      // belfry.js adds its own after this file is read
function doorsNow(sealed) {
  if (!sealed) return [];
  return sealed.hive === 2 ? [...sealed.gates, GATE, ENTRY_GATE] : sealed.hive ? [...sealed.gates, GATE] : sealed.gates;
}
// Reaching one moves your revival point there.
const halfway = MAZE.south[MAZE.south.length >> 1];
const CHECKPOINTS = [halfway, SOUTH_DOOR, NORTH_DOOR, QUEEN_DOOR].map((k, i) => ({ id: i + 1, x: k.x, z: k.z }));
// Where you walk in and out. `to` and `at` work like the zone gates, but you press F.
const gateZone = TILES.find(t => { const [lo, hi] = (t.levels || '0-0').split('-').map(Number); return lo <= 20 && 20 <= hi; });
const GATE_AT = { x: 18, z: gateZone.z + 6 };
const PORTALS = [
  { id: 'hive-in', area: gateZone.id, role: 'portal', name: 'The Hive', title: 'Dungeon', ...GATE_AT, to: 'hive', at: HIVE_START },
  { id: 'hive-out', area: 'hive', role: 'portal', name: 'Way out', title: gateZone.name, x: HIVE.x, z: ENTRY.z + 6, to: gateZone.id, at: { x: GATE_AT.x, z: GATE_AT.z + 4 } },
];

// ---- bosses ----
// Health is written for a group of four; smaller groups get a smaller boss.
Object.assign(MONSTERS, {
  broodguard: { name: 'Broodguard', boss: 'charger', bee: true, hp: 7700, dmg: 6, xp: 130, speed: 3.4, chase: 5, aggro: 0, color: 0xffc62e, size: 2.6 },
  workerbee: { name: 'Worker Bee', bee: true, hp: 467, dmg: 6, xp: 30, speed: 3.4, chase: 5.6, aggro: 9, color: 0xffd545, size: 1.15 },
  soldierbee: { name: 'Soldier Bee', bee: true, hp: 1283, dmg: 9, xp: 70, speed: 3, chase: 5.2, aggro: 9, color: 0xe07a14, size: 1.75 },
  queen: { name: 'Queen Bee', boss: 'queen', bee: true, hp: 7000, dmg: 8, xp: 320, speed: 3, chase: 4.6, aggro: 0, color: 0xffb01e, size: 2.7 },
});
// A boss fights only those inside its room, and starts over when the room is empty.
const BOSS_ROOMS = {
  charger: { x: HIVE.x, z: 9, south: 27, north: -9, half: 27 },
  queen: { x: HIVE.x, z: -63, south: -45, north: -81, half: 27 },
};
for (const [type, boss] of [['broodguard', 'charger'], ['queen', 'queen']]) SPAWNS.push([type, HIVE_LEVEL, BOSS_ROOMS[boss].x, BOSS_ROOMS[boss].z]);
// Helpers a boss calls in. They wait unseen until then.
for (const boss of ['charger', 'queen']) {
  for (const dx of [-7, 0, 7]) SPAWNS.push(['workerbee', HIVE_LEVEL, HIVE.x + dx, BOSS_ROOMS[boss].z - 8, { summon: boss, deadT: Infinity }]);
}
const inRoom = (boss, e) => { const room = BOSS_ROOMS[boss]; if (room.r) return inBell(boss, e); return Math.abs(e.x - room.x) < room.half && e.z < room.south && e.z > room.north; };
// Well clear of the way in: the doors only shut once everyone is this far.
const pastDoor = (boss, e) => {
  const room = BOSS_ROOMS[boss], door = room.doorIn;
  return inRoom(boss, e) && (door ? (e.x - door.x) * door.dx + (e.z - door.z) * door.dz > 1.5 : e.z < room.south - 1.5);
};

// The swarms. Those with `path` stand on the way to a boss, in order; the others guard side passages.
// `from` is where a group waits before taking them on.
const PACKS = [];
{
  const taken = new Set([ENTRY, ...CHECKPOINTS.map(mark => CELLS.find(k => k.x === mark.x && k.z === mark.z))].map(k => cellKey(k.r, k.c)));
  const add = (k, extra) => { taken.add(cellKey(k.r, k.c)); PACKS.push({ id: PACKS.length, x: k.x, z: k.z, ...extra }); };
  for (const [route, before] of [[MAZE.south, 'charger'], [MAZE.north, 'queen']]) {
    route.forEach((k, i) => { if (i && !taken.has(cellKey(k.r, k.c))) add(k, { path: true, before, from: { x: route[i - 1].x, z: route[i - 1].z } }); });
  }
  let side = 0;
  for (const k of CELLS) if (!roomOf(k) && !taken.has(cellKey(k.r, k.c)) && side++ % 3 !== 2) add(k, { before: k.r >= 4 ? 'charger' : 'queen' });
}
for (const pack of PACKS) {
  // every third swarm has a soldier, and every other one a bee that spits from range
  const kinds = [pack.id % 3 === 2 ? 'soldierbee' : 'workerbee', 'workerbee', 'workerbee', 'workerbee'];
  [[-1.6, 0.3], [1.6, 0.5], [0, -1.6], [0, 1.9]].forEach(([dx, dz], i) =>
    SPAWNS.push([kinds[i], HIVE_LEVEL, pack.x + dx, pack.z + dz, { pack: pack.id, ...(i === 2 && pack.id % 2 ? { ranged: true } : {}) }]));
}

// ---- getting about ----
const cellOf = p => cellMap.get(cellKey(Math.round(p.z / CELL) + 4, Math.round((p.x - HIVE.x) / CELL) + 4))
  || CELLS.reduce((a, b) => Math.hypot(b.x - p.x, b.z - p.z) < Math.hypot(a.x - p.x, a.z - p.z) ? b : a);
// Room enough to walk straight from a to b, not just to see it.
function clearWay(a, b, sealed) {
  const d = Math.hypot(b.x - a.x, b.z - a.z) || 1, nx = -(b.z - a.z) / d * 1.2, nz = (b.x - a.x) / d * 1.2;
  return [-1, 0, 1].every(s => !crossesWall({ x: a.x + nx * s, z: a.z + nz * s }, { x: b.x + nx * s, z: b.z + nz * s }, sealed));
}
// Where to walk on the way from a to b: straight there, or the furthest point of the route in reach.
function hiveRoute(from, to, sealed) {
  if (from.x > (HIVE.x + BELFRY.x) / 2) return belfryRoute(from, to, sealed);
  const a = cellOf(from), b = cellOf(to);
  if ((a === b && !crossesWall(from, to, sealed)) || clearWay(from, to, sealed)) return to;
  const shut = [edgeKey(cellAt(3, 4), cellAt(4, 4)), edgeKey(cellAt(5, 4), cellAt(6, 4))].slice(0, sealed?.hive || 0);
  const open = shut.length ? new Set([...MAZE.open].filter(e => !shut.includes(e))) : MAZE.open;
  const path = cellPath(open, a, b), points = [];
  for (let i = 1; i < path.length; i++) points.push({ x: (path[i - 1].x + path[i].x) / 2, z: (path[i - 1].z + path[i].z) / 2 }, path[i]);
  points.push(to);
  for (let i = points.length - 1; i >= 0; i--) if (clearWay(from, points[i], sealed)) return points[i];
  return Math.hypot(a.x - from.x, a.z - from.z) > 1 ? a : points[0];
}
// Does the straight line from a to b pass through a wall?
function crossesWall(a, b, sealed) {
  // a wall can only be crossed if it reaches into the box the line lies in: most are nowhere near
  const west = Math.min(a.x, b.x), east = Math.max(a.x, b.x), north = Math.min(a.z, b.z), south = Math.max(a.z, b.z);
  const side = (px, pz, qx, qz, rx, rz) => (qx - px) * (rz - pz) - (qz - pz) * (rx - px);
  const crosses = ([x1, z1, x2, z2]) => !((x1 < west && x2 < west) || (x1 > east && x2 > east) || (z1 < north && z2 < north) || (z1 > south && z2 > south))
    && side(a.x, a.z, b.x, b.z, x1, z1) * side(a.x, a.z, b.x, b.z, x2, z2) < 0
    && side(x1, z1, x2, z2, a.x, a.z) * side(x1, z1, x2, z2, b.x, b.z) < 0;
  return fixedWalls().some(crosses) || doorsNow(sealed).some(crosses);
}
// The closest point on the line from a to b, and how far along it is (0 to 1).
function onSegment(a, b, p) {
  const dx = b.x - a.x, dz = b.z - a.z, k = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
  return { x: a.x + dx * k, z: a.z + dz * k, k };
}
function pushFromWalls(p, sealed) {
  for (const walls of [fixedWalls(), doorsNow(sealed)]) for (const [x1, z1, x2, z2] of walls) {
    if ((x1 < p.x - WALL_R && x2 < p.x - WALL_R) || (x1 > p.x + WALL_R && x2 > p.x + WALL_R)
      || (z1 < p.z - WALL_R && z2 < p.z - WALL_R) || (z1 > p.z + WALL_R && z2 > p.z + WALL_R)) continue;
    const near = onSegment({ x: x1, z: z1 }, { x: x2, z: z2 }, p), dx = p.x - near.x, dz = p.z - near.z, d = Math.hypot(dx, dz);
    if (d < WALL_R && d > 1e-6) { p.x = near.x + dx / d * WALL_R; p.z = near.z + dz / d * WALL_R; }
  }
}

// A ring of stingers: marked lanes, then stingers flying down them.
// The attacks each boss goes through, in order, and how long it pauses between them.
const ORDER = { charger: ['stings', 'line', 'slam', 'bomb', 'line'], queen: ['rings', 'donut', 'drops', 'slam', 'bomb'] };
const PAUSE = 3.5;
// When each boss calls helpers, as a share of its health.
const SUMMONS = { charger: [0.75, 0.3], queen: [0.75, 0.35] };
const SLAM = { warn: 1.8, radius: 7.5, damage: 0.4 };                  // get away from the boss
const DONUT = { warn: 2.6, inner: 5.5, radius: 20, damage: 0.45 };     // get close to the boss
const BOMB = { warn: 4, radius: 4, damage: 0.35, carrier: 0.1, stays: 14 };  // carry it away from the others
const DROPS = { warn: 1.4, radius: 2.8, damage: 0.25, times: 3, apart: 0.9 }; // keep moving
// The blast after the Queen's long cast: a ring that kills whoever it reaches in the open.
const SHOCK = { speed: 18, reach: 36 };
const STINGS = { warn: 1.6, lanes: 8, length: 22, width: 1.4, speed: 18, damage: 0.3 };
// Stingers that stay in the fight and bounce off the walls.
const LOOSE = { speed: 7.5, most: 8, damage: 0.12, again: 1.5 };
const DOORS_SHUT_AFTER = 5;
const DASH = { every: 9, warn: 1.8, length: 24, width: 4.5, damage: 0.45 };
const RINGS = { every: 13, warn: 2.6, radius: 17, gaps: 3, gap: 0.95, damage: 0.45 };
const ROCKS = { cast: 7, fall: 1.5, radius: 2, count: 4, spread: 9, damage: 0.25 };
const HONEY = { every: 5, warn: 1.2, radius: 3.5, most: 5, tick: 0.5, damage: 0.04 };
// The shared blow: what each one standing in it takes, by how many there are.
const STACK = { warn: 5, radius: 3.5, share: [1, 1, 0.6, 0.15, 0.08] };
const TAU = Math.PI * 2;
const angleGap = (a, b) => Math.abs(((a - b) % TAU + TAU * 1.5) % TAU - Math.PI);

// Whether someone at `e` is safe from the falling-rock blast coming from `boss`.
const behindRock = (boss, e, rocks) => rocks.some(r => {
  const near = onSegment(boss, e, r);
  return near.k > 0 && near.k < 1 && Math.hypot(near.x - r.x, near.z - r.z) < r.r;
});

// One moment of a boss fight. `inside` are the players in the room. Returns true while the boss
// is busy with a special attack, so it neither walks nor swings.
function bossTick(m, inside, dt, group, adds = []) {
  const kind = m.def.boss, room = BOSS_ROOMS[kind];
  if (room.r) return belfryTick(m, inside, dt, group, adds);
  if (!m.fight) {
    const size = Math.min(HIVE_PLAYERS, group), ratio = m.hp / m.maxHp;
    m.maxHp = Math.round(m.fullHp * (0.4 + 0.2 * (size - 1)));
    m.hp = Math.round(m.maxHp * ratio);
    m.fight = { casts: [], rocks: [], pools: [], stings: [], turns: 0, waves: 0, volley: 0, volleyT: 0, shield: false, next: kind === 'charger' ? 4 : 6, honey: 0, dash: null, blasted: false };
  }
  const f = m.fight;
  m.freezeT = 0; m.slowT = 0;          // bosses cannot be stunned or slowed
  if (kind === 'charger' && !f.shut && (f.age = (f.age || 0) + dt) >= DOORS_SHUT_AFTER) {
    if (m.allIn) { f.shut = true; for (const a of inside) a.say('The doors seal behind you!'); }
    else if (!f.waiting) { f.waiting = true; for (const a of inside) a.say('The doors wait for the rest of your group.'); }
  }
  const say = text => { for (const a of inside) a.say(text); };
  const hit = (test, damage, opts) => { for (const a of inside) if (test(a.p)) a.blast(damage, opts); };
  const casting = () => f.casts.find(c => c.shape !== 'pool');

  if (kind === 'charger' && !f.stacked && m.hp <= m.maxHp * 0.5) {
    f.stacked = true; f.casts = [];
    const others = inside.filter(a => !a.tank), pool = others.length ? others : inside, on = pool[(Math.random() * pool.length) | 0];
    f.casts.push({ shape: 'stack', on, x: on.p.x, z: on.p.z, r: STACK.radius, t: 0, total: STACK.warn });
    say('Broodguard marks someone. Stack on them!');
    f.next = 3;
  }
  // helpers: the Queen cannot be hurt much while hers are alive
  if (f.waves < SUMMONS[kind].length && m.hp <= m.maxHp * SUMMONS[kind][f.waves]) {
    f.waves++;
    adds.forEach((a, i) => {
      if (a.deadT <= 0) return;
      Object.assign(a, { deadT: 0, hp: a.maxHp, x: m.x + (i - 1) * 7, z: m.z + (i === 1 ? 7 : 3), angry: true, tauntT: 0, poisonT: 0, burnT: 0 });
      a.threat?.clear();
    });
    say(kind === 'queen' ? 'The Queen calls her guard. Kill them to break her shield!' : 'Broodguard calls for help!');
  }
  f.shield = kind === 'queen' && adds.some(a => a.deadT <= 0);
  // a mark walks with whoever carries it
  for (const c of [...f.casts]) {
    if (c.shape !== 'stack' && c.shape !== 'bomb') continue;
    if (!inside.includes(c.on)) f.casts.splice(f.casts.indexOf(c), 1);
    else { c.x = c.on.p.x; c.z = c.on.p.z; }
  }
  if (kind === 'queen') {
    if (!f.blasted && m.hp <= m.maxHp * 0.5) {
      f.blasted = true; f.casts = f.casts.filter(c => c.shape === 'pool');
      m.x = room.x; m.z = room.z;
      f.casts.push({ shape: 'doom', x: m.x, z: m.z, wide: room.half * 2, deep: room.south - room.north, t: 0, total: ROCKS.cast });
      const turn = Math.random() * TAU;
      for (let i = 0; i < ROCKS.count; i++) {
        const a = turn + i * TAU / ROCKS.count;
        f.casts.push({ shape: 'fall', x: m.x + Math.cos(a) * ROCKS.spread, z: m.z + Math.sin(a) * ROCKS.spread, r: ROCKS.radius, t: 0, total: ROCKS.fall });
      }
      say('The Queen Bee shakes the hive! Get behind a fallen comb.');
    }
    if (m.hp <= m.maxHp * 0.25) {
      f.honey -= dt;
      if (f.honey <= 0 && !f.casts.some(c => c.shape === 'doom')) {
        const fresh = f.pools.length ? 1 : 3;
        if (!f.pools.length) say('Honey floods the floor!');
        for (let i = 0; i < fresh && f.pools.length + f.casts.filter(c => c.shape === 'pool').length < HONEY.most; i++) {
          const at = inside[(Math.random() * inside.length) | 0].p, spread = i ? 7 : 0;
          f.casts.push({ shape: 'pool', x: at.x + (Math.random() - 0.5) * spread * 2, z: at.z + (Math.random() - 0.5) * spread * 2, r: HONEY.radius, t: 0, total: HONEY.warn });
        }
        f.honey = HONEY.every;
      }
    }
  }
  // puddles bite whoever stands in them
  f.pools = f.pools.filter(pool => pool.life === undefined || (pool.life -= dt) > 0);
  for (const pool of f.pools) {
    const wading = inside.filter(a => Math.hypot(a.p.x - pool.x, a.p.z - pool.z) < pool.r);
    for (const a of wading) a.mire();
    if ((pool.tick -= dt) <= 0) { pool.tick = HONEY.tick; for (const a of wading) a.blast(HONEY.damage, { sure: true }); }
  }
  // falling combs come in a volley, each aimed where you stand now
  if (f.volley > 0 && (f.volleyT -= dt) <= 0) {
    f.volley--; f.volleyT = DROPS.apart;
    const struck = new Set();
    for (const a of inside) f.casts.push({ shape: 'drop', struck, honey: kind === 'queen', x: a.p.x, z: a.p.z, r: DROPS.radius, t: 0, total: DROPS.warn });
  }
  // the next attack, when nothing else is being wound up
  if (!casting() && !f.dash && !f.volley && (f.next -= dt) <= 0) {
    const attack = ORDER[kind][f.turns++ % ORDER[kind].length];
    const others = inside.filter(a => !a.tank), prey = (others.length ? others : inside)[(Math.random() * (others.length || inside.length)) | 0];
    if (attack === 'stings') f.casts.push({ shape: 'stings', x: m.x, z: m.z, turn: Math.random() * TAU, lanes: STINGS.lanes, length: STINGS.length, width: STINGS.width, t: 0, total: STINGS.warn });
    else if (attack === 'line') f.casts.push({ shape: 'line', x: m.x, z: m.z, angle: Math.atan2(prey.p.z - m.z, prey.p.x - m.x), length: DASH.length, width: DASH.width, t: 0, total: DASH.warn });
    else if (attack === 'rings') f.casts.push({ shape: 'rings', x: m.x, z: m.z, r: RINGS.radius, turn: Math.random() * TAU, gaps: RINGS.gaps, gap: RINGS.gap, t: 0, total: RINGS.warn });
    else if (attack === 'slam') f.casts.push({ shape: 'slam', x: m.x, z: m.z, r: SLAM.radius, t: 0, total: SLAM.warn });
    else if (attack === 'donut') f.casts.push({ shape: 'donut', x: m.x, z: m.z, inner: DONUT.inner, r: DONUT.radius, t: 0, total: DONUT.warn });
    else if (attack === 'bomb') {
      f.casts.push({ shape: 'bomb', on: prey, x: prey.p.x, z: prey.p.z, r: BOMB.radius, t: 0, total: BOMB.warn });
      say('A honey bomb! Whoever carries it, get away from the others.');
    } else if (attack === 'drops') { f.volley = DROPS.times; f.volleyT = 0; }
    if (kind === 'queen' && f.casts.length) f.casts[f.casts.length - 1].honey = true;
    f.next = m.hp <= m.maxHp * 0.25 ? PAUSE * 0.6 : PAUSE;   // faster near the end
  }
  // wind-ups that are due
  for (const c of [...f.casts]) {
    if ((c.t += dt) < c.total) continue;
    f.casts.splice(f.casts.indexOf(c), 1);
    if (c.shape === 'line') {
      const from = { x: c.x, z: c.z };
      let to = { x: c.x + Math.cos(c.angle) * c.length, z: c.z + Math.sin(c.angle) * c.length };
      to.x = Math.max(room.x - room.half + 2, Math.min(room.x + room.half - 2, to.x));
      to.z = Math.max(room.north + 2, Math.min(room.south - 2, to.z));
      hit(p => { const near = onSegment(from, to, p); return Math.hypot(p.x - near.x, p.z - near.z) < c.width / 2 + 0.4; }, DASH.damage);
      f.dash = { from, to, t: 0 };
    } else if (c.shape === 'rings') {
      hit(p => {
        const dx = p.x - c.x, dz = p.z - c.z, a = Math.atan2(dz, dx);
        if (Math.hypot(dx, dz) > c.r) return false;
        return !Array.from({ length: c.gaps }, (_, i) => c.turn + i * TAU / c.gaps).some(g => angleGap(a, g) < c.gap / 2);
      }, RINGS.damage);
    } else if (c.shape === 'stings') {
      for (let i = 0; i < c.lanes; i++) f.stings.push({ x: c.x, z: c.z, angle: c.turn + i * TAU / c.lanes, d: 0, hit: new Set(), wave: c, stays: i % 2 === (f.turns >> 2) % 2 });
    } else if (c.shape === 'stack') {
      const within = inside.filter(a => Math.hypot(a.p.x - c.x, a.p.z - c.z) < c.r + 0.4);
      // someone fighting alone has nobody to share with, so it only hurts them badly
      const count = group === 1 ? Math.max(2, within.length) : within.length;
      for (const a of within) a.blast(STACK.share[Math.min(4, count)], { sure: true, fatal: count < 2 });
    } else if (c.shape === 'slam') {
      hit(p => Math.hypot(p.x - c.x, p.z - c.z) < c.r + 0.3, SLAM.damage);
    } else if (c.shape === 'donut') {
      hit(p => { const d = Math.hypot(p.x - c.x, p.z - c.z); return d > c.inner && d < c.r; }, DONUT.damage);
    } else if (c.shape === 'drop') {
      for (const a of inside) if (!c.struck.has(a) && Math.hypot(a.p.x - c.x, a.p.z - c.z) < c.r + 0.3) { c.struck.add(a); a.blast(DROPS.damage); }
    } else if (c.shape === 'bomb') {
      // the carrier is only stung; anyone else caught in it takes the real hit
      for (const a of inside) {
        if (a === c.on) a.blast(BOMB.carrier, { sure: true });
        else if (Math.hypot(a.p.x - c.x, a.p.z - c.z) < c.r + 0.3) a.blast(BOMB.damage, { sure: true });
      }
      f.pools.push({ x: c.x, z: c.z, r: c.r * 0.75, tick: HONEY.tick, life: BOMB.stays });
    } else if (c.shape === 'fall') {
      hit(p => Math.hypot(p.x - c.x, p.z - c.z) < c.r + 0.4, ROCKS.damage);
      f.rocks.push({ x: c.x, z: c.z, r: c.r });
    } else if (c.shape === 'doom') {
      f.shock = { x: c.x, z: c.z, d: 0, rocks: f.rocks, hit: new Set() };
      f.next = 5;
    } else if (c.shape === 'pool') {
      f.pools.push({ x: c.x, z: c.z, r: c.r, tick: 0 });
    }
  }
  // stingers in flight: each hurts whoever it passes through
  const box = { west: room.x - room.half + 1.5, east: room.x + room.half - 1.5, north: room.north + 1.5, south: room.south - 1.5 };
  for (const s of [...f.stings]) {
    if (s.loose) {
      // loose in the room for the rest of the fight, bouncing off the walls
      s.x += s.vx * dt; s.z += s.vz * dt;
      if (s.x < box.west || s.x > box.east) { s.vx *= -1; s.x = Math.max(box.west, Math.min(box.east, s.x)); }
      if (s.z < box.north || s.z > box.south) { s.vz *= -1; s.z = Math.max(box.north, Math.min(box.south, s.z)); }
      s.angle = Math.atan2(s.vz, s.vx);
      for (const who of inside) {
        const wait = (s.cool.get(who) || 0) - dt;
        s.cool.set(who, wait);
        if (wait <= 0 && Math.hypot(who.p.x - s.x, who.p.z - s.z) < STINGS.width / 2 + 0.3) { s.cool.set(who, LOOSE.again); who.blast(LOOSE.damage); }
      }
      continue;
    }
    const from = s.d;
    s.d += STINGS.speed * dt;
    const a = { x: s.x + Math.cos(s.angle) * from, z: s.z + Math.sin(s.angle) * from };
    const b = { x: s.x + Math.cos(s.angle) * s.d, z: s.z + Math.sin(s.angle) * s.d };
    for (const who of inside) {
      const near = onSegment(a, b, who.p);
      // one wave stings each player once, however close to the boss they stand
      if (!s.wave.hit?.has(who) && Math.hypot(who.p.x - near.x, who.p.z - near.z) < STINGS.width / 2 + 0.3) {
        (s.wave.hit ||= new Set()).add(who);
        who.blast(STINGS.damage);
      }
    }
    const atWall = b.x < box.west || b.x > box.east || b.z < box.north || b.z > box.south;
    if (atWall && s.stays && f.stings.filter(o => o.loose).length < LOOSE.most) {
      Object.assign(s, { loose: true, x: a.x, z: a.z, vx: Math.cos(s.angle) * LOOSE.speed, vz: Math.sin(s.angle) * LOOSE.speed, cool: new Map() });
    } else if (atWall || s.d >= STINGS.length) f.stings.splice(f.stings.indexOf(s), 1);
  }
  // the ring rolls outward; fallen combs shelter whoever is behind them until it has passed
  if (f.shock) {
    const s = f.shock;
    s.d += SHOCK.speed * dt;
    for (const a of inside) {
      if (s.hit.has(a) || Math.hypot(a.p.x - s.x, a.p.z - s.z) > s.d) continue;
      s.hit.add(a);
      if (!behindRock(s, a.p, s.rocks)) a.blast(1, { sure: true, fatal: true });
    }
    if (s.d < SHOCK.reach) return true;
    f.shock = null; f.rocks = [];
  }
  if (f.dash) {
    const d = f.dash, k = Math.min(1, (d.t += dt) / 0.35);
    m.x = d.from.x + (d.to.x - d.from.x) * k;
    m.z = d.from.z + (d.to.z - d.from.z) * k;
    m.face = Math.atan2(d.to.x - d.from.x, d.to.z - d.from.z);
    if (k >= 1) f.dash = null;
    return true;
  }
  const busy = casting();
  if (busy?.shape === 'line') m.face = Math.atan2(Math.cos(busy.angle), Math.sin(busy.angle));
  return !!busy && !['fall', 'stack', 'bomb', 'drop'].includes(busy.shape);
}
