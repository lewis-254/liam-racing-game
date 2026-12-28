// The picture: which car body each camera gets, what is compiled while the cloth is still down, what each half of a split screen is told, and what is let go of afterwards.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import './support/page.mjs';
import { rivals, world } from './support/drive.mjs';

// cars paint their number plates and signs their letters on a canvas: Node has no fonts and no matrices for one
Object.assign(globalThis, {
  FontFace: class {
    load() {
      return Promise.resolve(this);
    }
  },
  DOMMatrix: class {
    scale() {
      return this;
    }
    translate() {
      return this;
    }
    rotate() {
      return this;
    }
  },
});
const { quality } = await import('../public/src/core/quality.js');
const { Sky, resolveAtmosphere } = await import('../public/src/render/sky.js');
const { Pace, Stage, showKinds, shadowKinds } = await import('../public/src/render/stage.js');
const { createCar } = await import('../public/src/car/models/index.js');
const { Crowd } = await import('../public/src/world/props/people.js');
const herd = await import('../public/src/world/props/fauna_crowd.js');
const { Race } = await import('../public/src/game/race.js');
quality.set('high');

test('the stars are still there after the quality has been changed', () => {
  const sky = new Sky(null, { draw() {} });
  sky.set(resolveAtmosphere({ stars: 1, milkyway: 1, night: 1 }));
  const first = sky.night;
  assert.ok(first, 'a starry sky has a map of its stars');
  try {
    for (const tier of ['medium', 'high']) {
      quality.set(tier);
      sky.configure();
      assert.ok(sky.night && sky.night !== first, `${tier}: the old map went with the old size, so there has to be a new one`);
      assert.equal(sky.u.tNight.value, sky.night.texture, `${tier}: and that is the one the sky reads`);
    }
  } finally {
    quality.set('high');
    sky.dispose();
  }
});

test('a car at the distance where its body changes does not flicker because mirrors are drawn in between', () => {
  const car = createCar('farasi', { detail: 'high' }),
    scene = new THREE.Scene();
  assert.ok(car.b.light, 'a car that is seen from close by has a lighter twin for far away');
  scene.add(car.root);
  scene.updateMatrixWorld(true);
  const main = new THREE.PerspectiveCamera(66, 16 / 9, 0.25, 9000),
    rear = new THREE.PerspectiveCamera(35, 3.3, 0.4, 1500),
    cube = new THREE.CubeCamera(0.4, 320, new THREE.WebGLCubeRenderTarget(16));
  rear.userData.coarse = 8; // as render/rearview.js and render/env.js set them up
  cube.coordinateSystem = THREE.WebGLCoordinateSystem;
  cube.updateCoordinateSystem();
  for (const c of cube.children) c.userData.coarse = 9;
  const at = (cam, z) => {
    cam.position.set(0, 0, z);
    cam.updateMatrixWorld(true);
  };
  /** what the main picture gets over sixty frames, with a face of the cube map every other frame and the rear-view mirror on the frames between */
  const watch = () => {
    let s = '';
    for (let f = 0; f < 60; f++) {
      car.seenFrom(main);
      s += car.isLight ? 'L' : 'F';
      car.seenFrom(f % 2 ? rear : cube.children[(f >> 1) % 6]);
    }
    return s;
  };
  at(rear, 8);
  at(cube, 8);
  at(main, 10);
  assert.match(watch(), /^F+$/, 'close by: the full body');
  for (const z of [21.5, 22, 22.5, 23]) {
    at(main, z);
    assert.match(watch(), /^F+$/, `${z} m, coming from close by: still the full body, in every frame`);
  }
  at(main, 40);
  assert.match(watch(), /^L+$/, 'far away: the light body');
  for (const z of [23, 22.5, 22, 21.5]) {
    at(main, z);
    assert.match(watch(), /^L+$/, `${z} m, coming from far away: still the light body, in every frame`);
  }
  at(cube, 30);
  car.wear(false);
  car.seenFrom(cube.children[0]);
  assert.ok(car.isLight, 'the little cube map on the paint is drawn with light bodies');
  car.dispose();
});

test('a crowd and a herd take their geometry with them when they go', () => {
  const crowd = new Crowd({
    items: [
      { x: 0, z: 0 },
      { x: 1, z: 0 },
      { x: 2, z: 1 },
    ],
    thin: false,
  });
  let gone = 0;
  for (const m of crowd.meshes) m.geometry.addEventListener('dispose', () => gone++);
  crowd.dispose();
  assert.equal(gone, crowd.meshes.length, 'the people');
  const body = new THREE.BoxGeometry(1, 1, 1),
    animals = new herd.Crowd({ lods: [body, body, body], material: new THREE.MeshBasicMaterial(), height: 1 }, 4);
  let left = 0,
    lent = 0;
  body.addEventListener('dispose', () => lent++);
  for (const m of animals.mesh) m.geometry.addEventListener('dispose', () => left++);
  animals.dispose();
  assert.equal(left, animals.mesh.length, 'the animals');
  assert.equal(lent, 0, 'the body they borrowed is not theirs to throw away');
});

test('where fewer pixels do not make the picture faster, it is not made soft again and again', () => {
  const keep = (gapOf, seconds = 600) => {
    const pace = new Pace();
    let scale = 1,
      soft = 0,
      times = 0;
    for (let t = 1000; t < seconds * 1000;) {
      const gap = gapOf(scale);
      t += gap;
      const was = scale;
      scale = pace.step(t, scale);
      if (was === 1 && scale < 1) times++;
      if (scale < 1) soft += gap;
    }
    return { scale, times, soft: soft / (seconds * 1000) };
  };
  for (const fps of [30, 40]) {
    const r = keep(() => 1000 / fps);
    assert.ok(
      r.times >= 1 && r.times <= 6 && r.soft < 0.04,
      `a screen that shows ${fps} pictures a second whatever is drawn: soft ${r.times} times in ten minutes, ${(r.soft * 100).toFixed(1)} % of the time`,
    );
  }
  assert.equal(keep(() => 1000 / 60).times, 0, 'a machine that keeps up is left alone');
  const heavy = keep(scale => (scale > 0.8 ? 33.3 : 16.7));
  assert.ok(heavy.scale >= 0.5 && heavy.scale < 0.9, `a machine that fewer pixels do help keeps fewer: ${heavy.scale.toFixed(2)}`);
});

const ONE = { carId: 'farasi', name: 'One' },
  TWO = { carId: 'swala', name: 'Two' };
/** A race prepared the way the game does it, on a stage that only writes down what it is asked. v: the world's variant (lights, mirror). */
async function onStage(cfg, v) {
  const w = await world('kilele'),
    scene = new THREE.Scene(),
    told = { compiles: [], moves: [], planes: [] };
  let race = null;
  const stage = {
    scene,
    focus: new THREE.Vector3(),
    views: [],
    scale: 1,
    inset: null,
    setReflection(plane, view = -1) {
      for (let i = 0; i < 2; i++) if (view < 0 || view === i) told.planes[i] = plane;
    },
    async compile() {
      told.compiles.push({
        lamp: scene.children.some(o => o.isSpotLight),
        cars: scene.children.filter(o => o.name.startsWith('car-')).length,
        ghosts: race.cars.filter(c => c.model.U.uGhost.value > 0).length,
        moved: told.moves.length,
      });
    },
  };
  const land = {
    ...w,
    v,
    group: new THREE.Group(),
    soil: '#886655',
    update(dt, info) {
      told.moves.push({ dt, cameras: [...info.cameras] });
    },
  };
  race = new Race({ stage, fx: null, audio: null, ui: null, save: null, input: null }, land, {
    id: 'test',
    kind: 'race',
    world: 'kilele',
    laps: 2,
    difficulty: 'haraka',
    rivals: [],
    ...cfg,
  });
  await race.prepare();
  return {
    race,
    stage,
    land,
    told,
    end: () => {
      race.dispose();
      stage.inset?.dispose();
    },
  };
}

test('while the cloth is still down the race compiles what it brought, and the look of a car that has fallen', async () => {
  const { race, told, end } = await onStage({ players: [ONE], rivals: rivals(1) }, { lights: 1 });
  assert.equal(told.moves[0]?.dt, 0, 'the world moves once, standing still: what it only builds when it moves has to be there');
  assert.equal(told.compiles.length, 2);
  const [solid, ghost] = told.compiles;
  assert.deepEqual(
    solid,
    { lamp: true, cars: 2, ghosts: 0, moved: 1 },
    'first everything as the first picture shows it: the cars, the headlamp, the world after its first move',
  );
  assert.equal(ghost.ghosts, 2, 'then every car once as the ghost it becomes after a fall');
  assert.ok(
    race.cars.every(c => c.model.U.uGhost.value === 0),
    'and solid again before the cloth lifts',
  );
  assert.equal(race.phase, 'ready');
  end();
});

test('two players: each half has its own headlamp, its own mirror on a wet road and its own shelter from the snow', async () => {
  const { race, land, told, end } = await onStage({ kind: 'versus', players: [ONE, TWO] }, { lights: 1, mirror: 0.8 });
  const [one, two] = race.session.players,
    track = race.track;
  let s = 0;
  while (!track.has('tunnel', s)) s += 5;
  one.put(s + 40, 0, 0); // one in the ice tunnel, the other far down the mountain
  two.put(200, 0, 0);
  for (let i = 0; i < 60; i++) race.update(1 / 60);
  const [inside, outside] = race.cams.map(c => c.cam.userData.shelter);
  assert.ok(inside > 0.9 && outside === 0, `no snow in the tunnel, snow outside: shelter ${inside} and ${outside}`);
  const [mine, yours] = told.planes;
  assert.ok(Math.abs(one.pos.y - two.pos.y) > 20, 'they are on different floors of the mountain');
  assert.ok(
    mine !== yours && Math.abs(mine.point.y - one.pos.y) < 4 && Math.abs(yours.point.y - two.pos.y) < 4,
    `each mirror lies on the road of its own player: at ${mine.point.y.toFixed(0)} m and ${yours.point.y.toFixed(0)} m`,
  );
  race.views[1].ready(1);
  assert.ok(race.lamp.position.distanceTo(two.pos) < 3, 'while the second half is drawn, the headlamp is on the second car');
  race.views[1].done(1);
  assert.ok(race.lamp.position.distanceTo(one.pos) < 3, 'and back on the first afterwards');
  const lake = { point: new THREE.Vector3(0, 1, 0), normal: new THREE.Vector3(0, 1, 0), amount: 1 };
  land.mirror = car => {
    lake.amount = car === one ? 1 : 0.25;
    return lake;
  }; // a world may hand out one plane for everybody, as the lake does
  race.update(1 / 60);
  assert.deepEqual(
    told.planes.map(p => p.amount),
    [1, 0.25],
    'how strong the mirror is depends on where each of them is',
  );
  end();
});

test('two players: behind the results there is one picture, of whoever of the two was ahead', async () => {
  const { race, stage, end } = await onStage({ players: [ONE, { ...ONE, name: 'Two' }], rivals: rivals(1) }, {});
  const [a, b] = race.session.players;
  race.phase = 'after';
  race.afterT = 5;
  a.place = 3;
  b.place = 2;
  assert.equal(stage.views.length, 2);
  race.hideHud();
  race.update(1 / 60);
  assert.equal(stage.views.length, 1);
  assert.deepEqual(stage.views[0].rect, [0, 0, 1, 1]);
  assert.equal(stage.views[0].camera, race.tv.cam);
  assert.equal(race.star, b);
  race.layout();
  assert.deepEqual(stage.views[0].rect, [0, 0, 1, 1], 'also when the phone is turned');
  end();
});

test('whoever comes home after you has a time on the sheet, their own or a fair guess, and nobody who is out', async () => {
  const { race, end } = await onStage({ players: [ONE], rivals: rivals(4), laps: 2 }, {}),
    S = race.session,
    [w, x, y, z] = S.cars.filter(c => !c.isPlayer),
    me = S.player,
    all = 2 * race.track.length;
  const put = (c, way, more) => Object.assign(c, { lap: Math.floor(way / race.track.length), s: way % race.track.length, ...more });
  S.time = 100;
  put(me, all, { finished: true, finishTime: 100 });
  put(w, all - 40, { v: 50 });
  put(x, all - 60, { v: 60 });
  put(y, all - 900, { v: 40 });
  put(z, 200, { out: true });
  S.end();
  S.time = 103;
  Object.assign(x, { finished: true, finishTime: 101.2 });
  Object.assign(w, { finished: true, finishTime: 101.5 });
  race.settle();
  const rows = S.results;
  assert.deepEqual(
    rows.map(r => r.car),
    [me, x, w, y, z],
    'the clock decides, not where they were when the flag fell',
  );
  assert.deepEqual(
    rows.map(r => r.place),
    [1, 2, 3, 4, 5],
  );
  assert.equal(rows[1].time, 101.2);
  assert.ok(rows[3].time === null && rows[3].est > 110 && rows[3].est < 150, `est ${rows[3].est}`);
  assert.ok(!rows[4].time && !rows[4].est);
  end();
});

test('the world hears that somebody is looking back while the rear-view mirror is up', async () => {
  const { race, stage, told, end } = await onStage({ players: [ONE] }, {});
  const me = race.session.player;
  race.phase = 'race';
  race.cams[0].view = 'bonnet';
  race.update(1 / 60);
  const back = stage.inset?.cam;
  assert.ok(back, 'from the bonnet there is a mirror');
  assert.deepEqual(told.moves.at(-1).cameras, [race.live[0], back], 'the world is told about both: it leaves out what no camera can see');
  assert.ok(
    back.position.distanceTo(me.pos) < 4 && back.getWorldDirection(new THREE.Vector3()).dot(me.fwd) < -0.9,
    'and the mirror already looks back from the car when the world asks',
  );
  race.cams[0].view = 'chase';
  race.update(1 / 60);
  assert.deepEqual(told.moves.at(-1).cameras, [race.live[0]], 'mirror away: only the driver looks');
  end();
});

test('the rear-view mirror is not given up for a picture that is only tried soft for a moment', async () => {
  const { race, stage, told, end } = await onStage({ players: [ONE] }, {});
  const mirrors = () => told.moves.at(-1).cameras.length === 2,
    drive = seconds => {
      for (let i = 0; i < seconds * 60; i++) race.update(1 / 60);
    };
  race.phase = 'race';
  race.cams[0].view = 'bonnet';
  drive(1);
  assert.ok(mirrors(), 'from the bonnet there is a mirror');
  for (const scale of [0.86, 0.74, 0.64]) {
    stage.scale = scale;
    drive(1.1);
  } // what the stage does on a screen that shows 30 pictures a second whatever is drawn
  stage.scale = 1;
  drive(1);
  assert.ok(mirrors(), 'three steps down and all of them given back: the machine has plenty to spare, and the mirror stays');
  stage.scale = 0.6; // a machine that cannot keep up stays there
  drive(4);
  stage.scale = 1;
  drive(1);
  assert.ok(!mirrors(), 'a picture that stays soft is a machine out of breath: the mirror goes, and stays away');
  end();
});

test('a picture that fails while the cloth is down leaves the stage as it found it', async () => {
  const scene = new THREE.Scene(),
    tree = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial());
  scene.add(tree);
  const stage = Object.assign(Object.create(Stage.prototype), {
    views: [{ camera: new THREE.PerspectiveCamera() }],
    lost: false,
    renderer: { compileAsync: async () => {} },
    scene,
    scale: 0.8,
    adaptive: true,
    post: { warm: false },
    state: [{ fresh: false }],
    pace: { reset() {} },
    fit() {},
    render() {
      throw new Error('something in the scenery cannot be drawn');
    },
  });
  const warn = console.warn;
  console.warn = () => {};
  try {
    await stage.compile();
  } finally {
    console.warn = warn;
  }
  assert.equal(stage.scale, 0.8, 'as sharp as before: the warm-up draws at a tenth, and that must not be what the race is left with');
  assert.equal(stage.adaptive, true, 'still watching the frame rate');
  assert.equal(stage.post.warm, false, 'no longer running every effect');
  assert.ok(tree.frustumCulled, 'and what is out of sight is left out again');
});

test('a start gate that has gone is not kept in memory by its banners', async () => {
  const { structMaterial } = await import('../public/src/world/props/signs.js'),
    { StartGate } = await import('../public/src/world/props/structures.js');
  assert.equal(structMaterial({ cloth: true }), structMaterial({ cloth: true }), 'cloth that is printed from the common sheet shares one material');
  const gate = new StartGate({ world: 'pwani', width: 22 }),
    cloth = gate.banner.material;
  for (const { geometry: g, material: m } of [gate.banner, gate.fin]) {
    let to = 0,
      fro = 0;
    const n = g.attributes.normal;
    for (let i = 0; i < n.count; i++) n.getZ(i) > 0 ? to++ : fro++;
    assert.ok(
      m.side === THREE.FrontSide && to === fro && to > 0,
      'printed on both sides, and each side drawn only from its own: from behind, MWISHO must not be mirrored',
    );
  }
  gate.dispose();
  assert.notEqual(
    structMaterial({ atlas: gate.t0, cloth: true, double: false, wind: 0.8 }),
    cloth,
    "the material of a banner with a picture of its own is nobody else's: nothing keeps it, or the canvas it was painted on, once the gate is gone",
  );
});

test('the mountain, the hills and the cloud sea take their materials with them when a world lets go of its geometries', async () => {
  const far = await import('../public/src/world/far.js');
  const made = [
    far.mountain({}),
    ...far.hills({
      layers: [
        { dist: 900, height: 80 },
        { dist: 1400, height: 120 },
      ],
    }).children,
    far.cloudSea({}),
  ];
  assert.equal(made.length, 4);
  for (const m of made) {
    let gone = 0;
    m.material.addEventListener('dispose', () => gone++);
    m.geometry.dispose(); // all that world.dispose() does for them
    assert.equal(gone, 1, `${m.name}: its material is freed with its geometry`);
  }
});

test('on the low tier only the car of the view throws a real shadow, and the others get theirs back when the quality goes up', () => {
  const scene = new THREE.Scene(),
    cars = ['farasi', 'swala', 'tembo'].map(id => createCar(id, { detail: 'low' })),
    stage = Object.assign(Object.create(Stage.prototype), { scene });
  for (const c of cars) scene.add(c.root);
  scene.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial()));
  scene.children.at(-1).castShadow = true;
  const casting = c => {
    let n = 0;
    c.root.traverse(m => {
      if (m.isMesh && m.castShadow) n++;
    });
    return n;
  };
  const before = cars.map(casting);
  assert.ok(
    before.every(n => n > 0),
    'every car casts to begin with',
  );
  try {
    quality.set('low');
    stage.lean({ mine: cars[0].root });
    assert.deepEqual(cars.map(casting), [before[0], 0, 0], 'low: your own car casts, the rivals do not');
    assert.ok(
      cars.every(c => c.shadow.visible),
      'and each still has the soft patch under it',
    );
    assert.ok(scene.children.at(-1).castShadow, 'what is not a car is left alone');
    stage.lean({ mine: cars[1].root });
    assert.deepEqual(cars.map(casting), [0, before[1], 0], 'the other half of a split screen: the other car');
    stage.lean({ mine: null });
    assert.deepEqual(cars.map(casting), before, 'no car to follow (the flyover, the garage): all of them');
    stage.lean({ mine: cars[0].root });
    quality.set('medium');
    stage.lean({ mine: cars[0].root });
    assert.deepEqual(cars.map(casting), before, 'quality raised in mid-race: every car casts again');
  } finally {
    quality.set('high');
    for (const c of cars) c.dispose();
  }
});

test('one of every kind that is out of sight at the start is drawn once behind the curtain, and hidden again', () => {
  const scene = new THREE.Scene(),
    box = new THREE.BoxGeometry(),
    paint = new THREE.MeshStandardMaterial(),
    other = new THREE.MeshStandardMaterial();
  const mesh = (m, seen, cast) => {
    const o = new THREE.Mesh(box, m);
    o.visible = seen;
    o.castShadow = cast;
    return o;
  };
  const inView = mesh(paint, true, true),
    same = mesh(paint, false, true),
    far = new THREE.Group(),
    herd = new THREE.InstancedMesh(box, other, 5),
    twin = new THREE.InstancedMesh(box, other, 5),
    lod = new THREE.LOD(),
    deer = mesh(paint, true, true);
  deer.customDepthMaterial = new THREE.MeshDepthMaterial();
  deer.customDepthMaterial.customProgramCacheKey = () => 'legs';
  herd.count = 0;
  far.visible = false;
  far.add(twin);
  lod.addLevel(mesh(paint, true, true), 0);
  lod.addLevel(deer, 50);
  deer.visible = false;
  scene.add(inView, same, herd, far, lod);
  const state = () => [inView, same, herd, far, twin, lod, deer].map(o => [o.visible, o.count, o.autoUpdate]),
    before = state();
  const hide = showKinds(scene);
  assert.equal(same.visible, false, 'its kind is already in view');
  assert.equal(herd.count, 1, 'an empty herd gets one animal');
  assert.equal(far.visible, false, 'and one herd of a kind is enough');
  assert.ok(deer.visible && !lod.autoUpdate, 'the shadow with legs of its own is drawn, and the level of detail does not hide it again');
  hide();
  assert.deepEqual(state(), before, 'everything is as it was');
});

test('every kind of plain shadow has a material of its own, so the order in which they are drawn never asks for a new program', () => {
  const scene = new THREE.Scene(),
    box = new THREE.BoxGeometry(),
    bare = new THREE.BufferGeometry().setAttribute('position', box.attributes.position);
  const front = new THREE.MeshStandardMaterial(),
    both = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }),
    leaf = new THREE.MeshStandardMaterial({ alphaTest: 0.5, map: new THREE.Texture() }),
    own = new THREE.MeshDepthMaterial();
  const cast = o => {
    o.castShadow = true;
    scene.add(o);
    return o;
  };
  const a = cast(new THREE.Mesh(box, front)),
    b = cast(new THREE.Mesh(box, front.clone())),
    c = cast(new THREE.Mesh(bare, front)),
    d = cast(new THREE.Mesh(box, both)),
    e = cast(new THREE.InstancedMesh(box, front, 2)),
    f = cast(new THREE.Mesh(box, leaf)),
    g = cast(new THREE.Mesh(box, front));
  g.customDepthMaterial = own;
  const quiet = new THREE.Mesh(box, front);
  scene.add(quiet);
  shadowKinds(scene);
  shadowKinds(scene);
  assert.equal(a.customDepthMaterial, b.customDepthMaterial, 'one kind shares one material');
  assert.equal(new Set([a, c, d, e].map(o => o.customDepthMaterial)).size, 4, 'and other shapes and sides have another');
  assert.equal(f.customDepthMaterial, undefined, 'leaves with holes are left to three.js');
  assert.equal(g.customDepthMaterial, own);
  assert.equal(quiet.customDepthMaterial, undefined);
});

test('shadows are cast by light bodies: every car on low and medium, all but your own on high, and the picture never notices', () => {
  const scene = new THREE.Scene(),
    cars = ['farasi', 'tembo'].map(id => createCar(id, { detail: 'high' })),
    stage = Object.assign(Object.create(Stage.prototype), { scene, away: [], star: cars[0].root }),
    seen = [];
  for (const c of cars) scene.add(c.root);
  const full = cars.map(c => c.solid.geometry),
    light = cars.map(c => c.b.light.solid),
    wheels = cars.map(c => c.ring.geometry);
  const map = {
    needsUpdate: true,
    render() {
      seen.push(cars.map((c, i) => (c.solid.geometry === light[i] ? 'L' : c.solid.geometry === full[i] ? 'F' : '?')).join(''));
      if (this.broken) throw new Error('lost');
    },
  };
  stage.shadows(map);
  try {
    for (const [tier, want] of [
      ['low', 'LL'],
      ['medium', 'LL'],
      ['high', 'FL'],
      ['ultra', 'FF'],
    ]) {
      quality.set(tier);
      seen.length = 0;
      map.render([], scene, null);
      assert.deepEqual(seen, [want], tier);
    }
    quality.set('medium');
    map.broken = true;
    assert.throws(() => map.render([], scene, null));
    assert.deepEqual(
      cars.map(c => c.solid.geometry),
      full,
      'even after a failure the full bodies are back',
    );
    assert.deepEqual(
      cars.map(c => c.ring.geometry),
      wheels,
    );
    map.broken = false;
    cars[1].wear(true);
    map.render([], scene, null);
    assert.equal(cars[1].solid.geometry, light[1], 'a car that is far away keeps the light body it had');
    // a reflection that leaves out the cars far away still gets their shadows
    cars[1].root.visible = false;
    stage.away.push(cars[1].root);
    map.render([], scene, null);
    assert.ok(cars[1].root.visible);
  } finally {
    quality.set('high');
    for (const c of cars) c.dispose();
  }
});

test('on low a rival that was see-through for a moment does not get its shadow back by that', () => {
  const scene = new THREE.Scene(),
    cars = ['farasi', 'nganya'].map(id => createCar(id, { detail: 'low' })),
    stage = Object.assign(Object.create(Stage.prototype), { scene });
  for (const c of cars) scene.add(c.root);
  const casting = c => {
      let n = 0;
      c.root.traverse(m => {
        if (m.isMesh && m.castShadow) n++;
      });
      return n;
    },
    all = cars.map(casting);
  try {
    quality.set('low');
    cars[1].setGhost(0.5);
    stage.lean({ mine: cars[0].root });
    assert.equal(casting(cars[1]), 0);
    cars[1].setGhost(0);
    stage.lean({ mine: cars[0].root });
    assert.deepEqual(cars.map(casting), [all[0], 0]);
    cars[0].setGhost(0.5);
    stage.lean({ mine: cars[0].root });
    assert.equal(casting(cars[0]), 0, 'a ghost casts nothing');
    cars[0].setGhost(0);
    stage.lean({ mine: cars[0].root });
    assert.equal(casting(cars[0]), all[0], 'and is itself again afterwards');
    quality.set('medium');
    stage.lean({ mine: cars[0].root });
    assert.deepEqual(cars.map(casting), all);
  } finally {
    quality.set('high');
    for (const c of cars) c.dispose();
  }
});

test('of a wood by the road only the trees that can throw a shadow into a map are drawn into it', async () => {
  const { InstancedField } = await import('../public/src/world/kit.js'),
    g = new THREE.BoxGeometry(2, 6, 2),
    m = new THREE.MeshBasicMaterial();
  const field = new InstancedField({
      lods: [
        { geometry: g, material: m, to: 400 },
        { geometry: g, material: m, to: 900 },
      ],
      items: Array.from({ length: 60 }, (_, i) => ({ x: 0, z: -i * 5 })),
      cell: 20,
    }),
    near = field.meshes[0];
  const cam = new THREE.PerspectiveCamera(66, 16 / 9, 0.1, 2000);
  cam.position.set(0, 2, 8);
  cam.updateMatrixWorld();
  field.update(cam);
  assert.equal(near.count, 60, 'all of them stand near enough for the picture');
  const first = near.instanceMatrix.array[14];
  assert.ok(first > -20, 'the nearest cell comes first');
  const sun = (z, r) => {
    const c = new THREE.OrthographicCamera(-r, r, r, -r, 1, 600);
    c.position.set(0, 200, z);
    c.up.set(0, 0, -1);
    c.lookAt(0, 0, z);
    c.updateMatrixWorld();
    return c;
  };
  let drawn = -1;
  const draw = light => {
    near.onBeforeShadow(null, near, cam, light);
    drawn = near.count;
    near.onAfterShadow(null, near, cam, light);
    return drawn;
  };
  const crisp = draw(sun(-10, 17));
  assert.ok(crisp >= 6 && crisp <= 16, `the crisp map takes ${crisp}`);
  assert.equal(draw(sun(-150, 400)), 60, 'a map that covers the wood takes all of it');
  assert.equal(draw(sun(500, 17)), 0, 'and one that lies elsewhere none');
  assert.equal(near.count, 60, 'the picture still gets the whole wood');
  field.dispose();
});

test('the start gate: lamps are culled like everything else, plainer bulbs on small machines, no shadow on low', async () => {
  const { StartGate } = await import('../public/src/world/props/structures.js'),
    { thriftyGate } = await import('../public/src/world/world.js');
  const look = tier => {
    const gate = new StartGate({ world: 'moto' }),
      group = new THREE.Group().add(gate.group);
    thriftyGate(group, tier);
    const all = [];
    gate.group.traverse(o => {
      if (o.isMesh) all.push(o);
    });
    return { all, gate };
  };
  const high = look('high'),
    low = look('low'),
    bulbs = g => g.gate.bulbs.geometry.attributes.position.count;
  assert.ok([...high.all, ...low.all].every(o => o.frustumCulled));
  assert.ok(bulbs(low) < bulbs(high));
  assert.ok(high.all.some(o => o.castShadow));
  assert.ok(!low.all.some(o => o.castShadow));
  high.gate.dispose();
  low.gate.dispose();
  thriftyGate(new THREE.Group(), 'low');
});

test('the far end of a flat road is put away on small machines, but not a road that is seen from above or climbs a hill', async () => {
  const { thriftyRoad } = await import('../public/src/world/world.js'),
    road = new THREE.Group(),
    piece = (y, z) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(20, 1, 100).translate(0, y, z));
      road.add(m);
      return m;
    };
  const near = piece(0, -100),
    far = piece(0, -900),
    hill = piece(60, -900),
    cam = new THREE.PerspectiveCamera(),
    step = thriftyRoad(road, 600),
    look = (y, z = 0) => {
      cam.position.set(0, y, z);
      cam.updateMatrixWorld();
      for (let i = 0; i < 5; i++) step(0, 0, { cameras: [cam] });
      return [near, far, hill].map(o => o.visible);
    };
  step(0, 0, {});
  assert.deepEqual(look(2), [true, false, true], "from the driver's seat");
  assert.deepEqual(look(120), [true, true, true], 'from a helicopter');
  assert.deepEqual(look(2, -400), [true, true, true], 'and it is back long before you get there');
});
