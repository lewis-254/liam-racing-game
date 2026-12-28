// KILELE, the summit. C, 140, before dawn. It starts as wind, a heartbeat and two cold notes; the motif is put together one note at a time:
// first G C, then G C D, then G C D G, and only when the light comes over the ridge all five. The last bars climb A flat, B flat, towards the C
// everyone is waiting for, and it does not come: the loop falls back to A minor, another ridge. That door is only opened when the egg hatches.
import { sunbirdStem, driftStem } from './shared.js';
const OST = '0121012101210121';
export default {
  id: 'kilele',
  title: 'Thin Air',
  key: 'c major',
  bar: 1.72,
  steps: 16,
  beats: 4,
  form: [
    ['A', 8],
    ['B', 8],
    ['C', 8],
    ['D', 8],
  ],
  keys: { A: 'a minor', B: 'a minor' },
  core: ['bed', 'low', 'high', 'bass', 'harm', 'lead', 'choir'],
  layers: { bed: 0, bass: 0.12, harm: 0.2, lead: 0.34, low: 0.45, high: 0.58, choir: 0.74 },
  chords: {
    A: 'Am7 | % | Fadd9 | % | C/G | % | Gsus4 | %',
    B: 'Am7 | D/F# | Fadd9 | G | Am7 | D/F# | Dm7 | Gsus4 G',
    C: 'F | G | Am7 | C/E | F | G/B | Dm7 | Gsus4 G',
    D: 'C | G/B | Am7 | F | C/E | F | Ab | Bb',
  },
  stems: {
    bed: {
      rate: 'low',
      fx: { place: 'summit', eq: [['hp', 36, 0.7]], limit: -9 },
      parts: [
        {
          name: 'wind chord',
          inst: 'air',
          lu: -27,
          rev: 0.6,
          pad: true,
          tie: true,
          voice: { lo: 62, hi: 77, n: 2, only: [5, 1, 9] },
          o: { att: 1.6, rel: 2 },
        },
        {
          name: 'low drone',
          inst: 'pad',
          lu: -28,
          rev: 0.3,
          pad: true,
          tie: true,
          voice: { lo: 43, hi: 57, n: 2, only: [1, 5] },
          o: { bright: 0.12, att: 0.9, rel: 1.2 },
        },
        {
          name: 'heartbeat',
          kit: {
            kicksoft: { lu: -23.5, rev: 0.1 },
            gust: { lu: -31, rev: 0.3, dur: 4.2, pan: -0.3, alt: 1, rr: 2 },
            bell: { lu: -41, rev: 0.9, pan: 0.5, tune: 12 },
          },
          play: {
            kicksoft:
              'x.5.............|x.5.............|x.5.............|x.5.............|x.5.............|x.5.............|x.5.............|x.5...........4.',
            gust: 'x...............|................|................|........7.......|................|................|x...............|................',
            bell: '................|................|........5.......|................|................|................|............4...|................',
          },
        },
      ],
    },
    low: {
      bars: 16,
      form: [
        ['A', 8],
        ['D', 8],
      ],
      chords: { A: 'C5 | % | % | % | % | % | % | %', D: 'C5 | % | % | % | % | % | % | %' },
      fx: { place: 'gorge', tape: 2, limit: -9, mono: 150 },
      parts: [
        {
          name: 'drums',
          kit: {
            kicklive: { lu: -22 },
            bigdrum: { lu: -22, rev: 0.12 },
            tom: { lu: -25.5, pan: -0.25, rev: 0.14 },
            tomhi: { use: 'tom', tune: 6, lu: -27, pan: 0.3, rev: 0.14 },
            ngomamid: { lu: -28.5, pan: 0.15, rev: 0.12 },
          },
          play: {
            A: {
              kicklive:
                'X.......x.......|X.......x..x....|X.......x.......|X.......x..x..x.|X.......x.......|X.......x..x....|X.......x.......|X.......x.......',
              bigdrum:
                'X...............|........8.......|X...............|........8.....7.|X...............|........8.......|X...............|8...8...8.8.8.8.',
              ngomamid:
                '5.54..5.54..5.54|5.54..5.54..5.55|5.54..5.54..5.54|5.54..5.54..5655|5.54..5.54..5.54|5.54..5.54..5.55|5.54..5.54..5.54|5.54..5.6.......',
              tom: '....6..5....6...|....6..5....6.6.|....6..5....6...|....6..5....6.66|....6..5....6...|....6..5....6.6.|....6..5....6...|....6...6.7.7.88',
              tomhi:
                '..........4..4..|..........4.....|..........4..4..|..........4.....|..........4..4..|..........4.....|..........4..4..|..............77',
            },
            D: {
              kicklive:
                'X...x...X...x...|X...x...X...x.x.|X...x...X...x...|X...x...X...x.x.|X...x...X...x...|X...x...X...x.x.|X...x...X...x...|X...x...X.x.X.x.',
              bigdrum:
                'X.......8.......|X.......8.....8.|X.......8.......|X.......8.....8.|X.......8.......|X.......8.....8.|X.......X.......|X...X...X.X.X.X.',
              ngomamid:
                '6.567.566.567.56|6.567.566.567.66|6.567.566.567.56|6.567.566.5677r7|6.567.566.567.56|6.567.566.567.66|6.567.566.567.56|6.567.56........',
              tom: '....7..67...7..6|....7..67...7.77|....7..67...7..6|....7..67...7.r7|....7..67...7..6|....7..67...7.77|....7..67...7..6|....7..67.7.8.8r',
              tomhi:
                '..5.......5..5..|..5.......5..56.|..5.......5..5..|..5.......5.....|..5.......5..5..|..5.......5..56.|..5.......5..5..|..5.......7.7.7r',
            },
          },
        },
      ],
    },
    high: {
      bars: 8,
      rate: 'high',
      fx: { place: 'summit', limit: -10, mono: 300 },
      parts: [
        {
          name: 'frost',
          kit: {
            shaker: { lu: -33, pan: 0.3, rr: 4 },
            anklet: { lu: -32, pan: -0.3, rev: 0.2 },
            snare: { lu: -25.5, rev: 0.3, rr: 4 },
            clap: { lu: -29.5, rev: 0.35 },
            ride: { lu: -35, pan: 0.25, rev: 0.1 },
            crash: { lu: -31, rev: 0.3 },
          },
          play: {
            shaker: '8465846584658465',
            anklet: '8...7...8...7.6.',
            snare:
              '....X.......X...|....X.......X..3|....X.......X...|....X.......X.34|....X.......X...|....X.......X..3|....X.......X...|....X...4.5.6789',
            clap: '....x.......x...',
            ride: '7...6...7...6...',
            crash:
              '8...............|................|................|................|6...............|................|................|................',
          },
        },
      ],
    },
    bass: {
      rate: 'low',
      mono: true,
      fx: { pump: { depth: 2, rel: 0.16 }, limit: -8 },
      parts: [
        {
          name: 'deep strings',
          inst: 'subbass',
          lu: -23,
          lo: 33,
          o: { glide: 0.05 },
          play: {
            A: '1:16 | -:12 .:4 | 1:16 | -:12 .:4 | 1:16 | -:12 .:4 | 1:16 | -:12 .:4',
            B: '1:14 .:2 | 1:14 >:2 | 1:14 .:2 | 1:12 5:4 | 1:14 .:2 | 1:14 .:2 | 1:12 5:4 | 1:8 1:4 3:4',
            C: '1:8 5:8 | 1:8 5:8 | 1:8 8:8 | 1:8 3:8 | 1:8 5:8 | 1:8 3:8 | 1:8 5:8 | 1:8 1:4 3:4',
            D: '1:8 5:8 | 1:8 5:8 | 1:8 5:8 | 1:8 5:4 6:4 | 1:8 3:4 >:4 | 1:8 5:8 | 1:8 5:8 | 1:8 1:4 5:4',
          },
        },
        {
          name: 'engine',
          inst: 'synthbass',
          lu: -23.5,
          lo: 33,
          gate: 0.7,
          o: { cut: 300, env: 1000, sub: 0.5 },
          play: {
            C: '.:2 1 1 .:2 1 1 .:2 1 1 .:2 1 1 | % | % | % | % | % | % | %',
            D: '1:2 1 1 1:2 1 1 1:2 1 1 5:2 1 1 | 1:2 1 1 1:2 1 1 1:2 1 1 3:2 1 1 | 1:2 1 1 1:2 1 1 1:2 1 1 5:2 1 1 | 1:2 1 1 1:2 1 1 1:2 1 1 5:2 1 1 | 1:2 1 1 1:2 1 1 1:2 1 1 3:2 1 1 | 1:2 1 1 1:2 1 1 1:2 1 1 5:2 1 1 | 1:2 1 1 1:2 1 1 1:2 1 1 5:2 1 1 | 1:2 1 1 1:2 1 1 1:2 1 1 1:2 1 1',
          },
        },
      ],
    },
    harm: {
      fx: {
        place: 'summit',
        echo: { steps: 3, fb: 0.4, lp: 3400, rev: 0.5 },
        pump: { depth: 1.5, rel: 0.15 },
        eq: [
          ['hp', 140, 0.7],
          ['peak', 360, 0.8, -1.5],
        ],
        limit: -9,
      },
      parts: [
        {
          name: 'cold light',
          inst: 'pad',
          lu: -25,
          rev: 0.4,
          pad: true,
          tie: true,
          voice: { lo: 52, hi: 71, n: 4, root: false },
          o: { bright: 0.35, att: 0.5, rel: 0.9 },
        },
        {
          name: 'ice kalimba',
          inst: 'kalimba',
          lu: -27,
          fan: 0.6,
          rev: 0.4,
          echo: 0.35,
          voice: { lo: 67, hi: 86, n: 4, root: false },
          arp: { A: '0.......2.....1.', B: '0..2....3..1....', C: '0..2..3...1..2..', D: '0..2..3.1.2..3..' },
        },
        {
          name: 'running strings',
          inst: 'strings',
          lu: -24,
          rev: 0.2,
          gate: 0.8,
          voice: { lo: 55, hi: 72, n: 3 },
          o: { short: 1 },
          arp: { B: OST, C: OST, D: OST },
          vel: { B: 0.62, C: 0.82, D: 1 },
          dyn: { B: '45677889', C: '78877889', D: '99999999' },
        },
        {
          name: 'high strings',
          inst: 'strings',
          lu: -26,
          rev: 0.35,
          tr: 12,
          pad: { C: 1, D: 1 },
          tie: true,
          voice: { lo: 57, hi: 74, n: 3 },
          o: { att: 0.3, rel: 0.4, from: 0.55 },
        },
      ],
    },
    lead: {
      db: 3,
      fx: { place: 'summit', echo: { steps: 6, fb: 0.32, lp: 3000, rev: 0.5 }, pump: { depth: 1, rel: 0.1 }, eq: [['hp', 150, 0.7]], limit: -10 },
      parts: [
        {
          name: 'lone cello',
          inst: 'bowed',
          lu: -22,
          pan: -0.1,
          rev: 0.45,
          echo: 0.16,
          vel: 0.85,
          o: { dark: 0.5 },
          play: {
            A: '.:8 g3:4 ~c4:4 | -:12 .:4 | .:8 g3:4 ~c4:4 | -:12 .:4 | .:8 g3:4 ~c4:4 | -:12 .:4 | .:8 g3:4 ~c4:4 | -:12 .:4',
            B: '.:8 g3:4 ~c4:4 | ~d4:12 .:4 | .:8 g3:4 ~c4:4 | ~d4:12 .:4 | .:8 g3:4 ~c4:4 | ~d4:12 .:4 | .:8 a3:4 ~c4:4 | ~d4:8 ~b3:8',
          },
        },
        {
          name: 'horn',
          inst: 'brass',
          lu: -21.5,
          pan: 0.1,
          rev: 0.35,
          echo: 0.1,
          vel: 0.74,
          gate: 0.97,
          play: {
            B: '.:16 | .:16 | .:16 | .:16 | .:8 g4:4 c5:4 | d5:14 .:2 | .:8 a4:4 c5:4 | d5:8 b4:8',
            C: '.:8 g4:4 c5:4 | d5:8 g5:8 | -:14 .:2 | .:8 g4:4 c5:4 | d5:8 g5:8 | -:14 .:2 | .:4 f5:4 e5:4 d5:4 | c5:4 d5:12',
            D: 'g4:2 c5:2 d5:6 g5:2 e5:4 | -:4 d5:4 b4:4 d5:4 | g4:2 c5:2 d5:6 g5:2 e5:4 | -:4 f5:4 e5:4 c5:4 | g4:2 c5:2 d5:6 g5:2 e5:4 | -:4 f5:4 g5:4 a5:4 | ab5:8 c6:8 | bb5:8 f5:4 d5:4',
          },
        },
        {
          name: 'sunrise strings',
          inst: 'violins',
          lu: -20.5,
          rev: 0.34,
          echo: 0.06,
          tr: 0,
          play: {
            C: '.:16 | .:16 | .:4 e5:2 ~g5:2 a5:4 ~g5:4 | e5:14 .:2 | .:16 | .:4 d5:2 ~g5:2 b5:4 ~a5:2 ~g5:2 | a5:8 ~f5:8 | g5:8 ~g5:4 ~b5:4',
            D: 'c6:8 ~g5:8 | d6:8 ~b5:8 | c6:8 ~e6:8 | a5:8 ~c6:8 | c6:4 ~d6:4 ~e6:8 | f6:8 ~c6:8 | eb6:8 ~c6:8 | d6:8 ~f6:8',
          },
        },
        {
          name: 'frost bells',
          inst: 'glock',
          lu: -31,
          pan: 0.35,
          rev: 0.5,
          echo: 0.3,
          play: {
            A: '.:16 | .:4 g5:2 c6:2 .:8 | .:16 | .:4 g5:2 c6:2 .:8 | .:16 | .:4 g5:2 c6:2 .:8 | .:16 | .:16',
            D: 'g5:2 c6:2 d6:6 g6:2 e6:4 | .:16 | g5:2 c6:2 d6:6 g6:2 e6:4 | .:16 | g5:2 c6:2 d6:6 g6:2 e6:4 | .:16 | c6:2 eb6:2 ab6:4 c7:8 | d7:2 bb6:2 f6:4 d6:8',
          },
        },
      ],
    },
    choir: {
      fx: { place: 'summit', pump: { depth: 1.5, rel: 0.15 }, eq: [['hp', 150, 0.7]], limit: -11 },
      parts: [
        {
          name: 'low voices',
          inst: 'choir',
          lu: -25.5,
          rev: 0.5,
          pad: { A: 1, B: 1 },
          tie: true,
          voice: { lo: 48, hi: 65, n: 3 },
          o: { vowel: 'oo', att: 0.9, rel: 1 },
        },
        {
          name: 'voices',
          inst: 'choir',
          lu: -21.5,
          rev: 0.42,
          pad: { C: 1, D: 1 },
          tie: true,
          voice: { lo: 55, hi: 76, n: 4 },
          vel: { C: 0.8, D: 1 },
          o: { open: 1, att: 0.2, rel: 0.45 },
        },
        { name: 'ridge horns', inst: 'brass', lu: -24, rev: 0.25, gate: 0.95, voice: { lo: 52, hi: 68, n: 3 }, pad: { D: 1 }, vel: 0.9 },
      ],
    },
    lift: {
      fx: { place: 'summit', pump: { depth: 2, rel: 0.14 }, eq: [['hp', 170, 0.7]], limit: -7 },
      parts: [
        {
          name: 'high choir',
          inst: 'choir',
          lu: -24,
          rev: 0.4,
          tr: 12,
          pad: true,
          tie: true,
          voice: { lo: 58, hi: 72, n: 3 },
          o: { att: 0.12, rel: 0.35 },
        },
        { name: 'stabs', inst: 'brass', lu: -24.5, rev: 0.2, gate: 0.8, voice: { lo: 55, hi: 72, n: 3 }, len: 2, comp: 'x..x..x.x..x..x.' },
        {
          name: 'racing strings',
          inst: 'strings',
          lu: -26,
          rev: 0.24,
          tr: 12,
          voice: { lo: 60, hi: 76, n: 2 },
          len: 1,
          o: { short: 1 },
          comp: '8.768.768.768.76',
        },
        {
          name: 'extra',
          kit: { tamb: { lu: -33, pan: -0.3 }, clap: { lu: -30, rev: 0.3 }, tom: { lu: -28, pan: 0.25, rev: 0.2 }, crash: { lu: -29, rev: 0.25 } },
          play: {
            tamb: 'x5x5x5x5x5x5x5x5',
            clap: '....x..x....x...',
            tom: '..7..7....7..7..',
            crash:
              'x...............|................|................|................|................|................|................|................',
          },
        },
      ],
    },
    sunbird: sunbirdStem('C', 16, { place: 'summit' }),
    drift: driftStem('C', 16),
  },
};
