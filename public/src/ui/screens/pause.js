// Pause: the same length of cloth as the menu, with what you were trying to do and how to drive.
import { h } from '../dom.js';
import { featherIcon } from '../icons.js';
import { HANDS, pairing } from '../../game/systems/sofa.js';
import { padsNow } from './setup.js';
/** What to press, for whatever is in the player's hands. */
export const CONTROLS = {
  keys: [
    ['Go', 'W', '\u2191'],
    ['Steer', 'A', 'D', '\u2190', '\u2192'],
    ['Drift', 'Space'],
    ['Boost', 'Shift'],
    ['Brake', 'S', '\u2193'],
    ['View', 'C'],
    ['Horn', 'H'],
    ['Back on the road', 'R'],
  ],
  pad: [
    ['Go', 'RT'],
    ['Steer', 'Left stick'],
    ['Drift', 'RB'],
    ['Boost', 'A'],
    ['Brake', 'LT'],
    ['View', 'Y'],
    ['Horn', 'Up on the pad'],
  ],
};
CONTROLS.mouse = CONTROLS.keys;
/** With thumbs there is nothing to press, so it is told in sentences. */
export const THUMBS = [
  'Slide your left thumb to steer',
  'Hold the right side to drift through a bend',
  'Hold the egg to boost',
  'Tap your own car to sound its horn',
];
export const howTo = (kind, first = 99) =>
  kind === 'touch'
    ? h(
        'ul.ch-how',
        THUMBS.slice(0, first).map(t => h('li', t)),
      )
    : keysFor(kind, first);
export const keysFor = (kind, first = 99) =>
  CONTROLS[kind]
    ? h(
        'dl.keys',
        CONTROLS[kind].slice(0, first).map(([what, ...k]) =>
          h(
            'div',
            h(
              'dt',
              k.map(q => h('kbd', q)),
            ),
            h('dd', what),
          ),
        ),
      )
    : null;
const STOP = { left: 'S', right: '\u2193', pad: 'LT' };
/** Two at the wheel: what each of them holds. */
export const twoHands = C =>
  h(
    'div.p-two',
    pairing(padsNow().length, C.input() === 'touch').map((way, i) => {
      const { steer, drift, boost, told, more } = HANDS[way],
        rows = steer && [
          ['Steer', steer],
          ['Drift', drift],
          ['Boost', boost],
          ['Brake', [STOP[way]]],
        ];
      return h(
        'section',
        h('h2.lil', i ? 'Player two' : 'Player one'),
        rows
          ? h(
              'dl.keys',
              rows.map(([what, k]) =>
                h(
                  'div',
                  h(
                    'dt',
                    k.map(q => h('kbd', q)),
                  ),
                  h('dd', what),
                ),
              ),
            )
          : h('ul.ch-how', h('li', told), h('li', more)),
      );
    }),
  );
export default function pause(C, { event, cfg } = {}, done) {
  const W = event?.world || cfg?.world || 'farasi',
    w = C.worlds[W],
    S = event ? C.save.event(event.id) : null;
  const above = !!event && cfg?.kind === 'free'; // the road above the summit: the race is won already, so there is nothing to start again and no goal left to read
  const items = [
    ['resume', 'Keep driving'],
    above ? null : ['restart', 'Start again'],
    ['photo', 'Take a photo'],
    ['settings', 'Settings'],
    ['quit', above ? 'Leave the mountain' : event ? 'Leave the race' : 'Back to the menu'],
  ].filter(Boolean);
  const NAME = { trial: 'Time trial', versus: 'Two players', dash: 'Endless dash', race: 'Quick race', free: 'Prologue', stroll: 'Just drive' };
  const list = h(
    'ul.m-list',
    { 'data-wrap': '' },
    items.map(([type, label], i) =>
      h('li', h('button.b', { 'data-nav': '', class: 'b' + (i ? '' : ' m-main'), onclick: () => done({ type }) }, label)),
    ),
  );
  const el = h(
    'div',
    h(
      'nav.cloth.hem-r.p-cloth.in-l',
      h('p.quiet', w ? `${w.name}, ${w.meaning.toLowerCase()}` : ''),
      h(
        'h1.big' + (W === 'jiji' ? '.bus' : ''),
        (above ? 'Above the summit' : event?.name) || (cfg?.lap ? `Racing ${cfg.lap.name}` : NAME[cfg?.kind]) || 'Paused',
      ),
      event && !above ? h('p.read.p-goal', event.goal) : null,
      list,
      event && !above
        ? h(
            'ul.fl.p-fl',
            event.feathers.map((f, i) => h('li' + (S.feathers[i] ? '' : '.no'), featherIcon(S.feathers[i]), h('span', f.text))),
          )
        : null,
    ),
    h('div.p-keys.in-fade', cfg?.kind === 'versus' ? twoHands(C) : howTo(C.input())),
  );
  return {
    el,
    cloth: W,
    back: () => done({ type: 'resume' }),
    first: () => list.querySelector('button'),
    act: (a, down) => {
      if (a !== 'start') return false;
      if (down) done({ type: 'resume' });
      return true;
    },
  }; // Start closes what Start has opened, whatever is marked
}
