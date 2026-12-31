// The player's character slots. This is the only place the game gets characters from: when
// there is a server, these calls ask it instead (they are already async), and it owns the data.
// Testing: only who a character is (name, class, look) is remembered between refreshes.
// Levels, gear and talents start over.
'use strict';

const CHARACTER_SLOTS = 5;
const ROSTER_KEY = 'tyra-roster-v1';

const Account = (() => {
  const make = ({ classId, name, look }) => Object.assign(newCharacter(classId), { name, look });
  const slots = Array(CHARACTER_SLOTS).fill(null);
  try {
    JSON.parse(localStorage.getItem(ROSTER_KEY) || '[]').forEach((saved, i) => {
      if (i < CHARACTER_SLOTS && saved && CLASSES[saved.classId]) slots[i] = make(saved);
    });
  } catch { /* unreadable or blocked storage: start with empty slots */ }
  const remember = () => {
    try {
      localStorage.setItem(ROSTER_KEY, JSON.stringify(slots.map(c => c && { classId: c.classId, name: c.name, look: c.look })));
    } catch { /* storage blocked: characters last until refresh */ }
  };

  return {
    async list() { return slots.slice(); },
    // A character keeps its class for good.
    async create(index, details) {
      if (!slots[index] && CLASSES[details.classId]) {
        slots[index] = make({ ...details, look: { ...details.look } });
        remember();
      }
      return slots[index];
    },
    async remove(index) { slots[index] = null; remember(); },
  };
})();
