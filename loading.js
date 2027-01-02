// A picture for each loading screen, made from the game's own models: the place you are going to,
// with the creatures that live there scattered about in it.
'use strict';

const LOADING = {
  town: { tip: 'Your class trainer teaches new spells and higher ranks.' },
  meadow: { tip: 'Pick your pulls. Monsters never give up once they are after you.' },
  hive: { tip: 'Watch the floor. Marked ground is about to hurt.' },
  belfry: { tip: 'When the cold bites, get to the lit lamp. When the bell tolls, find the gap.' },
  foundry: { tip: 'Every marked patch of floor goes up. Keep your feet moving between the furnaces.' },
  cathedral: { tip: 'When the choir swells, find the safe ground before it ends.' },
  vault: { tip: 'Waves along the floor are jumped, not run from.' },
  suntomb: { tip: 'When the sun comes down, find shade. When it beats, move with it.' },
  ziggurat: { tip: 'What hunts you is slower than you are. Lead it away, and do not run through your friends.' },
  prism: { tip: 'When the colours come, yours is the one under your feet. Find it early.' },
  caldera: { tip: 'There is one safe place and it walks. Walk with it.' },
  stormspire: { tip: 'Every orb that gets home is paid for by everyone.' },
  eclipse: { tip: 'When the eye opens, turn your back. Stop casting first, or you will turn round again.' },
  lastdoor: { tip: 'When the floor turns white, do not move. Not a step, not a hop.' },
};

// sky from the top down, ground, mist, tree crowns
const SCENES = {
  town: { sky: ['#5a6fb8', '#f2a878', '#ffe2ae'], ground: 0x8fae58, mist: 0xf6cfa0, crown: 0x4e9246, sun: 0xffe0b0 },
  forest: { sky: ['#2f7fb0', '#9fd8c8', '#eef2c0'], ground: 0x5f9a44, mist: 0xbfe0b8, crown: 0x3f7a42, sun: 0xfff0c8 },
  snow: { sky: ['#5a7ab8', '#b8d0ea', '#f2f6ff'], ground: 0xdfe9f8, mist: 0xd8e4f4, crown: 0xd4e8f2, sun: 0xf0f6ff },
  plains: { sky: ['#5a88b8', '#f0c890', '#ffe8b0'], ground: 0xb09c4c, mist: 0xf0d8a0, crown: 0xb87c2a, sun: 0xffe2a8 },
  hive: { sky: ['#1c0e04', '#7a4708', '#e8a420'], ground: 0xc8901c, mist: 0xa86c10, crown: 0x8a5512, sun: 0xffd070 },
  belfry: { sky: ['#050b1e', '#1d3f6e', '#6fa8d0'], ground: 0x7890b4, mist: 0x2c5580, crown: 0x9fd0f0, sun: 0xcfe4ff },
  desert: { sky: ['#3a78b8', '#f0b870', '#ffe0a0'], ground: 0xd8b060, mist: 0xf0c880, crown: 0x8a9a3a, sun: 0xfff0c0 },
  swamp: { sky: ['#1c2a24', '#4a6a4a', '#a8b070'], ground: 0x5a6a38, mist: 0x6a8050, crown: 0x3a4a28, sun: 0xd0e8a0 },
  crystal: { sky: ['#080c28', '#28408a', '#a088d8'], ground: 0x6a80b0, mist: 0x404c90, crown: 0x5a6ac0, sun: 0xc0d8ff },
  volcano: { sky: ['#180402', '#6a1a08', '#ff8a20'], ground: 0x4a2a24, mist: 0x6a2008, crown: 0x3a1c16, sun: 0xffa850 },
  sky: { sky: ['#2a6ac8', '#8ac8f0', '#fff4e0'], ground: 0x8ab878, mist: 0xd8ecff, crown: 0x6ac080, sun: 0xfff8e0 },
  shadow: { sky: ['#04020a', '#18102c', '#4a2a70'], ground: 0x2c2440, mist: 0x180f2a, crown: 0x2a2042, sun: 0x9a70ff },
  abyss: { sky: ['#020002', '#1c040c', '#6a1020'], ground: 0x2a1018, mist: 0x16040a, crown: 0x30101a, sun: 0xff6070 },
  castle: { sky: ['#2a2c48', '#6a6a8a', '#c8b8c0'], ground: 0x707080, mist: 0x8a86a0, crown: 0x55604a, sun: 0xe8e0ff },
  depths: { sky: ['#06030c', '#1c1234', '#4a3070'], ground: 0x443a5c, mist: 0x241840, crown: 0x4a3a68, sun: 0xb090ff },
  foundry: { sky: ['#120400', '#5a1c04', '#e86a10'], ground: 0x3a2a26, mist: 0x5a1c08, crown: 0x3a1a10, sun: 0xffa050 },
  cathedral: { sky: ['#05020c', '#24103c', '#6a3a90'], ground: 0x403450, mist: 0x201030, crown: 0x3a2a50, sun: 0xd0a0ff },
  vault: { sky: ['#01020a', '#0a1a44', '#1a6a90'], ground: 0x1c2848, mist: 0x0a1840, crown: 0x1a2a50, sun: 0x80e0ff },
  suntomb: { sky: ['#1a0c02', '#6a3a08', '#f0b030'], ground: 0xb08a48, mist: 0x8a5a10, crown: 0x6a4a18, sun: 0xffe090 },
  ziggurat: { sky: ['#020a06', '#0e3020', '#4aa070'], ground: 0x2a4430, mist: 0x0c2418, crown: 0x2a4a30, sun: 0xa0ffc0 },
  prism: { sky: ['#06061c', '#2a2a80', '#c080f0'], ground: 0x3a4080, mist: 0x18184a, crown: 0x5a60b0, sun: 0xd0e0ff },
  caldera: { sky: ['#140202', '#701c04', '#ffa020'], ground: 0x3a1c16, mist: 0x5a1804, crown: 0x2a1410, sun: 0xffb060 },
  stormspire: { sky: ['#0a1430', '#3a5aa0', '#fff0a0'], ground: 0x6a78a8, mist: 0x2a3a6a, crown: 0x7a8ac0, sun: 0xfff8c0 },
  eclipse: { sky: ['#030108', '#2a0a50', '#c060ff'], ground: 0x2a2040, mist: 0x14082a, crown: 0x2a1848, sun: 0xd090ff },
  lastdoor: { sky: ['#000000', '#2a0208', '#c01028'], ground: 0x2a0c14, mist: 0x140206, crown: 0x280a12, sun: 0xff7080 },
};

// Which creatures to show: the zone's three kinds and its champion, or whatever stands in the area.
function loadingCast(area) {
  const tile = tiles.find(t => t.id === area), zone = tile && ZONE_MOBS[ZONE_NAMES.indexOf(tile.name)];
  if (zone) return { kinds: [...new Set(zone.slice(0, 3))], champion: { type: zone[2], name: zone[3] } };
  const here = [...new Set(SPAWNS.filter(([, , x, z]) => tileAt(x, z)?.id === area).map(s => s[0]))];
  const boss = here.filter(k => MONSTERS[k].boss).pop();
  return { kinds: here.filter(k => !MONSTERS[k].boss).slice(0, 4), champion: boss ? { type: boss, name: MONSTERS[boss].name } : null };
}

let LOADING_PAINTER = null;

function createLoadingPainter(THREE, assets) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const kept = new Map();

  function picture(area, w, h) {
    const key = `${area}/${w}x${h}`;
    if (kept.has(key)) return kept.get(key);
    const tile = tiles.find(t => t.id === area);
    const kind = area === 'town' ? 'town' : tile?.dungeon ? area : ['forest', 'snow', 'plains', 'castle', 'depths', 'desert', 'swamp', 'crystal', 'volcano', 'sky', 'shadow', 'abyss'][tile?.biome || 0];
    const look = SCENES[kind];
    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(look.mist, 13, 34);
    scene.add(new THREE.HemisphereLight(0xeaf2ff, new THREE.Color(look.ground).multiplyScalar(0.6), 1.7));
    const sun = new THREE.DirectionalLight(look.sun, 1.8);
    sun.position.set(6, 9, 5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14 });
    scene.add(sun);
    const own = scene.children.length;
    const art = createArt(THREE, scene, assets);
    scene.children.slice(own).forEach(o => { o.visible = false; });     // the game's own resting effects
    let seed = [...area].reduce((n, c) => n * 31 + c.charCodeAt(0), 7) % 2147483647;
    const rand = (a, b) => a + (b - a) * ((seed = seed * 16807 % 2147483647) / 2147483647);

    const ground = new THREE.Mesh(new THREE.CircleGeometry(60, 48), new THREE.MeshLambertMaterial({ color: look.ground }));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    // the camera stands a little above, looking into the clearing
    const camera = new THREE.PerspectiveCamera(34, w / h, 0.1, 100);
    const back = tile?.dungeon ? 18 : 11.5;        // dungeon bosses are big
    camera.position.set(0, back * 0.3, back);
    camera.lookAt(0, tile?.dungeon ? 2.4 : 1.2, 0);
    const half = Math.tan(17 * Math.PI / 180) * back * w / h;   // half the width of view at the clearing

    const spread = (count, make) => Array.from({ length: count }, make);
    const snowy = kind === 'snow', cave = kind === 'hive';
    if (kind === 'belfry') {
      const ice = new THREE.MeshLambertMaterial({ color: 0x8fc6ee }), stone = new THREE.MeshLambertMaterial({ color: 0x3f567c });
      for (let i = 0; i < 70; i++) {
        const h = rand(1.5, 7), spike = new THREE.Mesh(new THREE.ConeGeometry(rand(0.5, 1.3), h, 5), i % 3 ? ice : stone);
        spike.position.set(rand(-half * 2.2, half * 2.2), h / 2, rand(-20, -7));
        spike.castShadow = true;
        scene.add(spike);
      }
      for (const side of [-1, 1]) for (const [x, z, s] of [[0.9, -5, 2], [1.35, -9, 2.6]]) {
        const pillar = assets.portal.pillar_decorated.clone();
        pillar.position.set(side * half * x, 0, z);
        pillar.scale.setScalar(s);
        scene.add(pillar);
      }
    } else if (['foundry', 'cathedral', 'vault', 'suntomb', 'ziggurat', 'prism', 'caldera', 'stormspire', 'eclipse', 'lastdoor'].includes(kind)) {
      const forge = kind === 'foundry' || kind === 'suntomb';
      const dark = new THREE.MeshLambertMaterial({ color: { foundry: 0x4a2a24, cathedral: 0x42386a, vault: 0x222e58, suntomb: 0xb08a4c, ziggurat: 0x2a4430, prism: 0x3a3a7a, caldera: 0x3a1c16, stormspire: 0x6a7ab0, eclipse: 0x2a1c44, lastdoor: 0x240a12 }[kind] }),
        trim = new THREE.MeshLambertMaterial({ color: { foundry: 0xc86a20, cathedral: 0xd8c080, vault: 0x50d0f0, suntomb: 0xffd050, ziggurat: 0x60d890, prism: 0xe0a0ff, caldera: 0xff7a20, stormspire: 0xffe860, eclipse: 0xc060ff, lastdoor: 0xff3050 }[kind] });
      for (let i = 0; i < 44; i++) {
        const h = rand(3, forge ? 7 : 10), x = rand(-half * 2.2, half * 2.2), z = rand(-22, -8), r = rand(0.4, 1.1);
        const post = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.8, r, h, forge ? 8 : 4), dark);
        post.position.set(x, h / 2, z);
        const head = new THREE.Mesh(forge ? new THREE.CylinderGeometry(r, r, 0.4, 8) : new THREE.ConeGeometry(r, r * 3, 4), trim);
        head.position.set(x, h + (forge ? 0.2 : r * 1.5), z);
        scene.add(post, head);
      }
      for (const side of [-1, 1]) for (const [x, z, s] of [[0.9, -5, 2], [1.35, -9, 2.6]]) {
        const pillar = assets.portal.pillar_decorated.clone();
        pillar.position.set(side * half * x, 0, z);
        pillar.scale.setScalar(s);
        scene.add(pillar);
      }
    } else if (!cave) {
      // trees stand round the back and sides
      const names = snowy ? ['Pine_1', 'Pine_2', 'Pine_5'] : ['CommonTree_3', 'CommonTree_4', 'CommonTree_5'];
      names.forEach(name => art.plant(name, spread(9, () => ({ x: rand(-half * 2.4, half * 2.4), z: snowy ? rand(-26, -11) : rand(-24, -6), s: rand(0.8, 1.4), r: rand(0, 6) })), { tall: snowy ? 4.6 : 6.5, tint: { crown: look.crown } }));
      if (!snowy) {
        art.plant('TwistedTree_1', [{ x: -half * 1.08, z: -3, s: 1 }], { tall: 10, tint: { crown: look.crown } });
        art.plant('TwistedTree_2', [{ x: half * 1.12, z: -4, s: 1.1 }], { tall: 10, tint: { crown: look.crown } });
        const leaf = { tint: { plant: kind === 'plains' ? 0xf0c060 : 0xffffff } };
        art.plant('Fern_1', spread(26, () => ({ x: rand(-half * 1.4, half * 1.4), z: rand(-7, 5), s: rand(0.5, 1.1), r: rand(0, 6) })), { wide: 1.8, ...leaf });
        art.plant('Flower_4_Single', spread(60, () => ({ x: rand(-half, half), z: rand(-5, 6), s: rand(0.6, 1.1) })), { tall: 0.5 });
        art.plant('Grass_Common_Short', spread(260, () => ({ x: rand(-half * 1.3, half * 1.3), z: rand(-9, 7), s: rand(0.6, 1.3), r: rand(0, 6) })), { tall: 0.45 });
      }
      ['Rock_Medium_1', 'Rock_Medium_2'].forEach(name => art.plant(name, spread(5, () => ({ x: rand(-half * 1.3, half * 1.3), z: rand(-9, -2), s: rand(0.4, 1.1), r: rand(0, 6) })), { wide: 1.6, tint: { solid: snowy ? 0xe4eeff : 0xffffff } }));
    } else {
      for (let i = 0; i < 46; i++) {
        const comb = art.makeComb(rand(0.7, 1.4), rand(1, 5));
        comb.position.set(rand(-half * 2, half * 2), 0, rand(-18, -5));
        scene.add(comb);
      }
    }

    const place = (view, x, z, turn) => {
      view.position.set(x, 0, z);
      view.rotation.y = turn;
    };
    if (area === 'town') {
      // neighbours about the square
      ['paladin', 'wizard', 'priest', 'rogue', 'hunter', 'warrior'].forEach((id, i) => {
        const person = art.makeHero(id);
        const x = (i - 2.5) / 3 * half * 0.9;
        place(person, x, (i % 2 ? 0.6 : -0.9), -x * 0.06);
        for (let k = 0; k < 20; k++) art.animateHero(person, k / 20, false, false);
      });
    } else {
      const { kinds, champion } = loadingCast(area);
      let n = 0;
      const creature = (type, x, z, turn, name) => {
        const m = { def: MONSTERS[type], type, id: n++, champion: name, level: 1, ranged: !!MONSTERS[type].ranged };
        const view = art.makeMonster(m);
        place(view, x, z, turn);
        art.animateMonster(view, 0.4 + n * 0.37, false, m);
      };
      // two of each kind scattered to the sides, the champion watching from the middle
      const spots = [[-0.72, 1.6], [0.66, 2.2], [-0.4, -1.4], [0.44, -0.8], [-0.86, -2.6], [0.88, -1.8], [-0.2, 3], [0.22, 3.4]];
      kinds.forEach((type, i) => [0, 1].forEach(j => {
        const spot = spots[i * 2 + j];
        if (spot) creature(type, spot[0] * half + rand(-0.4, 0.4), spot[1] + rand(-0.4, 0.4), -spot[0] * 0.6 + rand(-0.4, 0.4));
      }));
      if (champion) creature(champion.type, 0, tile?.dungeon ? -5 : -2.4, 0.1, champion.name);
    }

    renderer.setSize(w, h, false);
    renderer.render(scene, camera);
    const done = document.createElement('canvas');
    done.width = w; done.height = h;
    const g = done.getContext('2d');
    const sky = g.createLinearGradient(0, 0, 0, h * 0.75);
    look.sky.forEach((c, i) => sky.addColorStop(i / (look.sky.length - 1), c));
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    g.drawImage(renderer.domElement, 0, 0, w, h);
    // darker at the top and bottom, where the words go
    const shade = g.createLinearGradient(0, 0, 0, h);
    for (const [at, a] of [[0, 0.45], [0.28, 0], [0.62, 0], [1, 0.7]]) shade.addColorStop(at, `rgba(8, 10, 20, ${a})`);
    g.fillStyle = shade; g.fillRect(0, 0, w, h);
    kept.set(key, done);
    return done;
  }

  return { picture };
}

function paintLoading(canvas, area) {
  const w = canvas.width = Math.min(innerWidth, 1600), h = canvas.height = Math.round(w * innerHeight / innerWidth);
  const g = canvas.getContext('2d');
  if (LOADING_PAINTER) g.drawImage(LOADING_PAINTER.picture(area, w, h), 0, 0);
}
