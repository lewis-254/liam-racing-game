// How the cars drive, measured on a plain test track: two 900 m straights and two bends.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Track } from '../public/src/track/track.js';
import { CarSim, footing } from '../public/src/car/physics.js';
import { SPECS, tuned } from '../public/src/car/specs.js';
import { rng } from '../public/src/core/math.js';
import { listen, world } from './support/drive.mjs';

const DT = 1 / 120;
const points = [];
for (let i = 0; i <= 9; i++) points.push([-450 + i * 100, -120, 0]);
for (let i = 1; i < 6; i++) points.push([450 + Math.sin((i / 6) * Math.PI) * 120, -Math.cos((i / 6) * Math.PI) * 120, 0]);
for (let i = 0; i <= 9; i++) points.push([450 - i * 100, 120, 0]);
for (let i = 1; i < 6; i++) points.push([-450 - Math.sin((i / 6) * Math.PI) * 120, Math.cos((i / 6) * Math.PI) * 120, 0]);
const oval = new Track({ points, width: 9, bank: 0 });

const car = (id = 'farasi', { s = 0, d = 0, v = 0 } = {}) => {
  const c = new CarSim(oval, tuned(id), { isPlayer: true });
  c.put(s, d, v);
  return c;
};
const drive = (c, seconds, input = {}) => {
  Object.assign(c.input, input);
  for (let t = 0; t < seconds; t += DT) c.step(DT);
  return c;
};

for (const id of Object.keys(SPECS)) {
  test(`${id} pulls away hard and settles near its top speed`, () => {
    const c = car(id, { s: 20 });
    c.input.gas = 1;
    let t = 0,
      hundred = 0;
    while (c.s < 860 && t < 20) {
      c.step(DT);
      t += DT;
      if (!hundred && c.kmh > 100) hundred = t;
    }
    assert.ok(hundred > 0.8 && hundred < 3, `0 to 100 in ${hundred.toFixed(2)} s`);
    assert.ok(
      c.v > SPECS[id].vmax * 0.9 && c.v < SPECS[id].vmax * 1.05,
      `${c.kmh.toFixed(0)} km/h, top speed is ${(SPECS[id].vmax * 3.6).toFixed(0)}`,
    );
  });
}

test('upgrades help a little, never more than a better driver would', () => {
  for (const id of Object.keys(SPECS)) {
    const stock = tuned(id),
      full = tuned(id, { engine: 3, grip: 3, boost: 3 });
    for (const k of ['vmax', 'accel', 'grip', 'boost']) assert.ok(full[k] > stock[k] && full[k] < stock[k] * 1.2, `${id} ${k}`);
  }
});

test('steering turns the car the way you point it', () => {
  for (const way of [-1, 1]) {
    const c = drive(car('farasi', { s: 200, v: 45 }), 0.5, { gas: 1, steer: way });
    assert.ok(Math.sign(c.d) === way && Math.abs(c.d) > 1.5, `steer ${way}: moved ${c.d.toFixed(1)} m`);
  }
});

test('a drift charges through three tiers and gives a kick when you let go', () => {
  const c = car('farasi', { s: 930, v: 50 }); // the start of a long right-hand bend
  const heard = listen(['car:drift-start', 'car:drift-tier', 'car:drift-end', 'car:kick'], () => {
    Object.assign(c.input, { gas: 1, drift: true });
    for (let t = 0; t < 3.6; t += DT) {
      c.input.steer = c.phi > 0.04 ? -1 : 1;
      c.step(DT);
    } // keep the slide going round it
    const before = c.v;
    drive(c, 0.5, { drift: false, steer: 0 });
    assert.ok(c.v > before, 'no faster after letting go');
  });
  assert.equal(heard['car:drift-start'].length, 1);
  assert.deepEqual(
    heard['car:drift-tier'].map(e => e.tier),
    [1, 2, 3],
  );
  assert.equal(heard['car:drift-end'][0].tier, 3);
  assert.equal(heard['car:kick'][0].tier, 3);
});

test('boost spends the egg\u2019s warmth and is clearly faster than going without', () => {
  const plain = drive(car('farasi', { s: 20, v: 70 }), 3, { gas: 1 });
  const c = car('farasi', { s: 20, v: 70 });
  c.warmth = 0.9;
  drive(c, 3, { gas: 1, boost: true });
  assert.ok(c.v > plain.v * 1.07, `${c.kmh.toFixed(0)} against ${plain.kmh.toFixed(0)} km/h`);
  assert.ok(c.warmth < 0.4, `still ${c.warmth.toFixed(2)} warm`);
});

test('a full egg turns boost into the Sunbird, for a while', () => {
  const c = car('farasi', { s: 20, v: 40 });
  c.warmth = 1;
  const heard = listen(['car:sunbird'], () => {
    drive(c, 0.1, { gas: 1, boost: true });
    assert.ok(c.sunbird > 0.9);
    drive(c, 6, { boost: false });
  });
  assert.deepEqual(
    heard['car:sunbird'].map(e => e.on),
    [true, false],
  );
  assert.ok(c.sunbird === 0 && c.warmth < 0.2);
});

test('hitting a wall costs speed but never stops you or turns you round', () => {
  const c = drive(car('farasi', { s: 100, v: 60 }), 2, { gas: 1, steer: 1 });
  assert.ok(c.v > 25, `${c.kmh.toFixed(0)} km/h`);
  assert.ok(Math.abs(c.psi) < 1, `pointing ${(c.psi * 57.3).toFixed(0)} degrees off the road`);
});

/** Off the end of the harbour, where 48 m of road are missing. sun: seconds of Sunbird left. */
async function harbour(v, { sun = 0, seconds = 5 } = {}) {
  const { track } = await world('pwani'),
    c = new CarSim(track, tuned('farasi'), { isPlayer: true }),
    falls = [];
  c.put(2500, 0, v);
  if (sun) {
    c.sunT = sun;
    c.sunLen = 5;
  }
  const heard = listen(['car:land', 'car:fall', 'car:reset', 'car:trick'], () => {
    for (let t = 0; t < seconds; t += DT) {
      Object.assign(c.input, { gas: 0.3, drift: c.falling > 0 }); // no trick is worth anything on the way down
      c.step(DT);
      if (c.falling > 0) falls.push({ y: c.y, v: c.v, s: c.s });
    }
  });
  return { c, falls, heard: Object.fromEntries(Object.entries(heard).map(([n, l]) => [n, l.length])) };
}

test('a jump that is too short ends in the water, and the car is put back beyond the gap', async () => {
  const { c, falls, heard } = await harbour(30);
  assert.deepEqual(heard, { 'car:land': 0, 'car:fall': 1, 'car:reset': 1, 'car:trick': 0 });
  assert.ok(Math.min(...falls.map(f => f.y)) < -8, `only ${-Math.min(...falls.map(f => f.y)).toFixed(1)} m down`);
  assert.ok(falls.at(-1).s < 2624 + 6, `still falling ${(falls.at(-1).s - 2624).toFixed(0)} m beyond the gap, underneath the road`);
  assert.ok(falls.at(-1).v <= falls[0].v + 0.1, `faster on the way down: ${falls[0].v.toFixed(1)} to ${falls.at(-1).v.toFixed(1)} m/s`);
  assert.ok(c.grounded && c.s > 2624 && c.y === 0, `at ${c.s.toFixed(0)}, ${c.y.toFixed(1)} m up`);
});

test('the Sunbird runs on over a gap, but only for as long as it lasts', async () => {
  const over = await harbour(60, { sun: 5, seconds: 3 });
  assert.equal(over.heard['car:fall'], 0);
  assert.ok(over.c.s > 2624);
  const short = await harbour(30, { sun: 2, seconds: 5 }); // it runs out in the middle
  assert.equal(short.heard['car:fall'], 1);
});

test('a car that has finished has finished, even if it is put back on the road afterwards', () => {
  const c = car();
  c.finished = true;
  c.respawn();
  assert.equal(c.finished, true);
});

test('no way of mashing the controls breaks the car', async () => {
  for (const id of ['pwani', 'moto', 'nyota']) {
    const { track } = await world(id);
    for (let seed = 1; seed <= 6; seed++) {
      const r = rng(seed),
        ids = Object.keys(SPECS),
        c = new CarSim(track, tuned(ids[seed % ids.length]), { isPlayer: true, assist: seed % 2 });
      c.put(r() * track.length, 0, 30);
      for (let n = 0; n < 120 * 40; n++) {
        if (n % 20 === 0)
          Object.assign(c.input, {
            steer: r.range(-1, 1) * (r() < 0.5 ? 3 : 1),
            gas: r() < 0.8 ? 1 : 0,
            brake: r() < 0.15 ? 1 : 0,
            drift: r() < 0.4,
            boost: r() < 0.4,
          });
        if (n % 700 === 0) c.warmth = 1;
        if (n % 900 === 0) c.spinOut();
        c.step(DT);
        const sane = [c.s, c.d, c.y, c.v, c.psi, c.phi, c.warmth, c.pos.x, c.pos.y, c.pos.z, c.quat.w].every(Number.isFinite);
        assert.ok(sane, `${id} seed ${seed}: a number went bad after ${(n * DT).toFixed(1)} s`);
        assert.ok(
          c.s >= 0 && c.s < track.length && Math.abs(c.d) < 40 && Math.abs(c.v) < 140,
          `${id} seed ${seed}: s ${c.s.toFixed(0)}, d ${c.d.toFixed(1)}, v ${c.v.toFixed(0)}`,
        );
        assert.ok(c.warmth >= 0 && c.warmth <= 1);
      }
    }
  }
});

test('the same hands give the same lap, so ghosts and replays can be trusted', async () => {
  const { track } = await world('nyika');
  const lap = () => {
    const r = rng(4),
      c = new CarSim(track, tuned('swala'), { isPlayer: true });
    c.put(0, 0, 20);
    for (let n = 0; n < 120 * 30; n++) {
      if (n % 30 === 0) Object.assign(c.input, { steer: r.range(-0.6, 0.6), gas: 1, drift: r() < 0.3 });
      c.step(DT);
    }
    return [c.lap, c.s, c.d, c.v];
  };
  assert.deepEqual(lap(), lap());
});

test('loose ground takes little from a car that is built for it and a lot from one that is not; tarmac treats them all alike', () => {
  const on = (id, ground) => footing(SPECS[id], ground);
  for (const ground of ['dirt', 'snow', 'water', 'sand']) {
    const truck = on('tembo', ground),
      starter = on('farasi', ground),
      racer = on('duma', ground);
    assert.ok(
      truck.grip > starter.grip + 0.04 && starter.grip > racer.grip + 0.03,
      `${ground}: grip ${truck.grip.toFixed(2)}, ${starter.grip.toFixed(2)}, ${racer.grip.toFixed(2)}`,
    );
    assert.ok(
      truck.top >= starter.top && starter.top > racer.top + 0.02,
      `${ground}: top speed ${truck.top.toFixed(3)}, ${starter.top.toFixed(3)}, ${racer.top.toFixed(3)}`,
    );
    assert.ok(truck.grip <= 1 && truck.top <= 1 && racer.grip > 0.5, `${ground}: nobody is better off the road than on it, and nobody is helpless`);
  }
  for (const id of Object.keys(SPECS)) assert.deepEqual(on(id, 'asphalt'), on('farasi', 'asphalt'), id);
  const ice = [on('tembo', 'ice').grip, on('duma', 'ice').grip];
  assert.ok(ice[0] < 0.7 && ice[0] - ice[1] < 0.25, `ice is glass for everybody: ${ice.map(x => x.toFixed(2)).join(' and ')}`);
});

test('no car is the best at everything, and none is the worst at everything', () => {
  const keys = ['vmax', 'accel', 'grip', 'drift', 'boost', 'offroad'];
  for (const id of Object.keys(SPECS)) {
    const best = keys.filter(k => Object.values(SPECS).every(o => o[k] <= SPECS[id][k])).length,
      worst = keys.filter(k => Object.values(SPECS).every(o => o[k] >= SPECS[id][k])).length;
    assert.ok(best <= 3, `${id} is the best at ${best} of ${keys.length} things`);
    assert.ok(worst <= 3 && worst < keys.length - best, `${id} is the worst at ${worst} of ${keys.length} things and the best at ${best}`);
  }
});

test('the car answers the wheel at once, and quicker or calmer as the player has chosen', () => {
  const metre = keen => {
    const c = car('farasi', { s: 200, v: 45 });
    Object.assign(c.input, { gas: 1, steer: 1, keen });
    let t = 0;
    for (; Math.abs(c.d) < 1 && t < 2; t += DT) c.step(DT);
    return t;
  };
  const [calm, normal, quick] = [0.7, 1, 1.5].map(metre);
  assert.ok(normal < 0.33, `a metre to the side took ${normal.toFixed(2)} s`);
  assert.ok(quick < normal && normal < calm, `${quick} ${normal} ${calm}`);
  assert.equal(metre(undefined), normal, 'nothing chosen is the normal setting');
});
