// Talent specs for every class except the wizard (trees.js). Numbers are per rank.
'use strict';

// Bonuses that count for the whole character rather than for certain spells.
const GLOBAL_FX = ['regen', 'hp', 'armor', 'power', 'block', 'leech', 'spread', 'petdmg', 'pethp', 'stealthdmg'];

// Which spells each kind of spell bonus can actually change.
const hurts = sk => sk.kind === 'damage' || sk.kind === 'aoe';
const AFFECTS = {
  dmg: sk => hurts(sk) || sk.kind === 'heal' || sk.kind === 'shield' || sk.hit > 0,
  cast: sk => CAST_TIME[sk.id] > 0,
  cd: sk => sk.cd > 0,
  mana: sk => MANA_COST[sk.id] > 0,
  radius: sk => sk.radius > 0,
  crit: sk => hurts(sk) || sk.kind === 'heal', critdmg: sk => hurts(sk) || sk.kind === 'heal', exec: hurts, burn: hurts, frozendmg: hurts, frozencrit: hurts, frostbite: hurts,
  poison: sk => sk.poison > 0,
  zonedur: sk => sk.zone > 0,
  slowdur: sk => sk.slow > 0,
};
const listNames = names => names.length < 2 ? names.join('') : names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1];
// "damage", "healing", "shield strength": what a strength bonus raises for these spells
function strengthWord(spells) {
  const words = [spells.some(sk => hurts(sk) || sk.hit) && 'damage', spells.some(sk => sk.kind === 'heal') && 'healing', spells.some(sk => sk.kind === 'shield') && 'shield strength'];
  return listNames(words.filter(Boolean)) || 'effect';
}
// One bonus in plain words. n is the amount, word only matters for dmg.
function fxText(key, n, word = 'damage') {
  const v = +(+n).toFixed(1);
  return {
    dmg: `${v}% more ${word}`, cast: `${v}% faster casting`, cd: `${v}% shorter cooldown`, mana: `${v}% less mana`,
    radius: `${v}m wider area`, crit: `+${v}% critical chance`, critdmg: `critical hits do ${v}% more`,
    exec: `${v}% more damage to enemies below 35% health`, burn: `burns for ${v}% extra damage over 4s`,
    poison: `${v}% more poison damage`, zonedur: `lasts ${v}s longer on the ground`, slowdur: `slows last ${v}s longer`,
    frozendmg: `${v}% more damage to slowed or frozen enemies`, frozencrit: `+${v}% critical chance on slowed or frozen enemies`,
    frostbite: `${v}% chance to freeze for 3s`,
    regen: `+${v}% mana regeneration`, hp: `+${v}% maximum health`, armor: `+${v}% armor`, power: `+${v}% to all your damage and healing`,
    block: `+${v}% chance to block a hit`, leech: `heals you for ${v}% of the damage you deal`,
    spread: `${v}% chance each second for your poison to spread`, petdmg: `+${v}% minion damage`, pethp: `+${v}% minion health`,
    stealthdmg: `+${v}% damage when attacking from stealth`, dual: 'wield a sword in each hand',
    procChance: `${v}% chance`, clearcast: `${v}% chance of a free spell`,
  }[key];
}
const sentence = text => text[0].toUpperCase() + text.slice(1);
// spec: [name, colour, spells its bonuses cover, [row1a, row1b, row2a, row2b, row3, spell, row4a, row4b, spell, row6, capstone]]
// a talent: [icon, name, max, { effect: per rank }]; a spell node: the spell id.
const PLACES = [[0, 1], [0, 2], [1, 1], [1, 2], [2, 2], [2, 1], [3, 1], [3, 2], [4, 1], [5, 1], [6, 1]];
function buildSpec(classId, index, [name, color, listed, list]) {
  // the spell unlocked inside a tree is helped by that tree's talents too
  const spells = [...new Set([...listed, ...list.filter(entry => typeof entry === 'string')])];
  const known = CLASSES[classId].skills.filter(sk => spells.includes(sk.id));
  const nodes = list.map((entry, i) => {
    const [tier, col] = PLACES[i];
    if (typeof entry === 'string') return spell(entry, tier, col);
    const [icon, title, max, fx] = entry;
    // bonuses that change the same spells share one list of names
    const groups = new Map();
    for (const [k, v] of Object.entries(fx)) {
      const general = GLOBAL_FX.includes(k) || k === 'dual';
      const changed = general ? [] : known.filter(AFFECTS[k]);
      const who = general ? '' : listNames(changed.map(sk => sk.name));
      if (!groups.has(who)) groups.set(who, []);
      groups.get(who).push(fxText(k, v, strengthWord(changed)));
    }
    const each = max > 1 ? ' per rank' : '';
    const desc = [...groups].map(([who, texts]) => (who ? `${who}: ${texts.join(', ')}` : sentence(texts.join(', '))) + `${each}.`).join(' ');
    return talent(`${classId}${index}_${i}`, tier, col, icon, title, max, desc, fx, i === 10 ? { req: `${classId}${index}_9` } : {});
  });
  return { name, color, deep: true, spells, nodes };
}
const CLASS_SPECS = {
  paladin: [
    ['Bulwark', '#6aa6ee', ['strike', 'hammer', 'taunt', 'wall', 'slam', 'guardian', 'blessing'], [
      ['🛡️', 'Shield Training', 5, { block: 2 }], ['❤️', 'Toughness', 5, { hp: 3 }], ['⛓️', 'Iron Skin', 3, { armor: 8 }], ['📢', 'Loud Challenge', 3, { radius: 1 }], ['🧱', 'Mason', 3, { dmg: 8 }], 'aegisguard',
      ['⏱️', 'Vigilance', 3, { cd: 7 }], ['🔰', 'Deflection', 2, { block: 4 }], ['🏔️', 'Unmoving', 2, { hp: 5 }], ['💪', 'Steadfast', 3, { armor: 6, hp: 2 }], ['👑', 'Last Bastion', 1, { block: 12, armor: 20 }]]],
    ['Hallowed', '#ffd35a', ['consecrate', 'handsheal', 'holylight', 'verdict', 'champion'], [
      ['✝️', 'Holy Ground', 5, { dmg: 4 }], ['💧', 'Devotion', 5, { regen: 5 }], ['⏳', 'Lasting Faith', 3, { zonedur: 1 }], ['⭕', 'Wide Blessing', 3, { radius: 0.5 }], ['💖', 'Healing Hands', 3, { dmg: 6 }], 'sunburst',
      ['🔥', 'Purging Fire', 3, { burn: 8 }], ['💧', 'Frugal Prayer', 2, { mana: 10 }], ['⏱️', 'Zeal', 2, { cd: 8 }], ['🩸', 'Grace', 3, { leech: 0.7 }], ['👑', 'Sacred Heart', 1, { dmg: 20, zonedur: 2 }]]],
    ['Fury', '#e05a5a', ['strike', 'hammer', 'whirl', 'verdict', 'champion', 'charge'], [
      ['💪', 'Might', 5, { power: 2 }], ['🔨', 'Heavy Blows', 5, { dmg: 4 }], ['🎯', 'Keen Edge', 3, { crit: 4 }], ['⏩', 'Relentless', 3, { cd: 6 }], ['💥', 'Crushing', 3, { critdmg: 12 }], 'whirl',
      ['😡', 'Judgement', 3, { exec: 7 }], ['🩸', 'Bloodlust', 2, { leech: 1 }], ['💪', 'Zealot', 2, { power: 3 }], ['⚔️', 'Crusade', 3, { dmg: 5 }], ['👑', 'Avenger', 1, { crit: 10, dmg: 10 }]]],
  ],
  priest: [
    ['Radiance', '#ffd35a', ['smite', 'holyfire', 'penance', 'holynova', 'pillar'], [
      ['🔆', 'Zeal', 5, { dmg: 4 }], ['⏩', 'Fervor', 5, { cast: 4 }], ['🎯', 'Piercing Light', 3, { crit: 4 }], ['🔥', 'Holy Burn', 3, { burn: 8 }], ['⭕', 'Wide Light', 3, { radius: 0.6 }], 'sunspear',
      ['💥', 'Brilliance', 3, { critdmg: 12 }], ['💧', 'Clarity', 2, { mana: 10 }], ['😇', 'Wrath', 2, { exec: 10 }], ['💫', 'Radiant Power', 3, { power: 3 }], ['👑', 'Living Sun', 1, { dmg: 20, cast: 10 }]]],
    ['Mercy', '#7fe08a', ['mend', 'renew', 'greatheal', 'bloom', 'hymn'], [
      ['🤲', 'Gentle Hands', 5, { dmg: 5 }], ['💧', 'Meditation', 5, { regen: 6 }], ['⏩', 'Swift Mercy', 3, { cast: 6 }], ['❤️', 'Vigor', 3, { hp: 4 }], ['💖', 'Overflowing', 3, { dmg: 6 }], 'bloom',
      ['💧', 'Frugal Mercy', 3, { mana: 8 }], ['⏱️', 'Ready Prayer', 2, { cd: 10 }], ['🎯', 'Blessed Touch', 2, { crit: 6 }], ['🌿', 'Renewal', 3, { dmg: 5 }], ['👑', 'Miracle', 1, { dmg: 25, mana: 15 }]]],
    ['Warding', '#8fc4ff', ['aegis', 'sanctuary', 'fortitude', 'inspire', 'shackle'], [
      ['🙏', 'Faith', 5, { hp: 3 }], ['⛓️', 'Guarded', 5, { armor: 6 }], ['🔷', 'Stronger Wards', 3, { dmg: 10 }], ['⏱️', 'Watchful', 3, { cd: 8 }], ['💧', 'Calm Mind', 3, { regen: 8 }], 'aegis',
      ['⭕', 'Far Reach', 3, { radius: 0.6 }], ['💧', 'Thrift', 2, { mana: 12 }], ['🧘', 'Steadfast', 2, { power: 4 }], ['🔰', 'Unbroken', 3, { block: 3 }], ['👑', 'Guardian Angel', 1, { hp: 10, armor: 20 }]]],
  ],
  warrior: [
    ['Twin Blades', '#e05a5a', ['throwaxe', 'thirst', 'execute', 'cripple', 'rampage', 'cleave'], [
      ['💪', 'Strength', 5, { power: 2 }], ['🗡️', 'Honed Steel', 5, { dmg: 4 }], ['🎯', 'Precision', 3, { crit: 4 }], ['⏩', 'Momentum', 3, { cd: 6 }], ['⚔️', 'Dual Wield', 1, { dmg: 18, dual: 1 }], 'twinstrike',
      ['💥', 'Cruelty', 3, { critdmg: 12 }], ['😡', 'Finisher', 2, { exec: 10 }], ['🩸', 'Frenzied Cuts', 2, { leech: 1 }], ['⚔️', 'Sword Master', 5, { dmg: 3 }], ['👑', 'Blade Lord', 1, { crit: 10, dmg: 10 }]]],
    ['Bloodstorm', '#c23a5a', ['cyclone', 'clap', 'quake', 'thirst'], [
      ['🌀', 'Whirling', 5, { dmg: 4 }], ['🩸', 'Bloodthirst', 5, { leech: 0.4 }], ['⭕', 'Long Blades', 3, { radius: 0.5 }], ['⏱️', 'Unending', 3, { cd: 8 }], ['❤️', 'Thick Blood', 3, { hp: 4 }], 'leapquake',
      ['💧', 'Second Breath', 3, { regen: 8 }], ['🎯', 'Red Edge', 2, { crit: 5 }], ['🔥', 'Open Wounds', 2, { burn: 12 }], ['🩸', 'Feast', 3, { leech: 0.5 }], ['👑', 'Eye of the Storm', 1, { dmg: 20, leech: 1.5 }]]],
    ['Guardian', '#8a96a6', ['shout', 'grit', 'clap', 'throwaxe'], [
      ['❤️', 'Vitality', 5, { hp: 3 }], ['⛓️', 'Plate Mastery', 5, { armor: 6 }], ['🛡️', 'Parry', 3, { block: 3 }], ['📣', 'Booming Voice', 3, { radius: 1 }], ['🏔️', 'Hardened', 3, { hp: 4 }], 'laststand',
      ['⏱️', 'Readiness', 3, { cd: 8 }], ['💪', 'Iron Will', 2, { dmg: 15 }], ['🔰', 'Wall of Steel', 2, { block: 4 }], ['🩸', 'Recovery', 3, { leech: 0.7 }], ['👑', 'Juggernaut', 1, { hp: 12, armor: 20 }]]],
  ],
  rogue: [
    ['Shadow', '#8a7ac8', ['shadowstep', 'vanish', 'refresh', 'evade', 'smoke'], [
      ['🌑', 'Ambusher', 5, { stealthdmg: 8 }], ['💪', 'Nimble', 5, { power: 2 }], ['⏱️', 'Elusive', 3, { cd: 8 }], ['🌫️', 'Slippery', 3, { block: 3 }], ['💧', 'Quiet Steps', 3, { regen: 8 }], 'shadowstrike',
      ['🎯', 'Opening', 3, { crit: 4 }], ['❤️', 'Survivor', 2, { hp: 5 }], ['⏱️', 'Master of Shadows', 2, { cd: 10 }], ['🗡️', 'Deep Ambush', 3, { stealthdmg: 12 }], ['👑', 'Phantom', 1, { cd: 20, stealthdmg: 30 }]]],
    ['Venom', '#7fc84a', ['poisonblade', 'fan', 'knife'], [
      ['🧪', 'Potent Toxins', 5, { poison: 8 }], ['💧', 'Thrifty', 5, { mana: 6 }], ['🐍', 'Contagion', 3, { spread: 8 }], ['⏩', 'Quick Hands', 3, { cd: 8 }], ['⭕', 'Wide Fan', 3, { radius: 0.6 }], 'plague',
      ['💉', 'Virulence', 3, { poison: 10 }], ['🎯', 'Weak Points', 2, { crit: 6 }], ['🐍', 'Epidemic', 2, { spread: 10 }], ['☠️', 'Lingering', 3, { poison: 8 }], ['👑', 'Plague Lord', 1, { poison: 25, spread: 20 }]]],
    ['Blades', '#c9a24a', ['stab', 'gut', 'cheapshot', 'deathmark'], [
      ['🗡️', 'Sharp Blades', 5, { dmg: 4 }], ['🎯', 'Lethality', 5, { crit: 2 }], ['💥', 'Vicious', 3, { critdmg: 12 }], ['😡', 'Cold Blood', 3, { exec: 7 }], ['⏱️', 'Tempo', 3, { cd: 8 }], 'flurry',
      ['💪', 'Deadly Focus', 3, { power: 3 }], ['🩸', 'Blood Price', 2, { leech: 1 }], ['✂️', 'Assassin', 2, { dmg: 8 }], ['🎯', 'Mortal Aim', 3, { crit: 3 }], ['👑', 'Executioner', 1, { exec: 25, crit: 10 }]]],
  ],
  warlock: [
    ['Shadow', '#9a5ad8', ['shadow', 'wither', 'drain', 'darkrain', 'chaos'], [
      ['🟣', 'Dark Arts', 5, { dmg: 4 }], ['⏩', 'Quick Curses', 5, { cast: 4 }], ['🥀', 'Deep Rot', 3, { poison: 10 }], ['🩸', 'Siphoning', 3, { leech: 1 }], ['⏳', 'Lingering Dark', 3, { zonedur: 1 }], 'voidbolt',
      ['🐍', 'Spreading Curse', 3, { spread: 8 }], ['⭕', 'Wide Dark', 2, { radius: 0.8 }], ['💥', 'Malice', 2, { critdmg: 20 }], ['🎯', 'Ill Omen', 3, { crit: 4 }], ['👑', 'Voidheart', 1, { dmg: 20, spread: 15 }]]],
    ['Ember', '#f07a3a', ['firerain', 'soulfire', 'chaos'], [
      ['🔥', 'Kindled Soul', 5, { dmg: 4 }], ['🎯', 'Searing', 5, { crit: 2 }], ['♨️', 'Afterburn', 3, { burn: 10 }], ['⏩', 'Quick Flame', 3, { cast: 6 }], ['⭕', 'Wide Rain', 3, { radius: 0.6 }], 'conflagrate',
      ['⏳', 'Endless Rain', 3, { zonedur: 1 }], ['💧', 'Ember Thrift', 2, { mana: 10 }], ['💥', 'Devastation', 2, { critdmg: 20 }], ['😡', 'Burnout', 3, { exec: 8 }], ['👑', 'Infernal', 1, { dmg: 15, crit: 15 }]]],
    ['Legion', '#5ac88a', ['imp', 'demon'], [
      ['👺', 'Fel Training', 5, { petdmg: 6 }], ['❤️', 'Fel Vigor', 5, { pethp: 8 }], ['⛓️', 'Soul Armor', 3, { armor: 8 }], ['💧', 'Dark Pact', 3, { regen: 8 }], ['💪', 'Master Summoner', 3, { petdmg: 8 }], 'felfury',
      ['❤️', 'Shared Life', 3, { hp: 4 }], ['👹', 'Thick Hide', 2, { pethp: 15 }], ['💪', 'Dominion', 2, { power: 4 }], ['🔥', 'Savagery', 3, { petdmg: 8 }], ['👑', 'Legion Lord', 1, { petdmg: 30, pethp: 30 }]]],
  ],
  enchanter: [
    ['Monkey Staff', '#e0a83a', ['staff', 'sweep', 'spiritstrike', 'tempest', 'ascend'], [
      ['🥢', 'Staff Forms', 5, { dmg: 4 }], ['💪', 'Discipline', 5, { power: 2 }], ['🎯', 'Sharp Mind', 3, { crit: 4 }], ['⭕', 'Long Staff', 3, { radius: 0.5 }], ['⏱️', 'Flowing', 3, { cd: 8 }], 'skyfall',
      ['💥', 'Heavy End', 3, { critdmg: 12 }], ['🌫️', 'Monkey Feet', 2, { block: 5 }], ['😡', 'Trickster', 2, { exec: 10 }], ['🐒', 'Wild Spirit', 3, { dmg: 5 }], ['👑', 'Great Sage', 1, { dmg: 15, crit: 10 }]]],
    ['Harmony', '#7fe08a', ['chant', 'wardrune', 'burst'], [
      ['🩸', 'Living Strikes', 5, { leech: 0.5 }], ['🎵', 'Sweet Song', 5, { dmg: 5 }], ['💧', 'Breathing', 3, { regen: 8 }], ['⏩', 'Quick Chant', 3, { cast: 8 }], ['❤️', 'Inner Peace', 3, { hp: 4 }], 'lotus',
      ['💧', 'Economy', 3, { mana: 8 }], ['⏱️', 'Rhythm', 2, { cd: 10 }], ['🩸', 'Vital Palm', 2, { leech: 1 }], ['🌿', 'Harmony', 3, { dmg: 5 }], ['👑', 'Enlightened', 1, { leech: 3, dmg: 15 }]]],
    ['Runes', '#6fb8e8', ['wardrune', 'mantra', 'seal', 'swift', 'burst'], [
      ['🔷', 'Carved Runes', 5, { dmg: 5 }], ['⛓️', 'Rune Mail', 5, { armor: 5 }], ['⏱️', 'Quick Script', 3, { cd: 8 }], ['❤️', 'Warding', 3, { hp: 4 }], ['⭕', 'Wide Seal', 3, { radius: 0.6 }], 'runestorm',
      ['💧', 'Ink Flow', 3, { regen: 8 }], ['💪', 'Rune Power', 2, { power: 4 }], ['🔰', 'Ward Wall', 2, { block: 4 }], ['🔷', 'Deep Etching', 3, { dmg: 6 }], ['👑', 'Rune Master', 1, { cd: 20, power: 8 }]]],
  ],
  hunter: [
    ['Marksman', '#c9b86a', ['shot', 'quickshot', 'killshot', 'starfall', 'multishot'], [
      ['🏹', 'Draw Strength', 5, { dmg: 4 }], ['⏩', 'Quick Draw', 5, { cast: 5 }], ['🎯', 'Eagle Eye', 3, { crit: 4 }], ['💧', 'Steady Breath', 3, { regen: 8 }], ['💥', 'Broadheads', 3, { critdmg: 12 }], 'piercer',
      ['😡', 'Finisher', 3, { exec: 7 }], ['⏱️', 'Nock and Loose', 2, { cd: 10 }], ['💪', 'Focus', 2, { power: 4 }], ['🏹', 'Longbow', 3, { dmg: 5 }], ['👑', 'Deadeye', 1, { crit: 15, cast: 10 }]]],
    ['Trapper', '#9a7a4a', ['snare', 'blasttrap', 'frosttrap'], [
      ['🪤', 'Cruel Traps', 5, { dmg: 6 }], ['⏱️', 'Quick Hands', 5, { cd: 5 }], ['⭕', 'Wide Jaws', 3, { radius: 0.6 }], ['⏳', 'Sticky Snare', 3, { slowdur: 1 }], ['💧', 'Scavenger', 3, { mana: 10 }], 'spiketrap',
      ['🔥', 'Incendiary', 3, { burn: 10 }], ['🔷', 'Cornered Prey', 2, { frozendmg: 12 }], ['🌿', 'Woodcraft', 2, { hp: 5 }], ['🪤', 'Deadfall', 3, { dmg: 8 }], ['👑', 'Master Trapper', 1, { cd: 25, dmg: 20 }]]],
    ['Ranger', '#7fc84a', ['volley', 'serpent', 'tumble', 'camouflage'], [
      ['🐍', 'Venom Tips', 5, { poison: 8 }], ['❤️', 'Hardy', 5, { hp: 3 }], ['🌧️', 'Thick Volley', 3, { dmg: 7 }], ['⭕', 'Wide Volley', 3, { radius: 0.6 }], ['⏳', 'Long Volley', 3, { zonedur: 1 }], 'thornburst',
      ['🐍', 'Creeping Venom', 3, { spread: 8 }], ['🌿', 'Lurker', 2, { stealthdmg: 25 }], ['🤸', 'Fleet', 2, { cd: 10 }], ['⛓️', 'Hide Armor', 3, { armor: 8 }], ['👑', 'Warden', 1, { dmg: 15, spread: 20 }]]],
  ],
};

// Extra spells unlocked in the trees: [class, id, name, kind, level, cd, range, base, per rank, icon, mana, cast, description, extra]
for (const [classId, id, name, kind, level, cd, range, base, perRank, icon, mana, cast, desc, extra] of [
  ['paladin', 'aegisguard', 'Unyielding', 'buff', 12, 40, 0, 0, 0, '🗿', 25, 0, 'Far more armor for 12s.', { dur: 12, buff: { armor: 60 } }],
  ['paladin', 'sunburst', 'Sunburst', 'aoe', 22, 14, 0, 1.4, 0.26, '🌅', 30, 0, 'Light bursts from you and heals you.', { radius: 5, selfHeal: 1 }],
  ['priest', 'sunspear', 'Sun Spear', 'damage', 12, 10, 12, 3, 0.55, '🔆', 30, 0, 'An instant spear of light.'],
  ['warrior', 'twinstrike', 'Twin Strike', 'damage', 12, 5, 2.8, 2.6, 0.5, '⚔️', 16, 0, 'Both blades at once.'],
  ['warrior', 'leapquake', 'Crimson Spin', 'aoe', 22, 16, 0, 1.6, 0.3, '🌪️', 35, 0, 'A wild spin that heals you.', { radius: 5, leech: 0.08, spin: true }],
  ['warrior', 'laststand', 'Last Stand', 'buff', 12, 45, 0, 0, 0, '🚩', 20, 0, 'Much more health and armor for 12s.', { dur: 12, buff: { hp: 30, armor: 30 } }],
  ['rogue', 'shadowstrike', 'Shadow Strike', 'damage', 12, 8, 2.8, 2.4, 0.45, '🌘', 20, 0, 'Hits much harder from stealth.', { ambush: 2.5 }],
  ['rogue', 'plague', 'Toxic Burst', 'aoe', 22, 14, 0, 0.3, 0.06, '☠️', 30, 0, 'Poisons everything around you.', { radius: 5, poison: 0.3 }],
  ['rogue', 'flurry', 'Whirling Daggers', 'aoe', 22, 9, 0, 1.5, 0.3, '🌪️', 30, 0, 'A dance of blades.', { radius: 4, spin: true }],
  ['warlock', 'voidbolt', 'Void Lance', 'damage', 12, 8, 12, 2.8, 0.5, '🌌', 28, 0, 'An instant lance of shadow.'],
  ['warlock', 'conflagrate', 'Ignition', 'damage', 12, 9, 12, 3, 0.55, '☄️', 28, 0, 'An instant burst of fire.'],
  ['warlock', 'felfury', 'Fel Fury', 'buff', 12, 40, 0, 0, 0, '💢', 30, 0, 'You and your minion hit harder for 15s.', { dur: 15, buff: { power: 30 } }],
  ['enchanter', 'skyfall', 'Skyfall Staff', 'aoe', 22, 14, 10, 1.8, 0.34, '🌩️', 35, 0, 'Your staff grows and crashes down.', { radius: 4.5, atTarget: true, freeze: 2 }],
  ['enchanter', 'lotus', 'Lotus Circle', 'aoe', 22, 18, 0, 0.4, 0.08, '🪷', 35, 0, 'A circle that hurts foes and heals you.', { radius: 4.5, zone: 8, selfHeal: 2, color: 0xff9ad0 }],
  ['enchanter', 'runestorm', 'Rune Field', 'aoe', 22, 16, 0, 0.5, 0.1, '🔯', 35, 0, 'Runes on the ground burn for 8s.', { radius: 5, zone: 8, color: 0x6fb8e8 }],
  ['hunter', 'piercer', 'Piercing Arrow', 'damage', 12, 9, 13, 2.8, 0.5, '📌', 22, 0, 'An instant arrow that flies its full range, through everything in its way.', { pierce: true }],
  ['hunter', 'spiketrap', 'Spike Trap', 'aoe', 22, 14, 0, 1.6, 0.3, '🦔', 25, 0, 'A trap of spikes that poisons.', { radius: 4, trap: true, poison: 0.3, color: 0x8a8a8a }],
  ['hunter', 'thornburst', 'Bramble Patch', 'aoe', 22, 16, 12, 0.5, 0.1, '🌵', 30, 0, 'Brambles slow and cut for 8s.', { radius: 4.5, atTarget: true, zone: 8, slow: 2, color: 0x5a8a3a }],
]) {
  CLASSES[classId].skills.push(skill(id, name, kind, level, cd, range, base, perRank, desc, SUBS[kind], extra));
  ICONS[id] = icon;
  MANA_COST[id] = mana;
  if (cast) CAST_TIME[id] = cast;
}

for (const [classId, specs] of Object.entries(CLASS_SPECS)) TREES[classId] = specs.map((spec, i) => buildSpec(classId, i, spec));

// (here, the last file that adds spells)
// Every ranged spell reaches the same distance.
for (const cls of Object.values(CLASSES)) for (const sk of cls.skills) if (sk.range > MELEE) sk.range = RANGED_RANGE;
