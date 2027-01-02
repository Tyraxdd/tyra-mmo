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

  function open(address) {
    let host = address.trim().replace(/^\w+:\/\//, '').replace(/\/.*$/, '');
    if (!/:\d+$/.test(host)) host += ':' + NET_PORT;
    try { return new WebSocket('ws://' + host); } catch { throw new Error('That is not a server address.'); }
  }

  // The password is encrypted with the server's key before it leaves. The key seen first for an address
  // is remembered, so that somebody else answering later is noticed.
  let builtIn = '';   // the server named in server.json, if there is one
  async function seal(address, key, secret) {
    const name = 'tyra-key-' + (builtIn ? 'default' : address.trim().toLowerCase()), known = store.get(name);
    if (known && known !== key.n && !confirm("This server's identity has changed since you last signed in. Go on only if its owner says they set it up again.")) throw new Error('Sign-in cancelled.');
    const rsa = await crypto.subtle.importKey('jwk', { kty: 'RSA', n: key.n, e: key.e }, { name: 'RSA-OAEP', hash: 'SHA-1' }, false, ['encrypt']);
    const sealed = await crypto.subtle.encrypt({ name: 'RSA-OAEP' }, rsa, new TextEncoder().encode(JSON.stringify(secret)));
    store.set(name, key.n);
    return btoa(String.fromCharCode(...new Uint8Array(sealed)));
  }

  // Register or sign in: gives back a session, which is what the game joins with.
  function authenticate(address, kind, secret) {
    return new Promise((resolve, reject) => {
      const ws = open(address);
      const end = (error, session) => { clearTimeout(giveUp); ws.onclose = null; ws.close(); error ? reject(error) : resolve(session); };
      const giveUp = setTimeout(() => end(new Error('No answer. Is the server running, and is the address right?')), 8000);
      ws.onopen = () => ws.send(JSON.stringify({ t: 'key' }));
      ws.onmessage = async e => {
        const m = JSON.parse(e.data);
        if (m.t === 'key') {
          try { const sealed = await seal(address, m, secret); ws.send(JSON.stringify({ t: kind, secret: sealed })); } catch (error) { end(error); }
        } else if (m.t === 'session') end(null, m.session);
        else if (m.t === 'refused') end(new Error(m.why));
      };
      ws.onclose = () => end(new Error('Could not connect to the server.'));
    });
  }

  async function connect(address, session) {
    const build = await buildNumber();
    return new Promise((resolve, reject) => {
      let settled = false;
      const fail = (why, what) => { if (!settled) { settled = true; reject(Object.assign(new Error(why), { what })); } };
      const ws = open(address);
      const giveUp = setTimeout(() => { ws.close(); fail('No answer. Is the server running, and is the address right?'); }, 8000);
      ws.onopen = () => { socket = ws; send({ t: 'hello', session, build }); };
      ws.onmessage = e => {
        const m = JSON.parse(e.data);
        if (m.t === 'refused' && m.what === 'version') { clearTimeout(giveUp); ws.onclose = null; ws.close(); updateGame(); }
        else if (m.t === 'refused') { clearTimeout(giveUp); ws.onclose = null; fail(m.why, m.what); ws.close(); }
        else if (m.t === 'welcome') id = m.id;
        else if (m.t === 'tune') applyTuning(m.data);     // hotfixed spell numbers
        else if (m.t === 'slots') {
          data = m;
          clearTimeout(giveUp);
          if (!settled) { settled = true; resolve(); }
          waiting.slots.splice(0).forEach(done => done());
        } else if (m.t === 'joined') {
          mirror = createMirror(m, send);
          Chat.open(send);
          waiting.joined.splice(0).forEach(done => done(mirror));
        } else if (m.t === 's') mirror?.apply(m);
        else if (m.t === 'pong') mirror?.pong(m);
        else if (m.t === 'chat') Chat.add(m);
      };
      ws.onclose = () => { clearTimeout(giveUp); if (!settled) return fail('Could not connect to the server.'); lost(address, build); };
    });
  }
  // The screen over the game when you are no longer playing on the server.
  function lostBox(title, text) {
    let box = document.getElementById('lost');
    if (!box) {
      box = document.createElement('div');
      box.id = 'lost';
      box.innerHTML = '<div class="frame"><h2></h2><p></p><button>Connect again</button></div>';
      box.querySelector('button').onclick = () => location.reload();
      document.body.appendChild(box);
    }
    box.querySelector('h2').textContent = title;
    box.querySelector('p').textContent = text;
  }

  // Which version the server runs, or null while it cannot be reached.
  function serverBuild(address) {
    return new Promise(resolve => {
      const ws = open(address);
      const end = build => { clearTimeout(giveUp); ws.onclose = null; ws.close(); resolve(build); };
      const giveUp = setTimeout(() => end(null), 4000);
      ws.onopen = () => ws.send(JSON.stringify({ t: 'version' }));
      ws.onmessage = e => end(JSON.parse(e.data).build || null);
      ws.onclose = () => end(null);
    });
  }

  // A restart of the server puts everyone out. Wait for it to come back and return; if it is newer, close to update.
  function lost(address, build) {
    Chat.close();
    let wasDown = false;
    const look = async () => {
      const theirs = await serverBuild(address);
      if (theirs && theirs !== build) return updateGame();
      if (theirs && wasDown) return location.reload();
      if (!theirs) wasDown = true;
      // (still up and unchanged: signed in elsewhere, or your own network. Then it is yours to decide.)
      lostBox('Connection lost', theirs ? 'The server closed the connection, or your network dropped.' : 'The server is restarting. You will be brought back when it is up.');
      setTimeout(look, 3000);
    };
    lostBox('Connection lost', 'Looking for the server...');
    setTimeout(look, 1000);
  }

  // The server has a newer version: the only way on is to close the game. The launcher hears of it first, comes back
  // up and fetches the update, so Play then starts the new one.
  function updateGame() {
    lostBox('Update needed', 'The game has been updated. Close it, then press Play in the Tyra MMO launcher.');
    const box = document.getElementById('lost'), button = box.querySelector('button');
    button.textContent = 'Close game';
    button.onclick = async () => {
      button.disabled = true;
      try { await fetch('quit', { method: 'POST', headers: { 'X-Tyra': 'quit' } }); } catch { /* closing is what matters */ }
      window.close();
      // (a browser tab that a script may not close)
      setTimeout(() => { box.querySelector('p').textContent = 'Close this window yourself, press "Check again" in the Tyra MMO launcher, then Play.'; }, 800);
    };
  }

  // The launcher signs you in and hands the session over. Without it there is no such file.
  async function fromLauncher() {
    try {
      const answer = await fetch('session.json', { cache: 'no-store' });
      return answer.ok ? await answer.json() : null;
    } catch { return null; }
  }

  // server.json names the server, so that nobody has to type it.
  async function namedServer() {
    try {
      const answer = await fetch('server.json', { cache: 'no-store' });
      return answer.ok ? String((await answer.json()).address || '').trim() : '';
    } catch { return ''; }
  }

  // The first thing you see: join straight away if you are signed in, and otherwise the sign-in form.
  async function signIn() {
    const launcher = await fromLauncher();
    builtIn = await namedServer();
    const address = launcher?.server || builtIn || store.get('tyra-server') || '';
    const session = launcher?.session || store.get('tyra-session');
    let problem = '';
    if (session && address) {
      try { return await connect(address, session); } catch (error) {
        problem = error.message;
        if (error.what === 'session') store.set('tyra-session', '');
      }
    }
    await new Promise(resolve => {
      const el = document.getElementById('picker');
      el.hidden = false;
      el.className = '';
      el.innerHTML = '<h1>Tyra MMO</h1><form class="signin frame"><label>Server address<input name="address" maxlength="80"></label>' +
        '<label>Email<input name="email" type="email" maxlength="64" required></label>' +
        '<label>Password<input name="password" type="password" maxlength="64" required></label>' +
        '<label>Invite code (only to create an account)<input name="invite" maxlength="32"></label>' +
        '<p></p><button class="enter" value="login">Sign in</button><button class="enter" value="register">Create account</button></form>';
      const form = el.querySelector('form'), note = form.querySelector('p');
      const buttons = on => form.querySelectorAll('button').forEach(b => { b.disabled = !on; });
      form.address.value = builtIn || address;
      form.address.required = !builtIn;
      form.address.parentElement.hidden = !!builtIn;
      form.email.value = store.get('tyra-email') || '';
      note.textContent = problem;
      form.onsubmit = async e => {
        e.preventDefault();
        const kind = e.submitter?.value || 'login';
        note.textContent = 'Connecting...';
        buttons(false);
        try {
          const secret = { email: form.email.value, password: form.password.value, invite: form.invite.value };
          const fresh = await authenticate(form.address.value, kind, secret);
          store.set('tyra-server', form.address.value.trim());
          store.set('tyra-email', form.email.value.trim());
          store.set('tyra-session', fresh);
          await connect(form.address.value, fresh);
          resolve();
        } catch (error) {
          note.textContent = error.message;
          buttons(true);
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
      mirror.stop();
      mirror = null;
      Chat.close();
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
  // What you just clicked. News sent before the server heard of it must not take it off you again.
  let picked = null;
  function applyPlayer(target, fields, skip) {
    for (const k in fields) if (!skip?.(k)) target[k] = reader.read(fields[k]);
    delete target.netX;
    target.netX = fields.x; target.netZ = fields.z;
    if (target.fresh) { target.x = fields.x; target.z = fields.z; target.fresh = false; }
  }

  let events = [], bounty = null, event = null, trade = null, asked = null, party = { leader: true, members: [], online: [], invite: null };
  let holdFace = 0, shownFace = p.face, before = performance.now();
  p.fresh = true;

  // ---- one clock for everybody ----
  // The world (monsters, other players, spells) is drawn a fixed moment behind the server's clock, the same
  // moment for every player, so everyone sees a thing happen together. Your own walking is not held back.
  const queue = [], pings = [];
  let offset = null, wait = 150, wanted = 150, shownAt = 0, rtt = 0;
  const ping = () => send({ t: 'ping', c: performance.now(), rtt });
  ping();
  setTimeout(ping, 300);
  const pinging = setInterval(ping, 2000);
  function pong(m) {
    const now = performance.now(), trip = now - m.c;
    pings.push({ trip, offset: m.s + trip / 2 - now });
    if (pings.length > 10) pings.shift();
    const best = pings.reduce((a, b) => (b.trip < a.trip ? b : a));    // the quickest round trip is the truest
    rtt = Math.round(best.trip);
    offset = best.offset;
  }
  // News does not arrive evenly. If yours is late more often than the shared delay allows for, things would stop and
  // jump, so your own game draws a little further back: far enough for all but the worst twentieth of the last 6s.
  const ages = [];
  let need = 0;
  function timed(at) {
    if (offset === null) return;
    ages.push(performance.now() + offset - at);
    if (ages.length > 120) ages.shift();
    need = [...ages].sort((a, b) => a - b)[Math.floor(ages.length * 0.95)] + 65;     // and a step of the server's besides
  }
  const renderTime = () => (offset === null ? Infinity : performance.now() + offset - wait);
  function drain() {
    const t = renderTime();
    while (queue.length && (queue[0].at <= t || queue.length > 60)) showWorld(queue.shift());
  }
  const show = e => {
    const ev = reader.read(e.e);
    if (ev.type === 'open') ev.npc = [...NPCS, ...PORTALS, ...CRYSTALS].find(n => n.id === ev.npc.id) || ev.npc;
    const list = e.from ? ally(e.from).sim.events : sim.events;
    list.push(ev);
    if (list.length > 300) list.splice(0, list.length - 300);       // a tab left in the background
  };

  // ---- where you are ----
  // You walk at once and tell the server. It only tells you where to be when it moved you itself.
  let epoch = null, drivenUntil = 0, sentPos = '', sentAt = 0;
  const driven = () => performance.now() < drivenUntil || p.dest || p.deadT > 0 || p.travel;
  function sendPos(now) {
    if (driven()) return;
    const d = p.dir || { x: 0, z: 0 }, r = v => Math.round(v * 100) / 100;
    const key = `${r(p.x)},${r(p.z)},${r(d.x)},${r(d.z)},${r(p.face)}`, time = performance.now();
    if (key === sentPos || (!now && time - sentAt < 45)) return;
    send({ t: 'pos', x: r(p.x), z: r(p.z), dx: r(d.x), dz: r(d.z), face: r(p.face), e: epoch });
    sentPos = key; sentAt = time;
  }

  // What is about you arrives at once; the rest waits its turn on the shared clock.
  function apply(s) {
    const now = performance.now();
    reader.tick((now - before) / 1000);
    before = now;
    wanted = s.wait;
    timed(s.at);
    if (s.c) {
      for (const k of Object.keys(c)) if (!(k in s.c)) delete c[k];
      Object.assign(c, s.c);
      sim.refresh();
    }
    const moved = s.mv !== epoch;
    epoch = s.mv;
    if (moved) { drivenUntil = now + 120; p.dash = null; p.drive = null; sentPos = ''; }
    const turning = now < holdFace || !!p.dir;
    if (picked && (now > picked.until || (s.p.target?.$m ?? -1) === (picked.m?.id ?? -1))) picked = null;      // the server agrees, or has had time to
    applyPlayer(p, s.p, k => ['x', 'z', 'drawn', 'dir', 'drive', 'dash', 'jump'].includes(k) || (k === 'face' && turning && !moved) || (k === 'target' && !!picked));
    shownFace = p.face;
    Object.assign(sim.potionCds, s.cds);
    if (s.party !== undefined) party = s.party;
    if (s.trade !== undefined) trade = s.trade;
    if (s.asked !== undefined) asked = s.asked;
    for (const e of s.ev) if (e.now) show(e);
    queue.push(s);
    drain();
  }

  function showWorld(s) {
    shownAt = s.at;
    if (s.who) {
      for (const w of s.who) {
        const o = ally(w.pid);
        Object.assign(o, { pid: w.pid, name: w.name, classId: w.classId, mate: w.mate, shown: true });
        Object.assign(o.sim.character, { name: w.name, classId: w.classId, equip: w.equip, look: w.look });
      }
    }
    const here = new Set(s.others.map(o => o.pid));
    for (const key of others.keys()) if (!here.has(key)) others.delete(key);
    for (const o of s.others) {
      const other = ally(o.pid).sim, q = other.player;
      other.maxHp = o.maxHp;
      applyPlayer(q, o.p, k => k === 'x' || k === 'z');
      q.x = q.ax = o.p.x; q.z = q.az = o.p.z;
      replace(other.zones, o.z);
      replace(other.orbs, o.o);
    }
    for (const d of s.m) {
      const m = sim.monsters[d.id];
      for (const k of m.netKeys || []) if (!(k in d)) delete m[k];
      m.netKeys = Object.keys(d).filter(k => !['id', 'x', 'z', 'hp', 'maxHp', 'face', 'deadT', 'angry'].includes(k));
      for (const k in d) if (k !== 'x' && k !== 'z') m[k] = reader.read(d[k]);
      m.x = m.ax = d.x; m.z = m.az = d.z;
    }
    for (const n of s.gone) Object.assign(sim.monsters[n], { deadT: Infinity, hp: 0, angry: false, fight: null });
    replace(sim.drops, s.d);
    replace(sim.zones, s.z);
    replace(sim.orbs, s.o);
    replace(sim.hazards, s.h);
    if (s.event !== undefined) event = s.event;
    if (s.events !== undefined) events = s.events;
    if (s.bounty !== undefined) bounty = s.bounty;
    for (const e of s.ev) if (!e.now) show(e);
  }

  // between the moment shown and the next one, things glide from where they were to where they will be
  function glide(e, to, k) {
    if (e.ax === undefined || Math.hypot(to.x - e.ax, to.z - e.az) > 6) return;      // a jump is not a walk
    e.x = e.ax + (to.x - e.ax) * k; e.z = e.az + (to.z - e.az) * k;
  }
  // ---- what you press goes to the server ----
  const cmd = (n, ...a) => { sendPos(true); send({ t: 'cmd', n, a }); };     // the server should know where you stand first
  for (const name of ['cast', 'nextTarget', 'interact', 'enterDungeon', 'usePotion', 'upgradePotion', 'learn', 'unlearn', 'train', 'chooseSub',
    'resetTalents', 'addAttr', 'resetAttrs', 'swapSlots', 'placeSkill', 'clearSlot', 'equip', 'arrange', 'unequip', 'discard', 'salvage', 'upgrade', 'pickup', 'deposit', 'withdraw',
    'togglePet', 'setCompanion', 'setFilter', 'setTitle', 'teleport', 'exitDungeon']) sim[name] = (...a) => cmd(name, ...a.filter((v, i) => i < (name === 'cast' ? 4 : 2)));
  sim.interact = () => cmd('interact');
  sim.log.answer = talk => cmd('answer', talk);
  sim.log.skip = id => cmd('skip', id);
  sim.sit = () => cmd('sit');
  sim.jump = () => {
    if (p.deadT <= 0 && !p.travel && !p.dash && !(p.rooted > 0) && !(p.jump > 0)) { p.jump = JUMP_TIME; cmd('jump'); }
  };
  sim.moveTo = (x, z) => cmd('moveTo', x, z);
  sim.setTarget = m => { p.target = m; picked = { m, until: performance.now() + rtt + 500 }; cmd('setTarget', m ? m.id : -1); };
  sim.dodge = () => {
    if (p.deadT <= 0 && !p.travel && !p.dash && !(p.rooted > 0) && p.dodges >= 1) {
      sendPos(true);
      const way = p.dir || { x: Math.sin(p.face), z: Math.cos(p.face) };
      p.dash = { x: way.x, z: way.z, left: DODGE_DISTANCE };
      p.dodges--;
    }
    cmd('dodge');
  };
  sim.setDir = dir => {
    if (p.face !== shownFace) holdFace = performance.now() + 300;
    p.dir = dir;
    shownFace = p.face;
  };
  sim.arrive = () => {};
  sim.leave = () => {};
  sim.testLevels = sim.testGear = sim.forceEvent = () => {};
  sim.event = () => event;
  sim.allEvents = () => events;
  sim.bounty = () => bounty;
  const walk = sim.walk;
  let last = performance.now();
  sim.update = () => {
    const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const target = Math.min(450, Math.max(wanted, need));
    wait += (target - wait) * Math.min(1, dt * (target > wait ? 4 : 0.5));      // back off quickly, close in slowly
    drain();
    const next = queue[0], t = renderTime();
    if (next && next.at > shownAt) {
      const k = Math.max(0, Math.min(1, (t - shownAt) / (next.at - shownAt)));
      for (const d of next.m) { const m = sim.monsters[d.id]; if (m.deadT !== Infinity && !d.deadT) glide(m, d, k); }
      for (const o of next.others) { const other = others.get(o.pid); if (other) glide(other.sim.player, o.p, k); }
    }
    p.jump = Math.max(0, (p.jump || 0) - dt);      // the server keeps its own; yours is counted here, so it shows at once
    if (driven()) { p.drive = null; p.dash = null; towards(p, 1 - Math.exp(-dt * 18)); return; }
    walk(dt);
    sendPos();
  };
  const stop = () => clearInterval(pinging);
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
      trade: {
        state: trade, asked,
        ask: pid => send({ t: 'trade', do: 'ask', pid }),
        answer: yes => { asked = null; send({ t: 'trade', do: 'answer', yes }); },
        item: id => send({ t: 'trade', do: 'item', id }),
        coins: amount => send({ t: 'trade', do: 'coins', amount }),
        accept: () => send({ t: 'trade', do: 'accept' }),
        confirm: () => send({ t: 'trade', do: 'confirm' }),
        cancel: () => { trade = null; send({ t: 'trade', do: 'cancel' }); },
      },
    };
  }

  return { sim, group, party: partyModel, apply, pong, stop };
}
