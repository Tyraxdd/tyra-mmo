// Quests. Game rules only: no graphics, no DOM, so it can move to the server with sim.js.
'use strict';

// A quest:  level     when it is offered
//           from      the NPC who must be spoken to before it starts (without one it starts by itself)
//           to        the NPC it is handed in to (without one it completes on the spot)
//           goal      { kill: zoneId, count } | { champion: zoneId } | { boss: name } | { talk: true } | { reach: zoneId }
//           xp        share of a level,  coins
// 'trainer' stands for whoever teaches your class.
const myTrainer = classId => NPCS.find(n => n.role === 'trainer' && n.cls === classId);

function questList(classId) {
  const trainer = myTrainer(classId), className = CLASSES[classId].name;
  const list = [
    { id: 'welcome', name: 'First Steps', level: 1, from: 'guide', to: 'guide', goal: { kill: 'meadow', count: 5 }, xp: 0.35, coins: 5,
      offer: [`Welcome to Tyra, young ${className}. I'm Pip, and I help newcomers find their feet.`,
        'Walk north up the road and through the gate to Dewdrop Woods. Defeat five of the creatures there, then come back to me.',
        `Your trainer is ${trainer.name}. Look for the gold star in town and on your little map.`],
      doing: 'North through the gate, five creatures in Dewdrop Woods. Press your number keys to cast.',
      done: ['Back in one piece! You will do well here. Take these coins; your trainer can teach you with them.'] },
    { id: 'mentor', name: `Your Mentor: ${trainer.name}`, level: 5, to: trainer.id, goal: { talk: true }, xp: 0.4, coins: 10,
      done: [`"You've grown. Good. From now on come to me every five levels: there is always something new to learn, and your old spells can be made stronger."`,
        '"Remember where I stand. You will be back."'] },
  ];
  TILES.filter(t => t.levels).forEach((t, n) => {
    const lo = Number(t.levels.split('-')[0]);
    list.push({ id: 'hunt-' + t.id, name: `Clearing ${t.name}`, level: lo, zone: t.id, goal: { kill: t.id, count: 12 }, xp: 0.3, coins: 8 });
    list.push({ id: 'champ-' + t.id, name: `Bounty: ${ZONE_MOBS[n][3]}`, level: lo, zone: t.id, goal: { champion: t.id, name: ZONE_MOBS[n][3] }, xp: 0.2, coins: 12 });
  });
  list.push({ id: 'queen', name: 'The Heart of the Hive', level: HIVE_LEVEL, to: 'guide', goal: { boss: 'queen', first: 'charger' }, xp: 0.5, coins: 50,
    offer: ['The hive beneath the woods is stirring. Its guard, the Broodguard, and then its Queen must fall.', 'Do not go alone: the door will gather a group for you.'],
    from: 'guide', doing: 'Find the hive door and, with a group of four, defeat the Broodguard and then the Queen in one visit.',
    done: ['The Queen is beaten! Songs will be sung. Well, hummed.'] });
  list.push({ id: 'bell', name: 'The Bell Beneath the Ice', level: BELFRY_LEVEL, to: 'guide', goal: { boss: 'wraith' }, xp: 0.5, coins: 50,
    offer: ['A bell has begun to toll under Glacier Foot. Nobody alive is ringing it.', 'Take a group down into the Frozen Belfry and silence the Bell Wraith.'],
    from: 'guide', doing: 'Find the door at Glacier Foot and defeat the Bell Wraith with a group of four.',
    done: ['Silence at last. I can hear myself think again, which is a mixed blessing.'] });
  return list;
}

function createQuestLog(c, emit, gainXp) {
  c.quests ||= {};          // id -> { state: 'active' | 'ready' | 'done', n }
  const list = questList(c.classId);
  const byId = id => list.find(q => q.id === id);
  const state = q => c.quests[q.id]?.state;
  const need = q => q.goal.count || 1;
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
  function finish(q) {
    c.quests[q.id].state = 'done';
    c.coins += q.coins;
    emit('msg', { text: `Quest complete: ${q.name}  (+${q.coins} coins)` });
    emit('banner', { text: 'Quest complete', detail: q.name, quest: true });
    gainXp(Math.round(xpToNext(c.level) * q.xp));
    emit('saved', {});
  }
  function progress(q) {
    const got = c.quests[q.id];
    if (++got.n < need(q)) { emit('msg', { text: `: ${got.n}/${need(q)}` }); return; }
    if (!q.to) return finish(q);
    got.state = 'ready';
    emit('msg', { text: `${q.name}: done. Return to ${NPCS.find(n => n.id === q.to).name}.` });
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
    // zone quests begin when you set foot there; the trainer calls for you at level 5
    check(area) {
      for (const q of list) if (!q.from && offered(q) && (!q.zone || q.zone === area)) start(q);
    },
    // every monster your group brings down near you
    killed(m) {
      for (const q of list) {
        if (state(q) !== 'active') continue;
        const goal = q.goal;
        // the first boss on the way: noted, and the quest goes on to the next without leaving
        if (goal.first && goal.first === m.def.boss && !c.quests[q.id].first) {
          c.quests[q.id].first = true;
          emit('msg', { text: `${q.name}: the ${m.def.name} is down. Now the Queen.` });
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
        const where = q.zone ? TILES.find(t => t.id === q.zone).name : null;
        const task = !got ? `Talk to ${npc(q.from).name}, ${npc(q.from).title}, in town`
          : got.state === 'ready' ? `Return to ${npc(q.to).name}, ${npc(q.to).title}`
            : q.goal.kill ? `Defeat creatures in ${TILES.find(t => t.id === q.goal.kill).name}: ${got.n}/${need(q)}`
              : q.goal.champion ? `Defeat ${q.goal.name} in ${where}` : q.goal.boss === 'wraith' ? 'Defeat the Bell Wraith in the Frozen Belfry' : got.first ? 'Broodguard defeated. Now defeat the Queen Bee' : 'Defeat the Broodguard, then the Queen Bee, in one visit';
        const target = !got ? q.from : got.state === 'ready' ? q.to : null;
        rows.push({ id: q.id, name: q.name, task, skip: skippable(q), level: q.level, coins: q.coins, xp: q.xp, npc: target,
          area: target ? 'town' : q.zone || q.goal.kill || (q.goal.boss ? (q.goal.boss === 'wraith' ? 'belfry' : 'hive') : null), champion: q.goal.champion ? q.goal.name : null,
          rank: (q.id === 'welcome' ? 0 : got?.state === 'ready' ? 1 : q.id === 'mentor' || q.goal.boss ? 2 : 3) });
      }
      if (!rows.length) { const next = ahead(); if (next) rows.push(next); }
      return rows.sort((a, b) => a.rank - b.rank || b.level - a.level);
    },
    done: () => list.filter(q => state(q) === 'done').map(q => q.name),
  };
}
