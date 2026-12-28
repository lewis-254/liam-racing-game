// The film of your race: it shows the race that was driven, it finds the moments worth showing, and no camera ends up inside a wall.
// Every race here is really driven, with the rules of its event, by the computer or by somebody with careless hands.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Reel } from '../public/src/game/film/reel.js';
import { Scout } from '../public/src/game/film/scout.js';
import { FEWEST, MOST, choose } from '../public/src/game/film/moments.js';
import { Room, seconds, tempo } from '../public/src/game/film/cut.js';
import { Eye, Operator, project } from '../public/src/game/film/cameras.js';
import { Sight } from '../public/src/game/film/sight.js';
import { Replay } from '../public/src/game/film/replay.js';
import { Titles } from '../public/src/game/film/titles.js';
import { belly } from '../public/src/game/film/belly.js';
import { Track } from '../public/src/track/track.js';
import { freeConfig } from '../public/src/game/goals.js';
import { SAVE, drive, eventCfg } from './support/live.mjs';

const free = (kind, o) => freeConfig(kind, { car: 'farasi', ...o }, SAVE);
const state = S =>
  S.cars.map(c => [
    c.carId,
    c.s,
    c.d,
    c.y,
    c.v,
    c.psi,
    c.phi,
    c.lap,
    c.warmth,
    c.place,
    c.finishTime ?? null,
    !!c.out,
    ...c.lapTimes,
    ...Object.values(c.stats).flat(),
  ]);

/** own: what this race is about, and must be in its film. */
const RACES = {
  'pwani-1': { cfg: () => eventCfg('pwani-1') },
  'pwani-1, driven well': { cfg: () => eventCfg('pwani-1'), auto: true, own: ['lead', 'pass'] },
  'jiji-1, traffic': { cfg: () => eventCfg('jiji-1'), auto: true, own: ['nearmiss', 'crash'] },
  'ziwa-2, geysers': { cfg: () => eventCfg('ziwa-2'), auto: true, seed: 3, own: ['geyser'] }, // a drive in which the computer does get thrown: with the rivals as they are now, seeds 4 and 5 have none
  'moto-2, lightning': { cfg: () => eventCfg('moto-2'), auto: true, own: ['bolt'] },
  'nyika-2, the storm': { cfg: () => eventCfg('nyika-2'), own: ['storm'] },
  'nyika-2, driven well': { cfg: () => eventCfg('nyika-2'), auto: true, own: ['storm'] },
  'jiji-2, the bass': { cfg: () => eventCfg('jiji-2'), auto: true },
  'ziwa-1, last one out': { cfg: () => eventCfg('ziwa-1'), auto: true },
  'kilele-1, the climb': { cfg: () => eventCfg('kilele-1') },
  'kilele-2, Kivuli': { cfg: () => eventCfg('kilele-2'), auto: true },
  'nyota-1, the road that turns over': { cfg: () => eventCfg('nyota-1'), auto: true, own: ['loop'] },
  'two players': { cfg: () => free('versus', { world: 'pwani', variant: 'morning', laps: 1 }), limit: 120 },
  'time trial': { cfg: () => free('trial', { world: 'moto' }), limit: 150, marks: { 2400: 'reset', 7600: 'retire' } },
  'endless dash': { cfg: () => free('dash', { world: 'jiji', variant: 'neon' }), limit: 150 },
};

for (const [name, { cfg, own, ...how }] of Object.entries(RACES)) {
  test(name, async t => {
    const was = await drive(cfg(), how),
      S = was.live.session,
      reel = await new Reel({ world: was.world, tape: was.tape }).load(),
      scout = new Scout(reel);
    t.after(() => {
      reel.dispose();
      was.live.dispose();
    });

    await t.test('the film drives the same race again, to the last digit', () => {
      while (reel.time < was.tape.seconds - 1e-6) scout.tick();
      assert.equal(reel.free, false, 'the tape ran out early');
      assert.deepEqual(state(reel.session), state(S));
      assert.deepEqual(reel.extra, was.live.extra);
      assert.ok(Math.abs(reel.session.time - S.time) < 1e-9);
    });

    while (!scout.done) scout.work(100);
    const report = scout.report,
      choice = choose(report),
      all = [...choice.list, choice.finish];

    await t.test('it chooses moments that differ and are spread over the race', () => {
      const kinds = all.map(m => m.kind),
        said = kinds.join(' ');
      assert.ok(choice.list.length >= FEWEST - 1 && choice.list.length <= MOST - 1, `${choice.list.length} moments before the end: ${said}`);
      for (let i = 1; i < all.length; i++) assert.ok(all[i].t - all[i - 1].t > 5, `${kinds[i - 1]} and ${kinds[i]} run into each other`);
      assert.ok(new Set(kinds).size >= all.length - 1, `too much of the same: ${said}`);
      assert.ok(['finish', 'end'].includes(kinds.at(-1)));
      if (report.cars.length > 1) assert.equal(kinds[0], 'start');
      if (own)
        assert.ok(
          own.some(k => kinds.includes(k)),
          `nothing of what this race is about (${own.join(' or ')}): ${said}`,
        );
      assert.ok(all.every(m => m.t >= choice.from - 1 && m.t <= report.paths.to));
      const finish = report.results.find(r => r.car === choice.finish.star);
      if (kinds.at(-1) === 'finish' && report.kind !== 'trial')
        assert.ok(Math.abs(choice.finish.t - report.go - finish.time) < 0.05, 'it ends as the car crosses the line');
    });

    await t.test('it is cut to half a minute, and every camera sees the car', () => {
      for (const aspect of [16 / 9, 9 / 16]) {
        const room = new Room(report, choice, { sight: new Sight(was.world), aspect });
        while (!room.work(50));
        const { cut } = room,
          names = cut.shots.map(s => s.name);
        assert.ok(cut.seconds > 27 && cut.seconds < 42, `${cut.seconds.toFixed(1)} s`);
        assert.ok(
          cut.shots.every(s => s.seconds > 0.7 && s.seconds < 4.6),
          cut.shots.map(s => s.seconds.toFixed(1)).join(' '),
        );
        assert.ok(cut.shots.filter(s => s.rescued).length <= 1, 'too often no camera could see anything');
        for (let i = 1; i < names.length; i++) assert.ok(names[i] !== names[i - 1] || cut.shots[i].rescued, `twice in a row: ${names[i]}`);
        for (const scene of cut.scenes) for (const shot of scene.shots) watch(report, scene, shot, aspect);
      }
    });
  });
}

/** Film one shot again and look at every picture of it. */
function watch(report, scene, shot, aspect) {
  const { paths, track } = report,
    op = new Operator(track, shot),
    eye = new Eye(),
    f = Track.frame(),
    P = new THREE.Vector3(),
    p = { x: 0, y: 0, z: 0 },
    n = 40;
  let seen = 0;
  for (let i = 0; i <= n; i++) {
    const cast = paths.cast(shot.a + ((shot.b - shot.a) * i) / n, scene.moment.star);
    op.frame(cast, (shot.b - shot.a) / n, i / n, eye);
    project(eye, P.copy(cast.you.pos).addScaledVector(cast.you.up, 0.6), aspect, p);
    if (p.z > 0.4 && Math.abs(p.x) < 1 && Math.abs(p.y) < 1) seen++;
    if (!['ride', 'orbit', 'tripod'].includes(shot.kind) || shot.off || cast.you.f.u.y < 0.7) continue;
    // a camera on the road: between the walls, and above the ground
    const near = nearest(track, eye.pos, shot.kind === 'tripod' ? shot.s : cast.you.way, f);
    assert.ok(
      near.d > -f.wl - 0.1 && near.d < f.wr + 0.1,
      `${shot.name} stands ${near.d.toFixed(1)} m from the middle of a road that is ${f.wl.toFixed(1)} and ${f.wr.toFixed(1)} m wide`,
    );
    assert.ok(near.h > 0.15, `${shot.name} is ${near.h.toFixed(2)} m above the road`);
  }
  if (!shot.cabin && !shot.see) assert.ok(seen >= n * 0.8, `${scene.moment.kind}/${shot.name} loses the car: seen in ${seen} of ${n + 1} pictures`);
}
/** Where a point is, seen from the road near `way`: d metres to the right of the middle, h above it. f is left at that place. */
function nearest(track, p, way, f) {
  let best = 1e9,
    at = way;
  for (let s = way - 24; s < way + 24; s += 0.5) {
    const g = track.at(s, f).p.distanceToSquared(p);
    if (g < best) {
      best = g;
      at = s;
    }
  }
  track.at(at, f);
  const off = p.clone().sub(f.p);
  return { d: off.dot(f.r), h: off.dot(f.u) };
}

test('slow motion: time stretches, and nothing is lost', () => {
  const slow = [{ a: 10, b: 11, k: 0.4 }];
  assert.equal(tempo(slow, 5), 1);
  assert.ok(Math.abs(tempo(slow, 10.5) - 0.4) < 1e-9);
  assert.equal(seconds([], 3, 7), 4);
  // running the film forward by its own clock arrives where the planning said
  const long = seconds(slow, 9, 13);
  let t = 9,
    film = 0;
  while (t < 13) {
    t += tempo(slow, t) / 240;
    film += 1 / 240;
  }
  assert.ok(Math.abs(film - long) < 0.03, `${film} and ${long}`);
  assert.ok(long > 5.2 && long < 6.2);
});

test('a car has an underside while the film needs one, and is itself again afterwards', () => {
  // cars paint their number plates on a canvas, which Node has not got: this one is only a body and four wheels
  const wheel = (x, z) => ({ x, z, r: 0.36, pivot: new THREE.Group() });
  const model = id => ({
    id,
    body: new THREE.Group(),
    dims: { length: 4.5, width: 2 },
    wheels: [wheel(-0.8, -1.3), wheel(0.8, -1.3), wheel(-0.8, 1.3), wheel(0.8, 1.3)],
  });
  for (const id of ['farasi', 'kifaru', 'tembo', 'nganya', 'heroe', 'kivuli', 'yai']) {
    const car = model(id),
      under = belly(car),
      parts = () => [car.body, ...car.wheels.map(w => w.pivot)].map(o => o.children.length);
    assert.deepEqual(parts(), [2, 1, 1, 1, 1], id);
    for (const part of car.body.children) assert.ok(new THREE.Box3().setFromObject(part).min.y > 0.1, `${id} drags its floor over the road`);
    under.show(false);
    assert.ok(car.body.children.every(o => !o.visible));
    under.remove();
    assert.deepEqual(parts(), [0, 0, 0, 0, 0], id);
  }
  // the buggy and the single-seater are built all round
  assert.equal(belly(model('swala')), null);
  assert.equal(belly(model('duma')), null);
});

test('caught by the dust a moment before the line: no time, and no confetti', () => {
  const me = { finishTime: 174.6, place: 2, isPlayer: true },
    heard = [];
  const film = Object.assign(Object.create(Replay.prototype), {
    report: { failed: true, results: [{ car: 0, name: 'Liam', you: true, time: null, place: 2 }] },
    shown: { session: { cars: [me], players: [me] }, extra: { failed: true } },
    stand: 'film',
    still: true,
    sims: new Map(),
    ears: new Map(),
    crossed: () => heard.push('confetti'),
  });
  assert.deepEqual(film.check().seen, []);
  film.relay('race:finish', { car: me, place: 2 });
  assert.deepEqual(heard, []);
  film.shown.extra.failed = false;
  film.relay('race:finish', { car: me, place: 2 });
  assert.deepEqual(heard, ['confetti']);
});

test('a phone that is turned while the cloth flies between two moments: the cloth flies on, or the film would wait for it for ever', async () => {
  const caption = { name: 'name', art: 'small', t: -1, until: 2 },
    scene = {};
  const titles = Object.assign(Object.create(Titles.prototype), {
    title: 'small',
    scene,
    shown: [caption],
    fly: { t: 0.1, bare: null },
    layout() {},
    paint() {},
    async prepare() {
      this.names = new Map([[scene, 'large']]);
    },
  });
  titles.resize();
  await new Promise(r => setTimeout(r));
  for (let i = 0; i < 30; i++) titles.frame(null, 1 / 60);
  assert.equal(titles.covered, true);
  assert.equal(caption.art, 'large');
  assert.ok(Math.abs(caption.t + 0.5) < 1e-9, 'and a caption comes when it would have come');
});
