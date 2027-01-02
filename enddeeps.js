// The last six dungeons: one every twenty levels from 140 to 240. Each is laid out like the other deep dungeons
// (deeps.js builds them from this table) and each brings one new great attack (endfights.js):
//   140 the Drowned Ziggurat  the Hunt       160 the Prism Sanctum   Colours
//   180 the Caldera Throne    the Safe Step  200 the Stormspire      Orbs
//   220 the Eclipse Court     the Eye        240 the Last Door       Stillness
// Later ones use the earlier ones again, together. No graphics, so the server can use it too.
'use strict';

// Their halls: the walks of the older deep dungeons turned the other way round, with halls of other shapes.
const END_HALLS = (() => {
  const turned = (from, shapes) => ({ half: HALL_PLANS[from].half, halls: HALL_PLANS[from].halls.map((h, i) =>
    ({ ...h, x: -h.x, way: h.way.map(([x, z]) => [-x, z]), shape: shapes[i] })) });
  return {
    ziggurat: turned('foundry', ['octagon', 'square', 'round']),
    prism: turned('vault', ['diamond', 'hexagon', 'octagon']),
    caldera: turned('belfry', ['octagon', 'round', 'octagon']),
    stormspire: turned('suntomb', ['round', 'hexagon', 'round']),
    eclipse: turned('cathedral', ['round', 'cross', 'octagon']),
    lastdoor: turned('belfry', ['hexagon', 'square', 'diamond']),
  };
})();

const END_DEEPS = (() => {
  // an attack of a dungeon's ordinary monsters, with its warning on the floor
  const round = (name, r, low) => ({ name, shape: 'circle', reach: r + 0.5, warn: 1.4, share: 0.34, r, ...(low && { low: true, warn: 1.5 }) });
  const fan = (name, r, half = 0.9) => ({ name, shape: 'cone', reach: r - 1, warn: 1.3, share: 0.34, r, half });
  const lane = (name, reach = 12) => ({ name, shape: 'line', reach, warn: 1.2, share: 0.32, width: 2.6 });
  const halo = (name, r = 9) => ({ name, shape: 'donut', reach: r, warn: 1.7, share: 0.34, r, inner: 3.5 });

  const boss = (name, kind, body, color, hp, dmg, xp, more) => ({ name, boss: kind, body, color, hp, dmg, harder: 1.5, xp, speed: 3.2, chase: 5, aggro: 0, size: 3.5, ...more });
  const caged = (name, body, color, hp = 1100, xp = 20) => ({ name, body, still: true, hp, dmg: 0, xp, speed: 0, chase: 0, aggro: 0, color, size: 1.5 });
  const voice = (name, color, xp = 60) => ({ name, body: 'wisp', ranged: true, hp: 1300, dmg: 8, xp, speed: 2.4, chase: 3, aggro: 0, color, size: 1.6 });
  const brute = (name, body, color, hp, dmg, xp, moves, more) => ({ name, body, melee: true, hp, dmg, xp, speed: 3, chase: 5.4, aggro: 11, color, size: 1.75, moves, ...more });
  const shooter = (name, body, color, hp, dmg, xp, moves, more) => ({ name, body, ranged: true, hp, dmg, xp, speed: 3.4, chase: 5.6, aggro: 11, color, size: 1.4, moves, ...more });

  return [
    {
      id: 'ziggurat', name: 'The Drowned Ziggurat', x: 21000, level: 140, door: 46, biome: 6, mood: 18, ground: 0x1c2a1c, around: 0x060e0a, checks: 21,
      theme: { style: 'tomb', impact: 0x70e090, lump: 0x4a6a4a, safeBase: { color: 0x2a8a50, hot: 0xd8ffe0 }, ice: [0x2aa080, 0xb0ffe0], door: [0x60d090, 0x124a30], pool: 'spore',
        shut: 'The water gate drops behind you!', brand: 'Bog-marked! Carry it away from the others.', stack: 'One is dragged under. Stand with them!', silenced: 'The drums sink.',
        stone: { base: '#22342a', stones: ['#2e4636', '#34503c', '#283c30'], line: '#0a140e', inlay: '#8ae0a0', glow: '#30d080' }, wall: 0x3c5846, cap: 0x9ac86a, fire: 0x70ffb0, deep: 0x0a4a30 },
      rooms: [['bog', 'The Sunken Court', 'moag'], ['idol', 'The Idol Pool', 'drownedidol'], ['hydra', 'The Brood Terrace', 'sszira']],
      fillers: { bog: ['slam', 'pools', 'cone', 'quake', 'line', 'pools'], idol: ['rings', 'brand', 'drops', 'quake', 'stack', 'cross'], hydra: ['cone', 'lash', 'pools', 'donut', 'brand', 'quake', 'rings'] },
      great: {
        bog: [['collapse', 'THE COURT IS SINKING! Get away from the edge.'], ['hunt', 'MOAG SENDS ITS TONGUE AFTER YOU! Keep ahead of it.'], ['tolls', 'RIPPLES! Slip through the gap in each ring, or dodge through it.']],
        idol: [['anvils', 'THE OFFERINGS! Every circle needs someone standing in it.'], ['lanes', 'THE SLUICES! Rows of floor flood in turn. Stand between them.'], ['hunt', 'THE UNDERTOW HUNTS! Lead it away.']],
        hydra: [['avalanche', 'THE FLOOD! Stand in the gap in each wave.'], ['pulse', 'THE BROOD STIRS! Out, then in, then out again.'], ['hunt', 'SHE HAS YOUR SCENT! Keep ahead of it.']],
      },
      monsters: {
        moag: boss('Gulper Moag', 'bog', 'crawler', 0x2a6a4a, 18500, 36, 5200),
        drownedidol: boss('The Drowned Idol', 'idol', 'golem', 0x4a7a5a, 17000, 30, 5500, { model: 'Big_Orc_Skull' }),
        sszira: boss('Mother Sszira', 'hydra', 'drake', 0x2a8a6a, 22000, 36, 6500, { size: 3.8 }),
        bogguard: brute('Bog Guardian', 'golem', 0x3a6a48, 2200, 22, 420, [round('Mud Slam', 5), fan('Reed Sweep', 7), lane('Drag Under')], { model: 'Big_Orc_Skull' }),
        tidecaller: shooter('Tide Caller', 'goblin', 0x70d0a0, 1250, 17, 330, [halo('Whirlpool'), round('Splash', 4)], { cloth: 0x20483a }),
      },
      wraps: {}, trash: ['bogguard', 'tidecaller'], quest: 'hydra',
      looks: { 'Gulper Moag': ['x_sac x_skull x_crown', 0xa0ffc0], 'The Drowned Idol': ['h_stone x_vines x_ribs x_sun', 0x90ffb0], 'Mother Sszira': ['x_wings x_horns x_crest x_crown', 0xb0ffa0],
        'Bog Guardian': ['h_stone x_vines w_maul', 0x70e090], 'Tide Caller': ['h_skull x_ribs x_vines', 0x80ffd0] },
      loot: {
        bog: { items: [['offhand', "Moag's {offhand}"], ['belt', "Moag's Gulletbelt"], ['gloves', 'Silt-Sunk Grips']] },
        idol: { items: [['weapon', "The Idol's {weapon}"], ['necklace', 'Drowned Offering'], ['chest', "The Idol's Mossmail"]] },
        hydra: { items: [['weapon', "Sszira's {weapon}"], ['helmet', "Sszira's Crest"], ['shoulders', "Sszira's Scales"]] },
      },
      keeper: ['hunter', 'Rudd', 'Marsh Guide'],
      story: ['The Deeps Below the Marsh', ['There is a stepped temple under the water here, and something has started ringing its drums.', 'Take a group down: past Gulper Moag and the Drowned Idol to Mother Sszira.'],
        'Go in by the door beside me and, with a group of four, defeat Gulper Moag, the Drowned Idol and Mother Sszira in one visit.', 'The drums have stopped. The frogs have started again, which I will allow.'],
    },
    {
      id: 'prism', name: 'The Prism Sanctum', x: 24000, level: 160, door: 53, biome: 7, mood: 19, ground: 0x202858, around: 0x080a20, checks: 23,
      theme: { style: 'abyss', impact: 0xff90f0, lump: 0x7a70b0, safeBase: { color: 0x3070c0, hot: 0xe0f4ff }, ice: [0xa070ff, 0xe8f8ff], door: [0xd090ff, 0x3a2a7a], pool: 'frost',
        shut: 'The crystal seals over behind you!', brand: 'Charged! Carry it away from the others.', stack: 'The light gathers on one. Stand with them!', silenced: 'The shards go dark.',
        stone: { base: '#2a2c58', stones: ['#3a3e76', '#444888', '#323668'], line: '#10102a', inlay: '#ff9af0', glow: '#9a6aff' }, wall: 0x4a4e8a, cap: 0xb0e0ff, fire: 0xd090ff, deep: 0x30208a },
      rooms: [['facet', 'The Cutting Room', 'matron'], ['mirror', 'The Hall of Twins', 'twinpane'], ['prismking', 'The Colour Throne', 'prismvael']],
      fillers: { facet: ['line', 'cross', 'drops', 'quake', 'cone', 'pools'], mirror: ['rings', 'stack', 'donut', 'brand', 'lash', 'quake'], prismking: ['cone', 'quake', 'cross', 'rings', 'brand', 'stack', 'donut'] },
      great: {
        facet: [['hues', 'FACETS! Stand in the circle of your colour.'], ['tolls', 'SHOCKWAVES! Slip through the gap, or dodge through it.'], ['anvils', 'FALLING PRISMS! Every circle needs someone in it.']],
        mirror: [['gaze', 'THE TWIN BEAM! Keep ahead of it.'], ['hues', 'TRUE COLOURS! Stand in yours.'], ['echoes', 'REFLECTIONS! Shatter every one.']],
        prismking: [['hues', 'THE COURT OF COLOURS! Stand in yours.'], ['hunt', 'A SHARD SEEKS YOU! Keep ahead of it.'], ['quarters', 'THE SPECTRUM TURNS! Step across.']],
      },
      monsters: {
        matron: boss('Facet Matron', 'facet', 'crawler', 0x8a5ac8, 19500, 37, 6200),
        twinpane: boss('The Twin Pane', 'mirror', 'watcher', 0x90b0ff, 18000, 31, 6600),
        prismvael: boss('Prism King Vael', 'prismking', 'golem', 0xc070e0, 24000, 38, 7600, { model: 'Big_Orc_Skull', size: 3.8 }),
        reflection: voice('Reflection', 0xd0e8ff),
        facetguard: brute('Facet Guard', 'golem', 0x6a80d0, 2300, 23, 520, [round('Shatter Step', 5), lane('Lance of Light'), round('Ground Ring', 7, true)], { model: 'Big_Yeti' }),
        lensling: shooter('Lensling', 'watcher', 0xe080ff, 1300, 18, 420, [halo('Refraction'), lane('Focus', 13)]),
      },
      wraps: { mirror: ['reflection', 3] }, trash: ['facetguard', 'lensling'], quest: 'prismking',
      looks: { 'Facet Matron': ['x_crystals x_sac x_crown', 0xf0c0ff], 'The Twin Pane': ['x_halo x_shards x_stalks x_wings', 0xc0f0ff], 'Prism King Vael': ['h_crown s_spiked x_crystals x_sun x_cape', 0xff90f0],
        'Reflection': ['m_skull x_shards', 0xffffff], 'Facet Guard': ['h_ram x_ice x_club', 0x90f0ff], 'Lensling': ['x_shards x_horns', 0xffd0ff] },
      loot: {
        facet: { items: [['offhand', "The Matron's {offhand}"], ['cloak', 'Spun-Glass Cloak'], ['ring', 'Facet Ring']] },
        mirror: { items: [['weapon', "The Twin's {weapon}"], ['earring', 'Mirrored Drop'], ['gloves', 'Glassgrip Gauntlets']] },
        prismking: { items: [['weapon', "Vael's {weapon}"], ['helmet', 'Crown of Seven Colours'], ['chest', "Vael's Prism Plate"]] },
      },
      keeper: ['wizard', 'Iselle', 'Lens Grinder'],
      story: ['A Light With a King', ['The crystals here are all turned to face one way: down. Something below is collecting the light.', 'Take a group into the Prism Sanctum and take it back from Vael.'],
        'Go in by the door beside me and, with a group of four, defeat the Facet Matron, the Twin Pane and Prism King Vael in one visit.', 'Every colour back where it belongs. I may even have gained one.'],
    },
    {
      id: 'caldera', name: 'The Caldera Throne', x: 27000, level: 180, door: 59, biome: 8, mood: 20, ground: 0x381810, around: 0x140402, checks: 25,
      theme: { style: 'tomb', impact: 0xff6a10, lump: 0x5a2a20, safeBase: { color: 0x1a7a8a, hot: 0xd0fff8 }, ice: [0xff5a10, 0xffc040], door: [0xff7a20, 0x7a1a04], pool: 'fire',
        shut: 'The rock runs shut behind you!', brand: 'Searing brand! Carry it away from the others.', stack: 'One burns. Share it!', silenced: 'The eggs crack cold.',
        stone: { base: '#3a1c16', stones: ['#4c261c', '#5a2c1e', '#401f18'], line: '#140604', inlay: '#ffb040', glow: '#ff4a08' }, wall: 0x5c2c22, cap: 0xff8a2a, fire: 0xff6a10, deep: 0xb02a00 },
      rooms: [['cinder', 'The Ash Kennels', 'cinderjaw'], ['pyre', 'The Forge of Oaths', 'hask'], ['wyrm', 'The Throne of Fire', 'ignaroth']],
      fillers: { cinder: ['line', 'cone', 'quake', 'lash', 'pools', 'slam'], pyre: ['brand', 'drops', 'cross', 'stack', 'quake', 'donut'], wyrm: ['cone', 'quake', 'pools', 'lash', 'rings', 'brand', 'cross'] },
      great: {
        cinder: [['steps', 'THE COOL WIND WANDERS! Stay inside it.'], ['lanes', 'FIRE TRENCHES! Stand between the rows.'], ['hunt', 'THE PACK HAS YOUR SCENT! Keep ahead.']],
        pyre: [['shackles', 'MOLTEN CHAINS! Run apart until they snap.'], ['steps', 'ONE SAFE STONE! Stay on it.'], ['haven', 'THE FORGE OPENS! Get to shelter!']],
        wyrm: [['avalanche', 'THE LAVA TIDE! Stand in the gap.'], ['hues', 'WYRMFLAME! Stand in your colour.'], ['steps', 'HIS SHADOW IS THE ONLY SHADE! Stay in it.']],
      },
      monsters: {
        cinderjaw: boss('Cinderjaw', 'cinder', 'wolf', 0x8a2a18, 20500, 38, 7200, { size: 3.6 }),
        hask: boss('Pyrelord Hask', 'pyre', 'goblin', 0xd85a18, 19000, 32, 7600, { model: 'Big_Tribal', size: 3.4 }),
        ignaroth: boss('Ignaroth', 'wyrm', 'drake', 0xa01a08, 26000, 39, 8800, { size: 4.2 }),
        oathguard: brute('Oathforged Guard', 'golem', 0x5a2418, 2400, 24, 640, [fan('Furnace Sweep', 7, 1), round('Magma Slam', 5), round('Heat Wave', 7, true)], { model: 'Big_Orc_Skull' }),
        emberpriest: shooter('Ember Priest', 'goblin', 0xff8a30, 1350, 19, 520, [halo('Ring of Cinders'), round('Flare', 4)], { cloth: 0x4a1008 }),
      },
      wraps: {}, trash: ['oathguard', 'emberpriest'], quest: 'wyrm',
      looks: { 'Cinderjaw': ['e_tall t_whip x_horns x_embers x_spines x_mane', 0xffa020], 'Pyrelord Hask': ['m_tribal x_mantle w_banner x_sack', 0xffc040], 'Ignaroth': ['x_wings x_horns x_crest x_armor x_crown x_embers x_tailclub', 0xffb020],
        'Oathforged Guard': ['h_knight s_spiked x_chains w_axe', 0xff7a1a], 'Ember Priest': ['h_cage x_chains x_sun', 0xffd060] },
      loot: {
        cinder: { items: [['offhand', 'Cinderfang {offhand}'], ['gloves', 'Ashpaw Grips'], ['belt', 'Kennelmaster Belt']] },
        pyre: { items: [['weapon', "Hask's {weapon}"], ['shoulders', 'Oathfire Mantle'], ['ring', 'Ring of Broken Oaths']] },
        wyrm: { items: [['weapon', "Ignaroth's {weapon}"], ['helmet', "Ignaroth's Horned Helm"], ['chest', 'Wyrmheart Cuirass']] },
      },
      keeper: ['smith', 'Barro', 'Ash Smith'],
      story: ['The King Under the Mountain', ['The mountain has a throne in it, and somebody is sitting on it again.', 'Take a group down: past Cinderjaw and Pyrelord Hask to Ignaroth himself.'],
        'Go in by the door beside me and, with a group of four, defeat Cinderjaw, Pyrelord Hask and Ignaroth in one visit.', 'The mountain is only warm now. I can work with warm.'],
    },
    {
      id: 'stormspire', name: 'The Stormspire', x: 30000, level: 200, door: 66, biome: 9, mood: 21, ground: 0x5a6aa0, around: 0x1a2a50, checks: 27,
      theme: { style: 'abyss', impact: 0xfff070, lump: 0x8090c0, safeBase: { color: 0x2a70d0, hot: 0xffffff }, ice: [0xc0e0ff, 0xffffff], door: [0xfff080, 0x4a5aa0], pool: 'frost',
        shut: 'The wind slams the way shut!', brand: 'Charged! Carry it away from the others.', stack: 'Lightning picks one. Stand with them!', silenced: 'The sparks die.',
        stone: { base: '#7a86b0', stones: ['#94a0c8', '#a2aed4', '#8894bc'], line: '#2a3458', inlay: '#fff080', glow: '#c0e0ff' }, wall: 0xb0bcdc, cap: 0xffe060, fire: 0xfff080, deep: 0x4a70d0 },
      rooms: [['gale', 'The Nest of Gales', 'matriarch'], ['coil', 'The Coil Chamber', 'engine'], ['tempest', 'The Eye of the Storm', 'aquil']],
      fillers: { gale: ['cone', 'rings', 'quake', 'lash', 'drops', 'donut'], coil: ['cross', 'brand', 'line', 'quake', 'stack', 'rings'], tempest: ['rings', 'quake', 'cross', 'drops', 'donut', 'brand', 'cone'] },
      great: {
        gale: [['orbs', 'EGGS OF WIND! Catch every one before it reaches her.'], ['gaze', 'THE CYCLONE TURNS! Keep ahead of it.'], ['hunt', 'A TWISTER FOLLOWS YOU! Keep ahead.']],
        coil: [['orbs', 'LOOSE CHARGES! Catch them before they come home.'], ['hues', 'POLARITY! Stand in your colour.'], ['tolls', 'DISCHARGE! Slip through the gap, or dodge through it.']],
        tempest: [['steps', 'THE CALM MOVES! Stay inside it.'], ['orbs', 'BALL LIGHTNING! Catch every one.'], ['pulse', 'THE STORM BREATHES! Out, then in, then out again.']],
      },
      monsters: {
        matriarch: boss('The Gale Matriarch', 'gale', 'drake', 0x70c0d8, 21500, 39, 8600, { size: 4 }),
        engine: boss('The Lightning Engine', 'coil', 'watcher', 0x5a6ac0, 20000, 33, 9000),
        aquil: boss('Stormcaller Aquil', 'tempest', 'golem', 0xa0b8f0, 28000, 40, 10400, { model: 'Big_Yeti', size: 3.9 }),
        spiresentry: brute('Spire Sentry', 'golem', 0x90a8d8, 2500, 25, 780, [lane('Charge Line'), round('Thunderclap', 6, true), fan('Arc Sweep', 7)], { model: 'Big_Orc_Skull' }),
        sparkadept: shooter('Spark Adept', 'goblin', 0xfff070, 1400, 20, 640, [halo('Static Ring'), round('Strike', 4)], { cloth: 0x2a3a7a }),
      },
      wraps: {}, trash: ['spiresentry', 'sparkadept'], quest: 'tempest',
      looks: { 'The Gale Matriarch': ['x_wings x_horns x_crest x_crown x_tailclub', 0xffffff], 'The Lightning Engine': ['x_halo x_shards x_horns x_crown', 0xfff070], 'Stormcaller Aquil': ['h_up x_ice x_tusks x_tail', 0xfff080],
        'Spire Sentry': ['h_knight s_round x_sun w_halberd x_shield', 0xfff070], 'Spark Adept': ['h_void w_sword x_ribs', 0xffffa0] },
      loot: {
        gale: { items: [['offhand', 'Galewing {offhand}'], ['cloak', "The Matriarch's Plumage"], ['earring', 'Whistling Feather']] },
        coil: { items: [['weapon', 'Coilforged {weapon}'], ['gloves', 'Insulated Grips'], ['necklace', 'Captured Spark']] },
        tempest: { items: [['weapon', "Aquil's {weapon}"], ['helmet', "Stormcaller's Diadem"], ['chest', 'Thunderhead Mantle']] },
      },
      keeper: ['priest', 'Auda', 'Weather Reader'],
      story: ['The Weather Has a Name', ['No storm stays in one place for a year unless someone is holding it there.', 'Climb the Stormspire with a group: the Gale Matriarch, the Lightning Engine and Stormcaller Aquil.'],
        'Go in by the door beside me and, with a group of four, defeat the Gale Matriarch, the Lightning Engine and Stormcaller Aquil in one visit.', 'Blue sky. I have quite forgotten what to write down about it.'],
    },
    {
      id: 'eclipse', name: 'The Eclipse Court', x: 33000, level: 220, door: 73, biome: 10, mood: 22, ground: 0x1c1430, around: 0x07040e, checks: 29,
      theme: { style: 'cathedral', impact: 0xc060ff, lump: 0x4a3a6a, safeBase: { color: 0x2a8ac0, hot: 0xd8f8ff }, ice: [0x8a40e0, 0xe0c0ff], door: [0xb050ff, 0x2a0a5a], pool: 'spore',
        shut: 'The dark closes behind you!', brand: 'Eclipsed! Carry it away from the others.', stack: 'One is summoned to court. Stand with them!', silenced: 'The courtiers fade.',
        stone: { base: '#241a3a', stones: ['#30244c', '#382a58', '#2a2042'], line: '#0a0614', inlay: '#c890ff', glow: '#8a2ae0' }, wall: 0x3c2e5c, cap: 0xd0a0ff, fire: 0xb060ff, deep: 0x3a0a80 },
      rooms: [['lidless', 'The Watching Hall', 'lidless'], ['moon', 'The Moon Parlour', 'nyx'], ['eclipseking', 'The Black Court', 'eclipseking']],
      fillers: { lidless: ['rings', 'line', 'drops', 'quake', 'cross', 'cone'], moon: ['brand', 'stack', 'donut', 'lash', 'quake', 'pools'], eclipseking: ['cone', 'quake', 'brand', 'cross', 'rings', 'stack', 'donut'] },
      great: {
        lidless: [['avert', 'IT LOOKS AT YOU. Turn your back!'], ['orbs', 'IT WEEPS! Catch every tear.'], ['gaze', 'THE LONG STARE! Keep ahead of it.']],
        moon: [['tomb', 'SHE KEEPS ONE OF YOU! Break your friend out.'], ['avert', 'DO NOT MEET HER EYES!'], ['quarters', 'THE PHASES! Quarters of the floor go dark by turns.']],
        eclipseking: [['steps', 'THE LAST LIGHT MOVES! Stay in it.'], ['avert', 'THE CROWN OPENS ITS EYE. Turn away!'], ['collapse', 'THE COURT IS FALLING! Get away from the edge.']],
      },
      monsters: {
        lidless: boss('The Lidless', 'lidless', 'watcher', 0x6a2aa0, 22500, 40, 10200, { size: 3.8 }),
        nyx: boss('Duchess Nyx', 'moon', 'goblin', 0x8a7ae0, 21000, 34, 10800, { model: 'Big_Tribal', size: 3.4 }),
        eclipseking: boss('The Eclipse King', 'eclipseking', 'golem', 0x2a1448, 30000, 41, 12400, { model: 'Big_Orc_Skull', size: 4.1 }),
        duskcage: caged('Dusk Cage', 'golem', 0xb070ff),
        nightknight: brute('Night Knight', 'golem', 0x2a2048, 2600, 26, 920, [lane('Lance of Night'), fan('Eclipse Cleave', 7, 1), round('Shadow Slam', 5)], { model: 'Big_Orc_Skull' }),
        courtseer: shooter('Court Seer', 'watcher', 0xa050e0, 1450, 21, 760, [halo('Umbral Ring'), round('Dark Bloom', 4)]),
      },
      wraps: { moon: ['duskcage', 1] }, trash: ['nightknight', 'courtseer'], quest: 'eclipseking',
      looks: { 'The Lidless': ['x_halo x_horns x_crown x_stalks x_maw x_wings', 0xff40c0], 'Duchess Nyx': ['m_witch x_mantle w_cane x_stole', 0xc0a0ff], 'The Eclipse King': ['h_crown s_spiked x_cape x_crystals x_banner w_sword', 0xc060ff],
        'Dusk Cage': ['x_halo x_crystals', 0xd0a0ff], 'Night Knight': ['h_knight s_spiked x_cape w_halberd x_shield', 0xb050ff], 'Court Seer': ['x_horns x_halo', 0xd080ff] },
      loot: {
        lidless: { items: [['offhand', 'Unblinking {offhand}'], ['ring', 'The Lidded Ring'], ['belt', "Watcher's Cord"]] },
        moon: { items: [['weapon', "The Duchess's {weapon}"], ['cloak', 'Moonless Drape'], ['earring', 'Half-Moon Drop']] },
        eclipseking: { items: [['weapon', "The Eclipse King's {weapon}"], ['helmet', 'Crown of the Covered Sun'], ['shoulders', 'Mantle of the Black Court']] },
      },
      keeper: ['rogue', 'Vesper', 'Court Deserter'],
      story: ['Lights Out', ['I served the court that is putting out the sun. I would like not to have.', 'Take a group in: the Lidless, Duchess Nyx and the King. And do not look where you are told to.'],
        'Go in by the door beside me and, with a group of four, defeat the Lidless, Duchess Nyx and the Eclipse King in one visit.', 'Morning. An actual one. I owe you every one of them.'],
    },
    {
      id: 'lastdoor', name: 'The Last Door', x: 36000, level: 240, door: 79, biome: 11, mood: 23, ground: 0x240a12, around: 0x040002, checks: 31,
      theme: { style: 'abyss', impact: 0xff3050, lump: 0x5a2030, safeBase: { color: 0x2a8ab0, hot: 0xe0ffff }, ice: [0xff2040, 0xffd0d0], door: [0xff4060, 0x4a0410], pool: 'fire',
        shut: 'There is no door behind you any more.', brand: 'Marked for the end! Carry it away.', stack: 'One is called. Stand with them!', silenced: 'Not a sound.',
        stone: { base: '#240c16', stones: ['#321020', '#3c1426', '#2a0e1a'], line: '#080002', inlay: '#ff5a6a', glow: '#e01040' }, wall: 0x44182a, cap: 0xffd0a0, fire: 0xff4050, deep: 0x70001a },
      rooms: [['herald', 'The Quiet Hall', 'herald'], ['gaoler', 'The Long Lock', 'gaoler'], ['nihl', 'Behind the Door', 'nihl']],
      fillers: { herald: ['rings', 'brand', 'quake', 'donut', 'cross', 'stack'], gaoler: ['line', 'lash', 'quake', 'pools', 'cross', 'cone', 'slam'], nihl: ['cone', 'quake', 'rings', 'cross', 'brand', 'stack', 'donut'] },
      great: {
        herald: [['still', 'HUSH. When the floor turns white, do not move.'], ['avert', 'IT SHOWS ITS FACE. Turn away!'], ['hunt', 'ITS VOICE FOLLOWS YOU! Keep ahead.']],
        gaoler: [['hues', 'THE KEYS! Stand at the lock of your colour.'], ['still', 'NOBODY MOVES IN MY HOUSE.'], ['steps', 'THE CELL WANDERS! Stay inside it.']],
        nihl: [['orbs', 'PIECES OF THE WORLD! Catch them before they are eaten.'], ['avert', 'DO NOT LOOK AT IT.'], ['still', 'THE END HOLDS ITS BREATH. Hold yours.']],
      },
      monsters: {
        herald: boss('The Herald of Stillness', 'herald', 'wisp', 0xffd0e0, 24000, 41, 12000, { size: 3.8 }),
        gaoler: boss('The Gaoler of the End', 'gaoler', 'golem', 0x6a1a2a, 28000, 36, 12800, { model: 'Big_Yeti', size: 4 }),
        nihl: boss('Nihl, Behind the Door', 'nihl', 'drake', 0x28040c, 34000, 43, 16000, { size: 4.6 }),
        doorwarden: brute('Door Warden', 'golem', 0x4a1424, 2800, 27, 1100, [fan('Final Sweep', 7, 1), round('End Slam', 5), round('Closing Ring', 7, true), lane('Bar the Way')], { model: 'Big_Orc_Skull' }),
        lastpriest: shooter('Last Priest', 'goblin', 0xff5060, 1600, 22, 900, [halo('Silence Ring'), round('Ruin', 4)], { cloth: 0x1a0408 }),
      },
      wraps: {}, trash: ['doorwarden', 'lastpriest'], quest: 'nihl',
      looks: { 'The Herald of Stillness': ['m_mask x_rings x_shards x_wings x_crown', 0xffffff], 'The Gaoler of the End': ['h_ram x_club x_wraps x_tusks x_tail', 0xff4060], 'Nihl, Behind the Door': ['x_wings x_horns x_crest x_crystals x_embers x_crown x_armor x_tailclub', 0xff2040],
        'Door Warden': ['h_void s_spiked x_chains x_ribs w_maul', 0xff4060], 'Last Priest': ['h_skull x_cape x_ribs', 0xff8090] },
      loot: {
        herald: { items: [['offhand', "The Herald's {offhand}"], ['necklace', 'The Held Breath'], ['gloves', 'Hushed Hands']] },
        gaoler: { items: [['weapon', "The Gaoler's {weapon}"], ['belt', 'Ring of Keys'], ['shoulders', 'Lockplate Pauldrons']] },
        nihl: { items: [['weapon', 'The Last {weapon}'], ['helmet', 'Crown of the End'], ['chest', 'Vestment of What Comes After']] },
      },
      keeper: ['healer', 'Old Wen', 'Doorkeeper'],
      story: ['The Last Door', ['I have kept this door shut for longer than there have been doors. It is opening from the other side.', 'You are what I have. Go through: the Herald, the Gaoler, and what they were both for.'],
        'Go in by the door beside me and, with a group of four, defeat the Herald of Stillness, the Gaoler of the End and Nihl in one visit.', 'It is shut. Sit with me a while. Nothing is going to happen, and that was the whole idea.'],
    },
  ];
})();

const END_SKINS = { ziggurat: 'mire', prism: 'prism', caldera: 'caldera', stormspire: 'storm', eclipse: 'eclipse', lastdoor: 'voidking' };
for (const d of END_DEEPS) {
  d.door = ZONE_NAMES[d.door];
  Object.assign(HALL_PLANS, { [d.id]: END_HALLS[d.id] });
  for (const [kind, loot] of Object.entries(d.loot)) {
    BOSS_LOOT[kind] = { rarity: 'legendary', skin: END_SKINS[d.id], personal: true, items: loot.items.map(([slot, name], i) => ({ slot, name, ...(i === 0 && { always: true }) })) };
  }
}
