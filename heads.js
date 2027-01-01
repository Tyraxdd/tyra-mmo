// Everything on a head: hair, accessories, helmets and hats. It measures the head of each body model,
// so hair grows from the scalp and jewellery sits on the real nose, lips and ears.
'use strict';

function createHeads(THREE, { toonMaterial, flat, glow }) {
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const RAD = Math.PI / 180;

  // ---- measuring a head ----
  const shapes = {};
  function measure(base) {
    let body, eyes;
    base.updateMatrixWorld(true);
    base.traverse(o => {
      if (!o.isSkinnedMesh) return;
      if (o.material.name.startsWith('MI_Human')) body = o;
      if (o.material.name === 'MI_Eyes') eyes = o;
    });
    const points = mesh => Array.from({ length: mesh.geometry.attributes.position.count },
      (_, i) => mesh.getVertexPosition(i, V()).applyMatrix4(mesh.matrixWorld));
    const skin = points(body), joints = body.geometry.attributes.skinIndex, weights = body.geometry.attributes.skinWeight;
    const head = body.skeleton.bones.findIndex(b => b.name === 'Head');
    const mine = skin.map((_, i) => {
      let share = 0;
      for (let k = 0; k < 4; k++) if (joints.getComponent(i, k) === head) share += weights.getComponent(i, k);
      return share > 0.5;
    });
    const index = body.geometry.index, tris = [];
    for (let t = 0; t < index.count; t += 3) {
      const corners = [index.getX(t), index.getX(t + 1), index.getX(t + 2)];
      if (corners.every(i => mine[i])) for (const i of corners) tris.push(skin[i].x, skin[i].y, skin[i].z);
    }
    // Thousands of lines are sent through the head, so the meeting of line and triangle is worked out bare:
    // this is many times quicker than asking the general raycaster. Gives the nearest and furthest meeting, or null.
    const corner = new Float64Array(tris);
    const cross = (o, d) => {
      let near = Infinity, far = -Infinity;
      for (let i = 0; i < corner.length; i += 9) {
        const ax = corner[i], ay = corner[i + 1], az = corner[i + 2];
        const ux = corner[i + 3] - ax, uy = corner[i + 4] - ay, uz = corner[i + 5] - az;
        const vx = corner[i + 6] - ax, vy = corner[i + 7] - ay, vz = corner[i + 8] - az;
        const px = d.y * vz - d.z * vy, py = d.z * vx - d.x * vz, pz = d.x * vy - d.y * vx;
        const det = ux * px + uy * py + uz * pz;
        if (det > -1e-12 && det < 1e-12) continue;
        const sx = o.x - ax, sy = o.y - ay, sz = o.z - az, u = (sx * px + sy * py + sz * pz) / det;
        if (u < 0 || u > 1) continue;
        const qx = sy * uz - sz * uy, qy = sz * ux - sx * uz, qz = sx * uy - sy * ux;
        const w = (d.x * qx + d.y * qy + d.z * qz) / det;
        if (w < 0 || u + w > 1) continue;
        const t = (vx * qx + vy * qy + vz * qz) / det;
        if (t < 0) continue;
        if (t < near) near = t;
        if (t > far) far = t;
      }
      return far < 0 ? null : { near, far };
    };
    const verts = skin.filter((_, i) => mine[i]);

    const iris = points(eyes);
    const eye = [-1, 1].map(s => {
      const half = iris.filter(p => p.x * s > 0), at = V(0, 0, 0);
      for (const p of half) at.add(p);
      at.divideScalar(half.length);
      at.z = Math.max(...half.map(p => p.z));
      return at;
    });
    const eyeY = eye[1].y;
    const upper = verts.filter(p => p.y > eyeY);
    const center = V(0, eyeY + 0.004, (Math.max(...upper.map(p => p.z)) + Math.min(...upper.map(p => p.z))) / 2);

    // how far the skull reaches in every direction from its middle
    const AZ = 72, EL = 31;                       // every 5 degrees, from 60 below to straight up
    const grid = [];
    for (let a = 0; a < AZ; a++) {
      grid.push([]);
      let last = 0.06;
      for (let e = EL - 1; e >= 0; e--) {
        const az = a * 5 * RAD, el = (e * 5 - 60) * RAD;
        const hit = cross(center, V(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)));
        if (hit) last = hit.far;
        grid[a][e] = last;
      }
    }
    // smoothed, so ears do not leave bumps in hair and helmets
    const soft = grid.map((column, a) => column.map((r, e) => {
      let sum = 0, n = 0;
      for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
        const v = grid[(a + i + AZ) % AZ][e + j];
        if (v) { sum += v; n++; }
      }
      return Math.max(sum / n, r - 0.006);
    }));
    const radius = (az, el) => {
      const x = (((az % 360) + 360) % 360) / 5, y = Math.max(0, Math.min(EL - 1.001, (el + 60) / 5));
      const a = Math.floor(x) % AZ, e = Math.floor(y), fx = x - Math.floor(x), fy = y - e;
      const at = (i, j) => soft[i % AZ][j];
      return (at(a, e) * (1 - fx) + at(a + 1, e) * fx) * (1 - fy) + (at(a, e + 1) * (1 - fx) + at(a + 1, e + 1) * fx) * fy;
    };

    // the face, seen from in front
    const front = (x, y) => {
      const hit = cross(V(x, y, 1), V(0, 0, -1));
      return hit ? 1 - hit.near : center.z + 0.08;
    };
    let tip = V(0, eyeY - 0.04, 0);
    for (let y = eyeY - 0.015; y > eyeY - 0.065; y -= 0.003) {
      const z = front(0, y);
      if (z > tip.z) tip = V(0, y, z);
    }
    const beside = verts.filter(p => p.y > eyeY - 0.06 && p.y < eyeY + 0.03);
    const wide = Math.max(...beside.map(p => p.x));
    const ear = beside.filter(p => p.x > wide - 0.012);
    const lobe = ear.reduce((low, p) => p.y < low.y ? p : low, ear[0]);
    return { center, radius, front, eye, tip, lobe: lobe.clone(), wide };
  }
  const shape = (sex, base) => shapes[sex] ||= measure(base);

  // a point over the scalp: `az` degrees round from the face, `el` degrees up, `lift` off the skin
  const spot = (head, az, el, lift = 0) => {
    const r = head.radius(az, el) + lift, a = az * RAD, e = el * RAD;
    return V(Math.cos(e) * Math.sin(a), Math.sin(e), Math.cos(e) * Math.cos(a)).multiplyScalar(r).add(head.center);
  };
  // reads a hairline given as [degrees round from the face, degrees up] steps
  const line = steps => az => {
    const a = Math.abs(((az + 540) % 360) - 180);
    let i = 1;
    while (i < steps.length - 1 && steps[i][0] < a) i++;
    const [a0, e0] = steps[i - 1], [a1, e1] = steps[i];
    const k = Math.max(0, Math.min(1, (a - a0) / (a1 - a0)));
    return e0 + (e1 - e0) * k * k * (3 - 2 * k);
  };
  const noise = n => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };

  // ---- shapes, gathered into one mesh per colour ----
  function sheet() {
    const pos = [], shade = [], index = [];
    // rows of points of equal length, joined into a surface
    const grid = rows => {
      const start = pos.length / 3, width = rows[0].length;
      for (const row of rows) for (const [p, s] of row) { pos.push(p.x, p.y, p.z); shade.push(s, s, s); }
      for (let r = 0; r < rows.length - 1; r++) for (let c = 0; c < width - 1; c++) {
        const a = start + r * width + c, b = a + width;
        index.push(a, b, a + 1, a + 1, b, b + 1);
      }
    };
    return {
      grid,
      // A tapering lock along a path. `wide` across, `thick` away from `from`.
      lock(path, wide, thick, { from, taper = 2.2, round = 0.55, seed = 1, sides = 9, steps = 14, ridges = true } = {}) {
        const curve = new THREE.CatmullRomCurve3(path), rows = [];
        for (let i = 0; i <= steps; i++) {
          const t = i / steps, p = curve.getPoint(t), along = curve.getTangent(t);
          const out = p.clone().sub(from || V(p.x, p.y, p.z - 1));
          out.addScaledVector(along, -out.dot(along));
          if (out.lengthSq() < 1e-8) out.set(0, 0, 1);
          out.normalize();
          const across = V(0, 0, 0).crossVectors(along, out).normalize();
          const k = Math.max(0.001, (1 - t ** taper) * Math.min(1, round + t * 3));
          rows.push(Array.from({ length: sides + 1 }, (_, j) => {
            const a = j / sides * Math.PI * 2;
            const q = p.clone().addScaledVector(across, Math.cos(a) * wide * k).addScaledVector(out, Math.sin(a) * thick * k);
            return [q, ridges ? 0.9 + 0.14 * noise(seed + j % sides) + 0.1 * Math.max(0, Math.sin(a)) * (1 - t) : 1];
          }));
        }
        grid(rows);
      },
      tube(path, r, closed = false, sides = 6) {
        const curve = new THREE.CatmullRomCurve3(path, closed), steps = path.length * 4, rows = [];
        const frames = curve.computeFrenetFrames(steps, closed);
        for (let i = 0; i <= steps; i++) {
          const p = curve.getPoint(i / steps);
          rows.push(Array.from({ length: sides + 1 }, (_, j) => {
            const a = j / sides * Math.PI * 2;
            return [p.clone().addScaledVector(frames.normals[i], Math.cos(a) * r).addScaledVector(frames.binormals[i], Math.sin(a) * r), 1];
          }));
        }
        grid(rows);
      },
      // an egg shape with strands wound round it
      ball(at, rx, ry = rx, rz = rx, turn = null, twist = 3) {
        const rows = [];
        for (let i = 0; i <= 12; i++) {
          const v = i / 12 * Math.PI;
          rows.push(Array.from({ length: 19 }, (_, j) => {
            const u = j / 18 * Math.PI * 2, s = Math.sin(u * 5 + v * twist);
            const p = V(Math.sin(v) * Math.cos(u) * rx, Math.cos(v) * ry, Math.sin(v) * Math.sin(u) * rz).multiplyScalar(1 + 0.04 * s);
            if (turn) p.applyEuler(turn);
            return [p.add(at), twist ? 0.95 + 0.1 * s : 1];
          }));
        }
        grid(rows);
      },
      mesh(parent, material) {
        if (!pos.length) return null;
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        geo.setAttribute('color', new THREE.Float32BufferAttribute(shade, 3));
        geo.setIndex(index);
        geo.computeVertexNormals();
        const mesh = new THREE.Mesh(geo, material);
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.raycast = () => {};
        parent.add(mesh);
        return mesh;
      },
    };
  }
  const materials = new Map();
  const paint = (color, glossy = false) => {
    const key = `${color}/${glossy}`;
    if (!materials.has(key)) materials.set(key, toonMaterial({ color, vertexColors: true, side: THREE.DoubleSide,
      ...(glossy ? { emissive: new THREE.Color(color).multiplyScalar(0.12) } : {}) }));
    return materials.get(key);
  };

  // A layer over the skull from the crown down to a hairline.
  function scalp(out, head, edge, volume, { strands = 46, ragged = 2, comb = 0, plain = false } = {}) {
    const rows = [], AZ = 96, DOWN = 18;
    for (let r = 0; r <= DOWN + 1; r++) {
      const v = Math.min(1, r / DOWN), row = [];
      for (let c = 0; c <= AZ; c++) {
        const az = c / AZ * 360 - 180;
        const low = edge(az) + (plain ? 0 : (noise(c % AZ) - 0.5) * ragged * 2);
        const el = 90 - v * (90 - low);
        const s = plain ? 0 : Math.sin((az + v * comb) * RAD * strands * 0.5 + noise(Math.floor((c % AZ) / 4)) * 2);
        const thick = typeof volume === 'function' ? volume(az, el, v) : volume;
        const lift = r > DOWN ? -0.002 : 0.0025 + thick * (1 - 0.8 * v ** 5) * (1 + 0.1 * s);
        const shine = plain ? 0 : 0.16 * Math.exp(-(((el - 55) / 11) ** 2));
        row.push([spot(head, az, el, lift), plain ? 1 : 0.9 + 0.1 * s + shine]);
      }
      rows.push(row);
    }
    out.grid(rows);
  }
  // Hair (or mail) falling from the sides and back of the head.
  function drape(out, head, { length, from = 84, flare = 0.1, wave = 0, waves = 2, lift = 0.014, ragged = 0.14, top = 38, back = 0.045 }) {
    const rows = [], AZ = 64;
    for (let r = 0; r <= 18; r++) {
      const row = [];
      for (let c = 0; c <= AZ; c++) {
        const az = from + (360 - from * 2) * c / AZ;
        const s = Math.sin(c * 1.9 + noise(c >> 2) * 3);
        let p, k = 0;
        if (r <= 5) p = spot(head, az, top - (top + 8) * r / 5, lift * (0.35 + 0.65 * r / 5) + 0.002 * s);
        else {
          k = (r - 5) / 13;
          p = spot(head, az, -8, lift + 0.002 * s);
          const end = length * (1 - ragged * noise(c)), spread = 1 + flare * k + wave * Math.sin(k * waves * Math.PI * 2 + (c >> 3));
          p.x = head.center.x + (p.x - head.center.x) * spread;
          p.z = head.center.z + (p.z - head.center.z) * spread - back * Math.sin(Math.min(1, k * 1.4) * Math.PI / 2);
          p.y -= end * k;
        }
        row.push([p, 0.9 + 0.1 * s - 0.1 * k + (r === 3 ? 0.1 : 0)]);
      }
      rows.push(row);
    }
    out.grid(rows);
  }

  // ---- hairstyles ----
  const NATURAL = line([[0, 41], [30, 37], [55, 26], [72, 2], [86, 16], [105, 4], [125, -22], [180, -30]]);
  const FRAMED = line([[0, 40], [30, 35], [55, 18], [75, -8], [95, -18], [130, -34], [180, -38]]);
  const TIGHT = line([[0, 43], [30, 40], [55, 30], [72, 8], [88, 18], [105, 0], [125, -20], [180, -26]]);

  function hair(out, head, style, underHat) {
    const C = head.center;
    const at = (az, el, lift) => spot(head, az, el, lift);
    // a lock that starts at one spot on the head and lies over it to another
    const strand = (a, b, wide, thick, opts = {}) => {
      const [az0, el0, l0] = a, [az1, el1, l1] = b;
      const mid = at((az0 + az1) / 2, (el0 + el1) / 2, Math.max(l0, l1) + (opts.puff ?? 0.006));
      out.lock([at(az0, el0, l0), mid, at(az1, el1, l1)], wide, thick, { from: C, seed: az0 + el1, ...opts });
    };
    // a bunch of locks sharing one path: a tail
    const tail = (root, path, wide, count = 7, curl = 0) => {
      for (let i = 0; i < count; i++) {
        const a = i / count * Math.PI * 2, spread = i ? wide * 0.75 : 0;
        const points = [root.clone()];
        path.forEach(([x, y, z], n) => {
          const k = (n + 1) / path.length, swirl = curl * Math.sin(k * 9 + a);
          points.push(root.clone().add(V(x + Math.cos(a) * (spread * Math.sin(k * 2.6) + swirl), y * (1 - 0.14 * noise(i + 3)),
            z + Math.sin(a) * (spread * Math.sin(k * 2.6) + swirl))));
        });
        out.lock(points, wide, wide * 0.55, { from: V(root.x, root.y - 0.05, root.z + 0.2), taper: 3, round: 0.6, seed: i * 13, steps: 18 });
      }
    };
    const band = (center, r, tilt = 0) => ties.tube(Array.from({ length: 10 }, (_, i) => {
      const a = i / 10 * Math.PI * 2;
      return center.clone().add(V(Math.cos(a) * r, Math.sin(a) * r * Math.sin(tilt), Math.sin(a) * r * Math.cos(tilt)));
    }), 0.007, true);
    const ties = sheet();
    const fringe = (list, wide = 0.02) => {
      for (const [az0, el0, az1, el1] of list) strand([az0, el0, 0.012], [az1, el1, 0.009], wide, 0.006, { puff: 0.01 });
    };

    if (underHat) {                              // only what shows below a hat or hood
      scalp(out, head, NATURAL, (az, el) => el > 30 ? 0.001 : 0.008);
      if (['Bob', 'Wavy', 'Ringlets', 'Braid', 'Side Tail', 'Ponytail', 'Twin Tails'].includes(style)) drape(out, head, { length: 0.11, top: 18 });
      fringe([[-22, 46, -40, 22], [14, 46, 34, 24]], 0.014);
      return ties;
    }
    switch (style) {
      case 'Short':
        scalp(out, head, NATURAL, (az, el) => 0.008 + 0.014 * Math.max(0, Math.sin(el * RAD)));
        for (let i = 0; i < 9; i++) {
          const az = -44 + i * 11;
          strand([az * 0.5 - 12, 66, 0.02], [az + 9, 38 + noise(i) * 6 - Math.abs(az) * 0.08, 0.008], 0.017, 0.007);
        }
        break;
      case 'Spiky':
        scalp(out, head, NATURAL, 0.012);
        for (let i = 0; i < 38; i++) {
          const el = i < 12 ? 50 : i < 24 ? 68 : i < 30 ? 82 : 24;
          const az = i < 12 ? i * 30 : i < 24 ? i * 30 + 15 : i < 30 ? i * 60 : 95 + (i - 30) * 24;
          const front = Math.cos(az * RAD);
          const tip = at(az + 14 * (noise(i) - 0.5), el + (front > 0.5 ? 4 : 16), 0.045 + 0.022 * noise(i + 7));
          out.lock([at(az, el - 8, 0.004), at(az, el + 2, 0.03), tip], 0.019, 0.011, { from: C, seed: i, taper: 1.5 });
        }
        fringe([[-10, 60, -34, 31], [8, 62, -4, 28], [22, 60, 30, 32]], 0.018);
        break;
      case 'Side Part':                          // a swept fringe from a parting
        scalp(out, head, NATURAL, 0.016, { comb: 60 });
        for (let i = 0; i < 6; i++) strand([-48 + i * 5, 72 - i * 3, 0.014], [-6 + i * 13, 39 - i * 1.5, 0.008], 0.021, 0.008);
        break;
      case 'Buzz': scalp(out, head, TIGHT, 0.0015, { ragged: 0.6 }); break;
      case 'Mohawk':
        scalp(out, head, TIGHT, (az, el) => 0.001 + 0.018 * Math.max(0, 1 - Math.abs(Math.sin(az * RAD)) * Math.cos(el * RAD) * 3.5), { ragged: 0.6 });
        for (let i = 0; i < 13; i++) {
          const t = i / 12, az = t < 0.5 ? 0 : 180, el = t < 0.5 ? 46 + t * 88 : 90 - (t - 0.5) * 2 * 78;
          const high = 0.035 + 0.045 * Math.sin(Math.PI * (0.12 + t * 0.76));
          const lean = at(az, t < 0.5 ? Math.min(90, el + 8) : el - 4, high);
          out.lock([at(az, el, 0), at(az, el, high * 0.55), lean], 0.012, 0.019, { from: C, seed: i, taper: 1.7 });
        }
        break;
      case 'Topknot': {
        scalp(out, head, TIGHT, 0.007, { comb: -40 });
        const knot = at(180, 72, 0.04);
        out.ball(knot, 0.034, 0.03, 0.034, null, 5);
        band(at(180, 72, 0.012), 0.022, 0.35);
        for (const s of [-1, 1]) strand([s * 20, 52, 0.01], [s * 58, 14, 0.008], 0.006, 0.003);
        break;
      }
      case 'Bowl': {
        const edge = line([[0, 27], [45, 24], [70, 6], [100, -4], [140, -14], [180, -16]]);
        scalp(out, head, edge, (az, el, v) => 0.018 + 0.006 * Math.sin(v * Math.PI), { ragged: 0.5, strands: 60 });
        break;
      }
      case 'Swept Back':
        scalp(out, head, NATURAL, (az, el) => 0.009 + (Math.abs(az) < 70 ? 0.02 * Math.max(0, Math.cos((el - 60) * RAD * 1.5)) : 0), { strands: 54 });
        for (let i = -3; i <= 3; i++) {
          out.lock([at(i * 13, 42, 0.004), at(i * 14, 62, 0.03), at(i * 20, 86, 0.026), at(180 - i * 16, 48 - Math.abs(i) * 5, 0.012)],
            0.019, 0.009, { from: C, seed: i + 9, taper: 3 });
        }
        break;
      case 'Curly': case 'Ringlets': {
        scalp(out, head, style === 'Curly' ? NATURAL : FRAMED, 0.014);
        const edge = style === 'Curly' ? NATURAL : FRAMED;
        for (let i = 0; i < 130; i++) {         // curls spread evenly over the head
          const el = Math.asin(1 - (i + 0.5) / 130 * 1.35) / RAD, az = ((i * 137.5) % 360) - 180;
          if (el < edge(az) + 6) continue;
          out.ball(at(az, el, 0.016 + 0.008 * noise(i)), 0.019, 0.017, 0.019, new THREE.Euler(noise(i) * 3, noise(i + 1) * 3, 0), 7);
        }
        if (style === 'Ringlets') for (let i = 0; i < 9; i++) {
          const az = 68 + i * 28, root = at(az, 8, 0.014), path = [];
          const away = V(Math.sin(az * RAD), 0, Math.cos(az * RAD));
          for (let n = 0; n <= 26; n++) {
            const t = n / 26, turn = t * 22 + i;
            path.push(root.clone().addScaledVector(away, 0.028 * Math.sin(t * 2)).add(V(Math.cos(turn) * 0.014, -0.17 * t, Math.sin(turn) * 0.014)));
          }
          out.lock(path, 0.009, 0.009, { from: C, taper: 6, seed: i, steps: 70, sides: 7 });
        }
        break;
      }
      case 'Tied Back': {
        scalp(out, head, NATURAL, 0.011, { comb: -50 });
        const knot = at(180, -2, 0.02);
        band(knot, 0.022, 1.4);
        tail(knot, [[0, -0.03, -0.035], [0, -0.09, -0.04], [0, -0.16, -0.035]], 0.017, 6);
        for (const s of [-1, 1]) strand([s * 14, 56, 0.012], [s * 60, 10, 0.012], 0.009, 0.004);
        break;
      }
      case 'Bob':
        scalp(out, head, FRAMED, 0.018);
        drape(out, head, { length: 0.085, from: 66, flare: 0.14, back: 0.012, ragged: 0.05 });
        for (let i = -4; i <= 4; i++) strand([i * 7, 66, 0.022], [i * 11, 24 + Math.abs(i) * 1.5, 0.012], 0.015, 0.007);
        break;
      case 'Long':
        scalp(out, head, FRAMED, 0.015);
        drape(out, head, { length: 0.28, from: 78 });
        fringe([[-8, 64, -42, 20], [6, 66, 30, 26], [20, 62, 52, 16]]);
        break;
      case 'Ponytail': {
        scalp(out, head, NATURAL, 0.012, { comb: -70 });
        const knot = at(180, 46, 0.022);
        band(knot, 0.025, 1.0);
        tail(knot, [[0, 0.03, -0.06], [0, -0.04, -0.105], [0, -0.17, -0.1], [0, -0.3, -0.07]], 0.027);
        fringe([[-8, 62, -40, 20], [12, 62, 38, 24]]);
        for (const s of [-1, 1]) strand([s * 44, 40, 0.012], [s * 78, -14, 0.012], 0.008, 0.004);
        break;
      }
      case 'Twin Tails': {
        scalp(out, head, NATURAL, 0.013);
        for (const s of [-1, 1]) {
          const knot = at(s * 118, 30, 0.022);
          band(knot, 0.022, 0.2);
          tail(knot, [[s * 0.055, 0.012, -0.02], [s * 0.085, -0.07, -0.03], [s * 0.08, -0.17, -0.025], [s * 0.09, -0.25, -0.01]], 0.021);
        }
        for (let i = -3; i <= 3; i++) strand([i * 8, 64, 0.018], [i * 13, 27 + Math.abs(i) * 2, 0.01], 0.015, 0.006);
        break;
      }
      case 'Buns':
        scalp(out, head, NATURAL, 0.012);
        for (const s of [-1, 1]) {
          out.ball(at(s * 100, 56, 0.035), 0.038, 0.036, 0.038, new THREE.Euler(0, 0, -s * 0.7), 6);
          band(at(s * 100, 56, 0.012), 0.027, 0.3);
          strand([s * 40, 44, 0.012], [s * 72, -18, 0.014], 0.009, 0.005);
        }
        fringe([[-6, 66, -34, 24], [4, 68, 6, 27], [18, 64, 36, 24]]);
        break;
      case 'Braid': {
        scalp(out, head, FRAMED, 0.013, { comb: -45 });
        let p = at(180, -16, 0.022);
        for (let i = 0; i < 11; i++) {
          const k = 1 - i * 0.055, side = i % 2 ? 1 : -1;
          out.ball(p.clone().add(V(side * 0.011 * k, 0, 0)), 0.022 * k, 0.029 * k, 0.018 * k, new THREE.Euler(0, 0, side * 0.6), 2);
          p = p.add(V(0, -0.027 * k, i < 4 ? -0.01 : 0.001));
        }
        band(p.clone().add(V(0, 0.008, 0)), 0.01);
        out.lock([p.clone(), p.clone().add(V(0, -0.03, 0)), p.clone().add(V(0, -0.06, 0.004))], 0.012, 0.009, { taper: 2 });
        fringe([[-8, 64, -44, 18], [8, 64, 42, 20]]);
        break;
      }
      case 'Pixie':
        scalp(out, head, NATURAL, (az, el) => 0.008 + 0.012 * Math.max(0, Math.sin(el * RAD)), { comb: 80 });
        for (let i = 0; i < 6; i++) strand([-56 + i * 4, 68 - i * 2, 0.018], [-12 + i * 12, 30 - i, 0.01], 0.017, 0.006);
        for (const s of [-1, 1]) strand([s * 62, 30, 0.01], [s * 68, -20, 0.006], 0.01, 0.005, { puff: 0.004 });
        break;
      case 'Wavy':
        scalp(out, head, FRAMED, 0.018);
        drape(out, head, { length: 0.22, from: 74, wave: 0.09, waves: 2.5, flare: 0.22 });
        fringe([[-8, 66, -46, 16], [10, 66, 44, 20], [0, 70, 20, 32]], 0.022);
        break;
      case 'Side Tail': {
        scalp(out, head, NATURAL, 0.013, { comb: 70 });
        const knot = at(-112, 18, 0.024);
        band(knot, 0.023, 0.2);
        tail(knot, [[-0.05, 0.01, 0], [-0.075, -0.07, 0.02], [-0.06, -0.18, 0.045], [-0.055, -0.27, 0.06]], 0.025);
        fringe([[-20, 62, -46, 24], [-10, 66, 24, 30], [6, 64, 50, 18]]);
        break;
      }
    }
    return ties;
  }

  // ---- accessories ----
  const SILVER = 0xdfe8f2, GOLD = 0xffc63a, DARK = 0x241c2c;
  function accessories(group, head, extras, lifted) {
    if (!extras.length) return;
    const has = name => extras.includes(name);
    const made = new Map();
    const of = color => { if (!made.has(color)) made.set(color, sheet()); return made.get(color); };
    const ring = (color, c, r, thick, turn = new THREE.Euler()) => of(color).tube(
      Array.from({ length: 12 }, (_, i) => {
        const a = i / 12 * Math.PI * 2;
        return V(Math.cos(a) * r, Math.sin(a) * r, 0).applyEuler(turn).add(c);
      }), thick, true);
    const onFace = (x, y, lift) => V(x, y, head.front(x, y) + lift);
    const [, right] = head.eye, { tip, lobe, center } = head;

    if (has('Septum Ring')) ring(SILVER, V(0, tip.y - 0.011, tip.z - 0.009), 0.0065, 0.0013);
    if (has('Nose Stud')) of(SILVER).ball(onFace(0.0125, tip.y - 0.003, 0.001), 0.0027, 0.0027, 0.0027, null, 0);
    if (has('Brow Piercing')) for (const [dx, dy] of [[0.016, 0.027], [0.02, 0.019]]) of(SILVER).ball(onFace(right.x + dx, right.y + dy, 0.002), 0.003, 0.003, 0.003, null, 0);
    if (has('Lip Ring')) ring(SILVER, onFace(0.012, tip.y - 0.037, 0.001), 0.0055, 0.0012, new THREE.Euler(0, 1.1, 0));
    if (has('Earrings')) for (const s of [-1, 1]) ring(GOLD, V(s * (lobe.x + 0.002), lobe.y - 0.011, lobe.z), 0.013, 0.0022, new THREE.Euler(0, Math.PI / 2 - s * 0.3, 0));
    if (has('Glasses')) {
      const z = Math.max(head.front(right.x, right.y + 0.022), head.front(right.x, right.y - 0.02), right.z) + 0.009;
      for (const s of [-1, 1]) {
        ring(DARK, V(s * right.x, right.y, z), 0.022, 0.0021);
        of(DARK).tube([V(s * (right.x + 0.022), right.y + 0.005, z), V(s * (head.wide - 0.004), right.y + 0.006, center.z + 0.04),
          V(s * (lobe.x + 0.001), lobe.y + 0.035, lobe.z - 0.01)], 0.0018);
      }
      of(DARK).tube([V(-right.x + 0.021, right.y + 0.006, z), V(0, right.y + 0.012, z + 0.004), V(right.x - 0.021, right.y + 0.006, z)], 0.0018);
    }
    if (has('Eye Patch')) {
      const z = Math.max(head.front(right.x, right.y + 0.02), right.z) + 0.006;
      of(DARK).ball(V(-right.x, right.y, z), 0.023, 0.019, 0.005, null, 0);
      // the strap runs from the patch up over the brow one way and under the ear the other
      const points = [V(-right.x, right.y, z)];
      const path = [[-2, 16], [26, 27], [60, 33], [110, 27], [180, 14], [-110, 2], [-62, -1]];
      for (const [az, el] of path) points.push(spot(head, az, el, lifted + 0.003));
      of(DARK).tube(points, 0.0024, true);
    }
    if (has('Hair Bow')) {
      const at = spot(head, 48, 52, lifted + 0.016), pink = of(0xf0577a);
      const out = at.clone().sub(center).normalize(), side = V(-out.z, 0, out.x).normalize();
      for (const s of [-1, 1]) {
        const end = at.clone().addScaledVector(side, s * 0.04).add(V(0, 0.008, 0));
        pink.lock([end, end.clone().lerp(at, 0.5), at.clone()], 0.018, 0.007, { from: center, taper: 40, round: 0.7, ridges: false });
        pink.lock([at.clone(), at.clone().addScaledVector(side, s * 0.018).add(V(0, -0.03, 0)), at.clone().addScaledVector(side, s * 0.022).add(V(0, -0.055, 0))],
          0.008, 0.003, { from: center, ridges: false });
      }
      of(0xc8385c).ball(at, 0.011, 0.012, 0.011, null, 0);
    }
    for (const [color, part] of made) part.mesh(group, paint(color, true));
  }

  // ---- helmets and hats ----
  function helmet(group, head, { type, classId, main, trim }) {
    const body = sheet(), edging = sheet(), extra = sheet();
    const C = head.center;
    const at = (az, el, lift) => spot(head, az, el, lift);
    const rim = (edge, lift, r = 0.005) => edging.tube(Array.from({ length: 48 }, (_, i) => {
      const az = i / 48 * 360 - 180;
      return at(az, edge(az), lift);
    }), r, true);
    const over = (lift, r, part) => part.tube([at(0, 36, lift), at(0, 62, lift), at(0, 90, lift), at(180, 62, lift), at(180, 34, lift), at(180, 6, lift)], r);
    let second = 0xf3efe2;

    if (type === 'cloth' && classId === 'wizard') {
      const up = at(0, 36, 0), high = up.y - C.y;
      const ring = lift => Array.from({ length: 41 }, (_, i) => {
        const az = i * 9, el = 34 + 5 * Math.cos(az * RAD);
        return at(az, el, lift);
      });
      const inner = ring(0.012);
      const brim = (k, drop) => inner.map((p, i) => {
        const a = i * 9 * RAD;
        return [p.clone().add(V(Math.sin(a) * 0.075 * k, -drop * k * k + 0.004 * k, Math.cos(a) * 0.07 * k)), k < 0.9 ? 1 : 0.85];
      });
      body.grid([0, 0.35, 0.7, 1].map(k => brim(k, 0.014)));
      // the tall crown, bending back at the tip
      const mid = V(0, C.y + high + 0.004, C.z);
      const wide = Math.max(inner[10].x - C.x, 0.07), deep = Math.max((inner[0].z - inner[20].z) / 2, 0.07);
      body.lock([mid, mid.clone().add(V(0, 0.07, -0.006)), mid.clone().add(V(0.004, 0.135, -0.03)), mid.clone().add(V(0.012, 0.165, -0.085))],
        wide + 0.008, deep + 0.008, { taper: 1.15, round: 1, ridges: false, sides: 24, steps: 20 });
      edging.tube(inner.slice(0, 40).map(p => p.clone().add(V(0, 0.014, 0))), 0.009, true);
    } else if (type === 'cloth' || type === 'leather') {      // a close cap with ear flaps
      const edge = line([[0, 30], [40, 28], [60, 14], [80, -34], [100, -20], [130, -14], [180, -24]]);
      scalp(body, head, edge, 0.011, { plain: true });
      rim(edge, 0.014);
      over(0.016, 0.005, edging);
    } else if (type === 'mail') {                              // a coif of rings with a steel brow band
      const edge = line([[0, 30], [40, 26], [58, 0], [80, -26], [130, -34], [180, -36]]);
      scalp(body, head, edge, 0.012, { plain: true });
      drape(body, head, { length: 0.075, from: 68, flare: 0.3, lift: 0.014, ragged: 0.02, back: 0.018 });
      rim(edge, 0.015, 0.0055);
      for (const el of [46, 62]) edging.tube(Array.from({ length: 36 }, (_, i) => at(i * 10, el, 0.013)), 0.0022, true);
      extra.ball(at(0, 38, 0.017), 0.011, 0.014, 0.006, null, 0);
      second = 0xffc93c;
    } else {                                                   // a plate helm
      const edge = line([[0, 28], [34, 26], [48, 4], [62, -36], [100, -40], [180, -44]]);
      scalp(body, head, edge, 0.015, { plain: true });
      rim(edge, 0.017, 0.006);
      over(0.022, 0.006, edging);
      edging.tube([at(0, 31, 0.018), V(0, C.y + 0.012, head.front(0, C.y + 0.012) + 0.012), V(0, head.tip.y + 0.006, head.tip.z + 0.006)], 0.0055);
      if (classId === 'warrior') for (const s of [-1, 1]) {
        extra.lock([at(s * 88, 34, 0.012), at(s * 90, 40, 0.06), at(s * 80, 70, 0.075)], 0.018, 0.018, { from: C, ridges: false, taper: 1.4, round: 1 });
      } else if (classId === 'paladin') for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
        extra.lock([at(s * 82, 22 + i * 7, 0.014), at(s * 112, 36 + i * 10, 0.045), at(s * (140 - i * 4), 44 + i * 13, 0.085 - i * 0.008)],
          0.015, 0.005, { from: C, ridges: false, taper: 2 });
      } else {
        for (let i = -1; i <= 1; i++) extra.lock([at(0, 78, 0.012), at(180, 74, 0.08), at(180 + i * 20, 30, 0.085)], 0.018, 0.01, { from: C, seed: i });
        second = 0xe85a5a;
      }
    }
    body.mesh(group, paint(main, true));
    edging.mesh(group, paint(trim, true));
    extra.mesh(group, paint(second, true));
  }

  // The Queen's crown: a six-sided band of honey gold with points and two feelers.
  function crown(group, head) {
    const gold = sheet(), dark = sheet(), C = head.center;
    const top = spot(head, 0, 90, 0).y;
    const corner = (i, y, r) => V(Math.sin(i * Math.PI / 3) * r, y, C.z - 0.004 + Math.cos(i * Math.PI / 3) * r);
    const low = top - 0.022, R = 0.066;
    gold.grid([low, low + 0.028].map(y => Array.from({ length: 7 }, (_, i) => [corner(i % 6, y, R), y > low ? 1 : 0.85])));
    for (let i = 0; i < 6; i++) {
      const tall = i % 2 ? 0.035 : 0.055;
      gold.lock([corner(i, low + 0.024, R), corner(i, low + 0.028 + tall * 0.5, R * 1.03), corner(i, low + 0.028 + tall, R * 1.08)],
        0.012, 0.007, { from: C, ridges: false, taper: 1.3, round: 1 });
      gold.ball(corner(i, low + 0.032 + tall, R * 1.08), 0.007, 0.007, 0.007, null, 0);
    }
    for (const s of [-1, 1]) {
      const end = V(s * 0.06, top + 0.11, C.z + 0.08);
      dark.tube([V(s * 0.02, top, C.z + 0.03), V(s * 0.035, top + 0.07, C.z + 0.04), end], 0.0035);
      dark.ball(end, 0.012, 0.012, 0.012, null, 0);
    }
    gold.mesh(group, paint(0xffc51f, true));
    dark.mesh(group, paint(0x2a1c14));
    glow(group, 0xffc51f, 0.3, 0, top + 0.05, C.z, 0.35);
  }

  // Puts everything on. `group` sits on the head bone, sized so the head's own measurements fit it.
  function dress(group, head, { style, color, extras, gear, crowned, ownHair, hood }) {
    const hatted = gear?.type === 'cloth' && gear.classId === 'wizard';
    const covered = hood || (gear && !hatted);
    if (!ownHair && (!covered || hood)) {
      const strands = sheet();
      const ties = hair(strands, head, style, hood || hatted);
      strands.mesh(group, paint(color));
      ties.mesh(group, paint(0xe85a6a));
    }
    if (gear) helmet(group, head, gear);
    if (crowned) crown(group, head);
    const tall = covered || hatted ? 0.014 : { Curly: 0.034, Ringlets: 0.034, Bob: 0.022, Wavy: 0.022, Bowl: 0.024, 'Side Part': 0.018, Long: 0.018, Buzz: 0.004 }[style] ?? 0.015;
    accessories(group, head, covered || hatted ? extras.filter(x => x !== 'Hair Bow') : extras, tall);
  }

  return { shape, dress };
}
