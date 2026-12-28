// The real screens, opened with the real ui.go and worked with keys, a gamepad, the mouse and a finger. Nothing is drawn: see support/screens.mjs.
import test, { afterEach, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { clock, device, disk, El, fire, gamepad, here, key, labelled, pass, point, press, push, tap } from './support/screens.mjs';

const { ui } = await import('../public/src/ui/ui.js');
const { save } = await import('../public/src/core/save.js');
const { bus } = await import('../public/src/core/bus.js');
const { EVENTS } = await import('../public/src/story/campaign.js');
const { SPECS } = await import('../public/src/car/specs.js');
const { WORLDS } = await import('../public/src/world/info.js');
const { CAR_INFO } = await import('../public/src/car/models/index.js');

let heard = [],
  spoken = [];
const sound = {
  unlock() {},
  play: name => {
    heard.push(name);
  },
  voice: (who, text) => {
    spoken.push(text);
    return { duration: text.length * 0.03, stop() {} };
  },
};
for (const name of ['ui:back', 'ui:move', 'ui:select']) bus.on(name, () => heard.push(name));

const root = new El('div');
document.body.append(root);
save.load();
ui.init(root, { save, audio: sound, cars: CAR_INFO });

/** Open a screen and look at it for a moment. Its answer lands in .said */
async function open(id, params, ms = 600) {
  const o = { said: null };
  ui.go(id, params).then(a => {
    o.said = a;
  });
  await pass(ms);
  o.el = root.querySelector(`.s-${id}`);
  return o;
}
/** The mouse or a thumb is what was used last. (Keys count from the moment a screen is open.) */
const using = async kind => {
  point(root, 'pointerdown', kind);
  await pass(4);
};
const everything = () => {
  for (const e of EVENTS) save.data.events[e.id] = { done: true, best: 90, place: 1, feathers: [true, true, true] };
};

beforeEach(async () => {
  disk.clear();
  save.load();
  Object.assign(device, { calm: false, coarse: false, pad: null });
  await using('mouse');
  heard = [];
  spoken = [];
});
afterEach(async () => {
  ui.close();
  await pass(700);
});

test('one screen straight after another: the gamepad is still looked at once a frame', async () => {
  for (let i = 0; i < 5; i++) {
    await open('settings', {}, 100);
    ui.close();
    ui.go('settings');
    await pass(40);
    ui.close();
  }
  await open('settings');
  assert.equal(clock.frames, 1);
});

test('back from the shelf, the garage still knows where you were', async () => {
  const garage = await open('garage');
  const shelf = labelled(garage.el, 'Shelf');
  shelf.focus();
  await press('Enter');
  await pass(600);
  assert.equal(ui.open, 'shelf');
  await press('Escape');
  await pass(400);
  assert.equal(ui.open, 'garage');
  assert.ok(here() === shelf, `the mark is on ${here().tagName} ${here().className}`);
});

test('another car in the garage: the marked part stays marked, and a locked car gives the mark to the row', async () => {
  save.data.events['pwani-2'] = { done: true, best: 90, place: 1, feathers: [true, false, false] };
  const garage = await open('garage'),
    row = garage.el.querySelector('.g-row'),
    cars = Object.keys(SPECS),
    at = () => garage.el.querySelector('.g-thumb.on').getAttribute('aria-label');
  const part = garage.el.querySelectorAll('.g-part')[1],
    name = part.querySelector('b').textContent;
  part.focus();
  for (let i = 0; i < cars.length; i++) {
    await press('KeyE');
    assert.ok(here() !== document.body, `nothing is marked at ${at()}`);
    if (at().includes('locked')) {
      assert.ok(here() === row, at());
      garage.el.querySelectorAll('.g-part')[1]?.focus();
    } else if (here() !== row) assert.equal(here().querySelector('b').textContent, name, at());
  }
  garage.el.querySelectorAll('.g-part')[1].focus();
  await press('KeyQ');
  await press('KeyE');
  garage.el.querySelectorAll('.swatch')[2].focus();
  assert.ok(here().matches('.swatch'));
});

test('paints can be told apart without seeing them', async () => {
  const garage = await open('garage'),
    names = garage.el.querySelectorAll('.swatch').map(s => s.getAttribute('aria-label'));
  assert.ok(names.length > 3);
  assert.equal(new Set(names).size, names.length, names.join(', '));
});

const TALK = { id: 'pwani-1:before', lines: [0, 1, 2].map(i => ({ who: 'nuru', mood: 'warm', text: `This is line ${i}.` })) };
test('a talk that was ended with a key or a click is over, without a word more', async () => {
  for (const kind of ['keys', 'mouse']) {
    const talk = await open('scene', TALK);
    for (let i = 0; i < 12 && !talk.said; i++) {
      if (kind === 'keys') await press('Enter');
      else {
        point(talk.el, 'pointerdown', kind);
        await pass(60);
        if (!talk.said) point(talk.el, 'pointerup', kind);
      }
      await pass(100);
    }
    assert.deepEqual(talk.said, { type: 'done' });
    heard = [];
    await pass(2500);
    assert.deepEqual(heard, [], kind);
  }
});

test('an impatient tap before the first word does not make Bibi say it twice', async () => {
  const before = clock.timers;
  const talk = await open('scene', TALK, 60);
  await tap(talk.el);
  await pass(1200);
  assert.deepEqual(spoken, ['This is line 0.']);
  ui.close();
  await pass(1500);
  assert.equal(clock.timers, before);
  spoken = [];
  await open('scene', TALK, 60);
  ui.close();
  await pass(1500);
  assert.deepEqual(spoken, []);
  assert.equal(clock.timers, before);
});

test('"Erase my rally" wants two presses that are meant, and then erases everything', async () => {
  Object.assign(save.data, { name: 'Amina', coins: 4200 });
  save.commit();
  save.ghost.set('pwani.best', { time: 61 });
  save.ghost.set('kilele.line', { time: 88 });
  disk.set('turboDashBest', '5120');
  const settings = await open('settings'),
    erase = settings.el.querySelector('.st-wipe');
  await tap(erase);
  await tap(erase);
  assert.equal(save.data.name, 'Amina');
  assert.match(erase.textContent, /Press again/);
  await pass(1200);
  await tap(erase);
  assert.equal(save.data.name, '');
  assert.deepEqual([...disk.keys()].sort(), ['sunbird.save.v1', 'turboDashBest']);
  assert.equal(location.reloads, 1);
});

test('Start on the pause menu always means keep driving', async () => {
  device.pad = gamepad();
  const pause = await open('pause', { event: EVENTS[0], cfg: { kind: 'race' } });
  labelled(pause.el, 'Leave the race').focus();
  push(9);
  await pass(60);
  assert.deepEqual(pause.said, { type: 'resume' });
});

test('with a thumb, a parcel on the shelf first tells its hint; with a key it takes you there', async () => {
  everything();
  await using('touch');
  let shelf = await open('shelf', {}, 700);
  const parcel = shelf.el.querySelectorAll('.sh-cell')[4],
    there = labelled(shelf.el, 'Drive there');
  await tap(parcel);
  await tap(parcel);
  assert.equal(shelf.said, null);
  assert.equal(there.hidden, false);
  await tap(there);
  assert.equal(shelf.said.type, 'drive');
  await pass(700);
  shelf = await open('shelf', {}, 700);
  await press('ArrowDown');
  shelf.el.querySelectorAll('.sh-cell')[4].focus();
  await press('Enter');
  assert.equal(shelf.said.type, 'drive');
});

test('credits that stand still can be read to the end with keys and with a pad', async () => {
  device.calm = true;
  device.pad = gamepad();
  const credits = await open('credits'),
    page = credits.el.querySelector('.cr-cloth');
  await press('ArrowDown');
  const once = page.scrollTop;
  assert.ok(once > 0);
  await press('ArrowUp');
  assert.ok(page.scrollTop < once);
  push(13);
  await pass(1200);
  assert.ok(page.scrollTop > once * 3);
});

test('"Two players" is offered on a phone, two thumbs on one glass, but not where half the glass is too little', async t => {
  const offered = async () => {
      const menu = await open('menu', { canContinue: true }),
        there = !!labelled(menu.el, 'Two players');
      ui.close();
      await pass(400);
      return there;
    },
    was = [globalThis.innerWidth, globalThis.innerHeight];
  const screen = (w, h) => {
    globalThis.innerWidth = w;
    globalThis.innerHeight = h;
  };
  t.after(() => screen(...was));
  assert.equal(await offered(), true);
  device.coarse = true;
  await using('touch');
  screen(844, 390);
  assert.equal(await offered(), true, 'a phone on its side');
  screen(390, 844);
  assert.equal(await offered(), true, 'the same phone upright');
  screen(568, 320);
  assert.equal(await offered(), false);
  device.pad = gamepad();
  assert.equal(await offered(), true, 'with a gamepad');
  device.pad = null;
  await open('menu', { canContinue: true });
  await press('ArrowDown');
  ui.close();
  await pass(400);
  assert.equal(await offered(), true, 'with a keyboard');
});

test('a key that is still held from the driving does not leaf through a talk', async () => {
  for (const code of ['ArrowRight', 'KeyD', 'ArrowDown', 'KeyS']) {
    spoken = [];
    const talk = await open('scene', TALK, 20);
    for (let i = 0; i < 60; i++) {
      key(code, 'keydown', { repeat: true });
      await pass(40);
    } // steering, or braking as Bibi asked, when the talk began
    assert.equal(talk.said, null, `${code}: the talk is over`);
    assert.deepEqual(spoken, ['This is line 0.'], code);
    key(code, 'keyup');
    await pass(60);
    key(code); // let go and pressed on purpose: now it counts
    await pass(60);
    key(code, 'keyup');
    await pass(400);
    assert.deepEqual(spoken, ['This is line 0.', 'This is line 1.'], code);
    ui.close();
    await pass(400);
  }
});

test('the summit won but nobody stopped above it: the menu and the map lead back up, and the Star Road waits', async () => {
  everything();
  save.data.events['kilele-2'].feathers[2] = false;
  const menu = await open('menu', { canContinue: true, next: save.current() });
  assert.match(menu.el.querySelector('.m-main').textContent, /Above the summit/);
  ui.close();
  await pass(400);
  const map = await open('map', { focus: save.current().id });
  assert.equal(map.el.querySelector('.mp-go').textContent, 'Go back up');
  await press('Enter');
  await pass(100);
  assert.deepEqual(map.said, { type: 'event', id: 'kilele-2', ledge: true });
  await pass(400);
  const shut = await open('map', { focus: 'nyota-1' });
  await press('ArrowRight');
  await pass(100);
  assert.match(shut.el.querySelector('.mp-shut').textContent, /waiting above the summit/);
  ui.close();
  await pass(400);
  save.data.events['kilele-2'].feathers[2] = true;
  const open2 = await open('map', { focus: 'nyota-1' });
  await press('Enter');
  await pass(100);
  assert.deepEqual(open2.said, { type: 'event', id: 'nyota-1' });
});

test('three losses in a row: the results offer the gentler setting, and say so to the game', async () => {
  const ev = EVENTS[4],
    lost = {
      event: ev,
      won: false,
      results: [
        { name: 'Radi', place: 1, time: 90, carId: 'duma' },
        { name: 'Liam', place: 2, time: 92, carId: 'farasi', you: true },
      ],
      you: { place: 2, time: 92 },
      feathers: [],
    };
  const go = async (losses, difficulty) => {
    save.data.difficulty = difficulty;
    save.data.events[ev.id] = { done: false, best: null, place: null, feathers: [false, false, false], losses };
    const o = await open('results', lost, 4000);
    o.gentle = labelled(o.el, 'Try it gently');
    return o;
  };
  for (const [losses, level] of [
    [2, 'haraka'],
    [5, 'pole'],
  ]) {
    const o = await go(losses, level);
    assert.ok(!o.gentle, `${losses} losses on ${level}`);
    ui.close();
    await pass(600);
  }
  for (const [level, next] of [
    ['moto', 'haraka'],
    ['haraka', 'pole'],
  ]) {
    const o = await go(3, level);
    assert.ok(o.gentle, level);
    await tap(o.gentle);
    assert.deepEqual(o.said, { type: 'retry', gentle: next });
    await pass(600);
  }
});

test('the end of a dash says what ended it and how far off the best run was', async () => {
  const go = async extra => {
    const o = await open('results', { kind: 'dash', cfg: { world: 'jiji' }, results: [], you: { extra }, record: extra.record }, 3000),
      t = o.el.textContent;
    ui.close();
    await pass(600);
    return t;
  };
  const short = await go({ score: 550, level: 4, into: 'a car', before: 1200, record: false });
  for (const w of ['Points', '550', 'Level', '4', 'You ran into a car', '650 short of your best']) assert.ok(short.includes(w), `${w}: ${short}`);
  assert.match(await go({ score: 1300, level: 6, into: 'the wall', before: 1200, record: true }), /New best.*100 more than ever before/);
  assert.doesNotMatch(await go({ score: 1300, level: 6, before: 0, record: true }), /undefined|NaN|more than ever|New best/);
});

test('two players: the results say how it stands between them, and who was ahead when a rival won', async () => {
  const row = (name, place, you) => ({ name, place, time: 90 + place, carId: 'farasi', you }),
    players = [{ name: 'Liam' }, { name: 'Player 2' }];
  const o = await open(
      'results',
      {
        kind: 'versus',
        cfg: { world: 'pwani', players },
        results: [row('Radi', 1, false), row('Player 2', 2, true), row('Liam', 3, true)],
        you: { place: 3, time: 93, extra: { wins: [2, 1], ahead: 'Player 2' } },
        won: false,
      },
      3000,
    ),
    t = o.el.textContent;
  for (const w of ['Radi won', 'Liam2', 'Player 21', 'Player 2 came home before Liam', '2nd'])
    assert.ok(t.replace(/\s+/g, ' ').includes(w), `${w}: ${t}`);
});

test('a name and one Enter, and the rally begins; on a phone the same key only puts the keyboard away', async () => {
  let name = await open('name');
  here().value = 'Eve';
  await press('Enter');
  assert.deepEqual(name.said, { name: 'Eve', difficulty: 'haraka' });
  await pass(400);
  device.coarse = true;
  await using('touch');
  name = await open('name');
  name.el.querySelector('.nm-box').submit();
  assert.equal(name.said, null);
  assert.ok(here().matches('.nm-go'));
});

test('how hard the others drive is said in plain English too, and with just the two of you nobody asks', async () => {
  const two = await open('versus'),
    line = name => two.el.querySelectorAll('.line').find(b => b.textContent.startsWith(name));
  assert.match(line('Rivals').textContent, /Haraka, quick/);
  assert.equal(line('Rivals').disabled, false);
  while (!line('Cars').textContent.includes('Just us')) line('Cars').click();
  assert.equal(line('Rivals').disabled, true);
  line('Cars').click();
  assert.equal(line('Rivals').disabled, false);
  ui.close();
  await pass(400);
  const settings = await open('settings');
  assert.match(settings.el.querySelectorAll('.line').find(b => b.textContent.startsWith('Rivals')).textContent, /Haraka, quick/);
});

test('pause with two at the wheel shows what each of them holds', async () => {
  const keys = async () => {
    const pause = await open('pause', { cfg: { kind: 'versus', world: 'pwani' } }),
      said = pause.el.querySelectorAll('section').map(e => e.textContent);
    ui.close();
    await pass(400);
    return said;
  };
  await press('ArrowDown');
  let [one, two] = await keys();
  assert.match(one, /^Player one.*Left Shift/);
  assert.match(two, /^Player two.*Right Shift/);
  device.pad = gamepad();
  [one, two] = await keys();
  assert.match(one, /Left Shift/);
  assert.match(two, /RB/, 'a single gamepad is for the second player');
});

const height = id => WORLDS[EVENTS.find(e => e.id === id).world].alt;
test('at every stop the map gives the height that is on the signs', async () => {
  device.calm = true;
  everything();
  const map = await open('map', { focus: 'pwani-1' }),
    alt = () => map.el.querySelector('.mp-alt').textContent,
    said = [];
  for (const e of EVENTS) {
    said.push([e.id, alt()]);
    await press('ArrowRight');
  }
  assert.deepEqual(
    said.filter(([id, m]) => m !== height(id)),
    [],
  );
});

test('every car in the garage says where it is at home', async () => {
  const garage = await open('garage');
  for (const id of Object.keys(SPECS)) {
    assert.ok(garage.el.querySelector('.g-home')?.textContent.length > 10, id);
    await press('KeyE');
  }
});
