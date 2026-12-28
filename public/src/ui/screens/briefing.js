// The page before a race: a whole cloth of that world with the event printed on it, who is waiting for you, and the car you will take.
import { h, frag, time } from '../dom.js';
import { featherIcon } from '../icons.js';
import { drawPage, emblemOf, inks } from '../kanga.js';
import { paint } from '../prints/pen.js';
import { portrait } from '../../story/portraits.js';
import { CAST } from '../../story/script.js';
import { carCard, owned } from '../carcard.js';
import { describe } from './map.js';
/** Print the whole cloth of a world on a canvas, with its emblem standing behind the car card. */
export function pageArt(el, art, world) {
  const dpr = Math.min(devicePixelRatio || 1, 1.5),
    w = innerWidth * dpr,
    tall = innerHeight > innerWidth,
    H = innerHeight * dpr;
  art.width = w;
  art.height = H;
  const x = art.getContext('2d');
  drawPage(x, w, H, world, { px: dpr, border: Math.min(w, H) * (tall ? 0.062 : 0.078) });
  const road = el.querySelector('.cc-road')?.getBoundingClientRect();
  if (!road) return;
  // as large as the room behind the car allows
  const room = tall
    ? ((road.bottom - el.querySelector('.bf-text').getBoundingClientRect().bottom - 4) * dpr) / 1.98
    : ((road.bottom - 6) * dpr) / 1.96;
  const size = road.width ? Math.min(road.height * dpr * 1.02, road.width * dpr * 0.44, room) : H * 0.26;
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
  x.save();
  x.beginPath();
  x.rect(0, 0, w, (road.bottom - rem) * dpr);
  x.clip();
  paint(
    x,
    emblemOf(world),
    inks(world),
    [size / 100, 0, 0, size / 100, (road.left + road.width / 2) * dpr, road.bottom * dpr - size * 0.84],
    size * 0.0065,
  );
  x.restore();
}

export default function briefing(C, { event: ev } = {}, done) {
  const W = ev.world,
    w = C.worlds[W],
    S = C.save.event(ev.id);
  let car = C.save.hasCar(C.save.data.car) ? C.save.data.car : 'farasi';
  const art = h('canvas.pg-art'),
    card = carCard(C, {
      ids: owned(C),
      value: car,
      onpick: id => {
        car = id;
        go.lastChild.data = `Drive ${C.carInfo(id).name}`;
      },
    });
  const go = h(
    'button.b.bf-go',
    {
      'data-nav': '',
      onclick: () => {
        C.save.data.car = car;
        C.save.commit();
        done({ type: 'go', car });
      },
    },
    `Drive ${C.carInfo(car).name}`,
  );
  const foes = ev.rivals.slice(0, ev.field === 2 ? 1 : 3),
    faces = foes.length
      ? h(
          'div.bf-foes' + (ev.field === 2 ? '.duel' : ''),
          foes.map(id =>
            h(
              'figure',
              { html: portrait(id, ev.field === 2 ? 'stern' : 'neutral', { zoom: 1.12 }), style: { '--who': CAST[id]?.color } },
              h('figcaption', CAST[id]?.name),
            ),
          ),
        )
      : null;
  const el = h(
    'div',
    art,
    h(
      'section.bf-text',
      h('p.quiet', `${w.name}, ${describe(ev).toLowerCase()}`),
      h('h1.big' + (W === 'jiji' ? '.bus' : '') + (ev.name.length > 14 ? '.long' : ''), ev.name),
      ev.goal.toLowerCase() === ev.feathers[0].text.toLowerCase() ? null : h('p.bf-goal', ev.goal),
      h(
        'div.bf-mid' + (ev.field === 2 ? '.duel' : ''),
        h(
          'div',
          h(
            'ul.fl',
            ev.feathers.map((f, i) => h('li' + (S.feathers[i] ? '' : '.no'), featherIcon(S.feathers[i]), h('span', f.text))),
          ),
          S.best ? h('p.quiet.bf-best', 'Your best ', h('b.run', time(S.best))) : null,
        ),
        faces,
      ),
    ),
    h('section.bf-car', card.el),
    h(
      'div.row.bf-row',
      go,
      h(
        'button.b.sml',
        {
          'data-nav': '',
          onclick: () => {
            C.save.data.car = car;
            done({ type: 'garage' });
          },
        },
        'Garage',
      ),
      h('button.b.sml', { 'data-nav': '', onclick: () => done({ type: 'back' }) }, 'Back'),
    ),
  );
  if (card.nav)
    card.nav._nav.down = () => {
      C.nav.focus(go, true);
      return true;
    };
  const draw = () => pageArt(el, art, W);
  return {
    el,
    cloth: W,
    back: () => done({ type: 'back' }),
    first: go,
    mounted: draw,
    resize: draw,
    act: (a, down) => {
      if (a !== 'prev' && a !== 'next') return false;
      if (down) card.step(a === 'next' ? 1 : -1);
      return true;
    },
    destroy() {
      setTimeout(() => {
        art.width = 1;
      }, 320);
    },
  };
}
