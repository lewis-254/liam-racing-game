// The saved game: what a returning player keeps, and what opens when.
import test from 'node:test';
import assert from 'node:assert/strict';

const disk = new Map(),
  heard = {};
globalThis.localStorage = { getItem: k => disk.get(k) ?? null, setItem: (k, v) => disk.set(k, String(v)), removeItem: k => disk.delete(k) };
globalThis.addEventListener = (name, run) => {
  (heard[name] ||= []).push(run);
};
const { save } = await import('../public/src/core/save.js');
const { save: other } = await import('../public/src/core/save.js?the-same-game-in-a-second-tab');
const { EVENTS } = await import('../public/src/story/campaign.js');
const { SPECS } = await import('../public/src/car/specs.js');

const fresh = (old = {}) => {
  disk.clear();
  for (const k in old) disk.set(k, old[k]);
  save.isNew = true;
  save.load();
};
const finish = (id, feathers = [true, false, false]) => {
  save.data.events[id] = { done: true, best: 90, place: 1, feathers };
};

test('a player from the first game keeps their nickname and paint', () => {
  fresh({ turboNickname: 'Speedy', turboCarColor: '#00aaff' });
  assert.equal(save.data.name, 'Speedy');
  assert.equal(save.data.cars.farasi.paint, '#00aaff');
  assert.equal(save.isNew, true);
});

test('what you do is there when you come back', () => {
  fresh();
  save.data.coins = 480;
  finish('pwani-1', [true, true, false]);
  assert.equal(save.commit(), true);
  save.data = null;
  save.load();
  assert.equal(save.data.coins, 480);
  assert.equal(save.feathers(), 2);
  assert.equal(save.isNew, false);
});

test('a save from an older version gains the new settings without losing its own', () => {
  fresh({ 'sunbird.save.v1': JSON.stringify({ v: 1, coins: 50, settings: { music: 0.2 } }) });
  assert.equal(save.data.coins, 50);
  assert.equal(save.data.settings.music, 0.2);
  assert.equal(save.data.settings.sfx, 0.9);
  assert.equal(save.data.car, 'farasi');
});

test('a damaged save starts a new game instead of breaking', () => {
  for (const bad of ['{not json', 'null', '[]', '"x"', '7']) {
    fresh({ 'sunbird.save.v1': bad });
    assert.equal(save.data.car, 'farasi', bad);
    assert.equal(save.data.settings.music, 0.7, bad);
  }
});

test('the game still runs where nothing can be stored', () => {
  const real = globalThis.localStorage;
  globalThis.localStorage = {
    getItem() {
      throw new Error('blocked');
    },
    setItem() {
      throw new Error('blocked');
    },
  };
  save.load();
  assert.equal(save.commit(), false);
  assert.equal(save.data.car, 'farasi');
  globalThis.localStorage = real;
});

test('events open one after another, and each world with its first', () => {
  fresh();
  assert.deepEqual(
    EVENTS.filter(e => save.open(e.id)).map(e => e.id),
    ['pwani-1'],
  );
  assert.equal(save.current().id, 'pwani-1');
  assert.ok(save.hasWorld('pwani') && !save.hasWorld('nyika'));
  finish('pwani-1');
  finish('pwani-2');
  assert.equal(save.current().id, 'nyika-1');
  assert.ok(save.hasWorld('nyika') && !save.hasWorld('jiji'));
});

test('every car can be earned, and the story alone opens all but the two hidden ones', () => {
  fresh();
  assert.deepEqual(
    Object.keys(SPECS).filter(id => save.hasCar(id)),
    ['farasi'],
  );
  for (const e of EVENTS) finish(e.id, [false, false, false]);
  assert.deepEqual(
    Object.keys(SPECS).filter(id => !save.hasCar(id)),
    ['kifaru', 'yai'],
  );
  for (const e of EVENTS) finish(e.id, [true, true, true]);
  assert.deepEqual(
    Object.keys(SPECS).filter(id => !save.hasCar(id)),
    [],
  );
  assert.equal(save.current().id, EVENTS.at(-1).id);
});

test('starting again keeps your settings', () => {
  fresh();
  save.data.settings.music = 0.1;
  save.data.coins = 900;
  finish('pwani-1');
  save.reset();
  assert.deepEqual([save.data.settings.music, save.data.coins, save.feathers()], [0.1, 0, 0]);
});

test('a save with something impossible in it keeps the rest and mends the hole', () => {
  fresh({ 'sunbird.save.v1': JSON.stringify({ coins: 70, name: 12, settings: null, events: 5, stats: [], cars: { farasi: { up: null } } }) });
  assert.equal(save.data.coins, 70);
  assert.equal(save.driver, 'Liam');
  assert.equal(save.data.settings.music, 0.7);
  assert.equal(save.feathers(), 0);
  assert.equal(save.data.stats.races, 0);
  assert.equal(save.car('farasi').up.engine, 0);
});

test('where nothing can be stored, a best lap is still remembered until the game is closed', () => {
  const real = globalThis.localStorage;
  globalThis.localStorage = {
    getItem() {
      throw new Error('blocked');
    },
    setItem() {
      throw new Error('blocked');
    },
    removeItem() {
      throw new Error('blocked');
    },
  };
  save.load();
  assert.equal(save.ghost.get('pwani.best'), null);
  save.ghost.set('pwani.best', { time: 61 });
  assert.equal(save.ghost.get('pwani.best')?.time, 61);
  save.reset();
  assert.equal(save.ghost.get('pwani.best'), null);
  globalThis.localStorage = real;
});

// ── the same game open in two tabs ───────────────────────────────────────────
/** Both tabs have just opened the same saved game. */
const both = () => {
  fresh();
  finish('pwani-1');
  save.data.coins = 300;
  save.commit();
  save.load();
  other.load();
};
const told = () => {
  for (const hear of heard.storage || []) hear({ key: 'sunbird.save.v1' });
};

test('two tabs: the older one does not wipe out what was won in the newer one', () => {
  both();
  other.data.events['pwani-2'] = { done: true, best: 80, place: 1, feathers: [true, true, false] };
  other.data.coins += 1150;
  other.commit();
  save.data.settings.music = 0.3; // the first tab was asleep and has heard nothing. Somebody only moves a slider in it
  save.commit();
  other.load();
  assert.deepEqual([other.data.coins, other.event('pwani-2').done, other.feathers(), other.data.settings.music], [1450, true, 3, 0.3]);
});

test('two tabs: what is earned in both is all there', () => {
  both();
  other.data.coins += 200;
  other.data.stats.races += 2;
  other.data.events['pwani-1'].feathers[1] = true;
  other.commit();
  save.data.coins += 50;
  save.data.stats.races += 1;
  save.data.events['pwani-1'].feathers[2] = true;
  save.commit();
  assert.deepEqual([save.data.coins, save.data.stats.races, save.event('pwani-1').feathers], [550, 3, [true, true, true]]);
});

test('two tabs: a car that was only looked at here keeps what the other tab did to it', () => {
  both();
  save.car('swala'); // looking at a car makes an empty entry for it
  Object.assign(other.car('swala'), { paint: '#12B5AE', up: { engine: 2, grip: 0, boost: 0 } });
  other.commit();
  save.data.settings.music = 0.3;
  save.commit();
  assert.deepEqual([save.car('swala').paint, save.car('swala').up.engine], ['#12B5AE', 2]);
});

test('two tabs: each hears at once what the other writes, also that the rally was erased', () => {
  both();
  const settings = save.data.settings;
  other.data.coins = 900;
  other.data.settings.units = 'mph';
  other.commit();
  told();
  assert.deepEqual([save.data.coins, settings.units], [900, 'mph']);
  other.reset();
  told();
  assert.deepEqual([save.data.coins, save.feathers(), save.event('pwani-1').done], [0, 0, false]);
});
