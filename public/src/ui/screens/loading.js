// Loading: the world's cloth fills the screen, a sewn label says where you are going, and your car drives along the hem as the road is built.
import { h, frag, calm } from '../dom.js';
import { useCloth } from '../kanga.js';
import { carSvg } from '../prints/cars.js';
export default function loading(C, { world = 'farasi', title, line } = {}) {
  const look = C.carLook(C.save.data.car),
    W = C.worlds[world];
  const car = h('div.ld-car', { html: carSvg(C.save.data.car, look.paint, look.paint2, { number: look.number, edge: '#FFFDF6' }) }),
    thread = h('i.ld-thread'),
    road = h('div.ld-road', h('div.ld-run', thread), car);
  const el = h(
    'div.ld',
    { role: 'status', 'aria-label': `Loading ${title || W?.name || ''}`, 'data-cloth': useCloth(world) },
    title ? h('div.ld-label', h('h1' + (world === 'jiji' ? '.bus' : ''), title), line ? h('p', line) : null) : null,
    road,
  );
  let at = 0,
    gone = false;
  const move = (k, ms) => {
    const w = road.clientWidth || innerWidth * 0.7;
    car.style.transition = thread.style.transition = calm() ? 'none' : `transform ${ms}ms cubic-bezier(.2,.6,.4,1)`;
    car.style.transform = `translate3d(${k * w}px,0,0)`;
    thread.style.transform = `translate3d(${(k - 1) * 100}%,0,0)`;
  };
  el.leave = () => el.classList.add('out');
  const ready = C.wipe.cover(world).then(() => {
    if (gone) return;
    const s = C.wipe.sheets.at(-1);
    if (s) s.label = el;
    C.wipe.el.append(el);
    void el.offsetWidth;
    move(Math.max(at, 0.04), 300);
  });
  // a little ahead of the truth, slowly, so the car never stands still while the work is going on
  const set = k => {
    k = Math.max(at, Math.min(1, k || 0));
    if (k === at && at) return;
    at = k;
    if (el.isConnected) move(k >= 1 ? 1 : Math.min(0.97, k + 0.07), k >= 1 ? 320 : 2600);
  };
  // The world did not arrive (a file that would not load, half way through an evening). The cloth stays where it is and asks what to do next:
  // nothing is lost, and nobody has to reload the page. -> Promise of 'retry' or 'leave'. After 'retry' the same screen counts from the start again.
  const fail = ({ leave = true } = {}) =>
    new Promise(res => {
      ready.then(() => {
        let scope = null;
        const pick = a => {
          C.nav.pop(scope);
          box.remove();
          el.classList.remove('failed');
          at = 0;
          move(0.04, 300);
          res(a);
        };
        const again = h('button.b', { 'data-nav': '', onclick: () => pick('retry') }, 'Try again'),
          out = leave ? h('button.b.sml', { 'data-nav': '', onclick: () => pick('leave') }, 'Back to the menu') : null;
        const box = h(
          'div.ld-fail',
          { role: 'alertdialog', 'aria-label': 'That road got lost' },
          h('h1', 'That road got lost'),
          h('p', 'It did not load. Nothing you have won is gone.'),
          h('div.row', again, out),
        );
        el.classList.add('failed');
        el.append(box);
        C.play('denied');
        scope = C.nav.push({ el: box, first: again, back: leave ? () => pick('leave') : null });
      });
    });
  return {
    set,
    fail,
    done: async () => {
      await ready;
      set(1);
      await new Promise(r => setTimeout(r, calm() ? 60 : 380));
      gone = true;
    },
  };
}
