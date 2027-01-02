// Icons for equipment: a shape for what the piece is (and, for armor, what it is made of) in one of three
// looks, on a tile in its rarity colour. Tiles are drawn by spellicons.js.
'use strict';

const GEAR_GEMS = { common: '#b4b4b4', rare: '#4fa8ff', epic: '#d07bff', legendary: '#ff9a2e' };
// [main, shade, trim] for each of the three looks
const GEAR_COLORS = {
  cloth:   [['#6a5acd', '#48399a', '#ffd45c'], ['#c4485a', '#8e2c40', '#f2dfae'], ['#2f9c8c', '#1f6c66', '#dff6ff']],
  leather: [['#a9713f', '#754a27', '#e0b25a'], ['#6f7f45', '#4c5a2d', '#d8c08a'], ['#6b4a52', '#472e37', '#c9ced8']],
  mail:    [['#aab6c6', '#6e7b8f', '#d9a23c'], ['#8fa89a', '#5a7468', '#e6e0c8'], ['#b59a7a', '#7d654c', '#ffe08a']],
  plate:   [['#d5dde8', '#8c9ab0', '#ffc93c'], ['#5d6c94', '#3a466a', '#e0e6f0'], ['#e0b04a', '#a1741f', '#fff0b8']],
  metal:   [['#ffd45c', '#b98a1c', '#fff3c4'], ['#dfe6ee', '#8a96a6', '#ffffff'], ['#e8946a', '#a5573a', '#ffd0b0']],
};

const OFFHAND_COLOR = { paladin: 'plate', warrior: 'plate', rogue: 'metal', hunter: 'leather', priest: 'metal', enchanter: 'metal', wizard: 'cloth', warlock: 'cloth' };

// Shapes of our own (512 by 512), where the pack's had none or two pieces looked alike.
const OWN_SHAPES = {
  // a leather cap: rounded crown with a button, a stitched band and side flaps
  'helmet.leather': 'M256 52a26 26 0 1 1-1 0zM256 112C142 112 78 196 76 296H436C434 196 370 112 256 112zM64 318H448V366H64zM76 388H176L160 470C122 466 82 436 76 388zM436 388H336L352 470C390 466 430 436 436 388z',
  // a mail coif: a hood of rings open at the face, spreading over the shoulders
  'helmet.mail': 'M256 40C150 40 104 130 104 232V330L44 452H172L192 360C160 330 148 288 148 244C148 164 196 118 256 118S364 164 364 244C364 288 352 330 320 360L340 452H468L408 330V232C408 130 362 40 256 40zM214 392H298L310 452H202zM140 120l24 24-24 24-24-24zM372 120l24 24-24 24-24-24zM256 56l24 24-24 24-24-24z',
  // one leather glove with a deep cuff
  'gloves.leather': 'M150 132c0-30 46-30 46 0v112h14V76c0-32 48-32 48 0v168h14V92c0-32 48-32 48 0v152h14V140c0-30 46-30 46 0v186c0 30-12 50-28 66H168c-22-18-42-46-62-82l-44-78c-16-30 20-52 44-26l44 52zM160 414H360V482H160z',
  // a short cloth mantle over both shoulders, clasped at the throat
  'shoulders.cloth': 'M196 92C120 108 56 196 36 372C92 350 128 360 160 404C180 362 210 344 238 344L226 150zM316 92C392 108 456 196 476 372C420 350 384 360 352 404C332 362 302 344 274 344L286 150zM256 88a40 40 0 1 1-1 0z',
  // two round leather pads joined by a strap
  'shoulders.leather': 'M36 292C36 176 100 120 196 120V292zM476 292C476 176 412 120 316 120V292zM36 316H196V368C130 376 70 360 36 316zM476 316H316V368C382 376 442 360 476 316zM214 172H298V224H214z',
  // caps of mail with ragged rows of rings hanging under them
  'shoulders.mail': 'M32 240C40 150 110 104 210 112V240zM480 240C472 150 402 104 302 112V240zM32 262H210V316L180 360L150 316L121 360L92 316L62 360L32 316zM480 262H302V316L332 360L362 316L391 360L420 316L450 360L480 316zM226 132H286V230H226z',
  // a tied sash with two tails
  'belt.cloth': 'M40 150C180 186 332 186 472 150V236C332 272 180 272 40 236zM214 262H298V330H214zM210 346L262 346L214 470L182 428L140 444zM250 346H302L372 444L330 428L298 470z',
  // leather trousers: belt, two legs, laced front and knee patches
  'pants.leather': 'M128 40H384V96H128zM128 118H244V172L220 196L244 220V252L196 472H104zM268 118H384L408 472H316L268 252V220L292 196L268 172zM146 300H208L196 356H140zM366 300H304L316 356H372z',
  // the great bow of the third look: barbed limbs, and its string
  'bow.2': 'M31 147C77 129 81 154 100 154C201 133 256 163 303 209C349 256 379 311 358 412C358 431 383 435 365 481L347 468C344 451 334 447 334 421C344 332 322 280 277 235C232 190 180 168 91 178C65 178 61 168 44 165ZM51 167L61 157L355 451L345 461ZM246 215L289 173L339 223L297 266ZM218 141L266 79L255 164ZM371 294L433 246L348 257Z',
};
for (const [pick, path] of Object.entries(OWN_SHAPES)) { ICON_PATHS['own-' + pick] = path; ICON_PICK[pick] = 'own-' + pick; }

// the same piece always draws the same way
const lookOf = item => [...(item.name + JSON.stringify(item.stats) + item.level)].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7) % 3;

// From level 150 gear is made of six sets, each with shapes of its own (people.js draws them, endgear.py makes them).
// A dungeon's boss pieces are their dungeon's set; other gear goes by its level. `cloth` and `metal` colour the armor.
const END_SETS = {
  mire:     { from: 150, cloth: 0x2a5a3a, metal: 0x8fae62, light: 0x7affb0, dim: 0x06180e },
  prism:    { from: 160, cloth: 0x4a4a9a, metal: 0xdfe8ff, light: 0x7ae8ff, dim: 0x141028 },
  caldera:  { from: 180, cloth: 0x3a2a2c, metal: 0xd8581a, light: 0xff8a10, dim: 0x241004 },
  storm:    { from: 200, cloth: 0x3a5aa0, metal: 0xf0f4ff, light: 0x8ad8ff, dim: 0x101828 },
  eclipse:  { from: 220, cloth: 0x2a1848, metal: 0xb8a0d8, light: 0xc860ff, dim: 0x180828 },
  voidking: { from: 240, cloth: 0x3a0a14, metal: 0xd8b890, light: 0xff2848, dim: 0x200408 },
};
const endSet = item => !item ? null : END_SETS[item.skin] ? item.skin
  : !item.skin && item.level >= END_SETS.mire.from ? Object.keys(END_SETS).filter(k => item.level >= END_SETS[k].from).pop() : null;

// [main, shade, trim] for the Hive bosses' own pieces
const HIVE_ART = { brood: ['#e8900f', '#2a1c14', '#ffd34a'], queen: ['#ffc51f', '#8a5a12', '#fff2a8'],
  frost: ['#6faee0', '#1c3350', '#e0a85a'], bell: ['#cfe8ff', '#5a6a9c', '#f0c060'],
  forge: ['#d8742c', '#2a2326', '#ffc43a'], crown: ['#7a4ac8', '#2a1e4a', '#f0d080'],
  abyss: ['#1c2a5a', '#0c1024', '#40e0ff'], sun: ['#1c48b8', '#b07828', '#ffc83a'],
  mire: ['#3fae7a', '#2a4a34', '#b8f0a0'], prism: ['#8a6ae0', '#2a2458', '#a0f0ff'], caldera: ['#d8481a', '#2c2226', '#ffc040'],
  storm: ['#4a78d0', '#24345a', '#fff890'], eclipse: ['#6a28b8', '#1c1030', '#e0a0ff'], voidking: ['#8a1028', '#1c080e', '#ff8090'] };
// tile colours by rarity: [centre, edge, frame]. A dungeon's own pieces keep their set's colour on the shape only.
const GEAR_TILES = { common: ['#55575a', '#17181a', '#a8aaae'], rare: ['#2a5c9e', '#081630', '#4fa8ff'], epic: ['#6a329c', '#1a0a30', '#d07bff'], legendary: ['#b0560c', '#301404', '#ff9a2e'] };

function gearIcon(slot, item, classId) {
  const forClass = item?.forClass || classId;
  const look = item ? lookOf(item) : 0;
  const hive = HIVE_ART[endSet(item) || item?.skin];
  const [centre, edge, frame] = GEAR_TILES[item?.rarity || 'common'];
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
