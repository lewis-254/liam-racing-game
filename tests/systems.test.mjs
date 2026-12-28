// The special rules that sit on top of a race: where each of them is awake, what it gives and takes, and that it ends when the race does.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { bus } from '../public/src/core/bus.js';
import Lightning from '../public/src/game/systems/lightning.js';
import Bass from '../public/src/game/systems/bass.js';
import Geysers from '../public/src/game/systems/geyser.js';
import Shadow from '../public/src/game/systems/shadow.js';
import Storm from '../public/src/game/systems/storm.js';
import Sunrise from '../public/src/game/systems/sunrise.js';
import Climb from '../public/src/game/systems/climb.js';
import Sofa from '../public/src/game/systems/sofa.js';
import { Elimination } from '../public/src/game/systems/elimination.js';
import { makeSystems } from '../public/src/game/systems/index.js';
import { freeConfig } from '../public/src/game/goals.js';
import { Driver } from '../public/src/race/ai.js';
import { eventCfg, place, SAVE } from './support/live.mjs';
import { race, rivals, run } from './support/drive.mjs';

/** A race under way, with everything a rule may ask of it. said and radio collect what the player is told. */
async function under(cfg, Rule) {
  const w = await place(cfg),
    s = race(w, cfg),
    said = [],
    radio = [];
  const r = {
    session: s,
    track: w.track,
    world: { ...w, group: new THREE.Group() },
    cfg,
    app: {},
    settings: {},
    extra: {},
    phase: 'race',
    fxs: [{ hit: 0, flash: 0 }],
    cams: [{ hit() {} }],
    views: [{ fx: {} }],
    huds: [{ say: t => said.push(t) }],
    radio: k => radio.push(k),
    mine: c => s.players.indexOf(c),
    fail: why => {
      r.extra.failed = why;
    },
    freeze() {},
    slowmo() {},
  };
  const rule = Rule && s.add(new Rule(r));
  run(s, { stop: x => x.state === 'race' });
  return {
    s,
    r,
    rule,
    said,
    radio,
    you: s.player,
    wait: (t, press) => {
      for (let i = 0; i < t * 60; i++) s.update(1 / 60, press ? [press] : []);
    },
    end: () => {
      s.dispose();
    },
  };
}

test('lightning: "Missed you" is only said, and only counted, when the whole wave has missed', async () => {
  for (const [name, order, praise] of [
    ['the first one hits', [0, 6], 0],
    ['the last one hits', [6, 0], 0],
    ['both miss', [6, 6], 1],
  ]) {
    const { you, rule, said, wait, end } = await under({ world: 'moto', kind: 'duel', rivals: rivals(1) }, Lightning);
    you.put(300, 0, 0, 0);
    rule.t = 99;
    order.forEach((d, i) => {
      rule.list[i] = { on: true, wave: 1, t: 0.05 + i * 0.2, s: 300, d };
    });
    wait(0.5);
    assert.equal(you.stats.dodges, praise, name);
    assert.equal(said.filter(t => t === 'Missed you').length, praise, name);
    end();
  }
});

test('nothing is left lying on the road when the race is over', async () => {
  const bolt = await under({ world: 'moto', kind: 'duel', rivals: rivals(1) }, Lightning);
  bolt.rule.list[0] = { on: true, wave: 1, t: 1, s: 300, d: 0 };
  bolt.s.end();
  bolt.wait(0.1);
  assert.ok(
    bolt.rule.list.every(m => !m.on),
    'a circle of lightning still waits',
  );
  bolt.end();

  const bass = await under({ world: 'jiji', kind: 'duel', rivals: rivals(1) }, Bass);
  Object.assign(bass.rule, { state: 'run', t: 3, s: 400, v: 10, rel: 50 });
  bass.s.end();
  bass.wait(0.6);
  bass.rule.frame(1 / 60);
  assert.ok(!bass.rule.mesh.visible, 'the wall of bass still stands');
  bass.end();

  const steam = await under({ world: 'ziwa', kind: 'race' }, Geysers);
  steam.rule.vents.forEach((v, i) => {
    v.state = i % 2 ? 'warn' : 'blow';
    v.f = 1;
  });
  steam.s.end();
  steam.wait(0.1);
  assert.ok(
    steam.rule.vents.every(v => v.state === 'rest' && v.f === 0),
    'a geyser still blows',
  );
  steam.end();

  const cold = await under(
    { world: 'kilele', kind: 'duel', rivals: [{ carId: 'kivuli', style: 'kivuli', driver: 'kivuli', name: 'Kivuli' }] },
    Shadow,
  );
  cold.you.put(600, 0, 40, 0);
  cold.s.cars.find(c => !c.isPlayer).put(612, 0, 40, 0);
  cold.wait(0.05);
  assert.ok(cold.rule.pull > 0.5);
  cold.s.end();
  cold.wait(0.05);
  assert.equal(cold.rule.pull, 0, 'Kivuli still draws the heat out of the egg');
  cold.end();

  const dust = await under({ world: 'nyika', kind: 'storm', rivals: rivals(1) }, Storm);
  dust.you.put(600, 0, 40, 0);
  dust.s.cars.find(c => !c.isPlayer).put(660, 0, 40, 0);
  Object.assign(dust.rule, { front: 400, bt: 0 });
  dust.wait(0.05);
  const barrel = dust.rule.barrels.find(b => !b.gone),
    y = barrel.y;
  dust.s.end();
  dust.wait(0.25);
  assert.notEqual(barrel.y, y, 'a barrel hangs in the air');
  dust.end();
});

test('the vents of Ziwa and Moto are awake in every kind of race but the one against the clock', async () => {
  const awake = async cfg => {
    const w = await place(cfg),
      s = race(w, cfg),
      list = await makeSystems({
        session: s,
        track: w.track,
        world: { ...w, group: new THREE.Group() },
        cfg,
        app: {},
        huds: [],
        fxs: [{}],
        cams: [],
        settings: {},
        extra: {},
        radio() {},
      });
    const n = list.filter(x => x instanceof Geysers).length;
    for (const x of list) x.dispose?.();
    s.dispose();
    return n;
  };
  const quiet = console.warn;
  console.warn = () => {}; // the parcels want a screen
  for (const world of ['ziwa', 'moto', 'pwani'])
    for (const kind of ['quick', 'versus', 'stroll', 'trial']) {
      const cfg = freeConfig(kind, { world }, { ...SAVE, ghost: { get: () => null } });
      assert.equal(await awake(cfg), world !== 'pwani' && kind !== 'trial' ? 1 : 0, `${kind} on ${world}`);
    }
  for (const id of ['ziwa-1', 'ziwa-2', 'moto-1', 'moto-2']) assert.equal(await awake(eventCfg(id)), 1, id);
  console.warn = quiet;
});

test('the feathers for time in the air are there for whoever goes looking for jumps and steam', async () => {
  for (const id of ['nyika-1', 'moto-1']) {
    const cfg = eventCfg(id, { rivals: [] }),
      want = cfg.event.feathers.find(f => f.type === 'air').s,
      w = await place(cfg);
    let best = 0;
    for (const seed of [9, 23, 31]) {
      if (best >= want) break;
      const s = race(w, { ...cfg, seed }),
        you = s.player,
        r = {
          session: s,
          track: w.track,
          world: { ...w, group: new THREE.Group() },
          cfg,
          app: {},
          huds: [],
          fxs: [{}],
          cams: [],
          settings: {},
          extra: {},
          radio() {},
          mine: () => 0,
        };
      for (const x of await makeSystems(r)) s.add(x);
      const seek = [...w.track.ramps.map(q => [q, 130]), ...w.track.vents.map(q => [q, 90])];
      const line = Object.assign(Object.create(w.line), {
        d: at => {
          for (const [q, far] of seek) {
            const g = w.track.gap(at, q.s);
            if (g < far && g > -10) return q.d;
          }
          return w.line.d(at);
        },
      });
      you.auto = true;
      s.drivers.push(new Driver(you, line, { style: 'zawadi', skill: 0.9, seed }));
      run(s, { limit: 240 });
      best = Math.max(best, (you.sheet || you.stats).air);
      s.dispose();
    }
    assert.ok(best >= want, `${id} asks for ${want} s, the best of three tries was ${best.toFixed(1)}`);
  }
});

test('last one out: only Naserian says "You and me, then", and only if she is still there', async () => {
  for (const here of [true, false]) {
    const field = [{ carId: 'heroe', style: 'naserian', driver: 'naserian', name: 'Naserian' }, ...rivals(2)];
    const { s, you, radio, wait, end } = await under({ world: 'ziwa', kind: 'elimination', every: 2, rivals: field }, Elimination),
      her = s.cars.find(c => c.driver === 'naserian');
    s.cars.forEach((c, i) => c.put(1000 - i * 60, 0, 0, 0)); // she is first of the three, and you are in front of them all
    you.put(1500, 0, 0, 0);
    if (!here) her.put(400, 0, 0, 0);
    for (const c of s.cars) c.frozen = true;
    wait(11);
    assert.equal(s.order.filter(c => !c.out).length, 2);
    assert.equal(radio.filter(k => k === 'two-left').length, here ? 1 : 0, here ? 'she is there' : 'she has gone home');
    end();
  }
});

test('last one out: on the start line it tells the rule, not that somebody is last, and the clock waits for the start', () => {
  const S = { time: 0, order: [{}, {}, {}], player: { place: 3 } },
    race = { cfg: { every: 22 }, session: S },
    e = new Elimination(race),
    at = t => {
      S.time = t;
      const o = { timer: null };
      e.hud(o, race);
      return o;
    };
  assert.equal(at(0).objective, 'Last car out every 22 seconds');
  assert.equal(at(1).timer, null, 'the number would lie on "Twende"');
  assert.ok(at(4).timer > 20);
  assert.match(at(7).objective, /You are last/);
  S.player.place = 1;
  assert.equal(at(7).objective, '3 cars left');
});

test('the sun comes up over the summit in every kind of race, also in those without an end', async () => {
  for (const kind of ['quick', 'trial', 'stroll']) {
    const { r, rule, you, wait, end } = await under(freeConfig(kind, { world: 'kilele', variant: 'sunrise' }, SAVE), Sunrise);
    let seen = 0;
    r.app.stage = {
      setAtmosphere() {
        seen++;
      },
    };
    for (let part = 0; part < 3; part += 0.3) {
      you.put((part % 1) * r.track.length, 0, 0, Math.floor(part));
      wait(0.02);
      rule.frame();
    }
    assert.equal(seen, r.world.v.stages.length, kind);
    end();
  }
});

test('the storm drives everybody in front of it, Baraka most of all', async () => {
  const { s, you, rule, wait, end } = await under({ world: 'nyika', kind: 'storm', rivals: rivals(2) }, Storm),
    other = s.cars.find(c => !c.isPlayer);
  you.put(700, 0, 40, 0);
  other.put(600, 0, 40, 0);
  let used = 0;
  const step = other.step.bind(other);
  other.step = dt => {
    used = other.power;
    step(dt);
  }; // what counts is what the car is driven with
  const power = front => {
    rule.front = front;
    wait(0.1);
    return used;
  };
  const calm = power(200),
    driven = power(580);
  assert.ok(driven > calm * 1.08, `${driven.toFixed(3)} with the dust on its back, ${calm.toFixed(3)} without`);
  end();
});

test('a fire by the road burns as thickly at 30 pictures a second as at 144', async () => {
  const { r, rule, you, end } = await under(eventCfg('kilele-1'), Climb);
  let made = 0;
  r.app.fx = {
    spawn() {
      made++;
    },
    lamp() {},
    burst() {},
  };
  you.put(rule.fires[0].s - 30, 0, 0, 0);
  you.pose(0);
  const inTenSeconds = fps => {
    made = 0;
    for (let i = 0; i < fps * 10; i++) rule.frame(1 / fps, r);
    return made;
  };
  const meant = inTenSeconds(60),
    slow = inTenSeconds(30),
    quick = inTenSeconds(144);
  assert.ok(meant > 200, `only ${meant} flames and embers in ten seconds`);
  for (const [n, fps] of [
    [slow, 30],
    [quick, 144],
  ])
    assert.ok(Math.abs(n / meant - 1) < 0.15, `${n} at ${fps} pictures a second, ${meant} at 60`);
  end();
});

test('lightning never closes the whole road: there is always a way round, on the roomy side, and the gentle setting sends one circle at a time', async () => {
  for (const difficulty of ['pole', 'haraka', 'moto']) {
    const { s, you, rule, end } = await under({ world: 'moto', kind: 'duel', rivals: rivals(1), difficulty }, Lightning);
    let most = 0;
    for (let i = 0; i < 60; i++) {
      for (const m of rule.list) m.on = false;
      you.put(200 + i * 53, ((i % 7) - 3) * 2, 55, 0);
      rule.call(s, you);
      const wave = rule.list.filter(m => m.on),
        hw = you.f.hw - 1;
      most = Math.max(most, wave.length);
      let free = 0,
        widest = 0;
      for (let d = -hw; d <= hw; d += 0.25) {
        if (wave.every(m => Math.abs(m.d - d) > 3.3 + 0.5)) {
          free += 0.25;
          widest = Math.max(widest, free);
        } else free = 0;
      }
      assert.ok(
        widest >= 3,
        `${difficulty}, wave ${rule.wave}: ${widest.toFixed(1)} m of road left, circles at ${wave.map(m => m.d.toFixed(1)).join(', ')}`,
      );
    }
    assert.equal(most, { pole: 1, haraka: 2, moto: 3 }[difficulty], difficulty);
    end();
  }
});

test('the wall of bass reaches you however far away Achieng is', async () => {
  for (const apart of [60, 700, -700]) {
    const { r, you, rule, s, wait, end } = await under({ world: 'jiji', kind: 'duel', rivals: rivals(1) }, Bass),
      her = s.cars.find(c => !c.isPlayer);
    for (const c of s.cars) c.frozen = true;
    you.put(1500, 0, 0, 0);
    her.put(1500 + apart, 0, 0, 0);
    rule.t = 0;
    wait(1.3);
    assert.equal(rule.state, 'run', `${apart} m apart`);
    const gap = r.track.gap(you.s, rule.s);
    assert.ok(Math.sign(gap) === Math.sign(apart) && Math.abs(gap) <= 160, `${apart} m apart: the wall starts ${gap.toFixed(0)} m away`);
    end();
  }
});

test('two on a sofa: the one behind gets a little help, and nobody waits for ever once the first is home', async () => {
  const two = () =>
    under(
      {
        world: 'pwani',
        kind: 'versus',
        laps: 1,
        players: [
          { carId: 'farasi', name: 'Asha' },
          { carId: 'swala', name: 'Juma' },
        ],
        rivals: [],
      },
      Sofa,
    );
  const g = await two(),
    [a, b] = g.s.players;
  a.lap = b.lap = 0;
  a.s = 700;
  b.s = 100;
  g.wait(0.1);
  assert.equal(a.power, 1);
  assert.ok(b.power > 1.03 && b.power <= 1.04, `help for the one behind: ${b.power}`);
  bus.emit('race:finish', { car: a, place: 1, time: 60 });
  assert.ok(g.said.length === 0 || g.said.includes('Asha is home'));
  a.finished = true;
  a.finishTime = 60;
  a.place = 1;
  b.place = 2;
  g.wait(40);
  assert.equal(g.s.state, 'race', 'the second one gets a fair time');
  assert.equal(b.power, 1);
  g.wait(40);
  assert.notEqual(g.s.state, 'race', 'and then it is over');
  const extra = {};
  g.rule.result(extra);
  g.rule.result(extra);
  assert.deepEqual([extra.wins, extra.ahead], [[2, 0], 'Asha']);
  g.r.huds = [];
  const film = {};
  g.rule.result(film);
  assert.deepEqual([film, g.r.cfg.wins], [{}, [2, 0]], 'a film of the race counts nothing');
  g.end();
});
