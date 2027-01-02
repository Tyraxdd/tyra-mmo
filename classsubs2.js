// The sub-talents of the other classes, in the same shape as classsubs.js (which explains the hooks). Rules only.
'use strict';

{
  const S = (id, name, desc, hooks = {}, mods = {}) => ({ id, name, desc, mods, hooks });
  const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const big = m => !!(m.def.boss || m.champion || m.rare);
  const low = (m, share) => m.hp < m.maxHp * share;
  const held = m => m.freezeT > 0 || m.rootT > 0;
  const once = (x, key = 'once') => !x.d[key] && (x.d[key] = true);
  const missing = x => Math.max(0, 1 - x.p.hp / x.maxHp);
  const behind = (x, m) => Math.cos(Math.atan2(x.p.x - m.x, x.p.z - m.z) - (m.face || 0)) < -0.2;
  const alone = (x, m) => x.foes(m, 5).length < 2;

  // ---- pieces many spells share ----
  // (`once` takes the sub-talent's own id: two of them on one spell must not use up each other's turn)
  // bounce: visibly hops from one enemy to the next
  const bounce = (id, name, desc) => S(id, name, desc, { land: (x, at) => {
    if (!once(x, id)) return;
    const seen = x.foes(at, 0.6);
    if (x.foe) seen.push(x.foe);
    // `hopping` and `hopEnd` tell a returning weapon to wait, and where to come back from
    const hop = (from, left, share) => {
      const next = x.foes(from, 8).filter(m => !seen.includes(m)).sort((a, b) => gap(from, a) - gap(from, b))[0];
      x.d.hopping = !!next;
      if (!next) return;
      seen.push(next);
      x.bolt(from, next, 0.22, () => {
        x.dmg(next, x.blow * share); x.afflict(next);
        x.d.hopEnd = next; x.d.hopPrev = from;
        if (left > 1) hop(next, left - 1, share * BOUNCE_KEEPS); else x.d.hopping = false;
      });
    };
    hop(x.foe || at, BOUNCES, BOUNCE_KEEPS);
  } });
  const second = (id, name, share, desc) =>
    S(id, name, desc, { land: (x, at) => { if (once(x, id)) x.later(0.35, () => { for (const m of x.foes(at, x.sk.kind === 'aoe' ? x.radius : 0.8)) x.dmg(m, x.blow * share); x.ring(at, x.sk.kind === 'aoe' ? x.radius : 1.2); }); } });
  const explode = (id, name, desc, share = 0.35, r = 3.5) => S(id, name, desc, { land: (x, at) => x.later(0.05, () => x.burst(at, r, x.blow * share)) });
  const OVERSHOOT = 3.5;     // metres
  // back: flies home once it has finished bouncing, from wherever the last bounce took it
  const back = (id, name, desc) => S(id, name, desc, { land: (x, at) => x.later(0.15, function home() {
    if (x.d.hopping) return x.later(0.05, home);
    const from = (x.id === 'knife' && (x.d.hopEnd || x.foe)) || x.d.hopEnd || at;     // the knife's last target, wherever it is now
    const fly = (start, last) => {
      x.bolt(start, x.p, 0.35);
      const hits = x.line(start, x.p, 1);
      if (last && !(last.deadT > 0) && !hits.includes(last)) hits.push(last);     // the way home always takes in the last target
      for (const m of hits) x.dmg(m, x.blow * 0.6);
    };
    if (x.id !== 'knife') return fly(from);
    // the knife carries on a little way past, the way it was going, before it turns for home
    const before = x.d.hopPrev || x.from, dx = from.x - before.x, dz = from.z - before.z, far = Math.hypot(dx, dz) || 1;
    const past = { x: from.x + dx / far * OVERSHOOT, z: from.z + dz / far * OVERSHOOT, past: true };
    x.bolt(from, past, 0.18, () => x.bolt(past, { x: from.x, z: from.z, past: true }, 0.14, () => fly(from, from.def ? from : null)));
  }) });
  const passes = (id, name, desc, fade = 0) => S(id, name, desc, fade ? { bonus: x => -Math.min(0.5, (x.d.passed || 0) * fade), hit: x => { x.d.passed = (x.d.passed || 0) + 1; } } : {}, { pierce: true });
  const bleed = (id, name, desc, share = 0.5) => S(id, name, desc, { hit: (x, m) => x.bleedFoe(m, x.blow * share) });
  const venom = (id, name, desc, share = 0.18) => S(id, name, desc, { hit: (x, m) => x.poison(m, x.power * share) });
  const slowed = (id, name, desc, secs = 4) => S(id, name, desc, { hit: (x, m) => x.slow(m, secs) });
  const pinned = (id, name, desc, secs = 2) => S(id, name, desc, { hit: (x, m) => x.root(m, secs) });
  const mark = (id, name, key, secs, desc, mods) => S(id, name, desc, { hit: (x, m) => x.set(m, key, secs) }, mods);
  const interrupt = (id, name, desc, secs = 2.5) => S(id, name, desc, { hit: (x, m) => x.stagger(m, secs) });
  const inward = (id, name, desc, far = 3) => S(id, name, desc, { hit: (x, m) => x.drag(m, x.sk.atTarget || x.sk.trap ? x.spot : x.p, far) });
  const feed = (id, name, desc, share) => S(id, name, desc, { hit: (x, m, done) => x.heal(x.me, done * share) });
  const mendWeak = (id, name, desc, share) => S(id, name, desc, { hit: (x, m, done) => { const a = x.neediest(); if (a && done) x.heal(a, done * share); } });
  const executes = (id, name, desc, under, more) => S(id, name, desc, { bonus: (x, m) => low(m, under) ? more : 0 });
  const trail = (id, name, desc, share = 0.35) => S(id, name, desc, { land: (x, at) => { if (once(x, id)) x.trail(x.from, at, 1.3, 4, x.power * share); } });
  const ground = (id, name, desc, tick, secs = 4, grow = 0) => S(id, name, desc, { land: (x, at) => { if (x.sk.trap || once(x, id)) x.patch(at, Math.max(2.5, x.radius || 2.5) + grow, secs, 0.5, m => tick(x, m)); } });   // each trap leaves its own
  const burnGround = (id, name, desc) => ground(id, name, desc, (x, m) => { x.dmg(m, x.power * 0.25); x.burn(m, x.power * 0.3, 2); });
  const shockwave = (id, name, desc, wait, share, wider = 0) => S(id, name, desc, { land: (x, at) => { if (once(x, id)) x.later(wait, () => x.burst(at, Math.max(3, x.radius || 0) + wider, x.blow * share)); } });
  const line = (id, name, desc) => S(id, name, desc, { land: (x, at) => { if (!once(x, id)) return; const far = x.beyond(x.foe || at, 7), to = { x: far.x, z: far.z };
    for (let i = 1; i <= 4; i++) x.later(i * 0.1, () => x.ring({ x: x.p.x + (to.x - x.p.x) * i / 4, z: x.p.z + (to.z - x.p.z) * i / 4 }, 1.2));
    for (const m of x.line(x.p, to, 1.4)) x.dmg(m, x.blow * 0.5); } });
  const splits = (id, name, desc, n = 2, share = 0.35) => S(id, name, desc, { land: (x, at) => { if (once(x, id)) for (const m of x.others(at, 9, n)) x.bolt(at, m, 0.25, () => x.dmg(m, x.blow * share)); } });
  const stacking = (id, name, desc, per, most) => S(id, name, desc, { bonus: (x, m) => Math.min(most, x.stacked(m, 'combo')) * per, hit: (x, m) => x.stack(m, 'combo', 12) });
  const killsReady = (id, name, desc, share = 0) => S(id, name, desc, { hit: (x, m) => x.onKill(m, () => x.refund(share)) });
  const perFoe = (id, name, desc, tag, secs, stat, each, most) => S(id, name, desc, { land: (x, at, hits) => { if (hits.length) x.buff(x.me, tag, secs, { [stat]: Math.min(most, each * hits.length) }); } });
  const shieldFor = (id, name, desc, each) => S(id, name, desc, { land: (x, at, hits) => { if (hits.length) x.shield(x.me, Math.max(x.p.shield, 0) + x.maxHp * Math.min(0.35, hits.length * each)); } });
  const deathBlast = (id, name, desc, marked = () => true, share = 0.55, secs = 8) => S(id, name, desc, { hit: (x, m) => { if (marked(x, m)) x.onDeath(m, x.id + id, () => x.burst(m, 3.5, x.blow * share), secs); } });
  const onSelf = (id, name, desc, tag, secs, mods) => S(id, name, desc, { cast: x => x.buff(x.me, tag, secs, { ...mods }) });
  const wave = (id, name, desc, on) => S(id, name, desc, { cast: x => { for (const a of x.friends()) on(x, a); } });
  const allies = (id, name, desc, tag, secs, mods) => S(id, name, desc, { ally: (x, a) => x.buff(a, tag, secs, { ...mods }) });
  const heals = (id, name, desc, fn) => S(id, name, desc, { heals: fn });
  const ally = (id, name, desc, fn) => S(id, name, desc, { ally: fn });
  const chain = (id, name, share, desc) => ally(id, name, desc, (x, a, n) => { const b = x.neediest(a) || x.me; x.bolt(a.p, b.p, 0.25, () => x.heal(b, n * share)); });
  const overheal = (id, name, desc) => ally(id, name, desc, (x, a) => { if (x.over > 0) { const more = Math.min(30, x.over / a.stats().maxHp * 100); x.buff(a, 'overflow', 12, { hp: more }); a.p.hp += a.stats().maxHp * more / (100 + more); } });
  const ward = (id, name, desc, make) => ally(id, name, desc, (x, a, n) => x.ward(a, make(x, a, n)));
  const twin = (id, name, desc) => S(id, name, desc, {}, { twin: true });

  const LIST = {
    // ------------------------------------------------------------------ priest
    smite: [
      bounce('chain', 'Chain Light', 'Bounces to up to 5 more enemies within 8m. Each bounce does 25% less than the one before.'),
      interrupt('rebuke', 'Divine Rebuke', "Delays the target's next attack by 2.5s."),
      mendWeak('atonement', 'Atonement', 'Heals your most hurt ally for 50% of the damage.', 0.5),
      S('wound', 'Consecrated Wound', 'Bleeds holy damage: 50% over 3s, stacking without limit.', { hit: (x, m) => x.bleedFoe(m, x.blow * 0.5) }),
      S('reach', "Judgement's Reach", '40% more damage to enemies that are attacking.', { bonus: (x, m) => m.angry ? 0.4 : 0 }),
    ],
    holyfire: [
      deathBlast('detonation', 'Holy Detonation', 'If it dies within 8s it explodes: 55% damage within 3.5m.'),
      S('purify', 'Purifying Fire', '10% more damage, strips shells and shields, and stops healing for 6s.', { bonus: (x, m) => { x.purge(m); return 0.1; }, hit: (x, m) => x.set(m, 'noHealT', 6) }),
      S('beacon', 'Beacon Flame', 'Your next heal is 40% stronger.', { cast: x => x.nextHeal(0.4) }),
      S('conviction', 'Flame of Conviction', '20% more damage for each other ally within 30m, up to 60%.', { bonus: x => Math.min(3, x.friends().filter(a => a !== x.me).length) * 0.2 }),
      trail('embers', 'Lingering Embers', 'Leaves a trail to the target dealing 35% of your power each second for 4s.'),
    ],
    mend: [
      chain('chain', 'Prayer Chain', 0.6, 'Also heals a second hurt ally for 60% (you, if you are alone).'),
      ally('cleanse', 'Cleansing Prayer', 'Frees from roots and slows and keeps them off for 4s.', (x, a) => { x.unbind(a); x.buff(a, 'cleanse', 4, { steady: 100 }); }),
      allies('protect', 'Protective Prayer', 'The healed one takes 25% less damage for 5s.', 'protect', 5, { guard: 25 }),
      S('link', 'Life Link', 'Every second cast also heals a second ally for 50%.', { ally: (x, a, n) => { x.p.linked = !x.p.linked; const b = x.p.linked ? null : x.neediest(a) || x.me; if (b) x.heal(b, n * 0.5); } }),
      heals('desperate', 'Desperate Faith', 'Heals 50% more on a target below 25% health.', (x, a) => a.p.hp < a.stats().maxHp * 0.25 ? 1.5 : 1),
    ],
    aegis: [
      ward('reprisal', 'Reprisal', 'When it breaks, deals 150% of your power within 4m.', (x, a) => ({ broken: () => x.burst(a.p, 4, x.power * 1.5) })),
      allies('shelter', 'Holy Shelter', 'Boss moves and hazards hurt 35% less for 8s.', 'shelter', 8, { critres: 35 }),
      allies('sanctuary', 'Sanctuary', 'Roots and slows last 75% shorter for 8s.', 'sanct', 8, { steady: 75 }),
      ward('lasting', 'Lasting Aegis', 'When it ends or breaks, a third of it returns for 6s.', (x, a, n) => ({ end: () => x.later(0, () => x.shield(a, n / 3, 6)) })),
      allies('intercept', 'Divine Intercept', 'Blocks the next attack completely, within 8s.', 'intercept', 8, { nullify: 1 }),
    ],
    fortitude: [
      allies('unbreakable', 'Unbreakable Faith', 'Each ally survives one killing blow within 60s.', 'unbreak', 60, { lethal: 1 }),
      ally('surge', 'Vitality Surge', 'Allies below 50% health get 15% more maximum health for 30s.', (x, a) => { if (a.p.hp < a.stats().maxHp * 0.5) x.buff(a, 'vital', 30, { hp: 15 }); }),
      allies('resolve', 'Shared Resolve', 'The group takes 10% less damage.', 'resolve', 60, { guard: 10 }),
      allies('constitution', 'Blessed Constitution', 'The group receives 20% more healing.', 'constitution', 60, { healed: 20 }),
      ally('resilience', 'Divine Resilience', 'Lasts 25% longer, or twice as long on allies below 50% health.', (x, a) => { const b = a.p.buffs[x.id]; if (b) b.t *= a.p.hp < a.stats().maxHp * 0.5 ? 2 : 1.25; }),
    ],
    wellspring: [
      ally('overflowing', 'Overflowing Spring', 'Each ally also gets a shield of 150% of your healing power for 12s.', (x, a) => x.shield(a, x.st().healing * 1.5, 12)),
      allies('deep', 'Deep Reserves', 'Each ally also regains 1% of their mana each second.', 'deep', 60, { mpre: 1 }),
      ally('link', 'Mana Link', 'Each ally gets 20% of their mana at once.', (x, a) => x.giveMana(a, 20)),
      allies('still', 'Still Waters', 'Roots and slows last 50% shorter.', 'still', 60, { steady: 50 }),
      ally('current', 'Arcane Current', "When it ends, each ally's next spell is free.", (x, a) => { const b = a.p.buffs[x.id]; if (b) b.end = () => { a.p.free = true; }; }),
    ],
    renew: [
      S('urgent', 'Urgent Grace', 'The first heal is doubled, but nothing heals over time.', { heals: () => 2, ally: (x, a) => x.later(0, () => { a.p.hot = null; }) }),
      ally('purity', 'Prayer of Purity', 'Frees the target from roots and slows.', (x, a) => x.unbind(a)),
      ally('sheltering', 'Sheltering Word', 'Also grants a shield of 60% of the first heal for 8s.', (x, a, n) => x.shield(a, n * 0.6)),
      ally('continuance', 'Faithful Continuance', 'For 6s, every 1.5s below 60% health heals 15% of the first heal.', (x, a, n) => x.during(6, () => { if (a.p.hp < a.stats().maxHp * 0.6) x.heal(a, n * 0.15); }, 1.5)),
      ally('burden', 'Shared Burden', 'You take 25% of their damage for 6s. On yourself: 15% less damage.', (x, a) => { if (a !== x.me) x.buff(a, 'burden', 6, { redirect: 25 }, x.me); else x.buff(a, 'burden', 6, { guard: 15 }); }),
    ],
    sunspear: [
      passes('solar', 'Solar Pierce', 'Passes through, losing 15% damage per enemy passed, down to 50%.', 0.15),
      bounce('radiant', 'Radiant Bounce', 'Bounces to up to 5 more enemies within 8m. Each bounce does 25% less than the one before.'),
      S('judgement', 'Judgement Ray', '80% more damage to enemies winding up or within 0.6s of attacking.', { bonus: (x, m) => x.casting(m) || (m.attackT > 0 && m.attackT <= 0.6) ? 0.8 : 0 }),
      mendWeak('gift', "Sun's Gift", 'Heals your most hurt ally for 35% of the damage.', 0.35),
      mark('blind', 'Blinding Point', 'blindT', 5, 'The target misses a third of its attacks for 5s.'),
    ],
    penance: [
      bounce('wandering', 'Wandering Judgement', 'Bounces to up to 5 more enemies within 8m. Each bounce does 25% less than the one before.'),
      S('threefold', 'Threefold Sin', 'One more bolt 0.3s later for 70% damage.', { land: x => { if (once(x, 'threefold')) x.later(0.3, () => { const m = x.foe; if (m && m.hp > 0) x.bolt(x.p, m, 0.25, () => x.dmg(m, x.blow * 0.7)); }); } }),
      stacking('confession', 'Confession', '20% more damage for each Penitence already on the enemy, up to 60%. Resets after 12s.', 0.2, 3),
      S('merciful', 'Merciful Judgement', 'Hitting an enemy below 50% health heals an ally for 60% of the damage.', { hit: (x, m, done) => { const a = x.neediest(); if (a && low(m, 0.5)) x.heal(a, done * 0.6); } }),
      interrupt('silencing', 'Silencing Verdict', "Delays the target's next attack by 2.5s."),
    ],
    holynova: [
      S('halo', 'Halo', 'Leaves a ring for 6s that heals 35% of your healing power every 1.5s within 5m.', { cast: x => x.only('halo', 6, () => { x.ring(x.p, 3.5); for (const a of x.friends()) if (gap(a.p, x.p) < 5) x.heal(a, x.st().healing * 0.35); }, 1.5) }),
      mark('retribution', 'Retribution', 'weakT', 6, 'Enemies hit deal 25% less damage for 6s.'),
      S('balance', 'Divine Balance', 'Each of 4 pulses heals your group 10% of your healing power per enemy hit, up to 6.', { land: (x, at, hits) => { if (hits.length) for (const a of x.friends()) x.heal(a, x.st().healing * 0.1 * Math.min(6, hits.length)); } }),     // once for each of its four pulses
      mark('flare', 'Solar Flare', 'blindT', 4, 'Enemies hit miss a third of their attacks for 4s.'),
      shockwave('afterglow', 'Afterglow', 'A 4m pulse follows after 0.6s, twice as strong as one pulse.', 0.6, 0.6, -1),
    ],
    inspire: [
      allies('hymn', 'Battle Hymn', 'The group has 10% more crit chance.', 'battlehymn', 20, { crit: 10 }),
      allies('unshaken', 'Unshaken', 'Roots and slows last 75% shorter.', 'unshaken', 20, { steady: 75 }),
      allies('rhythm', 'Shared Rhythm', 'Your group runs 20% faster for 8s.', 'rhythm', 8, { speed: 20 }),
      ally('clear', 'Clear Mind', 'Every waiting spell recharges 20% sooner.', (x, a) => x.hasten(a, 0.2)),
      ally('lasting', 'Lasting Inspiration', 'When it ends, 5% power and 5% haste stay for 10s.', (x, a) => { const b = a.p.buffs[x.id]; if (b) b.end = () => x.buff(a, 'echoed', 10, { power: 5, haste: 5 }); }),
    ],
    bloom: [
      S('nightshade', 'Nightshade', 'Poisons for 9% of your power each second. The dying spread 12.5% within 5m.', { hit: (x, m) => { x.poison(m, x.power * 0.18); x.onDeath(m, 'nightshade', () => { x.ring(m, 5); for (const o of x.foes(m, 5)) x.poison(o, x.power * 0.25); }); } }),
      S('pollen', 'Life Pollen', 'Each enemy hit heals your most hurt ally for 35% of your healing power.', { hit: x => { const a = x.neediest(); if (a) x.heal(a, x.st().healing * 0.35); } }),
      ground('overgrowth', 'Overgrowth', 'Leaves brambles for 5s: slows and deals 40% of your power each second.', (x, m) => { x.slow(m, 1); x.dmg(m, x.power * 0.2); }, 5),
      mark('withering', 'Withering Petals', 'noHealT', 8, 'Enemies hit cannot be healed for 8s.'),
      S('full', 'Full Bloom', 'A second bloom after 0.5s for 40% damage, 0.7m wider per enemy hit, up to 4.2m.', { land: (x, at, hits) => { if (hits.length) x.later(0.5, () => x.burst(at, x.radius + Math.min(6, hits.length) * 0.7, x.blow * 0.4)); } }),
    ],
    shackle: [
      S('chains', 'Judgement Chains', "The bound take 25% of each other's damage for 5s.", { land: (x, at, hits) => x.link(hits, 5) }),
      S('penance', 'Penance', 'While frozen, each second for 4s: 25% of your power, and 15% more damage taken.', { hit: (x, m) => x.during(4, () => { if (m.freezeT > 0) { x.set(m, 'sunderT', 1.2); x.dmg(m, x.power * 0.25); } }, 1) }),
      mark('restraint', 'Holy Restraint', 'rootT', 7, 'They cannot move for 7s.'),
      S('mercy', 'Chains of Mercy', 'Heals your group 30% of your healing power each second for 4s.', { land: (x, at, hits) => { if (hits.length) x.during(4, () => { for (const a of x.friends()) x.heal(a, x.st().healing * 0.3); }, 1); } }),
      S('condemning', 'Condemning Light', "After 4s, bursts with 3.5 times the spell's damage.", { land: (x, at) => x.later(4, () => x.burst(at, x.radius, x.blow * 3.5)) }),
    ],
    greatheal: [
      wave('absolution', 'Mass Absolution', 'Frees your whole group from roots and slows.', (x, a) => x.unbind(a)),
      overheal('overflow', 'Divine Overflow', 'Healing past full raises maximum health by up to 30% for 12s.'),
      allies('unbroken', 'Unbroken Prayer', 'The target also heals 3% of health each second for 6s.', 'unbroken', 6, { hpre: 3 }),
      ally('guardian', "Guardian's Grace", 'The healed one takes 30% less damage for 6s.', (x, a) => x.buff(a, 'grace', 6, { guard: 30 })),
      heals('miracle', 'Miracle', 'Heals more the more health is missing, up to double.', (x, a) => 2 - a.p.hp / a.stats().maxHp),
    ],
    sanctuary: [
      wave('circle', 'Sacred Circle', 'Allies within 8m take 25% less damage for 8s.', (x, a) => { if (gap(a.p, x.p) < 8) x.buff(a, 'circle', 8, { guard: 25 }); }),
      ward('thorned', 'Thorned Sanctuary', 'Each blow on the shield deals 90% of your power to the attacker.', x => ({ thorns: x.power * 0.9 })),
      wave('haven', 'Safe Haven', 'Roots and slows on your group last 75% shorter for 8s.', (x, a) => x.buff(a, 'haven', 8, { steady: 75 })),
      ward('rebirth', 'Rebirth', 'What is left of the shield heals when it ends.', (x, a) => ({ end: left => x.heal(a, left) })),
      ally('link', 'Sanctuary Link', 'Your other allies within 30m get a third of the shield.', (x, a, n) => { for (const b of x.friends()) if (b !== a) x.shield(b, n / 3); }),
    ],
    pillar: [
      S('falling', 'Falling Light', 'Each pulse strikes one enemy inside a second time.', { land: (x, at, hits) => { const m = hits[Math.floor(Math.random() * hits.length)]; if (m) { x.ring(m, 1.2); x.dmg(m, x.blow); } } }),
      S('prison', 'Radiant Prison', 'Every third pulse on an enemy roots it for 2s.', { hit: (x, m) => { if (x.stack(m, 'press', 2) % 3 === 0) x.root(m, 2); } }),
      S('blessing', 'Solar Blessing', 'Each pulse heals allies inside for 30% of your healing power.', { land: (x, at) => { for (const a of x.friends()) if (gap(a.p, at) <= x.radius) x.heal(a, x.st().healing * 0.3); } }),
      stacking('column', 'Judgement Column', '12% more damage for each earlier pulse on the enemy, up to 72%.', 0.12, 6),
      S('gift', "Dawn's Final Gift", 'When it fades, explodes for 2.8 times a pulse of damage.', { land: (x, at) => { if (x.last) x.later(0.4, () => x.burst(at, x.radius, x.blow * 2.8)); } }),
    ],
    hymn: [
      wave('resurrection', 'Resurrection Verse', 'Each ally survives one killing blow within 12s.', (x, a) => x.buff(a, 'verse', 12, { lethal: 1 })),
      S('harmonic', 'Harmonic Healing', 'Heals your group 30% of your healing power per enemy struck, up to 6.', { land: (x, at, hits) => { if (hits.length) for (const a of x.friends()) x.heal(a, x.st().healing * 0.3 * Math.min(6, hits.length)); } }),
      S('final', 'Final Chorus', 'A last chorus after 1.2s: 120% damage, and heals 200% of your healing power.', { cast: x => x.later(1.2, () => { x.burst(x.p, x.radius, x.blow * 1.2); for (const a of x.friends()) x.heal(a, x.st().healing * 2); }) }),
      S('unending', 'Unending Song', 'Each kill sounds it once more after 1s for 40% damage.', { hit: (x, m) => { if (m.hp <= 0) x.later(1, () => x.burst(x.p, x.radius, x.blow * 0.4)); } }),
      S('soulful', 'Soulful Melody', 'Your group gets a shield of 200% of your healing power for 8s.', { cast: x => { for (const a of x.friends()) x.shield(a, x.st().healing * 2); } }),
    ],
    // ------------------------------------------------------------------ warrior
    cleave: [
      bleed('rupture', 'Rupture', 'Bleeds for 50% over 3s, stacking without limit.'),
      slowed('heavy', 'Heavy Swing', 'Slows the target by 45% for 4s.'),
      executes('arc', "Executioner's Arc", '50% more damage to enemies below 50% health.', 0.5, 0.5),
      S('sweeping', 'Sweeping Momentum', 'Each hit gives 7% haste and attack speed, up to 35%, for 5s.', { hit: x => { x.p.sweep = Math.min(5, (x.p.buffs[x.id + ':sweep'] ? x.p.sweep || 0 : 0) + 1); x.buff(x.me, 'sweep', 5, { haste: x.p.sweep * 7, swing: x.p.sweep * 7 }); } }),
      mark('rending', 'Rending Edge', 'sunderT', 5, 'The target takes 15% more damage for 5s.'),
    ],
    throwaxe: [
      bounce('boomerang', 'Boomerang', 'Bounces to up to 5 more enemies within 8m. Each bounce does 25% less than the one before.'),
      back('returning', 'Returning Steel', 'Flies back 0.15s later, after any bounces, dealing 60% damage to enemies in its path.'),
      bleed('serrated', 'Serrated Edge', 'Bleeds for 60% over 3s, stacking without limit.', 0.6),
      mark('disarm', 'Disarming Throw', 'weakT', 6, 'The target deals 25% less damage for 6s.'),
      pinned('impaling', 'Impaling Blade', 'Pins the target in place for 2.5s.', 2.5),
    ],
    leap: [
      S('crater', 'Crater Leap', 'Pulls enemies within 7m up to 6m to where you land.', { cast: x => { for (const m of x.foes(x.p, 7)) x.drag(m, x.p, 6); } }),
      S('warpath', 'Warpath', 'Leaves a trail dealing 35% of your power each second for 4s.', { cast: x => x.trail(x.from, x.p, 1.4, 4, x.power * 0.35) }),
      onSelf('unstoppable', 'Unstoppable Landing', 'Take 35% less damage and shrug off roots and slows for 3s.', 'braced', 3, { guard: 35, steady: 100 }),
      mark('concussive', 'Concussive Landing', 'sluggishT', 6, 'Enemies hit attack 35% slower for 6s.'),
      executes('bloodied', 'Bloodied Ground', '100% more damage to enemies below 50% health.', 0.5, 1),
    ],
    thirst: [
      killsReady('harvest', 'Blood Harvest', 'A kill cuts its remaining wait by 50%.', 0.5),
      S('appetite', 'Savage Appetite', 'Also hits 4 others within 3m for 40%, healing you 10% of a hit for each.', { land: (x, at) => { for (const m of x.others(at, 3, 4)) { x.dmg(m, x.blow * 0.4); x.heal(x.me, x.blow * 0.1); } x.ring(at, 3); } }),
      S('shield', 'Blood Shield', 'Healing you do not need becomes a shield, up to 30% of your health.', { hit: (x, m, done) => { const over = done * 0.4 - (x.maxHp - x.p.hp); if (over > 0) x.shield(x.me, Math.min(x.maxHp * 0.3, x.p.shield + over)); } }),
      S('fury', 'Feast of Fury', '20% more power for 6s.', { hit: x => x.buff(x.me, 'feast', 6, { power: 20 }) }),
      S('ravenous', 'Ravenous Strike', 'Up to 100% more damage the more health you are missing.', { bonus: x => missing(x) }),
    ],
    twinstrike: [
      second('cross', 'Cross Cut', 0.45, 'A second strike follows for 45% damage.'),
      bleed('deep', 'Deep Wound', 'Bleeds for 50% over 3s, stacking without limit.'),
      mark('disarm', 'Disarm', 'weakT', 5, 'The target deals 25% less damage for 5s.'),
      S('rhythm', "Predator's Rhythm", 'Hitting the same target again within 10s gives 20% crit chance for 6s.', { hit: (x, m) => { if (x.stack(m, 'rhythm', 10) > 1) x.buff(x.me, 'rhythm', 6, { crit: 20 }); } }),
      S('crushing', 'Crushing Pair', 'A critical hit is followed by a blow of 60% damage.', { hit: (x, m) => { if (x.crit) x.later(0.2, () => x.dmg(m, x.blow * 0.6)); } }),
    ],
    laststand: [
      onSelf('deathless', 'Deathless', 'Survive one killing blow within 12s.', 'deathless', 12, { lethal: 1 }),
      onSelf('bloodied', 'Bloodied Resolve', 'Regain 3% of your health each second for 12s.', 'bloodied', 12, { hpre: 3 }),
      onSelf('unbreakable', 'Unbreakable', 'Immune to roots and slows for 12s.', 'unbroken', 12, { steady: 100 }),
      wave('burden', "Warrior's Burden", 'You take 25% of the damage of allies within 30m for 12s.', (x, a) => { if (a !== x.me) x.buff(a, 'wburden', 12, { redirect: 25 }, x.me); }),
      onSelf('unleashed', 'Fury Unleashed', 'For 12s, being hurt gives 30% haste for 4s.', 'unleashed', 12, { fury: 30 }),
    ],
    shout: [
      S('dragging', 'Dragging Roar', 'Drags enemies up to 12m to your feet.', { hit: (x, m) => x.drag(m, x.p, 12) }),
      mark('intimidate', 'Intimidation', 'weakT', 8, 'Enemies deal 25% less damage for 8s.'),
      perFoe('bloodlust', 'Bloodlust', '6% more power per enemy affected, up to 36%, for 10s.', 'lust', 10, 'power', 6, 36),
      mark('challenger', 'Challenger', 'sunderT', 8, 'Enemies affected take 15% more damage for 8s.'),
      wave('rallying', 'Rallying Roar', 'Your group runs 30% faster for 5s.', (x, a) => x.buff(a, 'roar', 5, { speed: 30 })),
    ],
    cyclone: [
      inward('maelstrom', 'Maelstrom', 'Each of 4 pulses pulls enemies 2m towards you.', 2),
      stacking('whirling', 'Whirling Steel', '15% more damage for each earlier hit on the enemy, up to 75%. Resets after 12s.', 0.15, 5),
      feed('bloodwind', 'Bloodwind', 'Heals you for 20% of the damage.', 0.2),
      onSelf('fortress', 'Moving Fortress', 'Take 30% less damage for 5s.', 'fortress', 5, { guard: 30 }),
      S('finalcut', 'Final Cut', 'A shockwave 1s later, 2m wider, for 8 times a pulse of damage.', { cast: x => x.later(1.05, () => x.burst(x.p, x.radius + 2, x.blow * 2.5)) }),
    ],
    leapquake: [
      inward('vortex', 'Red Vortex', 'Pulls enemies up to 2m towards you.', 2),
      S('trail', 'Blood Trail', 'Leaves a 2m pool for 3s: every 0.5s adds a 3s bleed of 40% of your power.', { land: (x, at) => x.patch(x.p, 2, 3, 0.5, m => x.bleedFoe(m, x.power * 0.4)) }),
      S('frenzy', 'Frenzied Rotation', '6% haste and 4% speed per enemy hit, up to 30% and 20%, for 5s.', { land: (x, at, hits) => { if (hits.length) x.buff(x.me, 'frenzy', 5, { haste: Math.min(30, hits.length * 6), speed: Math.min(20, hits.length * 4) }); } }),
      shieldFor('shield', 'Crimson Shield', 'Shield of 2% of your health per enemy hit, up to 35%, for 8s.', 0.02),
      S('feast', 'Feast of Blades', 'Each kill spins once more for 50% damage, up to 6 times.', { hit: (x, m) => { if (m.hp <= 0) x.extend(); } }),
    ],
    clap: [
      shockwave('fissure', 'Fissure', 'A crack erupts 1.2s later for 80% damage.', 1.2, 0.8),
      shockwave('tremor', 'Tremor', 'A second shockwave after 0.5s, 2m wider, for 45% damage.', 0.5, 0.45, 2),
      mark('quicksand', 'Quicksand', 'mireT', 4, 'Enemies hit move 75% slower for 4s.'),
      S('shattering', 'Shattering Earth', '60% more damage to stunned or slowed enemies.', { bonus: (x, m) => m.freezeT > 0 || m.slowT > 0 ? 0.6 : 0 }),
      S('fault', 'Fault Line', 'Sends a 10m shockwave forward for 80% damage.', { cast: x => { const to = { x: x.p.x + Math.sin(x.p.face) * 10, z: x.p.z + Math.cos(x.p.face) * 10 }; for (let i = 1; i <= 5; i++) x.later(i * 0.08, () => x.ring({ x: x.p.x + (to.x - x.p.x) * i / 5, z: x.p.z + (to.z - x.p.z) * i / 5 }, 1.3)); for (const m of x.line(x.p, to, 1.5)) x.dmg(m, x.blow * 0.8); } }),
    ],
    execute: [
      killsReady('heads', 'Rolling Heads', 'A kill cuts its remaining wait by 50%.', 0.5),
      S('focus', "Executioner's Focus", '40% more damage below 35% health. Your group has 25% more crit on it for 6s.', { bonus: (x, m) => low(m, 0.35) ? 0.4 : 0, hit: (x, m) => x.set(m, 'guiltyT', 6) }),
      mark('sever', 'Sever', 'noHealT', 8, 'The target cannot be healed for 8s.'),
      feed('price', 'Blood Price', 'Heals you for 25% of the damage.', 0.25),
      executes('decapitation', 'Decapitation', '80% more damage below 15% health.', 0.15, 0.8),
    ],
    grit: [
      ward('spikes', 'Iron Spikes', 'Each blow on the shield deals 80% of your power to the attacker.', x => ({ thorns: x.power * 0.8 })),
      allies('stance', 'Stone Stance', 'No roots or slows for 8s.', 'stance', 8, { steady: 100 }),
      ward('tempered', 'Blood Tempered', 'Each blow on the shield adds 20% damage to your next attack, up to 150%.', x => ({ struck: () => { x.p.rage = Math.min(1.5, (x.p.rage || 0) + 0.2); } })),
      allies('reinforced', 'Reinforced Hide', 'Boss moves and hazards hurt 40% less for 8s.', 'hide', 8, { critres: 40 }),
      ally('recovery', 'Unyielding Recovery', 'For 10s, heals 5% of health each second while below 40%.', (x, a) => x.during(10, () => { if (a.p.hp < a.stats().maxHp * 0.4) x.heal(a, a.stats().maxHp * 0.05); }, 1)),
    ],
    cripple: [
      S('shrapnel', 'Shrapnel', 'Splinters hit 3 others within 5m for 40% damage.', { land: (x, at) => { for (const m of x.others(at, 5, 3)) x.bolt(at, m, 0.18, () => x.dmg(m, x.blow * 0.4)); } }),
      mark('splitter', 'Armour Splitter', 'sunderT', 8, 'The target takes 15% more damage for 8s.'),
      mark('crippling', 'Crippling Blow', 'mireT', 5, 'The target moves 75% slower for 5s.'),
      S('earthbreaker', 'Earthbreaker', 'A shockwave behind the target deals 50% damage within 3m.', { land: (x, at) => x.later(0.25, () => x.burst(x.beyond(at, 2.5), 3, x.blow * 0.5)) }),
      S('deepener', 'Wound Deepener', '60% more damage to bleeding enemies. Bleeds for 25% over 3s.', { bonus: (x, m) => m.bleedT > 0 ? 0.6 : 0, hit: (x, m) => x.bleedFoe(m, x.blow * 0.25) }),
    ],
    quake: [
      inward('sinkhole', 'Sinkhole', 'Pulls enemies up to 4m towards the centre.', 4),
      shockwave('second', 'Second Tremor', 'A second quake after 0.7s for 50% damage.', 0.7, 0.5),
      S('faults', 'Fault Lines', 'Four 11m cracks run out, each dealing 40% damage.', { cast: x => { for (let a = 0; a < 4; a++) { const dx = Math.sin(x.p.face + a * Math.PI / 2), dz = Math.cos(x.p.face + a * Math.PI / 2), to = { x: x.p.x + dx * 11, z: x.p.z + dz * 11 }; for (let i = 2; i <= 5; i++) x.later(i * 0.08, () => x.ring({ x: x.p.x + (to.x - x.p.x) * i / 5, z: x.p.z + (to.z - x.p.z) * i / 5 }, 1)); for (const m of x.line(x.p, to, 1)) x.dmg(m, x.blow * 0.4); } } }),
      mark('buried', 'Buried Alive', 'rootT', 5, 'Enemies stay rooted for 5s.'),
      shockwave('volcanic', 'Volcanic Core', 'The ground erupts again after 2s for 90% damage.', 2, 0.9),
    ],
    rampage: [
      second('unleashed', 'Unleashed', 0.45, 'A second strike follows for 45% damage.'),
      feed('rage', 'Blood Rage', 'Heals you for 25% of the damage.', 0.25),
      S('relentless', 'Relentless', '20% more for each spell blow you landed on it in a row (within 8s), up to 80%.', { bonus: (x, m) => Math.min(4, x.blows(m)) * 0.2 }),
      S('overkill', 'Overkill', 'A kill carries 80% damage on to another enemy within 6m.', { hit: (x, m) => { if (m.hp <= 0) { const o = x.others(m, 6, 1)[0]; if (o) x.bolt(m, o, 0.15, () => x.dmg(o, x.blow * 0.8)); } } }),
      S('breath', 'Last Breath', 'Up to 120% more damage the more health you are missing.', { bonus: x => missing(x) * 1.2 }),
    ],
    // ------------------------------------------------------------------ rogue
    stab: [
      second('double', 'Double Tap', 0.45, 'A second strike follows for 45% damage.'),
      S('vital', 'Vital Point', 'Critical hits deal an extra 50% damage.', { hit: (x, m) => { if (x.crit) x.dmg(m, x.blow * 0.5); } }),
      bleed('artery', 'Open Artery', 'Bleeds for 50% over 3s, stacking without limit.'),
      S('backhand', 'Backhand', 'From behind, holds the target in place for 1.5s.', { hit: (x, m) => { if (behind(x, m)) x.freeze(m, 1.5); } }),
      S('rhythm', 'Predatory Rhythm', 'Each hit gives 8% haste and attack speed, up to 40%, for 4s.', { hit: x => { x.p.combo = Math.min(5, (x.p.buffs[x.id + ':tempo'] ? x.p.combo || 0 : 0) + 1); x.buff(x.me, 'tempo', 4, { haste: x.p.combo * 8, swing: x.p.combo * 8 }); } }),
    ],
    knife: [
      bounce('ricochet', 'Ricochet Knife', 'Bounces to up to 5 more enemies within 8m. Each bounce does 25% less than the one before.'),
      back('returning', 'Returning Knife', 'After any bounces it flies past the last target and comes back through it, dealing 60% damage to it and to enemies in its path.'),
      pinned('pinning', 'Pinning Knife', 'Roots the target for 2s.'),
      S('venom', 'Venom Tip', 'Poisons for 10% of your power each second for 8s, 20% from behind.', { hit: (x, m) => x.poison(m, x.power * (behind(x, m) ? 0.4 : 0.2)) }),
      interrupt('distract', 'Distracting Throw', "Delays the target's next attack by 3s.", 3),
      S('triple', 'Triple Throw', 'Throws daggers at up to 3 enemies: your target and the 2 nearest within 9m of it. The extra two do 70% damage. Each bounces and returns by itself.', {}, { throws: 2, throwShare: 0.7 }),
    ],
    shadowstep: [
      S('ambush', 'Shadow Ambush', 'Deals 120% of your power within 4m where you arrive.', { cast: x => x.burst(x.p, 4, x.power * 1.2) }),
      S('afterimage', 'Afterimage', 'A decoy blocks the next blow within 8s.', { cast: x => { x.buff(x.me, 'decoy', 8, { nullify: 1 }); x.ring(x.from, 1.5); } }),
      S('silent', 'Silent Execution', 'Your next attack deals 60% more.', { cast: x => x.empower('any', 0.6) }),
      S('swap', 'Shadow Swap', 'Your target is moved to where you stood and delayed 1.5s.', { cast: x => { const m = x.p.target; if (m && x.gap(m) < 5) { x.drag(m, x.from, 30); x.stagger(m, 1.5); } } }),
      S('nightfall', 'Nightfall', 'Enemies within 5m miss a third of their attacks for 5s.', { cast: x => { x.ring(x.p, 5); for (const m of x.foes(x.p, 5)) x.set(m, 'blindT', 5); } }),
    ],
    vanish: [
      S('vanishing', 'Vanish', 'Breaks roots and slows and heals 15% of your health.', { cast: x => { x.unbind(x.me); x.heal(x.me, x.maxHp * 0.15); } }),
      S('patience', "Predator's Patience", '15% more on your stealth attack per second hidden, up to 100%.', { cast: x => { const at = x.now(); x.ambush('patience', { more: () => 1 + Math.min(1, (x.now() - at) * 0.15) }); } }),
      onSelf('silent', 'Silent Movement', 'Run 40% faster for 10s.', 'silent', 10, { speed: 40 }),
      S('double', 'Shadow Double', 'Your stealth attack leaves a decoy that blocks a blow within 10s.', { cast: x => x.ambush('double', { strike: () => x.buff(x.me, 'double', 10, { nullify: 1 }) }) }),
      S('window', 'Ambush Window', "Your stealth attack delays the target's next attack by 4s.", { cast: x => x.ambush('window', { strike: m => m && x.stagger(m, 4) }) }),
    ],
    shadowstrike: [
      second('echo', 'Shadow Echo', 0.45, 'A second strike follows for 45% damage.'),
      S('backstab', 'Backstab', '50% more damage from behind.', { bonus: (x, m) => behind(x, m) ? 0.5 : 0 }),
      mark('phantom', 'Phantom Cut', 'sunderT', 5, 'The target takes 15% more damage for 5s.'),
      mark('terror', 'Night Terror', 'blindT', 5, 'The target misses a third of its attacks for 5s.'),
      S('blood', 'Blood in Darkness', 'Poisons for 6% of your power each second. Heals you 12% if it was already poisoned.', { hit: (x, m, done, was) => { if (was.poisoned) x.heal(x.me, x.maxHp * 0.12); x.poison(m, x.power * 0.12); } }),
    ],
    poisonblade: [
      bounce('leaping', 'Leaping Toxin', 'Bounces with its poison to up to 5 more enemies within 8m. Each bounce does 25% less than the one before.'),
      mark('nerve', 'Nerve Toxin', 'sluggishT', 8, 'The target attacks 35% slower for 8s.'),
      S('hurled', 'Thrown Blade', 'Poisoned Blade is thrown: it reaches enemies up to 20m away.', {}, { reach: RANGED_RANGE }),
      stacking('wound', 'Venomous Wound', '20% more damage for each earlier cut on the enemy, up to 80%. Resets after 12s.', 0.2, 4),
      S('toxic', 'Toxic Blood', 'If it dies within 8s, enemies within 5m are poisoned for 12.5% of your power.', { hit: (x, m) => x.onDeath(m, 'toxic', () => { x.ring(m, 5); for (const o of x.foes(m, 5)) x.poison(o, x.power * 0.25); }) }),
      S('paralytic', 'Paralytic Dose', 'Every third dose roots for 3s. Other doses slow for 1s.', { hit: (x, m) => { if (x.stack(m, 'dose', 20) % 3 === 0) x.root(m, 3); else x.slow(m, 1); } }),
    ],
    fan: [
      inward('hooked', 'Hooked Blades', 'Each of 4 pulses pulls enemies up to 3m.', 3),
      second('returning', 'Returning Blades', 0.45, 'The blades cut again 0.35s later, for 45% of the full spell.'),
      bleed('serrated', 'Serrated Fan', 'Every hit bleeds for 50% of the full spell over 3s, stacking without limit.'),
      mark('blindside', 'Blindside', 'blindT', 5, 'Enemies hit miss a third of their attacks for 5s.'),
      S('spread', 'Perfect Spread', '8% more damage per enemy in reach, up to 48%.', { bonus: x => Math.min(6, x.foes(x.p, x.radius).length) * 0.08 }),
    ],
    plague: [
      ground('miasma', 'Miasma', 'Leaves a cloud for 4s that poisons for 7.5% of your power each second.', (x, m) => x.poison(m, x.power * 0.15, 3)),
      S('carrier', 'Plague Carrier', 'For 3s, each sick enemy passes the poison to one within 5m each second.', { hit: (x, m) => x.during(3, () => { if (m.poisonT > 0) { const o = x.others(m, 5, 5).find(o => !(o.poisonT > 0)); if (o) x.poison(o, m.poisonDps / POISON_SHARE); } }, 1) }),
      S('collapse', 'Nerve Collapse', 'Enemies move 45% slower and attack 35% slower for 6s.', { hit: (x, m) => { x.slow(m, 6); x.set(m, 'sluggishT', 6); } }),
      deathBlast('detonation', 'Toxic Detonation', 'Enemies that die within 8s explode: 55% damage within 3.5m.'),
      S('antidote', 'Antidote Theft', 'Each enemy hit heals you 4% of your health.', { hit: x => x.heal(x.me, x.maxHp * 0.04) }),
    ],
    flurry: [
      inward('vortex', 'Blade Vortex', 'Pulls enemies up to 3m inward.', 3),
      second('again', 'Dance Again', 0.45, 'A second wave follows for 45% damage.'),
      bleed('bleeding', 'Bleeding Dance', 'Each hit bleeds for 50% over 3s, stacking without limit.'),
      onSelf('evasive', 'Evasive Spin', 'Evade the next 2 blows within 4s.', 'evasive', 4, { nullify: 2 }),
      S('rhythm', 'Killing Rhythm', 'Each kill brings another wave for 30% damage.', { hit: (x, m) => { if (m.hp <= 0) x.later(0.4, () => x.burst(x.p, x.radius, x.blow * 0.3)); } }),
    ],
    nightfall: [
      inward('maw', 'Drawing Dark', 'Pulls enemies up to 3m inward.', 3),
      second('encore', 'Second Nightfall', 0.45, 'The dark bursts again for 45% damage.'),
      mark('blind', 'Blinding Dark', 'blindT', 5, 'Enemies hit miss a third of their attacks for 5s.'),
      bleed('dusk', 'Dusk Wounds', 'Each hit bleeds for 50% over 3s, stacking without limit.'),
      S('return', 'Back to the Shadows', 'With 3 or more enemies in reach, you slip into stealth for 3s.', { cast: x => { if (x.foes(x.p, x.radius).length >= 3) x.later(0.2, () => { x.p.stealth = 3; }); } }),
    ],
    refresh: [
      S('mend', 'Shadow Mend', 'Restores 30% of your health.', { cast: x => x.heal(x.me, x.maxHp * 0.3) }),
      S('reposition', 'Perfect Reposition', 'Your next 2 Shadowsteps within 8s have no cooldown.', { cast: x => x.during(8, () => { if (x.p.cds.shadowstep > 0 && (x.d.used || 0) < 2) { x.d.used = (x.d.used || 0) + 1; x.reset('shadowstep'); } }, 0.5) }),
      onSelf('focus', 'Dark Focus', '60% more crit chance for 8s.', 'focus', 8, { crit: 60 }),
      S('escape', 'Phantom Escape', 'Breaks roots and slows and keeps them off for 5s.', { cast: x => { x.unbind(x.me); x.buff(x.me, 'escape', 5, { steady: 100 }); } }),
      S('double', 'Double Ambush', 'Your next 2 stealth attacks get the bonus.', { cast: x => { x.p.ambushTwice = true; } }),
    ],
    gut: [
      killsReady('clean', 'Clean Kill', 'A kill cuts its remaining wait by 50%.', 0.5),
      second('twist', 'Twist the Knife', 0.45, 'A second strike follows for 45% damage.'),
      mark('exposed', 'Exposed', 'sunderT', 6, 'The target takes 15% more damage for 6s.'),
      S('deep', 'Deep Cut', 'Bleeds 20% to 120% over 3s, more the lower its health.', { hit: (x, m) => x.bleedFoe(m, x.blow * (1.2 - m.hp / m.maxHp)) }),
      S('window', 'Execution Window', '60% more damage to stunned or rooted enemies.', { bonus: (x, m) => held(m) ? 0.6 : 0 }),
    ],
    cheapshot: [
      venom('dirty', 'Dirty Poison', 'Poisons for 9% of your power each second for 8s.'),
      S('crippling', 'Crippling Strike', 'The target moves 75% slower for 7s.', { hit: (x, m) => x.set(m, 'mireT', 7) }),
      mark('kidney', 'Kidney Shot', 'weakT', 8, 'The target deals 25% less damage for 8s.'),
      S('cheap', 'Cheap Shot', '80% more damage to an enemy at full health.', { bonus: (x, m) => m.hp >= m.maxHp ? 0.8 : 0 }),
      S('follow', 'Follow Through', 'Your next attack deals 40% more.', { cast: x => x.empower('any', 0.4) }),
    ],
    smoke: [
      S('choking', 'Choking Smoke', 'The cloud deals 40% of your power each second for 4s.', { cast: x => x.patch(x.p, x.radius, 4, 0.5, m => x.dmg(m, x.power * 0.2)) }),
      S('disappear', 'Disappearing Act', 'You slip into stealth for 4s.', { cast: x => { x.p.stealth = 4; } }),
      mark('blind', 'Blind Spot', 'blindT', 8, 'Enemies caught miss a third of their attacks for 8s.'),
      onSelf('clone', 'Smoke Clone', 'A decoy blocks the next 2 blows within 8s.', 'clone', 8, { nullify: 2 }),
      venom('toxic', 'Toxic Smoke', 'Poisons for 9% of your power each second for 8s.'),
    ],
    evade: [
      ward('riposte', 'Riposte', 'Each blow on the shield adds 25% damage to your next attack, up to 150%.', x => ({ struck: () => { x.p.rage = Math.min(1.5, (x.p.rage || 0) + 0.25); } })),
      S('roll', 'Shadow Roll', 'Hide for 3s and run 40% faster for 4s.', { cast: x => { x.p.stealth = 3; x.buff(x.me, 'roll', 4, { speed: 40 }); } }),
      ward('timing', 'Perfect Timing', 'Each blow on the shield cuts the remaining wait by 15%.', x => ({ struck: () => x.refund(0.85) })),
      ward('counter', 'Counterattack', 'Each blow on the shield strikes back for 120% of your power.', x => ({ struck: from => { if (from) x.dmg(from, x.power * 1.2); } })),
      onSelf('untouchable', 'Untouchable', 'Move 25% faster for 8s.', 'untouchable', 8, { speed: 25 }),
    ],
    deathmark: [
      bounce('spreading', 'Spreading Mark', 'Leaps to up to 5 more enemies within 8m. Each bounce does 25% less than the one before.'),
      killsReady('reaper', 'Reaper', 'A kill cuts its remaining wait by 50%.', 0.5),
      S('final', 'Final Hour', 'Up to 80% more damage the more health the target has lost.', { bonus: (x, m) => (1 - m.hp / m.maxHp) * 0.8 }),
      second('echo', 'Death Echo', 0.45, 'Strikes again 0.35s later for 45% damage.'),
      mark('marked', 'Marked for Death', 'noHealT', 10, 'The target cannot be healed for 10s.'),
    ],
    // ------------------------------------------------------------------ warlock
    shadow: [
      bounce('forking', 'Forking Shadow', 'Bounces to up to 5 more enemies within 8m. Each bounce does 25% less than the one before.'),
      feed('siphon', 'Soul Siphon', 'Heals you for 35% of the damage.', 0.35),
      S('haunting', 'Haunting Bolt', 'Strikes again after 1.2s for 50% damage.', { land: x => x.later(1.2, () => { const m = x.foe; if (m && m.hp > 0) x.bolt(x.p, m, 0.25, () => x.dmg(m, x.blow * 0.5)); }) }),
      mark('withering', 'Withering Impact', 'sunderT', 6, 'The target takes 15% more damage for 6s.'),
      S('devouring', 'Devouring Shadow', '50% more damage to enemies with a harmful effect.', { bonus: (x, m) => x.afflictions(m) ? 0.5 : 0 }),
    ],
    imp: [
      S('searing', 'Searing Bolts', 'Its hits set the enemy on fire for 40% of the hit over 4s.', { cast: x => x.pet('searing', { hit: (m, dmg) => x.burn(m, dmg * 0.4, 4) }) }),
      S('twin', 'Twin Imps', 'A second imp fights beside the first, for 50% of its damage. Your other imp talents work for it too.', { cast: x => x.pet('twin', { twin: 0.5 }) }),
      S('cull', 'Cull the Weak', 'Its attacks do 75% more damage to enemies below 35% health.', { cast: x => x.pet('cull', { hit: (m, dmg) => { if (m.hp > 0 && m.hp < m.maxHp * 0.35) x.dmg(m, dmg * 0.75); } }) }),
      S('volatile', 'Volatile Servant', 'Every third fireball bursts for 70% of its damage within 3m.', { cast: x => x.pet('volatile', { hit: (m, dmg, pet) => { if (pet.hits % 3 === 0) x.burst(m, 3, dmg * 0.7); } }) }),
      S('frenzy', 'Frenzied Imp', 'Each attack on the same enemy makes it attack 10% faster, up to 50%. A new enemy starts it over.', { cast: x => {
        const trait = { speed: 1, on: null, n: 0, hit: m => {
          trait.n = trait.on === m ? Math.min(5, trait.n + 1) : 0;
          trait.on = m;
          trait.speed = 1 / (1 + trait.n * 0.1);
        } };
        x.pet('frenzy', trait);
      } }),
    ],
    wither: [
      bounce('contagion', 'Contagion', 'The curse leaps to up to 5 more enemies within 8m. Each bounce does 25% less than the one before.'),
      mark('rot', 'Soul Rot', 'noHealT', 10, 'The cursed cannot be healed for 10s.'),
      S('decay', 'Accelerated Decay', 'For 8s, extra damage each second: 6% of your power, rising to 48%. Heals you for 35% of it.', { hit: (x, m) => { let t = 0; x.during(8, () => { x.heal(x.me, x.dmg(m, x.power * 0.06 * ++t) * 0.35); }, 1); } }),
      S('bloom', 'Grave Bloom', 'The target erupts after 8s: 120% damage within 4m.', { hit: (x, m) => x.later(8, () => x.burst(m, 4, x.blow * 1.2)) }),
      mark('weakening', 'Weakening Curse', 'sluggishT', 8, 'The cursed attack 35% slower for 8s.'),
    ],
    demon: [
      S('crush', 'Crushing Blows', 'Every third blow it strikes is a crushing one: 250% damage, and the enemy\'s next attack comes 1.5s later.', { cast: x => x.pet('crush', { hit: (m, dmg, pet) => { if (pet.hits % 3 === 0) { x.dmg(m, dmg * 1.5); x.stagger(m, 1.5); } } }) }),
      S('sweep', 'Sweeping Claws', 'Each of its blows also tears into up to 3 enemies within 3m for 60% of the damage.', { cast: x => x.pet('sweep', { hit: (m, dmg) => { for (const o of x.others(m, 3, 3)) x.dmg(o, dmg * 0.6); } }) }),
      S('molten', 'Molten Hide', 'Whatever strikes it is burned for 25% of your power.', { cast: x => x.pet('molten', { struck: m => x.dmg(m, x.power * 0.25) }) }),
      S('iron', 'Iron Hide', 'It takes 30% less damage.', { cast: x => x.pet('iron', { tough: 0.3 }) }),
      S('devourer', 'Soul Devourer', 'It heals 4% of its health with each blow, and 25% on a kill.', { cast: x => x.pet('devour', { hit: (m, dmg, pet) => { pet.hp = Math.min(pet.maxHp, pet.hp + pet.maxHp * (m.hp <= 0 ? 0.25 : 0.04)); } }) }),
    ],
    reaver: [
      S('wide', 'Wide Swings', 'Each swing also cuts up to 3 other enemies within 3.5m for 70% of the damage.', { cast: x => x.pet('wide', { hit: (m, dmg) => { for (const o of x.others(m, 3.5, 3)) x.dmg(o, dmg * 0.7); } }) }),
      S('headsman', 'Headsman', '80% more damage to enemies below 30% health.', { cast: x => x.pet('headsman', { hit: (m, dmg) => { if (m.hp > 0 && m.hp < m.maxHp * 0.3) x.dmg(m, dmg * 0.8); } }) }),
      S('rend', 'Rending Axe', 'Each swing leaves a wound that takes 40% of the blow again over 3s.', { cast: x => x.pet('rend', { hit: (m, dmg) => { if (m.hp > 0) x.burn(m, dmg * 0.4, 3); } }) }),
      S('rush', 'Bloodrush', 'A kill by its axe makes it swing 40% faster for 6s.', { cast: x => x.pet('rush', { hit: m => { if (m.hp <= 0) x.pet('rushing', { speed: 0.6 }, 6); } }) }),
      S('quake', 'Earthsplitter', 'Every third swing splits the ground: 90% damage to every enemy within 4m, and their next attacks come 1s later.', { cast: x => x.pet('quake', { quake: true, hit: (m, dmg, pet) => { if (pet.hits % 3 === 0) x.burst(m, 4, dmg * 0.9, o => x.stagger(o, 1)); } }) }),
    ],
    voidbolt: [
      passes('rending', 'Rending Lance', 'Pierces everything in its path.'),
      second('echo', 'Hollow Echo', 0.45, 'A second strike follows for 45% damage.'),
      S('collapse', 'Void Collapse', 'Pulls 8 enemies within 6m up to 4m around the impact.', { land: (x, at) => { x.ring(at, 5); for (const m of x.others(at, 6, 8)) x.drag(m, at, 4); } }),
      S('nullify', 'Nullification', '15% more damage and breaks shells and shields.', { bonus: (x, m) => { x.purge(m); return 0.15; } }),
      feed('hungry', 'Hungry Void', 'Heals you for 35% of the damage.', 0.35),
    ],
    conflagrate: [
      bounce('fan', 'Fan the Flames', 'Bounces to up to 5 more enemies within 8m. Each bounce does 25% less than the one before.'),
      explode('flashover', 'Flashover', 'Explodes on impact: 35% damage within 3.5m.'),
      mark('black', 'Black Flame', 'noHealT', 8, 'The target cannot be healed for 8s.'),
      S('backdraft', 'Backdraft', 'Others within 4m take 25% damage and are thrown back 4m.', { land: (x, at) => { for (const m of x.others(at, 4, 8)) { x.shove(m, at, m, 4); x.dmg(m, x.blow * 0.25); } x.ring(at, 4); } }),
      S('soulfire', 'Soulfire', '60% more damage to poisoned enemies, such as by Wither.', { bonus: (x, m) => m.poisonT > 0 ? 0.6 : 0 }),
    ],
    felfury: [
      S('renewal', 'Fel Renewal', 'Heals you 25% of your health and your minion fully.', { cast: x => { x.heal(x.me, x.maxHp * 0.25); if (x.p.pet) x.p.pet.hp = x.p.pet.maxHp; } }),
      S('hide', 'Fel Hide', 'Shield of 20% of your health. For 15s your minion heals 5% per hit.', { cast: x => { x.shield(x.me, x.maxHp * 0.2); x.pet('hide', { hit: (m, d, pet) => { pet.hp = Math.min(pet.maxHp, pet.hp + pet.maxHp * 0.05); } }, 15); } }),
      S('lust', 'Bloodlust', 'For 15s your minion waits 40% less between attacks.', { cast: x => x.pet('lust', { speed: 0.6 }, 15) }),
      S('overdrive', 'Demonic Overdrive', "Your minion's next hit within 15s bursts for 2 times its damage within 4m.", { cast: x => x.pet('overdrive', { hit: (m, dmg) => { x.burst(m, 4, dmg * 2); x.pet('overdrive', {}); } }, 15) }),
      S('shared', 'Shared Fury', 'For 15s, each minion hit gives you 15% power for 6s.', { cast: x => x.pet('shared', { hit: () => x.buff(x.me, 'shared', 6, { power: 15 }) }, 15) }),
    ],
    drain: [
      bounce('chain', 'Soul Chain', 'Bounces to up to 5 more enemies within 8m. Each bounce does 25% less than the one before.'),
      S('harvest', 'Soul Harvest', 'A kill restores 20% of your mana.', { hit: (x, m) => { if (m.hp <= 0) x.mana(20); } }),
      pinned('prison', 'Soul Prison', 'Roots the target for 3s.', 3),
      S('devour', 'Devour Essence', 'Up to 100% more damage the more health you are missing.', { bonus: x => missing(x) }),
      S('transfer', 'Death Transfer', '35% of the damage bursts out 1s later within 3.5m.', { land: (x, at) => x.later(1, () => x.burst(at, 3.5, x.blow * 0.35)) }),
    ],
    darkrain: [
      inward('hole', 'Black Hole', 'Each pulse pulls enemies 2m to the middle.', 2),
      S('living', 'Living Darkness', 'The pool creeps 1.2m per pulse towards enemies.', {}, { creep: 1.2 }),
      mark('grasping', 'Grasping Shadows', 'sluggishT', 2, 'Enemies inside attack 35% slower.'),
      S('growth', 'Abyssal Growth', 'The pool grows 0.4m per pulse, up to 3m wider.', {}, { grow: 0.4 }),
      S('well', 'Soul Well', 'Each kill inside restores 10% of your mana.', { hit: (x, m) => { if (m.hp <= 0) x.mana(10); } }),
    ],
    firerain: [
      inward('gale', 'Cinder Gale', 'Each pulse pulls enemies 2m to the middle.', 2),
      mark('ash', 'Falling Ash', 'blindT', 2, 'Enemies inside miss a third of their attacks.'),
      S('hellfire', 'Hellfire', '12% more damage for each earlier pulse, up to 96%.', { bonus: x => Math.min(8, x.d.pulse || 0) * 0.12, land: x => { x.d.pulse = (x.d.pulse || 0) + 1; } }),
      S('embers', 'Soul Embers', 'Each enemy hit heals you 1% of your health.', { hit: x => x.heal(x.me, x.maxHp * 0.01) }),
      deathBlast('combustion', 'Combustion', 'What dies inside explodes: 2.8 times a pulse of damage within 3.5m.', undefined, 1.4, 1),
    ],
    demonskin: [
      ward('barbed', 'Barbed Skin', 'Each blow on the shield deals 80% of your power to the attacker.', x => ({ thorns: x.power * 0.8 })),
      ally('shell', 'Demonic Shell', '50% bigger shield with a minion out.', (x, a, n) => { if (x.p.pet) x.shield(a, n * 1.5); }),
      ward('armour', 'Soul Armour', 'Each blow on the shield adds 20% damage to your next attack, up to 150%.', x => ({ struck: () => { x.p.rage = Math.min(1.5, (x.p.rage || 0) + 0.2); } })),
      ally('living', 'Living Skin', 'Regains 15% of its size each second after 2s without being hit.', (x, a, n) => x.during(8, () => { if (a.p.combatT < 3 && a.p.shield > 0) a.p.shield = Math.max(a.p.shield, Math.min(n, a.p.shield + n * 0.15)); }, 1)),
      ward('retaliation', 'Dark Retaliation', 'When it ends or breaks, deals 200% of your power within 5m.', (x, a) => ({ end: () => x.burst(a.p, 5, x.power * 2) })),
    ],
    dread: [
      S('beckoning', 'Beckoning Dread', 'Pulls enemies up to 4m towards you.', { hit: (x, m) => x.drag(m, x.p, 4) }),
      S('lasting', 'Lasting Terror', 'They cower for 5s instead of 3s.', { hit: (x, m) => x.freeze(m, 5) }),
      S('nightmare', 'Nightmare', 'For 10s, each of their attacks costs them 40% of your power.', { hit: (x, m) => { const until = x.now() + 10; m.onAttack = () => { if (x.now() < until) x.later(0, () => x.dmg(m, x.power * 0.4)); }; } }),
      S('fright', 'Soul Fright', 'Each that dies within 12s gives back 8% of your mana.', { hit: (x, m) => x.onDeath(m, 'fright', () => x.mana(8), 12) }),
      S('creeping', 'Creeping Panic', 'A death within 12s holds enemies within 6m for 3s.', { hit: (x, m) => x.onDeath(m, 'panic', () => { x.ring(m, 6); for (const o of x.foes(m, 6)) x.freeze(o, 3); }, 12) }),
    ],
    voidstep: [
      S('rift', 'Void Rift', 'Pulls enemies within 7m up to 6m to where you arrive.', { cast: x => { for (const m of x.foes(x.p, 7)) x.drag(m, x.p, 6); } }),
      S('burst', 'Void Burst', 'Deals 70% of your power within 4m where you leave and arrive.', { cast: x => { for (const at of [x.from, { x: x.p.x, z: x.p.z }]) x.burst(at, 4, x.power * 0.7); } }),
      S('walker', 'Rift Walker', 'Your next spell costs 50% less mana.', { cast: x => { x.p.discount = 0.5; } }),
      S('double', 'Void Double', 'A shadow clone blocks the next blow within 8s.', { cast: x => { x.buff(x.me, 'clone', 8, { nullify: 1 }); x.ring(x.from, 1.5); } }),
      onSelf('passage', 'Abyssal Passage', 'Take 70% less damage for 2s.', 'passage', 2, { guard: 70 }),
    ],
    chaos: [
      bounce('wild', 'Wild Magic', 'Bounces to up to 5 more enemies within 8m. Each bounce does 25% less than the one before.'),
      S('unstable', 'Unstable Core', 'Explodes twice: 20% within 3m, then 40% within 4m.', { land: (x, at) => { x.later(0.1, () => x.burst(at, 3, x.blow * 0.2)); x.later(0.8, () => x.burst(at, 4, x.blow * 0.4)); } }),
      S('gravity', 'Gravity Orb', 'Drags enemies within 5m of its path up to 5m to the target.', { cast: x => { for (const m of x.line(x.p, x.spot, 5)) x.drag(m, x.spot, 5); } }),
      S('corruption', 'Chaos Corruption', '8s of one at random: 15% more damage taken, misses, slower or weaker attacks.', { hit: (x, m) => x.set(m, ['sunderT', 'blindT', 'sluggishT', 'weakT'][Math.floor(Math.random() * 4)], 8) }),
      S('ruin', 'Ruinous Detonation', '25% more damage for each harmful effect on the target.', { bonus: (x, m) => x.afflictions(m) * 0.25 }),
    ],
    soulfire: [
      burnGround('pyre', 'Soul Pyre', 'Leaves 2.5m burning ground for 4s: 50% of your power each second plus a burn.'),
      explode('reaper', 'Soul Reaper', 'Explodes on impact: 35% damage within 3.5m.'),
      executes('devour', 'Devour', '60% more damage below 35% health.', 0.35, 0.6),
      S('consumption', 'Soul Consumption', 'A kill restores 15% health and 15% mana.', { hit: (x, m) => { if (m.hp <= 0) { x.heal(x.me, x.maxHp * 0.15); x.mana(15); } } }),
      S('sun', 'Black Sun', 'Leaves a 4m void for 4s that drags and deals 40% of your power each second.', { land: (x, at) => x.patch(at, 4, 4, 0.5, m => { x.drag(m, at, 0.8); x.dmg(m, x.power * 0.2); }) }),
    ],
    // ------------------------------------------------------------------ enchanter
    staff: [
      feed('chi', 'Flowing Chi', 'Heals you for 35% of the damage.', 0.35),
      mark('pressure', 'Pressure Point', 'sluggishT', 6, 'The target attacks 35% slower for 6s.'),
      interrupt('disrupt', 'Disrupting Blow', "Delays the target's next attack by 2.5s."),
      S('resonant', 'Resonant Staff', 'Every third blow releases a shockwave: 100% damage within 4m.', { cast: x => { x.p.thirds = (x.p.thirds || 0) + 1; if (x.p.thirds % 3 === 0) x.later(0.1, () => x.burst(x.spot, 4, x.blow)); } }),
      mendWeak('link', 'Spirit Link', 'Heals your most hurt ally for 50% of the damage.', 0.5),
    ],
    chant: [
      chain('round', 'Round Song', 0.6, 'Also heals a second hurt ally for 60% (you, if you are alone).'),
      ally('purify', 'Purifying Melody', 'Frees the target from roots and slows.', (x, a) => x.unbind(a)),
      ally('harmonic', 'Harmonic Shield', 'Also grants a shield of 50% of the heal for 8s.', (x, a, n) => x.shield(a, n * 0.5)),
      heals('sustained', 'Sustained Harmony', 'Heals 40% more on a target below 50% health.', (x, a) => a.p.hp < a.stats().maxHp * 0.5 ? 1.4 : 1),
      ally('rejuvenate', 'Rejuvenating Verse', 'Gives the target 10% of their mana.', (x, a) => x.giveMana(a, 10)),
    ],
    glide: [
      S('wind', 'Sweeping Wind', 'Pulls enemies within 7m up to 6m to your landing point.', { cast: x => { for (const m of x.foes(x.p, 7)) x.drag(m, x.p, 6); } }),
      S('heel', 'Thunder Heel', 'The landing holds enemies within 4.5m for 2s.', { cast: x => { x.ring(x.p, 4.5); for (const m of x.foes(x.p, 4.5)) x.freeze(m, 2); } }),
      onSelf('updraft', 'Updraft', 'Run 40% faster for 4s.', 'updraft', 4, { speed: 40 }),
      S('step', 'Cloud Step', 'Your next attack deals 50% more.', { cast: x => x.empower('any', 0.5) }),
      S('cyclone', 'Cyclone Landing', 'Knocks enemies within 4m back 5m for 60% of your power.', { cast: x => { x.ring(x.p, 4); for (const m of x.foes(x.p, 4)) { x.shove(m, x.p, m, 5); x.dmg(m, x.power * 0.6); } } }),
    ],
    wardrune: [
      ward('exploding', 'Exploding Rune', 'When broken, explodes: 140% of your power within 4.5m.', (x, a) => ({ broken: () => x.burst(a.p, 4.5, x.power * 1.4) })),
      ward('frozen', 'Frozen Rune', 'Each blow on the shield freezes the attacker for 1.5s.', x => ({ struck: from => { if (from) x.freeze(from, 1.5); } })),
      ward('barbed', 'Barbed Rune', 'Each blow on the shield deals 80% of your power to the attacker.', x => ({ thorns: x.power * 0.8 })),
      ally('linked', 'Linked Rune', 'Allies within 12m get a third of the shield.', (x, a, n) => { for (const b of x.friends()) if (b !== a && gap(a.p, b.p) < 12) x.shield(b, n / 3); }),
      ally('renewing', 'Renewing Rune', 'Every 2s, regains 10% of its size, up to 130%.', (x, a, n) => x.during(8, () => { if (a.p.shield > 0) a.p.shield = Math.max(a.p.shield, Math.min(n * 1.3, a.p.shield + n * 0.1)); }, 2)),
    ],
    spiritflow: [
      // Spirit Flow itself sits on you, so these go out to the group
      wave('overflowing', 'Overflowing Spirit', 'Your group gets a shield of 150% of your healing power for 12s.', (x, a) => x.shield(a, x.st().healing * 1.5, 12)),
      wave('balance', 'Inner Balance', 'Your group regains 1% of health each second for 60s.', (x, a) => x.buff(a, 'balance', 60, { hpre: 1 })),
      wave('rapid', 'Rapid Current', "Your group's waiting spells recharge 25% sooner.", (x, a) => x.hasten(a, 0.25)),
      wave('reservoir', 'Shared Reservoir', 'Group members below 30% mana get 25% of it back.', (x, a) => { if (a.p.mana < manaMax(a.c.level) * 0.3) x.giveMana(a, 25); }),
      wave('surge', 'Spirit Surge', "Each group member's next spell is free.", (x, a) => { a.p.free = true; }),
    ],
    runestorm: [
      inward('snare', 'Rune Snare', 'Each pulse pulls enemies 2m to the middle.', 2),
      S('enduring', 'Enduring Runes', 'Lasts 50% longer.', {}, { long: 1.5 }),
      S('ignition', 'Ignition Rune', 'The first pulse deals double damage.', {}, { first: 2 }),
      mark('binding', 'Rune of Binding', 'mireT', 2, 'Enemies inside move 75% slower.'),
      S('resonating', 'Resonating Ground', '12% more damage for each earlier pulse, up to 96%.', { bonus: x => Math.min(8, x.d.pulse || 0) * 0.12, land: x => { x.d.pulse = (x.d.pulse || 0) + 1; } }),
    ],
    burst: [
      second('echo', 'Rune Echo', 0.45, 'A second burst 0.35s later for 45% damage.'),
      S('detonation', 'Rune Detonation', '50% more damage to slowed, stunned or otherwise afflicted enemies.', { bonus: (x, m) => x.afflictions(m) ? 0.5 : 0 }),
      S('brand', 'Rune Brand', 'Your next Staff Strike deals double damage.', { cast: x => x.empower('staff', 1) }),
      S('swarm', 'Rune Swarm', 'Four 2.2m runes burst around for 20% damage each.', { land: (x, at) => { for (let i = 0; i < 4; i++) x.later(0.15 + i * 0.12, () => x.burst({ x: at.x + Math.cos(i * 1.57) * x.radius, z: at.z + Math.sin(i * 1.57) * x.radius }, 2.2, x.blow * 0.2)); } }),
      S('reversal', 'Rune Reversal', 'Heals your group for 15% of the damage.', { hit: (x, m, done) => { for (const a of x.friends()) x.heal(a, done * 0.15); } }),
    ],
    seal: [
      inward('drawing', 'Drawing Seal', 'Pulls enemies up to 4m to the middle.', 4),
      S('lasting', 'Lasting Seal', 'The bind lasts 2s longer.', {}, { holdAdd: 2 }),
      mark('sapping', 'Sapping Seal', 'weakT', 8, 'Bound enemies deal 25% less damage for 8s.'),
      interrupt('silencing', 'Silencing Seal', 'Delays their next attacks by 5s.', 5),
      S('pain', 'Shared Pain', "The bound take 25% of each other's damage for 6s.", { land: (x, at, hits) => x.link(hits, 6) }),
    ],
    spiritstrike: [
      bounce('wandering', 'Wandering Spirit', 'Bounces to up to 5 more enemies within 8m. Each bounce does 25% less than the one before.'),
      line('wave', 'Spirit Wave', 'A wave rolls 7m past the target for 50% damage.'),
      second('twin', 'Twin Spirit', 0.45, 'A second strike follows for 45% damage.'),
      mendWeak('mend', 'Spirit Mend', 'Heals your most hurt ally for 50% of the damage.', 0.5),
      S('peace', 'Inner Peace', 'Each enemy hit restores 4% mana to you and your group.', { hit: x => { for (const a of x.friends()) x.giveMana(a, 4); } }),
    ],
    swift: [
      wave('fresh', 'Fresh Wind', 'Heals your group for 250% of your healing power.', (x, a) => x.heal(a, x.st().healing * 2.5)),
      allies('guard', 'Wind Guard', 'Your group takes 20% less damage for 10s.', 'windguard', 10, { guard: 20 }),
      allies('still', 'Still Air', 'No roots or slows for 10s.', 'stillair', 10, { steady: 100 }),
      allies('gale', 'Gale Force', '15% more haste for 25s.', 'gale', 25, { haste: 15 }),
      ally('tempo', 'Perfect Tempo', 'Every waiting spell recharges 33% sooner.', (x, a) => x.hasten(a, 0.33)),
    ],
    tempest: [
      inward('eye', 'Eye of the Tempest', 'Pulls enemies up to 3m towards you.', 3),
      second('thunder', 'Thunderclap', 0.45, 'A second wave follows for 45% damage.'),
      S('lightning', 'Lightning', 'Lightning strikes 3 of those caught for 50% damage.', { land: (x, at, hits) => { for (const m of hits.slice(0, 3)) x.later(0.2, () => { x.ring(m, 1); x.dmg(m, x.blow * 0.5); }); } }),
      ground('static', 'Static Field', 'Leaves a field for 4s dealing 50% of your power each second.', (x, m) => x.dmg(m, x.power * 0.25)),
      S('drinker', 'Storm Drinker', 'Each enemy hit heals you 3% health and a hurt ally 20% of your healing power.', { hit: x => { x.heal(x.me, x.maxHp * 0.03); const a = x.neediest(x.me); if (a) x.heal(a, x.st().healing * 0.2); } }),
    ],
    ascend: [
      explode('heaven', 'Heaven Splitter', 'Explodes on impact: 35% damage within 3.5m.'),
      second('twice', 'Twice Risen', 0.45, 'A second strike follows for 45% damage.'),
      executes('ascension', 'Ascension', '60% more damage below 35% health.', 0.35, 0.6),
      S('enlightenment', 'Enlightenment', 'A kill restores 15% mana and halves its wait.', { hit: (x, m) => x.onKill(m, () => { x.mana(15); x.refund(0.5); }) }),
      S('lone', 'Lone Peak', '50% more damage if no other enemy is within 5m of the target.', { bonus: (x, m) => alone(x, m) ? 0.5 : 0 }),
    ],
    // ------------------------------------------------------------------ hunter
    shot: [
      bounce('ricochet', 'Ricochet', 'Bounces to up to 5 more enemies within 8m. Each bounce does 25% less than the one before.'),
      passes('through', 'Through Shot', 'Pierces everything in its path.'),
      S('deadeye', 'Deadeye', '60% more damage at full health.', { bonus: (x, m) => m.hp >= m.maxHp ? 0.6 : 0 }),
      pinned('pinning', 'Pinning Arrow', 'Pins the target for 3s.', 3),
      explode('explosive', 'Explosive Tip', 'Explodes on impact: 35% damage within 3.5m.'),
    ],
    quickshot: [
      splits('forked', 'Forked Arrow', 'Forks to 2 other enemies within 9m for 35% damage each.'),
      slowed('crippling', 'Crippling Arrow', 'Slows the target by 45% for 4s.'),
      second('nock', 'Double Nock', 0.45, 'A second arrow follows for 45% damage.'),
      S('moving', 'Moving Target', '35% more damage while you are moving.', { bonus: x => x.p.dir || x.p.dash ? 0.35 : 0 }),
      mark('mark', "Hunter's Mark", 'markT', 6, 'Marks the target: you deal 15% more to it for 6s.'),
    ],
    snare: [
      twin('twin', 'Twin Snares', 'Places two traps at once.'),
      inward('reeling', 'Reeling Snare', 'Reels enemies up to 4m to the middle.', 4),
      bleed('barbed', 'Barbed Snare', "Caught enemies bleed for 150% of the trap's damage over 3s.", 1.5),
      pinned('tight', 'Tight Snare', 'Roots them for 4s.', 4),
      S('preparation', "Predator's Preparation", 'Your next attack after it springs deals 60% more.', { land: x => x.empower('any', 0.6) }),
    ],
    tumble: [
      S('caltrops', 'Caltrops', 'Leaves 3m of spikes for 5s: slows and deals 50% of your power each second.', { cast: x => x.patch(x.from, 3, 5, 0.5, m => { x.slow(m, 1); x.dmg(m, x.power * 0.25); }) }),
      onSelf('wind', 'Second Wind', 'Run 35% faster for 4s.', 'secondwind', 4, { speed: 35 }),
      S('dressing', 'Field Dressing', 'Restores 15% of your health.', { cast: x => x.heal(x.me, x.maxHp * 0.15) }),
      onSelf('evasive', 'Evasive Roll', 'Blocks up to 3 blows within 1.5s.', 'evroll', 1.5, { nullify: 3 }),
      S('counter', 'Counter Shot', 'Your next attack deals 60% more.', { cast: x => x.empower('any', 0.6) }),
    ],
    piercer: [
      venom('poisoned', 'Poisoned Path', 'Poisons everything it passes for 9% of your power each second for 8s.'),
      S('splinter', 'Splintering Arrow', 'Splits at the target: 4 enemies within 7m take 35% damage.', { land: (x, at) => { for (const m of x.others(at, 7, 4)) x.bolt(at, m, 0.2, () => x.dmg(m, x.blow * 0.35)); } }),
      mark('armour', 'Armour Piercer', 'sunderT', 6, 'Those hit take 15% more damage for 6s.'),
      back('returning', 'Returning Wind', 'The arrow comes back, dealing 60% damage.'),
      pinned('pinning', 'Pinning Line', 'Roots everything it passes for 2s.'),
    ],
    serpent: [
      bounce('hopping', 'Hopping Serpent', 'Bounces with its poison to up to 5 more enemies within 8m. Each bounce does 25% less than the one before.'),
      S('paralytic', 'Paralytic', 'Every second arrow roots for 3s. Others slow for 2s.', { hit: (x, m) => { if (x.stack(m, 'dose', 20) % 2 === 0) x.root(m, 3); else x.slow(m, 2); } }),
      mark('neurotoxin', 'Neurotoxin', 'sluggishT', 8, 'The poisoned attack 35% slower for 8s.'),
      deathBlast('burst', 'Venom Burst', 'If it dies within 8s it bursts: 105% damage within 3.5m.', undefined, 1.05),
      S('predator', "Predator's Venom", 'Below 50% health, poison deals 22.5% of your power each second.', { hit: (x, m) => { if (low(m, 0.5)) x.poison(m, x.power * 0.45); } }),
    ],
    volley: [
      inward('herding', 'Herding Arrows', 'Each pulse pulls enemies 2m to the middle.', 2),
      bleed('barbed', 'Barbed Rain', 'Bleeds of twice a pulse over 3s, stacking without limit.', 1),
      S('salvo', 'Opening Salvo', 'The first wave deals double damage.', {}, { first: 2 }),
      S('quiver', 'Endless Quiver', 'Lasts 50% longer.', {}, { long: 1.5 }),
      S('pinning', 'Pinning Rain', 'Every third wave on an enemy roots it for 2s.', { hit: (x, m) => { if (x.stack(m, 'press', 2) % 3 === 0) x.root(m, 2); } }),
    ],
    spiketrap: [
      twin('twin', 'Twin Spikes', 'Places two traps at once.'),
      inward('pit', 'Spike Pit', 'Drags enemies up to 4m to the middle.', 4),
      venom('poisoned', 'Poisoned Spikes', 'Stronger poison: 27.5% of your power each second for 8s.', 0.55),
      S('shattering', 'Shattering Trap', 'Explodes 0.3s after springing: 105% of your power, 1.5m wider.', { land: (x, at) => x.later(0.3, () => x.burst(at, x.radius + 1.5, x.power * 1.05)) }),
      S('preparation', "Hunter's Preparation", 'Your next attack after it springs deals 60% more.', { land: x => x.empower('any', 0.6) }),
    ],
    thornburst: [
      S('wall', 'Thorn Wall', 'Enemies are rooted for 2.5s at the first touch.', { hit: (x, m) => { if (!x.stacked(m, 'wall')) x.root(m, 2.5); x.stack(m, 'wall', 10); } }),
      mark('roots', 'Entangling Roots', 'rootT', 1.4, 'Enemies inside stay rooted.'),
      bleed('bloodthorn', 'Bloodthorn', "Bleeds of one pulse's damage over 3s, stacking without limit.", 1),
      S('growth', 'Overgrowth', 'Grows 0.35m per pulse, up to 3m wider.', {}, { grow: 0.35 }),
      mark('predator', "Predator's Ground", 'sunderT', 1.5, 'Enemies inside take 15% more damage.'),
    ],
    blasttrap: [
      twin('twin', 'Twin Charges', 'Places two traps at once.'),
      burnGround('wreck', 'Burning Wreck', 'Leaves fire for 4s: 50% of your power each second plus a burn.'),
      S('shrapnel', 'Shrapnel Burst', 'Fragments hit 8 enemies up to 6m outside the blast for 50% damage.', { land: (x, at) => { for (const m of x.foes(at, x.radius + 6).filter(o => gap(o, at) > x.radius).slice(0, 8)) x.bolt(at, m, 0.25, () => x.dmg(m, x.blow * 0.5)); } }),
      S('concussive', 'Concussive Charge', 'Holds those caught for 2.5s.', { hit: (x, m) => x.freeze(m, 2.5) }),
      S('chain', 'Chain Reaction', 'Sets off your other charges.', { land: x => x.springTraps() }),
    ],
    frosttrap: [
      twin('twin', 'Twin Frost', 'Places two traps at once.'),
      S('deep', 'Deep Snare', 'Freezes 2s longer.', {}, { holdAdd: 2 }),
      inward('lure', 'Frozen Lure', 'Draws enemies up to 4m to the trap.', 4),
      mark('ice', 'Shattering Ice', 'sunderT', 6, 'The frozen take 15% more damage for 6s.'),
      ground('permafrost', 'Permafrost', 'Leaves frozen ground for 5s: slows and deals 30% of your power each second.', (x, m) => { x.slow(m, 1); x.dmg(m, x.power * 0.15); }, 5),
    ],
    multishot: [
      second('echo', 'Arrow Echo', 0.45, 'A second volley follows for 45% damage.'),
      inward('hooked', 'Hooked Arrows', 'Pulls enemies up to 3m towards the middle.', 3),
      S('flaming', 'Flaming Fan', 'Burns enemies for 50% over 4s.', { hit: (x, m) => x.burn(m, x.blow * 0.5, 4) }),
      S('quiver', 'Quiver Return', 'Each enemy hit restores 2% of your mana.', { hit: x => x.mana(2) }),
      S('focused', 'Focused Volley', '80% more damage if only one enemy is caught.', { bonus: (x, m) => x.foes(x.spot, x.radius).length < 2 ? 0.8 : 0 }),
    ],
    camouflage: [
      S('flare', 'Flare', 'Enemies within 6m miss a third of their attacks for 6s.', { cast: x => { x.ring(x.p, 6); for (const m of x.foes(x.p, 6)) x.set(m, 'blindT', 6); } }),
      onSelf('pathfinder', 'Pathfinder', 'Run 35% faster for 10s.', 'pathfinder', 10, { speed: 35 }),
      S('forage', 'Forage', 'Restores 30% of your health.', { cast: x => x.heal(x.me, x.maxHp * 0.3) }),
      S('bark', 'Bark Skin', 'Grants a shield of 25% of your health for 10s.', { cast: x => x.shield(x.me, x.maxHp * 0.25, 10) }),
      S('ambush', 'Ambush Preparation', 'Your first shot from hiding deals double damage on top of the stealth bonus.', { cast: x => x.ambush('prep', { more: () => 2 }) }),
    ],
    killshot: [
      killsReady('trophy', 'Trophy Hunter', 'A kill cuts its remaining wait by 50%.', 0.5),
      passes('passing', 'Passing Shot', 'Pierces everything in its path.'),
      S('skull', 'Skull Shot', '50% chance to stun for 2.5s.', { hit: (x, m) => { if (x.chance(50)) x.freeze(m, 2.5); } }),
      explode('clean', 'Clean Finish', 'Explodes on impact: 35% damage within 3.5m.'),
      S('lone', 'Lone Wolf', '50% more damage if no other enemy is within 5m of the target.', { bonus: (x, m) => alone(x, m) ? 0.5 : 0 }),
    ],
    starfall: [
      explode('star', 'Falling Star', 'Explodes on impact: 35% damage within 3.5m.'),
      burnGround('trail', 'Burning Trail', 'Leaves 2.5m burning ground for 4s: 50% of your power each second plus a burn.'),
      passes('comet', 'Comet', 'Pierces everything in its path.'),
      S('starburn', 'Starburn', 'Burns enemies for 50% over 4s.', { hit: (x, m) => x.burn(m, x.blow * 0.5, 4) }),
      second('second', 'Second Star', 0.45, 'A second arrow follows for 45% damage.'),
    ],
  };

  for (const cls of Object.values(CLASSES)) for (const sk of cls.skills) if (LIST[sk.id]) sk.subs = LIST[sk.id];
}
