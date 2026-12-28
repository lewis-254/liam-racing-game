// Keys, pads, thumbs and tilting: what the player holds is what the car does, also around the edges of a menu.
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { forget, happen } from './support/page.mjs';
import { Input } from '../public/src/core/input.js';
import { bus } from '../public/src/core/bus.js';

const A = 0,
  B = 1,
  START = 9,
  FRAME = 1 / 60;
let pads, input, asked;
globalThis.window = globalThis;
Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => pads }, configurable: true });
bus.on('input:pause', () => {
  asked++;
});

const pad = (index, mapping = 'standard') => {
  const p = {
    index,
    mapping,
    connected: true,
    felt: 0,
    axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
  };
  p.vibrationActuator = {
    playEffect: async () => {
      p.felt++;
    },
  };
  return p;
};
const press = (p, k, on = true) => {
  p.buttons[k] = { pressed: on, value: +on };
};
const read = (i = 0) => ({ ...input.read(i, FRAME) });

beforeEach(() => {
  forget();
  pads = [];
  asked = 0;
  input = new Input();
  input.enabled = true;
  input.autoGas = false;
});

test('a key that is let go over an open menu does not steer the next race', () => {
  happen('keydown', { code: 'ArrowLeft' });
  assert.equal(read().steer, -1);
  const menu = e => e.stopImmediatePropagation(); // as an open screen does with every key it knows (ui/nav.js)
  addEventListener('keyup', menu, true);
  happen('keyup', { code: 'ArrowLeft' });
  removeEventListener('keyup', menu);
  assert.equal(read().steer, 0);
});

test('the button that closed the pause menu does nothing until it is pressed again', () => {
  pads = [pad(0)];
  press(pads[0], A);
  input.settle(); // the menu closes while the thumb is still down
  assert.equal(read().boost, false);
  press(pads[0], A, false);
  read();
  press(pads[0], A);
  assert.equal(read().boost, true);
});

test('closing the pause menu with Start does not open it again', () => {
  pads = [pad(0)];
  read();
  press(pads[0], START);
  input.settle();
  read();
  assert.equal(asked, 0);
  press(pads[0], START, false);
  read();
  press(pads[0], START);
  read();
  read();
  assert.equal(asked, 1);
});

test("two players and one pad: it is the second player's, to steer and to feel", () => {
  input.players = 2;
  pads = [pad(3)];
  pads[0].axes[0] = 1;
  assert.deepEqual([read(0).steer, read(1).steer], [0, 1]);
  input.rumble(0, 1, 1, 100);
  assert.equal(pads[0].felt, 0);
  input.rumble(1, 1, 1, 100);
  assert.equal(pads[0].felt, 1);
});

test("a pad that drops out leaves the other player's alone, and gets its place back", () => {
  input.players = 2;
  const one = pad(0),
    two = pad(1);
  pads = [one, two];
  one.axes[0] = -1;
  two.axes[0] = 1;
  assert.deepEqual([read(0).steer, read(1).steer], [-1, 1]);
  pads = [one, null];
  assert.deepEqual([read(0).steer, read(1).steer], [-1, 0]);
  pads = [one, two];
  assert.deepEqual([read(0).steer, read(1).steer], [-1, 1]);
  pads = [null, two];
  assert.deepEqual([read(0).steer, read(1).steer], [0, 1]);
  input.players = 1; // and on your own you can use whichever is there
  assert.equal(read(0).steer, 1);
});

test('the game waits when the pad you are driving with goes flat, but not for one that lies unused', () => {
  pads = [pad(0)];
  happen('keydown', { code: 'KeyW' });
  read();
  happen('gamepaddisconnected');
  assert.equal(asked, 0);
  press(pads[0], B);
  read();
  happen('gamepaddisconnected');
  assert.equal(asked, 1);
});

test('a pad that the browser has no map for still steers, unless there is a better one', () => {
  const odd = pad(0, '');
  odd.axes[0] = 1;
  pads = [odd];
  assert.equal(read().steer, 1);
  pads = [odd, pad(1)];
  input = new Input();
  assert.equal(read().steer, 0);
});

test('tilting takes the wheel only when the phone really tells how it is held', () => {
  let shown = 0;
  const thumb = (input.touch = {
    steer: 0.5,
    leans: false,
    lean() {
      this.leans = true;
      shown++;
    },
  });
  input.tilt = true;
  happen('pointerdown', { pointerType: 'touch' });
  assert.equal(read().steer, 0.5);
  happen('deviceorientation', { beta: null, gamma: null }); // a tablet without the sensor
  assert.equal(read().steer, 0.5);
  happen('deviceorientation', { beta: 24, gamma: 0 });
  assert.equal(shown, 1);
  assert.equal(read().steer, 1);
  input.tilt = false;
  assert.equal(read().steer, thumb.steer);
});

test('an iPhone is asked again on every visit, by the first finger, until it has answered', async () => {
  let times = 0,
    answer = Promise.reject(new Error('not a real touch'));
  answer.catch(() => {});
  globalThis.DeviceOrientationEvent = {
    requestPermission: () => {
      times++;
      return answer;
    },
  };
  const finger = async () => {
    happen('touchend');
    await new Promise(r => setTimeout(r));
  };
  await finger();
  assert.equal(times, 0, 'nobody wants to tilt');
  input.tilt = true;
  await finger();
  answer = Promise.resolve('granted');
  await finger();
  await finger();
  assert.equal(times, 2);
  delete globalThis.DeviceOrientationEvent;
});

test('automatic gas is not a wheelspin at the lights', () => {
  input.autoGas = true;
  input.lights = true;
  assert.ok(read().gas > 0.1 && read().gas < 0.5);
  input.lights = false;
  assert.equal(read().gas, 1);
});

test('with thumbs, a tap on the egg at the lights revs for a moment; holding it never becomes a wheelspin', () => {
  input.autoGas = true;
  input.lights = true;
  const t = (input.touch = { steer: 0, boost: false });
  happen('pointerdown', { pointerType: 'touch' });
  assert.ok(read().gas < 0.5, 'nobody has touched the egg');
  t.boost = true;
  assert.equal(read().gas, 1);
  t.boost = false;
  for (let i = 0; i < 12; i++) assert.equal(read().gas, 1, 'a short tap counts as long as it takes the light to go out');
  t.boost = true;
  for (let i = 0; i < 60; i++) read();
  assert.ok(read().gas < 0.5, 'held for a second, it is the light foot again');
  input.lights = false;
  assert.equal(read().gas, 1);
});

test('the steering setting goes along with every frame, and sharpens the stick and the tilt', () => {
  pads = [pad(0)];
  press(pads[0], A);
  read();
  pads[0].axes[0] = 0.6;
  const half = keen => {
    input.keen = keen;
    for (let i = 0; i < 30; i++) read();
    const o = read();
    assert.equal(o.keen, keen);
    return o.steer;
  };
  const [calm, normal, quick] = [0.7, 1, 1.5].map(half);
  assert.ok(calm < normal - 0.05 && normal < quick - 0.05, `${calm} ${normal} ${quick}`);
});
