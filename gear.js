// Icons for equipment: a shape for what the piece is (and, for armor, what it is made of) in one of three
// looks, on a tile in its rarity colour. Tiles are drawn by spellicons.js.
'use strict';

const GEAR_GEMS = { common: '#e8e2d0', rare: '#4fa8ff', epic: '#d07bff' };
// [main, shade, trim] for each of the three looks
const GEAR_COLORS = {
  cloth:   [['#6a5acd', '#48399a', '#ffd45c'], ['#c4485a', '#8e2c40', '#f2dfae'], ['#2f9c8c', '#1f6c66', '#dff6ff']],
  leather: [['#a9713f', '#754a27', '#e0b25a'], ['#6f7f45', '#4c5a2d', '#d8c08a'], ['#6b4a52', '#472e37', '#c9ced8']],
  mail:    [['#aab6c6', '#6e7b8f', '#d9a23c'], ['#8fa89a', '#5a7468', '#e6e0c8'], ['#b59a7a', '#7d654c', '#ffe08a']],
  plate:   [['#d5dde8', '#8c9ab0', '#ffc93c'], ['#5d6c94', '#3a466a', '#e0e6f0'], ['#e0b04a', '#a1741f', '#fff0b8']],
  metal:   [['#ffd45c', '#b98a1c', '#fff3c4'], ['#dfe6ee', '#8a96a6', '#ffffff'], ['#e8946a', '#a5573a', '#ffd0b0']],
};

const OFFHAND_COLOR = { paladin: 'plate', warrior: 'plate', rogue: 'metal', hunter: 'leather', priest: 'metal', enchanter: 'metal', wizard: 'cloth', warlock: 'cloth' };

// the same piece always draws the same way
const lookOf = item => [...(item.name + JSON.stringify(item.stats) + item.level)].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7) % 3;

// [main, shade, trim] for the Hive bosses' own pieces
const HIVE_ART = { brood: ['#e8900f', '#2a1c14', '#ffd34a'], queen: ['#ffc51f', '#8a5a12', '#fff2a8'],
  frost: ['#6faee0', '#1c3350', '#e0a85a'], bell: ['#cfe8ff', '#5a6a9c', '#f0c060'] };
// tile colours by rarity: [centre, edge, frame]
const GEAR_TILES = { common: ['#5c564a', '#1a1816', '#b8b0a0'], rare: ['#2a5c9e', '#081630', '#4fa8ff'], epic: ['#6a329c', '#1a0a30', '#d07bff'], hive: ['#9c6c10', '#2a1a04', '#ffd34a'], frost: ['#2c6a8c', '#0a1c2c', '#9fe4ff'], bell: ['#4a5a9c', '#121830', '#f0d080'] };

function gearIcon(slot, item, classId) {
  const forClass = item?.forClass || classId;
  const look = item ? lookOf(item) : 0;
  const hive = item?.skin && HIVE_ART[item.skin];
  const [centre, edge, frame] = GEAR_TILES[hive ? GEAR_TILES[item.skin] ? item.skin : 'hive' : item?.rarity || 'common'];
  const last = item ? item.name.split(' ').pop() : '';
  let key, material = 'metal';
  if (slot === 'weapon') key = `${CLASSES[forClass].weapon.toLowerCase()}.${look}`;
  else if (slot === 'offhand') { key = `off.${forClass}.${look}`; material = OFFHAND_COLOR[forClass]; }
  else if (ARMOR_SLOTS.includes(slot)) {
    material = item?.armorType || CLASSES[forClass].gear;
    key = `${slot}.${material}`;
    if (hive && slot === 'helmet') key = 'crown';
  } else {
    const defaults = { cloak: 'Cloak', necklace: 'Pendant', ring: 'Ring', earring: 'Earring', trinket: 'Charm' };
    key = ICON_PICK[last] ? last : defaults[slot];
    if (slot === 'cloak') { material = 'cloth'; if (item?.skin === 'queen') key = 'wings'; }
  }
  const [main, , trim] = GEAR_COLORS[material][look];
  const [top, bottom] = hive ? ['#fff6c0', hive[0]] : ['#ffffff', material === 'metal' ? main : trim];
  return iconTile(key, [centre, edge, top, bottom, frame], { faint: !item });
}
