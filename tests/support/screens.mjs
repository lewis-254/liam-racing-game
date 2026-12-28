// A small web page for the real screens, the real Nav and the real race display to live on in Node: a tree of elements, focus, events that travel
// down and up again, one gamepad, and a clock that only moves when it is told to. Nothing is laid out and nothing is drawn. Import it before the game.

// ── the clock ──
const later = globalThis.setImmediate,
  timers = new Map(),
  frames = new Map();
let now = 1000,
  ids = 1;
performance.now = () => now;
const set = (run, ms = 0, every = 0) => {
  timers.set(++ids, { run, at: now + ms, every });
  return ids;
};
Object.assign(globalThis, {
  setTimeout: (run, ms) => set(run, ms),
  setInterval: (run, ms) => set(run, ms, Math.max(1, ms)),
  clearTimeout: i => {
    timers.delete(i);
  },
  clearInterval: i => {
    timers.delete(i);
  },
  requestAnimationFrame: run => {
    frames.set(++ids, run);
    return ids;
  },
  cancelAnimationFrame: i => {
    frames.delete(i);
  },
});
/** Let time pass: timers when they are due, sixty frames a second, and everything that was promised in between. */
export async function pass(ms) {
  for (const end = now + ms; now < end;) {
    const frame = Math.floor(now / 16);
    now += 4;
    for (const [i, t] of [...timers]) {
      if (t.at > now || !timers.has(i)) continue;
      if (t.every) t.at = now + t.every;
      else timers.delete(i);
      t.run();
    }
    if (Math.floor(now / 16) !== frame) {
      const due = [...frames.values()];
      frames.clear();
      for (const run of due) run(now);
    }
    await new Promise(r => later(r));
  }
}
export const clock = {
  get now() {
    return now;
  },
  get timers() {
    return timers.size;
  },
  get frames() {
    return frames.size;
  },
};

// ── the tree ──
const camel = s => s.replace(/-(\w)/g, (_, c) => c.toUpperCase()),
  dash = s => s.replace(/[A-Z]/g, c => '-' + c.toLowerCase());
const safe = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const fits = (el, part) =>
  (part.match(/^\w+|\.[\w-]+|\[[^\]]+\]/g) || []).every(s => {
    if (s[0] === '.') return el.classList.contains(s.slice(1));
    if (s[0] === '[') {
      const [, name, value] = s.match(/^\[([\w-]+)(?:=["']?([^"'\]]*)["']?)?\]$/);
      return value === undefined ? el.hasAttribute(name) : el.getAttribute(name) === value;
    }
    return el.tagName === s.toUpperCase();
  });
const answers = (el, query) =>
  query.split(',').some(q => {
    const parts = q.trim().split(/\s+/);
    if (!fits(el, parts.pop())) return false;
    for (let e = el.parentNode; parts.length; e = e.parentNode) {
      if (!e) return false;
      if (fits(e, parts.at(-1))) parts.pop();
    }
    return true;
  });
const pen = () =>
  new Proxy(
    { measureText: s => ({ width: String(s).length * 8 }) },
    {
      get: (t, k) => t[k] ?? (() => ({ addColorStop() {} })),
      set: (t, k, v) => {
        t[k] = v;
        return true;
      },
    },
  );
class Text {
  constructor(s) {
    this.nodeType = 3;
    this.data = String(s);
  }
  get textContent() {
    return this.data;
  }
  remove() {
    this.parentNode?.take(this);
  }
}

export class El {
  nodeType = 1;
  parentNode = null;
  childNodes = [];
  heard = {};
  attrs = new Map();
  raw = '';
  hidden = false;
  disabled = false;
  value = '';
  title = '';
  tabIndex = undefined;
  maxLength = -1;
  type = '';
  width = 300;
  height = 150;
  clientWidth = 400;
  clientHeight = 300;
  offsetWidth = 400;
  offsetHeight = 300;
  offsetLeft = 0;
  offsetTop = 0;
  scrollWidth = 400;
  scrollHeight = 300;
  scrollTop = 0;
  scrollLeft = 0;
  constructor(tag = 'div') {
    this.tagName = tag.toUpperCase();
    const names = new Set();
    this.names = names;
    this.classList = {
      add: (...a) => a.forEach(c => names.add(c)),
      remove: (...a) => a.forEach(c => names.delete(c)),
      contains: c => names.has(c),
      toggle: (c, on = !names.has(c)) => {
        on ? names.add(c) : names.delete(c);
        return on;
      },
    };
    this.style = {
      setProperty(k, v) {
        this[k] = v;
      },
      removeProperty(k) {
        delete this[k];
      },
    };
    this.dataset = new Proxy(
      {},
      {
        get: (_, k) => this.attrs.get('data-' + dash(String(k))),
        set: (_, k, v) => {
          this.attrs.set('data-' + dash(k), String(v));
          return true;
        },
      },
    );
    if (tag === 'template') this.content = { firstElementChild: null };
  }
  get className() {
    return [...this.names].join(' ');
  }
  set className(v) {
    this.names.clear();
    for (const c of String(v).split(/\s+/)) if (c) this.names.add(c);
  }
  setAttribute(k, v) {
    if (k === 'class') this.className = v;
    else this.attrs.set(k, String(v));
  }
  getAttribute(k) {
    return this.attrs.get(k) ?? null;
  }
  hasAttribute(k) {
    return this.attrs.has(k);
  }
  removeAttribute(k) {
    this.attrs.delete(k);
  }
  get children() {
    return this.childNodes.filter(n => n.nodeType === 1);
  }
  get firstChild() {
    return this.childNodes[0] || null;
  }
  get lastChild() {
    return this.childNodes.at(-1) || null;
  }
  get firstElementChild() {
    return this.children[0] || null;
  }
  put(i, kids) {
    for (const k of kids) {
      const n = k?.nodeType ? k : new Text(k);
      n.remove();
      n.parentNode = this;
      this.childNodes.splice(i++, 0, n);
    }
  }
  take(n) {
    const i = this.childNodes.indexOf(n);
    if (i < 0) return;
    const lost = n.contains?.(active);
    this.childNodes.splice(i, 1);
    n.parentNode = null;
    if (lost) active = body;
  }
  append(...kids) {
    this.put(this.childNodes.length, kids);
  }
  prepend(...kids) {
    this.put(0, kids);
  }
  after(...kids) {
    this.parentNode.put(this.parentNode.childNodes.indexOf(this) + 1, kids);
  }
  replaceChildren(...kids) {
    this.raw = '';
    for (const n of [...this.childNodes]) this.take(n);
    this.append(...kids);
  }
  replaceWith(...kids) {
    const p = this.parentNode,
      i = p.childNodes.indexOf(this);
    p.take(this);
    p.put(i, kids);
  }
  remove() {
    this.parentNode?.take(this);
  }
  cloneNode() {
    const e = new El(this.tagName.toLowerCase());
    e.className = this.className;
    return e;
  }
  get textContent() {
    return this.childNodes.map(n => n.textContent).join('');
  }
  set textContent(v) {
    this.replaceChildren(...(v === '' ? [] : [String(v)]));
  }
  /** What is given as markup is kept as it came; the rest is written out, with its text made safe. */
  get innerHTML() {
    return (
      this.raw ||
      this.childNodes
        .map(n =>
          n.nodeType === 3 ? safe(n.data) : `<${n.tagName.toLowerCase()} class="${n.className}">${n.innerHTML}</${n.tagName.toLowerCase()}>`,
        )
        .join('')
    );
  }
  set innerHTML(v) {
    this.replaceChildren();
    this.raw = String(v);
    if (this.content) {
      this.content.firstElementChild = new El(/^<(\w+)/.exec(v)?.[1] || 'div');
      this.content.firstElementChild.raw = String(v);
    }
  }
  get isConnected() {
    return html.contains(this);
  }
  contains(e) {
    for (; e; e = e.parentNode) if (e === this) return true;
    return false;
  }
  closest(q) {
    for (let e = this; e; e = e.parentNode) if (answers(e, q)) return e;
    return null;
  }
  matches(q) {
    return answers(this, q);
  }
  querySelectorAll(q) {
    return this.children.flatMap(e => [...(answers(e, q) ? [e] : []), ...e.querySelectorAll(q)]);
  }
  querySelector(q) {
    return this.querySelectorAll(q)[0] || null;
  }
  /** one below the other, in the order of the page */
  getBoundingClientRect() {
    const top = html.querySelectorAll('*').indexOf(this) * 50;
    return { left: 0, right: 200, top, bottom: top + 40, width: 200, height: 40 };
  }
  get offsetParent() {
    if (!this.isConnected) return null;
    for (let e = this; e; e = e.parentNode) if (e.hidden) return null;
    return body;
  }
  addEventListener(name, run, o) {
    (this.heard[name] ||= []).push({ run, first: o === true || !!o?.capture });
  }
  removeEventListener(name, run) {
    this.heard[name] = (this.heard[name] || []).filter(l => l.run !== run);
  }
  click() {
    if (!this.disabled) fire(this, 'click');
  }
  /** As in a browser: what is hidden, switched off or lies under another screen cannot be given the focus. */
  focus() {
    if (active === this || !this.offsetParent || this.disabled || !(this.tabIndex !== undefined || /^(BUTTON|INPUT|A)$/.test(this.tagName))) return;
    for (let e = this; e; e = e.parentNode) if (e.inert || e.classList.contains('under')) return;
    active.blur?.();
    active = this;
    fire(this, 'focus', { alone: true });
    fire(this, 'focusin');
  }
  blur() {
    if (active !== this) return;
    active = body;
    fire(this, 'blur', { alone: true });
  }
  get inert() {
    return !!this._inert;
  }
  set inert(v) {
    this._inert = v;
    if (v && this.contains(active)) active = body;
  }
  select() {}
  submit() {
    fire(this, 'submit');
  }
  setPointerCapture() {}
  scrollBy({ top = 0 }) {
    this.scrollTop += top;
  }
  scrollTo({ top = this.scrollTop }) {
    this.scrollTop = top;
  }
  animate() {
    return { finished: Promise.resolve(), cancel() {} };
  }
  getContext() {
    return (this.pen ||= pen());
  }
}

// ── the window ──
const html = new El('html'),
  head = new El('head'),
  body = new El('body'),
  win = new El('window');
let active = body;
html.append(head, body);
globalThis.document = {
  nodeType: 9,
  documentElement: html,
  head,
  body,
  hidden: false,
  heard: {},
  fonts: { load: async () => {} },
  get activeElement() {
    return active;
  },
  createElement: tag => new El(tag),
  createElementNS: (_, tag) => new El(tag),
  createTextNode: s => new Text(s),
  querySelector: q => html.querySelector(q),
  querySelectorAll: q => html.querySelectorAll(q),
  addEventListener: El.prototype.addEventListener,
  removeEventListener: El.prototype.removeEventListener,
};
/** An event on its way: down from the window to where it happens, and up again. Resolves to the event, so a test can see what became of it. */
export function fire(target, type, more = {}) {
  let stop = 0;
  const e = {
    type,
    target,
    button: 0,
    detail: 0,
    pointerId: 1,
    timeStamp: now,
    defaultPrevented: false,
    preventDefault() {
      e.defaultPrevented = true;
    },
    stopPropagation() {
      stop ||= 1;
    },
    stopImmediatePropagation() {
      stop = 2;
    },
    ...more,
  };
  const way = [];
  for (let n = target === win ? null : target; n; n = n.parentNode) way.push(n);
  way.push(document, win);
  const at = (n, first) => {
    for (const l of [...(n.heard[type] || [])]) if (stop < 2 && l.first === first) l.run(e);
    if (!first && stop < 2) n['on' + type]?.(e);
  };
  if (e.alone) {
    at(target, true);
    at(target, false);
    return e;
  }
  for (const n of [...way].reverse()) {
    if (stop) return e;
    at(n, true);
  }
  for (const n of way) {
    if (stop) return e;
    at(n, false);
  }
  return e;
}

/** What the browser has stored for this site, what it says about the device, and the gamepad: change them as a test needs. */
export const disk = new Map(),
  device = { calm: false, coarse: false, pad: null };
const button = () => ({ pressed: false, value: 0 });
export const gamepad = (mapping = 'standard') => ({ connected: true, mapping, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, button) });
Object.assign(globalThis, {
  window: globalThis,
  innerWidth: 1280,
  innerHeight: 720,
  devicePixelRatio: 1,
  screen: {},
  addEventListener: (...a) => win.addEventListener(...a),
  removeEventListener: (...a) => win.removeEventListener(...a),
  localStorage: { getItem: k => disk.get(k) ?? null, setItem: (k, v) => disk.set(k, String(v)), removeItem: k => disk.delete(k) },
  location: {
    origin: 'http://localhost',
    hostname: 'localhost',
    pathname: '/',
    search: '',
    hash: '',
    reloads: 0,
    reload() {
      this.reloads++;
    },
  },
  matchMedia: q => ({ matches: q.includes('reduced-motion') ? device.calm : q.includes('coarse') ? device.coarse : false, addEventListener() {} }),
  getComputedStyle: () => ({ fontSize: '16px' }),
  Path2D: class {
    constructor() {
      return pen();
    }
  },
  Image: class extends El {
    constructor() {
      super('img');
    }
    async decode() {}
  },
  ResizeObserver: class {
    observe() {}
    disconnect() {}
  },
  MutationObserver: class {
    observe() {}
    disconnect() {}
  },
});
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { getGamepads: () => (device.pad ? [device.pad] : []) } });

// ── the player ──
export const here = () => active;
export const key = (code, type = 'keydown', more = {}) => fire(active, type, { code, ...more });
/** Press a key and let it go again a moment later. */
export async function press(code, ms = 60) {
  key(code);
  await pass(ms);
  key(code, 'keyup');
  await pass(20);
}
export const push = (n, on = true) => {
  device.pad.buttons[n] = { pressed: on, value: on ? 1 : 0 };
};
export const point = (el, type, kind = 'touch', more = {}) => fire(el, type, { pointerType: kind, clientX: 0, clientY: 0, ...more });
/** A finger, or the mouse: down, up, and the click that follows. */
export async function tap(el, kind = 'touch', ms = 60) {
  point(el, 'pointerdown', kind);
  await pass(ms);
  point(el, 'pointerup', kind);
  if (el.isConnected) fire(el, 'click', { detail: 1 });
  await pass(20);
}
/** The button that says this. */
export const labelled = (box, words) => box.querySelectorAll('button').find(b => b.textContent.includes(words));
