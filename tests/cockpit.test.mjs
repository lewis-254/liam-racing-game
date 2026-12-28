// What you see and feel from the driver's seat: the cameras, the display, and the foot that automatic gas keeps on the pedal.
import test from 'node:test';
import assert from 'node:assert/strict';
import { happen } from './support/page.mjs';
import { race, rivals, run, world } from './support/drive.mjs';

const { bus } = await import('../public/src/core/bus.js');
const { Input } = await import('../public/src/core/input.js');
const { Track } = await import('../public/src/track/track.js');
const { ChaseCam } = await import('../public/src/game/camera.js');
const { Race } = await import('../public/src/game/race.js');

/** Drive one car with one camera on it. each(car, cam) after every frame. */
async function film(id, { s, d = 0, v, view = 'chase', hz = 60, seconds, gas = 1 }, each) {
  const S = race(await world(id), {}),
    c = S.player,
    cam = new ChaseCam(1.6);
  run(S, { stop: x => x.state === 'race' });
  c.put(s, d, v);
  cam.view = view;
  cam.snap(c);
  const off = bus.on('car:land', e => cam.land?.(e.impact)); // as the race does it
  for (let t = 0; t < seconds; t += 1 / hz) {
    S.update(1 / hz, [{ steer: 0, gas, brake: 0 }]);
    cam.update(c, 1 / hz);
    each(c, cam);
  }
  off();
  S.dispose();
}

test('the camera dips after a landing by the same amount on every screen', async () => {
  const { track } = await world('moto'),
    ramp = track.ramps[0],
    dips = [];
  for (const hz of [30, 60, 75, 144]) {
    let low = 0;
    await film('moto', { s: ramp.s - 60, d: ramp.d, v: 60, hz, seconds: 3.5 }, (c, cam) => {
      low = Math.min(low, cam.dip.x);
    });
    dips.push(low);
  }
  const text = dips.map(x => x.toFixed(3)).join(', ');
  assert.ok(Math.max(...dips) < -0.02, `no dip at all: ${text}`);
  assert.ok(Math.min(...dips) / Math.max(...dips) < 1.35, `30, 60, 75 and 144 pictures a second: ${text}`);
});

test('a fall is watched from above the road, whatever view you drive in', async () => {
  const road = Track.frame();
  for (const view of ['chase', 'far', 'bonnet']) {
    let low = 99,
      deep = 0;
    await film('pwani', { s: 2500, v: 30, view, gas: 0.3, seconds: 4 }, (c, cam) => {
      if (!c.falling) return;
      deep = Math.min(deep, c.y);
      low = Math.min(low, cam.cam.position.y - c.track.at(c.s - 6, road).p.y);
    });
    assert.ok(deep < -5, `${view}: the car did not fall`);
    assert.ok(low > 0.8, `${view}: the camera went down with it, to ${low.toFixed(1)} m`);
  }
});

test('from high above, a tunnel has no roof; from everywhere else it does', async () => {
  const { track } = await world('kilele');
  const over = async (s, view) => {
    let q;
    await film('kilele', { s, v: 40, view, seconds: 1 }, (c, cam) => {
      q = { near: cam.cam.near, high: cam.cam.position.y - c.pos.y };
    });
    return q;
  };
  assert.ok(track.has('tunnel', 1640) && !track.has('tunnel', 700));
  const inside = await over(1600, 'classic');
  assert.ok(inside.high - inside.near > 3 && inside.high - inside.near < 8, `cut ${(inside.high - inside.near).toFixed(1)} m above the car`);
  assert.equal((await over(660, 'classic')).near, 0.25);
  await film('kilele', { s: 1600, v: 40, view: 'classic', seconds: 1 }, (c, cam) => {
    if (cam.cam.near > 30) cam.view = 'chase';
    else if (cam.view === 'chase') assert.equal(cam.cam.near, 0.25);
  });
});

test('from high above, the car stays in the picture all the way round a loop and through a roll', async () => {
  const { track } = await world('nyota');
  for (const [from, to] of [
    [420, 780],
    [2100, 2560],
  ]) {
    let turned = 0,
      behind = null,
      lost = null;
    await film('nyota', { s: from, v: 62, view: 'classic', seconds: 9 }, (c, cam) => {
      if (c.s < from || c.s > to) return;
      turned = Math.min(turned, c.up.y);
      cam.cam.updateMatrixWorld();
      const over = cam.cam.position.clone().sub(c.pos).dot(c.up),
        at = c.pos.clone().project(cam.cam);
      if (over < 15) behind ??= `at ${c.s.toFixed(0)} m the camera is ${over.toFixed(0)} m over the road's own surface`;
      if (Math.abs(at.x) > 0.9 || Math.abs(at.y) > 0.9 || at.z > 1)
        lost ??= `at ${c.s.toFixed(0)} m the car is at ${at.x.toFixed(1)}, ${at.y.toFixed(1)} of the picture`;
    });
    assert.ok(track.has('mag', from + 60) && turned < -0.9, `the road does not turn over between ${from} and ${to}`);
    assert.equal(behind, null);
    assert.equal(lost, null);
  }
});

test('automatic gas waits for the lights with a light foot; your own foot always counts', () => {
  const input = new Input(),
    gas = () => input.read(0, 1 / 60).gas;
  input.lights = true;
  assert.equal(gas(), 0.4);
  happen('keydown', { code: 'ArrowUp' });
  assert.equal(gas(), 1);
  happen('keyup', { code: 'ArrowUp' });
  input.lights = false;
  assert.equal(gas(), 1);
  input.autoGas = false;
  assert.equal(gas(), 0);
  Object.assign(input, { autoGas: true, last: 'touch', touch: { steer: 0 }, lights: true });
  assert.equal(gas(), 0.4, 'on a phone');
  input.lights = false;
  assert.equal(gas(), 1, 'on a phone');
});

/** A race with real rules and a pretend screen. told[i]: what player i's display was asked to say. */
async function seat(cfg, save = null) {
  const w = await world('pwani'),
    S = race(w, cfg),
    told = S.players.map(() => []),
    over = S.players.map(() => 0),
    r = Object.create(Race.prototype);
  w.track.outline();
  Object.assign(r, {
    app: { save },
    cfg: { world: 'pwani', kind: 'race', ...cfg, players: S.cfg.players },
    session: S,
    track: w.track,
    world: w,
    systems: [],
    extra: {},
    settings: {},
    offs: [],
    cars: [],
    phase: 'race',
    time: 9,
    states: S.players.map(() => ({ map: S.cars.map(() => ({})) })),
    huds: S.players.map((p, i) => ({
      say: (text, o) => told[i].push([text, o?.kind]),
      update() {},
      finish() {
        over[i]++;
      },
    })),
    fxs: S.players.map(() => ({ hit: 0, flash: 0 })),
    cams: S.players.map(() => new ChaseCam(1)),
    director: { fire() {}, chatter() {}, count() {} },
    rec: { start() {}, take: time => ({ time, step: 6, n: Math.floor(S.track.length / 6), t: [0, time], d: [0, 0], v: [1, 1] }) },
  });
  r.listen();
  run(S, { stop: x => x.state === 'race' });
  return {
    r,
    S,
    told,
    over,
    end: () => {
      r.offs.forEach(f => f());
      S.dispose();
    },
  };
}
const TWO = {
  kind: 'versus',
  players: [
    { carId: 'farasi', name: 'One' },
    { carId: 'swala', name: 'Two' },
  ],
};

test('two players: each display speaks of its own car', async () => {
  const { r, S, told, over, end } = await seat({ ...TWO, laps: 3 }),
    [one, two] = S.players;
  for (const [back, ahead] of [
    [one, two],
    [two, one],
  ]) {
    Object.assign(back, { psi: Math.PI, v: 20 });
    Object.assign(ahead, { psi: 0, v: 20 });
    for (let t = 0; t < 1.2; t += 1 / 60) r.display(1 / 60);
    assert.deepEqual(
      r.states.map(o => o.wrongWay),
      S.players.map(p => p === back),
      `${back.name} drives the wrong way`,
    );
  }
  told.forEach(l => {
    l.length = 0;
  });
  bus.emit('race:lap', { car: two, lap: 2, time: 60 });
  assert.deepEqual(told, [[], [['Final lap', 'big']]]);
  r.phase = 'after';
  for (let i = 0; i < 5; i++) r.display(1 / 60);
  assert.deepEqual(over, [1, 1], 'both see where they came, once');
  end();
});

test('"Wrong way" is for a car that points back down the road, not for one that backs away from a wall', async () => {
  const { r, S, end } = await seat({ laps: 3 }),
    me = S.player;
  let fastest = 0,
    shown = 0;
  for (let t = 0; t < 5; t += 1 / 60) {
    S.update(1 / 60, [{ steer: 0, gas: 0, brake: 1 }]);
    r.display(1 / 60);
    fastest = Math.min(fastest, me.v);
    if (r.states[0].wrongWay) shown++;
  }
  assert.ok(fastest < -6, `backing up at ${-fastest.toFixed(1)} m/s`);
  assert.equal(shown, 0, 'told off for reversing');
  end();
});

test('a best lap is shown in gold, and only a best lap', async () => {
  const laps = {},
    save = {
      data: { trials: {}, settings: {} },
      commit() {},
      ghost: {
        get: k => laps[k],
        set: (k, v) => {
          laps[k] = v;
        },
      },
    };
  const drive = async (lap, times) => {
    const { r, S, told, end } = await seat({ kind: 'trial', laps: 99, lap }, save);
    r.loadGhost = () => {};
    times.forEach((time, i) => bus.emit('race:lap', { car: S.player, lap: i + 1, time }));
    end();
    return told[0].map(([text, kind]) => `${text} ${kind}`);
  };
  assert.deepEqual(await drive(null, [62, 63, 61]), ['1:02.00 gold', '1:03.00 good', '1:01.00 gold']);
  assert.deepEqual(await drive(null, [61.5, 60.5]), ['1:01.50 good', '1:00.50 gold'], 'the best of yesterday still stands');
  for (const k in laps) laps[k].length += 40;
  assert.deepEqual(await drive(null, [64]), ['1:04.00 gold'], 'but not on a road that has been built anew');
  assert.deepEqual(
    await drive({ name: 'Zawadi', rec: { time: 58 } }, [59, 57, 56]),
    ['0:59.00 good', 'You beat Zawadi gold', '0:57.00 good', '0:56.00 gold'],
    'against somebody else\u2019s lap, theirs is the one to beat',
  );
});

test('a lost race is over for the driver too; only the winner of the last duel keeps the wheel', async () => {
  for (const place of [1, 2]) {
    const { r, S, end } = await seat({ kind: 'duel', rivals: rivals(1) });
    r.keep = true;
    S.player.place = place;
    r.ended({});
    assert.equal(!!r.keep, place === 1);
    end();
  }
});

test('a car that is out is heard for as long as it rolls to a stop, and a car that has gone is not', async () => {
  const { CarView } = await import('../public/src/game/carview.js');
  const heard = sim => {
    let running = false;
    const view = Object.assign(Object.create(CarView.prototype), {
      sim: { carId: 'farasi', ...sim },
      engine: null,
      audio: {
        engine: () => ({
          update() {
            running = true;
          },
          stop() {
            running = false;
          },
        }),
      },
    });
    view.sound(1 / 60, null);
    return running;
  };
  assert.ok(heard({}), 'a car in the race');
  assert.ok(heard({ out: true, retire: 2.6 }), 'just knocked out, pulling over');
  assert.ok(heard({ out: true, retire: 1 / 120, isPlayer: true }), 'your own car, standing at the side of the road');
  assert.ok(!heard({ out: true, retire: 0, hidden: true }), 'gone home');
  assert.ok(!heard({ out: true, retire: 0 }), 'the car off the road above the summit');
});

test('two players: a crash, a Sunbird or a flag of one does not stop the clock under the other', async () => {
  for (const two of [false, true]) {
    const { r, S, end } = await seat(two ? { ...TWO, laps: 3 } : {}),
      last = S.players[S.players.length - 1];
    Object.assign(r, { split: two, stopT: 0, slowTo: 1 });
    bus.emit('car:wall', { car: last, force: 14, side: 1 });
    bus.emit('car:sunbird', { car: last, on: true });
    assert.equal(r.stopT > 0, !two, 'the picture holds its breath for a hard hit, when there is one picture');
    if (two) {
      S.finish(S.players[0]);
      assert.equal(r.slowTo, 1, 'the first one home, and the other still racing');
    }
    S.finish(last);
    assert.equal(r.slowTo, 0.28, 'slow motion for the last one over the line');
    end();
  }
});

test('two players at night: each half of the screen is drawn with the headlamp on its own car', async () => {
  globalThis.FontFace ||= class {
    load() {
      return Promise.resolve(this);
    }
  };
  const THREE = await import('three'),
    w = await world('pwani'),
    at = new THREE.Vector3();
  const stage = { scene: new THREE.Scene(), views: [], focus: new THREE.Vector3(), setReflection() {}, setAtmosphere() {} };
  const night = { ...w, id: 'pwani', group: new THREE.Group(), update() {}, v: { ...Object.values(w.def.variants)[0], lights: 1 } };
  const r = new Race({ stage, fx: null, audio: null, ui: null, save: null, input: null }, night, { world: 'pwani', ...TWO, laps: 1, ai: [] });
  await r.prepare();
  const [one, two] = r.session.players,
    lamp = p => at.setFromMatrixPosition(r.lamp.matrixWorld).distanceTo(p.pos),
    spot = p => at.setFromMatrixPosition(r.lamp.target.matrixWorld).distanceTo(p.pos);
  two.put(one.s + 200, 1, 30, 0);
  r.phase = 'race';
  r.update(1 / 60);
  stage.scene.updateMatrixWorld(); // the stage does this once a frame, before the first picture
  for (const [i, v] of r.views.entries()) {
    const mine = r.session.players[i];
    v.ready(i);
    assert.ok(
      lamp(mine) < 3 && spot(mine) < 30,
      `picture ${i + 1}: the lamp is ${lamp(mine).toFixed(0)} m from its car and shines ${spot(mine).toFixed(0)} m from it`,
    );
    v.done(i);
    assert.ok(lamp(one) < 3, 'between pictures it is back where the mirror and photo mode expect it');
  }
  r.dispose();
});
