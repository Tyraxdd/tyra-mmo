// Hover boxes for spells, talents and items. They are rebuilt while you hover, so they
// always show what your gear, talents and buffs give right now.
'use strict';

const STAT_NAMES = {
  damage: 'weapon damage', strength: 'Strength', agility: 'Agility', intellect: 'Intellect', stamina: 'Stamina',
  luck: 'Luck', armor: 'Armor', haste: 'Haste', speed: 'Speed', hp: 'health', power: 'damage and healing', regen: 'mana regeneration', manahit: 'mana to your group on a hit', dodge: 'dodge charge',
};

function createTooltips(getSim) {
  const box = document.createElement('div');
  box.id = 'tip';
  box.className = 'frame';
  box.hidden = true;
  document.body.appendChild(box);
  let owner = null, write = null, comparing = false;
  // Shift held over an item in your bag puts what you are wearing next to it.
  const shift = e => { if (comparing !== e.shiftKey) { comparing = e.shiftKey; refresh(); } };
  addEventListener('keydown', shift);
  addEventListener('keyup', shift);
  addEventListener('blur', () => { comparing = false; });

  function hide() { owner = null; box.hidden = true; }
  function refresh() {
    if (!owner) return;
    if (!owner.isConnected || !owner.getClientRects().length) return hide();
    const html = write();
    if (!html) return hide();
    if (box.dataset.html !== html) box.innerHTML = box.dataset.html = html;
    box.hidden = false;
    const at = owner.getBoundingClientRect(), own = box.getBoundingClientRect();
    // on the bar at the foot of the screen it sits above, so the other slots stay in sight; elsewhere, beside
    const bar = owner.closest('#bottom');
    const left = bar ? Math.min(innerWidth - own.width - 4, at.left + (at.width - own.width) / 2)
      : at.left - own.width - 8 >= 0 && at.left > innerWidth / 2 ? at.left - own.width - 8 : Math.min(innerWidth - own.width - 4, at.right + 8);
    let top = bar ? bar.querySelector('.barrow').getBoundingClientRect().top - own.height - 8 : Math.min(innerHeight - own.height - 4, at.top);
    // a box from a window (spell book, talents, bag) keeps off the action bar too, wherever you have dragged it
    const row = !bar && document.querySelector('#bottom .barrow')?.getBoundingClientRect();
    if (row && row.height && left < row.right && left + own.width > row.left && top < row.bottom && top + own.height > row.top) {
      top = row.top - own.height - 8 >= 4 ? row.top - own.height - 8 : row.bottom + 8 + own.height <= innerHeight ? row.bottom + 8 : 4;
    }
    const zoom = +getComputedStyle(document.documentElement).getPropertyValue('--hud') || 1;     // the box is scaled with the HUD
    box.style.left = Math.max(4, left) / zoom + 'px';
    box.style.top = Math.max(4, top) / zoom + 'px';
  }
  function attach(el, html) {
    el.removeAttribute('title');
    el.onmouseenter = e => { comparing = !!e.shiftKey; owner = el; write = html; refresh(); };
    el.onmouseleave = hide;
  }

  const span = r => r.min === r.max ? r.min : `${r.min}–${r.max}`;
  const secs = n => `${+n.toFixed(1)}s`;
  const line = (text, cls = '') => `<div class="${cls}">${text}</div>`;

  // The main number of a spell, for comparing with the next rank.
  function headline(v) {
    if (v.damage) return `${span(v.damage)} damage${v.duration ? ' a tick' : ''}`;
    if (v.heal) return `${span(v.heal)} healing`;
    if (v.shield) return `${v.shield} absorbed`;
    if (v.buff) return v.buff.map(([k, n]) => `+${n}% ${STAT_NAMES[k]}`).join(', ');
    return '';
  }

  function spell(id, { nextRank } = {}) {
    const sim = getSim(), v = sim.preview(id), sk = v.sk;
    const cast = v.instant ? 'Instant (ready)' : v.castTime ? secs(v.castTime) + ' cast' : 'Instant';
    let html = `<b>${sk.name}</b> <span class="dim">${v.rank ? `Rank ${v.rank}` : `Learned at level ${sk.level}`}</span>`;
    html += line([`${v.cost} mana`, cast, v.cd ? secs(v.cd) + ' cooldown' : ''].filter(Boolean).join(' · '), 'dim');
    const reach = [sk.kind === 'damage' || sk.atTarget ? `${sk.range}m range` : '', v.radius ? `${+v.radius.toFixed(1)}m radius` : ''].filter(Boolean);
    if (reach.length) html += line(reach.join(' · '), 'dim');
    // the lines below give the live duration, so drop the printed one
    html += line(v.duration ? sk.desc.replace(/ for \d+s/, '') : v.shield ? sk.desc.replace(/^Absorbs damage for 8s\.$/, 'A protective shield.') : sk.desc);
    if (v.damage) {
      const who = sk.kind === 'aoe' ? ' to each enemy' : sk.hit ? ' to each enemy where you land' : '';
      const when = v.duration ? `${sk.every ? ` every ${+sk.every.toFixed(2)}s` : ' every second'} for ${secs(v.duration)}` : sk.trap ? ' when sprung' : sk.orb ? ` per ice volley, every ${secs(sk.orb.every)} for ${secs(sk.orb.time)}` : '';
      html += line(`Damage: <b>${span(v.damage)}</b>${who}${when}`, 'num');
      html += line(`Critical (${Math.round(v.crit)}%): ${span(v.critDamage)}`, 'num');
    }
    if (v.heal) html += line(`Heals: <b>${span(v.heal)}</b>${v.overTime ? `, then ${v.overTime} over ${secs(sk.hot)}` : ''}`, 'good');
    if (v.selfHeal && !v.leech) html += line(`Heals you for ${v.selfHeal}${v.duration ? ' in total while you stand in it' : ''}`, 'good');
    if (v.shield) html += line(`Absorbs <b>${v.shield}</b> damage for 8s`, 'good');
    if (v.mods.selfShield) html += line(`Also shields you for ${v.mods.selfShield}`, 'good');
    if (v.buff) html += line(`${headline(v)} for ${secs(sk.dur)}`, 'good');
    if (v.poison) html += line(`Poison: ${v.poison} a second for 8s, stacks ${POISON_STACKS} times`, 'num');
    if (v.finisher) html += line(`×${v.finisher} damage below 35% health`);
    if (v.low) html += line(`+${v.low}% damage below 35% health`);
    if (sk.shatter) html += line(`×${sk.shatter} damage to slowed or frozen enemies`);
    if (v.held) html += line(`+${v.held}% damage to slowed or frozen enemies`);
    if (v.heldCrit) html += line(`+${v.heldCrit}% critical chance on slowed or frozen enemies`);
    if (v.burn) html += line(`Burns for ${v.burn}% extra over 4s`);
    if (v.slow) html += line(`Slows for ${secs(v.slow)}`);
    if (sk.freeze) html += line(`Holds in place for ${secs(sk.freeze)}`);
    if (v.freezeChance) html += line(`${v.freezeChance}% chance to freeze for 3s`);
    if (v.leech) html += line(`Heals you for ${v.selfHeal ? `${v.selfHeal}, plus ` : ''}${Math.round(v.leech * 100)}% of the damage you deal`, 'good');
    if (v.ambush) html += line(`From stealth: ×${+v.ambush.toFixed(2)} damage`);
    if (sk.kind === 'blink') html += line(sk.rush ? `Rushes to a target within ${sk.base}m, or ${sk.base}m ahead` : sk.behind ? `Moves you behind a target within ${sk.base}m` : `Moves you ${sk.base}m`);
    if (sk.kind === 'reset') html += line(`Resets: ${sk.reset.map(other => sim.findSkill(other).name).join(', ')}`);
    if (v.petDamage) html += line(`Minion: ${span(v.petDamage)} damage every ${+(200 / (100 + getSim().stats().haste)).toFixed(1)}s, ${v.petHealth} health`, 'num') + line('It has your critical chance, critical damage, armor and haste.', 'num');
    for (const s of pickedSubs(sim.character, sk)) html += line(`${s.name}: ${s.desc}`, 'subline');
    if (nextRank && v.rank && v.rank < SKILL_MAX) {
      const next = headline(sim.preview(id, v.rank + 1));
      if (next) html += line(`Next rank: ${next}`, 'next');
    }
    return html;
  }

  function talent(id) {
    const sim = getSim();
    const tree = sim.trees.find(t => t.nodes.some(n => n.id === id)), node = tree.nodes.find(n => n.id === id);
    const why = sim.blocked(id);
    if (node.spell) return spell(id) + line(why || 'Click to unlock this spell', why ? 'bad' : 'next');
    const rank = sim.character.ranks[id] || 0;
    const covered = sim.cls.skills.filter(sk => (node.spells || tree.spells).includes(sk.id));
    const total = count => sentence(Object.entries(node.fx || { [node.effect]: node.value })
      .map(([k, n]) => k === 'procChance' ? `${n * count}% chance of an instant ${sim.findSkill(node.instant).name}`
        : fxText(k, n * count, strengthWord(covered.filter(AFFECTS.dmg)))).join(', '));
    let html = `<b>${node.name}</b> <span class="dim">${rank}/${node.max}</span>` + line(node.desc);
    if (rank) html += line(`Now: ${total(rank)}`, 'num');
    if (rank < node.max) html += line(`Next point: ${total(rank + 1)}`, 'next');
    if (why) html += line(why, 'bad');
    return html;
  }

  const statLines = item => Object.entries(item.stats).map(([k, n]) =>
    k === 'damage' && item.range ? `${item.range[0]}–${item.range[1]} weapon damage` : `+${n} ${STAT_NAMES[k]}`);

  function item(it) {
    const sim = getSim(), worn = sim.character.equip;
    let html = `<b class="${it.rarity}">${it.name}${it.up ? ' +' + it.up : ''}</b>` + line(`Level ${it.level} ${it.rarity} ${it.slot}${it.armorType ? ' · ' + it.armorType : ''}`, 'dim');
    if (it.elite) html += '<div><span class="elitetag">Elite</span> <span class="dim">never auto scrapped</span></div>';
    for (const text of statLines(it)) html += line(text);
    if (it.skill) html += line(`+${it.skill.n} to ${it.skill.name}`, 'next');
    if (it.from) html += line(`Found in ${it.from}`, 'dim');
    if (!sim.canWear(it)) html += line(it.forClass ? `Made for ${CLASSES[it.forClass].name}s` : 'Too heavy for your class', 'bad');
    const places = EQUIP_SLOTS.filter(s => s.type === it.slot).map(s => s.id);
    if (places.some(id => worn[id] === it)) return html + line('Equipped', 'next');
    const rivals = places.map(id => worn[id]).filter(Boolean);
    if (comparing && rivals.length) {
      const card = other => `<b class="${other.rarity}">${other.name}${other.up ? ' +' + other.up : ''}</b>`
        + line(`Level ${other.level} ${other.rarity} ${other.slot}${other.armorType ? ' · ' + other.armorType : ''}`, 'dim')
        + statLines(other).map(text => line(text)).join('') + (other.skill ? line(`+${other.skill.n} to ${other.skill.name}`, 'next') : '');
      // the difference is against the one that would be swapped out
      const against = worn[places.find(id => !worn[id])] ? null : worn[places[0]];
      if (against) {
        html += line(`Compared with ${against.name}:`, 'dim');
        if ([...Object.keys(it.stats), ...Object.keys(against.stats)].every(k => (it.stats[k] || 0) === (against.stats[k] || 0))) html += line(`Same attributes`, `dim`);
          for (const k of new Set([...Object.keys(it.stats), ...Object.keys(against.stats)])) {
          const n = tenth((it.stats[k] || 0) - (against.stats[k] || 0));
          if (n) html += line(`${n > 0 ? '+' : ''}${n} ${STAT_NAMES[k]}`, n > 0 ? 'good' : 'bad');
        }
      }
      return `<div class="compare"><div>${line('This item', 'dim')}${html}</div>`
        + rivals.map(other => `<div>${line('Wearing', 'next')}${card(other)}</div>`).join('') + '</div>';
    }
    if (rivals.length) html += line('Hold Shift to compare', 'dim');
    const current = worn[places.find(id => !worn[id])] || worn[places[0]];
    if (current && sim.canWear(it)) {
      if (current.skill) html += line(`Worn now also gives +${current.skill.n} to ${current.skill.name}`, 'dim');
      const changes = [...new Set([...Object.keys(it.stats), ...Object.keys(current.stats)])]
        .map(k => [k, tenth((it.stats[k] || 0) - (current.stats[k] || 0))]).filter(([, n]) => n);
      html += line(`Compared with ${current.name}:`, 'dim');
      for (const [k, n] of changes) html += line(`${n > 0 ? '+' : ''}${n} ${STAT_NAMES[k]}`, n > 0 ? 'good' : 'bad');
    }
    return html;
  }

  return { attach, refresh, hide, spell, talent, item };
}
