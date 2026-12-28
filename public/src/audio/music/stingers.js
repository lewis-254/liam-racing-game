// The short flourishes. All written in C and shifted into the key of the music when they play. Only finalLap and start are cut to the beat.
const S = (id, bar, sting, main, extra = {}) => ({
  id: 'st_' + id,
  title: id,
  key: 'c major',
  bar,
  steps: 16,
  beats: 4,
  loop: false,
  tail: 1.6,
  form: [['A', 1]],
  lufs: -15,
  core: ['main'],
  motifIs: 'a flourish',
  ...extra,
  ...sting,
  stems: { main: { fx: { place: 'plate', echo: { steps: 3, fb: 0.25, lp: 3600 }, limit: -2, eq: [['hp', 40, 0.7]], ...extra.fx }, parts: main } },
});
export default {
  // GO: two short chords and a long one; the loop starts again underneath on its own first beat
  start: S('start', 1.6, { chords: { A: 'C' }, lufs: -14 }, [
    { inst: 'brass', lu: -19, rev: 0.22, gate: 0.85, play: '[c5 e5 g5]:2 [c5 e5 g5]:2 .:2 [e5 g5 c6]:7 .:3' },
    { inst: 'choir', lu: -22, rev: 0.35, o: { att: 0.03, rel: 0.4 }, play: '.:6 [g4 c5 e5 g5]:7 .:3' },
    { inst: 'kalimba', lu: -24, fan: 0.8, rev: 0.3, echo: 0.2, play: 'c5:.5 e5:.5 g5:.5 c6:.5 d6:.5 e6:.5 g6:.5 e6:.5 d6 e6 c7:10' },
    {
      kit: { bigdrum: { lu: -20, rev: 0.15 }, crash: { lu: -23, rev: 0.2 }, clap: { lu: -26, rev: 0.25 } },
      play: { bigdrum: 'X.X...X.........', crash: '......X.........', clap: 'x.x...x.........' },
    },
  ]),
  // last lap: a bugle over the dominant, rolling drums
  finalLap: S('finalLap', 2, { chords: { A: 'G7sus4' }, lufs: -14 }, [
    { inst: 'brass', lu: -18.5, rev: 0.24, gate: 0.9, play: 'g4 c5 d5:2 g5:3 . g5 g5 e5 g5 a5:4' },
    { inst: 'brass', lu: -22, pan: -0.2, rev: 0.24, gate: 0.9, play: 'd4 g4 g4:2 d5:3 . d5 d5 c5 d5 f5:4' },
    { inst: 'strings', lu: -23, rev: 0.3, o: { att: 0.05, rel: 0.4 }, play: '[g4 c5 f5]:12 [a4 d5 f5]:4' },
    { inst: 'glock', lu: -28, rev: 0.4, tr: 12, play: 'g4 c5 d5:2 g5:4 g5 g5 e5 g5 a5:4' },
    {
      kit: {
        tom: { lu: -23, pan: -0.3, rev: 0.15 },
        tomhi: { use: 'tom', tune: 7, lu: -24, pan: 0.3, rev: 0.15 },
        bigdrum: { lu: -22, rev: 0.1 },
        crash: { lu: -25, rev: 0.25 },
        clap: { lu: -26, rev: 0.25 },
      },
      play: { tom: 'X...7.7.6.7.8.8r', tomhi: '..6...6...6.7.8r', bigdrum: 'X...............', crash: 'X...............', clap: 'x...x...x.x.x...' },
    },
  ]),
  // first across the line
  win: S('win', 3, { chords: { A: 'C:4 Ab:3 Bb:3 C:6' }, tail: 2.4, lufs: -13 }, [
    { inst: 'brass', lu: -18, rev: 0.26, gate: 0.96, play: 'g4 c5 d5:2 eb5:3 f5:3 g5:2 e5:4' },
    { inst: 'brass', lu: -21.5, pan: -0.2, rev: 0.26, gate: 0.96, play: 'e4 g4 g4:2 c5:3 d5:3 c5:6' },
    { inst: 'brass', lu: -23, pan: 0.2, rev: 0.2, gate: 0.96, play: 'c3:4 ab2:3 bb2:3 c3:6' },
    { inst: 'choir', lu: -20.5, rev: 0.4, o: { att: 0.05, rel: 0.8 }, play: '[g4 c5 e5]:4 [ab4 c5 eb5]:3 [bb4 d5 f5]:3 [g4 c5 e5 g5]:6' },
    { inst: 'strings', lu: -22, tr: 12, rev: 0.35, o: { att: 0.06, rel: 0.7 }, play: '[g4 c5 e5]:4 [ab4 c5 eb5]:3 [bb4 d5 f5]:3 [g4 c5 e5]:6' },
    { inst: 'glock', lu: -27, rev: 0.45, tr: 24, echo: 0.2, play: 'g4 c5 d5:2 eb5:3 f5:3 g5 c5 e5 g5 c6:2' },
    {
      kit: {
        bigdrum: { lu: -20, rev: 0.15 },
        crash: { lu: -23, rev: 0.3 },
        clap: { lu: -26, rev: 0.3 },
        ngoma: { lu: -26, pan: -0.2 },
        sub: { lu: -24 },
      },
      play: { bigdrum: 'X...X..X..X.....', crash: 'x.........X.....', clap: 'x...x..x..x.....', ngoma: '6.7.6.77.8r.....', sub: '..........X.....' },
    },
  ]),
  // not this time: a shrug, a sigh, a hand on the shoulder
  lose: S('lose', 2.6, { chords: { A: 'F:7 Fm6:9' }, lufs: -17 }, [
    { inst: 'marimba', lu: -20, rev: 0.24, tr: 0, play: 'a5:2 f5:2 d5:2 c5 ab4:9' },
    { inst: 'kalimba', lu: -22, rev: 0.3, echo: 0.15, tr: 12, play: 'a4:2 f4:2 d4:2 c4 ab3:9' },
    { inst: 'brass', lu: -24, rev: 0.3, vel: 0.45, gate: 0.95, o: { fall: 0 }, play: '[c4 f4]:7 [c4 d4 ab4]:9' },
    { inst: 'strings', lu: -23, rev: 0.4, vel: 0.5, o: { att: 0.12, rel: 0.8 }, play: '[f4 a4 c5]:7 [f4 ab4 d5]:9' },
    { inst: 'upright', lu: -24, play: 'f2:4 c2:3 f1:9' },
  ]),
  // the egg: bright, tiny, can happen often
  egg: S('egg', 1.5, { chords: { A: 'Cadd9' }, lufs: -18, tail: 1.2 }, [
    { inst: 'kalimba', lu: -20, rev: 0.3, echo: 0.2, tr: 12, play: 'g4 c5 d5:2 g5 e5:11' },
    { inst: 'glock', lu: -24, pan: 0.2, rev: 0.4, echo: 0.2, tr: 24, play: '. g4 c5 d5:2 g5 e5:10' },
    { inst: 'choir', lu: -25, rev: 0.45, vel: 0.7, o: { att: 0.12, rel: 0.7 }, play: '.:2 [e5 g5 c6]:8 .:6' },
  ]),
  // a golden feather from a champion
  feather: S('feather', 3, { chords: { A: 'Dm9:5 G6:4 Cadd9:7' }, tail: 2.6, lufs: -16.5, fx: { place: 'sky' } }, [
    {
      inst: 'kalimba',
      lu: -21,
      fan: 0.8,
      rev: 0.35,
      echo: 0.2,
      play: 'd4:.5 f4:.5 a4:.5 c5:.5 e5:.5 a5:.5 c6:.5 e6:.5 d6 g4:.5 b4:.5 d5:.5 e5:.5 g5:.5 b5:.5 d6 c6 e6 d6 g6:2 e6:2',
    },
    { inst: 'choir', lu: -21, rev: 0.45, o: { open: 1, att: 0.25, rel: 1 }, play: '[f4 a4 c5 e5]:5 [g4 b4 d5 e5]:4 [g4 c5 d5 e5]:7' },
    { inst: 'strings', lu: -23, rev: 0.4, tr: 12, o: { att: 0.3, rel: 1 }, play: '[a4 c5 e5]:5 [b4 d5 e5]:4 [g4 d5 e5]:7' },
    { inst: 'glock', lu: -27, pan: 0.2, rev: 0.5, echo: 0.3, tr: 12, play: '.:9 g5 c6 d6:2 g6 e6:2' },
    { inst: 'subbass', lu: -26, play: 'd2:5 g1:4 c2:7' },
    {
      kit: { crash: { lu: -29, rev: 0.4 }, reverse: { lu: -29, dur: 1.6, rev: 0.2 } },
      play: { reverse: 'x...............', crash: '.........x......' },
    },
  ]),
  // something new in the garage
  unlock: S('unlock', 1.8, { chords: { A: 'F:4 G:4 C:8' } }, [
    { inst: 'marimba', lu: -20, rev: 0.22, play: "f4' a4' c5' f5' g4' b4' d5' g5' c5' e5' g5' c6' e6:4" },
    { inst: 'guitar', lu: -23, rev: 0.2, pan: -0.2, play: 'a4:4 b4:4 [c5 e5 g5]:8' },
    { inst: 'brass', lu: -20.5, rev: 0.24, gate: 0.9, play: '[a4 c5]:4 [b4 d5]:4 [c5 e5 g5]:8' },
    { inst: 'glock', lu: -27, rev: 0.4, tr: 12, play: '.:8 c6 e6 g6 c7 .:4' },
    {
      kit: { clap: { lu: -24, rev: 0.3 }, ngoma: { lu: -24 }, tamb: { lu: -30, pan: 0.3 }, crash: { lu: -28, rev: 0.3 } },
      play: { clap: 'x...x...x.x.x...', ngoma: '8.6.8.6.8.......', tamb: 'x.x.x.x.x...x...', crash: '........x.......' },
    },
  ]),
  // wings of fire: the fourth chord, everyone at once, and a run upwards into the theme
  sunbird: S('sunbird', 2.2, { chords: { A: 'Fadd9' }, tail: 2, lufs: -13.5 }, [
    { inst: 'choir', lu: -18.5, rev: 0.4, o: { att: 0.02, rel: 0.9 }, play: '[f4 a4 c5 g5]:10 .:6' },
    { inst: 'brass', lu: -19.5, rev: 0.24, o: {}, play: '[f3 c4 a4]:8 .:8' },
    { inst: 'strings', lu: -22, tr: 12, rev: 0.3, o: { att: 0.03, rel: 0.8, from: 0.7 }, play: '[f4 a4 c5]:12 .:4' },
    {
      inst: 'kalimba',
      lu: -23,
      fan: 0.8,
      rev: 0.35,
      echo: 0.25,
      play: 'f4:.5 g4:.5 a4:.5 c5:.5 f5:.5 g5:.5 a5:.5 c6:.5 f5:.5 a5:.5 c6:.5 f6:.5 g6:.5 a6:.5 c7:1 .:8',
    },
    { inst: 'glock', lu: -27, rev: 0.45, echo: 0.2, play: '.:4 c6:.5 f6:.5 g6:.5 a6:.5 c7:10' },
    {
      kit: { impact: { lu: -19, rev: 0.2 }, crash: { lu: -23, rev: 0.3 }, sub: { lu: -22 } },
      play: { impact: 'X...............', crash: 'X...............', sub: 'X...............' },
    },
  ]),
  // unpitched: a cymbal and toms rushing up to a downbeat. Played so that its end lands on the beat.
  swell: S('swell', 2, { tail: 0.4, lufs: -20 }, [
    {
      kit: {
        reverse: { lu: -22, dur: 2, rev: 0.1 },
        tom: { lu: -25, pan: -0.3, rev: 0.1 },
        tomhi: { use: 'tom', tune: 7, lu: -26, pan: 0.3, rev: 0.1 },
        riser: { lu: -25, dur: 2 },
      },
      play: { reverse: 'x...............', riser: 'x...............', tom: '........4.5.6.7.', tomhi: '.........4.5.6.7' },
    },
  ]),
};
