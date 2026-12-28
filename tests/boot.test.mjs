// The first seconds and the bad moments: what main.js and index.html do when a file does not arrive or the picture goes away.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './support/page.mjs';

const { Game } = await import('../public/src/game.js');

/** An element that remembers what it was told and who listens to it. */
const element = () => {
  const heard = {};
  return {
    hidden: false,
    className: '',
    innerHTML: '',
    kids: [],
    classList: { add() {}, remove() {} },
    append(...kids) {
      this.kids = kids;
    },
    addEventListener(name, run) {
      (heard[name] ||= []).push(run);
    },
    happen(name) {
      for (const run of heard[name] || []) run({ preventDefault() {} });
    },
    getContext: () => ({ getExtension: () => null }),
    get says() {
      return this.hidden ? null : (this.kids[0]?.textContent ?? null);
    },
  };
};
const page = { stage: element(), ui: element(), boot: element() };
document.getElementById = id => page[id];

let paused = 0,
  fail;
Game.prototype.start = () =>
  new Promise((_, no) => {
    fail = no;
  });
Game.prototype.pause = () => {
  paused++;
};
globalThis.window = globalThis;
const quiet = console.error;
console.error = () => {};
await import('../public/src/main.js');
const { stage, boot } = page,
  game = globalThis.game;

test('the picture goes away and comes back: the race waits, and nothing is said unless it stays away', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  stage.happen('webglcontextlost');
  assert.equal(paused, 1);
  t.mock.timers.tick(900);
  stage.happen('webglcontextrestored');
  t.mock.timers.tick(10000);
  assert.equal(boot.says, null);

  stage.happen('webglcontextlost');
  t.mock.timers.tick(10000);
  assert.equal(boot.says, 'The picture was lost');
  stage.happen('webglcontextrestored');
  assert.equal(boot.hidden, true);
});

test('a file of the first world does not arrive: the message stays', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  boot.hidden = false;
  game.onReady(); // the egg begins to fade: the loading cloth is up
  fail(new Error('Failed to fetch dynamically imported module'));
  await new Promise(r => setImmediate(r));
  assert.equal(boot.says, 'Something broke');
  t.mock.timers.tick(1000);
  assert.equal(boot.says, 'Something broke');
  stage.happen('webglcontextrestored'); // and it is not the picture that was lost
  assert.equal(boot.says, 'Something broke');
  console.error = quiet;
});

test('a file of the first screen does not arrive: the page says so and offers to try again', () => {
  const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
  const run = /<script type="module" src="\.\/src\/main\.js" onerror="([^"]+)">/.exec(html)?.[1];
  assert.ok(run, 'the module script has an onerror');
  const cover = element();
  new Function('document', run)({ getElementById: id => (id === 'boot' ? cover : null) });
  assert.match(cover.innerHTML, /<h1>.+<\/h1>/);
  assert.match(cover.innerHTML, /<a href=[^>]*reload/);
});

test('fonts that do not arrive do not hold up the first screen', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  document.fonts = { load: () => new Promise(() => {}) };
  const { ui } = await import('../public/src/ui/ui.js?with-slow-fonts');
  ui.init(document.createElement('div'), {});
  let ready = false;
  ui.ready.then(() => {
    ready = true;
  });
  t.mock.timers.tick(5000);
  await new Promise(r => setImmediate(r));
  assert.equal(ready, true);
});
