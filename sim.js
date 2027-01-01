// Game rules only: no graphics, no DOM. This is the part that will move to the server later.
'use strict';

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const pick = list => list[Math.floor(Math.random() * list.length)];

// Everything a class knows the moment it is made.
const startingSkills = cls => cls.skills.filter(sk => sk.level === 1);

function newCharacter(classId) {
  const cls = CLASSES[classId];
  return {
    classId, level: 1, xp: 0, points: 0,
    ranks: Object.fromEntries(startingSkills(cls).map(sk => [sk.id, 1])), subs: {},
    bag: [], equip: {}, nextItemId: 1,
  };
}

// `world` holds everyone in the same place: one set of monsters. `group` says who you are partied with;
// without one you are on your own, even with strangers around. Alone in a world of your own, nothing changes.
function createSim(character, world = null, group = null) {
  const me = {};
  const present = world ? world.members : [me];          // every player here, friend or stranger
  let team = group ?? me;
  const shared = world || { drops: [], nextDropId: 1 };
  const standing = () => present.filter(a => a.p.deadT <= 0);
  const friends = () => standing().filter(a => a.group === team);
  const mayTake = d => d.owner === undefined || d.owner === team;  const events = [];
  const emit = (type, data) => events.push({ type, ...data });
  const p = {
    ...SPAWN_POINT, face: Math.PI, hp: 1, mana: manaMax(1), shield: 0, shieldT: 0, thorns: 0,
    dest: null, dir: null, target: null, cds: {}, gcd: 0, casting: null, travel: null, deadT: 0, combatT: 0,
  };
  const c = character;
  const cls = CLASSES[c.classId];
  const drops = shared.drops;
  c.stash = c.stash || [];
  c.crystals = c.crystals || ['town'];
  c.potions = c.potions || { health: 1, mana: 1 };
  const potionCds = { health: 0, mana: 0 };
  c.coins = c.coins || 0;
  c.visited = c.visited || [];   // zones you have been to at the right level
  c.bounties = c.bounties || []; // zones whose champion you have beaten
  c.scrap = c.scrap || 0;
  bestiaryOf(c);
  let earned = bestiaryBonus(c);     // what the bestiary has given so far
  const log = createQuestLog(c, (type, data) => emit(type, data), xp => gainXp(xp));
  const zones = [];   // ground effects and traps
  const incoming = [];   // spells still in the air
  const orbs = [];   // orbs that fly out, then hang there firing
  Object.assign(p, { stealth: 0, buffs: {}, pet: null, hot: null, petType: 'imp', petDown: 0, dodges: 1, dodgeT: 0, dash: null, safe: 0, mired: 0, checkpoint: null });
  // The hotbar holds skill ids (or null). Older saves get one here.
  if (!Array.isArray(c.bar) || c.bar.length !== BAR_SLOTS) {
    c.bar = Array.from({ length: BAR_SLOTS }, (_, i) => startingSkills(cls)[i]?.id || null);
  }

  // Saves made before the 16 gear places used "head" and a single "ring".
  for (const item of c.bag) if (item.slot === 'head') item.slot = 'helmet';
  if (c.equip.head) { c.equip.helmet = { ...c.equip.head, slot: 'helmet' }; delete c.equip.head; }
  if (c.equip.ring) { c.equip.ring1 = c.equip.ring; delete c.equip.ring; }

  const trees = TREES[c.classId];
  const findNode = id => {
    for (const tree of trees) {
      const node = tree.nodes.find(n => n.id === id);
      if (node) return { node, tree };
    }
    return null;
  };
  const treePoints = tree => tree.nodes.reduce((sum, n) => sum + (n.spell ? Math.min(1, c.ranks[n.id] || 0) : c.ranks[n.id] || 0), 0);
  // Total percent from the passives of one kind (optionally only from one tree).
  const bonus = (effect, only) => (only ? [only] : trees).flatMap(t => t.nodes)
    .filter(n => n.effect === effect).reduce((sum, n) => sum + n.value * (c.ranks[n.id] || 0), 0);

  // Total of one talent effect. With a spell id, only talents that apply to that spell.
  const talentSum = (key, id) => trees.reduce((total, tree) => total + tree.nodes.reduce((sum, n) =>
    n.fx?.[key] && (!id || (n.spells || tree.spells).includes(id)) ? sum + n.fx[key] * (c.ranks[n.id] || 0) : sum, 0), 0);

  function stats() {
    const s = {
      maxHp: cls.hp + cls.hpPerLevel * (c.level - 1),
      power: cls.power + 2 * (c.level - 1),
      armor: cls.armor + (c.level - 1),
      haste: 0, speed: 0, castSpeed: 0,
      damage: 0, strength: 0, agility: 0, intellect: 0, stamina: 0, luck: 0, dodge: 0,
    };
    const innate = s.power;
    let low = 0, high = 0;   // how far the weapon's roll can swing around its average
    for (const item of Object.values(c.equip)) {
      for (const [k, v] of Object.entries(item.stats)) s[k] += v;
      if (item.range) { low += item.range[0] - item.stats.damage; high += item.range[1] - item.stats.damage; }
    }
    // Gear adds to what your level already gives, so you never depend on drops.
    s.power += s.damage + s[cls.main] * STAT_POWER;
    s.healing = innate + s.intellect * STAT_POWER;
    s.maxHp += s.stamina * STAMINA_HP;
    s.crit = 5 + s.luck * 0.3;
    s.critdmg = s.luck * 0.5;
    const buff = key => Object.values(p.buffs).reduce((sum, b) => sum + (b.mods[key] || 0), 0);
    s.maxHp = Math.round(s.maxHp * (1 + (bonus('hp') + talentSum('hp') + buff('hp')) / 100) * (1 + earned.hp / 100));
    s.power = Math.round(s.power * (1 + (bonus('power') + talentSum('power') + buff('power')) / 100) * (1 + earned.dmg / 100));
    const flat = innate + s.damage + s[cls.main] * STAT_POWER, grown = s.power / flat;
    s.powerMin = Math.round((flat + low) * grown);
    s.powerMax = Math.round((flat + high) * grown);
    const auto = AUTO[c.classId], held = c.equip.weapon?.range || [0, 0];
    if (auto) [s.autoMin, s.autoMax] = held.map(n => Math.max(1, Math.round(auto.every * (AUTO_BARE + n * AUTO_WEAPON))));
    s.healing = Math.round(s.healing * (1 + (bonus('power') + talentSum('power') + buff('power')) / 100) * (1 + earned.dmg / 100));
    s.armor = Math.round(s.armor * (1 + (bonus('armor') + talentSum('armor') + buff('armor')) / 100));
    s.haste += buff('haste');
    s.speed += buff('speed');
    return s;
  }
  const runSpeed = () => (p.rooted > 0 ? 0 : 1) * 6.5 * (1 + stats().speed / 100) * (p.mired > 0 ? 0.5 : 1);
  let remote = false;

  shared.hazards ||= [];
  shared.events ||= {};
  shared.clock ||= 0;
  const monsters = shared.monsters || SPAWNS.map(([type, level, x, z, extra], i) => {
    const def = MONSTERS[type];
    const scale = 1 + 0.22 * (level - 1), big = extra?.champion ? CHAMPION : { hp: 1, dmg: 1 };
    const maxHp = Math.round(def.hp * scale * big.hp * (extra?.tough || 1));
    return {
      id: i, type, level, def, area: tileAt(x, z)?.id, homeX: x, homeZ: z, x, z, face: def.boss || DUNGEONS[tileAt(x, z)?.id] ? 0 : Math.random() * Math.PI * 2, maxHp, fullHp: maxHp, hp: maxHp,
      dmg: def.dmg * (1 + 0.1 * (level - 1)) * big.dmg, angry: false, attackT: 0, deadT: 0, ...extra,
    };
  });
  shared.monsters = monsters;
  // in a shared world, only the fights around you count as yours
  const chasing = () => monsters.filter(m => m.angry && m.deadT <= 0 && (present.length === 1 || (m.area === area() && dist(m, p) < 40))).length;
  // Which ways into Broodguard's room are shut.
  const sealed = () => sealedBy(monsters);
  // Nobody gets back up while a dungeon boss is being fought.
  const bossFight = () => !!DUNGEONS[area()] && monsters.some(m => m.def.boss && m.area === area() && m.angry && m.deadT <= 0);

  function move(e, tx, tz, step) {
    const dx = tx - e.x, dz = tz - e.z, d = Math.hypot(dx, dz);
    if (d < 1e-6) return true;
    const s = Math.min(step, d);
    const to = clampToWorld(e.x + dx / d * s, e.z + dz / d * s);
    if (!crossesWall(e, to, sealed())) Object.assign(e, to);
    pushFromWalls(e, sealed());
    if (e === p) slideAroundBuildings(dx / d, dz / d, s);
    e.face = Math.atan2(dx, dz);
    return d <= step;
  }
  const travel = (e, goal, step) => move(e, goal.x, goal.z, step);
  const obstacles = [...BUILDINGS, FOUNTAIN, ...CRYSTALS.map(k => ({ x: k.x, z: k.z, r: 1.4 })),
    ...FOREST_TREES.map(t => ({ x: t.x, z: t.z, r: 0.9 })),
    ...LANDMARKS.flatMap(l => l.solid)];
  // Push the player out of anything solid and carry them around it, so nothing blocks a straight walk.
  function slideAroundBuildings(hx, hz, step) {
    for (const b of [...obstacles, ...monsters.flatMap(m => m.fight?.rocks || [])]) {
      const dx = p.x - b.x, dz = p.z - b.z, d = Math.hypot(dx, dz);
      if (d >= b.r || d < 1e-6) continue;
      const nx = dx / d, nz = dz / d, side = hz * nx - hx * nz >= 0 ? 1 : -1;
      p.x = b.x + nx * b.r - nz * side * step * 0.8;
      p.z = b.z + nz * b.r + nx * side * step * 0.8;
    }
  }
  // A click inside something solid walks to its edge instead.
  function reachable(x, z) {
    const point = clampToWorld(x, z);
    for (const b of obstacles) {
      const dx = point.x - b.x, dz = point.z - b.z, d = Math.hypot(dx, dz);
      if (d < b.r) return { x: b.x + (d ? dx / d : 0) * b.r, z: b.z + (d ? dz / d : 1) * b.r };
    }
    return point;
  }
  const area = () => (tileAt(p.x, p.z) || nearestTile(p.x, p.z)).id;

  // Leaving an area: the game shows a loading screen, then calls arrive().
  function startTravel(to, at) {
    p.travel = { to, x: at.x, z: at.z };
    p.dash = null; p.safe = 0;
    p.dest = null; p.target = null; p.casting = null; p.gcd = 0;
    emit('travel', { to });
  }
  function arrive() {
    if (!p.travel) return;
    // walking into an empty dungeon starts it over
    if (DUNGEONS[p.travel.to] && !present.some(a => a !== me && a.area() === p.travel.to)) for (const m of monsters) if (m.area === p.travel.to) resetBoss(m);
    if (DUNGEONS[p.travel.to]) p.checkpoint = null;
    p.x = p.travel.x; p.z = p.travel.z; p.travel = null; p.combatT = 0; p.dir = null; p.drive = null; p.queued = null; p.charge = null; p.mired = 0;
    if (present.length === 1) for (const m of monsters) if (m.deadT <= 0) Object.assign(m, { x: m.homeX, z: m.homeZ, hp: m.maxHp, angry: false, taunt: false, poisonT: 0, burnT: 0 });
    zones.length = 0;
    incoming.length = 0;
    orbs.length = 0;
    if (p.pet) Object.assign(p.pet, { x: p.x + 1.5, z: p.z });
  }

  // ---- potions ----
  const potionPct = type => POTION_RANKS[c.potions[type] - 1].pct;
  function usePotion(type) {
    if (p.deadT > 0 || p.travel || potionCds[type] > 0) return;
    const max = type === 'health' ? stats().maxHp : manaMax(c.level);
    const now = type === 'health' ? p.hp : p.mana;
    if (now >= max) return emit('msg', { text: `Your ${type} is already full.` });
    const value = Math.min(max, now + max * potionPct(type));
    if (type === 'health') p.hp = value; else p.mana = value;
    potionCds[type] = POTION_CD;
    emit('ring', { x: p.x, z: p.z, radius: 1.5, color: type === 'health' ? 0xff6a7a : 0x5ab4ff });
  }
  function potionBlocked(type) {
    const next = POTION_RANKS[c.potions[type]];
    if (!next) return 'Strongest potion';
    return c.level < next.level ? `Needs level ${next.level}` : null;
  }
  function upgradePotion(type) {
    if (potionBlocked(type)) return;
    c.potions[type]++;
    emit('msg', { text: `${POTIONS[type].name} now restores ${Math.round(potionPct(type) * 100)}%.` });
    emit('saved', {});
  }

  // ---- town services ----
  function nearestInteract() {
    const crystal = CRYSTALS.find(k => dist(p, k) <= INTERACT_RANGE) || PORTALS.find(k => dist(p, k) <= INTERACT_RANGE);
    if (crystal) return crystal;
    if (area() !== 'town') return null;
    const npc = NPCS.filter(n => dist(p, n) <= INTERACT_RANGE).sort((a, b) => dist(p, a) - dist(p, b))[0];   // whoever is closest
    if (npc) return npc;
    return dist(p, FOUNTAIN) <= FOUNTAIN.r + 2.5 ? { id: 'fountain', name: 'Crystal Fountain', title: 'Healing water', role: 'heal', ...FOUNTAIN } : null;
  }
  function interact(npc = nearestInteract()) {
    if (p.deadT > 0 || !npc) return;
    if (npc.role === 'portal') return DUNGEONS[npc.to] ? emit('open', { npc }) : startTravel(npc.to, npc.at);
    const talk = npc.role && npc.id !== 'fountain' && log.talk(npc.id);
    if (talk) return emit('open', { npc, talk });
    if (npc.role === 'crystal') {
      if (!c.crystals.includes(npc.id)) {
        c.crystals.push(npc.id);
        emit('ring', { x: npc.x, z: npc.z, radius: 4, color: 0x9ff4ff });
        emit('msg', { text: `You attune to the ${npc.name}.` });
      }
      emit('open', { npc });
    } else if (npc.role === 'heal') {
      p.hp = stats().maxHp;
      p.mana = manaMax(c.level);
      emit('ring', { x: p.x, z: p.z, radius: 3, color: 0x8dff9a });
      emit('msg', { text: `${npc.name} restores your health and mana.` });
      if (npc.id === 'healer') emit('open', { npc });
    } else emit('open', { npc });
  }
  // Through a dungeon door, alone or asking for bots to fill the group. Four players at most.
  function enterDungeon(bots) {
    const door = nearestInteract();
    if (p.deadT > 0 || p.travel || !DUNGEONS[door?.to]) return;
    if (present.filter(a => a !== me && a.area() === door.to).length >= HIVE_PLAYERS) return emit('msg', { text: DUNGEONS[door.to].name + ' is full: four players at most.' });
    emit('queue', { bots });
    startTravel(door.to, door.at);
  }
  // Gone from the world: nothing keeps chasing or counting you.
  function leave() {
    const at = present.indexOf(me);
    if (at >= 0) present.splice(at, 1);
    for (const m of monsters) m.threat?.delete(me);
  }
  function teleport(id) {
    const crystal = CRYSTALS.find(k => k.id === id);
    if (p.deadT > 0 || p.travel || !crystal || !c.crystals.includes(id)) return;
    startTravel(crystal.area, { x: crystal.x, z: crystal.z + 3.5 });
  }
  // Testing helper: jump ahead to try higher-level spells.
  function testLevels(count) {
    const gained = Math.min(count, MAX_LEVEL - c.level);
    c.level += gained;
    c.points += gained;
    c.coins += gained * 50;
    c.xp = 0;
    p.hp = stats().maxHp;
    p.mana = manaMax(c.level);
    emit('msg', { text: `You are now level ${c.level}.` });
    emit('saved', {});
  }
  function deposit(itemId) {
    const i = c.bag.findIndex(it => it.id === itemId);
    if (i < 0 || c.stash.length >= STASH_SIZE) return;
    c.stash.push(c.bag.splice(i, 1)[0]);
    emit('saved', {});
  }
  function withdraw(itemId) {
    const i = c.stash.findIndex(it => it.id === itemId);
    if (i < 0 || c.bag.length >= BAG_SIZE) return;
    c.bag.push(c.stash.splice(i, 1)[0]);
    emit('saved', {});
  }
  function hurtPlayer(amount, from) {
    if (p.deadT > 0) return;
    if (p.safe > 0) return emit('float', { x: p.x, z: p.z, text: 'Dodged', color: '#cfe4ff' });
    let dmg = Math.max(1, Math.round(amount * 40 / (40 + stats().armor)));
    if (Math.random() * 100 < (cls.block || 0) + talentSum('block')) {
      dmg = Math.round(dmg * 0.35);
      emit('float', { x: p.x, z: p.z, text: 'Block', color: '#cfe4ff' });
    }
    if (p.shield > 0) {
      if (p.thorns > 0 && from) hurtMonster(from, dmg * p.thorns);
      const soaked = Math.min(p.shield, dmg);
      p.shield -= soaked;
      dmg -= soaked;
    }
    p.combatT = 5;
    if (dmg <= 0) return;
    wound(dmg);
  }
  // A boss's marked attack takes a share of your health, whatever armor you wear.
  function blast(share, { sure = false, fatal = false } = {}) {
    if (p.deadT > 0) return;
    if (!sure && p.safe > 0) return emit('float', { x: p.x, z: p.z, text: 'Dodged', color: '#cfe4ff' });
    let dmg = Math.round(stats().maxHp * share);
    if (fatal) { p.shield = 0; dmg = Math.ceil(p.hp); }
    const soaked = Math.min(p.shield, dmg);
    p.shield -= soaked; dmg -= soaked;
    p.combatT = 5;
    if (dmg > 0) wound(dmg);
  }
  function wound(dmg) {
    p.hp -= dmg;
    emit('float', { x: p.x, z: p.z, text: '-' + dmg, color: '#ff6b5e' });
    if (p.hp <= 0) {
      p.stealth = 0; p.dash = null; p.buffs = {}; p.hot = null; zones.length = 0; incoming.length = 0; orbs.length = 0;
      p.hp = 0; p.deadT = 3; p.target = null; p.dest = null; p.shield = 0; p.casting = null; p.gcd = 0;
      for (const m of monsters) { m.threat?.delete(me); if (present.length === 1) m.angry = false; }
      emit('msg', { text: bossFight() ? 'You were defeated. You stay down until the fight is over.' : DUNGEONS[area()] ? 'You were defeated. Returning to your checkpoint...' : 'You were defeated. Returning to town...' });
    }
  }

  function heal(amount) {
    const gained = Math.min(Math.round(amount), Math.round(stats().maxHp - p.hp));
    if (gained <= 0) return;
    p.hp += gained;
    emit('float', { x: p.x, z: p.z, text: '+' + gained, color: '#7dff8a' });
  }

  // A world boss shrugs off most of what one fighter does. Anyone standing with you counts.
  let warnedAlone = -9;
  function tooFew(m) {
    if (m.event !== 'boss' || c.level >= m.level + BOSS_OVERLEVEL) return false;
    if (standing().filter(a => a.area() === m.area && dist(a.p, m) < 30).length >= BOSS_PARTY) return false;
    if (shared.clock - warnedAlone > 3) {
      warnedAlone = shared.clock;
      emit('float', { x: m.x, z: m.z, text: 'Too strong for one: bring a party', color: '#ff9a8c' });
    }
    return true;
  }
  function hurtMonster(m, amount, crit) {
    if (m.deadT > 0) return 0;
    const dmg = Math.max(1, Math.round(amount * (m.fight?.shield ? 0.25 : m.shell > 0 ? 0.4 : 1) * (tooFew(m) ? BOSS_ALONE : 1)));
    p.dealt = (p.dealt || 0) + Math.min(dmg, m.hp);     // for the damage meter: overkill does not count
    m.hp -= dmg;
    m.angry = true;
    (m.threat ||= new Map()).set(me, (m.threat.get(me) || 0) + dmg * (cls.threat || 1));
    p.combatT = 5;
    emit('hit', { id: m.id, crit });
    emit('float', { x: m.x, z: m.z, text: crit ? dmg + '!' : String(dmg), color: crit ? '#ffd23f' : '#ffffff' });
    if (m.hp <= 0) kill(m);
    return dmg;
  }

  function kill(m) {
    m.hp = 0; m.angry = false; m.taunt = false; m.poisonT = 0; m.burnT = 0; m.slowT = 0; m.freezeT = 0;
    m.deadT = DUNGEONS[m.area] || m.summon || m.event ? Infinity : m.champion ? CHAMPION.respawn : 14;
    settle(m);
    if (m.champion && !m.event) dismiss(m);
    else if (m.def.body === 'shroom' && !DUNGEONS[m.area]) shared.hazards.push({ x: m.x, z: m.z, r: 2.4, t: 3.2, tick: 0.9, tint: 'spore' });
    if (m.def.boss) for (const o of helpers(m)) Object.assign(o, { hp: 0, deadT: Infinity, angry: false });
    // the kill belongs to the group that did the most to it
    const totals = new Map();
    for (const [a, amount] of m.threat || []) totals.set(a.group, (totals.get(a.group) || 0) + amount);
    const winner = [...totals].sort((a, b) => b[1] - a[1])[0]?.[0] ?? team;
    m.tauntT = 0;
    const fought = new Set(m.threat?.keys());
    m.threat?.clear();
    for (const a of present) a.forget(m);
    const near = present.length === 1 ? present : m.event === 'boss' ? standing().filter(a => m.threat?.has(a) || fought.has(a)) : m.def.boss
      ? present.filter(a => a.group === winner && a.area() === m.area)
      : standing().filter(a => a.group === winner && dist(a.p, m) < 30);
    for (const a of near) a.reward(m, near.length);
    // a fighter who helped bring it down can go straight at the next one
    for (const a of near) if (fought.has(a)) a.readyRush();
    const active = m.event && shared.events[m.zone]?.active;
    if (active) for (const a of near) active.heroes.add(a);
    if (m.event === 'boss') { for (const a of near) if (!a.c.bot) a.loot(m); return; }     // one piece for everyone who fought
    // out in the world a bot in your party leaves the finds to the players
    const takers = !DUNGEONS[m.area] && near.some(a => !a.c.bot) ? near.filter(a => !a.c.bot) : near;
    if (near.length && !m.summon && (m.def.boss || m.champion || m.rare || Math.random() < DROP_CHANCE)) takers[(Math.random() * takers.length) | 0].loot(m);
  }
  const helpers = boss => monsters.filter(o => o.summon === boss.def.boss);
  // a champion's helpers go when it does
  const dismiss = m => { for (const o of monsters) if (o.summon === m.champion) { Object.assign(o, { hp: 0, deadT: Infinity, angry: false }); settle(o); } };
  // Back to full health, at its own spot, with nothing left on the floor.
  function resetBoss(m) {
    if (m.def.boss) for (const o of helpers(m)) resetBoss(o);
    Object.assign(m, { x: m.homeX, z: m.homeZ, maxHp: m.fullHp, hp: m.fullHp, deadT: m.summon ? Infinity : 0, angry: false, fight: null, tauntT: 0, poisonT: 0, burnT: 0 });
    m.threat?.clear();
  }
  function hunted(m) {
    const news = recordKill(c, m);
    for (const step of news.steps) emit('msg', { text: `Bestiary: ${news.page.name} x${step.n} - ${stepText(step)}` });
    if (news.steps.length) emit('banner', { text: 'Bestiary', detail: `${news.page.name}: ${stepText(news.steps[news.steps.length - 1])}`, quest: true });
    if (news.trophy) {
      emit('msg', { text: `Rare find: ${news.page.trophy} (${news.page.name})`, rarity: 'epic' });
      emit('banner', { text: 'Trophy found', detail: news.page.trophy, quest: true });
    }
    if (news.steps.length || news.trophy) earned = bestiaryBonus(c);
  }
  function reward(m, size) {
    if (m.summon) return;     // called helpers are worth nothing, so they cannot be farmed
    hunted(m);
    log.killed(m);
    // Monsters far below your level give much less experience.
    const gap = c.level - m.level;
    gainXp(Math.max(1, Math.round(xpShare(size) * m.def.xp * (m.champion ? CHAMPION.xp : 1) * (m.rare ? RARES[m.rare].xp : 1) * (1 + 0.2 * (m.level - 1)) * clamp(1 - 0.2 * (gap - 1), 0.1, 1))));
    // the first time you bring a zone's champion down, its bounty is yours
    if (m.champion && !m.event && gap < 6 && !c.bounties.includes(m.area)) {
      c.bounties.push(m.area);
      emit('msg', { text: `Bounty claimed: ${m.champion} is beaten.` });
      gainXp(Math.round(xpToNext(c.level) * CHAMPION.bounty));
    }
    // Every monster drops one coin. A group shares it, so each member's share adds up to whole coins.
    c.purse = (c.purse || 0) + 1 / size;
    const coins = Math.floor(c.purse + 1e-6);
    if (coins) {
      c.purse -= coins;
      c.coins += coins;
      emit('float', { x: m.x, z: m.z, text: `+${coins} coin`, color: '#ffd86b' });
    }
    emit('saved', {});
  }
  function gainXp(xp) {
    if (c.level >= MAX_LEVEL) return;
    c.xp += xp;
    emit('float', { x: p.x, z: p.z, text: '+' + xp + ' xp', color: '#b9a4ff' });
    while (c.level < MAX_LEVEL && c.xp >= xpToNext(c.level)) {
      c.xp -= xpToNext(c.level);
      c.level++;
      c.points++;
      p.hp = stats().maxHp;
      p.mana = manaMax(c.level);
      emit('ring', { x: p.x, z: p.z, radius: 3, color: 0xffe27a });
      const fresh = cls.skills.filter(sk => sk.level === c.level && !isTalentSpell(sk.id)).map(sk => sk.name);
      emit('banner', { text: 'Level ' + c.level, detail: fresh.length ? `New at your trainer: ${fresh.join(', ')}` : 'Talent point gained (T).' });
    }
    if (c.level >= MAX_LEVEL) c.xp = 0;
  }

  // ---- loot: items land on the ground and must be picked up ----
  function dropItem(m) {
    if (DUNGEONS[m.area]) return dropBossItem(m);    // Each zone lists what it can drop; the monster's home zone decides.
    const allowed = tileAt(m.homeX, m.homeZ)?.loot || ['common'];
    const pool = RARITIES.filter(r => allowed.includes(r.id));
    let roll = Math.random() * pool.reduce((sum, r) => sum + r.chance, 0);
    const rarity = pool.find(r => (roll -= r.chance) < 0) || pool[0];
    // a champion always leaves a named piece, never a plain one
    const best = m.champion && rarity.id === 'common' ? RARITIES[1] : rarity;
    makeDrop(m, best, pick(SLOTS));
  }

  // What a zone's own gear is called, what it leans towards and which spells its jewellery feeds.
  const zoneGear = tile => {
    const n = DUNGEONS[tile.id] ? ZONE_NAMES.length : ZONE_NAMES.indexOf(tile.name);
    return n < 0 ? null : { n, name: tile.name, word: DUNGEONS[tile.id] ? tile.name.split(' ').pop() : tile.name.split(' ')[0], lean: ZONE_LEANS[n % ZONE_LEANS.length], top: WORLD[n]?.hi ?? DUNGEONS[tile.id]?.level };
  };
  // Each zone feeds a different spell on each kind of jewellery, always the same one.
  function zoneSpell(zone, maker, slot) {
    const pool = maker.skills.filter(sk => sk.level <= zone.top && !sk.trap && ['damage', 'aoe', 'heal', 'shield'].includes(sk.kind));
    return pool.length ? pool[(zone.n * 3 + JEWELLERY.indexOf(slot)) % pool.length] : null;
  }

  function dropBossItem(m) {
    const table = BOSS_LOOT[m.def.boss];
    if (!table) return;               // the dungeon's other creatures carry nothing
    const piece = pick(table.items);
    const own = Math.random() < OWN_TYPE_CHANCE;
    const maker = own ? cls : CLASSES[pick(Object.keys(CLASSES).filter(id => id !== c.classId))];
    const item = makeItem(piece.slot, RARITIES.find(r => r.id === table.rarity), m.level, own, null, maker);
    Object.assign(item, { name: piece.name.replace('{weapon}', maker.weapon), skin: table.skin, from: m.def.name });
    const spot = clampToWorld(m.x + Math.random() * 1.6 - 0.8, m.z + Math.random() * 1.6 - 0.8);
    drops.push({ id: shared.nextDropId++, x: spot.x, z: spot.z, item, owner: team, t: 120 });
  }
  // Most drops are made for your class; the rest are for someone else (to trade later).
  function makeItem(slot, rarity, level, own = Math.random() < OWN_TYPE_CHANCE, zone = null, forMaker = null) {
    const base = ITEM_BASES[slot];
    const maker = forMaker || (own ? cls : CLASSES[pick(Object.keys(CLASSES).filter(id => id !== c.classId))]);
    const makerId = Object.keys(CLASSES).find(id => CLASSES[id] === maker);
    const grow = rarity.mult * (1 + 0.08 * (level - 1));
    const itemStats = {};
    const give = (key, amount) => {
      const stat = key === 'main' ? maker.main : key;
      itemStats[stat] = (itemStats[stat] || 0) + Math.max(1, Math.round(amount));
    };
    for (const [k, v] of Object.entries(base.stats)) give(k, v * grow);
    for (let i = 0; i < RARITIES.indexOf(rarity); i++) {
      const k = pick(Object.keys(BONUS_STATS));
      give(k, BONUS_STATS[k] * (1 + 0.05 * (level - 1)));
    }
    if (zone) give(zone.lean, BONUS_STATS[zone.lean] * (1 + 0.05 * (level - 1)));
    if (slot === 'boots' && rarity.id === 'epic') itemStats.dodge = 1;
    const item = { slot, rarity: rarity.id, level, stats: itemStats, name: '' };
    if (itemStats.damage) item.range = [Math.max(1, Math.floor(itemStats.damage * 0.8)), Math.ceil(itemStats.damage * 1.2)];
    let noun = pick(base.names);
    if (slot === 'weapon' || slot === 'offhand') {
      item.forClass = makerId;
      noun = slot === 'weapon' ? maker.weapon : maker.offhand;
    }
    if (ARMOR_SLOTS.includes(slot)) {
      retype(item, maker.gear);
      noun = item.armorType[0].toUpperCase() + item.armorType.slice(1) + ' ' + ARMOR_TYPES[item.armorType].names[slot];
    }
    item.name = pick(PREFIXES[rarity.id]) + ' ' + (zone ? zone.word + ' ' : '') + noun;
    if (zone) item.from = zone.name;
    const plus = zone && JEWELLERY.includes(slot) && Math.random() < SPELL_PLUS_CHANCE[rarity.id] ? zoneSpell(zone, maker, slot) : null;
    if (plus) item.skill = { id: plus.id, name: plus.name, n: 1 };
    return item;
  }
  function retype(item, type) {
    item.armorType = type;
    if (item.stats.armor) item.stats.armor = Math.max(1, Math.round(item.stats.armor * ARMOR_TYPES[type].armor));
  }
  const canWear = item => (!item.forClass || item.forClass === c.classId) && (!item.armorType || ARMOR_TYPES[item.armorType].weight <= ARMOR_TYPES[cls.gear].weight);
  // Testing helper: a full set in your own weight, straight into the bag.
  function testGear(rarity = RARITIES[0], level = c.level) {
    for (const slot of ['weapon', 'offhand', 'cloak', ...ARMOR_SLOTS]) {
      if (c.bag.length >= BAG_SIZE) break;
      c.bag.push({ id: c.nextItemId++, ...makeItem(slot, rarity, level, true) });
    }
    emit('saved', {});
  }
  function makeDrop(m, rarity, slot) {
    const tile = tileAt(m.homeX, m.homeZ);
    const item = makeItem(slot, rarity, m.level, undefined, tile && zoneGear(tile));
    if (m.champion) item.name = m.champion + "'s " + item.name.split(' ').pop();
    const spot = clampToWorld(m.x + Math.random() * 1.6 - 0.8, m.z + Math.random() * 1.6 - 0.8);
    drops.push({ id: shared.nextDropId++, owner: present.length > 1 ? team : undefined, ...spot, item, t: 300 });
  }

  const nearestDrop = () => drops.filter(d => mayTake(d) && dist(p, d) <= PICKUP_RANGE).sort((a, b) => dist(p, a) - dist(p, b))[0] || null;

  // Also the hook for a future loot pet: it only needs to call this with a drop id.
  function pickup(dropId) {
    if (p.deadT > 0) return;
    const drop = dropId === undefined ? nearestDrop() : drops.find(d => d.id === dropId);
    if (!drop || !mayTake(drop)) return;
    if (c.bag.length >= BAG_SIZE) return emit('msg', { text: 'Your bag is full.' });
    drops.splice(drops.indexOf(drop), 1);
    c.bag.push({ id: c.nextItemId++, ...drop.item });
    emit('msg', { text: 'Picked up ' + drop.item.name, rarity: drop.item.rarity });
    emit('saved', {});
  }

  // ---- skills ----
  const findSkill = id => cls.skills.find(s => s.id === id) || null;
  const mending = (sk, id) => stats().healing * sk.selfHeal * (1 + talentSum('dmg', id) / 100);
  const landing = (sk, rank, id) => sk.hit * (1 + 0.2 * Math.max(0, rank - 1)) * (1 + talentSum('dmg', id) / 100);

  // ranks your jewellery adds to a spell you already know
  const gearRanks = id => Object.values(c.equip).reduce((sum, item) => sum + (item.skill?.id === id ? item.skill.n : 0), 0);
  function skillInfo(id, atRank) {
    const sk = findSkill(id);
    const rank = atRank ?? (c.ranks[sk.id] ? c.ranks[sk.id] + gearRanks(sk.id) : 0);
    const chosen = sk.subs.find(s => s.id === c.subs[sk.id]);
    const mods = chosen ? chosen.mods : {};
    const tree = trees.find(t => t.spells.includes(id));
    return {
      sk, rank, mods,
      cd: (sk.cd + (mods.cdAdd || 0)) * (mods.cdMult || 1) * (1 - talentSum('cd', id) / 100) * 100 / (100 + stats().haste + bonus('haste', tree)),
      cost: Math.round((MANA_COST[id] || 0) * (1 - talentSum('mana', id) / 100)),
      castTime: (CAST_TIME[id] || 0) * (mods.castMult || 1) * (1 - talentSum('cast', id) / 100) * 100 / (100 + stats().castSpeed + stats().haste + bonus('haste', tree)),
      radius: sk.radius + (mods.radiusAdd || 0) + talentSum('radius', id) + (sk.kind === 'taunt' ? 0.5 * Math.max(0, rank - 1) : 0),
      amount: (sk.base + sk.perRank * Math.max(0, rank - 1)) * (sk.kind === 'aoe' ? 1.35 : 1) * (mods.mult || 1) * (1 + (bonus('boost', tree) + talentSum('dmg', id)) / 100),
    };
  }

  function preview(id, atRank) {
    const info = skillInfo(id, atRank), s = stats(), { sk, mods, amount } = info;
    const range = (lo, hi) => ({ min: Math.max(1, Math.round(lo)), max: Math.max(1, Math.round(hi)) });
    const might = MIGHT[c.classId] || 1;
    const hit = factor => range(s.powerMin * factor * might * (1 - SPREAD), s.powerMax * factor * might * (1 + SPREAD));
    const mend = factor => range(s.healing * factor * (1 - SPREAD), s.healing * factor * (1 + SPREAD));
    const out = { ...info, instant: p.instant === id };
    if (sk.hit) {   // gap closers that strike where they land
      out.damage = hit(landing(sk, info.rank, id));
      out.crit = Math.min(100, s.crit);
      const extra = 1.5 * (1 + s.critdmg / 100);
      out.critDamage = range(out.damage.min * extra, out.damage.max * extra);
    }
    if (sk.kind === 'damage' || sk.kind === 'aoe') {
      out.damage = hit(amount * (sk.orb?.share || sk.share || 1));
      out.crit = Math.min(100, s.crit + talentSum('crit', id));
      const times = 1.5 * (1 + (s.critdmg + talentSum('critdmg', id)) / 100);
      out.critDamage = range(out.damage.min * times, out.damage.max * times);
      out.finisher = Math.max(mods.execute || 0, sk.execute || 0);
      out.low = talentSum('exec', id);
      out.held = talentSum('frozendmg', id);
      out.heldCrit = talentSum('frozencrit', id);
      out.burn = talentSum('burn', id);
      out.freezeChance = talentSum('frostbite', id);
      if (sk.slow) out.slow = sk.slow + talentSum('slowdur', id);
      if (sk.poison) out.poison = Math.round(s.power * sk.poison * (1 + talentSum('poison', id) / 100));
      if (sk.zone) out.duration = sk.zone + talentSum('zonedur', id);
    }
    if (sk.kind === 'heal') {
      out.heal = mend(amount);
      if (sk.hot) out.overTime = Math.round(s.healing * amount / 4 * sk.hot);
    }
    if (sk.selfHeal) out.selfHeal = Math.round(mending(sk, id));
    if (sk.kind === 'shield') out.shield = Math.round(amount * (1 + s.healing / 60));
    if (!sk.trap && (sk.kind === 'damage' || sk.kind === 'aoe')) {
      out.leech = (mods.leech || sk.leech || 0) + (cls.leech || 0) + talentSum('leech') / 100;
    }
    if (sk.kind === 'buff') {
      const grow = (1 + 0.15 * Math.max(0, info.rank - 1)) * (mods.mult || 1);
      out.buff = Object.entries(sk.buff).map(([stat, v]) => [stat, Math.round(v * grow)]);
    }
    if (sk.kind === 'stealth') out.ambush = 1.5 * (1 + talentSum('stealthdmg') / 100);
    if (sk.ambush) out.ambush = sk.ambush * (1 + talentSum('stealthdmg') / 100);
    if (sk.kind === 'summon') {
      const one = petHit(sk.pet);
      out.petDamage = range(one * s.powerMin / s.power * (1 - SPREAD), one * s.powerMax / s.power * (1 + SPREAD));
      out.petHealth = petHealth(sk.pet);
    }
    return out;
  }

  const living = () => monsters.filter(m => m.deadT <= 0);
  const nearestMonster = range => living()
    .filter(m => dist(p, m) - m.def.size * 0.5 <= range)
    .sort((a, b) => dist(p, a) - dist(p, b))[0] || null;

  // A button press: checks, then either starts a cast bar or fires at once.
  // `early` is for a player's key press: in the last moment of a cast or cooldown it is remembered and cast next.
  function cast(slot, early) {
    if (p.deadT > 0 || !c.bar[slot]) return;
    if (p.rooted > 0) return;
    if (early) p.charge = null;
    if (p.casting || p.gcd > 0) {
      const wait = Math.max(p.gcd, p.casting ? p.casting.total - p.casting.t : 0);
      if (early && wait <= QUEUE_TIME) p.queued = slot;
      return;
    }
    p.queued = null;
    const info = skillInfo(c.bar[slot]);
    const { sk, rank } = info;
    const castTime = p.instant === sk.id ? 0 : info.castTime;   // a talent proc
    if (!rank) return emit('msg', { text: 'Not learned yet. Spend a talent point (T).' });
    if (p.cds[sk.id] > 0) return;
    if (!p.free && p.mana < info.cost) return emit('msg', { text: 'Not enough mana.' });
    let target = null;
    if (sk.kind === 'damage' || sk.atTarget) {
      // a fighter's key press reaches a few steps further: you run in and strike
      const reach = sk.range + (early && sk.range <= MELEE ? STEP_IN : 0);
      target = p.target || nearestMonster(reach);
      if (!target) return emit('msg', { text: 'No target in range.' });
      const gap = dist(p, target) - target.def.size * 0.5;
      if (gap > reach) return emit('msg', { text: 'Target is too far away.' });
      if (gap > sk.range) { p.target = target; p.charge = { slot, target, t: 1.5 }; return; }
    }
    if (castTime && p.dir) return emit('msg', { text: "You can't cast while moving." });
    if (target) {
      p.target = target;
      p.face = Math.atan2(target.x - p.x, target.z - p.z);
    }
    p.gcd = GCD;
    if (castTime) {
      p.dest = null;
      p.casting = { id: sk.id, target, t: 0, total: castTime };
    } else resolve(sk.id, target);
  }

  // Every hit and heal lands somewhere between a minimum and a maximum.
  const between = (lo, hi) => lo + Math.random() * (hi - lo);
  const swing = () => between(1 - SPREAD, 1 + SPREAD);
  function weaponRoll() {
    const s = stats();
    return between(s.powerMin, s.powerMax) / s.power;
  }

  const buffed = key => Object.values(p.buffs).reduce((sum, b) => sum + (b.mods[key] || 0), 0);
  // Spirit Flow: a landed hit hands the group some of its mana back.
  function tapMana() {
    const share = buffed('manahit');
    if (!share || p.tapT > 0) return;
    p.tapT = 1.5;
    for (const ally of [me, ...friends().filter(a => a !== me && dist(p, a.p) < 30)]) {
      const most = manaMax(ally.c.level), gain = Math.min(most - ally.p.mana, most * share / 100);
      if (gain < 1) continue;
      ally.p.mana += gain;
      emit('float', { x: ally.p.x, z: ally.p.z, text: `+${Math.round(gain)} mana`, color: '#7fc4ff' });
    }
  }
  // One spell hit on one monster, with everything talents add to it.
  function strike(m, amount, id) {
    const held = m.slowT > 0 || m.freezeT > 0;
    let dmg = amount * (MIGHT[c.classId] || 1) * weaponRoll() * swing();
    if (m.hp < m.maxHp * 0.35) dmg *= 1 + talentSum('exec', id) / 100;
    if (held) dmg *= 1 + talentSum('frozendmg', id) / 100;
    const crit = Math.random() * 100 < stats().crit + talentSum('crit', id) + (held ? talentSum('frozencrit', id) : 0);
    if (crit) dmg *= 1.5 * (1 + (stats().critdmg + talentSum('critdmg', id)) / 100);
    const done = hurtMonster(m, dmg, crit);
    tapMana();
    const burn = talentSum('burn', id);
    if (burn && m.deadT <= 0) {   // what is left of an older burn is carried into the new one
      const left = m.burnT > 0 ? m.burnDps * m.burnT : 0;
      if (!(m.burnT > 0)) m.burnTick = 1;
      m.burnT = 4; m.burnBy = me; m.burnDps = (left + dmg * burn / 100) / 4;
    }
    if (Math.random() * 100 < talentSum('frostbite', id)) m.freezeT = Math.max(m.freezeT || 0, 3);
    return done;
  }
  // Chances that a spell sets up the next one.
  function rollProcs(id) {
    for (const tree of trees) for (const n of tree.nodes) {
      if (!n.instant || !n.spells.includes(id) || Math.random() * 100 >= n.fx.procChance * (c.ranks[n.id] || 0)) continue;
      if (!c.ranks[n.instant]) continue;
      p.instant = n.instant;
      emit('msg', { text: `${n.name}! Your next ${findSkill(n.instant).name} is instant.` });
    }
    if (Math.random() * 100 < talentSum('clearcast', id)) {
      p.free = true;
      emit('msg', { text: 'Clearcasting! Your next spell is free.' });
    }
  }

  // Slows, stuns and poison that a spell leaves on whoever it hits.
  function afflict(m, sk, id) {
    if (m.deadT > 0) return;
    const longer = sk.subs.find(s => s.id === c.subs[id])?.mods.holdAdd || 0;
    if (sk.slow) m.slowT = Math.max(m.slowT || 0, sk.slow + longer + talentSum('slowdur', id));
    if (sk.freeze) m.freezeT = Math.max(m.freezeT || 0, sk.freeze + longer);
    if (sk.poison) {
      const dps = stats().power * sk.poison * (1 + talentSum('poison', id) / 100), already = m.poisonT > 0;
      if (!already) m.poisonTick = 1;
      m.poisonDps = already ? Math.max(m.poisonDps, dps) : dps;
      m.poisonT = 8; m.poisonBy = me;
    }
  }
  const within = (centre, radius) => living().filter(m => dist(m, centre) <= radius + m.def.size * 0.5);

  // Thrown and falling spells land a moment after the cast.
  function updateIncoming(dt) {
    for (let i = incoming.length - 1; i >= 0; i--) {
      if ((incoming[i].t -= dt) > 0) continue;
      const [spell] = incoming.splice(i, 1);
      spell.land();
    }
  }

  function updateOrbs(dt) {
    for (let i = orbs.length - 1; i >= 0; i--) {
      const orb = orbs[i], shot = orb.sk.orb;
      if (orb.flying > 0) {   // until it meets an enemy or runs out of reach
        const step = Math.min(orb.flying, 13 * dt);
        orb.x += orb.dx * step; orb.z += orb.dz * step;
        orb.flying = within(orb, 0.6).length ? 0 : orb.flying - step;
        continue;
      }
      orb.t -= dt;
      if ((orb.wait -= dt) <= 0) {
        orb.wait += shot.every;
        const hit = within(orb, orb.r);
        emit('chunks', { x: orb.x, z: orb.z, radius: orb.r, targets: hit.map(m => ({ x: m.x, z: m.z })) });
        let dealt = 0;
        for (const m of hit) { dealt += strike(m, orb.dmg, orb.id); afflict(m, orb.sk, orb.id); }
        orb.drain(dealt);
      }
      if (orb.t <= 0) orbs.splice(i, 1);
    }
  }

  function updateZones(dt) {
    for (let i = zones.length - 1; i >= 0; i--) {
      const zone = zones[i];
      zone.t -= dt;
      if (zone.trap) {
        const sprung = within(zone, 1.6).length;
        if (sprung) { emit('land', { x: zone.x, z: zone.z, radius: zone.r, id: zone.id }); strikeZone(zone); }
        if (sprung || zone.t <= 0) zones.splice(i, 1);
        continue;
      }
      if (zone.follow) { zone.x = p.x; zone.z = p.z; }
      if (zone.left > 0 && (zone.wait -= dt) <= 0) {
        zone.left--;
        zone.wait += zone.every;
        emit('wave', { x: zone.x, z: zone.z, radius: zone.r, id: zone.id, time: zone.fall, first: zone.left === zone.waves - 1 });
        if (zone.fall) incoming.push({ t: zone.fall, land: () => strikeZone(zone) });
        else strikeZone(zone);
      }
      if (zone.t <= 0 || (!zone.left && !zone.fall)) zones.splice(i, 1);
    }
  }
  function strikeZone(zone) {
    let dealt = 0;
    for (const m of within(zone, zone.r)) { dealt += strike(m, zone.dmg, zone.id); afflict(m, zone.sk, zone.id); }
    zone.drain(dealt);
    // circles that mend you do so a little with each tick, while you stand inside
    if (zone.sk.selfHeal && dist(p, zone) <= zone.r) heal(mending(zone.sk, zone.id) / (zone.waves || 1));
  }
  const petHit = type => stats().power * (type === 'demon' ? 0.4 : 0.65) * (1 + talentSum('petdmg') / 100);
  const petHealth = type => Math.round(stats().maxHp * (type === 'demon' ? 1 : 0.5) * (1 + talentSum('pethp') / 100));

  // The loot wisp: earned in the bestiary, it fetches what is lying near you.
  const petUnlocked = () => petProgress(c) >= LOOT_PET_NEED;
  function togglePet() {
    if (!petUnlocked()) return;
    bestiaryOf(c).pet = !bestiaryOf(c).pet;
    emit('saved', {});
  }
  function updateLootPet(dt) {
    if (!bestiaryOf(c).pet || p.deadT > 0 || !petUnlocked()) { p.loot = null; return; }
    const pet = p.loot ||= { x: p.x - 1.5, z: p.z - 1 };
    const want = c.bag.length < BAG_SIZE && drops.filter(d => mayTake(d) && dist(p, d) < 12).sort((a, b) => dist(pet, a) - dist(pet, b))[0];
    const goal = want || { x: p.x - 1.4, z: p.z - 1 }, dx = goal.x - pet.x, dz = goal.z - pet.z, far = Math.hypot(dx, dz);
    if (dist(p, pet) > 30) Object.assign(pet, { x: p.x, z: p.z });
    else if (far > 0.1) {
      const step = Math.min(far, (want ? 14 : Math.max(4, far * 3)) * dt);
      pet.x += dx / far * step; pet.z += dz / far * step;
      pet.face = Math.atan2(dx, dz);
    }
    if (want && Math.hypot(want.x - pet.x, want.z - pet.z) < 0.7) pickup(want.id);
  }
  function setTitle(id) {
    if (id && !titlesFor(c).some(t => t.id === id && t.got)) return;
    bestiaryOf(c).title = id;
    emit('saved', {});
  }

  // ---- zone events ----
  const crewOf = active => monsters.filter(m => m.event === active.kind && m.zone === active.zone);
  const inZone = zone => present.filter(a => a.area() === zone);
  function forceEvent(kind) {
    const zone = area(), slot = shared.events[zone] ||= { t: 0, active: null };
    if (!TILES.find(t => t.id === zone)?.levels) return null;
    if (slot.active) endEvent(slot, false);
    return begin(slot, zone, kind);
  }
  function begin(slot, zone, kind) {
    const near = inZone(zone)[0];
    if (!near) return null;
    // one world boss in the whole world at a time: anything else due is a horde
    const taken = Object.values(shared.events).some(s => s.active?.boss);
    slot.active = startEvent(monsters, zone, near.p, taken ? 'horde' : kind);
    const { boss } = slot.active;
    for (const a of inZone(zone)) a.announce(boss ? 'World boss' : 'Invasion', boss ? `${boss} has appeared! Bring a party.` : 'A horde is marching in!');
    return slot.active;
  }
  function endEvent(slot, won) {
    const active = slot.active;
    slot.active = null;
    slot.t = between2(EVENT_TIMES.next);
    if (won) for (const a of active.heroes) a.cheer(active.kind);
    else for (const m of crewOf(active)) { Object.assign(m, { deadT: Infinity, hp: 0, angry: false }); settle(m); }
    for (const a of inZone(active.zone)) a.say(won ? `${active.title} ${active.boss ? 'has fallen!' : 'is broken!'}` : `${active.title} ${active.boss ? 'has left.' : 'has moved on.'}`);
  }
  function updateEvents(dt, busy) {
    for (const zone of busy) {
      if (!TILES.find(t => t.id === zone)?.levels) continue;
      const slot = shared.events[zone] ||= { t: between2(EVENT_TIMES.first), active: null };
      if (!slot.active) { if ((slot.t -= dt) <= 0) begin(slot, zone); continue; }
      slot.active.left -= dt;
      const alive = crewOf(slot.active).filter(m => m.deadT <= 0);
      if (!alive.length) endEvent(slot, true);
      else if (slot.active.left <= 0 && !alive.some(m => m.angry)) endEvent(slot, false);
    }
  }
  // your share of a won event
  function cheer(kind) {
    const book = bestiaryOf(c), scrap = (kind === 'boss' ? 6 : 3) * Math.max(3, Math.round(c.level / 2));
    if (kind === 'boss') book.worldBosses = (book.worldBosses || 0) + 1;
    else book.hordes = (book.hordes || 0) + 1;
    c.scrap += scrap;
    emit('msg', { text: `${kind === 'boss' ? 'World boss beaten' : 'Horde broken'}: +${scrap} scrap.` });
    emit('saved', {});
  }

  // Minions fight on their own, but never start a pull.
  function updatePet(dt) {
    p.petDown = Math.max(0, p.petDown - dt);
    const knows = cls.skills.some(sk => sk.pet === p.petType && c.ranks[sk.id]);
    if (!knows || p.petDown > 0 || p.deadT > 0) { p.pet = null; return; }
    const maxHp = petHealth(p.petType);
    if (!p.pet || p.pet.type !== p.petType) p.pet = { type: p.petType, x: p.x + 1.5, z: p.z + 1, face: 0, hp: maxHp, attackT: 1 };
    const pet = p.pet, demon = pet.type === 'demon';
    pet.maxHp = maxHp;
    pet.hp = Math.min(maxHp, pet.hp + maxHp * (chasing() ? 0.01 : 0.2) * dt);
    if (demon) for (const m of living()) if (m.angry && dist(m, pet) < 7) m.taunt = true;
    const foe = p.target?.angry && p.target.deadT <= 0 ? p.target
      : living().filter(m => m.angry && dist(p, m) < RANGED_RANGE + 2).sort((a, b) => dist(pet, a) - dist(pet, b))[0];
    const range = demon ? 2.2 : RANGED_RANGE;
    pet.attackT -= dt;
    const goal = foe && dist(pet, foe) > range ? foe : !foe && dist(pet, p) > 2.5 ? p : null;
    if (goal) move(pet, goal.x, goal.z, runSpeed() * 1.1 * dt);
    if (dist(pet, p) > 30) Object.assign(pet, { x: p.x + 1.5, z: p.z });
    if (foe && dist(pet, foe) <= range + 0.3 && pet.attackT <= 0) {
      pet.attackT = 2;
      pet.face = Math.atan2(foe.x - pet.x, foe.z - pet.z);
      if (!demon) emit('bolt', { from: { x: pet.x, z: pet.z }, to: { x: foe.x, z: foe.z }, color: 0xff7a2a, aim: foe });
      hurtMonster(foe, petHit(pet.type) * (MIGHT[c.classId] || 1) * weaponRoll() * swing());
    }
  }

  // The group member (or yourself) with the least health left, within healing reach.
  const neediest = () => friends().filter(a => dist(p, a.p) < 25)
    .sort((a, b) => a.p.hp / a.stats().maxHp - b.p.hp / b.stats().maxHp)[0] || me;

  // The spell takes effect. Mana and cooldown are paid here, so a cancelled cast costs nothing.
  function resolve(id, target) {
    const info = skillInfo(id);
    const { sk, mods, radius, amount } = info;
    let power = stats().power;
    p.spell = id; p.spells = (p.spells || 0) + 1;      // for the pictures
    const share = (mods.leech || sk.leech || 0) + (cls.leech || 0) + talentSum('leech') / 100;
    const drain = dealt => { if (share) heal(dealt * share); };
    if (sk.kind === 'damage' || sk.kind === 'aoe' || sk.kind === 'heal' || sk.kind === 'shield') p.shots = (p.shots || 0) + 1;   // for the pictures
    // fighters hit with the weapon in their hands: the pictures swing it
    if ((sk.kind === 'damage' || sk.kind === 'aoe') && ['paladin', 'warrior', 'rogue', 'enchanter'].includes(c.classId)) {
      p.swings = (p.swings || 0) + 1;
      p.swingHeavy = sk.kind === 'aoe' || sk.cd > 4;
      const at = sk.kind === 'damage' && target ? target : { x: p.x + Math.sin(p.face) * 1.8, z: p.z + Math.cos(p.face) * 1.8 };
      emit('swing', { x: at.x, z: at.z, from: { x: p.x, z: p.z }, heavy: p.swingHeavy, classId: c.classId, turn: p.swings % 2 });
    }
    if (p.stealth > 0 && (sk.kind === 'damage' || sk.kind === 'aoe')) {
      power *= (sk.ambush || 1.5) * (1 + talentSum('stealthdmg') / 100);   // striking from stealth
      p.stealth = 0;
    }
    if (sk.zone || sk.trap) {
      const at = sk.atTarget ? target : p;
      // casting it again moves it: the same ground spell never stacks on itself
      if (!sk.trap) for (let i = zones.length - 1; i >= 0; i--) if (zones[i].id === id) zones.splice(i, 1);
      const every = sk.every || 1, fall = sk.atTarget && !sk.trap ? sk.every || 0.5 : 0;   // the time it takes to come down
      const time = sk.trap ? 30 : sk.zone + talentSum('zonedur', id), waves = sk.trap ? 0 : Math.round(time / every);
      zones.push({ x: at.x, z: at.z, r: radius, id, sk, color: sk.color || cls.color, trap: !!sk.trap, follow: !!sk.follow,
        every, fall, waves, left: waves, wait: 0, t: time + fall, dmg: power * amount * (sk.share || 1), drain });
      if (sk.spin) emit('spin', { radius, color: cls.color });
      if (sk.trap) emit('cast', { id: 'blessing', x: at.x, z: at.z });
    } else if (sk.kind === 'buff') {
      const grow = (1 + 0.15 * Math.max(0, info.rank - 1)) * (mods.mult || 1);
      const allies = sk.party ? [me, ...friends().filter(a => a !== me && dist(p, a.p) < 30)] : [me];
      for (const ally of allies) {
        ally.p.buffs[id] = { t: sk.dur, mods: Object.fromEntries(Object.entries(sk.buff).map(([k, v]) => [k, v * grow])) };
        emit('cast', { id, x: ally.p.x, z: ally.p.z, follow: ally.p });
      }
    } else if (sk.kind === 'stealth') {
      emit('cast', { id, x: p.x, z: p.z });
      p.stealth = 12;
      for (const m of monsters) { m.threat?.delete(me); if (present.length === 1) { m.angry = false; m.taunt = false; } }
      p.combatT = 0;
    } else if (sk.kind === 'summon') {
      p.petType = sk.pet; p.petDown = 0; p.pet = null;
      emit('cast', { id, x: p.x + 1.5, z: p.z + 1 });
    } else if (sk.kind === 'reset') {
      for (const other of sk.reset) p.cds[other] = 0;
      emit('cast', { id, x: p.x, z: p.z, follow: p });
      emit('msg', { text: `${sk.name}: ready again.` });
    } else if (sk.kind === 'damage') {
      let dmg = power * amount;
      if (sk.shatter && (target.slowT > 0 || target.freezeT > 0)) dmg *= sk.shatter;
      const finisher = Math.max(mods.execute || 0, sk.execute || 0);
      if (finisher && target.hp < target.maxHp * 0.35) dmg *= finisher;
      const far = dist(p, target), flight = sk.instantHit ? 0 : far > 3 ? Math.min(0.7, far / (20 * (HARD_SHOTS[id] || 1))) : 0.1;
      emit('bolt', { by: p, from: { x: p.x, z: p.z }, to: { x: target.x, z: target.z }, color: cls.color, time: flight, id, aim: target });
      incoming.push({ t: flight, land() {
        const around = mods.splash ? living().filter(m => m !== target && dist(m, target) <= mods.splash) : [];
        let dealt = strike(target, dmg, id);
        afflict(target, sk, id);
        for (const m of around) dealt += strike(m, dmg * 0.5, id);
        drain(dealt);
      } });
    } else if (sk.orb) {
      const far = dist(p, target) || 1;
      orbs.push({ x: p.x, z: p.z, dx: (target.x - p.x) / far, dz: (target.z - p.z) / far, flying: sk.range + 1,
        t: sk.orb.time, wait: 0, r: radius, id, sk, dmg: power * amount * sk.orb.share, drain });
    } else if (sk.kind === 'aoe') {
      const centre = sk.atTarget ? { x: target.x, z: target.z } : { x: p.x, z: p.z };
      const blow = power * amount;
      const land = () => {
        emit('land', { ...centre, radius, id });
        let dealt = 0;
        for (const m of living()) {
          if (dist(m, centre) > radius + m.def.size * 0.5) continue;
          dealt += strike(m, blow, id);
          afflict(m, sk, id);
        }
        drain(dealt);
      };
      if (sk.atTarget) {   // it comes down from above
        const fall = id === 'meteor' ? 1 : 0.6;
        // a single blow follows its target down; one that leaves something on the ground stays where it was aimed
        const aim = sk.zone ? null : target;
        emit('fall', { ...centre, radius, time: fall, id, color: cls.color, aim });
        incoming.push({ t: fall, land() {
          if (aim && aim.deadT <= 0) { centre.x = aim.x; centre.z = aim.z; }
          land();
        } });
      } else land();
      if (sk.spin) emit('spin', { radius, color: cls.color });
      if (sk.selfHeal && !sk.zone) heal(mending(sk, id));    } else if (sk.kind === 'heal') {
      const ally = neediest();
      emit('cast', { id, x: ally.p.x, z: ally.p.z, follow: ally.p });
      const great = Math.random() * 100 < stats().crit + talentSum('crit', id)
        ? 1.5 * (1 + (stats().critdmg + talentSum('critdmg', id)) / 100) : 1;
      ally.heal(stats().healing * amount * swing() * great);
      if (sk.hot) ally.p.hot = { t: sk.hot, hps: stats().healing * amount / 4 };
    } else if (sk.kind === 'blink') {
      // jump the way you are heading, or facing
      const way = p.dir || { x: Math.sin(p.face), z: Math.cos(p.face) };
      const from = { x: p.x, z: p.z };
      // Gap closers go to the target, or the nearest monster in reach. Running away from it jumps ahead instead.
      let foe = null;
      if (sk.behind || sk.rush) {
        const aim = p.target && p.target.deadT <= 0 && dist(p, p.target) <= sk.base + 1 ? p.target : nearestMonster(sk.base);
        const fleeing = aim && p.dir && p.dir.x * (aim.x - p.x) + p.dir.z * (aim.z - p.z) < 0;
        if (aim && !fleeing) foe = aim;
      }
      let spot;
      if (foe && sk.behind) spot = reachable(foe.x + (foe.x - p.x) * 0.15, foe.z + (foe.z - p.z) * 0.15);
      else if (foe) {           // stop just short of it
        const gap = dist(p, foe), short = Math.min(gap, 1 + foe.def.size * 0.5);
        spot = reachable(foe.x + (p.x - foe.x) / (gap || 1) * short, foe.z + (p.z - foe.z) / (gap || 1) * short);
      } else spot = reachable(p.x + way.x * sk.base, p.z + way.z * sk.base);
      if (crossesWall(from, spot, sealed())) spot = from;   // no leaping through walls
      Object.assign(p, spot);
      if (foe) { p.target = foe; p.face = Math.atan2(foe.x - p.x, foe.z - p.z); }
      p.dest = null;
      emit('cast', { id, x: p.x, z: p.z, from, hop: sk.rush ? sk.hop || 0.2 : undefined });
      if (sk.hit) {             // the landing strikes everything around
        const blow = stats().power * landing(sk, info.rank, id) * weaponRoll() * swing();
        emit('land', { id: sk.fx, x: p.x, z: p.z, radius: sk.hitRadius });
        let dealt = 0;
        for (const enemy of within(p, sk.hitRadius)) { dealt += strike(enemy, blow, id); afflict(enemy, sk, id); }
        drain(dealt);
      }
    } else if (sk.kind === 'shield') {
      const ally = neediest();
      ally.p.shield = Math.round(amount * (1 + stats().healing / 60));
      ally.p.shieldT = 8;
      ally.p.thorns = mods.thorns || 0;
      emit('cast', { id, x: ally.p.x, z: ally.p.z, follow: ally.p });
    } else if (sk.kind === 'taunt') {
      emit('cast', { id, x: p.x, z: p.z, radius });
      for (const m of living()) if (dist(p, m) <= radius) {
        m.angry = true; m.tauntBy = me; m.tauntT = 4; p.combatT = 5;
        // you also go to the top of its list, so it stays on you until someone does clearly more
        (m.threat ||= new Map()).set(me, Math.max(0, ...m.threat.values()) + 1);
      }
    }
    const guard = Math.round((mods.selfShield || 0) * (1 + 0.1 * (c.level - 1)));
    if (guard > p.shield) { p.shield = guard; p.shieldT = 8; p.thorns = 0; }
    p.cds[sk.id] = info.cd;
    if (p.free) p.free = false; else p.mana -= info.cost;
    if (p.instant === sk.id) p.instant = null;
    rollProcs(sk.id);
  }

  // The blow you strike without pressing anything. It only joins a fight: choosing a target does not start one,
  // and it never gives away a rogue who is hiding.
  function autoAttack(dt) {
    const auto = AUTO[c.classId], m = p.target;
    if (!auto) return;
    p.autoT = Math.max(0, (p.autoT || 0) - dt);
    if (p.autoT > 0 || !m || m.deadT > 0 || !m.angry || p.combatT <= 0 || p.casting || p.stealth > 0 || p.dash) return;
    if (dist(p, m) - m.def.size * 0.5 > auto.range) return;
    p.autoT = auto.every;
    if (!p.dir) p.face = Math.atan2(m.x - p.x, m.z - p.z);
    const s = stats(), crit = Math.random() * 100 < s.crit;
    const dmg = between(s.autoMin, s.autoMax) * (crit ? 1.5 * (1 + s.critdmg / 100) : 1);
    const land = () => { if (hurtMonster(m, dmg, crit)) tapMana(); };
    if (c.classId === 'hunter') {
      p.shots = (p.shots || 0) + 1;
      const flight = Math.min(0.7, dist(p, m) / 20);
      emit('bolt', { by: p, from: { x: p.x, z: p.z }, to: { x: m.x, z: m.z }, color: cls.color, time: flight, id: 'quickshot', aim: m });
      incoming.push({ t: flight, land });
    } else {
      p.swings = (p.swings || 0) + 1;
      p.swingHeavy = false;
      emit('swing', { x: m.x, z: m.z, from: { x: p.x, z: p.z }, heavy: false, classId: c.classId, turn: p.swings % 2 });
      land();
    }
  }

  const QUEUE_TIME = 0.4;  // Running in for a melee strike that was pressed just out of reach.
  function updateCharge(dt) {
    const charge = p.charge;
    if (!charge) return;
    const { slot, target } = charge, sk = c.bar[slot] && findSkill(c.bar[slot]);
    if (!sk || target.deadT > 0 || p.casting || (charge.t -= dt) <= 0) { p.charge = null; p.dest = null; return; }
    if (dist(p, target) - target.def.size * 0.5 <= sk.range) {
      p.dest = null;
      if (p.gcd <= 0) { p.charge = null; p.target = target; cast(slot); }
    } else if (!p.dir) p.dest = { x: target.x, z: target.z };
  }
  function updateCast(dt) {
    finishCast(dt);
    if (p.queued != null && !p.casting && p.gcd <= 0) { const slot = p.queued; p.queued = null; cast(slot); }
  }
  function finishCast(dt) {
    p.gcd = Math.max(0, p.gcd - dt);
    const cast = p.casting;
    if (!cast) return;
    // Moving cancels the cast (and frees the global cooldown).
    if (p.dir || p.dest) { p.casting = null; p.gcd = 0; p.queued = null; return; }
    if (cast.target && cast.target.deadT > 0) { p.casting = null; return; }
    if (cast.target) p.face = Math.atan2(cast.target.x - p.x, cast.target.z - p.z);
    cast.t += dt;
    if (cast.t >= cast.total - 1e-6) { p.casting = null; resolve(cast.id, cast.target); }
  }
  // ---- talents, hotbar and items ----
  // Why a talent can't take a point right now, or null if it can.
  function blocked(id) {
    const { node, tree } = findNode(id);
    const max = node.spell ? 1 : node.max;
    if ((c.ranks[id] || 0) >= max) return 'Fully ranked';
    const level = node.spell ? findSkill(id).level : 1;
    if (c.level < level) return `Needs level ${level}`;
    if (treePoints(tree) < rowNeed(tree, node.tier)) return `Needs ${rowNeed(tree, node.tier)} points in ${tree.name}`;
    if (node.req) {
      const first = tree.nodes.find(n => n.id === node.req);
      if ((c.ranks[first.id] || 0) < first.max) return `Needs ${first.name} first`;
    }
    if (c.points < 1) return 'No talent points';
    return null;
  }

  function learn(id) {
    if (blocked(id)) return;
    c.ranks[id] = (c.ranks[id] || 0) + 1;
    c.points--;
    emit('saved', {});
  }

  // Spells that come from a talent tree rather than straight from the trainer.
  const isTalentSpell = id => !!findNode(id)?.node.spell;
  const rankLevel = (sk, rank) => sk.level + RANK_GAP * (rank - 1);
  // Every class pays the same for its whole book of spells, in coins that each took a kill to earn:
  // a little more than levelling brings in, so the last upgrades are something to grind for.
  const book = (() => {
    const ids = new Set(cls.skills.filter(sk => !sk.trap).map(sk => sk.id));
    for (const tree of trees) for (const n of tree.nodes) if (n.spell) ids.add(n.id);
    let levels = 0;
    for (const id of ids) {
      const sk = findSkill(id);
      if (!sk) continue;
      for (let rank = 1; rank <= SKILL_MAX; rank++) {
        const level = rankLevel(sk, rank);
        if (level <= MAX_LEVEL && !(rank === 1 && sk.level === 1)) levels += level;
      }
    }
    return levels;
  })();
  const trainCost = id => Math.max(1, Math.round(rankLevel(findSkill(id), (c.ranks[id] || 0) + 1) * TRAIN_TOTAL / book));
  // Why the trainer can't teach the next rank, or null if they can.
  function trainBlocked(id) {
    const sk = findSkill(id), rank = c.ranks[id] || 0;
    if (rank >= SKILL_MAX) return 'Highest rank';
    if (!rank && isTalentSpell(id)) return 'Unlock it in your talents first';
    const level = rankLevel(sk, rank + 1);
    if (c.level < level) return `Needs level ${level}`;
    return c.coins < trainCost(id) ? `Needs ${trainCost(id)} coins` : null;
  }
  function train(id) {
    if (trainBlocked(id)) return;
    c.coins -= trainCost(id);
    c.ranks[id] = (c.ranks[id] || 0) + 1;
    emit('msg', { text: `${findSkill(id).name} is now rank ${c.ranks[id]}.` });
    emit('saved', {});
  }

  function chooseSub(id, subId) {
    const sk = findSkill(id);
    if ((c.ranks[id] || 0) < SUB_RANK || c.level < SUB_LEVEL || !sk.subs.some(s => s.id === subId)) return;
    c.subs[id] = subId;
    emit('saved', {});
  }
  // Free talent reset: every spent point comes back and you can build again.
  function resetTalents() {
    for (const tree of trees) {
      for (const node of tree.nodes) {
        if (!c.ranks[node.id]) continue;
        c.points += node.spell ? 1 : c.ranks[node.id];
        delete c.ranks[node.id];
      }
    }
    c.subs = {};
    c.bar = c.bar.map(id => (c.ranks[id] ? id : null));
    emit('saved', {});
  }
  // Put a learned spell on the bar; it moves if it was already there.
  function placeSkill(slot, id) {
    if (!c.ranks[id] || !findSkill(id)) return;
    const from = c.bar.indexOf(id);
    if (from >= 0) c.bar[from] = c.bar[slot];
    c.bar[slot] = id;
    emit('saved', {});
  }
  function clearSlot(slot) {
    c.bar[slot] = null;
    emit('saved', {});
  }

  function swapSlots(a, b) {
    [c.bar[a], c.bar[b]] = [c.bar[b], c.bar[a]];
    emit('saved', {});
  }

  // Goes into a free place of the right type; if both are full, replaces the weaker one.
  function equip(itemId) {
    const i = c.bag.findIndex(it => it.id === itemId);
    if (i < 0) return;
    if (!canWear(c.bag[i])) return emit('msg', { text: c.bag[i].forClass ? `That is made for another class.` : `Your class can't wear ${c.bag[i].armorType}.` });
    const item = c.bag.splice(i, 1)[0];
    const worth = it => Object.values(it.stats).reduce((a, b) => a + b, 0);
    const places = EQUIP_SLOTS.filter(s => s.type === item.slot).map(s => s.id);
    const place = places.find(id => !c.equip[id]) || places.sort((a, b) => worth(c.equip[a]) - worth(c.equip[b]))[0];
    if (c.equip[place]) c.bag.push(c.equip[place]);
    c.equip[place] = item;
    p.hp = Math.min(p.hp, stats().maxHp);
    emit('saved', {});
  }

  function unequip(place) {
    if (!c.equip[place] || c.bag.length >= BAG_SIZE) return;
    c.bag.push(c.equip[place]);
    delete c.equip[place];
    p.hp = Math.min(p.hp, stats().maxHp);
    emit('saved', {});
  }
  // Breaking gear down is free, and gives back half of any scrap spent on upgrading it.
  const scrapValue = item => (1 + 2 * RARITIES.findIndex(r => r.id === item.rarity)) * Math.ceil(item.level / 5) + Math.floor((item.spent || 0) / 2);

  // ---- upgrading: scrap and coins make a piece a little better, one step at a time ----
  const upgradeCost = item => {
    const step = (item.up || 0) + 1, grade = RARITIES.findIndex(r => r.id === item.rarity), tier = Math.ceil(item.level / 10);
    return { scrap: step * (4 + 3 * grade) * tier, coins: step * 10 * tier };
  };
  function upgradeBlocked(item) {
    if ((item.up || 0) >= UPGRADE_MAX) return 'Fully upgraded';
    const cost = upgradeCost(item);
    return c.scrap < cost.scrap ? `Needs ${cost.scrap} scrap` : c.coins < cost.coins ? `Needs ${cost.coins} coins` : null;
  }
  // what the piece's numbers are at a given step: one more point each step, taken in turn by its stats
  // from the biggest down, and 2% a step on top for pieces with large numbers
  function upgraded(item, up) {
    const base = item.base || item.stats, order = Object.keys(base).filter(k => k !== 'dodge').sort((a, b) => base[b] - base[a]);
    const stats = { ...base };
    for (const k of order) stats[k] += Math.floor(base[k] * 0.02 * up);
    for (let i = 0; i < up; i++) stats[order[i % order.length]]++;
    return stats;
  }
  function upgrade(itemId) {
    const item = [...c.bag, ...Object.values(c.equip)].find(it => it.id === itemId);
    if (!item || upgradeBlocked(item)) return;
    const cost = upgradeCost(item);
    c.scrap -= cost.scrap; c.coins -= cost.coins;
    item.spent = (item.spent || 0) + cost.scrap;
    item.base ||= { ...item.stats };
    item.up = (item.up || 0) + 1;
    item.stats = upgraded(item, item.up);
    if (item.stats.damage) item.range = [Math.max(1, Math.floor(item.stats.damage * 0.8)), Math.ceil(item.stats.damage * 1.2)];
    emit('msg', { text: `${item.name} is now +${item.up}.` });
    emit('saved', {});
  }
  function salvage(itemId) {
    const item = c.bag.find(it => it.id === itemId);
    if (!item) return;
    c.scrap += scrapValue(item);
    emit('msg', { text: `Broke down ${item.name}: +${scrapValue(item)} scrap.` });
    discard(itemId);
  }
  function discard(itemId) {
    c.bag = c.bag.filter(it => it.id !== itemId);
    emit('saved', {});
  }

  // ---- tick ----
  // The guide quest: once you reach a zone's top level, it points you to the next one.
  const zoneMin = tile => Number(tile.levels.split('-')[0]);
  function quest() {
    const ready = TILES.slice(2).filter(t => t.levels && c.level >= zoneMin(t)).pop();
    return ready && !c.visited.includes(ready.id) ? ready : null;
  }
  function checkQuest() {
    const tile = TILES.find(t => t.id === area());
    if (!tile.levels || c.level < zoneMin(tile) || c.visited.includes(tile.id)) return;
    const done = quest()?.id === tile.id;
    c.visited.push(tile.id);
    if (done) {
      emit('msg', { text: `Quest complete: you reached ${tile.name}. +1 XP` });
      gainXp(1);
    }
    emit('saved', {});
  }

  // One stamina charge to start with; some gear holds more.
  const maxDodges = () => 1 + stats().dodge;
  function dodge() {
    if (p.deadT > 0 || p.travel || p.dash || p.rooted > 0 || p.dodges < 1) return;
    p.dodges--;
    if (p.casting) { p.casting = null; p.gcd = 0; }
    p.queued = null; p.charge = null;
    const way = p.dir || { x: Math.sin(p.face), z: Math.cos(p.face) };
    p.dest = null;
    p.dash = { x: way.x, z: way.z, left: DODGE_DISTANCE };
    p.safe = DODGE_SAFE;
    emit('ring', { x: p.x, z: p.z, radius: 1.2, color: 0xfff1c4 });
  }
  function updateDodge(dt) {
    p.safe = Math.max(0, p.safe - dt);
    const max = maxDodges();
    p.dodges = Math.min(p.dodges, max);
    if (p.dodges < max && (p.dodgeT += dt) >= DODGE_RECHARGE) { p.dodges++; p.dodgeT = 0; }
    if (!p.dash) return;
    const step = Math.min(p.dash.left, 25 * dt);
    if (!remote) move(p, p.x + p.dash.x * step, p.z + p.dash.z * step, step);
    if ((p.dash.left -= step) <= 0) p.dash = null;
  }

  // You take a moment to get up to speed and to stop: `drive` is how hard you are going, and which way.
  function steer(speed, dt) {
    const going = p.dir || (p.dest ? null : { x: 0, z: 0 }), drive = p.drive ||= { x: 0, z: 0 };
    if (!going) drive.x = drive.z = 0;
    else {
      const k = 1 - Math.exp(-(p.dir ? 16 : 22) * dt);
      drive.x += (going.x - drive.x) * k; drive.z += (going.z - drive.z) * k;
    }
    const push = Math.hypot(drive.x, drive.z);
    if (push < 0.08 && !p.dir) drive.x = drive.z = 0;
    if (p.dir) p.dest = null;
    if (push >= 0.08) {
      move(p, p.x + drive.x / push * 10, p.z + drive.z / push * 10, speed * Math.min(1, push) * dt);
    } else if (p.dest) {
      if (travel(p, p.dest, speed * dt)) p.dest = null;
    }
  }

  function updatePlayer(dt) {
    const s = stats();
    if (p.deadT > 0) {
      p.deadT -= dt;
      p.drive = null; p.queued = null; p.charge = null;
      if (p.deadT <= 0 && bossFight()) p.deadT = 0.01;   // still down
      else if (p.deadT <= 0) {
        p.hp = s.maxHp; p.mana = manaMax(c.level); p.mired = 0;
        if (DUNGEONS[area()]) Object.assign(p, p.checkpoint || DUNGEONS[area()].start);
        else startTravel('town', SPAWN_POINT);
      }
      return;
    }
    for (const k of Object.keys(p.cds)) p.cds[k] = Math.max(0, p.cds[k] - dt);
    p.combatT = Math.max(0, p.combatT - dt);
    p.mired = Math.max(0, p.mired - dt);
    p.rooted = Math.max(0, (p.rooted || 0) - dt);
    if (area() !== 'belfry') p.cold = 0;
    const mark = CHECKPOINTS.find(k => dist(p, k) <= 4);
    if (mark && !(p.checkpoint?.id >= mark.id)) { p.checkpoint = { id: mark.id, x: mark.x, z: mark.z }; emit('msg', { text: 'Checkpoint reached.' }); }
    p.stealth = Math.max(0, p.stealth - dt);
    for (const [id, buff] of Object.entries(p.buffs)) if ((buff.t -= dt) <= 0) delete p.buffs[id];
    if (p.hot) {
      p.hp = Math.min(s.maxHp, p.hp + p.hot.hps * dt);
      if ((p.hot.t -= dt) <= 0) p.hot = null;
    }
    p.shieldT -= dt;
    if (p.shieldT <= 0) p.shield = 0;
    p.tapT = Math.max(0, (p.tapT || 0) - dt);
    p.restT = p.combatT > 0 || chasing() ? 0 : (p.restT || 0) + dt;
    const resting = p.restT >= REST_AFTER;
    p.mana = Math.min(manaMax(c.level), p.mana + manaRegen(c.level) * (resting ? REST_MANA : 1) * (1 + (talentSum('regen') + buffed('regen')) / 100) * dt);
    const inTown = area() === 'town';
    if (!chasing() && (inTown || p.combatT <= 0)) p.hp = Math.min(s.maxHp, p.hp + s.maxHp * (inTown ? 0.15 : resting ? 0.08 : 0.04) * dt);

    updateCharge(dt);
    const speed = runSpeed() * (p.charge ? STEP_SPEED : 1);
    // Online, your own game walks you (and the server checks it); the server only walks you when it is the one deciding.
    if (!remote || p.dest || p.charge) steer(speed, dt);
    else p.drive = null;
    updateCast(dt);
    autoAttack(dt);      // spells are only ever cast by a key press
    // Only walking out through a gate counts: a dodge, a leap or stepping back into the zone does not.
    const here = TILES.find(t => t.id === area());
    const exit = p.dir && !p.dash && EXITS.find(x => x.from === here.id && dist(p, x) <= x.r && p.dir.z * Math.sign(x.z - here.z) > 0.3);
    if (exit) startTravel(exit.to, exit.at);
  }

  function updateMonster(m, dt) {
    const home = { x: m.homeX, z: m.homeZ };
    let inside = null;   // bosses only: who is in the room
    if (m.deadT > 0) {
      m.deadT -= dt;
      // don't reappear on top of the player
      if (m.deadT <= 0 && present.some(a => dist(a.p, home) < 8)) m.deadT = 1;
      if (m.deadT <= 0) {
        Object.assign(m, { ...home, hp: m.maxHp });
        // sometimes what comes back is something special
        if (!m.champion && !m.def.boss && !m.summon && !DUNGEONS[m.area] && rollRare(m)) announce(m);
      }
      return;
    }
    if (m.def.boss) {
      inside = standing().filter(a => a.area() === m.area && inRoom(m.def.boss, a.p));
      if (inside.some(a => !a.p.stealth && dist(a.p, m) < 24)) m.angry = true;   // stepping in wakes it
      if (!inside.length) m.angry = false;
      if (!m.angry) { if (m.fight || m.hp < m.maxHp) resetBoss(m); return; }
    }
    // swarms see you across open floor, not through walls, and come as one
    if (standing().some(a => !a.p.stealth && dist(a.p, m) < m.def.aggro && (m.pack === undefined || !crossesWall(a.p, m)))) m.angry = true;
    if (m.pack !== undefined && !m.angry && monsters.some(o => o.pack === m.pack && o.angry && o.deadT <= 0)) m.angry = true;
    if (!m.angry) {
      if (!m.def.boss && (m.fight || m.dash || m.shell)) { settle(m); if (m.champion) dismiss(m); }
      const strayed = dist(m, home);
      if (DUNGEONS[m.area] || m.def.boss) { if (strayed > 0.05) travel(m, home, m.def.speed * (strayed > 20 ? 3 : 1) * dt); }
      else if (strayed > 4) { m.stroll = null; travel(m, home, m.def.speed * (strayed > 20 ? 3 : 1) * dt); }
      else {          // a few steps, then a rest
        if ((m.strollT = (m.strollT ?? Math.random() * 5) - dt) <= 0) {
          m.strollT = 3 + Math.random() * 5;
          if (Math.random() < 0.35) m.face = Math.random() * Math.PI * 2;      // or only looks the other way
          else m.stroll = { x: home.x + (Math.random() - 0.5) * 4, z: home.z + (Math.random() - 0.5) * 4 };
        }
        if (m.stroll) {      // open ground round its home, so no walls or trees to check
          const dx = m.stroll.x - m.x, dz = m.stroll.z - m.z, d = Math.hypot(dx, dz), step = Math.min(d, m.def.speed * 0.45 * dt);
          if (d < 0.05) m.stroll = null;
          else { m.x += dx / d * step; m.z += dz / d * step; m.face = Math.atan2(dx, dz); }
        }
      }      m.hp = Math.min(m.maxHp, m.hp + m.maxHp * 0.3 * dt);
      return;
    }
    // Angry monsters never give up.
    m.slowT = Math.max(0, (m.slowT || 0) - dt);
    m.freezeT = Math.max(0, (m.freezeT || 0) - dt);
    if (m.burnT > 0) {
      m.burnT -= dt; m.burnTick -= dt;
      if (m.burnTick <= 1e-6) { m.burnTick += 1; (m.burnBy || me).hit(m, m.burnDps); if (m.deadT > 0) return; }
    }
    if (m.poisonT > 0) {
      m.poisonT -= dt; m.poisonTick -= dt;
      if (m.poisonTick <= 1e-6) {
        m.poisonTick += 1;
        if (Math.random() * 100 < talentSum('spread')) {
          const next = living().find(o => o !== m && !(o.poisonT > 0) && dist(o, m) < 5);
          if (next) Object.assign(next, { poisonT: 8, poisonTick: 1, poisonBy: m.poisonBy, poisonDps: m.poisonDps, angry: true });
        }
        (m.poisonBy || me).hit(m, m.poisonDps);
        if (m.deadT > 0) return;
      }
    }
    // healers patch up whichever of their friends is worst off
    if (m.def.mend && (m.mendT = (m.mendT ?? 3) - dt) <= 0) {
      m.mendT = 6;
      const friend = living().filter(o => o !== m && o.angry && !o.champion && !o.def.boss && o.hp < o.maxHp * 0.9 && dist(o, m) < 12)
        .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
      if (friend) {
        const amount = Math.min(friend.maxHp - friend.hp, Math.round(friend.maxHp * 0.12));
        friend.hp += amount;
        emit('bolt', { from: { x: m.x, z: m.z }, to: { x: friend.x, z: friend.z }, color: 0x7dff8a, time: 0.3, aim: friend });
        emit('float', { x: friend.x, z: friend.z, text: '+' + Math.round(amount), color: '#7dff8a' });
      }
    }
    // Whoever taunted it. Otherwise it goes for whoever has done the most to it (or the closest), but if
    // that player's group has a tank nearby, the tank is who it goes for: paladin first, then warrior.
    m.tauntT = Math.max(0, (m.tauntT || 0) - dt);
    const up = (inside || standing()).filter(a => !a.p.stealth);
    const threat = a => m.threat?.get(a) || 0;
    const order = (a, b) => threat(b) - threat(a) || dist(a.p, m) - dist(b.p, m);
    const top = [...up].sort(order)[0];
    const tank = up.filter(a => a.tank && a.group === top?.group && dist(a.p, m) < 25).sort((a, b) => b.tank - a.tank || order(a, b))[0];
    const who = (m.tauntT > 0 && up.includes(m.tauntBy) ? m.tauntBy : tank || top) || present[0];
    if (present.length > 1 && who.p.deadT > 0) { m.angry = false; return; }
    who.p.combatT = 5;
    if (inside && bossTick(m, inside, dt, present.filter(a => a.area() === m.area).length, helpers(m))) return;
    const foe = m.taunt && who.p.pet?.type === 'demon' ? who.p.pet : who.p;
    const d = dist(foe, m);
    if (m.def.still) return;          // a thing to be broken, not a creature
    if (!m.def.boss && !DUNGEONS[m.area]) {
      const here = { players: up.filter(a => a.area() === m.area), monsters, clock: shared.clock, travel, say: (text, x, z) => emit('float', { x, z, text, color: '#ffe0a0' }) };
      if (m.champion ? championTick(m, who, dt, here) : creatureTick(m, who, dt, here)) return;
    }
    const reach = m.ranged ? RANGED_REACH : 1.2 + m.def.size * 0.6;
    const walled = !!DUNGEONS[m.area] && crossesWall(m, foe, sealed());
    m.attackT -= dt;
    if (d > reach || walled) {
      // You outrun them, so a big group can be rounded up. Stragglers hurry, but never overtake you.
      const chase = m.def.chase * CHASE_PACE, speed = d > 14 ? Math.max(chase, who.runSpeed() * 0.95) : chase;
      const goal = walled ? hiveRoute(m, foe, sealed()) : foe;
      travel(m, goal, Math.min(speed * (m.freezeT > 0 ? 0 : m.slowT > 0 ? 0.55 : 1) * dt, walled ? dist(m, goal) : d - reach * 0.9));
    } else {
      m.face = Math.atan2(foe.x - m.x, foe.z - m.z);
      if (m.attackT > 0) return;
      m.attackT = (m.ranged ? 2.4 : 1.8) * (m.def.frenzy && m.hp < m.maxHp * 0.35 ? 0.65 : 1);
      if (m.def.chill && foe === who.p) who.chill();
      if (m.ranged) who.shot(m, foe);
      if (foe === who.p) return who.hurt(m.dmg * (m.ranged ? 0.8 : 1), m);
      foe.hp -= m.dmg * 0.6;
      if (foe.hp <= 0) { who.p.pet = null; who.p.petDown = 10; for (const o of monsters) o.taunt = false; }
    }
  }

  // Everyone in the zone hears of a rare one.
  function announce(m) {
    for (const a of present) if (a.area() === m.area) a.say(`A ${RARES[m.rare].label.toLowerCase()} ${m.def.name} has appeared!`);
  }
  // What a burst mushroom leaves behind, for a moment.
  function updateHazards(dt) {
    const list = shared.hazards;
    for (let i = list.length - 1; i >= 0; i--) {
      const h = list[i];
      if ((h.t -= dt) <= 0) { list.splice(i, 1); continue; }
      if ((h.tick -= dt) > 0) continue;
      h.tick = 0.9;
      for (const a of standing()) if (dist(a.p, h) <= h.r) a.blast(0.03);
    }
  }
  // Keeps a pulled pack from stacking into one monster.
  function separate() {
    const pack = monsters.filter(m => m.angry && m.deadT <= 0 && !m.fight?.casts.length && !m.dash);
    for (let i = 0; i < pack.length; i++) {
      for (let j = i + 1; j < pack.length; j++) {
        const a = pack[i], b = pack[j];
        const min = (a.def.size + b.def.size) * 0.6;
        const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz);
        if (d >= min) continue;
        const ux = d ? dx / d : Math.cos(i + j), uz = d ? dz / d : Math.sin(i + j);
        const push = (min - d) * 0.25;
        Object.assign(a, clampToWorld(a.x - ux * push, a.z - uz * push));
        Object.assign(b, clampToWorld(b.x + ux * push, b.z + uz * push));
      }
    }
  }

  let warned = 0;
  p.hp = stats().maxHp;
  p.mana = manaMax(c.level);
  Object.assign(me, { p, c, area, blast, cheer, announce: (text, detail) => { emit('banner', { text, detail, quest: true }); emit('msg', { text: detail, rarity: 'epic' }); }, get warnAt() { return warned; }, set warnAt(v) { warned = v; }, shot: (m, to) => emit('bolt', { from: { x: m.x, z: m.z }, to: { x: to.x, z: to.z }, time: 0.25, id: 'spit', aim: to }), say: text => emit('msg', { text }), mire: () => { p.mired = Math.max(p.mired, 0.3); }, chill: () => { if (p.safe <= 0) p.mired = Math.max(p.mired, 1.2); }, root: t => { p.rooted = Math.max(p.rooted || 0, t); }, tank: cls.tank || 0, group: team, hit: hurtMonster, loot: dropItem, hurt: hurtPlayer, heal, stats, runSpeed, reward, readyRush: () => { for (const sk of cls.skills) if (sk.kind === 'blink' && (sk.rush || sk.behind)) p.cds[sk.id] = 0; }, forget: m => { if (p.target === m) p.target = null; } });
  if (world) world.members.push(me);

  return {
    // for the server: who you are partied with, and the group as it stands
    setGroup(next) { team = next ?? me; me.group = team; }, group: () => team,
    // for a player's copy of the world: take in what the bestiary has earned
    refresh() { earned = bestiaryBonus(c); },
    player: p, monsters, hazards: shared.hazards, bonus: () => earned, drops, orbs, character: c, cls, stats, quest, log, preview, skillInfo, findSkill, events,
    cast, trees, zones, salvage, scrapValue, upgrade, upgradeCost, upgradeBlocked, upgraded, petUnlocked, togglePet, setTitle, event: () => shared.events[area()]?.active || null, forceEvent, trainCost, testLevels, teleport, testGear, canWear, usePotion, upgradePotion, potionBlocked, potionPct, potionCds, treePoints, blocked, learn, train, trainBlocked, isTalentSpell, chooseSub,
    area, arrive, enterDungeon, leave, interact, nearestInteract, deposit, withdraw, resetTalents, swapSlots, placeSkill, clearSlot, equip, unequip, discard, pickup, nearestDrop, chasing,
    moveTo(x, z) { if (!p.travel) { p.dest = reachable(x, z); p.target = null; p.charge = null; } },
    setDir(dir) { p.dir = dir; },
    // ---- online ----
    runSpeed,
    remoteControl() { remote = true; },                       // on the server: the player's game does the walking
    carry(x, z) { move(p, x, z, Math.hypot(x - p.x, z - p.z)); },   // on the server: a step the player's game took
    // in the player's game: walk and dodge now, without waiting to hear back
    walk(dt) {
      if (p.dash) {
        const step = Math.min(p.dash.left, 25 * dt);
        move(p, p.x + p.dash.x * step, p.z + p.dash.z * step, step);
        if ((p.dash.left -= step) <= 0) p.dash = null;
      }
      steer(runSpeed(), dt);
    },
    dodge, maxDodges,
    setTarget(m) { p.target = m; p.dest = null; },
    nextTarget() {
      const near = living().filter(m => dist(p, m) < RANGED_RANGE + 2).sort((a, b) => dist(p, a) - dist(p, b));
      if (near.length) p.target = near[(near.indexOf(p.target) + 1) % near.length];
    },
    update(dt) {
      // on your way somewhere you do nothing, but the world goes on
      if (!p.travel) {
        for (const type in potionCds) potionCds[type] = Math.max(0, potionCds[type] - dt);
        updateDodge(dt);
        updatePlayer(dt);
        checkQuest();
        log.check(area());
        updatePet(dt);
        updateLootPet(dt);
        updateIncoming(dt);
        updateOrbs(dt);
        updateZones(dt);
      }
      if (present[0] !== me || (present.length === 1 && p.travel)) return;
      shared.clock += dt;
      updateHazards(dt);
      // areas with nobody in them stand still
      const busy = new Set(present.map(a => a.area()));
      updateEvents(dt, busy);
      for (const m of monsters) if (busy.has(m.area)) updateMonster(m, dt);
      separate();
      for (let i = drops.length - 1; i >= 0; i--) if ((drops[i].t -= dt) <= 0) drops.splice(i, 1);
    },
  };
}
