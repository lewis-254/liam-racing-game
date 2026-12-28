// The rules: lights, laps, places, and what each kind of event does differently.
import test from 'node:test';
import assert from 'node:assert/strict';
import { bus } from '../public/src/core/bus.js';
import { judge } from '../public/src/game/goals.js';
import { autopilot, listen, onlyGas, race, rivals, run, world } from './support/drive.mjs';

const fakeRace = (session, cfg = {}) => ({ session, track: session.track, cfg: { every: 10, ...cfg }, radio() {}, huds: [], app: {} });

test('eight cars race two laps and are placed in the order they cross the line', async () => {
  const s = race(await world('pwani'), { rivals: rivals(7) });
  autopilot(s);
  let results;
  const heard = listen(['race:light', 'race:go', 'race:lap', 'race:final-lap', 'race:finish', 'race:end'], () => {
    run(s, { stop: x => x.finished.length === 8 });
    results = s.results;
  });
  assert.deepEqual(
    heard['race:light'].map(e => e.n),
    [3, 2, 1],
  );
  assert.equal(heard['race:go'].length, 1);
  assert.equal(heard['race:final-lap'].length, 1);
  assert.equal(heard['race:end'].length, 1, 'the race ends once, when you finish');
  assert.equal(heard['race:finish'].length, 8);
  assert.deepEqual(
    heard['race:finish'].map(e => e.place),
    [1, 2, 3, 4, 5, 6, 7, 8],
  );
  const times = s.finished.map(c => c.finishTime);
  assert.deepEqual(
    times,
    times.slice().sort((a, b) => a - b),
  );
  for (const c of s.finished) {
    assert.equal(c.lapTimes.length, 2, `${c.carId} drove ${c.lapTimes.length} laps`);
    assert.ok(Math.abs(c.lapTimes[0] + c.lapTimes[1] - c.finishTime) < 6, `${c.carId}: the laps do not add up to the race`);
  }
  assert.equal(results.length, 8);
  assert.equal(results.filter(r => r.you).length, 1);
  s.dispose();
});

test('nobody moves until the lights go out', async () => {
  const s = race(await world('pwani'), { rivals: rivals(3) }),
    at = s.cars.map(c => c.s);
  s.start();
  for (let t = 0; t < 3; t += 1 / 60) s.update(1 / 60, [onlyGas()()]);
  assert.deepEqual(
    s.cars.map(c => c.s),
    at,
  );
  s.dispose();
});

test('pressing the gas just as the last light goes out gives the best start', async () => {
  const grade = async early => {
    const s = race(await world('pwani'), {});
    const heard = listen(['race:start-grade'], () => {
      s.start();
      for (let t = 0; t < 4; t += 1 / 60) s.update(1 / 60, [{ steer: 0, gas: 3.6 - t <= early ? 1 : 0, brake: 0 }]);
    });
    s.dispose();
    return heard['race:start-grade'][0].grade;
  };
  assert.equal(await grade(0.15), 'perfect');
  assert.equal(await grade(0.5), 'good');
  assert.equal(await grade(3), 'spin');
  assert.equal(await grade(-0.2), 'late');
});

test('a light foot on the gas, as automatic gas has, is a good start; a real press at the right moment is still the best', async () => {
  const grade = async gas => {
    const s = race(await world('pwani'), {});
    const heard = listen(['race:start-grade'], () => {
      s.start();
      for (let t = 0; t < 4; t += 1 / 60) s.update(1 / 60, [{ steer: 0, gas: gas(3.6 - t), brake: 0 }]);
    });
    s.dispose();
    return heard['race:start-grade'][0].grade;
  };
  assert.equal(await grade(() => 0.4), 'good');
  assert.equal(await grade(left => (left <= 0.15 ? 1 : 0.4)), 'perfect');
});

/** A race that is under way, with nobody near the line. */
async function going(id, cfg) {
  const w = await world(id),
    s = race(w, cfg),
    L = w.track.length;
  s.start();
  const wait = seconds => {
    for (let t = 0; t < seconds; t += 1 / 60) s.update(1 / 60, []);
  };
  wait(3.8);
  s.cars.forEach((c, i) => c.put(900 + i * 60, 0, 0, 0));
  return {
    s,
    L,
    wait,
    flag: c => {
      c.put(L - 5, 0, 50, s.laps - 1);
      wait(0.2);
    },
  };
}

test('two players: the winner stays the winner, even if that car falls off the road after the flag', async () => {
  const { s, wait, flag } = await going('pwani', {
    kind: 'versus',
    players: [
      { carId: 'farasi', name: 'One' },
      { carId: 'swala', name: 'Two' },
    ],
  });
  const [one, two] = s.players;
  const heard = listen(['race:finish'], () => {
    flag(one);
    one.respawn();
    wait(1);
    flag(two);
  });
  assert.deepEqual(
    heard['race:finish'].map(e => [e.car.name, e.place]),
    [
      ['One', 1],
      ['Two', 2],
    ],
  );
  assert.equal(s.state, 'done');
  assert.deepEqual(
    s.results.map(r => r.name),
    ['One', 'Two'],
  );
  s.dispose();
});

test('those far behind you drive harder, those far ahead ease off, and neither is much: less near the flag, less after a few losses', async () => {
  const w = await world('pwani'),
    L = w.track.length;
  /** the car of the one rival, after ten seconds with you this far ahead (or behind) */
  const power = (away, { ease = 0, last = false, difficulty = 'haraka' } = {}) => {
    const s = race(w, { rivals: [{ carId: 'swala', style: 'zawadi', name: 'Z', driver: 'zawadi' }], skill: 0.8, difficulty, ease }),
      you = s.player,
      z = s.cars.find(c => !c.isPlayer);
    s.start();
    for (let t = 0; t < 4; t += 1 / 60) s.update(1 / 60, []);
    z.put(last ? L * 0.7 : 400, 0, 50, 0);
    s.lastLap = last;
    for (let t = 0; t < 10; t += 1 / 60) {
      you.put(z.s + away, 0, 50, z.lap + (z.s + away >= L ? 1 : 0));
      s.update(1 / 60, []);
    }
    const p = z.power;
    s.dispose();
    return p;
  };
  const beside = power(5),
    behind = power(300),
    ahead = power(-300);
  assert.ok(behind > beside * 1.04 && behind < beside * 1.18, `chasing ${behind.toFixed(3)}, side by side ${beside.toFixed(3)}`);
  assert.ok(ahead < beside * 0.96 && ahead > beside * 0.85, `waiting ${ahead.toFixed(3)}`);
  assert.ok(power(300, { last: true }) < behind - 0.03, 'the flag is near: what you have won is yours');
  assert.ok(power(300, { ease: 4 }) < beside * 1.01, 'nobody chases after four losses');
  assert.ok(power(300, { difficulty: 'pole' }) / power(5, { difficulty: 'pole' }) < 1.05, 'hardly anybody does on the gentle setting');
});

test('the rival keeps you company: in sight for most of the race, trading places, in a car that is never faster than it can be', async () => {
  for (const [id, you] of [
    ['pwani', { style: 'filler', skill: 0.9 }],
    ['jiji', { style: 'zawadi', skill: 1 }],
  ]) {
    const s = race(await world(id), {
        kind: 'duel',
        rivals: [{ carId: 'swala', style: 'zawadi', name: 'Z', driver: 'zawadi', champion: true }],
        skill: 0.8,
        difficulty: 'haraka',
      }),
      z = s.rival,
      p = s.player;
    autopilot(s, p, you);
    let n = 0,
      near = 0,
      swaps = 0,
      was = 0,
      top = 0,
      horns = 0;
    const off = bus.on('car:horn', e => {
      if (e.car === z) horns++;
    });
    run(s, {
      stop: x => {
        if (x.state === 'race' && x.time > 5) {
          const gap = z.progress - p.progress,
            side = Math.abs(gap) > 4 ? Math.sign(gap) : was;
          n++;
          if (Math.abs(gap) / Math.max(25, gap > 0 ? p.v : z.v) < 1.2) near++;
          if (was && side !== was) swaps++;
          was = side;
          top = Math.max(top, z.power);
        }
        return x.state === 'done';
      },
    });
    off();
    assert.ok(near / n > 0.6, `${id}: within 1.2 s for ${((near / n) * 100).toFixed(0)} % of the race`);
    assert.ok(swaps >= 1 && horns >= 1 && horns <= swaps, `${id}: ${swaps} passes, ${horns} greetings`);
    assert.ok(top <= 1, `${id}: ${top.toFixed(3)} of what the car can do`);
    s.dispose();
  }
});

test('near the flag the rival drives for themselves: whoever drove the better race wins it', async () => {
  const w = await world('pwani'),
    winner = async skill => {
      const s = race(w, {
        kind: 'duel',
        rivals: [{ carId: 'swala', style: 'zawadi', name: 'Z', driver: 'zawadi', champion: true }],
        skill,
        difficulty: 'haraka',
      });
      autopilot(s, s.player, { style: 'filler', skill: 0.9 });
      run(s);
      const won = s.results[0].you;
      s.dispose();
      return won;
    };
  assert.equal(await winner(0.6), true, 'a rival who is slower than you');
  assert.equal(await winner(1.05), false, 'and one who is faster');
});

test('one crash is one hit, however often the wall is touched while it lasts', async () => {
  const { s } = await going('pwani', {}),
    touch = () => bus.emit('car:wall', { car: s.player, force: 9, side: 1 });
  for (let i = 0; i < 5; i++) {
    touch();
    s.update(0.2);
  }
  assert.equal(s.player.stats.hits, 1, 'a second of scraping');
  s.update(1.5);
  touch();
  assert.equal(s.player.stats.hits, 2, 'and another crash later');
  s.dispose();
});

test('a wall that is touched after the flag takes no feather away', async () => {
  const { s, flag } = await going('pwani', {}),
    clean = { feathers: [{ type: 'clean', n: 0 }] },
    touch = () => bus.emit('car:wall', { car: s.player, force: 9, side: 1 });
  flag(s.player);
  touch();
  assert.deepEqual(judge(clean, s.player).feathers, [true]);
  s.dispose();
  const again = await going('pwani', {});
  bus.emit('car:wall', { car: again.s.player, force: 9, side: 1 });
  again.flag(again.s.player);
  assert.deepEqual(judge(clean, again.s.player).feathers, [false], 'before the flag it does');
  again.s.dispose();
});

test('after the duel with your own shadow the winner drives on by hand; the loser is driven home', async () => {
  for (const first of ['you', 'shadow']) {
    const { s, wait, flag } = await going('kilele', { kind: 'duel', rivals: rivals(1) }),
      you = s.player,
      other = s.cars.find(c => !c.isPlayer);
    s.keepDriving = true;
    flag(first === 'you' ? you : other);
    if (first === 'shadow') flag(you);
    assert.equal(!!you.auto, first === 'shadow', `${first} came first`);
    wait(4);
    if (first === 'shadow') assert.ok(you.v > 20 && Math.abs(you.d) < you.f.hw, `${you.v.toFixed(0)} m/s, ${you.d.toFixed(1)} m off the middle`);
    s.dispose();
  }
});

test('a car that is pushed over the line has crossed it, and pushed back it has not crossed it twice', async () => {
  const { s, L, wait } = await going('pwani', { laps: 5, rivals: rivals(1) }),
    you = s.player,
    other = s.cars.find(c => !c.isPlayer);
  const heard = listen(['race:lap'], () => {
    you.put(L - 0.05, 0, 0, 1);
    other.put(L - 4.2, 0, 30, 1);
    wait(0.1);
    assert.deepEqual([you.lap, you.s < 20], [2, true]);
    other.put(L / 2, 0, 0, 1);
    you.put(0.05, 0, 0, 2);
    s.shove(you, -0.2);
    assert.deepEqual([you.lap, you.s > L - 1], [1, true]);
    s.shove(you, 0.2);
  });
  assert.equal(heard['race:lap'].filter(e => e.car === you).length, 1);
  assert.equal(you.lap, 2);
  s.dispose();
});

test('a golden egg that the Sunbird finds gives it its whole time again', async () => {
  const { s, wait } = await going('pwani', {}),
    you = s.player;
  s.eggs = [{ s: 600, d: 0, t: 0 }];
  you.put(596, 0, 50, 0);
  Object.assign(you, { sunT: 1, sunLen: 5, warmth: 0.2 });
  wait(0.2);
  assert.ok(you.sunT > 4.5, `${you.sunT.toFixed(1)} s left`);
  s.dispose();
});

test('whoever takes the golden egg with the boost button down becomes the Sunbird there and then', async () => {
  const { s } = await going('pwani', {}),
    you = s.player,
    held = { steer: 0, gas: 1, brake: 0, drift: false, boost: true };
  s.eggs = [{ s: 600, d: 0, t: 0 }];
  you.put(575, 0, 50, 0);
  you.warmth = 0.6;
  for (let t = 0; t < 0.3; t += 1 / 60) s.update(1 / 60, [held]);
  assert.ok(you.boosting && !you.sunT, 'an ordinary boost up to there');
  for (let t = 0; t < 0.4; t += 1 / 60) s.update(1 / 60, [held]);
  assert.ok(you.sunT > 4, `warmth ${you.warmth.toFixed(2)}, and no Sunbird`);
  s.dispose();
});

test('driving backwards over the line does not count as a lap', async () => {
  const w = await world('pwani'),
    s = race(w, {});
  s.start();
  for (let t = 0; t < 4; t += 1 / 60) s.update(1 / 60, []);
  s.player.put(3, 0, 0, 0);
  const heard = listen(['race:lap'], () => {
    for (let i = 0; i < 6; i++) {
      s.player.put(4, 0, -10, s.player.lap);
      for (let t = 0; t < 1; t += 1 / 60) s.update(1 / 60, [{ steer: 0, gas: 0, brake: 1 }]);
      s.player.put(w.track.length - 4, 0, 10, s.player.lap);
      for (let t = 0; t < 1; t += 1 / 60) s.update(1 / 60, [{ steer: 0, gas: 1, brake: 0 }]);
    }
  });
  assert.equal(heard['race:lap'].length, 0);
  s.dispose();
});

test('last one out: the car in last place goes home until one is left', async () => {
  const { Elimination } = await import('../public/src/game/systems/elimination.js');
  const s = race(await world('ziwa'), { kind: 'elimination', laps: 9, rivals: rivals(7) });
  autopilot(s, s.player, { skill: 1.2, style: 'naserian' });
  s.add(new Elimination(fakeRace(s)));
  const heard = listen(['race:out', 'race:end', 'race:final-lap'], () => run(s, { limit: 200 }));
  assert.deepEqual(
    heard['race:out'].map(e => e.left),
    [7, 6, 5, 4, 3, 2, 1].slice(0, heard['race:out'].length),
  );
  assert.equal(heard['race:end'].length, 1);
  assert.equal(heard['race:final-lap'].length, 0, 'there is no last lap in this kind of race');
  const you = s.results.find(r => r.you);
  assert.ok(you.place === 1 || s.player.out, 'you either win or go home');
  s.dispose();
});

test('a time trial goes round for as long as you like and records every lap', async () => {
  const s = race(await world('nyika'), { kind: 'trial', laps: 99, solo: true });
  autopilot(s, s.player, { skill: 1 });
  const heard = listen(['race:lap', 'race:end'], () => run(s, { limit: 220 }));
  assert.ok(heard['race:lap'].length >= 3, `${heard['race:lap'].length} laps`);
  assert.equal(heard['race:end'].length, 0);
  assert.equal(heard['race:lap'][0].best, true, 'the first lap is the best so far');
  s.dispose();
});

test('just driving never ends, never says "final lap", and the shilingi come back', async () => {
  const s = race(await world('pwani'), { kind: 'stroll', laps: 2, solo: true });
  autopilot(s, s.player, { skill: 0.9 });
  const heard = listen(['race:end', 'race:finish', 'race:final-lap', 'race:lap'], () => run(s, { limit: 260 }));
  assert.ok(heard['race:lap'].length >= 3);
  assert.deepEqual([heard['race:end'].length, heard['race:finish'].length, heard['race:final-lap'].length], [0, 0, 0]);
  assert.ok(s.coins.every(c => c.t <= 25));
  s.dispose();
});

test('a car you have been told to leave behind is out of the running', async () => {
  const s = race(await world('pwani'), { rivals: rivals(3) });
  autopilot(s);
  run(s, { stop: x => x.time > 10 });
  const gone = s.cars.find(c => !c.isPlayer);
  gone.out = true;
  gone.retire = 2;
  for (let t = 0; t < 4; t += 1 / 60) s.update(1 / 60);
  assert.ok(gone.hidden && !s.order.includes(gone));
  assert.deepEqual(
    s.order.map(c => c.place),
    [1, 2, 3],
  );
  s.dispose();
});

test('your own car does not vanish when you are out: it rolls to a stop at the side of the road', async () => {
  const { s, wait } = await going('pwani', { rivals: rivals(3) }),
    you = s.player;
  you.put(600, 0, 60, 0);
  Object.assign(you, { out: true, retire: 2.6 });
  wait(8);
  assert.ok(!you.hidden && Math.abs(you.v) < 1 && Math.abs(you.d) < you.f.wr, `${you.v.toFixed(1)} m/s, ${you.d.toFixed(1)} m off the middle`);
  const at = you.s;
  wait(2);
  assert.ok(Math.abs(you.s - at) < 0.5, 'and stays there');
  s.dispose();
});

test('two players share one race', async () => {
  const s = race(await world('pwani'), {
    kind: 'versus',
    players: [
      { carId: 'farasi', name: 'One' },
      { carId: 'swala', name: 'Two' },
    ],
    rivals: rivals(2),
  });
  s.players.forEach((p, i) => autopilot(s, p, { seed: i + 60 }));
  let after;
  const heard = listen(['race:finish', 'race:end'], () => {
    run(s);
    after = s.players.map(p => p.finished);
  });
  assert.deepEqual(after, [true, true], 'the race waits for both');
  assert.equal(heard['race:end'].length, 1);
  s.dispose();
});
