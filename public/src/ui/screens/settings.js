// Settings. Everything takes effect at once; the game listens for settings:changed.
import { h } from '../dom.js';
import { picker, beads } from '../carcard.js';
import { LEVEL_NAMES } from './setup.js';
import { howTo, twoHands } from './pause.js';
const yes = [
  [true, 'On'],
  [false, 'Off'],
];
export default function settings(C, { inRace = false } = {}, done) {
  const D = C.save.data,
    s = D.settings,
    keep = (k, sound) => v => {
      s[k] = v;
      C.save.commit();
      C.bus.emit('settings:changed', { key: k, value: v });
      if (sound) C.play(sound);
    };
  const touch = matchMedia('(pointer:coarse)').matches;
  const group = (title, ...kids) => h('section.st-group', h('h2.lil', title), kids);
  const HOW = [
      [false, 'Thumb'],
      [true, 'Tilting'],
    ],
    wheel = picker(C, 'Steer by', HOW, !!s.tilt, v => {
      keep('tilt')(v);
      if (v)
        globalThis.DeviceOrientationEvent?.requestPermission?.()
          .then(a => {
            if (a !== 'granted') {
              wheel.set(HOW, false);
              keep('tilt')(false);
            }
          })
          .catch(() => {});
    }); // an iPhone asks first, and the answer may be no
  let armed = 0,
    since = 0;
  const wipe = h('button.line.st-wipe', {
      'data-nav': '',
      onclick: () => {
        if (!armed) {
          since = performance.now();
          armed = setTimeout(() => {
            armed = 0;
            label.textContent = 'Erase my rally';
            ask.textContent = '';
          }, 4000);
          label.textContent = 'Press again to erase it';
          ask.textContent = 'Cars, feathers and times';
          return;
        }
        if (performance.now() - since < 900) return;
        clearTimeout(armed);
        armed = 0;
        C.save.reset();
        C.bus.emit('settings:changed', {});
        location.reload();
      },
    }),
    label = h('span', 'Erase my rally'),
    ask = h('span.quiet');
  wipe.append(label, ask);
  const el = h(
    'div',
    h(
      'section.cloth.hem-r.st-cloth.in-l',
      h('header.st-head', h('h1.big', 'Settings')),
      h(
        'div.st-body.scroll',
        h(
          'div.st-cols',
          group(
            'Sound',
            beads(C, 'Everything', s.master, keep('master')),
            beads(C, 'Music', s.music, keep('music')),
            beads(C, 'Cars', s.sfx, keep('sfx', 'tick')),
            beads(C, 'Lap calls', s.voice, keep('voice')),
            picker(C, 'Comments', yes, s.subtitles, keep('subtitles')),
          ),
          group(
            'Picture',
            picker(
              C,
              'Detail',
              [
                ['auto', 'Automatic'],
                ['low', 'Low'],
                ['medium', 'Medium'],
                ['high', 'High'],
                ['ultra', 'Highest'],
              ],
              s.quality,
              keep('quality'),
            ),
            picker(
              C,
              'Camera shake',
              [
                [0, 'Off'],
                [0.5, 'Some'],
                [1, 'Full'],
              ],
              s.shake,
              keep('shake'),
            ),
            picker(
              C,
              'Flashes',
              [
                [false, 'Full'],
                [true, 'Softer'],
              ],
              !!s.reducedFlashes,
              keep('reducedFlashes'),
            ),
          ),
          group(
            'Driving',
            picker(C, 'Rivals', LEVEL_NAMES, D.difficulty, v => {
              D.difficulty = v;
              C.save.commit();
              C.bus.emit('settings:changed', { key: 'difficulty', value: v });
            }),
            picker(
              C,
              'Gas',
              [
                [true, 'Automatic'],
                [false, 'By hand'],
              ],
              s.autoGas !== false,
              keep('autoGas'),
            ),
            picker(
              C,
              'Steering',
              [
                [0.7, 'Calm'],
                [1, 'Normal'],
                [1.25, 'Quick'],
                [1.5, 'Very quick'],
              ],
              s.steering,
              keep('steering'),
            ),
            picker(
              C,
              'Steering help',
              [
                ['auto', 'When it is gentle'],
                ['on', 'Always'],
                ['off', 'Never'],
              ],
              s.assist,
              keep('assist'),
            ),
            touch ? wheel : null,
            picker(
              C,
              'Speed in',
              [
                ['kmh', 'km/h'],
                ['mph', 'mph'],
              ],
              s.units,
              keep('units'),
            ),
          ),
          inRace
            ? null
            : group(
                'Everything else',
                picker(C, 'Share my times', yes, s.online !== false, keep('online')),
                h('button.line', { 'data-nav': '', onclick: () => C.ui.go('credits') }, h('span', 'Who made this'), h('span')),
                wipe,
              ),
        ),
      ),
      h('footer.row.st-foot', h('button.b.st-done', { 'data-nav': '', onclick: () => done({ type: 'back' }) }, 'Done')),
    ),
    h('div.p-keys.in-fade', inRace && C.huds.querySelector('.split') ? twoHands(C) : howTo(C.input())),
  );
  return { el, cloth: 'farasi', back: () => done({ type: 'back' }), first: () => el.querySelector('.line'), destroy: () => clearTimeout(armed) };
}
