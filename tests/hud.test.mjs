// The race display itself: the real Hud on the small page of support/screens.mjs, and the stylesheet that places it. Nothing is drawn.
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { El, device, pass } from './support/screens.mjs';

const { ui } = await import('../public/src/ui/ui.js');
const { save } = await import('../public/src/core/save.js');
const { bus } = await import('../public/src/core/bus.js');
const { EVENTS } = await import('../public/src/story/campaign.js');
const { track } = await import('../public/src/game/goals.js');

/** A style sheet with every rule on one line, whatever way it is laid out. */
const sheet = name =>
  readFileSync(new URL(`../public/css/${name}.css`, import.meta.url), 'utf8')
    .replace(/\s+/g, ' ')
    .replace(/(^|[^\d.])0\.(?=\d)/g, '$1.');
const css = sheet('hud');
const root = new El('div');
document.body.append(root);
save.load();
ui.init(root, { save, audio: { play() {} } });

const STATS = { drifts: [0, 0, 0, 0], coins: 0, draft: 0, air: 0, sunbirds: 0, near: 0, dodges: 0, lead: 0, geysers: 0 };
const DRIVING = { place: 2, count: 6, lap: 1, laps: 3, time: 12, kmh: 120, warmth: 0.4, map: [] };
let hud;
/** A display that is up, and has been for a moment. */
function display(opts = {}) {
  hud = ui.hud(0, { mode: 'race', ...opts });
  hud.visible(true);
  watch(0.2);
  return hud;
}
const watch = (seconds, state = DRIVING) => {
  for (let t = 0; t < seconds; t += 1 / 60) hud.update(state, 1 / 60);
};
afterEach(async () => {
  hud?.destroy();
  hud = null;
  Object.assign(device, { calm: false, coarse: false, pad: null });
  await pass(20);
});

test('whoever speaks as the flag falls is still shown, with the words, until the line is over', () => {
  display();
  hud.finish({ place: 2, time: 80 });
  hud.radio({ who: 'nuru', mood: 'warm', text: 'Now fly.', seconds: 3 });
  assert.ok(hud.card.classList.contains('on'), 'no card');
  assert.equal(hud.words.textContent, 'Now fly.');
  watch(2);
  assert.deepEqual(
    hud.words.children.map(w => w.className),
    ['on', 'on'],
    'the words have come',
  );
  watch(1.5);
  assert.equal(hud.card.classList.contains('on'), false);
  assert.match(css, /\.hud\.fin\.touch \.h-radio[^{]*\{[^}]*bottom:/, 'on a phone the card would lie on the place and the time');
});

test('nothing of the display is left lying on the pause menu, not even a lesson', () => {
  display();
  hud.coach('boost');
  hud.finish({ place: 1, time: 80 });
  const hidden = new Set([...css.matchAll(/\.hud\.off \.([\w-]+)/g)].map(m => m[1]));
  const left = hud.el.children.map(e => e.className.split(' ')[0]).filter(name => !hidden.has(name));
  assert.deepEqual(left, []);
});

test('with thumbs, a voice never lies on what tells how the race stands: where the top is taken it speaks from the side, to the end of its line', () => {
  display({ touch: true });
  hud.radio({ who: 'nuru', text: 'Now fly.', seconds: 3 });
  assert.equal(hud.el.classList.contains('side'), false, 'the top is free');
  watch(0.3, { ...DRIVING, timer: 12 });
  assert.ok(hud.el.classList.contains('side'), 'a clock came up under the card');
  watch(0.3);
  assert.ok(hud.el.classList.contains('side'), 'the card jumped back in the middle of a line');
  watch(4);
  hud.radio({ who: 'nuru', text: 'Now fly.', seconds: 3 });
  assert.equal(hud.el.classList.contains('side'), false);
  assert.match(css, /\.hud\.touch\.side \.h-radio[^{]*\{[^}]*--sidey/);
  assert.match(css, /\.hud\.touch \.h-radio \{[^}]*--tlw[^}]*--trw/, 'the card is not placed between the plate and the map');
});

test('with thumbs, a drive without a clock keeps the top for Bibi: the three parcels say how many are found', () => {
  display({ touch: true, mode: 'stroll' });
  watch(0.3, { ...DRIVING, objective: '2 of 3 parcels', parcels: [true, true, false] });
  assert.equal(hud.obj.hidden, true);
  assert.equal(hud.el.classList.contains('busy'), false);
});

test('a thumb steers finely near the middle and fully at the end, and a finger by the pause button presses nothing', () => {
  const t = ui.touch;
  t.range = 50;
  const at = d => {
    t.set(d);
    return t.steer;
  };
  assert.equal(at(0), 0);
  assert.equal(at(2), 0, 'a thumb that only trembles');
  assert.ok(at(5) > 0 && at(5) < 0.06, 'the first millimetre is gentle');
  assert.ok(Math.abs(at(25) - 0.42) < 0.06, 'half way is a little less than half');
  assert.equal(at(50), 1);
  assert.equal(at(-80), -1);
  for (let d = 3; d < 50; d++) assert.ok(at(d + 1) > at(d) && at(d + 1) - at(d) < 0.035, `a jump in the wheel at ${d} px`);
  t.at = { drift: [780, 327, 54], boost: [770, 210, 54], brake: [690, 345, 31] };
  assert.equal(t.pick(780, 327), 1);
  assert.equal(t.pick(770, 205), 2);
  assert.equal(t.pick(776, 268), 3, 'between the two is both');
  assert.equal(t.pick(690, 345), 4);
  assert.equal(t.pick(600, 300), 1, 'anywhere low on the right is the nearer of the two');
  assert.equal(t.pick(800, 60), 0, 'beside the pause button');
  assert.equal(t.pick(740, 40), 0, 'on the map');
});

test('for fingers, whatever can be pressed is 44 px at least, and a phone on its side has no type under 13 px', () => {
  const all = sheet('game');
  const block = (re, name) => {
    const m = all.match(re);
    assert.ok(m, name + ': the rules are gone');
    return all.slice(m.index);
  };
  const fingers = block(/@media \(pointer: coarse\) \{/, 'fingers');
  for (const rule of [
    /\.ui \.b \{[^}]*22px/,
    /\.ui \.line \{ min-height: 44px/,
    /\.ui \.pick i[^{]*\{[^}]*width: 44px; height: 44px; clip-path: none/,
    /\.ui \.swatch \{[^}]*44px/,
    /\.ui \.cc-arrow \{[^}]*44px/,
    /-webkit-touch-callout: none/,
  ])
    assert.match(fingers, rule);
  assert.match(block(/@media \(orientation: landscape\) and \(max-height: 500px\) \{/, 'a phone on its side'), /html \{ font-size: clamp\(12\.5px/);
  assert.match(
    css,
    /\.tc-pause \{[^}]*width: max\(calc\(3\.2 \* var\(--u\)\), 44px\); height: max\(calc\(3\.2 \* var\(--u\)\), 44px\)/,
    'the pause button',
  );
  assert.match(css, /\.hud\.touch \.h-radio \{[^}]*font-size: max\(\.94em, 13px\)/, 'the words on the radio');
  assert.doesNotMatch(css.replace(/\/\*[\s\S]*?\*\//g, ''), /\/\/ /, 'a // comment in a stylesheet swallows the rule after it');
});

test('a phone that is turned while the thumbs drive makes the game wait, once, and the wheel rests where the page puts it', () => {
  const t = ui.touch;
  let asked = 0;
  const off = bus.on('input:pause', () => {
    asked++;
  });
  const was = [globalThis.innerWidth, globalThis.innerHeight];
  const turn = (w, h) => {
    globalThis.innerWidth = w;
    globalThis.innerHeight = h;
    t.turn();
  };
  turn(844, 390);
  t.visible(true);
  turn(844, 340);
  assert.equal(asked, 0, 'the bars of the browser came back: that is no turn');
  t.steer = 0.8;
  turn(390, 844);
  assert.equal(asked, 1);
  assert.equal(t.steer, 0);
  t.pad.offsetLeft = 16;
  t.pad.style.transform = 'translate3d(90px,0,0)';
  t.measure();
  assert.equal(t.home[0], 16 + t.pad.offsetWidth / 2);
  t.visible(false);
  turn(844, 390);
  assert.equal(asked, 1, 'nobody was driving');
  off();
  [globalThis.innerWidth, globalThis.innerHeight] = was;
});

test('on a phone the second race teaches the start, beside the egg, and the first one leaves it alone', () => {
  const start = id => {
    display({ touch: true, event: { id, feathers: [] } });
    hud.count(3);
    return hud.told.textContent;
  };
  assert.doesNotMatch(start('pwani-1'), /egg/);
  assert.match(start('pwani-2'), /egg/);
  assert.equal(hud.ring.hidden, false);
  assert.match(css, /\.hud\.touch \.h-coach\.gas \{[^}]*--egg-x/);
});

test('photo mode, the first drive and the name keep to the same rules for fingers', () => {
  const photo = sheet('photo'),
    fingers = photo.slice(photo.lastIndexOf('@media (pointer: coarse)'));
  assert.match(fingers, /\.ph-kinds \.ph-thumb \{ min-height: 44px/);
  assert.match(fingers, /\.ph-save \{ min-height: 4[4-9]px/);
  assert.match(
    css,
    /:has\(\.hud\.says\) ~ \.ui-touch \.tc-pause \{ visibility: hidden/,
    'the first drive cannot be stopped: a button that does nothing is worse than none',
  );
  assert.match(
    sheet('game'),
    /\.nm-foot:not\(:focus-within\) \.nm-go \{ color: var\(--on-accent\)/,
    'once the keyboard is away, the way on must still stand out',
  );
  assert.match(
    readFileSync(new URL('../public/index.html', import.meta.url), 'utf8'),
    /#ui\{[^}]*touch-action:pan-x pan-y/,
    'two quick taps must not zoom the page',
  );
});

test('every goal that is counted says what it counts, on every road of the rally', () => {
  for (const e of EVENTS) {
    display({ event: e });
    const goals = e.feathers.map(f => track(f, { stats: STATS }));
    watch(0.3, { ...DRIVING, time: 20, goals });
    hud.goals.children.forEach((chip, i) => {
      if (goals[i]) assert.match(chip.querySelector('.h-unit').textContent, /[A-Za-z ]{6}/, `${e.id}: ${e.feathers[i].text}`);
    });
    hud.destroy();
  }
});

test('on a phone the goals are written out while the lights count down, and until Bibi has finished', () => {
  const event = EVENTS[0],
    goals = event.feathers.map(f => track(f, { stats: STATS })),
    told = () => hud.goals.classList.contains('told');
  display({ touch: true, event });
  watch(0.3, { ...DRIVING, time: 0, goals, countdown: 3 });
  assert.equal(told(), true);
  watch(0.3, { ...DRIVING, time: 2, goals });
  assert.equal(told(), false);
  hud.destroy();
  display({ touch: true, event });
  watch(0.3, { ...DRIVING, time: 0, goals, countdown: 3 });
  hud.radio({ who: 'nuru', text: 'Wait for the last light.', seconds: 2 });
  watch(0.3, { ...DRIVING, time: 2, goals });
  assert.equal(told(), true, 'the card would jump while she speaks');
  watch(3, { ...DRIVING, time: 4, goals });
  assert.equal(told(), false);
});

test('beside a full egg stands the key of the one who sits there', () => {
  const beside = (player, pad) => {
    device.pad = pad;
    hud = ui.hud(player, { split: true, mode: 'versus' });
    hud.visible(true);
    watch(0.2, { ...DRIVING, full: true });
    const key = hud.key.textContent;
    hud.destroy();
    return key;
  };
  const pad = { connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: [] };
  assert.deepEqual([beside(0, null), beside(1, null)], ['Left Shift', 'Right Shift']);
  assert.deepEqual([beside(0, pad), beside(1, pad)], ['Left Shift', 'A'], 'one gamepad is for the second player');
});

test('a race that ends when one car is left has no number of laps', () => {
  display({ mode: 'elimination' });
  watch(0.3, { ...DRIVING, laps: 9 });
  assert.equal(hud.lap.hidden, true);
});

test('the purse keeps the same distance from the edge as the pause button above it, however large the type', () => {
  const [, rule] = css.match(/\.hud\.touch \.h-coins \{ ([^}]*)/);
  assert.match(
    rule,
    /right: calc\(calc\(\.9 \* var\(--u\)\) - max\(calc\(4\.2 \* var\(--u\)\), 56px\)\)/,
    'an em in here is larger than the one that places the box',
  );
});
