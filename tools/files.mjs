// Writes down which files the game is made of. Run it after adding, renaming or deleting a file:  npm run files
//
//   public/index.html   gets one <link rel="modulepreload"> for every module the first screen needs, so they download side by side
//                       instead of each one being discovered only when the one before it has arrived
//   public/files.json   lists everything, with a version made from the contents, so that sw.js can keep a copy of the whole game for when
//                       there is no connection, and knows when that copy is old
//
// `node tools/files.mjs --check` changes nothing and fails when either of them is out of date (tests/files.test.mjs does that).
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const PUBLIC = resolve(dirname(fileURLToPath(import.meta.url)), '../public');
const FIRST = ['src/main.js', 'src/world/pwani.js']; // the title screen is a postcard from the coast
const KEEP = /\.(js|css|woff2|svg|webmanifest|html)$/;
const OPEN = '<!-- first screen: written by tools/files.mjs -->',
  CLOSE = '<!-- /first screen -->';

const path = file => relative(PUBLIC, file).split('\\').join('/');

/** Every module that these ones import, directly or through others. Modules loaded later with import() are left out. */
export function modules(entries = FIRST) {
  const seen = new Set();
  const walk = file => {
    if (seen.has(file)) return;
    seen.add(file);
    const code = readFileSync(file, 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/^\s*\/\/.*$/gm, '');
    for (const [, from] of code.matchAll(/(?:^|[;\n])\s*(?:import|export)\s*(?:[\w$*{}\s,]+?\s*from\s*)?['"](\.{1,2}\/[^'"]+)['"]/g))
      walk(resolve(dirname(file), from));
  };
  for (const e of entries) walk(join(PUBLIC, e));
  return [...seen].map(path).sort();
}

/** Everything that belongs to the game. The first Turbo Dash in classic/ looks after itself. */
export function everything(dir = PUBLIC) {
  return readdirSync(dir)
    .filter(name => !name.startsWith('.'))
    .flatMap(name => {
      const file = join(dir, name);
      if (statSync(file).isDirectory()) return path(file) === 'classic' ? [] : everything(file);
      return KEEP.test(name) && !['sw.js', 'files.json'].includes(path(file)) ? [path(file)] : [];
    })
    .sort();
}

export function page(html = readFileSync(join(PUBLIC, 'index.html'), 'utf8')) {
  const a = html.indexOf(OPEN),
    b = html.indexOf(CLOSE);
  if (a < 0 || b < a) throw new Error('index.html has lost its "first screen" marks');
  return (
    html.slice(0, a + OPEN.length) +
    '\n' +
    modules()
      .map(m => `<link rel="modulepreload" href="./${m}">\n`)
      .join('') +
    html.slice(b)
  );
}

export function list(index = page()) {
  const files = everything(),
    sum = createHash('sha1');
  for (const f of files) sum.update(f).update(f === 'index.html' ? index : readFileSync(join(PUBLIC, f)));
  return JSON.stringify({ version: sum.digest('hex').slice(0, 10), files }, null, 1) + '\n';
}

export const stale = () => {
  const read = f => {
      try {
        return readFileSync(join(PUBLIC, f), 'utf8');
      } catch {
        return '';
      }
    },
    index = page();
  return [read('index.html') !== index && 'public/index.html', read('files.json') !== list(index) && 'public/files.json'].filter(Boolean);
};

export function write() {
  const index = page();
  writeFileSync(join(PUBLIC, 'index.html'), index);
  writeFileSync(join(PUBLIC, 'files.json'), list(index));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--check')) {
    const old = stale();
    if (old.length) {
      console.error(`Out of date: ${old.join(' and ')}. Run: npm run files`);
      process.exit(1);
    }
  } else {
    write();
    console.log(`${modules().length} modules for the first screen, ${everything().length} files in all`);
  }
}
