// The first half minute of the game: the old picture, the egg, and the first drive on a real road. prologue.js itself runs here, with Pwani's
// real road and the real rules; the car has no body and the page is a stand-in. Every frame is fed by hand, so the clock on the wall counts for nothing.
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { disk, happen } from './support/page.mjs';
import { world as road } from './support/drive.mjs';

const { Race } = await import('../public/src/game/race.js');
const { Session } = await import('../public/src/race/session.js');
const { prologue } = await import('../public/src/game/prologue.js');
const { save } = await import('../public/src/core/save.js');
const { bus } = await import('../public/src/core/bus.js');

// elements that keep their style, and a body that remembers what was laid over the page
const make = document.createElement;
let cover, game, said, birds, press, steer, now, told, flew, walls;
document.createElement = (...a) => Object.assign(make(...a), { style: {} });
document.body = {
  style: {},
  append(el) {
    cover = el;
  },
};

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
// a race without pictures: the session is real, and it is fed what the player holds, as the real one does
Object.assign(Race.prototype, {
  async prepare() {
    this.session = new Session(this.world, this.cfg);
    return Object.assign(this, {
      huds: [
        {
          visible() {},
          say: t => {
            said.push(t);
            told = now;
          },
        },
      ],
      cams: [{ cam: {} }],
      fxs: [{}],
      tape: { mark() {} },
      director: { fire: on => said.push(on) },
    });
  },
  update(dt) {
    const mine = game.app.input.enabled;
    this.session.update(dt, [{ steer: mine ? steer() : 0, gas: 1, brake: 0, drift: false, boost: mine && press() }]);
  },
  layout() {},
  dispose() {},
});

const fresh = async () => {
  disk.clear();
  save.load();
  said = [];
  birds = walls = now = 0;
  told = flew = null;
  press = () => false;
  steer = () => 0;
  const world = await road('pwani');
  game = {
    world: null,
    mode: null,
    async load() {
      this.world = world;
    },
    clear() {
      this.mode = null;
    },
  };
  game.app = {
    game,
    save,
    ui: { wipe: async () => {}, unwipe: async () => {}, titleCard() {} },
    audio: Object.assign(nothing(), { music: nothing() }),
    stage: { canvas: { style: {} } },
    input: { enabled: false },
  };
};
beforeEach(fresh);
bus.on('car:sunbird', e => {
  if (e.on) {
    birds++;
    flew ??= now;
  }
});
bus.on('car:wall', () => walls++);

/** Feed frames until `until()` or the end of the prologue. Says whether it got there. */
async function frames(end, until = () => false, seconds = 90) {
  let over = false;
  end.then(() => {
    over = true;
  });
  for (let i = 0; !over && !until() && i < seconds * 60; i++) {
    game.mode?.update(1 / 60);
    now += 1 / 60;
    await null;
    if (i % 30 === 0) await new Promise(r => setImmediate(r));
  }
  return over || until();
}

test('nobody finds the boost: after nine seconds the game spreads the wings itself, and then the cloth comes down', async () => {
  const end = prologue(game, { fast: true });
  assert.ok(await frames(end), `still going after ${said}`);
  assert.deepEqual(said, ['open', 'sea', 'yours', 'The egg is full. Press boost']);
  assert.equal(birds, 1);
  assert.equal(game.app.input.enabled, false);
});

test('a player who presses the egg flies at once, and only once', async () => {
  const end = prologue(game, { fast: true });
  press = () => said.includes('The egg is full. Press boost');
  assert.ok(await frames(end));
  assert.equal(birds, 1);
  assert.ok(flew - told < 0.1, `the wings came ${(flew - told).toFixed(1)} s after the game asked for the button`);
});

test('the car that drives itself through the opening touches no wall, whichever lane the old game ended in', async () => {
  const lanes = [];
  for (const keys of [[], ['ArrowLeft', 'ArrowLeft', 'ArrowLeft'], ['ArrowRight', 'ArrowRight', 'ArrowRight']]) {
    await fresh();
    const end = prologue(game, { fast: true });
    assert.ok(await frames(end, () => game.mode));
    for (const code of keys) happen('keydown', { code });
    assert.ok(await frames(end, () => game.race.session.player.auto));
    lanes.push(Math.round(game.race.session.player.d));
    assert.ok(await frames(end, () => game.app.input.enabled));
    assert.equal(walls, 0, `from ${lanes.at(-1)} m off the middle`);
    assert.equal(game.race.session.player.warmth, 1);
    await frames(end);
  }
  assert.equal(new Set(lanes).size, 3, `these were meant to be three lanes: ${lanes}`);
});

test('a first drive into the wall does not cost the golden moment: when the game says the egg is full, it is', async () => {
  const end = prologue(game, { fast: true });
  steer = () => -1;
  press = () => said.includes('The egg is full. Press boost');
  assert.ok(await frames(end, () => birds));
  assert.ok(walls > 0, 'this driver was meant to meet a wall');
  assert.ok(flew - told < 0.1, `the wings came ${(flew - told).toFixed(1)} s after the game asked for the button`);
  await frames(end);
  assert.equal(birds, 1);
});

test('who presses the golden egg before being asked flies then, and is not asked afterwards', async () => {
  const end = prologue(game, { fast: true });
  press = () => true;
  assert.ok(await frames(end));
  assert.deepEqual(said, ['open', 'sea', 'yours']);
  assert.equal(birds, 1);
});

test('when the car is yours, the old picture no longer lies between the thumbs and the controls', async () => {
  const end = prologue(game, { fast: true });
  assert.ok(await frames(end, () => game.app.input.enabled));
  assert.equal(cover.style.pointerEvents, 'none');
  await frames(end);
});

test('a tab that is hidden for a while misses nothing of the first drive', async () => {
  const end = prologue(game, { fast: true });
  assert.ok(await frames(end, () => game.race?.session.player.auto)); // the picture has broken open and the car flies
  await new Promise(r => setTimeout(r, 1700)); // no frames: nobody is looking
  assert.deepEqual(said, []);
  assert.ok(await frames(end));
});

test('Bibi speaks of the sea while it is still beside the road, and the name of the game comes with the wings', async () => {
  const end = prologue(game, { fast: true });
  game.app.ui.titleCard = () => {
    said.push('title');
  };
  assert.ok(await frames(end, () => game.app.input.enabled));
  assert.deepEqual(said.slice(0, 2), ['open', 'sea'], 'both are said while the car still drives itself');
  const road = game.world.track,
    car = game.race.session.player;
  assert.ok(car.s < road.sAt(7.5), 'the car is the player\u2019s before the fort gate');
  assert.ok(await frames(end));
  assert.deepEqual(said, ['open', 'sea', 'yours', 'The egg is full. Press boost', 'title']);
  assert.equal(game.race?.director?.muted ?? false, false);
});

test('the old game says how to move, runs nobody over before they have moved, and brings the egg to whoever does nothing', async () => {
  const { Retro } = await import('../public/src/game/retro.js');
  const play = (seconds, r, each = () => {}) => {
    for (let i = 0; i < seconds * 60 && !r.caught; i++) {
      r.update(1 / 60);
      each(r);
    }
  };
  for (let i = 0; i < 20; i++) {
    const r = new Retro({ getContext: () => nothing() }),
      heard = [];
    r.onSound = n => heard.push(n);
    play(6, r);
    assert.equal(r.tell, 1, 'the words stay until somebody has moved');
    assert.ok(!heard.includes('crash'), 'nobody has touched anything, and nothing has hit them');
    r.dropEgg();
    play(4, r);
    assert.ok(r.caught, 'the first egg comes straight down their own lane');
  }
  const r = new Retro({ getContext: () => nothing() });
  play(1, r);
  r.move(1);
  play(0.5, r);
  assert.equal(r.tell, 1, 'two and a half seconds at the least');
  play(2, r);
  assert.equal(r.tell, 0, 'and then out of the way');
  r.dropEgg();
  assert.notEqual(Math.round(r.egg.x), Math.round(r.player.x), 'whoever has moved goes and gets it');
});
