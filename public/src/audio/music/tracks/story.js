// STORY, under the talking. 60, almost nothing: a dark pad that keeps out of the way of voices, and now and then a kalimba note, as if someone in the
// next room were trying to remember the tune. The five notes are there, eight bars apart from end to end.
export default {
  id: 'story',
  title: 'Someone Next Door',
  key: 'c major',
  bar: 4,
  steps: 16,
  beats: 4,
  form: [
    ['A', 8],
    ['B', 8],
  ],
  lufs: -20.5,
  core: ['bed', 'main'],
  layers: { bed: 0, main: 0 },
  chords: { A: 'Cadd9 | % | Am9 | % | Fmaj9 | % | Em7 | %', B: 'Am7 | % | Fmaj9 | % | Dm7 | % | Gsus4 | %' },
  stems: {
    bed: {
      rate: 'low',
      fx: {
        place: 'hall',
        eq: [
          ['hp', 45, 0.7],
          ['peak', 1800, 0.6, -7],
          ['hs', 5000, 0.7, -3],
        ],
        limit: -10,
        mono: 220,
        width: 0.7,
      },
      parts: [
        {
          name: 'pad',
          inst: 'pad',
          lu: -25,
          rev: 0.5,
          pad: true,
          tie: true,
          voice: { lo: 45, hi: 65, n: 4 },
          o: { bright: 0.16, att: 1.6, rel: 2.2 },
        },
        { name: 'air', inst: 'air', lu: -33, rev: 0.6, pad: true, tie: true, voice: { lo: 69, hi: 83, n: 2, only: [5, 9] }, o: { att: 2, rel: 2.6 } },
        { name: 'low', inst: 'subbass', lu: -30, lo: 33, o: { glide: 0.08 }, play: '1:16 | -:12 .:4' },
      ],
    },
    main: {
      fx: {
        place: 'lake',
        echo: { steps: 6, fb: 0.35, lp: 2400, rev: 0.7 },
        eq: [
          ['hp', 140, 0.7],
          ['peak', 2200, 0.6, -4],
        ],
        limit: -10,
      },
      parts: [
        {
          name: 'kalimba next door',
          inst: 'kalimba',
          lu: -28,
          pan: 0.2,
          rev: 0.5,
          echo: 0.3,
          vel: 0.7,
          human: [0.02, 0.06],
          o: { wah: 0.4 },
          play: {
            A: '.:8 g4:8 | c5:16 | .:8 d5:8 | -:16 | .:8 g5:8 | -:16 | .:4 e5:12 | -:16',
            B: '.:16 | .:8 c5:4 e5:4 | g5:16 | .:16 | .:8 a4:4 c5:4 | f5:16 | .:8 g4:4 c5:4 | d5:16',
          },
        },
        {
          name: 'nylon',
          inst: 'nylon',
          lu: -29,
          pan: -0.25,
          rev: 0.4,
          vel: 0.7,
          rr: 2,
          human: [0.016, 0.06],
          play: {
            A: '.:16 | .:8 g3:4 e4:4 | .:16 | .:8 b3:4 e4:4 | .:16 | .:8 a3:4 c4:4 | .:16 | .:8 g3:4 b3:4',
            B: '.:16 | .:16 | .:8 a3:4 e4:4 | .:16 | .:16 | .:16 | .:16 | .:16',
          },
        },
      ],
    },
  },
};
