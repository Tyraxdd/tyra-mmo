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

// The side buttons of a mouse are keys like any other: each press is passed on as a key press, so it can be bound to
// anything. (It no longer takes the browser back or forward.)
const SIDE_BUTTONS = { 3: 'mouse4', 4: 'mouse5' };
for (const type of ['mousedown', 'mouseup', 'auxclick']) addEventListener(type, e => {
  const key = SIDE_BUTTONS[e.button];
  if (!key) return;
  e.preventDefault();
  if (type === 'auxclick') return;
  (document.activeElement || document.body).dispatchEvent(new KeyboardEvent(type === 'mousedown' ? 'keydown' : 'keyup', { key, bubbles: true, cancelable: true }));
}, true);

const KEYS = (() => {
  let settings = {}, changed = () => {};
  const bound = id => settings.keys?.[id] ?? id;
  const label = (id, long) => {
    const key = bound(id);
    if (key.startsWith('mouse')) return (long ? 'Mouse ' : 'M') + key.slice(5);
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
