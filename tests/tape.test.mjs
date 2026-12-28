// A tape of button presses drives the same race again, to the last digit.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Tape } from '../public/src/game/tape.js';
import { rng } from '../public/src/core/math.js';
import { bus } from '../public/src/core/bus.js';
import { Track } from '../public/src/track/track.js';
import { race, rivals, world } from './support/drive.mjs';

const TELL = [
  'race:light',
  'race:go',
  'race:away',
  'race:lap',
  'race:place',
  'race:finish',
  'race:out',
  'race:end',
  'car:kick',
  'car:jump',
  'car:land',
  'car:trick',
  'car:nearmiss',
  'car:sunbird',
  'car:bump',
  'car:wall',
  'car:pickup',
  'car:reset',
];
/** everything that is announced while fn runs, as text */
function heard(fn) {
  const out = [],
    who = c => c?.carId,
    off = TELL.map(n =>
      bus.on(n, e =>
        out.push(`${n} ${who(e.car) || who(e.a) || ''} ${e.lap ?? e.place ?? e.tier ?? e.kind ?? e.n ?? ''} ${e.time ?? e.force ?? ''}`),
      ),
    );
  try {
    fn();
  } finally {
    off.forEach(f => f());
  }
  return out;
}
const state = s => s.cars.map(c => [c.carId, c.s, c.d, c.y, c.v, c.psi, c.phi, c.lap, c.warmth, c.rpm, c.place, c.finishTime ?? null, ...c.lapTimes]);

/** somebody with quick, careless hands on a screen that does not keep time */
function careless(seed) {
  const r = rng(seed),
    f = Track.frame(),
    o = { steer: 0, gas: 1, brake: 0, drift: false, boost: false };
  let wait = 0;
  return car => {
    if ((wait -= 1) <= 0) {
      wait = 3 + Math.floor(r() * 14);
      const g = car.track.at(car.s + 8 + car.v * 0.5, f);
      o.steer = Math.max(-1, Math.min(1, g.kh * 60 - (car.d / g.hw) * 0.8 - car.phi * 2 + (r() - 0.5) * 0.7));
      o.gas = r() < 0.95 ? 1 : 0;
      o.brake = r() < 0.05 ? 1 : 0;
      o.drift = Math.abs(g.kh) > 0.006 && r() < 0.7;
      o.boost = car.warmth > 0.3 && r() < 0.4;
    }
    return o;
  };
}

for (const [id, kind, cfg] of [
  ['pwani', 'race', { rivals: rivals(5) }],
  ['nyika', 'race', { rivals: rivals(7), difficulty: 'moto' }],
  ['moto', 'duel', { rivals: rivals(1) }],
  ['kilele', 'elimination', { rivals: rivals(7), laps: 9, every: 14 }],
  [
    'ziwa',
    'race',
    {
      rivals: rivals(3),
      players: [
        { carId: 'farasi', name: 'One' },
        { carId: 'tembo', name: 'Two' },
      ],
    },
  ],
]) {
  test(`${id}, ${kind}: the tape drives the same race again`, async () => {
    const w = await world(id),
      build = () => race(w, { kind, seed: 11, ...cfg }),
      r = rng(5);
    const live = build(),
      tape = new Tape(live.players.length),
      hands = live.players.map((_, i) => careless(i + 3));
    const first = heard(() => {
      for (let i = 0; i < 60 * 95; i++) {
        if (i === 40) {
          tape.mark('start');
          live.start();
        }
        if (i === 2400) {
          tape.mark('reset');
          live.player.respawn();
        }
        const dt = (r() < 0.9 ? 1 / 60 : 1 / 60 + r() * 0.03) * (i > 1500 && i < 1530 ? 0.28 : 1); // late frames, and a moment of slow motion
        const press = live.players.map((p, k) => hands[k](p));
        tape.write(dt, press);
        live.update(dt, press);
      }
    });
    const again = build(),
      head = tape.head();
    const second = heard(() => {
      while (head.next()) {
        for (const m of head.marks) m === 'start' ? again.start() : again.player.respawn();
        again.update(head.dt, head.inputs);
      }
    });
    assert.ok(first.length > 60, `only ${first.length} things happened`);
    assert.deepEqual(state(again), state(live));
    assert.deepEqual(second, first);
    live.dispose();
    again.dispose();
  });
}

test('a tape is small enough to keep in memory', () => {
  const t = new Tape(2);
  for (let i = 0; i < 60 * 240; i++)
    t.write(1 / 60, [
      { steer: 0.5, gas: 1 },
      { steer: -0.5, gas: 1 },
    ]);
  assert.ok(Math.abs(t.seconds - 240) < 0.01);
  assert.ok((t.dt.length + t.pressed.length) * 8 < 2e6);
});
