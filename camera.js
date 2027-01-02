// The camera behind your character, worked the way it is in the big MMOs, and the sky it can now see.
// Click the game and the mouse is locked to it: moving it turns you, A and D step sideways, both buttons walk forward,
// the wheel zooms. While the cursor is free (or if the browser will not lock it) dragging looks around.
'use strict';

function createRig(THREE, dom) {
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rig = { yaw: Math.PI, pitch: 0.4, far: 13, dist: 13, held: 0, dragged: false, backing: false, turning: false, spin: 0, seenYaw: Math.PI, seenPitch: 0.4 };
  let start = null, wants = false, retry = 0, fresh = false, before = 0;
  rig.locked = () => document.pointerLockElement === dom;
  // The browser turns a request down for a moment after Esc let the mouse go. Asking once more after that saves the
  // player a second click.
  const ask = again => { try { dom.requestPointerLock()?.catch?.(again); } catch { /* the drag still works */ } };
  rig.lock = () => {
    clearTimeout(retry);
    ask(() => { retry = setTimeout(() => { if (wants && !rig.locked()) ask(() => {}); }, 1300); });
  };
  document.addEventListener('pointerlockchange', () => { fresh = rig.locked(); before = 0; });
  // Called every frame with whether the game should have the mouse right now.
  rig.want = wanted => {
    const back = wanted && !wants;      // a window was just closed or Alt let go: aim again straight away
    wants = wanted;
    if (!wanted && rig.locked()) document.exitPointerLock();
    else if (back && !rig.locked()) rig.lock();
  };
  // Browsers now and then report one wild jump from a locked mouse, above all as they take hold of it.
  const wild = (x, y) => {
    const size = Math.hypot(x, y), odd = fresh && size > 40 || size > 250 && size > before * 4;
    fresh = false;
    before = size;
    return odd;
  };
  const turn = (x, y, across, down) => {
    rig.yaw -= clamp(x, -300, 300) * across;
    rig.pitch = clamp(rig.pitch + clamp(y, -300, 300) * down, 0.1, 1.3);
  };
  dom.addEventListener('contextmenu', e => e.preventDefault());
  dom.addEventListener('pointerdown', e => {
    rig.held = e.buttons;
    if (e.button > 2) return;
    start = { x: e.clientX, y: e.clientY, at: performance.now() };
    rig.dragged = false;
    rig.combo = (e.buttons & 3) === 3;
    try { dom.setPointerCapture(e.pointerId); } catch { /* a made-up pointer has nothing to capture */ }
  });
  dom.addEventListener('pointermove', e => {
    rig.held = e.buttons;
    if ((e.buttons & 3) === 3) rig.combo = true;      // walking with both buttons is not a click
    if (rig.locked()) {
      if ((e.movementX || e.movementY) && !wild(e.movementX, e.movementY)) { turn(e.movementX, e.movementY, 0.0028, 0.0022); rig.moved = true; }
      return;
    }
    if (!(e.buttons & 7) || !start) return;
    if (!rig.dragged && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 5) return;
    rig.dragged = true;
    turn(e.movementX, e.movementY, 0.0055, 0.004);
  });
  // a quick press that slid a little was a click, not a wish to turn the camera
  dom.addEventListener('pointerup', e => {
    if (rig.dragged && start && performance.now() - start.at < 250 && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 18) rig.dragged = false;
  });
  for (const type of ['pointerup', 'pointercancel']) dom.addEventListener(type, e => { rig.held = e.buttons; });
  addEventListener('blur', () => { rig.held = 0; });

  rig.zoom = delta => { rig.far = clamp(rig.far * (delta > 0 ? 1.12 : 1 / 1.12), 5, 30); };
  // Which way to walk, from the keys and the mouse, measured from where the camera looks.
  rig.steer = (keys, dt) => {
    const down = (a, b) => keys.has(a) || keys.has(b);
    const mouse = rig.locked() || !!(rig.held & 2), both = (rig.held & 3) === 3;
    let turn = (down('d', 'arrowright') ? 1 : 0) - (down('a', 'arrowleft') ? 1 : 0), side = 0;
    if (mouse) { side = turn; turn = 0; }          // while the mouse does the turning, A and D step sideways
    rig.spin += (turn * 2.7 - rig.spin) * (1 - Math.exp(-14 * dt));
    rig.yaw -= rig.spin * dt;
    rig.turning = !!turn || Math.abs(rig.spin) > 0.05 || !!rig.moved || (!!(rig.held & 2) && rig.dragged);
    rig.moved = false;
    const ahead = clamp((down('w', 'arrowup') || both ? 1 : 0) - (down('s', 'arrowdown') ? 1 : 0), -1, 1);
    rig.backing = ahead < 0;
    if (!ahead && !side) return null;
    const x = Math.sin(rig.yaw) * ahead - Math.cos(rig.yaw) * side, z = Math.cos(rig.yaw) * ahead + Math.sin(rig.yaw) * side;
    const length = Math.hypot(x, z);
    return { x: x / length, z: z / length };
  };
  // `lowest` is the flattest angle allowed here, so that low walls are looked over.
  rig.place = (camera, eye, dt, lowest = 0) => {
    const off = Math.atan2(Math.sin(rig.yaw - rig.seenYaw), Math.cos(rig.yaw - rig.seenYaw)), glide = 1 - Math.exp(-24 * dt);
    rig.seenYaw = Math.abs(off) > 1.2 ? rig.yaw : rig.seenYaw + off * glide;       // a big jump (arriving somewhere) is not glided
    rig.seenPitch += (Math.max(rig.pitch, lowest) - rig.seenPitch) * glide;
    const yaw = rig.seenYaw, flat = Math.cos(rig.seenPitch), up = Math.sin(rig.seenPitch);
    rig.dist += (rig.far - rig.dist) * (1 - Math.exp(-8 * dt));
    camera.position.set(eye.x - Math.sin(yaw) * flat * rig.dist, 1.9 + up * rig.dist, eye.z - Math.cos(yaw) * flat * rig.dist);
    camera.lookAt(eye.x, 1.9, eye.z);
  };
  return rig;
}

// A sky with drifting clouds and two ranges of hills on the horizon.
function createSky(THREE, scene) {
  const uniforms = { top: { value: new THREE.Color() }, low: { value: new THREE.Color() }, land: { value: new THREE.Color() }, time: { value: 0 }, outdoors: { value: 1 } };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 20), new THREE.ShaderMaterial({
    uniforms, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 top; uniform vec3 low; uniform vec3 land; uniform float time; uniform float outdoors; varying vec3 vDir;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
      float fbm(vec2 p) { return noise(p) * 0.55 + noise(p * 2.1) * 0.3 + noise(p * 4.3) * 0.15; }
      void main() {
        vec3 d = normalize(vDir);
        vec3 color = mix(low, top, smoothstep(0.0, 0.45, d.y));
        vec2 at = d.xz / (d.y + 0.18) * 1.6 + time * 0.008;
        float cloud = smoothstep(0.52, 0.78, fbm(at)) * smoothstep(0.02, 0.2, d.y);
        color = mix(color, vec3(0.93, 0.94, 0.96), cloud * 0.75 * outdoors);
        float around = atan(d.x, d.z);
        vec2 ring = vec2(cos(around), sin(around));
        float farHill = 0.035 + 0.11 * fbm(ring * 3.5 + 7.0), nearHill = 0.01 + 0.07 * fbm(ring * 6.0 + 31.0);
        color = mix(color, mix(low, land, 0.35), smoothstep(farHill + 0.004, farHill, d.y) * outdoors);
        color = mix(color, mix(low, land, 0.62), smoothstep(nearHill + 0.004, nearHill, d.y) * outdoors);
        color = mix(low, color, smoothstep(-0.02, 0.012, d.y));
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  // slanting shafts of sunlight that stand in the air round you
  const ray = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { time: dome.material.uniforms.time },
    vertexShader: 'varying vec2 vUv; varying float vNear; void main() { vUv = uv; vec4 p = modelViewMatrix * vec4(position, 1.0); vNear = -p.z; gl_Position = projectionMatrix * p; }',
    fragmentShader: `uniform float time; varying vec2 vUv; varying float vNear;
      void main() {
        float edge = pow(sin(vUv.x * 3.14159), 2.0), fade = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.45, vUv.y);
        float breathe = 0.7 + 0.3 * sin(time * 0.7 + vUv.x * 4.0);
        gl_FragColor = vec4(1.0, 0.9, 0.62, 0.09 * edge * fade * breathe * smoothstep(8.0, 20.0, vNear));
      }`,
  });
  const shafts = new THREE.Group();
  for (let i = 0; i < 14; i++) {
    const beam = new THREE.Mesh(new THREE.PlaneGeometry(1.2 + (i % 4) * 0.9, 20), ray);
    beam.position.set((i % 7 - 3) * 11 + (i % 3) * 3, 8, (Math.floor(i / 7) - 0.5) * 26 + (i % 5) * 3);
    beam.rotation.z = -0.55;
    shafts.add(beam);
  }
  shafts.visible = false;
  scene.add(shafts);
  dome.renderOrder = -10;
  dome.frustumCulled = false;
  dome.visible = false;
  scene.add(dome);
  // horizon (also the color of the haze), overhead, and the hills, for each kind of country
  const MOODS = [[0x86b2a0, 0x4a86b8, 0x1f4a38], [0xc2d2e4, 0x6c8fd0, 0x7890b8], [0xe2c99a, 0x5f9ad0, 0x8a7040], [0x4a2e0a, 0x140b02, 0x2a1a04], [0x2c5580, 0x060c22, 0x14264a],
    [0x9a96a8, 0x3c405c, 0x3a3844], [0x4a3a68, 0x0c0818, 0x1a1230],     // 5 the Castle, 6 its Depths
    [0x6a2408, 0x120502, 0x2a0e04], [0x3a1a5a, 0x08030f, 0x180a28],     // 7 the Ember Foundry, 8 the Hollow Cathedral
    [0x0e2a58, 0x02030a, 0x081430], [0x8a5a14, 0x140a02, 0x3a2408],     // 9 the Starless Vault, 10 the Sun King's tomb
    [0xf2d49a, 0x4a90d8, 0xa87830], [0x8a9a78, 0x3a4a48, 0x283420], [0x3a4a90, 0x0a0c28, 0x1c2450],   // 11 Desert, 12 Swamp, 13 Crystal
    [0xc05018, 0x1c0604, 0x3a1408], [0xcfe8ff, 0x3a80d8, 0x6aa070], [0x2c1c4a, 0x06030e, 0x160e2a], [0x3a0a14, 0x060003, 0x1c060c],   // 14 Volcano, 15 Sky, 16 Shadow, 17 Abyss
    [0x2a6a40, 0x04100a, 0x0e2a1a], [0x5a4ac0, 0x08081e, 0x1c1c4a], [0x8a2a08, 0x180402, 0x300c04],                                   // 18 Drowned Ziggurat, 19 Prism Sanctum, 20 Caldera
    [0x6a90d0, 0x101c40, 0x2a3a6a], [0x4a1a7a, 0x07020e, 0x1a0830], [0x6a0818, 0x050002, 0x20040a]];                                 // 21 Stormspire, 22 Eclipse Court, 23 Last Door
  const LAND_MOOD = [0, 1, 2, 5, 6, 11, 12, 13, 14, 15, 16, 17];
  return {
    // returns the haze color for the area
    show(camera, tile, time) {
      const [low, top, land] = MOODS[tile.mood ?? (tile.id === 'belfry' ? 4 : tile.dungeon ? 3 : LAND_MOOD[tile.biome || 0])];
      uniforms.low.value.setHex(low); uniforms.top.value.setHex(top); uniforms.land.value.setHex(land);
      uniforms.outdoors.value = tile.dungeon ? 0 : 1;
      uniforms.time.value = time;
      dome.position.copy(camera.position);
      dome.scale.setScalar(Math.min(1, camera.far * 0.9 / 300));   // a short view must not cut the sky off
      dome.visible = true;
      // the shafts keep their places in the world, moving on only once you have left them behind
      shafts.visible = !tile.dungeon;
      const step = 22, ahead = camera.getWorldDirection(shafts.userData.look ||= new THREE.Vector3());
      shafts.position.set(Math.round((camera.position.x + ahead.x * 24) / step) * step, 0, Math.round((camera.position.z + ahead.z * 24) / step) * step);
      return low;
    },
    hide() { dome.visible = shafts.visible = false; },
  };
}
