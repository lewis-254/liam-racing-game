// The parts of the strip under a photograph.
//   dial(C, { name, rest, get, set, sign })    a string of beads with one large bead that slides.
//                                              It carries a small drawing of what it does, and the drawing does it too
//   thumb(name, onclick)                       a very small print with a word under it
// A dial is never told its value: every frame it looks for itself (dial.show()), because fingers on the picture move the same things.
import { h, frag } from '../../ui/dom.js';
import { clamp } from '../../core/math.js';

const BEADS = 9,
  STEP = 1 / 20;

export function dial(C, { name, rest = () => 0, get, set, sign }) {
  const drawing = frag(`<svg viewBox="0 0 24 24" class="ph-sign" aria-hidden="true"><g fill="currentColor"></g></svg>`),
    ink = drawing.firstElementChild;
  const bead = h('b'),
    string = h(
      'span.ph-string',
      Array.from({ length: BEADS }, () => h('i')),
      bead,
    );
  const el = h(
    'button.line.ph-dial',
    { 'data-nav': '', 'data-quiet': '', type: 'button', role: 'slider', 'aria-label': name, 'aria-valuemin': 0, 'aria-valuemax': 100 },
    drawing,
    h('span.ph-word', name),
    string,
  );
  let shown = -1,
    held = false;

  /** Put the bead where the picture is. */
  el.show = () => {
    const v = clamp(get(), 0, 1);
    if (Math.abs(v - shown) < 0.0015) return;
    if (held && Math.round(v * (BEADS - 1)) !== Math.round(shown * (BEADS - 1))) C.bus.emit('ui:move', {}); // the beads can be heard going by
    shown = v;
    bead.style.left = `${v * 100}%`;
    ink.innerHTML = sign(v);
    el.setAttribute('aria-valuenow', Math.round(v * 100));
  };
  const put = v => {
    v = clamp(v, 0, 1);
    set(Math.abs(v - rest()) < STEP * 0.8 ? rest() : v); // it likes to stop where it began
    return true;
  };
  const from = e => {
    const r = string.getBoundingClientRect();
    put((e.clientX - r.left) / r.width);
  };
  const step = d => {
    const v = clamp(get() + d * STEP, 0, 1),
      r = rest();
    set(Math.abs(v - r) < STEP * 0.5 ? r : v);
    C.bus.emit('ui:move', {});
    return true;
  };

  el._nav = { left: () => step(-1), right: () => step(1), go: () => put(rest()) };
  el.addEventListener('pointerdown', e => {
    if (e.button) return;
    held = true;
    el.classList.add('held');
    el.setPointerCapture(e.pointerId);
    from(e);
  });
  el.addEventListener('pointermove', e => held && from(e));
  for (const q of ['pointerup', 'pointercancel', 'lostpointercapture'])
    el.addEventListener(q, () => {
      held = false;
      el.classList.remove('held');
    });
  el.addEventListener('dblclick', () => put(rest()));
  return el;
}

/* ---- the drawings: 24 units square, one ink ---- */
const at = (x, y) => `${x.toFixed(2)} ${y.toFixed(2)}`;
export const SIGNS = {
  /** A camera on a pole. */
  height(v) {
    const y = 18.5 - v * 13;
    return `<path d="M2 21.6H22V23.4H2ZM11.1 ${y.toFixed(1)}H12.9V22H11.1Z"/><path d="M5.5 ${(y - 3.6).toFixed(1)}h9v7.2h-9ZM14.5 ${y.toFixed(1)}l5 -3.6v7.2Z"/>`;
  },
  /** The horizon in a round window. */
  tilt(v) {
    return `<path fill-rule="evenodd" d="M12 1A11 11 0 1 0 12 23A11 11 0 1 0 12 1ZM12 3A9 9 0 1 1 12 21A9 9 0 1 1 12 3Z"/><path transform="rotate(${((0.5 - v) * -50).toFixed(1)} 12 12)" d="M3.6 12H20.4A8.4 8.4 0 0 1 3.6 12Z"/>`;
  },
  /** How much the lens takes in. */
  lens(v) {
    const k = 10.4 - v * 8.2;
    return `<path d="M3 12L${at(20.4, 12 - k)}L${at(20.4, 12 + k)}Z"/><path d="M1 8.4H4V15.6H1Z"/>`;
  },
  /** One thing is sharp and the rest goes soft. */
  blur(v) {
    const n = 9,
      r = 0.5 + v * 2.1;
    const dots = Array.from({ length: n }, (_, i) => {
      const a = (i * Math.PI * 2) / n - Math.PI / 2;
      return `<circle cx="${(12 + Math.cos(a) * 8.8).toFixed(2)}" cy="${(12 + Math.sin(a) * 8.8).toFixed(2)}" r="${r.toFixed(2)}"/>`;
    });
    return `<circle cx="12" cy="12" r="4.6"/><g opacity="${(1 - v * 0.4).toFixed(2)}">${dots.join('')}</g>`;
  },
};

/** A small print to press on: canvas, word, and a pinked edge when it is the one. */
export function thumb(name, onclick) {
  const canvas = h('canvas');
  const el = h('button.ph-thumb', { 'data-nav': '', type: 'button', role: 'radio', 'aria-checked': 'false', onclick }, canvas, h('span', name));
  el.canvas = canvas;
  el.pick = on => {
    el.classList.toggle('on', on);
    el.setAttribute('aria-checked', String(on));
  };
  return el;
}
