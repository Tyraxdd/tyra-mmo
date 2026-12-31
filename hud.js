// Everything drawn on top of the 3D view: frames, hotbar, panels, minimap and world map.
'use strict';

const $ = id => document.getElementById(id);

// The equipment screen: eight places on each side of the character.
const DOLL_LEFT = ['helmet', 'shoulders', 'chest', 'cloak', 'necklace', 'ring1', 'earring1'];
const DOLL_RIGHT = ['gloves', 'pants', 'boots', 'ring2', 'earring2', 'trinket1', 'trinket2'];
const DOLL_HANDS = ['weapon', 'belt', 'offhand'];   // under the character

function createHud({ getSim, settings, onSettings, onChangeClass, portrait }) {
  const PANELS = ['talents', 'bag', 'map', 'settings', 'trainer', 'stash', 'talk'];
  const statText = stats => Object.entries(stats).map(([k, v]) => `+${v} ${k}`).join(', ');
  let slots = [], hovered = -1;

  function button(parent, text, onClick, disabled = false) {
    const b = document.createElement('button');
    b.textContent = text;
    b.disabled = disabled;
    b.onclick = onClick;
    parent.appendChild(b);
    return b;
  }
  function element(className, parent) {
    const e = document.createElement('div');
    e.className = className;
    parent.appendChild(e);
    return e;
  }
  function panel(id, title) {
    const el = $(id);
    el.innerHTML = `<header><h2>${title}</h2></header>`;
    button(el.firstChild, '✕', closeAll).className = 'close';
    return el;
  }

  const iconFor = (slot, item) => slot === 'weapon' ? weaponIcon(item?.forClass || getSim().character.classId) : SLOT_ICONS[slot];

  // ---- panels ----
  let talent = null;   // talent or spell shown in the details box
  function spellIcon(parent, id, onClick) {
    const sim = getSim(), b = button(parent, '', onClick);
    b.className = 'node spellnode learned' + (talent === id ? ' selected' : '');
    b.innerHTML = `<span>${ICONS[id]}</span><small>${sim.character.ranks[id]}</small>`;
    b.title = `${sim.findSkill(id).name}\nDrag onto your bar`;
    b.draggable = true;
    b.ondragstart = e => e.dataTransfer.setData('text/plain', 'spell:' + id);
    return b;
  }
  function renderTalents() {
    const sim = getSim(), c = sim.character, el = panel('talents', 'Talents');
    const bar = element('talentbar', el);
    element('dim', bar).textContent = `${c.points} point(s) to spend. Click a talent to add a point.`;
    button(bar, 'Reset talents', () => sim.resetTalents(), !Object.keys(c.subs).length && !sim.trees.some(t => sim.treePoints(t)));

    if (!sim.trees.length) element('dim', el).textContent = 'This class has no talent trees yet.';
    const columns = element('trees', el);
    for (const tree of sim.trees) {
      const column = element('tree', columns);
      column.style.borderColor = tree.color;
      const head = element('treehead', column);
      head.style.color = tree.color;
      head.textContent = `${tree.name} · ${sim.treePoints(tree)}`;
      const rows = Math.max(...tree.nodes.map(n => n.tier)) + 1;
      for (let tier = 0; tier < rows; tier++) {
        const row = element('tier' + (tree.deep ? ' deep' : ''), column);
        for (const node of tree.nodes.filter(n => n.tier === tier)) {
          const sk = node.spell ? sim.findSkill(node.id) : null;
          const rank = Math.min(c.ranks[node.id] || 0, node.spell ? 1 : node.max), max = node.spell ? 1 : node.max, why = sim.blocked(node.id);
          const b = button(row, '', () => { talent = node.id; sim.learn(node.id); renderTalents(); });
          b.className = 'node' + (node.spell ? ' spellnode' : '') + (rank ? ' learned' : why && why !== 'No talent points' ? ' locked' : '') + (talent === node.id ? ' selected' : '');
          b.innerHTML = `<span>${node.spell ? ICONS[node.id] : node.icon}</span><small>${rank}/${max}</small>`;
          if (tree.deep) b.style.gridColumn = node.col + 1;
          if (node.req) {
            b.classList.add('linked');
            b.style.setProperty('--up', `${(tier - tree.nodes.find(n => n.id === node.req).tier) * 54 - 46}px`);
          }
          b.title = `${node.spell ? sk.name : node.name}\n${node.spell ? sk.desc : node.desc}` + (why ? `\n${why}` : '');
        }
      }
    }

    element('section', el).textContent = 'Your spells (drag onto the bar)';
    const known = element('spellrow', el);
    for (const sk of sim.cls.skills) if (c.ranks[sk.id]) spellIcon(known, sk.id, () => { talent = sk.id; renderTalents(); });

    const info = element('details', el);
    const node = sim.trees.flatMap(t => t.nodes).find(n => n.id === talent);
    const sk = sim.findSkill(talent);
    if (!node && !sk) {
      info.innerHTML = `<span class="dim">Square talents unlock an extra spell; your trainer then raises its rank. Round ones are passive bonuses. Click one of your spells to pick its sub-talent.</span>`;
      return;
    }
    const why = node ? sim.blocked(node.id) : null;
    info.innerHTML = `<b>${sk ? sk.name : node.name}</b> <span class="dim">${node ? why || 'Click again to add a point' : `Rank ${c.ranks[sk.id] || 0}`}</span><br>${sk ? sk.desc : node.desc}`;
    if (sk) {
      const subs = element('subs', info);
      for (const s of sk.subs) {
        const b = button(subs, `${s.name}: ${s.desc}`, () => sim.chooseSub(sk.id, s.id),
          (c.ranks[sk.id] || 0) < SUB_RANK || c.level < SUB_LEVEL);
        if (c.subs[sk.id] === s.id) b.className = 'chosen';
      }
    }
  }

  // ---- town windows ----
  let visiting = null;   // the townsperson whose window is open
  function renderTrainer() {
    const sim = getSim(), c = sim.character, el = panel('trainer', `${visiting.name} · ${visiting.title}`);
    if (visiting.id === 'healer') {
      element('dim', el).textContent = 'Stronger potions, as you grow.';
      for (const [type, potion] of Object.entries(POTIONS)) {
        const why = sim.potionBlocked(type);
        const row = element('row', el);
        element('blankicon full', row).textContent = potion.icon;
        element('iteminfo', row).innerHTML = `<b>${potion.name}</b><br><span class="dim">Restores ${Math.round(sim.potionPct(type) * 100)}% ${potion.restores}${why ? ' · ' + why : ''}</span>`;
        button(row, 'Upgrade', () => sim.upgradePotion(type), !!why);
      }
      return;
    }
    element('dim', el).textContent = 'Learn new spells and higher ranks, then drag them onto your bar.';
    for (const sk of sim.cls.skills) {
      const rank = c.ranks[sk.id] || 0, why = sim.trainBlocked(sk.id);
      const row = element('row', el);
      if (rank) spellIcon(row, sk.id, () => {});
      else element('blankicon', row).textContent = ICONS[sk.id];
      const info = element('iteminfo', row);
      info.innerHTML = `<b>${sk.name}</b> <span class="dim">${rank ? `rank ${rank}` : sim.isTalentSpell(sk.id) ? 'talent spell' : 'not learned'}</span><br><span class="dim">${why || sk.desc}</span>`;
      button(row, ` · ${sim.trainCost(sk.id)}c`, () => sim.train(sk.id), !!why);
    }
  }
  function renderStash() {
    const sim = getSim(), c = sim.character, el = panel('stash', 'Stash');
    element('dim', el).textContent = 'Click an item to move it between your bag and the stash.';
    const grid = (title, items, size, onClick) => {
      element('section', el).textContent = `${title} ${items.length}/${size}`;
      const g = element('grid', el);
      for (let i = 0; i < size; i++) {
        const item = items[i];
        const b = button(g, '', () => onClick(item.id), !item);
        b.className = 'cell' + (item ? ' has ' + item.rarity : '');
        if (item) { b.innerHTML = `<span>${iconFor(item.slot, item)}</span>`; b.title = `${item.name} (${item.slot})\n${statText(item.stats)}`; }
      }
    };
    grid('Bag', c.bag, BAG_SIZE, id => sim.deposit(id));
    grid('Stash', c.stash, STASH_SIZE, id => sim.withdraw(id));
  }
  function openNpc(npc) {
    const sim = getSim();
    closeAll();
    if (npc.role === 'crystal') { $('map').hidden = false; return; }
    visiting = npc;
    const mine = npc.role === 'trainer' && npc.cls === sim.character.classId;
    const id = npc.role === 'stash' ? 'stash' : mine || npc.id === 'healer' ? 'trainer' : 'talk';
    $(id).hidden = false;
    if (id === 'trainer') renderTrainer();
    else if (id === 'stash') renderStash();
    else {
      const el = panel('talk', `${npc.name} · ${npc.title}`);
      element('', el).textContent = npc.role === 'forge' ? '"The forge is still heating up. Come back later." (Coming later.)'
        : CLASSES[npc.cls] ? `"I only train ${CLASSES[npc.cls].name}s. Your trainer is elsewhere in town."`
          : '"My students are not here yet." (This class is coming later.)';
    }
  }
  let selected = null;   // item id shown in the details box
  function renderBag() {
    const sim = getSim(), c = sim.character, s = sim.stats();
    const scroll = $('bag').scrollTop;
    const el = panel('bag', 'Character');
    element('statline', el).textContent = `Damage ${s.power} · Healing ${s.healing} · Health ${s.maxHp} · Armor ${s.armor} · Crit ${Math.round(s.crit)}% · Haste ${s.haste}%`;
    element('statline', el).textContent = `From gear: Strength ${s.strength} · Agility ${s.agility} · Intellect ${s.intellect} · Stamina ${s.stamina} · Luck ${s.luck}`;

    const cell = (grid, item, type, place) => {
      const b = button(grid, '', () => { selected = item ? item.id : null; renderBag(); });
      b.className = 'cell' + (item ? ' has ' + item.rarity : '') + (item && item.id === selected ? ' selected' : '');
      b.innerHTML = item ? `<span>${iconFor(item.slot, item)}</span>` : type ? `<span>${iconFor(type)}</span><small>${type}</small>` : '';
      b.title = item ? `${item.name} (${item.slot})\n${statText(item.stats)}` : type || 'Empty bag slot';
      b.disabled = !item;
      if (item) b.ondblclick = () => place ? sim.unequip(place) : sim.equip(item.id);
    };

    element('section', el).textContent = 'Equipped';
    const doll = element('doll', el);
    const column = ids => {
      const col = element('dollcol', doll);
      for (const id of ids) cell(col, c.equip[id], EQUIP_SLOTS.find(x => x.id === id).type, id);
    };
    column(DOLL_LEFT);
    const middle = element('dollmid', doll);
    element('portrait', middle).appendChild(portrait);
    const hands = element('dollhands', middle);
    for (const id of DOLL_HANDS) cell(hands, c.equip[id], EQUIP_SLOTS.find(x => x.id === id).type, id);
    column(DOLL_RIGHT);

    element('section', el).textContent = `Bag ${c.bag.length}/${BAG_SIZE}  ·  ${c.coins} coins  ·  ${c.scrap} scrap`;
    const bag = element('grid', el);
    for (let i = 0; i < BAG_SIZE; i++) cell(bag, c.bag[i], null, null);

    const info = element('details', el);
    const place = EQUIP_SLOTS.find(x => c.equip[x.id]?.id === selected)?.id;
    const item = place ? c.equip[place] : c.bag.find(it => it.id === selected);
    if (!item) {
      info.innerHTML = '<span class="dim">Click an item to see it. Double-click to equip or remove.</span>';
    } else {
      info.innerHTML = `<b class="${item.rarity}">${item.name}</b> <span class="dim">${item.slot}${item.armorType ? ' · ' + item.armorType + (getSim().canWear(item) ? '' : ' (too heavy for you)') : ''}</span><br>${statText(item.stats)}<br>`;
      if (place) button(info, 'Remove', () => sim.unequip(place));
      else {
        button(info, 'Equip', () => sim.equip(item.id));
        button(info, `Break down (+${sim.scrapValue(item)} scrap)`, () => sim.salvage(item.id));
        button(info, 'Trash', () => sim.discard(item.id));
      }
    }
    $('bag').scrollTop = scroll;
  }
  function renderSettings() {
    const el = panel('settings', 'Settings');
    element('section', el).textContent = 'Graphics';
    const row = element('row', el);
    for (const q of ['low', 'medium', 'high']) {
      const b = button(row, q[0].toUpperCase() + q.slice(1), () => { settings.quality = q; onSettings(); renderSettings(); });
      if (settings.quality === q) b.className = 'chosen';
    }
    element('dim', el).textContent = 'Low turns off shadows and small scenery and renders at a lower resolution.';
    element('section', el).textContent = 'Character';
    button(el, 'Character select', onChangeClass);
    element('section', el).textContent = 'Testing';
    button(el, 'Gain 5 levels', () => getSim().testLevels(5));
    button(el, 'Put a gear set in my bag', () => { getSim().testGear(); message('A set of gear is in your bag (I).'); });
    element('section', el).textContent = 'Controls';
    element('dim', el).innerHTML = 'Move: WASD, or click / hold the ground<br>Target: click a monster, or Tab<br>Skills: 1-8 (drag from Talents onto the bar; drag off to remove)<br>Pick up loot / talk: F<br>Health potion Q · Mana potion E<br>Talents T · Bag I · Map M · Close Esc<br>Zoom: mouse wheel';
  }

  // ---- maps ----
  // Draws the hex world onto a canvas. view = { cx, cz, scale } in world units.
  // The travel map: every zone up to 250. Zones that exist show their crystal.
  const MAP_R = 38;
  const mapSpot = (canvas, q, r) => ({
    x: canvas.width / 2 + MAP_R * 1.5 * (q - 5.5),
    y: canvas.height - 62 + MAP_R * Math.sqrt(3) * (r + q / 2),
  });
  function drawWorldMap() {
    const sim = getSim(), canvas = $('mapCanvas'), g = canvas.getContext('2d');
    g.clearRect(0, 0, canvas.width, canvas.height);
    const hex = (c, fill, stroke, width = 2) => {
      g.beginPath();
      for (let i = 0; i < 6; i++) g[i ? 'lineTo' : 'moveTo'](c.x + Math.cos(i * Math.PI / 3) * (MAP_R - 2), c.y + Math.sin(i * Math.PI / 3) * (MAP_R - 2));
      g.closePath();
      g.fillStyle = fill; g.fill(); g.strokeStyle = stroke; g.lineWidth = width; g.stroke();
    };
    const label = (text, x, y, size, color) => {
      g.font = `bold ${size}px "Trebuchet MS", sans-serif`; g.textAlign = 'center';
      g.lineWidth = 3; g.strokeStyle = '#000a'; g.strokeText(text, x, y); g.fillStyle = color; g.fillText(text, x, y);
    };
    const tileFor = w => TILES.find(t => t.mapQ === w.q && t.mapR === w.r);
    WORLD.forEach((w, n) => {
      const c = mapSpot(canvas, w.q, w.r), tile = tileFor(w), [, color] = BIOMES[w.q];
      g.globalAlpha = tile ? 1 : 0.35;
      hex(c, color, '#2a2142');
      g.globalAlpha = 1;
      label(`${w.lo}-${w.hi}`, c.x, c.y - 4, 12, tile ? '#fff' : '#d8d4e4');
    });
    const town = TILES[0];
    hex(mapSpot(canvas, town.mapQ, town.mapR), '#c2ac90', '#2a2142');
    label('Town', mapSpot(canvas, 0, 0).x, mapSpot(canvas, 0, 0).y - 4, 12, '#fff');
    for (const t of TILES) {
      const c = mapSpot(canvas, t.mapQ, t.mapR), here = sim.area() === t.id;
      if (here) hex(c, '#ffd86b33', '#ffd86b', 4);
      g.beginPath();
      [[0, -9], [6, 0], [0, 9], [-6, 0]].forEach(([dx, dy], i) => g[i ? 'lineTo' : 'moveTo'](c.x + dx, c.y + 14 + dy));
      g.closePath();
      g.fillStyle = sim.character.crystals.includes(t.id) ? '#9ff4ff' : '#4c4964';
      g.fill(); g.strokeStyle = '#1b1530'; g.lineWidth = 2; g.stroke();
    }
    BIOMES.forEach(([name], q) => {
      const x = mapSpot(canvas, q, 0).x;
      name.split(' ').forEach((word, i) => label(word, x, 14 + i * 12, 11, '#ffe9a8'));
    });
    const here = TILES.find(t => t.id === sim.area());
    label(`You are in ${here.name}${here.levels ? ` (${here.levels})` : ''}. Click a lit crystal to teleport.`,
      canvas.width / 2, canvas.height - 8, 14, '#fff');
  }
  // Clicking an area on the travel map teleports to its crystal, if you have attuned to it.
  $('mapCanvas').onclick = e => {
    const canvas = $('mapCanvas'), box = canvas.getBoundingClientRect();
    const x = (e.clientX - box.left) * canvas.width / box.width, y = (e.clientY - box.top) * canvas.height / box.height;
    const tile = TILES.find(t => { const c = mapSpot(canvas, t.mapQ, t.mapR); return Math.hypot(x - c.x, y - c.y) < MAP_R * 0.85; });
    if (tile) getSim().teleport(tile.id);
  };

  // The minimap: the area you are in, centred on you.
  function drawMap(canvas, view) {
    const sim = getSim(), g = canvas.getContext('2d'), w = canvas.width, h = canvas.height;
    const sx = x => w / 2 + (x - view.cx) * view.scale, sz = z => h / 2 + (z - view.cz) * view.scale;
    const hex = (t, fill, stroke, width) => {
      g.beginPath();
      corners(t).forEach((k, i) => g[i ? 'lineTo' : 'moveTo'](sx(k.x), sz(k.z)));
      g.closePath();
      g.fillStyle = fill; g.fill();
      g.strokeStyle = stroke; g.lineWidth = width; g.stroke();
    };
    const label = (text, x, z, size, color) => {
      g.font = `bold ${size}px "Trebuchet MS", sans-serif`;
      g.textAlign = 'center';
      g.lineWidth = 3; g.strokeStyle = '#000a'; g.strokeText(text, sx(x), sz(z));
      g.fillStyle = color; g.fillText(text, sx(x), sz(z));
    };
    g.clearRect(0, 0, w, h);
    for (const t of tiles) hex(t, '#' + t.ground.toString(16).padStart(6, '0'), '#2a2142', 2);
    const dot = (x, z, r, color) => { g.beginPath(); g.arc(sx(x), sz(z), r, 0, Math.PI * 2); g.fillStyle = color; g.fill(); };
    for (const m of sim.monsters) if (m.deadT <= 0) dot(m.x, m.z, 2.5, m.angry ? '#ff3b30' : '#8c2f4d');
    for (const d of sim.drops) dot(d.x, d.z, 2.5, '#ffe14d');
    for (const n of NPCS) dot(n.x, n.z, 3, '#4aa8ff');
    for (const e of EXITS) dot(e.x, e.z, 4, '#9ff4ff');
    for (const k of CRYSTALS) dot(k.x, k.z, 4.5, '#d58cff');
    const p = sim.player;
    g.save();
    g.translate(sx(p.x), sz(p.z));
    g.rotate(Math.PI - p.face);
    g.beginPath(); g.moveTo(0, -9); g.lineTo(6, 7); g.lineTo(0, 3); g.lineTo(-6, 7); g.closePath();
    g.fillStyle = '#fff'; g.strokeStyle = '#1b1530'; g.lineWidth = 2; g.stroke(); g.fill();
    g.restore();
  }

  // ---- open / close ----
  const openPanel = () => PANELS.find(id => !$(id).hidden) || null;
  function refresh() {
    if (!$('talents').hidden) renderTalents();
    if (!$('bag').hidden) renderBag();
    if (!$('trainer').hidden) renderTrainer();
    if (!$('stash').hidden) renderStash();
  }
  function closeAll() { for (const id of PANELS) $(id).hidden = true; }
  function toggle(id) {
    const open = $(id).hidden;
    closeAll();
    $(id).hidden = !open;
    refresh();
    if (open && id === 'settings') renderSettings();
  }
  for (const id of ['talents', 'bag', 'map', 'settings']) $('btn-' + id).onclick = () => toggle(id);

  // ---- hotbar ----
  function tooltip(i) {
    const sim = getSim(), id = sim.character.bar[i], tip = $('tooltip');
    hovered = i;
    tip.hidden = !id;
    if (!id) return;
    const info = sim.skillInfo(id), sub = info.sk.subs.find(s => s.id === sim.character.subs[id]);
    tip.innerHTML = `<b>${info.sk.name}</b><br><span class="dim">${info.rank ? `Rank ${info.rank}` : 'Not learned'} · ${info.castTime ? info.castTime.toFixed(1) + 's cast' : 'Instant'}${info.cd ? ' · ' + info.cd.toFixed(1) + 's cooldown' : ''} · ${info.cost} mana</span><br>${info.sk.desc}` +
      (sub ? `<br><span class="subline">${sub.name}: ${sub.desc}</span>` : '');
  }

  let builtBar = '';
  function buildHotbar() {
    builtBar = getSim().character.bar.join();
    const sim = getSim(), bar = $('hotbar');
    bar.innerHTML = '';
    $('tooltip').hidden = true;
    slots = sim.character.bar.map((id, i) => {
      const b = button(bar, '', () => getSim().cast(i));
      b.innerHTML = `<small>${i + 1}</small>` + (id ? `<span>${ICONS[id]}</span><i></i><em></em>` : '');
      b.className = id ? 'slot' : 'slot empty';
      b.draggable = !!id;
      b.ondragstart = e => e.dataTransfer.setData('text/plain', 'slot:' + i);
      // dropped outside the bar: take the spell off
      b.ondragend = e => { if (e.dataTransfer.dropEffect === 'none') { getSim().clearSlot(i); buildHotbar(); } };
      b.ondragover = e => e.preventDefault();
      b.ondrop = e => {
        e.preventDefault();
        const [kind, value] = e.dataTransfer.getData('text/plain').split(':');
        if (kind === 'spell') getSim().placeSkill(i, value);
        else if (kind === 'slot' && Number(value) !== i) getSim().swapSlots(Number(value), i);
        buildHotbar();
      };
      b.onmouseenter = () => tooltip(i);
      b.onmouseleave = () => { hovered = -1; $('tooltip').hidden = true; };
      return b;
    });
  }

  // Two potion buttons beside the bar.
  const potionSlots = Object.entries(POTIONS).map(([type, potion]) => {
    const b = button($('potions'), '', () => getSim().usePotion(type));
    b.className = 'slot';
    b.innerHTML = `<small>${potion.key.toUpperCase()}</small><span>${potion.icon}</span><i></i><em></em>`;
    return { type, b };
  });

  // ---- messages ----
  function message(text, rarity) {
    const e = element('line' + (rarity ? ' ' + rarity : ''), $('log'));
    e.textContent = text;
    while ($('log').children.length > 6) $('log').firstChild.remove();
    setTimeout(() => e.remove(), 8000);
  }
  let bannerTimer = 0;
  function banner(text, detail) {
    $('banner').innerHTML = `<b></b><span></span>`;
    $('banner').querySelector('b').textContent = text;
    $('banner').querySelector('span').textContent = detail || '';
    $('banner').hidden = false;
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => { $('banner').hidden = true; }, 2800);
  }

  // ---- per frame ----
  let zoneId = null;
  function update() {
    const sim = getSim(), p = sim.player, c = sim.character, s = sim.stats();
    $('level').textContent = c.level;
    $('who').textContent = c.name || sim.cls.name;
    $('role').textContent = c.name ? sim.cls.name : sim.cls.role;
    $('hp').style.width = 100 * p.hp / s.maxHp + '%';
    $('shield').style.width = Math.min(100, 100 * p.shield / s.maxHp) + '%';
    $('hpText').textContent = `${Math.ceil(p.hp)} / ${s.maxHp}` + (p.shield > 0 ? ` (+${Math.ceil(p.shield)})` : '');
    $('mana').style.width = 100 * p.mana / manaMax(c.level) + '%';
    $('manaText').textContent = `${Math.floor(p.mana)} / ${manaMax(c.level)}`;
    const need = xpToNext(c.level), capped = c.level >= MAX_LEVEL;
    $('xp').style.width = capped ? '100%' : 100 * c.xp / need + '%';
    $('xpText').textContent = capped ? 'Max level' : `${c.xp} / ${need} XP`;
    $('points').hidden = !c.points;
    $('points').textContent = c.points;

    const tile = tileAt(p.x, p.z) || nearestTile(p.x, p.z);
    $('zone').textContent = tile.name;
    $('zoneSub').textContent = tile.levels ? `Levels ${tile.levels}` : 'Safe hub';
    if (tile.id !== zoneId) {
      if (zoneId) banner(tile.name, tile.levels ? `Levels ${tile.levels}` : 'Safe hub');
      zoneId = tile.id;
    }
    const near = sim.nearestInteract();
    $('prompt').hidden = !near || !!sim.nearestDrop();
    if (near) $('prompt').textContent = `[F] ${near.name} · ${near.title}`;
    if (visiting && dist(p, visiting) > INTERACT_RANGE + 2) {
      visiting = null;
      for (const id of ['trainer', 'stash', 'talk']) $(id).hidden = true;
    }
    const chasing = sim.chasing();
    $('chasing').hidden = !chasing;
    $('chasing').textContent = `${chasing} chasing you`;

    const t = p.target;
    $('target').hidden = !t;
    if (t) {
      $('tName').textContent = t.def.name;
      $('tLevel').textContent = t.level;
      $('tHp').style.width = 100 * t.hp / t.maxHp + '%';
      $('tHpText').textContent = `${Math.ceil(t.hp)} / ${t.maxHp}`;
    }
    if (c.bar.join() !== builtBar) buildHotbar();   // e.g. after a talent reset
    slots.forEach((b, i) => {
      const id = c.bar[i];
      if (!id) return;
      const info = sim.skillInfo(id), cd = p.cds[id] || 0;
      b.classList.toggle('locked', !info.rank);
      b.classList.toggle('oom', !!info.rank && p.mana < info.cost);
      // the shade shows whichever is longer: this spell's cooldown or the global one
      const shade = Math.max(cd ? cd / info.cd : 0, info.rank ? p.gcd / GCD : 0);
      b.querySelector('i').style.height = 100 * shade + '%';
      b.querySelector('em').textContent = cd > 0 ? Math.ceil(cd) : '';
    });
    for (const { type, b } of potionSlots) {
      const cd = sim.potionCds[type];
      b.title = `${POTIONS[type].name}: restores ${Math.round(sim.potionPct(type) * 100)}% ${type}`;
      b.querySelector('i').style.height = 100 * cd / POTION_CD + '%';
      b.querySelector('em').textContent = cd > 0 ? Math.ceil(cd) : '';
    }
    $('castbar').hidden = !p.casting;
    if (p.casting) {
      $('castfill').style.width = 100 * p.casting.t / p.casting.total + '%';
      $('castname').textContent = sim.findSkill(p.casting.id).name;
    }
    drawMap($('minimap'), { cx: p.x, cz: p.z, scale: 1.8 });
    if (!$('map').hidden) drawWorldMap();
  }

  return {
    update, refresh, toggle, closeAll, openPanel, message, banner, openNpc,
    loading(area) {
      const tile = tiles.find(t => t.id === area);
      paintLoading($('loadingArt'), area);
      $('loadingName').textContent = tile.name;
      $('loadingSub').textContent = tile.levels ? `Levels ${tile.levels}` : 'Safe hub';
      $('loadingTip').textContent = (LOADING[area] || LOADING.meadow).tip;
      $('loading').hidden = false;
      const fill = $('loadingFill');
      fill.style.transition = 'none'; fill.style.width = '0';
      fill.offsetWidth;   // restart the animation
      fill.style.transition = 'width 1.8s ease-in-out'; fill.style.width = '100%';
      zoneId = area;
    },
    loaded() { $('loading').hidden = true; },
    start() { zoneId = null; visiting = null; $('loading').hidden = true; closeAll(); buildHotbar(); $('log').innerHTML = ''; $('banner').hidden = true; },
  };
}
