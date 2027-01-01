// The undergrowth of the open zones: where the ferns, flower clumps, boulders and great old trees stand.
'use strict';

// Where everything goes in one zone. `free(x, z)` says whether a spot is clear of the road and inside the edge.
function forestPlaces(zone, rand, free) {
  const scatter = (count, make) => {
    const out = [];
    for (let i = 0, found = 0; i < count * 3 && found < count; i++) {
      const x = zone.x + rand(-zone.size, zone.size), z = zone.z + rand(-zone.apothem, zone.apothem);
      if (!free(x, z)) continue;
      found++;
      out.push(...[make(x, z)].flat());
    }
    return out;
  };
  // plants grow in drifts, not evenly
  const drift = (count, per, spread, make) => scatter(count, (x, z) => Array.from({ length: per }, () => {
    const px = x + rand(-spread, spread), pz = z + rand(-spread, spread);
    return free(px, pz) ? make(px, pz) : [];
  }).flat());
  return {
    ferns: drift(260, 5, 2.4, (x, z) => ({ x, y: 0, z, s: rand(0.6, 1.35), r: rand(0, 6) })),
    broad: drift(260, 4, 1.8, (x, z) => ({ x, y: 0, z, s: rand(0.6, 1.3), r: rand(0, 6) })),
    flowers: [0, 1, 2].map(() => drift(220, 5, 1.6, (x, z) => ({ x, y: 0, z, s: rand(0.7, 1.25), r: rand(0, 6) }))),
    boulders: drift(75, 3, 2, (x, z) => { const s = rand(0.35, 1.5); return { x, y: s * 0.22, z, sx: s, sy: s * rand(0.6, 0.9), r: rand(0, 6) }; }),
    trunks: scatter(170, (x, z) => ({ x, y: 0, z, sx: rand(0.8, 1.5), sy: rand(1, 1.5), r: rand(0, 6) })),
  };
}
