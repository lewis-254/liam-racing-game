// The story: a few plain sentences before a race, and one press goes on. With `seconds` it is a caption in a film, which goes away by itself.
import { h } from '../dom.js';
import { STORY } from '../../story/script.js';
const HINT = { touch: 'Tap to drive', pad: 'Press A to drive', keys: 'Press Enter to drive' };
export default function story(C, { id = '', seconds = 0 } = {}, done) {
  const ev = C.eventById(id.split(':')[0]);
  const el = h(
    'div',
    { class: seconds ? 'caption' : '', 'aria-live': 'polite' },
    seconds
      ? h('p.so-cap', STORY[id])
      : h('section.cloth.hem-t.so-cloth.in-b', h('h2.so-name', ev?.name), h('p.so-text', STORY[id]), h('p.so-go', HINT[C.input()] || HINT.keys)),
  );
  const opened = performance.now();
  let timer = 0;
  const go = () => {
    if (performance.now() - opened > 350) done({ type: 'done' }); // the press that opened the race does not close this as well
  };
  el.addEventListener('pointerdown', e => {
    if (e.button) return;
    e.preventDefault();
    go();
  });
  return {
    el,
    cloth: ev?.world || 'farasi',
    mounted() {
      if (seconds) timer = setTimeout(() => done({ type: 'done' }), seconds * 1000);
    },
    destroy: () => clearTimeout(timer),
    /** A key still held from the driving repeats itself: that is nobody reading. */
    act(a, down, src, code, again) {
      if (down && !again && ['go', 'start', 'next', 'back'].includes(a)) go();
      return true;
    },
  };
}
