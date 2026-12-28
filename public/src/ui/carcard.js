// A car on a card: the drawing standing on a strip of road, its name, what it is like to drive, and left and right to change it.
import { h, calm } from './dom.js';
import { tooth, lock } from './icons.js';
import { carSvg } from './prints/cars.js';
const BARS = [
  ['speed', 'Speed'],
  ['accel', 'Punch'],
  ['grip', 'Grip'],
  ['drift', 'Drift'],
  ['weight', 'Weight'],
  ['boost', 'Boost'],
];
/** Which bought part makes what better. */
const PART = { speed: 'engine', accel: 'engine', grip: 'grip', boost: 'boost' };
/** Strings of beads, one for each thing a car can be good at. What was fitted in the garage is added in gold. */
export const bars = (C, id) => {
  const b = C.specs[id]?.bars || {},
    up = C.save.data.cars[id]?.up || {},
    all = k => Math.min(10, b[k] + (up[PART[k]] || 0));
  return h(
    'dl.bars',
    BARS.map(([k, name]) =>
      h(
        'div',
        h('dt', name),
        h(
          'dd',
          { 'aria-label': `${all(k)} of 10` },
          Array.from({ length: 10 }, (_, i) => h('i' + (i < b[k] ? '.on' : i < all(k) ? '.on.up' : ''))),
        ),
      ),
    ),
  );
};
export const picture = (C, id, look = C.carLook(id), edge = null) => carSvg(id, look.paint, look.paint2, { number: look.number, edge });
export const owned = C => Object.keys(C.specs).filter(id => C.save.hasCar(id));
/** o: { ids, value, onpick(id), stats, label } -> { el, pick(id), step(±1), value } */
export function carCard(C, { ids, value, onpick, stats = true, label = 'Car', look } = {}) {
  const show = h('div.cc-show'),
    name = h('b.mid'),
    means = h('span.quiet'),
    body = h('div.cc-body'),
    one = ids.length < 2;
  const el = h(
    'div.cc' + (one ? '.one' : ''),
    h('div.cc-road', show),
    h(
      'div.cc-name',
      { 'data-nav': one ? null : '', role: 'group', 'aria-label': label, tabIndex: -1 },
      h('button.cc-arrow', { tabIndex: -1, 'aria-label': 'Car before', onclick: () => step(-1) }, tooth('left')),
      h('p', name, means),
      h('button.cc-arrow', { tabIndex: -1, 'aria-label': 'Next car', onclick: () => step(1) }, tooth('right')),
    ),
    stats ? body : null,
  );
  let at = Math.max(0, ids.indexOf(value));
  const draw = dir => {
    const id = ids[at],
      i = C.carInfo(id),
      pic = h('div.cc-car', { html: picture(C, id, look?.(id), '#FFFDF6') }),
      old = [...show.children];
    show.append(pic);
    name.textContent = i.name;
    means.textContent = i.meaning;
    body.replaceChildren(bars(C, id));
    if (dir && !calm()) {
      old.forEach(o =>
        o
          .animate([{ transform: 'none' }, { transform: `translateX(${dir * 130}%)` }], { duration: 260, easing: 'ease-in', fill: 'forwards' })
          .finished.then(
            () => o.remove(),
            () => o.remove(),
          ),
      );
      pic.animate([{ transform: `translateX(${-dir * 130}%)` }, { transform: `translateX(${dir * 2}%)`, offset: 0.8 }, { transform: 'none' }], {
        duration: 420,
        easing: 'cubic-bezier(.2,.8,.3,1)',
      });
    } else old.forEach(o => o.remove());
  };
  const step = d => {
    if (one) return false;
    at = (at + d + ids.length) % ids.length;
    draw(d);
    C.bus.emit('ui:move', {});
    onpick?.(ids[at]);
    return true;
  };
  const nav = el.querySelector('[data-nav]');
  if (nav) nav._nav = { left: () => step(-1), right: () => step(1), go: () => step(1) };
  let x0 = null;
  show.parentNode.addEventListener('pointerdown', e => {
    x0 = e.clientX;
  });
  show.parentNode.addEventListener('pointerup', e => {
    if (x0 !== null && Math.abs(e.clientX - x0) > 30) step(e.clientX < x0 ? 1 : -1);
    x0 = null;
  });
  draw(0);
  return {
    el,
    step,
    nav,
    get value() {
      return ids[at];
    },
  };
}
/** One line of a form: a label and something to turn left or right. options: [[value, text], ...] */
export function picker(C, label, options, value, onpick) {
  let at = Math.max(
    0,
    options.findIndex(o => o[0] === value),
  );
  const b = h('b'),
    i0 = h('i'),
    i1 = h('i');
  const el = h('button.line', { 'data-nav': '', 'data-quiet': '' }, h('span', label), h('span.pick', i0, b, i1));
  const put = () => {
    b.textContent = options[at][1];
    el.setAttribute('aria-label', `${label}: ${options[at][1]}`);
  };
  const step = d => {
    if (options.length < 2) return true;
    at = (at + d + options.length) % options.length;
    put();
    C.bus.emit('ui:move', {});
    onpick(options[at][0]);
    return true;
  };
  i0.addEventListener('click', e => {
    e.stopPropagation();
    step(-1);
  });
  el.addEventListener('click', () => step(1));
  el._nav = { left: () => step(-1), right: () => step(1), go: () => step(1) };
  put();
  el.set = (o, v) => {
    options = o;
    at = Math.max(
      0,
      o.findIndex(q => q[0] === v),
    );
    put();
  };
  return el;
}
/** A string of beads, 0 to 1. */
export function beads(C, label, value, onset, n = 10) {
  const L = Array.from({ length: n }, () => h('i')),
    str = h('span.beads', L),
    el = h(
      'button.line',
      { 'data-nav': '', 'data-quiet': '', role: 'slider', 'aria-label': label, 'aria-valuemin': 0, 'aria-valuemax': n },
      h('span', label),
      str,
    );
  let v = Math.round(value * n);
  const put = () => {
    L.forEach((b, i) => {
      b.classList.toggle('on', i < v);
      b.classList.toggle('at', i === v - 1);
    });
    el.setAttribute('aria-valuenow', v);
  };
  const set = q => {
    q = Math.max(0, Math.min(n, q));
    if (q === v) return true;
    v = q;
    put();
    onset(v / n);
    C.bus.emit('ui:move', {});
    return true;
  };
  el._nav = { left: () => set(v - 1), right: () => set(v + 1), go: () => set(v >= n ? 0 : v + 1) };
  const from = e => {
    const r = str.getBoundingClientRect();
    set(Math.round(((e.clientX - r.left) / r.width) * n));
  };
  let on = false;
  str.addEventListener('pointerdown', e => {
    on = true;
    str.setPointerCapture(e.pointerId);
    from(e);
  });
  str.addEventListener('pointermove', e => on && from(e));
  for (const q of ['pointerup', 'pointercancel'])
    str.addEventListener(q, () => {
      on = false;
    });
  put();
  return el;
}
export const lockNote = text => h('p.locked', lock(), text);
