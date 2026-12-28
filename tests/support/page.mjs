// Just enough of a web page for the whole of game.js to load in Node. Every element can do everything and does nothing. Import it before the game.
const anything = () =>
  new Proxy(function () {}, {
    get: (t, k) => (k === 'then' ? undefined : k === Symbol.toPrimitive ? () => '' : (t[k] ?? anything())),
    set: (t, k, v) => {
      t[k] = v;
      return true;
    },
    apply: () => anything(),
    construct: () => anything(),
  });

let heard = {};
globalThis.addEventListener = (name, run, o) => {
  (heard[name] ||= []).push({ run, first: o === true || !!o?.capture, once: !!o?.once });
};
globalThis.removeEventListener = (name, run) => {
  heard[name] = (heard[name] || []).filter(l => l.run !== run);
};
/** Something happens in the window. As in a browser, whoever asked to be first hears it first, and may keep it from the others. */
export function happen(name, e = {}) {
  let stopped = false;
  const event = {
    type: name,
    timeStamp: performance.now(),
    preventDefault() {},
    stopPropagation() {},
    stopImmediatePropagation() {
      stopped = true;
    },
    ...e,
  };
  for (const l of [...(heard[name] || [])].sort((a, b) => b.first - a.first)) {
    if (stopped) return;
    if (l.once) removeEventListener(name, l.run);
    l.run(event);
  }
}
/** Nobody listens any more. */
export const forget = () => {
  heard = {};
};

/** What the browser has stored for this site. */
export const disk = new Map();
// there is no `window`: that is how the sound knows that nobody is listening, and does not start to make its samples
Object.assign(globalThis, {
  document: anything(),
  localStorage: { getItem: k => disk.get(k) ?? null, setItem: (k, v) => disk.set(k, String(v)), removeItem: k => disk.delete(k) },
  matchMedia: () => ({ matches: false }),
  location: { origin: 'http://localhost', hostname: 'localhost', pathname: '/', search: '', hash: '', href: '', reload() {} },
  history: { replaceState() {} },
  screen: {},
  innerWidth: 1280,
  innerHeight: 720,
  requestAnimationFrame: () => 0,
  Path2D: class {
    addPath() {}
  },
});
