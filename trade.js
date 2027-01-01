// Trading between two players: each puts up items and coins, both accept, and then both confirm what they
// see. Nothing moves until the second round, and any change to either offer starts the rounds again.
// Rules only, no graphics: the server runs this, players' games only show it.
'use strict';

const TRADE_REACH = 12;        // how near you stand to start one
const TRADE_ITEMS = 8;         // the most each side puts up at once
const TRADE_LOOK = 2000;       // milliseconds to look over the locked offers before confirming

// `sims` are the two traders. Every action names the side (0 or 1) that took it.
function createTrade(sims) {
  const sides = sims.map(sim => ({ sim, items: [], coins: 0, ready: false, sure: false }));
  let lockedAt = 0;
  const unlock = () => { lockedAt = 0; for (const s of sides) s.ready = s.sure = false; };
  const held = (side, id) => side.sim.character.bag.find(it => it.id === id);
  // what was sold, worn, broken down or spent since it was put up is no longer on the table
  function check() {
    for (const side of sides) {
      const items = side.items.filter(id => held(side, id)), coins = Math.min(side.coins, side.sim.character.coins || 0);
      if (items.length === side.items.length && coins === side.coins) continue;
      Object.assign(side, { items, coins });
      unlock();
    }
  }
  // Put an item up, or take it back.
  function item(n, id) {
    const side = sides[n], at = side.items.indexOf(id);
    if (at >= 0) side.items.splice(at, 1);
    else if (held(side, id) && side.items.length < TRADE_ITEMS) side.items.push(id);
    else return;
    unlock();
  }
  function coins(n, amount) {
    const side = sides[n];
    if (!Number.isInteger(amount) || amount < 0) return;
    const offered = Math.min(amount, side.sim.character.coins || 0);
    if (offered === side.coins) return;
    side.coins = offered;
    unlock();
  }
  // The first round: "this is what I agree to".
  function accept(n, now) {
    check();
    sides[n].ready = true;
    if (sides.every(s => s.ready) && !lockedAt) lockedAt = now;
  }
  // The second. Returns null while waiting, 'done' once the trade has happened, or why it could not.
  function confirm(n, now) {
    check();
    if (!lockedAt || now - lockedAt < TRADE_LOOK) return null;
    sides[n].sure = true;
    if (!sides.every(s => s.sure)) return null;
    const full = sides.find((s, i) => s.sim.character.bag.length - s.items.length + sides[1 - i].items.length > BAG_SIZE);
    if (full) { unlock(); return `${full.sim.character.name}'s bag has no room for that.`; }
    const moving = sides.map(s => s.items.map(id => held(s, id)));
    sides.forEach((s, i) => { const c = s.sim.character; c.bag = c.bag.filter(it => !moving[i].includes(it)); });
    sides.forEach((s, i) => {
      const c = s.sim.character, other = sides[1 - i];
      for (const it of moving[1 - i]) c.bag.push({ ...it, id: c.nextItemId++ });
      c.coins = (c.coins || 0) - s.coins + other.coins;
    });
    for (const s of sides) s.sim.events.push({ type: 'msg', text: 'Trade complete.' }, { type: 'saved' });
    return 'done';
  }
  // What one side's window shows.
  function view(n, now) {
    const show = s => ({ name: s.sim.character.name, items: s.items.map(id => held(s, id)).filter(Boolean), coins: s.coins, ready: s.ready, sure: s.sure });
    return { you: show(sides[n]), them: show(sides[1 - n]), locked: !!lockedAt, open: !!lockedAt && now - lockedAt >= TRADE_LOOK };
  }
  return { sides, check, item, coins, accept, confirm, view };
}
