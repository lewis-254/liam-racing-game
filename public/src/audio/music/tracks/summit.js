// SUMMIT, the lights in the snow. After the finish line: wind, and one kalimba with cold hands. It plays the first four notes and stops, every time.
// The fifth is missing on purpose. It arrives when somebody brakes.
export default {
  id: 'summit',
  title: 'The Lights in the Snow',
  key: 'c major',
  bar: 4,
  steps: 16,
  beats: 4,
  form: [['A', 12]],
  lufs: -25,
  core: ['bed', 'main'],
  motifIs: 'left unfinished on purpose',
  layers: { bed: 0, main: 0 },
  chords: { A: 'C5 | % | Am7 | % | C5 | % | Fadd9 | % | Em7 | % | Gsus4 | %' },
  stems: {
    bed: {
      rate: 'low',
      fx: { place: 'summit', eq: [['hp', 45, 0.7]], limit: -10, mono: 220, width: 0.7 },
      parts: [
        {
          name: 'cold',
          inst: 'air',
          lu: -30,
          rev: 0.6,
          pad: true,
          tie: true,
          voice: { lo: 60, hi: 77, n: 2, only: [5, 1] },
          o: { att: 2.6, rel: 3.2 },
        },
        {
          name: 'ground',
          inst: 'pad',
          lu: -33,
          rev: 0.4,
          pad: true,
          tie: true,
          voice: { lo: 41, hi: 57, n: 2, only: [1, 5] },
          o: { bright: 0.1, att: 2, rel: 2.6 },
        },
        {
          name: 'gusts',
          kit: { gust: { lu: -36, rev: 0.3, dur: 6, pan: 0.35, alt: 1, rr: 2 } },
          play: {
            gust: 'x...............|................|................|........7.......|................|................|x...............|................|................|........7.......|................|................',
          },
        },
      ],
    },
    main: {
      fx: { place: 'summit', echo: { steps: 6, fb: 0.3, lp: 2200, rev: 0.7 }, eq: [['hp', 120, 0.7]], limit: -9 },
      parts: [
        {
          name: 'kalimba',
          inst: 'kalimba',
          lu: -27.5,
          rev: 0.5,
          echo: 0.16,
          human: [0.02, 0.06],
          o: { buzz: 0.08 },
          play: {
            A: 'g4:4 c5:4 d5:8 | -:8 g5:8 | -:16 | .:16 | g4:4 c5:4 d5:8 | -:8 g5:8 | -:8 a4:8 | c5:16 | .:8 g4:4 b4:4 | d5:16 | g4:4 c5:4 d5:8 | -:16',
          },
        },
      ],
    },
  },
};
