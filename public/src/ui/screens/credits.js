// The credits: one long length of our own cloth, pulled up past the scene. Hold anything to pull faster.
import { h, calm } from '../dom.js';
import { CREDITS } from '../../story/script.js';
import { Print, svg, dataUri } from '../prints/pen.js';
import { korosho } from '../prints/borders.js';
import { emblemOf, HOUSE } from '../kanga.js';
const nut = () => {
  const p = new Print();
  p.at(0, 4, 1, 0, () => p.ink('b', korosho()).ink('ink', 'M0 0Z'));
  return svg(p, HOUSE, { box: [-30, -44, 60, 88], cls: 'cr-nut' });
};
export default function credits(C, _, done) {
  const end = CREDITS.at(-1),
    rows = CREDITS.slice(1, end && !end[0] ? -1 : undefined),
    roll = h(
      'div.cr-roll',
      h('div.cr-crest', { html: svg(emblemOf('farasi'), HOUSE, { box: [-102, -102, 204, 204] }) }),
      h('h1.big', CREDITS[0][0]),
      h('p.cr-by', CREDITS[0][1]),
      rows.map(([a, b]) => [h('i.cr-mark', { html: nut() }), h('p.quiet', a), h('p.cr-name', b)]),
      end && !end[0] ? h('div.cr-jina', h('b', end[1]), h('span', 'Hurry, hurry has no blessing')) : null,
    );
  const el = h('div', h('div.cr-cloth', roll), h('button.b.sml.mp-back', { 'data-nav': '', onclick: () => done({ type: 'back' }) }, 'Back'));
  let y = 0,
    raf = 0,
    last = 0,
    fast = false,
    len = 0;
  const tick = now => {
    raf = requestAnimationFrame(tick);
    const dt = Math.min(0.05, (now - last) / 1000 || 0);
    last = now;
    y += dt * (fast ? 520 : Math.max(46, innerHeight * 0.075));
    if (y > len) {
      cancelAnimationFrame(raf);
      setTimeout(() => done({ type: 'back' }), 2600);
      y = len;
    }
    roll.style.transform = `translate3d(0,${-y}px,0)`;
  };
  const measure = () => {
    len = Math.max(0, roll.scrollHeight - innerHeight * 0.5 - (roll.lastChild.offsetHeight || 0) * 0.5);
  };
  el.addEventListener('pointerdown', e => {
    if (!e.target.closest('button')) fast = true;
  });
  for (const n of ['pointerup', 'pointercancel'])
    el.addEventListener(n, () => {
      fast = false;
    });
  el.addEventListener(
    'wheel',
    e => {
      y = Math.max(0, Math.min(len, y + e.deltaY));
    },
    { passive: true },
  );
  return {
    el,
    cloth: 'farasi',
    back: () => done({ type: 'back' }),
    mounted() {
      measure();
      if (calm()) {
        el.classList.add('still');
        return;
      }
      raf = requestAnimationFrame(tick);
    },
    resize: measure,
    destroy: () => cancelAnimationFrame(raf),
    act: (a, down) => {
      if (calm()) {
        if (a !== 'up' && a !== 'down') return false;
        if (down) el.firstChild.scrollBy({ top: a === 'up' ? -120 : 120 });
        return true;
      }
      if (a === 'down' || a === 'right') {
        fast = down;
        return true;
      }
      if (a === 'up') {
        if (down) y = Math.max(0, y - 160);
        return true;
      }
      return false;
    },
  };
}
