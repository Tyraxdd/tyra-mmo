// Game rules only: no graphics, no DOM. This is the part that will move to the server later.
'use strict';

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const pick = list => list[Math.floor(Math.random() * list.length)];

function newCharacter(classId) {
  const cls = CLASSES[classId];
  return {
    classId, level: 1, xp: 0, points: 0,
    ranks: { [cls.skills[0].id]: 1 }, subs: {},
    bag: [], equip: {}, nextItemId: 1,
  };
}

function createSim(character) {
  const events = [];
  const emit = (type, data) => events.push({ type, ...data });
  const p = {
    ...SPAWN_POINT, face: Math.PI, hp: 1, mana: manaMax(1), shield: 0, shieldT: 0, thorns: 0,
    dest: null, dir: null, target: null, cds: {}, gcd: 0, casting: null, travel: null, deadT: 0, combatT: 0,
  };
  const c = character;
  const cls = CLASSES[c.classId];
  const drops = [];
  c.stash = c.stash || [];
  c.potions = c.potions || { health: 1, mana: 1 };
  const potionCds = { health: 0, mana: 0 };
  let partySize = 1;   // set by the server once players can group up
  let nextDropId = 1;

  // The hotbar holds skill ids (or null). Older saves get one here.
  if (!Array.isArray(c.bar) || c.bar.length !== BAR_SLOTS) {
    c.bar = Array.from({ length: BAR_SLOTS }, (_, i) => (i ? null : cls.skills[0].id));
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

  function stats() {
    const s = {
      maxHp: cls.hp + cls.hpPerLevel * (c.level - 1),
      power: cls.power + 2 * (c.level - 1),
      armor: cls.armor + (c.level - 1),
      haste: 0, speed: 0, castSpeed: 0,
    };
    for (const item of Object.values(c.equip)) {
      for (const [k, v] of Object.entries(item.stats)) s[k === 'hp' ? 'maxHp' : k] += v;
    }
    s.maxHp = Math.round(s.maxHp * (1 + bonus('hp') / 100));
    s.power = Math.round(s.power * (1 + bonus('power') / 100));
    s.armor = Math.round(s.armor * (1 + bonus('armor') / 100));
    return s;
  }
  const runSpeed = () => 6.5 * (1 + stats().speed / 100);

  const monsters = SPAWNS.map(([type, level, x, z], i) => {
    const def = MONSTERS[type];
    const scale = 1 + 0.22 * (level - 1);
    const maxHp = Math.round(def.hp * scale);
    return {
      id: i, type, level, def, homeX: x, homeZ: z, x, z, face: 0, maxHp, hp: maxHp,
      dmg: def.dmg * scale, angry: false, attackT: 0, deadT: 0,
    };
  });
  const chasing = () => monsters.filter(m => m.angry && m.deadT <= 0).length;

  function move(e, tx, tz, step) {
    const dx = tx - e.x, dz = tz - e.z, d = Math.hypot(dx, dz);
    if (d < 1e-6) return true;
    const s = Math.min(step, d);
    Object.assign(e, clampToWorld(e.x + dx / d * s, e.z + dz / d * s));
    if (e === p) slideAroundBuildings(dx / d, dz / d, s);
    e.face = Math.atan2(dx, dz);
    return d <= step;
  }
  const travel = (e, goal, step) => move(e, goal.x, goal.z, step);
  const obstacles = [...BUILDINGS, FOUNTAIN];
  // Push the player out of anything solid and carry them around it, so nothing blocks a straight walk.
  function slideAroundBuildings(hx, hz, step) {
    for (const b of obstacles) {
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
    p.dest = null; p.target = null; p.casting = null; p.gcd = 0;
    emit('travel', { to });
  }
  function arrive() {
    if (!p.travel) return;
    p.x = p.travel.x; p.z = p.travel.z; p.travel = null; p.combatT = 0; p.dir = null;
    for (const m of monsters) if (m.deadT <= 0) Object.assign(m, { x: m.homeX, z: m.homeZ, hp: m.maxHp, angry: false });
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
    if (area() !== 'town') return null;
    const npc = NPCS.filter(n => dist(p, n) <= INTERACT_RANGE).sort((a, b) => dist(p, a) - dist(p, b))[0];
    if (npc) return npc;
    return dist(p, FOUNTAIN) <= FOUNTAIN.r + 2.5 ? { id: 'fountain', name: 'Crystal Fountain', title: 'Healing water', role: 'heal', ...FOUNTAIN } : null;
  }
  function interact(npc = nearestInteract()) {
    if (p.deadT > 0 || !npc) return;
    if (npc.role === 'heal') {
      p.hp = stats().maxHp;
      p.mana = manaMax(c.level);
      emit('ring', { x: p.x, z: p.z, radius: 3, color: 0x8dff9a });
      emit('msg', { text: `${npc.name} restores your health and mana.` });
      if (npc.id === 'healer') emit('open', { npc });
    } else emit('open', { npc });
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
    let dmg = Math.max(1, Math.round(amount * 40 / (40 + stats().armor)));
    if (p.shield > 0) {
      if (p.thorns > 0 && from) hurtMonster(from, dmg * p.thorns);
      const soaked = Math.min(p.shield, dmg);
      p.shield -= soaked;
      dmg -= soaked;
    }
    p.combatT = 5;
    if (dmg <= 0) return;
    p.hp -= dmg;
    emit('float', { x: p.x, z: p.z, text: '-' + dmg, color: '#ff6b5e' });
    if (p.hp <= 0) {
      p.hp = 0; p.deadT = 3; p.target = null; p.dest = null; p.shield = 0; p.casting = null; p.gcd = 0;
      for (const m of monsters) m.angry = false;
      emit('msg', { text: 'You were defeated. Returning to town...' });
    }
  }

  function heal(amount) {
    const gained = Math.min(Math.round(amount), Math.round(stats().maxHp - p.hp));
    if (gained <= 0) return;
    p.hp += gained;
    emit('float', { x: p.x, z: p.z, text: '+' + gained, color: '#7dff8a' });
  }

  function hurtMonster(m, amount) {
    if (m.deadT > 0) return 0;
    const dmg = Math.max(1, Math.round(amount));
    m.hp -= dmg;
    m.angry = true;
    p.combatT = 5;
    emit('float', { x: m.x, z: m.z, text: String(dmg), color: '#ffffff' });
    if (m.hp <= 0) kill(m);
    return dmg;
  }

  function kill(m) {
    m.hp = 0; m.angry = false;
    m.deadT = 14;
    if (p.target === m) p.target = null;
    // Monsters far below your level give much less experience.
    const gap = c.level - m.level;
    gainXp(Math.max(1, Math.round(xpShare(partySize) * m.def.xp * (1 + 0.2 * (m.level - 1)) * clamp(1 - 0.2 * (gap - 1), 0.1, 1))));
    if (Math.random() < 0.3) dropItem(m);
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
      emit('banner', { text: 'Level ' + c.level, detail: 'Talent point gained (T). Check your class trainer in town.' });
    }
    if (c.level >= MAX_LEVEL) c.xp = 0;
  }

  // ---- loot: items land on the ground and must be picked up ----
  function dropItem(m) {
    // Each zone lists what it can drop; the monster's home zone decides.
    const allowed = tileAt(m.homeX, m.homeZ)?.loot || ['common'];
    const pool = RARITIES.filter(r => allowed.includes(r.id));
    let roll = Math.random() * pool.reduce((sum, r) => sum + r.chance, 0);
    const rarity = pool.find(r => (roll -= r.chance) < 0) || pool[0];
    makeDrop(m, rarity, pick(SLOTS));
  }

  function makeItem(slot, rarity, level, type) {
    const base = ITEM_BASES[slot];
    const grow = rarity.mult * (1 + 0.18 * (level - 1));
    const itemStats = {};
    for (const [k, v] of Object.entries(base.stats)) itemStats[k] = Math.max(1, Math.round(v * grow));
    for (let i = 0; i < RARITIES.indexOf(rarity); i++) {
      const k = pick(Object.keys(BONUS_STATS));
      itemStats[k] = (itemStats[k] || 0) + Math.round(BONUS_STATS[k] * (1 + 0.15 * (level - 1)));
    }
    const item = { slot, rarity: rarity.id, level, stats: itemStats, name: '' };
    let noun = slot === 'weapon' ? cls.weapon : pick(base.names);
    if (ARMOR_SLOTS.includes(slot)) {
      item.armorType = type || (Math.random() < OWN_TYPE_CHANCE ? cls.gear : pick(Object.keys(ARMOR_TYPES)));
      retype(item, item.armorType);
      noun = ARMOR_TYPES[item.armorType].names[slot];
      noun = item.armorType[0].toUpperCase() + item.armorType.slice(1) + ' ' + noun;
    }
    item.name = pick(PREFIXES[rarity.id]) + ' ' + noun;
    return item;
  }
  function retype(item, type) {
    item.armorType = type;
    if (item.stats.armor) item.stats.armor = Math.max(1, Math.round(item.stats.armor * ARMOR_TYPES[type].armor));
  }
  const canWear = item => !item.armorType || ARMOR_TYPES[item.armorType].weight <= ARMOR_TYPES[cls.gear].weight;
  // Testing helper: a full set in your own weight, straight into the bag.
  function testGear() {
    for (const slot of ['weapon', 'cloak', ...ARMOR_SLOTS]) {
      if (c.bag.length >= BAG_SIZE) break;
      c.bag.push({ id: c.nextItemId++, ...makeItem(slot, RARITIES[0], c.level, cls.gear) });
    }
    emit('saved', {});
  }
  function makeDrop(m, rarity, slot) {
    const item = makeItem(slot, rarity, m.level);    const spot = clampToWorld(m.x + Math.random() * 1.6 - 0.8, m.z + Math.random() * 1.6 - 0.8);
    drops.push({ id: nextDropId++, ...spot, item, t: 300 });
  }

  const nearestDrop = () => drops.filter(d => dist(p, d) <= PICKUP_RANGE).sort((a, b) => dist(p, a) - dist(p, b))[0] || null;

  // Also the hook for a future loot pet: it only needs to call this with a drop id.
  function pickup(dropId) {
    if (p.deadT > 0) return;
    const drop = dropId === undefined ? nearestDrop() : drops.find(d => d.id === dropId);
    if (!drop) return;
    if (c.bag.length >= BAG_SIZE) return emit('msg', { text: 'Your bag is full.' });
    drops.splice(drops.indexOf(drop), 1);
    c.bag.push({ id: c.nextItemId++, ...drop.item });
    emit('msg', { text: 'Picked up ' + drop.item.name, rarity: drop.item.rarity });
    emit('saved', {});
  }

  // ---- skills ----
  const findSkill = id => cls.skills.find(s => s.id === id) || null;

  function skillInfo(id) {
    const sk = findSkill(id);
    const rank = c.ranks[sk.id] || 0;
    const chosen = sk.subs.find(s => s.id === c.subs[sk.id]);
    const mods = chosen ? chosen.mods : {};
    const tree = trees.find(t => t.spells.includes(id));
    return {
      sk, rank, mods,
      cd: sk.cd * (mods.cdMult || 1) * 100 / (100 + stats().haste + bonus('haste', tree)),
      castTime: (CAST_TIME[id] || 0) * (mods.castMult || 1) * 100 / (100 + stats().castSpeed + bonus('haste', tree)),
      radius: sk.radius + (mods.radiusAdd || 0) + (sk.kind === 'taunt' ? 0.5 * Math.max(0, rank - 1) : 0),
      amount: (sk.base + sk.perRank * Math.max(0, rank - 1)) * (mods.mult || 1) * (1 + bonus('boost', tree) / 100),
    };
  }

  const living = () => monsters.filter(m => m.deadT <= 0);
  const nearestMonster = range => living()
    .filter(m => dist(p, m) - m.def.size * 0.5 <= range)
    .sort((a, b) => dist(p, a) - dist(p, b))[0] || null;

  // A button press: checks, then either starts a cast bar or fires at once.
  function cast(slot) {
    if (p.deadT > 0 || p.casting || p.gcd > 0 || !c.bar[slot]) return;
    const info = skillInfo(c.bar[slot]);
    const { sk, rank, castTime } = info;
    if (!rank) return emit('msg', { text: 'Not learned yet. Spend a talent point (T).' });
    if (p.cds[sk.id] > 0) return;
    if (p.mana < MANA_COST[sk.id]) return emit('msg', { text: 'Not enough mana.' });
    let target = null;
    if (sk.kind === 'damage' || sk.atTarget) {
      target = p.target || nearestMonster(sk.range);
      if (!target) return emit('msg', { text: 'No target in range.' });
      if (dist(p, target) - target.def.size * 0.5 > sk.range) return emit('msg', { text: 'Target is too far away.' });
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

  // The spell takes effect. Mana and cooldown are paid here, so a cancelled cast costs nothing.
  function resolve(id, target) {
    const info = skillInfo(id);
    const { sk, mods, radius, amount } = info;
    const power = stats().power;
    let done = 0;
    if (sk.kind === 'damage') {
      let dmg = power * amount;
      if (mods.execute && target.hp < target.maxHp * 0.35) dmg *= mods.execute;
      emit('bolt', { from: { x: p.x, z: p.z }, to: { x: target.x, z: target.z }, color: cls.color });
      const around = mods.splash ? living().filter(m => m !== target && dist(m, target) <= mods.splash) : [];
      done += hurtMonster(target, dmg);
      if (sk.slow) target.slowT = sk.slow;
      for (const m of around) done += hurtMonster(m, dmg * 0.5);
    } else if (sk.kind === 'aoe') {
      const centre = sk.atTarget ? { x: target.x, z: target.z } : { x: p.x, z: p.z };
      emit('ring', { ...centre, radius, color: cls.color });
      for (const m of living()) {
        if (dist(m, centre) <= radius + m.def.size * 0.5) done += hurtMonster(m, power * amount);
      }
      if (sk.selfHeal) heal(power * sk.selfHeal);
    } else if (sk.kind === 'heal') {
      emit('ring', { x: p.x, z: p.z, radius: 2, color: 0x8dff9a });
      heal(power * amount);
    } else if (sk.kind === 'shield') {
      p.shield = Math.round(amount);
      p.shieldT = 8;
      p.thorns = mods.thorns || 0;
      emit('ring', { x: p.x, z: p.z, radius: 2, color: 0x8fd8ff });
    } else if (sk.kind === 'taunt') {
      emit('ring', { x: p.x, z: p.z, radius, color: cls.color });
      for (const m of living()) if (dist(p, m) <= radius) { m.angry = true; p.combatT = 5; }
    }
    const leech = mods.leech || sk.leech;
    if (leech) heal(done * leech);
    if (mods.selfShield) { p.shield = mods.selfShield; p.shieldT = 8; p.thorns = 0; }
    p.cds[sk.id] = info.cd;
    p.mana -= MANA_COST[sk.id];
  }

  function updateCast(dt) {
    p.gcd = Math.max(0, p.gcd - dt);
    const cast = p.casting;
    if (!cast) return;
    // Moving cancels the cast (and frees the global cooldown).
    if (p.dir || p.dest) { p.casting = null; p.gcd = 0; return; }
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
    if (treePoints(tree) < TIER_POINTS[node.tier]) return `Needs ${TIER_POINTS[node.tier]} points in ${tree.name}`;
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
  // Why the trainer can't teach the next rank, or null if they can.
  function trainBlocked(id) {
    const sk = findSkill(id), rank = c.ranks[id] || 0;
    if (rank >= SKILL_MAX) return 'Highest rank';
    if (!rank && isTalentSpell(id)) return 'Unlock it in your talents first';
    const level = rankLevel(sk, rank + 1);
    return c.level < level ? `Needs level ${level}` : null;
  }
  function train(id) {
    if (trainBlocked(id)) return;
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
    if (!canWear(c.bag[i])) return emit('msg', { text: `Your class can't wear ${c.bag[i].armorType}.` });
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
  function discard(itemId) {
    c.bag = c.bag.filter(it => it.id !== itemId);
    emit('saved', {});
  }

  // ---- tick ----
  function updatePlayer(dt) {
    const s = stats();
    if (p.deadT > 0) {
      p.deadT -= dt;
      if (p.deadT <= 0) { p.hp = s.maxHp; p.mana = manaMax(c.level); startTravel('town', SPAWN_POINT); }
      return;
    }
    for (const k of Object.keys(p.cds)) p.cds[k] = Math.max(0, p.cds[k] - dt);
    p.combatT = Math.max(0, p.combatT - dt);
    p.shieldT -= dt;
    if (p.shieldT <= 0) p.shield = 0;
    p.mana = Math.min(manaMax(c.level), p.mana + manaRegen(c.level) * dt);
    const inTown = area() === 'town';
    if (!chasing() && (inTown || p.combatT <= 0)) p.hp = Math.min(s.maxHp, p.hp + s.maxHp * (inTown ? 0.15 : 0.04) * dt);

    const speed = runSpeed();
    if (p.dir) {
      p.dest = null;
      move(p, p.x + p.dir.x * 10, p.z + p.dir.z * 10, speed * dt);
    } else if (p.dest) {
      if (travel(p, p.dest, speed * dt)) p.dest = null;
    }
    // No automatic attacks: damage only happens when the player presses a skill.
    updateCast(dt);
    const exit = EXITS.find(x => x.from === area() && dist(p, x) <= x.r);
    if (exit) startTravel(exit.to, exit.at);
  }

  function updateMonster(m, dt) {
    const home = { x: m.homeX, z: m.homeZ };
    if (m.deadT > 0) {
      m.deadT -= dt;
      // don't reappear on top of the player
      if (m.deadT <= 0 && dist(p, home) < 8) m.deadT = 1;
      if (m.deadT <= 0) Object.assign(m, { ...home, hp: m.maxHp });
      return;
    }
    if (p.deadT <= 0 && dist(p, m) < m.def.aggro) m.angry = true;
    if (!m.angry) {
      if (dist(m, home) > 0.05) travel(m, home, m.def.speed * (dist(m, home) > 20 ? 3 : 1) * dt);
      m.hp = Math.min(m.maxHp, m.hp + m.maxHp * 0.3 * dt);
      return;
    }
    // Angry monsters never give up.
    m.slowT = Math.max(0, (m.slowT || 0) - dt);
    p.combatT = 5;
    const d = dist(p, m);
    const reach = 1.2 + m.def.size * 0.6;
    m.attackT -= dt;
    if (d > reach) {
      const speed = d > 9 ? Math.max(m.def.chase, runSpeed() * 1.08) : m.def.chase;
      travel(m, p, Math.min(speed * (m.slowT > 0 ? 0.55 : 1) * dt, d - reach * 0.9));
    } else {
      m.face = Math.atan2(p.x - m.x, p.z - m.z);
      if (m.attackT <= 0) { m.attackT = 1.8; hurtPlayer(m.dmg, m); }
    }
  }

  // Keeps a pulled pack from stacking into one monster.
  function separate() {
    const pack = monsters.filter(m => m.angry && m.deadT <= 0);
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

  p.hp = stats().maxHp;
  p.mana = manaMax(c.level);

  return {
    player: p, monsters, drops, character: c, cls, stats, skillInfo, findSkill, events,
    cast, trees, testGear, canWear, usePotion, upgradePotion, potionBlocked, potionPct, potionCds, treePoints, blocked, learn, train, trainBlocked, isTalentSpell, chooseSub,
    area, arrive, interact, nearestInteract, deposit, withdraw, resetTalents, swapSlots, placeSkill, clearSlot, equip, unequip, discard, pickup, nearestDrop, chasing,
    moveTo(x, z) { if (!p.travel) { p.dest = reachable(x, z); p.target = null; } },
    setDir(dir) { p.dir = dir; },
    setTarget(m) { p.target = m; p.dest = null; },
    nextTarget() {
      const near = living().filter(m => dist(p, m) < 16).sort((a, b) => dist(p, a) - dist(p, b));
      if (near.length) p.target = near[(near.indexOf(p.target) + 1) % near.length];
    },
    update(dt) {
      if (p.travel) return;
      for (const type in potionCds) potionCds[type] = Math.max(0, potionCds[type] - dt);
      updatePlayer(dt);
      for (const m of monsters) updateMonster(m, dt);
      separate();
      for (let i = drops.length - 1; i >= 0; i--) if ((drops[i].t -= dt) <= 0) drops.splice(i, 1);
    },
  };
}
