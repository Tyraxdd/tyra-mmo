// Icons for spells, talents and potions: a shape from game-icons.net (iconart.js) on a painted tile
// coloured by school of magic or style of fighting. gear.js uses the same tiles for equipment.
// Loaded after the spell lists; it replaces the placeholder emoji in ICONS.
'use strict';

// [tile centre, tile edge, shape top, shape bottom, frame]
const ICON_THEMES = {
  fire:   ['#b03a18', '#2a0906', '#fff3a8', '#ff7a1a', '#ff9a3a'],
  frost:  ['#1f6ca8', '#08182e', '#ffffff', '#7fd4ff', '#8ad8ff'],
  arcane: ['#6c36b8', '#190a34', '#ffffff', '#c48aff', '#b884f0'],
  holy:   ['#b0841c', '#2e1e08', '#ffffff', '#ffd34a', '#ffe07a'],
  shadow: ['#462070', '#0c0618', '#f2d8ff', '#a25ae8', '#8a5ac0'],
  fel:    ['#2c701c', '#071c07', '#f4ffc8', '#66e23c', '#86d060'],
  blood:  ['#94202a', '#22050a', '#ffe4dc', '#ff5e4c', '#e07060'],
  steel:  ['#56647c', '#141822', '#ffffff', '#aebccc', '#c0ccda'],
  poison: ['#4e8016', '#101e04', '#f6ffb8', '#90da2c', '#a8d860'],
  nature: ['#647422', '#151b07', '#fff8d0', '#d8be68', '#c8b468'],
  jade:   ['#168266', '#03211a', '#ffffff', '#58e4bc', '#6ae0c0'],
  rune:   ['#1e5cb0', '#05122e', '#ffffff', '#68c2ff', '#7ab4f0'],
};

// Gradients are shared by every icon and kept in one unseen drawing on the page.
const iconPaint = (() => {
  const made = new Map();
  let defs = null;
  return (kind, from, to) => {
    const key = `ic-${kind}-${from.slice(1)}-${to.slice(1)}`;
    if (!defs) {
      document.body.insertAdjacentHTML('beforeend', '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs></defs></svg>');
      defs = document.body.lastElementChild.firstElementChild;
    }
    if (!made.has(key)) {
      const stops = `<stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/>`;
      defs.insertAdjacentHTML('beforeend', kind === 'r' ? `<radialGradient id="${key}" cx=".5" cy=".42" r=".72">${stops}</radialGradient>`
        : `<linearGradient id="${key}" x1="0" y1="0" x2=".25" y2="1">${stops}</linearGradient>`);
      made.set(key, true);
    }
    return `url(#${key})`;
  };
})();

// shapes that only read right tilted (degrees): the band lies flat and looks like a bowl
const ICON_TILT = { ring: -45 };
// The tile for the shape `pick` names (a key of ICON_PICK).
function iconTile(pick, [centre, edge, top, bottom, frame], { extra = '', faint = false } = {}) {
  const shape = ICON_PATHS[ICON_PICK[pick]] || '', turn = `rotate(${ICON_TILT[ICON_PICK[pick]] || 0} 256 256)`;
  return `<svg class="spellart" viewBox="0 0 64 64"><rect width="64" height="64" rx="12" fill="${iconPaint('r', centre, edge)}"/>`
    + `<g transform="translate(8 8) scale(.09375)" ${faint ? 'opacity=".4"' : ''}><path d="${shape}" transform="translate(12 20) ${turn}" fill="#000" opacity=".5"/>`
    + `<path d="${shape}" transform="${turn}" fill="${iconPaint('l', top, bottom)}" stroke="#14091f" stroke-width="12" paint-order="stroke"/></g>`
    + `<path d="M6 30V13Q6 6 13 6H51Q58 6 58 13" fill="none" stroke="#fff" stroke-opacity=".2" stroke-width="2" stroke-linecap="round"/>`
    + `<rect x="1.5" y="1.5" width="61" height="61" rx="11" fill="none" stroke="${frame}" stroke-width="3"/>${extra}</svg>`;
}

// talents take their class's colours, unless the symbol itself says which school it belongs to
const CLASS_THEME = { paladin: 'holy', wizard: 'arcane', priest: 'holy', warrior: 'blood', rogue: 'steel', warlock: 'shadow', enchanter: 'jade', hunter: 'nature' };
const SYMBOL_THEME = [['fire', '🔥🕯♨☄🌋'], ['frost', '❄🧊🥶🌨'], ['poison', '🧪🐍💉☠'], ['blood', '🩸'], ['shadow', '🌑🟣🥀']];
function talentIcon(node, classId) {
  const symbol = String.fromCodePoint(node.icon.codePointAt(0));
  const school = SYMBOL_THEME.find(([, list]) => list.includes(symbol));
  const key = ICON_PICK['t' + node.icon] ? 't' + node.icon : 't' + symbol;
  return iconTile(key, ICON_THEMES[school ? school[0] : CLASS_THEME[classId]]);
}

for (const cls of Object.values(CLASSES)) for (const skill of cls.skills) {
  if (ICON_PICK[skill.id]) ICONS[skill.id] = iconTile(skill.id, ICON_THEMES[(SPELL_FX[skill.id] || ['arcane'])[0]]);
}
const potionIcon = id => iconTile('potion.' + id, ICON_THEMES[id === 'health' ? 'blood' : 'frost']);

// The menu buttons: our own shapes on the same painted tiles, in the colours of the menus.
(() => {
  const dot = (x, y, r, way = 1) => `M${x - r} ${y}a${r} ${r} 0 1 ${way} ${2 * r} 0a${r} ${r} 0 1 ${way} ${-2 * r} 0z`;
  const cog = Array.from({ length: 32 }, (_, i) => {
    const a = (i - 0.5) / 32 * Math.PI * 2, r = i % 4 < 2 ? 228 : 168;
    return `${i ? 'L' : 'M'}${Math.round(256 + Math.cos(a) * r)} ${Math.round(256 + Math.sin(a) * r)}`;
  }).join('') + 'z' + dot(256, 256, 76, 0);
  const shapes = {
    talents: 'M240 96L272 112L136 392L104 376zM240 112L272 96L408 376L376 392z' + dot(256, 104, 80) + dot(116, 388, 80) + dot(396, 388, 80),
    bag: 'M168 160C168 92 204 48 256 48s88 44 88 112h-44c0-38-18-64-44-64s-44 26-44 64zM128 164h256c30 0 50 26 56 60l24 170c4 36-18 62-52 62H104c-34 0-56-26-52-62l24-170c6-34 22-60 52-60zM132 250v30h96v48h56v-48h96v-30z',
    spells: 'M120 40h280v366H128c-14 0-24 10-24 22s10 22 24 22h272v30H128c-42 0-68-24-68-58V100c0-36 24-60 60-60zm140 78l-24 66-70 3 55 44-19 68 58-39 58 39-19-68 55-44-70-3z',
    map: 'M40 100L168 52V412L40 460zM188 52L324 100V460L188 412zM344 100L472 52V412L344 460z',
    quests: 'M128 48h264c38 0 60 24 60 56v32h-68v272c0 34-24 56-58 56H104c-34 0-56-22-56-52v-36h80zM180 144v36h148v-36zM180 228v36h148v-36zM180 312v36h96v-36z',
    settings: cog,
    party: 'M170 110a62 62 0 1 0 0 124 62 62 0 0 0 0-124zm172 0a62 62 0 1 0 0 124 62 62 0 0 0 0-124zM170 258c-66 0-122 48-122 118v40h244v-40c0-70-56-118-122-118zm172 0c-18 0-36 4-50 11 28 27 44 64 44 107v40h128v-40c0-70-56-118-122-118z',
    bestiary: 'M256 120C208 80 128 72 48 92v320c80-20 160-12 208 28 48-40 128-48 208-28V92c-80-20-160-12-208 28zM236 160v228c-40-22-92-28-140-18V136c52-8 104 0 140 24zm40 0c36-24 88-32 140-24v234c-48-10-100-4-140 18z',
  };
  const colours = ['#33534f', '#0c1718', '#fff6da', '#d9c08a', '#8f8058'];
  for (const [name, path] of Object.entries(shapes)) {
    ICON_PATHS['ui-' + name] = path;
    ICON_PICK['ui.' + name] = 'ui-' + name;
    const span = document.querySelector(`#btn-${name} span`);
    if (span) span.innerHTML = iconTile('ui.' + name, colours);
  }
})();