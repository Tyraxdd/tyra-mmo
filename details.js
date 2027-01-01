// The small things that make figures, creatures and buildings read well up close.
// `kit` is the builders from art.js: add, ball, cyl, cone, box, flat and THREE.
'use strict';

// A ring lying flat, such as a collar, a hem or a cuff.
const ringAt = (kit, parent, r, tube, color, x, y, z) => {
  const m = kit.add(parent, new kit.THREE.TorusGeometry(r, tube, 6, 24), color, x, y, z);
  m.rotation.x = Math.PI / 2;
  return m;
};
const darker = (kit, color, by = 0.65) => new kit.THREE.Color(color).multiplyScalar(by).getHex();

// ---- buildings ----
// Painted surfaces, drawn once in light tones so that any colour can tint them.
function paintedSurface(kind) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  let seed = kind.length * 977;
  const rand = (a, b) => a + (seed = seed * 16807 % 2147483647) / 2147483647 * (b - a);
  const grey = v => `rgb(${v}, ${v}, ${v})`;
  // everything that crosses an edge is drawn again on the far side, so the picture repeats without a seam
  const wrap = draw => { for (const dx of [-256, 0, 256]) for (const dy of [-256, 0, 256]) { g.save(); g.translate(dx, dy); draw(); g.restore(); } };
  const dabs = (count, size, from, to, alpha) => {
    for (let i = 0; i < count; i++) {
      const x = rand(0, 256), y = rand(0, 256), r = rand(size * 0.4, size), v = rand(from, to) | 0, turn = rand(0, 3);
      wrap(() => { g.fillStyle = `rgba(${v}, ${v}, ${v}, ${alpha})`; g.beginPath(); g.ellipse(x, y, r, r * 0.7, turn, 0, 7); g.fill(); });
    }
  };
  g.fillStyle = grey(kind === 'stone' ? 140 : kind === 'shingle' ? 120 : 236); g.fillRect(0, 0, 256, 256);
  if (kind === 'plaster') { dabs(260, 22, 200, 255, 0.22); dabs(500, 4, 170, 255, 0.35); }
  if (kind === 'stone') {
    for (let row = 0; row < 5; row++) {
      const start = rand(0, 60);
      for (let i = 0; i < 4; i++) {
        const x = start + i * 64, v = rand(196, 250) | 0;
        wrap(() => {
          g.fillStyle = grey(v); g.beginPath(); g.roundRect(x + 2, row * 51.2 + 3, 59, 46, 13); g.fill();
          g.fillStyle = 'rgba(255, 255, 255, 0.35)'; g.fillRect(x + 15, row * 51.2 + 5, 34, 3);
        });
      }
    }
    dabs(260, 7, 150, 255, 0.18);
  }
  if (kind === 'wood') {
    for (let i = 0; i < 6; i++) { g.fillStyle = grey(rand(205, 245) | 0); g.fillRect(i * 42.7 + 1, 0, 40, 256); }
    for (let i = 0; i < 120; i++) { g.fillStyle = `rgba(90, 90, 90, ${rand(0.08, 0.25)})`; g.fillRect(rand(0, 256), rand(0, 256), 2, rand(14, 60)); }
  }
  if (kind === 'shingle') {
    for (let row = 5; row >= -1; row--) for (let i = -1; i < 7; i++) {
      const x = i * 42.7 + (row & 1) * 21, y = row * 42.7, v = rand(185, 250) | 0;
      wrap(() => {
        g.fillStyle = 'rgba(40, 30, 40, 0.35)'; g.beginPath(); g.roundRect(x + 1, y + 6, 41, 50, [0, 0, 20, 20]); g.fill();
        g.fillStyle = grey(v); g.beginPath(); g.roundRect(x + 1, y, 41, 50, [0, 0, 20, 20]); g.fill();
      });
    }
    dabs(200, 10, 160, 255, 0.14);
  }
  return c;
}

// A roof running along x: `w` long, `d` across, from `base` up to `peak`, sagging a little and
// kicking out at the eaves, covered in shingles.
function pitchedRoof(kit, parent, w, d, base, peak, color) {
  const { THREE, add, box, ball } = kit;
  const roof = new THREE.Group();
  parent.add(roof);
  const rise = peak - base, half = d / 2, ACROSS = 14, ALONG = 10;
  for (const side of [-1, 1]) {
    const pos = [], uv = [], index = [];
    let down = 0, was = null;
    for (let i = 0; i <= ACROSS; i++) {
      const t = i / ACROSS, out = t * (half + 0.12);
      const y = peak - rise * (1.32 * t - 0.32 * t * t) + 0.2 * Math.pow(Math.max(0, t - 0.75) * 4, 2);
      if (was) down += Math.hypot(out - was[0], y - was[1]);
      was = [out, y];
      for (let j = 0; j <= ALONG; j++) {
        const s = j / ALONG, x = (s - 0.5) * (w + 0.1);
        const sag = -0.14 * Math.sin(Math.PI * s) * (1 - t), lift = 0.1 * Math.pow(Math.abs(s - 0.5) * 2, 4);
        pos.push(x, y + sag + lift, side * out);
        uv.push(x / 2.1, -down / 2.1);
        if (i && j) {
          const a = (i - 1) * (ALONG + 1) + j - 1, b = a + 1, c = a + ALONG + 1, e = c + 1;
          if (side > 0) index.push(a, c, b, b, c, e); else index.push(a, b, c, b, e, c);
        }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(index);
    geo.computeVertexNormals();
    add(roof, geo, kit.painted(color, 'shingle', true));
    // the thick edge under the eaves
    add(roof, box(w + 0.16, 0.14, 0.16), kit.painted(darker(kit, color, 0.5), 'wood'), 0, was[1] - 0.04, side * was[0]);
  }
  // a rounded ridge with a finial at each end
  const ridge = new THREE.CatmullRomCurve3([-0.5, -0.25, 0, 0.25, 0.5].map(s =>
    new THREE.Vector3(s * (w + 0.3), peak + 0.05 - 0.14 * Math.cos(Math.PI * s) + 0.1 * Math.pow(Math.abs(s) * 2, 4), 0)));
  add(roof, new THREE.TubeGeometry(ridge, 20, 0.14, 8), kit.painted(darker(kit, color, 0.62), 'wood'));
  for (const s of [-1, 1]) add(roof, ball(0.17, 10, 8), 0xe8c060, s * (w + 0.3) / 2, peak + 0.17, 0);
  // the triangle of wall under each end
  const shape = new THREE.Shape([new THREE.Vector2(-half + 0.35, 0), new THREE.Vector2(half - 0.35, 0), new THREE.Vector2(0, rise - 0.3)]);
  const wall = new THREE.ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: false });
  wall.translate(0, 0, -0.06).rotateY(Math.PI / 2);
  for (const side of [-1, 1]) {
    add(roof, wall, kit.painted(0xf1e6cc, 'plaster'), side * (w / 2 - 0.45), base, 0);
    add(roof, box(0.16, rise - 0.35, 0.16), kit.painted(0x8a5a3c, 'wood'), side * (w / 2 - 0.38), base + (rise - 0.35) / 2, 0);
  }
  return roof;
}

// Gives the plain boxes, drums and spires of a building their painted surfaces.
function dressBuilding(kit, thing) {
  const { THREE } = kit;
  const meshes = [];
  thing.traverse(o => { if (o.isMesh && o.material.isMeshToonMaterial && !o.material.map) meshes.push(o); });
  const hsl = {};
  for (const mesh of meshes) {
    const type = mesh.geometry.type;
    if (!/^(Box|Cylinder|Cone)Geometry$/.test(type)) continue;
    const color = mesh.material.color;
    color.getHSL(hsl, THREE.SRGBColorSpace);
    mesh.geometry.computeBoundingBox();
    const size = mesh.geometry.boundingBox.getSize(new THREE.Vector3());
    if (Math.max(size.x, size.y, size.z) < 0.5) continue;
    const round = type !== 'BoxGeometry';
    const brown = (hsl.h < 0.12 || hsl.h > 0.95) && hsl.l < 0.55 && hsl.s > 0.18;
    const spire = type === 'ConeGeometry' && size.x > 1.5;
    const wallish = Math.min(size.x, size.y) > 1.4 || round && size.y > 2;
    const kind = spire ? 'shingle' : brown ? 'wood' : hsl.l > 0.72 ? 'plaster' : wallish || hsl.s < 0.16 ? 'stone' : 'wood';
    // lay the picture by real size, so a long wall gets more stones rather than longer ones
    const geo = mesh.geometry.clone(), pos = geo.attributes.position, normal = geo.attributes.normal, uv = geo.attributes.uv;
    const scale = kind === 'plaster' ? 2.6 : kind === 'wood' ? 1.3 : 2.1;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const nx = Math.abs(normal.getX(i)), ny = Math.abs(normal.getY(i)), nz = Math.abs(normal.getZ(i));
      if (round && ny < 0.9) uv.setXY(i, uv.getX(i) * Math.round(Math.max(1, size.x * Math.PI / scale)), y / scale);
      else if (ny >= nx && ny >= nz) uv.setXY(i, x / scale, z / scale);
      else if (nx >= nz) uv.setXY(i, z / scale, y / scale);
      else uv.setXY(i, x / scale, y / scale);
    }
    mesh.geometry = geo;
    mesh.material = kit.painted(color.getHex(), kind);
  }
}
// A framed window with shutters and a sill, facing `turn` round from the front.
function windowAt(kit, parent, x, y, z, turn = 0, glass = 0xbfe8ff, shutters = 0x6a8a5a) {
  const { THREE, add, box } = kit, g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = turn;
  parent.add(g);
  add(g, box(0.86, 1.06, 0.1), 0x8a5a3c, 0, 0, 0);
  add(g, box(0.66, 0.86, 0.06), glass, 0, 0, 0.05);
  add(g, box(0.06, 0.86, 0.05), 0x8a5a3c, 0, 0, 0.09);
  add(g, box(0.66, 0.06, 0.05), 0x8a5a3c, 0, 0, 0.09);
  add(g, box(1.02, 0.12, 0.26), 0xd9d0bd, 0, -0.59, 0.08);
  if (shutters) for (const side of [-1, 1]) {
    const leaf = add(g, box(0.28, 0.98, 0.07), shutters, side * 0.59, 0, 0.03, 0.06);
    for (const dy of [-0.28, 0, 0.28]) add(leaf, box(0.22, 0.05, 0.09), darker(kit, shutters, 0.7), 0, dy, 0);
  }
}

// Rough stones round the foot of a building `w` by `d`.
function footing(kit, parent, w, d, color = 0x9b8f86) {
  const { add, box } = kit;
  const along = (length, place) => {
    for (let i = 0, n = Math.round(length / 0.7); i < n; i++) place(-length / 2 + (i + 0.5) * length / n, i);
  };
  const stone = (x, z, i, turned) => add(parent, box(turned ? 0.22 : 0.62, 0.3 + (i % 3) * 0.06, turned ? 0.62 : 0.22), i % 2 ? color : darker(kit, color, 0.85), x, 0.18, z);
  for (const side of [-1, 1]) {
    along(w, (x, i) => stone(x, side * (d / 2 + 0.06), i, false));
    along(d, (z, i) => stone(side * (w / 2 + 0.06), z, i, true));
  }
}

function detailHouse(kit, g, roof) {
  const { add, box, ball, cyl, flat } = kit;
  pitchedRoof(kit, g, 6, 5.1, 3.05, 5.15, roof);
  footing(kit, g, 5, 4);
  for (const side of [-1, 1]) {
    windowAt(kit, g, side * 2.52, 1.9, 0, side * Math.PI / 2);
    add(g, box(0.12, 2.6, 0.18), 0x8a5a3c, side * 2.52, 1.75, -1.95);
    add(g, box(0.12, 2.6, 0.18), 0x8a5a3c, side * 2.52, 1.75, 1.95);
    windowAt(kit, g, side * 1.3, 1.9, -2.02, Math.PI);
    add(g, box(0.16, 1.9, 0.22), 0x6a442c, side * 0.68, 1.45, 2.1);                       // door frame
  }
  add(g, box(1.52, 0.18, 0.24), 0x6a442c, 0, 2.38, 2.1);
  for (const dx of [-0.3, 0, 0.3]) add(g, box(0.04, 1.65, 0.04), 0x6a442c, dx, 1.38, 2.17);      // planks
  add(g, box(1.9, 0.2, 0.9), 0xb8ada0, 0, 0.1, 2.55, 0.04);                                // step
  add(g, box(0.08, 0.08, 0.35), 0x3a3038, -0.95, 2.35, 2.2);                              // lantern
  add(g, box(0.24, 0.32, 0.24), flat(0xffd86a), -0.95, 2.12, 2.35, 0.14);
  add(g, box(0.78, 0.16, 0.78), 0x7a4436, 1.6, 5.6, -0.8, 0.06);                           // chimney cap
  add(g, cyl(0.34, 0.3, 0.7, 10), 0x9a6a40, 2.9, 0.35, 1.6, 0.08);                         // barrel by the wall
  for (const y of [0.18, 0.52]) ringAt(kit, g, 0.325, 0.025, 0x4a3b42, 2.9, y, 1.6);
  for (const [x, z] of [[-3, 1.4], [-2.95, 1.85]]) add(g, ball(0.32, 10, 8), 0x5a9e46, x, 0.28, z, 0.07);
}
