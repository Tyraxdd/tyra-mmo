// What the server and the players' games share: how the world is written down and read back,
// and how both sides check they are running the same version.
'use strict';

const NET_PORT = 8777;

// The files that make up a version of the game, as listed by index.html.
const buildFiles = index => ['index.html', 'style.css',
  ...[...index.matchAll(/<script src="([^"]+\.js)"/g)].map(m => m[1]).filter(f => !f.startsWith('dev/'))];

// Bookkeeping that only the server needs.
const NET_HIDDEN = new Set(['def', 'threat', 'hidBy', 'after', 'heroes', 'tauntBy', 'burnBy', 'poisonBy', 'by', 'stroll', 'strollT', 'habitT', 'mendT', 'homeX', 'homeZ', 'was', 'allIn',
  // what sub-talents keep about a cast: the server's business
  'ctx', 'hooks', 'patchZone', 'shareWith', 'wards', 'petMods', 'ambush', 'deaths']);

// The world as plain data. `ids` remembers a number for each object, so the other side can keep the
// same object from one message to the next. Monsters and players are sent as references.
function createWriter() {
  const ids = new WeakMap(), players = new WeakMap();
  let next = 1;
  const idOf = o => { let id = ids.get(o); if (!id) ids.set(o, id = next++); return id; };
  function write(v, depth = 0) {
    if (typeof v === 'number') return Number.isFinite(v) ? Math.round(v * 100) / 100 : { $inf: v > 0 ? 1 : -1 };
    if (v === null || typeof v !== 'object') return typeof v === 'function' ? undefined : v;
    if (depth > 7) return undefined;
    if (depth > 0 && v.def && v.homeX !== undefined) return { $m: v.id };
    if (v.p && typeof v.hit === 'function') return { $a: players.get(v.p) };      // a fighter, as the rules see one
    if (players.has(v)) return { $p: players.get(v) };
    if (Array.isArray(v)) return v.map(o => write(o, depth + 1));
    if (Object.prototype.toString.call(v) === '[object Set]') return [...v].map(o => write(o, depth + 1));
    if (Object.prototype.toString.call(v) === '[object Map]') return undefined;
    const out = { $u: idOf(v) };
    for (const k in v) if (!NET_HIDDEN.has(k)) { const w = write(v[k], depth + 1); if (w !== undefined) out[k] = w; }
    return out;
  }
  return {
    players,
    write,
    // the fields of one thing, not as a reference to it
    fields(o, skip) {
      const out = {};
      for (const k in o) if (!NET_HIDDEN.has(k) && !skip?.has(k)) { const w = write(o[k], 1); if (w !== undefined) out[k] = w; }
      return out;
    },
  };
}

function createReader({ monster, player }) {
  const known = new Map();      // number -> { o, seen }
  let clock = 0, sweep = 0;
  function read(v) {
    if (v === null || typeof v !== 'object') return v;
    if (Array.isArray(v)) return v.map(read);
    if (v.$inf) return v.$inf * Infinity;
    if (v.$m !== undefined) return monster(v.$m);
    if (v.$p !== undefined) return player(v.$p);
    if (v.$a !== undefined) return { p: player(v.$a) };
    let entry = v.$u && known.get(v.$u);
    if (!entry) { entry = { o: {} }; if (v.$u) known.set(v.$u, entry); }
    entry.seen = clock;
    const o = entry.o;
    for (const k of Object.keys(o)) if (!(k in v)) delete o[k];
    for (const k in v) if (k !== '$u') o[k] = read(v[k]);
    return o;
  }
  return {
    read,
    tick(dt) {
      clock += dt;
      if (clock < sweep) return;
      sweep = clock + 5;
      for (const [id, e] of known) if (clock - e.seen > 10) known.delete(id);
    },
  };
}
