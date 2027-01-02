// What you hear. Everything here only listens to the game: the rules know nothing about sound.
// Sounds are free CC0 recordings in assets/sounds (see assets/CREDITS.md).
'use strict';

// what can be heard: [files, how loud, how high]. One of the files is picked each time.
const SOUNDS = (() => {
  const many = (stem, numbers) => numbers.map(n => stem + n);
  return {
    cast_fire: [many('spell_fire_0', [1, 3, 5]), 0.5],          hit_fire: [many('spell_fire_0', [2, 4]), 0.45],
    cast_frost: [many('impactGlass_light_00', [0, 2]), 0.55],   hit_frost: [many('impactGlass_medium_00', [0, 2]), 0.6],
    cast_arcane: [['magic1', 'magic2'], 0.4],                   hit_arcane: [['magic2'], 0.4, 1.35],
    cast_holy: [['magic3'], 0.45, 1.1],                         hit_holy: [['magic4'], 0.35, 1.25],
    cast_shadow: [['spell_01', 'spell_02'], 0.5, 0.75],         hit_shadow: [['spell_02'], 0.45, 0.6],
    cast_nature: [['magic5'], 0.4, 0.85],                       hit_nature: [many('impactSoft_heavy_00', [0, 1]), 0.45],
    cast_jade: [['magic6'], 0.4],                               hit_jade: [['magic6'], 0.35, 1.4],
    swing: [['knifeSlice', 'knifeSlice2', 'drawKnife1'], 0.5],  arrow: [['blade_01', 'blade_02'], 0.35, 1.5],
    quake: [['stones_01', 'stones_02'], 0.8, 0.7],              boom: [['spell_fire_06'], 0.7, 0.7],
    charge: [['magic7'], 0.18, 0.7],                            heal: [['magic7'], 0.45, 1.15],
    death: [['creature_die_01', 'creature_misc_01', 'creature_slime_01'], 0.4],
    spit: [['creature_slime_02'], 0.35],                        hurt: [many('impactSoft_heavy_00', [0, 1]), 0.6, 0.85],
    level: [['magic4'], 0.8],                                   bell: [['impactBell_heavy_000'], 0.4, 1.3],
    coins: [['handleCoins', 'handleCoins2'], 0.5],              loot: [['item_gem_01', 'item_gem_02'], 0.5],
    pickup: [['handleSmallLeather'], 0.7],                      dodge: [['cloth1', 'cloth2'], 0.8],
    step_grass: [many('footstep_grass_00', [0, 1, 2, 3]), 0.22], step_stone: [many('footstep_concrete_00', [0, 1, 2, 3]), 0.16],
    step_snow: [many('footstep_snow_00', [0, 1, 2, 3]), 0.25],
    // the great spells: heavier layers, mostly the same recordings pitched well down
    draw: [['cloth1', 'cloth2'], 0.9, 0.55],                    string: [['blade_01', 'blade_02'], 0.75, 0.75],
    thud: [many('impactSoft_heavy_00', [0, 1]), 0.9, 0.5],      rumble: [['stones_01', 'stones_02'], 0.8, 0.5],
    roar: [['spell_fire_06'], 0.8, 0.5],                        deep: [['spell_01', 'spell_02'], 0.75, 0.45],
    crack: [many('impactGlass_medium_00', [0, 2]), 0.6, 0.55],  toll: [['impactBell_heavy_000'], 0.6, 0.7],
    // a rare find: a bright chord for epic, deeper and fuller for legendary
    epic_ring: [['impactBell_heavy_000'], 0.5, 1.75],           epic_shine: [['magic4'], 0.7, 1.35],
    legend_toll: [['impactBell_heavy_000'], 0.85, 0.85],        legend_shine: [['magic4'], 0.85, 0.95],
    legend_gem: [['item_gem_02'], 0.9, 0.8],
    chime: [['magic4'], 0.6, 0.7],                              gather: [['magic7'], 0.4, 0.45],
    slash: [['knifeSlice', 'knifeSlice2'], 0.75, 0.65],
    click: [['click_002'], 0.4],                                open: [['open_001'], 0.35],
  };
})();
const AMBIENCE = { birds: ['birds.ogg', 0.5], wind: ['wind.ogg', 0.35], crickets: ['crickets.mp3', 0.35], dungeon: ['dungeon.ogg', 0.6] };

function createSound(settings) {
  const Audio = window.AudioContext || window.webkitAudioContext;
  const silent = { event() {}, frame() {}, place() {}, play() {}, level() {} };
  if (!Audio) return silent;
  const ctx = new Audio(), effects = ctx.createGain(), air = ctx.createGain();
  effects.connect(ctx.destination); air.connect(ctx.destination);
  const level = () => { effects.gain.value = settings.sound ?? 0.6; air.gain.value = settings.ambience ?? 0.4; };
  level();
  // a browser stays quiet until you have pressed something
  const wake = () => { if (ctx.state === 'suspended') ctx.resume(); };
  for (const type of ['pointerdown', 'keydown']) addEventListener(type, wake, true);

  const buffers = new Map();
  const load = file => {
    if (!buffers.has(file)) {
      buffers.set(file, null);
      fetch(`assets/sounds/${file}`).then(r => r.arrayBuffer()).then(data => ctx.decodeAudioData(data))
        .then(buffer => buffers.set(file, buffer)).catch(() => console.warn('No sound:', file));
    }
    return buffers.get(file);
  };
  for (const [files] of Object.values(SOUNDS)) for (const name of files) load(name + '.ogg');

  const last = {};
  // `loud` is 0..1 on top of the sound's own level. The same sound is not started twice in the same instant.
  function play(name, loud = 1, delay = 0) {
    const sound = SOUNDS[name];
    if (!sound || loud <= 0.02 || ctx.state !== 'running') return;
    const [files, volume, high = 1] = sound, at = ctx.currentTime + delay;
    if (Math.abs(at - (last[name] ?? -1)) < 0.07) return;
    const buffer = load(files[Math.floor(Math.random() * files.length)] + '.ogg');
    if (!buffer) return;
    last[name] = at;
    const source = ctx.createBufferSource(), gain = ctx.createGain();
    source.buffer = buffer;
    source.playbackRate.value = high * (0.94 + Math.random() * 0.12);
    gain.gain.value = volume * loud;
    source.connect(gain).connect(effects);
    source.start(at);
  }

  // the background of the place you are in, fading over from the last one
  let place = null, playing = null;
  function setPlace(name) {
    if (name === place || ctx.state !== 'running') return;
    const [file, volume] = AMBIENCE[name], buffer = load(file);
    if (!buffer) return;
    place = name;
    const now = ctx.currentTime;
    if (playing) { playing.gain.gain.setTargetAtTime(0, now, 0.5); playing.source.stop(now + 2.5); }
    const source = ctx.createBufferSource(), gain = ctx.createGain();
    source.buffer = buffer; source.loop = true;
    gain.gain.value = 0;
    gain.gain.setTargetAtTime(volume, now, 0.8);
    source.connect(gain).connect(air);
    source.start(now);
    playing = { source, gain };
  }
  for (const [file] of Object.values(AMBIENCE)) load(file);

  const near = (a, b) => Math.max(0, 1 - Math.hypot(a.x - b.x, a.z - b.z) / 30);
  const SCHOOL = { frost: 'frost', fire: 'fire', arcane: 'arcane', rune: 'arcane', holy: 'holy', shadow: 'shadow', fel: 'shadow', nature: 'nature', poison: 'nature', jade: 'jade' };
  const look = id => (typeof SPELL_FX !== 'undefined' && SPELL_FX[id]) || ['fire', 'fireball'];
  const BLOWS = ['slash', 'bigslash', 'twin', 'execute', 'punch'];

  // The weight behind a great spell, by its stance: [sound, seconds after it goes off].
  // The leaping ones land a fifth of a second late, with the figure on screen.
  const GREAT = {
    snipe: [['string', 0], ['thud', 0.02]],            skyshot: [['string', 0], ['chime', 0.05], ['thud', 0.05]],
    overhead: [['roar', 0.2], ['thud', 0.22]],         thrust: [['deep', 0], ['crack', 0.03]],
    rise: [['toll', 0], ['chime', 0.12]],              slam: [['slash', 0.1], ['rumble', 0.22], ['thud', 0.22]],
    pounce: [['slash', 0.14], ['thud', 0.22]],         spin: [['slash', 0], ['slash', 0.15], ['slash', 0.3]],
  };
  function great(ev, loud) {
    const pose = typeof BIG_SPELLS !== 'undefined' && BIG_SPELLS[ev.id];
    if (!pose) return;
    const [theme] = look(ev.id), fiery = SCHOOL[theme] === 'fire';
    // those cast from overhead were gathered there already: they are thrown at once
    for (const [name, delay] of GREAT[pose]) play(name, loud, pose === 'overhead' && CAST_TIME[ev.id] ? delay - 0.2 : delay);
    // and what arrives, when the shot or bolt gets there
    if (ev.type === 'bolt' && ev.time > 0.05) play(fiery ? 'roar' : 'thud', loud * 0.8, ev.time + 0.05);
  }

  // Something the rules reported. `other` is another player's: heard more faintly, like their spell effects.
  function event(ev, player, other) {
    const share = other ? (settings.others ?? 0.4) * 0.7 : 1;
    const from = at => share * (at && at.x !== undefined ? near(at, player) : 1);
    if (ev.type === 'bolt' || ev.type === 'land' || ev.type === 'cast') great(ev, from(ev.from && ev.type === 'bolt' ? ev.from : ev));
    if (ev.type === 'bolt') {
      if (ev.id === 'spit') return play('spit', from(ev.from));
      const [theme, kind] = look(ev.id), school = SCHOOL[theme];
      // only the spell leaving your hands: a monster being struck makes no sound
      if (kind.includes('arrow') || kind === 'knife' || kind === 'axe') play('arrow', from(ev.from));
      else play(school && !BLOWS.includes(kind) ? 'cast_' + school : 'swing', from(ev.from));
    } else if (ev.type === 'land') {
      const [theme, kind] = look(ev.id), school = SCHOOL[theme];
      play(kind === 'quake' ? 'quake' : school === 'fire' ? 'boom' : school ? 'hit_' + school : 'quake', from(ev));
    } else if (ev.type === 'cast') {
      const [theme, kind] = look(ev.id);
      play(kind === 'heal' || kind === 'buff' ? 'heal' : SCHOOL[theme] ? 'cast_' + SCHOOL[theme] : 'swing', from(ev));
    } else if (ev.type === 'wave' || ev.type === 'chunks') play('hit_frost', from(ev));
    else if (other) return;
    else if (ev.type === 'banner') { if (ev.quest) play('bell'); else { play('level'); play('bell', 1, 0.25); } }
    else if (ev.type === 'msg' && ev.text.startsWith('Picked up ')) play('pickup');
  }

  // the sound of a rare find: [sound, seconds after]
  const FINDS = { epic: [['epic_ring', 0], ['epic_shine', 0.08]], legendary: [['legend_toll', 0], ['legend_shine', 0.15], ['legend_gem', 0.3], ['epic_ring', 0.55]] };

  // What can be told only by watching: steps, swings, the start of a cast, being hurt, loot and deaths.
  let seen = null;
  function frame(sim, dt, tile) {
    const p = sim.player, c = sim.character;
    setPlace(tile.dungeon || [3, 4, 7].includes(tile.biome) ? 'dungeon' : tile.biome === 1 || tile.biome === 5 ? 'wind' : tile.biome === 2 || tile.biome === 6 ? 'crickets' : 'birds');
    if (!seen || seen.sim !== sim) seen = { sim, x: p.x, z: p.z, walked: 0, dead: new Map(), hp: p.hp, coins: c.coins, drops: sim.drops.length, casting: null, dash: false, swings: p.swings, found: new Set(sim.drops.map(d => d.id)) };
    const moved = Math.hypot(p.x - seen.x, p.z - seen.z);
    seen.x = p.x; seen.z = p.z;
    if (moved < 2 && !p.dash && p.deadT <= 0 && (seen.walked += moved) > 2.1) {
      seen.walked = 0;
      play(sim.area() === 'town' || tile.dungeon ? 'step_stone' : tile.biome === 1 ? 'step_snow' : 'step_grass');
    }
    if (p.casting && p.casting !== seen.casting) {
      const pose = typeof BIG_SPELLS !== 'undefined' && BIG_SPELLS[p.casting.id];
      play('charge');
      if (pose === 'snipe' || pose === 'skyshot') play('draw');       // the string going back
      else if (pose) play('gather', 1, 0.1);
    }
    if (p.swings !== seen.swings) play('swing', 0.7);
    if (p.dash && !seen.dash) play('dodge');
    if (p.hp < seen.hp - sim.stats().maxHp * 0.02) play('hurt');
    if (c.coins > seen.coins) play('coins');
    if (sim.drops.length > seen.drops) play('loot');
    for (const d of sim.drops) {
      if (seen.found.has(d.id)) continue;
      seen.found.add(d.id);
      for (const [name, delay] of FINDS[d.item.rarity] || []) play(name, 1, delay);
    }
    for (const m of sim.monsters) {
      const dead = m.deadT > 0;
      if (dead && seen.dead.get(m) === false) play('death', near(m, p));
      seen.dead.set(m, dead);
    }
    Object.assign(seen, { casting: p.casting, dash: !!p.dash, hp: p.hp, coins: c.coins, drops: sim.drops.length, swings: p.swings });
  }

  // menus
  addEventListener('click', e => { const b = e.target.closest?.('button'); if (b) play(b.id.startsWith('btn-') ? 'open' : 'click'); }, true);

  return { event, frame, place: setPlace, play, level };
}
