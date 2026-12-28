// Photo mode on the screen: the strip of cloth with everything on it, the postcard while it is being composed, and what happens at the shutter.
//   ui.add('photo', controls);  await ui.go('photo', { photo })      photo: the scene side, see game/photo.js
// What you see is what you get: the picture on the screen has the shape and the edges of the one that is saved.
import { h, calm } from '../../ui/dom.js';
import { drawField, clothFeel, CLOTH } from '../../ui/kanga.js';
import { clamp } from '../../core/math.js';
import { drawCard } from '../postcard.js';
import { LOOKS } from './looks.js';
import { LENS } from './orbit.js';
import { Hands, LEAN } from './hands.js';
import { dial, thumb, SIGNS } from './dials.js';
import { canSend, send, keep } from './darkroom.js';

const SIDE = '(orientation: landscape) and (max-height: 500px)'; // a phone held sideways: the strip hangs down the right
const HOW = {
  touch: [
    ['Drag', 'Walk round'],
    ['Pinch', 'Come closer'],
    ['Tap', 'Make it sharp'],
  ],
  mouse: [
    ['Drag', 'Walk round'],
    ['Scroll', 'Come closer'],
    ['Click', 'Make it sharp'],
  ],
  keys: [
    ['Arrows', 'Walk round'],
    ['Q', 'E', 'Away, closer'],
    ['Tab', 'The strip'],
    ['H', 'Hide the strip'],
    ['Enter', 'Save it'],
  ],
  pad: [
    ['Left stick', 'Walk round'],
    ['Right stick', 'Move the car'],
    ['LT', 'RT', 'Away, closer'],
    ['Y', 'Hide the strip'],
    ['X', 'Save it'],
  ],
};
const rem = () => parseFloat(getComputedStyle(document.documentElement).fontSize);
const learned = new Set(); // nobody needs to be told twice
const frames = n =>
  new Promise(ok => {
    const next = () => (n-- > 0 ? requestAnimationFrame(next) : ok());
    next();
  });

export function controls(C, { photo }, done) {
  const { world, facts } = photo,
    sends = canSend(),
    touch = matchMedia('(pointer: coarse)').matches;
  let bare = false,
    busy = false,
    leaving = false,
    tall = false,
    rested = 0,
    side = null,
    ready = null,
    gone = 0,
    age = 0,
    since = 9,
    shown = 0,
    lately = null;
  let lying = { x: 0, y: 0, w: 0, h: 0 }; // where the card lies on the screen, in CSS pixels

  // ── what is on the strip ───────────────────────────────────────────────────
  const looks = LOOKS.map(l => thumb(l.name, () => choose(l.id)));
  const kinds = { picture: thumb('Picture', () => become('picture')), card: thumb('Postcard', () => become('card')) };
  // Every dial runs from 0 to 1. A higher camera sees the car lower in the picture; lenses are counted by their logarithm, wide to long.
  const wide = Math.log(LENS.wide),
    long = Math.log(LENS.long);
  const lensAt = angle => (Math.log(angle) - wide) / (long - wide);
  const dials = [
    dial(C, {
      name: 'Height',
      sign: SIGNS.height,
      rest: () => 0.5 - photo.rest[1] / 1.7,
      get: () => 0.5 - photo.orbit.to.y / 1.7,
      set: v => photo.orbit.move(0, (0.5 - v) * 1.7 - photo.orbit.to.y),
    }),
    dial(C, {
      name: 'Tilt',
      sign: SIGNS.tilt,
      rest: () => 0.5,
      get: () => 0.5 + photo.orbit.to.roll / LEAN / 2,
      set: v => photo.orbit.lean((v - 0.5) * 2 * LEAN),
    }),
    dial(C, {
      name: 'Lens',
      sign: SIGNS.lens,
      rest: () => lensAt(LENS.plain),
      get: () => lensAt(photo.orbit.to.lens),
      set: v => photo.orbit.zoom(Math.exp(wide + (long - wide) * v)),
    }),
    dial(C, {
      name: 'Blur',
      sign: SIGNS.blur,
      get: () => photo.blur,
      set: v => {
        photo.blur = v;
      },
    }),
  ];
  const word = h('span', sends ? 'Send it' : 'Save it');
  const shutter = h('button.ph-save', { 'data-nav': '', 'data-quiet': '', type: 'button', onclick: () => take() }, word);
  const back = h('button.b.sml.ph-tab.l', { 'data-nav': '', type: 'button', onclick: () => leave() }, 'Back');
  const away = h('button.b.sml.ph-tab.r', { 'data-nav': '', type: 'button', onclick: () => hide(true) }, 'Hide');
  const strip = h(
    'section',
    h('div.ph-looks', { role: 'radiogroup', 'aria-label': 'Look' }, looks),
    h('div.ph-dials', dials),
    h('div.ph-kinds', { role: 'radiogroup', 'aria-label': 'What to make' }, Object.values(kinds)),
    shutter,
  );

  // ── what is above it ───────────────────────────────────────────────────────
  const table = h('canvas.ph-table', { 'aria-hidden': 'true' }); // the cloth the postcard lies on, and the postcard
  const view = h('div.ph-view', {
    'data-nav': '',
    'data-quiet': '',
    tabIndex: 0,
    role: 'group',
    'aria-label': 'The picture. The arrow keys walk round your car.',
  });
  const mark = h('i.ph-mark', { 'aria-hidden': 'true' }),
    flash = h('i.ph-flash', { 'aria-hidden': 'true' });
  const finder = h('i.ph-finder', { 'aria-hidden': 'true' }); // four corners: the keys move the picture now
  const how = h(
    'div.ph-how',
    Object.entries(HOW).map(([kind, rows]) =>
      h(
        'dl.keys.' + kind,
        rows.map(r =>
          h(
            'div',
            h(
              'dt',
              r.slice(0, -1).map(k => h('kbd', k)),
            ),
            h('dd', r.at(-1)),
          ),
        ),
      ),
    ),
  );
  const note = h('div.ph-note', { role: 'status' });
  const el = h('div', table, view, finder, flash, mark, back, away, how, strip, note);
  view._nav = {
    go: () => {
      take();
      return true;
    },
  };

  const hands = new Hands(view, photo, {
    tap: (x, y) => (bare ? hide(false) : focus(x, y)),
    take: () => take(),
    hide: () => hide(!bare),
    show: () => hide(false),
    look: (step, index) => choose(LOOKS[index ?? (LOOKS.findIndex(l => l.id === photo.look) + step + LOOKS.length) % LOOKS.length]?.id, true),
    leave: () => leave(),
    held: on => {
      if (me.scope) me.scope.dragging = on;
      view.classList.toggle('held', on);
    },
    used: what => learned.add(what),
  });
  // The cross of a gamepad: down from the picture to where you were, and down from the last dial to what comes after it.
  const goTo = e => {
    C.nav.focus(e, true);
    return true;
  };
  strip.addEventListener('focusin', e => {
    lately = e.target;
  });
  view._nav.down = () =>
    goTo(
      lately ||
        looks[
          Math.max(
            0,
            LOOKS.findIndex(l => l.id === photo.look),
          )
        ],
    );
  for (const d of dials) d._nav.down = () => !C.nav.find(d, 'down') && goTo(kinds[photo.kind]);

  /** Back to the pause menu. A picture that is being made is finished first: whoever pressed the shutter gets the picture. */
  function leave() {
    if (busy) leaving = true;
    else done();
  }

  // ── choosing ───────────────────────────────────────────────────────────────
  function choose(id, loud) {
    if (!id) return;
    if (loud && id !== photo.look) C.bus.emit('ui:move', {});
    photo.look = id;
    LOOKS.forEach((l, i) => looks[i].pick(l.id === id));
    since = 9;
  }
  function become(kind) {
    photo.setKind(kind);
    for (const k in kinds) kinds[k].pick(k === kind);
    layout();
  }
  function focus(x, y) {
    const { x: l, y: t, w, h: high } = photo.box,
      u = (x - l) / w,
      v = (y - t) / high;
    if (u < 0 || v < 0 || u > 1 || v > 1) return;
    photo.point(u * 2 - 1, 1 - v * 2);
    C.play('tick');
    Object.assign(mark.style, { left: `${x}px`, top: `${y}px` });
    const closing = [
      { opacity: 0, transform: 'scale(1.7)' },
      { opacity: 1, transform: 'none', offset: 0.18 },
      { opacity: 1, transform: 'none', offset: 0.7 },
      { opacity: 0, transform: 'none' },
    ];
    mark.animate(calm() ? [{ opacity: 1 }, { opacity: 0 }] : closing, { duration: 1000, easing: 'ease-out' });
  }
  /** Nothing but the picture. */
  function hide(on) {
    if (bare === on) return;
    bare = on;
    el.classList.toggle('bare', on);
    if (on) view.focus({ preventScroll: true });
    layout();
  }

  // ── where everything goes ──────────────────────────────────────────────────
  /** The part of the window that the strip leaves free, in CSS pixels. */
  function room() {
    const W = innerWidth,
      H = innerHeight;
    if (bare) return { w: W, h: H };
    const hem = parseFloat(getComputedStyle(strip, '::after')[side ? 'width' : 'height']) || 0;
    return side
      ? { w: Math.max(80, Math.round(strip.offsetLeft - hem) + 1), h: H }
      : { w: W, h: Math.max(80, Math.round(strip.offsetTop - hem) + 1) };
  }
  function layout() {
    if (!el.isConnected) return;
    const now = matchMedia(SIDE).matches;
    if (now !== side) {
      side = now;
      strip.className = 'cloth ph-strip ' + (side ? 'hem-l in-r side' : 'hem-t in-b');
      el.classList.toggle('side', side);
    }
    const free = room(),
      card = photo.kind === 'card';
    el.style.setProperty('--over', `${innerWidth - free.w}px`);
    el.style.setProperty('--under', `${innerHeight - free.h}px`);
    Object.assign(view.style, { width: `${free.w}px`, height: `${free.h}px` });
    tall = free.h > free.w;
    table.hidden = !card;
    el.classList.toggle('card', card);
    if (card) lay(free);
    else photo.window({ x: 0, y: 0, w: free.w, h: free.h });
    photo.compose(tall);
    const put = (e, x, y, w, high) => Object.assign(e.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${high}px` }),
      { x, y, w, h: high } = photo.box;
    put(flash, x, y, w, high);
    const edge = rem() * 0.8,
      top = back.offsetHeight + edge,
      out = rem() * 0.5;
    if (card)
      put(finder, lying.x - out, lying.y - out, lying.w + out * 2, lying.h + out * 2); // round the whole card
    else put(finder, x + edge, y + top, w - edge * 2, high - top - edge); // inside the picture, clear of the two tabs
    fitThumbs();
    since = 9;
  }
  /** Put the card on the table. The photograph shows through the hole in it. */
  function lay(free) {
    const px = Math.min(devicePixelRatio || 1, 3),
      css = getComputedStyle(view),
      pad = q => parseFloat(css['padding' + q]) || 0;
    const L = photo.card(tall),
      l = pad('Left'),
      t = pad('Top'),
      w0 = free.w - l - pad('Right'),
      h0 = free.h - t - pad('Bottom');
    const unit = Math.min(w0 / L.size[0], h0 / L.size[1]),
      snap = v => Math.round(v * px) / px;
    const w = snap(L.size[0] * unit),
      k = w / L.size[0],
      x = snap(l + (w0 - w) / 2),
      y = snap(t + (h0 - L.size[1] * k) / 2);
    const [a, b, c, d] = L.window;
    lying = { x, y, w, h: L.size[1] * k };
    photo.window({ x: Math.floor(x + a * k) - 1, y: Math.floor(y + b * k) - 1, w: Math.ceil(c * k) + 3, h: Math.ceil(d * k) + 3 });
    table.width = Math.round(free.w * px);
    table.height = Math.round(free.h * px);
    Object.assign(table.style, { width: `${free.w}px`, height: `${free.h}px` });
    const ctx = table.getContext('2d'),
      W = table.width,
      H = table.height,
      cloth = CLOTH[world].cloth,
      em = rem();
    ctx.fillStyle = cloth;
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 0.2;
    drawField(ctx, 0, 0, W, H, world, (em * px) / 26, { ground: cloth, mis: 0 });
    ctx.globalAlpha = 1;
    clothFeel(ctx, W, H, Math.max(1, Math.round(px)), false);
    ctx.fillStyle = 'rgba(8, 4, 24, .42)';
    ctx.fillRect((x + em * 0.4) * px, (y + em * 0.5) * px, w * px, L.size[1] * k * px);
    ctx.save();
    ctx.translate(x * px, y * px);
    drawCard(ctx, w * px, facts, tall);
    ctx.restore();
  }

  // ── the small prints ───────────────────────────────────────────────────────
  let mini = null;
  /** As many pixels as they have on the screen, and a very small postcard. */
  function fitThumbs() {
    const px = 2; // finer than the screen: dots and lines need it
    for (const t of [...looks, ...Object.values(kinds)]) {
      const w = Math.max(16, Math.round(t.canvas.clientWidth * px)),
        hi = Math.max(12, Math.round(t.canvas.clientHeight * px));
      if (t.canvas.width !== w || t.canvas.height !== hi) {
        t.canvas.width = w;
        t.canvas.height = hi;
      }
    }
    const c = kinds.card.canvas,
      L = photo.card(tall),
      k = Math.min(c.width / L.size[0], c.height / L.size[1]),
      w = Math.round(L.size[0] * k);
    if (mini?.w === w && mini.tall === tall) return;
    const sheet = h('canvas', { width: w, height: Math.round(L.size[1] * k) });
    drawCard(sheet.getContext('2d'), w, facts, tall);
    mini = { w, tall, sheet, window: L.window.map(v => v * k) };
  }
  /** The part of the picture round the car, for prints of this shape: x, y, width and height from the bottom left, from 0 to 1. */
  function crop(shape) {
    const { orbit, aspect } = photo,
      across = 2 * Math.max(0.5, orbit.depth(photo.cars[0].middle)) * orbit.tan * aspect;
    let w = clamp(6.2 / across, 0.15, 1),
      high = (w * aspect) / shape;
    if (high > 1) {
      w /= high;
      high = 1;
    }
    return [clamp(orbit.at.x / 2 + 0.5 - w / 2, 0, 1 - w), clamp(orbit.at.y / 2 + 0.5 - high / 2, 0, 1 - high), w, high];
  }
  async function reprint() {
    const { width: w, height: high } = looks[0].canvas;
    const pixels = await photo.press.samples(w, high, crop(w / high));
    if (!pixels || photo.closed || looks[0].canvas.width !== w || looks[0].canvas.height !== high) return;
    const all = new ImageData(new Uint8ClampedArray(pixels.buffer), w * LOOKS.length, high);
    looks.forEach((t, i) => t.canvas.getContext('2d').putImageData(all, -i * w, 0));
    const chosen = looks[LOOKS.findIndex(l => l.id === photo.look)].canvas;
    cover(kinds.picture.canvas, chosen, [0, 0, kinds.picture.canvas.width, kinds.picture.canvas.height]);
    const c = kinds.card.canvas,
      ctx = c.getContext('2d'),
      x = Math.round((c.width - mini.sheet.width) / 2),
      y = Math.round((c.height - mini.sheet.height) / 2),
      [a, b, cw, ch] = mini.window;
    ctx.clearRect(0, 0, c.width, c.height);
    cover(c, chosen, [x + a, y + b, cw, ch]);
    ctx.drawImage(mini.sheet, x, y);
  }
  /** Fill a box with a picture, cutting off what does not fit. */
  function cover(target, source, [x, y, w, high]) {
    const k = Math.min(source.width / w, source.height / high),
      sw = w * k,
      sh = high * k;
    target.getContext('2d').drawImage(source, (source.width - sw) / 2, (source.height - sh) / 2, sw, sh, x, y, w, high);
  }

  // ── the shutter ────────────────────────────────────────────────────────────
  async function take() {
    if (busy || photo.closed || performance.now() < rested) return;
    busy = true;
    el.classList.add('busy');
    word.textContent = 'One moment';
    C.play('shutter');
    if (touch)
      try {
        navigator.vibrate?.(14);
      } catch {
        /* not here */
      }
    flash.animate([{ opacity: C.save.data.settings.reducedFlashes || calm() ? 0.28 : 0.94 }, { opacity: 0 }], { duration: 340, easing: 'ease-out' });
    await frames(2); // let the flash be seen before the machine gets busy
    let print = null;
    try {
      print = await photo.take({ tall });
    } catch (e) {
      console.warn('[photo]', e);
    }
    busy = false;
    rested = performance.now() + 700; // a finger that was still tapping does not mean another one
    el.classList.remove('busy');
    word.textContent = sends ? 'Send it' : 'Save it';
    if (photo.closed) return;
    ready = print;
    if (!print) tell('That did not work', 'Try once more, or take it as a plain picture.');
    else if (sends) await hand();
    else store();
    if (leaving && !photo.closed && !note.querySelector('button')) done(); // a button means that there is still a question to answer
    leaving = false;
  }
  /** Give it to another app. Some phones want to be asked by a fresh tap, because making the picture took a while. */
  async function hand() {
    const said = await send(ready.blob, ready.name, `${facts.name}, ${facts.meaning.toLowerCase()}. From Turbo Dash: Sunbird`);
    if (photo.closed) return;
    if (said === 'sent') tell('Sent', 'It is on its way.');
    else if (said === 'ask') tell('Your picture is ready', '', 'Send it', hand);
    else if (said === 'cancelled') tell('Not sent', 'You can keep it instead.', 'Save it', store);
    else store();
  }
  function store() {
    keep(ready.blob, ready.name);
    tell('Saved', sends ? 'Look in your files.' : 'Look in your downloads.');
  }
  /** A small copy of the print slides out, with a word on how it went. */
  function tell(title, line, label, act) {
    const small = h('canvas'),
      from = ready?.canvas;
    if (from?.width > 1) {
      const px = Math.min(devicePixelRatio || 1, 2),
        k = (260 * px) / Math.max(from.width, from.height);
      small.width = Math.round(from.width * k);
      small.height = Math.round(from.height * k);
      const c = small.getContext('2d');
      c.imageSmoothingQuality = 'high';
      c.drawImage(from, 0, 0, small.width, small.height);
      from.width = from.height = 1; // the large one has done its work
      ready.small = small;
    }
    const again = () => {
      note.classList.remove('on');
      act();
    };
    const button = label && h('button.b.sml', { 'data-nav': '', type: 'button', onclick: again }, label);
    const said = h('div.ph-said', h('b.lil', title), line && h('span', line), button);
    note.replaceChildren(...[ready?.small, said].filter(Boolean));
    note.classList.remove('on');
    void note.offsetWidth;
    note.classList.add('on');
    clearTimeout(gone);
    gone = setTimeout(() => note.classList.remove('on'), label ? 14000 : 5600);
  }

  // ── every frame ────────────────────────────────────────────────────────────
  function frame(dt) {
    hands.frame(dt);
    dials.forEach(d => d.show());
    age += dt;
    since += dt;
    how.classList.toggle('off', age > 16 || (learned.has('turn') && learned.has('near')));
    if (photo.frames !== shown && since > 0.28 && !busy && photo.press.sheet) {
      since = 0;
      shown = photo.frames;
      reprint();
    }
  }

  const me = {
    el,
    cloth: world,
    first: view,
    back: () => (bare ? hide(false) : leave()),
    act: (name, down, from, code) => hands.act(name, down, from, code),
    mounted() {
      choose(photo.look);
      become(photo.kind);
    },
    resize: layout,
    destroy() {
      hands.free();
      clearTimeout(gone);
      if (ready?.canvas) ready.canvas.width = 1;
    },
  };
  photo.screen = { frame, resize: layout };
  return me;
}
