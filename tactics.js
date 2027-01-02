// How creatures and champions fight. Rules only: no graphics, so it can move to the server.
'use strict';

// Every champion has its own two or three moves, used in turn. Warned moves are drawn from `m.fight`,
// the same way dungeon bosses' are, so standing out of the shape is how you avoid them.
//   slam  circle round itself      ring   safe only close in or far off   cone  a sweep in front
//   charge rushes down a line      leap   jumps onto a marked spot        drops circles fall on players
//   pools  leaves burning ground   lines  three lines fan out             summon calls helpers
//   harden takes much less damage for a while
const move = (kind, name, extra = {}) => ({ kind, name, ...extra });
const CHAMPION_MOVES = {
  'Old Puddle': [move('slam', 'Big Splash', { r: 5 }), move('summon', 'Splits Apart', { type: 'dewjelly' })],
  Ripplemaw: [move('ring', 'Ripple', { inner: 3.5, r: 10 }), move('drops', 'Spit', { count: 3, r: 2.4 })],
  Antlerjaw: [move('charge', 'Gore', { width: 2.6 }), move('cone', 'Antler Sweep', { r: 7, half: 0.9 })],
  'The Iron Horn': [move('harden', 'Iron Shell'), move('charge', 'Iron Rush', { width: 3.4 }), move('slam', 'Horn Quake', { r: 6 })],
  'Mother Morel': [move('pools', 'Spore Bloom', { count: 3, r: 2.8, tint: 'spore' }), move('summon', 'Sprouting', { type: 'sporeling', count: 3 })],
  'The Pale Light': [move('drops', 'Falling Stars', { count: 5, r: 2.2 }), move('ring', 'Pale Halo', { inner: 4, r: 12 })],
  'Snik the Trailblazer': [move('lines', 'Arrow Fan', { width: 1.6 }), move('summon', 'Whistle', { type: 'scout' }), move('leap', 'Vault', { r: 3 })],
  Hoarfang: [move('leap', 'Pounce', { r: 3.4 }), move('summon', 'Howl', { type: 'frostwolf', count: 2 })],
  Greyhowl: [move('cone', 'Frost Breath', { r: 9, half: 0.6, chill: true }), move('summon', 'Long Howl', { type: 'frostwolf', count: 3 }), move('charge', 'Lunge', { width: 2.4 })],
  'Elder Frostcap': [move('pools', 'Rime Spores', { count: 3, r: 2.8, tint: 'frost' }), move('ring', 'Cold Snap', { inner: 3.5, r: 10, chill: true })],
  'The Bell Spirit': [move('ring', 'Toll', { inner: 4.5, r: 12 }), move('slam', 'Echo', { r: 4.5 })],
  'Little Thunder': [move('slam', 'Stomp', { r: 5.5 }), move('drops', 'Snowballs', { count: 4, r: 2.4, chill: true })],
  'Old Whiteout': [move('cone', 'Whiteout', { r: 11, half: 0.75, chill: true }), move('drops', 'Avalanche', { count: 4, r: 3 }), move('leap', 'Landslide', { r: 4 })],
  'The Glacier King': [move('lines', 'Fissures', { width: 2.2, chill: true }), move('harden', 'Ice Plate'), move('slam', 'Crown Breaker', { r: 7 })],
  Gorehide: [move('charge', 'Trample', { width: 3.6 }), move('slam', 'Buck', { r: 4.5 })],
  'Chief Cinder': [move('pools', 'Firepots', { count: 4, r: 2.6, tint: 'fire' }), move('cone', 'Torch Sweep', { r: 8, half: 0.8 })],
  'The Siege Breaker': [move('lines', 'Cannonade', { width: 2.4 }), move('ring', 'Ground Pound', { inner: 4, r: 11 }), move('harden', 'Brace')],
};
for (const zone of LANDS) {
  const [name, moves] = zone.champion;
  CHAMPION_MOVES[name] = moves.map(([kind, title, extra]) => move(kind, title, extra));
}
const MOVE_SHARE = { slam: 0.3, ring: 0.3, cone: 0.3, charge: 0.28, leap: 0.28, drops: 0.22, lines: 0.26, pools: 0.08 };

// Every third move is the champion's signature: a pattern to read, which hurts badly if you get it wrong.
//   inout    out of the circle, then straight back in        cross    four lines, then four more between them
//   sweep    three sweeps that walk round it                 barrage  one circle after another under your feet
const SIGNATURES = {
  'Old Puddle': ['inout', 'Tidal Pull'], Ripplemaw: ['barrage', 'Geyser Chain'], Antlerjaw: ['sweep', 'Thrashing Antlers'],
  'The Iron Horn': ['cross', 'Iron Star'], 'Mother Morel': ['barrage', 'Bursting Caps'], 'The Pale Light': ['inout', 'Eclipse'],
  'Snik the Trailblazer': ['sweep', 'Blade Dance'], Hoarfang: ['barrage', 'Frenzy'], Greyhowl: ['sweep', 'Winter Gale'],
  'Elder Frostcap': ['inout', 'Deep Freeze'], 'The Bell Spirit': ['inout', 'Great Toll'], 'Little Thunder': ['barrage', 'Tantrum'],
  'Old Whiteout': ['sweep', 'Blizzard Wheel'], 'The Glacier King': ['cross', 'Shattered Crown'], Gorehide: ['cross', 'Stampede'],
  'Chief Cinder': ['barrage', 'Firestorm'], 'The Siege Breaker': ['inout', 'Siege Breach'],
};
const SIGNATURE_SHARE = { inout: 0.5, cross: 0.45, sweep: 0.45, barrage: 0.3 };
for (const zone of LANDS) SIGNATURES[zone.champion[0]] = [zone.champion[2], zone.champion[3]];
// world bosses have no line of their own in the list: each gets one of the four, always the same
const signatureOf = name => SIGNATURES[name] || [Object.keys(SIGNATURE_SHARE)[name.length % 4], 'Cataclysm'];

// Queues a signature's parts. `later` runs a part after a wait; the boss stands and casts until all have landed.
function signature(m, kind, face, world, warn, later) {
  const wide = m.event === 'boss' ? 1.35 : 1, at = { x: m.x, z: m.z };
  if (kind === 'inout') {
    warn({ shape: 'circle', ...at, r: 6.5 * wide }, 1.9);
    later(1.9, () => warn({ shape: 'donut', ...at, inner: 5 * wide, r: 16 * wide }, 1.7));
  } else if (kind === 'cross') {
    const star = turn => { for (let i = 0; i < 4; i++) warn({ shape: 'line', ...at, angle: face + turn + i * Math.PI / 2, length: 16 * wide, width: 2.8 * wide }, 1.7); };
    star(0);
    later(1.7, () => star(Math.PI / 4));
  } else if (kind === 'sweep') {
    const cone = i => () => warn({ shape: 'cone', ...at, r: 11 * wide, angle: face + i * TURN, half: 1.15 }, 1.5);
    cone(0)();
    later(1.0, cone(1));
    later(2.0, cone(2));
  } else {
    const drop = () => { for (const a of world.players) warn({ shape: 'circle', x: a.p.x, z: a.p.z, r: 3 * wide }, 1.1); };
    drop();
    for (let i = 1; i < 4; i++) later(0.7 * i, drop);
  }
}
const TURN = Math.PI * 2 / 3;

// Helpers a champion can call wait out of sight until they are called.
for (const spawn of [...SPAWNS]) {
  const champion = spawn[4]?.champion;
  for (const m of CHAMPION_MOVES[champion] || []) {
    if (m.kind !== 'summon') continue;
    for (let i = 0; i < (m.count || 2); i++) SPAWNS.push([m.type, Math.max(1, spawn[1] - 1), spawn[2], spawn[3], { summon: champion, deadT: Infinity }]);
  }
}

const newFight = () => ({ casts: [], pools: [], rocks: [], stings: [], next: 2.5, turn: 0 });
const inLine = (c, p) => {
  const dx = p.x - c.x, dz = p.z - c.z, along = dx * Math.cos(c.angle) + dz * Math.sin(c.angle);
  return along >= -0.5 && along <= c.length && Math.abs(dz * Math.cos(c.angle) - dx * Math.sin(c.angle)) <= c.width / 2 + 0.3;
};
function inShape(c, p) {
  const d = Math.hypot(p.x - c.x, p.z - c.z);
  if (c.shape === 'line') return inLine(c, p);
  if (c.shape === 'donut') return d >= c.inner && d <= c.r;
  if (c.shape === 'cone') {
    const off = Math.atan2(p.z - c.z, p.x - c.x) - c.angle;
    return d <= c.r && Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) <= c.half;
  }
  return d <= c.r;
}

// ---- champions ----
// `world` is { players (standing, in this area), monsters, say(text, x, z) }. Returns true while it is busy.
function championTick(m, target, dt, world) {
  const moves = CHAMPION_MOVES[m.champion];
  if (!moves) return false;
  const f = m.fight ||= newFight();
  m.shell = Math.max(0, (m.shell || 0) - dt);
  f.shield = m.shell > 0;
  for (let i = f.pools.length - 1; i >= 0; i--) {
    const pool = f.pools[i];
    if ((pool.t -= dt) <= 0) { f.pools.splice(i, 1); continue; }
    if ((pool.tick -= dt) > 0) continue;
    pool.tick = 0.9;
    for (const a of world.players) if (inShape(pool, a.p)) a.blast(MOVE_SHARE.pools * MOB_RATE.marked * (m.level <= 8 ? 0.6 : m.level <= 15 ? 0.8 : 1), { low: pool.low });
  }
  const queue = f.later ||= [];
  if (f.casts.length || queue.length) {
    for (let i = queue.length - 1; i >= 0; i--) if ((queue[i].t -= dt) <= 0) queue.splice(i, 1)[0].run();
    for (let i = f.casts.length - 1; i >= 0; i--) {
      const c = f.casts[i];
      if ((c.t += dt) < c.total) continue;
      f.casts.splice(i, 1);
      c.land();
    }
    return true;
  }
  const p = target.p, far = Math.hypot(p.x - m.x, p.z - m.z);
  if ((f.next -= dt) > 0 || far > 18) return false;
  f.next = 4;
  f.count = (f.count || 0) + 1;
  const [pattern, title] = signatureOf(m.champion);
  const special = f.count % 3 === 0;
  const mv = special ? { kind: pattern, name: title + '!' } : moves[f.turn++ % moves.length];
  // the first zones' champions teach the dance without punishing it as hard
  const soft = m.level <= 8 ? 0.6 : m.level <= 15 ? 0.8 : 1;
  world.say(mv.name, m.x, m.z);
  const face = Math.atan2(p.z - m.z, p.x - m.x);
  m.face = Math.atan2(p.x - m.x, p.z - m.z);
  const strike = c => {
    for (const a of world.players) {
      if (!inShape(c, a.p)) continue;
      a.blast((special ? SIGNATURE_SHARE[mv.kind] : MOVE_SHARE[mv.kind]) * soft * MOB_RATE.marked, { low: c.low });
      if (mv.chill) a.chill();
    }
  };
  // one warned shape; `after` is what happens besides the damage
  const warn = (shape, total = 1.4, after = null) => {
    const c = { t: 0, total, low: mv.low, ...shape };
    c.land = () => { strike(c); after?.(c); };
    f.casts.push(c);
    return c;
  };
  const jump = spot => { Object.assign(m, clampToWorld(spot.x, spot.z)); };
  if (special) signature(m, pattern, face, world, warn, (t, run) => queue.push({ t, run }));
  else if (mv.kind === 'slam') warn({ shape: 'circle', x: m.x, z: m.z, r: mv.r });
  else if (mv.kind === 'ring') warn({ shape: 'donut', x: m.x, z: m.z, r: mv.r, inner: mv.inner }, 1.6);
  else if (mv.kind === 'cone') warn({ shape: 'cone', x: m.x, z: m.z, r: mv.r, angle: face, half: mv.half });
  else if (mv.kind === 'charge') {
    const length = Math.min(18, far + 5);
    warn({ shape: 'line', x: m.x, z: m.z, angle: face, length, width: mv.width }, 1.2,
      c => jump({ x: c.x + Math.cos(c.angle) * (length - 1), z: c.z + Math.sin(c.angle) * (length - 1) }));
  } else if (mv.kind === 'leap') warn({ shape: 'circle', x: p.x, z: p.z, r: mv.r }, 1.3, jump);
  else if (mv.kind === 'drops' || mv.kind === 'pools') {
    const spots = world.players.map(a => ({ x: a.p.x, z: a.p.z }));
    while (spots.length < mv.count) spots.push({ x: p.x + (Math.random() - 0.5) * 11, z: p.z + (Math.random() - 0.5) * 11 });
    spots.slice(0, Math.max(mv.count, world.players.length)).forEach((s, i) => {
      const c = warn({ shape: 'circle', x: s.x, z: s.z, r: mv.r }, 1.2 + i * 0.12,
        mv.kind === 'pools' ? () => f.pools.push({ x: s.x, z: s.z, r: mv.r, t: 7, tick: 0.5, tint: mv.tint }) : null);
      if (mv.kind === 'pools') c.land = () => f.pools.push({ x: s.x, z: s.z, r: mv.r, t: 7, tick: 0.5, tint: mv.tint });
    });
  } else if (mv.kind === 'lines') {
    // side by side, not fanned out from one spot: there is always a gap as wide as a rake to stand in
    for (const off of [-2, 0, 2]) {
      const side = off * mv.width;
      warn({ shape: 'line', x: m.x - Math.sin(face) * side, z: m.z + Math.cos(face) * side, angle: face, length: 16, width: mv.width });
    }
  } else if (mv.kind === 'harden') { m.shell = 4; f.shield = true; }
  else if (mv.kind === 'summon') {
    // no warning on the ground: calling for help hurts nobody. The champion just stands a moment as it calls.
    queue.push({ t: 0.9, run: () => {
      world.monsters.filter(o => o.summon === m.champion && o.deadT > 0).forEach((o, i) => {
        const a = i * 2.4 + Math.random();
        Object.assign(o, clampToWorld(m.x + Math.cos(a) * 2.6, m.z + Math.sin(a) * 2.6), { deadT: 0, hp: o.maxHp, angry: true, fight: null });
      });
    } });
  }
  return true;
}

// ---- ordinary creatures ----
// Each kind of body has a habit of its own. Returns true when the habit is moving the creature this moment.
//   jelly hops in          wolf circles, then lunges   boar and penguin charge      beetle curls up
//   goblin runs for help   treant roots your feet      yeti slams the ground        golem hardens
//   wisp slips away        shroom bursts into spores when it dies
const WARN_GAP = 1.6;      // no two warned habits start on one player closer together than this
function creatureTick(m, target, dt, world) {
  const body = m.def.body || 'jelly', p = target.p;
  m.shell = Math.max(0, (m.shell || 0) - dt);
  const dx = p.x - m.x, dz = p.z - m.z, d = Math.hypot(dx, dz) || 1, frozen = m.freezeT > 0;
  m.habitT = (m.habitT ?? 2 + Math.random() * 4) - dt;
  const cast = m.fight?.casts[0];
  if (cast) {
    if (frozen) return true;        // freezing holds the blow back
    if ((cast.t += dt) >= cast.total) { m.fight.casts.length = 0; cast.land(); }
    return true;
  }
  if (m.dash) {
    if (frozen || (m.dash.t -= dt) <= 0) m.dash = null;
    else { world.travel(m, { x: m.x + m.dash.x * 10, z: m.z + m.dash.z * 10 }, m.dash.speed * dt); m.face = Math.atan2(m.dash.x, m.dash.z); return true; }
  }
  if (m.shell > 0) return true;     // curled up: it does nothing else
  if (frozen) return false;
  const dash = (x, z, speed, t) => { const l = Math.hypot(x, z) || 1; m.dash = { x: x / l, z: z / l, speed, t }; };
  const warn = (shape, total, share, after) => {
    if (world.clock < (target.warnAt || 0)) return false;
    target.warnAt = world.clock + WARN_GAP;
    const c = { t: 0, total, ...shape };
    c.land = () => {
      for (const a of world.players) if (inShape(c, a.p)) { a.blast(share * MOB_RATE.dmg, { low: c.low }); after?.(a); }
      if (c.shape === 'line') Object.assign(m, clampToWorld(c.x + Math.cos(c.angle) * (c.length - 1.2), c.z + Math.sin(c.angle) * (c.length - 1.2)));
    };
    (m.fight ||= newFight()).casts.push(c);
    return true;
  };
  const ready = m.habitT <= 0;
  if (body === 'jelly' && ready && d > 3.5 && d < 12) { m.habitT = 5 + Math.random() * 4; dash(dx, dz, 13, 0.3); return true; }
  if (body === 'wolf') {
    if (ready && d > 2.5 && d < 9) { m.habitT = 4 + Math.random() * 3; dash(dx, dz, 15, Math.min(0.4, d / 15)); return true; }
    if (d > 3.5 && d < 11) {       // comes round the side, not straight on
      const side = m.id % 2 ? 1 : -1;
      world.travel(m, { x: p.x - dz / d * side * d * 0.6, z: p.z + dx / d * side * d * 0.6 }, m.def.chase * 1.1 * dt);
      return true;
    }
  }
  if ((body === 'boar' || body === 'penguin') && ready && d > 4.5 && d < 12 &&
    warn({ shape: 'line', x: m.x, z: m.z, angle: Math.atan2(dz, dx), length: Math.min(14, d + 2.5), width: 1.8 }, 0.9, 0.08)) { m.habitT = 8 + Math.random() * 4; return true; }
  if (body === 'treant' && ready && d < 5 && warn({ shape: 'circle', x: p.x, z: p.z, r: 2 }, 1.2, 0.05, a => a.root(0.9))) { m.habitT = 11 + Math.random() * 4; return true; }
  if (body === 'yeti' && ready && d < 4.5 && warn({ shape: 'circle', x: m.x, z: m.z, r: 3.8 }, 1.2, 0.11)) { m.habitT = 9 + Math.random() * 4; return true; }
  if (body === 'beetle' && ready && m.hp < m.maxHp) { m.habitT = 10 + Math.random() * 4; m.shell = 2.2; world.say('Curls up', m.x, m.z); return true; }
  if (body === 'golem' && !m.hardened && m.hp < m.maxHp * 0.5) { m.hardened = true; m.shell = 3; world.say('Hardens', m.x, m.z); return true; }
  if (body === 'goblin' && !m.fled && m.hp < m.maxHp * 0.4) {
    m.fled = true; dash(-dx, -dz, 6.5, 1.3); world.say('Help!', m.x, m.z);
    for (const o of world.monsters) if (o.def.body === 'goblin' && o.deadT <= 0 && !o.champion && Math.hypot(o.x - m.x, o.z - m.z) < 14) o.angry = true;
    return true;
  }
  if (body === 'wisp' && ready && d < 3.5) {
    m.habitT = 6 + Math.random() * 3;
    Object.assign(m, clampToWorld(m.x - dx / d * 6, m.z - dz / d * 6));
    world.say('Slips away', m.x, m.z);
    return true;
  }
  return false;
}
// A creature that has calmed down or died forgets what it was doing.
function settle(m) { m.fight = null; m.dash = null; m.shell = 0; m.fled = false; m.hardened = false; }

// ---- the Hive's soldiers ----
// The big bees of the swarms have real attacks: each is marked on the floor first, and costs dearly if you stand in it.
const SOLDIER_MOVES = [
  { name: 'Sting Lunge', shape: 'line', reach: 11, warn: 1.3, share: 0.3, width: 2.4 },      // step aside
  { name: 'Wing Sweep', shape: 'cone', reach: 6, warn: 1.4, share: 0.3, r: 6.5, half: 0.9 }, // get round it
  { name: 'Venom Slam', shape: 'circle', reach: 5, warn: 1.6, share: 0.35, r: 4.5 },         // back away
];
function soldierTick(m, target, dt, world) {
  const p = target.p, dx = p.x - m.x, dz = p.z - m.z, d = Math.hypot(dx, dz) || 1, frozen = m.freezeT > 0;
  m.habitT = (m.habitT ?? 1.5 + Math.random() * 2) - dt;
  const cast = m.fight?.casts[0];
  if (cast) {
    if (frozen) return true;        // freezing holds the blow back
    if ((cast.t += dt) >= cast.total) { m.fight.casts.length = 0; cast.land(); }
    return true;
  }
  if (frozen || m.habitT > 0 || d > 11 || world.clock < (target.warnAt || 0) || crossesWall(m, p)) return false;
  const moves = m.def.moves || SOLDIER_MOVES;                  // the later dungeons' swarms bring their own
  const turn = m.turn ?? m.id, next = moves[turn % moves.length];
  const mv = d <= next.reach ? next : moves.reduce((a, b) => b.reach > a.reach ? b : a);       // too far off for that one: its longest
  if (d > mv.reach + 1) return false;
  m.turn = turn + 1;
  m.habitT = 5 + Math.random() * 2;
  target.warnAt = world.clock + WARN_GAP;                     // two bees do not start on you in the same breath
  const angle = Math.atan2(dz, dx);
  m.face = Math.atan2(dx, dz);
  const c = mv.shape === 'line' ? { shape: 'line', x: m.x, z: m.z, angle, length: Math.min(13, d + 3), width: mv.width }
    : mv.shape === 'cone' ? { shape: 'cone', x: m.x, z: m.z, r: mv.r, angle, half: mv.half }
    : mv.shape === 'donut' ? { shape: 'donut', x: m.x, z: m.z, r: mv.r, inner: mv.inner } : { shape: 'circle', x: m.x, z: m.z, r: mv.r };
  Object.assign(c, { t: 0, total: mv.warn, low: mv.low });
  c.land = () => {
    for (const a of world.players) if (inShape(c, a.p) && !crossesWall(c, a.p)) a.blast(mv.share, { low: c.low });
    if (c.shape !== 'line') return;
    const end = { x: c.x + Math.cos(angle) * (c.length - 1.2), z: c.z + Math.sin(angle) * (c.length - 1.2) };
    if (!crossesWall(c, end)) Object.assign(m, clampToWorld(end.x, end.z));
  };
  (m.fight ||= newFight()).casts.push(c);
  world.say(mv.name, m.x, m.z);
  return true;
}

// ---- elites ----
// The leader of an elite pack has two skill checks and takes turns with them. Every ground's pairs differ.
const ELITE_MOVES = [
  { name: 'Crushing Leap', shape: 'leap', warn: 1.4, share: 0.38, r: 4 },                 // get off the marked spot
  { name: 'Rending Sweep', shape: 'cone', warn: 1.4, share: 0.34, r: 7.5, half: 1.1 },    // get behind it
  { name: 'Ring of Ruin', shape: 'donut', warn: 1.7, share: 0.4, r: 11, inner: 3.2 },     // stay close
  { name: 'Headlong Rush', shape: 'line', warn: 1.3, share: 0.36, width: 3 },             // step aside
  { name: 'Ground Breaker', shape: 'circle', warn: 1.7, share: 0.4, r: 6 },               // back away
];
// A veteran has one blow of its own, the same for all of its kind. The sweep runs along the ground: jump it.
const KEEN_MOVES = [
  { name: 'Heavy Swing', shape: 'cone', warn: 1.3, share: 0.28, r: 6.5, half: 0.9 },       // get behind it
  { name: 'Ground Sweep', shape: 'circle', warn: 1.5, share: 0.3, r: 5.5, low: true },     // jump
  { name: 'Lunge', shape: 'line', warn: 1.2, share: 0.28, width: 2.6 },                    // step aside
  { name: 'Backlash', shape: 'donut', warn: 1.6, share: 0.3, r: 9, inner: 3 },             // stay close
];
const keenMove = type => KEEN_MOVES[[...type].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % KEEN_MOVES.length];
function eliteTick(m, target, dt, world) {
  const p = target.p, dx = p.x - m.x, dz = p.z - m.z, d = Math.hypot(dx, dz) || 1, frozen = m.freezeT > 0;
  m.habitT = (m.habitT ?? 1.5 + Math.random() * 1.5) - dt;
  const cast = m.fight?.casts[0];
  if (cast) {
    if (frozen) return true;
    if ((cast.t += dt) >= cast.total) { m.fight.casts.length = 0; cast.land(); }
    return true;
  }
  if (frozen || m.habitT > 0 || d > (m.keen ? 7 : 12)) return false;
  m.turn = (m.turn ?? 0) + 1;
  const first = (Math.abs(Math.round(m.homeZ / 400)) + (m.elite || 0)) % ELITE_MOVES.length;
  const mv = m.keen ? keenMove(m.type) : ELITE_MOVES[(first + (m.turn % 2) * 2) % ELITE_MOVES.length];
  m.habitT = (m.keen ? 6.5 : 5) + Math.random() * 2;
  const angle = Math.atan2(dz, dx), soft = m.level <= 8 ? 0.6 : m.level <= 15 ? 0.8 : 1;
  m.face = Math.atan2(dx, dz);
  const c = mv.shape === 'line' ? { shape: 'line', x: m.x, z: m.z, angle, length: Math.min(15, d + 4), width: mv.width }
    : mv.shape === 'cone' ? { shape: 'cone', x: m.x, z: m.z, r: mv.r, angle, half: mv.half }
    : mv.shape === 'donut' ? { shape: 'donut', x: m.x, z: m.z, r: mv.r, inner: mv.inner }
    : mv.shape === 'leap' ? { shape: 'circle', x: p.x, z: p.z, r: mv.r } : { shape: 'circle', x: m.x, z: m.z, r: mv.r };
  Object.assign(c, { t: 0, total: mv.warn, low: mv.low });
  c.land = () => {
    for (const a of world.players) if (inShape(c, a.p)) a.blast(mv.share * soft * MOB_RATE.marked, { low: c.low });
    if (mv.shape === 'leap') Object.assign(m, clampToWorld(c.x, c.z));
    else if (mv.shape === 'line') Object.assign(m, clampToWorld(c.x + Math.cos(angle) * (c.length - 1.2), c.z + Math.sin(angle) * (c.length - 1.2)));
  };
  (m.fight ||= newFight()).casts.push(c);
  world.say(mv.name, m.x, m.z);
  return true;
}

// ---- rare visitors ----
// Now and then something comes back golden or far too big. `kills` is what it counts for in the bestiary.
const RARES = {
  golden: { chance: 1 / 300, hp: 4, xp: 5, kills: 25, trophy: 0.25, label: 'Golden' },
  giant: { chance: 1 / 180, hp: 6, xp: 6, kills: 10, trophy: 0.1, label: 'Giant' },
  // pack leaders never just turn up: they gather a pack of their own (formPack below)
  raging: { chance: 0, hp: 3.5, xp: 4, kills: 5, trophy: 0.08, label: 'Raging', lead: 'Its pack hits far harder while it lives.' },
  mending: { chance: 0, hp: 3.5, xp: 4, kills: 5, trophy: 0.08, label: 'Mending', lead: 'It heals its pack. Bring it down first.' },
  stoneskin: { chance: 0, hp: 2.5, xp: 4, kills: 5, trophy: 0.08, label: 'Stoneskin', lead: 'Nearly unhurt while its pack stands.' },
  bursting: { chance: 0, hp: 3.5, xp: 4, kills: 5, trophy: 0.08, label: 'Bursting', lead: 'Each of its pack bursts as it falls. Step away.' },
};
function rollRare(m, force) {
  let roll = Math.random();
  m.rare = force || Object.keys(RARES).find(k => (roll -= RARES[k].chance) < 0) || null;
  const was = m.maxHp;
  m.maxHp = Math.round(m.fullHp * (m.rare ? RARES[m.rare].hp : 1));
  if (m.maxHp !== was) m.hp = m.maxHp;
  return m.rare;
}

// ---- special packs ----
// Every so often a leader calls three of its neighbours together somewhere in the hunting ground.
// `first`, `next`: seconds until one gathers. `stays`: how long it waits to be found.
const PACK_TIMES = { first: [60, 120], next: [150, 260], stays: 300 };
const PACK_BURST = { time: 1.4, radius: 3.5, share: 0.14 };
const LEADS = Object.keys(RARES).filter(k => RARES[k].lead);
const ordinary = m => !m.champion && !m.elite && !m.keen && !m.event && !m.summon && !m.def.boss && !m.def.still && !m.rare && m.pack === undefined && m.deadT <= 0 && !m.angry;

// Gathers a pack in `zone`, a walk away from `near`. Returns its members, the leader first, or null.
function formPack(monsters, zone, near, trait = LEADS[Math.random() * LEADS.length | 0]) {
  const free = monsters.filter(m => m.area === zone && ordinary(m));
  const apart = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const leaders = free.filter(m => apart(m, near) > 25 && apart(m, near) < 70);
  const leader = leaders[Math.random() * leaders.length | 0];
  if (!leader) return null;
  const crew = free.filter(m => m !== leader && apart(m, leader) < 60).sort((a, b) => apart(a, leader) - apart(b, leader)).slice(0, 3);
  if (crew.length < 3) return null;
  const pack = [leader, ...crew];
  pack.forEach((m, i) => {
    m.was = { homeX: m.homeX, homeZ: m.homeZ, dmg: m.dmg };
    if (i) {
      const a = i * Math.PI * 2 / 3, at = clampToWorld(leader.x + Math.cos(a) * 3, leader.z + Math.sin(a) * 3);
      Object.assign(m, { ...at, homeX: at.x, homeZ: at.z, stroll: null, lead: leader.id });
    }
    m.pack = 'lead-' + leader.id;
    m.dmg *= i ? (trait === 'raging' ? 1.6 : 1) : 1.3;
    m.burst = trait === 'bursting';
  });
  rollRare(leader, trait);
  leader.hp = leader.maxHp;
  return pack;
}
// A member goes back to being an ordinary creature of its own spot.
function leavePack(m) {
  if (!m.was) return;
  Object.assign(m, m.was, { was: null, pack: undefined, lead: null, burst: false });
}
