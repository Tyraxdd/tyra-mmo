// The player's character slots. This is the only place the game gets characters from: when
// there is a server, these calls ask it instead (they are already async), and it owns the data.
// Testing: only who a character is (name, class, look) and its bestiary are remembered between
// refreshes. Levels, gear and talents start over.
'use strict';

const CHARACTER_SLOTS = 5;
const ROSTER_KEY = 'tyra-roster-v1';
const ID_KEY = 'tyra-player-id';

const Account = NetAccount || (() => {
  const make = ({ classId, name, look, bestiary }) => Object.assign(newCharacter(classId), { name, look, bestiary: bestiary || { kills: {}, trophies: {} } });
  const slots = Array(CHARACTER_SLOTS).fill(null);
  try {
    JSON.parse(localStorage.getItem(ROSTER_KEY) || '[]').forEach((saved, i) => {
      if (i < CHARACTER_SLOTS && saved && CLASSES[saved.classId]) slots[i] = make(saved);
    });
  } catch { /* unreadable or blocked storage: start with empty slots */ }
  const remember = () => {
    try {
      localStorage.setItem(ROSTER_KEY, JSON.stringify(slots.map(c => c && { classId: c.classId, name: c.name, look: c.look, bestiary: c.bestiary })));
    } catch { /* storage blocked: characters last until refresh */ }
  };

  // Every player has an ID others can invite them by. The server will hand these out once there is one.
  const newId = () => 'TY-' + [0, 1].map(() => Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[(Math.random() * 32) | 0]).join('')).join('-');
  let playerId = null;
  try { playerId = localStorage.getItem(ID_KEY); } catch { /* blocked storage */ }
  if (!playerId) { playerId = newId(); try { localStorage.setItem(ID_KEY, playerId); } catch { /* kept until refresh */ } }
  const names = () => slots.filter(Boolean).map(c => c.name);

  return {
    id: () => playerId,
    // why a name cannot be used, or null
    nameProblem: name => nameProblem(name, names()),
    // hunting is kept for good
    keep: remember,
    everyone: () => slots.filter(Boolean),     // for the hunting board; a server will rank all players
    async list() { return slots.slice(); },
    // A character keeps its class for good.
    async create(index, details) {
      if (!slots[index] && CLASSES[details.classId] && !nameProblem(details.name, names())) {
        slots[index] = make({ ...details, look: { ...details.look } });
        remember();
      }
      return slots[index];
    },
    async remove(index) { slots[index] = null; remember(); },
  };
})();
