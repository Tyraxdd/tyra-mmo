// Class emblems: a shield in the class's colour, its weapons crossed behind and one big painted thing in front.
// Everything is original and drawn here, on a 100 x 100 field.
'use strict';

const classIcon = (() => {
  const INK = '#1c120e';
  const path = (d, fill, extra = '') => `<path d="${d}" fill="${fill}" ${extra}/>`;
  const disc = (x, y, r, fill, extra = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${extra}/>`;
  const shine = (d, opacity = 0.35) => path(d, '#fff', `opacity="${opacity}" stroke="none"`);
  const shade = (d, opacity = 0.28) => path(d, '#000', `opacity="${opacity}" stroke="none"`);
  const paint = name => `url(#em-${name})`;
  const steel = paint('steel'), gold = paint('gold'), wood = paint('wood'), bone = paint('bone'), leather = '#7a4a2c';
  // turned about the middle, so that two make a cross
  const turned = (angle, what) => `<g transform="rotate(${angle} 50 52)">${what}</g>`;
  const crossed = (what, angle = 43) => turned(angle, what) + turned(-angle, what);

  const sword = path('M45.500 12L50 2l4.500 10v58h-9z', steel) + shine('M46.500 13L50 5v64h-3.500z')
    + path('M37 69q13 5 26 0v7q-13 4-26 0z', gold) + path('M46.500 76h7v14h-7z', leather) + disc(50, 93, 4.500, gold);
  const dagger = path('M44.500 16Q46 5 53 1q4 10 2.500 20v47h-11z', steel) + shine('M46 17q1-8 5-12v61h-5z')
    + path('M38 68h24l-3 7H41z', gold) + path('M46 75h8v13h-8z', leather) + disc(50, 91, 4, gold);
  const axe = side => path('M47 8h6v88h-6z', wood)
    + `<g transform="translate(50 0) scale(${side} 1) translate(-50 0)">` + path('M48 11Q36 13 24 5q-9 18 1 35 11-9 23-7z', steel)
    + shine('M26 10q-5 13 0 25 3-2 6-3-5-10-3-19z', 0.5) + '</g>' + path('M45.500 30h9v6h-9z', gold);
  const arrow = path('M48.500 12h3v76h-3z', wood) + path('M50 1l7 15-7-4-7 4z', steel)
    + path('M50 80l8 8v10l-8-6-8 6V88z', '#d9483c') + shine('M50 82l-6 6v6l6-4z');
  const staff = tip => path('M47.500 18h5v78h-5z', wood) + path('M50 1l8 11-8 12-8-12z', tip) + shine('M50 3l-6 9 6 9z', 0.5)
    + path('M44 21h12v5H44z', gold);

  // a metal rim round a field of the class's colour
  const shield = (d, field, rim = gold) => path(d, rim)
    + `<g transform="translate(50 52) scale(.8) translate(-50 -52)">${path(d, paint(field), 'stroke-width="3"')}</g>`
    + shine('M22 30Q34 18 60 19 38 30 27 52z', 0.13);
  const HEATER = 'M50 11l35 10v27q-3 30-35 45-32-15-35-45V21z';
  const ROUND = 'M50 13a39 39 0 110 78 39 39 0 110-78z';
  const DIAMOND = 'M50 8l40 44-40 44-40-44z';
  const HEX = 'M50 10l37 21v42L50 94 13 73V31z';
  const KITE = 'M50 10q24 13 37 10 2 47-37 73-39-26-37-73 13 3 37-10z';

  const EMBLEMS = {
    // a crested war helm over two axes
    warrior: () => turned(-40, axe(1)) + turned(40, axe(-1)) + shield(HEATER, 'warrior', steel)
      + path('M43 24Q46 2 74 8 62 12 60 27z', '#e0483b') + shine('M47 20q4-13 20-13-12 5-14 13z')
      + path('M27 60Q24 23 50 22q26 1 23 38l1 18q-10-1-15-8l-2 13-7-8-7 8-2-13q-5 7-15 8z', steel)
      + shine('M31 58q-2-29 17-32-9 10-9 32z', 0.45) + shade('M54 25q18 7 16 35l1 15q-6-1-10-6l-7-14z')
      + path('M32 45h36l-2 9H55l-2 18h-6l-2-18H34z', '#241a22') + path('M47 23h6v22h-6z', gold)
      + disc(33, 63, 2.200, gold) + disc(67, 63, 2.200, gold),
    // the sun of the order on a raised sword
    paladin: () => path('M44 10l6-9 6 9v30H44z', steel) + shine('M46 11l4-6v34h-4z') + shield(KITE, 'paladin')
      + [0, 45, 90, 135, 180, 225, 270, 315].map(a => turned(a, path('M44 36l6-19 6 19z', gold))).join('')
      + disc(50, 52, 19, gold) + disc(50, 52, 12.500, paint('paladin'))
      + path('M46.500 41h7v7.500H61v7h-7.500V64h-7v-8.500H39v-7h7.500z', '#fff6d2') + shine('M37 47q4-11 17-13-9 4-13 15z', 0.5),
    // a hooded stranger, two daggers behind
    rogue: () => crossed(dagger) + shield(HEX, 'rogue', steel)
      + path('M50 16q31 8 28 42l8 24q-18-9-36 8-18-17-36-8l8-24Q19 24 50 16z', paint('cloth'))
      + shine('M27 55q0-27 22-34-14 14-14 35l-14 19z', 0.22) + shade('M56 20q21 11 19 38l7 20q-10-4-19-2l5-22z')
      + path('M50 30q20 8 17 29-6 16-17 18-11-2-17-18-3-21 17-29z', '#15101a')
      + path('M33 58q17 8 34 0-4 17-17 20-13-3-17-20z', '#a8323a') + shade('M50 63q10 0 16-4-4 16-16 19z')
      + path('M37 48l11 3-2 4q-6 1-9-7zM63 48l-11 3 2 4q6 1 9-7z', '#ffe45c', 'stroke="none"'),
    // a wolf, arrows crossed behind
    hunter: () => crossed(arrow) + shield(ROUND, 'hunter', wood)
      + path('M22 16l19 20q9-4 18 0l19-20 1 32 11 10-17 6-12 19q-11 8-22 0L27 64l-17-6 11-10z', paint('fur'))
      + path('M26 24l11 14-10 7zM74 24L63 38l10 7z', '#e8a78f') + shade('M59 36l19-20 1 32 11 10-17 6-12 19q-5 4-10 4z')
      + path('M37 60l13-9 13 9-5 20q-8 7-16 0z', '#f3ead8') + path('M43 60q7-4 14 0l-7 8z', INK)
      + path('M50 68v6m-6 1q6 4 12 0', 'none') + path('M31 47l13 3-3 6q-7 0-10-9zM69 47l-13 3 3 6q7 0 10-9z', '#ffc93c')
      + disc(39, 51.500, 1.800, INK, 'stroke="none"') + disc(61, 51.500, 1.800, INK, 'stroke="none"'),
    // a starry hat, a crystal staff behind
    wizard: () => turned(38, staff('#7fe0ff')) + shield(DIAMOND, 'wizard')
      + path('M25 70Q39 58 42 34q3-24 39-21-14 5-15 16l11 41z', paint('hat'))
      + shine('M30 66q13-11 16-34 2-12 13-16-7 10-7 22l-6 28z', 0.25) + shade('M66 29l11 41-14 3q7-20 3-44z')
      + path('M11 73q10-12 39-11t39 11q-6 15-39 14-33 1-39-14z', paint('hat')) + shine('M17 72q10-7 30-8-20 5-24 12z', 0.3)
      + path('M28 63q22 9 47 0l2 8q-25 10-52 0z', gold) + path('M52 35l3 8 9 1-7 6 2 9-7-5-8 5 3-9-7-6h9z', '#ffe680')
      + path('M22 25l2 6 6 2-6 2-2 6-2-6-6-2 6-2z', '#fff', 'stroke="none"'),
    // a fel eye held in iron claws, horns above
    warlock: () => crossed(staff('#b56cff'), 45) + shield(HEX, 'warlock', paint('iron'))
      + path('M35 38Q8 36 13 7q7 21 32 22zM65 38q27-2 22-31-7 21-32 22z', bone)
      + disc(50, 55, 23, paint('fel')) + path('M50 37q10 18 0 36-10-18 0-36z', '#12240a')
      + shine('M33 50q3-13 15-15-8 7-9 17z', 0.6)
      + path('M22 52q-1 30 28 38 29-8 28-38l-9 8q1 14-10 18l-2-10-7 12-7-12-2 10q-11-4-10-18z', paint('iron'))
      + shine('M25 58q1 20 18 28-11-12-12-24z', 0.25) + disc(50, 85, 4, '#8dff6a'),
    // a golden chalice filled with light
    priest: () => [-66, -44, -22, 0, 22, 44, 66].map(a => turned(a, path('M46.500 22L50 0l3.500 22z', gold))).join('')
      + shield(ROUND, 'priest') + disc(50, 30, 15, '#fff', 'opacity=".45" stroke="none"')
      + path('M50 11q14 17 7 25-7 7-14 0-7-8 7-25z', '#fff3b0') + shine('M48 19q-7 10-3 15 1-8 5-13z', 0.9)
      + path('M26 40h48q-1 25-19 28v10q12 2 14 11H31q2-9 14-11V68Q27 65 26 40z', gold)
      + shine('M30 43q2 17 14 22-6-9-7-22z', 0.55) + shade('M62 43h9q-2 19-15 23 8-9 6-23z')
      + path('M50 46l7 8-7 9-7-9z', '#4fa8ff') + shine('M50 49l-4 5 4 2z', 0.7) + path('M43 69h14v6H43z', gold),
    // living crystals inside a golden orbit, wands behind
    enchanter: () => crossed(staff('#6ff0dc'), 47) + shield(HEATER, 'enchanter')
      + path('M50 61C20 70 8 60 22 49', 'none', 'style="stroke:#1c120e;stroke-width:8"') + path('M50 61C20 70 8 60 22 49', 'none', 'style="stroke:#ffd45c;stroke-width:4"')
      + path('M24 48l12-6 10 30-9 7zM76 48l-12-6-10 30 9 7z', paint('gem')) + path('M50 14l15 22-7 40-8 8-8-8-7-40z', paint('gem'))
      + shine('M50 18L37 37l6 37 5 4-3-41z', 0.5) + shade('M50 18l13 19-7 37-6 6 5-44z', 0.22)
      + path('M50 61c30-9 42 1 28 12-8 6-20 8-30 7', 'none', 'style="stroke:#1c120e;stroke-width:8"')
      + path('M50 61c30-9 42 1 28 12-8 6-20 8-30 7', 'none', 'style="stroke:#ffd45c;stroke-width:4"')
      + path('M76 20l2 7 7 2-7 2-2 7-2-7-7-2 7-2z', '#fff', 'stroke="none"'),
  };

  // the paints every icon shares, put on the page once
  const linear = (name, ...colors) => `<linearGradient id="em-${name}" x1="0" y1="0" x2=".35" y2="1">${stops(colors)}</linearGradient>`;
  const radial = (name, ...colors) => `<radialGradient id="em-${name}" cx=".45" cy=".38" r=".75">${stops(colors)}</radialGradient>`;
  const stops = colors => colors.map((c, i) => `<stop offset="${i / (colors.length - 1)}" stop-color="${c}"/>`).join('');
  let painted = false;
  function paints() {
    if (painted) return;
    painted = true;
    document.body.insertAdjacentHTML('beforeend', '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>'
      + linear('steel', '#f4f8fc', '#a9b6c8', '#6b778c') + linear('gold', '#fff0a8', '#f0b630', '#a8661a') + linear('wood', '#c08a54', '#7c4f2b')
      + linear('bone', '#fff7e2', '#c8b48c') + linear('iron', '#8d8698', '#3c3547') + linear('cloth', '#5d6b78', '#262c38') + linear('fur', '#b9b4ae', '#5f5a5c')
      + linear('hat', '#8a72e8', '#3a2a86') + linear('gem', '#d6fff6', '#3fd8c0', '#127a72') + radial('fel', '#f2ffb0', '#6fdc3a', '#1d6a1c')
      + radial('warrior', '#e4604a', '#6d150f') + radial('paladin', '#5c93e8', '#16346e') + radial('rogue', '#a8aebc', '#3a3f52')
      + radial('hunter', '#6cbc52', '#1c4a18') + radial('wizard', '#55b8f0', '#123a78') + radial('warlock', '#a256e0', '#2a0b52')
      + radial('priest', '#fdf6dc', '#b79a58') + radial('enchanter', '#2c8f9a', '#0b3040')
      + '</defs></svg>');
  }
  return classId => {
    paints();
    return `<svg class="classicon" viewBox="0 0 100 100"><g stroke="${INK}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">${EMBLEMS[classId]()}</g></svg>`;
  };
})();