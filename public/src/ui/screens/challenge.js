// Somebody sent you a lap: their name, their road, their car in their colours, and the time to beat.
// For many people this is the first screen of the game they ever see, so it also shows how to drive.
import { h, time } from '../dom.js';
import { carSvg } from '../prints/cars.js';
import { howTo } from './pause.js';
import { pageArt } from './briefing.js';

export default function challenge(C, { lap } = {}, done) {
  const world = C.worlds[lap.world],
    car = C.carInfo(lap.car);
  const isNew = !C.save.data.seen.prologue;
  const art = h('canvas.pg-art');

  const how = howTo(C.input(), C.input() === 'touch' ? 3 : 4);
  const go = h('button.b.bf-go', { 'data-nav': '', onclick: () => done({ type: 'go' }) }, 'Race this lap');
  const later = h('button.b.sml', { 'data-nav': '', onclick: () => done({ type: 'back' }) }, 'Not now');

  const picture = carSvg(lap.car, lap.paint || car.paints[0][0], lap.paint2 || car.paints[0][1], {
    number: lap.number ?? car.number,
    edge: '#FFFDF6',
  });
  const card = h(
    'div.cc.one',
    h('div.cc-road', h('div.cc-show', h('div.cc-car', { html: picture }))),
    h('div.cc-name', h('p', h('b.mid', car.name), h('span.quiet', car.meaning))),
  );

  const el = h(
    'div.s-briefing',
    art,
    h(
      'section.bf-text',
      h('p.quiet', `${world.name}, ${world.meaning.toLowerCase()}`),
      h('h1.big.ch-title' + (lap.name.length > 9 ? '.long' : ''), `${lap.name} sent you a lap`),
      h('p.bf-goal', 'The same road, the same car. Be quicker than the ghost.'),
      h('p.ch-time.plate', h('b.run', time(lap.rec.time)), h('span', 'to beat')),
      isNew ? h('div.ch-learn', how) : null,
    ),
    h('section.bf-car', card),
    h('div.row.bf-row', go, later),
  );

  const draw = () => pageArt(el, art, lap.world);
  return {
    el,
    cloth: lap.world,
    first: go,
    back: () => done({ type: 'back' }),
    mounted: draw,
    resize: draw,
    destroy() {
      setTimeout(() => {
        art.width = 1;
      }, 320);
    },
  };
}
