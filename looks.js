// Everything a player picks about their character's appearance: hair, eyes, mouth and colours.
'use strict';

const HAIR_COLORS = [0x2e2a40, 0x6a4632, 0xa8632e, 0xf2c14e, 0xf0704a, 0xf28fb4, 0x8fd6c4, 0x5a8ae0, 0x9a6ad0, 0xe8e4f4];
const EYE_COLORS = ['#3f7fe0', '#2f9e76', '#7a5a30', '#c0459a', '#a04030', '#7a4ac0', '#5a6478', '#e09a20'];
const HAIR_STYLES = {
  male: ['Short', 'Spiky', 'Side Part', 'Buzz', 'Mohawk', 'Topknot', 'Bowl', 'Swept Back', 'Curly', 'Tied Back'],
  female: ['Bob', 'Long', 'Ponytail', 'Twin Tails', 'Buns', 'Braid', 'Pixie', 'Wavy', 'Side Tail', 'Ringlets'],
};
const EYE_STYLES = ['Bright', 'Gentle', 'Sharp', 'Sleepy', 'Round', 'Determined', 'Dot', 'Starry'];
const MOUTH_STYLES = ['Smile', 'Grin', 'Calm', 'Cat', 'Smirk'];
// Any number of these can be worn together.
const ACCESSORIES = ['Rosy Cheeks', 'Freckles', 'Scar', 'War Paint', 'Eye Patch', 'Glasses',
  'Septum Ring', 'Nose Stud', 'Brow Piercing', 'Lip Ring', 'Earrings', 'Hair Bow'];

const defaultLook = () => ({ sex: 'male', hair: 0, hairColor: 1, eyes: 0, eyeColor: 0, mouth: 0, extras: ['Rosy Cheeks'] });
const randomLook = () => {
  const any = list => Math.floor(Math.random() * list.length);
  const sex = Math.random() < 0.5 ? 'male' : 'female';
  return { sex, hair: any(HAIR_STYLES[sex]), hairColor: any(HAIR_COLORS), eyes: any(EYE_STYLES),
    eyeColor: any(EYE_COLORS), mouth: any(MOUTH_STYLES), extras: ACCESSORIES.filter(() => Math.random() < 0.15) };
};

// Paints a face onto a 256x256 canvas.
function paintFace(g, iris, eyes, mouth, extras = ['Rosy Cheeks']) {
  const has = name => extras.includes(name);
  const INK = '#2c1a2e';
  const oval = (x, y, rx, ry, color) => { g.fillStyle = color; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); };
  const line = (width, points, color = INK) => {
    g.strokeStyle = color; g.lineWidth = width; g.lineCap = g.lineJoin = 'round';
    g.beginPath(); points.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.stroke();
  };
  const full = (x, y, rx, ry) => {
    oval(x, y, rx + 4, ry + 4, INK);
    oval(x, y + 4, rx - 1, ry - 4, '#fff');
    const grad = g.createLinearGradient(x, y - 20, x, y + 36);
    grad.addColorStop(0, INK); grad.addColorStop(0.55, iris); grad.addColorStop(1, '#ffffffcc');
    oval(x, y + 7, rx - 7, ry - 9, grad);
    oval(x - rx / 3, y - ry / 3, rx / 3, ry / 4, '#fff');
    oval(x + rx / 3, y + ry / 3, rx / 7, rx / 7, '#fff');
  };
  for (const side of [-1, 1]) {
    const x = 128 + side * 52, y = 112;
    const name = EYE_STYLES[eyes];
    if (name === 'Bright') full(x, y, 30, 42);
    else if (name === 'Gentle') {
      full(x, y + 4, 29, 34);
      line(8, [[x - 32, y - 24], [x, y - 40], [x + 34, y - 18 + (side < 0 ? 0 : 4)]]);
    } else if (name === 'Sharp') {
      full(x, y + 4, 31, 27);
      line(11, [[x - side * 36, y - 16], [x + side * 34, y - 34]]);
    } else if (name === 'Sleepy') {
      oval(x, y + 14, 30, 22, INK); oval(x, y + 17, 22, 16, iris); oval(x - 9, y + 12, 7, 5, '#fff');
      line(10, [[x - 36, y - 2], [x + 36, y - 2]]);
    } else if (name === 'Round') full(x, y, 36, 36);
    else if (name === 'Determined') {
      full(x, y + 6, 28, 32);
      line(12, [[x - side * 32, y - 22], [x + side * 34, y - 44]]);
    } else if (name === 'Dot') {
      oval(x, y + 6, 17, 22, INK); oval(x - 5, y - 2, 6, 7, '#fff'); oval(x, y + 18, 9, 7, iris);
    } else {   // Starry
      full(x, y, 32, 42);
      g.fillStyle = '#fff';
      g.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4, r = i % 2 ? 5 : 17;
        g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, y + 6 + Math.sin(a) * r);
      }
      g.fill();
    }
  }
  if (has('Rosy Cheeks')) for (const x of [42, 214]) oval(x, 170, 22, 12, '#ff7a9a77');
  if (has('Freckles')) for (const [x, y] of [[40, 164], [56, 172], [68, 162], [190, 162], [202, 172], [218, 164]]) oval(x, y, 3.5, 3.5, '#a8603c');
  if (has('War Paint')) for (const [x, dir] of [[30, 1], [226, -1]]) {
    line(9, [[x, 164], [x + dir * 34, 170]], '#c02a3a');
    line(9, [[x + dir * 2, 182], [x + dir * 30, 186]], '#c02a3a');
  }
  if (has('Scar')) {
    line(6, [[196, 58], [168, 178]], '#b4545a');
    for (const t of [0.2, 0.45, 0.75]) line(4, [[184 - 28 * t, 58 + 120 * t], [208 - 28 * t, 64 + 120 * t]], '#b4545a');
  }
  if (has('Eye Patch')) {
    line(9, [[0, 62], [256, 128]]);
    oval(76, 112, 38, 40, '#1c1420');
  }
  const name = MOUTH_STYLES[mouth], lip = '#5a2740';
  g.strokeStyle = lip; g.lineWidth = 7; g.lineCap = 'round';
  if (name === 'Smile') { g.beginPath(); g.arc(128, 172, 17, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke(); }
  else if (name === 'Grin') {
    g.fillStyle = lip; g.beginPath(); g.arc(128, 176, 24, 0, Math.PI); g.closePath(); g.fill();
    oval(128, 193, 12, 6, '#ff7a8a'); g.fillStyle = '#fff'; g.fillRect(110, 176, 36, 6);
  } else if (name === 'Calm') line(7, [[113, 186], [143, 186]], lip);
  else if (name === 'Cat') {
    for (const x of [115, 141]) { g.beginPath(); g.arc(x, 178, 13, 0, Math.PI); g.stroke(); }
  } else line(7, [[108, 188], [132, 187], [150, 175]], lip);
}

// Builds the hair on a head group. `covered` (a helmet is worn) leaves off anything on top.
function buildHair(kit, head, look, covered) {
  const { add, ball, cyl, cone, cap, THREE } = kit;
  const color = HAIR_COLORS[look.hairColor], style = HAIR_STYLES[look.sex][look.hair];
  const put = (geo, x, y, z, line = 0.06) => add(head, geo, color, x, y, z, line);
  const blob = (x, y, z, r, sx = 1, sy = 1, sz = 1) => { const m = put(ball(r), x, y, z, 0.08); m.scale.set(sx, sy, sz); return m; };
  const top = (size = 0.63, spread = 1.85, tilt = -0.62) => { put(cap(size, spread), 0, 0.03, -0.02, 0.045).rotation.x = tilt; };
  const spike = (x, y, z, r, h, rx = 0, rz = 0) => { put(cone(r, h, 8), x, y, z, 0.08).rotation.set(rx, 0, rz); };
  // fringe: locks hanging over the forehead
  const fringe = (locks, size = 0.14, length = 0.34, y = 0.36) => {
    for (const [x, tilt] of locks) spike(x, y, 0.47 - Math.abs(x) * 0.22, size, length, Math.PI - 0.35, tilt);
  };
  const choppy = [[-0.3, 0.5], [-0.08, 0.15], [0.17, -0.2], [0.36, -0.55]];
  const straight = [[-0.32, 0.1], [-0.11, 0.03], [0.11, -0.03], [0.32, -0.1]];
  const sides = (r = 0.17, sy = 1.7, y = -0.12) => { for (const s of [-1, 1]) blob(s * 0.52, y, 0.05, r, 0.7, sy, 1); };
  const curtain = (length, width = 0.5) => {      // hair falling down the back
    put(cyl(width * 0.9, width, length), 0, -length / 2 + 0.05, -0.28, 0.05).scale.z = 0.55;
    blob(0, -length + 0.05, -0.28, width, 1, 0.45, 0.55);
  };
  const tail = (x, y, z, length, r = 0.2, lean = 0) => {
    const m = put(cone(r, length), x, y - length / 2, z, 0.08);
    m.rotation.set(Math.PI, 0, lean);
    blob(x - lean * length / 2.4, y, z, r * 0.95);
  };
  const tie = (x, y, z) => add(head, ball(0.1), 0xe85a6a, x, y, z, 0.15);

  switch (style) {
    case 'Short': top(0.62, 1.75); fringe(choppy, 0.12, 0.24); break;
    case 'Spiky':
      top(); fringe(choppy);
      for (const s of [-1, 1]) { spike(s * 0.55, 0.22, -0.1, 0.18, 0.42, 0, -s * 1.15); spike(s * 0.45, -0.1, -0.3, 0.17, 0.4, 0, -s * 2); }
      if (!covered) for (const [x, z, tilt] of [[-0.3, 0.05, 0.6], [0, 0.1, 0], [0.3, 0.05, -0.6], [-0.15, -0.35, 0.3], [0.18, -0.35, -0.35]]) spike(x, 0.66, z, 0.18, 0.46, -0.2 + z, tilt);
      break;
    case 'Side Part':
      top(); fringe([[-0.34, -0.7], [-0.14, -0.95], [0.12, -1.05]], 0.15, 0.48, 0.38); sides(0.14, 1.2, 0.02); break;
    case 'Buzz': top(0.595, 1.6); break;
    case 'Mohawk':
      top(0.595, 1.5);
      if (!covered) for (const [y, z, rx] of [[0.66, 0.3, 0.6], [0.76, 0.06, 0.1], [0.72, -0.2, -0.4], [0.55, -0.42, -0.9], [0.3, -0.56, -1.4]]) spike(0, y, z, 0.14, 0.44, rx);
      break;
    case 'Topknot':
      top(); fringe(straight, 0.1, 0.2, 0.42);
      if (!covered) { blob(0, 0.72, -0.18, 0.21); tie(0, 0.58, -0.12); }
      break;
    case 'Bowl':
      top(0.67, 1.75, -0.45);
      fringe([[-0.36, 0.12], [-0.22, 0.07], [-0.07, 0.02], [0.08, -0.03], [0.23, -0.08], [0.37, -0.12]], 0.12, 0.26, 0.4);
      sides(0.2, 1.2, 0.02);
      break;
    case 'Swept Back':
      top(0.64, 1.8, -0.8);
      if (!covered) for (const x of [-0.3, 0, 0.3]) spike(x, 0.5, -0.35, 0.2, 0.6, -1.9);
      blob(0, 0.42, 0.34, 0.2, 1.8, 0.6, 1);
      break;
    case 'Curly': case 'Ringlets': {
      top(0.6, 1.8);
      const curls = [[-0.34, 0.4, 0.36], [0, 0.48, 0.4], [0.34, 0.4, 0.36], [-0.55, 0.18, 0.08], [0.55, 0.18, 0.08],
        [-0.45, 0.4, -0.22], [0.45, 0.4, -0.22], [0, 0.3, -0.56], [-0.4, 0, -0.44], [0.4, 0, -0.44]];
      for (const [x, y, z] of curls) if (!covered || y < 0.35) blob(x, y, z, 0.19);
      if (!covered) blob(0, 0.64, -0.08, 0.24);
      if (style === 'Ringlets') for (const s of [-1, 1]) for (let i = 0; i < 4; i++) blob(s * (0.6 + (i % 2) * 0.05), -0.08 - i * 0.2, -0.05, 0.17 - i * 0.02);
      break;
    }
    case 'Tied Back':
      top(); fringe([[-0.38, 0.9], [0.38, -0.9]], 0.13, 0.4);
      tail(0, -0.05, -0.62, 0.8, 0.2); tie(0, -0.02, -0.68);
      break;
    case 'Bob':
      top(0.64); fringe(straight, 0.13, 0.26, 0.4); curtain(0.5, 0.55);
      for (const s of [-1, 1]) blob(s * 0.54, -0.2, 0, 0.23, 0.75, 1.45, 1.1);
      break;
    case 'Long': top(); fringe(choppy); sides(0.17, 2.4, -0.3); curtain(1.15, 0.52); break;
    case 'Ponytail':
      top(); fringe(choppy); sides();
      tail(0, 0.72, -0.52, 1.3, 0.3); tie(0, 0.66, -0.4);
      break;
    case 'Twin Tails':
      top(); fringe(straight, 0.13, 0.3, 0.4);
      for (const s of [-1, 1]) { tail(s * 0.66, 0.2, -0.12, 1.05, 0.23, s * 0.22); tie(s * 0.63, 0.26, -0.08); }
      break;
    case 'Buns':
      top(); fringe(choppy); sides(0.13, 1.6);
      if (!covered) for (const s of [-1, 1]) { blob(s * 0.42, 0.6, -0.12, 0.25); tie(s * 0.36, 0.45, -0.06); }
      break;
    case 'Braid':
      top(); fringe([[-0.3, 0.6], [0.3, -0.6]], 0.15, 0.4); sides(0.15, 1.5);
      for (let i = 0; i < 6; i++) blob((i % 2 ? 0.07 : -0.07), -0.1 - i * 0.19, -0.58 + i * 0.02, 0.19 - i * 0.015);
      tie(0, -1.22, -0.46);
      break;
    case 'Pixie':
      top(0.62, 1.8); fringe([[-0.3, -0.6], [-0.08, -0.8], [0.16, -0.95]], 0.13, 0.4, 0.38);
      for (const s of [-1, 1]) spike(s * 0.52, -0.18, 0.12, 0.13, 0.36, Math.PI, s * 0.3);
      break;
    case 'Wavy':
      top(); fringe(choppy); curtain(0.85, 0.5);
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) blob(s * (0.5 + (i % 2) * 0.12), -0.1 - i * 0.24, -0.12, 0.2);
      break;
    case 'Side Tail':
      top(); fringe(choppy); blob(-0.52, -0.12, 0.05, 0.17, 0.7, 1.7, 1);
      tail(0.68, 0.22, -0.1, 1.15, 0.27, 0.2); tie(0.64, 0.28, -0.05);
      break;
  }
}

// The accessories that stick out from the face.
function buildAccessories(kit, head, look) {
  const { add, ball, cone, THREE } = kit;
  const has = name => (look.extras || []).includes(name);
  const SILVER = 0xe8eef6, GOLD = 0xffcf4a;
  const front = (x, y, lift = 0.012) => Math.sqrt(0.58 * 0.58 - x * x - y * y) + lift;
  const ring = (x, y, z, r, color, thick = 0.012) => add(head, new THREE.TorusGeometry(r, thick, 8, 24), color, x, y, z, 0.25);
  const stud = (x, y, color, r = 0.022) => add(head, ball(r, 10, 8), color, x, y, front(x, y), 0.3);
  if (has('Septum Ring')) ring(0, -0.125, front(0, -0.125, 0.025), 0.04, SILVER);
  if (has('Nose Stud')) stud(0.065, -0.1, 0x8fe8ff);
  if (has('Brow Piercing')) { stud(0.29, 0.16, SILVER); stud(0.32, 0.11, SILVER); }
  if (has('Lip Ring')) ring(0.085, -0.235, front(0.085, -0.235, 0.02), 0.03, SILVER).rotation.y = 0.5;
  if (has('Earrings')) for (const s of [-1, 1]) ring(s * 0.63, -0.27, 0.14, 0.075, GOLD, 0.022);
  if (has('Glasses')) {
    for (const s of [-1, 1]) ring(s * 0.215, -0.01, front(0.215, 0, 0.05), 0.15, 0x2c2436, 0.014).rotation.y = s * 0.36;
    ring(0, 0.04, front(0, 0.04, 0.045), 0.065, 0x2c2436).scale.y = 0.35;
  }
  if (has('Hair Bow')) {
    for (const s of [-1, 1]) add(head, cone(0.13, 0.26, 8), 0xf0577a, 0.36 + s * 0.13, 0.6, 0.18, 0.1).rotation.z = s * Math.PI / 2;
    add(head, ball(0.07, 10, 8), 0xc8385c, 0.36, 0.6, 0.18, 0.15);
  }
}
