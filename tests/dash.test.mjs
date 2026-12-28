// Endless Dash: three lives are always enough for a proper go, and the road never fills up into a wall.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Session } from '../public/src/race/session.js';
import { Track } from '../public/src/track/track.js';
import { bus } from '../public/src/core/bus.js';
import Traffic from '../public/src/game/systems/traffic.js';
import Dash from '../public/src/game/systems/dash.js';
import { world } from './support/drive.mjs';

Traffic.prototype.dress = async function () {
  this.sets = {};
}; // no pictures here
async function dash(seed = 11) {
  const w = await world('jiji'),
    S = new Session(w, {
      kind: 'dash',
      laps: 999,
      players: [{ carId: 'farasi', name: 'T', up: {} }],
      rivals: [],
      solo: true,
      traffic: 30,
      seed,
      difficulty: 'haraka',
    }),
    said = [];
  const race = {
    cfg: { traffic: 30, seed },
    track: w.track,
    world: { group: { add() {} } },
    app: {},
    huds: [{ say: s => said.push(s) }],
    fxs: [{}],
    systems: [],
    session: S,
    over: 0,
    freeze() {},
    slowmo() {},
    radio() {},
    fail() {
      race.over = S.time;
    },
  };
  const cars = new Traffic(race),
    rules = new Dash(race);
  race.systems.push(cars, rules);
  S.systems.push(cars, rules);
  cars.init(S);
  rules.init(S);
  S.start();
  return {
    S,
    T: w.track,
    race,
    rules,
    said,
    end: () => {
      rules.offs.forEach(f => f());
    },
  };
}
const drive = (g, seconds, hands, each = () => {}) => {
  const f = Track.frame();
  for (let i = 0; i < seconds * 60 && !g.race.over; i++) {
    const p = g.S.player;
    g.T.at(p.s + 5 + p.v * 0.32, f);
    g.S.update(1 / 60, [hands(p, f)]);
    each(p);
  }
};
const steer = (p, f, d) => ({
  steer: Math.max(-1, Math.min(1, f.kh * 62 + (d - p.d) * 0.34 - p.phi * 2.6)),
  gas: 1,
  brake: 0,
  drift: false,
  boost: false,
});

test('the road is always full and never a wall, and with every level more of the traffic does as it likes', async () => {
  const g = await dash(),
    p = g.S.player;
  let wild = -1;
  g.rules.crash = () => {}; // somebody who never runs out of lives
  for (const level of [1, 4, 9]) {
    g.rules.level = level;
    g.rules.next = 1e9;
    let n = 0,
      sum = 0,
      free = 0;
    drive(
      g,
      45,
      (p, f) => steer(p, f, 0),
      () => {
        if (g.S.time % 1 < 1 / 60) {
          const near = g.S.traffic.filter(c => {
            const q = g.T.gap(p.s, c.s);
            return q > 0 && q < 500;
          });
          sum += near.length;
          free += near.filter(c => !c.keeps).length;
          n++;
        }
      },
    );
    assert.ok(sum / n <= 28 && sum / n >= 12, `level ${level}: ${(sum / n).toFixed(1)} cars in the next 500 m`); // more would be a wall
    assert.ok(free / sum > wild + 0.1, `level ${level}: ${(free / sum).toFixed(2)} of them go where they like, after ${wild.toFixed(2)}`);
    wild = free / sum;
  }
  g.end();
});

test('on the first level there is always somebody in the picture, and always a way through', async () => {
  for (const seed of [11, 23, 57]) {
    const g = await dash(seed),
      p = g.S.player;
    g.rules.crash = () => {};
    g.rules.next = 1e9;
    let n = 0,
      two = 0,
      close = 0,
      shut = 0;
    drive(
      g,
      45,
      (p, f) => steer(p, f, 0),
      () => {
        const cars = g.S.traffic.map(c => ({ c, q: g.T.gap(p.s, c.s) })).filter(o => o.q > 3 && o.q < 130);
        n++;
        if (cars.length > 1) two++;
        if (cars.some(o => o.q < 60)) close++;
        if (cars.some(a => new Set(cars.filter(o => o.q >= a.q && o.q < a.q + 30).map(o => o.c.lane)).size > 2)) shut++;
      },
    );
    assert.ok(two / n > 0.93, `two cars in sight ${((two / n) * 100).toFixed(0)}% of the time`);
    assert.ok(close / n > 0.8, `one of them near ${((close / n) * 100).toFixed(0)}% of the time`);
    assert.ok(shut / n < 0.02, `three lanes shut at once ${((shut / n) * 100).toFixed(1)}% of the time`);
    g.end();
  }
});

test('nobody appears right in front of you', async () => {
  const g = await dash(23),
    p = g.S.player,
    was = new Map();
  g.rules.crash = () => {};
  let moved = 0;
  drive(
    g,
    60,
    (p, f) => steer(p, f, 0),
    () => {
      for (const c of g.S.traffic) {
        const q = g.T.gap(p.s, c.s),
          b = was.get(c);
        if (b !== undefined && b < 0 && q > 0 && q - b > 5) {
          moved++;
          assert.ok(q > 200, `a car appeared ${q.toFixed(0)} m ahead`);
        }
        was.set(c, q);
      }
    },
  );
  assert.ok(moved > 5);
  g.end();
});

test('a scrape along the side costs nothing; running into the back of a bus costs a life', async () => {
  const g = await dash(),
    p = g.S.player;
  const bump = o => {
    p.safe = 0;
    bus.emit('car:bump', { a: p, b: g.S.traffic[0], traffic: true, ...o });
  };
  bump({ force: 8, side: 0.95 });
  assert.equal(g.rules.lives, 3);
  bump({ force: 8, side: 0.1 });
  assert.equal(g.rules.lives, 2);
  bump({ force: 16, side: 0.95 });
  assert.equal(g.rules.lives, 1);
  p.safe = 1;
  bus.emit('car:bump', { a: p, b: g.S.traffic[0], traffic: true, force: 20, side: 0 });
  assert.equal(g.rules.lives, 1, 'and you are safe for a moment afterwards');
  bump({ force: 9, side: 0 });
  assert.ok(g.race.over >= 0 && g.rules.lives === 0);
  g.end();
});

test('every second level brings a life, up to five, and the car sets off at a run', async () => {
  const g = await dash(),
    p = g.S.player,
    r = g.rules;
  bus.emit('race:start-grade', { car: p, grade: 'none' });
  assert.ok(p.v >= 30);
  const lives = [];
  for (let level = 2; level <= 8; level++) {
    r.add(r.next - r.score);
    assert.equal(r.level, level);
    lives.push(r.lives);
  }
  assert.deepEqual(lives, [4, 4, 5, 5, 5, 5, 5]);
  assert.ok(g.said.includes('One more life'));
  const o = {};
  g.S.time = 10;
  r.hud(o);
  assert.ok(o.bar.value >= 0 && o.bar.value < 1, `the bar shows the way to the next level: ${o.bar.value}`);
  g.end();
});
