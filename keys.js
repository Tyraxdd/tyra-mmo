// Which key does what. The game is written against each action's usual key; a re-bound key is turned back into
// that one as it is pressed, so nothing else needs to know. Saved with the rest of the settings, on this computer.
'use strict';

const KEY_ACTIONS = [
  ['w', 'Walk forward'], ['s', 'Walk back'], ['a', 'Turn or step left'], ['d', 'Turn or step right'],
  [' ', 'Jump'], ['shift', 'Dodge'], ['tab', 'Next target'],
  ...Array.from({ length: 8 }, (_, i) => [String(i + 1), `Spell ${i + 1}`]),
  ['f', 'Pick up / talk'], ['q', 'Health potion'], ['e', 'Mana potion'], ['x', 'Sit'], ['z', 'Draw / put away staff'],
  ['t', 'Talents'], ['n', 'Spell book'], ['i', 'Bag and gear'], ['m', 'World map'], ['l', 'Quest log'], ['j', 'Bestiary'], ['k', 'Damage meter'], ['p', 'Party'],
];
// these always mean what they mean
const FIXED_KEYS = ['escape', 'enter', 'alt', 'control', 'meta', 'capslock', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'];

const KEYS = (() => {
  let settings = {}, changed = () => {};
  const bound = id => settings.keys?.[id] ?? id;
  const label = id => {
    const key = bound(id);
    return key === ' ' ? 'Space' : key === 'tab' ? 'Tab' : key.length === 1 ? key.toUpperCase() : key[0].toUpperCase() + key.slice(1);
  };
  return {
    use(own, save) { settings = own; changed = save; },
    onChange: null,          // the screen redraws its key labels
    bound, label,
    // The usual key of whatever `pressed` is bound to; null for a usual key whose action has moved elsewhere.
    read(pressed) {
      const action = KEY_ACTIONS.find(([id]) => bound(id) === pressed);
      if (action) return action[0];
      return KEY_ACTIONS.some(([id]) => id === pressed) ? null : pressed;
    },
    // A key already in use is swapped with the one it replaces, so nothing is left without a key.
    set(id, key) {
      if (FIXED_KEYS.includes(key)) return false;
      const other = KEY_ACTIONS.find(([o]) => o !== id && bound(o) === key), keys = settings.keys ||= {};
      if (other) keys[other[0]] = bound(id);
      keys[id] = key;
      changed();
      this.onChange?.();
      return true;
    },
    reset() { delete settings.keys; changed(); this.onChange?.(); },
  };
})();
