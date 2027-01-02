// Hex-shaped areas and how to stay inside them. No graphics, so the server can use it too.
'use strict';

const APOTHEM_OF = size => size * Math.sqrt(3) / 2;     // centre to middle of an edge
const EDGE_NORMALS = [30, 90, 150, 210, 270, 330].map(d => ({ x: Math.cos(d * Math.PI / 180), z: Math.sin(d * Math.PI / 180) }));
const tiles = TILES.map(t => ({ ...t, apothem: APOTHEM_OF(t.size) }));
const corners = (t, scale = 1) => [0, 60, 120, 180, 240, 300].map(d => ({
  x: t.x + Math.cos(d * Math.PI / 180) * t.size * scale, z: t.z + Math.sin(d * Math.PI / 180) * t.size * scale,
}));

// How far outside a hex a point is (<= 0 means inside).
// (a plain loop: the server asks this many thousand times a tick)
const outside = (t, x, z) => {
  let far = -Infinity;
  for (let i = 0; i < EDGE_NORMALS.length; i++) {
    const n = EDGE_NORMALS[i], d = (x - t.x) * n.x + (z - t.z) * n.z - t.apothem;
    if (d > far) far = d;
  }
  return far;
};
const tileAt = (x, z) => tiles.find(t => outside(t, x, z) <= 0.001) || null;
const nearestTile = (x, z) => tiles.reduce((a, b) => outside(b, x, z) < outside(a, x, z) ? b : a);
// The closest point inside one hex.
function intoHex(t, x, z) {
  for (let pass = 0; pass < 4; pass++) {
    for (const n of EDGE_NORMALS) {
      const over = (x - t.x) * n.x + (z - t.z) * n.z - t.apothem;
      if (over > 0) { x -= n.x * over; z -= n.z * over; }
    }
  }
  return { x, z };
}

// Keeps a point inside the world, sliding along the outer edges.
function clampToWorld(x, z) {
  if (tileAt(x, z)) return { x, z };
  const off = p => Math.hypot(p.x - x, p.z - z);
  return tiles.map(t => intoHex(t, x, z)).reduce((a, b) => off(b) < off(a) ? b : a);
}

