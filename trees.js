// Three talent trees per class. A node is either a spell (from data.js) or a passive bonus.
// tier 0 is open at once; higher tiers need points already spent in that tree.
'use strict';

const TIER_POINTS = [0, 3, 5];
const PASSIVE_MAX = 3;

const spell = (id, tier) => ({ id, tier, spell: true });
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
  wizard: [
    { name: 'Fire', color: '#f07a3a', spells: ['bolt', 'lance', 'nova', 'meteor'], nodes: [
      passive('kindle', 0, '🕯️', 'Kindling', 'boost', 5), passive('quickfire', 0, '⏩', 'Quickfire', 'haste', 4),
      spell('lance', 1), spell('meteor', 2)] },
    { name: 'Frost', color: '#6fd0f5', spells: ['frostbolt'], nodes: [
      passive('iceskin', 0, '🧊', 'Ice Skin', 'armor', 15),
      passive('coldsnap', 1, '⏩', 'Cold Snap', 'haste', 5), passive('piercing', 2, '🗡️', 'Piercing Ice', 'boost', 7)] },
    { name: 'Arcane', color: '#b98cff', spells: ['blast'], nodes: [
      passive('clearmind', 0, '🧠', 'Clear Mind', 'power', 4),
      passive('focus', 1, '⏩', 'Arcane Focus', 'haste', 5), passive('overflow', 2, '🌠', 'Overflow', 'boost', 7)] },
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