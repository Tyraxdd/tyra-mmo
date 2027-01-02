// Classes whose sub-talents each have a behaviour of their own (paladin and wizard so far). Rules only, no graphics.
// Loaded after twists.js, and replaces what that gave these spells. sim.js calls the hooks and hands them `x`,
// everything a hook may do (see subKit there).
//   bonus(x, m)          extra damage against this enemy, as a fraction
//   before(x)            once, before it hits anything
//   cast(x)              once, after the spell has gone off
//   hit(x, m, done, was) after each enemy the spell hits; `was` is how the enemy stood before the blow
//   land(x, at, hits)    after each strike: the blow on your target, a burst, a wave of a storm, an arrival
//   heals(x, ally)       a heal is this many times stronger on this ally
//   ally(x, ally, n)     each ally healed, shielded or buffed; `n` is the heal or shield
'use strict';

const FIRE_SPELLS = ['bolt', 'fireblast', 'pyro', 'nova', 'meteor', 'firestorm'];
const ARCANE_SPELLS = ['blast', 'missiles', 'barrage', 'surge', 'explosion'];

{
  const S = (id, name, desc, hooks = {}, mods = {}) => ({ id, name, desc, mods, hooks });
  const near = (a, b, r) => Math.hypot(a.x - b.x, a.z - b.z) <= r;
  const big = m => !!(m.def.boss || m.champion || m.rare);
  const burning = m => m.burnT > 0 || m.singedT > 0;
  const chilled = m => m.slowT > 0 || m.freezeT > 0;
  const low = (m, share) => m.hp < m.maxHp * share;
  // the first enemy a cast hits, once
  const once = (x, key = 'once') => !x.d[key] && (x.d[key] = true);

  const LIST = {
    // ------------------------------------------------------------------ paladin
    strike: [
      S('breaker', 'Aegis Breaker', '50% more damage to champions, bosses, special foes and shelled or shielded enemies.', { bonus: (x, m) => big(m) || m.shell > 0 ? 0.5 : 0 }),
      S('counter', "Guardian's Counter", 'The next blow you take within 6s of a hit does 35% less damage.', { hit: x => x.buff(x.me, 'counter', 6, { once: 35 }) }),
      S('fracture', 'Holy Fracture', 'The target takes 15% more damage from everyone for 4s.', { hit: (x, m) => x.set(m, 'sunderT', 4) }),
      S('weight', "Judgement's Weight", '20% more damage for each enemy within 7m that is attacking, up to 100%.', { bonus: x => Math.min(5, x.attackers()) * 0.2 }),
      S('unshaken', 'Unshaken', 'Frees you from roots and slows and keeps them off for 4s.', { hit: x => { x.buff(x.me, 'unshaken', 4, { steady: 100 }); x.unbind(x.me); } }),
    ],
    hammer: [
      S('return', 'Returning Hammer', 'Flies back 0.15s later, dealing 60% damage to enemies in its path.', { land: (x, at) => x.later(0.15, () => { x.bolt(at, x.p, 0.35); for (const m of x.line(at, x.p, 1)) x.dmg(m, x.blow * 0.6); }) }),
      S('hook', "Heaven's Hook", 'Pulls a target below 50% health to you. Not bosses or champions.', { hit: (x, m) => { if (low(m, 0.5)) x.drag(m, x.p, 30); } }),
      S('sanction', 'Sanction', "Delays the target's next attack by 2.5s and stops its wind-up.", { hit: (x, m) => x.stagger(m, 2.5) }),
      S('beacon', 'Beacon of Wrath', 'The target deals 25% less damage for 6s.', { hit: (x, m) => x.set(m, 'weakT', 6) }),
      S('hammerfall', 'Hammerfall', 'Holds the target and enemies within 2.5m in place for 1.2s.', { land: (x, at) => { for (const m of x.foes(at, 2.5)) x.freeze(m, 1.2); } }),
    ],
    charge: [
      S('ram', 'Battering Ram', 'The landing also deals extra damage equal to 60% of your armor.', { hit: (x, m) => { if (m.hp > 0) x.dmg(m, x.armor() * 0.6); } }),
      S('trail', 'Consecrated Trail', 'Leaves a 4s holy trail dealing 35% of your power each second.', { cast: x => x.trail(x.from, x.p, 1.4, 4, x.power * 0.35) }),
      S('momentum', 'Iron Momentum', 'Take 35% less damage for 4s.', { cast: x => x.buff(x.me, 'momentum', 4, { guard: 35 }) }),
      S('sunder', 'Shieldbreaker', 'Enemies hit take 15% more damage for 6s.', { hit: (x, m) => x.set(m, 'sunderT', 6) }),
      S('force', 'Unstoppable Force', 'Enemies in your path are shoved 2.5m, held 1.5s and take 50% of your power.', { cast: x => { for (const m of x.line(x.from, x.p, 1.8)) { x.shove(m, x.from, x.p, 2.5); x.freeze(m, 1.5); x.dmg(m, x.power * 0.5); } } }),
    ],
    taunt: [
      S('presence', 'Defiant Presence', 'Taunted enemies deal 30% less damage to everyone but you for 8s.', { hit: (x, m) => { m.cowedBy = x.me; x.set(m, 'cowedT', 8); } }),
      S('challenge', 'Challenge Accepted', '6% more power for each enemy taunted, up to 48%, for 8s.', { land: (x, at, hits) => { if (hits.length) x.buff(x.me, 'challenge', 8, { power: Math.min(48, hits.length * 6) }); } }),
      S('threat', 'Protective Threat', 'Your group gets a shield of 12% of your health for 8s.', { cast: x => { for (const a of x.friends()) x.shield(a, x.maxHp * 0.12); } }),
      S('provoke', 'Unbreakable Provocation', 'Enemies are forced to attack you for 10s instead of 4s.', { hit: (x, m) => { m.tauntBy = x.me; m.tauntT = 10; } }),
      S('command', 'Divine Command', "Delays taunted enemies' next attacks by 3s.", { hit: (x, m) => x.stagger(m, 3) }),
    ],
    wall: [
      S('fortress', 'Fortress', '50% bigger shield if you are standing still.', { ally: (x, a) => { if (!a.p.dir) a.p.shield = Math.round(a.p.shield * 1.5); } }),
      S('reflect', 'Reflective Stone', 'Attackers take back 50% of the damage the shield soaks.', { ally: (x, a) => x.ward(a, { reflect: 0.5 }) }),
      S('masonry', 'Emergency Masonry', 'Bigger shield the more health is missing, up to double.', { ally: (x, a) => { a.p.shield = Math.round(a.p.shield * (2 - a.p.hp / a.stats().maxHp)); } }),
      S('shelter', 'Stone Shelter', 'Other allies within 7m take 25% less damage for 8s.', { cast: x => { for (const a of x.friends()) if (a !== x.me && near(a.p, x.p, 7)) x.buff(a, 'shelter', 8, { guard: 25 }); } }),
      S('foundation', 'Lasting Foundation', 'When the shield ends or breaks, a third of it returns for 6s.', { ally: (x, a, n) => x.ward(a, { end: () => x.later(0, () => x.shield(a, n / 3, 6)) }) }),
    ],
    handsheal: [
      S('grace', 'Emergency Grace', 'Heals 50% more on a target below 25% health.', { heals: (x, a) => a.p.hp < a.stats().maxHp * 0.25 ? 1.5 : 1 }),
      S('exchange', 'Sacred Exchange', 'Costs you 15% of your health, but heals 60% more.', { heals: x => { x.bleed(x.maxHp * 0.15); return 1.6; } }),
      S('touch', 'Protective Touch', 'The healed one takes 30% less damage for 6s.', { ally: (x, a) => x.buff(a, 'touch', 6, { guard: 30 }) }),
      S('overflow', 'Divine Overflow', 'Healing past full raises maximum health by up to 30% for 12s.', { ally: (x, a) => { if (x.over > 0) { const more = Math.min(30, x.over / a.stats().maxHp * 100); x.buff(a, 'overflow', 12, { hp: more }); a.p.hp = Math.min(a.stats().maxHp, a.p.hp + a.stats().maxHp * more / (100 + more)); } } }),
      S('rescue', 'Rescue', 'Frees the target from roots and slows and keeps them off for 4s.', { ally: (x, a) => { x.unbind(a); x.buff(a, 'rescue', 4, { steady: 100 }); } }),
    ],
    aegisguard: [
      S('constitution', 'Iron Constitution', 'Roots and slows last 75% shorter for 12s.', { cast: x => { x.unbind(x.me); x.buff(x.me, 'constitution', 12, { steady: 75 }); } }),
      S('living', 'Living Fortress', '60% more armor while you are below 50% health.', { cast: x => x.during(12, () => { if (x.p.hp < x.maxHp * 0.5) x.buff(x.me, 'living', 1.1, { armor: 60 }); }) }),
      S('retaliation', 'Retaliation', 'Each blow that hurts you adds 15% damage to your next attack, up to 150%.', { cast: x => x.buff(x.me, 'retaliation', 12, { retaliate: 1 }) }),
      S('will', 'Unbreakable Will', 'Ignores the first root or slow within 12s.', { cast: x => x.buff(x.me, 'will', 12, { shrug: 1 }) }),
      S('recovery', 'Stone Recovery', 'Regain 3% of your health each second for 12s.', { cast: x => x.buff(x.me, 'recovery', 12, { hpre: 3 }) }),
    ],
    blessing: [
      S('kings', 'Blessing of Kings', 'Your group takes 25% less damage from boss moves, champion moves and hazards.', { ally: (x, a) => x.buff(a, 'kings', 60, { critres: 25 }) }),
      S('endurance', 'Blessing of Endurance', 'Roots and slows on your group last 50% shorter.', { ally: (x, a) => x.buff(a, 'endurance', 60, { steady: 50 }) }),
      S('sacrifice', 'Blessing of Sacrifice', 'You take 15% of the damage your allies would take.', { ally: (x, a) => { if (a !== x.me) x.buff(a, 'sacrifice', 60, { redirect: 15 }, x.me); } }),
      S('vengeance', 'Blessing of Vengeance', 'A boss or hazard blow of 8% health or more gives that ally 20% more damage for 6s.', { ally: (x, a) => x.buff(a, 'vengeance', 60, { venge: 20 }) }),
      S('fortitude', 'Blessing of Fortitude', 'Your group receives 20% more healing.', { ally: (x, a) => x.buff(a, 'fortitude2', 60, { healed: 20 }) }),
    ],
    consecrate: [
      S('reach', "Sanctuary's Reach", 'The ground is 2.5m wider.', {}, { radiusAdd: 2.5 }),
      S('embers', 'Divine Embers', 'Enemies hit burn for 18% of your power each second for 5s.', { hit: (x, m) => x.sear(m, x.power * 0.9, 5) }),
      S('territory', 'Holy Territory', 'Allies inside have 40% more armor.', { land: (x, at) => { for (const a of x.friends()) if (near(a.p, at, x.radius)) x.buff(a, 'territory', 1.5, { armor: 40 }); } }),
      S('condemnation', 'Condemnation', 'Enemies inside cannot be healed and take 8% more damage, lingering 2s.', { hit: (x, m) => { x.set(m, 'noHealT', 2); x.set(m, 'condemnT', 2); } }),
      S('circle', 'Judgement Circle', 'The last pulse deals 4 times the damage.', { bonus: x => x.last ? 3 : 0 }),
    ],
    sunburst: [
      S('reprisal', 'Solar Reprisal', 'Enemies hit attack 35% slower for 6s.', { hit: (x, m) => x.set(m, 'sluggishT', 6) }),
      S('heart', 'Radiant Heart', 'Heals you 4% of your health for each enemy hit.', { hit: x => x.heal(x.me, x.maxHp * 0.04) }),
      S('dazzle', 'Dazzling Light', 'Enemies hit miss a third of their attacks for 5s.', { hit: (x, m) => x.set(m, 'blindT', 5) }),
      S('armour', 'Solar Armour', '8% more armor for each enemy hit, up to 80%, for 10s.', { land: (x, at, hits) => { if (hits.length) x.buff(x.me, 'solararmour', 10, { armor: Math.min(80, hits.length * 8) }); } }),
      S('embrace', "Dawn's Embrace", 'Heals other allies within 10m for 150% of your healing power.', { cast: x => { for (const a of x.friends()) if (a !== x.me && near(a.p, x.p, 10)) x.heal(a, x.st().healing * 1.5); } }),
    ],
    whirl: [
      S('guard', 'Cyclone Guard', 'Take 30% less damage for 3s after spinning.', { cast: x => x.buff(x.me, 'cyclone', 3, { guard: 30 }) }),
      S('crushing', 'Crushing Rotation', '10% more damage for each spin that already hit the enemy, up to 50%. Resets after 5s.', { bonus: (x, m) => Math.min(5, x.stacked(m, 'spin')) * 0.1, hit: (x, m) => x.stack(m, 'spin', 5) }),
      S('vortex', 'Holy Vortex', 'Enemies hit are slowed by 45% for 4s.', { hit: (x, m) => x.slow(m, 4) }),
      S('iron', 'Iron Rotation', '6% more armor for each enemy hit, up to 60%, for 6s.', { land: (x, at, hits) => { if (hits.length) x.buff(x.me, 'ironrotation', 6, { armor: Math.min(60, hits.length * 6) }); } }),
      S('finalspin', 'Final Rotation', 'A last blow after 0.4s deals 12% damage per enemy struck, up to 96%.', { land: (x, at, hits) => { const n = hits.length; if (n) x.later(0.4, () => x.burst(x.p, x.radius, x.blow * 0.12 * Math.min(8, n))); } }),
    ],
    verdict: [
      S('sentence', 'Final Sentence', '60% more damage to enemies you have taunted.', { bonus: (x, m) => m.tauntT > 0 && m.tauntBy === x.me ? 0.6 : 0 }),
      S('guilty', 'Guilty', 'Your group has 25% more crit chance against the target for 6s.', { hit: (x, m) => x.set(m, 'guiltyT', 6) }),
      S('execution', 'Divine Execution', 'A killing blow restores 20% of your health.', { hit: (x, m) => { if (m.hp <= 0) x.heal(x.me, x.maxHp * 0.2); } }),
      S('condemned', 'Condemnation', 'The target cannot be healed and takes 8% more damage for 8s.', { hit: (x, m) => { x.set(m, 'noHealT', 8); x.set(m, 'condemnT', 8); } }),
      S('end', "Judgement's End", '20% more damage for each harmful effect on the target.', { bonus: (x, m) => x.afflictions(m) * 0.2 }),
    ],
    slam: [
      S('quake', 'Earthquake', 'A second shockwave after 0.7s, 1.5m wider, for 60% damage.', { cast: x => x.later(0.7, () => x.burst(x.p, x.radius + 1.5, x.blow * 0.6)) }),
      S('reverb', 'Reverberation', 'Your next hit on a stunned enemy, while it is still stunned, deals 60% more.', { hit: (x, m) => x.set(m, 'reverbT', 6) }),
      S('impact', 'Unyielding Impact', 'Shield of 7% of your health per enemy hit, up to 40%, for 8s.', { land: (x, at, hits) => { if (hits.length) x.shield(x.me, x.maxHp * Math.min(0.4, hits.length * 0.07)); } }),
      S('silence', 'Crushing Silence', "Delays enemies' next attacks by 4s.", { hit: (x, m) => x.stagger(m, 4) }),
      S('avenger', "Avenger's Slam", '30% more damage for each ally within 10m, up to 90%.', { bonus: x => Math.min(3, x.friends().filter(a => a !== x.me && near(a.p, x.p, 10)).length) * 0.3 }),
    ],
    holylight: [
      S('recovery', 'Radiant Recovery', 'Heals more the more health is missing, up to double.', { heals: (x, a) => 2 - a.p.hp / a.stats().maxHp }),
      S('morning', 'Morning Grace', 'The target regains 2% of their mana each second for 10s.', { ally: (x, a) => x.buff(a, 'morning', 10, { mpre: 2 }) }),
      S('dawn', 'Protective Dawn', 'The target takes 30% less damage for 6s.', { ally: (x, a) => x.buff(a, 'dawn', 6, { guard: 30 }) }),
      S('chance', 'Second Chance', 'The target survives one killing blow within 10s. Once a minute.', { ally: (x, a) => { if (!(x.p.chanceAt > x.now())) { x.p.chanceAt = x.now() + 60; x.buff(a, 'chance', 10, { lethal: 1 }); } } }),
      S('resolve', 'Sunlit Resolve', 'Removes roots and slows and keeps them off for 3s.', { ally: (x, a) => { x.unbind(a); x.buff(a, 'resolve', 3, { steady: 100 }); } }),
    ],
    guardian: [
      S('sacrifice', 'Oath of Sacrifice', 'You take 25% of the damage of allies within 15m for 8s.', { cast: x => { for (const a of x.friends()) if (a !== x.me && near(a.p, x.p, 15)) x.buff(a, 'oathsac', 8, { redirect: 25 }, x.me); } }),
      S('defiance', 'Oath of Defiance', 'Boss moves and hazards hurt 50% less while the shield holds, up to 8s.', { ally: (x, a) => { x.buff(a, 'oathdef', 8, { critres: 50 }); x.ward(a, { broken: () => { delete a.p.buffs[x.id + ':oathdef']; } }); } }),
      S('retribution', 'Oath of Retribution', 'Each blow on the shield deals 80% of your power back to the attacker.', { ally: (x, a) => x.ward(a, { thorns: x.power * 0.8 }) }),
      S('persistence', 'Oath of Persistence', 'Each blow on the shield adds 12% of its starting size.', { ally: (x, a, n) => x.ward(a, { grow: n * 0.12 }) }),
      S('salvation', 'Oath of Salvation', 'When the shield breaks, heals the target for 80% of its starting size.', { ally: (x, a, n) => x.ward(a, { broken: () => x.heal(a, n * 0.8) }) }),
    ],
    champion: [
      S('titan', "Titan's Impact", 'Extra damage equal to 20% of your maximum health.', { hit: (x, m) => { if (m.hp > 0) x.dmg(m, x.maxHp * 0.2); } }),
      S('resolve', "Executioner's Resolve", '80% more damage to enemies below 33% health.', { bonus: (x, m) => low(m, 0.33) ? 0.8 : 0 }),
      S('rupture', 'Holy Rupture', 'An explosion after 0.3s deals 35% damage within 3.5m.', { land: (x, at) => x.later(0.3, () => x.burst(at, 3.5, x.blow * 0.35)) }),
      S('unstoppable', 'Unstoppable Blow', 'Strips shells and shields first, and deals 35% damage to others within 3.2m of you.', { before: x => { if (x.foe) x.purge(x.foe); }, land: (x, at) => { for (const m of x.foes(x.p, 3.2)) if (!near(m, at, 0.1)) x.dmg(m, x.blow * 0.35); } }),
      S('momentum', "Champion's Momentum", 'A kill gives 30% haste and 15% speed for 6s.', { hit: (x, m) => { if (m.hp <= 0) x.buff(x.me, 'champion', 6, { haste: 30, speed: 15 }); } }),
    ],
    // ------------------------------------------------------------------ wizard
    frostbolt: [
      S('shards', 'Ice Shards', 'Sends shards to 3 other enemies within 9m for 40% damage each.', { land: (x, at, hits) => { for (const m of x.others(at, 9, 3)) x.bolt(at, m, 0.25, () => x.dmg(m, x.blow * 0.4)); } }),
      S('blood', 'Frozen Blood', 'Enemies hit attack 35% slower for 4s.', { hit: (x, m) => x.set(m, 'sluggishT', 4) }),
      S('glacial', 'Glacial Mark', 'For 8s, crits on it deal 50% more critical damage while it is slowed or frozen.', { hit: (x, m) => x.set(m, 'glacialT', 8) }),
      S('return', "Winter's Return", 'Hitting a slowed or frozen enemy gives back 5% of your mana.', { hit: (x, m, done, was) => { if (was.chilled) x.mana(5); } }),
      S('snap', 'Cold Snap', 'Hitting an already slowed enemy freezes it for 2s.', { hit: (x, m, done, was) => { if (was.slowed) x.freeze(m, 2); } }),
    ],
    blast: [
      S('compression', 'Mana Compression', 'Deals 45% more damage but costs 50% more mana.', { bonus: () => 0.45, cast: x => x.spend(x.cost * 0.5) }),
      S('fracture', 'Arcane Fracture', 'The target takes 15% more damage for 6s.', { hit: (x, m) => x.set(m, 'sunderT', 6) }),
      S('dimension', 'Dimensional Pierce', '50% more damage to champions, bosses, special foes and shelled or shielded enemies.', { bonus: (x, m) => big(m) || m.shell > 0 ? 0.5 : 0 }),
      S('unstable', 'Unstable Energy', '33% chance of a second explosion: 40% damage within 3m.', { land: (x, at) => { if (x.chance(33)) x.later(0.35, () => x.burst(at, 3, x.blow * 0.4)); } }),
      S('battery', 'Arcane Battery', 'Your next Arcane spell deals 25% more damage.', { hit: x => { if (once(x)) x.empower('arcane', 0.25); } }),
    ],
    bolt: [
      S('breath', "Dragon's Breath", 'A line of fire to the target deals 40% of your power each second for 4s. Up to 3 lines burn at once.', { land: (x, at) => x.trail(x.p, at, 1.2, 4, x.power * 0.4, 3) }),
      S('starter', 'Firestarter', 'Crits set enemies within 4.5m on fire for 50% damage over 10s.', { hit: (x, m, done, was) => { if (x.crit) for (const o of x.foes(m, 4.5)) x.burn(o, x.blow * 0.5, 4); } }),
      S('molten', 'Molten Impact', '40% more damage to champions, bosses, special foes and shelled or shielded enemies.', { bonus: (x, m) => big(m) || m.shell > 0 ? 0.4 : 0 }),
      S('ignition', 'Ignition Point', 'Burns for 40% over 10s. A target already burning also explodes: 40% within 3.5m.', { hit: (x, m, done, was) => { if (was.burnt) x.burst(m, 3.5, x.blow * 0.4); x.burn(m, x.blow * 0.4, 4); } }),
      S('phoenix', 'Phoenix Flame', 'Killing a burning enemy restores 12% mana. Survivors burn for 15% over 10s.', { hit: (x, m, done, was) => { if (m.hp <= 0 && was.burnt) x.mana(12); else if (m.hp > 0) x.burn(m, x.blow * 0.15, 4); } }),
    ],
    lance: [
      S('piercing', 'Piercing Sun', 'Passes through. 20% more damage for each enemy already passed.', { bonus: x => (x.d.passed || 0) * 0.2, hit: x => { x.d.passed = (x.d.passed || 0) + 1; } }, { pierce: true }),
      S('compression', 'Solar Compression', 'Up to 50% more damage the farther the target is, full at 20m.', { bonus: (x, m) => Math.min(0.5, x.gap(m) / 40) }),
      S('rupture', 'Radiant Rupture', 'The impact explodes after 0.8s: 35% damage within 3.5m.', { land: (x, at) => x.later(0.8, () => x.burst(at, 3.5, x.blow * 0.35)) }),
      S('blinding', 'Blinding Ray', 'The target misses a third of its attacks for 6s.', { hit: (x, m) => x.set(m, 'blindT', 6) }),
      S('execution', 'Solar Execution', '50% more damage to enemies burning or hit by your fire spells in the last 8s.', { bonus: (x, m) => burning(m) ? 0.5 : 0 }),
    ],
    fireblast: [
      S('flashpoint', 'Flashpoint', 'Burns on the target deal 125% of what is left at once. With none, 38% if a fire spell hit it in the last 8s.', { hit: (x, m, done, was) => { const left = m.burnT > 0 ? m.burnDps * m.burnT : was.singed ? x.blow * 0.3 : 0; if (left && m.hp > 0) { m.burnT = 0; m.singedT = 0; x.raw(m, left * 1.25); } } }),
      S('backdraft', 'Backdraft', 'Shoves enemies within 3m of the target back 4m.', { land: (x, at) => { for (const m of x.foes(at, 3)) x.shove(m, x.p, m, 4); } }),
      S('cauterise', 'Cauterise', 'Hitting a burning enemy heals you 8% of your health.', { hit: (x, m, done, was) => { if (was.burnt) x.heal(x.me, x.maxHp * 0.08); } }),
      S('infernal', 'Infernal Speed', 'A critical hit cuts its remaining wait by 75%.', { hit: x => { if (x.crit) x.refund(0.25); } }),
      S('wild', 'Wild Combustion', 'Burns for 40% over 10s, and bursts: others within 6m burn for 50%.', { hit: (x, m) => { x.burn(m, x.blow * 0.4, 4); x.ring(m, 6); for (const o of x.foes(m, 6)) if (o !== m) x.burn(o, x.blow * 0.5, 4); } }),
    ],
    barrier: [
      S('reflection', 'Glacial Reflection', 'Throws back 40% of the damage the shield soaks.', { ally: (x, a) => x.ward(a, { reflect: 0.4 }) }),
      S('core', 'Frozen Core', 'When it breaks, freezes enemies within 4m for 2.5s.', { ally: (x, a) => x.ward(a, { broken: () => { for (const m of x.foes(a.p, 4)) x.freeze(m, 2.5); } }) }),
      S('prison', 'Ice Prison', 'When it ends or breaks, slows enemies within 6m by 45% for 4s.', { ally: (x, a) => x.ward(a, { end: () => { x.ring(a.p, 6); for (const m of x.foes(a.p, 6)) x.slow(m, 4); } }) }),
      S('permafrost', 'Permafrost', 'Grows 5% of its size each second for 8s while you stand still.', { ally: (x, a, n) => x.during(8, () => { if (!a.p.dir && a.p.shield > 0) a.p.shield += n * 0.05; }, 1) }),
      S('renewal', 'Cold Renewal', 'Gives back 15% of your mana when it breaks.', { ally: (x, a) => x.ward(a, { broken: () => x.mana(15) }) }),
    ],
    missiles: [
      S('focused', 'Focused Barrage', '30% more damage if no other enemy is within 5m of the target.', { bonus: (x, m) => x.foes(m, 5).length < 2 ? 0.3 : 0 }),
      S('cascade', 'Mana Cascade', 'Your next spell costs 50% less mana.', { hit: x => { x.p.discount = 0.5; } }),
      S('pursuit', 'Arcane Pursuit', 'A kill sends a missile to another enemy within 10m for 80% damage.', { hit: (x, m) => { if (m.hp <= 0) { const o = x.others(m, 10, 1)[0]; if (o) x.bolt(m, o, 0.25, () => x.dmg(o, x.blow * 0.8)); } } }),
      S('disruption', 'Disruption', "Delays the target's next attack by 2s.", { hit: (x, m) => { if (!x.d.stunned) { x.d.stunned = true; x.stagger(m, 2); } } }),
      S('volley', 'Overwhelming Volley', 'One more missile 0.5s later for 70% damage.', { land: x => { const m = x.foe; if (m) x.later(0.5, () => { if (m.hp > 0) x.bolt(x.p, m, 0.25, () => x.dmg(m, x.blow * 0.7)); }); } }),
    ],
    barrage: [
      S('compressed', 'Compressed Energy', '50% more damage, but 50% longer cooldown.', { bonus: () => 0.5 }, { cdMult: 1.5 }),
      S('scatter', 'Arcane Scatter', 'Also hits 3 other enemies within 8m for 45% damage.', { land: (x, at) => { for (const m of x.others(at, 8, 3)) x.bolt(x.p, m, 0.25, () => x.dmg(m, x.blow * 0.45)); } }),
      S('detonation', 'Mana Detonation', 'Spends 10% more of your mana: a blast of 35% damage within 2.5m.', { cast: x => x.d.fed = x.spend(x.maxMana * 0.1), bonus: () => 0, land: (x, at) => x.later(0.1, () => { if (x.d.fed) x.burst(at, 2.5, x.blow * 0.35); }) }),
      S('disintegrate', 'Disintegrating Force', 'The target takes 15% more damage for 5s.', { hit: (x, m) => x.set(m, 'sunderT', 5) }),
      S('resonant', 'Resonant Barrage', '20% more damage for each volley already on the enemy, up to 60%. Resets after 12s.', { bonus: (x, m) => Math.min(3, x.stacked(m, 'reson')) * 0.2, hit: (x, m) => x.stack(m, 'reson', 12) }),
    ],
    pyro: [
      S('core', 'Superheated Core', 'Up to 50% more damage the farther the target is, full at 20m.', { bonus: (x, m) => Math.min(0.5, x.gap(m) / 40) }),
      S('ashen', 'Ashen Explosion', 'If it kills, the target explodes: 35% damage within 4m.', { hit: (x, m) => { if (m.hp <= 0) x.later(0.1, () => x.burst(m, 4, x.blow * 0.35)); } }),
      S('volcanic', 'Volcanic Impact', 'Leaves 3m molten ground for 5s: slows, 60% of your power each second.', { land: (x, at) => x.patch(at, 3, 5, 0.5, m => { x.slow(m, 1); x.dmg(m, x.power * 0.3); }) }),
      S('engine', 'Combustion Engine', '25% more damage per harmful effect on the target, then burns it for 25% over 10s.', { bonus: (x, m) => x.afflictions(m) * 0.25, hit: (x, m) => x.burn(m, x.blow * 0.25, 5) }),
      S('rebirth', 'Phoenix Rebirth', 'A kill makes your next Fire spell deal 50% more.', { hit: (x, m) => { if (m.hp <= 0) x.empower('fire', 0.5); } }),
    ],
    frostwave: [
      S('ground', 'Frozen Ground', 'Leaves frozen ground for 5s that slows by 45%.', { cast: x => x.patch(x.p, x.radius, 5, 0.5, m => x.slow(m, 1)) }),
      S('absolute', 'Absolute Chill', 'Enemies hit attack 35% slower for 6s.', { hit: (x, m) => x.set(m, 'sluggishT', 6) }),
      S('pulse', 'Glacial Pulse', 'A second wave after 0.6s, 2.5m wider, for 60% damage and a 3s slow.', { cast: x => x.later(0.6, () => x.burst(x.p, x.radius + 2.5, x.blow * 0.6, m => x.slow(m, 3))) }),
      S('protection', "Winter's Protection", 'Shield of 6% of your health per enemy hit, up to 40%, for 8s.', { land: (x, at, hits) => { if (hits.length) x.shield(x.me, x.maxHp * Math.min(0.4, hits.length * 0.06)); } }),
      S('shattering', 'Shattering Cold', '80% more damage to enemies your Frostbolt hit in the last 8s.', { bonus: (x, m) => m.boltedT > 0 ? 0.8 : 0 }),
    ],
    icelance: [
      S('shatterpoint', 'Shatterpoint', 'Against frozen enemies: 25% more damage and 50% more critical damage.', { bonus: (x, m) => { if (!(m.freezeT > 0)) return 0; x.set(m, 'glacialT', 2); return 0.25; } }),
      S('glacial', 'Glacial Execution', 'Kills ordinary enemies left below 15% health.', { hit: (x, m) => { if (m.hp > 0 && !big(m) && low(m, 0.15)) x.raw(m, m.hp); } }),
      S('breaker', 'Icebreaker', 'Breaks a freeze for an extra 120% damage.', { hit: (x, m, done, was) => { if (was.frozen && m.hp > 0) { m.freezeT = 0; x.dmg(m, x.blow * 1.2); } } }),
      S('winter', 'Piercing Winter', 'Against a slowed or frozen enemy, also deals 80% to enemies in a 10m line behind it.', { hit: (x, m, done, was) => { if (was.chilled) for (const o of x.line(m, x.beyond(m, 10), 1.2)) if (o !== m) x.dmg(o, x.blow * 0.8); } }),
      S('crystal', 'Crystal Spear', 'Leaves a crystal that explodes after 3s: 55% damage within 3.5m.', { hit: (x, m) => x.later(3, () => x.burst(m, 3.5, x.blow * 0.55)) }),
    ],
    blink: [
      S('afterimage', 'Afterimage', 'Pulls enemies within 7m of where you were 4m in, delays them 2s and blocks the next blow within 8s.', { cast: x => { x.buff(x.me, 'image', 8, { nullify: 1 }); x.ring(x.from, 3); for (const m of x.foes(x.from, 7)) { x.drag(m, x.from, 4); x.stagger(m, 2); } } }),
      S('froststep', 'Froststep', 'Freezes enemies you pass through for 2.5s.', { cast: x => { for (const m of x.line(x.from, x.p, 2)) x.freeze(m, 2.5); } }),
      S('displacement', 'Arcane Displacement', 'Your next spell costs 50% less mana.', { cast: x => { x.p.discount = 0.5; } }),
      S('escape', 'Dimensional Escape', 'Breaks roots and slows and keeps them off for 3s.', { cast: x => { x.unbind(x.me); x.buff(x.me, 'escape', 3, { steady: 100 }); } }),
      S('rift', 'Unstable Rift', 'Explosions where you leave and land: 85% of your power within 4m.', { cast: x => { for (const at of [x.from, { x: x.p.x, z: x.p.z }]) x.burst(at, 4, x.power * 0.85); } }),
    ],
    blizzard: [
      S('whiteout', 'Whiteout', 'Enemies hit miss a third of their attacks for 2s.', { hit: (x, m) => x.set(m, 'blindT', 2) }),
      S('wasteland', 'Frozen Wasteland', 'Enemies it kills leave ice: 150% of your power within 3.5m after 0.8s, slowing 3s.', { hit: (x, m) => { if (m.hp <= 0) x.later(0.8, () => x.burst(m, 3.5, x.power * 1.5, o => x.slow(o, 3))); } }),
      S('pressure', 'Glacial Pressure', '10% more damage for each earlier pulse on the enemy, up to 80%.', { bonus: (x, m) => Math.min(8, x.stacked(m, 'press')) * 0.1, hit: (x, m) => x.stack(m, 'press', 1.5) }),
      S('icebound', 'Icebound', '50% more damage to champions, bosses and special foes.', { bonus: (x, m) => big(m) ? 0.5 : 0 }),
      S('snowblind', 'Snowblind', 'Enemies hit miss a third of attacks and attack 35% slower for 6s.', { hit: (x, m) => { x.set(m, 'blindT', 6); x.set(m, 'sluggishT', 6); } }),
    ],
    orb: [
      S('shards', 'Orbiting Shards', 'Each pulse also throws shards at 3 enemies up to 4m outside it, each for a pulse of damage.', { land: (x, at) => { for (const m of x.foes(at, x.radius + 4).filter(o => !near(o, at, x.wide(x.radius))).slice(0, 3)) x.bolt(at, m, 0.2, () => x.dmg(m, x.blow * x.sk.orb.share)); } }),
      S('collapse', 'Glacial Collapse', 'Explodes when it runs out, for 20 times a pulse of damage.', { end: (x, at) => x.burst(at, x.radius, x.blow * 3.5) }),
      S('aura', 'Frostbite Aura', 'Enemies within 2m beyond the orb are slowed 45% and attack 35% slower for 2s.', { land: (x, at) => { for (const m of x.foes(at, x.radius + 2)) { x.slow(m, 2); x.set(m, 'sluggishT', 2); } } }),
      S('growth', 'Crystal Growth', '5% more damage for each hit it has made, up to 100%.', { bonus: x => Math.min(20, x.d.grown || 0) * 0.05, hit: x => { x.d.grown = (x.d.grown || 0) + 1; } }),
      S('core', 'Shatter Core', 'A last burst: 8 times a pulse, or 23 times on slowed or frozen enemies.', { end: (x, at) => { x.ring(at, x.radius); for (const m of x.foes(at, x.radius)) x.dmg(m, x.blow * (m.freezeT > 0 || m.slowT > 0 ? 4.2 : 1.4)); } }),
    ],
    nova: [
      S('heatwave', 'Heatwave', 'The ring is 3m wider.', {}, { radiusAdd: 3 }),
      S('heart', 'Blazing Heart', '5% more power for each enemy hit, up to 40%, for 8s.', { land: (x, at, hits) => { if (hits.length) x.buff(x.me, 'blazing', 8, { power: Math.min(40, hits.length * 5) }); } }),
      S('brand', 'Firebrand', 'Your next Fire spell deals 30% more.', { land: (x, at, hits) => { if (hits.length) x.empower('fire', 0.3); } }),
      S('molten', 'Molten Blood', 'Burns for 30% over 10s. Striking a burning enemy gives back 2% mana.', { hit: (x, m, done, was) => { if (was.burnt) x.mana(2); x.burn(m, x.blow * 0.3, 4); } }),
      S('infernal', 'Infernal Ring', 'A second ring after 0.7s, 60% as wide, for 70% damage.', { cast: x => x.later(0.7, () => x.burst(x.p, x.radius * 0.6, x.blow * 0.7)) }),
    ],
    meteor: [
      S('descent', 'Meteoric Descent', 'Lands 0.9s later and deals 50% more damage.', { bonus: () => 0.5 }, { fallAdd: 0.9 }),
      S('fragments', 'Molten Fragments', 'Throws fragments at 8 enemies up to 5m outside the crater for 50% damage.', { land: (x, at) => { for (const m of x.foes(at, x.radius + 5).filter(o => !near(o, at, x.wide(x.radius))).slice(0, 8)) x.bolt(at, m, 0.3, () => x.dmg(m, x.blow * 0.5)); } }),
      S('cataclysm', 'Cataclysm', 'The crater explodes 1.5s later for 50% damage.', { land: (x, at) => x.later(1.5, () => x.burst(at, x.radius, x.blow * 0.5)) }),
      S('gravity', 'Gravity Collapse', 'Drags enemies within 5m of the crater up to 7m towards the impact.', { cast: x => { for (const m of x.foes(x.spot, x.radius + 5)) x.drag(m, x.spot, 7); } }),
      S('extinction', 'Extinction', '60% more damage to enemies burning or hit by your fire spells in the last 8s.', { bonus: (x, m) => burning(m) ? 0.6 : 0 }),
    ],
    explosion: [
      S('implosion', 'Arcane Implosion', 'Pulls enemies within 4m outside it 6m in first. Then 28% more within 3m.', { before: x => { for (const m of x.foes(x.p, x.radius + 4)) x.drag(m, x.p, 6); }, cast: x => { x.later(0.3, () => x.burst(x.p, 3, x.blow * 0.28)); } }),
      S('detonation', 'Mana Detonation', 'Up to 80% more damage the less mana you have.', { bonus: x => (1 - x.p.mana / x.maxMana) * 0.8 }),
      S('shatter', 'Dimensional Shatter', 'Enemies hit take 15% more damage for 6s.', { hit: (x, m) => x.set(m, 'sunderT', 6) }),
      S('afterimage', 'Arcane Afterimage', 'A second explosion after 1s, 70% as wide, for 40% damage.', { cast: x => x.later(1, () => x.burst(x.p, x.radius * 0.7, x.blow * 0.4)) }),
      S('field', 'Unstable Field', 'Leaves a field for 5s dealing 35% of your power every 0.7s. One at a time.', { cast: x => x.patch(x.p, x.radius, 5, 0.7, m => x.dmg(m, x.power * 0.35), 'field') }),
    ],
    frostnova: [
      S('stillness', 'Absolute Stillness', 'Frozen enemies take 15% more damage from everyone for 4s.', { hit: (x, m) => x.set(m, 'sunderT', 4) }),
      S('prison', 'Glacial Prison', 'Freezes for 12s instead of 4s, until something hurts them.', { hit: (x, m) => { if (m.deadT > 0) return; m.freezeT = 12; m.prison = true; } }),
      S('revenge', "Winter's Revenge", 'As they thaw they explode: 280% damage within 3m.', { hit: (x, m) => { let done = false; x.during(13, () => { if (done || m.freezeT > 0) return; done = true; if (m.hp > 0) x.burst(m, 3, x.blow * 2.8); }, 0.25); } }),
      S('soul', 'Icebound Soul', 'Shield of 7% of your health per enemy frozen, up to 40%, for 8s.', { land: (x, at, hits) => { if (hits.length) x.shield(x.me, x.maxHp * Math.min(0.4, hits.length * 0.07)); } }),
      S('time', 'Frozen Time', '60% haste for 4s, so spells cast then recharge faster.', { land: (x, at, hits) => { if (hits.length) x.buff(x.me, 'frozentime', 4, { haste: 60 }); } }),
    ],
    firestorm: [
      S('rain', 'Infernal Rain', '1.5m smaller, but a second volley follows after 0.6s for 80% damage.', {}, { radiusAdd: -1.5, echo: 0.8 }),
      S('ashfall', 'Ashfall', 'Burns enemies, then flares 4 times for 10% damage, rising to 22% on burning enemies.', { hit: (x, m) => { x.set(m, 'noHealT', 4); x.set(m, 'condemnT', 4); } }),
      S('devourer', 'Flame Devourer', 'For 3s, draws enemies up to 7m towards the middle.', { hit: (x, m) => x.burn(m, x.power * 0.4, 3),
        land: (x, at) => { let n = 0; x.during(2, () => { n++; x.ring(at, x.radius); for (const m of x.foes(at, x.radius)) x.dmg(m, x.blow * 0.1 * (m.burnT > 0 ? 1 + n * 0.3 : 1)); }); } }),
      S('cyclone', 'Fire Cyclone', 'Leaves fire for 5s dealing 50% of your power each second.', { land: (x, at) => x.during(3, () => { for (const m of x.foes(at, x.radius + 3)) x.drag(m, at, 0.6); }, 0.25) }),
      S('scorched', 'Scorched Earth', 'Enemies hit cannot be healed and take 8% more damage for 4s.', { land: (x, at) => x.patch(at, x.radius, 5, 0.5, m => x.dmg(m, x.power * 0.25)) }),
    ],
    surge: [
      S('reality', 'Reality Break', '50% more damage to champions, bosses, special foes and shelled or shielded enemies.', { bonus: (x, m) => big(m) || m.shell > 0 ? 0.5 : 0 }),
      S('cataclysm', 'Mana Cataclysm', 'Spends all your mana: up to 100% more damage, by how much you had.', { cast: x => { x.d.fed = x.spend(x.p.mana) / x.maxMana; }, land: x => x.later(0.05, () => { const m = x.foe; if (m && m.hp > 0) x.dmg(m, x.blow * x.d.fed); }) }),
      S('execution', 'Arcane Execution', '60% more damage to enemies below 50% health.', { bonus: (x, m) => low(m, 0.5) ? 0.6 : 0 }),
      S('rupture', 'Dimensional Rupture', 'A second explosion after 0.6s: 35% damage within 4m.', { land: (x, at) => x.later(0.6, () => x.burst(at, 4, x.blow * 0.35)) }),
      S('absolute', 'Absolute Power', 'Your next Arcane spell deals 40% more.', { cast: x => x.empower('arcane', 0.4) }),
    ],
  };

  for (const cls of Object.values(CLASSES)) for (const sk of cls.skills) if (LIST[sk.id]) sk.subs = LIST[sk.id];
}
