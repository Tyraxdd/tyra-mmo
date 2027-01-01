// Playing on a server. The server runs the world; this keeps a copy of your part of it for the screen
// to draw, and sends your button presses. Used when the game is opened with ?online (see README.md).
'use strict';

const QUERY = new URLSearchParams(location.search);
const ONLINE = QUERY.has('online');
const NetAccount = ONLINE ? createNetAccount() : null;

function createNetAccount() {
  const suffix = QUERY.get('as') || '';          // lets one computer try two players
  const store = {
    get: key => { try { return localStorage.getItem(key + suffix); } catch { return null; } },
    set: (key, value) => { try { localStorage.setItem(key + suffix, value); } catch { /* asked again next time */ } },
  };
  let token = store.get('tyra-online-token');
  if (!/^[a-f0-9]{32}$/.test(token || '')) {
    token = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
    store.set('tyra-online-token', token);
  }

  let socket = null, id = '', data = null, mirror = null;
  const waiting = { slots: [], joined: [] };
  const wait = kind => new Promise(resolve => waiting[kind].push(resolve));
  const send = message => { if (socket?.readyState === 1) socket.send(JSON.stringify(message)); };

  // Which version of the game this is, worked out the same way as on the server.
  async function buildNumber() {
    const text = async file => (await (await fetch(file, { cache: 'no-store' })).text()).replace(/\r\n/g, '\n');
    const files = buildFiles(await text('index.html'));
    const all = await Promise.all(files.map(async f => f + '\n' + await text(f)));
    const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(all.join('\n')));
    return [...new Uint8Array(hash)].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 16);
  }

  async function connect(address, password) {
    const build = await buildNumber();
    return new Promise((resolve, reject) => {
      let settled = false;
      const fail = why => { if (!settled) { settled = true; reject(new Error(why)); } };
      let host = address.trim().replace(/^\w+:\/\//, '').replace(/\/.*$/, '');
      if (!/:\d+$/.test(host)) host += ':' + NET_PORT;
      let ws;
      try { ws = new WebSocket('ws://' + host); } catch { return fail('That is not a server address.'); }
      const giveUp = setTimeout(() => { ws.close(); fail('No answer. Is the server running, and is the address right?'); }, 8000);
      ws.onopen = () => { socket = ws; send({ t: 'hello', password, token, build }); };
      ws.onmessage = e => {
        const m = JSON.parse(e.data);
        if (m.t === 'refused') { clearTimeout(giveUp); ws.onclose = null; fail(m.why); ws.close(); }
        else if (m.t === 'welcome') id = m.id;
        else if (m.t === 'slots') {
          data = m;
          clearTimeout(giveUp);
          if (!settled) { settled = true; resolve(); }
          waiting.slots.splice(0).forEach(done => done());
        } else if (m.t === 'joined') {
          mirror = createMirror(m, send);
          waiting.joined.splice(0).forEach(done => done(mirror));
        } else if (m.t === 's') mirror?.apply(m);
      };
      ws.onclose = () => { clearTimeout(giveUp); if (!settled) return fail('Could not connect to the server.'); lost(); };
    });
  }

  function lost() {
    const box = document.createElement('div');
    box.id = 'lost';
    box.innerHTML = '<div class="frame"><h2>Connection lost</h2><p>The server closed the connection, or your network dropped.</p><button>Connect again</button></div>';
    box.querySelector('button').onclick = () => location.reload();
    document.body.appendChild(box);
  }

  // The first thing you see: where the server is, and its password.
  function signIn() {
    return new Promise(resolve => {
      const el = document.getElementById('picker');
      el.hidden = false;
      el.className = '';
      el.innerHTML = '<h1>Tyra MMO</h1><form class="signin frame"><label>Server address<input name="address" maxlength="80" required></label>' +
        '<label>Password<input name="password" type="password" maxlength="60" required></label><p></p><button class="enter">Connect</button></form>';
      const form = el.querySelector('form'), note = form.querySelector('p');
      form.address.value = store.get('tyra-server') || '';
      form.password.value = store.get('tyra-password') || '';
      form.onsubmit = async e => {
        e.preventDefault();
        note.textContent = 'Connecting...';
        form.querySelector('button').disabled = true;
        try {
          await connect(form.address.value, form.password.value);
          store.set('tyra-server', form.address.value.trim());
          store.set('tyra-password', form.password.value);
          resolve();
        } catch (error) {
          note.textContent = error.message;
          form.querySelector('button').disabled = false;
        }
      };
    });
  }

  return {
    id: () => id,
    nameProblem: name => nameProblem(name, data?.taken || []),
    keep() {},                       // the server keeps everything
    everyone: () => data?.board || [],
    async list() { if (!data) await signIn(); return data.slots.slice(); },
    async create(index, details) {
      const next = wait('slots');
      send({ t: 'create', slot: index, classId: details.classId, name: details.name, look: details.look });
      await next;
    },
    async remove(index) { const next = wait('slots'); send({ t: 'delete', slot: index }); await next; },
    play(index) { const next = wait('joined'); send({ t: 'play', slot: index }); return next; },
    async leave() {
      if (!mirror) return;
      mirror = null;
      const next = wait('slots');
      send({ t: 'select' });
      await next;
    },
  };
}

// Your part of the server's world, in the shape the screen already knows.
function createMirror({ pid, character }, send) {
  const sim = createSim(character, { members: [], drops: [], nextDropId: 1 });
  const p = sim.player, c = sim.character;
  for (const m of sim.monsters) Object.assign(m, { deadT: Infinity, hp: 0 });

  const others = new Map();     // everyone else you can see, by number
  const ally = n => {
    let o = others.get(n);
    if (!o) {
      const player = { x: 0, z: 0, face: 0, hp: 1, deadT: 0, buffs: {}, dealt: 0, fresh: true };
      const other = { player, character: { classId: 'wizard', equip: {}, look: defaultLook() }, zones: [], orbs: [], events: [], maxHp: 1 };
      other.stats = () => ({ maxHp: other.maxHp });
      o = { pid: n, name: '', classId: 'wizard', mate: false, sim: other, shown: false };
      others.set(n, o);
    }
    return o;
  };
  const reader = createReader({ monster: n => sim.monsters[n], player: n => (n === pid ? p : ally(n).sim.player) });
  const replace = (list, next) => list.splice(0, list.length, ...reader.read(next));
  const towards = (e, k) => {
    if (e.netX === undefined) return;
    if (Math.hypot(e.netX - e.x, e.netZ - e.z) > 6) { e.x = e.netX; e.z = e.netZ; }
    else { e.x += (e.netX - e.x) * k; e.z += (e.netZ - e.z) * k; }
  };
  function applyPlayer(target, fields, skip) {
    for (const k in fields) if (!skip?.(k)) target[k] = reader.read(fields[k]);
    delete target.netX;
    target.netX = fields.x; target.netZ = fields.z;
    if (target.fresh) { target.x = fields.x; target.z = fields.z; target.fresh = false; }
  }

  let event = null, party = { leader: true, members: [], online: [], invite: null };
  let holdFace = 0, shownFace = p.face, sentDir = '', sentAt = 0, before = performance.now();
  p.fresh = true;

  function apply(s) {
    const now = performance.now();
    reader.tick((now - before) / 1000);
    before = now;
    if (s.c) {
      for (const k of Object.keys(c)) if (!(k in s.c)) delete c[k];
      Object.assign(c, s.c);
      sim.refresh();
    }
    if (s.who) {
      for (const w of s.who) {
        const o = ally(w.pid);
        Object.assign(o, { name: w.name, classId: w.classId, mate: w.mate, shown: true });
        Object.assign(o.sim.character, { name: w.name, classId: w.classId, equip: w.equip, look: w.look });
      }
    }
    const here = new Set(s.others.map(o => o.pid));
    for (const key of others.keys()) if (!here.has(key)) others.delete(key);
    for (const o of s.others) {
      const other = ally(o.pid).sim;
      other.maxHp = o.maxHp;
      applyPlayer(other.player, o.p, k => k === 'x' || k === 'z');
      replace(other.zones, o.z);
      replace(other.orbs, o.o);
    }
    const turning = now < holdFace;
    applyPlayer(p, s.p, k => k === 'x' || k === 'z' || k === 'drawn' || (k === 'face' && turning));
    shownFace = p.face;
    Object.assign(sim.potionCds, s.cds);
    for (const d of s.m) {
      const m = sim.monsters[d.id], first = m.deadT === Infinity;
      for (const k of m.netKeys || []) if (!(k in d)) delete m[k];
      m.netKeys = Object.keys(d).filter(k => !['id', 'x', 'z', 'hp', 'maxHp', 'face', 'deadT', 'angry'].includes(k));
      for (const k in d) if (k !== 'x' && k !== 'z') m[k] = reader.read(d[k]);
      m.netX = d.x; m.netZ = d.z;
      if (first || d.deadT) { m.x = d.x; m.z = d.z; }
    }
    for (const n of s.gone) Object.assign(sim.monsters[n], { deadT: Infinity, hp: 0, angry: false, fight: null, netX: undefined });
    replace(sim.drops, s.d);
    replace(sim.zones, s.z);
    replace(sim.orbs, s.o);
    replace(sim.hazards, s.h);
    if (s.event !== undefined) event = s.event;
    if (s.party !== undefined) party = s.party;
    for (const { e, from } of s.ev) {
      const ev = reader.read(e);
      if (ev.type === 'open') ev.npc = [...NPCS, ...PORTALS, ...CRYSTALS].find(n => n.id === ev.npc.id) || ev.npc;
      const list = from ? ally(from).sim.events : sim.events;
      list.push(ev);
      if (list.length > 300) list.splice(0, list.length - 300);       // a tab left in the background
    }
  }

  // ---- what you press goes to the server ----
  const cmd = (n, ...a) => send({ t: 'cmd', n, a });
  for (const name of ['cast', 'dodge', 'nextTarget', 'interact', 'enterDungeon', 'usePotion', 'upgradePotion', 'learn', 'train', 'chooseSub',
    'resetTalents', 'swapSlots', 'placeSkill', 'clearSlot', 'equip', 'unequip', 'discard', 'salvage', 'upgrade', 'pickup', 'deposit', 'withdraw',
    'togglePet', 'setTitle', 'teleport']) sim[name] = (...a) => cmd(name, ...a.filter((v, i) => i < 2));
  sim.interact = () => cmd('interact');
  sim.log.answer = talk => cmd('answer', talk);
  sim.moveTo = (x, z) => cmd('moveTo', x, z);
  sim.setTarget = m => { p.target = m; cmd('setTarget', m ? m.id : -1); };
  sim.setDir = dir => {
    const now = performance.now(), turned = p.face !== shownFace;
    if (turned) holdFace = now + 300;
    const key = dir ? `${dir.x.toFixed(2)},${dir.z.toFixed(2)}` : '';
    if ((key === sentDir && !turned) || (key && now - sentAt < 45)) return;
    cmd('dir', dir ? dir.x : 0, dir ? dir.z : 0, turned || dir ? p.face : null);
    sentDir = key; sentAt = now; shownFace = p.face;
  };
  sim.arrive = () => {};
  sim.leave = () => {};
  sim.testLevels = sim.testGear = sim.forceEvent = () => {};
  sim.event = () => event;
  let last = performance.now();
  sim.update = () => {
    const now = performance.now(), k = 1 - Math.exp(-Math.min(0.1, (now - last) / 1000) * 18);
    last = now;
    towards(p, k);
    for (const m of sim.monsters) if (m.deadT !== Infinity) towards(m, k);
    for (const o of others.values()) towards(o.sim.player, k);
  };
  sim.online = true;

  const visible = () => [...others.values()].filter(o => o.shown);
  const group = {
    get bots() { return visible(); },
    get mates() { return visible().filter(o => o.mate); },
    update() {},
    leave() {},
  };

  // the party screen, the same shape as the one played alone
  function partyModel() {
    const full = party.members.length >= PARTY_SIZE - 1;
    return {
      myId: NetAccount.id(),
      members: party.members.map(m => ({
        name: m.name, classId: m.classId, note: m.bot ? (m.queued ? 'from the dungeon queue' : 'bot') : 'player',
        kick: party.leader ? () => send({ t: 'kick', who: m.name }) : null,
      })),
      pending: [],
      online: [
        ...party.online.map(o => ({ name: o.name, classId: o.classId, note: o.id, invite: () => send({ t: 'invite', who: o.id }) })),
        ...ADVENTURERS.filter(a => !party.members.some(m => m.name === a.name)).map(a => ({ name: a.name, classId: a.classId, note: `${a.id} · bot`, invite: () => send({ t: 'invite', who: a.id }) })),
      ],
      full,
      invite: who => send({ t: 'invite', who }),
      invitation: party.invite ? { from: party.invite, answer: yes => { party.invite = null; send({ t: 'answer', yes }); } } : null,
      leave: party.members.some(m => !m.bot) ? () => send({ t: 'leave' }) : null,
      frames: group.mates,
    };
  }

  return { sim, group, party: partyModel, apply };
}
