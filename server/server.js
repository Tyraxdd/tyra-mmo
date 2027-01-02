// The game server. It runs the world; players' games only draw it and send button presses.
//   node server.js <data folder>      (the folder holds config.json and the saved characters)
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { createSocketServer } = require('./ws');
const { loadGame, buildNumber } = require('./game');
const { openAccounts, SLOTS } = require('./accounts');

const dataDir = path.resolve(process.argv[2] || path.join(__dirname, 'data'));
fs.mkdirSync(dataDir, { recursive: true });
const configFile = path.join(dataDir, 'config.json');

let config;
try { config = JSON.parse(fs.readFileSync(configFile, 'utf8').replace(/^\uFEFF/, '')); } catch (e) {
  if (e.code !== 'ENOENT') throw e;
  config = { password: crypto.randomBytes(6).toString('base64url') };
  fs.writeFileSync(configFile, JSON.stringify(config, null, 2));
}
if (typeof config.password !== 'string' || config.password.length < 6) throw new Error(`Set a password (the invite code) of six letters or more in ${configFile}`);

const openTrainees = require('./trainees');
const game = loadGame(), BUILD = buildNumber();
const { createSim, newCharacter, createDungeonParty, createWriter, CLASSES, DUNGEONS, PARTY_SIZE, BAR_SLOTS } = game;
const PORT = config.port || game.NET_PORT;
const TICK = 0.05, SIGHT = 85, TRAVEL = 1.4, MOST_PLAYERS = 12;

// ---- accounts ----
const accounts = openAccounts(dataDir);
function save() {
  for (const client of clients) keep(client);
  // one that cannot be written just now must not keep the others from being saved; it is tried again next time
  for (const account of accounts.all()) try { accounts.write(account); } catch (e) { console.error(`Could not save ${account.id}:`, e.message); }
}
const keep = client => { if (client.sim) client.account.slots[client.slot] = Object.assign(client.sim.character, { spot: client.sim.spot() }); };
const everyCharacter = () => accounts.all().flatMap(a => a.slots.filter(Boolean));
// ---- the world ----
const world = { members: [], drops: [], nextDropId: 1 };
const clients = new Set();
const writer = createWriter();
let nextPid = 1;

const online = () => [...clients].filter(c => c.account);
const playing = () => [...clients].filter(c => c.sim);
const tell = (client, data) => client.conn.send(JSON.stringify(data));
const note = (client, text) => client.sim && client.sim.events.push({ type: 'msg', text });

// ---- hotfixes ----
// Spell numbers from tuning.json, applied while everyone plays. Pushing that file to GitHub is enough: it is read
// from there (config.tuning: another address, or "local" to read this copy's own file), with no restart.
const TUNING_URL = 'https://raw.githubusercontent.com/Tyraxdd/tyra-mmo/main/tuning.json';
const localTuning = path.join(__dirname, '..', 'tuning.json');
let tuning = { spells: {} }, tuningText = '';
function useTuning(text) {
  const data = JSON.parse(text.replace(/^\uFEFF/, '')), spells = data.spells || {}, monsters = data.monsters || {}, now = JSON.stringify([spells, monsters]);
  const first = !tuningText;
  if (now === tuningText) return;
  const changed = game.applyTuning(data);
  tuningText = now; tuning = { spells, monsters };
  if (changed.length || !first) console.log(`Hotfix: ${changed.join(', ') || 'back to the shipped numbers'}`);
  for (const client of online()) {
    tell(client, { t: 'tune', data: tuning });
    if (!first) note(client, 'The game has been adjusted.');
  }
}
let fetched = false;
async function readTuning() {
  try {
    if (config.tuning !== 'local') {
      const answer = await fetch(config.tuning || TUNING_URL, { cache: 'no-store', signal: AbortSignal.timeout(8000) });
      if (answer.ok) { useTuning(await answer.text()); fetched = true; return; }
    }
  } catch (e) { if (!(e instanceof TypeError || e.name === 'TimeoutError')) console.error('Hotfix file not used:', e.message); }
  // GitHub cannot be reached: this copy's own file, unless a newer one has already been taken from there
  if (!fetched) try { useTuning(fs.readFileSync(localTuning, 'utf8')); } catch (e) { console.error('Hotfix file not used:', e.message); }
}

// ---- parties ----
const newParty = leader => ({ leader, humans: [leader], crew: null });
const size = party => party.humans.length + (party.crew?.bots.length || 0);
const dungeonOf = client => DUNGEONS[client.sim.area()] || null;

function crewOf(party) {
  if (!party.crew) {
    const leader = party.leader;
    party.crew = createDungeonParty(leader.sim, world, party, null, dungeonOf(leader), true,
      () => party.humans.filter(h => h !== party.leader).map(h => h.sim.character.classId));
    party.dungeon = dungeonOf(leader);
  }
  return party.crew;
}
function addBot(party, classId, name, queued) {
  const bot = crewOf(party).add(classId, name, queued);
  bot.pid = nextPid++;
  writer.players.set(bot.sim.player, bot.pid);
  return bot;
}
function disbandCrew(party) {
  if (!party.crew) return;
  for (const bot of [...party.crew.bots]) party.crew.remove(bot);
  party.crew = null;
}
// After the leader travels: friends from the queue go their own way, the others gear up for where you are.
function regroup(party) {
  const leader = party.leader, dungeon = dungeonOf(leader);
  if (party.crew && party.dungeon !== dungeon) {
    const staying = party.crew.bots.filter(b => !b.queued);
    disbandCrew(party);
    for (const bot of staying) addBot(party, bot.classId, bot.name);
  }
  party.dungeon = dungeon;
  if (dungeon && leader.wantsBots) {
    const crew = crewOf(party), before = new Set(crew.bots);
    crew.fill();
    for (const bot of crew.bots) if (!before.has(bot)) { bot.pid = nextPid++; writer.players.set(bot.sim.player, bot.pid); }
    for (const h of party.humans) note(h, `Your group: ${crew.bots.map(b => `${b.name} the ${CLASSES[b.classId].name}`).join(', ')}.`);
  }
  leader.wantsBots = false;
  party.crew?.regroupAt();
}
function leaveParty(client, quiet) {
  const party = client.party;
  if (!party || party.humans.length === 1) return;
  party.humans.splice(party.humans.indexOf(client), 1);
  if (party.leader === client) {
    disbandCrew(party);
    party.leader = party.humans[0];
  }
  for (const h of party.humans) note(h, `${client.sim.character.name} has left the party.`);
  client.party = newParty(client);
  client.sim.setGroup(client.party);
  if (!quiet) note(client, 'You left the party.');
}
function invite(client, text) {
  const t = String(text).trim().toLowerCase(), party = client.party;
  if (size(party) >= PARTY_SIZE) return note(client, 'Your party is full.');
  const other = playing().find(o => o.account.id.toLowerCase() === t || o.sim.character.name.toLowerCase() === t);
  if (other === client) return note(client, 'That is you.');
  if (other) {
    if (other.party === party) return note(client, `${other.sim.character.name} is already in your party.`);
    other.invite = { party, from: client, until: Date.now() + 30000 };
    return note(client, `Invitation sent to ${other.sim.character.name}.`);
  }
  const bot = game.ADVENTURERS.find(a => a.id.toLowerCase() === t || a.name.toLowerCase() === t);
  if (!bot) return note(client, `Nobody called "${String(text).trim()}" is online.`);
  if (crewOf(party).bots.some(b => b.name === bot.name)) return note(client, `${bot.name} is already in your party.`);
  addBot(party, bot.classId, bot.name);
  for (const h of party.humans) note(h, `${bot.name} joined the party.`);
}
function answer(client, yes) {
  const inv = client.invite;
  client.invite = null;
  if (!inv || inv.until < Date.now() || !inv.from.sim || inv.from.party !== inv.party) return;
  const name = client.sim.character.name;
  if (!yes) return note(inv.from, `${name} declined your invitation.`);
  if (size(inv.party) >= PARTY_SIZE) return note(client, 'That party is full.');
  leaveParty(client, true);
  disbandCrew(client.party);
  client.party = inv.party;
  inv.party.humans.push(client);
  client.sim.setGroup(inv.party);
  for (const h of inv.party.humans) note(h, `${name} joined the party.`);
}
function kick(client, name) {
  const party = client.party;
  if (party.leader !== client) return note(client, 'Only the party leader can remove people.');
  const bot = party.crew?.bots.find(b => b.name === name);
  if (bot) { party.crew.remove(bot); for (const h of party.humans) note(h, `${name} has left the party.`); return; }
  const other = party.humans.find(h => h !== client && h.sim.character.name === name);
  if (other) { note(other, 'You were removed from the party.'); leaveParty(other, true); }
}

// ---- trading ----
// Only between two players of one party who stand together. The rules are in trade.js.
const near = (a, b, reach) => {
  const p = a.sim.player, q = b.sim.player;
  return a.party === b.party && p.deadT <= 0 && q.deadT <= 0 && !p.travel && !q.travel && a.sim.area() === b.sim.area() && Math.hypot(p.x - q.x, p.z - q.z) <= reach;
};
function endTrade(client, why) {
  const trade = client.trade;
  if (!trade) return;
  for (const side of [trade.a, trade.b]) { side.trade = null; if (why) note(side, why); }
}
function trading(client, m) {
  const trade = client.trade, now = Date.now(), name = client.sim.character.name;
  if (m.do === 'ask') {
    const other = playing().find(o => o !== client && o.pid === m.pid);
    if (!other) return note(client, 'Bots do not trade.');
    const who = other.sim.character.name;
    if (other.party !== client.party) return note(client, `Invite ${who} to your party first.`);
    if (trade || other.trade) return note(client, `${trade ? 'You are' : who + ' is'} already trading.`);
    if (!near(client, other, game.TRADE_REACH)) return note(client, `Stand closer to ${who} to trade.`);
    other.tradeAsk = { from: client, until: now + 30000 };
    return note(client, `Trade request sent to ${who}.`);
  }
  if (m.do === 'answer') {
    const ask = client.tradeAsk;
    client.tradeAsk = null;
    if (!ask || ask.until < now || !ask.from.sim || trade || ask.from.trade) return;
    if (m.yes !== true) return note(ask.from, `${name} does not want to trade.`);
    if (!near(client, ask.from, game.TRADE_REACH)) return note(client, 'You are too far apart to trade.');
    client.trade = ask.from.trade = { a: ask.from, b: client, rules: game.createTrade([ask.from.sim, client.sim]) };
    return;
  }
  if (!trade) return;
  const n = trade.a === client ? 0 : 1, rules = trade.rules;
  if (m.do === 'cancel') return endTrade(client, `${name} cancelled the trade.`);
  if (m.do === 'item' && int(m.id, 0, 1e9)) rules.item(n, m.id);
  else if (m.do === 'coins') rules.coins(n, m.amount);
  else if (m.do === 'accept') rules.accept(n, now);
  else if (m.do === 'confirm') {
    const result = rules.confirm(n, now);
    if (result === 'done') { endTrade(client); save(); }
    else if (result) for (const side of [trade.a, trade.b]) note(side, result);
  }
}
// walking off, falling, travelling or leaving the party ends it
function watchTrades() {
  for (const client of playing()) {
    const trade = client.trade;
    if (!trade || trade.a !== client) continue;
    if (!near(trade.a, trade.b, game.TRADE_REACH + 4)) endTrade(client, 'Trade cancelled: you are no longer together.');
    else trade.rules.check();
  }
}

// ---- joining and leaving the world ----
function enter(client, slot) {
  const saved = client.account.slots[slot];
  if (!saved || client.sim) return;
  client.slot = slot;
  client.party = newParty(client);
  client.sim = createSim(saved, world, client.party);
  client.pid = nextPid++;
  client.sim.remoteControl();
  client.sim.resume(saved.spot);      // where you were when you left, or when the server went down
  Object.assign(client, { epoch: 1, allow: 1, at: { x: client.sim.player.x, z: client.sim.player.z }, said: [] });
  writer.players.set(client.sim.player, client.pid);
  Object.assign(client, { seen: new Map(), sent: {}, ticks: 0, travelT: 0, wantsBots: false, invite: null, trade: null, tradeAsk: null });
  tell(client, { t: 'joined', pid: client.pid, character: client.sim.character });
  note(client, 'Welcome to Tyra MMO. The north gate leads to the meadow.');
}
function exit(client) {
  if (!client.sim) return;
  endTrade(client, `${client.sim.character.name} left: trade cancelled.`);
  client.tradeAsk = null;
  keep(client);
  leaveParty(client, true);
  disbandCrew(client.party);
  client.sim.leave();
  client.sim = null;
  client.party = null;
}

// ---- the front door ----
const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
function cleanLook(look) {
  const sex = look?.sex === 'female' ? 'female' : 'male';
  const index = (v, list) => (int(v, 0, list.length - 1) ? v : 0);
  return {
    sex, hair: index(look?.hair, game.HAIR_STYLES[sex]), hairColor: index(look?.hairColor, game.HAIR_COLORS), eyeColor: index(look?.eyeColor, game.EYE_COLORS),
    extras: Array.isArray(look?.extras) ? game.ACCESSORIES.filter(a => look.extras.includes(a)) : [],
  };
}
function sendSlots(client) {
  tell(client, {
    t: 'slots', slots: client.account.slots,
    taken: everyCharacter().map(c => c.name),
    board: everyCharacter().map(c => ({ name: c.name, classId: c.classId, bestiary: c.bestiary })),
  });
}

// what a player may ask for, and what each argument has to be
const word = v => typeof v === 'string' && /^[\w' .-]{1,40}$/.test(v) && !['__proto__', 'constructor', 'prototype'].includes(v);
const KINDS = {
  slot: v => int(v, 0, BAR_SLOTS - 1), id: v => int(v, 0, 1e9), word, flag: v => typeof v === 'boolean',
  maybe: v => v === undefined || v === null || word(v), number: v => Number.isFinite(v) && Math.abs(v) < 1e5,
  early: v => v === undefined || v === null || typeof v === 'boolean',
  spot: v => v === undefined || v === null || (Number.isFinite(v) && Math.abs(v) < 1e5),
};
const COMMANDS = {
  cast: ['slot', 'early', 'spot', 'spot'], moveTo: ['number', 'number'], dodge: [], nextTarget: [], interact: [], enterDungeon: ['flag'],
  sit: [], jump: [], usePotion: ['word'], upgradePotion: ['word'], learn: ['word'], unlearn: ['word'], train: ['word'], chooseSub: ['word', 'word'], resetTalents: ['maybe'], addAttr: ['word', 'number'], resetAttrs: [],
  swapSlots: ['slot', 'slot'], placeSkill: ['slot', 'word'], clearSlot: ['slot'], equip: ['id', 'maybe'], arrange: ['id', 'number'], unequip: ['word'], discard: ['id'],
  salvage: ['id'], upgrade: ['id'], pickup: ['maybe'], deposit: ['id'], withdraw: ['id'], togglePet: [], setCompanion: ['word'], setFilter: ['word', 'word'], setTitle: ['maybe'], teleport: ['word'], exitDungeon: [],
};
function command(client, name, args) {
  const sim = client.sim, p = sim.player;
  if (name === 'dodge') {
    const could = !p.dash;
    sim.dodge();
    if (could && p.dash) client.allow += game.DODGE_DISTANCE + 0.5;     // room for the leap
    return;
  }
  if (name === 'setTarget') return sim.setTarget(sim.monsters[args[0]] || null);
  if (name === 'answer') return word(args[0]) && sim.log.answer(args[0]);
  if (name === 'skip') return word(args[0]) && sim.log.skip(args[0]);
  if (!Object.prototype.hasOwnProperty.call(COMMANDS, name)) return;
  const kinds = COMMANDS[name];
  let given = args.slice(0, kinds.length);
  if (name === 'pickup') given = int(args[0], 0, 1e9) ? [args[0]] : [];
  else if (!kinds.every((kind, i) => KINDS[kind](given[i]))) return;
  sim[name](...given.map(v => (v === null ? undefined : v)));
}

const strike = client => strikes.set(client.conn.address, (strikes.get(client.conn.address) || 0) + 1);

// Before anything else: register or sign in (which gives a session), then join with that session.
function signIn(client, m) {
  if (m.t === 'key') return tell(client, { t: 'key', ...accounts.key });
  // asked by a game that lost us, to see whether it has to update before it comes back
  if (m.t === 'version') return tell(client, { t: 'version', build: BUILD });
  if (m.t === 'logout') { accounts.forget(m.session); return client.conn.close(); }
  if (m.t === 'register' || m.t === 'login') {
    let given;
    try { given = accounts.open(m.secret); } catch { strike(client); return client.conn.close(); }
    if (m.t === 'register') {
      const a = Buffer.from(given.invite), b = Buffer.from(config.password);
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) { strike(client); return refuse(client, 'Wrong invite code.'); }
    }
    const { account, session, why } = m.t === 'register' ? accounts.register(given.email, given.password) : accounts.login(given.email, given.password);
    if (why) { strike(client); return refuse(client, why); }
    console.log(`${m.t === 'register' ? 'New account' : 'Sign in'}: ${account.id}`);
    return tell(client, { t: 'session', session, email: account.email });
  }
  if (m.t !== 'hello') return client.conn.close();
  const account = accounts.resume(m.session);
  if (!account) return refuse(client, 'Please sign in again.', 'session');
  if (m.build !== BUILD) return refuse(client, 'Your game is a different version from the server. Update the game, then try again.', 'version');
  for (const other of online()) if (other.account === account) { exit(other); save(); other.account = null; other.conn.close(); }
  if (online().length >= MOST_PLAYERS) return refuse(client, 'The server is full.');
  client.account = account;
  tell(client, { t: 'welcome', id: account.id });
  tell(client, { t: 'tune', data: tuning });
  sendSlots(client);
}

// Where your game says you walked to. Believed if you could have got there at your speed and nothing is in the way.
function walked(client, m) {
  const sim = client.sim, p = sim.player;
  if (m.e !== client.epoch || p.deadT > 0 || p.travel) return;       // sent before the server moved you
  if (![m.x, m.z, m.dx, m.dz, m.face].every(Number.isFinite)) return;
  const long = Math.hypot(m.dx, m.dz);
  sim.setDir(long > 0.01 ? { x: m.dx / long, z: m.dz / long } : null);
  if (p.dest) return;                                    // the server is walking you
  const far = Math.hypot(m.x - p.x, m.z - p.z);
  if (far > client.allow + 0.6) { client.epoch++; return; }
  client.allow = Math.max(0, client.allow - far);
  sim.carry(m.x, m.z);
  p.face = m.face;
  client.walkedAt = Date.now();
  if (Math.hypot(p.x - m.x, p.z - m.z) > 0.6) client.epoch++;
  client.at = { x: p.x, z: p.z };
}

// What players say to each other.
function chat(client, channel, text) {
  const words = String(text).replace(/[\u0000-\u001f\u007f\u2028\u2029]/g, ' ').trim().slice(0, 160);
  if (!words || !['say', 'party', 'world'].includes(channel)) return;
  const now = Date.now();
  client.said = client.said.filter(t => now - t < 5000);
  if (client.said.length >= 5) return note(client, 'You are talking too fast.');
  client.said.push(now);
  const me = client.sim.player, area = client.sim.area();
  const hears = o => channel === 'world' ? true : channel === 'party' ? o.party === client.party
    : o.sim.area() === area && Math.hypot(o.sim.player.x - me.x, o.sim.player.z - me.z) < SIGHT;
  for (const o of playing()) if (hears(o)) tell(o, { t: 'chat', channel, from: client.sim.character.name, text: words });
}

function receive(client, text) {
  const m = JSON.parse(text);
  if (!client.account) return signIn(client, m);
  if (m.t === 'ping') {
    client.rtt = Number.isFinite(m.rtt) ? Math.min(1000, Math.max(0, m.rtt)) : 0;
    return tell(client, { t: 'pong', c: m.c, s: Date.now() });
  }
  const slot = int(m.slot, 0, SLOTS - 1) ? m.slot : null;
  if (m.t === 'create') {
    const name = String(m.name || '').trim();
    const ok = slot !== null && !client.account.slots[slot] && Object.prototype.hasOwnProperty.call(CLASSES, m.classId) && !game.nameProblem(name, [...everyCharacter().map(c => c.name), ...trainees.list.map(b => b.name)]);
    if (ok) {
      client.account.slots[slot] = Object.assign(newCharacter(m.classId), { name, look: cleanLook(m.look), bestiary: { kills: {}, trophies: {} } });
      save();
    }
    sendSlots(client);
  } else if (m.t === 'delete') {
    if (slot !== null && !client.sim) { client.account.slots[slot] = null; save(); }
    sendSlots(client);
  } else if (m.t === 'play') { if (slot !== null) enter(client, slot); }
  else if (m.t === 'select') { exit(client); save(); sendSlots(client); }
  else if (!client.sim) return;
  else if (m.t === 'pos') walked(client, m);
  else if (m.t === 'chat') chat(client, m.channel, m.text);
  else if (m.t === 'cmd' && typeof m.n === 'string' && Array.isArray(m.a)) command(client, m.n, m.a);
  else if (m.t === 'invite') invite(client, String(m.who).slice(0, 24));
  else if (m.t === 'answer') answer(client, !!m.yes);
  else if (m.t === 'kick') kick(client, String(m.who).slice(0, 24));
  else if (m.t === 'leave') leaveParty(client);
  else if (m.t === 'trade' && client.sim) trading(client, m);
}

const strikes = new Map();      // failed sign-ins by address
setInterval(() => strikes.clear(), 10 * 60 * 1000);
function refuse(client, why, what) {
  tell(client, { t: 'refused', why, what });
  setTimeout(() => client.conn.close(), 200);
}

const server = createSocketServer(conn => {
  if ((strikes.get(conn.address) || 0) >= 8 || clients.size >= MOST_PLAYERS * 3) return conn.close();
  const client = { conn, budget: 200 };
  clients.add(client);
  setTimeout(() => { if (!client.account) conn.close(); }, 10000);
  conn.onMessage = text => {
    if (--client.budget < 0) return;          // far more button presses than a person can make
    try { receive(client, text); } catch (e) { console.error('Bad message:', e.message); }
  };
  conn.onClose = () => {
    try { exit(client); } catch (e) { console.error(e); }
    clients.delete(client);
    if (client.account) save();
  };
});

// ---- the heartbeat ----
const PRIVATE = new Set(['msg', 'saved', 'open', 'travel', 'banner', 'queue', 'unparty', 'steep', 'summons']);
// TESTING ONLY: bots that level new characters beside the players, while data/bots.txt asks for them.
const trainees = openTrainees({ game, world, dataDir, newParty, join: bot => { bot.pid = nextPid++; writer.players.set(bot.sim.player, bot.pid); },
  names: () => everyCharacter().map(c => c.name) });
const areaOfPoint = at => (game.tileAt(at.x, at.z) || game.nearestTile(at.x, at.z)).id;

// Who hears of what happened: your own things go to you, what can be seen goes to everyone near.
function shareEvents(outbox) {
  const fighters = [];
  for (const client of playing()) fighters.push({ sim: client.sim, client, pid: client.pid });
  for (const client of playing()) if (client.party.leader === client) for (const bot of client.party.crew?.bots || []) fighters.push({ sim: bot.sim, pid: bot.pid });
  for (const bot of trainees.list) fighters.push({ sim: bot.sim, pid: bot.pid });
  for (const from of fighters) {
    for (const ev of from.sim.events.splice(0)) {
      if (PRIVATE.has(ev.type)) {
        const client = from.client;
        if (!client) continue;
        // through a way home: a party of one with bots goes back to being one (friends keep theirs)
        if (ev.type === 'unparty') { client.wantsBots = false; if (client.party.humans.length === 1) disbandCrew(client.party); continue; }
        if (ev.type === 'travel') client.travelT = TRAVEL;
        if (ev.type === 'queue') client.wantsBots = ev.bots;
        outbox.get(client).push({ e: writer.write(ev), now: 1 });
        continue;
      }
      const at = ev.x !== undefined ? ev : ev.to?.x !== undefined ? ev.to : ev.from?.x !== undefined ? ev.from : from.sim.player;
      const area = areaOfPoint(at), data = writer.write(ev);
      for (const client of playing()) {
        if (client.sim.area() !== area) continue;
        const ally = from.client !== client && from.sim.area() === area;
        // what you did yourself is shown at once; what others did waits its turn on the shared clock
        outbox.get(client).push(ally ? { e: data, from: from.pid } : from.client === client ? { e: data, now: 1 } : { e: data });
      }
    }
  }
}

const HIDDEN_MONSTER = new Set(['type', 'level', 'area', 'fullHp', 'champion', 'zone', 'pack', 'boss', 'summon', 'ranged', 'event', 'tough', 'dmg', 'elite', 'crew']);
function monstersFor(client) {
  const { sim, seen } = client, p = sim.player, here = sim.area(), changed = [], gone = [];
  for (const m of sim.monsters) {
    const near = m.area === here && m.deadT !== Infinity && Math.abs(m.x - p.x) < SIGHT && Math.abs(m.z - p.z) < SIGHT;
    if (!near) { if (seen.delete(m.id)) gone.push(m.id); continue; }
    const data = writer.fields(m, HIDDEN_MONSTER);
    data.deadT = m.deadT > 0 ? 1 : 0;
    data.attackT = m.attackT > 0 ? Math.round(m.attackT * 10) / 10 : 0;
    const text = JSON.stringify(data);
    if (seen.get(m.id) !== text) { seen.set(m.id, text); changed.push(data); }
  }
  return [changed, gone];
}

// Only send the parts that have changed since last time.
function fresh(client, key, value) {
  const text = JSON.stringify(value);
  if (client.sent[key] === text) return undefined;
  client.sent[key] = text;
  return value;
}

// Steps arrive whenever the network brings them; a walking player is placed where they are at the stamped moment.
function placed(other, fields) {
  const p = other.sim.player, walker = other.client;
  if (!walker || !p.dir) return fields;
  const ahead = Math.max(-0.06, Math.min(0.07, (stamp - walker.walkedAt) / 1000)) * other.sim.runSpeed();
  fields.x = Math.round((p.x + p.dir.x * ahead) * 100) / 100;
  fields.z = Math.round((p.z + p.dir.z * ahead) * 100) / 100;
  return fields;
}

function snapshot(client, events) {
  const { sim, party } = client, area = sim.area(), p = sim.player;
  const [m, gone] = monstersFor(client);
  const bots = playing().flatMap(c => (c.party.leader === c ? (c.party.crew?.bots || []).map(b => ({ bot: b, party: c.party })) : []));
  bots.push(...trainees.list.map(bot => ({ bot, party: bot.party })));
  const others = [
    ...playing().filter(o => o !== client).map(o => ({ pid: o.pid, sim: o.sim, client: o, name: o.sim.character.name, classId: o.sim.character.classId, party: o.party })),
    ...bots.map(({ bot, party }) => ({ pid: bot.pid, sim: bot.sim, name: bot.name, classId: bot.classId, party })),
  ].filter(o => o.party === party || o.sim.area() === area);
  const data = {
    t: 's', at: stamp, wait: shared(), mv: client.epoch, p: writer.fields(p), cds: sim.potionCds, m, gone,
    d: writer.write(sim.drops.filter(d => (d.owner === undefined || d.owner === party) && (d.only === undefined || d.only === sim.character.name) && (Math.abs(d.x - p.x) < SIGHT && Math.abs(d.z - p.z) < SIGHT || (d.item?.rarity === 'epic' || d.item?.rarity === 'legendary') && Math.abs(d.x - p.x) < 340 && Math.abs(d.z - p.z) < 340)).map(d => ({ id: d.id, x: d.x, z: d.z, item: d.item }))),
    z: writer.write(sim.zones), o: writer.write(sim.orbs), h: writer.write(sim.hazards),
    ev: events,
    others: others.map(o => ({ pid: o.pid, p: placed(o, writer.fields(o.sim.player)), maxHp: o.sim.stats().maxHp, z: writer.write(o.sim.zones), o: writer.write(o.sim.orbs) })),
    // things that change rarely
    bounty: fresh(client, 'bounty', sim.bounty()),
    events: fresh(client, 'events', sim.allEvents().map(({ kind, zone, x, z, title, boss }) => ({ kind, zone, x, z, title, boss }))),
    event: fresh(client, 'event', sim.event() ? (({ kind, zone, x, z, title, boss }) => ({ kind, zone, x, z, title, boss }))(sim.event()) : null),
    who: fresh(client, 'who', others.map(o => ({ pid: o.pid, name: o.name, classId: o.classId, mate: o.party === party, equip: o.sim.character.equip, look: o.sim.character.look }))),
    party: fresh(client, 'party', {
      leader: party.leader === client,
      members: [
        ...party.humans.filter(h => h !== client).map(h => ({ pid: h.pid, name: h.sim.character.name, classId: h.sim.character.classId, bot: false })),
        ...(party.crew?.bots || []).map(b => ({ pid: b.pid, name: b.name, classId: b.classId, bot: true, queued: !!b.queued })),
      ],
      invite: client.invite && client.invite.until > Date.now() ? client.invite.from.sim?.character.name : null,
      online: playing().filter(o => o !== client && o.party !== party).map(o => ({ name: o.sim.character.name, classId: o.sim.character.classId, id: o.account.id })),
    }),
    trade: fresh(client, 'trade', client.trade ? client.trade.rules.view(client.trade.a === client ? 0 : 1, Date.now()) : null),
    asked: fresh(client, 'asked', client.tradeAsk && client.tradeAsk.until > Date.now() ? client.tradeAsk.from.sim?.character.name ?? null : null),
  };
  if (client.ticks++ % 4 === 0 || events.some(e => e.e.type === 'saved')) data.c = fresh(client, 'c', sim.character);
  return data;
}

let last = Date.now(), owed = 0, stamp = Date.now();
// How far behind the server everybody draws the world: the same for all, so that all see the same moment.
const shared = () => Math.round(Math.min(300, Math.max(120, ...playing().map(c => (c.rtt || 0) / 2 + 80))));
function step(dt) {
  watchTrades();
  for (const client of playing()) client.sim.update(dt);
  for (const client of playing()) if (client.party.leader === client) client.party.crew?.update(dt);
  trainees.update(dt);
  for (const client of playing()) {
    if (client.travelT <= 0 || (client.travelT -= dt) > 0) continue;
    client.sim.arrive();
    client.sent = {};       // what you saw before is taken off your screen as you leave it behind
    if (client.party.leader === client) regroup(client.party);
  }
  // if anything but your own steps moved you (a leap, a knock back, a gate), your game is told to follow
  for (const client of playing()) {
    const p = client.sim.player, speed = client.sim.paceSpeed();
    client.allow = Math.min(client.allow + speed * dt * 1.25, Math.max(client.allow, speed * 0.6));
    if (Math.hypot(p.x - client.at.x, p.z - client.at.z) > 0.005) { client.epoch++; client.at = { x: p.x, z: p.z }; }
  }
}
setInterval(() => {
  try {
    const now = Date.now();
    owed = Math.min(owed + (now - last) / 1000, 0.25);
    last = now;
    let stepped = false;
    for (; owed >= TICK; owed -= TICK) { step(TICK); stepped = true; }
    if (!stepped) return;
    stamp = now - owed * 1000;       // the moment the world has been worked out up to
    const outbox = new Map(playing().map(c => [c, []]));
    shareEvents(outbox);
    for (const client of playing()) tell(client, snapshot(client, outbox.get(client)));
  } catch (e) { console.error(e); }
}, TICK * 1000 / 2);
setInterval(() => { for (const client of clients) client.budget = Math.min(200, client.budget + 90); }, 1000);
// Saved when someone leaves, every few seconds for the ends nothing warns of (power, Windows shutting down, a killed
// program; only what changed is written), and when the server is stopped, its window closed or it crashes.
setInterval(save, 5000);
for (const signal of ['SIGINT', 'SIGTERM', 'SIGBREAK', 'SIGHUP']) process.on(signal, () => { save(); console.log('Saved. Closing.'); process.exit(0); });
process.on('uncaughtException', e => { console.error(e); save(); process.exit(1); });

readTuning();
setInterval(readTuning, config.tuning === 'local' ? 5000 : 60000);
server.listen(PORT, () => {
  console.log(`Tyra MMO server, version ${BUILD}`);
  console.log(`Listening on port ${PORT}. Invite code for new accounts: ${config.password}`);
  console.log(`Accounts and characters are saved in ${accounts.folder}`);
});
