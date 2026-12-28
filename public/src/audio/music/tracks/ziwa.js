// ZIWA, the lake. G major, liquid breakbeats at 171 under very slow water. The flute takes the motif at walking pace, D G A... D B...,
// a kalimba drips echoes, and in the last section the harmony slides to E flat and F: that is where the flamingos lift.
import { sunbirdStem, driftStem } from './shared.js';
export default {
  id: 'ziwa',
  title: 'Mirror Water',
  key: 'g major',
  bar: 1.4,
  steps: 16,
  beats: 4,
  form: [
    ['A', 16],
    ['B', 16],
    ['C', 8],
  ],
  keys: { C: 'g minor' },
  chords: {
    A: 'Gmaj9 | % | Em9 | % | Cmaj9 | % | Am9 | D9sus4 | Gmaj9 | % | Bm7 | % | Cmaj9 | % | Am9 | D9sus4',
    B: 'Cmaj9 | % | D | % | Bm7 | % | Em7 | % | Am7 | % | Bm7 | % | Cmaj9 | % | D9sus4 | D',
    C: 'Ebmaj9 | % | F6/9 | % | Cmaj9 | % | D9sus4 | %',
  },
  stems: {
    low: {
      bars: 8,
      fx: { place: 'room', tape: 1.6, limit: -7, mono: 150 },
      parts: [
        {
          name: 'break',
          human: [0.0025, 0.05],
          kit: {
            kickpunch: { lu: -21 },
            snare: { lu: -22, rev: 0.16, rr: 4 },
            ngomahigh: { lu: -32, pan: 0.35, rev: 0.25 },
            ngomamid: { lu: -31, pan: -0.3, rev: 0.25 },
          },
          play: {
            kickpunch:
              'X.........X.....|X.....7...X.....|X.........X.....|X.....7...X..6..|X.........X.....|X.....7...X.....|X.........X.....|X.....7..6......',
            snare:
              '....X..3.3..X..4|....X..3.4..X...|....X..3.3..X..4|....X..3....X.34|....X..3.3..X..4|....X..3.4..X...|....X..3.3..X..4|....X..3..4.6789',
            ngomahigh:
              '................|.........5.6....|................|.......5...6....|................|.........5.6....|................|...5..6.........',
            ngomamid:
              '................|...........5....|................|.........6......|................|...........5....|................|........6.6.....',
          },
        },
      ],
    },
    high: {
      bars: 8,
      rate: 'high',
      fx: { place: 'plate', limit: -12, mono: 300 },
      parts: [
        {
          name: 'air',
          human: [0.003, 0.07],
          kit: {
            hat: { lu: -32, pan: 0.2, rr: 4 },
            hatopen: { lu: -36, pan: -0.2 },
            ride: { lu: -34, pan: -0.3, rev: 0.1 },
            shaker: { lu: -34.5, pan: 0.4, rr: 4 },
            rim: { lu: -34, pan: 0.35, rev: 0.4 },
            crash: { lu: -34, rev: 0.3 },
          },
          play: {
            hat: '7.4.7.4.7.4.7.45|7.4.7.4.7.457.4.|7.4.7.4.7.4.7.45|7.4.7.4.7.4.7r4.|7.4.7.4.7.4.7.45|7.4.7.4.7.457.4.|7.4.7.4.7.4.7.45|7.4.7.4r7.7.7r7r',
            ride: '6...6...6...6...',
            hatopen:
              '..............5.|................|..............5.|................|..............5.|................|..............5.|................',
            shaker: '4354435443544354',
            rim: '......5.........|...........5....|......5.........|...5............|......5.........|...........5....|......5.........|...5.......5....',
            crash:
              '6...............|................|................|................|................|................|................|................',
          },
        },
      ],
    },
    bass: {
      rate: 'low',
      mono: true,
      fx: { pump: { depth: 2.5, rel: 0.11 }, limit: -7 },
      parts: [
        {
          name: 'water bass',
          inst: 'subbass',
          lu: -21.5,
          lo: 33,
          gate: 1,
          o: { glide: 0.035 },
          play: {
            A: '1:10 .:2 5:2 8:2 | ~5:6 1:8 .:2 | 1:10 .:2 5:2 8:2 | ~5:6 1:6 >:4 | 1:10 .:2 5:2 8:2 | ~5:6 1:6 >:4 | 1:8 5:4 8:4 | 1:6 5:4 1:4 >:2 | 1:10 .:2 5:2 8:2 | ~5:6 1:6 3:4 | 1:10 .:2 5:2 8:2 | ~5:6 1:6 >:4 | 1:10 .:2 5:2 8:2 | ~5:6 1:6 >:4 | 1:8 5:4 8:4 | 1:6 5:4 1:4 >:2',
            B: '1:6 .:2 1:2 5:4 8:2 | ~5:8 1:6 >:2 | 1:6 .:2 1:2 5:4 8:2 | ~5:8 1:4 >:4 | 1:6 .:2 1:2 5:4 8:2 | ~5:8 1:6 >:2 | 1:6 .:2 1:2 5:4 8:2 | ~5:8 1:4 >:4 | 1:6 .:2 1:2 5:4 8:2 | ~5:8 1:6 >:2 | 1:6 .:2 1:2 5:4 8:2 | ~5:8 1:4 >:4 | 1:6 .:2 1:2 5:4 8:2 | ~5:8 1:4 >:4 | 1:6 .:2 1:2 5:4 8:2 | 1:4 8:4 5:4 3:4',
            C: '1:14 .:2 | 5:6 1:8 >:2 | 1:14 .:2 | 5:6 1:8 <:2 | 1:14 .:2 | 5:6 1:8 >:2 | 1:10 5:6 | 1:4 5:4 8:4 1:4',
          },
        },
      ],
    },
    harm: {
      fx: {
        place: 'lake',
        echo: { steps: 3, fb: 0.5, lp: 3600, rev: 0.5 },
        pump: { depth: 2.5, rel: 0.13 },
        eq: [
          ['hp', 150, 0.7],
          ['peak', 350, 0.8, -1.5],
        ],
        limit: -10,
      },
      parts: [
        {
          name: 'water pad',
          inst: 'pad',
          lu: -23,
          rev: 0.4,
          pad: true,
          tie: true,
          voice: { lo: 53, hi: 72, n: 4, root: false },
          o: { bright: 0.45, att: 0.35, rel: 0.8 },
        },
        {
          name: 'mist',
          inst: 'air',
          lu: -30,
          rev: 0.5,
          tr: 12,
          pad: true,
          tie: true,
          voice: { lo: 60, hi: 76, n: 2, only: [5, 9, 1] },
          o: { att: 0.6, rel: 1.2 },
        },
        {
          name: 'drips',
          inst: 'kalimba',
          lu: -26,
          pan: 0.1,
          fan: 0.5,
          rev: 0.3,
          echo: 0.34,
          voice: { lo: 62, hi: 81, n: 4, root: false },
          arp: { A: '0..2..3...1..3..', B: '0..2..3.1.3..2..', C: '3..1..2.0.3..1..' },
        },
        {
          name: 'strings',
          inst: 'strings',
          lu: -26,
          rev: 0.4,
          pad: { B: 1, C: 1 },
          tie: true,
          tr: 12,
          voice: { lo: 55, hi: 71, n: 2, only: [5, 7, 1] },
          o: { att: 0.5, rel: 0.7, from: 0.5 },
        },
      ],
    },
    lead: {
      db: 0.8,
      fx: { place: 'lake', echo: { steps: 6, fb: 0.4, lp: 3200, rev: 0.5 }, pump: { depth: 1, rel: 0.1 }, eq: [['hp', 170, 0.7]], limit: -7 },
      parts: [
        {
          name: 'flute',
          inst: 'flute',
          lu: -20.5,
          pan: -0.05,
          rev: 0.4,
          echo: 0.22,
          play: {
            A: 'd5:4 g5:4 a5:8 | -:14 .:2 | d6:8 b5:8 | -:14 .:2 | a5:6 ~g5:2 e5:8 | g5:14 .:2 | e5:4 ~g5:4 a5:4 ~g5:4 | a5:14 .:2 | d5:4 g5:4 a5:8 | -:14 .:2 | d6:6 ~c#6:2 b5:8 | f#5:14 .:2 | e5:4 g5:4 b5:8 | a5:8 ~g5:8 | e5:4 ~g5:4 a5:4 b5:4 | a5:12 .:4',
            B: 'b5:12 ~a5:4 | g5:14 .:2 | a5:8 f#5:4 ~a5:4 | d6:14 .:2 | b5:12 ~a5:4 | f#5:14 .:2 | g5:8 ~f#5:4 e5:4 | b4:14 .:2 | c5:4 e5:4 g5:8 | b5:8 a5:8 | d5:4 f#5:4 a5:8 | b5:14 .:2 | e6:12 ~d6:4 | b5:8 g5:8 | a5:14 .:2 | .:16',
            C: 'd5:4 g5:4 ~bb5:8 | -:14 .:2 | c6:8 ~a5:8 | -:14 .:2 | b5:8 ~g5:8 | -:12 a5:4 | ~g5:8 ~a5:8 | -:14 .:2',
          },
        },
        {
          name: 'reply',
          inst: 'bowed',
          lu: -24.5,
          pan: 0.25,
          rev: 0.4,
          echo: 0.1,
          o: { dark: 0.75 },
          play: {
            A: '.:16 | .:8 b3:4 d4:4 | ~e4:14 .:2 | .:8 g4:4 ~f#4:4 | ~e4:14 .:2 | .:8 e4:4 ~d4:4 | ~c4:14 .:2 | .:16 | .:16 | .:8 b3:4 d4:4 | ~f#4:14 .:2 | .:8 a4:4 ~f#4:4 | ~e4:14 .:2 | .:8 g4:4 ~e4:4 | ~c4:14 .:2 | .:16',
            B: '.:16 | .:8 e4:4 ~g4:4 | ~f#4:14 .:2 | .:8 a4:4 ~f#4:4 | ~d4:14 .:2 | .:8 a4:4 ~b4:4 | ~g4:14 .:2 | .:8 d4:4 ~b3:4 | ~c4:14 .:2 | .:8 c4:4 ~e4:4 | ~f#4:14 .:2 | .:8 d4:4 ~f#4:4 | ~g4:14 .:2 | .:8 e4:4 ~g4:4 | ~e4:14 .:2 | d4:4 g4:4 a4:8',
            C: '-:8 g4:8 | ~d4:14 .:2 | .:8 a4:8 | ~c4:14 .:2 | .:8 b4:8 | ~g4:14 .:2 | e4:8 c4:8 | ~d4:14 .:2',
          },
        },
        {
          name: 'light on water',
          inst: 'glock',
          lu: -30,
          pan: 0.4,
          rev: 0.5,
          echo: 0.35,
          play: {
            B: '.:16 | .:8 d6:2 g6:2 a6:4 | .:16 | .:8 d6:2 f#6:2 a6:4 | .:16 | .:8 d6:2 f#6:2 b6:4 | .:16 | .:8 b5:2 e6:2 g6:4 | .:16 | .:8 c6:2 e6:2 g6:4 | .:16 | .:8 d6:2 f#6:2 b6:4 | .:16 | .:8 d6:2 g6:2 a6:4 | .:4 d7:4 b6:8 | .:16',
          },
        },
      ],
    },
    lift: {
      fx: { place: 'lake', echo: { steps: 3, fb: 0.4, lp: 4000 }, pump: { depth: 2.5, rel: 0.12 }, eq: [['hp', 190, 0.7]], limit: -7 },
      parts: [
        {
          name: 'choir',
          inst: 'choir',
          lu: -23,
          rev: 0.4,
          pad: true,
          tie: true,
          voice: { lo: 58, hi: 76, n: 4, root: false },
          o: { att: 0.1, rel: 0.4 },
        },
        {
          name: 'wings',
          inst: 'kalimba',
          lu: -27,
          fan: 0.8,
          rev: 0.3,
          echo: 0.25,
          tr: 12,
          voice: { lo: 62, hi: 81, n: 4, root: false },
          arp: '0123210123012321',
        },
        {
          name: 'high strings',
          inst: 'strings',
          lu: -26,
          rev: 0.35,
          tr: 12,
          pad: true,
          tie: true,
          voice: { lo: 62, hi: 77, n: 3, root: false },
          o: { att: 0.08, rel: 0.3 },
        },
        {
          name: 'extra',
          kit: {
            ride: { lu: -31, pan: 0.3 },
            ngomahigh: { lu: -30, pan: -0.35, rev: 0.25 },
            crash: { lu: -29, rev: 0.25 },
            clap: { lu: -31, rev: 0.3 },
          },
          play: {
            ride: 'x.x.x.x.x.x.x.x.',
            ngomahigh: '..6..6.7..6..6.6',
            clap: '....x.......x...',
            crash:
              'x...............|................|................|................|................|................|................|................',
          },
        },
      ],
    },
    sunbird: sunbirdStem('G', 16, { place: 'lake' }),
    drift: driftStem('G', 16),
  },
};
