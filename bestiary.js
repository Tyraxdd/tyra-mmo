// The bestiary: what you have hunted and what it has given you. Rules only, no graphics.
'use strict';

// Kill counts that unlock something. `dmg` and `hp` are percent, and last for good.
const BESTIARY_STEPS = [
  { n: 10 }, { n: 100, dmg: 0.05 }, { n: 250, hp: 0.1 }, { n: 500, dmg: 0.05 },
  { n: 1000, hp: 0.1 }, { n: 2000, dmg: 0.1 }, { n: 5000, hp: 0.2 }, { n: 10000, dmg: 0.15, hp: 0.2 },
];
// A champion comes back only every few minutes, so its page fills sooner.
const CHAMPION_STEPS = [{ n: 1 }, { n: 10, dmg: 0.05 }, { n: 25, hp: 0.1 }, { n: 50, dmg: 0.05 }, { n: 100, dmg: 0.1, hp: 0.1 }];
const TROPHY_CHANCE = { plain: 1 / 1500, champion: 1 / 40 };
const TROPHY_BONUS = { dmg: 0.1, hp: 0.1 };
const TROPHY_NAMES = {
  jelly: 'Clear Core', shroom: 'Spotted Cap', treant: 'Heartwood Knot', beetle: 'Mirror Shell', wolf: 'Long Fang', boar: 'Chipped Tusk',
  goblin: 'Lucky Button', wisp: 'Bottled Glimmer', penguin: 'Golden Feather', yeti: 'Tuft That Never Thaws', golem: 'Warm Pebble', bee: 'Royal Wax',
};

// A line about each: what a hunter would tell you.
const LORE = {
  dewjelly: 'Mostly morning dew with opinions. It bounces before it bites.',
  sporeling: 'Grows where something was left to rot. Sneezes if you stare.',
  tidejelly: 'Carries pond water a long way from any pond, and resents being asked about it.',
  twigling: 'A sapling that got tired of waiting to be a tree.',
  mossjelly: 'Slow to wake. The moss on top is older than the jelly underneath.',
  brownshroom: 'Looks like lunch. Has broken more than one forager of that idea.',
  stag: 'Polishes its horns against the road stones every evening.',
  wolf: 'Never comes straight at you. Count the ones you cannot see.',
  sapling: 'Puts roots down fast, sometimes through a boot.',
  hornbeetle: 'Its shell turns arrows when it tucks its head. Wait it out.',
  fernwolf: 'Green coat, quiet feet. The ferns move a moment too late.',
  capshaman: 'Mutters over the other mushrooms until they feel better.',
  bloomjelly: 'Smells lovely. That is how it gets close.',
  silverfang: 'Hunts by moonlight and is cross about daytime.',
  rootling: 'Walks like an old man and hits like a falling branch.',
  glimmer: 'Follow it and you will be lost by supper.',
  thorntreant: 'Wears the bramble like armour and the scratches like medals.',
  thornboar: 'Decides where it is going first and looks second.',
  scout: 'Carries a whistle, a sling and very little courage.',
  snowjelly: 'Keeps its shape only while it stays cold, and knows it.',
  snowimp: 'Throws first. Throws second as well.',
  frostwolf: 'Its breath hangs in the air where it has been waiting.',
  icewisp: 'A held breath that never let go.',
  rimetreant: 'Asleep all winter, which up here is all year.',
  frostcap: 'Keeps its friends alive with something that tastes of mint.',
  penguin: 'A raider. The belly slide is not for fun, or not only.',
  frostjelly: 'Colder in the middle than any thing has a right to be.',
  warg: 'Big enough to ride, if you were very foolish.',
  yeticub: 'All paws and temper. Its mother is usually the next shape in the snow.',
  frostgoblin: 'Came north for the fishing and stayed for the looting.',
  yeti: 'Stamps to warn you. Stamps harder to stop you.',
  golem: 'Ice over stone. Chip it enough and it pulls itself tight.',
  rimebeetle: 'Survives the cold by refusing to notice it.',
  grunt: 'Does what the loudest goblin says.',
  slinger: 'Picks smooth stones all morning and wastes them all afternoon.',
  plainsboar: 'The ridge on its back parts the tall grass. Watch for the line.',
  firecaller: 'Has no eyebrows and no regrets.',
  plainswarg: 'The colour of the dust it sleeps in.',
  shaman: 'Charges one coin per healing, even mid-battle.',
  goblinbrute: 'A goblin who ate the other goblins’ dinners.',
  wargolem: 'Built for a war nobody remembers starting.',
  workerbee: 'Works. Guards. Does not negotiate.',
  soldierbee: 'Bred to stand in the doorway and fill it.',
  slagbrute: 'Poured, not born. It keeps the shape as long as it keeps moving.',
  sparker: 'Keeps a lit coal in one pocket, which explains the trousers.',
  templar: 'Kneels between fights. Nobody answers.',
  chorister: 'Holds one note, and has for a very long time.',
  sentry: 'Still at its post. Nobody has come to relieve it.',
  chime: 'Rings faintly when it is about to strike.',
};
for (const zone of LANDS) for (const creature of zone.mobs) LORE[creature[0]] = creature[6];
const CHAMPION_LORE = {
  'Old Puddle': 'The first jelly in the woods, if you ask it. Splits when pressed.',
  Ripplemaw: 'Swallowed a millwheel once and has been making ripples since.',
  Antlerjaw: 'Lost a fight to a stag and kept the idea.',
  'The Iron Horn': 'Its shell rings like a pot when struck.',
  'Mother Morel': 'Every mushroom for a mile calls her by name.',
  'The Pale Light': 'Travellers see it over the water and walk towards it.',
  'Snik the Trailblazer': 'Found every path through Thornwild by running away along it.',
  Hoarfang: 'Leaps from the drifts with the pack a howl behind.',
  Greyhowl: 'Old, patient and never alone for long.',
  'Elder Frostcap': 'Has seen ninety winters and disliked each one.',
  'The Bell Spirit': 'What is left of a ring that was never finished.',
  'Little Thunder': 'Small for a yeti. Nobody says so twice.',
  'Old Whiteout': 'When he breathes out, the road disappears.',
  'The Glacier King': 'He does not move the mountain. He is some of it.',
  Gorehide: 'Every scar is from something that did not get out of the way.',
  'Chief Cinder': 'Cooks with the same pots he fights with.',
  'The Siege Breaker': 'Walls were made to keep it out. There are no walls left.',
};
for (const zone of LANDS) CHAMPION_LORE[zone.champion[0]] = zone.champion[4];

// Everything that can be hunted, in the order you meet it. Built from who is actually out there.
let pages = null;
function bestiaryPages() {
  if (pages) return pages;
  const found = new Map();
  for (const [type, level, x, z, extra] of SPAWNS) {
    const def = MONSTERS[type], champion = extra?.champion;
    if (def.boss || def.still || extra?.event || (extra?.summon && !champion)) continue;
    const id = champion ? 'c:' + champion : type, area = tileAt(x, z);
    let page = found.get(id);
    if (!page) {
      page = { id, type, champion: champion || null, name: champion || def.name, body: def.bee ? 'bee' : def.body || 'jelly', area: area.id, where: area.name,
        low: level, high: level, steps: champion ? CHAMPION_STEPS : BESTIARY_STEPS, lore: (champion ? CHAMPION_LORE[champion] : LORE[type]) || '' };
      page.trophy = champion ? `${champion.replace(/^The /, '')}'s Crest` : TROPHY_NAMES[page.body];
      found.set(id, page);
    }
    page.low = Math.min(page.low, level); page.high = Math.max(page.high, level);
  }
  return (pages = [...found.values()]);
}

const bestiaryOf = c => (c.bestiary ||= { kills: {}, trophies: {} });
// Everything the pages have given, in percent.
function bestiaryBonus(c) {
  const book = bestiaryOf(c), sum = { dmg: 0, hp: 0 };
  for (const page of bestiaryPages()) {
    const n = book.kills[page.id] || 0;
    for (const step of page.steps) if (n >= step.n) { sum.dmg += step.dmg || 0; sum.hp += step.hp || 0; }
    if (book.trophies[page.id]) { sum.dmg += TROPHY_BONUS.dmg; sum.hp += TROPHY_BONUS.hp; }
  }
  return sum;
}
const stepText = step => [step.dmg && `+${step.dmg}% damage`, step.hp && `+${step.hp}% health`].filter(Boolean).join(', ') || 'Page unlocked';

// The loot wisp comes to whoever has filled this many creature pages to 100.
const LOOT_PET_NEED = 10;
const petProgress = c => bestiaryPages().filter(p => !p.champion && (bestiaryOf(c).kills[p.id] || 0) >= 100).length;
const huntTotal = c => Object.values(bestiaryOf(c).kills).reduce((a, b) => a + b, 0);
const pagesRead = c => bestiaryPages().filter(p => (bestiaryOf(c).kills[p.id] || 0) >= p.steps[0].n).length;

// Names you can wear over your head, all earned by hunting.
function titlesFor(c) {
  const book = bestiaryOf(c), kills = id => book.kills[id] || 0, total = huntTotal(c), trophies = Object.keys(book.trophies).length;
  const title = (id, name, how, have, need) => ({ id, name, how, have: Math.min(have, need), need, got: have >= need });
  return [
    title('hunter', 'Hunter', 'Hunt 1,000 creatures', total, 1000),
    title('slayer', 'Slayer', 'Hunt 10,000 creatures', total, 10000),
    title('legend', 'Legend of Tyra', 'Hunt 100,000 creatures', total, 100000),
    title('horde', 'Horde Breaker', 'Break 3 hordes', book.hordes || 0, 3),
    title('giant', 'Giantfeller', 'Help bring down a world boss', book.worldBosses || 0, 1),
    title('collector', 'Collector', 'Find 10 trophies', trophies, 10),
    ...bestiaryPages().map(p => p.champion
      ? title(p.id, `Bane of ${p.champion}`, `Beat ${p.champion} 25 times`, kills(p.id), 25)
      : title(p.id, `${p.name}bane`, `Hunt 1,000 of ${p.name}`, kills(p.id), 1000)),
  ];
}
const titleName = c => c.bestiary?.title ? titlesFor(c).find(t => t.id === c.bestiary.title)?.name || '' : '';

// One monster down, as far as `c` is concerned. A rare one counts for several.
// Returns what is new: a step reached, a trophy found.
function recordKill(c, m) {
  const id = m.champion ? 'c:' + m.champion : m.type, page = bestiaryPages().find(p => p.id === id), news = { page, steps: [], trophy: false };
  if (!page) return news;
  const book = bestiaryOf(c), before = book.kills[id] || 0;
  const now = book.kills[id] = before + (m.rare ? RARES[m.rare].kills : 1);
  news.steps = page.steps.filter(s => s.n > before && s.n <= now);
  const chance = m.rare ? RARES[m.rare].trophy : TROPHY_CHANCE[m.champion ? 'champion' : 'plain'];
  if (!book.trophies[id] && Math.random() < chance) book.trophies[id] = news.trophy = true;
  return news;
}
