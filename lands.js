// The lands past level 51: the rest of the Goblin Plains, the Castle, the Castle Depths, the Desert, the Swamp
// and the first of the Crystal Caves, to level 150. Everything a hunting
// ground needs is in one table here: its creatures, champion, world boss, places and look. No graphics.
'use strict';

// A creature: [id, strength, name, body, colour, extra traits, a hunter's line about it]
// A champion: [name, its moves as [kind, name, extra], signature pattern, signature name, a line about it]
// A world boss: [name, which of the three creatures it is a huge one of, its third move]
// Landmarks: three of [shape already built in landmarkart.js, its name here]
const land = (name, biome, mobs, champion, boss, marks, place) => ({ name, biome, mobs, champion, boss, marks, place });
const LANDS = [
  // ---- the rest of the Goblin Plains, 51 to 63 ----
  land('Ashfall Badlands', 2, [
    ['cinderblob', 'clay', 'Cinder Jelly', 'jelly', 0xd8542a, {}, 'Still warm from the last fire it rolled through.'],
    ['emberimp', 'copper', 'Ember Imp', 'goblin', 0xff7a3a, { size: 0.9, cloth: 0x3a2018, ranged: true }, 'Throws coals and then complains about its fingers.'],
    ['ashwarg', 'brute', 'Ash Warg', 'wolf', 0x5a5258, { size: 1.15, melee: true, frenzy: true }, 'Leaves grey paw prints that smoke for a while.']],
  ['Cindermaw', [['leap', 'Ember Pounce', { r: 4 }], ['pools', 'Smoulder', { count: 4, r: 2.6, tint: 'fire' }], ['cone', 'Ash Breath', { r: 10, half: 0.7 }]], 'sweep', 'Wildfire', 'Swallows its embers and keeps them for later.'],
  ['The Living Bonfire', 0, 'ring'], [['forge', 'The Fire Pit'], ['scorched', 'The Black Oak'], ['cairns', 'Ash Cairns']], { ground: 0xc09078, pieces: 'fires', life: 'firefly', colors: [0xff7a2a] }),
  land('Boneyard Flats', 2, [
    ['ribhound', 'copper', 'Rib Hound', 'wolf', 0xe8e0c8, { size: 1.1, melee: true, frenzy: true }, 'Buries nothing. There is no room left.'],
    ['gravecap', 'clay', 'Grave Cap', 'shroom', 0xb0a890, { mend: true }, 'Grows best where something large lay down for good.'],
    ['dustgiant', 'brute', 'Dust Colossus', 'golem', 0xc8b890, { size: 1.3, melee: true }, 'Put together from whatever the wind left lying.']],
  ['The Bone Collector', [['lines', 'Rib Rakes', { width: 2.2 }], ['summon', 'Rattle Up', { type: 'ribhound', count: 3 }], ['slam', 'Skull Drop', { r: 6 }]], 'barrage', 'Bone Rain', 'Keeps a list of what it still needs.'],
  ['The Great Skeleton Beast', 0, 'charge'], [['leviathan', 'The Old Bones'], ['bonecircle', 'The Picked Ring'], ['skulltotem', 'The Warning Pole']], { ground: 0xe8d8b0, pieces: 'bones', life: null }),
  land('Ironworks Road', 2, [
    ['tinkerer', 'copper', 'Goblin Tinkerer', 'goblin', 0x8ab060, { cloth: 0x8a8a92, ranged: true }, 'Every gadget works once.'],
    ['slagjelly', 'clay', 'Slag Jelly', 'jelly', 0xa85a3a, {}, 'Mostly molten leftovers. Do not step in it.'],
    ['pistongolem', 'brute', 'Piston Golem', 'golem', 0x8a7a6a, { model: 'Flying_Goleling_Evolved', melee: true }, 'Hisses before it swings, if you are listening.']],
  ['Foreman Grix', [['charge', 'Runaway Cart', { width: 3.6 }], ['drops', 'Loose Bolts', { count: 5, r: 2.4 }], ['harden', 'Iron Apron']], 'cross', 'Four Pistons', 'Docks pay for screaming.'],
  ['The Furnace Engine', 2, 'lines'], [['forge', 'The Road Forge'], ['catapult', 'The Test Range'], ['windmill', 'The Bellows Mill']], { ground: 0xc8b0a0, pieces: 'camp', life: 'firefly', colors: [0xffb44a] }),
  land('Redrock Warfront', 2, [
    ['warboar', 'brute', 'War Boar', 'boar', 0xa84a32, { size: 1.2, melee: true, frenzy: true }, 'Armoured by someone who was in a hurry.'],
    ['bannerman', 'copper', 'Goblin Bannerman', 'goblin', 0x6a8a30, { size: 1.4, cloth: 0xb82c2c, mend: true }, 'Waves the flag and the others feel taller.'],
    ['powderwisp', 'clay', 'Powder Wisp', 'wisp', 0xffb060, { ranged: true }, 'What is left hanging after the cannons.']],
  ['Warlord Skarn', [['cone', 'Cleaver Arc', { r: 10, half: 0.9 }], ['leap', 'War Leap', { r: 4.5 }], ['summon', 'Rally', { type: 'warboar', count: 2 }]], 'inout', 'Warcry', 'Has lost every war and counts none of them.'],
  ['The Siege Beast', 0, 'charge'], [['palisade', 'The Front Line'], ['drums', 'The Battle Drums'], ['banners', 'The Torn Flags']], { ground: 0xe0a080, pieces: 'tents', life: null }),
  // ---- the Castle, 63 to 84 ----
  land('Kingsroad Ruins', 3, [
    ['rubbling', 'clay', 'Rubble Golem', 'golem', 0x9a9aa0, { size: 1.05, melee: true }, 'A milestone that got up and walked.'],
    ['roadstalker', 'copper', 'Road Stalker', 'wolf', 0x6a6a7a, { melee: true, frenzy: true }, 'Follows travellers politely, then stops being polite.'],
    ['ivyknot', 'brute', 'Ivy Brute', 'treant', 0x4a5a3a, { size: 1.25, leaf: 0x2f7a4a }, 'Held a wall up for years and wants thanks.']],
  ['The Toll Keeper', [['slam', 'Pay Up', { r: 6 }], ['ring', 'Loose Change', { inner: 4, r: 12 }], ['lines', 'Barred Road', { width: 2.4 }]], 'cross', 'Crossroads', 'The bridge fell long ago. The toll did not.'],
  ['The Walking Milestone', 0, 'ring'], [['rootarch', 'The Broken Arch'], ['lookout', 'The Watch Post'], ['cart', 'The Lost Wagon']], { ground: 0xb8b8c0, pieces: 'ruins', life: 'butterfly', colors: [0xe8e0ff] }),
  land('Gallows Green', 3, [
    ['gloomcap', 'copper', 'Gloom Cap', 'shroom', 0x6a5a8a, {}, 'Sulks in the shade and resents sunshine.'],
    ['noosewisp', 'clay', 'Gallows Wisp', 'wisp', 0xb8c8d8, { ranged: true, chill: true }, 'Insists it was innocent.'],
    ['sentryoak', 'brute', 'Gallows Oak', 'treant', 0x4a3a30, { size: 1.35, leaf: 0x6a6a4a }, 'Has seen things from where it stands.']],
  ['The Hanging Tree', [['pools', 'Creeping Roots', { count: 4, r: 3, tint: 'spore' }], ['cone', 'Bough Sweep', { r: 11, half: 0.8 }], ['drops', 'Falling Limbs', { count: 5, r: 2.6 }]], 'barrage', 'Root and Branch', 'Older than the castle and less forgiving.'],
  ['The Grinning Gibbet', 2, 'cone'], [['wishtree', 'The Ribbon Tree'], ['fairyring', 'The Quiet Ring'], ['cairns', 'Nameless Stones']], { ground: 0x98a088, pieces: 'thorns', life: 'firefly', colors: [0xb8ffd0] }),
  land('Shattered Bailey', 3, [
    ['squire', 'clay', 'Hollow Squire', 'golem', 0x8a96a8, { model: 'Big_Orc_Skull', size: 0.95, melee: true }, 'Nobody told the armour its owner left.'],
    ['kennelhound', 'copper', 'Kennel Hound', 'wolf', 0x4a3a34, { size: 1.15, melee: true, frenzy: true }, 'Still waiting to be fed.'],
    ['shieldbug', 'brute', 'Iron Shieldbug', 'beetle', 0x5a6a8a, { size: 1.2 }, 'The smiths used them as anvils. They noticed.']],
  ['Captain Rusk', [['charge', 'Shield Rush', { width: 3.4 }], ['harden', 'Raise Shield'], ['cone', 'Halberd Sweep', { r: 9, half: 0.9 }]], 'sweep', 'Last Stand', 'Holding the yard until relieved. Nobody is coming.'],
  ['The Rusted Champion', 0, 'lines'], [['knights', 'The Old Guard'], ['banners', 'The Faded Colours'], ['catapult', 'The Broken Engine']], { ground: 0xa8a8b8, pieces: 'stones', life: null }),
  land('Moatmire', 3, [
    ['moatjelly', 'clay', 'Moat Jelly', 'jelly', 0x5a8a6a, {}, 'Best not ask what it has been soaking in.'],
    ['mudwaddler', 'copper', 'Mire Diver', 'penguin', 0x4a6a4a, { melee: true }, 'Swims the moat, slides the banks.'],
    ['bogmender', 'brute', 'Bog Matron', 'shroom', 0x6a8a3a, { size: 1.3, mend: true }, 'Fusses over every creature in the reeds.']],
  ['Old Gulper', [['leap', 'Belly Flop', { r: 5 }], ['ring', 'Wash', { inner: 4, r: 12 }], ['pools', 'Bile', { count: 4, r: 2.8, tint: 'spore' }]], 'inout', 'Whirlpool', 'Has swallowed three drawbridges chains and all.'],
  ['The Moat Leviathan', 0, 'ring'], [['footbridge', 'The Sunken Bridge'], ['pier', 'The Rotten Jetty'], ['moonwell', 'The Black Well']], { ground: 0x90b0a0, pieces: 'pools', life: 'firefly', colors: [0x7affb0] }),
  land('Briarwild Gardens', 3, [
    ['rosewisp', 'clay', 'Rose Wisp', 'wisp', 0xff8ac0, { ranged: true }, 'Smells wonderful and means you harm.'],
    ['hedgeboar', 'copper', 'Hedge Boar', 'boar', 0x4a7a3a, { melee: true, frenzy: true }, 'Topiary that took its shape seriously.'],
    ['briarlord', 'brute', 'Briar Brute', 'treant', 0x5a2a3a, { size: 1.3, leaf: 0xd83a5a }, 'Every bloom has a hundred thorns behind it.']],
  ['The Mad Gardener', [['lines', 'Pruning Lines', { width: 2 }], ['summon', 'Sowing', { type: 'rosewisp', count: 3 }], ['cone', 'Shears', { r: 8, half: 1 }]], 'cross', 'Flower Beds', 'Weeds everything that moves.'],
  ['The Thorn Queen', 2, 'charge'], [['mossheart', 'The Rose Heart'], ['chimes', 'The Garden Chimes'], ['waterfall', 'The Dry Fountain']], { ground: 0xc8d8a8, pieces: 'thorns', life: 'butterfly', colors: [0xff5a8a, 0xffd0e0] }),
  land('Chapelyard Hill', 3, [
    ['candlewisp', 'clay', 'Candle Wisp', 'wisp', 0xffe08a, { ranged: true }, 'Lit for someone. Still looking for them.'],
    ['penitent', 'copper', 'Penitent', 'goblin', 0xa8a0b0, { size: 0.95, cloth: 0x3a3040, mend: true }, 'Mumbles apologies and mends its neighbours.'],
    ['gargoyle', 'brute', 'Gargoyle', 'golem', 0x6a6a78, { model: 'Flying_Goleling_Evolved', size: 1.25, melee: true }, 'Comes down from the roof when the bell stops.']],
  ['Bishop Vane', [['ring', 'Sermon', { inner: 5, r: 13 }], ['drops', 'Censers', { count: 6, r: 2.6 }], ['summon', 'Congregation', { type: 'candlewisp', count: 3 }]], 'inout', 'Last Rites', 'Preaches to an empty yard and expects attention.'],
  ['The Bell Tower Gargoyle', 2, 'cone'], [['bellarch', 'The Chapel Bell'], ['stagshrine', 'The Saint\'s Shrine'], ['lanternstones', 'The Vigil Lamps']], { ground: 0xb0a8c0, pieces: 'ruins', life: 'firefly', colors: [0xffe9a0] }),
  land("Regent's Keep", 3, [
    ['crownjelly', 'clay', 'Gilded Jelly', 'jelly', 0xe8c050, {}, 'Ate a tiara and has had airs ever since.'],
    ['courtshade', 'copper', 'Court Shade', 'wisp', 0x9a7ad0, { ranged: true }, 'Gossips. Mostly about you.'],
    ['ironknight', 'brute', 'Iron Knight', 'golem', 0x7a86a0, { model: 'Big_Orc_Skull', size: 1.35, melee: true }, 'Bows before it swings. Use the moment.']],
  ['The Iron Regent', [['slam', 'Decree', { r: 7 }], ['lines', 'Royal Lances', { width: 2.4 }], ['harden', 'Gilded Plate']], 'cross', 'Crown of Blades', 'Rules in the absence of anyone to object.'],
  ['The Headless Steward', 2, 'charge'], [['longhouse', 'The Feast Hall'], ['stonegiant', 'The Fallen King'], ['frostgate', 'The Keep Gate']], { ground: 0xc0b0a0, pieces: 'gate', life: null }),
  // ---- the Castle Depths, 84 to 100 ----
  land('Mouldering Cellars', 4, [
    ['casksjelly', 'clay', 'Brew Jelly', 'jelly', 0xb8782a, {}, 'Got into the barrels. Never got out of the habit.'],
    ['mouldcap', 'copper', 'Mould Cap', 'shroom', 0x8ab0a0, {}, 'Furry, patient and everywhere.'],
    ['cellarhound', 'brute', 'Cellar Hound', 'wolf', 0x3a3448, { size: 1.25, melee: true, frenzy: true }, 'Its eyes show before it does.']],
  ['The Cellar Tyrant', [['pools', 'Spilled Casks', { count: 5, r: 2.8, tint: 'spore' }], ['charge', 'Barrel Roll', { width: 3.8 }], ['slam', 'Cellar Quake', { r: 7 }]], 'barrage', 'Casks Away', 'Fattest thing below stairs, and proud.'],
  ['The Great Fermentation', 0, 'ring'], [['caravan', 'The Wine Carts'], ['frozenwell', 'The Old Well'], ['hollowlog', 'The Split Vat']], { ground: 0x9888a8, pieces: 'mushrooms', life: 'firefly', colors: [0x9affc0] }),
  land('Chainhold Cells', 4, [
    ['jailer', 'copper', 'Jailer', 'goblin', 0x6a7a6a, { size: 1.4, cloth: 0x2a2a34, melee: true }, 'Lost the keys. Takes it out on visitors.'],
    ['chainshade', 'clay', 'Chain Shade', 'wisp', 0x8aa0b8, { ranged: true, chill: true }, 'Rattles out of habit.'],
    ['maiden', 'brute', 'Iron Maiden', 'golem', 0x5a4a50, { model: 'Big_Orc_Skull', size: 1.2, melee: true }, 'Opens at the worst moment.']],
  ['Gaoler Morbid', [['cone', 'Flail Arc', { r: 11, half: 0.8 }], ['lines', 'Thrown Chains', { width: 2 }], ['ring', 'Lockdown', { inner: 4.5, r: 13 }]], 'sweep', 'Chain Storm', 'Has never once let anyone go early.'],
  ['The Bound Colossus', 2, 'lines'], [['bramblegate', 'The Iron Maw'], ['howlrock', 'The Screaming Stone'], ['thorntower', 'The Lock Tower']], { ground: 0x8890a8, pieces: 'stones', life: null }),
  land('Ossuary Halls', 4, [
    ['skullbug', 'clay', 'Skull Beetle', 'beetle', 0xd8d0b8, {}, 'Wears what it finds.'],
    ['bonelight', 'copper', 'Bone Light', 'wisp', 0xd0ffe0, { ranged: true }, 'A candle with no candle.'],
    ['marrowfang', 'brute', 'Marrow Fang', 'wolf', 0xb8b0a0, { size: 1.35, melee: true, frenzy: true }, 'All teeth and very little else.']],
  ['The Ossuary Lord', [['drops', 'Skull Rain', { count: 7, r: 2.4 }], ['summon', 'Rise', { type: 'skullbug', count: 4 }], ['leap', 'Heap', { r: 5 }]], 'inout', 'Grave Bloom', 'Counts every bone twice a night.'],
  ['The Bone Mountain', 2, 'cone'], [['bonecircle', 'The Skull Floor'], ['skulltotem', 'The Bone Spire'], ['expedition', 'The Lost Diggers']], { ground: 0xb0a898, pieces: 'bones', life: 'firefly', colors: [0xd0ffe0] }),
  land('Drowned Crypts', 4, [
    ['drownedjelly', 'clay', 'Drowned Jelly', 'jelly', 0x3a7a8a, { chill: true }, 'Cold, clouded and full of coins.'],
    ['cryptdiver', 'copper', 'Crypt Lurker', 'penguin', 0x2a4a5a, { melee: true, chill: true }, 'Surfaces without a ripple.'],
    ['kelpwalker', 'brute', 'Kelp Walker', 'treant', 0x2a5a4a, { size: 1.35, leaf: 0x3ac0a0, chill: true }, 'Drags the deep up behind it.']],
  ['The Drowned Queen', [['ring', 'Undertow', { inner: 5, r: 14, chill: true }], ['pools', 'Black Water', { count: 5, r: 3, tint: 'frost' }], ['lines', 'Riptide', { width: 2.6, chill: true }]], 'sweep', 'Maelstrom', 'Still holding court under the water.'],
  ['The Tide Beneath', 0, 'ring'], [['icelake', 'The Still Water'], ['fallenbell', 'The Sunken Bell'], ['beacon', 'The Drowned Lamp']], { ground: 0x78a0b0, pieces: 'pools', life: 'firefly', colors: [0x5ae0ff] }),
  land('Blackleaf Library', 4, [
    ['inkjelly', 'clay', 'Ink Jelly', 'jelly', 0x2a2450, {}, 'Every word it swallowed is still in there.'],
    ['tomewisp', 'copper', 'Tome Wisp', 'wisp', 0xc090ff, { ranged: true }, 'Reads aloud, badly, at range.'],
    ['pagegolem', 'brute', 'Page Golem', 'golem', 0xd8c8a0, { size: 1.35, melee: true }, 'A thousand overdue books and a grudge.']],
  ['The Last Archivist', [['lines', 'Redaction', { width: 2.6 }], ['summon', 'Footnotes', { type: 'tomewisp', count: 3 }], ['slam', 'Silence', { r: 7.5 }]], 'cross', 'Closing Chapter', 'Fines are paid in blood.'],
  ['The Living Grimoire', 1, 'lines'], [['iceelder', 'The Paper Tree'], ['cabin', "The Scribe's Hut"], ['greataxe', 'The Giant Quill']], { ground: 0xa090b8, pieces: 'crystals', life: 'firefly', colors: [0xc090ff] }),
  land('Hollow Throne', 4, [
    ['voidhound', 'clay', 'Void Hound', 'wolf', 0x4a2a7a, { size: 1.3, melee: true, frenzy: true }, 'A hole in the dark, with teeth.'],
    ['kingsguard', 'brute', "King's Guard", 'golem', 0x4a3a68, { model: 'Big_Orc_Skull', size: 1.45, melee: true }, 'The last ones loyal, and they cannot say to what.'],
    ['abysslight', 'copper', 'Abyss Light', 'wisp', 0xff5aa0, { ranged: true }, 'Do not look into it for long.']],
  ['The Hollow King', [['cone', 'Sceptre Sweep', { r: 12, half: 0.85 }], ['drops', 'Falling Crown', { count: 7, r: 2.8 }], ['ring', 'Empty Decree', { inner: 5, r: 15 }]], 'inout', 'The Void Crown', 'There is a crown, a robe, and nothing under them.'],
  ['The Throne Itself', 1, 'ring'], [['glacier', 'The Black Wall'], ['silvertree', 'The Dead Elder'], ['snowman', 'The Jester']], { ground: 0x8070a0, pieces: 'spires', life: 'firefly', colors: [0xff5aa0] }),
];
// the jester's statue is the big snowman's shape
LANDS[LANDS.length - 1].marks[2][0] = 'greatsnowman';


// ---- 100 to 150: the last of the Castle Depths, the Desert, the Swamp and the first Crystal Caves ----
const FAR_LANDS = [
  land('The Undercroft', 4, [
    ['ashjelly', 'clay', 'Ember Ooze', 'jelly', 0x8a3a5a, {}, 'What is left when a kingdom burns its records.'],
    ['sunkwisp', 'copper', 'Deep Lantern', 'wisp', 0xffa0d0, { ranged: true }, 'Lights the stairs nobody comes down.'],
    ['rootguard', 'brute', 'Foundation Golem', 'golem', 0x5a4a6a, { model: 'Big_Orc_Skull', size: 1.4, melee: true }, 'The castle stood on its shoulders.']],
  ['The Last Mason', [['slam', 'Keystone', { r: 7 }], ['lines', 'Load Bearing', { width: 2.6 }], ['drops', 'Loose Vaulting', { count: 6, r: 2.8 }]], 'cross', 'Four Buttresses', 'Still building. The plans ran out long ago.'],
  ['The Weight Below', 2, 'ring'], [['bonecircle', 'The Sinkwell'], ['fallenbell', 'The Buried Bell'], ['thorntower', 'The Stair Tower']], { ground: 0x8878a8, pieces: 'spires', life: 'firefly', colors: [0xffa0d0] }),
  land('Sunscour Reach', 5, [
    ['sandjelly', 'clay', 'Sand Jelly', 'jelly', 0xe0b050, {}, 'Mostly grit. Partly jelly.'],
    ['dunestalker', 'copper', 'Dune Stalker', 'wolf', 0xd8a860, { melee: true, frenzy: true }, 'The same colour as everywhere you look.'],
    ['sunscarab', 'brute', 'Sun Scarab', 'beetle', 0x2a8a9a, { size: 1.35 }, 'Rolls the midday up a dune, every day.']],
  ['Old Scorch', [['pools', 'Hot Glass', { count: 4, r: 2.8, tint: 'fire' }], ['charge', 'Sand Dive', { width: 3.6 }], ['cone', 'Glare', { r: 11, half: 0.7 }]], 'sweep', 'High Noon', 'Has never found any shade and blames you.'],
  ['The Dune Eater', 2, 'charge'], [['cairns', 'Waystones'], ['caravan', 'The Lost Caravan'], ['skulltotem', 'The Dry Warning']], { ground: 0xf0d090, pieces: 'bones', life: null }),
  land('Caravan Graves', 5, [
    ['bandit', 'copper', 'Dune Robber', 'goblin', 0xc89050, { cloth: 0x8a2a2a, ranged: true }, 'Charges a toll on empty desert.'],
    ['dryshroom', 'clay', 'Thirst Cap', 'shroom', 0xc8a070, { mend: true }, 'Holds the only water for miles and will not share.'],
    ['bonecamel', 'brute', 'Bone Boar', 'boar', 0xe8d8b0, { size: 1.35, melee: true, frenzy: true }, 'Carried the goods. Still wants paying.']],
  ['The Caravan Master', [['summon', 'Muster', { type: 'bandit', count: 3 }], ['drops', 'Spilled Cargo', { count: 6, r: 2.8 }], ['leap', 'Wagon Jump', { r: 5 }]], 'barrage', 'Stampede of Crates', 'Keeps the ledger for a journey that never ended.'],
  ['The Buried Beast', 0, 'cone'], [['cart', 'The Broken Wagon'], ['expedition', 'The Diggers'], ['banners', 'The Faded Flags']], { ground: 0xe8c080, pieces: 'tents', life: null }),
  land('Glass Dunes', 5, [
    ['glassjelly', 'clay', 'Glass Jelly', 'jelly', 0x9ad8d0, { chill: true }, 'Lightning made it. It is still surprised.'],
    ['mirage', 'copper', 'Mirage', 'wisp', 0xffe8b0, { ranged: true }, 'You were sure there was water.'],
    ['glassgolem', 'brute', 'Fused Colossus', 'golem', 0x88c8c0, { size: 1.4, melee: true }, 'Rings like a bell when struck.']],
  ['The Shimmer Queen', [['ring', 'Heat Haze', { inner: 5, r: 14 }], ['lines', 'Refraction', { width: 2.4 }], ['summon', 'Doubles', { type: 'mirage', count: 3 }]], 'cross', 'Prism', 'There are four of her. Three are lying.'],
  ['The Glass Titan', 2, 'lines'], [['icelake', 'The Glass Lake'], ['silvertree', 'The Struck Tree'], ['lanternstones', 'The Burning Glasses']], { ground: 0xd8e0c0, pieces: 'crystals', life: 'firefly', colors: [0xffffff] }),
  land('Scorpion Ledges', 5, [
    ['stinger', 'clay', 'Ledge Stinger', 'beetle', 0x8a3a2a, { frenzy: true }, 'Tail first, questions never.'],
    ['rockimp', 'copper', 'Rock Slinger', 'goblin', 0xa86a4a, { cloth: 0x4a3a2a, ranged: true }, 'Has a very great number of rocks.'],
    ['redgolem', 'brute', 'Mesa Golem', 'golem', 0xb8583a, { size: 1.45, melee: true }, 'A small mountain with opinions.']],
  ['Matron Venomtail', [['cone', 'Tail Sweep', { r: 11, half: 0.9 }], ['pools', 'Venom', { count: 5, r: 2.8, tint: 'spore' }], ['leap', 'Skitter', { r: 5 }]], 'inout', 'Death Curl', 'A very proud mother of very many.'],
  ['The Mesa King', 2, 'ring'], [['stonegiant', 'The Sleeping Stone'], ['howlrock', 'The Wind Rock'], ['lookout', 'The High Watch']], { ground: 0xe09060, pieces: 'stones', life: null }),
  land('Sunken Oasis', 5, [
    ['oasisjelly', 'clay', 'Oasis Jelly', 'jelly', 0x40c0a0, {}, 'Lovely and cool. Do not drink it.'],
    ['palmkin', 'copper', 'Palm Sprite', 'treant', 0x8a6a3a, { size: 1.1, leaf: 0x6ac048, mend: true }, 'Fans its friends when they are hurt.'],
    ['reedhunter', 'brute', 'Reed Prowler', 'wolf', 0x8a8a4a, { size: 1.35, melee: true, frenzy: true }, 'Waits where the thirsty kneel.']],
  ['The Well Warden', [['ring', 'Rising Water', { inner: 4, r: 13 }], ['pools', 'Deep Springs', { count: 5, r: 3, tint: 'frost' }], ['charge', 'Flash Flood', { width: 4 }]], 'sweep', 'Whirling Spring', 'Nobody drinks without asking.'],
  ['The Thing In The Water', 0, 'cone'], [['moonwell', 'The Still Pool'], ['waterfall', 'The Spring'], ['footbridge', 'The Old Crossing']], { ground: 0xc8c878, pieces: 'pools', life: 'butterfly', colors: [0x7affd0] }),
  land('Tomb of Sands', 5, [
    ['wrapped', 'copper', 'Wrapped One', 'goblin', 0xd8c8a0, { size: 1.1, cloth: 0xc0b090 }, 'Somebody tucked it in very tightly.'],
    ['tombwisp', 'clay', 'Tomb Flame', 'wisp', 0x60e0c0, { ranged: true }, 'Burns without fuel and without end.'],
    ['stoneking', 'brute', 'Tomb Guardian', 'golem', 0xc8a860, { model: 'Big_Orc_Skull', size: 1.45, melee: true }, 'Told to let nobody pass. Takes it literally.']],
  ['The Nameless Pharaoh', [['summon', 'Rise', { type: 'wrapped', count: 3 }], ['lines', 'Seals', { width: 2.6 }], ['ring', 'Curse', { inner: 5, r: 14 }]], 'inout', 'Eternity', 'Paid a great deal to be remembered.'],
  ['The Walking Monument', 2, 'lines'], [['bramblegate', 'The Sealed Door'], ['beacon', 'The Tomb Lamp'], ['knights', 'The Stone Guard']], { ground: 0xe0b868, pieces: 'ruins', life: 'firefly', colors: [0x60e0c0] }),
  land('Stormsand Waste', 5, [
    ['stormwisp', 'clay', 'Sandstorm', 'wisp', 0xd0a050, { ranged: true }, 'A small storm with a large temper.'],
    ['gritwolf', 'copper', 'Grit Jackal', 'wolf', 0x9a7a50, { melee: true, frenzy: true }, 'Laughs at you from inside the wind.'],
    ['duststalker', 'brute', 'Storm Brute', 'yeti', 0xc8a070, { size: 1.4, melee: true }, 'Too big to blow away.']],
  ['The Eye of the Storm', [['ring', 'Calm Centre', { inner: 5, r: 15 }], ['drops', 'Thunderheads', { count: 7, r: 2.8 }], ['charge', 'Gale', { width: 4.2 }]], 'sweep', 'Sandwheel', 'Very quiet in person.'],
  ['The Great Storm', 0, 'ring'], [['windmill', 'The Torn Mill'], ['catapult', 'The Buried Engine'], ['drums', 'The Storm Drums']], { ground: 0xd8b078, pieces: 'fires', life: null }),
  land('Reedmarsh', 6, [
    ['mirejelly', 'clay', 'Mire Jelly', 'jelly', 0x6a8a30, {}, 'Smells of everything at once.'],
    ['reedling', 'copper', 'Reedling', 'treant', 0x6a7a3a, { size: 1.1, leaf: 0xa8c048 }, 'Stands very still until you lean on it.'],
    ['bogboar', 'brute', 'Mud Tusker', 'boar', 0x4a4a2a, { size: 1.4, melee: true, frenzy: true }, 'Bathes for hours. Charges for less.']],
  ['Grandfather Croak', [['leap', 'Great Hop', { r: 5.5 }], ['pools', 'Muck', { count: 5, r: 3, tint: 'spore' }], ['cone', 'Bellow', { r: 11, half: 0.8 }]], 'barrage', 'Mud Rain', 'The loudest thing for a day in any direction.'],
  ['The Marsh Mother', 2, 'ring'], [['pier', 'The Reed Jetty'], ['cabin', 'The Sunken Hut'], ['hollowlog', 'The Rotten Log']], { ground: 0x98a868, pieces: 'pools', life: 'firefly', colors: [0xd0ff70] }),
  land('Fungal Fen', 6, [
    ['fencap', 'clay', 'Fen Cap', 'shroom', 0x9a4a8a, {}, 'Grows overnight. Every night.'],
    ['sporewisp', 'copper', 'Spore Cloud', 'wisp', 0xc0e070, { ranged: true }, 'Do try not to breathe.'],
    ['sporebeast', 'brute', 'Capbearer', 'yeti', 0x8a6a8a, { size: 1.35, melee: true, mend: true }, 'Carries a garden on its back and tends it.']],
  ['The Blooming One', [['pools', 'Spore Bloom', { count: 6, r: 3, tint: 'spore' }], ['summon', 'Sprout', { type: 'fencap', count: 3 }], ['slam', 'Burst Cap', { r: 7 }]], 'inout', 'Deep Breath', 'Wants only to spread. You look like good soil.'],
  ['The Great Mycel', 0, 'lines'], [['fairyring', 'The Wide Ring'], ['mossheart', 'The Soft Heart'], ['wishtree', 'The Bearded Tree']], { ground: 0xa88898, pieces: 'mushrooms', life: 'firefly', colors: [0xd080ff] }),
  land('Leechwater', 6, [
    ['leech', 'clay', 'Great Leech', 'jelly', 0x5a2a3a, { frenzy: true }, 'Very fond of you already.'],
    ['fenwitch', 'copper', 'Fen Witch', 'goblin', 0x7a9a6a, { cloth: 0x2a3a2a, ranged: true, mend: true }, 'Has a cure for everything except herself.'],
    ['snapper', 'brute', 'Snapjaw', 'beetle', 0x3a5a2a, { size: 1.45, melee: true }, 'Looks like a rock with a smile.']],
  ['Mother Bloodwater', [['ring', 'Drain', { inner: 4.5, r: 13 }], ['summon', 'Brood', { type: 'leech', count: 4 }], ['lines', 'Red Streams', { width: 2.4 }]], 'cross', 'Arteries', 'Never quite full.'],
  ['The Bloat', 2, 'cone'], [['frozenwell', 'The Red Well'], ['icelake', 'The Dark Water'], ['chimes', 'The Bone Chimes']], { ground: 0x809068, pieces: 'thorns', life: 'firefly', colors: [0xff6a6a] }),
  land('Drowned Village', 6, [
    ['bogwisp', 'clay', 'Marsh Light', 'wisp', 0x80ffc0, { ranged: true, chill: true }, 'Follow it home. Not yours.'],
    ['mudfolk', 'copper', 'Mudfolk', 'goblin', 0x6a5a3a, { cloth: 0x4a3a20 }, 'Still goes to market, knee deep.'],
    ['scarecrow', 'brute', 'Drowned Scarecrow', 'treant', 0x5a4a30, { size: 1.4, leaf: 0x8a8a50 }, 'Kept the crows off. Kept on going.']],
  ['The Ferryman', [['charge', 'Punt', { width: 3.6 }], ['cone', 'Oar Sweep', { r: 10, half: 1 }], ['drops', 'Sinking Stones', { count: 6, r: 2.8 }]], 'sweep', 'Crossing', 'Takes coins. Takes people. Rarely both ways.'],
  ['The Church Bell Toad', 1, 'ring'], [['longhouse', 'The Sunken Hall'], ['bellarch', 'The Village Bell'], ['stagshrine', 'The Wet Shrine']], { ground: 0x909878, pieces: 'ruins', life: 'firefly', colors: [0x80ffc0] }),
  land('Serpent Roots', 6, [
    ['rootsnake', 'clay', 'Root Coil', 'treant', 0x4a3a28, { size: 1.15, leaf: 0x4a8a3a, melee: true }, 'Was a root this morning.'],
    ['fangfly', 'copper', 'Fang Midge', 'wisp', 0xa0c040, { ranged: true }, 'Whines in your ear from across the swamp.'],
    ['mirehound', 'brute', 'Mire Hound', 'wolf', 0x3a4a30, { size: 1.45, melee: true, frenzy: true }, 'Shakes itself dry on the people it catches.']],
  ['The Coil', [['ring', 'Constrict', { inner: 5, r: 14 }], ['lines', 'Roots', { width: 2.6 }], ['leap', 'Strike', { r: 5 }]], 'inout', 'Tightening', 'Longer than anyone has measured.'],
  ['The Root Serpent', 0, 'lines'], [['rootarch', 'The Root Gate'], ['iceelder', 'The Drowned Elder'], ['greataxe', 'The Woodsman']], { ground: 0x789068, pieces: 'thorns', life: 'butterfly', colors: [0xb0e040] }),
  land('Blackwater Deep', 6, [
    ['tarjelly', 'clay', 'Tar Jelly', 'jelly', 0x28302a, {}, 'Sticks to you and to its grudges.'],
    ['drownlight', 'copper', 'Drownlight', 'wisp', 0x50e0ff, { ranged: true }, 'The last thing under the water.'],
    ['bogtroll', 'brute', 'Bog Troll', 'yeti', 0x5a7a4a, { size: 1.5, melee: true, frenzy: true }, 'Heals in the mud. Sulks in the sun.']],
  ['The Swamp King', [['slam', 'Royal Splash', { r: 7.5 }], ['summon', 'Subjects', { type: 'tarjelly', count: 3 }], ['cone', 'Club', { r: 11, half: 0.85 }]], 'barrage', 'Crown of Mud', 'Crowned himself. Nobody argued twice.'],
  ['The Blackwater Horror', 2, 'charge'], [['leviathan', 'The Old Bones'], ['howlrock', 'The Gurgling Stone'], ['fallenbell', 'The Sunk Bell']], { ground: 0x607868, pieces: 'pools', life: 'firefly', colors: [0x50e0ff] }),
  land('Witchlight Hollow', 6, [
    ['hexjelly', 'clay', 'Hex Jelly', 'jelly', 0x7a3a9a, {}, 'Something in it is still muttering.'],
    ['candlehag', 'copper', 'Bog Hag', 'goblin', 0x8a9a7a, { cloth: 0x4a2a5a, ranged: true }, 'Sells charms that work the wrong way round.'],
    ['gallowstree', 'brute', 'Witch Tree', 'treant', 0x2a2030, { size: 1.5, leaf: 0x8a4ac0 }, 'Hung with other people\'s wishes.']],
  ['The Hollow Hag', [['pools', 'Brew', { count: 5, r: 3, tint: 'spore' }], ['ring', 'Hex', { inner: 5, r: 14 }], ['summon', 'Familiars', { type: 'hexjelly', count: 3 }]], 'sweep', 'Cauldron Stir', 'Knows your name and uses it rudely.'],
  ['The Witchlight', 1, 'ring'], [['bonecircle', 'The Witch Ring'], ['lanternstones', 'The Green Lamps'], ['skulltotem', 'The Warding Pole']], { ground: 0x786878, pieces: 'thorns', life: 'firefly', colors: [0xc080ff] }),
  land('Glimmer Mouth', 7, [
    ['shardjelly', 'clay', 'Shard Jelly', 'jelly', 0x80c0ff, { chill: true }, 'Full of little knives.'],
    ['prismwisp', 'copper', 'Prism Wisp', 'wisp', 0xff90f0, { ranged: true }, 'Every colour, all of them sharp.'],
    ['geode', 'brute', 'Geode Golem', 'golem', 0x9a80e0, { size: 1.5, melee: true }, 'Plain outside. Do not open.']],
  ['The Facet Warden', [['lines', 'Splinters', { width: 2.6 }], ['drops', 'Stalactites', { count: 8, r: 2.6 }], ['harden', 'Crystal Skin']], 'cross', 'Shatterstar', 'Guards the way further in. Nobody has asked what for.'],
  ['The Living Geode', 2, 'cone'], [['glacier', 'The Crystal Wall'], ['frostgate', 'The Cave Mouth'], ['snowman', 'The Lost Miner']], { ground: 0x90b0e0, pieces: 'crystals', life: 'firefly', colors: [0x80d0ff, 0xff90f0] }),
];
FAR_LANDS[FAR_LANDS.length - 1].marks[2][0] = 'greatsnowman';

LANDS.push(...FAR_LANDS);
for (const zone of LANDS) {
  for (const [id, base, name, body, color, extra] of zone.mobs) mob(id, base, name, body, color, extra);
  ZONE_MOBS.push([...zone.mobs.map(m => m[0]), zone.champion[0]]);
}
