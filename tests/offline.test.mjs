// The copy for when there is no connection: the real sw.js in a small stand-in for the browser. Version A is kept, the site may have moved on to B,
// and the line is good, bad or gone. A page must be all of one version, whatever happens.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const HOME = 'https://game.example/',
  FILES = Array.from({ length: 60 }, (_, i) => `src/m${i}.js`),
  FAST = 50; // the clock runs fifty times faster than life
const source = readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8');
const sleep = s => new Promise(r => setTimeout(r, (s * 1000) / FAST));

class Answer {
  constructor(body, status = 200) {
    this.body = body;
    this.status = status;
    this.ok = status >= 200 && status < 300;
    this.type = 'basic';
  }
  async json() {
    return JSON.parse(this.body);
  }
  async text() {
    return this.body;
  }
  static error() {
    return Object.assign(new Answer('', 0), { type: 'error' });
  }
}

/** A browser that holds a complete copy of version A. line(url) says how many seconds an answer takes, Infinity for never, or a status other than 200 as { status }. */
async function browser() {
  const web = { version: 'A', line: () => 0.1, tabs: [] },
    stores = new Map(),
    on = {};
  const caches = {
    async keys() {
      return [...stores.keys()];
    },
    async open(name) {
      if (!stores.has(name)) stores.set(name, new Map());
      const m = stores.get(name);
      return {
        async match(u) {
          const a = m.get(String(u));
          return a && new Answer(a.body, a.status);
        },
        async put(u, r) {
          m.set(String(u), r);
        },
      };
    },
    async delete(name) {
      return stores.delete(name);
    },
  };
  const fetch = async r => {
    const url = r.url || r,
      how = web.line(url);
    if (how === Infinity) {
      await sleep(0.3);
      throw new TypeError('Failed to fetch');
    }
    await sleep(how.status ? 0.1 : how);
    if (how.status) return new Answer('not here', how.status);
    return new Answer(
      url.endsWith('files.json')
        ? JSON.stringify({ version: web.version, files: FILES })
        : `${web.version} ${url.slice(HOME.length) || 'index.html'}`,
    );
  };
  const self = {
    location: HOME + 'sw.js',
    addEventListener: (name, run) => {
      on[name] = run;
    },
    skipWaiting() {},
    clients: { claim() {}, matchAll: async () => web.tabs.map(id => ({ id })) },
  };
  const world = () => ({
    self,
    caches,
    fetch,
    URL,
    Response: Answer,
    Promise,
    Error,
    Map,
    setTimeout: (run, ms, ...a) => setTimeout(run, ms / FAST, ...a),
  });
  vm.runInNewContext(source, world());
  await new Promise(done => on.message({ data: 'keep', waitUntil: p => p.then(done) }));
  let tabs = 0;
  const ask = (url, o) =>
    new Promise((ok, no) => {
      let taken = false;
      on.fetch({
        request: { method: 'GET', url, mode: o.page ? 'navigate' : 'cors' },
        clientId: o.page ? '' : o.tab,
        resultingClientId: o.page ? o.tab : '',
        respondWith: p => {
          taken = true;
          p.then(ok, no);
        },
      });
      if (!taken) no(new Error('not handled'));
    });
  /** Open the game in a new tab: which version is the page, and which are its sixty modules? */
  web.open = async () => {
    const tab = 'tab' + ++tabs;
    web.tabs.push(tab);
    const got = { tab, page: null, A: 0, B: 0, failed: 0 },
      count = r => {
        r.ok ? got[r.body[0]]++ : got.failed++;
      };
    got.page = await ask(HOME, { page: true, tab }).then(r => r.body[0]);
    await Promise.all(
      FILES.map(f =>
        ask(HOME + f, { tab }).then(count, () => {
          got.failed++;
        }),
      ),
    );
    return got;
  };
  /** The browser puts the worker to sleep, and starts it afresh for the next request. */
  web.nap = () => {
    vm.runInNewContext(source, world());
  };
  web.stores = stores;
  web.keep = () => new Promise(done => on.message({ data: 'keep', waitUntil: p => p.then(done) }));
  web.ask = (file, tab) =>
    ask(HOME + file, { tab }).then(
      r => (r.ok ? r.body[0] : 'failed'),
      () => 'failed',
    );
  return web;
}
const whole = (got, text) =>
  assert.ok(
    got.page === 'A' ? got.B === 0 : got.A === 0,
    `${text}: the page is ${got.page}, its modules ${got.A} of A, ${got.B} of B, ${got.failed} missing`,
  );

test('a good line gets the new version, no line gets the copy', async () => {
  const web = await browser();
  web.version = 'B';
  assert.deepEqual(await web.open(), { tab: 'tab1', page: 'B', A: 0, B: 60, failed: 0 });
  web.line = () => Infinity;
  assert.deepEqual(await web.open(), { tab: 'tab2', page: 'A', A: 60, B: 0, failed: 0 });
});

test('after an update, a line that drops a request now and then never gives a page of two versions', async () => {
  const web = await browser();
  web.version = 'B';
  let n = 0;
  web.line = url => (url === HOME ? 0.3 : ++n % 30 === 7 ? Infinity : 0.5);
  whole(await web.open(), 'dropped requests');
});

test('after an update, a slow line never gives a page of two versions', async () => {
  const web = await browser();
  web.version = 'B';
  let n = 0;
  web.line = url => (url === HOME ? 1 : 1 + (n++ % 8));
  const got = await web.open();
  whole(got, 'slow line');
  assert.equal(got.failed, 0);
  web.line = url => (url === HOME ? 9 : 0.2); // the page itself is too slow: then all of it comes from the copy, though the rest would be quick
  assert.deepEqual(await web.open(), { tab: 'tab2', page: 'A', A: 60, B: 0, failed: 0 });
});

test('with no update the copy fills every gap: a dropped request, a file the site has lost, the road into a tunnel', async () => {
  const web = await browser();
  let n = 0;
  web.line = url => (url === HOME ? 0.3 : ++n % 30 === 7 ? Infinity : n % 30 === 9 ? { status: 404 } : 0.5);
  const got = await web.open();
  assert.equal(got.failed, 0);
  web.line = () => Infinity;
  assert.equal(await web.ask('src/m3.js', got.tab), 'A');
  assert.equal(await web.ask('src/m4.js', 'a tab from before the worker was woken again'), 'A');
});

test('a worker that was put to sleep still knows which version a page is made of', async () => {
  const web = await browser();
  web.version = 'B';
  const got = await web.open();
  assert.equal(got.page, 'B');
  await sleep(1);
  web.nap();
  web.line = () => Infinity;
  assert.equal(await web.ask('src/m3.js', got.tab), 'failed', 'a file of A must not slip into a page of B');
});

test('a site that is updated while it is being copied is not kept half and half', async () => {
  const web = await browser();
  web.version = 'B';
  let n = 0;
  web.line = () => {
    if (++n === 30) web.version = 'C';
    return 0.01;
  };
  await web.keep();
  assert.ok(!(await (web.stores.get('sunbird-B') || new Map()).get(HOME + '.whole')), 'B is not called whole');
  web.line = () => 0.1;
  await web.keep();
  web.line = () => Infinity;
  const got = await web.open();
  assert.equal(got.page, 'C');
});

test('while a page runs from the copy, the copy stays: no newer one is put in its place', async () => {
  const web = await browser();
  web.version = 'B';
  web.line = () => Infinity;
  const old = await web.open();
  assert.equal(old.page, 'A');
  web.line = () => 0.01; // the line is back, and another page asks for the new version to be kept
  await web.open();
  await web.keep();
  assert.equal(await web.ask('src/m9.js', old.tab), 'A', 'the open page still gets its own files');
  web.tabs.shift(); // it is closed
  await web.keep();
  web.line = () => Infinity;
  assert.equal((await web.open()).page, 'B');
});
