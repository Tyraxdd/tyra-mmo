// Moving the interface about: drag any window or piece of the HUD by a part of it that is not a button.
// Where you put things is kept for each character.
'use strict';

const MOVABLE = ['me', 'minion', 'target', 'topright', 'quest', 'bottom', 'menu', 'log', 'chat', 'meter', 'allies',
  'talents', 'spells', 'bag', 'map', 'gamemenu', 'settings', 'trainer', 'stash', 'talk', 'quests', 'bestiary', 'party', 'trade', 'summons'];
// things that are pressed, typed in or dragged for themselves
const NOT_A_HANDLE = 'button, input, select, textarea, a, [draggable="true"], #mapCanvas, #minimap, .grid, .questrow, .code';

function createMovable(settings, save) {
  const sheet = document.head.appendChild(document.createElement('style'));
  let who = '', spots = {}, drag = null, moved = false;
  const write = () => {
    sheet.textContent = Object.entries(spots).map(([id, s]) => `#${id}${id === 'bag' ? ', #statsheet' : ''} { translate: ${s.x}px ${s.y}px; }`).join('\n');
  };
  const keep = () => {
    settings.layout = { ...settings.layout, [who]: spots };
    save();
  };

  document.addEventListener('pointerdown', e => {
    moved = false;
    if (e.button !== 0 || e.target.closest(NOT_A_HANDLE)) return;
    const el = e.target.closest(MOVABLE.map(id => '#' + id).join(','));
    // a press on a scrollbar scrolls
    if (!el || (e.target.scrollHeight > e.target.clientHeight && e.offsetX >= e.target.clientWidth)) return;
    const was = spots[el.id] || { x: 0, y: 0 }, rect = el.getBoundingClientRect();
    // the pieces are scaled with the interface size: see how far one step of theirs goes on screen
    spots[el.id] = { x: was.x + 100, y: was.y };
    write();
    const step = (el.getBoundingClientRect().left - rect.left) / 100 || 1;
    spots[el.id] = was;
    write();
    drag = { el, was, rect, step, x: e.clientX, y: e.clientY };
  });
  addEventListener('pointermove', e => {
    if (!drag) return;
    let dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!moved && Math.hypot(dx, dy) < 4) return;      // still a click
    moved = true;
    e.preventDefault();
    const { rect, was, step, el } = drag;
    // it stays on the screen
    dx = Math.max(-rect.left, Math.min(innerWidth - rect.right, dx));
    dy = Math.max(-rect.top, Math.min(innerHeight - rect.bottom, dy));
    spots[el.id] = { x: Math.round(was.x + dx / step), y: Math.round(was.y + dy / step) };
    write();
  });
  const drop = () => {
    if (drag && moved) keep();
    drag = null;
  };
  addEventListener('pointerup', drop);
  addEventListener('pointercancel', drop);
  // letting go after a drag is not a click on whatever is under the pointer
  addEventListener('click', e => { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } }, true);

  return {
    // called with the name of whoever is playing: their own places come back
    use(name) {
      if (name === who) return;
      who = name;
      spots = { ...(settings.layout?.[name] || {}) };
      write();
    },
    reset() {
      spots = {};
      write();
      keep();
    },
  };
}
