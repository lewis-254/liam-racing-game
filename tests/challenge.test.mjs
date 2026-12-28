// "Send this lap to a friend": a whole lap inside a link.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanName, fittingLap, packLap, unpackLap } from '../public/src/game/challenge.js';
import { GhostSim, Recorder, fits } from '../public/src/game/recorder.js';
import { tuned } from '../public/src/car/specs.js';
import { freeConfig } from '../public/src/game/goals.js';
import { bus } from '../public/src/core/bus.js';
import { autopilot, race, run, world, WORLDS } from './support/drive.mjs';

/** Drive the first lap and record it, as the game does, at any number of pictures a second. */
async function lapOf(id, car = 'farasi', hz = 60) {
  const w = await world(id),
    s = race(w, { kind: 'trial', laps: 99, solo: true, players: [{ carId: car, name: 'Test' }] }),
    rec = new Recorder(w.track);
  autopilot(s, s.player, { skill: 1 });
  let out = null;
  const off = [
    bus.on('race:away', () => rec.start()),
    bus.on('race:lap', e => {
      out ||= { lap: e.lap, rec: rec.take(e.time) };
    }),
  ];
  s.start();
  for (let t = 0; t < 200 && !out; t += 1 / hz) {
    s.update(1 / hz);
    if (s.player.lap >= 0) rec.tick(s.player, s.time - (s.player.lapStart || 0));
  }
  off.forEach(f => f());
  s.dispose();
  assert.equal(out?.lap, 1);
  assert.ok(out.rec, `at ${hz} pictures a second the first lap was not recorded`);
  return {
    world: id,
    car,
    up: { engine: 2, grip: 1, boost: 3 },
    paint: '#E0221B',
    paint2: '#17153B',
    number: 7,
    name: 'Liam',
    length: w.track.length,
    rec: out.rec,
  };
}

test('the first lap counts, however fast the screen is', async () => {
  for (const hz of [24, 30, 50, 59, 60, 61, 75, 90, 120, 144]) await lapOf('pwani', 'farasi', hz);
});

for (const id of WORLDS) {
  test(`${id}: a lap survives the journey and fits in a message`, async t => {
    const lap = await lapOf(id),
      text = packLap(lap),
      back = unpackLap(text);
    assert.ok(text.length < 1500, `${text.length} letters`);
    assert.match(text, /^[\w-]+$/, 'only letters that are safe in an address');
    assert.ok(back);
    for (const k of ['world', 'car', 'number', 'name']) assert.equal(back[k], lap[k]);
    assert.deepEqual(back.up, lap.up);
    assert.equal(back.paint.toLowerCase(), lap.paint.toLowerCase());
    assert.equal(back.length, Math.round(lap.length));
    assert.ok(Math.abs(back.rec.time - lap.rec.time) <= 0.001);
    let across = 0,
      late = 0;
    for (let i = 0; i < back.rec.n; i++) {
      across = Math.max(across, Math.abs(back.rec.d[i] - lap.rec.d[i]));
      late = Math.max(late, Math.abs(back.rec.t[i] - lap.rec.t[i]));
    }
    t.diagnostic(`${text.length} letters, ${lap.rec.n} samples, within ${across.toFixed(2)} m and ${(late * 1000).toFixed(0)} ms`);
    assert.ok(across < 0.3, `${across.toFixed(2)} m to the side`);
    assert.ok(late < 0.02, `${(late * 1000).toFixed(0)} ms out`);
  });
}

test('the ghost that comes out of a link drives the same lap', async () => {
  const lap = await lapOf('pwani', 'swala'),
    back = unpackLap(packLap(lap)),
    { track } = await world('pwani');
  const a = new GhostSim(track, tuned('swala'), lap.rec),
    b = new GhostSim(track, tuned('swala'), back.rec);
  for (let t = 0; t < lap.rec.time; t += 0.25) {
    a.at(t, 1 / 60);
    b.at(t, 1 / 60);
    assert.ok(a.pos.distanceTo(b.pos) < 2, `${a.pos.distanceTo(b.pos).toFixed(1)} m apart after ${t.toFixed(1)} s`);
  }
});

test('a lap with a fall into a gap in it can be sent as well', async () => {
  const lap = await lapOf('moto'),
    y = lap.rec.y.slice(),
    mid = Math.floor(y.length / 2);
  [-4, -14, -31, -52].forEach((v, i) => {
    y[mid + i] = v;
  });
  const back = unpackLap(packLap({ ...lap, rec: { ...lap.rec, y } }));
  assert.ok(back, 'the link is not dead');
  assert.ok(Math.abs(back.rec.y[mid + 3] + 52) < 0.5);
});

test('a car that was never given a number arrives without one, and so wears its own', async () => {
  const lap = await lapOf('pwani', 'swala');
  assert.equal(unpackLap(packLap({ ...lap, number: null })).number, null);
  assert.equal(unpackLap(packLap({ ...lap, number: undefined })).number, null);
  assert.equal(unpackLap(packLap({ ...lap, number: 0 })).number, 0);
});

test('a broken or tampered link is refused, never half believed', async () => {
  const good = packLap(await lapOf('jiji'));
  for (const bad of ['', 'x', 'hello', good.slice(0, 40), good.slice(0, -30), '<script>', 'A'.repeat(5000), null, undefined, 7])
    assert.equal(unpackLap(bad), null, String(bad).slice(0, 20));
  let survived = 0;
  for (let i = 0; i < 400; i++) {
    const at = (i * 7) % good.length,
      letter = 'ABCDEFGHIJKLMNOPabcdefghijklmnop0123456789-_'[(i * 13) % 44],
      lap = unpackLap(good.slice(0, at) + letter + good.slice(at + 1));
    if (!lap) continue;
    survived++;
    assert.ok(WORLDS.includes(lap.world) && lap.rec.t.every(Number.isFinite) && lap.rec.d.every(d => Math.abs(d) < 40) && lap.name.length <= 12);
  }
  assert.ok(survived < 400);
});

test('racing a sent lap lends you the same car, even one you have not earned', async () => {
  const lap = unpackLap(packLap(await lapOf('ziwa', 'duma')));
  const save = {
    data: { car: 'farasi', difficulty: 'haraka' },
    driver: 'Test',
    hasCar: id => id === 'farasi',
    car: () => ({ up: { engine: 3 }, paint: '#123456' }),
  };
  const cfg = freeConfig('trial', { world: lap.world, lap }, save);
  assert.deepEqual([cfg.kind, cfg.world, cfg.players[0].carId, cfg.players[0].name], ['trial', 'ziwa', 'duma', 'Test']);
  assert.deepEqual(cfg.players[0].up, lap.up);
  assert.equal(cfg.players[0].paint, undefined);
  assert.equal(cfg.lap, lap);
});

test('names from links are only ever plain letters', () => {
  assert.equal(cleanName('<b>Liam</b>'), 'bLiamb');
  assert.equal(cleanName('   '), 'A friend');
  assert.equal(cleanName('Wanjikũ 7'), 'Wanjikũ 7');
  assert.equal(cleanName('a'.repeat(50)).length, 12);
});

test('a lap from a road that has been built anew since then is not raced', async () => {
  const lap = await lapOf('pwani'),
    { track } = await world('pwani'),
    rec = { ...lap.rec, length: track.length };
  assert.ok(fits(rec, track) && fits(lap.rec, track), 'with or without the length of its road');
  for (const length of [track.length + 12, track.length - 12]) assert.ok(!fits({ ...rec, length }, track));
  assert.ok(!fits(lap.rec, (await world('nyika')).track), 'an old lap that never knew how long its road was');
  assert.ok(!fits(null, track));
  assert.ok(await fittingLap('#lap=' + packLap(lap)));
  assert.equal(await fittingLap('#lap=' + packLap({ ...lap, length: lap.length + 40 })), null);
});
