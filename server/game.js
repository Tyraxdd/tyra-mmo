// Loads the game's own rules files, the same ones the browser runs, so there is one set of rules.
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');

const ROOT = path.join(__dirname, '..');
const RULES = ['data', 'mobs', 'lands', 'endlands', 'landmarks', 'zones', 'spells', 'trees', 'classtrees', 'twists', 'subkit', 'classsubs', 'classsubs2', 'looks', 'town', 'hive', 'halls', 'belfry', 'endfights', 'enddeeps', 'deeps', 'world',
  'tactics', 'bestiary', 'events', 'quests', 'tuning', 'trade', 'sim', 'bots', 'party', 'netcode'];
const NAMES = ['createSim', 'newCharacter', 'createDungeonParty', 'createWriter', 'buildFiles', 'nameProblem', 'titleName', 'tileAt', 'nearestTile',
  'CLASSES', 'DUNGEONS', 'MONSTERS', 'NPCS', 'ADVENTURERS', 'PARTY_SIZE', 'NET_PORT', 'BAR_SLOTS', 'DODGE_DISTANCE', 'HAIR_STYLES', 'HAIR_COLORS', 'EYE_COLORS', 'ACCESSORIES', 'applyTuning', 'createTrade', 'TRADE_REACH'];

const read = file => fs.readFileSync(path.join(ROOT, file), 'utf8').replace(/\r\n/g, '\n');

function loadGame() {
  // the leveling bot is a testing tool: a copy of the game without dev/ simply has none
  const extra = fs.existsSync(path.join(ROOT, 'dev', 'leveler.js')) ? ['dev/leveler'] : [];
  const source = [...RULES, ...extra].map(name => read(name + '.js')).join('\n;\n') + `\n;({ ${NAMES.join(', ')}, createLeveler: typeof createLeveler === 'function' ? createLeveler : null })`;
  const context = vm.createContext({ console, performance });
  return vm.runInContext(source, context, { filename: 'rules.js' });
}

// One number for the whole game: players must match it exactly.
function buildNumber() {
  const files = loadGame().buildFiles(read('index.html'));
  return crypto.createHash('sha256').update(files.map(f => f + '\n' + read(f)).join('\n')).digest('hex').slice(0, 16);
}

module.exports = { loadGame, buildNumber };
