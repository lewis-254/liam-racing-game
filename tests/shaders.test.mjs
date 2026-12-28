// Two mistakes that are easy to make in the long lines of shader code, and that this computer forgives while a phone does not.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = new URL('../public/src/', import.meta.url).pathname;
const files = dir =>
  readdirSync(dir, { withFileTypes: true }).flatMap(e =>
    e.isDirectory() ? (e.name === 'vendor' ? [] : files(join(dir, e.name))) : e.name.endsWith('.js') ? [join(dir, e.name)] : [],
  );
const SOURCES = files(ROOT).map(path => ({ name: relative(ROOT, path), text: readFileSync(path, 'utf8') }));

// bases that cannot be negative, by their form or because somebody has looked at where they come from
const NEVER_NEGATIVE =
  /^(max\(|clamp\(|abs\(|saturate\(|length\(|distance\(|smoothstep\(|fract\(|exp\(|vnoise\(|[0-9.]+$|1\.-(max|clamp|smoothstep|fract|min)\(|\.5\+\.5\*(sin|cos)\()/;
const LOOKED_AT = new Set(['1.-NV', 'NV', '1.-nv', 'fw', 'g', 'e', 'vEdge', 'ct*ct*(a2-1.)+1.']);

test('no shader squares a value that may be negative with pow()', () => {
  // pow(x, 2.) is undefined in GLSL for a negative x. Desktop drivers give x*x all the same; some phones give "not a number", which paints black.
  const found = [];
  for (const { name, text } of SOURCES) {
    for (const hit of text.matchAll(/(?<![\w.])pow\(/g)) {
      let i = hit.index + 4,
        depth = 1;
      const parts = [''];
      for (; i < text.length && depth; i++) {
        const c = text[i];
        if (c === '(') depth++;
        else if (c === ')' && --depth === 0) break;
        if (c === ',' && depth === 1) parts.push('');
        else parts[parts.length - 1] += c;
      }
      if (parts.length !== 2) continue;
      const base = parts[0].trim(),
        power = parts[1].trim();
      if (!/^\d+\.?0*$/.test(power) || NEVER_NEGATIVE.test(base) || LOOKED_AT.has(base)) continue;
      found.push(`${name}:${text.slice(0, hit.index).split('\n').length}  pow(${base}, ${power})`);
    }
  }
  assert.deepEqual(found, [], 'write x*x (or a small sq() function), or wrap the base in max(.., 0.)');
});

test('no statement hides behind a comment on the same line', () => {
  // "a = 1;   // why   b = 2;" runs a and silently drops b. It happened twice, and both times something stopped fading.
  const found = [];
  for (const { name, text } of SOURCES) {
    text.split('\n').forEach((line, n) => {
      let at = -1;
      for (;;) {
        at = line.indexOf('//', at + 1);
        if (at < 0) return;
        const before = line.slice(0, at);
        if (/[:\\"'`]$/.test(before) || before.split("'").length % 2 === 0 || before.split('"').length % 2 === 0) continue;
        break;
      }
      const code = line.slice(0, at).trim(),
        words = line.slice(at + 2).trim();
      if (!code || code.startsWith('*') || code.startsWith('/*')) return;
      if (/;\s*$/.test(words) && /[=(]/.test(words) && !/^\s*(e\.g\.|for example|as in|like)\b/i.test(words))
        found.push(`${name}:${n + 1}  // ${words.slice(0, 120)}`);
    });
  }
  assert.deepEqual(found, [], 'put the comment at the end of the line, or the statement on a line of its own');
});
