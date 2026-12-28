// The parcels in "Just drive": can every one of them be reached, and does each say something worth stopping for?
import test from 'node:test';
import assert from 'node:assert/strict';
import { Track } from '../public/src/track/track.js';
import { CarSim } from '../public/src/car/physics.js';
import { tuned } from '../public/src/car/specs.js';
import { PARCELS, PARCEL_COUNT, PARCEL_FIRST, PARCEL_LAST, parcelsFound, parcelSpot, parcelsTotal } from '../public/src/story/parcels.js';
import { world, WORLDS } from './support/drive.mjs';

const DT = 1 / 120;
const all = Object.entries(PARCELS).flatMap(([id, list]) => list.map((p, i) => ({ id, i, p })));

/** Fly a car over the road from `start` and see whether it comes through the parcel. */
function fliesThrough(track, spot, { s, d, v, launch = 0 }) {
  const c = new CarSim(track, tuned('farasi'), { isPlayer: true });
  c.put(s, d, v);
  c.input.gas = 1;
  if (launch) {
    c.y = 0.15;
    c.vy = launch;
    c.leave();
  }
  for (let t = 0; t < 4; t += DT) {
    if (c.grounded)
      c.input.steer = Math.max(-1, Math.min(1, (d - c.d) * 0.15 - c.phi * 3 + c.f.kh * 40)); // hold the lane, as anyone would
    else c.input.steer = 0;
    c.step(DT);
    if (Math.abs(track.gap(c.s, spot.s)) < 2.8 && Math.abs(c.d - spot.d) < 2.3 && Math.abs(c.y - spot.h) < 2.4) return true;
  }
  return false;
}

test('there are three in every world', () => {
  assert.deepEqual(Object.keys(PARCELS), WORLDS);
  for (const id of WORLDS) assert.equal(PARCELS[id].length, 3, id);
  assert.equal(PARCEL_COUNT, 21);
});

test('the ones on the ground are inside the walls, and you have to leave the racing line for them', async () => {
  for (const { id, i, p } of all)
    if (p.at !== undefined) {
      const { track, line } = await world(id),
        spot = parcelSpot(track, p),
        f = track.at(spot.s, Track.frame()),
        wall = spot.d > 0 ? f.wr : f.wl;
      assert.ok(Math.abs(spot.d) < wall - 0.6, `${id} ${i}: ${Math.abs(spot.d)} m out, and the wall is at ${wall.toFixed(1)}`);
      assert.ok(Math.abs(spot.d - line.d(spot.s)) > 2.6, `${id} ${i}: it lies on the racing line`);
      assert.ok(!track.has('gap', spot.s), `${id} ${i}: there is no road under it`);
      const c = new CarSim(track, tuned('tembo')); // the widest car
      assert.ok(Math.abs(spot.d) - 2.3 < wall - c.spec.half[0], `${id} ${i}: the widest car cannot reach it`);
    }
});

test('the ones in the air are where cars fly, slow or fast, and not where they drive', async () => {
  for (const { id, i, p } of all)
    if (p.ramp !== undefined) {
      const { track } = await world(id),
        spot = parcelSpot(track, p),
        r = track.ramps[p.ramp];
      // try every lane of the ramp: there has to be a good stretch of it that leads there
      for (const v of [50, 62, 74]) {
        let good = 0,
          lanes = 0;
        for (let d = r.d - r.w / 2 + 1; d <= r.d + r.w / 2 - 1; d += 0.5) {
          lanes++;
          if (fliesThrough(track, spot, { s: track.wrap(r.s - 12), d, v })) good++;
        }
        assert.ok(good >= 5, `${id} ${i}: at ${(v * 3.6).toFixed(0)} km/h only ${good / 2} m of the ramp lead there`);
        if (r.w > 12) assert.ok(good < lanes * 0.95, `${id} ${i}: at ${(v * 3.6).toFixed(0)} km/h you cannot miss it`);
      }
      assert.ok(spot.h > 2.4, `${id} ${i}: low enough to drive under and still catch`);
    }
});

test('the one above the geyser can only be reached by riding it', async () => {
  for (const { id, i, p } of all)
    if (p.vent !== undefined) {
      const { track } = await world(id),
        spot = parcelSpot(track, p),
        v = track.vents[p.vent];
      for (const speed of [40, 52, 64]) {
        assert.ok(fliesThrough(track, spot, { s: v.s, d: v.d, v: speed, launch: 13.5 }), `${id} ${i}: missed at ${(speed * 3.6).toFixed(0)} km/h`);
        assert.ok(!fliesThrough(track, spot, { s: v.s, d: v.d, v: speed }), `${id} ${i}: no geyser needed at ${(speed * 3.6).toFixed(0)} km/h`);
      }
    }
});

test('no two are close together, and none sits in a fire', async () => {
  for (const id of WORLDS) {
    const { track, def } = await world(id),
      spots = PARCELS[id].map(p => parcelSpot(track, p));
    for (let a = 0; a < 3; a++) for (let b = a + 1; b < 3; b++) assert.ok(Math.abs(track.gap(spots[a].s, spots[b].s)) > 200, `${id}: ${a} and ${b}`);
    for (const fire of def.fires || [])
      for (const s of spots)
        assert.ok(Math.hypot(track.gap(s.s, track.sAt(fire.at)), s.d - fire.d) > 3.5, `${id}: a parcel in the fire at ${fire.at}`);
  }
});

test('each has a name, a sender, a hint and a story that fits on the radio', () => {
  for (const { id, i, p } of all) {
    for (const k of ['what', 'from', 'hint', 'say']) assert.ok(p[k]?.length > 3, `${id} ${i}: no ${k}`);
    assert.ok(p.say.length <= 170, `${id} ${i}: ${p.say.length} letters`);
    assert.ok(p.what.length <= 40 && p.hint.length <= 60, `${id} ${i}`);
    assert.ok(!/['"]/.test(p.what + p.from + p.hint + p.say), `${id} ${i}: a typewriter quote`);
  }
  for (const line of [PARCEL_FIRST, PARCEL_LAST]) assert.ok(line.length <= 130 && !/['"]/.test(line));
  assert.equal(new Set(all.map(({ p }) => p.what)).size, 21);
});

test('what you have found is remembered', () => {
  const save = { data: { parcels: { 'pwani:0': 1, 'nyota:2': 1 } } };
  assert.deepEqual(parcelsFound(save, 'pwani'), [true, false, false]);
  assert.equal(parcelsTotal(save), 2);
  assert.equal(parcelsTotal({ data: {} }), 0, 'a save from before there were parcels');
});
