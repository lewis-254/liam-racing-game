// What comes after what, and what is written down on the way. This is the real Game: only the screens are answered from a list, and nobody drives.
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { disk, happen } from './support/page.mjs';

const { Game } = await import('../public/src/game.js');
const { Race } = await import('../public/src/game/race.js');
const { save } = await import('../public/src/core/save.js');
const { online } = await import('../public/src/core/online.js');
const { audio } = await import('../public/src/audio/audio.js');
const { ui } = await import('../public/src/ui/ui.js');
const { SPECS } = await import('../public/src/car/specs.js');
const { EVENTS } = await import('../public/src/story/campaign.js');

let seen, answers, races, posted, game;

Object.assign(audio, { music: { play() {}, stop() {}, duck() {}, prepare() {} }, duck() {}, pause() {}, volumes() {}, play() {} });
Object.assign(ui, {
  wipe: async () => {},
  unwipe: async () => {},
  go: async (id, p) => {
    const a = id === 'story' ? { type: 'done' } : answers.shift();
    seen.push(id === 'story' ? 'story:' + p.id : id);
    if (id === 'results') seen.last = p;
    if (typeof a === 'function') return a(p);
    assert.ok(a, `the game asks for an answer on "${id}" after ${seen.join(', ')}`);
    return { type: a };
  },
});
online.submit = (board, { value }) => {
  posted.push([board, value]);
};

/** What a race leaves behind. how: { won, place, two: the place of the second player, score, newBest, coins } */
function outcome({ won = false, place = won ? 1 : 5, two = 9, score, newBest = null, coins = 0 } = {}) {
  const stats = { coins, sunbirds: 0, drifts: [0, 0, 0, 0] },
    first = Math.min(place, two) === 1;
  return {
    won,
    place,
    extra: { score },
    newBest,
    stats,
    time: 90,
    best: 45,
    results: [{ name: 'the winner', you: first }],
    feathers: won ? [true, true, false] : [false, false, false],
    car: { finished: true, place, progress: 5000, stats },
  };
}
// races that are over as soon as they have begun. pause: the player stops first, and answers what the menu asks
Object.assign(Race.prototype, {
  async prepare() {
    const how = (this.how = races.shift() || {});
    seen.push('race');
    seen.cfgs.push({ ...this.cfg });
    seen.light.push(game.world?.sky);
    return Object.assign(this, {
      huds: [],
      tape: { length: 0 },
      systems: [how],
      extra: {},
      newBest: how.newBest,
      session: { player: { stats: { coins: how.coins || 0 } } },
    });
  },
  waitShot() {},
  async intro() {
    seen.push('flyover');
  },
  run() {
    this.phase = 'race';
    if (this.how.newBest) save.data.trials[this.cfg.world] = { best: this.how.newBest, car: 'farasi' }; // as the real race does when the lap ends
    if (this.how.sunrise) game.world.sky = 'day';
    return new Promise(over => {
      this.retire = () => over(this.outcome());
      if (this.how.pause) setTimeout(() => game.pause());
      else this.retire();
    });
  },
  outcome() {
    return outcome(this.how);
  },
  pause() {},
  hideHud() {},
  dispose() {},
});

/** A player who has won these events, with one feather in each, or as many as told. */
const won = (n, feathers = [true, false, false]) => {
  for (const e of EVENTS.slice(0, n)) {
    save.data.events[e.id] = { done: true, best: 90, place: 1, feathers: [...feathers] };
  }
};

beforeEach(async () => {
  disk.clear();
  save.load();
  save.data.seen.prologue = true;
  answers = [];
  races = [];
  posted = [];
  seen = Object.assign([], { cfgs: [], light: [], last: null });
  game = new Game(null, null);
  game.stage = { refreshEnvironment() {} };
  game.fx = { weather() {} };
  game.input = { players: 1 };
  game.app = { ui, audio, save, game, stage: game.stage, fx: game.fx, input: game.input };
  game.showBackdrop = async () => {
    seen.push('backdrop');
    game.clear();
  };
  game.load = async (id, variant) => {
    game.clear();
    if (game.world?.id === id && game.world.variant === variant) return game.world;
    seen.push(`load ${id}`);
    game.world = {
      id,
      variant,
      sky: 'as built',
      group: {},
      v: id === 'kilele' && variant === 'sunrise' ? { stages: [{}] } : {},
      light() {
        this.sky = 'as built';
      },
    };
    return game.world;
  };
  await game.load('pwani', 'morning');
  seen.length = 0;
});

const quick = { kind: 'quick', world: 'pwani', players: [{ carId: 'farasi' }] };

test('"Try again" goes straight back to the grid: the flyover is for the first time', async () => {
  races = [{}, { pause: true }, {}, { won: true }];
  answers = ['retry', 'restart', 'retry', 'next'];
  await game.event('pwani-1', { straight: true });
  assert.equal(seen.filter(s => s === 'race').length, 4);
  assert.equal(seen.filter(s => s === 'flyover').length, 1);
  seen.length = 0;
  races = [{}, {}];
  answers = ['retry', 'map'];
  await game.rounds('quick', quick);
  assert.equal(seen.join(', '), 'race, flyover, results, race, results');
});

test('every loss makes the next try a little easier, and a gentler setting counts from the next start', async () => {
  races = [{}, {}, { pause: true }, { won: true }];
  answers = [
    'retry',
    'retry',
    () => {
      save.data.difficulty = 'pole';
      return { type: 'restart' };
    },
    'next',
  ];
  await game.event('pwani-1', { straight: true });
  const skill = seen.cfgs.map(c => +(seen.cfgs[0].skill - c.skill).toFixed(3));
  assert.deepEqual(skill, [0, 0.05, 0.1, 0.1]);
  assert.deepEqual(
    seen.cfgs.map(c => c.difficulty),
    ['haraka', 'haraka', 'haraka', 'pole'],
  );
});

test('the story is told once, before the first try, and never for an event that has been won', async () => {
  races = [{}, {}, { won: true }, {}];
  answers = ['retry', 'map', 'next', 'map'];
  await game.event('pwani-1', { straight: true });
  assert.equal(seen.slice(0, 3).join(', '), 'race, story:pwani-1, flyover', 'over the road it is about');
  await game.event('pwani-1', { straight: true });
  await game.event('pwani-1', { straight: true });
  assert.equal(seen.filter(s => s === 'story:pwani-1').length, 1);
  seen.length = 0;
  won(2);
  races = [{}];
  answers = ['map'];
  await game.event('pwani-2', { straight: true });
  assert.ok(!seen.some(s => s.startsWith('story')), seen.join(', '));
});

test('win, drive it again, lose, go to the map: the win counts, and the credits are not missed', async () => {
  races = [{ won: true }, {}];
  answers = ['retry', 'map'];
  await game.event('pwani-1', { straight: true });
  assert.equal(save.event('pwani-1').done, true);
  won(EVENTS.length - 1);
  seen.length = 0;
  races = [{ won: true }, {}];
  answers = ['retry', 'map', 'back'];
  await game.event('nyota-1', { straight: true });
  assert.equal(seen.filter(s => s === 'credits').length, 1);
});

test('the names of the people who made it come after the last race, even if it is driven again first', async () => {
  won(EVENTS.length - 1);
  races = [{ won: true }, { won: true }, { won: true }];
  answers = ['retry', 'next', 'back', 'next']; // 'back' is from the credits
  await game.event('nyota-1', { straight: true });
  assert.equal(seen.filter(s => s === 'credits').length, 1);
  await game.event('nyota-1', { straight: true });
  assert.equal(seen.filter(s => s === 'credits').length, 1);
});

test('a race into the sunrise always starts in the dark', async () => {
  races = [{ sunrise: true }, { sunrise: true, pause: true }, { sunrise: true }];
  answers = ['retry', 'restart', 'map'];
  await game.load('kilele', 'sunrise');
  await game.rounds('quick', { ...quick, world: 'kilele', variant: 'sunrise' });
  assert.deepEqual(seen.light, ['as built', 'as built', 'as built']);
});

test('a run of Endless Dash counts, whether it ends, is left or is started again', async () => {
  const run = score => ({ pause: true, score, coins: 3 });
  save.data.coins = 0;
  races = [run(4000), run(5000), run(3000)];
  answers = ['restart', 'quit', 'retry', 'restart', 'map'];
  races.push({ score: 100 });
  await game.rounds('dash', { ...quick, kind: 'dash', world: 'jiji' });
  assert.equal(save.data.dash.best, 5000);
  assert.equal(save.data.coins, 45);
  assert.deepEqual(posted, [
    ['dash', 4000],
    ['dash', 5000],
    ['dash', 100],
  ]);
});

test("Endless Dash ends with the winner's music only after your longest run", async () => {
  const played = [],
    music = audio.music.play;
  audio.music.play = id => {
    played.push(id);
  };
  save.data.dash.best = 5000;
  races = [
    { place: 1, score: 3000 },
    { place: 1, score: 6000 },
  ]; // the only car on the road is always first
  answers = ['retry', 'map'];
  await game.rounds('dash', { ...quick, kind: 'dash', world: 'jiji' });
  audio.music.play = music;
  assert.deepEqual(
    played.filter(id => id !== 'jiji'),
    ['lose', 'win'],
  );
  assert.equal(seen.last.record, true);
});

test('a best lap reaches the board when the player starts again, too', async () => {
  races = [{ pause: true, newBest: 61.5 }, { newBest: 60.25 }];
  answers = ['restart', 'map'];
  await game.rounds('trial', { ...quick, kind: 'trial' });
  assert.deepEqual(posted, [
    ['trial:pwani', 61.5],
    ['trial:pwani', 60.25],
  ]);
});

test('a best that was driven without a connection reaches the board with the next trial', async () => {
  save.data.trials.pwani = { best: 58.5, car: 'swala' };
  races = [{}];
  answers = ['map'];
  await game.rounds('trial', { ...quick, kind: 'trial' });
  assert.deepEqual(posted, [['trial:pwani', 58.5]]);
});

test('a race that was left halfway pays nothing', async () => {
  save.data.coins = 0;
  races = [
    { pause: true, coins: 9 },
    { pause: true, coins: 9 },
  ];
  answers = ['restart', 'quit'];
  await game.rounds('quick', quick);
  assert.equal(save.data.coins, 0);
});

test('just driving: what you picked up is yours, however you leave', async () => {
  save.data.coins = 0;
  races = [
    { pause: true, coins: 2 },
    { pause: true, coins: 1 },
  ];
  answers = ['restart', 'quit'];
  await game.rounds('stroll', { ...quick, kind: 'stroll' });
  assert.equal(save.data.coins, 15);
});

test('two players: whoever wins is the winner', async () => {
  for (const [place, two] of [
    [1, 2],
    [2, 1],
    [4, 3],
  ]) {
    races = [{ place, two }];
    answers = ['map'];
    await game.rounds('versus', { ...quick, kind: 'versus' });
    assert.equal(seen.last.won, Math.min(place, two) === 1, `${place} and ${two}`);
  }
});

test('every car that opens is announced: by an event, or by the feathers', () => {
  const at = Object.fromEntries(
    Object.entries(SPECS)
      .filter(([, s]) => s.unlock?.feathers)
      .map(([id, s]) => [id, s.unlock.feathers]),
  );
  assert.deepEqual(at, { kifaru: 8, yai: 30 });
  won(7); // seven feathers, and two more to come
  const got = game.bank(EVENTS[7], outcome({ won: true }));
  assert.ok(got.unlock.includes('kifaru'), `only ${got.unlock}`);
  assert.deepEqual(game.bank(EVENTS[7], outcome({ won: true })).unlock, []);
});

test('what is changed in the pause menu counts at once: softer flashes, miles, comments, a calmer camera, the steering', () => {
  let told = 0;
  game.race = {
    cams: [{ shake: 1 }],
    huds: [
      {
        units() {
          told++;
        },
      },
    ],
    director: { subtitles: true },
  };
  Object.assign(save.data.settings, { quality: 'high', reducedFlashes: true, subtitles: false, shake: 0, steering: 1.5 });
  game.settings();
  assert.equal(game.input.keen, 1.5);
  assert.deepEqual([game.stage.reducedFlashes, game.race.director.subtitles, game.race.cams[0].shake, told], [true, false, 0, 1]);
  game.race = null;
  save.data.settings.steering = undefined; // a game saved before there was such a setting
  game.settings();
  assert.equal(game.input.keen, 1);
});

test('coming back from the first Turbo Dash, the menu is there again', async () => {
  answers = ['classic'];
  let back = false;
  const menu = game.menu().then(() => {
    back = true;
  });
  await new Promise(r => setTimeout(r, 20));
  assert.equal(back, false);
  happen('pageshow', { persisted: true }); // the browser kept the page as it was
  await menu;
});

test('a world that does not load can be asked for again, and giving up on it ends at the menu with nothing lost', async () => {
  save.data.coins = 700;
  const asked = [],
    says = ['retry', 'retry', 'leave'],
    screen = {
      set() {},
      async done() {
        asked.push('done');
      },
      async fail({ leave }) {
        assert.equal(leave, true);
        asked.push('fail');
        return says.shift();
      },
    };
  game.load = Game.prototype.load;
  game.online = async () => false; // the site is out of reach as well, so a new page would be no better
  game.world = null;
  game.input.players = 2;
  answers = [() => screen];
  const quiet = console.warn;
  console.warn = () => {};
  try {
    await game.home(() => game.load('atlantis', 'morning', { title: 'Nowhere' }));
  } finally {
    console.warn = quiet;
  }
  assert.deepEqual(asked, ['fail', 'fail', 'fail', 'done']);
  assert.equal(game.input.players, 1);
  assert.equal(save.data.coins, 700);
  await assert.rejects(
    game.home(async () => {
      throw new Error('a real fault');
    }),
    /a real fault/,
  );
});

test('the road into the stars stays shut until the egg has hatched above the summit', () => {
  won(EVENTS.length - 1, [true, true, false]);
  assert.equal(save.open('nyota-1'), false);
  assert.equal(save.hasWorld('nyota'), false);
  save.data.events['kilele-2'].feathers[2] = true;
  assert.equal(save.open('nyota-1'), true);
});
