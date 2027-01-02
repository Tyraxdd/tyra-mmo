// What a sub-talent's hooks may do (classsubs.js). sim.js hands in its own workings as `d`; each cast gets one of
// these, which stays with the cast's bolts and ground patches. Rules only, no graphics.
'use strict';

// marks a sub-talent leaves on a monster; all run down by themselves
const MARK_TIMERS = ['sunderT', 'condemnT', 'noHealT', 'blindT', 'sluggishT', 'cowedT', 'guiltyT', 'glacialT', 'reverbT', 'rootT', 'mireT',
  'singedT', 'boltedT', 'shareT'];

function subKit(d, cast) {
  const { p, me, c, id, sk } = cast.of;
  const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  // every area asked for goes as far further as your talents reach (anything under 1m only picks out one enemy)
  const wide = r => r >= 1 ? r + d.reach() : r;
  const x = {
    wide,
    d: {}, me, p, c, id, sk, last: false, crit: false, over: 0,
    // the enemy this cast was aimed at, whatever you have picked since
    foe: cast.target && !cast.target.spot ? cast.target : null,
    blow: cast.blow, radius: cast.radius, cost: cast.cost, from: cast.from, spot: cast.spot || { x: p.x, z: p.z },
    get power() { return d.stats().power; },
    get maxHp() { return d.stats().maxHp; },
    get maxMana() { return d.manaMax(); },
    st: () => d.stats(),
    armor: () => d.stats().armor,
    now: () => d.clock(),
    chance: pct => Math.random() * 100 < pct,

    // ---- enemies ----
    foes: (at, r) => d.within(at, wide(r)),
    others: (at, r, n) => d.within(at, wide(r)).filter(m => m !== at && gap(m, at) > 0.05).sort((a, b) => gap(a, at) - gap(b, at)).slice(0, n),
    line(a, b, width) {
      const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz) || 1, mid = { x: a.x + dx / 2, z: a.z + dz / 2 };
      width = wide(width);
      return d.within(mid, len / 2 + width).filter(m => {
        const along = ((m.x - a.x) * dx + (m.z - a.z) * dz) / len, off = Math.abs((m.x - a.x) * dz - (m.z - a.z) * dx) / len;
        return along > -0.5 && along < len + 0.5 && off <= width + m.def.size * 0.5;
      });
    },
    beyond(m, length) { const far = gap(p, m) || 1; return { x: m.x + (m.x - p.x) / far * length, z: m.z + (m.z - p.z) / far * length }; },
    gap: m => gap(p, m),
    attackers: () => d.within(p, 7).filter(m => m.angry).length,
    afflictions: m => [m.burnT, m.poisonT, m.bleedT, m.slowT, m.freezeT, m.weakT, m.sunderT, m.markT, m.blindT, m.sluggishT].filter(t => t > 0).length,

    // ---- doing things to them ----
    dmg: (m, amount) => m.deadT > 0 ? 0 : d.strike(m, amount, id),      // an extra blow: sets no hooks off again
    raw: (m, amount) => d.hurt(m, amount, false, id),
    // nothing is left on the fallen, or it would still be there when they come back
    set: (m, key, t) => { if (!(m.deadT > 0)) m[key] = Math.max(m[key] || 0, t); },
    slow: (m, t) => x.set(m, 'slowT', t),
    freeze: (m, t) => x.set(m, 'freezeT', t),
    root: (m, t) => x.set(m, 'rootT', t),
    afflict: m => d.afflict(m, sk, id),      // what the spell itself leaves: poison, slow, stun
    // counts kept on an enemy, one per spell and kind; forgotten `secs` after the last
    stacked: (m, tag) => { const s = m.stacks?.[id + tag]; return s && s.until > d.clock() ? s.n : 0; },
    stack(m, tag, secs) { const n = x.stacked(m, tag) + 1; (m.stacks ||= {})[id + tag] = { n, until: d.clock() + secs }; return n; },
    blows: m => d.blows(m),     // how many spell blows in a row you have just landed on it
    // a burn that ground keeps topped up, without piling on itself
    sear(m, total, secs) {
      if (m.deadT > 0) return;
      if (!(m.burnT > 0)) { m.burnTick = 1; m.burnDps = 0; }
      m.burnT = secs; m.burnBy = me; m.burnDps = Math.max(m.burnDps, total / secs);
    },
    burn(m, total, secs) {
      if (m.deadT > 0) return;
      if (c.classId === 'wizard') secs = IGNITE_SECS;
      const left = m.burnT > 0 ? m.burnDps * m.burnT : 0;
      if (!(m.burnT > 0)) m.burnTick = 1;
      m.burnT = secs; m.burnBy = me; m.burnDps = (left + total) / secs;
    },
    // Every bleed is its own: it runs three seconds, any number of them overlap, and none renews another.
    bleedFoe(m, total) {
      if (m.deadT > 0) return;
      if (!(m.bleedT > 0)) m.bleeds = [];
      m.bleeds.push({ left: BLEED_TICKS, beat: 1, each: total / BLEED_TICKS, by: me });
      m.bleedStacks = m.bleeds.length;
      m.bleedT = BLEED_TICKS;       // the newest is the last to run out
    },
    poison(m, dps, secs = 8) {
      if (m.deadT > 0) return;
      d.addPoison(m, dps, secs);
      
    },
    // holds its next attack back, and stops whatever it was winding up (bosses keep their warned attacks)
    stagger(m, t) {
      if (m.deadT > 0) return;
      m.attackT = Math.max(m.attackT || 0, 0) + t;
      m.habitT = (m.habitT || 0) + t;
      if (!m.def.boss && m.fight) m.fight.casts.length = 0;
    },
    purge(m) { m.shell = 0; m.mendT = 8; if (m.fight) m.fight.shield = false; },
    casting: m => !!m.fight?.casts.length,
    // for a kill reward: counts even if something else finishes the enemy off after this spell hit it
    onKill: (m, fn) => x.onDeath(m, 'reset:' + id + ':' + d.name(), fn, RESET_WINDOW),
    onDeath: (m, key, fn, secs = 8) => { if (m.deadT > 0) fn(); else (m.deaths ||= new Map()).set(key, { fn, until: d.clock() + secs }); },
    drag: (m, to, most) => d.drag(m, to, most),
    shove(m, from, to, far) {    // away from `from`, in the direction of `to`
      if (m.def.boss || m.champion || m.deadT > 0) return;
      const dx = to.x - from.x, dz = to.z - from.z, len = Math.hypot(dx, dz) || 1;
      d.shift(m, { x: m.x + dx / len * far, z: m.z + dz / len * far });
    },

    // ---- things that happen later, or stay on the ground ----
    later: (t, fn) => d.later(t, fn),
    during(secs, fn, every = 0.5) { for (let t = every; t <= secs + 0.01; t += every) d.later(t, fn); },
    ring: (at, r) => d.emit('land', { x: at.x, z: at.z, radius: wide(r), id }),
    burst(at, r, amount, each) {
      d.emit('land', { x: at.x, z: at.z, radius: wide(r), id });
      const hits = d.within(at, wide(r));
      for (const m of hits) { x.dmg(m, amount); if (m.deadT <= 0) each?.(m); }
      return hits;
    },
    // ground with a `tag` takes the place of the last one with it
    patch: (at, r, secs, every, tick, tag) => d.patch({ x: at.x, z: at.z }, wide(r), secs, every, tick, id, tag),
    // like during, but starting it again ends the one before, so it never piles up
    only(tag, secs, fn, every) {
      const token = {}, running = (p.running ||= {});
      running[id + tag] = token;
      x.during(secs, () => { if (running[id + tag] === token) fn(); }, every);
    },
    // `most` lines of this spell can lie at once; one more puts out the oldest
    trail(a, b, width, secs, amount, most = 1) {
      const from = { x: a.x, z: a.z }, to = { x: b.x, z: b.z }, n = Math.max(1, Math.round(gap(from, to) / 3));
      const token = {}, lines = ((p.running ||= {})[id + 'lines'] ||= []);
      lines.push(token);
      while (lines.length > most) lines.shift();
      x.during(secs, () => {
        if (!lines.includes(token)) return;
        for (let i = 0; i <= n; i++) d.emit('land', { x: from.x + (to.x - from.x) * i / n, z: from.z + (to.z - from.z) * i / n, radius: wide(width), id, faint: true });
        for (const m of x.line(from, to, width)) x.dmg(m, amount * 0.5);
      });
    },
    bolt(from, to, time, land) {
      d.emit('bolt', { by: p, hop: true, from: { x: from.x, z: from.z }, to: { x: to.x, z: to.z }, color: cast.color, time, id, aim: to });
      if (land) d.later(time, land);
    },

    // ---- you and your group ----
    friends: () => d.friends().filter(a => gap(a.p, p) < 30),
    neediest: (except) => d.friends().filter(a => a !== except && gap(a.p, p) < 25).sort((a, b) => a.p.hp / a.stats().maxHp - b.p.hp / b.stats().maxHp)[0] || null,
    heal: (a, amount) => a.heal(amount),
    shield(a, amount, secs = 8) { a.p.shield = Math.max(a.p.shield || 0, Math.round(amount)); a.p.shieldT = Math.max(a.p.shieldT || 0, secs); },
    ward: (a, w) => (a.p.wards ||= []).push(w),
    buff(a, tag, secs, mods, from) { a.p.buffs[id + ':' + tag] = { t: secs, mods, from }; },
    unbind: a => { a.p.rooted = 0; a.p.mired = 0; },
    bleed: amount => { p.hp = Math.max(1, p.hp - Math.round(amount)); },
    mana: pct => { p.mana = Math.min(d.manaMax(), p.mana + d.manaMax() * pct / 100); },
    giveMana: (a, pct) => { const most = manaMax(a.c.level); a.p.mana = Math.min(most, a.p.mana + most * pct / 100); },
    charge: n => d.charge(n),      // Arcane Charges
    spark: n => d.spark(n),        // and the thirds of one
    spend(amount) { const spent = Math.min(p.mana, amount); p.mana -= spent; return spent; },
    refund: share => { p.cds[id] = (p.cds[id] || 0) * share; },
    ready: () => { p.cds[id] = 0; },
    empower(school, share) { (p.empower ||= {})[school] = share; },
    reset: spell => { p.cds[spell] = 0; },
    hasten(a, share) { for (const k of Object.keys(a.p.cds)) a.p.cds[k] *= 1 - share; },
    nextHeal: share => { p.healBoost = share; },
    // your minion keeps these for `secs`, or until it is summoned again
    pet: (tag, what, secs) => { (p.petMods ||= {})[tag] = secs ? { ...what, until: d.clock() + secs } : what; },
    // your next strike from stealth: harder by `more()`, and `strike(target)` as it goes
    ambush: (tag, what) => { (p.ambush ||= {})[tag] = what; },
    // enemies bound together take a share of each other's wounds
    link(list, secs) { for (const m of list) { m.shareT = secs; m.shareWith = list; } },
    // keep a ground patch or spin going longer (a blow that has none strikes once more instead)
    extend(n = 1) {
      const z = cast.mods?.patchZone;
      if (z) { if ((z.extended || 0) < 6) { z.extended = (z.extended || 0) + n; z.left += n; z.t += n * z.every; } }
      else if ((cast.again || 0) < 6) { cast.again = (cast.again || 0) + n; d.later(0.3 * cast.again, () => x.burst(p, x.radius, x.blow * 0.5)); }
    },
    springTraps: () => d.springTraps(id),
  };
  return x;
}
