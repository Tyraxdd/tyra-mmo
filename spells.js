// The spell paths of every class except the wizard (data.js), up to level 50.
// Each class's first area spell arrives around level 20.
'use strict';

CLASSES.hunter = { name: 'Hunter', about: 'A sharpshooter with a bow who leaves traps behind for whatever follows.', gear: 'mail', weapon: 'Bow', role: 'DPS', color: 0x5f8a3c, hp: 112, hpPerLevel: 15, power: 14, armor: 3, threat: 1, skills: [] };
CLASSES.paladin.block = 10;       // percent chance to block most of a hit
CLASSES.enchanter.leech = 0.08;   // heals by striking
for (const [id, offhand] of Object.entries({ paladin: 'Shield', wizard: 'Tome', priest: 'Censer', warrior: 'Hilt Guard', rogue: 'Parry Guard', warlock: 'Grimoire', enchanter: 'Charm', hunter: 'Quiver' })) CLASSES[id].offhand = offhand;

// The stat that raises each class's damage.
for (const [id, main] of Object.entries({ paladin: 'strength', wizard: 'intellect', priest: 'intellect', warrior: 'strength', rogue: 'agility', warlock: 'intellect', enchanter: 'strength', hunter: 'agility' })) CLASSES[id].main = main;

const SUBS = {
  damage: [sub('quick', 'Ready', 'Cast time and cooldown 25% shorter.', { castMult: 0.75, cdMult: 0.75 }), sub('hot', 'Fierce', '+40% damage.', { mult: 1.4 })],
  aoe: [sub('wide', 'Wide', 'Larger radius.', { radiusAdd: 2 }), sub('hot', 'Fierce', '+35% damage.', { mult: 1.35 })],
  heal: [sub('ward', 'Warding', 'Also gives a shield.', { selfShield: 25 }), sub('big', 'Deep', '+40% healing.', { mult: 1.4 })],
  shield: [sub('quick', 'Ready', 'Cooldown 30% shorter.', { cdMult: 0.7 }), sub('bulk', 'Sturdy', '+50% shield strength.', { mult: 1.5 })],
  blink: [sub('quick', 'Ready', 'Cooldown 40% shorter.', { cdMult: 0.6 }), sub('guard', 'Guarded', 'Also gives a shield.', { selfShield: 50 })],
  taunt: [sub('wide', 'Booming', 'Much larger radius.', { radiusAdd: 4 }), sub('guard', 'Braced', 'Also gives a shield.', { selfShield: 30 })],
  buff: [sub('quick', 'Ready', 'Cooldown 30% shorter.', { cdMult: 0.7 }), sub('bulk', 'Potent', '+30% stronger.', { mult: 1.3 })],
  stealth: [sub('quick', 'Ready', 'Cooldown 30% shorter.', { cdMult: 0.7 }), sub('guard', 'Cloaked', 'Also gives a shield.', { selfShield: 40 })],
  reset: [sub('quick', 'Ready', 'Cooldown 30% shorter.', { cdMult: 0.7 }), sub('guard', 'Cloaked', 'Also gives a shield.', { selfShield: 40 })],
  summon: [sub('quick', 'Ready', 'Cooldown 50% shorter.', { cdMult: 0.5 }), sub('guard', 'Pact', 'Also gives a shield.', { selfShield: 40 })],
};

// [id, name, kind, level, cooldown, range, base, per rank, icon, mana, cast time, description, extra]
const SPELL_PATHS = {
  paladin: [
    ['hammer', 'Hurled Hammer', 'damage', 1, 6, 9, 1.5, 0.3, '🔨', 10, 0, 'Throws a hammer of light to start a pull.'],
    ['handsheal', 'Laying of Hands', 'heal', 10, 30, 0, 4, 0.6, '🤲', 20, 0, 'A large emergency heal.'],
    ['blessing', 'Blessing of Iron', 'buff', 15, 5, 0, 0, 0, '🔰', 20, 0, 'More armor and health for your group for 60s.', { dur: 60, buff: { armor: 20, hp: 6 } }],
    ['consecrate', 'Hallowed Ground', 'aoe', 20, 0, 0, 0.55, 0.11, '✝️', 30, 0, 'Consecrates the ground beneath you for 8s.', { radius: 4.5, zone: 8, color: 0xffd86b }],
    ['verdict', 'Verdict', 'damage', 25, 8, 2.8, 2.8, 0.52, '⚖️', 18, 0, 'Double damage to badly hurt foes.', { execute: 2 }],
    ['slam', 'Shield Slam', 'aoe', 30, 20, 0, 0.7, 0.14, '💢', 25, 0, 'Stuns everything around you for 2s.', { radius: 4, freeze: 2 }],
    ['holylight', 'Dawnlight', 'heal', 35, 0, 0, 2.4, 0.45, '🌤️', 30, 2, 'A strong, slow heal.'],
    ['guardian', 'Guardian Oath', 'shield', 40, 30, 0, 160, 50, '🏰', 30, 0, 'A very large shield.'],
    ['charge', 'Shield Charge', 'blink', 1, 10, 0, 11, 0, '🐎', 10, 0, 'Charge your target behind your shield, stunning what is there.', { rush: true, hit: 0.8, hitRadius: 2.5, freeze: 1.5, fx: 'slam' }],
    ['champion', 'Champion\'s Blow', 'damage', 50, 30, 2.8, 7, 1.25, '👑', 45, 0, 'Your mightiest strike.'],
  ],
  priest: [
    ['wellspring', 'Wellspring', 'buff', 10, 5, 0, 0, 0, '⛲', 20, 0, 'Your group regains mana much faster for 60s.', { dur: 60, buff: { regen: 50 } }],
    ['holyfire', 'Sacred Flame', 'damage', 1, 8, 10, 2, 0.35, '🕯️', 18, 0, 'A sharp burst of holy fire.'],
    ['fortitude', 'Fortitude', 'buff', 5, 5, 0, 0, 0, '💗', 20, 0, 'More health for your group for 60s.', { dur: 60, buff: { hp: 12 } }],
    ['renew', 'Quick Prayer', 'heal', 10, 6, 0, 0.8, 0.16, '🙏', 22, 0, 'Heals a little now and more over 6s.', { hot: 6 }],
    ['penance', 'Penitence', 'damage', 15, 6, 10, 2.4, 0.45, '🔱', 24, 1.5, 'Three bolts of judging light.'],
    ['holynova', 'Radiant Nova', 'aoe', 20, 0, 0, 0.9, 0.18, '🔆', 30, 0, 'Harms foes around you and heals you.', { radius: 5, selfHeal: 0.8 }],
    ['inspire', 'Inspiration', 'buff', 25, 30, 0, 0, 0, '🎺', 30, 0, 'More power and speed for your group for 20s.', { dur: 20, buff: { power: 12, haste: 10, speed: 10 } }],
    ['shackle', 'Binding Light', 'aoe', 30, 22, 12, 0.4, 0.08, '⛓️', 25, 0, 'Holds foes around your target for 4s.', { radius: 4, atTarget: true, freeze: 4 }],
    ['greatheal', 'Great Benediction', 'heal', 35, 0, 0, 4, 0.7, '💖', 45, 3, 'A very large, slow heal.'],
    ['sanctuary', 'Sanctuary', 'shield', 40, 25, 0, 150, 45, '🕊️', 35, 0, 'A very large shield.'],
    ['pillar', 'Pillar of Dawn', 'aoe', 45, 16, 12, 0.8, 0.14, '🌞', 45, 1.5, 'A pillar of light burns the ground for 6s.', { radius: 5, atTarget: true, zone: 6, color: 0xffe27a }],
    ['hymn', 'Hymn of Life', 'aoe', 50, 40, 0, 1.8, 0.3, '🎶', 60, 2.5, 'A great song that harms foes and heals you.', { radius: 8, selfHeal: 4 }],
  ],
  warrior: [
    ['throwaxe', 'Blade Throw', 'damage', 1, 6, 9, 1.5, 0.3, '🗡️', 8, 0, 'Throws a blade to start a pull.'],
    ['leap', 'Heroic Leap', 'blink', 1, 10, 0, 11, 0, '🦘', 10, 0, 'Leap to the spot you aim at and strike all around where you land, ready to start spinning.', { aimed: true, rush: true, hit: 1, hitRadius: 3.5, fx: 'clap', hop: 3 }],
    ['thirst', 'Red Feast', 'damage', 10, 8, 2.8, 2.5, 0.47, '🩸', 20, 0, 'Heals you for 40% of the damage.', { leech: 0.4 }],
    ['shout', 'War Cry', 'taunt', 15, 10, 0, 0, 0, '📣', 10, 0, 'Draws nearby monsters to you.', { radius: 7 }],
    ['cyclone', 'Blade Cyclone', 'aoe', 20, 0, 0, 1.1, 0.22, '🌀', 30, 0, 'Spin through everything around you.', { radius: 4.5, spin: true }],
    ['clap', 'Ground Stomp', 'aoe', 25, 10, 0, 1.2, 0.24, '🦶', 18, 0, 'Shakes the ground, slowing foes.', { radius: 4.5, slow: 4 }],
    ['execute', 'Headsman', 'damage', 30, 6, 2.8, 2.4, 0.48, '🪦', 16, 0, 'Triple damage to badly hurt foes.', { execute: 3 }],
    ['grit', 'Iron Hide', 'shield', 35, 25, 0, 120, 40, '🛡️', 20, 0, 'Shrug off incoming blows.'],
    ['cripple', 'Sundering Chop', 'damage', 40, 12, 2.8, 5, 0.94, '🪚', 28, 0, 'A huge blow that slows.', { slow: 4 }],
    ['quake', 'Earthsplitter', 'aoe', 45, 20, 0, 2.6, 0.43, '🌋', 40, 0, 'Splits the ground and stuns for 2s.', { radius: 6, freeze: 2 }],
    ['rampage', 'Rampage', 'damage', 50, 35, 2.8, 9.8, 1.75, '😡', 45, 0, 'All your fury in one swing.'],
  ],
  rogue: [
    ['knife', 'Knife Toss', 'damage', 1, 3.25, 9, 1.7, 0.34, '🔪', 8, 0, 'Throws a knife to start a pull.'],
    ['vanish', 'Stealth', 'stealth', 5, 18, 0, 0, 0, '🥷', 10, 0, 'Monsters lose you. Your next attack hits far harder.'],
    ['shadowstep', 'Shadowstep', 'blink', 1, 10, 0, 11, 0, '👣', 10, 0, 'Teleport behind your target.', { behind: true }],
    ['poisonblade', 'Poisoned Blade', 'damage', 15, 4, 2.8, 1.1, 0.22, '🧪', 16, 0, 'Poisons the target for 8s.', { poison: 0.35 }],
    ['fan', 'Blade Fan', 'aoe', 20, 0, 0, 0.74, 0.15, '🎴', 22, 0, 'Flings blades all around you.', { radius: 5, spin: true }],
    ['refresh', 'Second Shadow', 'reset', 25, 45, 0, 0, 0, '🔁', 15, 0, 'Makes Stealth and Shadowstep ready again.', { reset: ['vanish', 'shadowstep'] }],
    ['gut', 'Eviscerate', 'damage', 30, 5, 2.8, 3.1, 0.59, '✂️', 18, 0, 'Double damage to badly hurt foes.', { execute: 2 }],
    ['cheapshot', 'Low Blow', 'damage', 35, 16, 2.8, 1.7, 0.34, '🥊', 14, 0, 'Stuns your target for 3s.', { freeze: 3 }],
    ['smoke', 'Smoke Bomb', 'aoe', 40, 25, 0, 0.4, 0.08, '💣', 22, 0, 'Blinds foes around you for 4s.', { radius: 5.5, freeze: 4 }],
    ['evade', 'Evasion', 'shield', 45, 22, 0, 90, 30, '🌫️', 16, 0, 'Dodge the next blows.'],
    ['deathmark', 'Death Mark', 'damage', 50, 35, 2.8, 9.8, 1.8, '💀', 40, 0, 'Triple damage to badly hurt foes.', { execute: 3 }],
  ],
  warlock: [
    ['imp', 'Summon Imp', 'summon', 1, 5, 0, 0, 0, '👺', 20, 2, 'A fragile imp that throws fire.', { pet: 'imp' }],
    ['wither', 'Wither', 'damage', 5, 6, 11, 0.5, 0.1, '🥀', 14, 0, 'A curse that eats away for 8s.', { poison: 0.25 }],
    ['demon', 'Summon Demon', 'summon', 10, 5, 0, 0, 0, '👹', 35, 2.5, 'A sturdy demon that holds monsters for you.', { pet: 'demon' }],
    ['reaver', 'Summon Fel Reaver', 'summon', 20, 5, 0, 0, 0, '🪓', 40, 2.5, 'An axe-swinging demon. Takes an enemy off you only once it has hurt it more than you have.', { pet: 'reaver' }],
    ['drain', 'Soul Drain', 'damage', 15, 8, 10, 1.6, 0.3, '🩸', 22, 2, 'Heals you for all the damage.', { leech: 1 }],
    ['darkrain', 'Umbral Pool', 'aoe', 20, 10, 12, 0.45, 0.09, '🟣', 38, 1.5, 'Shadow spreads under your target for 8s.', { radius: 4.5, atTarget: true, zone: 8, color: 0x7a3ad0 }],
    ['firerain', 'Rain of Embers', 'aoe', 25, 0, 12, 0.7, 0.13, '🔥', 45, 2, 'Fire rains on your target for 6s.', { radius: 5, atTarget: true, zone: 6, color: 0xff6a2a }],
    ['demonskin', 'Demon Skin', 'shield', 30, 22, 0, 90, 30, '😈', 22, 0, 'A skin of shadow absorbs damage.'],
    ['dread', 'Dread Howl', 'aoe', 35, 22, 0, 0.3, 0.06, '👻', 24, 0, 'Foes around you freeze in terror for 3s.', { radius: 6, freeze: 3 }],
    ['voidstep', 'Void Step', 'blink', 40, 16, 0, 10, 0, '🕳️', 20, 0, 'Step through the void.'],
    ['chaos', 'Chaos Orb', 'damage', 45, 12, 12, 5, 0.9, '🔮', 42, 2.8, 'A slow, ruinous orb.'],
    ['soulfire', 'Soulfire', 'damage', 50, 35, 12, 10, 1.8, '🌠', 70, 3, 'Your strongest single blow.'],
  ],
  enchanter: [
    ['spiritflow', 'Spirit Flow', 'buff', 10, 5, 0, 0, 0, '💧', 20, 0, 'For 60s your hits give mana back to your whole group, at most every 1.5s.', { dur: 60, buff: { manahit: 4 } }],
    ['chant', 'Soothing Chant', 'heal', 1, 4, 0, 1.4, 0.3, '🎵', 20, 1.5, 'Heals whoever in your group is hurt most.'],
    ['wardrune', 'Ward Rune', 'shield', 5, 18, 0, 40, 18, '🔷', 22, 0, 'A rune absorbs damage for 8s.'],
    ['mantra', 'War Mantra', 'buff', 10, 5, 0, 0, 0, '📿', 25, 0, 'More power for your group for 60s.', { dur: 60, buff: { power: 10 } }],
    ['glide', 'Cloud Vault', 'blink', 1, 10, 0, 11, 0, '☁️', 12, 0, 'Vault on your staff onto your target, sweeping what is there.', { rush: true, hit: 0.7, hitRadius: 3, fx: 'sweep', hop: 2.2 }],
    ['sweep', 'Monkey Whirl', 'aoe', 20, 0, 0, 0.76, 0.15, '🐒', 26, 0, 'A spinning sweep that mends you.', { radius: 4.5, selfHeal: 0.5, spin: true }],
    ['burst', 'Rune Burst', 'aoe', 25, 9, 10, 2.55, 0.5, '💮', 32, 0, 'A rune bursts on your target.', { radius: 4.5, atTarget: true }],
    ['seal', 'Binding Seal', 'aoe', 30, 22, 0, 0.4, 0.08, '🔒', 25, 0, 'Holds foes around you for 4s.', { radius: 5, freeze: 4 }],
    ['spiritstrike', 'Spirit Strike', 'damage', 35, 9, 2.8, 3.9, 0.7, '✨', 24, 0, 'A charged blow that heals you.', { leech: 0.6 }],
    ['swift', 'Wind Chorus', 'buff', 40, 30, 0, 0, 0, '🍃', 30, 0, 'Your group casts, recovers and runs faster for 25s.', { dur: 25, buff: { haste: 18, speed: 15 } }],
    ['tempest', 'Staff Tempest', 'aoe', 45, 14, 0, 3.2, 0.57, '⛈️', 45, 0, 'A storm of blows that mends you.', { radius: 5, selfHeal: 1.5, spin: true }],
    ['ascend', 'Ascendant Strike', 'damage', 50, 35, 2.8, 9.8, 1.8, '🌈', 50, 0, 'Your mightiest blow.', { leech: 0.5 }],
  ],
  hunter: [
    ['shot', 'Aimed Shot', 'damage', 1, 0, 11, 2.6, 0.5, '🏹', 10, 1.8, 'A careful, hard-hitting arrow.'],
    ['quickshot', 'Quick Shot', 'damage', 1, 4, 11, 1, 0.2, '➶', 8, 0, 'An instant arrow, usable on the move.'],
    ['snare', 'Snare Trap', 'aoe', 5, 16, 0, 0.3, 0.06, '🪤', 14, 0, 'A trap that slows whatever steps on it.', { radius: 3, trap: true, slow: 6, color: 0x9a7a4a }],
    ['tumble', 'Tumble', 'blink', 10, 12, 0, 8, 0, '🤸', 8, 0, 'Roll out of reach.'],
    ['serpent', 'Venom Arrow', 'damage', 15, 6, 11, 0.6, 0.12, '🐍', 16, 0, 'Poisons the target for 8s.', { poison: 0.3 }],
    ['volley', 'Rain of Arrows', 'aoe', 20, 0, 12, 0.6, 0.12, '🌧️', 35, 1.5, 'Arrows fall on your target for 5s.', { radius: 5, atTarget: true, zone: 5, color: 0xc9b86a }],
    ['blasttrap', 'Blast Trap', 'aoe', 25, 18, 0, 1.85, 0.34, '💥', 30, 0, 'A trap that explodes.', { radius: 5, trap: true, color: 0xff8a3a }],
    ['frosttrap', 'Frost Trap', 'aoe', 30, 22, 0, 0.3, 0.06, '🧊', 24, 0, 'A trap that freezes for 4s.', { radius: 4.5, trap: true, freeze: 4, color: 0x8fd8ff }],
    ['multishot', 'Arrow Fan', 'aoe', 35, 8, 12, 2, 0.38, '🎯', 34, 0, 'Arrows burst around your target.', { radius: 4, atTarget: true }],
    ['camouflage', 'Camouflage', 'stealth', 40, 30, 0, 0, 0, '🌿', 15, 0, 'Monsters lose you. Your next attack hits far harder.'],
    ['killshot', 'Kill Shot', 'damage', 45, 10, 12, 2.5, 0.45, '🦅', 25, 0, 'Triple damage to badly hurt foes.', { execute: 3 }],
    ['starfall', 'Sky Piercer', 'damage', 50, 35, 14, 9, 1.6, '🌠', 50, 2.5, 'Your strongest arrow.'],
  ],
};

for (const [classId, list] of Object.entries(SPELL_PATHS)) {
  for (const [id, name, kind, level, cd, range, base, perRank, icon, mana, cast, desc, extra] of list) {
    CLASSES[classId].skills.push(skill(id, name, kind, level, cd, range, base, perRank, desc, SUBS[kind], extra));
    ICONS[id] = icon;
    MANA_COST[id] = mana;
    if (cast) CAST_TIME[id] = cast;
  }
}
// Buffs that reach everyone in your group nearby.
for (const cls of Object.values(CLASSES)) {
  for (const sk of cls.skills) if (['blessing', 'fortitude', 'inspire', 'mantra', 'swift', 'wellspring'].includes(sk.id)) sk.party = true;
}
// Spells that are there to hold monsters get a longer hold to choose, rather than a little damage.
for (const cls of Object.values(CLASSES)) {
  for (const sk of cls.skills) if (['shackle', 'smoke', 'dread', 'seal', 'frosttrap', 'snare'].includes(sk.id)) {
    sk.subs = [SUBS.aoe[0], sub('long', 'Lasting', 'Holds or slows 1.5s longer.', { holdAdd: 1.5 })];
  }
}
// The area spells without a cooldown deal their damage in ticks. `zone`: how long, `every`: how often,
// `share`: the part of the spell's damage in one tick, `follow`: moves with you.
// The quick ones finish within the global cooldown, so casting again never throws damage away.
for (const [classId, id, ticks] of [
  ['wizard', 'blizzard', { zone: 2, every: 0.4, share: 0.24, color: 0x8fd8ff }],
  ['paladin', 'consecrate', { zone: 8, every: 0.5, share: 0.5 }],
  ['priest', 'holynova', { zone: 1, every: 0.25, share: 0.3, follow: true, color: 0xffd86b }],
  ['warrior', 'cyclone', { zone: 1, every: 0.25, share: 0.3, follow: true, color: 0xd8202a }],
  ['rogue', 'fan', { zone: 1, every: 0.25, share: 0.3, follow: true, color: 0xcfd8e4 }],
  ['enchanter', 'sweep', { zone: 1, every: 0.25, share: 0.3, follow: true, color: 0x3fe0b0 }],
  ['hunter', 'volley', { zone: 5, every: 0.5, share: 0.5 }],
  ['warlock', 'firerain', { zone: 6, every: 0.5, share: 0.5 }],
]) Object.assign(CLASSES[classId].skills.find(s => s.id === id), ticks);

// The warrior's whirlwind spell from data.js also spins.
CLASSES.paladin.skills.find(s => s.id === 'whirl').spin = true;
// Trainers list spells in the order they are learned.
for (const cls of Object.values(CLASSES)) cls.skills.sort((a, b) => a.level - b.level);

// Melee classes have no cast times, except on their heals.
for (const classId of ['paladin', 'warrior', 'rogue', 'enchanter']) {
  for (const sk of CLASSES[classId].skills) {
    if (sk.kind === 'heal') continue;
    delete CAST_TIME[sk.id];
    sk.subs = sk.subs.map(sub => (sub.mods.castMult ? { ...sub, desc: 'Cooldown 25% shorter.' } : sub));
  }
}
