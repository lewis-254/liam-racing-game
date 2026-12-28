// Photo mode without a browser: the camera never stands inside anything, and every postcard prints.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { brotliDecompressSync } from 'node:zlib';
import * as THREE from 'three';
import { Solid } from '../public/src/game/photo/solid.js';
import { Orbit, BALL, LENS } from '../public/src/game/photo/orbit.js';

const WORLDS = ['pwani', 'nyika', 'jiji', 'ziwa', 'moto', 'kilele', 'nyota'];
const DEG = Math.PI / 180;

/** Our own dice: the same walk every time the test runs. */
function dice(seed) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}

/** A flat rectangle as two triangles. a, b, c, d: its corners in order. */
function wall(solid, a, b, c, d) {
  solid.add(...a, ...b, ...c);
  solid.add(...a, ...c, ...d);
}

/** A stretch of tunnel along z: a floor at 0, a roof, and a wall on either side. */
function tunnel({ wide = 5, high = 4.5, long = 40 } = {}) {
  const solid = new Solid(0, 0, 46);
  const [x, z] = [wide, long];
  wall(solid, [-x, 0, -z], [x, 0, -z], [x, 0, z], [-x, 0, z]);
  wall(solid, [-x, high, -z], [x, high, -z], [x, high, z], [-x, high, z]);
  wall(solid, [-x, 0, -z], [-x, high, -z], [-x, high, z], [-x, 0, z]);
  wall(solid, [x, 0, -z], [x, high, -z], [x, high, z], [x, 0, z]);
  return solid.build();
}

/** A camera on its arm round a car that stands on the floor of `solid`. */
function walker(solid) {
  const orbit = new Orbit({ centre: new THREE.Vector3(0, 0.6, 0), half: new THREE.Vector3(0.95, 0.6, 2.1) });
  orbit.among(solid);
  for (let i = 0; i < 400 && !orbit.reach.ready; i++) orbit.reach.think(50);
  assert.ok(orbit.reach.ready, 'the camera knows how far it can go in every direction');
  for (let i = 0; i < 60; i++) orbit.update(1 / 60, 1.6);
  return orbit;
}

/** Is this point inside the car's box? */
function inCar(eye) {
  return Math.abs(eye.x) < 0.95 && Math.abs(eye.y - 0.6) < 0.6 && Math.abs(eye.z) < 2.1;
}

test('a ray stops at what is solid, and a ball stops earlier', () => {
  const solid = new Solid(0, 0, 20);
  wall(solid, [-9, 0, -9], [9, 0, -9], [9, 0, 9], [-9, 0, 9]);
  wall(solid, [4, 0, -9], [4, 6, -9], [4, 6, 9], [4, 0, 9]);
  solid.build();
  const from = new THREE.Vector3(0, 2, 0);
  assert.ok(Math.abs(solid.ray(from, new THREE.Vector3(0, -1, 0), 30) - 2) < 1e-6, 'two metres down to the floor');
  assert.ok(Math.abs(solid.ray(from, new THREE.Vector3(1, 0, 0), 30) - 4) < 1e-6, 'four metres to the wall');
  assert.ok(Math.abs(solid.ray(from, new THREE.Vector3(1, 0, 0), 30, 0.3) - 3.7) < 1e-6, 'a ball of 30 cm stops 30 cm sooner');
  assert.equal(solid.ray(from, new THREE.Vector3(0, 1, 0), 30), 30, 'nothing above');
  assert.equal(solid.ray(from, new THREE.Vector3(-1, 0, 0), 5), 5, 'never further than asked');
});

test('the nearest surface is found, and where it is', () => {
  const solid = tunnel();
  assert.ok(Math.abs(solid.touch(4.2, 2, 1, 3) - 0.8) < 1e-6);
  assert.ok(Math.abs(solid.near.x - 5) < 1e-6, 'the wall on the right');
  assert.ok(Math.abs(solid.touch(0, 0.25, 0, 3) - 0.25) < 1e-6, 'the floor');
  assert.equal(solid.touch(0, 2.25, 0, 1), 1, 'nothing within a metre: the answer is the metre');
});

test('pushed against floor, walls and roof of a tunnel, the camera stays out of all of them and out of the car', () => {
  const solid = tunnel(),
    orbit = walker(solid),
    roll = dice(7);
  let nearest = 9,
    lowest = 9,
    highest = 0,
    furthest = 0;
  let turn = 0,
    rise = 0;
  for (let i = 0; i < 6000; i++) {
    if (i % 80 === 0) {
      turn = (roll() - 0.5) * 4.4;
      rise = (roll() - 0.5) * 2.6;
      const what = Math.floor(roll() * 7);
      if (what === 1) rise = -2; // into the floor
      if (what === 2) rise = 2; // into the roof
      if (what === 3) orbit.zoom(0.2 + roll() * 1.2);
      if (what === 4) orbit.lean((roll() - 0.5) * 0.8);
      if (what === 5) orbit.move((roll() - 0.5) * 1.7, (roll() - 0.5) * 1.7);
      if (what === 6) orbit.closer(0.2 + roll() * 6); // through the walls, or into the paint
    }
    orbit.look(turn / 60, rise / 60);
    orbit.update(1 / 60, 1.6);
    const { eye } = orbit;
    assert.ok(!inCar(eye), `inside the car at step ${i}: ${eye.toArray().map(v => v.toFixed(2))}`);
    nearest = Math.min(nearest, solid.touch(eye.x, eye.y, eye.z, 2));
    lowest = Math.min(lowest, eye.y);
    highest = Math.max(highest, eye.y);
    furthest = Math.max(furthest, Math.abs(eye.x));
    assert.ok(orbit.near > 0 && orbit.near <= 0.5, 'the near plane stays in front of the lens');
    assert.ok(Number.isFinite(orbit.fov) && orbit.fov > 1 && orbit.fov <= 100.01, `a lens that exists: ${orbit.fov}`);
  }
  assert.ok(nearest >= BALL - 0.01, `it came within ${nearest.toFixed(3)} m of a surface`);
  assert.ok(lowest >= BALL - 0.01, `it went down to ${lowest.toFixed(3)} m`);
  assert.ok(highest <= 4.5 - BALL + 0.01, `it went up to ${highest.toFixed(3)} m under a roof at 4.5`);
  assert.ok(furthest <= 5 - BALL + 0.01, `it went ${furthest.toFixed(3)} m sideways between walls at 5`);
  assert.ok(highest > 3.2 && furthest > 3.6, 'and yet it used the room there is');
});

test('walked round by hand in the same tunnel, it never jumps', () => {
  const solid = tunnel(),
    orbit = walker(solid),
    roll = dice(3);
  const was = orbit.eye.clone();
  let turn = 0,
    rise = 0,
    step = 0,
    nearest = 9;
  for (let i = 0; i < 4800; i++) {
    if (i % 90 === 0) {
      turn = (roll() - 0.5) * 3.4; // radians a second: a quick thumb
      rise = (roll() - 0.5) * 1.1;
      if (roll() < 0.25) orbit.closer(0.6 + roll() * 0.9);
      if (roll() < 0.15) orbit.zoom(0.3 + roll() * 0.8);
      if (orbit.to.scope > 9) orbit.to.scope = 5;
    }
    orbit.look(turn / 60, rise / 60);
    orbit.update(1 / 60, 1.6);
    step = Math.max(step, was.distanceTo(orbit.eye));
    was.copy(orbit.eye);
    nearest = Math.min(nearest, solid.touch(orbit.eye.x, orbit.eye.y, orbit.eye.z, 2));
  }
  assert.ok(step < 0.6, `the largest step in one frame was ${step.toFixed(2)} m`);
  assert.ok(nearest >= BALL - 0.01, `it came within ${nearest.toFixed(3)} m of a surface`);
});

test('left alone it comes to rest, wherever it was sent in a tunnel', () => {
  const solid = tunnel(),
    roll = dice(5);
  // the first pumped in and out by itself, the others waited for ever for a way that is closed
  const sent = [
    { yaw: 0.0445, pitch: 0.0261, scope: 5.807, lens: 0.3698, x: -0.0726, y: 0.3722, roll: 0.1633 },
    { yaw: -1.7776, pitch: -0.0548, scope: 3.789, lens: 0.5466, x: 0.4445, y: 0.6358, roll: 0.3131 },
    { yaw: -2.9385, pitch: -0.1293, scope: 5.843, lens: 0.4375, x: -0.5166, y: 0.483, roll: -0.3387 },
    { yaw: -2.8168, pitch: -0.1527, scope: 5.843, lens: 0.2622, x: -0.1732, y: 0.2461, roll: -0.3486 },
  ];
  while (sent.length < 60) {
    sent.push({
      yaw: (roll() - 0.5) * 6,
      pitch: roll() * 2 - 0.5,
      scope: 1 + roll() * roll() * 30,
      lens: 0.2 + roll() * 1.2,
      x: (roll() - 0.5) * 1.6,
      y: (roll() - 0.5) * 1.6,
      roll: (roll() - 0.5) * 0.8,
    });
  }
  for (const wish of sent) {
    const orbit = walker(solid);
    orbit.patience = Infinity; // it must find its place by itself, not only because it gives up
    Object.assign(orbit.to, wish);
    for (let i = 0; i < 480; i++) orbit.update(1 / 60, 1.6);
    let most = 0;
    for (let i = 0; i < 120; i++) {
      orbit.update(1 / 60, 1.6);
      most = Math.max(most, orbit.moving);
    }
    assert.ok(most < 3e-4, `still moving after eight seconds (${most.toFixed(5)}): ${JSON.stringify(wish)}`);
  }
  const orbit = walker(solid),
    wait = () => {
      for (let i = 0; i < 300; i++) orbit.update(1 / 60, 1.6);
    };
  wait();
  const was = orbit.eye.clone();
  orbit.look(0.3, 0);
  wait();
  assert.ok(was.distanceTo(orbit.eye) > 0.5, 'after standing still it goes on at the next wish');
});

test('in the open it goes where it is sent', () => {
  const solid = new Solid(0, 0, 46);
  wall(solid, [-45, 0, -45], [45, 0, -45], [45, 0, 45], [-45, 0, 45]);
  const orbit = walker(solid.build());
  Object.assign(orbit.to, { yaw: 1, pitch: 30 * DEG, scope: 6, lens: LENS.plain, x: 0, y: 0, roll: 0 });
  for (let i = 0; i < 400; i++) orbit.update(1 / 60, 1.6);
  const arm = orbit.eye.clone().sub(orbit.centre);
  assert.ok(Math.abs(Math.atan2(arm.x, arm.z) - 1) < 0.01, 'the yaw that was asked for');
  assert.ok(Math.abs(Math.asin(arm.y / arm.length()) - 30 * DEG) < 0.01, 'the pitch that was asked for');
  assert.ok(Math.abs(2 * arm.length() * orbit.tan - 6) < 0.05, 'six metres of picture at the car');
  assert.ok(orbit.moving < 1e-3, 'and then it stands still');
});

test('a longer lens steps back, so the car stays the same size', () => {
  const solid = new Solid(0, 0, 46);
  wall(solid, [-45, 0, -45], [45, 0, -45], [45, 0, 45], [-45, 0, 45]);
  const orbit = walker(solid.build());
  const settle = lens => {
    Object.assign(orbit.to, { yaw: 0.6, pitch: 20 * DEG, scope: 5, lens, x: 0, y: 0, roll: 0 });
    for (let i = 0; i < 500; i++) orbit.update(1 / 60, 1.6);
    const far = orbit.eye.distanceTo(orbit.centre);
    return { far, high: 2 * far * orbit.tan };
  };
  const wide = settle(70 * DEG),
    long = settle(14 * DEG);
  assert.ok(long.far > wide.far * 3, `${wide.far.toFixed(1)} m with the wide lens, ${long.far.toFixed(1)} m with the long one`);
  assert.ok(Math.abs(wide.high - 5) < 0.05 && Math.abs(long.high - 5) < 0.05, 'five metres of picture at the car with both');
});

test('it knows how much of the picture the car fills, so a postcard can make room for it', () => {
  const solid = new Solid(0, 0, 46);
  wall(solid, [-45, 0, -45], [45, 0, -45], [45, 0, 45], [-45, 0, 45]);
  const orbit = walker(solid.build());
  const corners = [];
  for (const x of [-0.9, 0.9]) for (const y of [0, 1.2]) for (const z of [-2, 2]) corners.push(new THREE.Vector3(x, y, z));
  // from the side, level, through a very long lens: four metres of car in eight metres of picture, 1.6 times as wide as high
  Object.assign(orbit.to, { yaw: Math.PI / 2, pitch: 0, scope: 8, lens: LENS.long, x: 0, y: 0, roll: 0 });
  const [across, down] = orbit.share(corners, 8, 1.6);
  assert.ok(Math.abs(across - 4 / (8 * 1.6)) < 0.02, `across: ${across.toFixed(3)}`);
  assert.ok(Math.abs(down - 1.2 / 8) < 0.01, `down: ${down.toFixed(3)}`);
  // twice the view, half the car
  assert.ok(Math.abs(orbit.share(corners, 16, 1.6)[0] - across / 2) < 0.01);
  // on an upright picture the car is measured across: it fills as much of the width as it did
  const upright = orbit.share(corners, 8, 0.75);
  assert.ok(Math.abs(upright[0] - 4 / (8 * 1.5)) < 0.02, `upright, across: ${upright[0].toFixed(3)}`);
});

test('it begins exactly where the race camera was', () => {
  const solid = new Solid(0, 0, 46);
  wall(solid, [-45, 0, -45], [45, 0, -45], [45, 0, 45], [-45, 0, 45]);
  solid.build();
  const camera = new THREE.PerspectiveCamera(62, 1.6, 0.1, 100);
  camera.position.set(1.2, 2.4, 7.5);
  camera.lookAt(0, 1, -3);
  const orbit = new Orbit({ centre: new THREE.Vector3(0, 0.6, 0), half: new THREE.Vector3(0.95, 0.6, 2.1) });
  orbit.among(solid).from(camera, 1.6);
  orbit.update(1 / 600, 1.6);
  const copy = new THREE.PerspectiveCamera();
  orbit.write(copy);
  assert.ok(copy.position.distanceTo(camera.position) < 0.05, `it began ${copy.position.distanceTo(camera.position).toFixed(3)} m away`);
  assert.ok(copy.quaternion.angleTo(camera.quaternion) < 0.01, 'looking the same way');
  assert.ok(Math.abs(copy.fov - 62) < 0.5, `through the same lens: ${copy.fov.toFixed(1)}`);
});

// ── the postcard ─────────────────────────────────────────────────────────────

/** A canvas that draws nothing and remembers the words printed on it. */
function paper(words) {
  const quiet = () => {};
  const made = {
    measureText: text => ({ width: String(text).length * 5 }),
    createPattern: () => ({ setTransform: quiet }),
    createRadialGradient: () => ({ addColorStop: quiet }),
    fillText: text => {
      words.push(String(text));
    },
    strokeText: quiet,
    canvas: { width: 600, height: 400 },
  };
  return new Proxy(made, {
    get: (it, key) => (key in it ? it[key] : quiet),
    set: (it, key, value) => {
      it[key] = value;
      return true;
    },
  });
}
/** Just enough of a page for a card to be printed in Node. Returns the words that were printed. */
function printShop() {
  const words = [];
  globalThis.Path2D = class {
    moveTo() {}
    lineTo() {}
    arc() {}
    closePath() {}
    addPath() {}
  };
  globalThis.DOMMatrix = class {};
  globalThis.document = { createElement: () => ({ width: 1, height: 1, getContext: () => paper(words) }) };
  return words;
}

test('a name on a card is letters only, and short', async () => {
  const { cleanName } = await import('../public/src/game/postcard.js');
  assert.equal(cleanName('Liam'), 'Liam');
  assert.equal(cleanName('  Liam  7 <b>'), 'Liam b');
  assert.equal(cleanName('Zoë Wanjikũ'), 'Zoë Wanjikũ');
  assert.equal(cleanName('1234 !?'), '');
  assert.equal(cleanName(null), '');
  assert.ok(cleanName('Abcdefghijklmnopqrstuvwxyz').length <= 16);
});

test('what is written on a card: the place, how high it is, today, and a file name', async () => {
  const { cardFacts } = await import('../public/src/game/postcard.js');
  const { WORLDS: INFO } = await import('../public/src/world/info.js');
  const day = new Date(2026, 11, 28);
  const values = [];
  for (const world of WORLDS) {
    const f = cardFacts({ world, driver: 'Liam', date: day });
    assert.equal(f.name, INFO[world].name);
    assert.equal(f.alt, INFO[world].alt);
    assert.equal(f.file, `turbo-dash-${world}.jpg`);
    assert.equal(f.day, '28 Dec');
    assert.equal(f.year, '2026');
    assert.equal(f.driver, 'Liam');
    assert.ok(f.line && !/[!\u2013\u2014]/.test(f.line), 'a plain line about the place');
    values.push(f.value);
  }
  assert.equal(new Set(values).size, 7, 'seven stamps, seven values');
  assert.equal(cardFacts({ world: 'nowhere' }).id, 'pwani', 'an unknown place is the coast');
});

test('seven cards in the shape of a real one, each with its own window for the photograph', async () => {
  const { cardLayout } = await import('../public/src/game/postcard.js');
  const windows = new Set();
  for (const world of WORLDS)
    for (const tall of [false, true]) {
      const {
        size,
        window: [x, y, w, h],
        room,
      } = cardLayout(world, tall);
      const where = `${world}${tall ? ', upright' : ''}`;
      assert.deepEqual(size, tall ? [100, 150] : [150, 100], '3:2, upright on a tall screen');
      assert.ok(x >= 0 && y >= 0 && x + w <= size[0] && y + h <= size[1], `${where}: the window is on the card`);
      assert.ok(w * h > size[0] * size[1] * 0.5, `${where}: most of the card is photograph`);
      assert.ok(
        room[0] >= x && room[1] >= y && room[0] + room[2] <= x + w && room[1] + room[3] <= y + h,
        `${where}: the car stands in the photograph`,
      );
      assert.ok(room[2] >= 40 && room[3] >= 20, `${where}: and has room there`);
      windows.add([tall, x, y, w, h].join());
    }
  assert.ok(windows.size >= 12, 'not one template');
});

test('every card prints, upright and lying down, and says who it is from only when it knows', async () => {
  const words = printShop();
  const { drawCard, cardFacts } = await import('../public/src/game/postcard.js');
  const day = new Date(2026, 11, 28);
  for (const world of WORLDS)
    for (const tall of [false, true]) {
      words.length = 0;
      const facts = cardFacts({ world, driver: 'Liam', date: day });
      drawCard(paper(words), 1200, facts, tall);
      const where = `${world}${tall ? ', upright' : ''}`;
      assert.ok(words.includes('From Liam'), `${where}: from the driver`);
      assert.ok(words.includes(facts.alt), `${where}: the altitude`);
      assert.ok(words.includes(facts.name) || words.join('').includes(facts.name), `${where}: the name of the place`);
      assert.ok(words.includes('Shilingi') && words.includes(String(facts.value)), `${where}: a stamp with a value`);
      assert.ok(words.includes('28 Dec') && words.includes('2026'), `${where}: a postmark with the date`);

      words.length = 0;
      drawCard(paper(words), 1200, cardFacts({ world, driver: '', date: day }), tall);
      assert.ok(!words.some(w => /^From/.test(w)), `${where}: nobody to be from`);
      assert.ok(words.includes(facts.alt), `${where}: still a card`);
    }
});

// The display face as it is published draws an e like a p, a 4 like a q and a C like a bracket. Ours was mended (public/fonts/OFL.txt):
// whoever fetches it again from the shop brings the old letters back. The mended file says so in its table of names.
test('the display face is the mended one', () => {
  const file = readFileSync(new URL('../public/fonts/tac-one-400.woff2', import.meta.url)),
    packed = file.readUInt32BE(20),
    tables = file.readUInt16BE(12);
  let at = 48;
  const number = () => {
    let n = 0,
      b;
    do {
      b = file[at++];
      n = n * 128 + (b & 127);
    } while (b & 128);
    return n;
  };
  for (let i = 0; i < tables; i++) {
    const flags = file[at++],
      tag = flags & 63,
      version = flags >> 6;
    if (tag === 63) at += 4;
    number();
    // glyf and loca are packed in a way of their own, unless they say 3; any other table only if it says something
    if (tag === 10 || tag === 11 ? version !== 3 : version !== 0) number();
  }
  const inside = brotliDecompressSync(file.subarray(at, at + packed))
    .toString('latin1')
    .replaceAll('\0', '');
  assert.match(inside, /C, e, ae, oe and 4 redrawn for Turbo Dash: Sunbird/);
});
