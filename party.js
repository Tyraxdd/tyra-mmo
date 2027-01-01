// Parties: who can be invited, the invitations, and who is with you. Rules only, no graphics.
// Until there is a server nobody else is really online, so the people you can invite are bot adventurers.
// The server will answer the same calls with real players.
'use strict';

const PARTY_SIZE = 4;
// Adventurers looking for a group. Names are theirs alone: no character may take one.
const ADVENTURERS = [
  ['Bram', 'paladin'], ['Elin', 'priest'], ['Ash', 'enchanter'], ['Joss', 'wizard'], ['Nyx', 'rogue'], ['Fenn', 'hunter'],
  ['Vesper', 'warlock'], ['Korga', 'warrior'], ['Orrin', 'paladin'], ['Maren', 'priest'], ['Sable', 'rogue'], ['Tamsin', 'wizard'],
].map(([name, classId], n) => ({ name, classId, id: 'BOT-' + String(1001 + n * 137), bot: true }));

// Why a name cannot be had, or null if it can. `taken` are the names already in use.
function nameProblem(name, taken = []) {
  const plain = name.trim().toLowerCase();
  if (!/^[a-z][a-z '-]{1,15}$/.test(plain)) return '2 to 16 letters.';
  const used = [...taken, ...ADVENTURERS.map(a => a.name), ...NPCS.map(n => n.name)];
  return used.some(other => other.toLowerCase() === plain) ? 'That name is taken.' : null;
}

// `crew` is the group of bots that fights beside `leader`; `say` tells the player what happened.
function createPartyBook(crew, say) {
  const pending = [];     // { who, t }
  const find = text => {
    const t = text.trim().toLowerCase();
    return ADVENTURERS.find(a => a.id.toLowerCase() === t || a.name.toLowerCase() === t) || null;
  };
  const members = () => crew.bots.filter(b => !b.queued);
  const has = who => members().some(b => b.name === who.name) || pending.some(p => p.who === who);
  return {
    members, pending,
    invite(text) {
      const who = find(text);
      if (!who) return say(`Nobody called "${text.trim()}" is online. Inviting other players needs the server.`);
      if (has(who)) return say(`${who.name} is already invited.`);
      if (crew.bots.length + pending.length >= PARTY_SIZE - 1) return say('Your party is full.');
      pending.push({ who, t: 1.2 });
      say(`Invitation sent to ${who.name} (${who.id}).`);
    },
    kick(name) {
      const bot = crew.bots.find(b => b.name === name);
      if (bot) { crew.remove(bot); say(`${name} has left the party.`); }
    },
    disband() {
      pending.length = 0;
      for (const bot of [...crew.bots]) crew.remove(bot);
    },
    update(dt) {
      for (let i = pending.length - 1; i >= 0; i--) {
        if ((pending[i].t -= dt) > 0) continue;
        const [{ who }] = pending.splice(i, 1);
        if (crew.bots.length >= PARTY_SIZE - 1) continue;
        crew.add(who.classId, who.name);
        say(`${who.name} joined your party.`);
      }
    },
  };
}
