// index.html and files.json know which files the game is made of.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { everything, modules, stale } from '../tools/files.mjs';

test('the first screen can be loaded: every module it imports is there', () => {
  const list = modules();
  assert.ok(list.includes('src/game.js') && list.includes('src/world/pwani.js'));
  for (const m of list) assert.ok(existsSync(new URL(`../public/${m}`, import.meta.url)), m);
});

test('the offline copy leaves nothing out', () => {
  const all = everything();
  for (const f of ['index.html', 'css/game.css', 'vendor/three.min.js', 'src/world/nyota.js', 'fonts/tac-one-400.woff2'])
    assert.ok(all.includes(f), f);
  assert.ok(!all.some(f => f.startsWith('classic/')));
});

test('index.html and files.json are up to date (if not: npm run files)', () => {
  assert.deepEqual(stale(), []);
});
