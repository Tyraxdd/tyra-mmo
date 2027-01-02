// The great attacks of the last six dungeons, one new thing to learn in each. belfry.js runs them: `start` when the
// boss reaches that point of its health, `tick` while it goes on, and END_CASTS for what is on the floor. No graphics.
'use strict';

const HUNT = { warn: 1.4, time: 10, speed: 4.6, radius: 4, bite: 0.5, damage: 0.11, drip: 1.7, pool: 2.6, lasts: 11 };
const HUES = { warn: 5.5, apart: 7, rounds: 3, radius: 5.5, out: 15, damage: 0.7, names: ['RED', 'BLUE', 'GOLD'] };
const STEPS = { warn: 3, time: 13, radius: 6.5, speed: 3.6, bite: 0.8, damage: 0.15 };
const ORBS = { count: 7, apart: 1.7, out: 22, speed: 3.4, radius: 1.8, sting: 0.07, burst: 0.2, heal: 0.02 };
const AVERT = { warn: 3, apart: 4.4, waves: 3, damage: 0.6 };
const STILL = { warn: 2.2, grace: 0.35, time: 4.4, apart: 5.6, waves: 3, damage: 0.45, slack: 0.5 };

// Data the screen never needs, and that must not be sent to it.
const quiet = (c, values) => { for (const [key, value] of Object.entries(values)) Object.defineProperty(c, key, { value, writable: true }); return c; };
const within = (e, c, r) => Math.hypot(e.x - c.x, e.z - c.z) < r;
// Is someone looking towards the point? (`face` is measured from +z towards +x.)
const lookingAt = (p, at) => Math.cos(p.face - Math.atan2(at.x - p.x, at.z - p.z)) > 0.2;

const END_GREAT = {
  hunt: {
    start(x) {
      const chosen = [...x.inside].sort(() => Math.random() - 0.5).slice(0, x.group >= 3 ? 2 : 1);
      for (const a of chosen) {
        // it starts on the far side of them from the middle, or anywhere if they stand in the middle
        const out = Math.hypot(a.p.x - x.room.x, a.p.z - x.room.z);
        const angle = out > 3 ? Math.atan2(x.room.z - a.p.z, x.room.x - a.p.x) : Math.random() * Math.PI * 2;
        quiet(x.cast('hunt', HUNT.time, { on: a, x: a.p.x + Math.cos(angle) * 14, z: a.p.z + Math.sin(angle) * 14, r: HUNT.radius }), { bite: 0, drip: HUNT.drip });
        a.say('It is coming for you! Keep ahead of it.');
      }
      x.say('THE HUNT! Lead it away from the others.');
    },
  },
  hues: {
    start(x) { Object.assign(x.big, { waves: HUES.rounds, wait: 0.5 }); x.centre(); x.say('SEVERAL COLOURS! Stand in the circle of yours.'); },
    tick(x, dt) {
      const b = x.big;
      if (b.waves <= 0 || (b.wait -= dt) > 0) return;
      b.waves--; b.wait = HUES.apart;
      const turn = Math.random() * Math.PI * 2;
      const spots = [0, 1, 2].map(hue => ({ x: x.room.x + Math.cos(turn + hue * Math.PI * 2 / 3) * HUES.out, z: x.room.z + Math.sin(turn + hue * Math.PI * 2 / 3) * HUES.out, r: HUES.radius, hue }));
      for (const s of spots) x.cast('hue', HUES.warn, { ...s });
      const order = [...x.inside].sort(() => Math.random() - 0.5), first = Math.floor(Math.random() * 3);
      order.forEach((a, i) => {
        const spot = spots[(first + i) % 3];
        x.cast('mark', HUES.warn, { on: a, x: a.p.x, z: a.p.z, r: 1.3, hue: spot.hue, to: { x: spot.x, z: spot.z, r: spot.r } });
        a.say(`Your colour is ${HUES.names[spot.hue]}!`);
      });
    },
  },
  steps: {
    start(x) {
      const on = x.prey.p;
      quiet(x.cast('walk', STEPS.warn + STEPS.time, { x: on.x, z: on.z, r: STEPS.radius, warn: STEPS.warn }), { bite: 0, goal: null });
      x.say('ONE SAFE PLACE, and it will not stand still. Get in and stay in.');
    },
  },
  orbs: {
    start(x) { Object.assign(x.big, { waves: ORBS.count, wait: 0.8, at: Math.random() * Math.PI * 2 }); x.centre(); x.say('ORBS! Catch every one before it reaches the middle.'); },
    tick(x, dt) {
      const b = x.big;
      if (b.waves <= 0 || (b.wait -= dt) > 0) return;
      b.waves--; b.wait = ORBS.apart;
      // each a short run on from the last
      b.at += (Math.random() < 0.5 ? -1 : 1) * (0.5 + Math.random() * 0.6);
      x.cast('orb', 30, { x: x.room.x + Math.cos(b.at) * ORBS.out, z: x.room.z + Math.sin(b.at) * ORBS.out, r: ORBS.radius });
    },
  },
  avert: {
    start(x) { Object.assign(x.big, { waves: AVERT.waves, wait: 0.4 }); x.centre(); x.say('THE EYE OPENS. Turn your back on it!'); },
    tick(x, dt) {
      const b = x.big;
      if (b.waves <= 0 || (b.wait -= dt) > 0) return;
      b.waves--; b.wait = AVERT.apart;
      x.cast('avert', AVERT.warn, { x: x.m.x, z: x.m.z, r: 5 });
    },
  },
  still: {
    start(x) { Object.assign(x.big, { waves: STILL.waves, wait: 0.4 }); x.centre(); x.say('STILLNESS. When the floor turns white, do not move at all.'); },
    tick(x, dt) {
      const b = x.big;
      if (b.waves <= 0 || (b.wait -= dt) > 0) return;
      b.waves--; b.wait = STILL.apart;
      quiet(x.cast('still', STILL.time, { x: x.room.x, z: x.room.z, r: x.room.far, warn: STILL.warn }), { from: new Map(), caught: new Set() });
    },
  },
};

// One moment of one thing on the floor. `x.drop(c)` takes it away.
const END_CASTS = {
  hunt(c, x, dt) {
    if (!x.inside.includes(c.on) || c.t >= c.total) return x.drop(c);
    const dx = c.on.p.x - c.x, dz = c.on.p.z - c.z, far = Math.hypot(dx, dz);
    if (c.t < HUNT.warn) return;
    const step = Math.min(far, HUNT.speed * dt);
    if (far > 0.01) { c.x += dx / far * step; c.z += dz / far * step; }
    if ((c.bite -= dt) <= 0) { c.bite = HUNT.bite; x.hit(p => within(p, c, c.r), HUNT.damage, { sure: true }); }
    if ((c.drip -= dt) <= 0) { c.drip = HUNT.drip; x.f.pools.push({ x: c.x, z: c.z, r: HUNT.pool, tick: 0.5, life: HUNT.lasts, tint: x.room.theme?.pool }); }
  },
  hue(c, x) { if (c.t >= c.total) x.drop(c); },
  mark(c, x) {
    if (!x.inside.includes(c.on)) return x.drop(c);
    c.x = c.on.p.x; c.z = c.on.p.z;
    if (c.t < c.total) return;
    x.drop(c);
    if (!within(c.on.p, c.to, c.to.r + 0.3)) c.on.blast(HUES.damage, { sure: true });
  },
  walk(c, x, dt) {
    if (c.t >= c.total) return x.drop(c);
    if (c.t < c.warn) return;
    if (!c.goal || Math.hypot(c.goal.x - c.x, c.goal.z - c.z) < 1) {
      const angle = Math.random() * Math.PI * 2, out = 6 + Math.random() * (Math.max(12, x.room.r - 10) - 6);
      c.goal = { x: x.room.x + Math.cos(angle) * out, z: x.room.z + Math.sin(angle) * out };
    }
    const dx = c.goal.x - c.x, dz = c.goal.z - c.z, far = Math.hypot(dx, dz) || 1;
    c.x += dx / far * STEPS.speed * dt; c.z += dz / far * STEPS.speed * dt;
    if ((c.bite -= dt) <= 0) { c.bite = STEPS.bite; x.hit(p => !within(p, c, c.r + 0.3), STEPS.damage, { sure: true }); }
  },
  orb(c, x, dt) {
    const taker = x.inside.find(a => within(a.p, c, c.r));
    if (taker) { x.drop(c); taker.blast(ORBS.sting, { sure: true }); return; }
    const dx = x.m.x - c.x, dz = x.m.z - c.z, far = Math.hypot(dx, dz);
    if (far < 3 || c.t >= c.total) {
      x.drop(c);
      x.hit(() => true, ORBS.burst, { sure: true });
      x.m.hp = Math.min(x.m.maxHp, x.m.hp + x.m.maxHp * ORBS.heal);
      return;
    }
    c.x += dx / far * ORBS.speed * dt; c.z += dz / far * ORBS.speed * dt;
  },
  avert(c, x) {
    // your own swings do not turn you round while it watches
    for (const a of x.inside) a.p.noTurn = 0.3;
    if (c.t < c.total) return;
    x.drop(c);
    x.hit(p => lookingAt(p, c), AVERT.damage, { sure: true });
  },
  still(c, x) {
    if (c.t >= c.total) return x.drop(c);
    if (c.t < c.warn + STILL.grace) return;
    for (const a of x.inside) {
      const at = c.from.get(a);
      if (!at) { c.from.set(a, { x: a.p.x, z: a.p.z }); continue; }
      if (!c.caught.has(a) && (Math.hypot(a.p.x - at.x, a.p.z - at.z) > STILL.slack || a.p.jump > 0)) { c.caught.add(a); a.blast(STILL.damage, { sure: true }); a.say('You moved!'); }
    }
  },
};
