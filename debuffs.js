// The small marks on an enemy that show what is working on it: on its name plate and on the target frame.
'use strict';

// [the monster's timer, name, colour, shape (16x16)]
const DEBUFFS = [
  ['burnT', 'Burning', '#ff8a2a', '<path d="M8 1.5c.6 2.8 4.5 4.6 4.5 8.4a4.5 4.6 0 0 1-9 0c0-1.8.9-3 1.9-3.9.1 1.3.7 2 1.5 2.3C6.3 5.7 6.9 3.3 8 1.5z"/>'],
  ['poisonT', 'Poisoned', '#7ddc4a', '<path d="M8 1.5c2 3.3 4.6 5.8 4.6 8.6a4.6 4.4 0 0 1-9.2 0C3.4 7.3 6 4.8 8 1.5z"/>'],
  ['bleedT', 'Bleeding', '#ff4a5a', '<path d="M5 2c1.3 2.2 3 3.900 3 5.800a3 2.900 0 0 1-6 0C2 5.900 3.7 4.2 5 2zm6 5c1 1.700 2.4 3 2.400 4.600a2.400 2.300 0 0 1-4.8 0C8.600 10 10 8.700 11 7z"/>'],
  ['sunderT', 'Takes more damage', '#ffb84a', '<path d="M8 1 14 3.500v4C14 11.500 11 14 8 15 5 14 2 11.500 2 7.500v-4zM9 3 6 8h2.500L7 13l4-6H8.500z" fill-rule="evenodd"/>'],
  ['blindT', 'Blinded', '#d8d8e8', '<path d="M1.500 8S4 3.500 8 3.500 14.500 8 14.500 8 12 12.500 8 12.500 1.500 8 1.500 8zM2.500 14l11-12" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>'],
  ['rootT', 'Rooted', '#b08a4a', '<path d="M8 1v8M8 9 3 15M8 9l5 6M8 9v6M8 6 4 3M8 5l4-2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>'],
  ['freezeT', 'Frozen or stunned', '#9fe4ff', '<path d="M8 1v14M2 4.5l12 7M14 4.5l-12 7M6.3 2.3 8 4l1.7-1.7M6.3 13.7 8 12l1.7 1.7" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>'],
  ['markT', 'Marked: takes 15% more damage', '#ff5fb0', '<path d="M8 1v4M8 11v4M1 8h4M11 8h4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="8" cy="8" r="4.5" fill="none" stroke="currentColor" stroke-width="1.8"/>'],
  ['slowT', 'Slowed', '#b7a6ff', '<path d="M3 3.5 8 8l5-4.5M3 8.5 8 13l5-4.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>'],
];

const longest = new WeakMap();    // monster -> { timer: the most it has had on it }, so the ring can run down
function showDebuffs(box, m) {
  const most = longest.get(m) || {};
  longest.set(m, most);
  const on = m.deadT > 0 ? [] : DEBUFFS.filter(([key]) => m[key] > 0);
  const names = on.map(d => d[0]).join();
  if (box.dataset.on !== names) {
    box.dataset.on = names;
    box.innerHTML = on.map(([, name, color, shape]) =>
      `<i title="${name}" style="color:${color}"><svg viewBox="0 0 16 16" fill="currentColor">${shape}</svg></i>`).join('');
  }
  box.closest('.plate, #target')?.classList.toggle('poisoned', on.some(d => d[0] === 'poisonT'));     // its health turns green
  on.forEach(([key], i) => {
    const stacks = key === 'poisonT' ? m.poisonStacks : key === 'bleedT' ? m.bleedStacks : 0, icon = box.children[i];
    if (stacks > 1) icon.dataset.stacks = stacks + 'x'; else delete icon.dataset.stacks;
    if (!(most[key] >= m[key])) most[key] = m[key];
    box.children[i].style.setProperty('--left', Math.round(100 * m[key] / most[key]) + '%');
  });
  for (const [key] of DEBUFFS) if (!(m[key] > 0)) delete most[key];
}
