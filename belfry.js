// The Frozen Belfry: the level 40 dungeon, a bell tower that sank into the glacier. Its halls and the three
// bosses. No graphics, so the server can use it too.
'use strict';

const BELFRY = { id: 'belfry', name: 'The Frozen Belfry', x: 6000, z: 0, size: 170, levels: null, dungeon: true, biome: 1, ground: 0x24405e, around: 0x0a1424 };
TILES.push(BELFRY);
const BELFRY_LEVEL = 40;

// ---- the halls: three round arenas in a line going north, joined by broad bridges ----
const DOOR_HALF = 10;
const BELL_ROOMS = {
  keeper: { x: BELFRY.x, z: 62, r: 32, name: 'The Lantern Court' },
  warden: { x: BELFRY.x, z: -18, r: 32, name: 'The Chain Gaol' },
  wraith: { x: BELFRY.x, z: -102, r: 36, name: 'The Bell Vault' },
};
// what the bots use to stay inside: a square well within the round floor
for (const room of Object.values(BELL_ROOMS)) Object.assign(room, { half: room.r * 0.75, north: room.z - room.r * 0.75, south: room.z + room.r * 0.75 });
const doorZ = (room, side) => room.z + side * Math.sqrt(room.r * room.r - DOOR_HALF * DOOR_HALF);
const BELFRY_START = { x: BELFRY.x, z: 132 };
const LANDING_END = 142;

const BELFRY_WALLS = [];
const arc = (room, from, to) => {
  const steps = Math.ceil((to - from) / 0.22);
  const at = i => ({ x: room.x + Math.cos(from + (to - from) * i / steps) * room.r, z: room.z + Math.sin(from + (to - from) * i / steps) * room.r });
  for (let i = 0; i < steps; i++) BELFRY_WALLS.push([at(i).x, at(i).z, at(i + 1).x, at(i + 1).z]);
};
for (const [id, room] of Object.entries(BELL_ROOMS)) {
  const half = Math.asin(DOOR_HALF / room.r), south = Math.PI / 2, north = Math.PI * 1.5;
  if (id === 'wraith') arc(room, south + half, south - half + Math.PI * 2);
  else { arc(room, south + half, north - half); arc(room, north + half, south - half + Math.PI * 2); }
}
const BRIDGES = [
  [doorZ(BELL_ROOMS.keeper, 1), LANDING_END],
  [doorZ(BELL_ROOMS.warden, 1), doorZ(BELL_ROOMS.keeper, -1)],
  [doorZ(BELL_ROOMS.wraith, 1), doorZ(BELL_ROOMS.warden, -1)],
];
for (const [a, b] of BRIDGES) for (const side of [-DOOR_HALF, DOOR_HALF]) BELFRY_WALLS.push([BELFRY.x + side, a, BELFRY.x + side, b]);
BELFRY_WALLS.push([BELFRY.x - DOOR_HALF, LANDING_END, BELFRY.x + DOOR_HALF, LANDING_END]);

const doorAt = (room, side) => [room.x - DOOR_HALF, doorZ(room, side), room.x + DOOR_HALF, doorZ(room, side)];
// The way on is sealed while a hall's boss lives, and the way in shuts once its fight is on.
function belfryGates(monsters) {
  const walls = [];
  for (const m of monsters) {
    const room = BELL_ROOMS[m.def.boss];
    if (!room || m.deadT > 0) continue;
    if (!room.last && m.def.boss !== 'wraith') walls.push(doorAt(room, -1));
    if (m.fight?.shut) walls.push(doorAt(room, 1));
  }
  return walls;
}

// Everything is strung along one line, so the way anywhere is up or down that line.
const BELFRY_WAY = [134, 112, 96, 88, 62, 36, 27, 22, 17, 8, -18, -44, -52, -58, -64, -72, -102].map(z => ({ x: BELFRY.x, z }));
function belfryRoute(from, to, sealed) {
  if (clearWay(from, to, sealed)) return to;
  const x = Math.round(from.x / 3000) * 3000, way = BELFRY_WAY.map(w => ({ x, z: w.z }));     // the later dungeons are laid out the same
  const between = way.filter(w => (w.z - from.z) * (to.z - from.z) >= -30).sort((a, b) => Math.abs(a.z - to.z) - Math.abs(b.z - to.z));
  return between.find(w => Math.hypot(w.x - from.x, w.z - from.z) > 1.5 && clearWay(from, w, sealed))
    || way.reduce((a, b) => Math.abs(b.z - from.z) < Math.abs(a.z - from.z) ? b : a);
}

// ---- who lives here ----
Object.assign(MONSTERS, {
  sentry: { name: 'Frozen Sentry', body: 'golem', melee: true, chill: true, hp: 1983, dmg: 20, xp: 120, speed: 3, chase: 5.4, aggro: 11, color: 0x7fb2e0, size: 1.6 },
  chime: { name: 'Chime Wisp', body: 'wisp', ranged: true, chill: true, hp: 1108, dmg: 15, xp: 90, speed: 3.4, chase: 5.6, aggro: 11, color: 0xbdf0ff, size: 1.3 },
  frostkeeper: { name: 'The Frostkeeper', boss: 'keeper', body: 'yeti', hp: 7200, dmg: 22, xp: 600, speed: 3.2, chase: 5, aggro: 0, color: 0x8fc4f0, size: 3.1 },
  chainwarden: { name: 'The Chain Warden', boss: 'warden', body: 'golem', model: 'Big_Orc_Skull', hp: 8800, dmg: 22, xp: 700, speed: 3, chase: 4.8, aggro: 0, color: 0x52779c, size: 3.3 },
  bellwraith: { name: 'The Bell Wraith', boss: 'wraith', body: 'wisp', hp: 8800, dmg: 20, xp: 900, speed: 3.2, chase: 4.8, aggro: 0, color: 0xd8f4ff, size: 3.4 },
  icetomb: { name: 'Ice Tomb', body: 'golem', still: true, hp: 1100, dmg: 0, xp: 20, speed: 0, chase: 0, aggro: 0, color: 0xcdf2ff, size: 1.5 },
  echo: { name: 'Bell Echo', body: 'wisp', ranged: true, hp: 1300, dmg: 8, xp: 40, speed: 2.4, chase: 3, aggro: 0, color: 0x9a8cff, size: 1.6 },
});
for (const [type, boss] of [['frostkeeper', 'keeper'], ['chainwarden', 'warden'], ['bellwraith', 'wraith']]) {
  SPAWNS.push([type, BELFRY_LEVEL, BELL_ROOMS[boss].x, BELL_ROOMS[boss].z - 8]);
}
for (const [type, boss, count] of [['icetomb', 'warden', 1], ['echo', 'wraith', 3]]) {
  for (let i = 0; i < count; i++) SPAWNS.push([type, BELFRY_LEVEL, BELL_ROOMS[boss].x + i * 4 - 4, BELL_ROOMS[boss].z, { summon: boss, deadT: Infinity }]);
}
[[112, 'keeper', 'sentry'], [22, 'warden', 'sentry'], [-58, 'wraith', 'sentry']].forEach(([z, before, lead], n) => {
  const pack = { id: 500 + n, x: BELFRY.x, z, path: true, before, from: { x: BELFRY.x, z: z + 12 } };
  PACKS.push(pack);
  [[lead, -3.5, 0], ['chime', 3.5, -1], ['chime', 0, -3]].forEach(([type, dx, dz]) =>
    SPAWNS.push([type, BELFRY_LEVEL, pack.x + dx, z + dz, { pack: pack.id }]));
});

// Reaching one moves your revival point there.
CHECKPOINTS.push({ id: 11, x: BELFRY.x, z: 27 }, { id: 12, x: BELFRY.x, z: -52 });

const belfryZone = TILES.find(t => t.name === 'Glacier Foot') || gateZone;
const BELL_GATE_AT = { x: -22, z: belfryZone.z + 8 };
for (let i = FOREST_TREES.length - 1; i >= 0; i--) {
  if (Math.hypot(FOREST_TREES[i].x - BELL_GATE_AT.x, FOREST_TREES[i].z - BELL_GATE_AT.z) < 9) FOREST_TREES.splice(i, 1);
}
PORTALS.push(
  { id: 'belfry-in', area: belfryZone.id, role: 'portal', name: 'The Frozen Belfry', title: 'Dungeon', ...BELL_GATE_AT, to: 'belfry', at: BELFRY_START },
  { id: 'belfry-out', area: 'belfry', role: 'portal', name: 'Way out', title: belfryZone.name, x: BELFRY.x, z: 138, to: belfryZone.id, at: { x: BELL_GATE_AT.x, z: BELL_GATE_AT.z + 4 } },
);

// ---- the fights ----
// Each boss has a rotation of smaller attacks, and a big one at three quarters, half and a quarter of its health.
const BELL_PAUSE = 2.4;
const FILLER = {
  keeper: ['cone', 'slam', 'drops', 'line', 'cone', 'drops'],
  warden: ['lash', 'donut', 'cross', 'brand', 'slam', 'cross'],
  wraith: ['rings', 'drops', 'cone', 'stack', 'rings', 'pools'],
};
const BIG = { keeper: ['whiteout', 'avalanche', 'gaze'], warden: ['shackles', 'tomb', 'anvils'], wraith: ['tolls', 'echoes', 'collapse'] };
const CONE = { warn: 1.8, radius: 17, half: 0.62, damage: 0.4 };
const BELL_SLAM = { warn: 1.7, radius: 9, damage: 0.42 };
const BELL_DONUT = { warn: 2.4, inner: 6, radius: 26, damage: 0.45 };
const BELL_DROPS = { warn: 1.3, radius: 3.2, damage: 0.25, times: 3, apart: 0.8 };
const CHARGE = { warn: 1.6, length: 30, width: 5, damage: 0.42 };
const LASH = { warn: 1.5, length: 34, width: 3.4, damage: 0.38 };
const BRAND = { warn: 3.6, radius: 5, damage: 0.35, carrier: 0.1, stays: 12 };
const BELL_RINGS = { warn: 2.4, radius: 24, gaps: 4, gap: 0.8, damage: 0.4 };
const BELL_STACK = { warn: 4.5, radius: 4, share: [1, 1, 0.55, 0.18, 0.1] };
// Lantern Court: the cold, and the lamp that is lit
const LAMPS = [0, 1, 2].map(i => ({ x: BELL_ROOMS.keeper.x + Math.cos(i * Math.PI * 2 / 3 + 0.5) * 17, z: BELL_ROOMS.keeper.z + Math.sin(i * Math.PI * 2 / 3 + 0.5) * 17 }));
const COLD = { every: 1.6, most: 10, biting: 7, damage: 0.03, radius: 9, lamp: 16, thaw: 4 };
const WHITEOUT = { warn: 5.5, safe: 5, damage: 0.85 };
const AVALANCHE = { waves: 3, apart: 3.6, speed: 11, gap: 9, damage: 0.45 };
const GAZE = { warn: 2.4, time: 13, turn: 0.42, length: 31, width: 2.6, damage: 0.22, again: 1 };
const SHACKLES = { time: 7, apart: 20, damage: 0.6 };
const TOMB = { time: 13 };
const ANVILS = { warn: 6, radius: 4.5, spread: 19, each: 0.22, damage: 0.12 };
const BELL_TOLL_SPEED = 7.5;     // the Wraith's own rings roll slower than those of the later dungeons
const TOLLS = { rings: 4, apart: 2.4, speed: 11, gap: 1.1, damage: 0.35, reach: 40 };
const ECHOES = { time: 22, damage: 0.75 };
// The floor slam of the later dungeons: waves along the ground with a pause between them, each to be jumped.
// `late` is how long after a wave reaches you a jump still counts, which also makes up for online delay.
const QUAKE = { warn: 1.4, radius: 6, waves: 3, apart: 1.3, speed: 14, reach: 42, damage: 0.28, late: 0.2 };
const COLLAPSE = { warn: 5, edge: 23, tick: 0.5, damage: 0.09 };
const DEEP_WAVES = {
  lanes: { waves: 4, apart: 2.5, warn: 2.1, damage: 0.4 },
  quarters: { waves: 5, apart: 2.2, warn: 1.9, damage: 0.4 },
  pulse: { waves: 4, apart: 2.3, warn: 1.9, damage: 0.45 },
};

const inBell = (boss, e) => Math.hypot(e.x - BELL_ROOMS[boss].x, e.z - BELL_ROOMS[boss].z) < BELL_ROOMS[boss].r - 0.5;
const turnGap = (a, b) => Math.abs(((a - b) % TAU + TAU * 1.5) % TAU - Math.PI);
// Is a point within `width` of the line from (x, z) heading `angle`?
const onRay = (p, x, z, angle, length, width) => {
  const dx = p.x - x, dz = p.z - z, along = dx * Math.cos(angle) + dz * Math.sin(angle), side = dz * Math.cos(angle) - dx * Math.sin(angle);
  return along > 0 && along < length && Math.abs(side) < width / 2 + 0.4;
};

// One moment of a Belfry fight. Returns true while the boss stands still for a special attack.
function belfryTick(m, inside, dt, group, adds = []) {
  const kind = m.def.boss, room = BELL_ROOMS[kind];
  if (!m.fight) {
    const size = Math.min(HIVE_PLAYERS, group), ratio = m.hp / m.maxHp;
    m.maxHp = Math.round(m.fullHp * (0.4 + 0.2 * (size - 1)));
    m.hp = Math.round(m.maxHp * ratio);
    m.fight = { casts: [], rocks: [], pools: [], stings: [], tolls: [], turns: 0, phase: 0, next: 4, volley: 0, volleyT: 0, shield: false,
      lamp: 0, lampT: COLD.lamp, cold: new Map(), edge: room.r, big: null };
  }
  const f = m.fight, say = text => { for (const a of inside) a.say(text); };
  m.freezeT = 0; m.slowT = 0;
  if (!f.shut && (f.age = (f.age || 0) + dt) >= DOORS_SHUT_AFTER) {
    if (m.allIn) { f.shut = true; say(room.theme?.shut || 'The doors freeze shut behind you!'); }
    else if (!f.waiting) { f.waiting = true; say('The doors wait for the rest of your group.'); }
  }
  const hit = (test, damage, opts) => { for (const a of inside) if (test(a.p)) a.blast(damage, opts); };
  const near = (a, c, r) => Math.hypot(a.p.x - c.x, a.p.z - c.z) < r;
  const others = inside.filter(a => !a.tank), anyone = others.length ? others : inside;
  const prey = anyone[(Math.random() * anyone.length) | 0];
  const cast = (shape, total, extra) => { const c = { shape, x: m.x, z: m.z, t: 0, total, ...extra }; f.casts.push(c); return c; };
  const angleTo = a => Math.atan2(a.p.z - m.z, a.p.x - m.x);
  const live = shape => f.casts.some(c => c.shape === shape);

  // ---- the big one ----
  const threshold = [0.75, 0.5, 0.25][f.phase];
  if (threshold !== undefined && m.hp <= m.maxHp * threshold && !f.big) {
    const [big, call] = [].concat(BIG[kind][f.phase++]), shout = line => say(call || line);
    f.casts = []; f.volley = 0; f.quake = null; f.big = { name: big, t: 0 }; f.next = BELL_PAUSE;
    const centre = () => { m.x = room.x; m.z = room.z; };
    if (big === 'whiteout') {
      const first = (Math.random() * 3) | 0, turn = Math.random() * TAU;
      const spots = room.theme ? [turn, turn + 2.3].map(a => ({ x: room.x + Math.cos(a) * 17, z: room.z + Math.sin(a) * 17 })) : [LAMPS[first], LAMPS[(first + 1) % 3]];
      cast('haven', WHITEOUT.warn, { x: room.x, z: room.z, r: room.r, safe: spots.map(l => ({ x: l.x, z: l.z, r: WHITEOUT.safe })) });
      shout('WHITEOUT! The Frostkeeper snuffs the lamps. Reach one that still burns!');
    } else if (big === 'haven') {
      const turn = Math.random() * TAU;
      cast('haven', WHITEOUT.warn, { x: room.x, z: room.z, r: room.r, safe: [turn, turn + 2.3].map(a => ({ x: room.x + Math.cos(a) * 17, z: room.z + Math.sin(a) * 17, r: WHITEOUT.safe })) });
      shout('Get somewhere safe!');
    } else if (big === 'lanes' || big === 'quarters' || big === 'pulse') {
      centre();
      Object.assign(f.big, { waves: DEEP_WAVES[big].waves, n: 0, wait: 0.4, turn: Math.random() * TAU });
      shout('Watch the floor!');
    } else if (big === 'avalanche') {
      f.big.waves = AVALANCHE.waves; f.big.wait = 0;
      shout('AVALANCHE! Stand in the gap in each wall of ice.');
    } else if (big === 'gaze') {
      centre();
      cast('beam', GAZE.warn + GAZE.time, { angle: Math.random() * TAU, warn: GAZE.warn, turn: GAZE.turn * (Math.random() < 0.5 ? -1 : 1), length: GAZE.length, width: GAZE.width, cool: new Map() });
      shout("THE LANTERN'S GAZE! Keep ahead of the sweeping light.");
    } else if (big === 'shackles') {
      const pool = [...inside].sort(() => Math.random() - 0.5);
      for (let i = 0; i + 1 < pool.length; i += 2) cast('chain', SHACKLES.time, { a: pool[i], b: pool[i + 1], apart: SHACKLES.apart });
      shout('SHACKLES! Chained players, run apart until the chain snaps.');
    } else if (big === 'tomb') {
      const tomb = adds[0];
      if (inside.length > 1 && tomb) {
        const on = prey;
        Object.assign(tomb, { deadT: 0, hp: tomb.maxHp, x: on.p.x, z: on.p.z, angry: true, tauntT: 0, poisonT: 0, burnT: 0 });
        tomb.threat?.clear();
        cast('tomb', TOMB.time, { on, add: tomb, r: 2.5 });
        shout('ICE TOMB! Break your friend out before it crushes them.');
      }
    } else if (big === 'anvils') {
      const count = Math.max(1, Math.min(4, group)), turn = (Math.random() * 4 | 0) * Math.PI / 2 + Math.PI / 4;
      centre();
      const spots = Array.from({ length: count }, (_, i) => ({ x: room.x + Math.cos(turn + i * TAU / count) * ANVILS.spread, z: room.z + Math.sin(turn + i * TAU / count) * ANVILS.spread }));
      for (const s of spots) cast('soak', ANVILS.warn, { x: s.x, z: s.z, r: ANVILS.radius });
      shout('THE ANVILS FALL! Every circle needs someone standing in it.');
    } else if (big === 'tolls') {
      centre(); f.big.rings = TOLLS.rings; f.big.wait = 1.2;
      shout('THE BELL TOLLS! Slip through the gap in each ring, or dodge through it.');
    } else if (big === 'echoes') {
      centre();
      adds.forEach((a, i) => {
        const at = i * TAU / adds.length + Math.random();
        Object.assign(a, { deadT: 0, hp: a.maxHp, x: room.x + Math.cos(at) * 20, z: room.z + Math.sin(at) * 20, angry: true, tauntT: 0, poisonT: 0, burnT: 0 });
        a.threat?.clear();
      });
      cast('knell', ECHOES.time, { x: room.x, z: room.z });
      shout('ECHOES! Silence them all before the great knell.');
    } else if (big === 'collapse') {
      cast('crack', COLLAPSE.warn, { x: room.x, z: room.z, inner: COLLAPSE.edge, r: room.r });
      shout('THE VAULT IS BREAKING! Get away from the edge.');
    }
  }
  f.shield = kind === 'wraith' && adds.some(a => a.deadT <= 0);
  if (f.big) {
    const b = f.big;
    b.t += dt;
    if (b.name === 'avalanche' && (b.wait -= dt) <= 0 && b.waves > 0) {
      b.waves--; b.wait = AVALANCHE.apart;
      // all from the far side, each gap within a short run of the last
      b.gapX = clamp((b.gapX ?? room.x) + (Math.random() - 0.5) * 24, room.x - 13, room.x + 13);
      cast('wall', room.r * 2 / AVALANCHE.speed + 0.01, { x: room.x, z: room.z - room.r, way: 1, speed: AVALANCHE.speed, gapX: b.gapX, gap: AVALANCHE.gap, half: room.r, passed: new Set() });
    }
    if (b.name === 'tolls' && (b.wait -= dt) <= 0 && b.rings > 0) {
      b.rings--; b.wait = TOLLS.apart;
      // each gap a short walk on from the last
      b.gapAt = (b.gapAt ?? Math.random() * TAU) + (Math.random() < 0.5 ? -1 : 1) * 1.1;
      f.tolls.push({ x: room.x, z: room.z, d: 0, speed: kind === 'wraith' ? BELL_TOLL_SPEED : TOLLS.speed, gapAt: b.gapAt, gap: TOLLS.gap, reach: TOLLS.reach, hit: new Set() });
    }
    // the patterns only the later dungeons have, a wave at a time
    if (DEEP_WAVES[b.name] && (b.wait -= dt) <= 0 && b.waves > 0) {
      const rule = DEEP_WAVES[b.name], n = b.n++;
      b.waves--; b.wait = rule.apart;
      if (b.name === 'lanes') {
        for (let i = -2; i <= 2; i++) {
          const x = room.x + i * 14 + (n % 2 ? 7 : 0);
          cast('line', rule.warn, { x, z: room.z - room.r, angle: Math.PI / 2, length: room.r * 2, width: 6, damage: rule.damage, lanes: true });
        }
      } else if (b.name === 'quarters') {
        for (const side of [0, Math.PI]) cast('cone', rule.warn, { angle: b.turn + (n % 2) * Math.PI / 2 + side, r: room.r, half: 0.7, damage: rule.damage });
      } else if (n % 2) cast('donut', rule.warn, { inner: 9, r: room.r, damage: rule.damage });
      else cast('slam', rule.warn, { r: 10, damage: rule.damage });
    }
    // it is over once nothing of it is left on the floor
    const pending = b.waves > 0 || b.rings > 0 || f.tolls.length || ['haven', 'wall', 'beam', 'chain', 'tomb', 'soak', 'knell', 'crack'].some(live)
      || (!!DEEP_WAVES[b.name] && ['line', 'cone', 'slam', 'donut'].some(live));
    if (!pending && b.t > 1) { f.big = null; f.next = 1.5; }
  }

  // ---- the Lantern Court grows cold ----
  if (kind === 'keeper') {
    if ((f.lampT -= dt) <= 0 && !live('haven')) { f.lamp = (f.lamp + 1) % LAMPS.length; f.lampT = COLD.lamp; say('The Frostkeeper moves the flame to another lamp.'); }
    const lamp = LAMPS[f.lamp];
    for (const a of inside) {
      let cold = f.cold.get(a) || 0;
      const before = cold;
      cold = near(a, lamp, COLD.radius) ? Math.max(0, cold - COLD.thaw * dt) : Math.min(COLD.most, cold + dt / COLD.every);
      f.cold.set(a, cold);
      a.p.cold = cold;
      if (before < COLD.biting && cold >= COLD.biting) a.say('You are freezing! Warm up at the lit lamp.');
      if (cold >= COLD.biting) {
        a.mire();
        if (Math.floor(before * COLD.every) !== Math.floor(cold * COLD.every) || cold >= COLD.most && (a.coldTick = (a.coldTick || 0) - dt) <= 0) { a.coldTick = 1; a.blast(COLD.damage, { sure: true }); }
      }
    }
  }
  // the floor that has fallen away
  if (f.edge < room.r && (f.edgeT = (f.edgeT || 0) - dt) <= 0) {
    f.edgeT = COLLAPSE.tick;
    hit(p => Math.hypot(p.x - room.x, p.z - room.z) > f.edge, COLLAPSE.damage, { sure: true });
  }
  f.pools = f.pools.filter(pool => pool.life === undefined || (pool.life -= dt) > 0);
  for (const pool of f.pools) {
    const wading = inside.filter(a => near(a, pool, pool.r));
    for (const a of wading) a.mire();
    if ((pool.tick -= dt) <= 0) { pool.tick = 0.5; for (const a of wading) a.blast(0.04, { sure: true }); }
  }
  if (f.volley > 0 && (f.volleyT -= dt) <= 0) {
    f.volley--; f.volleyT = BELL_DROPS.apart;
    const struck = new Set();
    for (const a of inside) cast('drop', BELL_DROPS.warn, { struck, x: a.p.x, z: a.p.z, r: BELL_DROPS.radius });
  }

  // ---- the smaller attacks ----
  const winding = f.casts.some(c => c.shape !== 'drop' && c.shape !== 'tomb');
  if (!f.big && !winding && !f.volley && !f.quake && !f.dash && (f.next -= dt) <= 0) {
    const attack = FILLER[kind][f.turns++ % FILLER[kind].length];
    if (attack === 'cone') cast('cone', CONE.warn, { angle: angleTo(prey), r: CONE.radius, half: CONE.half });
    else if (attack === 'slam') cast('slam', BELL_SLAM.warn, { r: BELL_SLAM.radius });
    else if (attack === 'quake') {
      cast('quake', QUAKE.warn, { r: QUAKE.radius, low: true });
      say(`${m.def.name} raises both fists. JUMP over every wave!`);
    }
    else if (attack === 'donut') cast('donut', BELL_DONUT.warn, { inner: BELL_DONUT.inner, r: BELL_DONUT.radius });
    else if (attack === 'line') cast('line', CHARGE.warn, { angle: angleTo(prey), length: CHARGE.length, width: CHARGE.width, dash: true, damage: CHARGE.damage });
    else if (attack === 'lash') cast('line', LASH.warn, { angle: angleTo(prey), length: LASH.length, width: LASH.width, damage: LASH.damage });
    else if (attack === 'cross') {
      const turn = (f.turns % 2) * Math.PI / 4;
      for (let i = 0; i < 4; i++) cast('line', LASH.warn + 0.3, { angle: turn + i * Math.PI / 2, length: LASH.length, width: LASH.width, damage: LASH.damage, cross: true });
    } else if (attack === 'brand') {
      cast('bomb', BRAND.warn, { on: prey, x: prey.p.x, z: prey.p.z, r: BRAND.radius });
      say(room.theme?.brand || 'Frost brand! Carry it away from the others.');
    } else if (attack === 'stack') {
      cast('stack', BELL_STACK.warn, { on: prey, x: prey.p.x, z: prey.p.z, r: BELL_STACK.radius });
      say(room.theme?.stack || 'The Wraith marks someone. Stack on them!');
    } else if (attack === 'rings') cast('rings', BELL_RINGS.warn, { r: BELL_RINGS.radius, turn: Math.random() * TAU, gaps: BELL_RINGS.gaps, gap: BELL_RINGS.gap });
    else if (attack === 'drops') { f.volley = BELL_DROPS.times; f.volleyT = 0; }
    else if (attack === 'pools') for (const a of inside) cast('pool', 1.4, { x: a.p.x, z: a.p.z, r: 3.5 });
    f.next = m.hp <= m.maxHp * 0.25 ? BELL_PAUSE * 0.7 : BELL_PAUSE;
  }

  // ---- what is happening and what is due ----
  const drop = c => { const i = f.casts.indexOf(c); if (i >= 0) f.casts.splice(i, 1); };
  for (const c of [...f.casts]) {
    if (c.shape === 'stack' || c.shape === 'bomb') {
      if (!inside.includes(c.on)) { drop(c); continue; }
      c.x = c.on.p.x; c.z = c.on.p.z;
    }
    c.t += dt;
    if (c.shape === 'chain') {
      const a = c.a.p, b = c.b.p;
      c.x = (a.x + b.x) / 2; c.z = (a.z + b.z) / 2;
      if (!inside.includes(c.a) || !inside.includes(c.b)) drop(c);
      else if (c.t > 0.5 && Math.hypot(a.x - b.x, a.z - b.z) >= c.apart) { drop(c); c.a.say('The chain snaps!'); c.b.say('The chain snaps!'); }
      else if (c.t >= c.total) { drop(c); c.a.blast(SHACKLES.damage, { sure: true }); c.b.blast(SHACKLES.damage, { sure: true }); }
      continue;
    }
    if (c.shape === 'tomb') {
      if (c.add.deadT > 0) drop(c);                    // broken open
      else if (!inside.includes(c.on)) { drop(c); Object.assign(c.add, { hp: 0, deadT: Infinity, angry: false }); }
      else {
        c.on.root(0.2);
        if (c.t >= c.total) { drop(c); c.on.blast(1, { sure: true, fatal: true }); Object.assign(c.add, { hp: 0, deadT: Infinity, angry: false }); }
      }
      continue;
    }
    if (c.shape === 'beam') {
      if (c.t > c.warn) {
        c.angle += c.turn * dt;
        for (const a of inside) {
          const wait = (c.cool.get(a) || 0) - dt;
          c.cool.set(a, wait);
          if (wait <= 0 && [c.angle, c.angle + Math.PI].some(g => onRay(a.p, c.x, c.z, g, c.length, c.width))) { c.cool.set(a, GAZE.again); a.blast(GAZE.damage); }
        }
      }
      if (c.t >= c.total) drop(c);
      continue;
    }
    if (c.shape === 'wall') {
      c.z += c.way * c.speed * dt;
      for (const a of inside) {
        if (c.passed.has(a) || (c.z - a.p.z) * c.way < 0) continue;
        c.passed.add(a);
        if (Math.abs(a.p.x - c.gapX) > c.gap / 2) a.blast(AVALANCHE.damage);
      }
      if (c.t >= c.total) drop(c);
      continue;
    }
    if (c.shape === 'knell') {
      if (!adds.some(a => a.deadT <= 0)) { drop(c); say(room.theme?.silenced || 'The echoes fall silent.'); }
      else if (c.t >= c.total) {
        drop(c);
        hit(() => true, ECHOES.damage, { sure: true });
        for (const a of adds) Object.assign(a, { hp: 0, deadT: Infinity, angry: false });
      }
      continue;
    }
    if (c.t < c.total) continue;
    drop(c);
    if (c.shape === 'line') {
      const to = { x: c.x + Math.cos(c.angle) * c.length, z: c.z + Math.sin(c.angle) * c.length };
      hit(p => onRay(p, c.x, c.z, c.angle, c.length, c.width), c.damage);
      if (c.dash) {
        const far = Math.hypot(to.x - room.x, to.z - room.z), most = room.r - 3;
        if (far > most) { to.x = room.x + (to.x - room.x) * most / far; to.z = room.z + (to.z - room.z) * most / far; }
        f.dash = { from: { x: c.x, z: c.z }, to, t: 0 };
      }
    } else if (c.shape === 'cone') {
      hit(p => { const d = Math.hypot(p.x - c.x, p.z - c.z); return d < c.r && turnGap(Math.atan2(p.z - c.z, p.x - c.x), c.angle) < c.half; }, c.damage || CONE.damage);
    } else if (c.shape === 'slam') hit(p => Math.hypot(p.x - c.x, p.z - c.z) < c.r + 0.3, c.damage || BELL_SLAM.damage);
    else if (c.shape === 'donut') hit(p => { const d = Math.hypot(p.x - c.x, p.z - c.z); return d > c.inner && d < c.r; }, c.damage || BELL_DONUT.damage);
    else if (c.shape === 'rings') {
      hit(p => Math.hypot(p.x - c.x, p.z - c.z) < c.r
        && !Array.from({ length: c.gaps }, (_, i) => c.turn + i * TAU / c.gaps).some(g => turnGap(Math.atan2(p.z - c.z, p.x - c.x), g) < c.gap / 2), BELL_RINGS.damage);
    } else if (c.shape === 'drop') {
      for (const a of inside) if (!c.struck.has(a) && near(a, c, c.r + 0.3)) { c.struck.add(a); a.blast(BELL_DROPS.damage); }
    } else if (c.shape === 'pool') f.pools.push({ x: c.x, z: c.z, r: c.r, tick: 0.5, life: 16, tint: room.theme?.pool });
    else if (c.shape === 'bomb') {
      for (const a of inside) {
        if (a === c.on) a.blast(BRAND.carrier, { sure: true });
        else if (near(a, c, c.r + 0.3)) a.blast(BRAND.damage, { sure: true });
      }
      f.pools.push({ x: c.x, z: c.z, r: c.r * 0.7, tick: 0.5, life: BRAND.stays, tint: room.theme?.pool });
    } else if (c.shape === 'stack') {
      const within = inside.filter(a => near(a, c, c.r + 0.4));
      const count = group === 1 ? Math.max(2, within.length) : within.length;
      for (const a of within) a.blast(BELL_STACK.share[Math.min(4, count)], { sure: true, fatal: count < 2 });
    } else if (c.shape === 'haven') hit(p => !c.safe.some(s => Math.hypot(p.x - s.x, p.z - s.z) < s.r), WHITEOUT.damage, { sure: true });
    else if (c.shape === 'soak') {
      const within = inside.filter(a => near(a, c, c.r + 0.4));
      if (within.length) for (const a of within) a.blast(ANVILS.damage, { sure: true });
      else hit(() => true, ANVILS.each, { sure: true });
    } else if (c.shape === 'quake') f.quake = { x: c.x, z: c.z, waves: QUAKE.waves, wait: 0 };
    else if (c.shape === 'crack') { f.edge = c.inner; say('The outer floor falls away into the dark.'); }
  }
  // the waves of a floor slam, one after another
  if (f.quake && (f.quake.wait -= dt) <= 0) {
    const wave = { x: f.quake.x, z: f.quake.z, d: 0, speed: QUAKE.speed, gapAt: 0, gap: 0, reach: QUAKE.reach, hit: new Set(), low: true };
    Object.defineProperty(wave, 'due', { value: new Map() });    // who it has reached and not yet settled; not sent anywhere
    f.tolls.push(wave);
    f.quake.wait = QUAKE.apart;
    if (!--f.quake.waves) f.quake = null;
  }
  // the bell's rings roll outward
  for (const s of [...f.tolls]) {
    s.d += s.speed * dt;
    for (const a of inside) {
      if (s.hit.has(a) || Math.hypot(a.p.x - s.x, a.p.z - s.z) > s.d) continue;
      s.hit.add(a);
      if (s.low) s.due.set(a, QUAKE.late);
      else if (turnGap(Math.atan2(a.p.z - s.z, a.p.x - s.x), s.gapAt) > s.gap / 2) a.blast(TOLLS.damage);
    }
    // a wave along the ground: in the air as it passes, or just after, and you are over it
    for (const [a, left] of s.due || []) {
      const up = a.p.jump > JUMP_CLEAR && a.p.jump < JUMP_TIME - JUMP_CLEAR;
      if (up) a.blast(QUAKE.damage, { low: true });
      else if (left > dt) { s.due.set(a, left - dt); continue; }
      else a.blast(QUAKE.damage, { sure: true });
      s.due.delete(a);
    }
    if (s.d > s.reach && !s.due?.size) f.tolls.splice(f.tolls.indexOf(s), 1);
  }
  if (f.dash) {
    const d = f.dash, k = Math.min(1, (d.t += dt) / 0.35);
    m.x = d.from.x + (d.to.x - d.from.x) * k;
    m.z = d.from.z + (d.to.z - d.from.z) * k;
    m.face = Math.atan2(d.to.x - d.from.x, d.to.z - d.from.z);
    if (k >= 1) f.dash = null;
    return true;
  }
  const busy = f.casts.find(c => ['quake', 'line', 'cone', 'slam', 'donut', 'rings', 'beam', 'haven', 'knell', 'wall', 'soak', 'crack'].includes(c.shape));
  if (busy && (busy.shape === 'line' || busy.shape === 'cone' || busy.shape === 'beam') && !busy.cross && !busy.lanes) m.face = Math.atan2(Math.cos(busy.angle), Math.sin(busy.angle));
  return !!busy || !!f.tolls.length || f.big?.name === 'avalanche';
}

// ---- both dungeons ----
const DUNGEONS = {
  hive: { id: 'hive', name: 'The Hive', level: HIVE_LEVEL, start: HIVE_START, order: ['charger', 'queen'], gather: { charger: CHECKPOINTS[1], queen: CHECKPOINTS[3] } },
  belfry: { id: 'belfry', name: 'The Frozen Belfry', level: BELFRY_LEVEL, start: BELFRY_START, order: ['keeper', 'warden', 'wraith'],
    gather: { keeper: { x: BELFRY.x, z: 100 }, warden: { x: BELFRY.x, z: 26 }, wraith: { x: BELFRY.x, z: -53 } } },
};
Object.assign(BOSS_ROOMS, BELL_ROOMS);
