// Game rules only: no graphics, no DOM. This is the part that will move to the server later.
'use strict';

const dist = (a, b) => { const x = a.x - b.x, z = a.z - b.z; return Math.sqrt(x * x + z * z); };   // (hypot is far slower)
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const pick = list => list[Math.floor(Math.random() * list.length)];

// Everything a class knows the moment it is made.
const startingSkills = cls => cls.skills.filter(sk => sk.level === 1);

const weaponRange = damage => [tenth(damage * 0.8), tenth(damage * 1.2)];

// The plain weapon a new fighter or hunter holds: a common one of level 1. Casters begin with bare hands.
function startingWeapon(cls) {
  const common = RARITIES[0], stats = {};
  for (const [key, amount] of Object.entries(ITEM_BASES.weapon.stats)) {
    const stat = key === 'main' ? cls.main : key;
    stats[stat] = tenth((stats[stat] || 0) + amount * common.mult * GEAR_TRIM);
  }
  const item = { id: 1, slot: 'weapon', rarity: common.id, level: 1, stats, name: 'Simple ' + cls.weapon, thin: true, trim: true };
  if (stats.damage) item.range = weaponRange(stats.damage);
  return item;
}

function newCharacter(classId) {
  const cls = CLASSES[classId];
  const weapon = AUTO[classId] ? startingWeapon(cls) : null;     // those who auto attack need something to do it with
  if (weapon) weapon.forClass = classId;
  return {
    classId, level: 1, xp: 0, points: 0, slime: false,      // the first pet is earned in the tutorial; older saves have no such mark and keep theirs
    ranks: Object.fromEntries(startingSkills(cls).map(sk => [sk.id, 1])), subs: {},
    bag: [], equip: weapon ? { weapon } : {}, nextItemId: weapon ? 2 : 1,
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
  const mayTake = d => (d.owner === undefined || d.owner === team) && (d.only === undefined || d.only === c.name);
   const events = [];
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
  c.attrs = c.attrs || {};      // attribute points you have spent
  // never more than your level has given (offline, levels are not remembered)
  if (ATTRS.reduce((sum, k) => sum + (c.attrs[k] || 0), 0) > ((c.level || 1) - 1) * ATTR_PER_LEVEL) c.attrs = {};
  // gear from before attribute points: its attributes are cut once, like everything that drops now
  for (const item of [...Object.values(c.equip || {}), ...(c.bag || []), ...(c.stash || [])]) {
    if (!item || item.thin) continue;
    for (const stats of [item.stats, item.base]) for (const k of ATTRS) if (stats?.[k]) stats[k] = Math.max(1, Math.round(stats[k] * GEAR_ATTR));
    item.thin = true;
  }
  // and once more for the quarter that came off all gear
  for (const item of [...Object.values(c.equip || {}), ...(c.bag || []), ...(c.stash || [])]) {
    if (!item || item.trim) continue;
    for (const stats of [item.stats, item.base]) for (const k in stats || {}) if (k !== 'dodge') stats[k] = tenth(stats[k] * GEAR_TRIM);
    if (item.range) item.range = weaponRange(item.stats.damage);
    item.trim = true;
  }
  c.visited = c.visited || [];   // zones you have been to at the right level
  c.bounties = c.bounties || []; // zones whose champion you have beaten
  c.scrap = c.scrap || 0;
  bestiaryOf(c);
  let earned = bestiaryBonus(c);     // what the bestiary has given so far
  const log = createQuestLog(c, (type, data) => emit(type, data), (xp, exact) => gainXp(xp, exact));
  const zones = [];   // ground effects and traps
  const incoming = [];   // spells still in the air
  const orbs = [];   // orbs that fly out, then hang there firing
  Object.assign(p, { stealth: 0, buffs: {}, pet: null, hot: null, petType: 'imp', petDown: 0, sitting: false, dodges: 1, dodgeT: 0, dash: null, safe: 0, mired: 0, checkpoint: null });
  // The hotbar holds skill ids (or null). Older saves get one here.
  if (!Array.isArray(c.bar) || c.bar.length !== BAR_SLOTS) {
    c.bar = Array.from({ length: BAR_SLOTS }, (_, i) => startingSkills(cls)[i]?.id || null);
  }

  // Saves made before the 16 gear places used "head" and a single "ring".
  for (const item of c.bag) if (item.slot === 'head') item.slot = 'helmet';
  if (c.equip.head) { c.equip.helmet = { ...c.equip.head, slot: 'helmet' }; delete c.equip.head; }
  if (c.equip.ring) { c.equip.ring1 = c.equip.ring; delete c.equip.ring; }

  // Arcane Blast is gone: wizards who had it have Arcane Missiles in its place, on the bar and on their gear too.
  if (c.classId === 'wizard') {
    c.ranks.missiles = Math.max(c.ranks.missiles || 0, c.ranks.blast || 0, 1);
    delete c.ranks.blast; delete c.trained?.blast; delete c.subs?.blast;
    c.bar = c.bar.map((id, i) => id !== 'blast' ? id : c.bar.includes('missiles') ? null : 'missiles');
    for (const item of [...Object.values(c.equip), ...c.bag, ...(c.stash || [])]) if (item?.skill?.id === 'blast') item.skill = { ...item.skill, id: 'missiles' };
    for (const id of ['missiles', 'barrage']) if (c.subs?.[id]) c.subs[id] = c.subs[id].filter(s => cls.skills.find(k => k.id === id).subs.some(k => k.id === s));
  }

  const trees = TREES[c.classId];
  const findNode = id => {
    for (const tree of trees) {
      const node = tree.nodes.find(n => n.id === id);
      if (node) return { node, tree };
    }
    return null;
  };
  const treePoints = tree => tree.nodes.reduce((sum, n) => sum + (n.spell ? Math.min(1, c.ranks[n.id] || 0) : c.ranks[n.id] || 0), 0);
  // Points to spend follow from your level. Every character made under the old rules (a point a level) has its
  // talents reset once; so does any build that costs more than its level gives.
  for (const node of trees.flatMap(t => t.nodes)) if (node.max && c.ranks[node.id] > node.max) c.ranks[node.id] = node.max;     // a talent since made shorter
  if (c.talentPlan !== TALENT_PLAN || trees.reduce((sum, tree) => sum + treePoints(tree), 0) > talentPoints(c.level)) {
    c.talentPlan = TALENT_PLAN;
    for (const node of trees.flatMap(t => t.nodes)) {
      if (node.spell && c.ranks[node.id] > 1) (c.trained ||= {})[node.id] = c.ranks[node.id];
      delete c.ranks[node.id];
    }
    c.bar = (c.bar || []).map(id => (c.ranks[id] ? id : null));
  }
  c.points = talentPoints(c.level) - trees.reduce((sum, tree) => sum + treePoints(tree), 0);
  // Total percent from the passives of one kind (optionally only from one tree).
  const bonus = (effect, only) => (only ? [only] : trees).flatMap(t => t.nodes)
    .filter(n => n.effect === effect).reduce((sum, n) => sum + n.value * (c.ranks[n.id] || 0), 0);

  // Total of one talent effect. With a spell id, only talents that apply to that spell.
  const talentSum = (key, id) => trees.reduce((total, tree) => total + tree.nodes.reduce((sum, n) =>
    n.fx?.[key] && (!id || (n.spells || tree.spells).includes(id)) ? sum + n.fx[key] * (c.ranks[n.id] || 0) : sum, 0), 0);

  // how much further every area effect of yours goes (the wizard's Molten Ground), spells and sub-talents alike
  const reach = () => talentSum('reach');

  // ---- attribute points ----
  const freePoints = () => (c.level - 1) * ATTR_PER_LEVEL - ATTRS.reduce((sum, k) => sum + (c.attrs[k] || 0), 0);
  function addAttr(stat, n = 1) {
    n = Math.min(Math.floor(n), freePoints());
    if (!ATTRS.includes(stat) || !(n > 0)) return;
    c.attrs[stat] = (c.attrs[stat] || 0) + n;
    emit('saved', {});
  }
  function resetAttrs() {
    c.attrs = {};
    p.hp = Math.min(p.hp, stats().maxHp);
    emit('saved', {});
  }
  function stats() {
    const s = {
      maxHp: cls.hp + cls.hpPerLevel * (c.level - 1),
      power: cls.power + 2 * (c.level - 1),
      armor: cls.armor + (c.level - 1),
      haste: 0, speed: 0, castSpeed: 0,
      damage: 0, strength: 0, agility: 0, intellect: 0, stamina: 0, luck: 0, dodge: 0,
    };
    // your own points; a bot puts most of its into its class's attribute and the rest into stamina
    if (c.bot) {
      const points = (c.level - 1) * ATTR_PER_LEVEL, main = Math.round(points * 0.65);
      s[cls.main] += main; s.stamina += points - main;
    } else for (const k of ATTRS) s[k] += c.attrs[k] || 0;
    const innate = s.power;
    let low = 0, high = 0;   // how far the weapon's roll can swing around its average
    for (const item of Object.values(c.equip)) {
      for (const [k, v] of Object.entries(item.stats)) s[k] += v;
      if (item.range) { low += item.range[0] - item.stats.damage; high += item.range[1] - item.stats.damage; }
    }
    for (const k in s) if (typeof s[k] === 'number') s[k] = Math.round(s[k] * 100) / 100;     // no 12.299999 from adding decimals
    // Gear adds to what your level already gives, so you never depend on drops.
    s.power += s.damage + s[cls.main] * STAT_POWER;
    s.healing = innate + s.intellect * STAT_POWER;
    s.maxHp += s.stamina * STAMINA_HP;
    s.crit = 5 + s.luck * 0.3 * LUCK_WORTH;
    s.critdmg = s.luck * 0.5 * LUCK_WORTH;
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
    const deep = c.bot && tileAt(p.x, p.z)?.id;
    if (deep && DUNGEONS[deep]) {
      const soft = deep === 'hive' ? BOT_SOFT : { power: 1, healing: 1, health: 1 };
      s.maxHp = Math.round(s.maxHp * soft.health * BOT_BOOST);
      for (const k of ['power', 'powerMin', 'powerMax', 'autoMin', 'autoMax']) if (s[k]) s[k] = Math.max(1, Math.round(s[k] * soft.power * BOT_BOOST));
      s.healing = Math.round(s.healing * soft.healing * BOT_BOOST);
      // and a share of the stats of the player they came along with, so they stay worth bringing as you grow
      if (heir) {
        const yours = heir(), share = BOT_SHARE * soft.power;
        for (const k of ['maxHp', 'power', 'powerMin', 'powerMax', 'autoMin', 'autoMax', 'healing', 'armor']) if (s[k] && yours[k]) s[k] += Math.round(yours[k] * share);
      }
    }
    return s;
  }
  let heir = null;                              // a bot's player: how to read their stats
  const inherit = of => { heir = of; };
  const footSpeed = () => (p.rooted > 0 ? 0 : 1) * 6.5 * (1 + stats().speed / 100) * (p.mired > 0 ? 0.5 : 1);
  const runSpeed = () => footSpeed() * (p.casting ? p.casting.walk || CAST_WALK : 1);
  // what the server measures your steps against
  const paceSpeed = () => (p.casting && p.casting.t < CAST_GRACE ? footSpeed() : runSpeed());
  let remote = false;

  shared.hazards ||= [];
  shared.events ||= {};
  shared.leads ||= {};     // the special pack of each hunting ground
  shared.clock ||= 0;
  const monsters = shared.monsters || SPAWNS.map(([type, level, x, z, extra], i) => {
    const plain = MONSTERS[type], def = extra?.keen ? { ...plain, size: plain.size * KEEN.size } : plain;
    const scale = 1 + 0.22 * (level - 1), big = extra?.champion ? CHAMPION : extra?.elite ? ELITE : extra?.keen ? KEEN : { hp: 1, dmg: 1 };
    const steep = level >= STEEP_FROM && !DUNGEONS[tileAt(x, z)?.id] ? STEEP : 1;
    const rawHp = def.hp * scale * big.hp * (extra?.tough || 1) * steep, maxHp = Math.round(rawHp * (def.boss ? 1 : MOB_RATE.hp));
    return {
      id: i, type, level, def, area: tileAt(x, z)?.id, homeX: x, homeZ: z, x, z, face: def.boss || DUNGEONS[tileAt(x, z)?.id] ? 0 : Math.random() * Math.PI * 2, maxHp, fullHp: maxHp, hp: maxHp, rawHp,
      dmg: def.dmg * (1 + 0.1 * (level - 1)) * big.dmg * steep, angry: false, attackT: 0, deadT: 0, ...extra,
    };
  });
  shared.monsters = monsters;
  shared.hpRate ??= MOB_RATE.hp;
  // a hotfix changed monster health: everyone takes the new amount and keeps the share they had left
  function retune() {
    if (shared.hpRate === MOB_RATE.hp) return;
    const by = MOB_RATE.hp / shared.hpRate;
    shared.hpRate = MOB_RATE.hp;
    for (const m of monsters) {
      if (m.def.boss) continue;
      m.fullHp = Math.round(m.rawHp * MOB_RATE.hp);
      m.maxHp = Math.round(m.maxHp * by);
      m.hp = Math.min(m.maxHp, m.hp * by);
    }
  }
  // in a shared world, only the fights around you count as yours
  const chasing = () => {
    const here = area(), alone = present.length === 1;
    let count = 0;
    for (const m of monsters) if (m.angry && m.deadT <= 0 && (alone || (m.area === here && dist(m, p) < 40))) count++;
    return count;
  };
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
  // Line of sight: nothing is aimed, thrown or healed through a dungeon's walls and shut doors.
  const sight = (a, b) => !DUNGEONS[area()] || !crossesWall(a, b, sealed());
  const obstacles = [...BUILDINGS, FOUNTAIN, ...CRYSTALS.map(k => ({ x: k.x, z: k.z, r: 1.4 })),
    ...FOREST_TREES.map(t => ({ x: t.x, z: t.z, r: 0.9 })),
    ...LANDMARKS.flatMap(l => l.solid)];
  // Filed by the squares of ground they reach into, so a step only looks at what stands nearby.
  const cells = new Map(), CELL = 16, cellOf = (i, j) => i * 100000 + j;
  for (const b of obstacles) {
    for (let i = Math.floor((b.x - b.r) / CELL); i <= Math.floor((b.x + b.r) / CELL); i++) {
      for (let j = Math.floor((b.z - b.r) / CELL); j <= Math.floor((b.z + b.r) / CELL); j++) {
        const key = cellOf(i, j);
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key).push(b);
      }
    }
  }
  const NOTHING = [];
  // Push the player out of anything solid and carry them around it, so nothing blocks a straight walk.
  function slideAroundBuildings(hx, hz, step) {
    let near = cells.get(cellOf(Math.floor(p.x / CELL), Math.floor(p.z / CELL))) || NOTHING;
    for (const m of monsters) if (m.fight?.rocks?.length) near = near.concat(m.fight.rocks);
    for (const b of near) {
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
    p.x = p.travel.x; p.z = p.travel.z; p.travel = null; p.combatT = 0; p.dir = null; p.drive = null; p.queued = null; p.mired = 0;
    if (present.length === 1) for (const m of monsters) if (m.deadT <= 0) Object.assign(m, { x: m.homeX, z: m.homeZ, hp: m.maxHp, angry: false, taunt: false }), cleanse(m);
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
    const crystal = CRYSTALS.find(k => dist(p, k) <= INTERACT_RANGE) || PORTALS.find(k => dist(p, k) <= INTERACT_RANGE && portalOpen(k, monsters));
    if (crystal) return crystal;
    const npc = NPCS.filter(n => (n.area || 'town') === area() && dist(p, n) <= INTERACT_RANGE).sort((a, b) => dist(p, a) - dist(p, b))[0];   // whoever is closest
    if (npc) return npc;
    if (area() !== 'town') return null;
    return dist(p, FOUNTAIN) <= FOUNTAIN.r + 2.5 ? { id: 'fountain', name: 'Crystal Fountain', title: 'Healing water', role: 'heal', ...FOUNTAIN } : null;
  }
  function interact(npc = nearestInteract()) {
    if (p.deadT > 0 || !npc) return;
    if (npc.role === 'portal') {
      if (DUNGEONS[npc.to]) return emit('open', { npc });
      if (npc.exit) emit('unparty', {});
      return startTravel(npc.to, npc.at);
    }
    const talk = npc.role && npc.id !== 'fountain' && log.talk(npc.id);
    if (talk) return emit('open', { npc, talk });
    if (npc.role === 'crystal') {
      attune(npc);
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
  // Out of the dungeon from wherever you are in it, doors and all, to the portal you came in by.
  function exitDungeon() {
    const out = PORTALS.find(k => k.area === area() && DUNGEONS[k.area]);
    if (p.travel || !out) return;
    if (p.deadT > 0) { p.deadT = 0; p.hp = stats().maxHp; }
    for (const m of monsters) m.threat?.delete(me);
    startTravel(out.to, out.at);
  }
  // Where you are, to be put back there next time. The fallen start again in town.
  function spot() {
    if (p.deadT > 0) return null;
    const at = p.travel || p;
    return { x: Math.round(at.x * 10) / 10, z: Math.round(at.z * 10) / 10 };
  }
  // Back to a saved spot, with a few safe seconds to look around. A dungeon has started over since, so it is its door.
  function resume(saved) {
    if (!saved || !Number.isFinite(saved.x) || !Number.isFinite(saved.z)) return;
    const tile = tileAt(saved.x, saved.z);
    if (!tile) return;
    const door = DUNGEONS[tile.id] && PORTALS.find(k => k.to === tile.id);
    const at = door ? door.at : saved;
    p.travel = { to: tile.id, x: at.x, z: at.z };
    arrive();
    p.safe = 3;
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
    if (c.level >= STEEP_FROM && c.level - gained < STEEP_FROM) emit('steep', {});
    if (c.level >= LATE_FROM && c.level - gained < LATE_FROM) emit('steep', { late: true });
    c.points += talentPoints(c.level) - talentPoints(c.level - gained);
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
    if (dodged(from)) return;
    p.sitting = false;
    let dmg = Math.max(1, Math.round(amount * (1 - armorCut(stats().armor, c.level))));
    dmg = soften(dmg, false);
    if (Math.random() * 100 < (cls.block || 0) + talentSum('block')) {
      dmg = Math.round(dmg * 0.35);
      emit('float', { x: p.x, z: p.z, text: 'Block', color: '#cfe4ff' });
    }
    if (p.shield > 0) {
      if (p.thorns > 0 && from) hurtMonster(from, dmg * p.thorns, false, 'thorns');
      dmg = soak(dmg, from);
    }
    p.combatT = 5;
    if (dmg <= 0) return;
    wound(dmg);
  }
  // A boss's marked attack takes a share of your health, whatever armor you wear. A `low` one runs along the
  // ground: a well-timed jump goes over it.
  function blast(share, { sure = false, fatal = false, low = false } = {}) {
    if (p.deadT > 0) return;
    if (low && airborne()) return emit('float', { x: p.x, z: p.z, text: 'Jumped', color: '#bff2ff' });
    if (!sure && p.safe > 0) return emit('float', { x: p.x, z: p.z, text: 'Dodged', color: '#cfe4ff' });
    // the later dungeons' bosses hit harder with their marked attacks too, while one of them is fighting you
    const harder = monsters.find(m => m.def.harder && m.angry && m.deadT <= 0 && m.area === area())?.def.harder || 1;
    let dmg = Math.round(stats().maxHp * share * harder);
    if (fatal) { p.shield = 0; dmg = Math.ceil(p.hp); }
    else {
      if (!sure && dodged(null)) return;
      dmg = soften(dmg, true);
      const venge = buffed('venge');
      if (venge && share >= 0.08) p.buffs.venged = { t: 6, mods: { power: venge } };
    }
    if (p.shield > 0) dmg = soak(dmg, null);
    p.combatT = 5;
    if (dmg > 0) wound(dmg);
  }
  // a sub-talent's image or ward takes the whole blow
  function dodged(from) {
    for (const [key, b] of Object.entries(p.buffs)) {
      if (!b.mods.nullify) continue;
      if (--b.mods.nullify <= 0) delete p.buffs[key];
      emit('float', { x: p.x, z: p.z, text: 'Dodged', color: '#cfe4ff' });
      for (const w of [...(p.wards || []), ...(b.wards || [])]) w.dodge?.(from);
      return true;
    }
    return false;
  }
  // what sub-talents have taught your minion, and not yet worn off
  const petTraits = () => Object.values(p.petMods || {}).filter(t => !(t.until < shared.clock));
  // what buffs take off a blow, and what others take of it for you
  function soften(dmg, boss) {
    let off = buffed('guard') + (boss ? buffed('critres') : 0);
    for (const [key, b] of Object.entries(p.buffs)) if (b.mods.once) { off += b.mods.once; delete p.buffs[key]; }
    dmg = Math.max(0, Math.round(dmg * (1 - Math.min(75, off) / 100)));
    for (const t of petTraits()) {
      if (!p.pet || p.pet.hp <= 0) break;
      if (t.block && Math.random() * 100 < t.block) { p.pet.hp -= dmg; return 0; }
      if (t.share) { const part = Math.round(dmg * t.share); p.pet.hp -= part; dmg -= part; }
    }
    for (const b of Object.values(p.buffs)) {
      const to = b.from;
      if (!b.mods.redirect || !to || to === me || to.p.deadT > 0) continue;
      const part = Math.round(dmg * b.mods.redirect / 100);
      if (part > 0) { to.take(part); dmg -= part; }
    }
    return dmg;
  }
  function soak(dmg, from) {
    const wards = p.wards || [], soaked = Math.min(p.shield, dmg);
    p.shield -= soaked;
    for (const w of wards) {
      if (from && w.thorns) hurtMonster(from, w.thorns, false, 'thorns');
      if (from && w.reflect && soaked) hurtMonster(from, soaked * w.reflect, false, 'thorns');
      if (w.grow && p.shield > 0) p.shield += Math.round(w.grow);
      w.struck?.(from, soaked);
    }
    if (p.shield <= 0 && wards.length) {
      p.wards = [];
      for (const w of wards) { w.broken?.(from); w.end?.(0); }
    }
    return dmg - soaked;
  }
  // how much of a root or chill gets through
  function held() {
    for (const [key, b] of Object.entries(p.buffs)) if (b.mods.shrug) { delete p.buffs[key]; return 0; }
    return 1 - Math.min(100, buffed('steady')) / 100;
  }
  function take(dmg) { if (p.deadT <= 0) { p.sitting = false; p.combatT = 5; wound(Math.max(1, dmg)); } }
  function wound(dmg) {
    if (dmg >= p.hp) for (const [key, b] of Object.entries(p.buffs)) if (b.mods.lethal) {
      delete p.buffs[key];
      dmg = Math.max(0, Math.ceil(p.hp) - 1);
      emit('float', { x: p.x, z: p.z, text: 'Saved!', color: '#ffe9a0' });
      break;
    }
    const rage = buffed('retaliate');
    if (rage) p.rage = Math.min(1.5, (p.rage || 0) + 0.15 * rage);
    const hasten = buffed('fury');
    if (hasten) p.buffs.furied = { t: 4, mods: { haste: hasten } };
    p.hp -= dmg;
    emit('float', { x: p.x, z: p.z, text: '-' + dmg, color: '#ff6b5e' });
    if (p.hp <= 0) {
      p.stealth = p.shadowT = 0; p.dash = null; p.wards = []; p.rage = 0; p.buffs = {}; p.hot = null; zones.length = 0; incoming.length = 0; orbs.length = 0;
      p.hp = 0; p.deadT = 3; p.target = null; p.dest = null; p.shield = 0; p.casting = null; p.gcd = 0;
      forgetMe();
      emit('msg', { text: bossFight() ? 'You were defeated. You stay down until the fight is over.' : DUNGEONS[area()] ? 'You were defeated. Returning to your checkpoint...' : 'You were defeated. Returning to town...' });
    }
  }

  // You died: monsters that only you were fighting calm down and go home, with nothing of yours still eating at them.
  // One that somebody else has hurt, or stands close to, stays theirs.
  function forgetMe() {
    for (const m of monsters) {
      m.threat?.delete(me);
      if (!m.angry || present.some(a => a !== me && a.p.deadT <= 0 && (m.threat?.has(a) || dist(a.p, m) < 25))) continue;
      Object.assign(m, { angry: false, taunt: false, tauntT: 0 });
      cleanse(m);
    }
  }
  // You slipped out of sight: whatever was going for you loses you and stands right there, as hurt as it was, for as
  // long as you stay hidden, and what you left on it keeps eating at it. Anything after somebody else carries on.
  function vanish() {
    p.hid = true;
    p.combatT = 0;
    for (const m of monsters) {
      m.threat?.delete(me);
      if (!m.angry || m.after !== me) continue;
      Object.assign(m, { angry: false, taunt: false, tauntT: 0, after: null, dash: null, stroll: null, hidBy: me });
    }
  }

  function heal(amount) {
    const gained = Math.min(Math.round(amount * (1 + buffed('healed') / 100)), Math.round(stats().maxHp - p.hp));
    if (gained <= 0) return;
    p.hp += gained;
    emit('float', { x: p.x, z: p.z, text: '+' + gained, color: '#7dff8a' });
  }

  let warnedStone = -9, sharing = false;
  // `by` is the spell or effect it came from, for the damage meter's breakdown
  function hurtMonster(m, amount, crit, by = 'other') {
    if (m.returning) {
      if (!(shared.clock - m.immuneAt < 1)) { m.immuneAt = shared.clock; emit('float', { x: m.x, z: m.z, text: 'Immune', color: '#b9c4d0' }); }
      return 0;
    }
    if (m.deadT > 0) return 0;
    // a stoneskin leader hides behind its pack
    const guarded = m.rare === 'stoneskin' && monsters.some(o => o.lead === m.id && o.deadT <= 0);
    if (guarded && shared.clock - warnedStone > 3) {
      warnedStone = shared.clock;
      emit('float', { x: m.x, z: m.z, text: 'Shielded: beat its pack first', color: '#ff9a8c' });
    }
    const dmg = Math.max(1, Math.round(amount * (guarded ? 0.15 : 1) * (m.sunderT > 0 ? 1.15 : 1) * (m.condemnT > 0 ? 1.08 : 1) * (m.fight?.shield ? 0.25 : m.shell > 0 ? 0.4 : 1)));
    const counted = Math.min(dmg, m.hp);     // for the damage meter: overkill does not count
    p.dealt = (p.dealt || 0) + counted;
    (p.dealtBy ||= {})[by] = (p.dealtBy[by] || 0) + counted;
    m.hp -= dmg;
    if (m.shareT > 0 && !sharing) {
      sharing = true;
      for (const o of m.shareWith) if (o !== m && o.deadT <= 0 && o.shareT > 0) hurtMonster(o, dmg * 0.25, false, by);
      sharing = false;
    }
    if (m.prison) { m.prison = false; m.freezeT = 0; }
    m.angry = true;
    (m.threat ||= new Map()).set(me, (m.threat.get(me) || 0) + dmg * (cls.threat || 1));
    if (petting) (m.byPet ||= new Map()).set(me, (m.byPet.get(me) || 0) + dmg);     // how much of that your minion did
    p.combatT = 5;
    emit('hit', { id: m.id, crit });
    emit('float', { x: m.x, z: m.z, text: crit ? dmg + '!' : String(dmg), color: crit ? '#ffd23f' : '#ffffff' });
    if (m.hp <= 0) kill(m);
    return dmg;
  }

  function kill(m) {
    m.hp = 0; m.angry = false; m.taunt = false;
    const deaths = m.deaths;
    m.deaths = null; m.prison = false;
    // what a sub-talent does as this one falls, while its marks are still on it
    if (deaths) for (const { fn, until } of deaths.values()) if (until >= shared.clock) incoming.push({ t: 0.1, land: fn });
    m.poisonT = 0; m.burnT = 0; m.bleedT = 0; m.slowT = 0; m.freezeT = 0;
    for (const key of MARK_TIMERS) m[key] = 0;
    m.deadT = DUNGEONS[m.area] || m.summon || m.event ? Infinity : m.champion ? CHAMPION.respawn : m.elite ? ELITE.respawn : 14;
    settle(m);
    // a special pack's blast, and back to its own spot before it comes round again
    if (m.burst) shared.hazards.push({ x: m.x, z: m.z, r: PACK_BURST.radius, t: PACK_BURST.time + 0.1, tick: PACK_BURST.time, share: PACK_BURST.share, tint: 'spore' });
    if (RARES[m.rare]?.lead) for (const o of monsters) if (o.lead === m.id && o.was) o.dmg = o.was.dmg;     // the rage goes with it
    leavePack(m);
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
    // a personal boss leaves every player in the group their own pieces (a run of only bots still gets one set)
    if (DUNGEONS[m.area] && BOSS_LOOT[m.def.boss]?.personal && near.length && !m.summon) {
      const players = near.filter(a => !a.c.bot);
      for (const a of players.length ? players : [near[0]]) a.loot(m);
      return;
    }
    if (near.length && !m.summon && (m.def.boss || m.champion || m.rare || Math.random() < (m.elite ? ELITE.drop : m.keen ? KEEN.drop : DROP_CHANCE))) rollFor(m, takers);
  }
  // One of you: the find is made for them and only they can take it. In a party the players roll for it, in the open.
  function rollFor(m, takers) {
    const humans = takers.filter(a => !a.c.bot);
    if (humans.length < 2) return takers[(Math.random() * takers.length) | 0].loot(m);
    const pot = Array.from({ length: 100 }, (_, i) => i + 1);
    const rolls = humans.map(a => ({ a, n: pot.splice(Math.random() * pot.length | 0, 1)[0] })).sort((x, y) => y.n - x.n);
    const item = rolls[0].a.loot(m);
    if (!item) return;
    const line = rolls.map(r => r.a.c.name + ' ' + r.n).join(', ');
    for (const a of humans) a.say(`Loot roll for ${item.name}: ${line}. ${rolls[0].a.c.name} wins.`);
  }
  const helpers = boss => monsters.filter(o => o.summon === boss.def.boss);
  // a champion's helpers go when it does
  const dismiss = m => { for (const o of monsters) if (o.summon === m.champion) { Object.assign(o, { hp: 0, deadT: Infinity, angry: false }); settle(o); } };
  // Back to full health, at its own spot, with nothing left on the floor.
  function resetBoss(m) {
    if (m.def.boss) for (const o of helpers(m)) resetBoss(o);
    Object.assign(m, { x: m.homeX, z: m.homeZ, maxHp: m.fullHp, hp: m.fullHp, deadT: m.summon ? Infinity : 0, angry: false, fight: null, tauntT: 0 });
    cleanse(m);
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
    // Monsters far below your level give much less experience, and from FAR_GAP levels apart next to none either way:
    // far below nothing worth having, far above only a tenth, so nobody is carried up by monsters they could not fight.
    const gap = c.level - m.level;
    const apart = gap >= FAR_GAP ? 0 : gap <= -FAR_GAP ? 0.1 : 1;
    gainXp(Math.max(1, Math.round(xpShare(size) * m.def.xp * (m.champion ? CHAMPION.xp : m.elite ? ELITE.xp : m.keen ? KEEN.xp : 1) * (m.rare ? RARES[m.rare].xp : 1) * (1 + 0.2 * (m.level - 1)) * clamp(1 - 0.2 * (gap - 1), 0.1, 1) * (m.level >= OUTER_FROM && !DUNGEONS[m.area] ? OUTER_XP : 1) * apart)));
    // the first time you bring a zone's champion down, its bounty is yours
    if (m.champion && !m.event && gap < 6 && !c.bounties.includes(m.area)) {
      c.bounties.push(m.area);
      emit('msg', { text: `Bounty claimed: ${m.champion} is beaten.` });
      gainXp(Math.round(xpToNext(c.level) * CHAMPION.bounty));
    }
    // Every monster drops coins, more the higher its level. A group shares them, and each member's share adds up to whole coins.
    c.purse = (c.purse || 0) + coinsFor(m.level) / size;
    const coins = Math.floor(c.purse + 1e-6);
    if (coins) {
      c.purse -= coins;
      c.coins += coins;
      emit('float', { x: m.x, z: m.z, text: `+${coins} coin${coins > 1 ? 's' : ''}`, color: '#ffd86b' });
    }
    emit('saved', {});
  }
  function gainXp(xp, exact) {
    if (c.level >= MAX_LEVEL) return;
    xp = Math.max(1, Math.round(exact ? xp : xp * XP_RATE));
    c.xp += xp;
    emit('float', { x: p.x, z: p.z, text: '+' + xp + ' xp', color: '#b9a4ff' });
    while (c.level < MAX_LEVEL && c.xp >= xpToNext(c.level)) {
      c.xp -= xpToNext(c.level);
      c.level++;
      if (c.level === STEEP_FROM) emit('steep', {});
    if (c.level === LATE_FROM) emit('steep', { late: true });
      const point = talentPoints(c.level) - talentPoints(c.level - 1);
      c.points += point;
      p.hp = stats().maxHp;
      p.mana = manaMax(c.level);
      emit('ring', { x: p.x, z: p.z, radius: 3, color: 0xffe27a });
      const fresh = cls.skills.filter(sk => sk.level === c.level && !isTalentSpell(sk.id)).map(sk => sk.name);
      emit('banner', { text: 'Level ' + c.level, detail: fresh.length ? `New at your trainer: ${fresh.join(', ')}` : point ? 'Talent point gained (T).' : 'Attribute point gained (I).' });
    }
    if (c.level >= MAX_LEVEL) c.xp = 0;
  }

  // ---- loot: items land on the ground and must be picked up ----
  function dropItem(m) {
    if (DUNGEONS[m.area]) return dropBossItem(m);
    // every drop in the world rolls the same odds, whatever dropped it
    let roll = Math.random() * RARITIES.reduce((sum, r) => sum + r.chance, 0);
    return makeDrop(m, RARITIES.find(r => (roll -= r.chance) < 0) || RARITIES[0], pick(SLOTS));
  }

  // What a zone's own gear is called, what it leans towards and which spells its jewellery feeds.
  const zoneGear = tile => {
    const n = DUNGEONS[tile.id] ? ZONE_NAMES.length : ZONE_NAMES.indexOf(tile.name);
    return n < 0 ? null : { n, name: tile.name, word: DUNGEONS[tile.id] ? tile.name.split(' ').pop() : tile.name.replace(/^The /, '').split(' ')[0], lean: ZONE_LEANS[n % ZONE_LEANS.length], top: WORLD[n]?.hi ?? DUNGEONS[tile.id]?.level };
  };
  // Each zone feeds a different spell on each kind of jewellery, always the same one. Every spell has such a home: going
  // through the zones in order, each piece takes whichever spell it can reach that has been handed out the fewest times.
  const spellHomes = new Map();
  function homesOf(maker, tops) {
    if (!spellHomes.has(maker)) {
      const given = new Map(maker.skills.map(sk => [sk, 0]));
      spellHomes.set(maker, tops.map(top => JEWELLERY.map(() => {
        const open = maker.skills.filter(sk => sk.level <= top);
        const sk = open.sort((a, b) => given.get(a) - given.get(b) || b.level - a.level)[0];
        if (sk) given.set(sk, given.get(sk) + 1);
        return sk || null;
      })));
    }
    return spellHomes.get(maker);
  }
  function zoneSpell(zone, maker, slot) {
    const tops = ZONE_NAMES.map((name, n) => WORLD[n]?.hi ?? MAX_LEVEL);
    // dungeons share the last home, with everything open to them
    return homesOf(maker, [...tops, MAX_LEVEL])[Math.min(zone.n, tops.length)][JEWELLERY.indexOf(slot)];
  }
  function dropBossItem(m) {
    const table = BOSS_LOOT[m.def.boss];
    if (!table) return;               // the dungeon's other creatures carry nothing
    const rest = table.items.filter(i => !i.always);
    for (const piece of [...table.items.filter(i => i.always), pick(rest)]) {
      const own = table.personal || Math.random() < OWN_TYPE_CHANCE;
      const maker = own ? cls : CLASSES[pick(Object.keys(CLASSES).filter(id => id !== c.classId))];
      const item = makeItem(piece.slot, RARITIES.find(r => r.id === table.rarity), m.level, own, null, maker);
      Object.assign(item, { name: piece.name.replace('{weapon}', maker.weapon).replace('{offhand}', maker.offhand), skin: table.skin, from: m.def.name, boss: true });
      const spot = clampToWorld(m.x + Math.random() * 1.6 - 0.8, m.z + Math.random() * 1.6 - 0.8);
      drops.push({ id: shared.nextDropId++, x: spot.x, z: spot.z, item, owner: team, only: table.personal ? c.name : undefined, t: 120 });
      if (table.personal) emit('msg', { text: item.name + ' dropped for you.', rarity: item.rarity });
    }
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
      itemStats[stat] = tenth((itemStats[stat] || 0) + Math.max(0.1, amount * (ATTRS.includes(stat) ? GEAR_ATTR : 1) * GEAR_TRIM));
    };
    for (const [k, v] of Object.entries(base.stats)) give(k, v * grow);
    for (let i = 0; i < RARITIES.indexOf(rarity); i++) {
      const k = pick(Object.keys(BONUS_STATS));
      give(k, BONUS_STATS[k] * (1 + 0.05 * (level - 1)));
    }
    if (zone) give(zone.lean, BONUS_STATS[zone.lean] * (1 + 0.05 * (level - 1)));
    if (slot === 'boots' && (rarity.id === 'epic' || rarity.id === 'legendary')) itemStats.dodge = 1;
    const item = { slot, rarity: rarity.id, level, stats: itemStats, name: '', thin: true, trim: true };
    if (itemStats.damage) item.range = weaponRange(itemStats.damage);
    let noun = pick(base.names);
    if (slot === 'weapon' || slot === 'offhand') {
      item.forClass = makerId;
      noun = slot === 'weapon' ? maker.weapon : maker.offhand;
    }
    if (ARMOR_SLOTS.includes(slot)) {
      retype(item, maker.gear);
      noun = item.armorType[0].toUpperCase() + item.armorType.slice(1) + ' ' + ARMOR_TYPES[item.armorType].names[slot];
    }
    const set = slot === 'weapon' || slot === 'offhand' ? CLASS_SETS[makerId] : slot === 'cloak' ? CLOAK_SET : item.armorType && WEIGHT_SETS[item.armorType];
    const grade = level < NAMED_LEVEL ? PLAIN_GRADES[rarity.id] : set ? '' : pick(PREFIXES[rarity.id]);
    const plain = level >= NAMED_LEVEL && set && item.armorType ? ARMOR_TYPES[item.armorType].names[slot] : noun;   // the set says the weight
    item.name = [grade, zone?.word, level >= NAMED_LEVEL && set, plain].filter(Boolean).join(' ');
    if (zone) item.from = zone.name;
    const plus = zone && JEWELLERY.includes(slot) && Math.random() < SPELL_PLUS_CHANCE[rarity.id] ? zoneSpell(zone, maker, slot) : null;
    if (plus) item.skill = { id: plus.id, name: plus.name, n: 1 };
    return item;
  }
  function retype(item, type) {
    item.armorType = type;
    if (item.stats.armor) item.stats.armor = tenth(item.stats.armor * ARMOR_TYPES[type].armor);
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
    if (m.elite) item.elite = true;     // tagged, and never scrapped unasked
    const spot = clampToWorld(m.x + Math.random() * 1.6 - 0.8, m.z + Math.random() * 1.6 - 0.8);
    drops.push({ id: shared.nextDropId++, owner: present.length > 1 ? team : undefined, ...spot, item, t: 300, only: c.name });
    return item;
  }

  const nearestDrop = () => drops.filter(d => mayTake(d) && dist(p, d) <= PICKUP_RANGE).sort((a, b) => dist(p, a) - dist(p, b))[0] || null;

  // Two lists of rarities you set in your inventory: what your pet leaves lying, and what is scrapped as it is picked up.
  // A dungeon boss's own pieces, and what an elite leaves, are never scrapped this way.
  const scraps = item => !item.boss && !item.elite && !!c.autoScrap?.includes(item.rarity);
  const petTakes = item => !c.petSkip?.includes(item.rarity);
  function setFilter(which, rarity) {
    const key = which === 'pet' ? 'petSkip' : which === 'scrap' ? 'autoScrap' : null;
    if (!key || !RARITIES.some(r => r.id === rarity)) return;
    const list = c[key] || [];
    c[key] = list.includes(rarity) ? list.filter(id => id !== rarity) : [...list, rarity];
    emit('saved', {});
  }
  // your pet and your own hands both come through here
  function pickup(dropId) {
    if (p.deadT > 0) return;
    const drop = dropId === undefined ? nearestDrop() : drops.find(d => d.id === dropId);
    if (!drop || !mayTake(drop)) return;
    const broken = scraps(drop.item);
    if (!broken && c.bag.length >= BAG_SIZE) return emit('msg', { text: 'Your bag is full.' });
    drops.splice(drops.indexOf(drop), 1);
    if (broken) { const got = scrapValue(drop.item); c.scrap += got; emit('msg', { text: `Scrapped ${drop.item.name} (+${got} scrap)`, rarity: drop.item.rarity }); }
    else { c.bag.push({ id: c.nextItemId++, ...drop.item }); emit('msg', { text: 'Picked up ' + drop.item.name, rarity: drop.item.rarity }); }
    emit('saved', {});
  }

  // ---- skills ----
  const findSkill = id => cls.skills.find(s => s.id === id) || null;
  const mending = (sk, id) => stats().healing * sk.selfHeal * (1 + talentSum('dmg', id) / 100);
  const landing = (sk, rank, id) => sk.hit * (1 + 0.2 * Math.max(0, rank - 1)) * (1 + talentSum('dmg', id) / 100);

  // ranks your jewellery adds to a spell you already know
  const gearRanks = id => gearRanksOf(c, id);
  // everything the chosen sub-talents do, added together
  function modsOf(sk) {
    const mods = {};
    for (const s of pickedSubs(c, sk)) for (const [k, v] of Object.entries(s.mods)) mods[k] = typeof v === 'number' ? (mods[k] || 0) + v : v;
    return mods;
  }
  function skillInfo(id, atRank) {
    const sk = findSkill(id);
    const rank = atRank ?? (c.ranks[sk.id] ? c.ranks[sk.id] + gearRanks(sk.id) : 0);
    const mods = modsOf(sk);
    const tree = trees.find(t => t.spells.includes(id));
    return {
      sk: mods.reach ? { ...sk, range: mods.reach } : sk, rank, mods,     // a sub-talent may let it reach further
      cd: (sk.cd + (mods.cdAdd || 0)) * (mods.cdMult || 1) * (1 - talentSum('cd', id) / 100) * 100 / (100 + stats().haste + bonus('haste', tree)),
      cost: Math.round((sk.costPct ? manaMax(c.level) * sk.costPct / 100 : MANA_COST[id] || 0) * (1 - talentSum('mana', id) / 100)),
      castTime: (CAST_TIME[id] || 0) * (mods.castMult || 1) * (1 - talentSum('cast', id) / 100) * 100 / (100 + stats().castSpeed + stats().haste + bonus('haste', tree)),
      radius: (sk.radius + (mods.radiusAdd || 0) + talentSum('radius', id) + (sk.radius > 0 ? reach() : 0) + (sk.kind === 'taunt' ? 0.5 * Math.max(0, rank - 1) : 0))
        * (sk.kind === 'aoe' && MELEE_CLASSES.includes(c.classId) ? 1 + AOE_GROWTH * Math.max(0, rank - 1) : 1),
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
      if (sk.poison) out.poison = Math.round(s.power * sk.poison * POISON_SHARE * (1 + talentSum('poison', id) / 100));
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
    .filter(m => dist(p, m) - m.def.size * 0.5 <= range && sight(p, m))
    .sort((a, b) => dist(p, a) - dist(p, b))[0] || null;

  // A button press: checks, then either starts a cast bar or fires at once.
  // `early` is for a player's key press: in the last moment of a cast or cooldown it is remembered and cast next.
  // x, z: a spot on the ground an area spell was aimed at (top down)
  // The target of a spell that would be refused only for being too far away, so the screen can run you there.
  function farFrom(slot) {
    const id = c.bar[slot], m = p.target;
    if (!id || !m || m.deadT > 0 || p.deadT > 0 || p.travel || p.casting || p.rooted > 0) return null;
    const info = skillInfo(id), sk = info.sk;
    if (!(sk.kind === 'damage' || sk.atTarget) || !info.rank || p.cds[sk.id] > 0 || (!p.free && p.mana < (sk.channel ? info.cost / sk.channel : info.cost)) || (sk.needs && (p.charges || 0) < sk.needs)) return null;
    if (sk.fromShadow && !(p.stealth > 0 || p.shadowT > 0)) return null;
    return sight(p, m) && dist(p, m) - m.def.size * 0.5 > sk.range ? m : null;
  }
  // near enough to stop running: a little inside the range, so it still holds on the server
  const inReach = (m, range) => dist(p, m) - m.def.size * 0.5 <= range - 0.5 && sight(p, m);
  function cast(slot, early, x, z) {
    if (p.deadT > 0 || !c.bar[slot]) return;
    if (p.rooted > 0) return;
    p.sitting = false;
    // a channel can be broken off for another spell, but pressing it again does not start it over
    const busy = p.casting && (!p.casting.ticks || p.casting.id === c.bar[slot]);
    if (busy || p.gcd > 0) {
      const wait = Math.max(p.gcd, busy ? p.casting.total - p.casting.t : 0);
      if (early && wait <= QUEUE_TIME) { p.queued = slot; p.queuedAt = Number.isFinite(x) ? { x, z } : null; }
      return;
    }
    p.queued = null;
    p.toward = Number.isFinite(x) && Number.isFinite(z) ? { x, z } : null;   // where a movement skill was pointed with the mouse
    const info = skillInfo(c.bar[slot]);
    const { sk, rank } = info;
    const castTime = p.instant === sk.id ? 0 : info.castTime;   // a talent proc
    if (!rank) return emit('msg', { text: 'Not learned yet. Spend a talent point (T).' });
    if (p.cds[sk.id] > 0) return;
    if (!p.free && p.mana < (sk.channel && castTime ? info.cost / sk.channel : info.cost)) return emit('msg', { text: 'Not enough mana.' });
    if (sk.needs && (p.charges || 0) < sk.needs) return emit('msg', { text: `Needs ${sk.needs} Arcane Charges: channel Arcane Missiles.` });
    if (sk.fromShadow && !(p.stealth > 0 || p.shadowT > 0)) return emit('msg', { text: `Only from stealth, or within ${SHADOW_AFTER}s of leaving it.` });
    let target = null;
    if (sk.atTarget && Number.isFinite(x) && Number.isFinite(z)) {
      const far = Math.hypot(x - p.x, z - p.z), k = far > sk.range ? sk.range / far : 1;
      target = { x: p.x + (x - p.x) * k, z: p.z + (z - p.z) * k, def: { size: 0 }, spot: true };
      if (!sight(p, target)) return emit('msg', { text: "You can't see that spot." });
    } else if (sk.kind === 'damage' || sk.atTarget) {
      const reach = sk.range;      // pressing a spell never walks you anywhere
      target = p.target || nearestMonster(reach);
      if (!target) return emit('msg', { text: 'No target in range.' });
      if (!sight(p, target)) return emit('msg', { text: "You can't see your target." });
      const gap = dist(p, target) - target.def.size * 0.5;
      if (gap > reach) return emit('msg', { text: 'Target is too far away.' });
    }
    if (target) {
      if (!target.spot) p.target = target;
      p.face = p.lookAt = Math.atan2(target.x - p.x, target.z - p.z);
      p.lookT = LOOK_TIME;
    }
    p.gcd = GCD;
    p.casting = null;
    if (castTime) {
      p.dest = null;
      p.casting = { id: sk.id, target, t: 0, total: castTime, ...(sk.channel && { ticks: sk.channel, done: 0, walk: info.mods.walk || sk.walk }) };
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
  // A beat of your poison, burn or bleed. It can crit like anything else you do.
  let petting = false;
  function tickHit(m, amount, by) {
    const s = stats(), crit = Math.random() * 100 < s.crit + buffed('crit') + (m.guiltyT > 0 ? 25 : 0);
    const done = hurtMonster(m, crit ? amount * 1.5 * (1 + s.critdmg / 100) : amount, crit, by);
    // a hidden rogue's poison does not give them away
    if (m.hidBy === me && p.stealth > 0) { m.angry = false; p.combatT = 0; }
    return done;
  }
  // One spell hit on one monster, with everything talents add to it.
  function strike(m, amount, id) {
    const held = m.slowT > 0 || m.freezeT > 0;
    let dmg = amount * (MIGHT[c.classId] || 1) * weaponRoll() * swing();
    if (m.markT > 0) dmg *= 1.15;
    if (m.reverbT > 0 && m.freezeT > 0) { dmg *= 1.6; m.reverbT = 0; }
    const run = p.onFoe?.m === m && shared.clock - p.onFoe.t < 8 ? p.onFoe.n : 0;
    p.onFoe = { m, n: run + 1, t: shared.clock };
    if (FIRE_SPELLS.includes(id)) m.singedT = 8;
    if (id === 'frostbolt') m.boltedT = 8;
    if (m.hp < m.maxHp * 0.35) dmg *= 1 + talentSum('exec', id) / 100;
    if (held) dmg *= 1 + talentSum('frozendmg', id) / 100;
    const crit = Math.random() * 100 < stats().crit + buffed('crit') + talentSum('crit', id) + (held ? talentSum('frozencrit', id) : 0) + (m.guiltyT > 0 ? 25 : 0) + (p.sureCrit ? 100 : 0);
    if (crit) dmg *= 1.5 * (1 + (stats().critdmg + talentSum('critdmg', id) + (held && m.glacialT > 0 ? 50 : 0)) / 100);
    p.lastCrit = crit;
    const done = hurtMonster(m, dmg, crit, id);
    tapMana();
    const burn = talentSum('burn', id);
    if (burn && m.deadT <= 0) {   // what is left of an older burn is carried into the new one
      const left = m.burnT > 0 ? m.burnDps * m.burnT : 0;
      if (!(m.burnT > 0)) m.burnTick = 1;
      const secs = c.classId === 'wizard' ? IGNITE_SECS : 4;
      m.burnT = secs; m.burnBy = me; m.burnDps = (left + dmg * burn / 100) / secs;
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
      p.cds[n.instant] = 0;      // ready at once, and the free cast starts no cooldown of its own
      emit('float', { x: p.x, z: p.z, text: `${findSkill(n.instant).name}!`, color: '#ffb347' });
      emit('msg', { text: `${n.name}! Your next ${findSkill(n.instant).name} is instant, with no cooldown.` });
    }
    if (Math.random() * 100 < talentSum('clearcast', id)) {
      p.free = true;
      emit('msg', { text: 'Clearcasting! Your next spell is free.' });
    }
  }

  // Each dose adds a stack, up to POISON_STACKS; every stack bites with half (POISON_SHARE) of the strongest dose on it.
  function addPoison(m, dps, secs) {
    if (!(m.poisonT > 0)) { m.poisonTick = 1; m.poisonDps = 0; m.poisonStacks = 0; }
    m.poisonStacks = Math.min(POISON_STACKS, (m.poisonStacks || 0) + 1);
    m.poisonDps = Math.max(m.poisonDps, dps * POISON_SHARE);
    m.poisonT = Math.max(m.poisonT || 0, secs); m.poisonBy = me;
  }
  // Slows, stuns and poison that a spell leaves on whoever it hits.
  function afflict(m, sk, id) {
    if (m.deadT > 0) return;
    const longer = findSkill(id) ? modsOf(findSkill(id)).holdAdd || 0 : 0;
    if (sk.slow) m.slowT = Math.max(m.slowT || 0, sk.slow + longer + talentSum('slowdur', id));
    if (sk.freeze) m.freezeT = Math.max(m.freezeT || 0, sk.freeze + longer);
    if (sk.poison) {
      addPoison(m, stats().power * sk.poison * (1 + talentSum('poison', id) / 100), 8);
    }
  }
  const within = (centre, radius) => living().filter(m => dist(m, centre) <= radius + m.def.size * 0.5 && sight(centre, m));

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
        const ahead = { x: orb.x + orb.dx * step, z: orb.z + orb.dz * step };
        if (!sight(orb, ahead)) { orb.flying = 0; continue; }     // it bursts against the wall
        Object.assign(orb, ahead);
        orb.flying = within(orb, 0.6).length ? 0 : orb.flying - step;
        continue;
      }
      orb.t -= dt;
      if ((orb.wait -= dt) <= 0) {
        orb.wait += shot.every;
        const hit = within(orb, orb.r);
        emit('chunks', { x: orb.x, z: orb.z, radius: orb.r, targets: hit.map(m => ({ x: m.x, z: m.z })) });
        let dealt = 0;
        for (const m of hit) dealt += hitWith(m, orb.dmg, orb.id, orb.sk, orb.mods || {}, orb);
        orb.drain(dealt);
        landed(orb.mods || {}, { x: orb.x, z: orb.z }, hit);
      }
      if (orb.t <= 0) {
        orbs.splice(i, 1);
        for (const h of orb.mods?.hooks || []) h.end?.(orb.mods.ctx, { x: orb.x, z: orb.z });
        if (orb.mods?.finale) {
          emit('land', { x: orb.x, z: orb.z, radius: orb.r, id: orb.id });
          let dealt = 0;
          for (const m of within(orb, orb.r)) dealt += hitWith(m, orb.dmg * orb.mods.finale, orb.id, orb.sk, orb.mods, orb);
          orb.drain(dealt);
        }
      }
    }
  }

  function updateZones(dt) {
    // a strike may add ground or take some away, so go by a copy
    const drop = zone => { const i = zones.indexOf(zone); if (i >= 0) zones.splice(i, 1); };
    for (const zone of [...zones].reverse()) {
      if (!zones.includes(zone)) continue;
      zone.t -= dt;
      if (zone.trap) {
        const sprung = within(zone, 1.6).length;
        if (sprung || zone.t <= 0) drop(zone);     // gone before it strikes, so it cannot set itself off again
        if (sprung) { emit('land', { x: zone.x, z: zone.z, radius: zone.r, id: zone.id }); strikeZone(zone); }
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
      if (zone.t <= 0 || (!zone.left && !zone.fall)) drop(zone);
    }
  }
  function strikeZone(zone) {
    if (zone.custom) { for (const m of within(zone, zone.r)) zone.custom(m); return; }
    let dealt = 0;
    const mods = zone.mods || {};
    const harder = mods.first && !zone.opened ? mods.first : 1;
    zone.opened = true;
    if (mods.ctx) { mods.ctx.last = !zone.trap && !zone.left; mods.ctx.spot = { x: zone.x, z: zone.z }; }
    mods.patchZone = zone;
    if (mods.grow) zone.r = Math.min(zone.r + mods.grow, zone.base = zone.base || zone.r + 3);
    if (mods.creep) {
      const near = living().filter(m => m.angry && dist(m, zone) < zone.r + 6).sort((a, b) => dist(zone, a) - dist(zone, b))[0];
      if (near) { const far = dist(zone, near) || 1, step = Math.min(far, mods.creep); zone.x += (near.x - zone.x) / far * step; zone.z += (near.z - zone.z) / far * step; }
    }
    const hits = within(zone, zone.r);
    for (const m of hits) dealt += hitWith(m, zone.dmg * harder, zone.id, zone.sk, mods, zone);
    landed(mods, { x: zone.x, z: zone.z }, hits);
    if (zone.trap && mods.linger) lingerAt(zone, zone.r, zone.dmg * mods.linger, zone.id, zone.drain, mods);
    zone.drain(dealt);
    // circles that mend you do so a little with each tick, while you stand inside
    if (zone.sk.selfHeal && dist(p, zone) <= zone.r) heal(mending(zone.sk, zone.id) / (zone.waves || 1));
  }
  // each minion's blow and health, as shares of yours
  const MINIONS = { imp: { blow: 0.65, hp: 0.5 }, demon: { blow: 0.4, hp: 1.5 }, reaver: { blow: 0.85, hp: 0.8 } };
  const petHit = type => stats().power * MINIONS[type].blow * (1 + talentSum('petdmg') / 100);
  const petHealth = type => Math.round(stats().maxHp * MINIONS[type].hp * (1 + talentSum('pethp') / 100));

  // Your companion fetches the loot lying near you. The little slime is given in the tutorial; the wisp is earned in the bestiary.
  // Hired bots have none: the finds are the players'.
  const petUnlocked = () => petProgress(c) >= LOOT_PET_NEED;
  const companion = () => {
    if (c.bot) return 'none';
    const want = c.companion === 'wisp' && !petUnlocked() ? 'slime' : c.companion || 'slime';
    return want === 'slime' && c.slime === false ? 'none' : want;
  };
  function setCompanion(kind) {
    if (kind !== 'none' && !(COMPANIONS[kind] && (kind !== 'wisp' || petUnlocked()) && (kind !== 'slime' || c.slime !== false))) return;
    c.companion = kind;
    emit('saved', {});
  }
  const togglePet = () => setCompanion(companion() === 'wisp' ? 'slime' : 'wisp');
  function updateLootPet(dt) {
    const kind = companion();
    if (kind === 'none' || p.deadT > 0) { p.loot = null; return; }
    const pet = p.loot ||= { x: p.x - 1.5, z: p.z - 1 };
    pet.kind = kind;
    const room = c.bag.length < BAG_SIZE;
    const want = drops.filter(d => mayTake(d) && petTakes(d.item) && (room || scraps(d.item)) && dist(p, d) < 12).sort((a, b) => dist(pet, a) - dist(pet, b))[0];
    pet.fetch = !!want;     // off after something: the screen follows it there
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
    if (!TILES.find(t => t.id === zone)?.levels || peaceful(zone)) return null;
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
    for (const a of inZone(zone)) a.announce(boss ? 'World boss' : 'Invasion', boss ? `${boss} has appeared!` : 'A horde is marching in!');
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
      if (!TILES.find(t => t.id === zone)?.levels || peaceful(zone)) continue;
      const slot = shared.events[zone] ||= { t: between2(EVENT_TIMES.first), active: null };
      if (!slot.active) { if ((slot.t -= dt) <= 0) begin(slot, zone); continue; }
      slot.active.left -= dt;
      const alive = crewOf(slot.active).filter(m => m.deadT <= 0);
      if (!alive.length) endEvent(slot, true);
      else if (slot.active.left <= 0 && !alive.some(m => m.angry || (m.event === 'boss' && (m.hidBy || m.hp < m.maxHp)))) endEvent(slot, false);      // slipping into stealth does not send it away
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
    if (p.pet && p.pet.hp <= 0) { for (const t of petTraits()) t.die?.(p.pet); p.pet = null; p.twin = null; p.petDown = 10; }
    if (!knows || p.petDown > 0 || p.deadT > 0) { p.pet = null; p.twin = null; return; }
    const maxHp = petHealth(p.petType);
    if (!p.pet || p.pet.type !== p.petType) p.pet = { type: p.petType, x: p.x + 1.5, z: p.z + 1, face: 0, hp: maxHp, attackT: 1 };
    const pet = p.pet, demon = pet.type === 'demon';
    pet.maxHp = maxHp;
    pet.hp = Math.min(maxHp, pet.hp + maxHp * (chasing() ? 0.01 : 0.2) * dt);
    // Anything close to the demon, or anything that has come for you, turns on the demon. A tank keeps what is on them:
    // a monster going for someone else never looks at your demon.
    if (demon) for (const m of living()) if (m.angry && (dist(m, pet) < 7 || (m.after?.p === p && dist(m, pet) < RANGED_RANGE))) m.taunt = true;
    const foe = p.target?.angry && p.target.deadT <= 0 ? p.target
      : living().filter(m => m.angry && dist(p, m) < RANGED_RANGE + 2 && sight(pet, m)).sort((a, b) => dist(pet, a) - dist(pet, b))[0];
    const range = pet.type === 'imp' ? RANGED_RANGE : 2.2;
    pet.fighting = !!foe;       // the screen walks it after its owner itself when there is nothing to fight
    pet.attackT -= dt;
    const goal = foe && dist(pet, foe) > range ? foe : !foe && dist(pet, p) > 2.5 ? p : null;
    if (goal) move(pet, goal.x, goal.z, footSpeed() * 1.1 * dt);
    if (foe) pet.face = Math.atan2(foe.x - pet.x, foe.z - pet.z);     // it follows its mark round, also between casts
    if (dist(pet, p) > 30) Object.assign(pet, { x: p.x + 1.5, z: p.z });
    petAttack(pet, foe, range, 1);
    updateTwin(pet, foe, range, dt);
  }
  function petAttack(pet, foe, range, share) {
    if (!foe || foe.deadT > 0 || dist(pet, foe) > range + 0.3 || pet.attackT > 0 || !sight(pet, foe)) return;
    pet.attackT = 2;
    const traits = petTraits();
    for (const t of traits) if (t.speed) pet.attackT *= t.speed;
    pet.attackT /= 1 + stats().haste / 100;      // your haste, crit and armor are its own too
    if (pet.type === 'imp') emit('bolt', { from: { x: pet.x, z: pet.z }, to: { x: foe.x, z: foe.z }, color: 0xff7a2a, aim: foe });
    pet.hits = (pet.hits || 0) + 1;
    const blow = petHit(pet.type) * share * (MIGHT[c.classId] || 1) * weaponRoll() * swing();
    // a melee demon's swing is seen and felt where it lands
    if (pet.type !== 'imp') emit('petblow', { x: foe.x, z: foe.z, from: { x: pet.x, z: pet.z }, pet: pet.type, big: pet.hits % 3 === 0 && traits.some(t => t.quake) });
    petting = true;
    tickHit(foe, blow, 'pet');
    for (const t of traits) t.hit?.(foe, blow, pet);
    petting = false;
  }
  // A second minion, if a talent calls one. It only strikes: monsters go for the first.
  function updateTwin(pet, foe, range, dt) {
    const share = petTraits().find(t => t.twin)?.twin;
    if (!share) { p.twin = null; return; }
    const beside = { x: p.x + 1.6, z: p.z + 0.6 };
    const twin = p.twin ||= { type: pet.type, x: beside.x, z: beside.z, face: 0, attackT: 2 };
    twin.fighting = !!foe;
    twin.attackT -= dt;
    const goal = foe && dist(twin, foe) > range - 1 ? foe : !foe && dist(twin, beside) > 1.5 ? beside : null;
    if (goal) move(twin, goal.x, goal.z, footSpeed() * 1.1 * dt);
    if (foe) twin.face = Math.atan2(foe.x - twin.x, foe.z - twin.z);
    if (dist(twin, p) > 30) Object.assign(twin, beside);
    petAttack(twin, foe, range, share);
  }

  // The group member (or yourself) with the least health left, within healing reach.
  const neediest = () => friends().filter(a => dist(p, a.p) < 25 && (a === me || sight(p, a.p)))
    .sort((a, b) => a.p.hp / a.stats().maxHp - b.p.hp / b.stats().maxHp)[0] || me;

  // ---- what sub-talents add to a hit (twists.js) ----
  // Drag a monster towards a spot. Bosses and champions stand their ground.
  function drag(m, to, most) {
    if (m.def.boss || m.champion || m.deadT > 0) return;
    const far = dist(m, to), step = Math.min(most, far - 1.2);
    if (step <= 0) return;
    const next = { x: m.x + (to.x - m.x) / far * step, z: m.z + (to.z - m.z) / far * step };
    if (!crossesWall(m, next, sealed())) Object.assign(m, next);
  }
  // One monster hit by a spell: the damage, what the spell leaves on it, and what the sub-talent adds.
  function hitWith(m, amount, id, sk, mods, centre) {
    // when it hits harder
    let more = 0;
    if (mods.finish && m.hp < m.maxHp * 0.35) more += mods.finish;
    if (mods.opener && m.hp >= m.maxHp) more += mods.opener;
    if (mods.shatter && (m.slowT > 0 || m.freezeT > 0)) more += mods.shatter;
    if (mods.crowd) more += Math.min(40, mods.crowd * living().filter(o => o !== m && dist(o, m) < 6).length);
    if (mods.lone && !living().some(o => o !== m && dist(o, m) < 6)) more += mods.lone;
    if (mods.rush) p.buffs[id + ':rush'] = { t: 3, mods: { speed: mods.rush } };
    if (mods.siphon) p.mana = Math.min(manaMax(c.level), p.mana + manaMax(c.level) * mods.siphon * (mods.part || 1) / 100);
    const hooks = mods.hooks || [], x = mods.ctx;
    if (x) x.target = m;
    for (const h of hooks) if (h.bonus) more += 100 * h.bonus(x, m);
    const was = { singed: m.singedT > 0, burnt: m.burnT > 0, frozen: m.freezeT > 0, slowed: m.slowT > 0 && !(m.freezeT > 0), chilled: m.slowT > 0 || m.freezeT > 0, full: m.hp >= m.maxHp, hp: m.hp, poisoned: m.poisonT > 0, bleeding: m.bleedT > 0, casting: !!m.fight?.casts.length };
    const dealt = strike(m, amount * (1 + more / 100), id);
    afflict(m, sk, id);
    if (x) x.crit = p.lastCrit;
    for (const h of hooks) h.hit?.(x, m, dealt, was);
    if (m.deadT > 0) {
      if (mods.harvest) payBack(id);
    } else {
      // whatever finishes it off, a spell you have already put into it still gets its kill
      if (mods.harvest) (m.deaths ||= new Map()).set('reset:' + id + ':' + c.name, { fn: () => payBack(id), until: shared.clock + RESET_WINDOW });
      if (mods.chill) m.slowT = Math.max(m.slowT || 0, mods.chill);
      if (mods.ice && Math.random() * 100 < mods.ice) m.freezeT = Math.max(m.freezeT || 0, 2);
      if (mods.venom) afflict(m, { id, poison: mods.venom }, id);
      if (mods.daze && Math.random() * 100 < mods.daze * (mods.part || 1)) m.freezeT = Math.max(m.freezeT || 0, 1);
      if (mods.mark) m.markT = mods.mark;
      if (mods.weaken) m.weakT = mods.weaken;
      if (mods.ignite) {
        const left = m.burnT > 0 ? m.burnDps * m.burnT : 0;
        if (!(m.burnT > 0)) m.burnTick = 1;
        m.burnT = 4; m.burnBy = me; m.burnDps = (left + dealt * mods.ignite / 100) / 4;
      }
      if (mods.pull && centre) drag(m, centre, mods.pull);
    }
    if (mods.ward) {
      p.shield = Math.min(Math.round(stats().maxHp * 0.3), (p.shield || 0) + Math.round(4 + c.level));
      p.shieldT = 8;
    }
    return dealt;
  }
  // Your target fell while the spell was still on its way: it arrives all the same, and whatever bursts out of a hit
  // still does. Nothing is done to the fallen itself (strikes and marks pass over the dead).
  function fallen(m, amount, id, mods) {
    const x = mods.ctx;
    if (!x) return;
    x.target = m; x.crit = false;
    const was = { singed: m.singedT > 0, burnt: m.burnT > 0, frozen: m.freezeT > 0, slowed: m.slowT > 0, chilled: m.slowT > 0 || m.freezeT > 0, full: false, hp: 0, poisoned: m.poisonT > 0, bleeding: m.bleedT > 0, casting: false };
    for (const h of mods.hooks || []) h.hit?.(x, m, amount, was);
  }
  // a kill pays for itself
  function payBack(id) {
    p.mana = Math.min(manaMax(c.level), p.mana + skillInfo(id).cost);
    p.cds[id] = (p.cds[id] || 0) / 2;
  }
  // A patch left burning where a spell landed. One per spell: a new one replaces the old.
  function lingerAt(at, r, dmg, id, drain, mods) {
    for (let i = zones.length - 1; i >= 0; i--) if (zones[i].id === id && zones[i].left_behind) zones.splice(i, 1);
    zones.push({ x: at.x, z: at.z, r, id, sk: { id }, mods, color: cls.color, trap: false, follow: false, left_behind: true,
      every: 0.5, fall: 0, waves: 6, left: 6, wait: 0.5, t: 3.5, dmg, drain });
  }
  const landed = (mods, at, hits) => { for (const h of mods.hooks || []) h.land?.(mods.ctx, at, hits); };
  const helped = (mods, ally, amount) => { for (const h of mods.hooks || []) h.ally?.(mods.ctx, ally, amount); };
  // what subkit.js is given of these workings
  // sparks are thirds of an Arcane Charge: one from each missile
  function spark(n) {
    if (c.classId !== 'wizard') return;
    p.sparks = Math.min(CHARGE_MAX * CHARGE_SPARKS, (p.sparks || 0) + n);
    p.charges = Math.floor(p.sparks / CHARGE_SPARKS);
    p.chargeT = CHARGE_LAST;
  }
  const charge = n => spark(n * CHARGE_SPARKS);
  const kit = {
    charge, spark, reach, stats: () => stats(), addPoison, name: () => c.name, manaMax: () => manaMax(c.level), clock: () => shared.clock, within: (at, r) => within(at, r), strike, hurt: hurtMonster, drag, emit,
    friends: () => friends(), later: (t, fn) => incoming.push({ t, land: fn }), afflict,
    blows: m => (p.onFoe?.m === m && shared.clock - p.onFoe.t < 8 ? p.onFoe.n : 0),
    springTraps(id) {
      for (let i = zones.length - 1; i >= 0; i--) {
        const zone = zones[i];
        if (!zone.trap || zone.id !== id) continue;
        zones.splice(i, 1);
        incoming.push({ t: 0.15, land() { emit('land', { x: zone.x, z: zone.z, radius: zone.r, id }); strikeZone(zone); } });
      }
    },
    shift(m, next) { if (!crossesWall(m, next, sealed())) Object.assign(m, clampToWorld(next.x, next.z)); },
    patch(at, r, secs, every, tick, id, tag) {
      if (tag) for (let i = zones.length - 1; i >= 0; i--) if (zones[i].tag === tag) zones.splice(i, 1);
      zones.push({ tag, x: at.x, z: at.z, r, id, sk: { id }, mods: {}, color: cls.color, trap: false, follow: false, custom: tick,
        every, fall: 0, waves: Math.round(secs / every), left: Math.round(secs / every), wait: every, t: secs + 0.1, dmg: 0, drain: () => {} });
    },
  };
  // What follows a blow on your target, whichever way it got there.
  function followThrough(sk, id, target, dmg, mods, drain) {
    if (mods.splash) {
      const wide = mods.splash + reach();
      emit('land', { x: target.x, z: target.z, radius: wide, id });
      let dealt = 0;
      for (const m of within(target, wide)) if (m !== target) dealt += hitWith(m, dmg * (mods.splashShare || 0.5), id, sk, mods, target);
      drain(dealt);
    }
    if (mods.linger) lingerAt(target, 2.5 + reach(), dmg * mods.linger, id, drain, mods);
    if (mods.bounce) {
      const struck = [target];
      // from one enemy on to the nearest the chain has not touched
      const hop = (from, left, share) => {
        const next = living().filter(m => !struck.includes(m) && dist(m, from) <= 8 && sight(from, m)).sort((a, b) => dist(from, a) - dist(from, b))[0];
        if (!next) return;
        struck.push(next);
        emit('bolt', { by: p, hop: true, from: { x: from.x, z: from.z }, to: { x: next.x, z: next.z }, color: cls.color, time: 0.2, id, aim: next });
        incoming.push({ t: 0.2, land() {
          drain(hitWith(next, dmg * share, id, sk, mods, p));
          if (left > 1) hop(next, left - 1, share * BOUNCE_KEEPS);
        } });
      };
      hop(target, BOUNCES, BOUNCE_KEEPS);
    }
    if (mods.echo) incoming.push({ t: 0.5, land() { if (target.deadT <= 0) drain(hitWith(target, dmg * mods.echo, id, sk, mods, p)); } });
  }
  // lasting favours on someone you helped
  function boons(ally, id, mods) {
    if (mods.swift) ally.p.buffs[id + ':swift'] = { t: 5, mods: { speed: mods.swift } };
    if (mods.might) ally.p.buffs[id + ':might'] = { t: 8, mods: { power: mods.might } };
    if (mods.bulwark) ally.p.buffs[id + ':bulwark'] = { t: 8, mods: { armor: mods.bulwark } };
  }
  function fountain(mods) {
    if (mods.fountain) p.mana = Math.min(manaMax(c.level), p.mana + manaMax(c.level) * mods.fountain / 100);
  }
  // Light or frost around whoever a heal or shield reaches.
  function around(spot, mods, id, drain) {
    if (!mods.burst && !mods.frost) return;
    const radius = 4.5 + reach();
    emit('land', { x: spot.x, z: spot.z, radius, id });
    let dealt = 0;
    for (const m of within(spot, radius)) {
      if (mods.frost) m.freezeT = Math.max(m.freezeT || 0, mods.frost);
      if (mods.burst) dealt += strike(m, stats().power * mods.burst, id);
    }
    drain(dealt);
  }

  // An arrow that does not stop: towards the target, on to the end of its range (or a wall), hitting all it passes.
  const PIERCE_SPEED = 44, PIERCE_WIDTH = 0.7;
  function pierce(sk, id, target, dmg, mods, drain, follow) {
    const far = dist(p, target), way = far > 0.01 ? { x: (target.x - p.x) / far, z: (target.z - p.z) / far } : { x: Math.sin(p.face), z: Math.cos(p.face) };
    const from = { x: p.x, z: p.z };
    let length = sk.range + 1;
    if (DUNGEONS[area()]) for (let d = 1; d <= length; d++) if (crossesWall(from, { x: from.x + way.x * d, z: from.z + way.z * d }, sealed())) { length = d - 1; break; }
    const to = { x: from.x + way.x * length, z: from.z + way.z * length };
    emit('bolt', { by: p, from, to, color: cls.color, time: length / PIERCE_SPEED, id });
    const inPath = living().map(m => {
      const dx = m.x - from.x, dz = m.z - from.z, along = dx * way.x + dz * way.z;
      return { m, along, hit: along > 0 && along <= length + m.def.size * 0.5 && sight(from, m) && Math.abs(dx * way.z - dz * way.x) <= PIERCE_WIDTH + m.def.size * 0.5 };
    }).filter(h => h.hit || h.m === target);
    for (const { m, along } of inPath) incoming.push({ t: STRIKES_AT_ONCE.has(id) ? 0 : Math.max(0.05, along / PIERCE_SPEED), land() {
      if (m.deadT > 0) { if (m === target) { fallen(m, dmg, id, mods); follow(); } return; }
      drain(hitWith(m, dmg, id, sk, mods, p));
      if (m === target) follow();
    } });
  }

  // The spell takes effect. Mana and cooldown are paid here, so a cancelled cast costs nothing.
  // A channeled spell sends its shots over the length of its cast: the first pays for it, and each is one call of `firing`.
  let firing = null;
  function resolve(id, target) {
    const channel = p.casting?.id === id && p.casting.ticks;
    const info = skillInfo(id);
    const { sk, mods, radius, amount } = info;
    let power = stats().power;
    // what earlier sub-talents left you: a stronger spell of one school, a cheaper one, stored rage
    for (const [school, list] of [['fire', FIRE_SPELLS], ['arcane', ARCANE_SPELLS], ['any', [id]], [id, [id]]]) {
      if (!p.empower?.[school] || !list.includes(id) || (sk.kind !== 'damage' && sk.kind !== 'aoe')) continue;
      power *= 1 + p.empower[school];
      delete p.empower[school];
    }
    if (p.rage && (sk.kind === 'damage' || sk.kind === 'aoe')) { power *= 1 + p.rage; p.rage = 0; }
    if (sk.spends) {      // every charge is one more share of the blow
      p.spent = p.charges || 0;
      p.sparks = p.charges = 0;
      p.mana = Math.min(manaMax(c.level), p.mana + manaMax(c.level) * CHARGE_MANA * p.spent / 100);
    }
    p.spell = id; p.spells = (p.spells || 0) + 1;      // for the pictures
    // paid first, so a kill can hand it back
    p.cds[sk.id] = p.instant === sk.id ? 0 : info.cd;
    // a channel pays as it goes: this is the first missile's share, and finishCast takes the rest
    const price = info.cost * (1 - (p.discount || 0)) / (channel ? sk.channel : 1);
    if (channel) p.casting.price = p.free ? 0 : price;
    if (p.free) p.free = false; else { p.mana = Math.max(0, p.mana - price); if (info.cost) p.discount = 0; }
    const share = (mods.leech || sk.leech || 0) + (cls.leech || 0) + talentSum('leech') / 100;
    const drain = dealt => { if (share) heal(dealt * share); };
    if (sk.kind === 'damage' || sk.kind === 'aoe' || sk.kind === 'heal' || sk.kind === 'shield') p.shots = (p.shots || 0) + 1;   // for the pictures
    // fighters hit with the weapon in their hands: the pictures swing it
    if (id === 'knife' || id === 'throwaxe') p.throws = (p.throws || 0) + 1;      // thrown, not swung
    else if ((sk.kind === 'damage' || sk.kind === 'aoe') && ['paladin', 'warrior', 'rogue', 'enchanter'].includes(c.classId)) {
      p.swings = (p.swings || 0) + 1;
      p.swingHeavy = sk.kind === 'aoe' || sk.cd > 4;
      const at = sk.kind === 'damage' && target ? target : { x: p.x + Math.sin(p.face) * 1.8, z: p.z + Math.cos(p.face) * 1.8 };
      emit('swing', { x: at.x, z: at.z, from: { x: p.x, z: p.z }, heavy: p.swingHeavy, classId: c.classId, turn: p.swings % 2 });
    }
    let ambush = null;
    if (p.stealth > 0 && (sk.kind === 'damage' || sk.kind === 'aoe')) {
      power *= (sk.ambush || 1.5) * (1 + talentSum('stealthdmg') / 100);   // striking from stealth
      p.stealth = 0;
      p.shadowT = SHADOW_AFTER;
    p.hid = false;
      ambush = Object.values(p.ambush || {});
      for (const a of ambush) power *= a.more?.() || 1;
      if (p.ambushTwice) { p.ambushTwice = false; p.stealth = 6; } else p.ambush = null;
    }
    const hooks = pickedSubs(c, sk).map(s => s.hooks).filter(Boolean);
    const cast0 = { mods, target, of: { p, me, c, id, sk }, blow: power * amount, radius: info.sk.radius > 0 ? radius - reach() : radius, cost: info.cost, color: sk.color || cls.color,
      from: { x: p.x, z: p.z }, spot: target ? { x: target.x, z: target.z } : { x: p.x, z: p.z } };
    if (hooks.length) { mods.hooks = hooks; mods.ctx = subKit(kit, cast0); }
    if (ambush) for (const a of ambush) a.strike?.(target || p.target);
    for (const h of mods.hooks || []) h.before?.(mods.ctx);     // before anything is hit
    if (sk.zone || sk.trap) {
      const at = sk.atTarget ? target : p;
      // casting it again moves it: the same ground spell never stacks on itself
      if (!sk.trap) for (let i = zones.length - 1; i >= 0; i--) if (zones[i].id === id) zones.splice(i, 1);
      const every = (sk.every || 1) / (mods.faster || 1), fall = sk.atTarget && !sk.trap ? sk.every || 0.5 : 0;   // the time it takes to come down
      const time = sk.trap ? 30 : (sk.zone + talentSum('zonedur', id)) * (mods.long || 1), waves = sk.trap ? 0 : Math.round(time / every);
      const zone = { x: at.x, z: at.z, r: radius, id, sk, mods, color: sk.color || cls.color, trap: !!sk.trap, follow: !!sk.follow,
        every, fall, waves, left: waves, wait: 0, t: time + fall, dmg: power * amount * (sk.share || 1), drain };
      zones.push(zone);
      if (mods.twin) zones.push({ ...zone, ...reachable(at.x + Math.cos(p.face) * 3.5, at.z - Math.sin(p.face) * 3.5) });
      if (sk.spin) emit('spin', { radius, color: cls.color });
      if (sk.trap) emit('cast', { id: 'blessing', x: at.x, z: at.z });
    } else if (sk.kind === 'buff') {
      const grow = (1 + 0.15 * Math.max(0, info.rank - 1)) * (mods.mult || 1);
      const allies = sk.party ? [me, ...friends().filter(a => a !== me && dist(p, a.p) < 30)] : [me];
      for (const ally of allies) {
        ally.p.buffs[id] = { t: sk.dur, mods: Object.fromEntries(Object.entries(sk.buff).map(([k, v]) => [k, v * grow])) };
        emit('cast', { id, x: ally.p.x, z: ally.p.z, follow: ally.p });
        if (mods.mend) ally.heal(stats().healing * mods.mend);
        boons(ally, id, mods);
        if (mods.aegis) { ally.p.shield = Math.max(ally.p.shield || 0, 20 + 5 * c.level); ally.p.shieldT = 8; }
        helped(mods, ally, 0);
      }
      around(p, mods, id, drain);
      fountain(mods);
    } else if (sk.kind === 'stealth') {
      if (mods.mend) me.heal(stats().healing * mods.mend * 2);
      boons(me, id, mods);
      fountain(mods);
      around(p, mods, id, drain);
      emit('cast', { id, x: p.x, z: p.z });
      p.stealth = 15;
      p.ambush = null;      // what the last hiding promised is gone
      if (mods.sprint) p.buffs[id] = { t: 5, mods: { speed: mods.sprint } };
      vanish();
    } else if (sk.kind === 'summon') {
      p.petType = sk.pet; p.petDown = 0; p.pet = null; p.twin = null; p.petMods = {};
      if (mods.mend) me.heal(stats().healing * mods.mend * 2);
      if (mods.sprint) p.buffs[id] = { t: 5, mods: { speed: mods.sprint } };
      boons(me, id, mods);
      fountain(mods);
      around(p, mods, id, drain);
      if (mods.arrive) {
        emit('land', { id: 'nova', x: p.x, z: p.z, radius: 5 + reach() });
        for (const m of within(p, 5 + reach())) strike(m, stats().power * mods.arrive, id);
      }
      emit('cast', { id, x: p.x + 1.5, z: p.z + 1 });
    } else if (sk.kind === 'reset') {
      for (const other of sk.reset) p.cds[other] = 0;
      if (mods.sprint) p.buffs[id] = { t: 5, mods: { speed: mods.sprint } };
      boons(me, id, mods);
      fountain(mods);
      around(p, mods, id, drain);
      emit('cast', { id, x: p.x, z: p.z, follow: p });
      emit('msg', { text: `${sk.name}: ready again.` });
    } else if (sk.pierce || mods.pierce) {
      const dmg = power * amount * (sk.execute && target.hp < target.maxHp * 0.35 ? sk.execute : 1);
      pierce(sk, id, target, dmg, mods, drain, () => { followThrough(sk, id, target, dmg, mods, drain); landed(mods, { x: target.x, z: target.z }, [target]); });
    } else if (sk.kind === 'damage' && sk.channel) {
      const n = sk.channel, dmg = power * amount / n;
      mods.part = 1 / n;          // what a hit gives back or risks is shared between the shots
      const flight = () => Math.min(0.7, Math.max(0.1, dist(p, target) / 20));
      firing = last => {
        if (sk.sparks) spark(sk.sparks);
        const time = flight();
        emit('bolt', { by: p, single: true, from: { x: p.x, z: p.z }, to: { x: target.x, z: target.z }, color: cls.color, time, id, aim: target });
        incoming.push({ t: time, land() {
          if (target.deadT <= 0) drain(hitWith(target, dmg, id, sk, mods, p));
          else if (target.deadT > 0) fallen(target, dmg, id, mods);
          followThrough(sk, id, target, dmg, mods, drain);
          if (last) landed(mods, { x: target.x, z: target.z }, [target]);
        } });
      };
      if (channel) firing(false);
      else for (let i = 0, shot = firing; i < n; i++) incoming.push({ t: i * 0.09, land: () => shot(i === n - 1) });    // made instant
    } else if (sk.kind === 'damage') {
      let dmg = power * amount;
      if (sk.shatter && (target.slowT > 0 || target.freezeT > 0)) dmg *= sk.shatter;
      const finisher = sk.execute || 0;
      if (finisher && target.hp < target.maxHp * 0.35) dmg *= finisher;
      const far = dist(p, target), flight = sk.range <= MELEE || STRIKES_AT_ONCE.has(id) ? 0 : far > 3 ? Math.min(0.7, far / (20 * (HARD_SHOTS[id] || 1))) : 0.1;      // a blade lands as you press
      const fire = (target, dmg, mods, wait) => {
        emit('bolt', { by: p, from: { x: p.x, z: p.z }, to: { x: target.x, z: target.z }, color: cls.color, time: wait, id, aim: target });
        incoming.push({ t: wait, land() {
          if (target.deadT <= 0) drain(hitWith(target, dmg, id, sk, mods, p));
          else if (target.deadT > 0) fallen(target, dmg, id, mods);
          followThrough(sk, id, target, dmg, mods, drain);
          landed(mods, { x: target.x, z: target.z }, [target]);
        } });
      };
      fire(target, dmg, mods, flight);
      // a sub-talent that throws at more than one: each extra one bounces and returns on its own account
      if (mods.throws) {
        const others = within(target, 9).filter(m => m !== target && dist(p, m) - m.def.size * 0.5 <= sk.range && sight(p, m))
          .sort((a, b) => dist(target, a) - dist(target, b)).slice(0, mods.throws);
        for (const other of others) {
          const own = { ...mods, ctx: subKit(kit, { ...cast0, target: other, spot: { x: other.x, z: other.z } }) };
          fire(other, dmg * mods.throwShare, own, STRIKES_AT_ONCE.has(id) ? 0 : Math.min(0.7, Math.max(0.1, dist(p, other) / (20 * (HARD_SHOTS[id] || 1)))));
        }
      }
    } else if (sk.orb) {
      const far = dist(p, target) || 1;
      orbs.push({ x: p.x, z: p.z, dx: (target.x - p.x) / far, dz: (target.z - p.z) / far, flying: sk.range + 1,
        t: sk.orb.time * (mods.long || 1), wait: 0, r: radius, id, sk, mods, dmg: power * amount * sk.orb.share, drain });
      if (target.spot) orbs[orbs.length - 1].flying = far;
    } else if (sk.kind === 'aoe') {
      const centre = sk.atTarget ? { x: target.x, z: target.z } : { x: p.x, z: p.z };
      const blow = power * amount;
      const land = (share = 1) => {
        emit('land', { ...centre, radius, id });
        if (mods.ctx) mods.ctx.spot = { x: centre.x, z: centre.z };
        let dealt = 0;
        const hits = within(centre, radius);
        for (const m of hits) dealt += hitWith(m, blow * share, id, sk, mods, centre);
        drain(dealt);
        if (sk.chargeHits && share === 1 && hits.length) charge(1);
        if (share < 1) return;
        landed(mods, centre, hits);
        if (mods.linger) lingerAt(centre, radius, blow * mods.linger, id, drain, mods);
        if (mods.echo) incoming.push({ t: 0.6, land: () => land(mods.echo) });
      };
      if (sk.atTarget) {   // it comes down from above
        const fall = (id === 'meteor' ? 1 : 0.6) + (mods.fallAdd || 0);
        // a single blow follows its target down; one that leaves something on the ground stays where it was aimed
        const aim = sk.zone || target.spot ? null : target;
        emit('fall', { ...centre, radius, time: fall, id, color: cls.color, aim });
        incoming.push({ t: fall, land() {
          if (aim && aim.deadT !== Infinity) { centre.x = aim.x; centre.z = aim.z; }
          land();
        } });
      } else land();
      if (sk.spin) emit('spin', { radius, color: cls.color });
      if (sk.selfHeal && !sk.zone) heal(mending(sk, id));    } else if (sk.kind === 'heal') {
      const ally = neediest();
      emit('cast', { id, x: ally.p.x, z: ally.p.z, follow: ally.p });
      const great = Math.random() * 100 < stats().crit + talentSum('crit', id)
        ? 1.5 * (1 + (stats().critdmg + talentSum('critdmg', id)) / 100) : 1;
      let stronger = 1;
      for (const h of mods.hooks || []) if (h.heals) stronger *= h.heals(mods.ctx, ally);
      if (p.healBoost) { stronger *= 1 + p.healBoost; p.healBoost = 0; }
      const mended = stats().healing * amount * swing() * great * stronger, missing = ally.stats().maxHp - ally.p.hp;
      ally.heal(mended);
      if (mods.ctx) mods.ctx.over = Math.max(0, mended - missing);
      helped(mods, ally, mended);
      if (mods.overflow && mended > missing) { ally.p.shield = Math.max(ally.p.shield || 0, Math.round((mended - missing) * mods.overflow)); ally.p.shieldT = 8; }
      if (mods.again) incoming.push({ t: 2, land: () => ally.heal(mended * mods.again) });
      boons(ally, id, mods);
      if (sk.hot) ally.p.hot = { t: sk.hot, hps: stats().healing * amount / 4 };
      else if (mods.mendOver) ally.p.hot = { t: 6, hps: stats().healing * amount * mods.mendOver / 6 };
      if (mods.chain) {
        const next = friends().filter(a => a !== ally && a.p.deadT <= 0 && dist(p, a.p) < 25).sort((a, b) => a.p.hp / a.stats().maxHp - b.p.hp / b.stats().maxHp)[0] || (ally === me ? null : me);
        const spot = next || ally;
        emit('cast', { id, x: spot.p.x, z: spot.p.z, follow: spot.p });
        spot.heal(stats().healing * amount * mods.chain);     // alone, it comes back to you
      }
      around(ally.p, mods, id, drain);
      fountain(mods);
    } else if (sk.kind === 'blink') {
      // jump to where the mouse points (an option), or the way you are heading, or facing
      const point = p.toward && dist(p, p.toward) > 0.5 ? p.toward : null, away = point ? dist(p, point) : 0;
      const way = point ? { x: (point.x - p.x) / away, z: (point.z - p.z) / away } : p.dir || { x: Math.sin(p.face), z: Math.cos(p.face) };
      const from = { x: p.x, z: p.z };
      // Gap closers go to the target, or the nearest monster in reach. Running away from it jumps ahead instead.
      let foe = null;
      if ((sk.behind || sk.rush) && !(sk.aimed && p.toward)) {      // aimed, it lands where you aim
        const near = m => m && m.deadT <= 0 && dist(p, m) <= sk.base + 1 && sight(p, m);
        // pointed with the mouse, it takes only what lies that way (within 30 degrees), nearest the point
        const ahead = m => way.x * (m.x - p.x) + way.z * (m.z - p.z) > 0.87 * dist(p, m);
        const aim = point ? monsters.filter(m => near(m) && ahead(m)).sort((a, b) => dist(a, point) - dist(b, point))[0]
          : near(p.target) ? p.target : nearestMonster(sk.base);
        const fleeing = !point && aim && p.dir && p.dir.x * (aim.x - p.x) + p.dir.z * (aim.z - p.z) < 0;
        if (aim && !fleeing) foe = aim;
      }
      let spot;
      if (sk.aimed && p.toward) {      // exactly the spot asked for, as far as it reaches
        let far = Math.min(sk.base, dist(p, p.toward));
        const dx = dist(p, p.toward) > 0.01 ? (p.toward.x - p.x) / dist(p, p.toward) : 0, dz = dist(p, p.toward) > 0.01 ? (p.toward.z - p.z) / dist(p, p.toward) : 0;
        do spot = reachable(p.x + dx * far, p.z + dz * far); while (crossesWall(from, spot, sealed()) && (far -= 1) > 0);
        foe = null;
        const landed = monsters.filter(m => m.deadT <= 0 && dist(spot, m) <= sk.hitRadius + reach()).sort((a, b) => dist(spot, a) - dist(spot, b))[0];
        if (landed && !(p.target && p.target.deadT <= 0 && dist(spot, p.target) <= sk.hitRadius + reach())) p.target = landed;
      }
      else if (foe && sk.behind) spot = reachable(foe.x + (foe.x - p.x) * 0.15, foe.z + (foe.z - p.z) * 0.15);
      else if (foe) {           // stop just short of it
        const gap = dist(p, foe), short = Math.min(gap, 1 + foe.def.size * 0.5);
        spot = reachable(foe.x + (p.x - foe.x) / (gap || 1) * short, foe.z + (p.z - foe.z) / (gap || 1) * short);
      } else {
        let far = point ? Math.max(2, Math.min(sk.base, away)) : sk.base;
        do spot = reachable(p.x + way.x * far, p.z + way.z * far); while (crossesWall(from, spot, sealed()) && (far -= 2) > 1);
      }
      if (crossesWall(from, spot, sealed())) spot = from;   // no leaping through walls
      Object.assign(p, spot);
      if (foe) { p.target = foe; p.face = Math.atan2(foe.x - p.x, foe.z - p.z); }
      else if (point) p.face = Math.atan2(way.x, way.z);
      p.toward = null;
      p.dest = null;
      emit('cast', { id, x: p.x, z: p.z, from, hop: sk.rush ? sk.hop || 0.2 : undefined });
      if (mods.away) {
        emit('land', { id, x: from.x, z: from.z, radius: 4 + reach() });
        for (const enemy of within(from, 4 + reach())) enemy.freezeT = Math.max(enemy.freezeT || 0, mods.away);
      }
      if (mods.gather) for (const enemy of within(p, mods.gather + reach())) drag(enemy, p, mods.gather + reach());
      if (mods.sprint) p.buffs[id] = { t: 5, mods: { speed: mods.sprint } };
      if (mods.mend) me.heal(stats().healing * mods.mend * 2);
      boons(me, id, mods);
      fountain(mods);
      if (mods.arrive) {
        emit('land', { id, x: p.x, z: p.z, radius: 4 + reach() });
        let dealt = 0;
        for (const enemy of within(p, 4 + reach())) dealt += strike(enemy, stats().power * mods.arrive, id);
        drain(dealt);
      }
      if (sk.hit) {             // the landing strikes everything around
        const blow = stats().power * landing(sk, info.rank, id) * weaponRoll() * swing();
        emit('land', { id: sk.fx, x: p.x, z: p.z, radius: sk.hitRadius + reach() });
        let dealt = 0;
        const hits = within(p, sk.hitRadius + reach());
        for (const enemy of hits) dealt += hitWith(enemy, blow, id, sk, mods, p);
        drain(dealt);
        landed(mods, { x: p.x, z: p.z }, hits);
      }
      cast0.from = from;
      if (mods.ctx) mods.ctx.from = from;
    } else if (sk.kind === 'shield') {
      const ally = neediest();
      const held = Math.round(amount * (1 + stats().healing / 60));
      ally.p.shield = held;
      ally.p.shieldT = 8;
      ally.p.wards = [];
      if (mods.again) incoming.push({ t: 4, land: () => { ally.p.shield = Math.max(ally.p.shield || 0, Math.round(held * mods.again)); ally.p.shieldT = 8; } });
      boons(ally, id, mods);
      fountain(mods);
      ally.p.thorns = mods.thorns || 0;
      helped(mods, ally, held);
      emit('cast', { id, x: ally.p.x, z: ally.p.z, follow: ally.p });
      if (mods.mendOver) ally.p.hot = { t: 6, hps: stats().healing * 2 * mods.mendOver / 6 };
      around(ally.p, mods, id, drain);
    } else if (sk.kind === 'taunt') {
      emit('cast', { id, x: p.x, z: p.z, radius });
      const called = living().filter(m => dist(p, m) <= radius && sight(p, m));
      for (const m of called) {
        m.angry = true; m.tauntBy = me; m.tauntT = 4; p.combatT = 5;
        // you also go to the top of its list, so it stays on you until someone does clearly more
        (m.threat ||= new Map()).set(me, Math.max(0, ...m.threat.values()) + 1);
        if (mods.pull) drag(m, p, mods.pull);
        if (mods.weaken) m.weakT = mods.weaken;
        for (const h of mods.hooks || []) h.hit?.(mods.ctx, m, 0, {});
      }
      landed(mods, { x: p.x, z: p.z }, called);
    }
    for (const h of mods.hooks || []) h.cast?.(mods.ctx);
    p.sureCrit = false;
    const guard = Math.round((mods.selfShield || 0) * (1 + 0.1 * (c.level - 1)));
    if (guard > p.shield) { p.shield = guard; p.shieldT = 8; p.thorns = 0; }
    if (sk.fills) charge(CHARGE_MAX);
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
    if (dist(p, m) - m.def.size * 0.5 > auto.range || !sight(p, m)) return;
    p.autoT = auto.every / (1 + buffed('swing') / 100);
    if (!p.dir && !(p.noTurn > 0)) p.face = Math.atan2(m.x - p.x, m.z - p.z);
    const s = stats(), crit = Math.random() * 100 < s.crit;
    const dmg = between(s.autoMin, s.autoMax) * (crit ? 1.5 * (1 + s.critdmg / 100) : 1);
    const land = () => { if (hurtMonster(m, dmg, crit, 'auto')) tapMana(); };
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

  const QUEUE_TIME = 0.4;  function updateCast(dt) {
    finishCast(dt);
    if (p.queued != null && (!p.casting || p.casting.ticks) && p.gcd <= 0) { const slot = p.queued, at = p.queuedAt; p.queued = p.queuedAt = null; cast(slot, false, at?.x, at?.z); }
  }
  // Running up to a teleport stone is enough to attune to it. (Opening the map by it still takes a press of F.)
  const ATTUNE_RANGE = 7;
  function attune(npc) {
    if (c.crystals.includes(npc.id)) return;
    c.crystals.push(npc.id);
    emit('ring', { x: npc.x, z: npc.z, radius: 4, color: 0x9ff4ff });
    emit('msg', { text: `You attune to the ${npc.name}.` });
    emit('saved', {});
  }
  // far enough along that a step or a dodge no longer loses it
  const castHeld = () => !!p.casting && p.casting.t >= p.casting.total * CAST_SAFE;
  function finishCast(dt) {
    if (!c.bot && p.deadT <= 0 && !p.travel) {
      const stone = CRYSTALS.find(k => dist(p, k) <= ATTUNE_RANGE);
      if (stone) attune(stone);
    }
    p.gcd = Math.max(0, p.gcd - dt);
    const cast = p.casting;
    if (!cast) return;
        if (cast.target && cast.target.deadT > 0) { p.casting = null; return; }
    if (cast.target && !sight(p, cast.target)) { p.casting = null; p.gcd = 0; emit('msg', { text: 'Your target went out of sight.' }); return; }
    if (cast.target) p.face = Math.atan2(cast.target.x - p.x, cast.target.z - p.z);
    cast.t += dt;
    if (cast.ticks) {
      while (p.casting === cast && cast.done < cast.ticks && cast.t >= cast.total * (cast.done + 1) / cast.ticks - 1e-6) {
        const last = ++cast.done === cast.ticks;
        if (cast.done === 1) { resolve(cast.id, cast.target); continue; }
        if (p.mana < cast.price) { p.casting = null; emit('msg', { text: 'Out of mana.' }); return; }
        p.mana -= cast.price;
        firing(last);
      }
      if (cast.done >= cast.ticks) p.casting = null;
      return;
    }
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
    c.ranks[id] = !c.ranks[id] && c.trained?.[id] || (c.ranks[id] || 0) + 1;
    c.points--;
    emit('saved', {});
  }

  // Why a point can't be taken back out of a talent, or null if it can: whatever you still have must stay earned.
  function unlearnBlocked(id) {
    const { node, tree } = findNode(id);
    if (!c.ranks[id]) return 'Nothing to take back';
    const points = n => (n.spell ? Math.min(1, c.ranks[n.id] || 0) : c.ranks[n.id] || 0) - (n.id === id ? 1 : 0);
    for (const n of tree.nodes) {
      if (points(n) <= 0) continue;
      if (n.req === id) return `${n.name || findSkill(n.id)?.name} builds on this one`;
      const below = tree.nodes.filter(m => m.tier < n.tier).reduce((sum, m) => sum + points(m), 0);
      if (below < rowNeed(tree, n.tier)) return `A later row of ${tree.name} still needs this point`;
    }
    return null;
  }
  function unlearn(id) {
    if (unlearnBlocked(id)) return;
    const { node } = findNode(id);
    if (node.spell) {      // the spell goes, but what the trainer taught you is remembered
      if (c.ranks[id] > 1) (c.trained ||= {})[id] = c.ranks[id];
      delete c.ranks[id];
      c.bar = c.bar.map(k => (k === id ? null : k));
    } else if (!--c.ranks[id]) delete c.ranks[id];
    c.points++;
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
        if (level <= 50 && !(rank === 1 && sk.level === 1)) levels += level;
      }
    }
    return levels;
  })();
  const trainCost = id => {
    const level = rankLevel(findSkill(id), (c.ranks[id] || 0) + 1);
    return Math.max(1, Math.round(level * TRAIN_TOTAL / book * coinsFor(level)));
  };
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
    if (!c.ranks[id] || !sk.subs.some(s => s.id === subId)) return;
    const picks = chosenSubs(c, sk).map(s => s.id), slots = subSlots(spellRank(c, id));
    if (picks.includes(subId)) picks.splice(picks.indexOf(subId), 1);
    else if (!slots) return emit('msg', { text: 'Sub-talents open at spell level 2.' });
    else if (picks.length >= slots) return emit('msg', { text: `This spell can have ${slots} at its level. Click a chosen one to drop it.` });
    else picks.push(subId);
    c.subs[id] = picks;
    emit('saved', {});
  }
  // Free talent reset: every spent point comes back and you can build again. Ranks you paid your trainer for are
  // not points: they are remembered, and return when the spell is unlocked again.
  function resetTalents() {
    for (const tree of trees) {
      for (const node of tree.nodes) {
        if (!c.ranks[node.id]) continue;
        c.points += node.spell ? 1 : c.ranks[node.id];
        if (node.spell && c.ranks[node.id] > 1) (c.trained ||= {})[node.id] = c.ranks[node.id];
        delete c.ranks[node.id];
      }
    }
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
  // `want` names the slot it was dragged onto; without it the best one is picked
  function equip(itemId, want) {
    const i = c.bag.findIndex(it => it.id === itemId);
    if (i < 0) return swapWorn(itemId, want);
    if (want && EQUIP_SLOTS.find(s => s.id === want)?.type !== c.bag[i].slot) return emit('msg', { text: 'That does not go there.' });
    if (!canWear(c.bag[i])) return emit('msg', { text: c.bag[i].forClass ? `That is made for another class.` : `Your class can't wear ${c.bag[i].armorType}.` });
    const item = c.bag.splice(i, 1)[0];
    const worth = it => Object.values(it.stats).reduce((a, b) => a + b, 0);
    const places = EQUIP_SLOTS.filter(s => s.type === item.slot).map(s => s.id);
    const place = want || places.find(id => !c.equip[id]) || places.sort((a, b) => worth(c.equip[a]) - worth(c.equip[b]))[0];
    // what comes off takes the bag place the new piece left
    if (c.equip[place]) c.bag.splice(i, 0, c.equip[place]);
    c.equip[place] = item;
    p.hp = Math.min(p.hp, stats().maxHp);
    emit('saved', {});
  }

  // a ring, earring or trinket moved to its other slot
  function swapWorn(itemId, want) {
    const from = EQUIP_SLOTS.find(s => c.equip[s.id]?.id === itemId), to = EQUIP_SLOTS.find(s => s.id === want);
    if (!from || !to || from === to || from.type !== to.type) return;
    const other = c.equip[to.id];
    c.equip[to.id] = c.equip[from.id];
    if (other) c.equip[from.id] = other; else delete c.equip[from.id];
    emit('saved', {});
  }
  // Put an item at another place in the bag or stash; whatever was there takes its old one.
  function arrange(itemId, index) {
    const list = [c.bag, c.stash].find(l => l.some(it => it.id === itemId));
    if (!list || !Number.isInteger(index) || index < 0) return;
    const from = list.findIndex(it => it.id === itemId), to = Math.min(index, list.length - 1);
    if (from === to) return;
    [list[from], list[to]] = [list[to], list[from]];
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
    return { scrap: step * (4 + 3 * grade) * tier, coins: step * 5 * tier * coinsFor(item.level) };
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
    for (const k of order) stats[k] += base[k] * 0.02 * up;
    for (let i = 0; i < up; i++) stats[order[i % order.length]] += GEAR_TRIM;
    for (const k of order) stats[k] = tenth(stats[k]);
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
    if (item.stats.damage) item.range = weaponRange(item.stats.damage);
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
  // X: sit down to get your breath back. Moving, casting, dodging or being hit gets you up again.
  function sit() {
    if (p.sitting) p.sitting = false;
    else if (!(p.deadT > 0 || p.travel || p.dash || p.casting || p.dir)) { p.sitting = true; p.dest = null; p.queued = null; }
  }
  // Space: a hop. It is for the joy of it: it does not carry you further or keep you from being hit.
  function jump() {
    if (p.deadT > 0 || p.travel || p.dash || p.rooted > 0 || p.jump > 0) return;
    p.sitting = false;
    p.jump = JUMP_TIME;
    if (p.casting && !castHeld()) { p.casting = null; p.gcd = 0; p.queued = null; }   // like a dodge, it breaks a cast
  }
  // clear of the ground: all of a jump but its very start and end
  const airborne = () => p.jump > JUMP_CLEAR && p.jump < JUMP_TIME - JUMP_CLEAR;
  function dodge() {
    if (p.deadT > 0 || p.travel || p.dash || p.rooted > 0 || p.dodges < 1) return;
    p.dodges--;
    p.sitting = false;
    if (p.casting && !castHeld()) { p.casting = null; p.gcd = 0; }
    p.queued = null;
    const way = p.dir || { x: Math.sin(p.face), z: Math.cos(p.face) };
    p.dest = null;
    p.dash = { x: way.x, z: way.z, left: DODGE_DISTANCE };
    p.safe = DODGE_SAFE;
    emit('ring', { x: p.x, z: p.z, radius: 1.2, color: 0xfff1c4 });
  }
  function updateDodge(dt) {
    p.safe = Math.max(0, p.safe - dt);
    p.jump = Math.max(0, (p.jump || 0) - dt);
    const max = maxDodges();
    p.dodges = Math.min(p.dodges, max);
    if (p.dodges < max && (p.dodgeT += dt) >= DODGE_RECHARGE) { p.dodges++; p.dodgeT = 0; }
    if (!p.dash) return;
    const step = Math.min(p.dash.left, 25 * dt);
    if (!remote) move(p, p.x + p.dash.x * step, p.z + p.dash.z * step, step);
    if ((p.dash.left -= step) <= 0) p.dash = null;
  }

  // You take a moment to get up to speed and to stop: `drive` is how hard you are going, and which way.
  // Casting at something turns you to it for a moment, even as you run another way.
  function watch(dt) {
    // you stay turned to what you are casting at, whichever way you walk
    if (p.casting) {
      const at = p.casting.target?.x !== undefined ? p.casting.target : p.target;
      if (at) { p.face = Math.atan2(at.x - p.x, at.z - p.z); return; }
    }
    if (p.noTurn > 0) p.noTurn -= dt;
    if (!(p.lookT > 0)) return;
    p.lookT = Math.max(0, p.lookT - dt);
    p.face = p.lookAt;
  }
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
      p.drive = null; p.queued = null; p.sitting = false;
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
    if (p.stealth > 0 && (p.stealth -= dt) <= 0) { p.stealth = 0; p.ambush = null; }
    p.shadowT = p.stealth > 0 ? SHADOW_AFTER : Math.max(0, (p.shadowT || 0) - dt);   // for spells that need the dark
    if (!(p.stealth > 0)) p.hid = false;
    else if (!p.hid) vanish();       // a sub-talent can hide you too
    for (const [id, buff] of Object.entries(p.buffs)) if ((buff.t -= dt) <= 0) {
      delete p.buffs[id];
      if (buff.mods.hp) p.hp = Math.min(p.hp, stats().maxHp);
      buff.end?.();
    }
    if (p.hot) {
      p.hp = Math.min(s.maxHp, p.hp + p.hot.hps * dt);
      if ((p.hot.t -= dt) <= 0) p.hot = null;
    }
    if (p.sparks && (p.chargeT -= dt) <= 0) p.sparks = p.charges = 0;
    p.shieldT -= dt;
    if (p.shieldT <= 0) {
      const wards = p.shield > 0 && p.wards?.length ? p.wards : null, left = p.shield;
      p.shield = 0; p.wards = [];
      for (const w of wards || []) w.end?.(left);
    }
    const mending = buffed('hpre'), flowing = buffed('mpre');
    if (mending) p.hp = Math.min(s.maxHp, p.hp + s.maxHp * mending / 100 * dt);
    if (flowing) p.mana = Math.min(manaMax(c.level), p.mana + manaMax(c.level) * flowing / 100 * dt);
    p.tapT = Math.max(0, (p.tapT || 0) - dt);
    p.restT = p.combatT > 0 || chasing() ? 0 : (p.restT || 0) + dt;
    const resting = p.restT >= REST_AFTER;
    p.mana = Math.min(manaMax(c.level), p.mana + manaRegen(c.level) * (resting ? REST_MANA : 1) * (1 + (talentSum('regen') + buffed('regen')) / 100) * dt);
    const inTown = area() === 'town';
    if (!chasing() && (inTown || p.combatT <= 0)) p.hp = Math.min(s.maxHp, p.hp + s.maxHp * (inTown ? 0.15 : resting ? 0.08 : 0.04) * dt);

    if (p.sitting && (p.dir || p.dest || p.dash || p.travel)) p.sitting = false;
    if (p.sitting) {      // on top of what comes back anyway
      p.hp = Math.min(s.maxHp, p.hp + s.maxHp * SIT_REGEN * dt);
      p.mana = Math.min(manaMax(c.level), p.mana + manaMax(c.level) * SIT_REGEN * dt);
    }

    const speed = runSpeed();
    // Online, your own game walks you (and the server checks it); the server only walks you when it is the one deciding.
    if (!remote || p.dest) steer(speed, dt);
    else p.drive = null;
    watch(dt);
    updateCast(dt);
    if (!p.sitting) autoAttack(dt);      // spells are only ever cast by a key press
    // Only walking out through a gate counts: a dodge, a leap or stepping back into the zone does not.
    const here = TILES.find(t => t.id === area());
    const exit = p.dir && !p.dash && EXITS.find(x => x.from === here.id && dist(p, x) <= x.r && p.dir.z * Math.sign(x.z - here.z) > 0.3);
    if (exit) startTravel(exit.to, exit.at);
  }

  // the swarms with someone already fighting, noted once a step rather than searched for by every monster
  const roused = new Set();
  // While a marked attack winds up, whoever makes it keeps looking the way it did when it began, until it lands.
  const HELD_ATTACKS = new Set(['circle', 'slam', 'cone', 'line', 'donut', 'rings', 'quake', 'knell', 'crack']);
  function holdPose(m) {
    if (!m.fight?.casts.some(x => HELD_ATTACKS.has(x.shape))) m.held = undefined;
    else if (m.held === undefined) m.held = m.face;
    else m.face = m.held;
  }
  // Everything you left on it runs its course: timers count down and damage over time bites. True if that killed it.
  function tickDebuffs(m, dt) {
    for (const key of MARK_TIMERS) if (m[key] > 0) m[key] = Math.max(0, m[key] - dt);
    if (m.bleedT > 0) {
      m.bleedT -= dt;
      // those of one player that are due together bite as one number
      const due = new Map();
      for (const b of m.bleeds) if ((b.beat -= dt) <= 1e-6) { b.beat += 1; b.left--; due.set(b.by, (due.get(b.by) || 0) + b.each); }
      m.bleeds = m.bleeds.filter(b => b.left > 0);
      m.bleedStacks = m.bleeds.length;
      if (!m.bleeds.length) m.bleedT = 0;
      for (const [by, amount] of due) { by.hit(m, amount, 'bleed'); if (m.deadT > 0) return true; }
    }
    m.slowT = Math.max(0, (m.slowT || 0) - dt);
    m.markT = Math.max(0, (m.markT || 0) - dt);
    m.weakT = Math.max(0, (m.weakT || 0) - dt);
    m.freezeT = Math.max(0, (m.freezeT || 0) - dt);
    if (m.burnT > 0) {
      m.burnT -= dt; m.burnTick -= dt;
      if (m.burnTick <= 1e-6) { m.burnTick += 1; (m.burnBy || me).hit(m, m.burnDps, 'burn'); if (m.deadT > 0) return true; }
    }
    if (m.poisonT > 0) {
      m.poisonT -= dt; m.poisonTick -= dt;
      if (m.poisonTick <= 1e-6) {
        m.poisonTick += 1;
        if (Math.random() * 100 < talentSum('spread')) {
          const next = living().find(o => o !== m && !(o.poisonT > 0) && dist(o, m) < 5 && sight(m, o));
          if (next) Object.assign(next, { poisonT: 8, poisonTick: 1, poisonBy: m.poisonBy, poisonDps: m.poisonDps, poisonStacks: m.poisonStacks });
        }
        (m.poisonBy || me).hit(m, m.poisonDps * (m.poisonStacks || 1), 'poison');
        if (m.deadT > 0) return true;
      }
    }
    return false;
  }
  const AFFLICTIONS = ['burnT', 'poisonT', 'bleedT', 'slowT', 'freezeT', 'weakT', 'markT', ...MARK_TIMERS];
  // what a monster is left with when it is put back: nothing on it, or it would come looking for a fight again
  function cleanse(m) {
    for (const key of AFFLICTIONS) m[key] = 0;
    m.prison = false; m.deaths = null;
  }
  // Dragged too far: it and its pack break off, and nothing touches them until they are home again.
  const leashes = m => m.level <= LEASH_LEVEL && !DUNGEONS[m.area] && !m.def.boss && !m.summon && !m.event;
  function sendHome(m) {
    const all = m.pack === undefined ? [m] : monsters.filter(o => o.pack === m.pack && o.deadT <= 0 && leashes(o));
    for (const o of all) {
      cleanse(o);
      Object.assign(o, { returning: true, angry: false, taunt: false, tauntT: 0, after: null, dash: null, stroll: null, hidBy: null, hp: o.maxHp });
      o.threat?.clear();
      if (o.fight || o.shell) settle(o);
      if (o.champion) dismiss(o);
    }
    emit('float', { x: m.x, z: m.z, text: 'Too far from home', color: '#b9c4d0' });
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
        if (!m.champion && !m.elite && !m.keen && !m.def.boss && !m.summon && !DUNGEONS[m.area] && rollRare(m)) announce(m);
      }
      m.returning = false;
      return;
    }
    if (!m.returning && m.angry && leashes(m) && dist(m, home) > LEASH) sendHome(m);
    if (m.returning) {
      cleanse(m);
      m.angry = false; m.taunt = false; m.tauntT = 0;
      travel(m, home, m.def.speed * 2.5 * dt);
      if (dist(m, home) < 0.3) { m.returning = false; m.hp = m.maxHp; m.threat?.clear(); }
      return;
    }
    if (m.hidBy) {      // waiting where a hidden rogue left it
      if (m.angry || !(m.hidBy.p.stealth > 0) || !present.includes(m.hidBy)) m.hidBy = null;
      else if (!standing().some(a => !a.p.stealth && dist(a.p, m) < m.def.aggro)) { tickDebuffs(m, dt); return; }
    }
    // Whatever a spell spreads, bounces or leaves on a monster wakes it, whether or not it was hit itself.
    if (!m.angry && !m.hidBy && !m.def.boss && AFFLICTIONS.some(key => m[key] > 0)) {
      m.angry = true;
      const by = m.burnT > 0 ? m.burnBy : m.poisonT > 0 ? m.poisonBy : m.bleedT > 0 ? m.bleeds.at(-1)?.by : null;
      if (by && present.includes(by) && !m.threat?.has(by)) (m.threat ||= new Map()).set(by, 1);
    }
    if (m.def.boss) {
      inside = standing().filter(a => a.area() === m.area && inRoom(m.def.boss, a.p));
      if (inside.some(a => !a.p.stealth && dist(a.p, m) < 24)) m.angry = true;   // stepping in wakes it
      if (!inside.length) m.angry = false;
      if (!m.angry) { if (m.fight || m.hp < m.maxHp) resetBoss(m); return; }
    }
    // swarms see you across open floor, not through walls, and come as one
    if (standing().some(a => !a.p.stealth && dist(a.p, m) < m.def.aggro && (m.pack === undefined || !crossesWall(a.p, m)))) m.angry = true;
    if (m.pack !== undefined) {
      if (roused.has(m.pack)) m.angry = true;
      else if (m.angry) roused.add(m.pack);
    }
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
    if (tickDebuffs(m, dt)) return;
    // healers patch up whichever of their friends is worst off
    if (m.def.mend && !(m.noHealT > 0) && (m.mendT = (m.mendT ?? 3) - dt) <= 0) {
      m.mendT = 6;
      const friend = living().filter(o => o !== m && o.angry && !o.champion && !o.def.boss && o.hp < o.maxHp * 0.9 && dist(o, m) < 12 && !(DUNGEONS[m.area] && crossesWall(m, o, sealed())))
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
    m.after = who;     // whom it is going for
    if (present.length > 1 && who.p.deadT > 0) { m.angry = false; return; }
    who.p.combatT = 5;
    // its doors only shut once every living player here has come in
    if (inside) m.allIn = present.every(a => a.area() !== m.area || a.p.deadT > 0 || pastDoor(m.def.boss, a.p));
    if (inside && bossTick(m, inside, dt, present.filter(a => a.area() === m.area).length, helpers(m))) return;
    // The demon takes whatever has come near it. The reaver only what it has hurt more than you have yourself.
    if (m.hp >= m.maxHp) m.byPet?.clear();
    const his = m.byPet?.get(who) || 0;
    const turned = who.p.pet?.type === 'demon' ? m.taunt : who.p.pet?.type === 'reaver' && his > (m.threat?.get(who) || 0) - his;
    const foe = turned ? who.p.pet : who.p;
    const d = dist(foe, m);
    if (m.def.still) return;          // a thing to be broken, not a creature
    const habit = m.type === 'soldierbee' || m.def.moves ? soldierTick : DUNGEONS[m.area] ? null : m.champion ? championTick : m.elite || m.keen ? eliteTick : creatureTick;
    if (!m.def.boss && habit) {
      const here = { players: up.filter(a => a.area() === m.area), monsters, clock: shared.clock, travel, say: (text, x, z) => emit('float', { x, z, text, color: '#ffe0a0' }) };
      if (habit(m, who, dt, here)) return;
    }
    const reach = m.ranged ? RANGED_REACH : 1.2 + m.def.size * 0.6;
    const walled = !!DUNGEONS[m.area] && crossesWall(m, foe, sealed());
    m.attackT -= dt;
    if (d > reach || walled) {
      // You outrun them, so a big group can be rounded up. Stragglers hurry, but never overtake you.
      const chase = m.def.chase * CHASE_PACE, speed = d > 14 ? Math.max(chase, who.footSpeed() * 0.95) : chase;
      const goal = walled ? hiveRoute(m, foe, sealed()) : foe;
      travel(m, goal, Math.min(speed * (m.freezeT > 0 || m.rootT > 0 ? 0 : m.mireT > 0 ? 0.25 : m.slowT > 0 ? 0.55 : 1) * dt, walled ? dist(m, goal) : d - reach * 0.9));
    } else {
      m.face = Math.atan2(foe.x - m.x, foe.z - m.z);
      if (m.attackT > 0) return;
      m.attackT = (m.ranged ? 2.4 : 1.8) * (m.def.frenzy && m.hp < m.maxHp * 0.35 ? 0.65 : 1) * (m.sluggishT > 0 ? 1.35 : 1);
      m.onAttack?.(m);
      if (m.blindT > 0 && Math.random() < 0.34) return emit('float', { x: m.x, z: m.z, text: 'Miss', color: '#cfe4ff' });
      if (m.def.chill && foe === who.p) who.chill();
      if (m.ranged) who.shot(m, foe);
      const strength = (m.weakT > 0 ? 0.75 : 1) * (m.cowedT > 0 && who !== m.cowedBy ? 0.7 : 1);
      const wild = DUNGEONS[m.area] ? 1 : MOB_RATE.dmg;
    if (foe === who.p) return who.hurt(m.dmg * wild * (m.ranged ? 0.8 : 1) * strength, m);
      foe.hp -= m.dmg * wild * 0.6 * strength * (1 - armorCut(who.stats().armor, who.c.level)) * who.petStruck(m);
      if (foe.hp <= 0) { for (const o of monsters) o.taunt = false; }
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
      for (const a of standing()) if (dist(a.p, h) <= h.r) a.blast((h.share || 0.03) * MOB_RATE.marked);
    }
  }
  // Which way something lies from someone, in words. North is towards smaller z.
  const bearing = (from, to) => ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'][(Math.round(Math.atan2(to.z - from.z, to.x - from.x) / (Math.PI / 4)) + 8) % 8];
  // Gathers, tends and breaks up the special packs of the grounds that have someone in them.
  function updatePacks(dt, busy) {
    for (const zone of busy) {
      if (DUNGEONS[zone] || !TILES.find(t => t.id === zone)?.levels) continue;
      const slot = shared.leads[zone] ||= { t: between2(PACK_TIMES.first), crew: null, age: 0 };
      // on the long road past 200, special packs gather twice as often for those walking it
      const late = !slot.crew && present.some(a => a.c.level >= LATE_FROM && tileAt(a.p.x, a.p.z)?.id === zone);
      if (!slot.crew) { if ((slot.t -= dt * (late ? 2 : 1)) <= 0) gather(zone, slot); continue; }
      const alive = slot.crew.filter(m => m.deadT <= 0 && m.pack);
      const leader = slot.crew[0];
      if (alive.some(m => m.angry)) slot.age = 0;
      else slot.age += dt;
      if (alive.includes(leader) && leader.rare === 'mending' && leader.angry) {
        for (const m of alive) if (m !== leader) m.hp = Math.min(m.maxHp, m.hp + m.maxHp * 0.05 * dt);
      }
      // nobody came for it: it breaks up once no one is there to see
      const unseen = () => !present.some(a => alive.some(m => dist(a.p, m) < 45 || dist(a.p, { x: m.was.homeX, z: m.was.homeZ }) < 45));
      if (alive.length && slot.age > PACK_TIMES.stays && unseen()) {
        for (const m of alive) {
          leavePack(m);
          Object.assign(m, { x: m.homeX, z: m.homeZ, rare: null, maxHp: m.fullHp, hp: m.fullHp });
        }
        alive.length = 0;
      }
      if (!alive.length) { slot.crew = null; slot.t = between2(PACK_TIMES.next); }
    }
  }
  function gather(zone, slot, trait) {
    const there = present.filter(a => a.area() === zone);
    const near = there[Math.random() * there.length | 0];
    const crew = near && formPack(monsters, zone, near.p, trait);
    if (!crew) { slot.t = 20; return null; }
    slot.crew = crew; slot.age = 0;
    const leader = crew[0], { label, lead } = RARES[leader.rare];
    for (const a of there) a.announce('A pack has gathered', `A ${label} ${leader.def.name}, to the ${bearing(a.p, leader)}. ${lead}`);
    return leader;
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
  // a blow landing on your minion: its talents answer, and say how much of it gets through
  me.petStruck = m => petTraits().reduce((through, t) => { t.struck?.(m); return through * (1 - (t.tough || 0)); }, 1);
  Object.assign(me, { footSpeed, p, c, area, blast, cheer, announce: (text, detail) => { emit('banner', { text, detail, quest: true }); emit('msg', { text: detail, rarity: 'epic' }); }, get warnAt() { return warned; }, set warnAt(v) { warned = v; }, shot: (m, to) => emit('bolt', { from: { x: m.x, z: m.z }, to: { x: to.x, z: to.z }, time: 0.25, id: 'spit', aim: to }), say: text => emit('msg', { text }), mire: () => { p.mired = Math.max(p.mired, 0.3 * held()); }, chill: () => { if (p.safe <= 0) p.mired = Math.max(p.mired, 1.2 * held()); }, root: t => { p.rooted = Math.max(p.rooted || 0, t * held()); }, take, tank: cls.tank || 0, group: team, hit: tickHit, loot: dropItem, hurt: hurtPlayer, heal, stats, runSpeed, reward, readyRush: () => { for (const sk of cls.skills) if (sk.kind === 'blink' && (sk.rush || sk.behind)) p.cds[sk.id] = 0; }, forget: m => { if (p.target === m) p.target = null; } });
  if (world) world.members.push(me);

  return {
    // for the server: who you are partied with, and the group as it stands
    setGroup(next) { team = next ?? me; me.group = team; }, group: () => team,
    // for a player's copy of the world: take in what the bestiary has earned
    refresh() { earned = bestiaryBonus(c); },
    player: p, monsters, hazards: shared.hazards, bonus: () => earned, drops, orbs, character: c, cls, stats, quest, log, preview, skillInfo, findSkill, events,
    sees: m => sight(p, m), inherit, exitDungeon, cast, farFrom, inReach, trees, zones, salvage, scrapValue, upgrade, upgradeCost, upgradeBlocked, upgraded, petUnlocked, togglePet, companion, setCompanion, setFilter, setTitle, event: () => shared.events[area()]?.active || null, allEvents: () => Object.values(shared.events).map(s => s.active).filter(Boolean),
    // where the champion your bounty here asks for stands, however far off
    bounty: () => {
      if (c.quests['champ-' + area()]?.state !== 'active') return null;
      const m = monsters.find(m => m.champion && !m.event && m.deadT <= 0 && m.area === area());
      return m ? { x: Math.round(m.x), z: Math.round(m.z) } : null;
    }, forceEvent, trainCost, testLevels, teleport, testGear, canWear, usePotion, upgradePotion, potionBlocked, potionPct, potionCds, treePoints, blocked, learn, train, trainBlocked, isTalentSpell, chooseSub,
    area, arrive, enterDungeon, leave, spot, resume, interact, nearestInteract, deposit, withdraw, resetTalents, unlearn, unlearnBlocked, swapSlots, placeSkill, clearSlot, equip, arrange, unequip, discard, pickup, nearestDrop, chasing,
    moveTo(x, z) { if (!p.travel) { p.dest = reachable(x, z); p.target = null; } },
    setDir(dir) { p.dir = dir; },
    // ---- online ----
    runSpeed, paceSpeed,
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
      watch(dt);
    },
    dodge, jump, airborne, freePoints, addAttr, resetAttrs, sit, maxDodges,
    setTarget(m) { p.target = m; p.dest = null; },
    nextTarget() {
      const near = living().filter(m => dist(p, m) < RANGED_RANGE + 2 && sight(p, m)).sort((a, b) => dist(p, a) - dist(p, b));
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
      retune();
    shared.clock += dt;
      updateHazards(dt);
      // areas with nobody in them stand still
      const busy = new Set(present.map(a => a.area()));
      updateEvents(dt, busy);
      updatePacks(dt, busy);
      roused.clear();
      for (const m of monsters) if (m.angry && m.pack !== undefined && m.deadT <= 0) roused.add(m.pack);
      for (const m of monsters) if (busy.has(m.area)) { updateMonster(m, dt); holdPose(m); }
      separate();
      for (let i = drops.length - 1; i >= 0; i--) if ((drops[i].t -= dt) <= 0) drops.splice(i, 1);
    },
  };
}
