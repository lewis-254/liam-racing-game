// MOTO, fire. E minor, 150, hard. The riff is 3-3-2 twice over and leans on F, the flat second. Toms argue left and right.
// The chorus is the motif in brass over C, D, E minor and G: the same five notes that were sunny at the coast are now a warning.
import { sunbirdStem, driftStem } from './shared.js';
const RIFF = '1:3 1:3 1:2 3:3 4:3 2:2',
  R1 = 'e1:3 e1:3 e1:2 g1:3 a1:3 f1:2',
  R2 = 'e1:3 e1:3 e1:2 bb1:3 a1:3 g1:2';
export default {
  id: 'moto',
  title: 'Kuni',
  key: 'e minor',
  bar: 1.6,
  steps: 16,
  beats: 4,
  form: [
    ['A', 8],
    ['B', 8],
    ['A2', 8],
    ['C', 8],
  ],
  chords: {
    A: 'Em | % | % | % | C | D | Em | F B7',
    B: 'C | D | Em | G | C | D | Bsus4 | B7',
    A2: 'Em | % | % | % | C | D | Em | F B7',
    C: 'Am | Am/C | Em/B | Em | F | F/A | B7sus4 | B7',
  },
  stems: {
    low: {
      form: [
        ['A', 8],
        ['B', 8],
      ],
      fx: { place: 'gorge', tape: 2, limit: -6.5, mono: 150 },
      parts: [
        {
          name: 'drums',
          kit: {
            kickpunch: { lu: -21 },
            bigdrum: { lu: -23.5 },
            tom: { lu: -24.5, pan: -0.3, rev: 0.1 },
            tomhi: { use: 'tom', tune: 7, lu: -25.5, pan: 0.3, rev: 0.1 },
            tomlo: { use: 'tom', tune: -5, lu: -24.5, pan: 0, rev: 0.1 },
          },
          play: {
            A: {
              kickpunch:
                'X..X..X.X..X..X.|X..X..X.X..X..x.|X..X..X.X..X..X.|X..X..X.X..X.x.x|X..X..X.X..X..X.|X..X..X.X..X..x.|X..X..X.X..X..X.|X..X..X.X.......',
              bigdrum:
                'X.......8.......|X.......8.......|X.......8.......|X.......8.......|X.......8.......|X.......8.......|X.......8.......|X.......8...8...',
              tom: '....7.77....7.7.|....7.77....7..7|....7.77....7.7.|....7.77....7.r.|....7.77....7.7.|....7.77....7..7|....7.77....7.7.|....7.77........',
              tomhi:
                '..5.....5.6..5.5|..5.....5.6..67.|..5.....5.6..5.5|..5.....5.67....|..5.....5.6..5.5|..5.....5.6..67.|..5.....5.6..5.5|..5.....r.r.....',
              tomlo:
                '................|................|................|................|................|................|................|............X.XX',
            },
            B: {
              kickpunch:
                'X...X...X...X...|X...X...X...X.x.|X...X...X...X...|X...X...X...X.xx|X...X...X...X...|X...X...X...X.x.|X..X..X.X..X..X.|X.X.X.X.x.......',
              bigdrum:
                'X..8..8.X..8..8.|X..8..8.X..8..8.|X..8..8.X..8..8.|X..8..8.X..8..8.|X..8..8.X..8..8.|X..8..8.X..8..8.|X.......8.......|X.......X.......',
              tom: '..67..6...67..6.|..67..6...67..66|..67..6...67..6.|..67..6...67.r.r|..67..6...67..6.|..67..6...67..66|..6...6...6...6.|................',
              tomhi:
                '.5..6..5.5..6..5|.5..6..5.5..6..5|.5..6..5.5..6..5|.5..6..5.5..6...|.5..6..5.5..6..5|.5..6..5.5..6..5|...6...6...6...6|........8.8.....',
              tomlo:
                '................|................|................|................|................|................|................|............X8X8',
            },
          },
        },
      ],
    },
    high: {
      bars: 8,
      rate: 'high',
      fx: { place: 'gorge', limit: -10, mono: 300 },
      parts: [
        {
          name: 'metal',
          human: [0.002, 0.05],
          kit: {
            snaretight: { lu: -23.5, rev: 0.16 },
            clap: { lu: -28, rev: 0.2 },
            hat: { lu: -31, pan: 0.2, rr: 4 },
            hatopen: { lu: -33, pan: -0.2 },
            bell: { lu: -34, pan: 0.45, rev: 0.25 },
            kayamba: { lu: -33, pan: -0.4 },
            crash: { lu: -29.5, rev: 0.2 },
          },
          play: {
            snaretight:
              '....X.......X...|....X.......X..4|....X.......X...|....X.......X.44|....X.......X...|....X.......X..4|....X.......X...|....X...6.7.8.8r',
            clap: '....x.......x...',
            hat: '8.6.8.6.8.6.8.6.|8.6.8.6.8.6.8.66|8.6.8.6.8.6.8.6.|8.6.8.6.8.6.86r6|8.6.8.6.8.6.8.6.|8.6.8.6.8.6.8.66|8.6.8.6.8.6.8.6.|8.6.8.6.8.......',
            hatopen: '......7.......7.',
            bell: '7..7..7.7..7..6.',
            kayamba: '7.467.467.467.46',
            crash:
              'X...............|................|................|................|7...............|................|................|................',
          },
        },
      ],
    },
    bass: {
      mono: true,
      fx: { pump: { depth: 2, rel: 0.09 }, limit: -7 },
      parts: [
        {
          name: 'furnace',
          inst: 'synthbass',
          lu: -19.5,
          lo: 28,
          gate: 0.82,
          o: { cut: 700, env: 2200, drive: 5, lp: 2600, sub: 0.8, mid: 0.62, q: 1.4 },
          play: {
            A: `${R1} | ${R2} | ${R1} | ${R2} | c2:3 c2:3 c2:2 e2:3 c2:3 b1:2 | d2:3 d2:3 d2:2 f#2:3 d2:3 c2:2 | ${R1} | f1:3 f1:3 f1:2 b1:3 b1:3 d#2:2`,
            B: 'c2:2 c2 c2 c2:2 g1 c2 c2:2 c2 c2 e2:2 c2:2 | d2:2 d2 d2 d2:2 a1 d2 d2:2 d2 d2 f#2:2 d2:2 | e2:2 e2 e2 e2:2 b1 e2 e2:2 e2 e2 g2:2 e2:2 | g1:2 g1 g1 g1:2 d2 g1 g1:2 g1 g1 b1:2 g1:2 | c2:2 c2 c2 c2:2 g1 c2 c2:2 c2 c2 e2:2 c2:2 | d2:2 d2 d2 d2:2 a1 d2 d2:2 d2 d2 f#2:2 d2:2 | b1:2 b1 b1 b1:2 f#1 b1 b1:2 b1 b1 e2:2 b1:2 | b1:2 b1 b1 d#2:2 b1:2 f#2:2 d#2:2 b1:2 f#1:2',
            A2: `${R1} | ${R2} | ${R1} | ${R2} | c2:3 c2:3 c2:2 e2:3 c2:3 b1:2 | d2:3 d2:3 d2:2 f#2:3 d2:3 c2:2 | ${R1} | f1:3 f1:3 f1:2 b1:3 b1:3 d#2:2`,
            C: 'a1:8 .:4 a1:2 b1:2 | c2:8 .:4 c2:2 c2:2 | b1:8 .:4 b1:2 g1:2 | e1:8 .:4 e1:2 e1:2 | f1:4 f1:4 f1:4 f1:2 g1:2 | a1:4 a1:4 a1:4 a1:4 | b1:2 b1:2 b1:2 b1:2 b1:2 b1:2 b1:2 b1:2 | b1 b1 b1 b1 b1 b1 b1 b1 b1 b1 b1 b1 d#2:2 f#2:2',
          },
        },
      ],
    },
    harm: {
      fx: {
        place: 'gorge',
        pump: { depth: 2, rel: 0.1 },
        eq: [
          ['hp', 130, 0.7],
          ['peak', 400, 0.8, -2],
        ],
        limit: -9,
      },
      parts: [
        {
          name: 'crunch',
          inst: 'crunch',
          lu: -24.5,
          rev: 0.08,
          rr: 2,
          gate: 0.75,
          o: { mute: 0.72 },
          play: {
            A: 'e2:2 e2 e2:2 e2 e2:2 g2:3 a2:3 f2:2 | e2:2 e2 e2:2 e2 e2:2 bb2:3 a2:3 g2:2 | e2:2 e2 e2:2 e2 e2:2 g2:3 a2:3 f2:2 | e2:2 e2 e2:2 e2 e2:2 bb2:3 a2:3 g2:2 | c3:3 c3:3 c3:2 c3:3 c3:3 b2:2 | d3:3 d3:3 d3:2 d3:3 d3:3 c3:2 | e2:2 e2 e2:2 e2 e2:2 g2:3 a2:3 f2:2 | f2:3 f2:3 f2:2 b2:3 b2:3 b2:2',
            A2: 'e2:2 e2 e2:2 e2 e2:2 g2:3 a2:3 f2:2 | e2:2 e2 e2:2 e2 e2:2 bb2:3 a2:3 g2:2 | e2:2 e2 e2:2 e2 e2:2 g2:3 a2:3 f2:2 | e2:2 e2 e2:2 e2 e2:2 bb2:3 a2:3 g2:2 | c3:3 c3:3 c3:2 c3:3 c3:3 b2:2 | d3:3 d3:3 d3:2 d3:3 d3:3 c3:2 | e2:2 e2 e2:2 e2 e2:2 g2:3 a2:3 f2:2 | f2:3 f2:3 f2:2 b2:3 b2:3 b2:2',
          },
        },
        {
          name: 'power chords',
          inst: 'crunch',
          lu: -24,
          rev: 0.12,
          gate: 0.98,
          o: { mute: 0 },
          play: { B: 'c3:16 | d3:16 | e3:16 | g2:16 | c3:16 | d3:16 | b2:16 | b2:12 .:4' },
        },
        {
          name: 'saw strings',
          inst: 'strings',
          lu: -25,
          rev: 0.18,
          gate: 0.6,
          voice: { lo: 59, hi: 76, n: 2 },
          o: { short: 1 },
          comp: { A: '8656865686568656', B: '8656865686568656', A2: '8656865686568656', C: '8..68..68..68.6.' },
        },
        {
          name: 'smoke',
          inst: 'pad',
          lu: -27.5,
          rev: 0.3,
          pad: { B: 1, C: 1 },
          voice: { lo: 52, hi: 69, n: 3 },
          o: { bright: 0.35, att: 0.1, rel: 0.4 },
        },
      ],
    },
    lead: {
      db: 3,
      fx: { place: 'gorge', echo: { steps: 6, fb: 0.28, lp: 2800 }, pump: { depth: 1, rel: 0.08 }, eq: [['hp', 160, 0.7]], limit: -7 },
      parts: [
        {
          name: 'sirens',
          inst: 'violins',
          lu: -22,
          pan: 0.1,
          rev: 0.24,
          echo: 0.12,
          play: {
            A: '.:16 | .:8 e5:3 ~f5:3 ~e5:2 | b4:16 | .:8 g5:3 ~f5:3 ~e5:2 | e5:6 ~d5:2 c5:8 | f#5:6 ~e5:2 d5:8 | b4:4 ~c5:2 b4:2 g4:8 | a4:4 c5:4 b4:4 d#5:4',
            A2: 'b4:8 e5:8 | -:4 g5:4 ~f#5:2 e5:2 ~d5:2 b4:2 | e5:16 | -:4 bb5:4 ~a5:2 g5:2 ~e5:2 g5:2 | g5:6 ~e5:2 c5:8 | a5:6 ~f#5:2 d5:8 | b5:4 ~c6:2 b5:2 g5:8 | a5:4 ~c6:4 b5:8',
          },
        },
        {
          name: 'warning',
          inst: 'brass',
          lu: -20,
          rev: 0.2,
          echo: 0.08,
          gate: 0.95,
          vel: 1,
          play: {
            A: ".:16 | % | % | .:8 e4' . . e4' . . g4:2 | .:16 | .:16 | .:16 | .:8 b3:3 b3:3 d#4:2",
            B: 'd4:2 g4:2 a4:8 d5:4 | b4:12 a4:4 | g4:2 b4:2 e5:8 d5:4 | b4:16 | d4:2 g4:2 a4:8 d5:4 | f#5:12 e5:4 | f#5:8 e5:8 | d#5:8 b4:8',
            A2: ".:16 | .:10 e4' e4' g4' . a4' . | .:16 | .:10 e4' e4' bb4' . a4' . | .:16 | .:16 | .:16 | f4:3 f4:3 a4:2 b4:3 b4:3 d#5:2",
          },
        },
        {
          name: 'embers',
          inst: 'guitar',
          lu: -24,
          pan: -0.3,
          rev: 0.25,
          echo: 0.2,
          rr: 2,
          o: { bright: 1.2 },
          play: {
            C: "a4' e5' a4' c5' e5:2 a4' e5' a4' c5' e5' a5' g5:2 e5:2 | c5' e5' g5' e5' a5:2 e5' c5' e5' g5' a5' c6' b5:2 g5:2 | b4' e5' g5' e5' b5:2 g5' e5' b4' e5' g5' b5' a5:2 g5:2 | e5' b4' g4' b4' e5:2 g5' e5' b4' g4' b4' e5' g5:4 | a4' c5' f5' c5' a5:2 f5' c5' a4' c5' f5' a5' g5:2 f5:2 | a4' c5' f5' a5' c6:2 a5' f5' c5' f5' a5' c6' b5:2 a5:2 | b4' e5' f#5' e5' b5:2 f#5' e5' b4' e5' f#5' b5' a5:2 f#5:2 | d#5' f#5' b5' f#5' d#5' f#5' a5' f#5' b5' a5' f#5' d#5' b4' d#5' f#5' a5'",
          },
        },
        { name: 'deep choir', inst: 'choir', lu: -23, rev: 0.35, pad: { C: 1 }, voice: { lo: 48, hi: 67, n: 4 }, o: { att: 0.12, rel: 0.35 } },
      ],
    },
    lift: {
      fx: { place: 'gorge', pump: { depth: 2, rel: 0.1 }, eq: [['hp', 180, 0.7]], limit: -7 },
      parts: [
        {
          name: 'choir hits',
          inst: 'choir',
          lu: -22.5,
          rev: 0.25,
          gate: 0.75,
          voice: { lo: 55, hi: 74, n: 4 },
          len: 6,
          o: { att: 0.025, rel: 0.2 },
          comp: { A: 'X.....X.X.....X.', B: 'X.......X.......', A2: 'X.....X.X.....X.', C: 'X.......X.......' },
        },
        { name: 'fanfare', inst: 'brass', lu: -23, rev: 0.16, gate: 0.7, voice: { lo: 57, hi: 74, n: 3 }, len: 2, comp: 'X..X..X.X..X..X.' },
        {
          name: 'high saw',
          inst: 'strings',
          lu: -26,
          rev: 0.2,
          tr: 12,
          voice: { lo: 64, hi: 79, n: 2 },
          len: 1,
          o: { short: 1 },
          comp: '8686868686868686',
        },
        {
          name: 'extra',
          kit: { crash: { lu: -27.5, rev: 0.15 }, snaretight: { lu: -28, rev: 0.15 }, tamb: { lu: -31.5, pan: -0.3 }, clap: { lu: -30, rev: 0.2 } },
          play: {
            crash:
              'X...............|................|X...............|................|X...............|................|X...............|................',
            snaretight: '..5..5....5..5.5',
            tamb: 'x6x6x6x6x6x6x6x6',
            clap: '..x..x....x..x..',
          },
        },
      ],
    },
    sunbird: sunbirdStem('E', 16, { bassLo: 28, place: 'plate' }),
    drift: driftStem('G', 16),
  },
};
