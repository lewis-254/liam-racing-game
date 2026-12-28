// The road above the summit. The race is won, and there is a car off the road with its lights on. What if you stop, what if you leave,
// and when is it written down? Kilele's road and the rules are real; the cars are empty boxes, and the dialogue is over at once.
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { disk } from './support/page.mjs';
import { eventCfg, place } from './support/live.mjs';

const THREE = await import('three');
const { Game } = await import('../public/src/game.js');
const { Race } = await import('../public/src/game/race.js');
const { Session } = await import('../public/src/race/session.js');
const { Track } = await import('../public/src/track/track.js');
const { summit, ledge, unfinished } = await import('../public/src/game/summit.js');
const { save } = await import('../public/src/core/save.js');
const { ui } = await import('../public/src/ui/ui.js');

const nothing = () =>
  new Proxy(
    {},
    {
      get: (t, k) => t[k] ?? (() => null),
      set: (t, k, v) => {
        t[k] = v;
        return true;
      },
    },
  );
const box = sim => ({ sim, update() {}, model: { root: new THREE.Object3D(), egg: null, set() {} } });
let game, race, said, screens, brake, out, choice;

beforeEach(async () => {
  disk.clear();
  said = [];
  screens = [];
  brake = false;
  const cfg = eventCfg('kilele-2'),
    world = await place(cfg),
    session = new Session(world, cfg),
    me = session.player,
    road = Track.frame();
  Object.assign(ui, {
    wipe: async () => {},
    unwipe() {},
    hud: () => ({ visible() {}, say: t => said.push(t) }),
    go: async (id, p) => {
      screens.push(id === 'scene' ? p.id : id);
      return id === 'pause' ? { type: choice } : { type: 'done' };
    },
  });
  race = Object.assign(Object.create(Race.prototype), {
    cfg,
    world,
    session,
    track: world.track,
    cars: session.cars.map(box),
    systems: [],
    huds: [],
    views: [{ fx: {} }],
    extra: {},
    tape: { mark() {} },
    director: { load() {}, stop() {}, fire: on => said.push(on) },
    layout() {},
    pause(on) {
      this.paused = on;
    },
    update(dt) {
      if (this.paused) return;
      const f = world.track.at(me.s + 5 + me.v * 0.4, road);
      session.update(dt, [
        {
          steer: Math.max(-1, Math.min(1, f.kh * 60 - me.d * 0.1 - me.phi * 3)),
          gas: brake ? 0 : 1,
          brake: brake ? 1 : 0,
          drift: false,
          boost: false,
        },
      ]);
    },
  });
  session.start();
  session.finish(me);
  me.put(world.track.sAt(world.def.ledge.at) - 60, 0, 0, 0);
  game = Object.assign(new Game(null, null), {
    world,
    race,
    showBackdrop: async () => {
      screens.push('backdrop');
    },
  });
  game.app = {
    ui,
    audio: { ...nothing(), music: nothing(), play() {}, duck() {} },
    input: {},
    stage: { scene: new THREE.Scene(), views: [], setAtmosphere() {} },
    fx: null,
    game,
  };
  out = { won: true, feathers: [true, false, false], extra: race.extra };
});

/** Let the evening go on until `end` settles. onFrame may do something meanwhile. */
async function play(end, onFrame = () => {}) {
  let over = false;
  end.then(
    () => {
      over = true;
    },
    () => {
      over = true;
    },
  );
  for (let i = 0; !over && i < 60 * 400; i++) {
    onFrame(i / 60);
    game.mode?.update(1 / 60);
    await null;
    if (i % 50 === 0) await new Promise(r => setTimeout(r));
  }
  assert.ok(over, `still going, after ${screens}`);
  return end;
}

test('who stops sees it all, and has the result written down before it begins', async () => {
  const log = [];
  brake = true;
  const back = await play(summit(game, race, out, null, () => log.push([...out.feathers], [...screens])));
  assert.deepEqual(log, [[true, false, true], []]);
  assert.deepEqual(screens, ['kilele-2:stop', 'kilele-2:pulled', 'kilele-2:hatch', 'kilele-2:after', 'backdrop']);
  assert.ok(back.told && !back.left);
  assert.equal(game.mode, null);
});

test('who drives past is told on the way, and nothing else happens', async () => {
  let done = false;
  summit(game, race, out).then(() => {
    done = true;
  });
  for (let i = 0; i < 60 * 30; i++) {
    game.mode.update(1 / 60);
    await null;
  }
  assert.equal(done, false);
  assert.deepEqual(said.slice(0, 3), ['finish', 'lights:1', 'drove-on:1']);
  assert.deepEqual(screens, []);
});

test('the pause menu works up there: go on, or leave with the win', async () => {
  choice = 'resume';
  let written = 0;
  const end = summit(game, race, out, null, () => {
    written++;
  });
  await play(end, t => {
    if (t === 1) game.pause();
    if (t === 2) {
      assert.equal(race.paused, false);
      assert.deepEqual(screens, ['pause']);
      choice = 'quit';
      game.pause();
    }
  });
  assert.equal(out.left, 'quit');
  assert.equal(out.feathers[2], false);
  assert.equal(written, 0);
  assert.deepEqual([game.leave, game.mode], [null, null]);
  assert.deepEqual(screens, ['pause', 'pause', 'backdrop']);
});

test('while the game is paused nobody stops for the lights', async () => {
  race.session.player.put(race.track.sAt(race.world.def.ledge.at), 0, 0, 0);
  let done = false;
  summit(game, race, out).then(() => {
    done = true;
  });
  race.pause(true);
  for (let i = 0; i < 200; i++) {
    game.mode.update(1 / 60);
    await null;
  }
  assert.equal(done, false);
  assert.deepEqual(screens, []);
});

/** The same evening, a day later: the summit is won and written down, and the driver comes back by way of 'Continue'. */
function comeBack() {
  save.load();
  save.data.events['kilele-2'] = { done: true, best: 200, place: 1, feathers: [true, false, false] };
  const made = [],
    prepare = Race.prototype.prepare;
  Race.prototype.prepare = async function () {
    made.push(this);
    race.extra = this.extra;
    Object.setPrototypeOf(this, race); // the road, the cars and the brake of the race above, with nothing of the real one to build
    return this;
  };
  Object.assign(game, { load: async () => game.world, relight() {}, weather() {} });
  game.app.save = save;
  return {
    made,
    undo: () => {
      Race.prototype.prepare = prepare;
    },
  };
}

test('who won and left comes back to the free road, not to the race, and stopping there ends the story', async () => {
  const { made, undo } = comeBack(),
    coins = save.data.coins;
  try {
    assert.equal(unfinished(save), true);
    brake = true;
    const back = await play(ledge(game));
    assert.deepEqual(back, { stopped: true });
    assert.equal(made.length, 1);
    assert.equal(said[0], 'back', 'nobody cheers for a race that was not driven');
    assert.ok(!said.includes('finish'));
    assert.deepEqual(screens, ['kilele-2:stop', 'kilele-2:pulled', 'kilele-2:hatch', 'kilele-2:after', 'backdrop']);
    assert.deepEqual(save.event('kilele-2').feathers, [true, false, true]);
    assert.equal(save.data.coins, coins + 100);
    assert.equal(unfinished(save), false);
  } finally {
    undo();
  }
});

test('who leaves that road again has lost nothing, and it is still waiting', async () => {
  const { undo } = comeBack(),
    coins = save.data.coins;
  try {
    choice = 'quit';
    const back = await play(ledge(game), t => {
      if (t === 1) game.pause();
    });
    assert.deepEqual(back, { left: 'quit' });
    assert.deepEqual(screens, ['pause', 'backdrop']);
    assert.equal(save.data.coins, coins);
    assert.equal(unfinished(save), true);
  } finally {
    undo();
  }
});

test('the story is unfinished only between the win and the stop', () => {
  save.load();
  assert.equal(unfinished(save), false);
  save.data.events['kilele-2'] = { done: false, best: null, place: null, feathers: [false, false, false] };
  assert.equal(unfinished(save), false);
  save.data.events['kilele-2'] = { done: true, best: 200, place: 1, feathers: [true, true, true] };
  assert.equal(unfinished(save), false);
});

test('the win is written down before the free road begins, and stopping adds only what stopping is worth', async () => {
  const { audio } = await import('../public/src/audio/audio.js'),
    { SPECS } = await import('../public/src/car/specs.js');
  Object.assign(audio, { music: nothing(), play() {}, duck() {} });
  const me = race.session.player,
    stats = { coins: 4, sunbirds: 0, drifts: [0, 0, 0, 0] },
    quiet = console.warn;
  Object.assign(game, { load: async () => game.world, film: () => null });
  race.hideHud = () => {};
  game.drive = async () => {
    game.race = race;
    session().start();
    return {
      type: 'over',
      out: {
        ...out,
        won: true,
        place: 1,
        time: 200,
        stats,
        car: { finished: true, place: 1, progress: 9000, stats },
        results: [],
        feathers: [true, false, false],
      },
    };
  };
  const session = () => race.session;
  console.warn = () => {}; // no stage here for the bird to hatch on
  try {
    save.load();
    for (const e of ['pwani-1']) save.event(e);
    save.data.coins = 0;
    let atFlag = null,
      shown = null;
    const go = ui.go;
    ui.go = async (id, p) => {
      if (id === 'results') {
        shown = p;
        return { type: 'next' };
      }
      return go(id, p);
    };
    await play(game.event('kilele-2', { straight: true }), t => {
      if (!atFlag && race.mode2 === 'free') {
        atFlag = structuredClone(save.data);
        assert.ok(me);
        brake = true;
      }
    });
    assert.ok(atFlag, 'the free road was reached');
    assert.deepEqual(atFlag.events['kilele-2'], { done: true, best: 200, place: 1, feathers: [true, false, false], losses: 0 });
    assert.equal(atFlag.coins, 120 + 160 + 4 * 5 + 100, 'a win, first place, the shilingi of the road and one feather');
    assert.equal(save.data.coins, atFlag.coins + 100);
    assert.deepEqual(save.event('kilele-2').feathers, [true, false, true]);
    assert.deepEqual(shown.fresh, [true, false, true]);
    assert.equal(shown.coins, save.data.coins, 'the results count all of it');
    assert.equal(save.data.stats.races, 1);
    assert.ok(shown.unlock.every(c => SPECS[c]));
  } finally {
    console.warn = quiet;
  }
});
