// The film of your race, and what to do with it afterwards. While it runs there is only a way out, and it keeps out of the picture until somebody moves.
// film: the Film (game/film/index.js). It tells this screen when the film begins and when it is over.
import { h } from '../dom.js';
import { place } from '../room.js';

const PATIENCE = 2400; // milliseconds until the way out goes away again
const KEEP = {
  ask: 'Save the film',
  busy: 'Saving',
  saved: 'Saved to your downloads',
  shared: 'Sent',
  cancelled: 'Save the film',
  failed: 'This browser would not save it',
};

export default function filmScreen(C, { film }, done) {
  const back = h('button.b.sml.fm-back', { 'data-nav': '', onclick: () => leave() }, 'Back');
  const keep = h('button.b.r-main', { 'data-nav': '', onclick: () => save() }, KEEP.ask);
  const again = h('button.b', { 'data-nav': '', onclick: () => replay() }, 'Watch it again');
  const enough = h('button.b', { 'data-nav': '', onclick: () => leave() }, 'Done');
  const panel = h('section.cloth.hem-r.fm-end', { hidden: true }, h('h1.mid', 'That was your race'), h('div.fm-row', keep, again, enough));
  const way = h('div.fm-way.cloth', { hidden: true }, back);
  const el = h('div', film.titles.el, way, panel);
  let timer = 0,
    over = false,
    gone = false;

  /** Somebody moved: offer the way out for a moment. */
  function stir() {
    if (over || gone) return;
    way.hidden = false;
    back.focus({ preventScroll: true });
    clearTimeout(timer);
    timer = setTimeout(() => {
      way.hidden = true;
    }, PATIENCE);
  }
  async function leave() {
    if (gone) return;
    gone = true;
    await film.leave();
    done({ type: 'back' });
  }
  async function replay() {
    panel.hidden = true;
    over = false;
    await film.again();
  }
  async function save() {
    if (keep.disabled) return;
    keep.disabled = true;
    keep.textContent = KEEP.busy;
    const how = await film.save();
    keep.textContent = KEEP[how] || KEEP.failed;
    keep.disabled = false;
    if (!gone) keep.focus({ preventScroll: true });
  }

  film.onState = state => {
    if (gone) return;
    over = state === 'end';
    if (!over) return;
    clearTimeout(timer);
    way.hidden = true;
    keep.hidden = !film.saved;
    keep.textContent = KEEP.ask;
    panel.hidden = false;
    panel.classList.remove('in-l');
    void panel.offsetWidth;
    panel.classList.add('in-l');
    (film.saved ? keep : again).focus({ preventScroll: true });
  };
  const moved = e => {
    if (e.pointerType !== 'mouse' || Math.hypot(e.movementX, e.movementY) > 2) stir();
  };
  el.addEventListener('pointermove', moved);
  el.addEventListener('pointerdown', stir);
  return {
    el,
    cloth: film.cfg.world,
    first: () => (over ? (film.saved ? keep : again) : back),
    back: leave,
    room: (W, H) => ({ box: [0.04, 0.05, 0.96, over ? Math.max(0.4, place(panel).t / H - 0.05) : 0.95] }), // the cars roll on above the last question
    // the first press only shows the way out: nobody should fall out of a film by touching a key
    act(name, down) {
      if (over || gone || !way.hidden) {
        if (!over && down) stir();
        return false;
      }
      if (name === 'back') return false;
      if (down) stir();
      return true;
    },
    resize: () => film.titles?.resize(),
    destroy() {
      clearTimeout(timer);
      film.onState = null;
    },
  };
}
