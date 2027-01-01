// Everything drawn on top of the 3D view: frames, hotbar, panels, minimap and world map.
'use strict';

const $ = id => document.getElementById(id);

// The equipment screen: eight places on each side of the character.
const DOLL_LEFT = ['helmet', 'shoulders', 'chest', 'cloak', 'necklace', 'ring1', 'earring1'];
const DOLL_RIGHT = ['gloves', 'pants', 'boots', 'ring2', 'earring2', 'trinket1', 'trinket2'];
const DOLL_HANDS = ['weapon', 'belt', 'offhand'];   // under the character

let pressSlot = null;       // set by view.js: what a click on a hotbar slot does
function createHud({ getSim, settings, onSettings, onChangeClass, portrait, picture, shot, party }) {
  const bestiary = createBestiaryUi({ getSim, shot });
  const PANELS = ['talents', 'bag', 'map', 'settings', 'trainer', 'stash', 'talk', 'quests', 'bestiary', 'party', 'trade'];
  // five sizes for everything drawn over the game; the middle one is what it was designed at
  const HUD_SIZES = [['Smallest', 0.75], ['Small', 0.87], ['Normal', 1], ['Large', 1.15], ['Largest', 1.3]];
  const sizeHud = () => document.documentElement.style.setProperty('--hud', (HUD_SIZES[settings.hud ?? 2] || HUD_SIZES[2])[1]);
  sizeHud();
  const tips = createTooltips(getSim);
  const movable = createMovable(settings, onSettings);
  const statText = item => Object.entries(item.stats).map(([k, v]) => k === 'damage' ? `${item.range[0]}–${item.range[1]} weapon damage` : `+${v} ${STAT_NAMES[k]}`).join(', ') + (item.skill ? `, +${item.skill.n} to ${item.skill.name}` : '');
  let slots = [];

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

  const iconFor = (slot, item) => gearIcon(slot, item, getSim().character.classId);

  // ---- panels ----
  let talent = null;   // talent or spell shown in the details box
  function spellIcon(parent, id, onClick) {
    const sim = getSim(), b = button(parent, '', onClick);
    b.className = 'node spellnode learned' + (talent === id ? ' selected' : '');
    b.innerHTML = `<span>${ICONS[id]}</span><small>${sim.character.ranks[id]}</small>`;
    tips.attach(b, () => tips.spell(id));
    b.draggable = true;
    b.ondragstart = e => e.dataTransfer.setData('text/plain', 'spell:' + id);
    return b;
  }
  function renderTalents() {
    // the window is drawn afresh on every click: both halves stay scrolled where they were
    const was = ['.talentmain', '.details'].map(q => $('talents').querySelector(q)?.scrollTop || 0);
    const sim = getSim(), c = sim.character, el = panel('talents', 'Talents');
    const bar = element('talentbar', el);
    element('dim', bar).textContent = `${c.points} point(s) to spend. Click a talent to read it.`;
    button(bar, 'Reset talents', () => sim.resetTalents(), !sim.trees.some(t => sim.treePoints(t)));

    const main = element('talentmain', el);
    if (!sim.trees.length) element('dim', main).textContent = 'This class has no talent trees yet.';
    const columns = element('trees', main);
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
          const b = button(row, '', () => { talent = node.id; renderTalents(); });
          b.className = 'node' + (node.spell ? ' spellnode' : '') + (rank ? ' learned' : why && why !== 'No talent points' ? ' locked' : '') + (talent === node.id ? ' selected' : '');
          b.innerHTML = `<span>${node.spell ? ICONS[node.id] : talentIcon(node, sim.character.classId)}</span><small>${rank}/${max}</small>`;
          if (tree.deep) b.style.gridColumn = node.col + 1;
          if (node.req) {
            b.classList.add('linked');
            b.style.setProperty('--up', `${(tier - tree.nodes.find(n => n.id === node.req).tier) * 54 - 46}px`);
          }
          tips.attach(b, () => tips.talent(node.id));
        }
      }
    }

    element('section', main).textContent = 'Your spells (drag onto the bar)';
    const known = element('spellrow', main);
    for (const sk of sim.cls.skills) if (c.ranks[sk.id]) spellIcon(known, sk.id, () => { talent = sk.id; renderTalents(); });

    const info = element('details', el);     // its own half: it does not move when the trees scroll
    main.scrollTop = was[0];
    queueMicrotask(() => { info.scrollTop = was[1]; });
    const node = sim.trees.flatMap(t => t.nodes).find(n => n.id === talent);
    const sk = sim.findSkill(talent);
    if (!node && !sk) {
      info.innerHTML = `<span class="dim">Square talents unlock an extra spell; your trainer then raises its rank. Round ones are passive bonuses. Click one of your spells to pick sub-talents: one at spell level 2, two at 4, three at 6.</span>`;
      return;
    }
    if (node) {
      // reading is free; the point is only spent with the button
      info.innerHTML = tips.talent(node.id);
      const why = sim.blocked(node.id);
      button(info, why || (node.spell ? 'Unlock (1 point)' : 'Add a point'), () => { sim.learn(node.id); renderTalents(); }, !!why).className = 'spend';
      if (!sk) return;
    } else info.innerHTML = tips.spell(sk.id);
    if (sk && c.ranks[sk.id]) {
      const subs = element('subs', info), picked = chosenSubs(c, sk).map(s => s.id);
      const level = spellRank(c, sk.id), slots = subSlots(level);
      element('dim', subs).textContent = `Spell level ${level}. ` + (slots
        ? `Choose up to ${slots} (${Math.min(picked.length, slots)}/${slots}). Click a chosen one to drop it.` : 'Sub-talents open at spell level 2.')
        + (slots === 1 ? ' A second opens at level 4.' : slots === 2 ? ' A third opens at level 6.' : '');
      for (const s of sk.subs) {
        const resting = picked.indexOf(s.id) >= slots;      // chosen, but the spell's level no longer covers it
        const b = button(subs, `${s.name}: ${s.desc}${resting ? ' (needs a higher spell level)' : ''}`, () => sim.chooseSub(sk.id, s.id),
          !picked.includes(s.id) && picked.length >= slots);
        if (picked.includes(s.id)) b.className = 'chosen';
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
        element('blankicon full', row).innerHTML = potionIcon(type);
        element('iteminfo', row).innerHTML = `<b>${potion.name}</b><br><span class="dim">Restores ${Math.round(sim.potionPct(type) * 100)}% ${potion.restores}${why ? ' · ' + why : ''}</span>`;
        button(row, 'Upgrade', () => sim.upgradePotion(type), !!why);
      }
      return;
    }
    el.querySelector('h2').insertAdjacentHTML('afterbegin', classIcon(c.classId));
    element('dim', el).textContent = 'Learn new spells and higher ranks, then drag them onto your bar.';
    for (const sk of sim.cls.skills) {
      const rank = c.ranks[sk.id] || 0, why = sim.trainBlocked(sk.id);
      const row = element('row', el);
      if (rank) spellIcon(row, sk.id, () => {});
      else element('blankicon', row).innerHTML = ICONS[sk.id];
      const info = element('iteminfo', row);
      info.innerHTML = `<b>${sk.name}</b> <span class="dim">${rank ? `rank ${rank}` : sim.isTalentSpell(sk.id) ? 'talent spell' : 'not learned'}</span><br><span class="dim">${why || sk.desc}</span>`;
      tips.attach(row, () => tips.spell(sk.id, { nextRank: true }));
      button(row, `${rank ? 'Upgrade' : 'Learn'} · ${sim.trainCost(sk.id)}c`, () => sim.train(sk.id), !!why);
    }
  }
  function renderStash() {
    const sim = getSim(), c = sim.character, el = panel('stash', 'Stash');
    element('dim', el).textContent = 'Click or drag an item to move it between your bag and the stash.';
    const grid = (title, items, size, onClick, from, take) => {
      element('section', el).textContent = `${title} ${items.length}/${size}`;
      const g = element('grid', el);
      for (let i = 0; i < size; i++) {
        const item = items[i];
        const b = button(g, '', () => { if (item) onClick(item.id); });
        b.className = 'cell' + (item ? ' has ' + item.rarity : ' empty');
        if (item) { b.innerHTML = `<span>${iconFor(item.slot, item)}</span>`; tips.attach(b, () => tips.item(item)); draggable(b, from, item); }
        dropZone(b, d => { if (d.from === from) sim.arrange(d.id, i); else take(d); });
      }
    };
    grid('Bag', c.bag, BAG_SIZE, id => sim.deposit(id), 'bag', d => { if (d.from === 'stash') sim.withdraw(d.id); });
    grid('Stash', c.stash, STASH_SIZE, id => sim.withdraw(id), 'stash', d => { if (d.from === 'bag') sim.deposit(d.id); });
  }
  // the quest log, and a conversation with someone who has a quest for you
  const rewardText = q => !q.xp && !q.coins ? '' : `Reward: ${Math.round(q.xp * 100)}% of a level and ${q.coins} coins`;
  function renderQuests() {
    const sim = getSim(), el = panel('quests', 'Quest Log'), rows = sim.log.entries(), tracked = trackedQuest();
    if (!rows.length) element('dim', el).textContent = 'Nothing on your list. Explore further, or level up.';
    for (const row of rows) {
      const box = element('questrow' + (row.id === tracked?.id ? ' tracked' : ''), el);
      element('qname', box).textContent = row.name;
      element('', box).textContent = row.task;
      element('dim', box).textContent = rewardText(row);
      box.onclick = () => { sim.character.tracked = row.id; renderQuests(); };
    }
    const done = sim.log.done();
    if (done.length) element('dim', el).textContent = `Completed (${done.length}): ${done.slice(-8).join(', ')}`;
    element('dim', el).textContent = 'Click a quest to follow it: a yellow ! on the little map shows the way. The gold star is your trainer.';
  }
  // the one you picked, or the most pressing: something in town, or for the ground you stand on
  function trackedQuest() {
    const sim = getSim(), rows = sim.log.entries(), here = sim.area();
    return rows.find(r => r.id === sim.character.tracked) || rows.find(r => r.rank < 3) || rows.find(r => r.area === here) || rows[0] || null;
  }
  function openNpc(npc, talk) {
    const sim = getSim();
    closeAll();
    if (talk) {
      visiting = npc;
      $('talk').hidden = false;
      const el = panel('talk', `${npc.name} · ${npc.title}`);
      element('qname', el).textContent = talk.title;
      for (const text of talk.lines) element('', el).textContent = text;
      if (talk.reward) element('dim', el).textContent = rewardText(talk.reward);
      if (talk.button) button(el, talk.button, () => {
        sim.log.answer(talk.id);
        closeAll();
        if (npc.role === 'trainer' && npc.cls === sim.character.classId) openNpc(npc);
      });
      return;
    }
    if (npc.role === 'crystal') { $('map').hidden = false; return; }
    if (npc.role === 'portal') {      // a dungeon door
      $('talk').hidden = false;
      const el = panel('talk', `${npc.name} · Level ${DUNGEONS[npc.to].level} dungeon`);
      element('', el).textContent = `Up to ${HIVE_PLAYERS} players. Queueing fills your group with bots: ${queueRoles(sim.character.classId).map(r => ({ tank: 'a tank', support: 'a support', dps: 'a damage dealer' })[r]).join(', ')}.`;
      button(el, 'Queue with bots', () => { closeAll(); sim.enterDungeon(true); });
      button(el, 'Go in alone', () => { closeAll(); sim.enterDungeon(false); });
      return;
    }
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
  // ---- dragging items about ----
  let held = null;       // the item under the mouse: where it was picked up ('bag', 'equip', 'stash', 'offer'), and its id
  addEventListener('dragstart', () => { held = null; }, true);
  function draggable(el, from, item, place) {
    el.draggable = true;
    el.ondragstart = e => { held = { from, id: item.id, place }; e.dataTransfer.setData('text/plain', 'item:' + item.id); tips.hide(); };
    el.ondragend = () => { held = null; };
  }
  // `take` answers to an item let go here
  function dropZone(el, take) {
    el.ondragover = e => { if (held) { e.preventDefault(); e.stopPropagation(); } };
    el.ondrop = e => {
      if (!held) return;
      e.preventDefault();
      e.stopPropagation();
      const dropped = held;
      held = null;
      take(dropped);
    };
  }

  let marked = null, sure = false;    // bag items ticked for breaking down together (null: not choosing)
  // Buttons under the bag. Finer or upgraded pieces ask once more: there is no getting them back.
  function scrapBar(el, sim) {
    const c = sim.character, row = element('scrapbar', el);
    const redraw = () => { sure = false; renderBag(); };
    if (!marked) {
      button(row, 'Scrap several', () => { marked = new Set(); selected = null; redraw(); }, !c.bag.length);
      return;
    }
    const chosen = c.bag.filter(it => marked.has(it.id));
    const worth = chosen.reduce((sum, it) => sum + sim.scrapValue(it), 0);
    const fine = chosen.filter(it => it.rarity !== 'common' || it.up).length;
    button(row, 'All common', () => { for (const it of c.bag) if (it.rarity === 'common' && !it.up) marked.add(it.id); redraw(); });
    button(row, sure ? `Sure? ${fine} rare, epic or upgraded` : `Scrap ${chosen.length} (+${worth})`, () => {
      if (fine && !sure) { sure = true; return renderBag(); }
      marked = null; sure = false;
      for (const it of chosen) sim.salvage(it.id);
      renderBag();
    }, !chosen.length).className = 'scrapgo';
    button(row, 'Cancel', () => { marked = null; redraw(); });
    element('dim', el).textContent = 'Click the items in your bag to tick or untick them.';
  }

  function renderBag() {
    const sim = getSim(), c = sim.character, s = sim.stats();
    const scroll = $('bag').scrollTop;
    const el = panel('bag', 'Character');
    element('statline', el).textContent = `Damage ${s.powerMin === s.powerMax ? s.power : s.powerMin + '–' + s.powerMax} · Healing ${s.healing} · Health ${s.maxHp} · Armor ${s.armor} · Crit ${Math.round(s.crit)}% · Haste ${s.haste}%` + (s.autoMax ? ` · Auto attack ${s.autoMin}–${s.autoMax} every ${AUTO[sim.character.classId].every}s` : '');
    element('statline', el).textContent = `From gear: Strength ${s.strength} · Agility ${s.agility} · Intellect ${s.intellect} · Stamina ${s.stamina} · Luck ${s.luck}`;

    const cell = (grid, item, type, place) => {
      const picking = marked && !place;   // only what is in the bag can be ticked
      const b = button(grid, '', () => {
        if (!picking) selected = item ? item.id : null;
        else if (item) { if (!marked.delete(item.id)) marked.add(item.id); sure = false; }
        renderBag();
      });
      b.className = 'cell' + (item ? ' has ' + item.rarity : '') + (item && item.id === selected ? ' selected' : '');
      b.innerHTML = item ? `<span>${iconFor(item.slot, item)}</span>` : type ? `<span>${iconFor(type)}</span><small>${type}</small>` : '';
      if (item) tips.attach(b, () => tips.item(item));
      else b.title = type || 'Empty bag slot';
      if (!item) b.classList.add('empty');
      if (picking && item && marked.has(item.id)) b.classList.add('marked');
      if (item && !marked) b.ondblclick = () => place ? sim.unequip(place) : sim.equip(item.id);
      if (item && !marked) draggable(b, place ? 'equip' : 'bag', item, place);
      return b;
    };

    element('section', el).textContent = 'Equipped';
    const doll = element('doll', el);
    const wornCell = (parent, id) => dropZone(cell(parent, c.equip[id], EQUIP_SLOTS.find(x => x.id === id).type, id),
      d => { if (d.from === 'bag' || d.from === 'equip') sim.equip(d.id, id); });
    const column = ids => {
      const col = element('dollcol', doll);
      for (const id of ids) wornCell(col, id);
    };
    column(DOLL_LEFT);
    const middle = element('dollmid', doll);
    element('portrait', middle).appendChild(portrait);
    const hands = element('dollhands', middle);
    for (const id of DOLL_HANDS) wornCell(hands, id);
    dropZone(middle, d => { if (d.from === 'bag') sim.equip(d.id); });     // onto your own figure: wear it
    column(DOLL_RIGHT);

    element('section', el).textContent = `Bag ${c.bag.length}/${BAG_SIZE}  ·  ${c.coins} coins  ·  ${c.scrap} scrap`;
    scrapBar(el, sim);     // above the bag, clear of the item box pinned below
    const bag = element('grid', el);
    for (let i = 0; i < BAG_SIZE; i++) dropZone(cell(bag, c.bag[i], null, null), d => {
      if (d.from === 'bag') sim.arrange(d.id, i);
      // dropped on another of its kind: trade places with it
      else if (d.from === 'equip') {
        if (c.bag[i] && c.bag[i].slot === c.equip[d.place]?.slot && sim.canWear(c.bag[i])) sim.equip(c.bag[i].id, d.place);
        else sim.unequip(d.place);
      }
    });

    const info = element('details', el);
    if (marked) info.style.display = 'none';      // while ticking, nothing covers the bag
    const place = EQUIP_SLOTS.find(x => c.equip[x.id]?.id === selected)?.id;
    const item = place ? c.equip[place] : c.bag.find(it => it.id === selected);
    if (!item) {
      info.innerHTML = '<span class="dim">Click an item to see it. Drag it, or double-click, to equip or remove.</span>';
    } else {
      info.innerHTML = `<b class="${item.rarity}">${item.name}${item.up ? ' +' + item.up : ''}</b> <span class="dim">${item.slot}${item.armorType ? ' · ' + item.armorType + (getSim().canWear(item) ? '' : ' (too heavy for you)') : ''}</span><br>${statText(item)}<br>`;
      if (place) button(info, 'Remove', () => sim.unequip(place));
      else {
        button(info, 'Equip', () => sim.equip(item.id));
        button(info, `Break down (+${sim.scrapValue(item)} scrap)`, () => sim.salvage(item.id));
        button(info, 'Trash', () => sim.discard(item.id));
      }
      upgradeRow(info, sim, item);
    }
    $('bag').scrollTop = scroll;
  }
  // What the next step would give, what it costs, and the button for it.
  function upgradeRow(info, sim, item) {
    const row = element('upgrade', info), step = item.up || 0;
    element('pips', row).innerHTML = Array.from({ length: UPGRADE_MAX }, (_, i) => `<i class="${i < step ? 'on' : ''}"></i>`).join('');
    if (step >= UPGRADE_MAX) { element('dim', row).textContent = 'Fully upgraded.'; return; }
    const next = sim.upgraded(item, step + 1), cost = sim.upgradeCost(item);
    const gains = Object.entries(next).map(([k, v]) => [k, v - item.stats[k]]).filter(([, n]) => n > 0).map(([k, n]) => `+${n} ${STAT_NAMES[k]}`);
    element('dim', row).textContent = `Next: ${gains.join(', ')}`;
    button(row, `Upgrade to +${step + 1}  (${cost.scrap} scrap, ${cost.coins} coins)`, () => sim.upgrade(item.id), !!sim.upgradeBlocked(item));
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
    element('section', el).textContent = 'Interface size';
    const sizes = element('row sizes', el);
    HUD_SIZES.forEach(([name], i) => {
      const b = button(sizes, name, () => { settings.hud = i; sizeHud(); onSettings(); renderSettings(); });
      if ((settings.hud ?? 2) === i) b.className = 'chosen';
    });
    element('section', el).textContent = 'Sound';
    for (const [key, name, usual] of [['sound', 'Effects', 0.6], ['ambience', 'Background', 0.4]]) {
      const line = element('row', el), text = element('', line), bar = document.createElement('input');
      const write = () => { text.textContent = `${name}: ${Math.round((settings[key] ?? usual) * 100)}%`; };
      Object.assign(bar, { type: 'range', min: 0, max: 100, step: 5, value: Math.round((settings[key] ?? usual) * 100) });
      bar.oninput = () => { settings[key] = bar.value / 100; write(); onSettings(); };
      write();
      line.appendChild(bar);
    }
    element('section', el).textContent = 'Camera';
    const views = element('row', el);
    for (const [id, name] of [['third', 'Behind you'], ['top', 'Top down']]) {
      const b = button(views, name, () => { settings.camera = id; onSettings(); renderSettings(); });
      if ((settings.camera || 'third') === id) b.className = 'chosen';
    }
    element('section', el).textContent = 'Combat';
    const fade = element('row', el), label = element('', fade), slider = document.createElement('input');
    const say = () => { label.textContent = `Other players' spells: ${Math.round((settings.others ?? 0.4) * 100)}%`; };
    Object.assign(slider, { type: 'range', min: 0, max: 100, step: 5, value: Math.round((settings.others ?? 0.4) * 100) });
    slider.oninput = () => { settings.others = slider.value / 100; say(); onSettings(); };
    say();
    fade.appendChild(slider);
    const dps = element('row', el);
    const show = button(dps, `Damage meter: ${settings.meter === false ? 'off' : 'on'} (K)`, toggleMeter);
    if (settings.meter !== false) show.className = 'chosen';
    element('section', el).textContent = 'Screen';
    element('dim', el).textContent = 'Drag any window or part of the screen to move it (hold Alt for the cursor). Each character remembers its own.';
    button(el, 'Put everything back', movable.reset);
    element('section', el).textContent = 'Character';
    button(el, 'Character select', onChangeClass);
    if (!ONLINE) element('section', el).textContent = 'Testing';
    if (!ONLINE) button(el, 'Gain 5 levels', () => getSim().testLevels(5));
    if (!ONLINE) button(el, 'Put a gear set in my bag', () => { getSim().testGear(); message('A set of gear is in your bag (I).'); });
    element('section', el).textContent = 'Controls';
    element('dim', el).innerHTML = 'Click the game to lock the mouse to it<br>Move: W and S walk, A and D step sideways<br>Look around and turn: move the mouse<br>Cursor: hold Alt, press Esc, or open a window<br>Both buttons: walk forward<br>Dodge: Space (uses stamina)<br>Target: aim the dot at a monster and left click, or Tab<br>Fighters and hunters also attack on their own once the fight is on<br>Skills: 1-8 (drag from Talents onto the bar; drag off to remove)<br>Pick up loot / talk: F<br>Draw / put away staff: Z<br>Sit to recover health and mana: X<br>Health potion Q · Mana potion E<br>Talents T · Bag I · Map M · Close Esc<br>Zoom: mouse wheel<br>Top-down view: WASD moves across the screen';
    element('section', el).textContent = 'Credits';
    element('dim', el).innerHTML = 'Icons from game-icons.net (CC BY 3.0) by Lorc, Delapouite, Skoll, sbed, Carl Olsen, Lucas, John Redman, Willdabeast, IronGamer, Felbrigg and DarkZaitzev, recoloured.<br>Models and sounds: Quaternius, Kay Lousberg, Kenney, Tennessippi, rubberduck, isaiah658 and others on opengameart.org.';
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

  function star(g, x, y, r) {
    g.beginPath();
    for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, k = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); }
    g.closePath();
    g.fillStyle = '#ffd34a'; g.strokeStyle = '#1b1530'; g.lineWidth = 2; g.stroke(); g.fill();
  }
  // Where to walk for the followed quest: the person or creature, or the gate that leads towards it.
  function goalSpot() {
    const sim = getSim(), quest = trackedQuest(), here = sim.area();
    if (!quest?.area || DUNGEONS[here]) return null;
    if (quest.area === here) {
      if (quest.npc) return NPCS.find(n => n.id === quest.npc);
      return quest.champion ? sim.monsters.find(m => m.champion === quest.champion) : null;
    }
    const order = id => TILES.findIndex(t => t.id === id);
    if (quest.area === 'hive') return here === 'meadow' ? PORTALS[0] : EXITS.find(e => e.from === here && (here === 'town' || order(e.to) < order(here)));
    if (quest.area === 'belfry') {
      const door = PORTALS.find(k => k.id === 'belfry-in');
      if (here === door.area) return door;
      return EXITS.find(e => e.from === here && (order(e.to) > order(here)) === (order(door.area) > order(here)));
    }
    const forward = order(quest.area) > order(here);
    return EXITS.find(e => e.from === here && (order(e.to) > order(here)) === forward);
  }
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
    // the ground as it really looks, and plain colour only until that picture exists
    const seen = picture?.();
    if (seen) {
      g.fillStyle = '#101d1c'; g.fillRect(0, 0, w, h);
      g.drawImage(seen.image, sx(seen.x - seen.half), sz(seen.z - seen.half), seen.half * 2 * view.scale, seen.half * 2 * view.scale);
    } else for (const t of tiles) hex(t, '#' + t.ground.toString(16).padStart(6, '0'), '#2a2142', 2);
    const dot = (x, z, r, color) => {
      g.beginPath(); g.arc(sx(x), sz(z), r, 0, Math.PI * 2); g.fillStyle = color; g.fill();
      g.lineWidth = 1.2; g.strokeStyle = '#0b1214'; g.stroke();       // stands out on any ground
    };
    if (sim.area() === 'belfry') {    // the halls
      g.strokeStyle = '#bfe4ff'; g.lineWidth = 2.5; g.lineCap = 'round';
      for (const [x1, z1, x2, z2] of BELFRY_WALLS) { g.beginPath(); g.moveTo(sx(x1), sz(z1)); g.lineTo(sx(x2), sz(z2)); g.stroke(); }
    }
    if (sim.area() === 'hive') {     // the maze
      g.strokeStyle = '#4a2c06'; g.lineWidth = 2.5; g.lineCap = 'round';
      for (const [x1, z1, x2, z2] of WALLS) { g.beginPath(); g.moveTo(sx(x1), sz(z1)); g.lineTo(sx(x2), sz(z2)); g.stroke(); }
    }
    for (const m of sim.monsters) if (m.deadT <= 0) dot(m.x, m.z, 2.5, m.angry ? '#ff3b30' : '#8c2f4d');
    for (const d of sim.drops) dot(d.x, d.z, 2.5, '#ffe14d');
    for (const m of sim.monsters) if (m.rare && m.deadT <= 0) { dot(m.x, m.z, 6, '#1b1530'); dot(m.x, m.z, 4.5, m.rare === 'golden' ? '#ffd34a' : '#ff8a3a'); }
    for (const n of NPCS) dot(n.x, n.z, 3, '#4aa8ff');
    for (const e of EXITS) dot(e.x, e.z, 4, '#9ff4ff');
    for (const k of CRYSTALS) dot(k.x, k.z, 4.5, '#d58cff');
    const p = sim.player, goal = goalSpot(), event = sim.event();
    if (event) {      // an invasion or a world boss, held on the rim when far off
      const dx = sx(event.x) - w / 2, dz = sz(event.z) - h / 2, far = Math.max(Math.abs(dx) / (w / 2 - 14), Math.abs(dz) / (h / 2 - 14), 1);
      const ex = w / 2 + dx / far, ez = h / 2 + dz / far;
      g.beginPath(); g.arc(ex, ez, 10, 0, Math.PI * 2); g.fillStyle = '#c22a1e'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#ffe2a0'; g.stroke();
      g.font = 'bold 13px sans-serif'; g.textAlign = 'center'; g.fillStyle = '#fff'; g.fillText(event.boss ? '★' : '⚔', ex, ez + 4.5);
    }
    if (goal) {       // held on the rim of the map when it is further off than the map shows
      const dx = sx(goal.x) - w / 2, dz = sz(goal.z) - h / 2, far = Math.max(Math.abs(dx) / (w / 2 - 12), Math.abs(dz) / (h / 2 - 12), 1);
      const gx = w / 2 + dx / far, gz = h / 2 + dz / far;
      dot(view.cx + (gx - w / 2) / view.scale, view.cz + (gz - h / 2) / view.scale, 7, '#1b1530');
      dot(view.cx + (gx - w / 2) / view.scale, view.cz + (gz - h / 2) / view.scale, 5.5, '#ffd34a');
      g.font = 'bold 10px sans-serif'; g.textAlign = 'center'; g.fillStyle = '#1b1530'; g.fillText('!', gx, gz + 3.5);
    }
    if (sim.area() === 'town') {       // your trainer always wears the gold star
      const own = myTrainer(sim.character.classId), dx = sx(own.x) - w / 2, dz = sz(own.z) - h / 2, far = Math.max(Math.abs(dx) / (w / 2 - 12), Math.abs(dz) / (h / 2 - 12), 1);
      star(g, w / 2 + dx / far, h / 2 + dz / far, 9);
    }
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
    if (!$('quests').hidden) renderQuests();
    if (!$('bestiary').hidden) bestiary.render(panel('bestiary', 'Bestiary'));
    if (!$('party').hidden) renderParty();
  }
  function closeAll() {
    marked = null; sure = false; tips.hide(); for (const id of PANELS) $(id).hidden = true; }
  function toggle(id) {
    const open = $(id).hidden;
    closeAll();
    if (open && id === 'bestiary') bestiary.reset();
    $(id).hidden = !open;
    refresh();
    if (open && id === 'settings') renderSettings();
  }
  for (const id of ['talents', 'bag', 'map', 'settings', 'quests', 'bestiary', 'party']) $('btn-' + id).onclick = () => toggle(id);

  // ---- your party: your ID, who is with you, and who you can invite ----
  let typed = '';
  function renderParty() {
    const pt = party(), el = panel('party', 'Party');
    if (!pt) return;
    const mine = element('myid', el);
    element('dim', mine).textContent = 'Your player ID';
    element('code', mine).textContent = pt.myId;
    button(mine, 'Copy', () => navigator.clipboard?.writeText(pt.myId).then(() => message('Player ID copied.')));

    const form = document.createElement('form');
    el.appendChild(form);
    const input = document.createElement('input');
    input.placeholder = 'Player ID or name';
    input.value = typed;
    input.maxLength = 24;
    input.oninput = () => { typed = input.value; };
    input.onkeydown = e => e.stopPropagation();      // letters typed here are not game keys
    input.onkeyup = e => e.stopPropagation();
    form.appendChild(input);
    button(form, 'Invite', () => {});
    form.onsubmit = e => {
      e.preventDefault();
      const text = typed.trim();
      typed = '';
      if (text.toUpperCase() === pt.myId) message('That is your own ID.');
      else if (text) pt.invite(text);
      renderParty();
    };

    const row = (name, detail, label, act, off) => {
      const line = element('member', el), words = element('', line);
      element('who', words).textContent = name;
      element('dim', words).textContent = detail;
      if (label) button(line, label, () => { act(); renderParty(); }, off);
    };
    element('head', el).textContent = `In your party (${pt.members.length + 1} / ${PARTY_SIZE})`;
    row(getSim().character.name, `${CLASSES[getSim().character.classId].name} · you`);
    for (const m of pt.members) row(m.name, `${CLASSES[m.classId].name} · ${m.note}`, m.kick && 'Remove', m.kick);
    for (const name of pt.pending) row(name, 'Invited...');
    if (pt.leave) button(el, 'Leave party', () => pt.leave());

    element('head', el).textContent = 'Online now';
    for (const o of pt.online) row(o.name, `${CLASSES[o.classId].name} · ${o.note}`, 'Invite', o.invite, pt.full);
    element('dim', el).textContent = ONLINE ? 'Entries marked bot are computer adventurers.' : 'These are bot adventurers.';
  }

  // the others' health, down the left side, and an invitation waiting for your answer
  let partySeen = '';
  function partyFrames() {
    const pt = party(), mates = pt?.frames || [], asked = pt?.invitation;
    const key = JSON.stringify([mates.map(b => b.name), pt?.trade?.asked, pt?.pending, pt?.members.map(m => m.name), pt?.online.map(o => o.name), asked?.from, pt?.full]);
    const box = $('allies');
    if (key !== partySeen) {
      partySeen = key;
      box.innerHTML = '';
      for (const b of mates) {
        const frame = element('frame ally', box);
        frame.innerHTML = `${classIcon(b.classId)}<div><span></span><i><b></b></i></div>`;
        frame.querySelector('span').textContent = b.name;
        // clicking a portrait asks that player to trade
        frame.title = `Trade with ${b.name}`;
        frame.onclick = () => {
          const trade = party()?.trade;
          if (trade) trade.ask(b.pid);
          else getSim().events.push({ type: 'msg', text: 'Bots do not trade.' });
        };
      }
      if (pt?.trade?.asked) {
        const ask = element('frame asked', box);
        element('', ask).textContent = `${pt.trade.asked} wants to trade. Hold Alt to answer.`;
        button(ask, 'Trade', () => party().trade?.answer(true));
        button(ask, 'No', () => party().trade?.answer(false));
      }
      if (asked) {
        const ask = element('frame asked', box);
        element('', ask).textContent = `${asked.from} invites you to a party. Hold Alt to answer.`;
        button(ask, 'Join', () => party().invitation?.answer(true));
        button(ask, 'No', () => party().invitation?.answer(false));
      }
      if (!$('party').hidden) renderParty();
    }
    leaveButton(box);
    tradeWindow(pt?.trade);
    mates.forEach((b, i) => {
      const frame = box.children[i], hp = b.sim.player.hp / b.sim.stats().maxHp;
      frame.querySelector('b').style.width = 100 * Math.max(0, Math.min(1, hp)) + '%';
      frame.classList.toggle('down', b.sim.player.deadT > 0);
    });
  }

  // In a dungeon, a way out beside the party frames. Pressed twice, so a stray click costs nothing.
  let sureUntil = 0;
  function leaveButton(frames) {
    const b = $('leavedungeon'), sim = getSim(), sure = performance.now() < sureUntil;
    b.hidden = !DUNGEONS[sim.area()] || !!sim.player.travel;
    if (b.hidden) sureUntil = 0;
    b.classList.toggle('beside', frames.children.length > 0);
    b.classList.toggle('sure', sure);
    const label = sure ? 'Click again to leave' : 'Leave dungeon';
    if (b.textContent !== label) b.textContent = label;
    b.onclick = () => {
      if (performance.now() >= sureUntil) { sureUntil = performance.now() + 3000; return; }
      sureUntil = 0;
      getSim().exitDungeon();
      b.blur();
    };
  }

  // ---- trading ----
  // Both put things up and accept; then the offers are locked and both confirm them.
  let tradeSeen = null;       // what the open window shows
  function tradeWindow(trade) {
    const el = $('trade'), t = trade?.state;
    if (!t) { if (tradeSeen !== null) { tradeSeen = null; el.hidden = true; tips.hide(); } return; }
    // shut with the cross, Esc or another window: that calls the trade off
    if (tradeSeen !== null && el.hidden) { tradeSeen = null; trade.cancel(); return; }
    const c = getSim().character, key = JSON.stringify([t, c.bag.map(it => it.id), c.coins]);
    if (tradeSeen === null) { closeAll(); el.hidden = false; }
    if (key === tradeSeen) return;
    tradeSeen = key;
    const typing = document.activeElement?.id === 'tradecoins';
    panel('trade', `Trade with ${t.them.name}`);
    tips.hide();
    const cell = (grid, item, onClick) => {
      const b = button(grid, '', onClick || (() => {}));
      b.className = 'cell' + (item ? ' has ' + item.rarity : ' empty');
      if (!item) return b;
      b.innerHTML = `<span>${iconFor(item.slot, item)}</span>`;
      tips.attach(b, () => tips.item(item));
      return b;
    };
    const sides = element('tradesides', el);
    for (const [side, mine] of [[t.you, true], [t.them, false]]) {
      const col = element('tradeside' + (side.sure ? ' sure' : side.ready ? ' ready' : ''), sides);
      if (mine) dropZone(col, d => { if (d.from === 'bag') trade.item(d.id); });
      element('section', col).textContent = mine ? 'You give' : `${side.name} gives`;
      const grid = element('grid', col);
      for (let i = 0; i < TRADE_ITEMS; i++) {
        const item = side.items[i];
        const b = cell(grid, item, mine && item ? () => trade.item(item.id) : null);
        if (mine && item) draggable(b, 'offer', item);
      }
      const coins = element('tradecoinrow', col);
      if (mine) {
        const input = document.createElement('input');
        Object.assign(input, { id: 'tradecoins', type: 'number', min: 0, max: c.coins || 0, value: side.coins });
        input.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') input.blur(); };
        input.onchange = () => trade.coins(Math.max(0, Math.floor(+input.value || 0)));
        coins.append('Coins ', input, ` of ${c.coins || 0}`);
        if (typing) input.focus();
      } else coins.textContent = `Coins ${side.coins}`;
      element('dim', col).textContent = side.sure ? 'Confirmed' : side.ready ? 'Accepted' : 'Still choosing';
    }
    element('section', el).textContent = 'Your bag (click or drag to offer)';
    const bag = element('grid', el), offered = new Set(t.you.items.map(it => it.id));
    for (const item of c.bag) if (!offered.has(item.id)) draggable(cell(bag, item, () => trade.item(item.id)), 'bag', item);
    dropZone(el, d => { if (d.from === 'offer') trade.item(d.id); });      // dragged out of your offer: taken back
    const foot = element('tradefoot', el);
    element('dim', foot).textContent = t.locked ? 'Check both sides, then confirm. Changing either offer starts over.'
      : 'Step 1 of 2: accept when both offers look right.';
    if (!t.locked) button(foot, t.you.ready ? 'Waiting for them...' : 'Accept', () => trade.accept(), t.you.ready);
    else button(foot, t.you.sure ? 'Waiting for them...' : t.open ? 'Confirm trade' : 'Look it over...', () => trade.confirm(), t.you.sure || !t.open);
    button(foot, 'Cancel', closeAll);
  }

  // ---- hotbar ----
  let builtBar = '';
  function buildHotbar() {
    builtBar = getSim().character.bar.join();
    const sim = getSim(), bar = $('hotbar');
    bar.innerHTML = '';
    tips.hide();
    slots = sim.character.bar.map((id, i) => {
      const b = button(bar, '', () => (pressSlot || (n => getSim().cast(n, true)))(i));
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
      if (id) tips.attach(b, () => tips.spell(id));
      return b;
    });
  }

  // Two potion buttons beside the bar.
  const potionSlots = Object.entries(POTIONS).map(([type, potion]) => {
    const b = button($('potions'), '', () => getSim().usePotion(type));
    b.className = 'slot';
    b.innerHTML = `<small>${potion.key.toUpperCase()}</small><span>${potionIcon(type)}</span><i></i><em></em>`;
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
  function banner(text, detail, levelUp = false) {
    $('banner').className = '';
    $('banner').innerHTML = `<b></b><span></span>`;
    if (levelUp) { void $('banner').offsetWidth; $('banner').className = 'levelup'; }   // starts the animation afresh
    $('banner').querySelector('b').textContent = text;
    $('banner').querySelector('span').textContent = detail || '';
    $('banner').hidden = false;
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => { $('banner').hidden = true; }, levelUp ? 3600 : 2800);
  }

  // ---- damage meter: your group's last fight ----
  const meterBox = document.createElement('div');
  meterBox.id = 'meter';
  meterBox.className = 'frame';
  meterBox.hidden = true;
  document.body.appendChild(meterBox);          // outside the HUD, so the testing watch screen shows it too
  let fight = null;   // { base: dealt per player when it began, start, last, total }
  function meter(members) {
    if (!members.length) { meterBox.hidden = true; fight = null; return; }
    const now = performance.now() / 1000;
    const total = members.reduce((sum, m) => sum + (m.player.dealt || 0), 0);
    if (!fight) fight = { base: new Map(), before: new Map(members.map(m => [m.player, m.player.dealt || 0])), start: now, last: -1e9, total };
    if (total > fight.total) {
      // six quiet seconds and the next blow starts a new fight
      if (now - fight.last > 6) { fight.base = new Map(fight.before); fight.start = now; }
      fight.last = now;
    }
    fight.total = total;
    for (const m of members) fight.before.set(m.player, m.player.dealt || 0);
    meterBox.hidden = settings.meter === false || fight.last < 0;
    if (meterBox.hidden) return;
    const seconds = Math.max(1, fight.last - fight.start);
    const rows = members.map(m => ({ ...m, done: (m.player.dealt || 0) - (fight.base.get(m.player) || 0) })).filter(m => m.done > 0).sort((a, b) => b.done - a.done);
    const all = rows.reduce((sum, m) => sum + m.done, 0) || 1, top = rows[0]?.done || 1;
    const html = `<b>Damage · ${Math.round(seconds)}s <small>K</small></b>` + rows.map(m =>
      `<div class="dps"><i style="width:${Math.round(100 * m.done / top)}%"></i><span>${classIcon(m.classId)}<em></em></span><span>${Math.round(m.done / seconds)}/s · ${Math.round(100 * m.done / all)}%</span></div>`).join('');
    if (meterBox.dataset.text !== html + rows.map(m => m.name)) {
      meterBox.dataset.text = html + rows.map(m => m.name);
      meterBox.innerHTML = html;
      meterBox.querySelectorAll('em').forEach((e, i) => { e.textContent = rows[i].name; });
    }
  }
  function toggleMeter() { settings.meter = settings.meter === false; onSettings(); refresh(); if (!$('settings').hidden) renderSettings(); }

  // ---- per frame ----
  const tracker = document.createElement('div');
  tracker.id = 'quest';
  tracker.className = 'frame';
  tracker.hidden = true;
  $('bag').before(tracker);   // panels draw over it
  // the little arrow under a quest: one click asks, a second one skips it
  let skipAsk = null, skipT = 0;
  tracker.onclick = e => {
    const id = e.target.closest('.skip')?.dataset.id;
    if (!id) return;
    clearTimeout(skipT);
    if (skipAsk === id) { skipAsk = null; return getSim().log.skip(id); }
    skipAsk = id;
    skipT = setTimeout(() => { skipAsk = null; }, 3000);
  };
  let zoneId = null;
  function update() {
    const sim = getSim(), p = sim.player, c = sim.character, s = sim.stats();
    movable.use(c.name || c.classId);
    partyFrames();
    $('level').textContent = c.level;
    $('who').textContent = c.name || sim.cls.name;
    $('role').textContent = c.name ? sim.cls.name : sim.cls.role;
    if ($('myclass').dataset.id !== c.classId) $('myclass').innerHTML = classIcon($('myclass').dataset.id = c.classId);
    $('hp').style.width = 100 * p.hp / s.maxHp + '%';
    $('shield').style.width = Math.min(100, 100 * p.shield / s.maxHp) + '%';
    $('hpText').textContent = `${Math.ceil(p.hp)} / ${s.maxHp}` + (p.shield > 0 ? ` (+${Math.ceil(p.shield)})` : '');
    $('mana').style.width = 100 * p.mana / manaMax(c.level) + '%';
    $('manaText').textContent = `${Math.floor(p.mana)} / ${manaMax(c.level)}`;
    const pips = $('stamina'), most = sim.maxDodges();
    while (pips.children.length < most) element('pip', pips).appendChild(document.createElement('i'));
    while (pips.children.length > most) pips.lastChild.remove();
    [...pips.children].forEach((pip, i) => {
      const full = i < p.dodges;
      pip.classList.toggle('full', full);
      pip.firstChild.style.width = full ? '100%' : i === p.dodges ? 100 * p.dodgeT / DODGE_RECHARGE + '%' : '0';
    });
    const need = xpToNext(c.level), capped = c.level >= MAX_LEVEL;
    $('xp').style.width = capped ? '100%' : 100 * c.xp / need + '%';
    $('xpText').textContent = capped ? 'Max level' : `${c.xp} / ${need} XP`;
    $('points').hidden = !c.points;
    $('points').textContent = c.points;

    const tile = tileAt(p.x, p.z) || nearestTile(p.x, p.z);
    $('zone').textContent = tile.name;
    const here = LANDMARKS.find(l => Math.hypot(l.x - p.x, l.z - p.z) < l.r + 8);   // the name of the place you stand in
    $('zoneSub').textContent = here ? here.name : tile.levels ? `Levels ${tile.levels}` : tile.dungeon ? 'Dungeon' : 'Safe hub';
    if (tile.id !== zoneId) {
      if (zoneId) banner(tile.name, tile.levels ? `Levels ${tile.levels}` : tile.dungeon ? 'Dungeon' : 'Safe hub');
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
      $('tName').textContent = t.champion || t.def.name;
      $('tLevel').textContent = t.level;
      $('tHp').style.width = 100 * t.hp / t.maxHp + '%';
      showDebuffs($('tDebuffs'), t);
      $('tHpText').textContent = `${Math.ceil(t.hp)} / ${t.maxHp}`;
    }
    if (c.bar.join() !== builtBar) buildHotbar();   // e.g. after a talent reset
    slots.forEach((b, i) => {
      const id = c.bar[i];
      if (!id) return;
      const info = sim.skillInfo(id), cd = p.cds[id] || 0;
      b.classList.toggle('locked', !info.rank);
      b.classList.toggle('queued', p.queued === i);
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
    const goal = sim.quest(), followed = trackedQuest();
    tracker.hidden = !goal && !followed;
    const text = followed ? `<b>${followed.name}</b>${followed.task}<small>${rewardText(followed) ? rewardText(followed) + ' · ' : ''}L: quest log</small>${followed.skip ? `<button class="skip" data-id="${followed.id}" title="Skip this quest (no reward)">\u279C${skipAsk === followed.id ? ' Skip it? Click again' : ''}</button>` : ''}`
      : goal ? `<b>Travel</b>Head to ${goal.name}<small>Levels ${goal.levels}</small>` : '';
    if (tracker.dataset.text !== text) tracker.innerHTML = tracker.dataset.text = text;
    tips.refresh();
    drawMap($('minimap'), { cx: p.x, cz: p.z, scale: 1.8 });
    if (!$('map').hidden) drawWorldMap();
  }

  return {
    update, refresh, toggle, closeAll, openPanel, message, banner, openNpc, meter, toggleMeter,
    loading(area) {
      const tile = tiles.find(t => t.id === area);
      paintLoading($('loadingArt'), area);
      $('loadingName').textContent = tile.name;
      const { kinds, champion } = area === 'town' ? { kinds: [] } : loadingCast(area);
      $('loadingSub').textContent = [tile.levels ? `Levels ${tile.levels}` : tile.dungeon ? 'Dungeon' : 'Safe hub',
        kinds.map(k => MONSTERS[k].name).join(', '), champion && `Champion: ${champion.name}`].filter(Boolean).join('  ·  ');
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
