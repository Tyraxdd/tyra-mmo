// Three talent trees per class. A node is either a spell (from data.js) or a passive bonus.
// tier 0 is open at once; higher tiers need points already spent in that tree.
'use strict';

const TIER_POINTS = [0, 3, 5];
const PASSIVE_MAX = 3;

const spell = (id, tier, col) => ({ id, tier, col, spell: true });
const talent = (id, tier, col, icon, name, max, desc, fx, extra = {}) => ({ id, tier, col, icon, name, max, desc, fx, ...extra });
// Points needed in a tree before one of its rows opens.
const rowNeed = (tree, tier) => tree.deep ? tier * 5 : TIER_POINTS[tier];
// effect (per rank): power | hp | armor raise that stat; boost | haste affect this tree's spells.
const passive = (id, tier, icon, name, effect, value) => {
  const what = { power: 'power', hp: 'maximum health', armor: 'armor',
    boost: 'strength of this tree\'s spells', haste: 'faster casts and cooldowns for this tree\'s spells' }[effect];
  return { id, tier, icon, name, effect, value, max: PASSIVE_MAX, desc: `+${value}% ${what} per rank.` };
};

// Spells in a tree node are unlocked with a talent point, then ranked up at the trainer.
// `spells` lists every spell the tree's boost and speed passives apply to.
const TREES = {
  paladin: [
    { name: 'Vanguard', color: '#e0904a', spells: ['strike'], nodes: [
      passive('might', 0, '💪', 'Might', 'power', 4),
      passive('heavy', 1, '🔨', 'Heavy Blows', 'boost', 6), passive('relentless', 2, '⏩', 'Relentless', 'haste', 5)] },
    { name: 'Bulwark', color: '#6aa6ee', spells: ['taunt', 'wall'], nodes: [
      passive('tough', 0, '❤️', 'Toughness', 'hp', 5), passive('ironskin', 1, '⛓️', 'Iron Skin', 'armor', 10)] },
    { name: 'Fury', color: '#e05a5a', spells: ['whirl'], nodes: [
      passive('rage', 0, '😠', 'Rage', 'power', 3), passive('grit', 1, '🩸', 'Grit', 'hp', 3),
      spell('whirl', 2)] },
  ],
  // Deep trees: seven rows, each needing five more points than the one above. Numbers in
  // `fx` are per rank; `spells` narrows a talent to those spells (otherwise the whole tree).
  wizard: [
    { name: 'Fire', color: '#f07a3a', deep: true, spells: ['bolt', 'fireblast', 'pyro', 'lance', 'nova', 'meteor', 'firestorm'], nodes: [
      talent('quickflame', 0, 1, '🔥', 'Improved Fireball', 5, 'Fireball casts 5% faster per rank.', { cast: 5 }, { spells: ['bolt'] }),
      talent('searing', 0, 2, '🕯️', 'Searing Heat', 5, '+3% fire damage per rank.', { dmg: 3 }),
      talent('flashpoint', 1, 0, '⏱️', 'Flashpoint', 3, 'Fire Blast cooldown 10% shorter per rank.', { cd: 10 }, { spells: ['fireblast'] }),
      talent('ignite', 1, 1, '♨️', 'Ignite', 5, 'Fire spells burn for 6% extra damage per rank over 10s. New burns add to what is left.', { burn: 6 }),
      talent('moltenground', 1, 2, '⭕', 'Molten Ground', 3, 'Every area effect of your spells and their sub-talents reaches 0.5m further per rank.', { reach: 0.5 }),
      talent('pyromaniac', 2, 0, '💧', 'Pyromaniac', 2, 'Fire spells cost 8% less mana per rank.', { mana: 8 }),
      spell('lance', 2, 1),
      talent('hotstreak', 2, 2, '☄️', 'Hot Streak', 3, 'Fireball and Fire Blast have a 5% chance per rank to make your next Pyroblast instant, with no cooldown.', { procChance: 5 }, { spells: ['bolt', 'fireblast'], instant: 'pyro' }),
      talent('kindled', 3, 1, '🌋', 'Kindled Pyroblast', 2, 'Pyroblast casts 12% faster per rank.', { cast: 12 }, { spells: ['pyro'] }),
      talent('critmass', 3, 2, '🎯', 'Critical Mass', 3, '+4% fire critical chance per rank.', { crit: 4 }),
      spell('meteor', 4, 1),
      talent('burningsoul', 4, 2, '💥', 'Burning Soul', 2, 'Fire criticals hit 15% harder per rank.', { critdmg: 15 }),
      talent('moltenfury', 5, 1, '😡', 'Molten Fury', 3, '+7% fire damage per rank to monsters below 35% health.', { exec: 7 }),
      talent('furnace', 6, 1, '👑', 'Inner Furnace', 1, '+15% fire critical chance and +10% fire damage.', { crit: 15, dmg: 10 }, { req: 'moltenfury' }),
      talent('flashfire', 7, 1, '🗡️', 'Flashfire', 2, '+4% fire damage per rank.', { dmg: 4 }),
      talent('cinders', 7, 2, '📢', 'Cinders', 2, 'Fire spells burn for 5% extra damage per rank over 10s.', { burn: 5 }),
      talent('phoenix', 8, 1, '🔨', 'Phoenix', 1, 'Fire spells do 12% more damage and cast 10% faster.', { dmg: 12, cast: 10 }),
    ] },
    { name: 'Frost', color: '#6fd0f5', deep: true, spells: ['frostbolt', 'barrier', 'frostwave', 'icelance', 'blizzard', 'frostnova', 'orb'], nodes: [
      talent('quickice', 0, 1, '❄️', 'Improved Frostbolt', 5, 'Frostbolt casts 5% faster per rank.', { cast: 5 }, { spells: ['frostbolt'] }),
      talent('piercing', 0, 2, '🗡️', 'Piercing Ice', 5, '+3% frost damage per rank.', { dmg: 3 }, { spells: ['frostbolt', 'frostwave', 'icelance', 'blizzard', 'frostnova', 'orb'] }),
      talent('iceskin', 1, 0, '🧊', 'Ice Skin', 3, '+10% armor and +3% maximum health per rank.', { armor: 10, hp: 3 }),
      talent('permafrost', 1, 1, '⏳', 'Permafrost', 3, 'Your slows last 1s longer per rank.', { slowdur: 1 }),
      talent('frostbite', 1, 2, '🥶', 'Frostbite', 3, 'Frost spells have a 5% chance per rank to freeze for 3s.', { frostbite: 5 }),
      talent('thickice', 2, 0, '🛡️', 'Thick Ice', 2, 'Ice Barrier absorbs 20% more per rank.', { dmg: 20 }, { spells: ['barrier'] }),
      talent('coldsnap', 2, 1, '⏱️', 'Cold Snap', 3, 'Frost cooldowns 7% shorter per rank.', { cd: 7 }),
      talent('shatter', 2, 2, '🔷', 'Shatter', 3, '+10% critical chance per rank against slowed or frozen monsters.', { frozencrit: 10 }, { req: 'frostbite' }),
      talent('brainfreeze', 3, 1, '🧠', 'Brain Freeze', 3, 'Frostbolt has a 6% chance per rank to make your next Fireball instant, with no cooldown.', { procChance: 6 }, { spells: ['frostbolt'], instant: 'bolt' }),
      talent('frugal', 3, 2, '💧', 'Frost Channeling', 2, 'Frost spells cost 10% less mana per rank.', { mana: 10 }),
      spell('orb', 4, 1),
      talent('widestorm', 4, 2, '🌨️', 'Wide Storm', 2, 'Blizzard and Frost Nova reach 1m further per rank.', { radius: 1 }, { spells: ['blizzard', 'frostnova'] }),
      talent('winterbite', 5, 1, '🐺', 'Winter\'s Bite', 3, 'Frost criticals hit 12% harder per rank.', { critdmg: 12 }),
      talent('zero', 6, 1, '👑', 'Absolute Zero', 1, '+25% frost damage to slowed or frozen monsters.', { frozendmg: 25 }, { req: 'winterbite' }),
      talent('glacier', 7, 1, '🏔️', 'Glacier', 2, '+4% frost damage per rank.', { dmg: 4 }),
      talent('deepcold', 7, 2, '❤️', 'Deep Cold', 2, '+4% maximum health per rank.', { hp: 4 }),
      talent('everwinter', 8, 1, '🎯', 'Everwinter', 1, '+10% frost critical chance, and frost criticals hit 20% harder.', { crit: 10, critdmg: 20 }),
    ] },
    { name: 'Arcane', color: '#b98cff', deep: true, spells: ['missiles', 'blink', 'explosion', 'surge', 'barrage'], nodes: [
      talent('arcmind', 0, 1, '🔵', 'Arcane Mind', 5, '+5% mana regeneration per rank.', { regen: 5 }),
      talent('concentration', 0, 2, '🔮', 'Concentration', 5, '+3% arcane damage per rank.', { dmg: 3 }),
      talent('ward', 1, 0, '❤️', 'Arcane Ward', 3, '+4% maximum health per rank.', { hp: 4 }),
      talent('clearcast', 1, 1, '✨', 'Clearcasting', 3, 'Arcane spells have a 4% chance per rank to make your next spell free.', { clearcast: 4 }),
      talent('quickblast', 1, 2, '⏩', 'Rapid Conduit', 3, 'Arcane Missiles channel 6% faster per rank.', { cast: 6 }, { spells: ['missiles'] }),
      talent('flicker', 2, 0, '💨', 'Flicker', 2, 'Blink cooldown 15% shorter per rank.', { cd: 15 }, { spells: ['blink'] }),
      talent('arcoverflow', 2, 1, '☄️', 'Arcane Overflow', 1, 'Arcane Barrage deals 15% more damage.', { dmg: 15 }, { spells: ['barrage'] }),
      talent('empmissiles', 2, 2, '🎆', 'Empowered Missiles', 3, 'Arcane Missiles deal 7% more damage per rank.', { dmg: 7 }, { spells: ['missiles'] }),
      talent('mindpower', 3, 1, '💪', 'Mind over Matter', 3, '+3% power per rank.', { power: 3 }),
      talent('presence', 3, 2, '💧', 'Presence of Mind', 2, 'Arcane spells cost 10% less mana per rank.', { mana: 10 }),
      talent('potency', 4, 1, '🎯', 'Arcane Potency', 2, '+5% arcane critical chance per rank.', { crit: 5 }),
      talent('shockwave', 4, 2, '💠', 'Shockwave', 2, 'Arcane Explosion reaches 1m further per rank.', { radius: 1 }, { spells: ['explosion'] }),
      talent('swiftness', 5, 1, '🌀', 'Swift Mind', 3, 'Arcane spells cast 4% faster per rank.', { cast: 4 }),
      talent('timewarp', 6, 1, '👑', 'Time Warp', 1, 'Arcane cooldowns 25% shorter and casts 10% faster.', { cd: 25, cast: 10 }, { req: 'swiftness' }),
      talent('resonance', 7, 1, '🗡️', 'Resonance', 3, '+3% arcane damage per rank.', { dmg: 3 }),
      talent('wellspring', 7, 2, '🌀', 'Wellspring', 2, '+3% power per rank.', { power: 3 }),
      talent('singularity', 8, 1, '🔨', 'Singularity', 1, 'Arcane spells do 15% more damage and cost 15% less mana.', { dmg: 15, mana: 15 }),
    ] },
  ],
  priest: [
    { name: 'Radiance', color: '#ffd35a', spells: ['smite'], nodes: [
      passive('zeal', 0, '🔆', 'Zeal', 'boost', 5),
      passive('fervor', 1, '⏩', 'Fervor', 'haste', 4), passive('brilliance', 2, '💫', 'Brilliance', 'power', 4)] },
    { name: 'Mercy', color: '#7fe08a', spells: ['mend', 'bloom'], nodes: [
      passive('gentle', 0, '🤲', 'Gentle Hands', 'boost', 6), passive('vigor', 1, '❤️', 'Vigor', 'hp', 4)] },
    { name: 'Warding', color: '#8fc4ff', spells: ['aegis'], nodes: [
      passive('faith', 0, '🙏', 'Faith', 'hp', 4), passive('guarded', 0, '⛓️', 'Guarded', 'armor', 10),
      spell('aegis', 1), passive('steadfast', 2, '🧘', 'Steadfast', 'power', 3)] },
  ],
  warrior: [], rogue: [], warlock: [], enchanter: [],
};