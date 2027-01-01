// What the sub-talents do. Each spell offers five and takes up to three; every one changes how the spell behaves, and
// any three add up (no two of a spell's five do the same thing). sim.js carries them out.
// Also the cooldown of the area attacks you spam. Rules only, no graphics. Loaded after the last file that adds spells.
'use strict';

const SUB_PICKS = 3;

// code -> [what the player reads, what sim.js reads]
const TWISTS = {
  // where an attack goes
  bounce: ['Bounces on to 2 more nearby enemies for 60% damage.', { bounce: 2 }],
  splash: ['Bursts on impact: enemies next to the target take half damage.', { splash: 3.5 }],
  cleave: ['Cleaves: enemies next to the target take half damage.', { splash: 3.5 }],           // for melee blows
  spread: ['Spreads to 2 more nearby enemies for 60% damage.', { bounce: 2 }],                  // poisons and curses
  pierce: ['Flies its full range and hits everything in its path.', { pierce: true }],
  echo: ['Strikes again 0.6s later for 45% damage.', { echo: 0.45 }],
  linger: ['Leaves a burning patch for 3s: 6 hits of 12% damage each.', { linger: 0.12 }],
  first: ['The first pulse deals double damage.', { first: 2 }],
  finale: ['Ends in a burst that hits everything around it.', { finale: 2.5 }],
  long: ['Lasts 50% longer.', { long: 1.5 }],
  twin: ['Sets two traps at once.', { twin: true }],
  // what each hit leaves behind
  chill: ['Slows whatever it hits for 3s.', { chill: 3 }],
  ice: ['Each hit has a 25% chance to freeze for 2s.', { ice: 25 }],
  daze: ['Each hit has a 15% chance to stun for 1s.', { daze: 15 }],
  hold: ['Stuns and slows last 1.5s longer.', { holdAdd: 1.5 }],
  venom: ['Poisons whatever it hits.', { venom: 0.18 }],
  ignite: ['Sets enemies alight for a quarter more damage over 4s.', { ignite: 25 }],
  mark: ['Marks enemies: you deal 15% more to them for 5s.', { mark: 5 }],
  weaken: ['Enemies hit deal 25% less damage for 5s.', { weaken: 5 }],
  pull: ['Drags the enemies it hits up to 3m inward.', { pull: 3 }],
  yank: ['Drags what it hits towards you.', { pull: 5 }],
  // what hitting gives you
  leech: ['Heals you for 30% of the damage.', { leech: 0.3 }],
  harvest: ['If it kills, it costs no mana and is ready at once.', { harvest: true }],
  ward: ['Each enemy hit adds a shield of 4 plus your level, up to 30% of health, for 8s.', { ward: true }],
  siphon: ['Each enemy hit gives back 1% of your mana.', { siphon: 1 }],
  rush: ['Hitting makes you run faster for 3s.', { rush: 30 }],
  // when it hits harder
  execute: ['60% more damage to enemies below 35% health.', { finish: 60 }],
  opener: ['40% more damage to enemies at full health.', { opener: 40 }],
  shatter: ['50% more damage to slowed or frozen enemies.', { shatter: 50 }],
  crowd: ['8% more damage for every other enemy near the target, up to 40%.', { crowd: 8 }],
  lone: ['35% more damage to an enemy that stands alone.', { lone: 35 }],
  // heals, shields and the rest
  chain: ['Also reaches a second hurt ally for 60% (you, if you are alone).', { chain: 0.6 }],
  hot: ['Also keeps healing for 6s.', { mendOver: 0.5 }],
  again: ['Happens again a moment later at 40% strength.', { again: 0.4 }],
  overflow: ['Healing past full health becomes a shield.', { overflow: 0.6 }],
  burst: ['Light bursts from whoever you help, hurting enemies around them.', { burst: 0.9 }],
  frost: ['Freezes enemies around whoever you help for 1.5s.', { frost: 1.5 }],
  thorns: ['Attackers take damage while the shield holds.', { thorns: 0.8 }],
  guard: ['Also puts a shield on you.', { selfShield: 30 }],
  mend: ['Also heals each for 80% of your healing power.', { mend: 0.8 }],
  aegis: ['Also shields everyone it reaches for 20 plus 5 per level, for 8s.', { aegis: true }],
  fountain: ['Gives you back 8% of your mana.', { fountain: 8 }],
  swift: ['Those it helps run 30% faster for 5s.', { swift: 30 }],
  might: ['Those it helps hit harder for 8s.', { might: 10 }],
  bulwark: ['Those it helps gain 25% armor for 8s.', { bulwark: 25 }],
  away: ['Leaves a burst of frost behind that freezes for 2s.', { away: 2 }],
  slam: ['Hurts everything where you arrive.', { arrive: 1 }],
  gather: ['Pulls nearby enemies to where you arrive.', { gather: 6 }],
  sprint: ['You run much faster for 5s.', { sprint: 35 }],
  drag: ['Drags every enemy that hears it to your feet.', { pull: 12 }],
  arrive: ['Your minion arrives in a blast that hurts everything near you.', { arrive: 1.4 }],
};

// spell -> its five, as "Name:twist". `bounce` is only for things that fly; melee blows `cleave`.
const SPELL_TWISTS = {
  // wizard
  frostbolt: 'Splintering Ice:splash|Deep Freeze:ice|Brittle:shatter|Frost Mark:mark|Forked Shard:bounce',
  blast: 'Mana Burn:siphon|Resonance:echo|Focused Will:lone|Arcane Brand:mark|Overload:splash',
  bolt: 'Skipping Flame:bounce|Scorched Earth:linger|Kindling:ignite|First Spark:opener|Blaze Step:rush',
  fireblast: 'Wildfire:splash|Feed the Flame:harvest|Cinder:execute|Sear:ignite|Flashfire:rush',
  barrier: 'Frost Shell:frost|Razor Ice:thorns|Meltwater:hot|Clear Mind:fountain|Second Layer:again',
  missiles: 'Seeking Swarm:bounce|Arcane Leech:leech|Mana Threads:siphon|Volley Echo:echo|Static Daze:daze',
  pyro: 'Crater:linger|Flash Fire:splash|Immolate:ignite|Aftershock:echo|Pyre Harvest:harvest',
  frostwave: 'Undertow:pull|Echoing Wave:echo|Numbing Cold:weaken|Ice Skin:ward|Shatterwave:shatter',
  icelance: 'Glacial Spear:pierce|Shatterburst:splash|Winter Mark:mark|Twin Lance:echo|Cold Feet:daze',
  blink: 'Frozen Wake:away|Gravity Well:gather|Phase Shield:guard|Slipstream:sprint|Mana Wake:fountain',
  blizzard: 'Eye of the Storm:pull|Hailstones:ice|Opening Gale:first|Deep Winter:long|Sleet:weaken',
  nova: 'Afterburn:linger|Double Nova:echo|Wildfire Ring:ignite|Heat Rush:rush|Cinder Crowd:crowd',
  explosion: 'Implosion:pull|Mana Siphon:siphon|Arcane Ward:ward|Unstable Core:echo|Overwhelm:crowd',
  frostnova: 'Winter Grip:pull|Ice Armor:ward|Long Winter:hold|Frost Brand:mark|Numbness:weaken',
  firestorm: 'Burning Ground:linger|Second Storm:echo|Fire Tornado:pull|Scorch:ignite|Stoke:crowd',
  surge: 'Through and Through:pierce|Overcharge:opener|Annihilate:execute|Surge Burst:splash|Reclaim:harvest',
  orb: 'Singularity:pull|Frostbite Core:ice|Shattering Orb:finale|Slow Orbit:long|Mana Core:siphon',
  barrage: 'Ricochet:bounce|Barrage Echo:echo|Unravel:mark|Arcane Drain:siphon|Burst Rounds:splash',
  lance: 'Sunbeam:pierce|Solar Flare:splash|Noon Judgement:execute|Sunbrand:ignite|Glare:daze',
  meteor: 'Impact Crater:linger|Meteor Shower:echo|Molten Core:ignite|Gravity:pull|Concussion:daze',
  // paladin
  strike: 'Vigor:leech|Wide Blow:cleave|Humble:weaken|Shield Echo:echo|Faithful Guard:ward',
  taunt: 'Chains of Duty:drag|Braced:guard|Stand Fast:bulwark|Daunting:weaken|Rally:mend',
  whirl: 'Vortex:pull|Bloodspin:leech|Steel Ward:ward|Twin Turn:echo|Hobble:chill',
  wall: 'Spiked Stone:thorns|Quake Wall:frost|Masonry:bulwark|Rebuild:again|Quickened:swift',
  hammer: 'Ricocheting Hammer:bounce|Hammer Hook:yank|Concuss:daze|Judging Hammer:mark|Thunderhead:splash',
  handsheal: 'Shared Grace:chain|Wrathful Light:burst|Overflowing Hands:overflow|Iron Blessing:bulwark|Lingering Touch:hot',
  blessing: 'Healing Blessing:mend|Iron Aegis:aegis|Zealous:might|Pilgrim:swift|Tithe:fountain',
  consecrate: 'Sanctified Pull:pull|Ground of Wards:ward|Holy Fire:ignite|Burdened:weaken|Dawn Strike:first',
  verdict: 'Sweeping Judgement:cleave|Absolution:harvest|Sentence:mark|Double Jeopardy:echo|Sole Accused:lone',
  slam: 'Rallying Slam:pull|Bulwark Slam:ward|Echoing Steel:echo|Cowed:weaken|Ringing Ears:hold',
  holylight: 'Morning Light:chain|Lingering Dawn:hot|Brimming:overflow|Daybreak:burst|Second Sunrise:again',
  guardian: 'Radiant Oath:burst|Oath of Thorns:thorns|Oath of Steel:bulwark|Oath Renewed:again|Oath of Zeal:might',
  charge: 'Dragnet:gather|Unstoppable:guard|Trample:chill|Breaker:weaken|Hoofbeats:sprint',
  champion: 'Echoing Blow:echo|Reaping Blow:cleave|Duelist:lone|Finish Them:execute|Glory:harvest',
  aegisguard: 'Restoring Stone:mend|Shared Stone:aegis|Stoneheart:might|Rolling Stone:swift|Deep Well:fountain',
  sunburst: 'Supernova:echo|Scorched Dawn:linger|Blinding Sun:daze|Solar Pull:pull|Sunward:ward',
  // priest
  smite: 'Chain Light:bounce|Atonement:leech|Judgement:mark|Rebuke:weaken|First Light:opener',
  mend: 'Prayer Chain:chain|Holy Flash:burst|Full Measure:overflow|Echoed Prayer:again|Swift Feet:swift',
  bloom: 'Perennial:linger|Second Bloom:echo|Thorn Bloom:venom|Nectar:siphon|Pollen:chill',
  aegis: 'Sunlit Aegis:burst|Stunning Aegis:frost|Briar Aegis:thorns|Renewing Aegis:again|Blessed Aegis:might',
  wellspring: 'Healing Spring:mend|Water Ward:aegis|Deep Draught:fountain|Rapids:swift|Tide:might',
  holyfire: 'Spreading Flame:splash|Kindle:linger|Pyre of Faith:ignite|Censure:mark|Fervour:rush',
  fortitude: 'Restoring Faith:mend|Armour of Faith:aegis|Conviction:might|Stone Faith:bulwark|Quiet Faith:fountain',
  renew: 'Shared Prayer:chain|Warding Prayer:guard|Brimming Prayer:overflow|Repeated Prayer:again|Bright Prayer:burst',
  penance: 'Wandering Judgement:bounce|Penitent Echo:echo|Confession:mark|Contrition:weaken|Redemption:leech',
  holynova: 'Gravity of Faith:pull|Shield of Dawn:ward|Dawnfire:ignite|Tithing Light:siphon|Opening Hymn:first',
  inspire: 'Rallying Cry:mend|Courage:aegis|Second Wind:fountain|Marching Song:swift|Iron Resolve:bulwark',
  shackle: 'Drawn Together:pull|Long Binding:hold|Burning Chains:ignite|Heavy Chains:weaken|Branding Links:mark',
  greatheal: 'Twin Benediction:chain|Wrathful Benediction:burst|Overflowing Grace:overflow|Lasting Grace:hot|Hallowing:bulwark',
  sanctuary: 'Still Sanctuary:frost|Living Sanctuary:hot|Rose Hedge:thorns|Double Doors:again|Fleet Refuge:swift',
  pillar: 'Beckoning Light:pull|Endless Dawn:long|Zenith:first|Sunstroke:daze|Bleached:weaken',
  hymn: 'Dirge:chill|Refrain:echo|Requiem:execute|Chorus:crowd|Offering:siphon',
  sunspear: 'Skewer:pierce|Sunfall:splash|Spear of Dawn:opener|Sunmark:mark|Radiant Return:harvest',
  // warrior
  cleave: 'Wide Arc:cleave|Second Wind:leech|Backswing:echo|Sunder:mark|Butcher:crowd',
  throwaxe: 'Boomerang:bounce|Reel In:yank|Serrated:venom|Skull Ringer:daze|Clean Throw:opener',
  leap: 'Crater Leap:gather|Battle Rush:sprint|Landing Guard:guard|Bone Breaker:weaken|Dust Cloud:chill',
  thirst: 'Feasting Swing:cleave|Blood Harvest:harvest|Gorge:execute|Crimson Ward:ward|Hot Blood:rush',
  shout: 'Dragging Roar:drag|Stalwart:guard|Demoralise:weaken|Warlord:bulwark|Rallying Breath:mend',
  cyclone: 'Maelstrom:pull|Crimson Wind:leech|Opening Gust:first|Long Spin:long|Flaying:venom',
  clap: 'Fissure:linger|Aftershock:echo|Rubble:weaken|Footing:ward|Crater Pull:pull',
  execute: 'Rolling Heads:harvest|Headsman\'s Sweep:cleave|Blood Price:leech|Condemned:mark|Double Drop:echo',
  grit: 'Iron Spikes:thorns|Stand Firm:frost|Thick Hide:again|War Footing:might|Charge On:swift',
  cripple: 'Wide Chop:cleave|Cracked Ground:linger|Shattered Guard:mark|Maim:weaken|Bonecrack:shatter',
  quake: 'Sinkhole:pull|Second Tremor:echo|Magma Seam:ignite|Rockfall:crowd|Buried:hold',
  rampage: 'Unleashed:echo|Carnage:cleave|Blood Rage:leech|Death Blow:execute|Frenzy:harvest',
  twinstrike: 'Cross Cut:echo|Reaping Blades:cleave|Rend:venom|Flurry of Steel:rush|Duel:lone',
  leapquake: 'Red Vortex:pull|Red Bulwark:ward|Bleeding Ground:linger|Battle Fever:rush|Terror:weaken',
  laststand: 'Catch Breath:mend|Iron Wall:aegis|Defiance:might|Unyielding Step:swift|Warcry Echo:burst',
  // rogue
  stab: 'Flick of Steel:cleave|Double Tap:echo|Finisher:execute|Nicked Artery:venom|Quick Feet:rush',
  knife: 'Ricochet Knife:bounce|Skewer Knife:pierce|Hamstring:chill|Marked Prey:mark|Pocket Sand:daze',
  vanish: 'Flash Powder:frost|Fleet Shadow:sprint|Bandage:mend|Shadow Cloak:guard|Catch Breath:fountain',
  shadowstep: 'Cold Shadow:away|Shadow Ambush:slam|Slip Through:sprint|Dark Guard:guard|Predator:might',
  poisonblade: 'Splashing Venom:cleave|Spreading Toxin:spread|Numbing Toxin:weaken|Festering:mark|Blood Toxin:leech',
  fan: 'Hooked Blades:pull|Serrated Fan:venom|Fan of Ruin:crowd|Razor Dance:rush|Edge Ward:ward',
  refresh: 'Shadow Mend:mend|Shadow Veil:guard|Dark Focus:might|Fleeting:sprint|Deep Breath:fountain',
  gut: 'Carve Through:cleave|Clean Kill:harvest|Drink Deep:leech|Twist the Knife:echo|Exposed:mark',
  cheapshot: 'Knock Heads:cleave|Dirty Poison:venom|Below the Belt:weaken|Long Nap:hold|Pickpocket:siphon',
  smoke: 'Choking Smoke:venom|Thick Smoke:hold|Disorient:weaken|Drawn In:pull|Smoke Screen:ward',
  evade: 'Riposte:thorns|Blinding Step:frost|Second Skin:again|Light Feet:swift|Counter Stance:might',
  deathmark: 'Spreading Mark:spread|Reaper:harvest|Final Hour:execute|Death Echo:echo|Lonely Death:lone',
  shadowstrike: 'Shadow Echo:echo|Dark Sweep:cleave|From Nowhere:opener|Shadow Drain:leech|Black Mark:mark',
  plague: 'Miasma:linger|Plague Pull:pull|Wasting:weaken|Fever:mark|Rot Feast:leech',
  flurry: 'Blade Vortex:pull|Bleeding Dance:leech|Dance Again:echo|Nimble:rush|Open Veins:venom',
  // warlock
  shadow: 'Forking Shadow:bounce|Siphon:leech|Umbral Burst:splash|Curse of Frailty:mark|Soul Tap:siphon',
  imp: 'Fiery Entrance:arrive|Imp Pact:guard|Imp Glee:might|Scamper:sprint|Imp Gift:fountain',
  wither: 'Contagion:spread|Rot Burst:splash|Decrepitude:weaken|Doom:mark|Graveroot:chill',
  demon: 'Hellfire Arrival:arrive|Demon Pact:guard|Blood Bond:mend|Demonic Power:might|Terrifying:frost',
  drain: 'Soul Hunger:execute|Soul Harvest:harvest|Enfeeble:weaken|Soul Brand:mark|Dread Daze:daze',
  darkrain: 'Black Hole:pull|Deep Pool:long|Sudden Dark:first|Festering Pool:venom|Tar:chill',
  firerain: 'Cinder Gale:pull|Long Burn:long|Firefall:first|Cling:ignite|Ash Ward:ward',
  demonskin: 'Barbed Skin:thorns|Fearsome Skin:frost|Regrowing Skin:hot|Molting:again|Fel Speed:swift',
  dread: 'Beckoning Dread:pull|Lasting Terror:hold|Despair:weaken|Nightmares:venom|Feast on Fear:siphon',
  voidstep: 'Void Rift:gather|Void Burst:slam|Void Chill:away|Void Skin:guard|Void Draught:fountain',
  chaos: 'Splitting Orb:splash|Orb of Passage:pierce|Chaos Echo:echo|Ruin:mark|Wild Magic:bounce',
  soulfire: 'Soul Pyre:linger|Soul Reaper:splash|Devour:execute|Burning Soul:ignite|Soul Gain:harvest',
  voidbolt: 'Rending Lance:pierce|Hollow Echo:echo|Void Brand:mark|Nothingness:weaken|Hungry Void:leech',
  conflagrate: 'Flashover:splash|Embers:linger|Combustion:execute|Fan the Flames:ignite|Heatstroke:daze',
  felfury: 'Fel Renewal:mend|Fel Hide:aegis|Fel Haste:swift|Fel Iron:bulwark|Fel Fire:burst',
  // enchanter
  staff: 'Flowing Chi:leech|Spirit Echo:echo|Wide Swing:cleave|Pressure Point:weaken|Breath of Chi:siphon',
  spiritflow: 'Refreshing Flow:mend|Flowing Ward:aegis|Source:fountain|River Step:swift|Undertow Strength:might',
  chant: 'Round Song:chain|Resonant Chant:burst|Full Voice:overflow|Encore:again|Sustain:hot',
  wardrune: 'Exploding Rune:burst|Frozen Rune:frost|Barbed Rune:thorns|Recurring Rune:again|Rune of Vigour:might',
  mantra: 'Mending Mantra:mend|Shielding Mantra:aegis|Steadfast Mantra:bulwark|Calm Mantra:fountain|Marching Mantra:swift',
  glide: 'Sweeping Wind:gather|Tailwind:sprint|Cloud Guard:guard|Gust:chill|Thunder Heel:weaken',
  sweep: 'Monkey Vortex:pull|Warding Sweep:ward|Banana Peel:daze|Long Tail:long|Monkey Business:first',
  burst: 'Rune Echo:echo|Rune Scar:linger|Rune Brand:mark|Rune Hoard:siphon|Rune Swarm:crowd',
  seal: 'Drawing Seal:pull|Lasting Seal:hold|Sapping Seal:weaken|Searing Seal:ignite|Guarding Seal:ward',
  spiritstrike: 'Spirit Mending:leech|Spirit Wave:cleave|Twin Spirit:echo|Spirit Brand:mark|Spirit Speed:rush',
  swift: 'Fresh Wind:mend|Wind Guard:aegis|Storm Front:burst|Still Air:fountain|Gale Force:might',
  tempest: 'Eye of the Tempest:pull|Thunderclap:echo|Lightning:daze|Static Field:linger|Storm Drinker:leech',
  ascend: 'Heaven Splitter:cleave|Twice Risen:echo|Ascension:execute|Enlightenment:harvest|Lone Peak:lone',
  skyfall: 'Fallen Pillar:linger|Rebound:echo|Mountain:hold|Root and Draw:pull|Heavy Heaven:weaken',
  lotus: 'Lotus Pull:pull|Lotus Guard:ward|Full Lotus:long|Opening Bloom:first|Lotus Sap:siphon',
  runestorm: 'Rune Snare:pull|Enduring Runes:long|Ignition Rune:first|Rune Burn:ignite|Rune Curse:mark',
  // hunter
  shot: 'Ricochet:bounce|Through Shot:pierce|Barbed Tip:venom|Deadeye:opener|Explosive Tip:splash',
  quickshot: 'Forked Arrow:bounce|Crippling Arrow:chill|Double Nock:echo|Fleet Hunter:rush|Hunter\'s Mark:mark',
  snare: 'Twin Snares:twin|Reeling Snare:pull|Barbed Snare:venom|Tight Snare:hold|Sapping Snare:weaken',
  tumble: 'Caltrops:away|Second Wind:sprint|Field Dressing:mend|Roll Guard:guard|Focus:might',
  serpent: 'Nest of Vipers:splash|Hopping Serpent:bounce|Paralytic:daze|Slow Blood:chill|Neurotoxin:weaken',
  volley: 'Herding Arrows:pull|Barbed Rain:venom|Opening Salvo:first|Endless Quiver:long|Pinning Rain:chill',
  blasttrap: 'Twin Charges:twin|Burning Wreck:linger|Incendiary:ignite|Shrapnel:weaken|Magnet Charge:pull',
  frosttrap: 'Twin Frost:twin|Deep Snare:hold|Frozen Lure:pull|Rime Mark:mark|Frostbite:venom',
  multishot: 'Arrow Echo:echo|Hooked Arrows:pull|Flaming Fan:ignite|Quiver Return:siphon|Flock:crowd',
  camouflage: 'Flare:frost|Pathfinder:sprint|Forage:mend|Bark Skin:guard|Patience:might',
  killshot: 'Trophy Hunter:harvest|Passing Shot:pierce|Skull Shot:daze|Clean Finish:splash|Lone Wolf:lone',
  starfall: 'Falling Star:splash|Burning Trail:linger|Comet:pierce|Starburn:ignite|Second Star:echo',
  piercer: 'Poisoned Path:venom|Frozen Path:chill|Marking Shot:mark|Blood Trail:leech|Returning Wind:siphon',
  spiketrap: 'Twin Spikes:twin|Spike Field:linger|Spike Pit:pull|Rusty Spikes:weaken|Barbs:mark',
  thornburst: 'Grasping Brambles:pull|Overgrowth:long|Sharp Thorns:first|Nettle Sting:weaken|Rich Soil:siphon',
};

const QUICK_CD = 0.7;   // what the area attacks you farm with wait between casts
for (const cls of Object.values(CLASSES)) {
  for (const sk of cls.skills) {
    // area attacks on a short cooldown; single-target spells, stuns, traps and big ones keep theirs
    if (sk.kind === 'aoe' && !sk.trap && !sk.freeze && sk.cd > 0 && sk.cd <= 9) sk.cd = QUICK_CD;
    const five = SPELL_TWISTS[sk.id];
    if (five) sk.subs = five.split('|').map(one => { const [name, code] = one.split(':'); return sub(code, name, ...TWISTS[code]); });
  }
}

// The chosen ones of a spell (a list of ids; an older save may hold something else, which is dropped).
// Chosen ones past what the spell's level allows (a ring taken off) stay chosen but do nothing until it is back.
const chosenSubs = (character, sk) => [].concat(character.subs[sk.id] || []).map(id => sk.subs.find(s => s.id === id)).filter(Boolean).slice(0, SUB_PICKS);
const pickedSubs = (character, sk) => chosenSubs(character, sk).slice(0, subSlots(spellRank(character, sk.id)));
