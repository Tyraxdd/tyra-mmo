// The shapes of the dungeons with halls: every one has three boss halls of its own shape, joined by bridges that
// turn their own way. Worked out here once, for the rules (walls, doors, routes) and for the scenery alike.
// No graphics, so the server can use it too.
'use strict';

const HALL_TURN = Math.PI * 2;

// A convex shape cut out of half-planes: [degrees its side faces, distance of that side from the middle].
function hallSides(sides) {
  const planes = sides.map(([deg, d]) => ({ x: Math.cos(deg * Math.PI / 180), z: Math.sin(deg * Math.PI / 180), d }));
  const points = [];
  for (const a of planes) for (const b of planes) {
    const det = a.x * b.z - a.z * b.x;
    if (Math.abs(det) < 1e-6) continue;
    const p = { x: (a.d * b.z - a.z * b.d) / det, z: (a.x * b.d - a.d * b.x) / det };
    if (planes.every(k => p.x * k.x + p.z * k.z <= k.d + 1e-6) && !points.some(q => Math.hypot(q.x - p.x, q.z - p.z) < 1e-3)) points.push(p);
  }
  return points.sort((a, b) => Math.atan2(a.z, a.x) - Math.atan2(b.z, b.x));
}
const evenly = (count, d, from = 0) => Array.from({ length: count }, (_, i) => [from + i * 360 / count, d]);

// The outlines a hall of each shape is made of, round (0, 0). `r` is the widest circle that fits inside.
const HALL_SHAPES = {
  round: r => [hallSides(evenly(36, r))],
  octagon: r => [hallSides(evenly(8, r, 22.5))],
  hexagon: r => [hallSides(evenly(6, r))],
  square: r => [hallSides([...evenly(4, r), ...evenly(4, r * 1.24, 45)])],
  diamond: r => [hallSides([...evenly(4, r, 45), ...evenly(4, r * 1.28)])],
  cross: r => {
    const long = r + 10, wide = r * 0.74;
    return [[[-long, -wide], [long, -wide], [long, wide], [-long, wide]], [[-wide, -long], [wide, -long], [wide, long], [-wide, long]]]
      .map(box => box.map(([x, z]) => ({ x, z })));
  },
};

// Where each dungeon's halls lie (x from the middle of its area), and the bridges' bends on the way to each.
// You always walk in from the south, at z 142.
const HALL_PLANS = {
  // the sunken tower: bridges slanting back and forth across the chasm
  belfry: { half: 10, halls: [
    { x: 0, z: 62, r: 32, shape: 'round', way: [] },
    { x: -62, z: -6, r: 32, shape: 'octagon', way: [] },
    { x: 0, z: -92, r: 36, shape: 'round', way: [] },
  ] },
  // iron decks and narrow catwalks, every turn a right angle
  foundry: { half: 8, halls: [
    { x: 0, z: 62, r: 31, shape: 'square', way: [] },
    { x: 84, z: -2, r: 31, shape: 'square', way: [[84, 62]] },
    { x: 0, z: -88, r: 35, shape: 'octagon', way: [[0, -2]] },
  ] },
  // cross-shaped chapels round a cloister
  cathedral: { half: 11, halls: [
    { x: 0, z: 62, r: 32, shape: 'cross', way: [] },
    { x: -82, z: -8, r: 32, shape: 'cross', way: [[-82, 62]] },
    { x: 0, z: -88, r: 36, shape: 'cross', way: [[-82, -88]] },
  ] },
  // six-sided islands adrift, joined crookedly
  vault: { half: 8, halls: [
    { x: 54, z: 56, r: 31, shape: 'hexagon', way: [[0, 114]] },
    { x: -56, z: -4, r: 31, shape: 'hexagon', way: [[2, 8]] },
    { x: 20, z: -88, r: 35, shape: 'hexagon', way: [[-36, -72]] },
  ] },
  // diamond courts at the ends of long straight galleries
  suntomb: { half: 10, halls: [
    { x: -50, z: 54, r: 30, shape: 'diamond', way: [[0, 118], [-50, 118]] },
    { x: 54, z: -6, r: 30, shape: 'diamond', way: [[54, 54]] },
    { x: -12, z: -92, r: 34, shape: 'diamond', way: [[-12, -6]] },
  ] },
};

const HALL_START = 132, HALL_LANDING = 146.5;

// Even-odd test: is (x, z) inside the outline?
function inPoly(poly, x, z) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.z > z) !== (b.z > z) && x < a.x + (b.x - a.x) * (z - a.z) / (b.z - a.z)) inside = !inside;
  }
  return inside;
}
// How far along a-b (0 to 1) it meets c-d, or null.
function meets(a, b, c, d) {
  const rx = b.x - a.x, rz = b.z - a.z, sx = d.x - c.x, sz = d.z - c.z, det = rx * sz - rz * sx;
  if (Math.abs(det) < 1e-9) return null;
  const t = ((c.x - a.x) * sz - (c.z - a.z) * sx) / det, u = ((c.x - a.x) * rz - (c.z - a.z) * rx) / det;
  return t > -1e-9 && t < 1 + 1e-9 && u > -1e-9 && u < 1 + 1e-9 ? Math.max(0, Math.min(1, t)) : null;
}
// The outer edge of several outlines laid over each other: that is where the walls go.
function outlineOf(polys) {
  const walls = [];
  polys.forEach((poly, n) => {
    const area = poly.reduce((s, a, i) => { const b = poly[(i + 1) % poly.length]; return s + a.x * b.z - b.x * a.z; }, 0);
    poly.forEach((a, i) => {
      const b = poly[(i + 1) % poly.length], cuts = [0, 1];
      for (const other of polys) if (other !== poly) other.forEach((c, j) => { const t = meets(a, b, c, other[(j + 1) % other.length]); if (t !== null) cuts.push(t); });
      cuts.sort((p, q) => p - q);
      const length = Math.hypot(b.x - a.x, b.z - a.z), out = { x: (b.z - a.z) / length * Math.sign(area), z: -(b.x - a.x) / length * Math.sign(area) };
      for (let k = 0; k + 1 < cuts.length; k++) {
        const from = cuts[k], to = cuts[k + 1];
        if ((to - from) * length < 0.001) continue;
        const mid = (from + to) / 2, x = a.x + (b.x - a.x) * mid + out.x * 0.02, z = a.z + (b.z - a.z) * mid + out.z * 0.02;
        if (polys.some((other, m) => m !== n && inPoly(other, x, z))) continue;
        const at = t => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });
        const p = at(from), q = at(to);
        walls.push([p.x, p.z, q.x, q.z]);
      }
    });
  });
  return walls;
}

// A bridge piece from a to b as an outline, `half` to each side.
function strip(a, b, half) {
  const length = Math.hypot(b.x - a.x, b.z - a.z), nx = -(b.z - a.z) / length * half, nz = (b.x - a.x) / length * half;
  return [{ x: a.x + nx, z: a.z + nz }, { x: b.x + nx, z: b.z + nz }, { x: b.x - nx, z: b.z - nz }, { x: a.x - nx, z: a.z - nz }];
}
// The shut door across the bridge running from `from` towards the inside of a hall: where its two sides leave it.
function mouth(polys, from, to, half) {
  const length = Math.hypot(to.x - from.x, to.z - from.z), dx = (to.x - from.x) / length, dz = (to.z - from.z) / length;
  const first = side => {
    const a = { x: from.x - dz * side, z: from.z + dx * side }, b = { x: a.x + dx * length, z: a.z + dz * length };
    let best = 1;
    for (const poly of polys) poly.forEach((c, i) => { const t = meets(a, b, c, poly[(i + 1) % poly.length]); if (t !== null && t < best) best = t; });
    return { along: best * length, x: a.x + (b.x - a.x) * best, z: a.z + (b.z - a.z) * best };
  };
  const left = first(half - 0.02), right = first(-half + 0.02), deep = Math.min(left.along, right.along);
  return { line: [left.x, left.z, right.x, right.z], x: from.x + dx * deep, z: from.z + dz * deep, dx, dz, along: deep };
}

// The whole of one dungeon's floor, at `X`.
function makeHalls(X, plan) {
  const half = plan.half, at = (x, z) => ({ x: X + x, z });
  const rooms = plan.halls.map(h => {
    const polys = HALL_SHAPES[h.shape](h.r).map(poly => poly.map(p => at(h.x + p.x, h.z + p.z)));
    const far = Math.max(...polys.flat().map(p => Math.hypot(p.x - X - h.x, p.z - h.z)));
    // what the bots use to stay inside: a square well within the floor
    return { x: X + h.x, z: h.z, r: h.r, far, shape: h.shape, polys, half: h.r * 0.75, north: h.z - h.r * 0.75, south: h.z + h.r * 0.75 };
  });
  // every bend from the landing to the last hall, hall middles included
  const path = [at(0, HALL_LANDING)], stops = [];
  plan.halls.forEach((h, n) => {
    for (const [x, z] of h.way) path.push(at(x, z));
    path.push(at(h.x, h.z)); stops.push(path.length - 1);
  });
  if (plan.halls[0].way.length === 0 && plan.halls[0].x !== 0) path.splice(1, 0, at(0, 110));

  const bridges = [], pads = [], segments = [];
  for (let i = 0; i + 1 < path.length; i++) {
    const a = path[i], b = path[i + 1], length = Math.hypot(b.x - a.x, b.z - a.z);
    bridges.push(strip(a, b, half));
    segments.push({ a, b, length, dx: (b.x - a.x) / length, dz: (b.z - a.z) / length });
    // a round landing at every bend
    if (i && !stops.includes(i)) pads.push({ x: a.x, z: a.z, r: half + 2.5 });
  }
  const padPolys = pads.map(p => hallSides(evenly(8, p.r, 22.5)).map(q => ({ x: p.x + q.x, z: p.z + q.z })));
  const walls = outlineOf([...rooms.flatMap(r => r.polys), ...bridges, ...padPolys]);

  rooms.forEach((room, n) => {
    const stop = stops[n];
    room.doorIn = mouth(room.polys, path[stop - 1], path[stop], half);
    if (n < 2) room.doorOut = mouth(room.polys, path[stop + 1], path[stop], half);
    // where a group gathers before the fight
    const d = room.doorIn;
    room.gather = { x: d.x - d.dx * 6, z: d.z - d.dz * 6 };
  });

  // the way through, a point every few steps
  const way = [];
  for (const s of segments) for (let d = 0; d < s.length; d += 5) way.push({ x: s.a.x + s.dx * d, z: s.a.z + s.dz * d });
  way.push(path[path.length - 1]);

  // the stretches of open bridge before each hall: where the swarms stand and the revival points are
  const approaches = rooms.map((room, n) => {
    const from = n ? rooms[n - 1].doorOut : { x: path[0].x, z: HALL_START - 6, dx: 0, dz: -1 }, to = room.doorIn;
    const points = [{ x: from.x, z: from.z }, ...path.slice(n ? stops[n - 1] + 1 : 1, stops[n]), { x: to.x, z: to.z }];
    const legs = points.slice(1).map((b, i) => ({ a: points[i], b, length: Math.hypot(b.x - points[i].x, b.z - points[i].z) }));
    const length = legs.reduce((s, l) => s + l.length, 0);
    // the point `share` of the way along
    const spot = share => {
      let left = share * length;
      for (const l of legs) {
        if (left <= l.length) return { x: l.a.x + (l.b.x - l.a.x) * left / l.length, z: l.a.z + (l.b.z - l.a.z) * left / l.length };
        left -= l.length;
      }
      return legs[legs.length - 1].b;
    };
    return { length, spot };
  });

  const polys = [...rooms.flatMap(r => r.polys), ...bridges, ...padPolys];
  return { X, half, rooms, walls, bridges, pads, padPolys, segments, path, way, approaches, polys, start: at(0, HALL_START) };
}

// Is there floor within `margin` of this spot? Scenery must keep off.
function nearFloor(halls, x, z, margin = 0) {
  if (halls.polys.some(poly => inPoly(poly, x, z))) return true;
  return margin > 0 && halls.walls.some(([x1, z1, x2, z2]) => {
    const dx = x2 - x1, dz = z2 - z1, k = Math.max(0, Math.min(1, ((x - x1) * dx + (z - z1) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(x - x1 - dx * k, z - z1 - dz * k) < margin;
  });
}
// How far the floor of a hall reaches from its middle, looking along `angle`.
function reachOf(room, angle) {
  const a = { x: room.x, z: room.z }, b = { x: room.x + Math.cos(angle) * 100, z: room.z + Math.sin(angle) * 100 };
  let best = 0;
  for (const poly of room.polys) {
    poly.forEach((c, i) => { const t = meets(a, b, c, poly[(i + 1) % poly.length]); if (t !== null && t * 100 > best) best = t * 100; });
  }
  return best;
}
const inHall = (room, e) => room.polys.some(poly => inPoly(poly, e.x, e.z));
