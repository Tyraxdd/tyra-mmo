// Everything drawn on top of the 3D view: frames, hotbar, panels, minimap and world map.
'use strict';

const $ = id => document.getElementById(id);

// The equipment screen: armour from head to foot in the upper rows, and under it each pair of jewellery side by side.
const DOLL_LEFT = ['helmet', 'shoulders', 'cloak', 'chest', 'earring1', 'ring1', 'trinket1'];
const DOLL_RIGHT = ['gloves', 'belt', 'pants', 'boots', 'earring2', 'ring2', 'trinket2'];
const DOLL_HANDS = ['weapon', 'necklace', 'offhand'];   // under the character

let pressSlot = null;       // set by view.js: what a click on a hotbar slot does
function createHud({ getSim, settings, onSettings, onChangeClass, portrait, picture, shot, party }) {
  const bestiary = createBestiaryUi({ getSim, shot });
  const PANELS = ['talents', 'spells', 'bag', 'map', 'gamemenu', 'settings', 'trainer', 'stash', 'talk', 'quests', 'bestiary', 'party', 'trade'];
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
  // Every spell of your class: what you know, and where the rest comes from. Press or drag one to put it on the bar.
  let bookOpen = null;      // the spell whose sub-talents are showing
  function renderSpells() {
    const el = $('spells'), scroll = el.scrollTop, sim = getSim(), c = sim.character;
    panel('spells', 'Spell book');
    const all = sim.cls.skills.concat(sim.trees.flatMap(t => t.nodes).filter(n => n.spell).map(n => sim.findSkill(n.id)))
      .filter((sk, i, list) => sk && list.findIndex(o => o?.id === sk.id) === i);
    const known = all.filter(sk => c.ranks[sk.id]).sort((a, b) => a.level - b.level);
    const talentSpells = new Set(sim.trees.flatMap(t => t.nodes).filter(n => n.spell).map(n => n.id));
    element('dim', el).textContent = 'Press a spell to put it on the bar or take it off. Or drag it to the slot you want.';
    const row = (sk, learned) => {
      const slot = c.bar.indexOf(sk.id);
      const b = button(el, '', () => {
        if (!learned) return;
        const free = c.bar.findIndex(id => !id);
        if (slot >= 0) sim.clearSlot(slot);
        else if (free >= 0) sim.placeSkill(free, sk.id);
        else return message('Your bar is full: drag the spell onto the slot you want to replace.');
        buildHotbar();
        renderSpells();
      });
      b.className = 'bookspell' + (learned ? '' : ' unknown') + (slot >= 0 ? ' onbar' : '');
      const info = learned ? sim.skillInfo(sk.id) : null;
      const detail = learned ? [`Rank ${c.ranks[sk.id]}`, `${info.cost} mana`, info.cd ? `${+info.cd.toFixed(1)}s cooldown` : ''].filter(Boolean).join(' · ')
        : talentSpells.has(sk.id) ? 'Unlocked in your talents' : `Taught by your trainer at level ${sk.level}`;
      b.innerHTML = `<span>${ICONS[sk.id]}</span><div><b>${sk.name}</b><small>${detail}</small></div><em>${slot >= 0 ? 'Slot ' + (slot + 1) : ''}</em>`;
      tips.attach(b, () => tips.spell(sk.id));
      if (learned) {
        b.draggable = true;
        b.ondragstart = e => e.dataTransfer.setData('text/plain', 'spell:' + sk.id);
      }
    };
    for (const sk of known) {
      row(sk, true);
      if (!sk.subs?.length) continue;
      const slots = subSlots(spellRank(c, sk.id)), taken = Math.min(chosenSubs(c, sk).length, slots), open = bookOpen === sk.id;
      const b = button(el, `${open ? '▾' : '▸'} Sub-talents ${slots ? `(${taken}/${slots} chosen)` : '(open at spell level 2)'}`, () => { bookOpen = open ? null : sk.id; renderSpells(); });
      b.className = 'booksubs';
      if (open) subPicker(el, sk, renderSpells);
    }
    const rest = all.filter(sk => !c.ranks[sk.id]).sort((a, b) => a.level - b.level);
    if (rest.length) element('section', el).textContent = 'Not learned yet';
    for (const sk of rest) row(sk, false);
    el.scrollTop = scroll;
  }
  function subPicker(into, sk, done = () => {}) {
    const sim = getSim(), c = sim.character;
    const subs = element('subs', into), picked = chosenSubs(c, sk).map(s => s.id);
    const level = spellRank(c, sk.id), slots = subSlots(level);
    element('dim', subs).textContent = `Spell level ${level}. ` + (slots
      ? `Choose up to ${slots} (${Math.min(picked.length, slots)}/${slots}). Click a chosen one to drop it.` : 'Sub-talents open at spell level 2.')
      + (slots === 1 ? ' A second opens at level 4.' : slots === 2 ? ' A third opens at level 6.' : '');
    for (const s of sk.subs) {
      const resting = picked.indexOf(s.id) >= slots;      // chosen, but the spell's level no longer covers it
      const b = button(subs, `${s.name}: ${s.desc}${resting ? ' (needs a higher spell level)' : ''}`, () => { sim.chooseSub(sk.id, s.id); done(); },
        !picked.includes(s.id) && picked.length >= slots);
      if (picked.includes(s.id)) b.className = 'chosen';
    }
  }
  function renderTalents() {
    // the window is drawn afresh on every click: both halves stay scrolled where they were
    const was = ['.talentmain', '.details'].map(q => $('talents').querySelector(q)?.scrollTop || 0);
    const sim = getSim(), c = sim.character, el = panel('talents', 'Talents');
    const bar = element('talentbar', el);
    element('dim', bar).textContent = `${c.points} point(s) to spend (two every three levels). Click a talent to read it, right-click to take a point back.`;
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
        // beside each later row: the points you have in this tree, out of what the row asks for
        const need = rowNeed(tree, tier), spent = sim.treePoints(tree);
        if (need) {
          const gate = element('tierneed' + (spent >= need ? ' open' : ''), row);
          gate.innerHTML = `<b>${Math.min(spent, need)}/${need}</b><small>${spent >= need ? 'open' : need - spent + ' more'}</small>`;
          gate.title = spent >= need ? `This row is open: it asks for ${need} points in ${tree.name}.` : `Spend ${need - spent} more point(s) in ${tree.name} to open this row.`;
        }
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
          // right-click takes one point back
          b.oncontextmenu = e => { e.preventDefault(); talent = node.id; sim.unlearn(node.id); renderTalents(); };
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
      if (c.ranks[node.id]) {
        const stuck = sim.unlearnBlocked(node.id);
        button(info, stuck || 'Take a point back', () => { sim.unlearn(node.id); renderTalents(); }, !!stuck).className = 'spend';
      }
      if (!sk) return;
    } else info.innerHTML = tips.spell(sk.id);
    if (sk && c.ranks[sk.id]) subPicker(info, sk);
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
  const rewardText = q => !q.xp && !q.coins ? '' : q.lift ? `Reward: ${getSim().character.level < q.lift ? `straight to level ${q.lift} and ` : ''}${q.coins} coins` : `Reward: ${Math.round(q.xp * XP_RATE * 100)}% of a level${q.pet ? ',' : ' and'} ${q.coins} coins${q.pet ? ' and the Little Slime pet' : ''}`;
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
  // While an item from your bag is in the air, the worn places it can go into light up.
  function showFits() {
    const sim = getSim(), item = held && held.from === 'bag' ? sim.character.bag.find(i => i.id === held.id) : null;
    for (const b of document.querySelectorAll('#bag [data-wear]')) b.classList.toggle('fits', !!item && b.dataset.wear === item.slot && sim.canWear(item));
  }
  function draggable(el, from, item, place) {
    el.draggable = true;
    el.ondragstart = e => { held = { from, id: item.id, place }; e.dataTransfer.setData('text/plain', 'item:' + item.id); tips.hide(); showFits(); };
    el.ondragend = () => { held = null; showFits(); };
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
      showFits();
      take(dropped);
    };
  }

  let openFilter = null;     // which of the pet and scrap filters is showing
let marked = null, sure = false;    // bag items ticked for breaking down together (null: not choosing)
  // Buttons under the bag. Finer or upgraded pieces ask once more: there is no getting them back.
  function scrapBar(el, sim) {
    const c = sim.character, row = element('scrapbar', el);
    const redraw = () => { sure = false; renderBag(); };
    if (!marked) {
      button(row, 'Scrap multiple', () => { marked = new Set(); selected = null; redraw(); }, !c.bag.length);
      return;
    }
    const chosen = c.bag.filter(it => marked.has(it.id));
    const worth = chosen.reduce((sum, it) => sum + sim.scrapValue(it), 0);
    const fine = chosen.filter(it => it.rarity !== 'common' || it.up).length;
    button(row, sure ? `Sure? ${fine} rare, epic or upgraded` : `Scrap ${chosen.length} (+${worth})`, () => {
      if (fine && !sure) { sure = true; return renderBag(); }
      marked = null; sure = false;
      for (const it of chosen) sim.salvage(it.id);
      renderBag();
    }, !chosen.length).className = 'scrapgo';
    button(row, 'Cancel', () => { marked = null; redraw(); });
    // a whole rarity at a press; upgraded, elite and dungeon boss pieces are only ticked by hand
    const picks = element('filters', el);
    element('dim', picks).textContent = 'Select all:';
    for (const { id } of RARITIES) {
      const all = c.bag.filter(it => it.rarity === id && !it.up && !it.boss && !it.elite), on = all.length > 0 && all.every(it => marked.has(it.id));
      const b = button(picks, `${id[0].toUpperCase() + id.slice(1)} (${all.length})`, () => { for (const it of all) on ? marked.delete(it.id) : marked.add(it.id); redraw(); }, !all.length);
      b.className = id + (on ? ' on' : '');
    }
    element('dim', el).textContent = 'Or click items in your bag to tick and untick them. Upgraded, elite and dungeon boss pieces are only ticked this way.';
  }

  // Your stats, in a column beside the inventory. Hovering one says exactly what it does.
  const sheet = document.createElement('div');
  sheet.id = 'statsheet';
  sheet.className = 'frame';
  sheet.hidden = true;
  $('bag').after(sheet);
  function renderSheet() {
    const sim = getSim(), c = sim.character, s = sim.stats(), auto = AUTO[c.classId];
    const main = STAT_NAMES[sim.cls.main], pct = n => +n.toFixed(1) + '%';
    const range = (a, b) => a === b ? a : a + '–' + b;
    const minion = sim.cls.skills.some(sk => sk.pet) ? ' Your minion has this too.' : '';
    const faster = s.haste > 0 ? pct(100 - 10000 / (100 + s.haste)) : '0%';
    const perPoint = (key, base) => {
      const does = [sim.cls.main === key ? '+' + +STAT_POWER.toFixed(2) + ' damage' : '', base].filter(Boolean);
      return does.length ? 'Each point gives ' + does.join(' and ') + ', before percentage bonuses.'
        : `Does nothing for a ${sim.cls.name}. Your damage comes from ${main}.`;
    };
    sheet.innerHTML = '<h3>Stats</h3>';
    const title = text => { element('section', sheet).textContent = text; };
    const row = (name, value, what) => {
      const r = element('statrow', sheet);
      r.innerHTML = `<span>${name}</span><b>${value}</b>`;
      tips.attach(r, () => `<b>${name}</b><div>${what}</div>`);
    };
    title('Offence');
    row('Damage', range(s.powerMin, s.powerMax), `Your spells hit for a share of this number: the higher it is, the harder every damage spell hits. It comes from your level, your weapon, ${main} and percentage bonuses.`);
    row('Healing', s.healing, 'Your heals and shields grow with this. It comes from your level, Intellect and percentage bonuses.');
    if (s.autoMax) row('Auto attack', range(s.autoMin, s.autoMax), `One swing or shot every ${auto.every}s once a fight has started. It grows only with your weapon's damage.`);
    row('Critical chance', pct(s.crit), `The chance that a hit is a critical one. You always have 5%, and each point of Luck adds ${+(0.3 * LUCK_WORTH).toFixed(2)}%. Talents can add more to single spells.` + minion);
    row('Critical damage', pct(150 * (1 + s.critdmg / 100)), 'What a critical hit does, compared with a normal one. It starts at 150%, and Luck raises it.' + minion);
    row('Haste', pct(s.haste), `Shortens spell cooldowns and cast times. Right now they are ${faster} shorter.` + (minion && ' Your minion attacks faster too.'));
    title('Defence');
    row('Health', s.maxHp, 'How much damage you can take. It comes from your level, Stamina (3 health a point) and percentage bonuses.');
    row('Armor', s.armor, `Takes ${pct(100 * armorCut(s.armor, c.level))} off ordinary hits. Each point counts for a little less than the one before. Marked attacks from elites and bosses take a share of your health and ignore armor: step out of them.` + minion);
    if (sim.cls.block) row('Block', pct(sim.cls.block), 'The chance to block an ordinary hit, which cuts it by 65%. Talents can add to it.');
    row('Dodge charges', 1 + s.dodge, `How many dodges you can store. A dodge keeps you from being hit for ${DODGE_SAFE}s, and one charge comes back every ${DODGE_RECHARGE}s.`);
    title('Other');
    row('Mana', manaMax(c.level), `Spells cost mana. About ${+manaRegen(c.level).toFixed(1)} comes back each second, ${REST_MANA} times as fast after ${REST_AFTER}s out of a fight. Talents and buffs can add to it.`);
    row('Move speed', '+' + pct(s.speed), 'How much faster than normal you run.');
    title('Attributes');
    const free = sim.freePoints();
    element('dim', sheet).textContent = free ? `${free} point(s) to spend (Shift-click adds 5)` : 'You get a point each level.';
    const attr = (name, key, what) => {
      row(name, s[key], `${what} Your level points and your gear together; you have put ${sim.character.attrs[key] || 0} here.`);
      const add = button(sheet.lastChild, '+', e => { sim.addAttr(key, e.shiftKey ? 5 : 1); renderBag(); }, !free);
      add.className = 'addattr';
    };
    attr('Strength', 'strength', perPoint('strength'));
    attr('Agility', 'agility', perPoint('agility'));
    attr('Intellect', 'intellect', perPoint('intellect', '+' + +STAT_POWER.toFixed(2) + ' healing'));
    attr('Stamina', 'stamina', perPoint('stamina', '+' + +STAMINA_HP.toFixed(2) + ' health'));
    attr('Luck', 'luck', `Each point gives +${+(0.3 * LUCK_WORTH).toFixed(2)}% critical chance and +${+(0.5 * LUCK_WORTH).toFixed(2)}% critical damage.`);
    button(sheet, 'Reset points', () => { sim.resetAttrs(); renderBag(); }, !Object.values(sim.character.attrs).some(Boolean)).className = 'resetattr';
    tips.refresh();
  }

  function renderBag() {
    const sim = getSim(), c = sim.character, s = sim.stats();
    const scroll = $('bag').scrollTop;
    const el = panel('bag', 'Character');
    renderSheet();
    sheet.hidden = false;

    const cell = (grid, item, type, place) => {
      const picking = marked && !place;   // only what is in the bag can be ticked
      const b = button(grid, '', () => {
        if (!picking) selected = item ? item.id : null;
        else if (item) { if (!marked.delete(item.id)) marked.add(item.id); sure = false; }
        renderBag();
      });
      b.className = 'cell' + (item ? ' has ' + item.rarity : '') + (item && item.id === selected ? ' selected' : '');
      if (place) b.dataset.wear = type;
      b.innerHTML = item ? `<span>${iconFor(item.slot, item)}</span>` : type ? `<span>${iconFor(type)}</span><small>${type}</small>` : '';
      if (item) tips.attach(b, () => tips.item(item));
      if (item?.elite) element('elitetag', b).textContent = 'Elite';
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

    // the pet slot: press it to change who follows you and gathers your loot
    const petRow = element('petslot', el), kind = sim.companion(), pet = COMPANIONS[kind];
    const owned = sim.character.slime !== false;
    const choices = [...(owned ? ['slime'] : []), ...(sim.petUnlocked() ? ['wisp'] : []), 'none'];
    const slot = button(petRow, '', () => sim.setCompanion(choices[(choices.indexOf(kind) + 1) % choices.length]));
    slot.className = 'cell' + (pet ? ' has common' : ' empty');
    slot.innerHTML = `<i class="pet ${kind}"></i>`;
    tips.attach(slot, () => `<b>${pet ? pet.name : 'No pet'}</b><div class="dim">${pet ? pet.about : 'Nobody gathers your loot.'} ${owned || sim.petUnlocked() ? 'Press to change.' : 'Pip gives you one for First Steps.'}</div>`);
    element('dim', petRow).textContent = 'Pet: ' + (pet ? pet.name : 'none');
    // the two rarity filters, each opening its row of four
    for (const [which, label] of [['pet', 'Pet picks up'], ['scrap', 'Auto scrap']]) {
      const b = button(petRow, label, () => { openFilter = openFilter === which ? null : which; refresh(); });
      b.className = 'filterbtn' + (openFilter === which ? ' open' : '');
    }
    if (openFilter) {
      const row = element('filters', el), scrap = openFilter === 'scrap';
      element('dim', row).textContent = scrap ? 'Break these into scrap as they are picked up:' : 'Your pet picks up:';
      for (const { id } of RARITIES) {
        const on = scrap ? !!c.autoScrap?.includes(id) : !c.petSkip?.includes(id);
        const b = button(row, id[0].toUpperCase() + id.slice(1), () => sim.setFilter(openFilter, id));
        b.className = id + (on ? ' on' : '');
      }
      if (scrap) element('dim', row).textContent = 'Elite and dungeon boss pieces are always kept.';
    }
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
      info.innerHTML = `<b class="${item.rarity}">${item.name}${item.up ? ' +' + item.up : ''}</b>${item.elite ? ' <span class="elitetag">Elite</span>' : ''} <span class="dim">${item.slot}${item.armorType ? ' · ' + item.armorType + (getSim().canWear(item) ? '' : ' (too heavy for you)') : ''}</span><br>${statText(item)}<br>`;
      if (place) button(info, 'Remove', () => sim.unequip(place));
      else {
        button(info, 'Equip', () => sim.equip(item.id));
        button(info, `Break down (+${sim.scrapValue(item)} scrap)`, () => sim.salvage(item.id));
        button(info, 'Trash', () => sim.discard(item.id));
      }
      upgradeRow(info, sim, item);
    }
    showFits();     // the window may be drawn again in the middle of a drag
    $('bag').scrollTop = scroll;
  }
  // What the next step would give, what it costs, and the button for it.
  function upgradeRow(info, sim, item) {
    const row = element('upgrade', info), step = item.up || 0;
    element('pips', row).innerHTML = Array.from({ length: UPGRADE_MAX }, (_, i) => `<i class="${i < step ? 'on' : ''}"></i>`).join('');
    if (step >= UPGRADE_MAX) { element('dim', row).textContent = 'Fully upgraded.'; return; }
    const next = sim.upgraded(item, step + 1), cost = sim.upgradeCost(item);
    const gains = Object.entries(next).map(([k, v]) => [k, tenth(v - item.stats[k])]).filter(([, n]) => n > 0).map(([k, n]) => `+${n} ${STAT_NAMES[k]}`);
    element('dim', row).textContent = `Next: ${gains.join(', ')}`;
    button(row, `Upgrade to +${step + 1}  (${cost.scrap} scrap, ${cost.coins} coins)`, () => sim.upgrade(item.id), !!sim.upgradeBlocked(item));
  }
  // Esc opens the menu; Options holds every setting, a page at a time.
  const OPTION_PAGES = [['game', 'Game'], ['interface', 'Interface'], ['graphics', 'Graphics'], ['sound', 'Sound'], ['controls', 'Controls'], ['about', 'About']];
  let page = 'game';
  function renderMenu() {
    const el = panel('gamemenu', 'Menu');
    button(el, 'Back to the game', closeAll);
    button(el, 'Options', () => toggle('settings'));
    button(el, 'Character select', () => { closeAll(); onChangeClass(); });
  }
  function renderSettings() {
    const el = panel('settings', 'Options');
    const tabs = element('row tabs', el);
    for (const [id, name] of OPTION_PAGES) {
      const b = button(tabs, name, () => { page = id; rebinding.id = null; renderSettings(); });
      if (page === id) b.className = 'chosen';
    }
    const section = name => { element('section', el).textContent = name; };
    const choices = (list, current, pick, kind = 'row') => {
      const row = element(kind, el);
      for (const [id, name] of list) {
        const b = button(row, name, () => { pick(id); onSettings(); renderSettings(); });
        if (current === id) b.className = 'chosen';
      }
    };
    const onOff = (name, on, set) => {
      const b = button(element('row', el), `${name}: ${on ? 'on' : 'off'}`, () => { set(!on); onSettings(); renderSettings(); });
      if (on) b.className = 'chosen';
    };
    const percent = (name, key, usual) => {
      const line = element('row', el), text = element('', line), bar = document.createElement('input');
      const write = () => { text.textContent = `${name}: ${Math.round((settings[key] ?? usual) * 100)}%`; };
      Object.assign(bar, { type: 'range', min: 0, max: 100, step: 5, value: Math.round((settings[key] ?? usual) * 100) });
      bar.oninput = () => { settings[key] = bar.value / 100; write(); onSettings(); };
      write();
      line.appendChild(bar);
    };
    if (page === 'game') {
      section('Camera');
      choices([['third', 'Behind you'], ['top', 'Top down']], settings.camera || 'third', id => { settings.camera = id; });
      section('Combat');
      percent("Other players' spells", 'others', 0.4);
      onOff('Screen shake', settings.shake !== false, on => { settings.shake = on; });
      onOff('Run into range to cast', !!settings.approach, on => { settings.approach = on; });
      element('dim', el).textContent = 'Casting at a target that is too far runs you there first. Moving yourself stops it.';
      onOff('Target the next of the pack on a kill', !!settings.packTarget, on => { settings.packTarget = on; });
      element('dim', el).textContent = 'When your target dies, the nearest of its group is targeted.';
      onOff('Movement skills go towards the mouse', !!settings.mouseMoves, on => { settings.mouseMoves = on; });
      element('dim', el).textContent = 'Dashes, leaps and blinks: on, they go where the mouse points (from behind, where the camera looks). Off, the way you are steering.';
      if (!ONLINE) {
        section('Testing');
        button(el, 'Gain 5 levels', () => getSim().testLevels(5));
        button(el, 'Put a gear set in my bag', () => { getSim().testGear(); message('A set of gear is in your bag (I).'); });
      }
    } else if (page === 'interface') {
      section('Interface size');
      choices(HUD_SIZES.map(([name], i) => [i, name]), settings.hud ?? 2, i => { settings.hud = i; sizeHud(); }, 'row sizes');
      section('Your character');
      onOff('Health, mana and stamina above your head', !!settings.overhead, on => { settings.overhead = on; });
      element('dim', el).textContent = 'The top down view always shows them.';
      section('Screen');
      const b = button(element('row', el), `Damage meter: ${settings.meter === false ? 'off' : 'on'} (${KEYS.label('k')})`, toggleMeter);
      if (settings.meter !== false) b.className = 'chosen';
      element('dim', el).textContent = 'Drag any window or part of the screen to move it (hold Alt for the cursor). Each character remembers its own.';
      button(el, 'Put everything back where it was', () => movable.reset());
    } else if (page === 'graphics') {
      const look = graphics(settings), note = text => { element('dim', el).textContent = text; };
      const own = key => value => { settings.gfx = { ...settings.gfx, [key]: value }; };
      const option = (name, key, list, help) => { section(name); choices(list, look[key], own(key)); note(help); };
      section('Quality');
      choices(['low', 'medium', 'high'].map(q => [q, q[0].toUpperCase() + q.slice(1)]), settings.quality, q => { settings.quality = q; delete settings.gfx; });
      note('Sets everything below at once. If the game stutters, start with Low.');
      option('Resolution', 'scale', [[0.5, '50%'], [0.7, '70%'], [1, '100%'], [1.4, '140%'], [2, 'Sharpest']],
        'How finely the picture is drawn. Lower is blurrier and much faster; menus stay sharp.');
      option('Shadows', 'shadows', [[0, 'Off'], [1024, 'Low'], [2048, 'Medium'], [4096, 'High']],
        'Sharpness of the sun\'s shadows. Off is a big gain.');
      onOff('Creature shadows', look.creatureShadows, own('creatureShadows'));
      note('Off keeps the shadows of the land but not of monsters. Helps in large packs.');
      option('Scenery detail', 'decor', [[0, 'Least'], [0.35, 'Some'], [0.75, 'Most'], [1, 'All']],
        'Grass, flowers, small plants and drifting specks.');
      option('View distance', 'view', [[0.6, 'Short'], [0.75, 'Medium'], [1, 'Far']],
        'How far you see before the haze. Nearer draws less. Only for the view from behind you.');
      option('Spell effects', 'effects', [[0.25, 'Fewest'], [0.5, 'Fewer'], [1, 'All']],
        'Sparks, petals and flames thrown by spells. Boss warnings are never changed.');
      onOff('Glow', look.bloom, own('bloom'));
      note('The soft light round bright things. Off helps older graphics cards.');
      section('Frame rate');
      choices([[0, 'No limit'], [30, '30'], [60, '60'], [120, '120']], settings.fpsLimit || 0, n => { settings.fpsLimit = n; });
      note('Frames a second at most. A limit keeps a laptop cooler and can make the pace steadier.');
      onOff('FPS counter', settings.fpsShown !== false, on => { settings.fpsShown = on; });
    } else if (page === 'sound') {
      section('Volume');
      percent('Effects', 'sound', 0.6);
      percent('Background', 'ambience', 0.4);
    } else if (page === 'controls') {
      section('Key bindings');
      element('dim', el).textContent = 'Click a key, then press the new one or a side mouse button (Esc cancels). A key already in use swaps places. Esc, Alt, Enter, Shift, Ctrl and the arrows stay as they are.';
      const list = element('binds', el);
      for (const [id, name] of KEY_ACTIONS) {
        const line = element('row bind', list);
        element('', line).textContent = name;
        const b = button(line, rebinding.id === id ? 'Press a key...' : KEYS.label(id, true), () => { rebinding.id = id; renderSettings(); });
        if (rebinding.id === id) b.className = 'chosen';
      }
      button(el, 'Back to the usual keys', () => { rebinding.id = null; KEYS.reset(); renderSettings(); });
      section('How to play');
    const K = id => KEYS.label(id);
    element('dim', el).innerHTML = [
      'Click the game to lock the mouse to it', `Move: ${K('w')} and ${K('s')} walk, ${K('a')} and ${K('d')} step sideways`,
      'Look around and turn: move the mouse', 'Cursor: hold Alt, press Esc, or open a window', 'Both buttons: walk forward',
      `Jump: ${K(' ')}`, `Dodge: ${K('shift')} (uses stamina)`, `Target: aim the dot at a monster and left click, or ${K('tab')}`,
      'Fighters and hunters also attack on their own once the fight is on',
      `Skills: ${K('1')} to ${K('8')} (drag from Talents onto the bar; drag off to remove)`,
      `Pick up loot / talk: ${K('f')}`, `Draw / put away staff: ${K('z')}`, `Sit to recover health and mana: ${K('x')}`,
      `Health potion ${K('q')} · Mana potion ${K('e')}`, `Talents ${K('t')} · Bag ${K('i')} · Map ${K('m')} · Close Esc`,
      'Zoom: mouse wheel', 'Top-down view: the walking keys move across the screen'].join('<br>');
    } else {
      section('Credits');
    element('dim', el).innerHTML = 'Icons from game-icons.net (CC BY 3.0) by Lorc, Delapouite, Skoll, sbed, Carl Olsen, Lucas, John Redman, Willdabeast, IronGamer, Felbrigg and DarkZaitzev, recoloured.<br>Models and sounds: Quaternius, Kay Lousberg, Kenney, Tennessippi, rubberduck, isaiah658 and others on opengameart.org.';
    }
    button(el, '\u2190 Back to the menu', () => toggle('gamemenu')).className = 'back';
  }

  // ---- re-binding keys ----
  const rebinding = { open: false, id: null };
  addEventListener('keydown', e => {
    if (!rebinding.id) return;
    if ($('settings').hidden) { rebinding.id = null; return; }
    e.preventDefault();
    e.stopImmediatePropagation();       // the press is the answer, not a game action
    const key = e.key.toLowerCase();
    if (key === 'escape' || KEYS.set(rebinding.id, key)) { rebinding.id = null; renderSettings(); }
    else message('That key cannot be bound.');
  }, true);
  const toolbarKeys = { talents: 't', spells: 'n', bag: 'i', map: 'm', quests: 'l', bestiary: 'j', party: 'p' };
  function labelKeys() {
    for (const [panelId, key] of Object.entries(toolbarKeys)) $('btn-' + panelId).querySelector('small').textContent = KEYS.label(key);
    for (const { type, b } of potionSlots) b.querySelector('small').textContent = KEYS.label(POTIONS[type].key);
    if (getSim()) buildHotbar();
  }
  KEYS.onChange = labelKeys;

  // ---- maps ----
  // The travel map is the owner's painting of the continent (assets/map/world.jpg). Click a region to see the
  // zones in it, drawn with pieces cut out of the same painting. The names and levels are written by the game,
  // on plaques over the painted ones, so they are always the real ones.
  const CROP = { x: 128, y: 108, w: 1418, h: 730 };     // the sea and land inside the painting's frame
  // one entry per region of BIOMES, all in the painting's own pixels: its outline, the painted label to cover,
  // a spot of bare ground, and the pieces to furnish its own view with (the first is its landmark)
  const LANDS_ON_MAP = [
    { edge: [135,830,200,700,200,620,290,500,370,490,470,520,555,600,560,640,520,700,500,760,440,830,300,830], name: [348,618,458,672], ground: [300,735],
      big: [276,482,140,138], bits: [[445,758,55,58],[340,700,55,55],[372,737,54,54],[455,541,56,56]] },
    { edge: [155,380,190,320,330,255,440,285,510,330,580,370,550,450,490,490,360,500,270,520,200,460], name: [306,374,436,428], ground: [255,420],
      big: [316,296,70,60], bits: [[190,348,42,52],[424,438,40,46],[470,338,42,48],[252,300,34,40]] },
    { edge: [580,370,640,345,790,410,870,450,940,500,975,520,900,650,870,670,720,640,620,620,560,600,548,520], name: [676,511,832,566], ground: [722,470],
      big: [642,430,56,68], bits: [[590,505,52,50],[648,562,62,40],[886,508,52,62],[752,422,42,44],[820,470,48,42]] },
    { edge: [800,350,905,345,985,300,1000,245,1080,270,1180,345,1110,440,1090,490,1040,505,940,500,870,450,790,410], name: [920,368,1042,422], ground: [1115,385],
      big: [950,282,80,84], bits: [[1038,300,44,66],[956,440,44,48],[1056,452,44,44],[888,335,34,70]] },
    { edge: [612,305,660,235,712,150,790,100,900,130,920,210,1000,245,985,300,905,345,760,345,660,335], name: [748,254,902,308], ground: [700,300],
      big: [772,112,145,125], bits: [[640,238,62,52]] },
    { edge: [890,680,975,520,1040,505,1100,490,1180,560,1260,620,1190,690,1180,780,1080,800,950,730], name: [1042,620,1156,674], ground: [1000,655],
      big: [1112,694,64,48], bits: [[1168,572,52,56],[996,718,56,36],[1064,540,46,42]] },
    { edge: [500,760,520,700,580,640,700,640,870,670,900,700,960,800,930,838,560,838,490,800], name: [618,724,732,779], ground: [640,795],
      big: [778,688,80,98], bits: [[556,668,46,48],[846,770,56,52]] },
    { edge: [335,190,450,90,640,80,712,150,660,235,610,290,520,300,420,250], name: [470,160,632,215], ground: [432,205],
      big: [512,110,78,56], bits: [[398,150,46,56],[622,188,40,52],[504,250,40,46]] },
    { edge: [1110,440,1190,380,1300,390,1460,430,1520,500,1470,600,1330,610,1260,620,1180,560,1100,490], name: [1198,470,1366,524], ground: [1180,520],
      big: [1200,388,94,74], bits: [[1378,414,68,62],[1410,530,56,50]] },
    { edge: [950,120,1100,80,1340,90,1355,150,1240,240,1150,300,1060,250,970,200], name: [1128,168,1235,222], ground: [1060,170],
      big: [1196,80,80,88], bits: [[1030,130,52,82],[1118,90,36,56]] },
    { edge: [1160,350,1200,285,1345,215,1470,240,1545,290,1520,420,1460,430,1300,390,1190,380], name: [1302,316,1445,370], ground: [1255,380],
      big: [1374,208,52,84], bits: [[1216,296,72,58],[1466,300,50,50]] },
    { edge: [1180,690,1260,620,1470,600,1540,640,1535,760,1420,838,1220,830,1180,780], name: [1325,722,1445,776], ground: [1250,700],
      big: [1336,634,84,84], bits: [[1246,756,72,62],[1470,700,56,60]] },
  ];
  // the zig-zag road a region's zones are strung along, in the map's own pixels
  const ROAD = [[300,575],[600,545],[915,600],[1135,455],[830,370],[455,330],[650,190]];
  const OPEN_ZONES = () => TILES.filter(t => t.levels && !t.dungeon);
  let mapRegion = null, painted = '';
  const painting = new Image();
  painting.onload = () => { painted = ''; cuts.clear(); };
  painting.src = 'assets/map/world.jpg';
  Object.assign($('mapCanvas'), { width: CROP.w, height: CROP.h });
  const mapClose = button($('map').querySelector('header'), '\u2715', () => toggle('map'));
  mapClose.id = 'mapclose';
  const mapBack = button($('map'), '\u2039 The whole continent', () => { mapRegion = null; mapTip.hidden = true; drawWorldMap(); });
  mapBack.id = 'mapback';
  const mapTip = element('frame', $('map'));
  mapTip.id = 'maptip';
  mapTip.hidden = true;

  const inside = (edge, x, y) => {
    let hit = false;
    for (let i = 0, j = edge.length - 2; i < edge.length; j = i, i += 2)
      if ((edge[i + 1] > y) !== (edge[j + 1] > y) && x < (edge[j] - edge[i]) * (y - edge[i + 1]) / (edge[j + 1] - edge[i + 1]) + edge[i]) hit = !hit;
    return hit;
  };
  const regionAt = (x, y) => LANDS_ON_MAP.findIndex(r => inside(r.edge, x + CROP.x, y + CROP.y));
  const openRegions = () => new Set(OPEN_ZONES().map(t => t.mapQ));
  const regionLevels = q => {
    const zones = OPEN_ZONES().filter(t => t.mapQ === q).map(t => t.levels.split('-').map(Number));
    return zones.length ? `${Math.min(...zones.map(z => z[0]))}-${Math.max(...zones.map(z => z[1]))}` : '';
  };

  const text = (g, words, x, y, size, color) => {
    g.font = `bold ${size}px "Palatino Linotype", Georgia, serif`; g.textAlign = 'center';
    g.lineJoin = 'round'; g.lineWidth = size / 5; g.strokeStyle = '#1a1020d0'; g.strokeText(words, x, y); g.fillStyle = color; g.fillText(words, x, y);
  };
  // a dark, gold-rimmed name plate, as on the painting
  function plaque(g, x, y, title, under, size = 27, least = 0) {
    g.font = `bold ${size}px "Palatino Linotype", Georgia, serif`;
    let w = g.measureText(title).width;
    g.font = `bold ${size * 0.74}px "Palatino Linotype", Georgia, serif`;
    w = Math.max(least, w + 30, g.measureText(under || '').width + 30);
    const h = under ? size * 2.2 : size * 1.5;
    g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, 12);
    g.fillStyle = '#221a1eec'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#d9b868'; g.stroke();
    text(g, title, x, y + (under ? -size * 0.12 : size * 0.34), size, '#fff3d8');
    if (under) text(g, under, x, y + size * 0.78, size * 0.74, '#f0d9a0');
  }
  function pin(g, x, y) {
    g.beginPath(); g.moveTo(x, y); g.lineTo(x - 14, y - 24); g.arc(x, y - 32, 16, Math.PI * 0.83, Math.PI * 0.17); g.closePath();
    g.fillStyle = '#ffd54a'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#3a2416'; g.stroke();
    g.beginPath(); g.arc(x, y - 32, 6, 0, Math.PI * 2); g.fillStyle = '#3a2416'; g.fill();
  }

  // A piece of the painting with the ground around it taken away.
  const cuts = new Map();
  function cut(rect) {
    const key = rect.join();
    if (cuts.has(key)) return cuts.get(key);
    const [x, y, w, h] = rect, piece = document.createElement('canvas');
    piece.width = w; piece.height = h;
    const g = piece.getContext('2d', { willReadFrequently: true });
    g.drawImage(painting, x, y, w, h, 0, 0, w, h);
    const image = g.getImageData(0, 0, w, h), d = image.data, gone = new Uint8Array(w * h), queue = [];
    const edge = [];
    for (let i = 0; i < w * h; i++) if (i % w === 0 || i % w === w - 1 || i < w || i >= w * (h - 1)) edge.push(i);
    const middle = [0, 1, 2].map(c => edge.map(i => d[i * 4 + c]).sort((a, b) => a - b)[edge.length >> 1]);
    const apart = (i, c) => Math.abs(d[i * 4] - c[0]) + Math.abs(d[i * 4 + 1] - c[1]) + Math.abs(d[i * 4 + 2] - c[2]);
    for (const i of edge) if (apart(i, middle) < 55) { gone[i] = 1; queue.push(i); }
    while (queue.length) {
      const i = queue.pop(), from = [d[i * 4], d[i * 4 + 1], d[i * 4 + 2]];
      for (const j of [i % w ? i - 1 : -1, i % w < w - 1 ? i + 1 : -1, i - w, i + w])
        if (j >= 0 && j < w * h && !gone[j] && apart(j, from) < 20 && apart(j, middle) < 60) { gone[j] = 1; queue.push(j); }
    }
    for (let i = 0; i < w * h; i++) {
      // what is left fades out towards the corners, so no square edges show
      const far = Math.hypot((i % w) / w - 0.5, Math.floor(i / w) / h - 0.5) * 2;
      d[i * 4 + 3] = gone[i] ? 0 : 255 * Math.max(0, Math.min(1, (1.12 - far) * 5));
    }
    g.putImageData(image, 0, 0);
    cuts.set(key, piece);
    return piece;
  }
  const stamp = (g, rect, x, y, scale) => { const piece = cut(rect), w = piece.width * scale, h = piece.height * scale; g.drawImage(piece, x - w / 2, y - h * 0.7, w, h); };
  // the painting's colour at a spot of bare ground
  function groundOf([x, y]) {
    const one = document.createElement('canvas'), g = one.getContext('2d');
    one.width = one.height = 1;
    g.drawImage(painting, x - 6, y - 6, 12, 12, 0, 0, 1, 1);
    return [...g.getImageData(0, 0, 1, 1).data].slice(0, 3);
  }
  const shade = (c, k) => `rgb(${c.map(v => Math.round(Math.max(0, Math.min(255, v * k))))})`;

  // Everything that can be clicked in the region now shown: its zones, the town and the dungeon doors.
  function regionSpots(q) {
    const spots = OPEN_ZONES().filter(t => t.mapQ === q).map((tile, i) => ({ tile, x: ROAD[i % ROAD.length][0], y: ROAD[i % ROAD.length][1] }));
    for (const spot of [...spots]) {
      for (const door of PORTALS) if (door.area === spot.tile.id && DUNGEONS[door.to]) {
        // beside its zone, on the first side with room for its name
        const places = [[190,-65],[-40,-150],[-200,-20],[-220,60],[220,50]].map(([dx, dy]) => ({ x: spot.x + dx, y: spot.y + dy }));
        const at = places.find(p => p.y > 165 && spots.every(o => Math.abs(o.x - p.x) > 190 || Math.abs(o.y - p.y) > 100)) || places[0];
        spots.push({ dungeon: DUNGEONS[door.to], gate: spot.tile, ...at });
      }
    }
    if (q === TILES[0].mapQ) spots.push({ tile: TILES[0], x: 185, y: 420 });
    return spots;
  }
  // The land of one region: an island in the painted sea, with its road and its scenery.
  function paintRegion(g, q, spots) {
    const land = LANDS_ON_MAP[q], ground = groundOf(land.ground);
    let seed = 5 + q * 977;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const sea = g.createRadialGradient(CROP.w / 2, CROP.h / 2, 200, CROP.w / 2, CROP.h / 2, 800);
    sea.addColorStop(0, '#5aa7c4'); sea.addColorStop(1, '#1f5478');
    g.fillStyle = sea;
    g.fillRect(0, 0, CROP.w, CROP.h);
    g.strokeStyle = '#ffffff22'; g.lineWidth = 2;
    for (let i = 0; i < 90; i++) { const x = rand() * CROP.w, y = rand() * CROP.h; g.beginPath(); g.arc(x, y, 14, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke(); }
    const coast = [];
    for (let i = 0; i < 72; i++) {
      const a = i / 72 * Math.PI * 2, r = 1 + 0.045 * Math.sin(a * 5 + q) + 0.03 * Math.sin(a * 11 + q * 3) + (rand() - 0.5) * 0.035;
      // squarish, so the corners of the map are land too
      const c = Math.cos(a), s = Math.sin(a);
      coast.push([CROP.w / 2 + Math.sign(c) * Math.abs(c) ** 0.7 * 665 * r, CROP.h / 2 + Math.sign(s) * Math.abs(s) ** 0.7 * 335 * r]);
    }
    const shore = () => { g.beginPath(); coast.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.closePath(); };
    g.lineJoin = 'round';
    shore(); g.lineWidth = 34; g.strokeStyle = '#bfe6ee55'; g.stroke();
    shore(); g.lineWidth = 16; g.strokeStyle = '#ecd9a4'; g.stroke();
    shore(); g.fillStyle = shade(ground, 1); g.fill();
    g.save(); shore(); g.clip();
    for (let i = 0; i < 260; i++) {
      g.beginPath(); g.ellipse(rand() * CROP.w, rand() * CROP.h, 20 + rand() * 70, 10 + rand() * 30, 0, 0, Math.PI * 2);
      g.fillStyle = shade(ground, rand() < 0.5 ? 0.9 : 1.1).replace('rgb', 'rgba').replace(')', ',0.35)'); g.fill();
    }
    g.restore();
    // the road from one zone to the next, and the tracks to the dungeon doors
    const zones = spots.filter(s => s.tile?.levels), paths = [zones.map(s => [s.x, s.y])];
    for (const s of spots.filter(s => s.dungeon || (s.tile && !s.tile.levels))) {
      const from = s.dungeon ? zones.find(z => z.tile === s.gate) : zones[0];
      paths.push([[from.x, from.y], [s.x, s.y]]);
    }
    const trace = path => {
      g.beginPath(); g.moveTo(...path[0]);
      for (let i = 1; i < path.length; i++) {
        const [ax, ay] = path[i - 1], [bx, by] = path[i], bend = (i % 2 ? 1 : -1) * 34;
        g.quadraticCurveTo((ax + bx) / 2, (ay + by) / 2 + bend, bx, by);
      }
    };
    g.lineCap = 'round';
    for (const path of paths) { trace(path); g.lineWidth = 20; g.strokeStyle = '#6b4a2a80'; g.stroke(); }
    for (const path of paths) { trace(path); g.lineWidth = 12; g.strokeStyle = '#ead29a'; g.stroke(); }
    const things = [{ rect: land.big, x: spots.some(s => s.dungeon) && zones.length > 6 ? 1060 : 985, y: 240, scale: 1.9 }];
    const clear = (x, y) => !spots.some(s => Math.abs(s.x - x) < 110 && y - s.y > -75 && y - s.y < 125)
      && !things.some(t => Math.hypot(t.x - x, (t.y - y) * 1.3) < (t.scale > 1.5 ? 170 : 66))
      && !(Math.abs(x - CROP.w / 2) < 250 && y < 150) && paths.every(p => p.every(([px, py], i) => {
        if (!i) return true;
        const [ax, ay] = p[i - 1], t = Math.max(0, Math.min(1, ((x - ax) * (px - ax) + (y - ay) * (py - ay)) / ((px - ax) ** 2 + (py - ay) ** 2)));
        return Math.hypot(x - ax - (px - ax) * t, y - ay - (py - ay) * t) > 42;
      }));
    for (let tries = 0; tries < 2400 && things.length < 58; tries++) {
      const x = 90 + rand() * (CROP.w - 180), y = 95 + rand() * (CROP.h - 150);
      if (!clear(x, y)) continue;
      things.push({ rect: land.bits[Math.floor(rand() * land.bits.length)], x, y, scale: 1.05 + rand() * 0.45 });
    }
    for (const t of things.sort((a, b) => a.y - b.y)) stamp(g, t.rect, t.x, t.y, t.scale);
  }
  function drawRegion(g, q) {
    const sim = getSim(), spots = regionSpots(q);
    paintRegion(g, q, spots);
    for (const s of spots) {
      const here = sim.area() === s.tile?.id;
      g.beginPath(); g.arc(s.x, s.y, 19, 0, Math.PI * 2);
      g.fillStyle = s.dungeon ? '#3a2048' : '#2c2430'; g.fill();
      g.lineWidth = 4; g.strokeStyle = here ? '#ffd54a' : '#d9b868'; g.stroke();
      g.beginPath(); g.moveTo(s.x, s.y - 11); g.lineTo(s.x + 7, s.y); g.lineTo(s.x, s.y + 11); g.lineTo(s.x - 7, s.y); g.closePath();
      g.fillStyle = s.dungeon ? '#c86bff' : sim.character.crystals.includes(s.tile.id) ? '#9ff4ff' : '#77708a'; g.fill();
      plaque(g, s.x, s.y + 56, s.dungeon ? s.dungeon.name : s.tile.name, s.dungeon ? `Dungeon \u00B7 Level ${s.dungeon.level}` : s.tile.levels ? `Level ${s.tile.levels}` : 'Safe ground', 22);
      if (here) pin(g, s.x, s.y - 22);
    }
    plaque(g, CROP.w / 2, 52, BIOMES[q][0], `Level ${regionLevels(q)}`, 34, 300);
    plaque(g, CROP.w / 2, CROP.h - 26, 'Click a place to see it. A lit crystal can be teleported to.', '', 21);
  }
  function drawContinent(g, ground) {
    const open = openRegions(), here = TILES.find(t => t.id === getSim().area());
    g.drawImage(painting, CROP.x, CROP.y, CROP.w, CROP.h, 0, 0, CROP.w, CROP.h);
    // the painting's own close button, under open sea
    g.drawImage(painting, 1418, 140, 60, 34, 1486 - CROP.x, 106 - CROP.y, 62, 36);
    let pinned = null;
    LANDS_ON_MAP.forEach((land, q) => {
      const [x0, y0, x1, y1] = land.name, x = (x0 + x1) / 2 - CROP.x, y = (y0 + y1) / 2 - CROP.y;
      plaque(g, x, y, BIOMES[q][0], open.has(q) ? `Level ${regionLevels(q)}` : 'Unexplored', 27, x1 - x0 + 8);
      if (ground && q === ground.mapQ) pinned = [x, y - 34];
    });
    if (pinned) pin(g, ...pinned);
    plaque(g, CROP.w / 2, CROP.h - 24, `You are in ${here.name}. Click a region to look inside.`, '', 22);
  }

  // drawn only when something on it changes
  function drawWorldMap() {
    const sim = getSim(), g = $('mapCanvas').getContext('2d');
    mapBack.hidden = mapRegion === null;
    if (!painting.complete || !painting.naturalWidth) return;
    const here = sim.area(), key = [mapRegion, here, sim.character.crystals.length].join();
    if (key === painted) return;
    painted = key;
    g.clearRect(0, 0, CROP.w, CROP.h);
    if (mapRegion !== null) return drawRegion(g, mapRegion);
    // in a dungeon you are where its door is
    drawContinent(g, DUNGEONS[here] ? TILES.find(t => t.id === PORTALS.find(k => k.to === here)?.area) : TILES.find(t => t.id === here));
  }

  $('mapCanvas').onclick = e => {
    const sim = getSim(), canvas = $('mapCanvas'), box = canvas.getBoundingClientRect();
    const x = (e.clientX - box.left) * canvas.width / box.width, y = (e.clientY - box.top) * canvas.height / box.height;
    const show = (title, lines, extra) => {
      mapTip.innerHTML = '';
      element('mapname', mapTip).textContent = title;
      for (const words of lines) element('dim', mapTip).textContent = words;
      extra?.();
      mapTip.hidden = false;
      // beside the click, kept inside the map
      const wide = canvas.clientWidth / canvas.width, high = canvas.clientHeight / canvas.height;
      mapTip.style.left = Math.max(4, Math.min(canvas.clientWidth - mapTip.offsetWidth - 4, canvas.offsetLeft + x * wide + 12)) + 'px';
      mapTip.style.top = Math.max(4, canvas.offsetTop + y * high - mapTip.offsetHeight - 6) + 'px';
    };
    mapTip.hidden = true;
    if (mapRegion === null) {
      const q = regionAt(x, y);
      if (q < 0) return;
      if (!openRegions().has(q)) return show(BIOMES[q][0], ['Unexplored', 'Not open yet']);
      mapRegion = q;
      return drawWorldMap();
    }
    const spot = regionSpots(mapRegion).find(s => Math.abs(x - s.x) < 85 && y - s.y > -30 && y - s.y < 85);
    if (!spot) return;
    if (spot.dungeon) return show(spot.dungeon.name, [`Level ${spot.dungeon.level} dungeon`, `Its door is in ${spot.gate.name}`]);
    const tile = spot.tile, lines = [tile.levels ? 'Levels ' + tile.levels : 'Safe ground'];
    const attuned = sim.character.crystals.includes(tile.id), here = sim.area() === tile.id;
    if (here) lines.push('You are here');
    else if (!attuned) lines.push('Touch its crystal to teleport there');
    show(tile.name, lines, () => { if (attuned && !here) button(mapTip, 'Teleport', () => { mapTip.hidden = true; getSim().teleport(tile.id); }); });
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
    if (DUNGEONS[quest.area]) {       // the Hive was handled above
      const door = PORTALS.find(k => k.id === quest.area + '-in');
      if (here === door.area) return door;
      return EXITS.find(e => e.from === here && (order(e.to) > order(here)) === (order(door.area) > order(here)));
    }
    const forward = order(quest.area) > order(here);
    return EXITS.find(e => e.from === here && (order(e.to) > order(here)) === forward);
  }
  // ---- the minimap's zoom and look-around ----
  const STARRED = { epic: '#c86bff', legendary: '#ff9a2e' };
  const ZOOMS = [0.75, 1.05, 1.45, 2, 2.8, 4, 5.6];
  const mini = { zoom: ZOOMS.includes(settings.mapZoom) ? settings.mapZoom : 2, x: 0, z: 0, drag: null };
  function lootStar(g, x, y, r, color) {
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = i * Math.PI / 5 - Math.PI / 2, k = i % 2 ? r * 0.45 : r;
      g.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k);
    }
    g.closePath();
    g.lineJoin = 'round'; g.lineWidth = 3.5; g.strokeStyle = '#120c1e'; g.stroke();
    g.fillStyle = color; g.fill();
    g.lineWidth = 1; g.strokeStyle = '#ffffffc0'; g.stroke();
  }
  const zoomBy = step => {
    mini.zoom = ZOOMS[Math.max(0, Math.min(ZOOMS.length - 1, ZOOMS.indexOf(mini.zoom) + step))];
    settings.mapZoom = mini.zoom;
    onSettings();
  };
  const recentre = () => { mini.x = mini.z = 0; $('mapHome').hidden = true; };
  {
    const map = $('minimap');
    // where on the canvas the pointer is, and what place in the world that is
    const spot = e => { const r = map.getBoundingClientRect(); return { x: (e.clientX - r.left) * map.width / r.width, y: (e.clientY - r.top) * map.height / r.height }; };
    $('mapIn').onclick = () => zoomBy(1);
    $('mapOut').onclick = () => zoomBy(-1);
    $('mapHome').onclick = recentre;
    map.addEventListener('wheel', e => { e.preventDefault(); e.stopPropagation(); zoomBy(e.deltaY < 0 ? 1 : -1); }, { passive: false });
    map.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      e.stopPropagation();
      mini.drag = spot(e);
      map.setPointerCapture(e.pointerId);
    });
    map.addEventListener('pointermove', e => {
      const at = spot(e);
      if (mini.drag) {
        mini.x -= (at.x - mini.drag.x) / mini.zoom;
        mini.z -= (at.y - mini.drag.y) / mini.zoom;
        mini.drag = at;
        if (Math.hypot(mini.x, mini.z) > 2) $('mapHome').hidden = false;
        return;
      }
      // name what is under the pointer
      const sim = getSim(), p = sim.player;
      const x = p.x + mini.x + (at.x - map.width / 2) / mini.zoom, z = p.z + mini.z + (at.y - map.height / 2) / mini.zoom;
      const near = list => list.find(o => Math.hypot(o.x - x, o.z - z) < 9 / mini.zoom);
      const drop = near(sim.drops), who = near(NPCS) || near(sim.monsters.filter(m => m.deadT <= 0 && (m.champion || m.elite || m.rare)));
      map.title = drop?.item ? drop.item.name : who ? who.name || who.champion || who.def.name : '';
    });
    map.addEventListener('pointerup', () => { mini.drag = null; });
    map.addEventListener('dblclick', recentre);
    addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input, textarea')) return;
      if (e.code === 'Equal' || e.code === 'NumpadAdd') zoomBy(1);
      else if (e.code === 'Minus' || e.code === 'NumpadSubtract') zoomBy(-1);
    });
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
    if (sim.area() === 'belfry' || DUNGEONS[sim.area()]?.halls) {    // the halls
      g.strokeStyle = '#' + (DUNGEONS[sim.area()].theme?.impact || 0xbfe4ff).toString(16).padStart(6, '0'); g.lineWidth = 2.5; g.lineCap = 'round';
      for (const [x1, z1, x2, z2] of BELFRY_WALLS) { g.beginPath(); g.moveTo(sx(x1), sz(z1)); g.lineTo(sx(x2), sz(z2)); g.stroke(); }
    }
    if (sim.area() === 'hive') {     // the maze
      g.strokeStyle = '#4a2c06'; g.lineWidth = 2.5; g.lineCap = 'round';
      for (const [x1, z1, x2, z2] of WALLS) { g.beginPath(); g.moveTo(sx(x1), sz(z1)); g.lineTo(sx(x2), sz(z2)); g.stroke(); }
    }
    for (const m of sim.monsters) if (m.deadT <= 0) dot(m.x, m.z, 2.5, m.angry ? '#ff3b30' : '#8c2f4d');
    const home = d => tileAt(d.x, d.z)?.id === sim.area();
    for (const d of sim.drops) if (home(d) && !STARRED[d.item?.rarity]) dot(d.x, d.z, 2.5, '#ffe14d');
    for (const m of sim.monsters) if (m.elite && m.deadT <= 0) dot(m.x, m.z, 4.5, '#ff6a2a');
    for (const m of sim.monsters) if (m.rare && m.deadT <= 0) { dot(m.x, m.z, 6, '#1b1530'); dot(m.x, m.z, 4.5, m.rare === 'golden' ? '#ffd34a' : '#ff8a3a'); }
    for (const n of NPCS) dot(n.x, n.z, 3, '#4aa8ff');
    for (const e of EXITS) dot(e.x, e.z, 4, '#9ff4ff');
    for (const k of CRYSTALS) dot(k.x, k.z, 4.5, '#d58cff');
    // epic and legendary drops: held on the edge of the map when they lie beyond it
    for (const d of sim.drops) {
      const color = STARRED[d.item?.rarity];
      if (!color || !home(d)) continue;
      const dx = sx(d.x) - w / 2, dz = sz(d.z) - h / 2, far = Math.max(Math.abs(dx) / (w / 2 - 14), Math.abs(dz) / (h / 2 - 14), 1);
      lootStar(g, w / 2 + dx / far, h / 2 + dz / far, d.item.rarity === 'legendary' ? 11 : 9.5, color);
    }
    const p = sim.player, goal = goalSpot(), event = sim.event();
    // invasions and world bosses, wherever they are: one that is off the map is held on its round rim, with an
    // arrow pointing the way (other grounds' ones are drawn smaller). Dungeons lie apart from the open world.
    const outdoors = !DUNGEONS[sim.area()];
    for (const e of outdoors ? sim.allEvents() : event ? [event] : []) {
      const dx = sx(e.x) - w / 2, dz = sz(e.z) - h / 2, d = Math.max(Math.abs(dx), Math.abs(dz)), rim = w / 2 - 18, off = d > rim;
      const here = e.zone === sim.area(), r = here ? 10 : 8;
      const ex = off ? w / 2 + dx / d * rim : sx(e.x), ez = off ? h / 2 + dz / d * rim : sz(e.z);
      if (off) {
        g.save(); g.translate(ex, ez); g.rotate(Math.atan2(dz, dx));
        g.beginPath(); g.moveTo(r + 8, 0); g.lineTo(r - 1, -6); g.lineTo(r - 1, 6); g.closePath();
        g.fillStyle = '#ffe2a0'; g.strokeStyle = '#1b1530'; g.lineWidth = 2; g.stroke(); g.fill();
        g.restore();
      }
      g.beginPath(); g.arc(ex, ez, r, 0, Math.PI * 2); g.fillStyle = '#c22a1e'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#ffe2a0'; g.stroke();
      g.font = `bold ${here ? 13 : 11}px sans-serif`; g.textAlign = 'center'; g.fillStyle = '#fff'; g.fillText(e.boss ? '★' : '⚔', ex, ez + 4.5);
    }
    // the champion your quest here asks for is always marked, followed or not: on the rim, with an arrow, when off the map
    const bounty = sim.bounty();
    for (const m of bounty ? [bounty] : []) {
      const dx = sx(m.x) - w / 2, dz = sz(m.z) - h / 2, d = Math.max(Math.abs(dx), Math.abs(dz)), rim = w / 2 - 16, off = d > rim;
      const ex = off ? w / 2 + dx / d * rim : sx(m.x), ez = off ? h / 2 + dz / d * rim : sz(m.z);
      if (off) {
        g.save(); g.translate(ex, ez); g.rotate(Math.atan2(dz, dx));
        g.beginPath(); g.moveTo(15, 0); g.lineTo(6, -6); g.lineTo(6, 6); g.closePath();
        g.fillStyle = '#ffd34a'; g.strokeStyle = '#1b1530'; g.lineWidth = 2; g.stroke(); g.fill();
        g.restore();
      }
      g.beginPath(); g.arc(ex, ez, 8, 0, Math.PI * 2); g.fillStyle = '#ff6a2a'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#ffd34a'; g.stroke();
      g.font = 'bold 11px sans-serif'; g.textAlign = 'center'; g.fillStyle = '#fff'; g.fillText('!', ex, ez + 4);
    }
    if (goal && !(goal.champion && bounty)) {       // held on the rim of the map when it is further off than the map shows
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
    if (!$('spells').hidden) renderSpells();
    if (!$('bag').hidden) renderBag();
    if (!$('trainer').hidden) renderTrainer();
    if (!$('stash').hidden) renderStash();
    if (!$('quests').hidden) renderQuests();
    if (!$('bestiary').hidden) bestiary.render(panel('bestiary', 'Bestiary'));
    if (!$('party').hidden) renderParty();
  }
  function closeAll() {
    marked = null; sure = false; tips.hide(); for (const id of PANELS) $(id).hidden = true; sheet.hidden = true; }
  function toggle(id) {
    const open = $(id).hidden;
    closeAll();
    if (open && id === 'bestiary') bestiary.reset();
    $(id).hidden = !open;
    refresh();
    if (open && id === 'settings') renderSettings();
    if (open && id === 'gamemenu') renderMenu();
  }
  for (const id of ['talents', 'spells', 'bag', 'map', 'quests', 'bestiary', 'party']) $('btn-' + id).onclick = () => toggle(id);
  $('btn-settings').onclick = () => toggle('gamemenu');
  // a pressed button gives up the keyboard, or a later Enter would press it again out of nowhere
  addEventListener('click', e => e.target.closest?.('button')?.blur());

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
  // A spell coming off its wait flashes on the bar, and its picture rises over it for a moment.
  const readyRow = element('', $('hotbar').parentElement);
  readyRow.id = 'ready';
  const waiting = new Map();      // spells being waited for
  function showReady(id, slot) {
    const sk = getSim().skillInfo(id).sk, card = element('readycard', readyRow);
    card.innerHTML = `<span>${ICONS[id]}</span><b>${sk.name}</b>`;
    card.addEventListener('animationend', e => { if (e.target === card) card.remove(); });
    while (readyRow.children.length > 4) readyRow.firstChild.remove();
    slot.classList.remove('isready');
    void slot.offsetWidth;        // so the flash starts over
    slot.classList.add('isready');
  }
  function buildHotbar() {
    builtBar = getSim().character.bar.join();
    const sim = getSim(), bar = $('hotbar');
    bar.innerHTML = '';
    tips.hide();
    slots = sim.character.bar.map((id, i) => {
      const b = button(bar, '', () => (pressSlot || (n => getSim().cast(n, true)))(i));
      b.innerHTML = `<small>${KEYS.label(String(i + 1))}</small>` + (id ? `<span>${ICONS[id]}</span><i></i><em></em>` : '');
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
    b.innerHTML = `<small>${KEYS.label(potion.key)}</small><span>${potionIcon(type)}</span><i></i><em></em>`;
    return { type, b };
  });

  labelKeys();

  // ---- messages ----
  function message(text, rarity) {
    const e = element('line' + (rarity ? ' ' + rarity : ''), $('log'));
    e.textContent = text;
    while ($('log').children.length > 6) $('log').firstChild.remove();
    setTimeout(() => e.remove(), 8000);
  }
  let bannerTimer = 0;
  // Someone is asking for you: a card that waits to be answered, without taking the mouse from you.
  const calls = [];
  function summons(ev) {
    calls.push(ev);
    if (calls.length === 1) showSummons();
  }
  function showSummons() {
    const card = $('summons'), ev = calls[0];
    card.hidden = !ev;
    if (!ev) return;
    card.innerHTML = '<small></small><b></b><span></span><div><button class="go">Lead me there</button><button class="later">Later</button></div><em>Hold Alt to click</em>';
    card.querySelector('small').textContent = 'New quest';
    card.querySelector('b').textContent = ev.quest;
    card.querySelector('span').textContent = `${ev.who}, ${ev.title}, is waiting by the dungeon door in ${ev.zone}. Go and hear them out.`;
    const next = () => { calls.shift(); showSummons(); };
    card.querySelector('.go').onclick = () => { getSim().character.tracked = ev.id; next(); };
    card.querySelector('.later').onclick = next;
  }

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
  let fight = null;   // { base: dealt per player when it began, start, last, total }; By: the same, split by source
  // Hovering a name shows where that player's damage came from, in a box beside the meter.
  const breakBox = document.createElement('div');
  breakBox.id = 'meterbreak';
  breakBox.className = 'frame';
  breakBox.hidden = true;
  document.body.appendChild(breakBox);
  let hovered = null;
  const SOURCES = { auto: 'Auto attack', pet: 'Pet', poison: 'Poison', bleed: 'Bleed', burn: 'Burn', thorns: 'Thorns', other: 'Other' };
  meterBox.addEventListener('pointermove', e => { const row = e.target.closest('.dps'); hovered = row ? row.querySelector('em').textContent : null; breakdown(); });
  meterBox.addEventListener('pointerleave', () => { hovered = null; breakdown(); });
  let shown = [];     // the meter's rows, for the breakdown
  function breakdown() {
    const m = meterBox.hidden ? null : shown.find(r => r.name === hovered);
    breakBox.hidden = !m;
    if (!m) return;
    const was = fight?.baseBy.get(m.player) || {};
    const parts = Object.entries(m.player.dealtBy || {}).map(([by, total]) => ({ by, done: total - (was[by] || 0) })).filter(x => x.done > 0).sort((a, b) => b.done - a.done);
    const all = parts.reduce((sum, x) => sum + x.done, 0) || 1, top = parts[0]?.done || 1;
    const label = by => CLASSES[m.classId]?.skills.find(sk => sk.id === by)?.name || SOURCES[by] || by;
    const html = '<b><em></em></b>' + parts.map(x =>
      `<div class="dps"><i style="width:${Math.round(100 * x.done / top)}%"></i><span>${label(x.by)}</span><span>${Math.round(x.done)} · ${Math.round(100 * x.done / all)}%</span></div>`).join('');
    if (breakBox.dataset.text !== html + m.name) { breakBox.dataset.text = html + m.name; breakBox.innerHTML = html; breakBox.querySelector('em').textContent = m.name; }
    const at = meterBox.getBoundingClientRect(), own = breakBox.getBoundingClientRect(), zoom = own.width / breakBox.offsetWidth || 1;
    // beside the meter, on whichever side has room
    const left = at.left - own.width - 8 >= 0 ? at.left - own.width - 8 : at.right + 8;
    breakBox.style.left = left / zoom + 'px';
    breakBox.style.top = Math.max(4, Math.min(at.top, innerHeight - own.height - 4)) / zoom + 'px';
  }
  function meter(members) {
    if (!members.length) { meterBox.hidden = breakBox.hidden = true; fight = null; return; }
    const now = performance.now() / 1000;
    const total = members.reduce((sum, m) => sum + (m.player.dealt || 0), 0);
    const by = () => new Map(members.map(m => [m.player, { ...m.player.dealtBy }]));
    if (!fight) fight = { base: new Map(), baseBy: new Map(), before: new Map(members.map(m => [m.player, m.player.dealt || 0])), beforeBy: by(), start: now, last: -1e9, total };
    if (total > fight.total) {
      // six quiet seconds and the next blow starts a new fight
      if (now - fight.last > 6) { fight.base = new Map(fight.before); fight.baseBy = fight.beforeBy; fight.start = now; }
      fight.last = now;
    }
    fight.total = total;
    for (const m of members) fight.before.set(m.player, m.player.dealt || 0);
    fight.beforeBy = by();
    meterBox.hidden = settings.meter === false || fight.last < 0;
    if (meterBox.hidden) { breakBox.hidden = true; return; }
    const seconds = Math.max(1, fight.last - fight.start);
    const rows = members.map(m => ({ ...m, done: (m.player.dealt || 0) - (fight.base.get(m.player) || 0) })).filter(m => m.done > 0).sort((a, b) => b.done - a.done);
    const all = rows.reduce((sum, m) => sum + m.done, 0) || 1, top = rows[0]?.done || 1;
    const html = `<b>Damage · ${Math.round(seconds)}s <small>${KEYS.label('k')}</small></b>` + rows.map(m =>
      `<div class="dps"><i style="width:${Math.round(100 * m.done / top)}%"></i><span>${classIcon(m.classId)}<em></em></span><span>${Math.round(m.done / seconds)}/s · ${Math.round(100 * m.done / all)}%</span></div>`).join('');
    if (meterBox.dataset.text !== html + rows.map(m => m.name)) {
      meterBox.dataset.text = html + rows.map(m => m.name);
      meterBox.innerHTML = html;
      meterBox.querySelectorAll('em').forEach((e, i) => { e.textContent = rows[i].name; });
    }
    shown = rows;
    breakdown();
  }
  function toggleMeter() { settings.meter = settings.meter === false; onSettings(); refresh(); if (!$('settings').hidden) renderSettings(); }

  // While you are hidden the edges of the screen sink into shadow.
  const veil = document.createElement('div');
  veil.id = 'stealthveil';
  $('game').after(veil);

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
    const other = !id && e.target.closest('.also')?.dataset.id;      // a click on another quest follows it
    if (other) getSim().character.tracked = other;
    if (!id) return;
    clearTimeout(skipT);
    if (skipAsk === id) { skipAsk = null; return getSim().log.skip(id); }
    skipAsk = id;
    skipT = setTimeout(() => { skipAsk = null; }, 3000);
  };
  let zoneId = null;
  // Online, the server says how far a cast has got only twenty times a second: the bar runs on your own clock
  // between its words, never behind them and never more than a moment ahead.
  let castShown = null;
  function castDone(cast) {
    const now = performance.now() / 1000;
    if (!castShown || castShown.id !== cast.id || castShown.total !== cast.total || cast.t < castShown.heard - 0.05) castShown = { id: cast.id, total: cast.total, t: cast.t };
    else castShown.t = Math.min(cast.total, Math.max(cast.t, Math.min(castShown.t + now - castShown.when, cast.t + 0.3)));
    Object.assign(castShown, { heard: cast.t, when: now });
    return castShown.t / cast.total;
  }
  function minionFrame(sim) {
    const p = sim.player, pet = p.pet, box = $('minion');
    const back = !pet && p.petDown > 0 && sim.cls.skills.some(sk => sk.pet === p.petType && sim.character.ranks[sk.id]);
    box.hidden = !(pet || back);
    $('allies').style.marginTop = box.hidden ? '' : '56px';      // the others' frames make room
    if (box.hidden) return;
    const type = pet ? pet.type : p.petType;
    if (box.dataset.type !== type) {
      box.dataset.type = type;
      $('minionface').src = `assets/monsters/${type}_face.png`;
    }
    $('minionname').textContent = type === 'demon' ? 'Demon' : type === 'reaver' ? 'Fel Reaver' : p.twin ? 'Twin Imps' : 'Imp';
    $('minionhp').style.width = (pet ? Math.max(0, 100 * pet.hp / pet.maxHp) : 0) + '%';
    $('minionhpText').textContent = pet ? `${Math.ceil(Math.max(0, pet.hp))} / ${pet.maxHp}` : `Back in ${Math.ceil(p.petDown)}s`;
    box.classList.toggle('down', !pet);
  }

  function update() {
    const sim = getSim(), p = sim.player, c = sim.character, s = sim.stats();
    minionFrame(sim);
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
    const spare = sim.freePoints();
    $('attrpoints').hidden = !spare;
    $('attrpoints').textContent = spare;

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
    if (near) $('prompt').textContent = `[${KEYS.label('f')}] ${near.name} · ${near.title}`;
    if (visiting && dist(p, visiting) > INTERACT_RANGE + 2) {
      visiting = null;
      for (const id of ['trainer', 'stash', 'talk']) $(id).hidden = true;
    }
    const chasing = sim.chasing();
    $('chasing').hidden = !chasing;
    $('chasing').textContent = `${chasing} chasing you`;

    veil.classList.toggle('on', p.stealth > 0 && p.deadT <= 0);

    const t = p.target;
    $('target').hidden = !t;
    if (t) {
      $('tName').textContent = t.champion || (t.keen ? 'Veteran ' : '') + t.def.name;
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
      b.classList.toggle('proc', p.instant === id);      // a talent has made this one instant: it glows until used
      b.classList.toggle('queued', p.queued === i);
      if (info.sk.spends) b.classList.toggle('proc', (p.charges || 0) >= CHARGE_MAX);
      b.classList.toggle('oom', !!info.rank && (p.mana < (info.sk.channel ? info.cost / info.sk.channel : info.cost) || (p.charges || 0) < (info.sk.needs || 0) || (!!info.sk.fromShadow && !(p.stealth > 0 || p.shadowT > 0))));
      // the shade shows whichever is longer: this spell's cooldown or the global one
      const shade = Math.max(cd ? cd / info.cd : 0, info.rank ? p.gcd / GCD : 0);
      b.querySelector('i').style.height = 100 * shade + '%';
      b.querySelector('em').textContent = cd > 0 ? Math.ceil(cd) : '';
      // only waits long enough to be worth announcing
      if (cd > 0 && info.cd >= 3) waiting.set(id, true);
      else if (cd <= 0 && waiting.delete(id) && p.deadT <= 0) showReady(id, b);
    });
    for (const { type, b } of potionSlots) {
      const cd = sim.potionCds[type];
      b.title = `${POTIONS[type].name}: restores ${Math.round(sim.potionPct(type) * 100)}% ${type}`;
      b.querySelector('i').style.height = 100 * cd / POTION_CD + '%';
      b.querySelector('em').textContent = cd > 0 ? Math.ceil(cd) : '';
    }
    const charges = c.ranks.barrage ? p.charges || 0 : 0, started = c.ranks.barrage && p.sparks > 0;
    $('charges').hidden = !started;
    if (started) $('charges').innerHTML = Array.from({ length: CHARGE_MAX }, (_, i) => `<i class="${i < charges ? 'on' : ''}" style="--part:${Math.max(0, Math.min(1, p.sparks / CHARGE_SPARKS - i))}"></i>`).join('');
    $('castbar').hidden = !p.casting;
    if (!p.casting) castShown = null;
    if (p.casting) {
      // a channel runs down, marked where each shot leaves
      const ticks = p.casting.ticks, done = castDone(p.casting);
      $('castbar').classList.toggle('channel', !!ticks);
      if (ticks) $('castbar').style.setProperty('--tick', 100 / ticks + '%');
      $('castfill').style.width = 100 * (ticks ? 1 - done : done) + '%';
      $('castbar').style.setProperty('--safe', 100 * CAST_SAFE + '%');
      $('castname').textContent = sim.findSkill(p.casting.id).name;
    }
    const goal = sim.quest(), followed = trackedQuest();
    tracker.hidden = !goal && !followed;
    // the followed quest first, then the rest of what you have under way, five in all
    const also = followed ? sim.log.entries().filter(r => r.id !== followed.id).slice(0, 4) : [];
    const text = followed ? `<b>${followed.name}</b>${followed.task}<small>${rewardText(followed) ? rewardText(followed) + ' · ' : ''}${KEYS.label('l')}: quest log</small>${followed.skip ? `<button class="skip" data-id="${followed.id}" title="Skip this quest (no reward)">\u279C${skipAsk === followed.id ? ' Skip it? Click again' : ''}</button>` : ''}`
        + also.map(r => `<div class="also" data-id="${r.id}" title="Click to follow"><b>${r.name}</b>${r.task}</div>`).join('')
      : goal ? `<b>Travel</b>Head to ${goal.name}<small>Levels ${goal.levels}</small>` : '';
    if (tracker.dataset.text !== text) tracker.innerHTML = tracker.dataset.text = text;
    tips.refresh();
    drawMap($('minimap'), { cx: p.x + mini.x, cz: p.z + mini.z, scale: mini.zoom });
    if (!$('map').hidden) drawWorldMap();
    else { mapTip.hidden = true; mapRegion = null; }
  }

  // Said once, on reaching the level where the open world turns hard.
  function steep(late) {
    closeAll();
    $('talk').hidden = false;
    const el = panel('talk', late ? `Level ${LATE_FROM}: the long road` : `Level ${STEEP_FROM}: the road gets steeper`);
    element('', el).textContent = late
      ? `The last fifty levels are the slowest: each one asks for ${Math.round((LATE_BY - 1) * 100)}% more experience. In return, special packs now gather twice as often where you hunt, and they always leave gear. The Shadowlands and the Abyss lie ahead.`
      : 'From here the difficulty rises sharply. Monsters outside dungeons are far tougher and hit much harder. You may need to farm better gear or change your build to push further.';
    button(el, 'I understand', closeAll);
  }

  return {
    steep, summons, update, refresh, toggle, closeAll, openPanel, message, banner, openNpc, meter, toggleMeter,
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
    start() { zoneId = null; visiting = null; $('loading').hidden = true; calls.length = 0; $('summons').hidden = true; closeAll(); buildHotbar(); $('log').innerHTML = ''; $('banner').hidden = true; },
  };
}
