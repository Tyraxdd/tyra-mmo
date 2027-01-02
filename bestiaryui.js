// The bestiary screen (J): grounds on the left, their creatures in the middle, the open page on the right.
'use strict';

const HABITS = {
  jelly: 'Hops the last stretch to reach you.',
  shroom: 'Bursts into a cloud of spores when it falls. Step back.',
  treant: 'Sends roots up under your feet. Move off the circle.',
  beetle: 'Curls into its shell and takes far less damage for a moment.',
  wolf: 'Comes round your side, then lunges.',
  boar: 'Lines you up and charges. Step sideways.',
  goblin: 'Runs for help when badly hurt.',
  wisp: 'Slips away when you get close.',
  penguin: 'Slides at you on its belly. Step sideways.',
  yeti: 'Slams the ground around itself.',
  golem: 'Hardens once it is half broken.',
  bee: 'Fights as one with its swarm.',
};

function createBestiaryUi({ getSim, shot }) {
  let area = null, open = null;      // which grounds and which page are showing
  let tab = 'creatures';
  const make = (tag, className, parent, text) => {
    const e = document.createElement(tag);
    e.className = className;
    if (text !== undefined) e.textContent = text;
    parent.appendChild(e);
    return e;
  };
  const picture = (parent, page, known) => {
    const img = make('img', known ? '' : 'unseen', parent);
    img.src = shot(page);
    img.alt = known ? page.name : 'Not yet known';
    img.draggable = false;
    return img;
  };
  const meter = (parent, value) => { make('i', '', make('div', 'meterbar', parent)).style.width = Math.min(100, value * 100) + '%'; };

  function render(el) {
    const sim = getSim(), book = bestiaryOf(sim.character), pages = bestiaryPages();
    const kills = p => book.kills[p.id] || 0, known = p => kills(p) >= p.steps[0].n;
    const done = p => p.steps.filter(s => kills(p) >= s.n).length;
    const areas = [...new Map(pages.map(p => [p.area, p.where])).entries()];
    if (!areas.some(([id]) => id === area)) area = areas.some(([id]) => id === sim.area()) ? sim.area() : areas[0][0];
    const here = pages.filter(p => p.area === area);
    if (!here.includes(open)) open = here[0];

    const total = sim.bonus(), top = make('div', 'booktop', el);
    for (const [value, label] of [[`+${total.dmg.toFixed(2)}%`, 'damage'], [`+${total.hp.toFixed(2)}%`, 'health'],
      [`${pages.filter(known).length} / ${pages.length}`, 'pages'], [`${Object.keys(book.trophies).length} / ${pages.length}`, 'trophies']]) {
      const chip = make('div', 'bookchip', top);
      make('b', '', chip, value);
      make('span', '', chip, label);
    }

    const tabs = make('div', 'booktabs', el);
    for (const [id, label] of [['creatures', 'Creatures'], ['titles', 'Titles and rewards'], ['ranks', 'Hunting board']]) {
      const b = make('button', id === tab ? 'on' : '', tabs, label);
      b.onclick = () => { tab = id; draw(el); };
    }
    if (tab === 'titles') return rewards(el, sim);
    if (tab === 'ranks') return board(el, sim);

    const body = make('div', 'book', el), list = make('div', 'bookzones', body);
    for (const [id, name] of areas) {
      const mine = pages.filter(p => p.area === id), b = make('button', id === area ? 'on' : '', list);
      make('span', '', b, name);
      meter(b, mine.reduce((sum, p) => sum + done(p), 0) / mine.reduce((sum, p) => sum + p.steps.length, 0));
      b.onclick = () => { area = id; open = null; draw(el); };
    }

    const cards = make('div', 'bookcards', body);
    for (const page of here) {
      const n = kills(page), next = page.steps.find(s => n < s.n);
      const card = make('button', 'beast' + (page === open ? ' on' : '') + (page.champion ? ' champion' : '') + (next ? '' : ' mastered'), cards);
      picture(card, page, known(page));
      make('b', '', card, known(page) ? page.name : '???');
      meter(card, next ? n / next.n : 1);
      make('small', '', card, next ? `${n} / ${next.n}` : 'Mastered');
      if (book.trophies[page.id]) make('em', '', card, '★').title = page.trophy;
      card.onclick = () => { open = page; draw(el); };
    }

    const page = open, n = kills(page), seen = known(page), leaf = make('div', 'bookpage', body);
    picture(make('div', 'bookart' + (page.champion ? ' champion' : ''), leaf), page, seen);
    make('h3', '', leaf, seen ? page.name : '???');
    make('p', 'dim', leaf, `${page.champion ? 'Champion of ' : ''}${page.where} · level ${page.low === page.high ? page.low : `${page.low}–${page.high}`}`);
    if (seen) {
      if (page.lore) make('p', 'lore', leaf, page.lore);
      const def = MONSTERS[page.type], scale = 1 + 0.22 * (page.low - 1);
      make('p', 'facts', leaf, `Health ${Math.round(def.hp * scale * (page.champion ? CHAMPION.hp : 1)).toLocaleString('en')} · Hits for ${Math.round(def.dmg * (1 + 0.1 * (page.low - 1)) * (page.champion ? CHAMPION.dmg : 1))}${def.chill ? ' · Chills' : ''}${def.mend ? ' · Heals others' : ''}`);
      const moves = page.champion && CHAMPION_MOVES[page.champion];
      make('p', 'habit', leaf, moves ? `Moves: ${moves.map(m => m.name).join(', ')}.` : HABITS[page.body] || '');
    } else make('p', 'lore', leaf, `Hunt ${page.steps[0].n - n} more to read this page.`);

    const track = make('div', 'booktrack', leaf);
    const next = page.steps.find(s => n < s.n);
    for (const step of page.steps) {
      const row = make('div', 'bookstep' + (n >= step.n ? ' got' : step === next ? ' next' : ''), track);
      make('b', '', row, n >= step.n ? '✓' : '');
      make('span', '', row, step.n.toLocaleString('en'));
      make('span', '', row, stepText(step));
    }
    const trophy = make('div', 'booktrophy' + (book.trophies[page.id] ? ' got' : ''), leaf);
    make('b', '', trophy, '★');
    const words = make('div', '', trophy);
    make('span', '', words, book.trophies[page.id] ? page.trophy : seen ? `${page.trophy} – not found yet` : 'An unknown trophy');
    make('small', '', words, `Very rare · ${stepText(TROPHY_BONUS)}`);
  }

  function rewards(el, sim) {
    const box = make('div', 'bookpane', el), c = sim.character, got = petProgress(c), pet = c.companion === 'wisp';
    const wisp = make('div', 'reward' + (sim.petUnlocked() ? ' got' : ''), box), words = make('div', '', wisp);
    make('b', '', words, 'Loot wisp');
    make('small', '', words, sim.petUnlocked() ? 'It fetches the loot lying near you.' : `Fill ${LOOT_PET_NEED} creature pages to 100 kills. ${got} / ${LOOT_PET_NEED}`);
    if (sim.petUnlocked()) make('button', 'use', wisp, pet ? 'Send away' : 'Call it').onclick = () => { sim.togglePet(); draw(el); };
    else meter(words, got / LOOT_PET_NEED);

    make('h4', '', box, 'Titles');
    const worn = bestiaryOf(c).title, all = titlesFor(c);
    // earned first, then the ones you are closest to
    const order = all.slice().sort((a, b) => b.got - a.got || b.have / b.need - a.have / a.need);
    for (const t of order.filter((t, i) => t.got || i < 14)) {
      const row = make('div', 'reward' + (t.got ? ' got' : ''), box), text = make('div', '', row);
      make('b', '', text, t.name);
      make('small', '', text, t.got ? t.how : `${t.how} · ${t.have.toLocaleString('en')} / ${t.need.toLocaleString('en')}`);
      if (t.got) make('button', 'use', row, worn === t.id ? 'Take off' : 'Wear').onclick = () => { sim.setTitle(worn === t.id ? null : t.id); draw(el); };
      else meter(text, t.have / t.need);
    }
  }

  function board(el, sim) {
    const box = make('div', 'bookpane', el);
    make('p', 'dim', box, ONLINE ? 'Everyone on this server, by creatures hunted.' : 'Your own characters, by creatures hunted.');
    Promise.resolve(Account.everyone()).then(all => {
      const rows = all.slice().sort((a, b) => huntTotal(b) - huntTotal(a));
      rows.forEach((who, i) => {
        const row = make('div', 'reward rank' + (who.name === sim.character.name ? ' got' : ''), box);
        make('em', '', row, `${i + 1}`);
        const text = make('div', '', row);
        make('b', '', text, who.name + (titleName(who) ? `, ${titleName(who)}` : ''));
        make('small', '', text, `${CLASSES[who.classId].name} · ${pagesRead(who)} pages · ${Object.keys(bestiaryOf(who).trophies).length} trophies`);
        make('strong', '', row, huntTotal(who).toLocaleString('en'));
      });
    });
  }

  // Draw again in place, keeping how far the lists were scrolled.
  function draw(el) {
    const scroll = ['.bookzones', '.bookpage', '.bookpane'].map(s => el.querySelector(s)?.scrollTop || 0);
    for (const child of [...el.children].slice(1)) child.remove();
    render(el);
    ['.bookzones', '.bookpage', '.bookpane'].forEach((s, i) => { const list = el.querySelector(s); if (list) list.scrollTop = scroll[i]; });
  }

  return { render, reset() { area = null; open = null; tab = 'creatures'; } };
}
