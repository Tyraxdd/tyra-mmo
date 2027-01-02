// Computer-controlled players: they fill your group when you queue for a dungeon.
// Rules only, no graphics: each bot presses the same buttons a player would.
'use strict';

// Press the button for a spell, if it can be used on this.
function use(bot, sk, target) {
  const { sim } = bot, p = sim.player, c = sim.character;
  const info = sim.skillInfo(sk.id);
  if (p.cds[sk.id] > 0 || p.mana < info.cost) return false;
  if (sk.needs && (p.charges || 0) < sk.needs) return false;
  if (target && (sk.kind === 'damage' || sk.atTarget) && dist(p, target) - target.def.size * 0.5 > sk.range) return false;
  if (target && (sk.kind === 'damage' || sk.atTarget) && !sim.sees(target)) return false;
  c.bar[0] = sk.id;
  if (target) sim.setTarget(target);
  if (info.castTime) sim.setDir(null);
  const before = p.gcd;
  sim.cast(0);
  return p.gcd > before || !!p.casting;
}

// The group used to watch the game play itself in the open world (testing).
const BOT_PARTY = [
  { classId: 'paladin', name: 'Bram', role: 'tank' },
  { classId: 'priest', name: 'Elin', role: 'healer' },
  { classId: 'wizard', name: 'Joss', role: 'ranged' },
  { classId: 'rogue', name: 'Nyx', role: 'melee' },
];
const BOT_LEVEL = 22;

function createParty(level = BOT_LEVEL) {
  const world = { members: [], drops: [], nextDropId: 1 };
  // the hunting ground whose levels fit the group
  const zone = TILES.slice(1).find(t => { const [lo, hi] = t.levels.split('-').map(Number); return level >= lo && level <= hi; }) || TILES[1];

  const bots = BOT_PARTY.map(spec => {
    const c = newCharacter(spec.classId);
    Object.assign(c, { name: spec.name, level, look: randomLook() });
    // everything the trainer would have taught by now
    const known = CLASSES[spec.classId].skills.filter(sk => sk.level <= level && !sk.trap);
    for (const sk of known) c.ranks[sk.id] = 2;
    const sim = createSim(c, world, 'bots');
    sim.testGear();
    for (const item of [...c.bag]) sim.equip(item.id);
    sim.events.length = 0;
    return { ...spec, sim, known, think: 0, feed: [] };
  });
  const tank = bots[0];
  const monsters = tank.sim.monsters;

  // start beside the nearest monsters of the zone
  const inZone = monsters.filter(m => tileAt(m.homeX, m.homeZ)?.id === zone.id);
  const centre = inZone.reduce((sum, m) => ({ x: sum.x + m.homeX / inZone.length, z: sum.z + m.homeZ / inZone.length }), { x: 0, z: 0 });
  bots.forEach((bot, i) => {
    Object.assign(bot.sim.player, { x: centre.x + (i % 2) * 2 - 1, z: centre.z + Math.floor(i / 2) * 2, hp: bot.sim.stats().maxHp });
  });

  const alive = bot => bot.sim.player.deadT <= 0;
  const health = bot => bot.sim.player.hp / bot.sim.stats().maxHp;
  const manaLeft = bot => bot.sim.player.mana / manaMax(bot.sim.character.level);
  const living = () => monsters.filter(m => m.deadT <= 0);
  const fighting = () => living().filter(m => m.angry && bots.some(b => alive(b) && dist(b.sim.player, m) < 30));
  const toward = (from, to) => { const d = dist(from, to) || 1; return { x: (to.x - from.x) / d, z: (to.z - from.z) / d }; };

  let prey = null, stuck = 0;
  // The tank picks what to pull next: a close monster with company is the most worth it.
  function choosePrey() {
    const me = tank.sim.player;
    const near = living().filter(m => !m.angry && tileAt(m.homeX, m.homeZ)?.id === zone.id);
    const worth = m => dist(me, m) - 4 * near.filter(o => dist(o, m) < 7).length;
    return near.sort((a, b) => worth(a) - worth(b))[0] || null;
  }

  function fight(bot, enemies) {
    const { sim } = bot, p = sim.player;
    const of = kind => bot.known.filter(sk => sk.kind === kind);
    const hurt = bots.filter(alive).sort((a, b) => health(a) - health(b))[0];
    // the healer looks after the others first
    if (bot.role === 'healer' && hurt && health(hurt) < 0.8) {
      for (const sk of [...of('heal'), ...of('shield')]) if (use(bot, sk)) return true;
    }
    if (health(bot) < 0.45) sim.usePotion('health');
    if (manaLeft(bot) < 0.3) sim.usePotion('mana');

    // everyone works on the tank's enemy; a tank grabs whatever is chewing on a friend
    const loose = enemies.find(m => m.threat && bot.role === 'tank' && dist(p, m) < 8 && !m.tauntT);
    if (loose && enemies.length > 1) for (const sk of of('taunt')) if (use(bot, sk)) return true;
    let target = tank.sim.player.target;
    if (!target || target.deadT > 0 || !target.angry) target = enemies.sort((a, b) => dist(p, a) - dist(p, b))[0];
    if (!target) return false;
    // the wizard picks the healthiest enemy, so it is still standing when a long cast lands
    if (bot.role === 'ranged') target = [...enemies].sort((a, b) => b.hp - a.hp)[0];
    sim.setTarget(target);

    const melee = bot.role === 'tank' || bot.role === 'melee';
    const gap = dist(p, target) - target.def.size * 0.5;
    if (melee && gap > 5) for (const sk of of('blink')) if (use(bot, sk, target)) return true;
    for (const sk of of('buff')) if (!p.buffs[sk.id] && use(bot, sk)) return true;

    const crowd = sk => enemies.filter(m => dist(m, sk.atTarget ? target : p) <= sim.skillInfo(sk.id).radius + m.def.size * 0.5).length;
    const areas = of('aoe').filter(sk => crowd(sk) >= (sk.cd > 6 ? 3 : 2)).sort((a, b) => b.cd - a.cd);
    for (const sk of areas) {
      if (!sk.atTarget && sk.follow && sim.zones.some(z => z.id === sk.id)) continue;
      if (use(bot, sk, sk.atTarget ? target : null)) return true;
    }
    // strongest ready attack
    // (long casts are saved for targets with plenty of health left)
    const quick = sk => sk.channel || sim.skillInfo(sk.id).castTime <= 1.3 || (enemies.length === 1 && target.hp > target.maxHp * 0.9);
    for (const sk of of('damage').filter(quick).sort((a, b) => !!b.spends - !!a.spends || b.cd - a.cd || b.base - a.base)) if (use(bot, sk, target)) return true;
    return false;
  }

  function steer(bot, enemies) {
    const { sim } = bot, p = sim.player, lead = tank.sim.player;
    const go = point => sim.setDir(toward(p, point));
    const stop = () => sim.setDir(null);
    if (p.casting) return stop();

    if (enemies.length) {
      const target = p.target && p.target.deadT <= 0 ? p.target : enemies[0];
      const gap = dist(p, target) - target.def.size * 0.5;
      const reach = bot.role === 'ranged' ? 8 : bot.role === 'healer' ? 10 : 2.2;
      // casters step back from anything that gets on them
      if (reach > 5 && gap < 2 && dist(p, lead) > 2) return go(lead);
      if (gap > reach) return go(target);
      p.face = Math.atan2(target.x - p.x, target.z - p.z);
      return stop();
    }
    // after a fight, pick up what dropped
    const mine = sim.drops.filter(d => d.claim === bot.name);
    if (mine.length) {
      if (dist(p, mine[0]) > 1.2) return go(mine[0]);
      sim.pickup(mine[0].id);
      mine[0].claim = null;
      return stop();
    }
    if (bot !== tank) {
      const spot = { x: lead.x + [0, -2.2, 2.2, 0][bots.indexOf(bot)], z: lead.z + 2.5 };
      return dist(p, spot) > 1.5 ? go(spot) : stop();
    }
    // the tank leads, but waits for the group and for everyone to get their breath back
    const behind = bots.some(b => alive(b) && dist(b.sim.player, p) > 12);
    const tired = bots.some(b => alive(b) && (health(b) < 0.6 || (b.role !== 'melee' && manaLeft(b) < 0.3)));
    if (behind || tired) return stop();
    if (!prey || prey.deadT > 0 || prey.angry || stuck > 12) { prey = choosePrey(); stuck = 0; }
    if (!prey) return stop();
    sim.setTarget(prey);
    if (dist(p, prey) > 6) return go(prey);
    for (const sk of bot.known) if ((sk.kind === 'blink' || sk.kind === 'damage') && sk.range !== 0 && use(bot, sk, prey)) return;
    return go(prey);
  }

  // Each dropped item is called by someone: whoever can wear it, or the one with the emptiest bag.
  function shareLoot() {
    for (const drop of world.drops) {
      if (drop.claim !== undefined) continue;
      if (drop.only !== undefined) { drop.claim = drop.only; continue; }      // a personal piece is its owner's
      const fits = bots.filter(b => b.sim.canWear(drop.item));
      drop.claim = (fits.length ? fits : bots).sort((a, b) => a.sim.character.bag.length - b.sim.character.bag.length)[0].name;
    }
  }
  // Put on what is better, and break down the rest.
  function sortBag(bot) {
    const { sim } = bot, c = sim.character;
    const worth = item => Object.values(item.stats).reduce((a, b) => a + b, 0);
    for (const item of [...c.bag]) {
      const worn = EQUIP_SLOTS.filter(s => s.type === item.slot).map(s => c.equip[s.id]);
      if (sim.canWear(item) && worn.some(w => !w || worth(item) > worth(w))) {
        sim.equip(item.id);
        bot.feed.push({ text: `equips ${item.name}`, rarity: item.rarity });
      }
    }
    if (c.bag.length > 12) for (const item of c.bag.slice(0, -8)) sim.salvage(item.id);
  }

  function update(dt) {
    shareLoot();
    const enemies = fighting();
    stuck = enemies.length ? 0 : stuck + dt;
    for (const bot of bots) {
      const { sim } = bot, p = sim.player;
      if (p.travel) {             // defeated: run back to the group
        const friend = bots.find(b => b !== bot && alive(b) && !b.sim.player.travel);
        const at = friend ? friend.sim.player : centre;
        Object.assign(p, { x: at.x + 1, z: at.z + 1, travel: null, combatT: 0, dir: null });
      }
      if (alive(bot)) {
        if ((bot.think -= dt) <= 0) {
          bot.think = 0.12 + Math.random() * 0.1;
          sortBag(bot);
          if (enemies.length && !p.casting) fight(bot, [...enemies]);
          steer(bot, [...enemies]);
        }
      } else sim.setDir(null);
      sim.update(dt);
    }
  }

  return { bots, zone, update, monsters, drops: world.drops };
}

// ---- the dungeon queue ----
// You bring your own role; bots fill the rest: one tank, one support and two damage dealers.
const BOT_ROLE = { paladin: 'tank', priest: 'support', enchanter: 'support' };
const roleOf = classId => BOT_ROLE[classId] || 'dps';
const BOT_CHOICES = {
  tank: [['paladin', 'Bram']],
  support: [['priest', 'Elin'], ['enchanter', 'Ash']],
  dps: [['wizard', 'Joss'], ['rogue', 'Nyx'], ['hunter', 'Fenn'], ['warlock', 'Vesper'], ['warrior', 'Korga']],
};
function queueRoles(classId) {
  const need = ['tank', 'dps', 'dps', 'support'];
  need.splice(need.indexOf(roleOf(classId)), 1);
  return need;
}
// Dungeon bots are built the way a player would build: the talent trees that fit their part, filled in this order,
// every spell trained as far as their level allows, and sub-talents on each.
const BOT_BUILDS = {
  paladin: ['Bulwark', 'Hallowed', 'Fury'],
  warrior: ['Bloodstorm', 'Twin Blades', 'Guardian'],
  rogue: ['Blades', 'Venom', 'Shadow'],
  wizard: ['Fire', 'Arcane', 'Frost'],
  warlock: ['Ember', 'Shadow', 'Legion'],
  hunter: ['Marksman', 'Ranger', 'Trapper'],
  priest: ['Mercy', 'Radiance', 'Warding'],
  enchanter: ['Harmony', 'Runes', 'Monkey Staff'],
};
// Returns the spells the bot can use.
function buildBot(sim, level) {
  const c = sim.character, trees = TREES[c.classId];
  for (const tree of BOT_BUILDS[c.classId].map(name => trees.find(t => t.name === name))) {
    const nodes = [...tree.nodes].sort((a, b) => a.tier - b.tier);
    for (let next; (next = nodes.find(n => !sim.blocked(n.id)));) sim.learn(next.id);
  }
  const fromTree = new Set(trees.flatMap(t => t.nodes).filter(n => n.spell).map(n => n.id));
  // (bots do not lay traps, call demons or sneak)
  const known = CLASSES[c.classId].skills.filter(sk => sk.level <= level && !sk.trap && sk.kind !== 'summon' && sk.kind !== 'stealth'
    && (!fromTree.has(sk.id) || c.ranks[sk.id]));
  for (const sk of known) c.ranks[sk.id] = Math.min(SKILL_MAX, 1 + Math.floor((level - sk.level) / RANK_GAP));
  // (not the ones that drag monsters about, which a group would not thank them for)
  for (const sk of known) for (const sub of (sk.subs || []).filter(s => !s.mods?.pull).slice(0, subSlots(c.ranks[sk.id]))) sim.chooseSub(sk.id, sub.id);
  return known;
}

function createBot(classId, name, world, group, level = HIVE_LEVEL) {
  const c = newCharacter(classId);
  Object.assign(c, { name, level, look: randomLook(), bot: true });
  const sim = createSim(c, world, group);
  const known = buildBot(sim, level);
  sim.testGear();                              // gear of the dungeon's level, for every slot
  for (const item of [...c.bag]) sim.equip(item.id);
  sim.events.length = 0;
  return { classId, name, role: roleOf(classId), sim, known, think: 0 };
}

// Joins bots to `leader` (the player) in `world`. `auto` is set when a bot is the leader too, for watching.
// `empty` makes a party with nobody in it yet, for inviting people into; without a dungeon it fights out in the world.
function createDungeonParty(leader, world, group, auto = null, dungeon = DUNGEONS.hive, empty = false, friends = () => []) {
  const taken = new Set([leader.character.classId]);
  const bots = (empty ? [] : queueRoles(leader.character.classId)).map(role => {
    const open = BOT_CHOICES[role].filter(([id]) => !taken.has(id));
    const [classId, name] = open[(Math.random() * open.length) | 0] || BOT_CHOICES[role][0];
    taken.add(classId);
    return createBot(classId, name, world, group, dungeon.level);
  });
  const you = auto || { classId: leader.character.classId, role: roleOf(leader.character.classId), sim: leader, known: [], think: 0 };
  const everyone = () => [you, ...bots];
  const MELEE = ['paladin', 'warrior', 'rogue', 'enchanter'];
  // Each bot has habits of its own, so they do not move as one.
  const habits = (b, i) => Object.assign(b, {
    melee: MELEE.includes(b.classId), side: i * 2.2 + Math.random(), patience: b.role === 'tank' ? 0 : 0.6 + Math.random() * 1.6,
    drift: { x: 0, z: 0, t: 0 }, sawBoss: 0, following: false,
  });
  [you, ...bots].forEach(habits);
  // Bots that came with a player carry a share of that player's strength.
  const follow = b => { if (!leader.character.bot) b.sim.inherit(leader.stats); };
  bots.forEach(follow);
  // Someone joins beside the leader, or leaves.
  function add(classId, name, queued = false) {
    const bot = createBot(classId, name, world, group, dungeon ? dungeon.level : leader.character.level);
    habits(bot, bots.length + 1);
    follow(bot);
    bot.queued = queued;
    Object.assign(bot.sim.player, { x: leader.player.x + (bots.length - 1) * 2, z: leader.player.z + 2 });
    bots.push(bot);
    return bot;
  }
  function remove(bot) {
    const at = bots.indexOf(bot);
    if (at >= 0) bots.splice(at, 1);
    bot.sim.leave();
  }
  function regroupAt() {
    bots.forEach((b, i) => Object.assign(b.sim.player, { x: leader.player.x + [-2, 2, 0][i % 3], z: leader.player.z + [0, 0, 2][i % 3], travel: null, dir: null, dest: null, target: null }));
  }
  // in the queue for a dungeon: strangers fill the places the party has left, for that visit only
  function fill() {
    const have = [leader.character.classId, ...friends(), ...bots.map(b => b.classId)], need = ['tank', 'dps', 'dps', 'support'];
    for (const id of have) { const at = need.indexOf(roleOf(id)); need.splice(at >= 0 ? at : need.indexOf('dps'), 1); }
    for (const role of need.slice(0, 4 - have.length)) {
      const names = bots.map(b => b.name);
      const open = BOT_CHOICES[role].filter(([id, name]) => !have.includes(id) && !names.includes(name));
      const [classId, name] = open[(Math.random() * open.length) | 0] || BOT_CHOICES[role][0];
      have.push(classId);
      add(classId, name, true);
    }
  }

  // ---- out in the hunting grounds: stay with the leader, fight what is fighting you, step out of warnings ----
  // a wave along the floor: hop just as it gets to you
  function hop(bot) {
    const { sim } = bot, p = sim.player;
    for (const m of sim.monsters) for (const s of m.fight?.tolls || []) {
      const away = s.low ? dist(s, p) - s.d : -1;
      if (away > 0 && away < s.speed * 0.15) sim.jump();
    }
  }
  function outdoors(bot) {
    const { sim } = bot, p = sim.player, lead = leader.player;
    if (sim.character.level !== leader.character.level) sim.character.level = leader.character.level;
    const near = sim.monsters.filter(m => m.deadT <= 0 && dist(lead, m) < 28);
    const foes = near.filter(m => m.angry);
    const danger = near.flatMap(m => m.fight ? [...m.fight.casts.filter(c => c.shape !== 'doom' && c.t > 0.3), ...m.fight.pools] : []).concat(sim.hazards);
    const inDanger = at => danger.find(c => inShape(c.shape ? c : { ...c, shape: 'circle' }, at));
    const threat = inDanger(p);
    if (threat) {
      for (const reach of [2, 3.5, 5.5, 8, 11]) {
        const spots = Array.from({ length: 16 }, (_, i) => ({ x: p.x + Math.cos(i * Math.PI / 8) * reach, z: p.z + Math.sin(i * Math.PI / 8) * reach })).filter(at => !inDanger(at));
        if (!spots.length) continue;
        if (threat.total && threat.total - threat.t < 0.25) sim.dodge();
        return go(bot, spots.sort((a, b) => dist(a, lead) - dist(b, lead))[0], 0.3);
      }
    }
    const marked = lead.target && lead.target.deadT <= 0 && lead.target.angry ? lead.target : null;
    const prey = marked || foes.sort((a, b) => dist(p, a) - dist(p, b))[0];
    if (p.casting) return sim.setDir(null);
    if (bot.role === 'support' && everyone().some(b => alive(b) && health(b) < (prey ? 0.6 : 0.9))) {
      for (const sk of bot.known) if (sk.kind === 'heal' && use(bot, sk)) return;
    }
    if (prey) {
      const gap = dist(p, prey) - prey.def.size * 0.5;
      if (bot.melee ? gap > 1.8 : gap > 9.5) return go(bot, prey, 1);
      sim.setDir(null);
      p.face = Math.atan2(prey.x - p.x, prey.z - p.z);
      return fight(bot, prey, foes);
    }
    const now = performance.now() / 1000;
    if (now > bot.drift.t) bot.drift = { x: (Math.random() - 0.5) * 7, z: 2 + Math.random() * 3, t: now + 3 + Math.random() * 4 };
    const spot = { x: lead.x + bot.drift.x, z: lead.z + bot.drift.z }, away = dist(p, spot);
    bot.following = away > (bot.following ? 1.2 : 3.5);
    if (bot.following) go(bot, spot, 1.2); else sim.setDir(null);
  }
  // The point at `reach` from the boss on this bot's side of it, kept inside the room.
  function ownSpot(bot, boss, reach) {
    const at = { x: boss.x + Math.cos(bot.side) * reach, z: boss.z + Math.sin(bot.side) * reach };
    const room = BOSS_ROOMS[boss.def.boss];
    if (!room) return crossesWall(boss, at) ? { x: boss.x, z: boss.z } : at;
    if (boss.def.boss === 'keeper' && boss.fight) {       // stay in the lamp's warmth
      const lamp = LAMPS[boss.fight.lamp], d = dist(at, lamp), most = COLD.radius - 1.5;
      if (d > most) return { x: lamp.x + (at.x - lamp.x) / d * most, z: lamp.z + (at.z - lamp.z) / d * most };
    }
    if (room.r) return inCircle(boss, at, 3);
    return { x: clamp(at.x, room.x - room.half + 3, room.x + room.half - 3), z: clamp(at.z, room.north + 4, room.south - 3) };
  }
  // a round hall, less whatever floor has fallen away
  function inCircle(boss, at, margin) {
    const room = BOSS_ROOMS[boss.def.boss], most = Math.min(room.r, boss.fight?.edge ?? room.r) - margin, d = dist(room, at);
    return d <= most ? at : { x: room.x + (at.x - room.x) / d * most, z: room.z + (at.z - room.z) / d * most };
  }
  const alive = bot => bot.sim.player.deadT <= 0;
  const health = bot => bot.sim.player.hp / bot.sim.stats().maxHp;

  function go(bot, point, near = 0.6) {
    const p = bot.sim.player, at = dungeon ? hiveRoute(p, point, sealedBy(bot.sim.monsters)) : point, d = dist(p, at);
    if (d <= near && at === point) return bot.sim.setDir(null);
    bot.sim.setDir({ x: (at.x - p.x) / (d || 1), z: (at.z - p.z) / (d || 1) });
  }

  // Keep a point inside the boss room.
  const inBounds = (boss, at) => {
    const room = BOSS_ROOMS[boss.def.boss];
    if (room?.r) return inCircle(boss, at, 2.5);
    return room ? { x: clamp(at.x, room.x - room.half + 2, room.x + room.half - 2), z: clamp(at.z, room.north + 3, room.south - 2) } : at;
  };
  // The point `radius` from `c` that way, turning if a wall is in the way.
  function outFrom(boss, c, p, radius) {
    const from = Math.atan2(p.z - c.z, p.x - c.x);
    for (const turn of [0, 0.6, -0.6, 1.2, -1.2, 2, -2, Math.PI]) {
      const at = { x: c.x + Math.cos(from + turn) * radius, z: c.z + Math.sin(from + turn) * radius };
      if (dist(at, inBounds(boss, at)) < 0.5) return at;
    }
    return inBounds(boss, { x: c.x + Math.cos(from) * radius, z: c.z + Math.sin(from) * radius });
  }

  // What the boss is about to do, and where this bot should be for it. null = nothing to avoid.
  function dodgeSpot(bot, boss) {
    const f = boss.fight, p = bot.sim.player;
    if (!f) return null;
    const seen = f.casts.filter(c => c.t > 0.3 || c.shape === 'doom');     // a moment to react
    // stay hidden until the ring has gone by
    const doom = seen.find(c => c.shape === 'doom') || (f.shock && f.shock.d < dist(f.shock, p) + 2 ? f.shock : null);
    if (doom) {
      const rocks = doom.rocks || [...f.rocks, ...f.casts.filter(c => c.shape === 'fall')];
      const spots = rocks.map(r => { const d = dist(doom, r); return { x: r.x + (r.x - doom.x) / d * 2.9, z: r.z + (r.z - doom.z) / d * 2.9 }; });
      if (spots.length) return { at: spots.sort((a, b) => dist(p, a) - dist(p, b))[0], near: 0.3 };
    }
    const bell = belfrySpot(bot, boss, seen);
    if (bell) return bell;
    const stack = seen.find(c => c.shape === 'stack');
    if (stack) return { at: stack.on === null || stack.on.p === p ? p : stack.on.p, near: 1.5 };
    // stingers: stand halfway between two lanes, at the distance you are already at
    const wave = seen.find(c => c.shape === 'stings') || f.stings.find(s => !s.loose)?.wave;
    if (wave) {
      const radius = clamp(dist(p, wave), 3.5, 11), angle = Math.atan2(p.z - wave.z, p.x - wave.x), step = Math.PI * 2 / wave.lanes;
      const middle = wave.turn + (Math.floor((angle - wave.turn) / step) + 0.5) * step;
      return { at: { x: wave.x + Math.cos(middle) * radius, z: wave.z + Math.sin(middle) * radius }, near: 0.3 };
    }
    // step aside from a loose stinger about to run into you
    for (const s of f.stings) {
      if (!s.loose) continue;
      const soon = ((p.x - s.x) * s.vx + (p.z - s.z) * s.vz) / (s.vx * s.vx + s.vz * s.vz);
      if (soon < 0 || soon > 0.6) continue;
      const mx = p.x - (s.x + s.vx * soon), mz = p.z - (s.z + s.vz * soon), miss = Math.hypot(mx, mz);
      if (miss > 1.5) continue;
      const way = mx * -s.vz + mz * s.vx >= 0 ? 1 : -1, len = Math.hypot(s.vx, s.vz);
      return { at: inBounds(boss, { x: p.x - s.vz / len * way * 2.2, z: p.z + s.vx / len * way * 2.2 }), near: 0.2 };
    }
    const bomb = seen.find(c => c.shape === 'bomb');
    if (bomb) {
      const others = everyone().filter(b => b !== bot && alive(b)).map(b => b.sim.player);
      const room = BOSS_ROOMS[boss.def.boss];
      if (bomb.on.p === p) {   // carry it to the emptiest corner nearby
        const spots = [];
        for (let i = 0; i < 12; i++) spots.push(inBounds(boss, { x: p.x + Math.cos(i * Math.PI / 6) * 9, z: p.z + Math.sin(i * Math.PI / 6) * 9 }));
        const space = at => Math.min(20, ...others.map(o => dist(at, o))) - dist(p, at) * 0.3;
        if (Math.min(20, ...others.map(o => dist(p, o))) < bomb.r + 1.5) return { at: spots.sort((a, b) => space(b) - space(a))[0], near: 0.5 };
        return { at: p, near: 1 };
      }
      if (dist(p, bomb) < bomb.r + 1.2) return { at: outFrom(boss, bomb, p, bomb.r + 2), near: 0.4 };
    }
    for (const c of seen) {
      if (c.shape === 'slam') {
        if (dist(p, c) < c.r + 1) return { at: outFrom(boss, c, p, c.r + 2), near: 0.4, late: c.total - c.t < 0.25 };
      } else if (c.shape === 'donut') {
        if (dist(p, c) > c.inner - 1.2) return { at: outFrom(boss, c, p, c.inner - 2.2), near: 0.4, late: c.total - c.t < 0.25 };
        return { at: p, near: 1 };
      } else if (c.shape === 'line') {
        const nx = -Math.sin(c.angle), nz = Math.cos(c.angle), side = (p.x - c.x) * nx + (p.z - c.z) * nz;
        const along = (p.x - c.x) * Math.cos(c.angle) + (p.z - c.z) * Math.sin(c.angle);
        const clear = c.width / 2 + 1.4;
        if (along > -2 && along < c.length + 2 && Math.abs(side) < clear) {
          const way = side >= 0 ? 1 : -1;
          return { at: { x: p.x + nx * way * (clear - Math.abs(side) + 0.5), z: p.z + nz * way * (clear - Math.abs(side) + 0.5) }, near: 0.2, late: c.total - c.t < 0.25 };
        }
      } else if (c.shape === 'rings') {
        const radius = clamp(dist(p, c), 5, 12), angle = Math.atan2(p.z - c.z, p.x - c.x);
        const gaps = Array.from({ length: c.gaps }, (_, i) => c.turn + i * Math.PI * 2 / c.gaps);
        const off = g => Math.abs(((angle - g) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI);
        const gap = gaps.sort((a, b) => off(a) - off(b))[0];
        if (dist(p, c) <= c.r + 0.5) return { at: { x: c.x + Math.cos(gap) * radius, z: c.z + Math.sin(gap) * radius }, near: 0.5, late: c.total - c.t < 0.25 && off(gap) > c.gap / 2 };
      }
    }
    // honey and falling combs: walk to the nearest spot clear of every circle
    const circles = [...f.pools, ...f.casts.filter(c => ['pool', 'fall', 'drop'].includes(c.shape))];
    const clear = (at, room) => circles.every(c => dist(at, c) > c.r + room);
    if (!clear(p, 0.7)) {
      for (const reach of [2, 3.5, 5, 7, 9]) {
        const spots = Array.from({ length: 16 }, (_, i) => ({ x: p.x + Math.cos(i * Math.PI / 8) * reach, z: p.z + Math.sin(i * Math.PI / 8) * reach }))
          .filter(at => clear(at, 1) && dist(at, inBounds(boss, at)) < 0.5);
        if (spots.length) return { at: spots.sort((a, b) => dist(a, boss) - dist(b, boss))[0], near: 0.3 };
      }
    }
    return null;
  }
  // The Belfry's mechanics: lit lamps, walls of ice, the sweeping light, chains, anvils, tolls and the falling floor.
  function belfrySpot(bot, boss, seen) {
    const f = boss.fight, p = bot.sim.player, room = BOSS_ROOMS[boss.def.boss];
    if (!room?.r) return null;
    const round = Math.PI * 2, wrap = a => ((a % round) + round * 1.5) % round - Math.PI;
    const polar = (c, angle, radius) => ({ x: c.x + Math.cos(angle) * radius, z: c.z + Math.sin(angle) * radius });
    const angleOf = (c, e) => Math.atan2(e.z - c.z, e.x - c.x);
    // ---- the attacks of the last six dungeons ----
    // stillness: stop before the floor turns white, and stay stopped
    const still = f.casts.find(c => c.shape === 'still' && c.t > c.warn - 0.5);
    if (still) return { at: p, near: 99, hold: true };
    // the eye: stop casting in good time, and turn away
    const eye = f.casts.find(c => c.shape === 'avert' && c.total - c.t < 2.2);
    if (eye) return { at: p, near: 99, hold: true, away: eye };
    const mark = f.casts.find(c => c.shape === 'mark' && c.on.p === p);
    if (mark) return { at: mark.to, near: mark.to.r - 2 };
    const walk = seen.find(c => c.shape === 'walk');
    if (walk) return { at: { x: walk.x, z: walk.z }, near: walk.r - 3 };
    const hunted = seen.find(c => c.shape === 'hunt' && c.on.p === p);
    if (hunted) {      // round the hall, away from it, whichever way opens the gap
      const mine = angleOf(room, p), way = wrap(angleOf(room, hunted) - mine) > 0 ? -1 : 1;
      return { at: inCircle(boss, polar(room, mine + way * 0.7, room.r - 9), 3), near: 0.5 };
    }
    const hunter = seen.find(c => c.shape === 'hunt' && dist(p, c) < c.r + 2);
    if (hunter) return { at: inCircle(boss, polar(hunter, angleOf(hunter, p), hunter.r + 3), 2), near: 0.5 };
    const orbs = seen.filter(c => c.shape === 'orb');
    if (orbs.length) {
      // each orb is one bot's to catch, the nearest free one
      for (const c of orbs) {
        if (c.taker && alive(c.taker)) continue;
        const free = (auto ? everyone() : bots).filter(b => alive(b) && !orbs.some(o => o.taker === b));
        const taker = free.sort((a, b) => dist(a.sim.player, c) - dist(b.sim.player, c))[0];
        if (taker) Object.defineProperty(c, 'taker', { value: taker, writable: true, configurable: true });
      }
      const mine = orbs.find(c => c.taker === bot);
      if (mine) return { at: { x: mine.x, z: mine.z }, near: 0.5 };
    }
    const haven = seen.find(c => c.shape === 'haven');
    if (haven) return { at: [...haven.safe].sort((a, b) => dist(p, a) - dist(p, b))[0], near: 2.5 };
    // the wall that reaches you next
    const wall = f.casts.filter(c => c.shape === 'wall' && (p.z - c.z) * c.way > -0.5).sort((a, b) => (p.z - a.z) * a.way - (p.z - b.z) * b.way)[0];
    if (wall) {
      const off = Math.abs(p.x - wall.gapX);
      return { at: inCircle(boss, { x: wall.gapX, z: p.z }, 2), near: 1.5, late: off > wall.gap / 2 && (p.z - wall.z) * wall.way < 2.5 };
    }
    const beam = seen.find(c => c.shape === 'beam');
    if (beam) {       // halfway between the two arms of the light, moving round with them
      const mine = angleOf(beam, p), middle = beam.angle + Math.sign(beam.turn) * Math.PI / 2;
      const diff = [middle, middle + Math.PI].map(a => wrap(a - mine)).sort((a, b) => Math.abs(a) - Math.abs(b))[0];
      return { at: polar(beam, mine + clamp(diff, -0.6, 0.6), bot.melee ? 3.2 : 8), near: 0.4 };
    }
    const chain = seen.find(c => c.shape === 'chain' && (c.a.p === p || c.b.p === p));
    if (chain) {
      const other = chain.a.p === p ? chain.b.p : chain.a.p;
      let angle = Math.atan2(p.z - other.z, p.x - other.x);
      if (dist(p, other) < 0.5) angle = chain.a.p === p ? 0 : Math.PI;
      return { at: inCircle(boss, polar(room, angle, room.r - 5), 3), near: 0.5 };
    }
    const soaks = seen.filter(c => c.shape === 'soak');
    if (soaks.length) {
      if (!soaks.some(c => c.by)) {       // share the circles out once, leaving the nearest to a player who is not a bot
        let free = [...soaks];
        if (!auto) free.splice(free.indexOf([...free].sort((a, b) => dist(leader.player, a) - dist(leader.player, b))[0]), 1);
        for (const b of auto ? everyone() : bots) {
          if (!alive(b) || !free.length) continue;
          const c = free.sort((a, z) => dist(b.sim.player, a) - dist(b.sim.player, z))[0];
          (c.by ||= new Set()).add(b);
          free = free.filter(o => o !== c);
        }
      }
      const mine = soaks.find(c => c.by?.has(bot)) || [...soaks].sort((a, b) => dist(p, a) - dist(p, b))[0];
      return { at: mine, near: mine.r - 1.5 };
    }
    const ring = f.tolls.filter(s => !s.low && dist(s, p) > s.d - 0.2).sort((a, b) => b.d - a.d)[0];
    if (ring) {
      const inGap = Math.abs(wrap(angleOf(ring, p) - ring.gapAt)) < ring.gap / 2 - 0.1;
      const mine = angleOf(ring, p), radius = bot.melee ? 4 : 9;
      return { at: polar(ring, mine + clamp(wrap(ring.gapAt - mine), -0.7, 0.7), radius), near: 0.4, late: !inGap && (dist(ring, p) - ring.d) / ring.speed < 0.2 };
    }
    const crack = seen.find(c => c.shape === 'crack');
    if (crack && dist(room, p) > crack.inner - 2.5) return { at: polar(room, angleOf(room, p), crack.inner - 4), near: 0.5 };
    if (dist(room, p) > f.edge - 1.5) return { at: polar(room, angleOf(room, p), f.edge - 4), near: 0.5 };
    const cross = seen.filter(c => c.cross);
    if (cross.length) {
      const mine = angleOf(cross[0], p), quarter = Math.PI / 2;
      const safe = cross[0].angle + quarter / 2 + Math.round((mine - cross[0].angle - quarter / 2) / quarter) * quarter;
      return { at: inCircle(boss, polar(cross[0], safe, clamp(dist(p, cross[0]), 5, 11)), 2), near: 0.5, late: cross[0].total - cross[0].t < 0.25 };
    }
    for (const c of seen) {
      if (c.shape !== 'cone') continue;
      const off = wrap(angleOf(c, p) - c.angle), far = dist(p, c);
      if (far < c.r + 1 && Math.abs(off) < c.half + 0.25) {
        const way = off >= 0 ? 1 : -1;
        return { at: inCircle(boss, polar(c, c.angle + way * (c.half + 0.45), Math.max(far, 3.5)), 2), near: 0.4, late: c.total - c.t < 0.25 };
      }
    }
    return null;
  }
  function fight(bot, boss, crowd = []) {
    const { sim } = bot, p = sim.player;
    const of = kind => bot.known.filter(sk => sk.kind === kind);
    if (health(bot) < 0.45) sim.usePotion('health');
    if (p.mana / manaMax(sim.character.level) < 0.3) sim.usePotion('mana');
    if (bot.role === 'support') {
      const hurt = everyone().filter(alive).sort((a, b) => health(a) - health(b))[0];
      if (hurt && health(hurt) < 0.85) for (const sk of [...of('heal').filter(sk => health(hurt) < 0.6 || !sk.cd), ...of('heal'), ...of('shield')]) if (use(bot, sk)) return;
    }
    sim.setTarget(boss);
    for (const sk of of('buff')) if (!p.buffs[sk.id] && use(bot, sk)) return;
    if (bot.role === 'tank' && boss.tauntBy?.p !== p) for (const sk of of('taunt')) if (use(bot, sk)) return;
    const gap = dist(p, boss) - boss.def.size * 0.5;
    // several close together: area spells first
    for (const sk of of('aoe')) {
      const at = sk.atTarget ? boss : p;
      if (crowd.filter(m => dist(at, m) <= sim.skillInfo(sk.id).radius + 0.5).length >= 2 && use(bot, sk, sk.atTarget ? boss : null)) return;
    }
    for (const sk of of('damage').sort((a, b) => b.cd - a.cd || b.base - a.base)) if (use(bot, sk, boss)) return;
    for (const sk of of('aoe')) if (!sk.atTarget && gap < 3 && use(bot, sk)) return;
  }

  function think(bot) {
    hop(bot);
    if (!dungeon) return outdoors(bot);
    const { sim } = bot, p = sim.player;
    const hive = sim.monsters.filter(m => m.area === dungeon.id && m.deadT <= 0);
    const bosses = hive.filter(m => m.def.boss).sort((a, b) => dungeon.order.indexOf(a.def.boss) - dungeon.order.indexOf(b.def.boss));
    const lead = leader.player, tank = everyone().find(b => b.role === 'tank');
    const swarm = hive.filter(m => !m.def.boss && m.angry && everyone().some(b => alive(b) && dist(b.sim.player, m) < 22));
    // a boss comes first; otherwise the bee the tank is on
    const tanked = tank?.sim.player.target;
    const boss = bosses.find(m => m.angry) || (swarm.includes(tanked) ? tanked : swarm.sort((a, b) => dist(p, a) - dist(p, b))[0]);
    // damage dealers drop the boss to kill its helpers; the tank stays on the boss
    const helper = boss?.def.boss && (bot !== tank || boss.fight?.shield) && swarm.filter(m => m.summon).sort((a, b) => dist(p, a) - dist(p, b))[0];
    const prey = helper || boss;
    // any bee's marked attack is stepped out of, whichever one the bot is fighting
    const marked = hive.filter(m => !m.def.boss && m.fight?.casts.length).flatMap(m => m.fight.casts.filter(c => c.t > 0.3));
    const caught = at => marked.find(c => inShape(c, at));
    const under = caught(p);
    if (under) for (const reach of [2, 3.5, 5, 7, 9]) {
      const spots = Array.from({ length: 16 }, (_, i) => ({ x: p.x + Math.cos(i * Math.PI / 8) * reach, z: p.z + Math.sin(i * Math.PI / 8) * reach })).filter(at => !caught(at) && !crossesWall(p, at));
      if (!spots.length) continue;
      if (under.total - under.t < 0.25) sim.dodge();
      return go(bot, spots.sort((a, b) => dist(a, lead) - dist(b, lead))[0], 0.3);
    }
    if (boss) {
      const escape = dodgeSpot(bot, boss);
      if (escape) {
        if (escape.late) sim.dodge();
        if (escape.hold) {       // not a step and not a spell until it has passed
          if (escape.away) p.face = Math.atan2(p.x - escape.away.x, p.z - escape.away.z);
          return sim.setDir(null);
        }
        if (dist(p, escape.at) <= escape.near) { sim.setDir(null); if (!p.casting) fight(bot, prey, swarm); return; }
        return go(bot, escape.at, escape.near);
      }
      if (p.casting) return sim.setDir(null);
      // in the Lantern Court the tank holds the beast by the lit lamp, and the freezing go to warm up
      if (boss.def.boss === 'keeper' && boss.fight) {
        const lamp = LAMPS[boss.fight.lamp], far = dist(p, lamp);
        if (bot === tank ? far > 4 : p.cold > 5 && far > COLD.radius - 1.5) { if (far < 12) fight(bot, prey, swarm); return go(bot, lamp, 1); }
      }
      // let the tank get hold of it first
      bot.sawBoss ||= performance.now();
      if (bot !== tank && alive(tank) && (performance.now() - bot.sawBoss) / 1000 < bot.patience) return sim.setDir(null);
      const gap = dist(p, prey) - prey.def.size * 0.5, inside = boss.def.boss ? inRoom(boss.def.boss, p) : !crossesWall(p, boss);
      if (bot.melee) {
        if (!inside || gap > 1.8) return go(bot, bot === tank ? boss : ownSpot(bot, prey, prey.def.size * 0.5 + 1.2), 0.6);
      } else {
        // casters pick their own place and only shift when it gets too close or too far
        if (!inside || gap > 9.5) return go(bot, ownSpot(bot, prey, 9.5), 0.8);
        if (gap < 4.5 && !helper) return go(bot, ownSpot(bot, prey, 9), 0.8);
      }
      sim.setDir(null);
      p.face = Math.atan2(prey.x - p.x, prey.z - p.z);
      return fight(bot, prey, swarm);
    }
    // between fights: heal up, stay together, and let a bot tank start the next pull
    bot.sawBoss = 0;
    if (bot.role === 'support' && everyone().some(b => alive(b) && health(b) < 0.9)) for (const sk of bot.known) if (sk.kind === 'heal' && use(bot, sk)) return;
    // keep the group's mana spells up, on the way as well as in fights
    for (const sk of bot.known) if (sk.buff?.regen || sk.buff?.manahit) if (!p.buffs[sk.id] && use(bot, sk)) return;
    // the tank clears the swarms in the way, then the boss
    const next = bosses[0];
    if (next && bot === tank && (bot !== you || auto)) {
      const inWay = PACKS.find(k => k.path && k.before === next.def.boss && hive.some(m => m.pack === k.id));
      const gather = inWay ? inWay.from : dungeon.gather[next.def.boss];
      const ready = everyone().every(b => alive(b) && health(b) > 0.8 && dist(b.sim.player, gather) < 15);
      if (ready || bot.pulling) { bot.pulling = true; return go(bot, inWay || next, 1); }
      if (auto) return go(bot, gather, 1);
    }
    bot.pulling = false;
    if (bot === you && auto) return sim.setDir(null);
    // wander after the leader at your own distance, and only when you have fallen behind
    const now = performance.now() / 1000;
    if (now > bot.drift.t) {
      const back = bot.melee ? 2.5 : 6;
      bot.drift = { x: (Math.random() - 0.5) * (bot.melee ? 6 : 10), z: back + Math.random() * 3, t: now + 3 + Math.random() * 4 };
    }
    let spot = { x: lead.x + bot.drift.x, z: lead.z + bot.drift.z };
    if (crossesWall(lead, spot)) spot = { x: lead.x, z: lead.z };      // not the far side of a wall
    const away = dist(p, spot);
    bot.following = away > (bot.following ? 1.2 : 4);
    if (bot.following) go(bot, spot, 1.2); else sim.setDir(null);
  }

  function update(dt) {
    for (const bot of auto ? everyone() : bots) {
      if (alive(bot)) {
        if ((bot.think -= dt) <= 0) { bot.think = 0.08 + Math.random() * 0.06; think(bot); }
      } else bot.sim.setDir(null);
      bot.sim.update(dt);
      // one who strays off, through a gate or to their own death, turns up beside the leader again
      if (!auto && !dungeon) {
        const p = bot.sim.player;
        if (p.travel || (alive(bot) && dist(p, leader.player) > 45)) Object.assign(p, { x: leader.player.x + 1.5, z: leader.player.z + 1.5, travel: null, dir: null, dest: null });
      }
    }
  }
  return { bots, you, update, think, add, remove, fill, regroupAt, setDungeon: d => { dungeon = d; }, leave: () => bots.forEach(b => b.sim.leave()) };
}

// A whole dungeon run played by bots, for watching. Same shape as createParty.
function createDungeonRun(dungeon = DUNGEONS.hive) {
  const world = { members: [], drops: [], nextDropId: 1 };
  const leader = createBot('paladin', 'Bram', world, 'bots', dungeon.level), start = dungeon.start;
  Object.assign(leader.sim.player, { x: start.x, z: start.z });
  const party = createDungeonParty(leader.sim, world, 'bots', leader, dungeon);
  party.bots.forEach((b, i) => Object.assign(b.sim.player, { x: start.x + [-3, 3, 0][i], z: start.z + 3 }));
  const bots = [leader, ...party.bots];
  for (const bot of bots) bot.feed = [];
  for (const m of leader.sim.monsters) if (m.area === dungeon.id) Object.assign(m, { hp: m.fullHp, maxHp: m.fullHp, deadT: m.summon ? Infinity : 0, angry: false, fight: null });
  return { bots, zone: TILES.find(t => t.id === dungeon.id), update: party.update, monsters: leader.sim.monsters, drops: world.drops };
}
