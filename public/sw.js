// Keeps a copy of the whole game, so that it also opens in a car, on a plane or up a mountain.
//
// With a connection you always get the newest files: the copy is only used when the network does not answer. A copy is always one complete
// version (files.json says which files and which version), never a mixture. The first Turbo Dash in classic/ is left alone.
const HOME = new URL('./', self.location).href,
  NAME = 'sunbird-',
  WHOLE = HOME + '.whole',
  PATIENCE = 6000;
const mine = url => url.startsWith(HOME) && !url.startsWith(HOME + 'classic/');
const bare = url => url.split(/[?#]/)[0];

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

/** The newest complete copy, or nothing. */
async function copy() {
  for (const name of (await caches.keys()).reverse()) {
    if (!name.startsWith(NAME)) continue;
    const box = await caches.open(name);
    if (await box.match(WHOLE)) return box;
  }
  return null;
}

/** Which side each open page is on: 'copy', or the version that was on the site when the page came from there (a promise; null if the site did not say). */
const pages = new Map();
/** A browser puts this worker to sleep after half a minute and forgets the map above, so each page's side is also written down. */
const BOOK = 'pages-of-sunbird',
  leaf = id => HOME + '.page/' + id;
async function remember(id, side) {
  pages.set(id, side);
  const book = await caches.open(BOOK);
  for (const r of (await book.keys?.()) || []) if (!(await self.clients.get?.(r.url.split('/').pop()))) await book.delete(r); // pages that were closed
  const version = await side;
  if (version) await book.put(leaf(id), new Response(version));
}
async function sideOf(id) {
  if (!pages.has(id)) {
    const r = await (await caches.open(BOOK)).match(leaf(id));
    if (r) pages.set(id, await r.text());
  }
  return pages.get(id);
}
const good = r => !!r && (r.ok || r.type === 'opaqueredirect');
const live = () =>
  fetch(HOME + 'files.json', { cache: 'no-cache' })
    .then(r => r.json())
    .then(list => list.version)
    .catch(() => null);

self.addEventListener('fetch', e => {
  const { request } = e;
  if (request.method !== 'GET' || !mine(request.url)) return;
  e.respondWith(
    (async () => {
      const box = await copy(),
        kept = await box?.match(bare(request.url));
      if (!kept) return fetch(request);
      const page = request.mode === 'navigate',
        id = page ? e.resultingClientId : e.clientId;
      if (!page && (await sideOf(id)) === 'copy') return kept; // a page that was opened from the copy gets all of it from there
      const going = fetch(request).catch(() => null),
        late = new Promise(ok => setTimeout(ok, PATIENCE, null));
      const fresh = await Promise.race([going, late]);
      if (page) {
        const noted = remember(id, good(fresh) ? live() : 'copy').catch(() => {});
        e.waitUntil?.(noted);
      }
      if (good(fresh)) return fresh;
      // The line has let a page from the site down. The copy fills the gap only if it is the very version the page is made of;
      // after an update it is not, and then the file has to come from the site, however long that takes.
      const site = page ? undefined : await sideOf(id);
      if (site === undefined || site === (await (await box.match(WHOLE)).text())) return kept;
      return (await going) || Response.error();
    })(),
  );
});

/** The game asks for this once it is up and running and the line is quiet. */
async function keep() {
  // a page that runs from the copy still needs it: changing copies under it would mix two versions
  for (const c of (await self.clients.matchAll?.({ includeUncontrolled: true })) || []) if ((await sideOf(c.id)) === 'copy') return;
  const { version, files } = await (await fetch(HOME + 'files.json', { cache: 'no-cache' })).json(),
    name = NAME + version,
    box = await caches.open(name);
  if (!(await box.match(WHOLE))) {
    for (const url of ['', ...files].map(f => HOME + f)) {
      if (await box.match(url)) continue;
      const r = await fetch(url, { cache: 'no-cache' });
      if (!r.ok) throw new Error(`${url} ${r.status}`);
      await box.put(url, r);
    }
    if ((await live()) !== version) {
      await caches.delete(name);
      throw new Error('the site changed while it was being copied');
    } // half of one version and half of the next: try again next time
    await box.put(WHOLE, new Response(version));
  }
  for (const old of await caches.keys()) if (old.startsWith(NAME) && old !== name) await caches.delete(old);
}
let busy = null;
self.addEventListener('message', e => {
  if (e.data === 'keep')
    e.waitUntil(
      (busy ||= keep()
        .catch(() => {})
        .finally(() => {
          busy = null;
        })),
    );
});
