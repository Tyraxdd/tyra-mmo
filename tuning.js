// Hotfixes: spell numbers changed while the game is running, read from tuning.json. Only numbers, only these
// ones, never code. Rules only, no graphics.
'use strict';

const TUNABLE = {
  // on the spell itself
  base: 100, perRank: 100, cd: 600, range: 40, radius: 20, hitRadius: 20, zone: 60, every: 30,
  slow: 30, freeze: 30, poison: 10, share: 20, leech: 5,
  // kept in tables of their own
  cost: 1000, cast: 30,
};
const untuned = [];      // puts back what the last hotfix changed

// `data` is { spells: { spellId: { cd: 8, base: 1.4 } }, monsters: { hp: 1.5 } }. A number left out goes back to what the game ships with.
// Returns what is now different, as lines of text.
function applyTuning(data) {
  while (untuned.length) untuned.pop()();
  const changed = [];
  const set = (holder, key, value, name) => {
    const had = Object.prototype.hasOwnProperty.call(holder, key), was = holder[key];
    if (was === value) return;
    holder[key] = value;
    untuned.push(() => { if (had) holder[key] = was; else delete holder[key]; });
    changed.push(`${name} ${was ?? 0} -> ${value}`);
  };
  const hp = data?.monsters?.hp;
  if (Number.isFinite(hp) && hp >= 0.1 && hp <= 10) set(MOB_RATE, 'hp', hp, 'monster hp');
  for (const [id, values] of Object.entries(data?.spells || {})) {
    const skills = Object.values(CLASSES).flatMap(cls => cls.skills).filter(sk => sk.id === id);
    if (!skills.length) continue;
    for (const [key, value] of Object.entries(values || {})) {
      if (!Object.prototype.hasOwnProperty.call(TUNABLE, key) || !Number.isFinite(value) || value < 0 || value > TUNABLE[key]) continue;
      if (key === 'every' && value < 0.1) continue;
      if (key === 'cost') set(MANA_COST, id, value, `${id} cost`);
      else if (key === 'cast') set(CAST_TIME, id, value, `${id} cast`);
      else for (const sk of skills) set(sk, key, value, `${id} ${key}`);
    }
  }
  return changed;
}
