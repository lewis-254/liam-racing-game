// RETRO, the first Turbo Dash. What the old flat game would have sounded like if it had had a tune: two squares, a triangle and a hiss, one small speaker.
// It is the tune of PWANI, same key, same speed. When the shell breaks and the road becomes a real one, the same tune comes back with everybody.
import { TUNE } from './pwani.js';
export default {
  id: 'retro',
  title: 'Flat Road',
  key: 'g major',
  bar: 1.92,
  steps: 12,
  beats: 4,
  form: [['A', 8]],
  lufs: -22,
  core: ['main'],
  layers: { main: 0 },
  chords: { A: 'G | C | G Em | D | G G/B | C Em7 | Am7 D7 | G' },
  stems: {
    main: {
      mono: true,
      rate: 'mid',
      fx: {
        eq: [
          ['hp', 260, 0.7],
          ['lp', 5200, 0.8],
        ],
        limit: -7,
      },
      parts: [
        { name: 'square one', inst: 'chip', lu: -23, tr: 12, gate: 0.92, human: [0, 0], play: TUNE },
        {
          name: 'square two',
          inst: 'chip',
          lu: -31,
          human: [0, 0],
          o: { duty: 0.125 },
          voice: { lo: 64, hi: 79, n: 3 },
          arp: '012012012012',
          gate: 0.8,
        },
        {
          name: 'triangle',
          inst: 'chip',
          lu: -26,
          lo: 43,
          gate: 0.85,
          human: [0, 0],
          o: { tri: 1 },
          play: '1:3 1:2 1 5:3 1:3 | 1:3 1:2 1 5:3 1:3 | 1:3 1:3 1:3 1:3 | 1:3 1:2 1 5:3 5_:3 | 1:3 1:2 1 1:3 1:3 | 1:3 1:3 1:3 1:3 | 1:3 1:3 1:3 1:3 | 1:3 5:3 1:3 .:3',
        },
        {
          name: 'noise',
          human: [0, 0],
          kit: { tick: { use: 'hiss', lu: -37, dur: 0.03, tune: 7 }, tock: { use: 'hiss', lu: -31, dur: 0.11, tune: -5 } },
          play: {
            tick: 'x.xx.xx.xx.x',
            tock: '...x.....x..|...x.....x..|...x.....x..|...x.....x..|...x.....x..|...x.....x..|...x.....x..|...x..x.xxxx',
          },
        },
      ],
    },
  },
};
