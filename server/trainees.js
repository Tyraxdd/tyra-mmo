// TESTING ONLY. New characters that level beside the real players, each hunting, spending points and training
// like a player would, and logging off at the goal. The test is switched on by a file in the data folder:
// bots.txt holds how many are wanted (Start-Bots.bat writes it, Stop-Bots.bat deletes it). Their characters are
// kept in trainees.json so a server restart does not send them back to level 1; bots-report.txt says how it goes.
'use strict';

const fs = require('fs');
const path = require('path');

const GOAL = 50, MOST = 8;
const ROSTER = [['Brannoc', 'paladin'], ['Liri', 'wizard'], ['Oswin', 'priest'], ['Kesta', 'rogue'], ['Dunmar', 'hunter'],
  ['Tovik', 'warrior'], ['Sefa', 'warlock'], ['Ilka', 'enchanter']];

module.exports = function openTrainees({ game, world, dataDir, newParty, join, names }) {
  const asked = path.join(dataDir, 'bots.txt'), kept = path.join(dataDir, 'trainees.json'), report = path.join(dataDir, 'bots-report.txt');
  const list = [];
  let checked = 0, saved = 0, written = 0;
  const say = line => {
    console.log(`[bots] ${line}`);
    try { fs.appendFileSync(report, `${new Date().toLocaleString()}  ${line}\r\n`); } catch (e) { console.error(e.message); }
  };
  const time = seconds => `${Math.floor(seconds / 3600)}h ${String(Math.floor(seconds / 60) % 60).padStart(2, '0')}m`;
  const read = file => { try { return fs.readFileSync(file, 'utf8'); } catch { return null; } };

  function add([name, classId], from) {
    const taken = [...names(), ...list.map(b => b.name)];
    if (!from) while (game.nameProblem(name, taken)) name += 'a';
    const party = newParty(null);
    const run = game.createLeveler(classId, GOAL, { world, group: party, name, character: from?.character });
    if (from) {
      Object.assign(run.bot, { played: from.played, deaths: from.deaths, levelAt: from.levelAt });
      run.bot.sim.resume(from.spot);
    }
    const trainee = { name: run.bot.sim.character.name, classId, sim: run.bot.sim, party, run, level: run.bot.sim.character.level };
    join(trainee);
    list.push(trainee);
    say(`${trainee.name} the ${classId} ${from ? 'carries on at' : 'starts at'} level ${trainee.level}.`);
  }
  function remove(trainee) {
    trainee.sim.leave();
    list.splice(list.indexOf(trainee), 1);
  }
  function keep() {
    fs.writeFileSync(kept, JSON.stringify(list.map(({ classId, sim, run }) => ({ classId, character: sim.character, spot: sim.spot(),
      played: run.bot.played, deaths: run.bot.deaths, levelAt: run.bot.levelAt }))));
  }
  function check() {
    const want = Math.min(MOST, parseInt(read(asked), 10) || 0);
    if (want && !game.createLeveler) return;
    if (want && !list.length) {
      let before = [];
      try { before = JSON.parse(read(kept)) || []; } catch { /* starts afresh */ }
      if (before.length) for (const from of before) add([from.character.name, from.classId], from);
      else for (const who of ROSTER.slice(0, want)) add(who);
    } else if (!want && list.length) {
      for (const trainee of [...list]) { say(`${trainee.name} stops at level ${trainee.sim.character.level}.`); remove(trainee); }
      fs.rmSync(kept, { force: true });
    }
  }

  function update(dt) {
    if ((checked += dt) > 3) { checked = 0; check(); }
    if (!list.length) return;
    for (const trainee of [...list]) {
      const { run, sim } = trainee;
      // one bot going wrong must not take the server, and everyone on it, down with it
      try { run.update(dt); } catch (e) { say(`${trainee.name} broke and was removed: ${e.stack}`); remove(trainee); continue; }
      if (sim.character.level > trainee.level) {
        trainee.level = sim.character.level;
        if (trainee.level % 5 === 0) say(`${trainee.name} reached level ${trainee.level} after ${time(run.bot.played)} (${run.bot.deaths} deaths).`);
      }
      if (run.bot.done) { say(`${trainee.name} is done: level ${sim.character.level} in ${time(run.bot.played)}. Logging off.`); remove(trainee); }
    }
    if (!list.length) { fs.rmSync(asked, { force: true }); fs.rmSync(kept, { force: true }); say('All bots are done.'); return; }
    if ((saved += dt) > 30) { saved = 0; keep(); }
    if ((written += dt) > 600) {
      written = 0;
      for (const { name, sim, run } of list) say(`${name}: level ${sim.character.level}, ${run.bot.doing}.`);
    }
  }

  return { list, update };
};
