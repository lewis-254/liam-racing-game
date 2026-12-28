// The flyover before a race: any press skips it, but only a press that was meant for it.
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { forget, happen } from './support/page.mjs';

const { Race } = await import('../public/src/game/race.js');
const nap = ms => new Promise(r => setTimeout(r, ms));
const FULL = [0, 0, 1, 1];
let race, held, over;

beforeEach(() => {
  forget();
  held = over = false;
  const player = {},
    eye = () => ({ cam: {}, frame() {}, snap() {} });
  race = Object.assign(Object.create(Race.prototype), {
    huds: [],
    split: true,
    session: { player, players: [player, {}] },
    cams: [eye(), eye()],
    shot: eye(),
    tv: eye(),
    views: [{ fx: {} }, { fx: {} }],
    app: { stage: {}, input: { padHeld: () => held } },
  });
  race.layout();
  race.intro([{ t: 5 }, { t: 5 }]).then(() => {
    over = true;
  });
});
const frame = () => {
  race.look(1 / 60, 1 / 60);
  return nap(0);
};

test('the press that ended the dialogue is not for the flyover, the next one is', async () => {
  happen('pointerdown');
  happen('keydown', { code: 'Enter' });
  await nap(0);
  assert.equal(over, false);
  await nap(420);
  happen('keydown', { code: 'Enter', repeat: true }); // still the same key, held down
  await nap(0);
  assert.equal(over, false);
  happen('pointerdown');
  await nap(0);
  assert.equal(over, true);
});

test('a pad skips it too, once the button from before has been let go', async () => {
  await nap(420);
  held = true;
  await frame();
  await frame();
  assert.equal(over, false);
  held = false;
  await frame();
  held = true;
  await frame();
  assert.equal(over, true);
});

test('a race for two: the flyover fills the screen, also when it is turned, and then each has a half', async () => {
  assert.deepEqual(race.views[0].rect, FULL);
  [globalThis.innerWidth, globalThis.innerHeight] = [720, 1280];
  race.layout();
  assert.deepEqual(race.views[0].rect, FULL);
  race.introDone();
  assert.deepEqual(
    race.views.map(v => v.rect),
    [
      [0, 0.5, 1, 0.5],
      [0, 0, 1, 0.5],
    ],
  );
  [globalThis.innerWidth, globalThis.innerHeight] = [1280, 720];
  race.layout();
  assert.deepEqual(
    race.views.map(v => v.rect),
    [
      [0, 0, 0.5, 1],
      [0.5, 0, 0.5, 1],
    ],
  );
});
