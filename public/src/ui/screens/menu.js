// The main menu: one length of the next world's cloth, hung at the side so the car stays in view.
import { h, frag, num } from '../dom.js';
import { logoSvg } from '../logo.js';
import { coin, featherIcon } from '../icons.js';
import { beside } from '../room.js';
import { waiting } from './map.js';
export default function menu(C, { canContinue, next } = {}, done) {
  // whoever won the summit and left before stopping: 'Continue' leads back up there
  const S = C.save,
    wait = waiting(S),
    ev = wait ? C.eventById('kilele-2') : next?.id ? next : C.eventById(next) || S?.current?.() || C.events[0],
    w = C.worlds[ev.world];
  const best = S?.data.dash?.best;
  // two thumbs can share the glass, one half each (game/systems/sofa.js), but half of a very small phone is too little for anybody
  const thumbs =
    Math.max(innerWidth, innerHeight) < 640 &&
    matchMedia('(pointer:coarse)').matches &&
    C.input() === 'touch' &&
    ![...(navigator.getGamepads?.() || [])].some(Boolean);
  const items = [
    [
      'story',
      canContinue ? 'Continue' : 'Start the rally',
      canContinue ? `${wait ? 'Above the summit' : ev.name}, ${w.name}` : 'From the sea to the summit',
    ],
    ['quick', 'Quick race', 'Any road you have reached, any car you own'],
    ['stroll', 'Just drive', 'No rivals, no clock. Bibi tells you about the place'],
    ['trial', 'Time trial', 'You against your own best lap'],
    ['dash', 'Endless dash', best ? `Three lives in the traffic. Best ${num(best)}` : 'Three lives in the traffic'],
    ['versus', 'Two players', 'One screen, two cars'],
    ['garage', 'Garage', 'Paint, parts and keys'],
    ['settings', 'Settings', 'Sound, picture and controls'],
    ['classic', 'The first Turbo Dash', 'Four flat lanes. Still here, still fast'],
  ].filter(i => i[0] !== 'versus' || !thumbs);
  // the first game is another page, and Up from the first line leads to it: it wants to be asked twice
  const leave = b => {
    if (b.dataset.sure) return done({ type: 'classic' });
    b.dataset.sure = '1';
    b.firstChild.textContent = 'Press again to open it';
    b.addEventListener(
      'blur',
      () => {
        delete b.dataset.sure;
        b.firstChild.textContent = 'The first Turbo Dash';
      },
      { once: true },
    );
  };
  const about = h('p.m-about', { 'aria-live': 'polite' });
  const list = h(
    'ul.m-list',
    { 'data-wrap': '' },
    items.map(([type, label, note], i) =>
      h(
        'li',
        h(
          'button.b',
          {
            'data-nav': '',
            'data-first': i === 0,
            class: 'b' + (i === 0 ? ' m-main' : ''),
            onclick: e => (type === 'classic' ? leave(e.currentTarget) : done({ type })),
            onfocus: () => {
              about.textContent = i ? note : '';
            },
          },
          label,
          i === 0 ? h('small', note) : null,
        ),
      ),
    ),
  );
  const el = h(
    'div',
    h(
      'nav.cloth.hem-r.m-cloth.in-l',
      h('div.m-logo', frag(logoSvg('word'))),
      list,
      about,
      h(
        'div.m-you',
        h('b', S?.driver || 'Liam'),
        h('span', { title: 'Feathers' }, featherIcon(), `${S?.feathers?.() ?? 0} of ${C.events.length * 3}`),
        h('span', { title: 'Shilingi' }, coin(), num(S?.data.coins || 0)),
      ),
    ),
  );
  // held upright, the word mark stands on the cloth, and the car parks beside it
  const cloth = el.firstChild,
    mark = cloth.firstChild,
    room = (W, H) => {
      const box = beside(cloth, W, H);
      return { box: W < H && box ? [(mark.offsetLeft + mark.offsetWidth) / W - 0.05, box[1], 1, box[3]] : box };
    };
  return { el, cloth: ev.world, room, first: () => list.querySelector('button') };
}
