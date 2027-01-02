// Quests. Game rules only: no graphics, no DOM, so it can move to the server with sim.js.
'use strict';

// A quest:  level     when it is offered
//           from      the NPC who must be spoken to before it starts (without one it starts by itself)
//           to        the NPC it is handed in to (without one it completes on the spot)
//           goal      { kill: zoneId, count } | { champion: zoneId } | { boss: name } | { talk: true } | { reach: zoneId }
//           xp        share of a level,  coins
// 'trainer' stands for whoever teaches your class.
// quests give this much of the experience their own numbers ask for
const QUEST_XP = 0.5;
// a dungeon's quest opens this many levels before the dungeon's own
const DIVE_EARLY = 5;
const myTrainer = classId => NPCS.find(n => n.role === 'trainer' && n.cls === classId);

function questList(classId) {
  const trainer = myTrainer(classId), className = CLASSES[classId].name;
  const list = [
    // The tutorial: how to play before the hunt, what to do with the spoils after it. It hands over your first pet.
    { id: 'welcome', name: 'First Steps', level: 1, from: 'guide', to: 'guide', goal: { kill: 'meadow', count: 5 }, xp: 0.35, coins: 5, pet: true,
      offer: [`Welcome to Tyra, young ${className}. I'm Pip, and I help newcomers find their feet.`,
        'Moving: W A S D walks, the mouse looks around, and holding Alt gives you your cursor back.',
        'Fighting: Tab or a click picks a target and the number keys cast. Space jumps and Shift dodges. When a monster marks the ground, get out of it; pale blue marks can be jumped over.',
        'Staying alive: Q and E drink potions, and X sits you down to recover between fights.',
        'Now walk north up the road and through the gate to Dewdrop Woods. Defeat five creatures there, then come back to me and I will have a little friend for you.'],
      doing: 'North through the gate: defeat five creatures in Dewdrop Woods. Tab picks a target, the number keys cast.',
      done: ['Back in one piece! Here, take this Little Slime. It hops after you and gathers your loot; you can tell it what to leave in your bag window (I).',
        'Loot: press F to pick things up yourself. Gear helps but is never required. Every hunting ground has its own set, and what you do not need can be scrapped to upgrade what you wear.',
        'Growing: each level gives an attribute point (in your bag window), talent points come as you go (T), and your trainer has something new every five levels. Look for the gold star in town.',
        'Hunting is the heart of it. Every creature you hunt fills its page in the Bestiary (J) and makes you a little stronger. Watch for champions, and for packs with a leader.',
        'M shows the world, P is your party, and Esc holds the options. Good hunting!'] },
    { id: 'mentor', name: `Your Mentor: ${trainer.name}`, level: 4, to: trainer.id, goal: { talk: true }, xp: 0, lift: 6, coins: 10,      // lift: brings you straight to that level
      done: [`"You've grown. Good. From now on come to me every five levels: there is always something new to learn, and your old spells can be made stronger."`,
        '"Remember where I stand. You will be back."'] },
  ];
  TILES.filter(t => t.levels).forEach((t, n) => {
    const lo = Number(t.levels.split('-')[0]);
    list.push({ id: 'hunt-' + t.id, name: `Clearing ${t.name}`, level: lo, zone: t.id, goal: { kill: t.id, count: 50 }, xp: 0.3, coins: 8 });
    list.push({ id: 'champ-' + t.id, name: `Bounty: ${ZONE_MOBS[n][3]}`, level: lo, zone: t.id, goal: { champion: t.id, name: ZONE_MOBS[n][3] }, xp: 0.2, coins: 12 });
  });
  // One quest a dungeon, finished by one clear: the last boss completes it, and the two before are noted as they fall.
  const dive = (id, name, dungeon, level, bosses, offer, doing, done) => list.push({ id, name, level: level - DIVE_EARLY, worth: level, from: 'keeper-' + dungeon, to: 'keeper-' + dungeon,
    goal: { boss: bosses.at(-1), first: bosses.slice(0, -1), dungeon }, xp: 0.5, coins: 50, offer, doing, done: [done] });
  dive('queen', 'The Heart of the Hive', 'hive', HIVE_LEVEL, ['charger', 'queen'],
    ['The hive beneath the woods is stirring. Its guard, the Broodguard, and then its Queen must fall.', 'Do not go alone: the door will gather a group for you.'],
    'Go in by the hive door and, with a group of four, defeat the Broodguard and then the Queen Bee in one visit.',
    'The Queen is beaten! Songs will be sung. Well, hummed.');
  dive('bell', 'The Bell Beneath the Ice', 'belfry', BELFRY_LEVEL, ['keeper', 'warden', 'wraith'],
    ['A bell has begun to toll under Glacier Foot. Nobody alive is ringing it.', 'Take a group down into the Frozen Belfry. The Frostkeeper and the Chain Warden stand between you and the Bell Wraith.'],
    'Go in by the door beside me and, with a group of four, defeat the Frostkeeper, the Chain Warden and the Bell Wraith in one visit.',
    'Silence at last. I can hear myself think again, which is a mixed blessing.');
  dive('foundry', 'Fires on the Ironworks Road', 'foundry', DUNGEONS.foundry.level, ['smith', 'furnace', 'magnate'],
    ['Smoke by day and hammering by night. The goblins have lit something under the Ironworks Road.', 'Take a group into the Ember Foundry: break Forgehand Brakk, quench the Furnace Heart and put Magnate Ratchet out of business.'],
    'Go in by the door beside me and, with a group of four, defeat Forgehand Brakk, the Furnace Heart and Magnate Ratchet in one visit.',
    'The fires are out. The air smells almost of nothing. Marvellous.');
  dive('cathedral', 'The Hollow Hymn', 'cathedral', DUNGEONS.cathedral.level, ['choir', 'confessor', 'saint'],
    ['There is singing under Chapelyard Hill, and no one has held a service there in three hundred years.', 'Take a group down into the Hollow Cathedral: still the Choirmother, answer the Confessor and end the Saint they sing for.'],
    'Go in by the door beside me and, with a group of four, defeat the Choirmother, the Confessor and the Hollow Saint in one visit.',
    'Quiet under the hill. I shall sleep with the window open again.');
  dive('vault', 'No Stars Below', 'vault', DUNGEONS.vault.level, ['maw', 'seer', 'tyrant'],
    ['Something under the Hollow Throne has been putting out the stars, one at a time, in a sky nobody can see.', 'Take a group into the Starless Vault: silence the Voidmaw, blind Seer Ilvane and unseat the Null Tyrant.'],
    'Go in by the door beside me and, with a group of four, defeat the Voidmaw, Seer Ilvane and the Null Tyrant in one visit.',
    'There, a star. Small, but it is ours.');
  dive('suntomb', 'The Sun That Never Set', 'suntomb', DUNGEONS.suntomb.level, ['scarab', 'vizier', 'pharaoh'],
    ['A king in the Tomb of Sands has refused to finish dying for four thousand years, and lately he has been getting up.', 'Take a group into his tomb: past Khepra and the Vizier to the Sun King himself.'],
    'Go in by the door beside me and, with a group of four, defeat Khepra, Vizier Ammun and the Sun King in one visit.',
    'He has finally set. I expect tomorrow to be pleasantly dim.');
  for (const d of END_DEEPS) {
    const [title, offer, doing, done] = d.story;
    dive(d.id, title, d.id, d.level, d.rooms.map(r => r[0]), offer, doing, done);
  }
  for (const q of list) {
    q.coins *= coinsFor(q.worth || q.level || 1);
    q.xp *= QUEST_XP;
  }
  return list;
}

function createQuestLog(c, emit, gainXp) {
  c.quests ||= {};          // id -> { state: 'active' | 'ready' | 'done', n }
  const list = questList(c.classId);
  const byId = id => list.find(q => q.id === id);
  const state = q => c.quests[q.id]?.state;
  const need = q => q.goal.count || 1;
  const bossName = kind => Object.values(MONSTERS).find(m => m.boss === kind).name;
  // the bosses of a dungeon quest already down, and those still to go
  const noted = q => [].concat(c.quests[q.id]?.first || []).filter(kind => q.goal.first.includes(kind));
  const standing = q => [...q.goal.first.filter(kind => !noted(q).includes(kind)), q.goal.boss].map(bossName).join(', ');
  // the starting-out quests and the zone ones can be passed over, for no reward; the dungeon ones cannot
  const skippable = q => !q.goal.boss;
  // too far behind you to be worth offering
  const stale = q => q.zone && c.level - Number(TILES.find(t => t.id === q.zone).levels.split('-')[1]) > 5;
  const offered = q => !state(q) && c.level >= q.level && !stale(q) && (!q.goal.boss || c.quests.welcome);

  function start(q) {
    c.quests[q.id] = { state: q.goal.talk ? 'ready' : 'active', n: 0 };
    emit('msg', { text: `New quest: ${q.name}` });
    emit('saved', {});
  }
  // the slime comes with the tutorial; whoever passes it over still gets one, or they would never have it
  function givePet() {
    if (c.slime !== false) return;
    c.slime = true;
    if (c.companion !== 'wisp') delete c.companion;
    emit('msg', { text: 'The Little Slime is yours. It gathers your loot.' });
  }
  function finish(q) {
    if (q.pet) givePet();
    c.quests[q.id].state = 'done';
    c.coins += q.coins;
    emit('msg', { text: `Quest complete: ${q.name}  (+${q.coins} coins)` });
    emit('banner', { text: 'Quest complete', detail: q.name, quest: true });
    if (q.lift) {      // just enough to stand at that level, and nothing for one who is there already
      let short = -c.xp;
      for (let level = c.level; level < q.lift; level++) short += xpToNext(level);
      if (short > 0 && c.level < q.lift) gainXp(short, true);
    } else gainXp(Math.round(xpToNext(c.level) * q.xp));
    emit('saved', {});
  }
  function progress(q) {
    const got = c.quests[q.id];
    if (++got.n < need(q)) { emit('msg', { text: `: ${got.n}/${need(q)}` }); return; }
    if (!q.to) return finish(q);
    got.state = 'ready';
    emit('msg', { text: `${q.name}: done. Return to ${NPCS.find(n => n.id === q.to).name}${NPCS.find(n => n.id === q.to).area ? ' at the dungeon door' : ''}.` });
  }

  // Nothing under way: say what comes next. Either a zone with quests you have not set foot in, or the level you need.
  function ahead() {
    const open = list.filter(q => !state(q) && !stale(q));
    const zoneName = id => TILES.find(t => t.id === id).name;
    const row = (id, name, task, area) => ({ id, name, task, area, level: c.level, coins: 0, xp: 0, npc: null, champion: null, rank: 2 });
    const waiting = open.filter(q => q.zone && q.level <= c.level).sort((a, b) => b.level - a.level)[0];
    if (waiting) return row('onward', 'Onward', `Travel to ${zoneName(waiting.zone)}: there is work waiting (M).`, waiting.zone);
    const next = Math.min(...open.filter(q => q.level > c.level).map(q => q.level));
    // past the last quest there is still the top level to reach
    const goal = Number.isFinite(next) ? next : MAX_LEVEL;
    if (goal <= c.level) return null;
    const grounds = TILES.filter(t => t.levels && Number(t.levels.split('-')[0]) <= c.level).pop() || TILES.find(t => t.levels);
    return row('grow', 'Grow Stronger', `Reach level ${goal}${Number.isFinite(next) ? ' for your next quest' : ''} (you are ${c.level}). Hunt in ${grounds.name}.`, grounds.id);
  }

  return {
    // zone quests begin when you set foot there; the trainer calls for you at level 4
    check(area) {
      for (const q of list) if (!q.from && offered(q) && (!q.zone || q.zone === area)) start(q);
      // a dungeon within reach: its keeper sends for you, once
      for (const q of list) {
        if (!q.goal.boss || !offered(q) || (c.called ||= []).includes(q.id)) continue;
        c.called.push(q.id);
        const keeper = NPCS.find(n => n.id === q.from), zone = TILES.find(t => t.id === keeper.area).name;
        emit('summons', { id: q.id, who: keeper.name, title: keeper.title, quest: q.name, zone });
        emit('msg', { text: `${keeper.name}, ${keeper.title}, is asking for you at ${zone}.` });
        emit('saved', {});
      }
    },
    // every monster your group brings down near you
    killed(m) {
      for (const q of list) {
        if (state(q) !== 'active') continue;
        const goal = q.goal;
        // a boss on the way to the last: noted, and the quest goes on without leaving
        if (goal.first?.includes(m.def.boss) && !noted(q).includes(m.def.boss)) {
          c.quests[q.id].first = [...noted(q), m.def.boss];
          emit('msg', { text: `${q.name}: ${m.def.name} is down. Still to go: ${standing(q)}.` });
          emit('saved', {});
        }
        if (goal.kill === m.area || (goal.champion === m.area && m.champion && !m.event) || (goal.boss && goal.boss === m.def.boss)) progress(q);
      }
    },
    // what an NPC has for you: null if nothing
    talk(npcId) {
      for (const q of list) {
        if (q.to === npcId && state(q) === 'ready') return { id: q.id, title: q.name, lines: q.done, button: 'Complete quest', reward: q };
        if (q.from === npcId && offered(q)) return { id: q.id, title: q.name, lines: q.offer, button: 'Accept', reward: q };
      }
      const busy = list.find(q => q.from === npcId && state(q) === 'active');
      return busy ? { id: busy.id, title: busy.name, lines: [busy.doing], button: null } : null;
    },
    answer(id) {
      const q = byId(id);
      if (!q) return;
      if (state(q) === 'ready') finish(q);
      else if (offered(q) && q.from) start(q);
    },
    skip(id) {
      const q = byId(id);
      if (!q || !skippable(q) || state(q) === 'done' || state(q) === 'skipped' || (!state(q) && !offered(q))) return;
      c.quests[q.id] = { state: 'skipped', n: 0 };
      if (q.pet) givePet();
      emit('msg', { text: `Quest skipped: ${q.name}` });
      emit('saved', {});
    },
    // '!' something new, '?' something to hand in
    mark(npcId) {
      if (list.some(q => q.to === npcId && state(q) === 'ready')) return '?';
      return list.some(q => q.from === npcId && offered(q)) ? '!' : null;
    },
    // everything the log shows: what is under way first, then what is waiting to be picked up
    entries() {
      const rows = [];
      for (const q of list) {
        const got = c.quests[q.id];
        const npc = id => NPCS.find(n => n.id === id);
        if (got?.state === 'done' || got?.state === 'skipped') continue;
        if (!got && !(q.from && offered(q))) continue;
        const place = n => (n.area ? `at ${TILES.find(t => t.id === n.area).name}` : 'in town');
        const where = q.zone ? TILES.find(t => t.id === q.zone).name : null;
        const task = !got ? `Talk to ${npc(q.from).name}, ${npc(q.from).title}, ${place(npc(q.from))}`
          : got.state === 'ready' ? `Return to ${npc(q.to).name}, ${npc(q.to).title}, ${place(npc(q.to))}`
            : q.goal.kill ? `Defeat creatures in ${TILES.find(t => t.id === q.goal.kill).name}: ${got.n}/${need(q)}`
              : q.goal.champion ? `Defeat ${q.goal.name} in ${where}` : noted(q).length ? `Down: ${noted(q).map(bossName).join(', ')}. Now defeat ${standing(q)}` : q.doing;
        const target = !got ? q.from : got.state === 'ready' ? q.to : null;
        rows.push({ id: q.id, name: q.name, task, pet: !!q.pet, lift: q.lift, skip: skippable(q), level: q.level, coins: q.coins, xp: q.xp, npc: target,
          area: target ? npc(target).area || 'town' : q.zone || q.goal.kill || q.goal.dungeon || null, champion: q.goal.champion ? q.goal.name : null,
          rank: (q.id === 'welcome' ? 0 : got?.state === 'ready' ? 1 : q.id === 'mentor' || q.goal.boss ? 2 : 3) });
      }
      if (!rows.length) { const next = ahead(); if (next) rows.push(next); }
      return rows.sort((a, b) => a.rank - b.rank || b.level - a.level);
    },
    done: () => list.filter(q => state(q) === 'done').map(q => q.name),
  };
}
